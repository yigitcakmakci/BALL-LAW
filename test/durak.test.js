// Gece dolmuş yarışı: yol, sürüş, yolcu, yasa ve bitiş kuralları
import test from 'node:test';
import assert from 'node:assert/strict';
import { GATE, JUNCTION, Race, lampOf, roadOf, trainOf } from '../public/durak/race.js';
import { SEATS, TANK } from '../public/durak/bus.js';
import { DURAK_WHAT, DURAK_WHO, FARE, PRIZE } from '../public/durak/rules.js';
import { City } from '../public/durak/city.js';
import { Aim, turned, wheel } from '../public/durak/aim.js';
import { openKeys, packKeys } from '../public/durak/frames.js';

const turn = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const bots = (n = 8) => Array.from({ length: n }, (_, i) => ({ id: i + 1, name: `B${i}`, color: i, bot: true }));
const human = [{ id: 1, name: 'Ben', color: 0, bot: false }];
const GO = { gas: true, brake: false, steer: 0, boost: false, horn: false }, STAY = { gas: false, brake: true, steer: 0, boost: false, horn: false };
const run = (r, sec, each) => { for (let i = 0; i < sec * 60 && !r.over; i++) { r.step(); each?.(r); } };
// Tek oyunculu, trafiksiz yol; başlangıç verilmiş
const alone = (rules = [], crew = human) => { const r = new Race({ crew, rules, seed: 5 }); r.cars.length = 0; r.lanes = [[], []]; r.props.length = 0; r.piles.clear(); while (r.t < 0) r.step(); r.events.length = 0; return r; };
const put = (r, b, s, off, f = 0) => { const p = r.road.at(s, off); Object.assign(b, { x: p.x, y: p.y, a: p.a, vx: Math.cos(p.a) * f, vy: Math.sin(p.a) * f, w: 0, s, off, main: true, f }); };

test('yol kesintisizdir; durak, ışık ve ray düz yerdedir', () => {
  const road = roadOf('sahil'), { pts } = road.main;
  for (let i = 1; i < pts.length; i++) assert.ok(Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y) < 60);
  for (const [s, w] of [...road.lights.map((j) => [j.s, JUNCTION]), [road.rail.s, GATE], ...road.stops.filter((q) => !q.last && q.name !== 'Balıkçılar').map((q) => [q.s, 120])]) assert.ok(Math.abs(road.at(s - w).a - road.at(s + w).a) < 0.02, `düz değil: ${s}`);
  for (const cut of road.strips.slice(1)) assert.ok(cut.len < cut.to - cut.from - 300, `${cut.name} kestirme değil`);
});

test('hiçbir bina yola, kavşağa ya da denize taşmaz', () => {
  const road = roadOf('sahil'), city = new City(road); assert.ok(city.blocks.length > 400);
  for (const b of city.blocks) { assert.ok(road.near(b.x, b.y).d > 0); assert.ok(!city.wet(b.x, b.y)); }
});

test('aynı tohum aynı yarışı verir, bütün botlar varır ve kimse yolun dışına çıkmaz', () => {
  const race = () => { const r = new Race({ crew: bots(), seed: 4 }); let out = 0; run(r, 140, () => { if (r.tick % 10) return; for (const b of r.buses) if (r.road.near(b.x, b.y).d > 6) out++; }); return { r, out }; }, a = race(), b = race();
  assert.deepEqual(a.r.over, b.r.over); assert.equal(a.out, 0);
  assert.ok(a.r.over.filter((x) => x.time !== null).length >= 7); assert.ok(a.r.t > 50 && a.r.t < 110, `süre ${a.r.t}`);
  assert.deepEqual(a.r.over.map((x) => x.prize), PRIZE); for (const x of a.r.over) assert.equal(x.total, x.prize + x.fares);
  for (const x of a.r.buses) assert.ok(x.riders.length <= SEATS && x.tank <= TANK);
});

test('yolcu yavaş yanaşana biner, istediği durakta öder, kaçırırsa küser', () => {
  const r = alone(), b = r.buses[0], stop = r.stops[0]; put(r, b, stop.s - 100, stop.off, 400); r.input(1, GO); run(r, 0.3); assert.equal(b.riders.length, 0);
  put(r, b, stop.s, stop.off); r.input(1, STAY); b.fx.loose = 0; run(r, 0.7); assert.ok(b.riders.length >= 2 && b.riders.length <= 5);
  b.riders = [{ skin: 1, to: 1 }, { skin: 2, to: 2 }]; b.load = 2; const cash = b.cash; put(r, b, r.stops[1].s, r.stops[1].off); r.stops[1].folk = []; run(r, 0.4); assert.equal(b.cash, cash + FARE.stop); assert.ok(b.riders.every((x) => x.to !== 1));
  put(r, b, r.stops[2].s + 500, 31, 500); r.input(1, GO); run(r, 0.1); assert.equal(b.riders.find((x) => x.to === 2).sour, true);
});

