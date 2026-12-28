// Yol Çalışması'nın tarayıcı tarafı: kopya yarış (yol/mirror.js), görüntü, göstergeler, sesler, hakediş ve parça koyma ekranı.
// Bu modda yasa yoktur; sonuncunun yola koyduğu parça maç bitene kadar kalır.
import { COUNT, LAPS, RACES, ROAD } from './yol/race.js';
import { Mirror } from './yol/mirror.js';
import { Site } from './yol/site.js';
import { Sight } from './yol/sight.js';
import { Board, icon, sheet } from './yol/board.js';
import { Din, readyLoops } from './yol/noise.js';
import { Place } from './yol/place.js';
import { mark } from './yol/bucket.js';
import { WORKS, label } from './yol/works.js';
import { COLORS } from './shared.js';
import { context, play } from './sound.js';
import { clock } from './durak-client.js';
import { dot, h } from './dom.js';
const { min, max, abs, ceil, random } = Math, smooth = (t) => { const k = max(0, min(1, t)); return k * k * (3 - 2 * k); };

const $ = (id) => document.getElementById(id);
export const SITE_NAME = 'Kavşak Şantiyesi';
const DIVE = 2.2, RISE = 0.9; // paftadan yola iniş ve yoldan paftaya çıkış (sn)
const PADS = { open: { l: 24, r: 24, t: 74, b: 24 }, cards: { l: 24, r: 24, t: 84, b: 212 } }; // paftanın çevresinde kalan boşluk
const CAUGHT = { rampa: 'uçuş', cukur: 'düşen', yag: 'kayan', gise: 'kırılan bariyer', kasis: 'sarsılan', tabela: 'savrulan', iskele: 'takılan', bant: 'geri giden' };

