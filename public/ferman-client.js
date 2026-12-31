// FERMAN'ın tarayıcı tarafı: ihale, ordu kurma, yol çizme, savaşı izleyip ulakla emir ve kese gönderme.
import { keep, onAdopt } from './prefs.js';
import { COLORS, MARK } from './shared.js';
import { Marks } from './marks.js';
import { TEAMS } from './pvp.js';
import { H, MAPS, W, ZONE, detour, inWater } from './ferman/land.js';
import { HOLD_WIN, LIMIT, RAISE, SHOP, TICK, TROOPS, WAVER, War, dice, swears } from './ferman/war.js';
import { rivalArmy } from './ferman/rival.js';
import { FERMAN_WHAT, MAX_MERCS, MAX_PATH, RIDER_EVERY, WIN_WARS, costOf, costs, recall } from './ferman/rules.js';
import { sitAt } from './ferman/view.js';
import { Miniature } from './ferman/look-miniature.js';
import { Table } from './ferman/look-table.js';
import { Front } from './ferman/front.js';
import { Unled, lacks } from './ferman/idle.js';
import { sketch } from './ferman/scenery.js';
import { field, prepareField } from './sefer/air.js';
import { book, drawTome } from './sefer/book.js';
import { cry } from './sefer/crier.js';
import { decreed, edict } from './sefer/edict.js';
import { folio, ratio } from './sefer/folio.js';
import { warm } from './ferman/noise.js';
import { chooserOf } from './evening.js';
import { checkNow, onWipe } from './vault.js';
import { dot, h } from './dom.js';
import { play, playAt, unlock } from './sound.js';
const { hypot, max, min, round, ceil, floor, abs } = Math;

const $ = (id) => document.getElementById(id);
const LOOKS = { minyatur: Miniature, masa: Table }, WAITS = [0, 10, 20];
const FIELD = ['tender', 'plan', 'countdown', 'playing', 'roundEnd', 'picking', 'court'], FIGHT = ['countdown', 'playing', 'roundEnd'];
const WHY = {
  seal: [`Mührü toplam ${HOLD_WIN} saniye tuttunuz.`, `Düşman mührü toplam ${HOLD_WIN} saniye tuttu.`],
  time: ['Süre bitti, mührü daha uzun tutan sizdiniz.', 'Süre bitti, düşman mührü daha uzun tuttu.'],
  worth: ['Süre bitti, sahada daha güçlü bir ordunuz kaldı.', 'Süre bitti, düşmanın sahada daha güçlü bir ordusu kaldı.'],
  rout: ['Düşman ordusunda savaşacak bölük kalmadı.', 'Savaşacak bölüğünüz kalmadı.'],
  yield: ['Düşman pes etti.', 'Pes ettiniz.'],
};

// Haritayı görerek seçmek için küçük çizimleri
export function mapPicker(app) {
  const r = app.room(), host = chooserOf(r) === app.me().id, charts = Object.values(MAPS);
  return [h('h3', {}, 'Harita'), h('div', { class: 'charts many', role: 'group', 'aria-label': 'Harita' }, [null, ...charts].map((m) => h('button', {
    type: 'button', class: 'chart-pick', key: `harita-${m?.id ?? null}`, disabled: !host, title: m?.note ?? 'Her savaş başka haritada', 'aria-pressed': String(r.map === (m?.id ?? null)), onclick: () => app.send({ t: 'map', map: m?.id ?? null }),
  }, m ? sketch(m) : h('i', {}, ...charts.map(sketch)), m?.name ?? 'Sırayla')))];
}
export const how = () => [
  ['İhale', 'Her savaştan önce tek bir özel birlik satılır. Zarfına çok koyan takım alır.'],
  ['Ordu', 'Takımın parası komutanlara bölünür. Aşağıdan asker seç, kendi alanına kur.'],
  ['Yol', 'Bölükten sürükleyip yürüyeceği yolu çiz. Düşman planını göremez.'],
  ['Emir', `Savaş başlayınca emri ulak götürür. Vurulursa emir kaybolur, ${RIDER_EVERY} saniyede yeni ulak gelir.`],
  ['İşaret', 'F ya da tekerleğe bas; imlecin yerini yalnızca takımına gösterir.'],
  ['Sarsılma', `Çok kayıp veren bölük kaçmadan önce ${WAVER} saniye sarsılır. O arada ulak ya da mehter yetişirse, ya da düşman çekilirse kalır.`],
  ['Ölümüne diren', 'Savaşta bölüğüne tıkla, bir ulakla bu emri yolla: son askerine kadar kaçmaz. Savaşta tek bölüğe verilir, o bölük gazi olmaz.'],
  ['Paralı asker', 'Ucuz ve güçlüdür. Savaşta düşmanınkine tıkla, daha çok para gönder, sana geçsin.'],
  ['Zafer', `Ortadaki mührü toplam ${HOLD_WIN} saniye tut ya da düşman ordusunu dağıt.`],
  ['Gaziler', 'En az yarısı sağ dönen bölük, sonraki savaşa yıldızlı ve yarı fiyatına gelir.'],
  ['Yasa', 'Kaybeden takımda en çok kayıp veren yazar, iki orduyu da bağlar.'],
  ['Maç', `${WIN_WARS} savaş kazanan takım alır.`],
];