test('sert vuran, vurduğunun yolcusunu kapar', () => {
  const r = alone([], [{ id: 1, name: 'A', color: 0, bot: false }, { id: 2, name: 'B', color: 1, bot: false }]), [a, b] = r.buses; b.riders = [{ skin: 1, to: 6 }, { skin: 2, to: 6 }]; b.load = 2; put(r, b, 8000, 31); put(r, a, 7880, 31, 640); r.input(1, GO); r.input(2, STAY); run(r, 0.4);
  assert.equal(a.riders.length, 1); assert.equal(b.riders.length, 1); assert.ok(r.events.some((e) => e.type === 'grab' && e.id === 1 && e.from === 2));
});

test('yeşille birlikte gaza basan fırlar, önceden basılı tutan fırlamaz', () => {
  for (const [from, want] of [[-0.3, true], [-2, false]]) { const r = new Race({ crew: human, seed: 5 }); while (r.t < 0.1) { r.input(1, r.t > from ? GO : STAY); r.step(); } assert.equal(r.buses[0].boost > 0, want); }
});

test('kırmızıda geçmek, bariyer kırmak ve trene çarpmak', () => {
  const r = alone([{ id: 1, who: 'kirmizi', what: 'far' }]), b = r.buses[0], j = r.road.lights[0]; while (lampOf(r.t, 0) !== 'red') r.step(); put(r, b, j.s - JUNCTION - 40, 31, 600); r.input(1, GO); run(r, 0.3); assert.equal(b.tally.red, 1); assert.ok(b.fx.dark > 0);
  while (!(trainOf(r.t).on && trainOf(r.t).head > 300 && trainOf(r.t).head < 500)) r.step(); b.riders = [1, 2, 3, 4].map((skin) => ({ skin, to: 7 })); b.load = 4; put(r, b, r.road.rail.s - GATE - 20, 31, 640); r.events.length = 0; run(r, 0.5);
  assert.ok(r.events.some((e) => e.type === 'gate')); assert.ok(r.events.some((e) => e.type === 'train')); assert.equal(b.riders.length, 2); run(r, 3); assert.ok(r.road.near(b.x, b.y).d < 1);
});

test('her yasa etkisi çalışır ve kendiliğinden biter', () => {
  const field = { kayar: 'slick', ters: 'flip', far: 'dark', lastik: 'flat', firlar: 'air', dev: 'giant', hayalet: 'ghost', fren: 'loose', takilir: 'stuck' };
  for (const what of Object.keys(DURAK_WHAT)) {
    const r = alone([{ id: 1, who: 'gaz', what }], [{ id: 1, name: 'A', color: 0, bot: false }, { id: 2, name: 'B', color: 1, bot: false }]), [a, b] = r.buses; put(r, b, 9000, 31); put(r, a, 8000, 31, 300); r.input(2, STAY); r.input(1, GO); r.step(); a.riders = [{ skin: 1, to: 6 }]; a.load = 1; a.tank = 1; r.input(1, { ...GO, boost: true }); r.step();
    assert.ok(r.events.some((e) => e.type === 'law' && e.what === what), what); if (field[what]) assert.ok(a.fx[field[what]] > 0, what); if (what === 'gazdolar') assert.equal(a.tank, TANK); if (what === 'iner') assert.equal(a.riders.length, 0); if (what === 'yerdeg') assert.ok(a.s > b.s);
    r.input(1, GO); run(r, 6.5); if (field[what]) assert.equal(a.fx[field[what]], 0, what); assert.ok(Number.isFinite(a.x + a.y + a.a));
  }
  assert.equal(Object.keys(DURAK_WHO).length, 12);
});

test('direksiyonu bırakan yola hizalanır; sıkışan yola dönebilir', () => {
  const r = alone(), b = r.buses[0]; put(r, b, 6000, 0, 600); b.a += 0.35; r.input(1, GO); run(r, 1.4); assert.ok(Math.abs(turn(b.a - b.ra)) < 0.12, `${turn(b.a - b.ra)}`);
  put(r, b, 9000, 170); b.a += 2.4; r.input(1, STAY); run(r, 0.1); r.back(1); assert.ok(Math.abs(b.off) < 40 && Math.abs(b.a - r.road.at(b.s).a) < 1e-6);
});

