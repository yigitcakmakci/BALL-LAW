// ÇEVİRME'nin tarayıcı tarafı: kopya gece (cevirme/mirror.js), görüntü, göstergeler, sesler ve gecenin defteri.
import { ISLE, SHORE, WIDE, theTown } from './cevirme/map.js';
import { Mirror } from './cevirme/mirror.js';
import { Night } from './cevirme/view.js';
import { Scene } from './cevirme/scene.js';
import { Hud, badge } from './cevirme/hud.js';
import { Noise, readyLoops } from './cevirme/noise.js';
import { spotted, standing } from './cevirme/chase.js';
import { CEVIRME_WHAT, COUNT, DUCK, FARE, FINE, FULL, LAST, LEAST, NIGHT, SEATS } from './cevirme/rules.js';
import { line as path, svg } from './art/parts.js';
import { context, play } from './sound.js';
import { dot, h } from './dom.js';
const { min, max, ceil, hypot } = Math;

const $ = (id) => document.getElementById(id);
export const nightsOf = (n) => max(LEAST, n); // herkes bir gece zabıta olur

// app: { room(), me(), send(m), flashLaw(id), nameOf(id), reportButton(p), steer: ortak direksiyon (steer.js) }
export function createCevirme(app) {
  const root = $('cevirme'), canvas = root.querySelector('canvas'), { steer } = app;
  let view = null, race = null, hud = null, noise = null, tour = null, lastSay = null, hintAt = 0, slow = 0, seen = 0, ducked = false, gated = false, still = 0, seenAt = 0;
  const room = () => app.room(), live = () => ['countdown', 'playing'].includes(room()?.phase);
  const active = () => !!race && (!!room()?.cevirme || (room()?.phase === 'final' && room().mode === 'cevirme'));
  const town = () => (view ??= new Night(canvas, theTown(), new Scene(theTown())));

  // --- gece ---

  // Yasanın söylenişi; gizli maddenin kimi yakaladığı belli edilmez
  const said = (id) => { const r = room().rules.find((q) => q.id === id); return !r ? '' : r.hidden ? `Gizli madde: ${CEVIRME_WHAT[r.what].text}` : r.text; };
  function board() { hud?.el.remove(); noise?.end(); hud = new Hud(root, race, race.eye, town(), { said, guest: !race.own }); noise = new Noise(race, race.eye); }
  function build(info) {
    tour = info.tour; lastSay = null; steer.fresh();
    race = new Mirror(info, { rules: room().rules, power: info.power, me: app.me().id, send: (k, v) => app.send({ t: 'c', k, v }) });
    town().fresh(); view.cam = null; board();
  }
  function onRoom() {
    const info = room().cevirme; if (!info) return;
    if (info.tour !== tour || !race) build(info);
    if (info.result && !race.over) { race.over = info.result; play('cvMakbuz'); }
  }
  function shout(text, go) { root.querySelector('.cv-say')?.remove(); const el = h('p', { class: `cv-say${go ? ' go' : ''}` }, text); root.append(el); setTimeout(() => el.remove(), 800); }
  function count() {
    const { t } = race, c = t < 0 && t > -3 ? ceil(-t) : t >= 0 && t < 0.5 ? 0 : null;
    if (c !== null && c !== lastSay) { shout(c || (!race.own ? 'Gece başladı' : race.own.cop ? 'Yakala!' : 'Bas gaza!'), !c); play(c ? 'sdBip' : 'sdBasla'); } if (c !== null) lastSay = c;
  }

  // --- kare ---

  function draw(dt) {
    root.hidden = false; const { phase } = room(), me = race.eye, { own } = race;
    race.update(dt, () => steer.keys(own, true)); race.pose();
    for (const e of race.events.splice(0)) {
      view.hear(e, race, me.id); hud.hear(e); if (live()) { noise.hear(e); app.ouch('cevirme', e, e.id === me.id ? 1 : 0.7 - hypot((e.x ?? 1e9) - me.x, (e.y ?? 1e9) - me.y) / 1300); } if (e.id === own?.id) { ducked ||= e.type === 'cok'; gated ||= e.type === 'cevirme'; }
      if (e.type === 'law' && (e.id === me.id || race.byId.get(e.id) === race.cop || hypot(e.x - me.x, e.y - me.y) < 700)) app.flashLaw(e.rule, e.id);
    }
    if (phase === 'countdown' || race.t < 1) count();
    // Çevirmenin kurulacağı yer, zabıtaya gösterilir
    if (own?.cop && (hintAt -= dt) < 0) { hintAt = 0.1; view.hint = race.t > 0 && race.t > own.gateAt && !race.over ? race.spot4(own) : null; } else if (!own?.cop) view.hint = null;
    const intro = phase === 'countdown' && race.t < -0.4 ? min(1, (-0.4 - race.t) / (COUNT - 0.6)) : 0, e = intro * intro * (3 - 2 * intro); // sayımda araçtan geri çekilir
    view.guide = !!own; view.look(me, dt, { near: race.over ? 0.35 : e * 0.8 }); view.draw(race, me, dt); hud.update(dt);
    if (context()) { readyLoops(); if (live()) noise.update(); else noise.end(); }
    // Yavaş bilgisayarda çözünürlük kendiliğinden düşer
    if (dt < 0.05 && !document.hidden) { if (dt < 0.022) view.prepare(); slow = slow * 0.97 + dt * 0.03; if (++seen > 150 && slow > 0.0235 && view.quality > 0.55) { view.quality -= 0.15; seen = 0; } }
  }

  // --- ekranlar ---

  // Gecede canlı kasalar (hud.js), arada odanın listesi
  const scores = () => { if (!race || !live()) return null; hud.reports((id) => { const p = room().players.find((q) => q.id === id); return p && app.reportButton(p); }); return hud.rank; };
  function receipt() {
    const { result, final } = room().cevirme, loser = result.at(-1), mine = loser.id === app.me().id, trial = room().rules.some((r) => r.trial), rows = final ? result.toSorted((a, b) => b.kasa - a.kasa) : result;
    return h('section', { class: 'cv-defter' }, h('h2', {}, final ? 'Son gece' : `${room().round}. gece`), h('p', {}, 'Gün ağardı, defterler kapandı.'),
      h('table', {}, h('tr', {}, ...['', 'Şoför', 'yolcu', 'ceza', 'bu gece', 'kasa'].map((x) => h('th', {}, x))),
        ...rows.map((r, i) => { const p = race.byId.get(r.id); return h('tr', { class: r.id === app.me().id ? 'me' : '' }, h('td', {}, `${i + 1}.`), h('td', {}, dot(p.color), p.name, r.cop && badge()), h('td', {}, r.cop ? '–' : String(r.dropped)), h('td', {}, r.cop ? `${r.fines} kesti` : String(r.fines)), h('td', {}, `${r.cash}₺`), h('td', {}, `${r.kasa}₺`)); })),
      h('p', { class: 'dip' }, final ? 'Geceler bitti. Kasası en dolu olan kazanır.' : room().law && `${trial ? 'Önce mahkeme toplanıyor. ' : ''}${mine ? 'En az sen kazandın, yasayı sen yazacaksın.' : `En az kazanan yazar: ${app.nameOf(loser.id)}`}`));
  }
  // Lobideki semt krokisi: caddeler, ara sokaklar, duraklar
  function plan() {
    const { strips, stops } = theTown(), k = 380 / WIDE, left = 96, wide = 572, tall = ((SHORE + 40) * k + 24).toFixed(0), X = (x) => x * k + left, Y = (y) => y * k + 14, at = (p) => `${X(p.x).toFixed(1)} ${Y(p.y).toFixed(1)}`, way = (s) => s.pts.map((p, i) => `${i ? 'L' : 'M'}${at(p)}`).join('');
    const roads = (fat, wide, thin) => strips.map((s) => path(way(s), s.alley ? thin : wide, s.half * 2 * k * (s.alley ? 0.85 : 1) + fat)).join('');
    return svg('hat/semt', `0 0 ${wide} ${tall}`, 'hat', () => `<rect width="${wide}" height="${tall}" fill="#131a35"/>` + roads(4, '#0a0e20', '#0a0e20') + roads(0, '#7d88b4', '#525c8a') + `<circle cx="${X(ISLE.x).toFixed(1)}" cy="${Y(ISLE.y).toFixed(1)}" r="7" fill="#ffe2a0" stroke="#0a0e20" stroke-width="2.4"/>`
      + stops.map((q) => { const x = X(q.x), y = Y(q.y), side = q.x < 500 ? -1 : q.x > WIDE - 500 ? 1 : 0, up = y < 30; return `<rect x="${(x - 6).toFixed(1)}" y="${(y - 6).toFixed(1)}" width="12" height="12" rx="3" fill="${q.color}" stroke="#0a0e20" stroke-width="2.4"/><text x="${(x + side * 13).toFixed(1)}" y="${(y + (side ? 6 : up ? 24 : -12)).toFixed(1)}" text-anchor="${side < 0 ? 'end' : side ? 'start' : 'middle'}" font-family="Barlow Condensed, sans-serif" font-weight="800" font-size="18" fill="#fff" stroke="#0a0e20" stroke-width="4" paint-order="stroke" stroke-linejoin="round">${q.name}</text>`; }).join(''));
  }
  const mapPicker = () => { const n = nightsOf(room().players.length); return [h('h3', {}, `Semt, ${n} gece`), plan(), h('p', { class: 'hat-not' }, `Herkes bir gece zabıta olur; bir gece ${NIGHT} saniyedir. ${room().players.length < LEAST ? `${LEAST} kişiden azsanız eksiği bot tamamlar.` : 'Durakta bekleyenler ve trafik her gece değişir.'}`)]; };
  const keyRow = () => [...steer.ahead(true), [['Boşluk'], 'Dolmuşta çöktür, zabıtada çevirme kur'], [['E'], 'Korna'], [['R'], 'Yola dön']];
  const how = () => [
    ['Gece', `Biriniz zabıta, gerisi dolmuş. Zabıtalık her gece el değiştirir. Son gece bitince kasası en dolu olan kazanır.`],
    ...steer.how('yan yan kayarsın', true),
    ['Dolmuş', `Durağa yavaş yanaşınca bekleyenler biner, gideceği durakta inen ${FARE}₺ öder. ${SEATS} yolcu oturur; ${FULL} yolcuya kadar alırsın ama fazlası ayakta gider ve yasaktır.`],
    ['Boşluk', `Dolmuşta yolcuyu çöktürür: ${DUCK.hold} saniye ayakta kimse görünmez, sonra ${DUCK.rest} saniye dinlenirler. Zabıtada bulunduğun sokağa çevirme kurar.`, 'Sağ alttaki tuş: dolmuşta yolcuyu çöktürür, zabıtada çevirme kurar.'],
    ['Zabıta', `Ayakta yolcu taşıyanın dibinde durunca halka dolar ve ceza kesilir: ${FINE.base}₺, ayaktaki her yolcu için ${FINE.head}₺ daha. Para senin olur.`],
    ['Siren', 'Dolmuştakiler zabıtayı haritada göremez; sirenini duyar, ekranın kenarında ışığını görür.'],
    ['E ve R', 'E korna: öndekiler kenara çekilir. R sıkışınca yola döndürür.'],
    ['Yasalar', 'Gecenin en az kazananı yazar. Karalanmış yasayı ilk çözen para alır, beğenmediğin yasaya maçta bir kez dava açabilirsin.'],
  ];
  // İpuçlarının baktığı durum
  function clue() {
    const b = race?.own; if (!b || race.over) return room().phase === 'picking' ? {} : null;
    const now = performance.now(), gap = min(1, (now - seenAt) / 1000), far = (q) => hypot(q.x - b.x, q.y - b.y); seenAt = now; still = race.t > 2 && b.gas && !(b.fx.held > 0) && Math.abs(b.f ?? 0) < 30 ? still + gap : 0;
    return { keys: steer.words(true), t: race.t, cop: b.cop, stand: standing(b), riders: b.riders.length, near: !!race.cop && b !== race.cop && far(race.cop) < 900, close: !!b.close, ducked, gated, stuck: still, ready: b.cop && race.t > b.gateAt, prey: b.cop && race.buses.some((q) => spotted(q) && standing(q)), stop: !b.cop && race.stops.some((q) => q.folk.length && far(q) < 700) };
  }

  return {
    clue, active, draw, onRoom, scores, receipt, how, mapPicker, keyRow, settings: () => steer.settings(true), frame(s) { if (race && s.tour === tour) race.frame(s); },
    get cop() { return !!race?.own?.cop; },
    // Müziğin telaşı: zabıta yaklaştıkça ve halka doldukça artar; zabıtada, peşindeki kaçağa göre
    mood() {
      if (!race || !view || !live() || race.t < 0) return { heat: 0.12, son: 0 }; const b = race.eye;
      return { heat: b.cop ? 0.3 + 0.65 * max(0, ...race.buses.map((q) => (q.close ? 0.5 + q.ring / 2 : 0))) : min(1, 0.14 + (view.dread ?? 0) * 0.6 + (b.close ? 0.3 : 0)), son: race.t > race.night - LAST ? 1 : 0 };
    },
    // Gece dışında: ses kesilir; sıradaki mod buysa semt ve sesler boş anlarda hazırlanır
    rest() {
      if (!root.hidden) { root.hidden = true; noise?.end(); }
      const r = room(); if (!r || (r.phase === 'lobby' && race)) { hud?.el.remove(); hud = null; race = null; tour = null; }
      if (r?.phase === 'lobby' && r.mode === 'cevirme') { town().prepare(); if (context()) readyLoops(); }
    },
    reset() { tour = null; race = null; },
    get race() { return race; }, get hud() { return hud; }, get view() { return view; }, down: steer.down,
  };
}
