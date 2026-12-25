// Örnek savaşın ekranı: ordu kurma, yol çizme, savaşta emir gönderme ve sonuç.
import { isMuted, play, playAt, setMuted, setSoundLevel, soundLevel, unlock } from '../../public/sound.js';
import { follow, isMusicOff, musicLevel, musicSet, setMusicLevel, setMusicOff, setMusicSet } from '../../public/soundtrack.js';
import { h } from '../../public/dom.js';
import { H, MAPS, W, ZONE, detour, inWater } from '../../public/ferman/land.js';
import { BUDGET, HOLD_WIN, LIMIT, ORDERS, SHOP, TICK, TROOPS, War, dice, priceOf } from '../../public/ferman/war.js';
import { Rival, rivalArmy } from '../../public/ferman/rival.js';
import { SIDES } from '../../public/ferman/view.js';
import { Miniature } from '../../public/ferman/look-miniature.js';
import { Table } from '../../public/ferman/look-table.js';
import { warm } from '../../public/ferman/noise.js';
const { hypot, max, min, round, ceil, floor } = Math;

const $ = (id) => document.getElementById(id), field = $('field');
const LOOKS = { minyatur: Miniature, masa: Table }, WAITS = [0, 10, 20], narrow = matchMedia('(max-width: 1180px)');
const enemy = (land) => { const seed = floor(Math.random() * 1e9); return { seed, rivals: rivalArmy(dice(seed), 1, { land }) }; }; // düşman, sen kurarken çoktan hazırdır
const plans = Object.fromEntries(Object.values(MAPS).map((m) => [m.id, { army: [], ...enemy(m) }])); // her haritanın planı ayrı durur
let land = MAPS[localStorage.getItem('ferman-harita')] ?? MAPS.ada, here = plans[land.id];
let choice = LOOKS[localStorage.getItem('ferman-gorunum')] ? localStorage.getItem('ferman-gorunum') : 'harita'; // kişisel görünüm
let war = null, rival = null, planning = true, chosen = null, buying = null, moving = null, drawing = null, pointer = null, ended = false, acc = 0;
let holder = -1; // mühür haberi yalnızca el değiştirince verilir
let said = ''; // haritadaki uyarı, bir sonraki harekete kadar

const money = () => BUDGET - priceOf(here.army);
const rebuild = () => { if (planning) war = new War({ armies: [here.army, []], seed: 1, land }); };

// --- görünümler: her harita ve görünüm için bir tane, zemini önceden hazırlanır --------------

const made = new Map(), runs = new Map(), scars = [];
let view = null, frameSize = null;
function viewOf(map) {
  const look = choice === 'harita' ? map.look : choice, key = `${look}/${map.id}`;
  if (!made.has(key)) made.set(key, Object.assign(new LOOKS[look](field), { land: map, look, scars }));
  return made.get(key);
}
// Pencereye ve panolara göre savaş alanının yeri. Savaş sırasında panolar değişse de harita yerinde kalır
function measure() {
  const bar = $('bar').getBoundingClientRect(), tray = $('cards').getBoundingClientRect(), snug = (v) => ceil(v / 4) * 4, edge = innerWidth < 900 ? 8 : 24;
  document.body.style.setProperty('--ust', `${round(bar.bottom)}px`); document.body.style.setProperty('--alt', `${round(innerHeight - tray.top)}px`);
  if (planning || !frameSize || frameSize.w !== innerWidth || frameSize.h !== innerHeight) frameSize = { w: innerWidth, h: innerHeight, pad: { l: edge, r: edge, t: snug(bar.bottom + 6), b: snug(innerHeight - tray.top + 6) } };
}
// Her karede birkaç milisaniye: önce ekranda görünecek zemin, sonra öbür haritanınki
function prepare() {
  const want = viewOf(land), { w, h: tall, pad } = frameSize, key = JSON.stringify(frameSize);
  for (const v of [want, ...(planning ? Object.values(MAPS).map(viewOf) : [])]) {
    let run = runs.get(v);
    if (run?.key !== key) runs.set(v, (run = { key, steps: v.stage(w, tall, pad), done: false }));
    if (!run.done) {
      const end = performance.now() + (v !== want ? 4 : view === v ? 12 : 26);
      do run.done = run.steps.next().done; while (!run.done && performance.now() < end);
      if (run.done && v === want) wear(v);
      return;
    }
    if (v === want && view !== v) wear(v);
  }
}
function wear(v) {
  const other = view !== v;
  if (other) { v.restain(); v.air = new Set(war.shots); v.dim = view?.dim ?? 0; }
  v.show(); view = v;
  document.body.dataset.look = v.look;
  if (other) { for (const [type, , face] of cards) v.portrait(face, type); rows = []; }
  refresh();
}
const shown = () => view?.land === land; // başka haritaya geçerken eski resim durur

