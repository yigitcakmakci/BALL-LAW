// Örnek savaşın ekranı: ordu kurma, yol çizme, savaşta emir gönderme ve sonuç.
import { isMuted, playAt, play, setMuted, unlock } from '../../public/sound.js';
import { h } from '../../public/dom.js';
import { H, W, ZONE, inWater } from './land.js';
import { BUDGET, HOLD_WIN, LIMIT, ORDERS, TICK, TROOPS, War, dice, priceOf } from './war.js';
import { PLANS, Rival, rivalArmy } from './rival.js';
import { SIDES, View } from './view.js';
const { hypot, max, min, round, ceil, floor } = Math;

const $ = (id) => document.getElementById(id), field = $('field'), view = new View(field);
const WAITS = [0, 10, 20], narrow = matchMedia('(max-width: 1180px)');
let army = [], seed = floor(Math.random() * 1e9), rivals = rivalArmy(dice(seed)); // düşman, sen kurarken çoktan hazırdır
let war = null, rival = null, planning = true, chosen = null, buying = null, moving = null, drawing = null, pointer = null, ended = false, acc = 0;
let holder = -1; // mühür haberi yalnızca el değiştirince verilir
let said = ''; // haritadaki uyarı, bir sonraki harekete kadar

const money = () => BUDGET - priceOf(army);
const rebuild = () => { if (planning) war = new War({ armies: [army, []], seed: 1 }); };

// --- plan -------------------------------------------------------------------------------

const clampPlace = ([x, y]) => [max(40, min(ZONE - 30, x)), max(36, min(H - 36, y))];
const free = ([x, y], skip = -1) => x < ZONE && army.every((u, i) => i === skip || hypot(u.x - x, (u.y - y) * 1.25) > 62);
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
  army.push({ type, x: spot[0], y: spot[1], path: [], wait: 0 });
  play('stamp');
  chosen = army.length - 1;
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