test('sürüş: W ileri, S geri, A ve D dolmuşu hemen döndürür; ters dönen çabuk düzelir', () => {
  const go = (keys, sec, { nose = 0, off = 0, f = 0 } = {}) => { const r = alone(), b = r.buses[0]; put(r, b, 6000, off, f); b.a += nose; b.vx = Math.cos(b.a) * f; b.vy = Math.sin(b.a) * f; r.step(); const from = b.s; r.input(1, { gas: false, brake: false, steer: 0, boost: false, horn: false, ...keys }); run(r, sec); return { ds: b.s - from, dy: b.off - off, nose: turn(b.a - b.ra), v: Math.hypot(b.vx, b.vy) }; };
  assert.ok(go({ gas: true }, 1).ds > 180); assert.ok(go({ brake: true }, 1).ds < -120);
  for (const f of [200, 450, 640]) for (const steer of [-1, 1]) { const q = go({ gas: true, steer }, 0.3, { f }); assert.ok(q.nose * steer > 0.35 && q.nose * steer < 1, `${f}: ${q.nose}`); assert.ok(go({ gas: true, steer }, 0.6, { f }).dy * steer > 60); }
  assert.ok(Math.abs(go({ gas: true, steer: 1 }, 1, { nose: Math.PI, off: -60 }).nose) < 0.7); // ters bakan bir saniyede döner
  for (const z of [-1, 1]) assert.ok(go({ gas: true, steer: z }, 1.5, { f: 300, off: z * 150 }).v > 180); // direksiyonu kırık tutan duvara saplanmaz
  const r = alone(), b = r.buses[0]; put(r, b, 6000, 0, 300); r.step(); b.fx.spin = 0.5; b.whirl = 1; r.input(1, GO); let end = null; run(r, 2, () => { if (end === null && !(b.fx.spin > 0)) end = turn(b.a - b.ra); }); assert.ok(end !== null && Math.abs(end) < 0.75, `savrulunca ${end}`);
});

test('yön tuşları: dolmuş nereye bakarsa baksın basılan yöne gider', () => {
  const go = (keys, sec, { nose = 0, off = 31, f = 0, fx = {} } = {}) => { const r = alone(), b = r.buses[0], aim = new Aim(); put(r, b, 6000, off, f); b.a += nose; b.vx = Math.cos(b.a) * f; b.vy = Math.sin(b.a) * f; r.step(); Object.assign(b.fx, fx); const from = b.s; run(r, sec, () => r.input(1, openKeys(packKeys({ boost: false, horn: false, ...aim.read(b, keys) })))); return { ds: b.s - from, dy: b.off - off, nose: turn(b.a - b.ra) }; };
  for (const nose of [0, 1.6, -1.6, 3, -3]) { const q = go({ right: true }, 2.5, { nose }); assert.ok(q.ds > 200 && Math.abs(q.nose) < 0.3, `burun ${nose}: ${q.ds}, ${q.nose}`); }
  for (const off of [-190, 190]) { const q = go({ right: true }, 2, { nose: Math.sign(off) * 1.5, off }); assert.ok(q.ds > 150, `duvara dayalı ${off}: ${q.ds}`); }
  for (const [k, z] of [['up', -1], ['down', 1]]) for (const right of [false, true]) for (const f of [0, 500]) { const q = go({ [k]: true, right }, 1, { f, off: 0 }); assert.ok(q.dy * z > 30, `${k} ${right} ${f}: ${q.dy}`); assert.ok(q.ds > 0); }
  assert.ok(go({ left: true }, 1.5).ds < -60); assert.ok(go({ left: true }, 1.5, { nose: 3 }).ds < -60); assert.ok(go({ left: true, up: true }, 1.6).dy < -20);
  assert.ok(go({ up: true, right: true }, 1, { f: 400, off: 0, fx: { flip: 3 } }).dy > 30, 'direksiyon ters yasası burada da işler');
  assert.deepEqual(new Aim().read(alone().buses[0], {}), { gas: false, brake: false, steer: 0 });
  // Yol yukarı akarken ileri W, sola A'dır
  assert.ok(go(turned({ up: true }), 1).ds > 60); const l = go(turned({ up: true, left: true }), 1, { f: 300, off: 0 }); assert.ok(l.ds > 0 && l.dy < -30); assert.ok(go(turned({ down: true }), 1.5).ds < -60);
  assert.deepEqual(wheel({ up: true, left: true }), { gas: true, brake: false, steer: -1 });
});

test('birinci varınca süre işler, yolda kalanlar yerlerine göre dizilir', () => {
  const r = alone([], [1, 2, 3].map((id) => ({ id, name: `${id}`, color: id, bot: false }))), [a, b, c] = r.buses; put(r, a, r.road.finish - 60, 31, 640); put(r, b, 9000, 31); put(r, c, 12000, 31); for (const id of [2, 3]) r.input(id, STAY); r.input(1, GO); run(r, 40);
  assert.deepEqual(r.over.map((x) => x.id), [1, 3, 2]); assert.equal(r.over[1].time, null); assert.ok(r.closeAt - a.done > 24);
});