// --- plan -------------------------------------------------------------------------------

const clampPlace = ([x, y]) => [max(40, min(ZONE - 30, x)), max(36, min(H - 36, y))];
const free = ([x, y], skip = -1) => x < ZONE && here.army.every((u, i) => i === skip || hypot(u.x - x, (u.y - y) * 1.25) > 62);
function settle(p, skip) { // istenen yer doluysa en yakın boş yer
  const c = clampPlace(p);
  if (free(c, skip)) return c;
  for (let r = 20; r < 260; r += 20) for (let a = 0; a < 12; a++) { const q = clampPlace([c[0] + Math.cos(a * 0.524) * r, c[1] + Math.sin(a * 0.524) * r]); if (free(q, skip)) return q; }
  return null;
}
function buy(type, p) {
  if (p[0] > ZONE + 20) return tell('Yalnızca soldaki mor alana kurabilirsin.');
  if (money() < TROOPS[type].price) return tell('Paran buna yetmiyor.');
  const spot = settle(p);
  if (!spot) return tell('Burada yer kalmadı.');
  here.army.push({ type, x: spot[0], y: spot[1], path: [], wait: 0 });
  play('stamp');
  chosen = here.army.length - 1;
  if (money() < TROOPS[type].price) buying = null;
  refresh();
}

// Çizilen eğriyi köşelerine indirger
function simplify(pts, eps = 9) {
  if (pts.length < 3) return pts;
  const [a, b] = [pts[0], pts.at(-1)], l = hypot(b[0] - a[0], b[1] - a[1]) || 1;
  let far = 0, at = 0;
  for (let i = 1; i < pts.length - 1; i++) { const d = Math.abs((b[0] - a[0]) * (a[1] - pts[i][1]) - (a[0] - pts[i][0]) * (b[1] - a[1])) / l; if (d > far) { far = d; at = i; } }
  return far < eps ? [a, b] : [...simplify(pts.slice(0, at + 1), eps).slice(0, -1), ...simplify(pts.slice(at), eps)];
}

// Bölük yolun sonuna kaçıncı saniyede varır
function eta(u) {
  let t = max(0, u.wait), [x, y] = [u.x, u.y];
  const T = TROOPS[u.type], probe = { u, side: 0 };
  for (const [gx, gy] of u.path) {
    const n = ceil(hypot(gx - x, gy - y) / 12) || 1;
    for (let i = 0; i < n; i++) { probe.x = x + ((gx - x) * i) / n; probe.y = y + ((gy - y) * i) / n; t += hypot(gx - x, gy - y) / n / (T.speed * war.pace(probe)); }
    [x, y] = [gx, gy];
  }
  return `${round(t)}. sn`;
}
const wades = (u) => u.path.some(([x, y], i) => { const [px, py] = i ? u.path[i - 1] : [u.x, u.y]; for (let k = 0; k <= 20; k++) if (inWater(war.land, war.bridges, px + ((x - px) * k) / 20, py + ((y - py) * k) / 20)) return true; return false; });

// --- fare -------------------------------------------------------------------------------

const world = (e) => { const r = field.getBoundingClientRect(), k = field.width / r.width; return [((e.clientX - r.left) * k - view.ox) / view.s, ((e.clientY - r.top) * k - view.oy) / view.s]; };
function under([x, y]) {
  let best = null, d0 = 1e9;
  for (const u of war.units) {
    if (u.side || !u.live || u.mode === 'gone') continue;
    const d = min(hypot(u.cx - x, u.cy - y), ...u.men.filter((m) => m.hp > 0).map((m) => hypot(m.x - x, m.y - y) + 14));
    if (d < 38 * max(1, view.px * 0.7) && d < d0) { d0 = d; best = u; }
  }
  return best;
}