const world = (e) => { const r = field.getBoundingClientRect(); return [((e.clientX - r.left) / r.width) * W, ((e.clientY - r.top) / r.height) * H]; };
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
  if (e.button || ended) return;
  said = '';
  const p = world(e), u = under(p);
  if (planning && moving !== null) { const spot = p[0] <= ZONE + 20 && settle(p, moving); if (spot) { [army[moving].x, army[moving].y] = spot; chosen = moving; moving = null; refresh(); } else tell('Yalnızca soldaki mor alana kurabilirsin.'); return; }
  if (u) { chosen = u.id; buying = planning ? null : buying; field.setPointerCapture(e.pointerId); drawing = { id: u.id, from: { x: u.cx, y: u.cy }, start: p, points: [], raw: [] }; refresh(); return; }
  if (planning && buying) return buy(buying, p);
  chosen = null;
  refresh();
});
field.addEventListener('pointermove', (e) => {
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
    const path = simplify(raw).slice(1, 13);
    if (planning) { army[id].path = path; play('dash'); }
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

function sell(id) { army.splice(id, 1); chosen = null; moving = null; play('swap'); refresh(); }

// --- düğmeler ----------------------------------------------------------------------------

$('ready').onclick = () => { unlock(); const own = rivalArmy(Math.random, 0, PLANS[floor(Math.random() * PLANS.length)]); army = own.army.map((u) => ({ ...u, wait: u.wait > 14 ? 20 : u.wait > 5 ? 10 : 0 })); chosen = buying = moving = null; play('stamp'); refresh(); };
$('wipe').onclick = () => { army = []; chosen = buying = moving = null; refresh(); };
$('sound').onclick = () => { unlock(); setMuted(!isMuted()); refresh(); };
$('start').onclick = () => { unlock(); if (planning) begin(); };

function begin() {
  if (!army.length) return tell('Önce en az bir bölük al.');
  planning = false; ended = false; chosen = buying = moving = null; acc = 0; holder = -1;
  view.clear();
  $('log').replaceChildren();
  war = new War({ armies: [army, rivals.army], seed });
  rival = new Rival(war, 1, dice(seed + 1));
  play('go');
  refresh();
}
function back(fresh) {
  if (fresh) { seed = floor(Math.random() * 1e9); rivals = rivalArmy(dice(seed)); }
  planning = true; ended = false; chosen = null; rival = null;
  view.clear();
  $('end').hidden = true;
  $('log').replaceChildren();
  refresh();
}

// --- savaşın sesi ve haberleri --------------------------------------------------------------

const heard = {}; // aynı ses üst üste binmesin
function noise(name, x, vol, arg, gap = 0.07) {
  if (war.t - (heard[name + arg] ?? -9) < gap && war.t >= (heard[name + arg] ?? 0)) return;
  heard[name + arg] = war.t;
  playAt(name, { vol, pan: max(-0.8, min(0.8, (x - W / 2) / (W / 2))) }, arg);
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
  courierDown: (e) => (e.side ? report('Düşmanın ulağını vurdunuz, emri kayboldu', 0) : report('Ulağın vuruldu, emir kayboldu!', 1)),
  sent: (e) => !e.side && play('dash'),
  rout: (e, name) => report(e.side ? `Düşman ${name.toLocaleLowerCase('tr')} bölüğü dağıldı` : `${name} bölüğün dağıldı, kaçıyor`, 1 - e.side),
  rally: (e, name) => !e.side && report(`${name} bölüğün toparlandı`, 0),
  bridge: (e) => report(e.side ? 'Düşman dereye köprü kurdu' : 'Köprün hazır', e.side),
  wall: (e) => !e.side && report('Barikatın hazır', 0),
  seal: (e) => { if (holder === e.side) return; holder = e.side; play('stamp'); report(e.side ? 'Mühür düşmanın elinde' : 'Mühür sende', e.side); },
};
function listen() {
  for (const e of war.events.splice(0)) {
    view.note(e);
    if (e.type === 'clash') noise('hit', e.x, 0.16, 0.25, 0.09);
    if (e.type === 'charge') noise('hit', e.x, 0.5, 0.9, 0.12);
    if (e.type === 'brace') noise('shield', e.x, 0.3);
    if (e.type === 'bow') noise('dash', e.x, 0.1, undefined, 0.12);
    if (e.type === 'boom') noise('shot', e.x, 0.45, 'sniper');
    if (e.type === 'blast') noise('boom', e.x, 0.55);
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
  play(winner ? 'guilty' : 'win');
  setTimeout(() => {
    if (!ended) return;
    const row = (name, a, b) => [h('dt', {}, name), h('dd', { style: { color: SIDES[0].deep } }, String(a)), h('dd', { style: { color: SIDES[1].deep } }, String(b))];
    $('end').style.setProperty('--c', SIDES[winner].deep);
    $('end').replaceChildren(h('div', {}, h('h2', {}, winner ? 'Savaşı kaybettin' : 'Savaşı kazandın'), h('p', {}, WHY[why][winner]), h('p', {}, `Düşmanın planı: ${rivals.name}. Aynı düşmana karşı planını düzeltip yeniden deneyebilirsin.`),
      h('dl', {}, ...row('', 'Sen', 'Düşman'), ...row('Mührü tuttuğu süre', `${floor(war.hold[0])} sn`, `${floor(war.hold[1])} sn`), ...row('Düşen asker', lost(0), lost(1)), ...row('Dağılan bölük', q[0].routs, q[1].routs), ...row('Yerine varan ulak', `${q[0].delivered} / ${q[0].sent}`, `${q[1].delivered} / ${q[1].sent}`)),
      h('div', { class: 'row' }, h('button', { class: 'go', onclick: () => back(false) }, 'Planı düzelt'), h('button', { onclick: () => back(true) }, 'Yeni düşman'))));
    $('end').hidden = false;
  }, 1100);
}

// --- görünüm --------------------------------------------------------------------------------

function tell(text) { said = text; hint(); }
function hint() {
  const u = planning && chosen !== null ? army[chosen] : null;
  const text = said || (planning
    ? moving !== null ? 'Yeni yerine tıkla' : buying ? (narrow.matches ? `${TROOPS[buying].name}: ${TROOPS[buying].good}. ${TROOPS[buying].bad}. Mor alana tıkla` : `${TROOPS[buying].name}: mor alanda nereye kurulacağına tıkla`) : !army.length ? 'Aşağıdan bir asker seç, sonra soldaki mor alana tıkla' : u && !u.path.length ? 'Bölükten haritaya doğru sürükle, yürüyeceği yolu çiz' : army.some((x) => x.path.length) ? '' : 'Yolunu çizmediğin bölük yerinde bekler'
    : war.t < 9 && war.left[0] === ORDERS ? 'Emir vermek için bir bölükten sürükle. Emri ulak götürür, üç hakkın var' : '');
  $('hint').textContent = text;
  $('hint').hidden = !text || ended;
}

const cards = Object.entries(TROOPS).map(([type, T]) => {
  const face = h('canvas'), card = h('button', { class: 'card', 'aria-pressed': 'false', title: `${T.n} asker` }, face, h('strong', {}, T.name), h('span', { class: 'price' }, `${T.price}₺, ${T.n} asker`), h('span', { class: 'good' }, T.good), h('span', { class: 'bad' }, T.bad));
  card.addEventListener('click', () => { unlock(); said = ''; if (money() < T.price) return tell('Paran buna yetmiyor.'); moving = chosen = null; buying = buying === type ? null : type; refresh(); });
  // Karttan haritaya sürükleyip bırakmak da olur
  card.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'touch') return;
    const drop = (q) => { removeEventListener('pointerup', drop); const r = field.getBoundingClientRect(); if (q.clientX > r.left && q.clientX < r.right && q.clientY > r.top && q.clientY < r.bottom) { buy(type, world(q)); buying = null; refresh(); } };
    addEventListener('pointerup', drop);
  });
  $('cards').append(card);
  view.portrait(face, type);
  return [type, card];
});

