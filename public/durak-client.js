// SON DURAK'ın tarayıcı tarafı: kopya yarış (durak/mirror.js), görüntü, göstergeler ve sesler.
import { COUNT, roadOf, trainOf } from './durak/race.js';
import { Mirror } from './durak/mirror.js';
import { Flat } from './durak/flat.js';
import { City } from './durak/city.js';
import { Hud } from './durak/hud.js';
import { Noise, readyLoops } from './durak/noise.js';
import { DURAK_WHAT, FARE } from './durak/rules.js';
import { fill, line as path, spot, svg } from './art/parts.js';
import { context, play } from './sound.js';
import { dot, h } from './dom.js';
const { min, abs, ceil, floor } = Math;

const $ = (id) => document.getElementById(id);
export const LINE_NAME = 'Sahil hattı';
export const clock = (t) => { if (t === null) return 'yolda'; const q = Math.round(t * 10); return `${floor(q / 600)}:${((q % 600) / 10).toFixed(1).padStart(4, '0')}`; };

// app: { room(), me(), send(m), flashLaw(id), nameOf(id), reportButton(p), steer: ortak direksiyon (steer.js) }
export function createDurak(app) {
  const root = $('durak'), canvas = root.querySelector('canvas'), { steer } = app;
  let boosted = false, still = 0, seenAt = 0; // ipuçları için: gaza abandım mı, kaç saniyedir yerimde sayıyorum
  let view = null, race = null, hud = null, noise = null, tour = null, eye = null, lastSay = null, spin = 0, slow = 0, seen = 0;
  const room = () => app.room(), live = () => ['countdown', 'playing'].includes(room()?.phase);
  const active = () => !!race && (!!room()?.durak || (room()?.phase === 'final' && room().mode === 'durak'));
  const face = () => { if (view) view.behind = steer.behind; root.classList.toggle('arkadan', steer.behind); };
  steer.onPick(face);
  const road = () => { if (!view) { view = new Flat(canvas, roadOf('sahil'), new City(roadOf('sahil'))); face(); } return view; };

  // --- sefer ---

  // Yasanın söylenişi; gizli maddenin kimi yakaladığı belli edilmez
  const said = (id) => { const r = room().rules.find((q) => q.id === id); return !r ? '' : r.hidden ? `Gizli madde: ${DURAK_WHAT[r.what].text}` : r.text; };
  function board() {
    hud?.el.remove(); noise?.end(); eye = race.eye;
    hud = new Hud(root, race, eye, road(), { said, guest: !race.own }); noise = new Noise(race, eye); noise.train = trainOf;
  }
  function build(info) {
    tour = info.tour; lastSay = null; spin = 0; steer.fresh();
    race = new Mirror(info, { rules: room().rules, power: info.power, me: app.me().id, send: (k, v) => app.send({ t: 'c', k, v }) });
    road().fresh(); board();
  }
  function onRoom() {
    const info = room().durak; if (!info) return;
    if (info.tour !== tour || !race) build(info);
    if (info.result && !race.over) { race.over = info.result; play('sdFis'); }
  }
  function shout(text, go) { root.querySelector('.sd-say')?.remove(); const el = h('p', { class: `sd-say pat${go ? ' go' : ''}` }, text); root.append(el); setTimeout(() => el.remove(), 800); }
  function count() {
    const { t } = race, c = t < 0 && t > -3 ? ceil(-t) : t >= 0 && t < 0.5 ? 0 : null;
    if (c !== null && c !== lastSay) { shout(c || 'Bas gaza!', !c); play(c ? 'sdBip' : 'sdBasla'); } if (c !== null) lastSay = c;
  }

  // --- kare ---

  const loudness = (e) => (e.id === eye.id ? 1 : 0.7 - Math.hypot((e.x ?? 1e9) - eye.x, (e.y ?? 1e9) - eye.y) / 1300); // naralar uzaktan kısık
  function draw(dt) {
    root.hidden = false; const { phase } = room();
    race.update(dt, () => steer.keys(race.own)); race.pose(); if (race.eye !== eye) { board(); view.fresh(); view.cam = null; }
    for (const e of race.events.splice(0)) { view.hear(e, race, eye.id); hud.hear(e); if (live()) { noise.hear(e); app.ouch('durak', e, loudness(e)); } if (e.type === 'law' && (e.id === eye.id || race.byId.get(e.id) === race.first)) app.flashLaw(e.rule, e.id); }
    if (phase === 'countdown' || race.t < 1) count();
    const done = eye.done !== null || race.over; if (done) spin += dt * 0.22;
    const intro = phase === 'countdown' && race.t < -0.4 ? min(1, (-0.4 - race.t) / (COUNT - 0.6)) : 0, e = intro * intro * (3 - 2 * intro); // sayım başlarken ızgaradan geri çekilir
    view.look(eye, dt, done ? { near: 0.3, at: race.over ? 0.84 : 0.46 } : e > 0 ? { near: e, at: 0.27 + e * 0.2 } : {});
    view.draw(race, eye, dt); hud.update(dt);
    if (context()) { readyLoops(); if (live()) noise.update(); else noise.end(); }
    // Yavaş bilgisayarda çözünürlük kendiliğinden düşer
    if (dt < 0.05 && !document.hidden) { slow = slow * 0.97 + dt * 0.03; if (++seen > 150 && slow > 0.0235 && view.quality > 0.55) { view.quality -= 0.15; seen = 0; } }
  }

  // --- ekranlar ---

  // Yarışırken canlı sıra (hud.js), arada kasalar
  const scores = () => { if (!race || !live()) return null; hud.reports((id) => { const p = room().players.find((q) => q.id === id); return p && app.reportButton(p); }); return hud.rank; };
  function receipt() {
    const { result, final } = room().durak, loser = result.at(-1), mine = loser.id === app.me().id, trial = room().rules.some((r) => r.trial);
    return h('section', { class: 'sd-fis' }, h('h2', {}, final ? 'Son sefer' : `${room().round}. sefer`), h('p', {}, 'SAHİL HATTI · GARAJ-İSKELE'),
      h('table', {}, h('tr', {}, h('th'), h('th', {}, 'Şoför'), h('th', {}, 'süre'), h('th', {}, 'yolcu'), h('th', {}, 'varış'), h('th', {}, 'kasa')),
        result.map((r) => { const p = race.byId.get(r.id); return h('tr', { class: r.id === app.me().id ? 'me' : '' }, h('td', {}, `${r.place}.`), h('td', {}, dot(p.color), p.name), h('td', {}, clock(r.time)), h('td', {}, String(r.fares)), h('td', {}, String(r.prize)), h('td', {}, `${r.kasa}₺`)); })),
      h('p', { class: 'dip' }, final ? 'Hat kapandı. Kasası en dolu olan kazanır.' : room().law && `${trial ? 'Önce mahkeme toplanıyor. ' : ''}${mine ? 'Yasayı sen yazacaksın.' : `Yasayı yazacak: ${loser.id && app.nameOf(loser.id)}`}`));
  }
  // Lobideki hat haritası: yol, ara sokaklar ve duraklar
  const LABEL = { 'Çarşı': [-24, 7], 'İstasyon': [-8, 21], 'Köprübaşı': [4, 21], Lunapark: [36, 5] };
  function route() {
    const r = roadOf('sahil'), all = r.main.pts, xs = all.map((p) => p.x), ys = all.map((p) => p.y), k = 372 / (Math.max(...xs) - min(...xs)), ox = min(...xs), oy = min(...ys), flat = 0.66; // boyu kısaltılmış, hat şeması gibi
    const at = (p) => [((p.x - ox) * k + 24).toFixed(1), ((p.y - oy) * k * flat + 30).toFixed(1)], way = (pts, n) => pts.filter((_, i) => i % n === 0 || i === pts.length - 1).map((p, i) => `${i ? 'L' : 'M'}${at(p)}`).join(''), tall = (Math.max(...ys) - oy) * k * flat + 48;
    const name = (p, text, [dx, dy], big) => { const [x, y] = at(p); return `<text x="${+x + dx}" y="${+y + dy}" text-anchor="middle" font-family="Barlow Condensed, sans-serif" font-weight="800" font-size="${big ? 17 : 14}" fill="${big ? '#ffcf7a' : '#fff3dc'}">${text}</text>`; };
    return svg('hat/sahil', `0 0 420 ${tall.toFixed(0)}`, 'hat', () => fill(`M0 0H420V${tall.toFixed(0)}H0z`, '#17111f') + r.strips.filter((s) => !s.main).map((s) => path(way(s.pts, 4), '#7a6a92', 3, 'stroke-dasharray="1 6"')).join('') + path(way(all, 12), '#57496b', 13) + path(way(all, 12), '#ffb545', 5)
      + r.stops.map((s) => { const [x, y] = at(s); return spot(x, y, s.last ? 8 : 5.5, '#fff', 'stroke="#17111f" stroke-width="2.5"') + (s.last ? spot(x, y, 4, '#e0312f') : '') + name(s, s.last ? 'İskele' : s.name, s.last ? [0, -14] : LABEL[s.name] ?? [0, -14], s.last); }).join('') + (([x, y]) => spot(x, y, 8, '#fff', 'stroke="#17111f" stroke-width="2.5"'))(at(all[0])) + name(all[0], 'Garaj', [2, 24], true));
  }
  const keyRow = () => [...steer.ahead(), [['Boşluk'], 'Gaza aban'], [['E'], 'Korna'], [['R'], 'Yola dön']];
  // İpuçlarının baktığı durum
  function clue() {
    const b = race?.own; if (!b || b.done !== null) return room().phase === 'picking' ? {} : null;
    const now = performance.now(), gap = min(1, (now - seenAt) / 1000), stop = race.stops.find((q) => !q.last && q.s > b.s + 200 && q.folk.length), cut = race.road.strips.find((c) => !c.main && c.from > b.s + 200); seenAt = now;
    boosted ||= b.boost > 0 && race.t > 1; still = race.t > 2 && b.gas && Math.abs(b.f ?? 0) < 30 ? still + gap : 0;
    return { keys: steer.words(), t: race.t, tank: b.tank, boosted, stuck: still, stop: stop ? stop.s - b.s : -1, cut: cut ? cut.from - b.s : -1 };
  }
  const mapPicker = () => [h('h3', {}, `${LINE_NAME}, ${room().law ? 'beş' : 'üç'} sefer`), route(), h('p', { class: 'hat-not' }, 'Bir sefer iki dakika kadar sürer. Trafik ve yolcular her seferde değişir; noktalı yollar kestirmedir.')];
  const how = () => [
    ['Yarış', `Garajdan iskeleye ilk varan en çok parayı alır. ${room().law ? 'Beş' : 'Üç'} sefer sonunda kasası en dolu olan kazanır.`],
    ...steer.how('yan yan kayarsın'),
    ['Boşluk', 'Gaza abanır. Trafiğin dibinden geçtikçe ve öndekinin arkasına takıldıkça dolar.', 'Sağ alttaki tuş gaza abanır'],
    ['E ve R', 'E korna: öndekiler kenara çekilir. R sıkışınca ya da ters dönünce yola döndürür.'],
    ['Yolcu', `Durağa yavaş yanaşınca biner. İstediği durakta inen ${FARE.stop}₺, son durakta inen ${FARE.end}₺ öder. Yolcu dolmuşu ağırlaştırır; sertçe vuran rakibin yolcusunu kapar.`],
    ['Yasalar', 'Son durağa en son varan yazar. Karalanmış yasayı ilk çözen para alır, beğenmediğin yasaya maçta bir kez dava açabilirsin.'],
  ];

  return {
    clue, active, draw, onRoom, scores, receipt, how, mapPicker, keyRow, settings: steer.settings, frame(s) { if (race && s.tour === tour) race.frame(s); },
    // Müziğin havası: hızlandıkça ve boğuştukça ısınır, son düzlükte açılır
    mood() {
      if (!race || !eye) return {}; const go = live() && race.t > 0;
      return { heat: go ? min(1, 0.2 + abs(eye.f ?? 0) / 1400 + (eye.boost > 0 ? 0.3 : 0) + (race.buses.some((b) => b !== eye && abs(b.s - eye.s) < 260) ? 0.2 : 0)) : 0.15, son: go && eye.done === null && eye.s > race.road.finish - 5200 ? 1 : 0 };
    },
    // Yarış dışında: ses kesilir; sıradaki mod buysa yol ve sesler boş anlarda hazırlanır
    rest() {
      if (!root.hidden) { root.hidden = true; noise?.end(); }
      const r = room(); if (!r || (r.phase === 'lobby' && race)) { hud?.el.remove(); hud = null; race = null; tour = null; }
      if (r?.phase === 'lobby' && r.mode === 'durak') { road(); if (context()) readyLoops(); }
    },
    reset() { tour = null; race = null; },
    get race() { return race; }, get hud() { return hud; }, get view() { return view; }, down: steer.down,
  };
}