field.addEventListener('pointerdown', (e) => {
  unlock();
  if (e.button || ended || !shown()) return;
  said = '';
  const p = world(e), u = under(p);
  if (planning && moving !== null) { const spot = p[0] <= ZONE + 20 && settle(p, moving); if (spot) { Object.assign(here.army[moving], { x: spot[0], y: spot[1] }); reroute(moving); chosen = moving; moving = null; refresh(); } else tell('Yalnızca soldaki mor alana kurabilirsin.'); return; }
  if (u) { chosen = u.id; buying = planning ? null : buying; field.setPointerCapture(e.pointerId); drawing = { id: u.id, from: { x: u.cx, y: u.cy }, start: p, points: [], raw: [] }; refresh(); return; }
  if (planning && buying) return buy(buying, p);
  chosen = null;
  refresh();
});
field.addEventListener('pointermove', (e) => {
  if (!shown()) return;
  const p = (pointer = world(e));
  field.classList.toggle('placing', planning && !!(buying || moving !== null)); field.classList.toggle('grab', !buying && !!under(p)); field.classList.toggle('drawing', !!drawing?.raw.length);
  if (!drawing || (!drawing.raw.length && hypot(p[0] - drawing.start[0], p[1] - drawing.start[1]) < 26)) return;
  if (!drawing.raw.length) drawing.raw.push([drawing.from.x, drawing.from.y]);
  const q = [max(20, min(W - 20, p[0])), max(24, min(H - 24, p[1]))], last = drawing.raw.at(-1);
  if (hypot(q[0] - last[0], q[1] - last[1]) > 8) drawing.raw.push(q);
  drawing.points = drawing.raw.slice(1);
  $('tune').hidden = true;
});
field.addEventListener('pointerup', () => {
  if (!drawing) return;
  const { id, raw } = drawing;
  drawing = null;
  if (raw.length > 1) {
    const path = detour(land, raw[0], simplify(raw).slice(1, 13)); // dağa çizilen yol çevresinden dolaşır
    if (planning) { here.army[id].path = path; play('pen'); }
    else if (war.units[id].mode === 'gone' || !war.units[id].live) tell('Bu bölük artık yok.');
    else if (!war.order(0, id, path)) tell('Ulağın kalmadı, artık emir gönderemezsin.');
  }
  refresh();
});
field.addEventListener('pointercancel', () => { drawing = null; refresh(); });
field.addEventListener('pointerleave', () => { pointer = null; });
field.addEventListener('contextmenu', (e) => { e.preventDefault(); buying = moving = null; refresh(); });
addEventListener('keydown', (e) => {
  if (e.key === 'Escape') { buying = moving = chosen = null; refresh(); }
  if ((e.key === 'Delete' || e.key === 'Backspace') && planning && chosen !== null) sell(chosen);
});

function sell(id) { here.army.splice(id, 1); chosen = null; moving = null; play('swap'); refresh(); }
function reroute(id) { const u = here.army[id]; if (u.path.length) u.path = detour(land, [u.x, u.y], u.path); }

// --- düğmeler ----------------------------------------------------------------------------

$('ready').onclick = () => { unlock(); here.army = rivalArmy(Math.random, 0, { land }).army.map((u) => ({ ...u, wait: u.wait > 14 ? 20 : u.wait > 5 ? 10 : 0 })); chosen = buying = moving = null; play('stamp'); refresh(); };
$('wipe').onclick = () => { here.army = []; chosen = buying = moving = null; refresh(); };
$('start').onclick = () => { unlock(); if (planning && shown()) begin(); };
$('maps').append(...Object.values(MAPS).map((m) => h('button', { value: m.id, title: m.note }, m.name)));
$('maps').onclick = ({ target: { value } }) => {
  if (!MAPS[value] || !planning || land.id === value) return;
  unlock(); land = MAPS[value]; here = plans[value]; localStorage.setItem('ferman-harita', value);
  chosen = buying = moving = drawing = pointer = null; said = land.note; scars.length = 0;
  refresh();
};

// Ayarlar
$('look').onclick = ({ target: { value } }) => { if (!value) return; choice = value; localStorage.setItem('ferman-gorunum', value); settings(); };
$('music-on').onclick = () => { unlock(); setMusicOff(!isMusicOff()); settings(); };
$('music-set').onclick = ({ target: { value } }) => { if (value) { unlock(); setMusicSet(value); settings(); } };
$('music-level').oninput = (e) => { unlock(); setMusicLevel(Number(e.target.value)); };
$('fx-on').onclick = () => { unlock(); setMuted(!isMuted()); settings(); play('stamp'); };
$('fx-level').oninput = (e) => setSoundLevel(Number(e.target.value));
$('fx-level').onchange = () => { unlock(); play('clang'); }; // yeni düzeyi duyursun
function settings() {
  for (const [id, now] of [['look', choice], ['music-set', musicSet()], ['maps', land.id]]) for (const b of $(id).children) b.setAttribute('aria-pressed', String(b.value === now));
  $('music-on').setAttribute('aria-checked', String(!isMusicOff())); $('music-level').value = musicLevel();
  $('fx-on').setAttribute('aria-checked', String(!isMuted())); $('fx-level').value = soundLevel();
}

