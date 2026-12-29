// ÇEVİRME'nin kuralları: durak, ayakta yolcu, çökme, ceza, çevirme noktası, yasalar (public/cevirme/chase.js)
import test from 'node:test';
import assert from 'node:assert/strict';
import { TICK } from '../public/durak/bus.js';
import { Chase, shown, spotted, standing } from '../public/cevirme/chase.js';
import { ISLE, theTown } from '../public/cevirme/map.js';
import { CEVIRME_WHAT, CEVIRME_WHO, DUCK, FARE, FINE, FULL, GATE, HELD, NIGHT, SEATS, TAIL, lawText } from '../public/cevirme/rules.js';

const crew = (n, bot = false) => Array.from({ length: n }, (_, i) => ({ id: i + 1, name: `P${i + 1}`, color: i, bot }));
// Trafiksiz gece: zabıta 1, dolmuşlar 2 ve sonrası
function night(options = {}) { const c = new Chase({ crew: crew(options.n ?? 3), cop: 1, start: 0, seed: 7, ...options }); c.cars.length = 0; c.wheels.length = 0; return c; }
const run = (c, sec) => { for (let i = 0; i < Math.round(sec / TICK); i++) c.step(); };
const put = (b, x, y, a = 0) => Object.assign(b, { x, y, a, vx: 0, vy: 0, w: 0, f: 0 });
const atStop = (c, b, q) => { const p = c.town.on(q.seg, c.along(q), 38); put(b, p.x, p.y, p.a); };
const seat = (c, b, n, to = 5) => { b.riders = Array.from({ length: n }, (_, i) => ({ skin: i, to })); c.weigh(b); };
const said = (c, type) => c.events.filter((e) => e.type === type);
const far = (c, b) => { const g = c.town.segs.find((s) => !s.st.alley && s.len > 700 && Math.hypot(s.x + s.ux * s.len / 2 - ISLE.x, s.y + s.uy * s.len / 2 - ISLE.y) > 900 && c.stops.every((q) => Math.hypot(q.x - s.x - s.ux * s.len / 2, q.y - s.y - s.uy * s.len / 2) > 360)), p = c.town.on(g, g.len / 2, 0); put(b, p.x, p.y, g.a); return g; };

test('durakta duran yolcu alır, en çok on kişi; altıdan sonrası ayaktadır ve ihbar gider', () => {
  const c = night(), b = c.byId.get(2), q = c.stops[0]; seat(c, b, 5, 3); q.folk = Array.from({ length: 8 }, (_, i) => i); q.to = 4; atStop(c, b, q);
  run(c, 1.4); assert.equal(b.riders.length, FULL); assert.equal(standing(b), FULL - SEATS); assert.equal(q.folk.length, 3); assert.equal(said(c, 'ihbar').length, 1); assert.ok(spotted(b));
  assert.equal(b.riders.at(-1).to, 4);
});

test('gideceği durakta inen parasını öder; hızlı geçenin kapısı açılmaz', () => {
  const c = night(), b = c.byId.get(2), q = c.stops[2]; seat(c, b, 3, q.i); q.folk = []; atStop(c, b, q); b.vx = Math.cos(b.a) * 420; b.vy = Math.sin(b.a) * 420; b.input = { gas: true, brake: false, steer: 0 };
  run(c, 0.15); assert.equal(b.cash, 0); b.input = { gas: false, brake: false, steer: 0 }; atStop(c, b, q); run(c, 1); assert.equal(b.cash, 3 * FARE); assert.equal(b.riders.length, 0);
});

test('zabıta ayakta yolcu taşıyanın dibinde durunca halka dolar, ceza kesilir, para el değiştirir', () => {
  const c = night(), cop = c.cop, b = c.byId.get(2); far(c, b); seat(c, b, 8); b.cash = 100; put(cop, b.x + Math.cos(b.a) * 130, b.y + Math.sin(b.a) * 130, b.a);
  run(c, TAIL.full - 0.1); assert.equal(b.cash, 100); run(c, 0.2); const pay = FINE.base + 2 * FINE.head;
  assert.equal(b.cash, 100 - pay); assert.equal(cop.cash, pay); assert.equal(b.riders.length, SEATS); assert.ok(b.fx.held > HELD - 0.3); run(c, 4); assert.equal(b.tally.caught, 1, 'hemen ardından bir daha yakalanmaz');
});

test('çöken yolcu görünmez: halka dolmaz; süre bitince kalkarlar, sonra dinlenirler', () => {
  const c = night(), cop = c.cop, b = c.byId.get(2); far(c, b); seat(c, b, 9); put(cop, b.x + Math.cos(b.a) * 130, b.y + Math.sin(b.a) * 130, b.a); b.input = { gas: false, brake: false, steer: 0, boost: true };
  c.step(); assert.equal(shown(b), 0); assert.equal(standing(b), 3); run(c, DUCK.hold - 0.2); assert.equal(b.ring, 0); assert.equal(b.tally.caught, 0); b.input = { ...b.input, boost: false }; run(c, 0.3); assert.equal(shown(b), 3); b.input = { ...b.input, boost: true }; c.step(); assert.equal(b.duck, 0, 'dinlenmeden çökmezler');
});

test('zabıta kendisi yolcu almaz, ayakta yolcusu olmayana dokunmaz', () => {
  const c = night(), cop = c.cop, b = c.byId.get(2), q = c.stops[1]; atStop(c, cop, q); far(c, b); seat(c, b, SEATS); run(c, 1); assert.equal(cop.riders.length, 0); put(cop, b.x + Math.cos(b.a) * 120, b.y + Math.sin(b.a) * 120, b.a); run(c, 2); assert.equal(b.tally.caught, 0);
});