// app: { room(), me(), send(m), toast(text, kind), nameOf(id), flashLaw(id), lawText(r), left(), reportButton(p) }
export function createFerman(app) {
  const canvas = $('field'), room = () => app.room(), me = () => app.me()?.id, info = () => room()?.ferman, self = () => room()?.players.find((p) => p.id === me());
  const active = () => !!info() && FIELD.includes(room().phase);
  const planning = () => active() && room().phase === 'plan', selling = () => active() && room().phase === 'tender';
  let expected = null; // geçişten önce zemini hazırlanan lobi: { map }
  const camping = () => !!expected || (room()?.mode === 'ferman' && ['lobby', 'final'].includes(room().phase)); // lobinin ve gazetenin arkasında iki bot ordusu çarpışır
  const charts = Object.values(MAPS);
  let sight = floor(Math.random() * charts.length); // lobide sırayla gösterilen harita
  const land = () => MAPS[expected ? expected.map : info()?.map ?? room()?.map] ?? charts[sight];
  const later = () => (camping() ? ((expected ?? room()).map ? null : charts[(sight + 1) % charts.length]) : planning() || selling() ? MAPS[info().next] : null); // zemini önceden hazırlanacak harita
  const front = new Front();

  const savedLook = () => (LOOKS[localStorage.getItem('ferman-gorunum')] ? localStorage.getItem('ferman-gorunum') : 'harita');
  let choice = savedLook(); // kişisel görünüm
  onAdopt(() => { choice = savedLook(); });
  let army = [], mates = new Map(), before = null; // planım, arkadaşlarımınki, geçen savaştaki ordum
  let war = null, demo = null, stage = ''; // çizilen savaş; stage: ekranın hangi savaşın hangi evresinde olduğu
  let chosen = null, buying = null, moving = null, drawing = null, pointer = null, said = '', holder = -1, heat = 0, stride = 0, slow = 0, seat = 0, posting = 0;
  const flags = { up: [], down: null, at: 0 }; // ordunun sancakları
  const unled = new Unled(); // savaşa emirsiz giren bölüklerim
  let gift = false, drew = false, marked = false; // ipuçları için: ordum hazır mı geldi, yol çizdim mi, işaret koydum mu
  let mustered = true, asked = false, plead = -9e9, late = false; // mustered: savaşın başında sayıldı, asked: Hazırım'da uyarıldım, late: süre biterken uyarıldım
  const idle = () => (planning() && playing() ? army.flatMap((u, i) => (lacks(u) ? [i] : [])) : []); // yolu çizilmemiş bölüklerim
  const ASK = 25; // savaşta soru balonları bu saniyeye kadar durur, sonrası yalnızca alttaki listede yazar
  let tread = 0; // görünen askerlerin ne kadarı yürüyor
  const folds = {}; // yan panolar: elle açılıp kapananlar

  const money = () => (info()?.money ?? 0) - costs(army);
  const playing = () => !!info()?.in;

  // --- panolar ------------------------------------------------------------------------

  const lane = () => h('div', { class: 'lane' }, h('i'), h('span'));
  const lanes = [lane(), lane()], clock = h('div', { id: 'clock' }), head = h('div', { id: 'war-head', class: 'pano' }), purse = h('strong');
  const button = (text, onclick, cls = '') => h('button', { type: 'button', class: cls, onclick: () => { unlock(); said = ''; onclick(); } }, text);
  const again = button('Geçen ordum', () => levy(before)), ready = button('Hazır ordu kur', () => levy(null)), wipe = button('Temizle', () => { army = []; chosen = buying = moving = null; changed(); }), go = button('Hazırım', () => { if (!self()?.ready && !asked && idle().length) return remind(); flush(); app.send({ t: 'ready' }); }, 'go'), lost = button('', () => { const list = idle(); chosen = list.find((i) => i > (chosen ?? -1)) ?? list[0] ?? null; buying = moving = null; refresh(); }, 'lost');
  const deal = h('div', { id: 'deal', class: 'pano' }, h('div', { id: 'purse' }, 'Bütçe ', purse), again, ready, wipe, lost, go), orders = h('div', { id: 'orders', class: 'pano' });
  const lot = h('section', { id: 'tender', class: 'pano' });
  const news = h('p', { id: 'decree' }), hintBox = h('p', { id: 'prompt' }), squad = h('div', { id: 'squad', class: 'pano' }), dock = h('div', { id: 'dock' }, hintBox, squad);
  const troops = h('div', { id: 'troops', class: 'pano' }), ranksBox = h('div', { id: 'ranks', class: 'pano' }), vetsBox = h('div', { id: 'vets', class: 'pano' });
  const bar = h('header', { id: 'war-bar' }, head, h('div', { id: 'lanes', class: 'pano' }, lanes[0], clock, lanes[1]), h('div', { id: 'war-side' }, deal, orders, h('button', { type: 'button', id: 'war-set', popovertarget: 'tune' }, 'Ayarlar')));
  $('war').append(h('i', { id: 'fuse' }), bar, news, lot, dock, h('footer', { id: 'tray' }, vetsBox, h('div', { id: 'deck' }, troops, ranksBox)));

  const cards = SHOP.map((type) => {
    const T = TROOPS[type], face = h('canvas'), card = h('button', { type: 'button', class: 'troop', key: `asker-${type}`, 'aria-pressed': 'false' }, face, h('strong', {}, T.name), h('span', { class: 'price' }, `${T.price}₺, ${T.n} asker`), h('span', { class: 'good' }, T.good), h('span', { class: 'bad' }, T.bad));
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
    const look = choice !== 'harita' ? choice : camping() ? 'minyatur' : map.look, key = `${look}/${map.id}`;
    if (!made.has(key)) made.set(key, Object.assign(new LOOKS[look](canvas), { land: map, look, scars }));
    return made.get(key);
  }
  const shown = () => view?.land === land(); // başka haritaya geçerken eski resim durur

  // Pencereye ve panolara göre savaş alanının yeri. Savaşta panolar değişse de harita yerinde kalır
  function measure() {
    if (camping()) return;
    const top = bar.getBoundingClientRect().bottom, deck = troops.getBoundingClientRect().top, tray = (planning() && !vetsBox.hidden ? vetsBox : planning() || selling() ? troops : ranksBox).getBoundingClientRect(), snug = (v) => ceil(v / 4) * 4, edge = innerWidth < 900 ? 8 : 24, css = document.body.style;
    if (planning() || selling() || !frame || frame.w !== innerWidth || frame.h !== innerHeight) {
      const now = { w: innerWidth, h: innerHeight, pad: { l: edge, r: edge, t: snug(top + 6), b: snug(innerHeight - deck + 6) } };
      if (JSON.stringify(now) !== JSON.stringify(frame)) frame = now;
    }
    const k = min((frame.w - edge * 2) / W, (frame.h - frame.pad.t - frame.pad.b) / H), side = (innerWidth - W * k) / 2; // haritanın yanında kalan boşluk
    css.setProperty('--ust', `${round(top)}px`); css.setProperty('--alt', `${round(innerHeight - (tray.height ? tray.top : deck))}px`); css.setProperty('--yan', `${round(max(196, min(270, side - 22)))}px`);
    for (const name of ['laws', 'scores']) document.body.classList.toggle(`shut-${name}`, !(folds[name] ?? side > 208));
  }
  // Her karede birkaç milisaniye: önce ekranda görünecek zemin, sonra sıradaki haritanınki. Ötekiler bellekte tutulmaz
  function prepare() {
    if (!frame) measure();
    const yard = camping() ? { w: innerWidth, h: innerHeight, pad: { l: 24, r: 24, t: 24, b: 24 } } : frame; // lobide pano yoktur, harita bütün ekranı kullanır
    const want = viewOf(land()), next = !expected && later() && viewOf(later()), key = `${yard.w}x${yard.h}/${JSON.stringify(yard.pad)}`;
    if (next) for (const [k, v] of made) if (![want, next, view].includes(v)) { made.delete(k); runs.delete(v); v.release(); }
    for (const v of next ? [want, next] : [want]) {
      let run = runs.get(v);
      if (run?.key !== key) runs.set(v, (run = { key, steps: v.stage(yard.w, yard.h, yard.pad), done: false }));
      if (!run.done) {
        const end = performance.now() + (expected ? 14 : v !== want ? 4 : camping() || view === v ? 12 : $('ride') ? 7 : 26);
        do run.done = run.steps.next().done; while (!run.done && performance.now() < end);
        if (run.done && v === want && !expected && !app.busy()) wear(v);
        return run.done;
      }
      if (v === want && view !== v && !expected && !app.busy()) wear(v); // damga basılırken panonun rengi değişmesin
    }
    return true;
  }
  // Lobiye geçmeden önce zeminini boyar; hazırsa true
  function ahead(map) {
    expected = { map };
    warm();
    const done = prepare();
    expected = null;
    return done;
  }
  function wear(v) {
    const other = view !== v;
    checkNow();
    if (other) { v.restain(); v.air = new Set(war?.shots); v.dim = view?.dim ?? 0; }
    v.show(); view = v;
    document.body.dataset.look = v.look;
    if (other) faces();
    refresh();
  }
  onWipe(() => { runs.clear(); for (const v of made.values()) v.spoil(); faces(); delete lot.dataset.key; if (room()) refresh(); });
  function faces() { for (const [type, , face] of cards) view?.portrait(face, type); rows = []; ranksBox.replaceChildren(); vetsBox.dataset.key = ''; }

  // --- plan ---------------------------------------------------------------------------

  const allies = () => [...mates].flatMap(([id, units]) => units.map((u) => ({ ...u, owner: id })));
  function rebuild() {
    if (!planning()) return;
    war = new War({ armies: [[...army.map((u) => ({ ...u, owner: me() })), ...allies()], []], seed: 1, land: land() });
    for (const u of war.units) if (u.owner !== me()) { u.tag = true; u.mark = COLORS[room().all.find((p) => p.id === u.owner)?.color ?? 7].hex; }
  }
  // Emirsiz bölük varken Hazırım'a basılınca bir kez sorar
  function remind() {
    const list = idle();
    asked = true; plead = performance.now(); buying = moving = null; chosen = list[0];
    refresh();
    tell(list.length === army.length ? 'Hiçbir bölüğüne emir vermedin. Böyle iyiyse Eminim\'e bas' : `${list.length} bölüğün emirsiz. Yolunu çiz ya da böyle iyiyse Eminim\'e bas`);
  }
  function changed() { asked = false; refresh(); if (!posting) posting = setTimeout(flush, 120); }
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
  const crowded = (type) => TROOPS[type].hired && army.filter((u) => TROOPS[u.type].hired).length >= MAX_MERCS;
  function enroll(u) { // yer ve para varsa orduya katar
    const spot = army.length < info().cap && !crowded(u.type) && costOf(u) <= money() && settle([u.x, u.y]);
    if (!spot) return false;
    army.push({ type: u.type, x: spot[0], y: spot[1], path: u.path?.length ? route(spot, u.path) : [], wait: u.wait ?? 0, vet: u.vet ?? null, rank: u.rank ?? 0, prize: !!u.prize, stay: !!u.stay });
    return true;
  }
  function buy(type, p, vet = null) {
    if (p[0] > ZONE + 20) return tell('Yalnızca kendi alanına, soldaki renkli bölüme kurabilirsin.');
    if (money() < (vet ? TROOPS[type].price / 2 : TROOPS[type].price)) return tell('Paran buna yetmiyor.');
    if (army.length >= info().cap) return tell(`En çok ${info().cap} bölük kurabilirsin.`);
    if (crowded(type)) return tell(`En çok ${MAX_MERCS} paralı asker bölüğü tutabilirsin.`);
    if (!enroll({ type, x: p[0], y: p[1], vet: vet?.id ?? null, rank: vet?.rank ?? 0 })) return tell('Burada yer kalmadı.');
    play('stamp');
    chosen = army.length - 1;
    if (money() < TROOPS[type].price || crowded(type)) buying = null;
    changed();
  }
  // Hazır ordu ya da geçen savaştaki ordu; gaziler uygun bölüklerin yerine geçer
  function levy(old) {
    const { vets } = info(), seed = floor(Math.random() * 1e9), cash = info().money;
    let units = old && recall(old, vets);
    for (let b = cash + vets.length * 75; !units && b > 60; b -= 30) { const list = recall(rivalArmy(dice(seed), 0, { land: land(), budget: b }).army, vets); if (costs(list) <= cash) units = list; }
    army = [];
    for (const u of units ?? []) enroll({ ...u, stay: old ? u.stay : !u.path.length, wait: old ? u.wait : u.wait > 14 ? 20 : u.wait > 5 ? 10 : 0 });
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
  // Parayla alınabilecek düşman bölüğü
  const forSale = (u) => !!u && u.side === 1 && u.home === 1 && u.fee > 0 && u.live > 0 && u.mode !== 'gone';
  const hireling = ([x, y]) => war.units.filter((u) => forSale(u) && hypot(u.cx - x, u.cy - y) < 62).sort((a, b) => hypot(a.cx - x, a.cy - y) - hypot(b.cx - x, b.cy - y))[0];
  // Takım işareti: F ya da orta tuş. Görünen düşman bölüğünün üstündeyse onu işaretler
  const marks = new Marks();
  function place(at) {
    if (!at || !usable()) return;
    const foe = planning() ? null : war.units.filter((u) => u.side && u.live && !u.hidden && u.mode !== 'gone' && hypot(u.cx - at[0], u.cy - at[1]) < 62).sort((a, b) => hypot(a.cx - at[0], a.cy - at[1]) - hypot(b.cx - at[0], b.cy - at[1]))[0];
    marked = true; app.send({ t: 'mark', x: round(foe?.cx ?? at[0]), y: round(foe?.cy ?? at[1]), foe: !!foe });
  }
  canvas.addEventListener('mousedown', (e) => { if (e.button === 1) { e.preventDefault(); place(world(e)); } });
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
    const hired = !u && !planning() && hireling(p);
    if (hired) { chosen = hired.id; return refresh(); }
    if (u) { chosen = u.id; buying = null; canvas.setPointerCapture(e.pointerId); drawing = { id: u.id, from: { x: u.cx, y: u.cy }, start: p, points: [], raw: [] }; return refresh(); }
    if (planning() && buying) return buy(buying, p);
    chosen = null;
    refresh();
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!usable()) return;
    const p = (pointer = world(e));
    canvas.classList.toggle('placing', planning() && !!(buying || moving !== null)); canvas.classList.toggle('grab', !buying && !!(under(p) || (!planning() && hireling(p)))); canvas.classList.toggle('drawing', !!drawing?.raw.length);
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
    if (planning()) { if (army[id]) { Object.assign(army[id], { path, stay: false }); play('pen'); } return changed(); }
    if (room().phase !== 'playing') tell('Savaş birazdan başlıyor, emri o zaman gönder.');
    else if (!u?.live || u.mode === 'gone') tell('Bu bölük artık yok.');
    else if (!info().riders) tell('Ulağın yok, yenisi yolda.');
    else app.send({ t: 'order', id, path: path.map(([a, b]) => [round(a), round(b)]) });
    refresh();
  });
  canvas.addEventListener('pointercancel', () => { drawing = null; refresh(); });
  canvas.addEventListener('pointerleave', () => { pointer = null; });
  canvas.addEventListener('contextmenu', (e) => { e.preventDefault(); buying = moving = null; refresh(); });
  addEventListener('keydown', (e) => {
    if (!active() || e.target.closest?.('input')) return;
    if (e.key === 'Escape' && (buying ?? moving ?? chosen) !== null && !document.querySelector(':popover-open')) { buying = moving = chosen = null; e.preventDefault(); refresh(); } // seçim yoksa Ayarlar açılır
    if (e.code === 'KeyD' && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey && !planning()) vowNow();
    if (e.code === 'KeyF' && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey) place(pointer);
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
    tread = min(1, war.units.reduce((a, u) => a + (u.side && u.hidden ? 0 : u.men.filter((m) => m.hp > 0 && hypot(m.vx, m.vy) > 16).length), 0) / 130);
    const going = war.units.filter((u) => u.men.some((m) => hypot(m.vx, m.vy) > 16)).sort((a, b) => b.live - a.live);
    for (const [name, list, vol] of [['hoof', going.filter((u) => u.type === 'horse'), 0.34], ['march', going.filter((u) => !['horse', 'spy'].includes(u.type)), 0.2]]) list.slice(0, 2).forEach((u) => noise(name, u.cx, vol * (0.55 + u.live / 20), { gap: 0 }));
    for (const u of war.units) if (u.type === 'builder' && u.live && u.busy) noise('hammer', u.cx, 0.3, { gap: 0.4 });
    for (const u of war.units) if (u.live && u.mode !== 'rout' && u.mode !== 'gone') { if (u.type === 'band') noise('mehter', u.cx, 0.34, { gap: 2.1 }); if (u.type === 'elephant' && u.fight) noise('trumpet', u.cx, 0.4, { gap: 6 }); }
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
    blast: (e) => { at(e, { big: e[3] }); noise('blast', e[1], 0.85, { dip: 0.4 }); },
    death: (e) => { at(e, { side: e[3], kind: e[4] }); noise('thud', e[1], 0.3, { gap: 0.09 }); },
    courierDown: (e) => { at(e, { side: e[3] }); noise('wail', e[1], 0.5, { gap: 0 }); const [, , , , , by, purse] = e; if (e[3]) report(purse ? `Düşmanın ${purse}₺ taşıyan ulağını vurdunuz, para sizde kaldı` : 'Düşmanın ulağını vurdunuz, emri kayboldu', 0); else report(`${by === me() ? 'Ulağın' : `${app.nameOf(by)}: ulağı`} vuruldu, ${purse ? `${purse}₺ düşmana kaldı` : 'emir kayboldu'}`, 1); },
    sent: (e) => { if (e[2] === me()) play('bugle'); },
    rider: (e) => { if (e[1] !== me()) return; noise('hoof', 0, 0.5, { gap: 0 }); if (total && spent) report('Yeni ulağın geldi', 0); },
    sold: ([, id, side, purse, by]) => { const u = war.units[id]; play('coin'); if (u?.live) view?.cry(side ? 'SATILDI' : 'BİZDEN', u.cx, u.cy); report(side ? `Düşman ${purse}₺ verdi, paralı askeriniz ona geçti` : by === me() ? `Paralı askerler ${purse}₺ karşılığı senin oldu` : `${app.nameOf(by)}: paralı askeri ${purse}₺ karşılığı aldı`, side); if (chosen === id && !side) chosen = null; },
    waver: (e) => { const u = war.units[e[1]]; if (u?.owner === me()) noise('waver', u.cx, 1, { gap: 0.5 }); }, // etiketi zaten titriyor
    steady: (e) => { const u = war.units[e[1]]; if (u?.owner !== me()) return; noise('rally', u.cx, 0.5, { gap: 1 }); view?.cry('DAYANDI', u.cx, u.cy, '#9ff0ac'); },
    delivered: (e) => { const u = war.units[e[1]]; if (u?.owner !== me()) return; if (e[2]) { play('oath'); return report(`Ulak vardı: ${name(u)} ölümüne direniyor`, 0); } play('delivered'); report(`Ulak vardı: ${name(u)} yeni emri uyguluyor`, 0); },
    noone: (e) => { if (e[2] === me()) report(e[3] ? 'Kese geri döndü, alacak kimse kalmamıştı' : 'Ulak vardı ama emri alacak kimse kalmamıştı', 0); },
    rout: ([, id, side, type, x]) => { noise(type === 'elephant' ? 'trumpet' : 'wail', x ?? W / 2, side ? 0.35 : 0.6, { gap: 0.6 }); const low = TROOPS[type].name.toLocaleLowerCase('tr'), u = war.units[id]; report(side ? `Düşman ${low} bölüğü dağıldı` : u?.owner === me() ? `${TROOPS[type].name} bölüğün dağıldı, kaçıyor` : `${whose(u)}${low} bölüğü dağıldı`, 1 - side); },
    rally: (e) => { const u = war.units[e[1]]; if (u?.owner !== me()) return; play('rally'); report(`${name(u)} bölüğün toparlandı`, 0); },
    bridge: (e) => { if (!e[1]) play('bridge'); report(e[1] ? 'Düşman dereye köprü kurdu' : 'Köprü hazır', e[1]); },
    wall: (e) => { if (war.units[e[1]]?.owner !== me()) return; play('bridge'); report('Barikatın hazır', 0); },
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

  function tell(text) { said = text; play('denied'); hint(); }
  function hint() {
    const { phase } = room(), u = planning() && chosen !== null ? army[chosen] : null, T = TROOPS[buying], waiting = room().players.filter((p) => !p.ready && p.on && !p.bot && info().in);
    const text = said || (selling() ? '' : !shown() ? 'Harita hazırlanıyor' : !playing() ? (planning() || phase === 'playing' ? 'Sonraki savaşta ordunun başına geçeceksin' : '') : planning()
      ? moving !== null ? 'Yeni yerine tıkla' : buying ? `${T.name}: ${T.good}. ${T.bad}. Kendi alanına tıkla` : !army.length ? "Aşağıdan bir asker seç, soldaki alana tıkla. Ya da Hazır ordu kur'a bas"
        : self()?.ready ? `Hazırsın, bekleniyor: ${waiting.map((p) => p.name).join(', ')}` : u && lacks(u) ? 'Bölükten haritaya doğru sürükle, yürüyeceği yolu çiz' : army.some((x) => x.path.length) ? '' : 'Bölükten sürükleyip yolunu çiz. Yolu olmayan yerinde bekler'
      : phase === 'playing' && war?.t < ASK && awaiting().length ? `${awaiting().length} bölüğün emirsiz duruyor. Bölükten sürükle, emri ulak götürsün`
      : phase === 'playing' && war?.t < 9 && info().riders === total ? `Emir vermek için bir bölükten sürükle. Emri ulak götürür, ${total} ulağın var; gidenin yerine ${round(info().refill)} saniyede yenisi gelir` : '');
    if (hintBox.textContent !== text) hintBox.textContent = text;
    hintBox.hidden = !text || phase === 'roundEnd';
  }
  const awaiting = () => (war?.units ?? []).filter((u) => unled.has(u.id, war.couriers)); // savaşta ilk emrini bekleyenler
  // Seçilen düşman paralı askeri: kaça gelir, parayı kim götürür
  function offer(u) {
    const price = u.fee + RAISE, cash = info().money, key = `${u.id}/${price}/${cash >= price}/${info().riders > 0}`;
    squad.hidden = false;
    if (squad.dataset.key === key) return;
    squad.dataset.key = key;
    squad.replaceChildren(h('strong', {}, 'Düşmanın paralı askeri'), h('button', { type: 'button', class: 'go', disabled: cash < price || !info().riders, onclick: () => { app.send({ t: 'bribe', id: u.id }); chosen = null; refresh(); } }, `${price}₺ gönder`),
      h('span', { class: 'note' }, cash < price ? `Kasanda ${cash}₺ var, yetmiyor` : !info().riders ? 'Keseyi götürecek ulağın yok, yenisi yolda' : 'Keseyi ulak götürür. Varırsa bölük senin olur, vurulursa para düşmana kalır'));
    dock.classList.toggle('top', u.cy > H * 0.7);
  }
  // Savaşta seçilen kendi bölüğü: bir ulakla ölümüne direnme emri verilir
  const mineNow = (u) => !!u && playing() && u.owner === me() && !u.side && u.live > 0 && u.mode !== 'gone';
  const canStand = (u) => mineNow(u) && swears(u.type) && !u.oath && !info().vow && info().riders > 0;
  function stand(u) {
    const T = TROOPS[u.type], { vow, riders } = info(), onWay = war.couriers.some((c) => c.oath && !c.side && c.id === u.id), able = swears(u.type) && !u.oath && !onWay, key = `emir${u.id}/${u.type}/${u.oath}/${onWay}/${vow}/${riders > 0}`;
    squad.hidden = false;
    dock.classList.toggle('top', u.cy > H * 0.7);
    if (squad.dataset.key === key) return;
    squad.dataset.key = key;
    const note = T.mad ? 'Deliler zaten kaçmaz' : T.hired ? 'Paralı asker kimse için ölmez' : !able && !u.oath && !onWay ? 'Bu birliğe ölümüne diren emri verilmez' : u.oath ? 'Ölümüne direniyor: kaçmaz, yeni emir almaz' : onWay ? 'Ölümüne diren emri yolda' : vow ? 'Ölümüne diren emrini bu savaşta başka bölüğe verdin' : !riders ? 'Emri götürecek ulağın yok, yenisi yolda' : 'Bir ulak harcar. Bölük son askerine kadar kaçmaz, ama yeni emir almaz ve gazi olmaz. Savaşta tek hakkın var';
    squad.replaceChildren(...[h('strong', {}, T.name), able && h('button', { type: 'button', class: 'go', disabled: vow || !riders, onclick: () => vowNow() }, 'Ölümüne diren ', h('kbd', {}, 'D')), h('span', { class: 'note' }, note)].filter(Boolean));
  }
  function vowNow() { const u = war?.units[chosen]; if (room().phase === 'playing' && canStand(u)) app.send({ t: 'stand', id: u.id }); }
  // Seçili bölüğün ayarları. Haritanın altında durur; bölük de alttaysa üste geçer, orduyu kapatmasın
  function squadBox() {
    const picked = !planning() && chosen !== null && room().phase === 'playing' && !drawing?.raw.length ? war?.units[chosen] : null;
    if (forSale(picked)) return offer(picked);
    if (mineNow(picked)) return stand(picked);
    const u = planning() && chosen !== null && moving === null ? army[chosen] : null;
    squad.hidden = !u;
    delete squad.dataset.key;
    if (!u) return;
    const id = chosen, set = (text, fn, on) => h('button', { type: 'button', 'aria-pressed': on === undefined ? null : String(on), onclick: () => { said = ''; fn(); changed(); } }, text);
    squad.replaceChildren(...[
      h('strong', {}, `${'★'.repeat(u.rank)} ${TROOPS[u.type].name}`.trim()),
      u.path.length && h('div', { class: 'when' }, 'Yola çıkış', h('div', { class: 'seg', role: 'group', 'aria-label': 'Ne zaman yürüsün' }, ...WAITS.map((w) => set(w ? `${w}. sn` : 'Hemen', () => { u.wait = w; }, round(u.wait / 10) * 10 === w)))),
      u.path.length && set('Yolu sil', () => { u.path = []; u.wait = 0; }),
      !u.path.length && set('Yerinde dursun', () => { u.stay = !u.stay; }, !lacks(u)),
      set('Yerini değiştir', () => { moving = id; }),
      h('button', { type: 'button', onclick: () => sell(id) }, u.prize ? 'Çadıra al' : `Geri ver, +${costOf(u)}₺`),
      TROOPS[u.type].mad && h('span', { class: 'note' }, 'Savaş başlayınca emir dinlemezler, düşman görünce koşarlar'),
      TROOPS[u.type].hired && h('span', { class: 'note' }, `Düşman ${TROOPS[u.type].price + RAISE}₺ gönderirse ona geçer`),
      u.path.length && u.type !== 'builder' && wades(u) && h('span', { class: 'note' }, land().frozen ? 'Yolu buzdan geçiyor: kayar ve daha çok yara alır' : 'Yolu sudan geçiyor: yavaşlar ve daha çok yara alır'),
    ].filter(Boolean));
    dock.classList.toggle('top', u.y > H * 0.7);
  }
  // Orduya geri çağrılmamış gaziler
  function veterans() {
    const idle = playing() ? info().vets.filter((v) => !army.some((u) => u.vet === v.id)) : [], key = idle.map((v) => `${v.id}${v.type}${v.rank}`).join() + (money() < 100 ? money() : '');
    vetsBox.hidden = !planning() || !idle.length;
    if (vetsBox.dataset.key === key) return;
    vetsBox.dataset.key = key;
    vetsBox.replaceChildren(h('span', {}, 'Çadırda bekleyenler'), ...idle.map((v) => h('button', { type: 'button', disabled: money() < costOf({ ...v, vet: v.id }), onclick: () => { said = ''; buying = null; if (enroll({ ...v, vet: v.id })) { chosen = army.length - 1; play('stamp'); changed(); } else tell('Burada yer kalmadı.'); } }, `${'★'.repeat(v.rank)} ${TROOPS[v.type].name}, ${v.prize ? 'ihaleden' : `${TROOPS[v.type].price / 2}₺`}`.trim())));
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
      const u = mine[i], gone = !u.live || u.mode === 'gone', text = !u.live ? 'yok oldu' : u.mode === 'gone' ? 'kaçtı' : `${u.live}/${u.n}, ${u.side ? 'karşı tarafta' : u.ice ? 'dondu' : u.mode === 'rout' ? 'kaçıyor' : u.shaky ? 'sarsıldı' : u.oath ? 'ölümüne' : u.fight || u.calm < 1 ? 'çatışıyor' : u.mode === 'march' ? 'yürüyor' : u.mode === 'wait' ? `${ceil(u.wait)} sn sonra` : unled.has(u.id, war.couriers) ? 'emirsiz' : 'bekliyor'}`;
      if (note.textContent !== text) note.textContent = text;
      el.dataset.state = gone ? 'gone' : u.side ? 'rout' : u.shaky && u.mode !== 'rout' ? 'shaky' : u.oath ? 'oath' : u.mode;
      el.classList.toggle('unled', text.endsWith('emirsiz'));
      el.setAttribute('aria-pressed', String(chosen === u.id));
    });
    ranksBox.hidden = !rows.length;
  }
  const time = (s) => `${floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  function score() {
    const left = max(0, ceil(LIMIT - (war?.t ?? 0)));
    lanes.forEach((el, s) => { const held = war?.hold[s] ?? 0, text = `${s ? 'Düşman' : 'Siz'} ${floor(held)}/${HOLD_WIN} sn`; el.style.setProperty('--k', min(1, held / HOLD_WIN)); if (el.lastChild.textContent !== text) el.lastChild.textContent = text; });
    clock.textContent = time(left);
    couriers();
  }
  // Eldeki ulaklar; sıradakinin kaç saniye sonra geleceği yazar
  let mounts = [];
  const vault = h('span');
  // Pes etmek: tek komutan iki basışta, birkaç komutan isteyerek pes eder
  let resign = 0;
  const calmed = () => { clearTimeout(resign); resign = 0; };
  const quit = h('button', { type: 'button', class: 'quit', onclick: (e) => {
    unlock();
    if (resign && e.detail > 1) return; // çift tıklama onay sayılmaz
    if (!resign && !info().white.includes(me())) resign = setTimeout(() => { resign = 0; yielding(); }, 4000); else { calmed(); app.send({ t: 'yield' }); }
    yielding();
  } });
  function yielding() {
    if (room().phase !== 'playing') calmed();
    const on = room().phase === 'playing', { chiefs } = info(), white = on ? info().white : [], mine = white.includes(me()), need = floor(chiefs / 2) + 1, text = resign ? 'Emin misin?' : mine ? `Vazgeç ${white.length}/${need}` : white.length ? `Pes et ${white.length}/${need}` : 'Pes et';
    quit.disabled = !on; quit.title = chiefs > 1 ? `Takımdan ${need} kişi isterse bu savaşı düşman alır` : 'Bu savaşı düşman alır, maç sürer';
    quit.classList.toggle('sure', !!resign); quit.classList.toggle('asked', white.length > 0);
    if (quit.textContent !== text) quit.textContent = text;
  }
  function couriers() {
    const { riders, refill, due, money: cash } = info();
    if (mounts.length !== total) { mounts = Array.from({ length: total }, () => h('i')); orders.replaceChildren('Ulak', ...mounts, vault, quit); }
    mounts.forEach((el, i) => {
      const next = i === riders && due !== null && room().phase === 'playing', left = next ? max(0, due - (war?.t ?? 0)) : 0, text = next ? String(ceil(left)) : '';
      el.className = i < riders ? '' : 'used';
      el.style.setProperty('--k', next ? 1 - min(1, left / refill) : 0);
      if (el.textContent !== text) el.textContent = text;
    });
    if (riders < total) spent = true;
    const text = `Kasa ${cash}₺`;
    if (vault.textContent !== text) vault.textContent = text;
  }
  function countdown() { // Hazırım ya da zarfı kapatma düğmesindeki süre
    const on = self()?.ready, el = selling() ? seal : go, text = `${selling() ? (on ? 'Zarf kapandı' : 'Zarfı kapat') : on ? 'Hazırsın' : asked && idle().length ? 'Eminim' : 'Hazırım'} ${time(ceil(app.left() / 1000))}`;
    if (el.textContent !== text) el.textContent = text;
    if (!planning() || late || on || app.left() > 15000 || !idle().length) return; // süre biterken bir kez
    late = true; plead = performance.now(); play('last'); said = `Süre bitiyor, ${idle().length} bölüğün emirsiz`; hint();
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
    again.hidden = !before; wipe.disabled = !army.length; ready.classList.toggle('first', !army.length);
    go.setAttribute('aria-pressed', String(!!self()?.ready));
    const n = plan ? idle().length : 0; lost.hidden = !n; lost.textContent = `${n} bölük emirsiz`;
    news.hidden = !(plan || selling()) || (!r.newRule && !f.final);
    if (!news.hidden) cry(news, `${r.round}${r.newRule?.id}${r.newRule?.hidden}${f.final}`, [h('b', {}, 'Duyduk duymadık demeyin! '), f.final && `Bu, karar savaşıdır: kazanan maçı alır${r.law ? ', yasalar iki kat işler' : ''}. `, r.newRule && 'Yeni yasa: ', r.newRule && h('strong', {}, ...app.lawText(r.newRule), '.')].filter(Boolean), selling());
    for (const [type, card] of cards) { card.setAttribute('aria-pressed', String(buying === type)); card.classList.toggle('dear', money() < TROOPS[type].price); }
    if (plan) countdown();
    squadBox(); veterans();
    if (fight) { ranks(); score(); yielding(); }
    tenderBox();
    hint();
    measure();
  }
  let total = 0, spent = false; // en çok ulak hakkı; bu savaşta ulak yollandı mı

  // --- kapalı zarf ihale ------------------------------------------------------------------

  const seal = button('Zarfı kapat', () => { post(); app.send({ t: 'ready' }); }, 'go'), face = h('canvas'), range = h('input', { type: 'range', min: '0', step: '10', 'aria-label': 'Zarfa koyduğun para' }), mine = h('strong'), pot = h('p', { class: 'pot' }), crew = h('ul');
  const about = [h('h2'), h('p'), h('p')], less = button('−', () => nudge(-10)), more = button('+', () => nudge(10)), form = h('div', { class: 'stake' }, less, range, more, mine);
  less.setAttribute('aria-label', '10₺ azalt'); more.setAttribute('aria-label', '10₺ artır');
  let pledged = new Map(), stake = 0, sending = 0;
  const nudge = (n) => { stake = max(0, min(info().tender.max, stake + n)); staked(); };
  const post = () => { clearTimeout(sending); if (sending && selling()) app.send({ t: 'bid', amount: stake }); sending = 0; };
  function staked() { pledged.set(me(), stake); if (!sending) sending = setTimeout(post, 150); envelope(); }
  range.addEventListener('input', () => { unlock(); stake = +range.value; staked(); });
  function envelope() { // takımın ortak zarfı
    const { tender: { floor: base, max: top } } = info(), sum = [...pledged.values()].reduce((a, n) => a + n, 0), locked = !!self()?.ready || !playing();
    range.max = top; range.value = stake; range.disabled = locked; less.disabled = locked || !stake; more.disabled = locked || stake >= top;
    mine.textContent = `${stake}₺`;
    crew.replaceChildren(...[...pledged].filter(([id]) => id !== me()).map(([id, n]) => h('li', {}, dot(room().players.find((p) => p.id === id)?.color ?? 7), h('b', {}, app.nameOf(id)), `${n}₺`)));
    pot.textContent = !sum ? `Takımınızın zarfı boş. Taban fiyat ${base}₺` : sum < base ? `Zarfınızda ${sum}₺ var, taban fiyata ${base - sum}₺ eksik` : `Zarfınızda ${sum}₺ var`;
    pot.classList.toggle('low', sum > 0 && sum < base);
  }
  function tenderBox() {
    lot.hidden = !selling();
    if (lot.hidden) return;
    const { tender: t } = info(), T = TROOPS[t.type], us = self()?.team ?? 0, key = `${room().round}${t.type}${!!t.result}${us}${view?.look}${playing()}`;
    if (lot.dataset.key !== key) {
      lot.dataset.key = key;
      view?.portrait(face, t.type, 2);
      const envelopeOf = (team) => h('div', { class: `zarf t${team}${t.result.winner === team ? ' won' : ''}` }, h('span', {}, team === us ? 'Siz' : 'Düşman'), h('b', {}, `${t.result.sums[team]}₺`));
      about[0].textContent = `İhalede: ${T.name}`; about[1].textContent = `${T.good}.`; about[2].textContent = `${T.bad}.`; about[2].className = 'bad';
      const verdict = () => { const { winner: w, holder: who } = t.result; return w === null ? [`${T.name} satılmadı`, `Kimse ${t.floor}₺ tabanı geçmedi, para herkesin kendinde.`] : w === us ? [`${T.name} sizin`, who === me() ? 'En çok sen koydun, komutası sende. Çadırının önünde bekliyor.' : `Komutası ${app.nameOf(who)} adlı oyuncuda.`] : [`${T.name} düşmanın`, 'Zarfa koyduğunuz para kendinizde kaldı.']; };
      const [a, b] = t.result ? verdict() : [];
      lot.classList.toggle('open', !!t.result);
      lot.replaceChildren(...(t.result
        ? [h('div', { class: 'zarflar' }, envelopeOf(us), envelopeOf(1 - us)), h('h2', {}, a), h('p', {}, b)]
        : [face, h('div', { class: 'lot' }, ...about), h('p', { class: 'rule' }, 'Zarfa çok koyan takım birliği alır ve parayı öder. Öbür takımın parası kendinde kalır.'), ...(playing() ? [form, crew, pot, seal] : [h('p', { class: 'pot' }, 'Sonraki savaşta ordunun başına geçeceksin')])]));
      if (t.result) play(t.result.winner === us ? 'win' : 'stamp');
    }
    if (t.result) return;
    seal.setAttribute('aria-pressed', String(!!self()?.ready));
    envelope(); countdown();
  }
  function bids(list) { if (!selling()) return; pledged = new Map(list.map(([id, n]) => [id, id === me() && sending ? stake : n])); envelope(); }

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
    if (selling()) {
      if (fresh) { army = []; mates = new Map(); view?.clear(); front.reset(); scars.length = 0; war = null; stake = info().tender.bids.find(([id]) => id === me())?.[1] ?? 0; sending = 0; lot.dataset.key = ''; }
      if (!war || war.land !== land()) war = new War({ armies: [[], []], seed: 1, land: land() });
      pledged = new Map(info().tender.bids.map(([id, n]) => [id, id === me() ? stake : n]));
    }
    if (planning()) {
      mates = new Map(info().plans.filter((p) => p.id !== me()).map((p) => [p.id, p.units]));
      if (fresh) { // kendi planım yalnızca ilk girişte sunucudan alınır, sonrası bende
        army = (info().plans.find((p) => p.id === me())?.units ?? []).map((u) => ({ ...u, path: u.path.map((q) => [...q]) }));
        view?.clear(); front.reset(); scars.length = 0;
        total = info().stock; spent = false;
        gift = playing() && !self()?.ready && !army.some((u) => !u.prize) && app.newcomer(); // ilk kez oynayan boş alana bakmasın
        if (gift) levy(null);
      }
    }
    if (fresh) {
      chosen = buying = moving = drawing = null; said = ''; pointer = null; asked = late = false;
      if (r.phase !== 'playing') { unled.ids.clear(); mustered = r.phase !== 'countdown'; } // savaşın ortasında katılan kimin emirsiz başladığını bilemez
      if (r.phase === 'countdown') { clearTimeout(posting); posting = 0; before = army.length ? army : null; total = info().stock; spent = info().riders < total; mounts = []; holder = -1; heat = 0; rows = []; play('horn'); }
      if (r.phase === 'playing') play('shout', 0.5);
      if (r.phase === 'tender' || r.phase === 'plan') Object.assign(flags, { up: [], down: null, white: false });
      else if (r.phase !== 'countdown') flags.up = [0, 0, 0].map((v, i) => flags.up[i] ?? v); // savaşın ortasında katılan
      if (r.phase === 'roundEnd') Object.assign(flags, { down: r.last.winner === team ? 1 : 0, white: r.last.why === 'yield', at: performance.now() });
    }
    if (!planning() && !selling() && !war) war = front.war;
    if (FIGHT.includes(r.phase) && !total) total = info().stock; // savaşın ortasında katılan
    refresh();
  }
  // Savaşın başı: rakam yerine üç kös vuruşu. Her vuruşta bir sıra sancak kalkar
  const BEATS = [[0.56, 1.04], [0.68, 1], [0.84, 0.84]];
  function beats(left, el) {
    const n = min(3, floor((3000 - left) / 1000) + 1);
    for (let i = flags.up.length; i < n; i++) { flags.up.push(performance.now()); if (left < 2900 - i * 1000 - 500) continue; play('kos', ...BEATS[i]); play('sancak', 0.8, 1); }
    [...el.children].forEach((q, i) => q.classList.toggle('on', i < n));
  }
  function plan({ id, units }) { if (planning()) { mates.set(id, units); refresh(); } } // arkadaşın planı değişti

  // --- kare ------------------------------------------------------------------------------

  const generals = (cheer) => { const teams = room().players.filter((p) => p.on), us = self()?.team ?? 0, won = cheer ? room().last?.winner : null; return teams.map((p) => ({ side: p.team === us ? 0 : 1, name: p.name, color: COLORS[p.color].hex, glad: won === p.team, sad: won != null && won !== p.team })); };

  function draw(now, dt) {
    const r = room(), { phase } = r, f = info();
    warm();
    prepare();
    field(f.map, { camp: !FIGHT.includes(phase), tread: phase === 'playing' ? tread : 0, hush: phase === 'roundEnd' });
    if (planning() || selling()) countdown();
    else {
      war = front.show(now, dt, land(), f, (e) => HEAR[e[0]]?.(e));
      if (!mustered && war.units.length) { mustered = true; unled.start(war.units.filter((u) => u.owner === me()), before); }
      unled.tick(war.units);
      const crowd = r.players.filter((p) => p.team === self()?.team).length > 1, team = new Map(r.all.map((p) => [p.id, p]));
      for (const u of war.units) { u.tag = !u.side && u.owner !== me(); u.mark = crowd && team.has(u.owner) ? COLORS[team.get(u.owner).color].hex : null; }
      if (phase === 'playing') { warmUp(dt); footsteps(dt); }
      if ((slow += dt) > 0.12) { slow = 0; if (FIGHT.includes(phase)) { score(); ranks(); hint(); squadBox(); } }
    }
    if (!shown() || !war) return;
    let ghost = null, ranges = [];
    const kind = planning() ? (moving !== null ? army[moving]?.type : buying) : null;
    if (kind && pointer) { const spot = pointer[0] <= ZONE + 20 && settle(pointer, moving ?? -1), [x, y] = spot || pointer; ghost = { type: kind, ok: !!spot, men: new War({ armies: [[{ type: kind, x, y }], []], land: land() }).men }; }
    const u = planning() && chosen !== null ? war.units[chosen] : null, reach = u && (TROOPS[u.type].range ?? TROOPS[u.type].aura), [ex, ey] = u?.path.at(-1) ?? [u?.x, u?.y];
    if (reach) ranges = [{ x: ex, y: ey, r: reach }]; else if (ghost && TROOPS[kind].range) ranges = [{ x: ghost.men[0].u.x, y: ghost.men[0].u.y, r: TROOPS[kind].range }];
    view.draw({ war, planning: planning() || selling(), quiet: selling(), offers: phase === 'playing' && playing() ? forSale : null, drawing, chosen, ghost, now, dt, reveal: war.open, eta, ranges, pleas: pleas(), generals: generals(!FIGHT.slice(0, 2).includes(phase) && !planning() && !selling()), flags });
    drawMarks(now);
  }

  // Başında "Emir?" yazacak bölüklerim
  function pleas() {
    if (!playing() || drawing?.raw.length) return null;
    if (planning()) return { at: plead, ids: new Set(moving === null ? idle() : []), stays: new Set(army.flatMap((u, i) => (u.stay && !u.path.length ? [i] : []))) };
    return FIGHT.slice(0, 2).includes(room().phase) && war.t < ASK ? { ids: new Set(awaiting().filter((u) => !u.fight && u.calm > 1).map((u) => u.id)), stays: new Set() } : null;
  }
  // İşaretler haritanın üstüne, ekran ölçüsünde çizilir
  function drawMarks(now) {
    if (!['plan', 'countdown', 'playing'].includes(room().phase)) return marks.clear();
    const k = canvas.width / (canvas.getBoundingClientRect().width || canvas.width), b = view.box, at = (v, o) => (v * view.s + o) / k;
    marks.draw(view.ctx, now, { s: view.s / k, ox: view.ox / k, oy: view.oy / k, k, box: { left: at(b.x0, view.ox), top: at(b.y0, view.oy), right: at(b.x1, view.ox), bottom: at(b.y1, view.oy) }, life: MARK.ferman, who: app.face });
  }

  // Lobinin arkasındaki savaş. Zemin hazır olana dek öbür modlardaki sahne durur
  function camp(now, dt) {
    document.body.classList.toggle('camp', camping() && (shown() || !!demo));
    if (!camping()) return false;
    warm();
    prepare();
    if (!shown()) return !!demo; // yeni zemin hazırlanırken eski resim durur
    if (demo?.land === land() && demo.war.over && (demo.rest += dt) > 3 && !room().map) sight = (sight + 1) % charts.length; // sıradaki haritayı tanıt
    if (demo?.land !== land() || demo.rest > 3) {
      if (!shown()) return true;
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
    const r = room(), team = self()?.team ?? 0, plan = r.phase === 'plan', sale = r.phase === 'tender' && !info().tender.result;
    return [h('h2', {}, fold('scores', 'Komutanlar')), ...[team, 1 - team].flatMap((t) => [
      h('h3', { class: `t${t}` }, TEAMS[t], h('strong', { title: 'kazandığı savaş' }, String(info().wins[t]))),
      h('ol', {}, r.players.filter((p) => p.team === t).sort((a, b) => b.score - a.score || a.deaths - b.deaths).map((p) => h('li', { class: [!p.on && 'off', p.id === me() && 'me'].filter(Boolean).join(' ') },
        dot(p.color), h('b', {}, p.name), !p.bot && p.on && h('span', { class: 'ping', 'data-ping': p.id }), app.reportButton(p),
        (plan || sale) && !p.bot ? h('em', {}, p.late ? 'sonraki savaşta' : sale ? (p.ready ? 'zarfı kapattı' : 'düşünüyor') : p.ready ? 'hazır' : 'kuruyor') : h('strong', { title: 'vurduğu / kaybettiği asker' }, `${p.score}/${p.deaths}`))))])];
  }

  const writing = (author, who, what, secret) => edict({ n: room().round, author, who, what, secret }), sealed = (rule, law) => decreed({ n: room().round - (room().phase === 'tender' ? 1 : 0), author: rule.ownerName, secret: rule.secret }, law);

  const closing = (rank, best, parts) => book({ room: room(), rank, best }, parts);
  const picture = (best) => ({ draw: drawTome, file: 'savas-kitabi', tome: { tales: info().tales, wins: info().wins, best, laws: room().history } });

  function result(trial) {
    const { last, players } = room(), f = info(), us = self()?.team ?? 0, them = 1 - us, won = last.winner === us, done = f.wins.some((w) => w >= WIN_WARS), of = ([a, b]) => `${a} / ${b}`;
    const row = (text, list, fmt = String) => [h('dt', {}, text), h('dd', { class: `t${us}` }, fmt(list[us])), h('dd', { class: `t${them}` }, fmt(list[them]))];
    const page = min(520, innerWidth * 0.42, ($('stage').clientHeight - 58) / ratio); // yaprak, panoların arasına sığsın
    return h('div', { class: 'slip result tablet' }, last.tale && page > 170 && folio(last.tale, round(page)), h('div', { class: 'reckoning' },
      h('b', {}, `${won ? 'Savaş sizin' : 'Savaş onların'}: ${f.wins[us]} - ${f.wins[them]}`),
      h('p', {}, WHY[last.why][won ? 0 : 1]),
      h('dl', {}, h('dt'), h('dd', {}, 'Siz'), h('dd', {}, 'Düşman'), ...row('Mührü tuttuğu süre', last.hold, (n) => `${n} sn`), ...row('Düşen asker', last.fallen, of), ...row('Dağılan bölük', last.routs), ...row('Yerine varan ulak', last.riders, of), ...row('Gazi olan bölük', last.vets)),
      !done && playing() && h('p', {}, `Savaş payın ${f.spoils}₺. ${room().law ? 'Yasaya rüşvet de verebilirsin, sonraki orduna da ekleyebilirsin.' : 'Sonraki orduna eklenir.'}`),
      h('span', {}, done ? `Maçı ${TEAMS[last.winner]} aldı.` : room().law && `${trial ? 'Önce mahkeme toplanıyor. ' : ''}Yasayı yazacak: ${players.find((p) => p.id === last.loser)?.name ?? '?'}.`)));
  }

  // İpuçlarının baktığı durum
  function clue() {
    const own = (war?.units ?? []).filter((u) => u.owner === me() && u.live > 0 && u.mode !== 'gone'), sale = selling() && !info().tender.result;
    if (!playing()) return null;
    return { in: true, open: sale, bid: stake > 0 || !!self()?.ready, gift, army: army.length > 0, drew, goal: HOLD_WIN, vets: army.some((u) => u.vet !== null && !u.prize), spent, shaky: own.some((u) => u.shaky && u.mode !== 'rout'), sale: !!war?.units.some(forSale), marked };
  }

  return {
    clue, active, draw, camp, ahead, fits: shown, beats, writing, sealed, closing, picture,
    rest() { field(null); if (room()?.phase === 'lobby' && room().mode === 'ferman') prepareField(room().map); }, // savaşın dışındaki kareler
    onRoom, plan, bids, mapPicker: () => mapPicker(app), scores, result, how, mood, fold, front,
    frame: (snap) => front.push(snap),
    mark(m) { marks.add(m); playAt(m.foe ? 'beacon-foe' : 'beacon', { vol: 1, pan: max(-0.8, min(0.8, (m.x - W / 2) / (W / 2))) }); },
    resync: () => front.resync(),
    reset() { marks.clear(); front.reset(); front.tour = null; stage = ''; },
    look: () => choice,
    setLook(id) { choice = id; keep('ferman-gorunum', id); },
    flags, get view() { return view; }, get army() { return army; }, get war() { return war; }, // denemek ve ölçmek için
  };
}