function begin() {
  if (!here.army.length) return tell('Önce en az bir bölük al.');
  planning = false; ended = false; chosen = buying = moving = null; acc = 0; holder = -1; said = '';
  view.clear();
  $('log').replaceChildren();
  war = new War({ armies: [here.army, here.rivals.army], seed: here.seed, land });
  rival = new Rival(war, 1, dice(here.seed + 1));
  heat = 0; for (const k in heard) delete heard[k];
  play('horn'); play('shout', 0.5);
  refresh();
}
function back(fresh) {
  if (fresh) Object.assign(here, enemy(land));
  planning = true; ended = false; chosen = null; rival = null;
  view.clear();
  $('end').hidden = true;
  $('log').replaceChildren();
  refresh();
}

// --- savaşın sesi ve haberleri --------------------------------------------------------------

const heard = {}; // aynı ses üst üste binmesin
let heat = 0, stride = 0;
function noise(name, x, vol, { gap = 0.07, dip = 1 } = {}) {
  if (war.t < (heard[name] ?? -9) + gap) return;
  heard[name] = war.t;
  playAt(name, { vol, pan: max(-0.8, min(0.8, (x - W / 2) / (W / 2))), dip });
}
// Yürüyen bölüklerin ayak sesi, atların nalı, kazmacının çekici. Görünmeyen düşman ses vermez
function footsteps(dt) {
  if ((stride += dt) < 0.46) return;
  stride = 0;
  const going = war.units.filter((u) => u.live && u.mode !== 'gone' && !(u.side && u.hidden) && u.men.some((m) => m.hp > 0 && hypot(m.vx, m.vy) > 16)).sort((a, b) => b.live - a.live);
  for (const [name, list, vol] of [['hoof', going.filter((u) => u.type === 'horse'), 0.34], ['march', going.filter((u) => !['horse', 'spy'].includes(u.type)), 0.2]]) list.slice(0, 2).forEach((u) => noise(name, u.cx, vol * (0.55 + u.live / 20), { gap: 0 }));
  for (const u of war.units) if (u.type === 'builder' && u.live && u.busy > 0 && !(u.side && u.hidden)) noise('hammer', u.cx, 0.3, { gap: 0.4 });
}
// Müziğin heyecanı: kaç bölük çarpışıyor, zafer ya da süre ne kadar yakın
function mood(dt) {
  if (planning || ended) return { state: 'plan', heat: 0, close: 0 };
  const alive = war.units.filter((u) => u.live && u.mode !== 'gone'), busy = alive.filter((u) => u.fight || u.calm < 1.5).length, held = war.holder >= 0 ? war.hold[war.holder] / HOLD_WIN : 0;
  heat += (min(1, busy / max(3, alive.length * 0.55)) - heat) * min(1, dt * 0.7);
  return { state: 'war', heat, close: max(0, min(1, max((held - 0.55) / 0.4, 1 - (LIMIT - war.t) / 18))) };
}
function report(text, side) {
  const p = h('p', { style: { '--c': SIDES[side]?.body ?? '#5b6672' } }, text);
  $('log').append(p);
  while ($('log').children.length > 4) $('log').firstChild.remove();
  setTimeout(() => p.remove(), 5200);
}
const NEWS = {
  delivered: (e, name) => !e.side && report(`Ulak vardı: ${name} yeni emri uyguluyor`, 0),
  noone: (e) => !e.side && report('Ulak vardı ama emri alacak kimse kalmamıştı', 0),
  courierDown: (e) => { noise('wail', e.x, 0.5, { gap: 0 }); if (e.side) report('Düşmanın ulağını vurdunuz, emri kayboldu', 0); else report('Ulağın vuruldu, emir kayboldu!', 1); },
  sent: (e) => !e.side && play('bugle'),
  rout: (e, name) => { noise('wail', war.units[e.id].cx, e.side ? 0.35 : 0.6, { gap: 0.6 }); report(e.side ? `Düşman ${name.toLocaleLowerCase('tr')} bölüğü dağıldı` : `${name} bölüğün dağıldı, kaçıyor`, 1 - e.side); },
  rally: (e, name) => !e.side && report(`${name} bölüğün toparlandı`, 0),
  bridge: (e) => (!e.side || !war.units[e.id].hidden) && report(e.side ? 'Düşman dereye köprü kurdu' : 'Köprün hazır', e.side),
  wall: (e) => !e.side && report('Barikatın hazır', 0),
  seal: (e) => { if (holder === e.side) return; holder = e.side; play('stamp'); noise('shout', e.side ? W : 0, 0.5, { gap: 4 }); report(e.side ? 'Mühür düşmanın elinde' : 'Mühür sende', e.side); },
};
function listen() {
  for (const e of war.events.splice(0)) {
    view?.note(e);
    if (e.type === 'clash') noise(Math.random() < 0.55 ? 'clang' : 'thrust', e.x, 0.34, { gap: 0.06 });
    if (e.type === 'charge') { noise('slam', e.x, 0.6, { gap: 0.12 }); noise('shout', e.x, 0.42, { gap: 3 }); }
    if (e.type === 'brace') noise('clang', e.x, 0.5, { gap: 0.05 });
    if (e.type === 'bow') noise('bow', e.x, 0.26, { gap: 0.09 });
    if (e.type === 'boom') noise('cannon', e.x, 0.75, { dip: 0.5 });
    if (e.type === 'blast') noise('blast', e.x, 0.85, { dip: 0.4 });
    if (e.type === 'death') noise('thud', e.x, 0.3, { gap: 0.09 });
    NEWS[e.type]?.(e, e.id === undefined ? '' : TROOPS[war.units[e.id].type].name);
    if (e.type === 'over') finish();
  }
}