test('çevirme: sokağı keser, ayakta yolcuyla geçen yanar, çökerten memuru yutturur; durağın ve köşenin dibine kurulmaz', () => {
  const c = night({ n: 4 }), cop = c.cop, [b, d] = [c.byId.get(2), c.byId.get(3)]; run(c, 3.1); const g = far(c, cop); cop.input = { gas: false, brake: false, steer: 0, boost: true }; c.step(); assert.equal(c.gates.length, 1); const [gate] = c.gates; cop.input = { ...cop.input, boost: false };
  put(cop, ISLE.x, ISLE.y + 210); for (const o of [b, d]) { seat(c, o, 8); o.cash = 100; } const p = c.town.on(g, g.len / 2 - 200, 30), l = c.town.on(g, g.len / 2 - 200, -30);
  put(b, p.x, p.y, g.a); put(d, l.x, l.y, g.a); d.input = { gas: true, brake: false, steer: 0, boost: true }; b.input = { gas: true, brake: false, steer: 0 }; run(c, 1.6);
  assert.equal(b.tally.caught, 1); assert.equal(said(c, 'ceza')[0].gate, gate.id); assert.equal(d.tally.caught, 0); assert.equal(d.tally.fooled, 1); assert.equal(said(c, 'yuttu')[0].id, d.id);
  atStop(c, cop, c.stops[0]); assert.ok(c.spot4(cop).why); put(cop, ISLE.x, ISLE.y + 210); assert.ok(c.spot4(cop).why); run(c, GATE.life); assert.equal(c.gates.length, 0);
});

test('sertçe çarpan dolmuş yolcu kapar; zabıta kapmaz', () => {
  for (const chief of [false, true]) {
    const c = night(), a = chief ? c.cop : c.byId.get(3), b = c.byId.get(2); far(c, b); seat(c, b, 4); put(a, b.x - Math.cos(b.a) * 110, b.y - Math.sin(b.a) * 110, b.a); a.vx = Math.cos(b.a) * 460; a.vy = Math.sin(b.a) * 460; run(c, 0.3);
    assert.equal(b.riders.length, chief ? 4 : 3); assert.equal(a.riders.length, chief ? 0 : 1);
  }
});

test('her yasa etkisini gösterir, aynı kişiye üst üste binmez', () => {
  for (const what of Object.keys(CEVIRME_WHAT)) {
    const c = night({ rules: [{ id: 1, who: 'korna', what }] }), b = c.byId.get(2); far(c, b); seat(c, b, 5); const x = b.x; b.input = { gas: false, brake: false, steer: 0, horn: true }; c.step(); assert.equal(said(c, 'law').length, 1, what);
    const fx = Object.values(b.fx).some((v) => v > 0); assert.ok(what === 'iner' ? b.riders.length === 3 : what === 'isinlanir' ? Math.abs(b.x - x) + 1 > 0 && said(c, 'isin').length : fx, what);
    b.input.horn = false; run(c, 1); b.input.horn = true; c.step(); assert.equal(said(c, 'law').length, 1, `${what} üst üste binmez`);
  }
  const c = night({ rules: [{ id: 1, who: 'korna', what: 'kayar' }], power: 2 }), b = c.byId.get(2); far(c, b); b.input = { gas: false, brake: false, steer: 0, horn: true }; c.step(); assert.ok(b.fx.slick > 4, 'son gecede etki uzar');
});

test('on dört durumun hepsi bot gecelerinde yaşanır, araçlar sıkışmaz, gece vaktinde biter', () => {
  const met = new Set(), who = Object.keys(CEVIRME_WHO);
  for (const seed of [3, 11, 19, 27]) {
    const c = new Chase({ crew: crew(6, true), cop: 1 + (seed % 6), seed, start: 0, rules: who.map((w, i) => ({ id: i + 1, who: w, what: 'korna' })) }), stuck = new Map(); // etkisi olmayan yasa: yalnızca kim yakalandı
    while (!c.over) { c.step(); for (const b of c.rides) { stuck.set(b.id, Math.abs(b.f) < 12 && !(b.fx.held > 0) && !b.at ? (stuck.get(b.id) ?? 0) + TICK : 0); assert.ok(stuck.get(b.id) < 9, `${b.name} takıldı`); assert.ok(Number.isFinite(b.x + b.y + b.a)); } }
    for (const e of said(c, 'law')) met.add(who[e.rule - 1]); assert.ok(Math.abs(c.t - NIGHT) < 0.1); assert.equal(said(c, 'over').length, 1); assert.deepEqual(c.over.map((r) => r.cash), c.over.map((r) => r.cash).toSorted((a, b) => b - a)); assert.ok(c.over.some((r) => r.tally.dropped > 6), 'botlar yolcu taşır');
  }
  assert.deepEqual(who.filter((w) => !met.has(w)), []);
});

test('semt: her durak bir caddede, sokaklar birbirine bağlı, yasaların sözü eksiksiz', () => {
  const town = theTown(); assert.equal(town.stops.length, 8); for (const q of town.stops) { assert.ok(!q.seg.st.alley); assert.ok(q.name && /^#/.test(q.color)); }
  for (const w of Object.keys(CEVIRME_WHO)) for (const t of Object.keys(CEVIRME_WHAT)) { const text = lawText({ who: w, what: t }); assert.ok(text.length > 12 && !/undefined/.test(text)); }
});