// app: { room(), me(), send(m), left(), steer: ortak direksiyon (steer.js) }
export function createYol(app) {
  const root = $('santiye'), canvas = root.querySelector('canvas'), { steer } = app;
  let view = null, race = null, board = null, noise = null, place = null, works = [], tour = null, eye = null, said = null, rise = 0, slow = 0, seen = 0, photos = null, map = null;
  let still = 0, seenAt = 0, used = false; // ipuçları için: kaç saniyedir yerimde sayıyorum, kovayı kullandım mı
  const room = () => app.room(), live = () => ['countdown', 'playing'].includes(room()?.phase);
  const active = () => !!race && !!room()?.yol && room().phase !== 'lobby';
  const face = () => { if (view) view.behind = steer.behind; };
  steer.onPick(face);
  const site = () => { if (!view) { view = new Sight(canvas, ROAD, new Site(ROAD)); view.pads = PADS.open; view.corner = [780, 82]; face(); } return view; };

  // --- yarış ---

  function panels() { board?.end(); noise?.end(); eye = race.eye; board = new Board(root, race, eye, view, { guest: !race.own }); board.el.hidden = board.rank.hidden = true; noise = new Din(race, eye); }
  function build(info) {
    tour = info.tour; said = null; photos = null; steer.fresh(); place?.end(); place = null; root.querySelector('.st-kondu')?.remove();
    works = info.works; race = new Mirror({ ...info, works }, { me: app.me().id, send: (k, v) => app.send({ t: 'c', k, v }) });
    if (room().round === 1) site().scrub(); site().fresh(); view.setWorks(works); view.pads = works.length || !live() ? PADS.cards : PADS.open; rise = live() ? 0 : 1; panels();
  }
  function onRoom() {
    const info = room().yol, { phase } = room(); if (!info) return;
    if (info.tour !== tour || !race) build(info);
    if (info.result && !race.over) { race.over = info.result; view.pads = info.final ? PADS.open : PADS.cards; if (phase === 'roundEnd') play('ycKase'); }
    if (phase === 'koy') lay(info);
    if (phase === 'final') view.pads = PADS.open;
  }
  // Parça konurken: koyan seçer, öbürleri elini izler
  function lay({ lay: q, works: list }) {
    if (!q.done) {
      if (place) return; const by = room().all.find((p) => p.id === q.by) ?? { id: q.by, name: '?', color: 7 }; board?.end(); board = null; noise?.end(); view.bits.length = view.junk.length = 0;
      place = new Place({ root, canvas, view, race, owner: { id: by.id, name: by.name, color: by.color, mine: by.id === app.me().id }, kinds: q.kinds, left: () => app.left() / q.total, tell: (m) => app.send({ t: 'koy', ...m }) }); if (q.spot) place.aim(q.spot); return;
    }
    if (works.length === list.length) return;
    place?.end(); place = null; board?.end(); board = null; works = list; race.works = works; view.setWorks(works); play('ycKoy'); const p = works.at(-1), at = ROAD.at(p.s);
    for (let i = 0; i < 16; i++) view.puff(at.x + (random() - 0.5) * WORKS[p.kind].len, at.y + (random() - 0.5) * 200, 8, 1, { v: 120, up: 60, life: 1, r: 26, grow: 60, col: [0.9, 0.86, 0.8, 0.5], cell: 30, soft: true });
    root.append(h('p', { class: 'st-kondu' }, dot(p.owner.color), label(p)));
  }
  function shout(text, go) { root.querySelector('.st-say')?.remove(); const el = h('p', { class: `st-say${go ? ' go' : ''}` }, text); root.append(el); setTimeout(() => el.remove(), 800); }
  function count() {
    const { t } = race, c = t < 0 && t > -3 ? ceil(-t) : t >= 0 && t < 0.5 ? 0 : null;
    if (c !== null && c !== said) { shout(c || 'Bas gaza!', !c); play(c ? 'sdBip' : 'sdBasla'); } if (c !== null) said = c;
  }

  // --- kare ---

  function draw(dt) {
    root.hidden = false; const { phase } = room(), going = live();
    race.update(dt, () => steer.keys(race.own)); race.pose(); if (race.over) race.idle(); if (race.eye !== eye && going) { panels(); view.fresh(); }
    for (const e of race.events.splice(0)) { view.hear(e, race, eye.id); board?.hear(e); if (going) noise.hear(e); if (e.id === race.own?.id && ['savur', 'devir'].includes(e.type)) used = true; }
    if (phase === 'countdown' || (phase === 'playing' && race.t < 1)) count();
    // Kamera: sayım başlarken paftadan yola iner, parça konurken paftaya çıkar
    rise = phase === 'koy' || phase === 'final' ? min(1, rise + dt / RISE) : 0; const dive = phase === 'countdown' ? min(1, max(0, (race.newest < 0 ? 0 : race.t + COUNT) / DIVE)) : 1, wide = rise ? smooth(rise) : 1 - smooth(dive), done = going && eye.done !== null || race.over;
    view.look(eye, dt, done && !rise ? { near: 0.25, at: 0.42 } : {}); view.draw(race, eye, dt, { wide, ghost: wide >= 1 ? place?.ghost : null, crew: going, names: phase !== 'final' }); if (wide >= 1) view.air(dt);
    place?.update(dt); if (board) { board.el.hidden = board.rank.hidden = !going || dive < 0.55; if (going) board.update(dt); } if (!going || wide > 0.5) view.prepare(); if (phase === 'roundEnd') view.picture(); // ağır resimler boş anlarda boyanır
    if (context()) { readyLoops(); if (going) noise?.update(); else noise?.end(); }
    // Yavaş bilgisayarda çözünürlük kendiliğinden düşer
    if (going && dive >= 1 && dt < 0.05 && !document.hidden) { slow = slow * 0.97 + dt * 0.03; if (++seen > 150 && slow > 0.0235 && view.quality > 0.55) { view.quality -= 0.15; seen = 0; } }
  }

  // --- ekranlar ---

  const scores = () => (race && board && live() ? board.rank : null); // yarışırken canlı sıra, arada kasalar
  function receipt() {
    const { result, final } = room().yol, loser = result.at(-1), mine = loser.id === app.me().id;
    return h('section', { class: 'st-hakedis' }, h('h2', {}, `${room().round} no'lu hakediş`), h('p', {}, `${SITE_NAME}, ${room().round}. yarış`),
      h('table', {}, h('tr', {}, h('th'), h('th', {}, 'Yüklenici'), h('th', {}, 'Süre'), h('th', { title: 'Molozuyla vurduğu ve kovasıyla kaldırdığı' }, 'Vurduğu'), h('th', {}, 'Para'), h('th', {}, 'Kasa')),
        result.map((r) => { const p = race.byId.get(r.id); return h('tr', { class: r.id === app.me().id ? 'me' : r === loser ? 'son' : '' }, h('td', {}, `${r.place}.`), h('td', {}, dot(p.color), p.name), h('td', {}, clock(r.time)), h('td', {}, String(r.hits)), h('td', {}, `${r.prize}₺`), h('td', {}, `${r.kasa}₺`)); })),
      h('p', { class: 'dip' }, final ? 'Yol trafiğe kapandı. Kasası en dolu olan kazanır.' : mine ? 'Sonuncusun: yola kalıcı bir parça koyacaksın.' : `Sonuncu ${race.byId.get(loser.id).name} yola bir parça koyacak.`));
  }
  // Maç sonu: proje ile uygulama yan yana, altında kimin ne koyduğu
  function book() {
    if (!photos) { root.hidden = false; view.draw(race, eye, 0, { wide: 1, crew: false, names: false }); photos = [view.photo(1120, 700, null), view.photo(1120, 700, works)]; } const pic = (c, cap) => h('figure', {}, c, h('figcaption', {}, cap));
    return h('div', { class: 'st-son' }, h('h2', {}, 'Yolun son hâli'), h('div', { class: 'st-resim' }, pic(photos[0], 'Proje'), pic(photos[1], 'Uygulama')),
      h('ol', { class: 'st-parca' }, works.map((p) => h('li', {}, h('b', { style: { '--c': COLORS[p.owner.color].hex } }, String(p.id)), h('img', { src: icon(p), alt: '' }), h('span', {}, label(p)), h('i', {}, `${p.caught ?? 0} ${CAUGHT[p.kind]}`)))));
  }
  const keyRow = () => [...steer.ahead(), [['Boşluk'], 'Kova: molozu savur, öndekini kaldır'], [['E'], 'Korna'], [['R'], 'Yola dön']];
  const mapPicker = () => [h('h3', {}, `${SITE_NAME}, ${RACES} yarış`), map ??= h('figure', { class: 'st-pafta' }, sheet(ROAD, [], 840, 400)), h('p', { class: 'hat-not' }, `Bir yarış ${LAPS} turdur, iki dakikadan kısa sürer. Her yarışın sonuncusu paftada seçtiği yere bir parça koyar.`)];
  const how = () => [
    ['Yarış', `${LAPS} turu ilk bitiren en çok parayı alır. ${RACES} yarış sonunda kasası en dolu olan kazanır.`],
    ...steer.how('kayarsın'),
    ['Kova', 'Moloz yığınının içinden geçince dolar. Boşluk dolu kovayı öne savurur, frenle birlikte arkana döker. Boş kova dibindeki rakibi havaya kaldırır.', 'Moloz yığınının içinden geçince dolar. Sağ alttaki tuş dolu kovayı savurur, boş kovayla dibindeki rakibi kaldırır.'],
    ['Moloz', 'Üstüne moloz gelen yavaşlar. Yoldaki molozu boş kova toplar, dolu kova ona çarpar. Moloz çukuru ve yağı bir süre örter.'],
    ['Yol parçası', 'Sonuncu üç parçadan birini seçip yola koyar. Parça maç bitene kadar kalkmaz, koyanı da yakalar.'],
    ['Usta işi', 'Her parçanın ince bir geçişi vardır: rampadan düz in, bariyerin altından son anda geç. Tutturanın turbosu ateşlenir.'],
    ['E ve R', 'E korna çalar. R sıkışınca ya da ters dönünce yola döndürür.'],
  ];
  // İpuçlarının baktığı durum
  function clue() {
    if (room().phase === 'koy') return { mine: room().yol.lay?.by === app.me().id && !room().yol.lay.done };
    const b = race?.own; if (!b || b.done !== null || !live()) return null;
    const now = performance.now(), gap = min(1, (now - seenAt) / 1000), next = works.map((p) => ROAD.mod(p.s - b.s)).sort((a, q) => a - q)[0] ?? 1e9; seenAt = now; still = race.t > 2 && b.gas && abs(b.f ?? 0) < 30 ? still + gap : 0;
    return { keys: steer.words(), t: race.t, load: !!b.load, used, near: !b.load && !!mark(race, b), stuck: still, next };
  }

  return {
    clue, active, draw, onRoom, scores, receipt, book, how, mapPicker, keyRow, settings: steer.settings,
    frame(s) { if (race && s.tour === tour) race.frame(s); },
    aim(m) { place?.aim(m); }, // parçayı koyanın gösterdiği yer
    // Müziğin havası: hızlandıkça ve boğuştukça ısınır, son turda açılır
    mood() {
      if (!race || !eye) return {}; const go = live() && race.t > 0;
      return { heat: go ? min(1, 0.15 + abs(eye.f ?? 0) / 1500 + (eye.boost > 0 ? 0.3 : 0) + (race.rigs.some((b) => b !== eye && abs(b.run - eye.run) < 300) ? 0.25 : 0)) : 0.12, son: go && eye.done === null && eye.lap === LAPS - 1 ? 1 : 0 };
    },
    // Yarış dışında: ses kesilir; sıradaki mod buysa şantiye ve sesler boş anlarda hazırlanır
    rest() {
      if (!root.hidden) { root.hidden = true; noise?.end(); }
      const r = room(); if (!r?.yol && race) this.reset();
      if (r?.phase === 'lobby' && r.mode === 'yol') { site(); if (context()) readyLoops(); }
    },
    reset() { place?.end(); board?.end(); noise?.end(); place = board = noise = race = photos = tour = null; root.querySelector('.st-kondu')?.remove(); },
    get race() { return race; }, get view() { return view; }, get place() { return place; }, down: steer.down,
  };
}