const WHY = {
  seal: [`Mührü toplam ${HOLD_WIN} saniye elinde tuttun.`, `Düşman mührü toplam ${HOLD_WIN} saniye elinde tuttu.`],
  time: ['Süre bitti, mührü daha uzun tutan sendin.', 'Süre bitti, düşman mührü daha uzun tuttu.'],
  worth: ['Süre bitti, sahada daha güçlü bir ordun kaldı.', 'Süre bitti, düşmanın sahada daha güçlü bir ordusu kaldı.'],
  rout: ['Düşman ordusunda savaşacak bölük kalmadı.', 'Savaşacak bölüğün kalmadı.'],
};
function finish() {
  const { winner, why } = war.over, lost = (s) => { const all = war.men.filter((m) => m.side === s); return `${all.filter((m) => m.hp <= 0).length} / ${all.length}`; }, q = war.tally;
  ended = true;
  score(); ranks(false); hint();
  play('horn'); play(winner ? 'guilty' : 'win');
  setTimeout(() => {
    if (!ended) return;
    const row = (name, a, b) => [h('dt', {}, name), h('dd', { style: { color: SIDES[0].deep } }, String(a)), h('dd', { style: { color: SIDES[1].deep } }, String(b))];
    $('end').style.setProperty('--c', SIDES[winner].deep);
    $('end').replaceChildren(h('div', {}, h('h2', {}, winner ? 'Savaşı kaybettin' : 'Savaşı kazandın'), h('p', {}, WHY[why][winner]), h('p', {}, `Düşmanın planı: ${here.rivals.name}. Aynı düşmana karşı planını düzeltip yeniden deneyebilirsin.`),
      h('dl', {}, ...row('', 'Sen', 'Düşman'), ...row('Mührü tuttuğu süre', `${floor(war.hold[0])} sn`, `${floor(war.hold[1])} sn`), ...row('Düşen asker', lost(0), lost(1)), ...row('Dağılan bölük', q[0].routs, q[1].routs), ...row('Yerine varan ulak', `${q[0].delivered} / ${q[0].sent}`, `${q[1].delivered} / ${q[1].sent}`)),
      h('div', { class: 'row' }, h('button', { class: 'go', onclick: () => back(false) }, 'Planı düzelt'), h('button', { onclick: () => back(true) }, 'Yeni düşman'))));
    $('end').hidden = false;
  }, 1100);
}

// --- görünüm --------------------------------------------------------------------------------

