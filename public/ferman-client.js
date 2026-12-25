// FERMAN'ın tarayıcı tarafı: ordu kurma, yol çizme, savaşı izleyip ulakla emir gönderme.
import { COLORS } from './shared.js';
import { TEAMS } from './pvp.js';
import { H, MAPS, W, ZONE, detour, inWater } from './ferman/land.js';
import { HOLD_WIN, LIMIT, TICK, TROOPS, War, dice } from './ferman/war.js';
import { rivalArmy } from './ferman/rival.js';
import { FERMAN_WHAT, MAX_PATH, MAX_UNITS, WIN_WARS, costOf, costs, recall } from './ferman/rules.js';
import { SIDES, sitAt } from './ferman/view.js';
import { Miniature } from './ferman/look-miniature.js';
import { Table } from './ferman/look-table.js';
import { Front } from './ferman/front.js';
import { warm } from './ferman/noise.js';
import { dot, h } from './dom.js';
import { play, playAt, unlock } from './sound.js';
const { hypot, max, min, round, ceil, floor, abs } = Math;

const $ = (id) => document.getElementById(id);
const LOOKS = { minyatur: Miniature, masa: Table }, WAITS = [0, 10, 20];
const FIELD = ['plan', 'countdown', 'playing', 'roundEnd', 'picking', 'court'], FIGHT = ['countdown', 'playing', 'roundEnd'];
const WHY = {
  seal: [`Mührü toplam ${HOLD_WIN} saniye tuttunuz.`, `Düşman mührü toplam ${HOLD_WIN} saniye tuttu.`],
  time: ['Süre bitti, mührü daha uzun tutan sizdiniz.', 'Süre bitti, düşman mührü daha uzun tuttu.'],
  worth: ['Süre bitti, sahada daha güçlü bir ordunuz kaldı.', 'Süre bitti, düşmanın sahada daha güçlü bir ordusu kaldı.'],
  rout: ['Düşman ordusunda savaşacak bölük kalmadı.', 'Savaşacak bölüğünüz kalmadı.'],
};