function refresh() {
  rebuild();
  for (const [id, on] of [['money', planning], ['score', !planning], ['orders', !planning], ['gap', planning], ['ready', planning], ['wipe', planning], ['start', planning]]) $(id).hidden = !on;
  $('cards').classList.toggle('off', !planning); $('ranks').classList.toggle('off', planning);
  $('money').querySelector('strong').textContent = `${money()}₺`;
  $('start').disabled = !army.length; $('wipe').disabled = !army.length;
  $('sound').textContent = isMuted() ? 'Ses kapalı' : 'Ses açık'; $('sound').setAttribute('aria-pressed', String(!isMuted()));
  for (const [type, card] of cards) { card.setAttribute('aria-pressed', String(buying === type)); card.style.opacity = money() < TROOPS[type].price ? 0.45 : 1; }
  tuneBox();
  if (!planning) { ranks(true); score(); }
  hint();
  fit();
}

// Seçili bölüğün ayarları. Haritanın altında durur; seçilen bölük de alttaysa üste geçer, orduyu kapatmasın
function tuneBox() {
  const box = $('tune'), u = planning && chosen !== null && moving === null ? army[chosen] : null;
  box.hidden = !u;
  if (!u) return;
  const id = chosen, set = (fn) => () => { fn(); refresh(); };
  box.replaceChildren(...[
    h('strong', {}, TROOPS[u.type].name),
    u.path.length && h('div', { class: 'when', role: 'group', 'aria-label': 'Ne zaman yürüsün' }, 'Yola çıkış', ...WAITS.map((w) => h('button', { 'aria-pressed': String(round(u.wait / 10) * 10 === w), onclick: set(() => { u.wait = w; }) }, w ? `${w}. sn` : 'Hemen'))),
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
    rows = mine.map((u) => { const face = h('canvas'), note = h('span'), el = h('button', { class: 'rank', onclick: () => { chosen = u.id; refresh(); } }, face, h('b', {}, TROOPS[u.type].name), note); view.portrait(face, u.type); return { u, el, note, war }; });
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

function fit() {
  const t = $('table'), w = floor(min(t.clientWidth - 32, ((t.clientHeight - 32) * W) / H));
  if (w < 50 || field.clientWidth === w) return;
  field.style.width = `${w}px`; field.style.height = `${round((w * H) / W)}px`;
  view.resize(w);
}
new ResizeObserver(fit).observe($('table'));
document.fonts.ready.then(() => { view.canvas.width = 0; field.style.width = ''; fit(); });

let last = performance.now(), slow = 0;
function frame(now) {
  requestAnimationFrame(frame);
  const dt = min(0.1, (now - last) / 1000);
  last = now;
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
    if ((slow += dt) > 0.12) { slow = 0; score(); ranks(false); hint(); }
  }
  if (!view.ground) return;
  let ghost = null;
  const kind = moving !== null ? army[moving]?.type : buying;
  if (planning && kind && pointer) { const spot = pointer[0] <= ZONE + 20 && settle(pointer, moving ?? -1), [x, y] = spot || pointer; ghost = { type: kind, ok: !!spot, men: new War({ armies: [[{ type: kind, x, y }], []] }).men }; }
  const u = planning && chosen !== null ? war.units[chosen] : null, reach = u && TROOPS[u.type].range, [ex, ey] = u?.path.at(-1) ?? [u?.x, u?.y];
  view.draw({ war, planning, drawing, chosen, ghost, now, dt, mix: planning || ended ? 1 : acc / TICK, reveal: ended, eta, ranges: reach ? [{ x: ex, y: ey, r: reach }] : ghost && TROOPS[kind].range ? [{ x: ghost.men[0].u.x, y: ghost.men[0].u.y, r: TROOPS[kind].range }] : [] });
}
refresh();
requestAnimationFrame(frame);
globalThis.ferman = { get war() { return war; }, get army() { return army; }, view }; // denemek ve ölçmek için