function tell(text) { said = text; hint(); }
function hint() {
  const u = planning && chosen !== null ? here.army[chosen] : null;
  const text = said || (!shown() ? 'Harita hazırlanıyor' : planning
    ? moving !== null ? 'Yeni yerine tıkla' : buying ? (narrow.matches ? `${TROOPS[buying].name}: ${TROOPS[buying].good}. ${TROOPS[buying].bad}. Mor alana tıkla` : `${TROOPS[buying].name}: mor alanda nereye kurulacağına tıkla`) : !here.army.length ? 'Aşağıdan bir asker seç, sonra soldaki mor alana tıkla' : u && !u.path.length ? 'Bölükten haritaya doğru sürükle, yürüyeceği yolu çiz' : here.army.some((x) => x.path.length) ? '' : 'Yolunu çizmediğin bölük yerinde bekler'
    : war.t < 9 && war.left[0] === ORDERS ? 'Emir vermek için bir bölükten sürükle. Emri ulak götürür, üç hakkın var' : '');
  $('hint').textContent = text;
  $('hint').hidden = !text || ended;
}

const cards = SHOP.filter((type) => !TROOPS[type].hired).map((type) => { // paralı asker ve ihale yalnızca oyunda
  const T = TROOPS[type];
  const face = h('canvas'), card = h('button', { class: 'card', 'aria-pressed': 'false', title: `${T.n} asker` }, face, h('strong', {}, T.name), h('span', { class: 'price' }, `${T.price}₺, ${T.n} asker`), h('span', { class: 'good' }, T.good), h('span', { class: 'bad' }, T.bad));
  card.addEventListener('click', () => { unlock(); said = ''; if (money() < T.price) return tell('Paran buna yetmiyor.'); moving = chosen = null; buying = buying === type ? null : type; refresh(); });
  // Karttan haritaya sürükleyip bırakmak da olur
  card.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'touch') return;
    const drop = (q) => { removeEventListener('pointerup', drop); if (shown() && document.elementFromPoint(q.clientX, q.clientY) === field) { buy(type, world(q)); buying = null; refresh(); } };
    addEventListener('pointerup', drop);
  });
  $('cards').append(card);
  return [type, card, face];
});

function refresh() {
  rebuild();
  for (const [id, on] of [['brand', planning], ['deal', planning], ['score', !planning], ['orders', !planning]]) $(id).hidden = !on;
  $('bar').classList.toggle('war', !planning);
  $('cards').classList.toggle('off', !planning); $('ranks').classList.toggle('off', planning);
  $('money').querySelector('strong').textContent = `${money()}₺`;
  $('start').disabled = !here.army.length; $('wipe').disabled = !here.army.length;
  settings();
  for (const [type, card] of cards) { card.setAttribute('aria-pressed', String(buying === type)); card.classList.toggle('dear', money() < TROOPS[type].price); }
  tuneBox();
  if (!planning) { ranks(true); score(); }
  hint();
  measure();
}

// Seçili bölüğün ayarları. Haritanın altında durur; seçilen bölük de alttaysa üste geçer, orduyu kapatmasın
function tuneBox() {
  const box = $('tune'), u = planning && chosen !== null && moving === null ? here.army[chosen] : null;
  box.hidden = !u;
  if (!u) return;
  const id = chosen, set = (fn) => () => { fn(); refresh(); };
  box.replaceChildren(...[
    h('strong', {}, TROOPS[u.type].name),
    u.path.length && h('div', { class: 'when' }, 'Yola çıkış', h('div', { class: 'seg', role: 'group', 'aria-label': 'Ne zaman yürüsün' }, ...WAITS.map((w) => h('button', { 'aria-pressed': String(round(u.wait / 10) * 10 === w), onclick: set(() => { u.wait = w; }) }, w ? `${w}. sn` : 'Hemen')))),
    u.path.length && h('button', { onclick: set(() => { u.path = []; u.wait = 0; }) }, 'Yolu sil'),
    h('button', { onclick: set(() => { moving = id; }) }, 'Yerini değiştir'),
    h('button', { onclick: () => sell(id) }, `Geri ver, +${TROOPS[u.type].price}₺`),
    u.path.length && u.type !== 'builder' && wades(u) && h('span', { class: 'note' }, 'Yolu dereden geçiyor: suda yavaşlar ve daha çok yara alır'),
  ].filter(Boolean));
  $('dock').classList.toggle('top', u.y > H * 0.7);
}