// app: { room(), me(), send(m), toast(text, kind), nameOf(id), flashLaw(id), lawText(r), left(), reportButton(p) }
export function createFerman(app) {
  const canvas = $('field'), room = () => app.room(), me = () => app.me()?.id, info = () => room()?.ferman, self = () => room()?.players.find((p) => p.id === me());
  const active = () => !!info() && FIELD.includes(room().phase);
  const planning = () => active() && room().phase === 'plan';
  const camping = () => room()?.mode === 'ferman' && ['lobby', 'final'].includes(room().phase); // lobinin ve gazetenin arkasında iki bot ordusu çarpışır
  const land = () => MAPS[info()?.map ?? room()?.map] ?? MAPS.ada;
  const front = new Front();

  let choice = LOOKS[localStorage.getItem('ferman-gorunum')] ? localStorage.getItem('ferman-gorunum') : 'harita'; // kişisel görünüm
  let army = [], mates = new Map(), before = null; // planım, arkadaşlarımınki, geçen savaştaki ordum
  let war = null, demo = null, stage = ''; // çizilen savaş; stage: ekranın hangi savaşın hangi evresinde olduğu
  let chosen = null, buying = null, moving = null, drawing = null, pointer = null, said = '', holder = -1, heat = 0, stride = 0, slow = 0, seat = 0, posting = 0;
  const folds = {}; // yan panolar: elle açılıp kapananlar

  const money = () => (info()?.money ?? 0) - costs(army);
  const playing = () => !!info()?.in;

  // --- panolar ------------------------------------------------------------------------

  const lane = () => h('div', { class: 'lane' }, h('i'), h('span'));
  const lanes = [lane(), lane()], clock = h('div', { id: 'clock' }), head = h('div', { id: 'war-head', class: 'pano' }), purse = h('strong');
  const button = (text, onclick, cls = '') => h('button', { type: 'button', class: cls, onclick: () => { unlock(); said = ''; onclick(); } }, text);
  const again = button('Geçen ordum', () => levy(before)), ready = button('Hazır ordu kur', () => levy(null)), wipe = button('Temizle', () => { army = []; chosen = buying = moving = null; changed(); }), go = button('Hazırım', () => { flush(); app.send({ t: 'ready' }); }, 'go');
  const deal = h('div', { id: 'deal', class: 'pano' }, h('div', { id: 'purse' }, 'Bütçe ', purse), again, ready, wipe, go), orders = h('div', { id: 'orders', class: 'pano' });
  const news = h('p', { id: 'decree' }), hintBox = h('p', { id: 'prompt' }), squad = h('div', { id: 'squad', class: 'pano' }), dock = h('div', { id: 'dock' }, hintBox, squad);
  const troops = h('div', { id: 'troops', class: 'pano' }), ranksBox = h('div', { id: 'ranks', class: 'pano' }), vetsBox = h('div', { id: 'vets', class: 'pano' });
  const bar = h('header', { id: 'war-bar' }, head, h('div', { id: 'lanes', class: 'pano' }, lanes[0], clock, lanes[1]), h('div', { id: 'war-side' }, deal, orders, h('button', { type: 'button', id: 'war-set', popovertarget: 'tune' }, 'Ayarlar')));
  $('war').append(h('i', { id: 'fuse' }), bar, news, dock, h('footer', { id: 'tray' }, vetsBox, h('div', { id: 'deck' }, troops, ranksBox)));

  const cards = Object.entries(TROOPS).map(([type, T]) => {
    const face = h('canvas'), card = h('button', { type: 'button', class: 'troop', 'aria-pressed': 'false' }, face, h('strong', {}, T.name), h('span', { class: 'price' }, `${T.price}₺, ${T.n} asker`), h('span', { class: 'good' }, T.good), h('span', { class: 'bad' }, T.bad));
    card.addEventListener('click', () => { unlock(); said = ''; if (money() < T.price) return tell('Paran buna yetmiyor.'); moving = chosen = null; buying = buying === type ? null : type; refresh(); });
    // Karttan haritaya sürükleyip bırakmak da olur
    card.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'touch') return;
      const drop = (q) => { removeEventListener('pointerup', drop); if (planning() && shown() && document.elementFromPoint(q.clientX, q.clientY) === canvas) { buy(type, world(q)); buying = null; refresh(); } };
      addEventListener('pointerup', drop);
    });
    troops.append(card);
    return [type, card, face];
  });

  // --- görünüm: her harita ve tarz için bir tane, zemini önceden hazırlanır ------------------

  const made = new Map(), runs = new Map(), scars = [];
  let view = null, frame = null;
  function viewOf(map) {
    const look = choice === 'harita' ? map.look : choice, key = `${look}/${map.id}`;
    if (!made.has(key)) made.set(key, Object.assign(new LOOKS[look](canvas), { land: map, look, scars }));
    return made.get(key);
  }
  const shown = () => view?.land === land(); // başka haritaya geçerken eski resim durur

  // Pencereye ve panolara göre savaş alanının yeri. Savaşta panolar değişse de harita yerinde kalır
  function measure() {
    const top = bar.getBoundingClientRect().bottom, deck = troops.getBoundingClientRect().top, tray = (planning() && !vetsBox.hidden ? vetsBox : planning() || camping() ? troops : ranksBox).getBoundingClientRect(), snug = (v) => ceil(v / 4) * 4, edge = innerWidth < 900 ? 8 : 24, css = document.body.style;
    if (planning() || camping() || !frame || frame.w !== innerWidth || frame.h !== innerHeight) {
      const now = { w: innerWidth, h: innerHeight, pad: { l: edge, r: edge, t: snug(top + 6), b: snug(innerHeight - deck + 6) } };
      if (JSON.stringify(now) !== JSON.stringify(frame)) frame = now;
    }
    const k = min((frame.w - edge * 2) / W, (frame.h - frame.pad.t - frame.pad.b) / H), side = (innerWidth - W * k) / 2; // haritanın yanında kalan boşluk
    css.setProperty('--ust', `${round(top)}px`); css.setProperty('--alt', `${round(innerHeight - (tray.height ? tray.top : deck))}px`); css.setProperty('--yan', `${round(max(196, min(270, side - 22)))}px`);
    for (const name of ['laws', 'scores']) document.body.classList.toggle(`shut-${name}`, !(folds[name] ?? side > 208));
  }
  // Her karede birkaç milisaniye: önce ekranda görünecek zemin, sonra öbür haritanınki
  function prepare() {
    if (!frame) measure();
    const want = viewOf(land()), key = `${frame.w}x${frame.h}/${JSON.stringify(frame.pad)}`;
    for (const v of [want, ...(planning() || camping() ? Object.values(MAPS).map(viewOf) : [])]) {
      let run = runs.get(v);
      if (run?.key !== key) runs.set(v, (run = { key, steps: v.stage(frame.w, frame.h, frame.pad), done: false }));
      if (!run.done) {
        const end = performance.now() + (v !== want || camping() ? 4 : view === v ? 12 : 26);
        do run.done = run.steps.next().done; while (!run.done && performance.now() < end);
        if (run.done && v === want) wear(v);
        return;
      }
      if (v === want && view !== v) wear(v);
    }
  }
  function wear(v) {
    const other = view !== v;
    if (other) { v.restain(); v.air = new Set(war?.shots); v.dim = view?.dim ?? 0; }
    v.show(); view = v;
    document.body.dataset.look = v.look;
    if (other) faces();
    refresh();
  }
  function faces() { for (const [type, , face] of cards) view?.portrait(face, type); rows = []; ranksBox.replaceChildren(); vetsBox.dataset.key = ''; }

  // --- plan ---------------------------------------------------------------------------

  const allies = () => [...mates].flatMap(([id, units]) => units.map((u) => ({ ...u, owner: id })));
  function rebuild() {
    if (!planning()) return;
    war = new War({ armies: [[...army.map((u) => ({ ...u, owner: me() })), ...allies()], []], seed: 1, land: land() });
    for (const u of war.units) if (u.owner !== me()) { u.tag = true; u.mark = COLORS[room().players.find((p) => p.id === u.owner)?.color ?? 7].hex; }
  }
  function changed() { refresh(); if (!posting) posting = setTimeout(flush, 120); }
  function flush() { clearTimeout(posting); if (posting && planning()) app.send({ t: 'army', units: army.map(({ type, x, y, path, wait, vet }) => ({ type, x: round(x), y: round(y), path: path.map(([a, b]) => [round(a), round(b)]), wait: round(wait), vet })) }); posting = 0; }

  const clampPlace = ([x, y]) => [max(40, min(ZONE - 30, x)), max(36, min(H - 36, y))];
  const free = ([x, y], skip = -1) => x < ZONE && army.every((u, i) => i === skip || hypot(u.x - x, (u.y - y) * 1.25) > 62) && allies().every((u) => hypot(u.x - x, (u.y - y) * 1.25) > 62);
  function settle(p, skip) { // istenen yer doluysa en yakın boş yer
    const c = clampPlace(p);
    if (free(c, skip)) return c;
    for (let r = 20; r < 300; r += 20) for (let a = 0; a < 12; a++) { const q = clampPlace([c[0] + Math.cos(a * 0.524) * r, c[1] + Math.sin(a * 0.524) * r]); if (free(q, skip)) return q; }
    return null;
  }
  const route = (from, path) => detour(land(), from, path).slice(0, MAX_PATH); // dağa çizilen yol çevresinden dolaşır
  function enroll(u) { // yer ve para varsa orduya katar
    const spot = army.length < MAX_UNITS && costOf(u) <= money() && settle([u.x, u.y]);
    if (!spot) return false;
    army.push({ type: u.type, x: spot[0], y: spot[1], path: u.path?.length ? route(spot, u.path) : [], wait: u.wait ?? 0, vet: u.vet ?? null, rank: u.rank ?? 0 });
    return true;
  }
  function buy(type, p, vet = null) {
    if (p[0] > ZONE + 20) return tell('Yalnızca kendi alanına, soldaki renkli bölüme kurabilirsin.');
    if (money() < (vet ? TROOPS[type].price / 2 : TROOPS[type].price)) return tell('Paran buna yetmiyor.');
    if (army.length >= MAX_UNITS) return tell(`En çok ${MAX_UNITS} bölük kurabilirsin.`);
    if (!enroll({ type, x: p[0], y: p[1], vet: vet?.id ?? null, rank: vet?.rank ?? 0 })) return tell('Burada yer kalmadı.');
    play('stamp');
    chosen = army.length - 1;
    if (money() < TROOPS[type].price) buying = null;
    changed();
  }
  // Hazır ordu ya da geçen savaştaki ordu; gaziler uygun bölüklerin yerine geçer
  function levy(old) {
    const { vets } = info(), seed = floor(Math.random() * 1e9), cash = info().money;
    let units = old && recall(old, vets);
    for (let b = cash + vets.length * 75; !units && b > 60; b -= 30) { const list = recall(rivalArmy(dice(seed), 0, { land: land(), budget: b }).army, vets); if (costs(list) <= cash) units = list; }
    army = [];
    for (const u of units ?? []) enroll({ ...u, wait: old ? u.wait : u.wait > 14 ? 20 : u.wait > 5 ? 10 : 0 });
    chosen = buying = moving = null; play('stamp'); changed();
  }
  function sell(id) { army.splice(id, 1); chosen = moving = null; play('swap'); changed(); }

  // Çizilen eğriyi köşelerine indirger
  function simplify(pts, eps = 9) {
    if (pts.length < 3) return pts;
    const [a, b] = [pts[0], pts.at(-1)], l = hypot(b[0] - a[0], b[1] - a[1]) || 1;
    let far = 0, at = 0;
    for (let i = 1; i < pts.length - 1; i++) { const d = abs((b[0] - a[0]) * (a[1] - pts[i][1]) - (a[0] - pts[i][0]) * (b[1] - a[1])) / l; if (d > far) { far = d; at = i; } }
    return far < eps ? [a, b] : [...simplify(pts.slice(0, at + 1), eps).slice(0, -1), ...simplify(pts.slice(at), eps)];
  }
  // Bölük yolun sonuna kaçıncı saniyede varır
  function eta(u) {
    let t = max(0, u.wait), [x, y] = [u.x, u.y];
    const T = TROOPS[u.type], probe = { u, side: 0 };
    for (const [gx, gy] of u.path) {
      const l = hypot(gx - x, gy - y), n = ceil(l / 12) || 1;
      for (let i = 0; i < n; i++) { probe.x = x + ((gx - x) * i) / n; probe.y = y + ((gy - y) * i) / n; t += l / n / (T.speed * war.pace(probe)); }
      [x, y] = [gx, gy];
    }
    return `${round(t)}. sn`;
  }
  const wades = (u) => u.path.some(([x, y], i) => { const [px, py] = i ? u.path[i - 1] : [u.x, u.y]; for (let k = 0; k <= 20; k++) if (inWater(war.land, war.bridges, px + ((x - px) * k) / 20, py + ((y - py) * k) / 20)) return true; return false; });

  // --- fare ---------------------------------------------------------------------------

  const world = (e) => { const r = canvas.getBoundingClientRect(), k = canvas.width / r.width; return [((e.clientX - r.left) * k - view.ox) / view.s, ((e.clientY - r.top) * k - view.oy) / view.s]; };
  const usable = () => active() && playing() && shown() && !!war && ['plan', 'countdown', 'playing'].includes(room().phase);
  function under([x, y]) {
    let best = null, d0 = 1e9;
    for (const u of war.units) {
      if (u.side || u.owner !== me() || !u.live || u.mode === 'gone') continue;
      const d = min(hypot(u.cx - x, u.cy - y), ...u.men.filter((m) => m.hp > 0).map((m) => hypot(m.x - x, m.y - y) + 14));
      if (d < 38 * max(1, view.px * 0.7) && d < d0) { d0 = d; best = u; }
    }
    return best;
  }
  canvas.addEventListener('pointerdown', (e) => {
    if (e.button || !usable()) return;
    said = '';
    const p = world(e), u = under(p);
    if (planning() && moving !== null) {
      const spot = p[0] <= ZONE + 20 && settle(p, moving), q = army[moving];
      if (!spot) return tell('Yalnızca kendi alanına, soldaki renkli bölüme kurabilirsin.');
      Object.assign(q, { x: spot[0], y: spot[1], path: q.path.length ? route(spot, q.path) : [] });
      chosen = moving; moving = null;
      return changed();
    }
    if (u) { chosen = u.id; buying = null; canvas.setPointerCapture(e.pointerId); drawing = { id: u.id, from: { x: u.cx, y: u.cy }, start: p, points: [], raw: [] }; return refresh(); }
    if (planning() && buying) return buy(buying, p);
    chosen = null;
    refresh();
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!usable()) return;
    const p = (pointer = world(e));
    canvas.classList.toggle('placing', planning() && !!(buying || moving !== null)); canvas.classList.toggle('grab', !buying && !!under(p)); canvas.classList.toggle('drawing', !!drawing?.raw.length);
    if (!drawing || (!drawing.raw.length && hypot(p[0] - drawing.start[0], p[1] - drawing.start[1]) < 26)) return;
    if (!drawing.raw.length) drawing.raw.push([drawing.from.x, drawing.from.y]);
    const q = [max(20, min(W - 20, p[0])), max(24, min(H - 24, p[1]))], last = drawing.raw.at(-1);
    if (hypot(q[0] - last[0], q[1] - last[1]) > 8) drawing.raw.push(q);
    drawing.points = drawing.raw.slice(1);
    squad.hidden = true;
  });
  canvas.addEventListener('pointerup', () => {
    if (!drawing) return;
    const { id, raw } = drawing;
    drawing = null;
    if (raw.length < 2 || !usable()) return refresh();
    const path = route(raw[0], simplify(raw).slice(1, 13)), u = war.units[id];
    if (planning()) { if (army[id]) { army[id].path = path; play('pen'); } return changed(); }
    if (room().phase !== 'playing') tell('Savaş birazdan başlıyor, emri o zaman gönder.');
    else if (!u?.live || u.mode === 'gone') tell('Bu bölük artık yok.');
    else if (!info().riders) tell('Ulağın kalmadı, artık emir gönderemezsin.');
    else app.send({ t: 'order', id, path: path.map(([a, b]) => [round(a), round(b)]) });
    refresh();
  });
  canvas.addEventListener('pointercancel', () => { drawing = null; refresh(); });
  canvas.addEventListener('pointerleave', () => { pointer = null; });
  canvas.addEventListener('contextmenu', (e) => { e.preventDefault(); buying = moving = null; refresh(); });
  addEventListener('keydown', (e) => {
    if (!active() || e.target.closest?.('input')) return;
    if (e.key === 'Escape') { buying = moving = chosen = null; refresh(); }
    if ((e.key === 'Delete' || e.key === 'Backspace') && planning() && chosen !== null) sell(chosen);
  });
  addEventListener('resize', () => { if (active() || camping()) measure(); });

  // --- savaşın sesi ve haberleri ---------------------------------------------------------

  const heard = {}; // aynı ses üst üste binmesin
  function noise(name, x, vol, { gap = 0.07, dip = 1 } = {}) {
    const now = performance.now() / 1000;
    if (now < (heard[name] ?? -9) + gap) return;
    heard[name] = now;
    playAt(name, { vol, pan: max(-0.8, min(0.8, (x - W / 2) / (W / 2))), dip });
  }
  // Yürüyen bölüklerin ayak sesi, atların nalı, kazmacının çekici. Görmediğimiz düşman ses vermez
  function footsteps(dt) {
    if ((stride += dt) < 0.46) return;
    stride = 0;
    const going = war.units.filter((u) => u.men.some((m) => hypot(m.vx, m.vy) > 16)).sort((a, b) => b.live - a.live);
    for (const [name, list, vol] of [['hoof', going.filter((u) => u.type === 'horse'), 0.34], ['march', going.filter((u) => !['horse', 'spy'].includes(u.type)), 0.2]]) list.slice(0, 2).forEach((u) => noise(name, u.cx, vol * (0.55 + u.live / 20), { gap: 0 }));
    for (const u of war.units) if (u.type === 'builder' && u.live && u.busy) noise('hammer', u.cx, 0.3, { gap: 0.4 });
  }
  const report = (text, side) => app.toast(text, side ? 'them' : 'us');
  const whose = (u) => (u?.owner === me() ? '' : `${app.nameOf(u?.owner)}: `), name = (u) => TROOPS[u.type].name;
  const at = (e, extra) => view?.note({ type: e[0], x: e[1], y: e[2], ...extra });
  const HEAR = {
    clash: (e) => { at(e); noise(Math.random() < 0.55 ? 'clang' : 'thrust', e[1], 0.34, { gap: 0.06 }); },
    charge: (e) => { at(e); noise('slam', e[1], 0.6, { gap: 0.12 }); noise('shout', e[1], 0.42, { gap: 3 }); },
    brace: (e) => { at(e); noise('clang', e[1], 0.5, { gap: 0.05 }); },
    bow: (e) => noise('bow', e[1], 0.26, { gap: 0.09 }),
    boom: (e) => { at(e); noise('cannon', e[1], 0.75, { dip: 0.5 }); },
    blast: (e) => { at(e); noise('blast', e[1], 0.85, { dip: 0.4 }); },
    death: (e) => { at(e, { side: e[3], kind: e[4] }); noise('thud', e[1], 0.3, { gap: 0.09 }); },
    courierDown: (e) => { at(e, { side: e[3] }); noise('wail', e[1], 0.5, { gap: 0 }); const u = war.units[e[4]]; if (e[3]) report('Düşmanın ulağını vurdunuz, emri kayboldu', 0); else report(u?.owner === me() ? 'Ulağın vuruldu, emir kayboldu!' : `${whose(u)}ulağı vuruldu, emir kayboldu`, 1); },
    sent: (e) => { if (war.units[e[1]]?.owner === me()) play('bugle'); },
    delivered: (e) => { const u = war.units[e[1]]; if (u?.owner === me()) report(`Ulak vardı: ${name(u)} yeni emri uyguluyor`, 0); },
    noone: (e) => { if (war.units[e[1]]?.owner === me()) report('Ulak vardı ama emri alacak kimse kalmamıştı', 0); },
    rout: ([, id, side, type, x]) => { noise('wail', x ?? W / 2, side ? 0.35 : 0.6, { gap: 0.6 }); const low = TROOPS[type].name.toLocaleLowerCase('tr'), u = war.units[id]; report(side ? `Düşman ${low} bölüğü dağıldı` : u?.owner === me() ? `${TROOPS[type].name} bölüğün dağıldı, kaçıyor` : `${whose(u)}${low} bölüğü dağıldı`, 1 - side); },
    rally: (e) => { const u = war.units[e[1]]; if (u?.owner === me()) report(`${name(u)} bölüğün toparlandı`, 0); },
    bridge: (e) => report(e[1] ? 'Düşman dereye köprü kurdu' : 'Köprü hazır', e[1]),
    wall: (e) => { if (war.units[e[1]]?.owner === me()) report('Barikatın hazır', 0); },
    seal: (e) => { if (holder === e[1]) return; holder = e[1]; play('stamp'); noise('shout', e[1] ? W : 0, 0.5, { gap: 4 }); report(e[1] ? 'Mühür düşmanın elinde' : 'Mühür sizde', e[1]); },
    law: ([, rule, what, depth, x, y]) => { app.flashLaw(rule); if (depth > 1) play('chain', depth); if (x === undefined) return; view?.cry(FERMAN_WHAT[what].shout, x, y); if (['swap', 'jump', 'defect'].includes(what)) play('swap'); },
  };
  // Müziğin heyecanı: kaç bölük çarpışıyor, zafer ya da süre ne kadar yakın
  function warmUp(dt) {
    const alive = war.units.filter((u) => u.live && u.mode !== 'gone'), busy = alive.filter((u) => u.fight || u.calm < 1.5).length;
    heat += (min(1, busy / max(3, alive.length * 0.55)) - heat) * min(1, dt * 0.7);
  }
  function mood() {
    if (room()?.phase !== 'playing' || !war) return { state: 'plan', heat: 0, close: 0 };
    const held = war.holder >= 0 ? war.hold[war.holder] / HOLD_WIN : 0;
    return { state: 'war', heat, close: max(0, min(1, max((held - 0.55) / 0.4, 1 - (LIMIT - war.t) / 18))) };
  }

  // --- yazılar -------------------------------------------------------------------------

  function tell(text) { said = text; hint(); }
  function hint() {
    const { phase } = room(), u = planning() && chosen !== null ? army[chosen] : null, T = TROOPS[buying], waiting = room().players.filter((p) => !p.ready && p.on && !p.bot && info().in);
    const text = said || (!shown() ? 'Harita hazırlanıyor' : !playing() ? (planning() || phase === 'playing' ? 'Sonraki savaşta ordunun başına geçeceksin' : '') : planning()
      ? moving !== null ? 'Yeni yerine tıkla' : buying ? `${T.name}: ${T.good}. ${T.bad}. Kendi alanına tıkla` : !army.length ? 'Aşağıdan bir asker seç, sonra soldaki alana tıkla'
        : self()?.ready ? `Hazırsın, bekleniyor: ${waiting.map((p) => p.name).join(', ')}` : u && !u.path.length ? 'Bölükten haritaya doğru sürükle, yürüyeceği yolu çiz' : army.some((x) => x.path.length) ? '' : 'Yolunu çizmediğin bölük yerinde bekler'
      : phase === 'playing' && war?.t < 9 && info().riders === total ? `Emir vermek için bir bölükten sürükle. Emri ulak götürür, ${info().riders} hakkın var` : '');
    if (hintBox.textContent !== text) hintBox.textContent = text;
    hintBox.hidden = !text || phase === 'roundEnd';
  }
  // Seçili bölüğün ayarları. Haritanın altında durur; bölük de alttaysa üste geçer, orduyu kapatmasın
  function squadBox() {
    const u = planning() && chosen !== null && moving === null ? army[chosen] : null;
    squad.hidden = !u;
    if (!u) return;
    const id = chosen, set = (text, fn, on) => h('button', { type: 'button', 'aria-pressed': on === undefined ? null : String(on), onclick: () => { said = ''; fn(); changed(); } }, text);
    squad.replaceChildren(...[
      h('strong', {}, `${'★'.repeat(u.rank)} ${TROOPS[u.type].name}`.trim()),
      u.path.length && h('div', { class: 'when' }, 'Yola çıkış', h('div', { class: 'seg', role: 'group', 'aria-label': 'Ne zaman yürüsün' }, ...WAITS.map((w) => set(w ? `${w}. sn` : 'Hemen', () => { u.wait = w; }, round(u.wait / 10) * 10 === w)))),
      u.path.length && set('Yolu sil', () => { u.path = []; u.wait = 0; }),
      set('Yerini değiştir', () => { moving = id; }),
      h('button', { type: 'button', onclick: () => sell(id) }, `Geri ver, +${costOf(u)}₺`),
      u.path.length && u.type !== 'builder' && wades(u) && h('span', { class: 'note' }, 'Yolu dereden geçiyor: suda yavaşlar ve daha çok yara alır'),
    ].filter(Boolean));
    dock.classList.toggle('top', u.y > H * 0.7);
  }
  // Orduya geri çağrılmamış gaziler
  function veterans() {
    const idle = playing() ? info().vets.filter((v) => !army.some((u) => u.vet === v.id)) : [], key = idle.map((v) => `${v.id}${v.type}${v.rank}`).join() + (money() < 100 ? money() : '');
    vetsBox.hidden = !planning() || !idle.length;
    if (vetsBox.dataset.key === key) return;
    vetsBox.dataset.key = key;
    vetsBox.replaceChildren(h('span', {}, 'Çadırda bekleyen gaziler'), ...idle.map((v) => h('button', { type: 'button', disabled: money() < TROOPS[v.type].price / 2, onclick: () => { said = ''; buying = null; if (enroll({ ...v, vet: v.id })) { chosen = army.length - 1; play('stamp'); changed(); } else tell('Burada yer kalmadı.'); } }, `${'★'.repeat(v.rank)} ${TROOPS[v.type].name}, ${TROOPS[v.type].price / 2}₺`)));
  }
  let rows = [];
  function ranks() { // savaşta kendi bölüklerin
    const mine = (war?.units ?? []).filter((u) => u.owner === me());
    if (rows.length !== mine.length || rows.some((r, i) => r.id !== mine[i].id || r.type !== mine[i].type)) {
      rows = mine.map(({ id, type, rank }) => { const face = h('canvas'), note = h('span'), el = h('button', { type: 'button', class: 'squad', onclick: () => { chosen = chosen === id ? null : id; refresh(); } }, face, h('b', {}, TROOPS[type].name, rank > 0 && h('em', {}, ' ' + '★'.repeat(rank))), note); view?.portrait(face, type); return { id, type, el, note }; });
      ranksBox.replaceChildren(...rows.map((r) => r.el));
      measure();
    }
    rows.forEach(({ el, note }, i) => {
      const u = mine[i], gone = !u.live || u.mode === 'gone', text = !u.live ? 'yok oldu' : u.mode === 'gone' ? 'kaçtı' : `${u.live}/${u.n}, ${u.side ? 'karşı tarafta' : u.ice ? 'dondu' : u.mode === 'rout' ? 'kaçıyor' : u.fight || u.calm < 1 ? 'çatışıyor' : u.mode === 'march' ? 'yürüyor' : u.mode === 'wait' ? `${ceil(u.wait)} sn sonra` : 'bekliyor'}`;
      if (note.textContent !== text) note.textContent = text;
      el.dataset.state = gone ? 'gone' : u.side ? 'rout' : u.mode;
      el.setAttribute('aria-pressed', String(chosen === u.id));
    });
    ranksBox.hidden = !rows.length;
  }
  const time = (s) => `${floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  function score() {
    const left = max(0, ceil(LIMIT - (war?.t ?? 0)));
    lanes.forEach((el, s) => { const held = war?.hold[s] ?? 0, text = `${s ? 'Düşman' : 'Siz'} ${floor(held)}/${HOLD_WIN} sn`; el.style.setProperty('--k', min(1, held / HOLD_WIN)); if (el.lastChild.textContent !== text) el.lastChild.textContent = text; });
    clock.textContent = time(left);
  }
  function countdown() { // Hazırım düğmesindeki süre
    const text = `${self()?.ready ? 'Hazırsın' : 'Hazırım'} ${time(ceil(app.left() / 1000))}`;
    if (go.textContent !== text) go.textContent = text;
  }

  function refresh() {
    if (!active()) return camping() && measure();
    const r = room(), f = info(), plan = planning(), fight = FIGHT.includes(r.phase), team = self()?.team ?? 0;
    rebuild();
    head.replaceChildren(h('h1', {}, `${r.round}. savaş`), h('span', {}, land().name), h('b', { class: 'tally', 'aria-label': `${TEAMS[team]} ${f.wins[team]}, ${TEAMS[1 - team]} ${f.wins[1 - team]}` }, h('i', { class: `t${team}` }, String(f.wins[team])), h('i', { class: `t${1 - team}` }, String(f.wins[1 - team]))));
    deal.hidden = !plan || !playing(); orders.hidden = !fight || !playing(); bar.querySelector('#lanes').hidden = !fight;
    bar.classList.toggle('fight', fight);
    troops.classList.toggle('off', !plan || !playing()); ranksBox.classList.toggle('off', !fight);
    purse.textContent = `${money()}₺`;
    again.hidden = !before; wipe.disabled = !army.length;
    go.setAttribute('aria-pressed', String(!!self()?.ready));
    news.hidden = !plan || (!r.newRule && !f.final);
    if (!news.hidden) news.replaceChildren(...[f.final && h('b', {}, 'Karar savaşı: kazanan maçı alır, yasaların etkisi iki kat. '), r.newRule && h('b', {}, 'Yeni yasa: '), ...(r.newRule ? app.lawText(r.newRule) : [])].filter(Boolean));
    for (const [type, card] of cards) { card.setAttribute('aria-pressed', String(buying === type)); card.classList.toggle('dear', money() < TROOPS[type].price); }
    if (plan) countdown();
    squadBox(); veterans();
    if (fight) { ranks(); score(); orders.replaceChildren('Ulak', ...Array.from({ length: max(f.riders, total) }, (_, i) => h('i', { class: i < f.riders ? '' : 'used' }))); }
    hint();
    measure();
  }
  let total = 0; // savaşın başındaki ulak hakkı

  // --- oda bilgisi ------------------------------------------------------------------------

  function onRoom() {
    const r = room();
    document.body.classList.toggle('war', active());
    document.body.dataset.team = self()?.team ?? 0;
    if (r.mode !== 'ferman') { document.body.classList.remove('camp'); return; }
    const team = self()?.team ?? 0, was = stage;
    if (team !== seat) { seat = team; sitAt(team); faces(); }
    stage = active() ? `${r.round}${r.phase}` : '';
    if (!active()) { if (was) { front.reset(); scars.length = 0; view?.clear(); demo = null; before = null; } war = null; return measure(); }
    const fresh = stage !== was;
    if (planning()) {
      mates = new Map(info().plans.filter((p) => p.id !== me()).map((p) => [p.id, p.units]));
      if (fresh) { // kendi planım yalnızca ilk girişte sunucudan alınır, sonrası bende
        army = (info().plans.find((p) => p.id === me())?.units ?? []).map((u) => ({ ...u, path: u.path.map((q) => [...q]) }));
        view?.clear(); front.reset(); scars.length = 0;
        total = info().riders;
      }
    }
    if (fresh) {
      chosen = buying = moving = drawing = null; said = ''; pointer = null;
      if (r.phase === 'countdown') { clearTimeout(posting); posting = 0; before = army.length ? army : null; total = max(total, info().riders); holder = -1; heat = 0; rows = []; play('horn'); }
      if (r.phase === 'playing') play('shout', 0.5);
    }
    if (!planning() && !war) war = front.war;
    refresh();
  }
  function plan({ id, units }) { if (planning()) { mates.set(id, units); refresh(); } } // arkadaşın planı değişti

  // --- kare ------------------------------------------------------------------------------

  const generals = (cheer) => { const teams = room().players.filter((p) => p.on), us = self()?.team ?? 0, won = cheer ? room().last?.winner : null; return teams.map((p) => ({ side: p.team === us ? 0 : 1, name: p.name, color: COLORS[p.color].hex, glad: won === p.team, sad: won != null && won !== p.team })); };

  function draw(now, dt) {
    const r = room(), { phase } = r, f = info();
    warm();
    prepare();
    if (planning()) countdown();
    else {
      war = front.show(now, dt, land(), f, (e) => HEAR[e[0]]?.(e));
      const crowd = r.players.filter((p) => p.team === self()?.team).length > 1, team = new Map(r.players.map((p) => [p.id, p]));
      for (const u of war.units) { u.tag = !u.side && u.owner !== me(); u.mark = crowd && team.has(u.owner) ? COLORS[team.get(u.owner).color].hex : null; }
      if (phase === 'playing') { warmUp(dt); footsteps(dt); }
      if ((slow += dt) > 0.12) { slow = 0; if (FIGHT.includes(phase)) { score(); ranks(); hint(); } }
    }
    if (!shown() || !war) return;
    let ghost = null, ranges = [];
    const kind = planning() ? (moving !== null ? army[moving]?.type : buying) : null;
    if (kind && pointer) { const spot = pointer[0] <= ZONE + 20 && settle(pointer, moving ?? -1), [x, y] = spot || pointer; ghost = { type: kind, ok: !!spot, men: new War({ armies: [[{ type: kind, x, y }], []], land: land() }).men }; }
    const u = planning() && chosen !== null ? war.units[chosen] : null, reach = u && TROOPS[u.type].range, [ex, ey] = u?.path.at(-1) ?? [u?.x, u?.y];
    if (reach) ranges = [{ x: ex, y: ey, r: reach }]; else if (ghost && TROOPS[kind].range) ranges = [{ x: ghost.men[0].u.x, y: ghost.men[0].u.y, r: TROOPS[kind].range }];
    view.draw({ war, planning: planning(), drawing, chosen, ghost, now, dt, reveal: war.open, eta, ranges, generals: generals(!FIGHT.slice(0, 2).includes(phase) && !planning()) });
  }

  // Lobinin arkasındaki savaş. Zemin hazır olana dek öbür modlardaki sahne durur
  function camp(now, dt) {
    document.body.classList.toggle('camp', camping() && shown());
    if (!camping()) return false;
    warm();
    prepare();
    if (!shown()) return false;
    if (demo?.land !== land() || demo.war.over && (demo.rest += dt) > 3) {
      const seed = floor(Math.random() * 1e9), rng = dice(seed);
      view.clear();
      demo = { land: land(), rest: 0, acc: 0, war: new War({ armies: [rivalArmy(rng, 0, { land: land() }).army, rivalArmy(rng, 1, { land: land() }).army], seed, land: land() }) };
    }
    demo.acc = min(0.1, demo.acc + dt);
    while (demo.acc >= TICK && !demo.war.over) { demo.acc -= TICK; for (const o of [...demo.war.men, ...demo.war.couriers]) { o.px = o.x; o.py = o.y; } demo.war.step(TICK); }
    for (const e of demo.war.events.splice(0)) view.note(e);
    view.draw({ war: demo.war, now, dt, mix: demo.war.over ? 1 : demo.acc / TICK, reveal: true, generals: generals(room().phase === 'final') });
    return true;
  }

  // --- öbür ekranlar -------------------------------------------------------------------------

  // Yan panonun başlığı, tıklayınca açılıp kapanır
  const fold = (id, text) => h('button', { type: 'button', class: 'fold', key: `pano-${id}`, 'aria-expanded': String(!document.body.classList.contains(`shut-${id}`)), onclick: (e) => { folds[id] = document.body.classList.contains(`shut-${id}`); measure(); e.currentTarget.setAttribute('aria-expanded', String(folds[id])); } }, text);

  function scores() {
    const r = room(), team = self()?.team ?? 0, plan = r.phase === 'plan';
    return [h('h2', {}, fold('scores', 'Komutanlar')), ...[team, 1 - team].flatMap((t) => [
      h('h3', { class: `t${t}` }, TEAMS[t], h('strong', { title: 'kazandığı savaş' }, String(info().wins[t]))),
      h('ol', {}, r.players.filter((p) => p.team === t).sort((a, b) => b.score - a.score || a.deaths - b.deaths).map((p) => h('li', { class: [!p.on && 'off', p.id === me() && 'me'].filter(Boolean).join(' ') },
        dot(p.color), h('b', {}, p.name), !p.bot && p.on && h('span', { class: 'ping', 'data-ping': p.id }), app.reportButton(p),
        plan && !p.bot ? h('em', {}, p.ready ? 'hazır' : 'kuruyor') : h('strong', { title: 'vurduğu / kaybettiği asker' }, `${p.score}/${p.deaths}`))))])];
  }

  function result(trial) {
    const { last, players } = room(), f = info(), us = self()?.team ?? 0, them = 1 - us, won = last.winner === us, done = f.wins.some((w) => w >= WIN_WARS), of = ([a, b]) => `${a} / ${b}`;
    const row = (text, list, fmt = String) => [h('dt', {}, text), h('dd', { class: `t${us}` }, fmt(list[us])), h('dd', { class: `t${them}` }, fmt(list[them]))];
    return h('div', { class: 'slip result tablet' },
      h('b', {}, `${won ? 'Savaş sizin' : 'Savaş onların'}: ${f.wins[us]} - ${f.wins[them]}`),
      h('p', {}, WHY[last.why][won ? 0 : 1]),
      h('dl', {}, h('dt'), h('dd', {}, 'Siz'), h('dd', {}, 'Düşman'), ...row('Mührü tuttuğu süre', last.hold, (n) => `${n} sn`), ...row('Düşen asker', last.fallen, of), ...row('Dağılan bölük', last.routs), ...row('Yerine varan ulak', last.riders, of), ...row('Gazi olan bölük', last.vets)),
      !done && playing() && h('p', {}, `Savaş payın ${f.spoils}₺. Yasaya rüşvet de verebilirsin, sonraki orduna da ekleyebilirsin.`),
      h('span', {}, done ? `Maçı ${TEAMS[last.winner]} aldı.` : `${trial ? 'Önce mahkeme toplanıyor. ' : ''}Yasayı yazacak: ${players.find((p) => p.id === last.loser)?.name ?? '?'}.`));
  }

  const how = () => [
    ['Ordu', 'Takımın parası komutanlara bölünür. Aşağıdan asker seç, kendi alanına kur.'],
    ['Yol', 'Bölükten sürükleyip yürüyeceği yolu çiz. Düşman planını göremez.'],
    ['Emir', 'Savaş başlayınca emri ulak götürür. Ulak vurulursa emir de kaybolur.'],
    ['Zafer', `Ortadaki mührü toplam ${HOLD_WIN} saniye tut ya da düşman ordusunu dağıt.`],
    ['Gaziler', 'En az yarısı sağ dönen bölük, sonraki savaşa yıldızlı ve yarı fiyatına gelir.'],
    ['Yasa', 'Kaybeden takımda en çok kayıp veren yazar, iki orduyu da bağlar.'],
    ['Maç', `${WIN_WARS} savaş kazanan takım alır.`],
  ].flatMap(([k, text]) => [h('dt', {}, k), h('dd', {}, text)]);

  return {
    active, draw, camp, onRoom, plan, scores, result, how, mood, fold, front,
    frame: (snap) => front.push(snap),
    resync: () => front.resync(),
    reset() { front.reset(); front.tour = null; stage = ''; },
    look: () => choice,
    setLook(id) { choice = id; localStorage.setItem('ferman-gorunum', id); },
    get view() { return view; }, get army() { return army; }, get war() { return war; }, // denemek ve ölçmek için
  };
}