let rows = [];
function ranks(anew) { // savaşta kendi bölüklerin
  const mine = war.units.filter((u) => !u.side);
  if (anew && (rows.length !== mine.length || !$('ranks').children.length || rows[0]?.war !== war)) {
    rows = mine.map((u) => { const face = h('canvas'), note = h('span'), el = h('button', { class: 'rank', onclick: () => { chosen = u.id; refresh(); } }, face, h('b', {}, TROOPS[u.type].name), note); view?.portrait(face, u.type); return { u, el, note, war }; });
    $('ranks').replaceChildren(...rows.map((r) => r.el));
  }
  for (const { u, el, note } of rows) {
    const gone = !u.live || u.mode === 'gone', text = !u.live ? 'yok oldu' : u.mode === 'gone' ? 'kaçtı' : `${u.live}/${u.n}, ${u.mode === 'rout' ? 'kaçıyor' : u.fight || u.calm < 1 ? 'çatışıyor' : u.mode === 'march' ? 'yürüyor' : u.mode === 'wait' ? `${ceil(u.wait)} sn sonra` : 'bekliyor'}`;
    if (note.textContent !== text) note.textContent = text;
    el.dataset.state = gone ? 'gone' : u.mode;
    el.setAttribute('aria-pressed', String(chosen === u.id));
  }
}
function score() {
  const [a, , b] = $('score').children, left = max(0, ceil(LIMIT - war.t));
  [a, b].forEach((bar, s) => { bar.style.setProperty('--k', min(1, war.hold[s] / HOLD_WIN)); const text = `${s ? 'Düşman' : 'Sen'} ${floor(war.hold[s])}/${HOLD_WIN} sn`; if (bar.lastChild.textContent !== text) bar.lastChild.textContent = text; });
  $('clock').textContent = `${floor(left / 60)}:${String(left % 60).padStart(2, '0')}`;
  if ($('orders').dataset.left !== String(war.left[0])) { $('orders').dataset.left = war.left[0]; $('orders').replaceChildren('Ulak', ...Array.from({ length: ORDERS }, (_, i) => h('i', { class: i < war.left[0] ? '' : 'used' }))); }
}

addEventListener('resize', measure);

let last = performance.now(), slow = 0;
function frame(now) {
  requestAnimationFrame(frame);
  const dt = min(0.1, (now - last) / 1000);
  last = now;
  prepare();
  if (!planning && !ended) {
    acc = min(0.2, acc + dt);
    while (acc >= TICK && !war.over) {
      acc -= TICK;
      for (const m of war.men) { m.px = m.x; m.py = m.y; }
      for (const c of war.couriers) { c.px = c.x; c.py = c.y; }
      war.step(TICK);
      rival.think();
    }
    listen();
    footsteps(dt);
    if ((slow += dt) > 0.12) { slow = 0; score(); ranks(false); hint(); }
  }
  follow('ferman', mood(dt), { hush: ended }); warm();
  if (!shown()) return;
  let ghost = null;
  const kind = moving !== null ? here.army[moving]?.type : buying;
  if (planning && kind && pointer) { const spot = pointer[0] <= ZONE + 20 && settle(pointer, moving ?? -1), [x, y] = spot || pointer; ghost = { type: kind, ok: !!spot, men: new War({ armies: [[{ type: kind, x, y }], []], land }).men }; }
  const u = planning && chosen !== null ? war.units[chosen] : null, reach = u && TROOPS[u.type].range, [ex, ey] = u?.path.at(-1) ?? [u?.x, u?.y];
  view.draw({ war, planning, drawing, chosen, ghost, now, dt, mix: planning || ended ? 1 : acc / TICK, reveal: ended, eta, ranges: reach ? [{ x: ex, y: ey, r: reach }] : ghost && TROOPS[kind].range ? [{ x: ghost.men[0].u.x, y: ghost.men[0].u.y, r: TROOPS[kind].range }] : [] });
}
// Mühürdeki yazı zemine çizilir, yazı tipi önce gelsin
document.fonts.load('800 15px "Barlow Condensed"').finally(() => { refresh(); requestAnimationFrame(frame); });
globalThis.ferman = { get war() { return war; }, get army() { return here.army; }, get view() { return view; }, get runs() { return [...runs.values()].map((r) => r.done); }, step(n) { for (let i = 0; i < n && !war.over; i++) { war.step(TICK); rival.think(); } } }; // denemek ve ölçmek için
