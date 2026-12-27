// SON DURAK maçı: tel biçimi, gecikmeli ağda kendi dolmuşunun tahmini, seferlerin akışı, parası ve gecedeki yeri
import test from 'node:test';
import assert from 'node:assert/strict';
import { Room } from '../server/room.js';
import { Trip } from '../server/durak.js';
import { writeGazette } from '../server/gazette.js';
import { EVENING } from '../public/shared.js';
import { TICK } from '../public/durak/bus.js';
import { Driver } from '../public/durak/driver.js';
import { KEY_BITS, encodeTrip, openKeys, packKeys } from '../public/durak/frames.js';
import { Mirror } from '../public/durak/mirror.js';
import { dice } from '../public/durak/road.js';
import { CLOSING, POINT, PRIZE } from '../public/durak/rules.js';
import { decode, withEvents } from '../public/wire.js';

const close = (a, b, d, what) => assert.ok(Math.abs(a - b) <= d, `${what}: ${a} yerine ${b}`);
const crewOf = (n, humans) => Array.from({ length: n }, (_, i) => ({ id: i + 1, name: `B${i}`, color: i, bot: !humans.includes(i + 1) }));
const infoOf = (trip, seed, crew) => ({ seed, crew, wreck: [...trip.wreck], folk: trip.stops.map((q) => q.folk.map((r) => [r.skin, r.to])), riders: trip.buses.map((b) => b.riders.map((r) => [r.skin, r.to])) });

test('kare gidiş dönüşte bozulmaz; tuşlar ve yarım direksiyon tek sayıya sığar', () => {
  for (let n = 0; n < 64; n++) { const k = openKeys(n); if ((n & 12) !== 12) assert.equal(packKeys(k), n); }
  for (let s = -1; s <= 1; s += 0.05) { const k = openKeys(packKeys({ gas: true, steer: s, horn: true }) & KEY_BITS); close(k.steer, s, 0.034, 'direksiyon'); assert.ok(k.gas && k.horn && !k.brake && !k.boost); }
  const trip = new Trip({ crew: crewOf(8, [2]), seed: 4, rules: [{ id: 1, who: 'gaz', what: 'kayar' }], start: 1 });
  for (let i = 0; i < 60 * 14; i++) trip.step();
  const v = trip.view(2, 7, false), eye = trip.buses.indexOf(v.eye), body = withEvents(encodeTrip({ ...v, eye }), [{ type: 'horn', id: 3 }]), s = decode(new Uint8Array(body));
  assert.deepEqual([s.trip, s.tour, s.n, s.eye, s.buses.length, s.cars.length], [true, 7, trip.tick, eye, 8, v.cars.length]);
  assert.deepEqual(s.e, [{ type: 'horn', id: 3 }]);
  s.buses.forEach((b, i) => { const o = trip.buses[i]; close(b.x, o.x, 0.01, 'x'); close(b.y, o.y, 0.01, 'y'); close(b.vx, o.vx, 0.06, 'vx'); close(b.w, o.w, 0.002, 'dönüş'); });
  assert.ok(body.length < 900, `${body.length} bayt`);
  assert.equal(trip.eyeOf(99).done, null, 'yarışta olmayan öndekini izler');
});

test('kötü hatta da kendi dolmuşun yerinden oynamaz', () => {
  const rng = dice(9), crew = crewOf(8, [4]), rules = [{ id: 1, who: 'gaz', what: 'kayar' }, { id: 2, who: 'carpilan', what: 'dev' }], trip = new Trip({ crew, seed: 3, rules, start: 3 }), up = [], down = [], fix = [], leap = [];
  const m = new Mirror(infoOf(trip, 3, crew), { rules, power: 1, me: 4, send: (k, list) => up.push({ at: t + 0.07 + rng() * 0.03, k, list: [...list] }) }), drv = new Driver(m, m.own, rng);
  let t = 0;
  while (t < 45) {
    t += TICK;
    for (const q of up.filter((q) => q.at <= t)) { trip.command(4, q.k, q.list); up.splice(up.indexOf(q), 1); }
    trip.step();
    if (trip.tick % 2 === 0) { const v = trip.view(4, 1, false), told = trip.told().filter((e) => trip.hears(v, e)); if (rng() > 0.05 || told.length) down.push({ at: t + 0.07 + rng() * 0.03, body: Uint8Array.from(withEvents(encodeTrip({ ...v, eye: 3 }), told)) }); }
    for (const q of down.filter((q) => q.at <= t)) { down.splice(down.indexOf(q), 1); const { x, y } = m.own; m.frame(decode(q.body)); if (m.t > 0) fix.push(Math.hypot(m.own.x - x, m.own.y - y)); }
    // 180 Hz ekran: çizilen yer her karede hız kadar ilerler, sunucunun karesi gelince geri sıçramaz
    for (let i = 0; i < 3; i++) {
      const o = m.own, x = o.X, y = o.Y; m.update(TICK / 3, () => { if (m.t <= 0) return { gas: true, brake: false, steer: 0 }; const i = drv.think(); return { ...i, steer: Math.abs(i.steer) < 0.25 ? 0 : Math.sign(i.steer) }; }); m.pose();
      const v = Math.hypot(o.vx, o.vy); if (m.t > 0 && v > 150) leap.push(Math.abs(Math.hypot(o.X - x, o.Y - y) / (v * TICK / 3) - 1));
    }
    m.events.length = 0;
  }
  fix.sort((a, b) => a - b);
  leap.sort((a, b) => a - b); assert.ok(leap[Math.floor(leap.length * 0.95)] < 0.35, `çizilen yer sıçrıyor: ${leap[Math.floor(leap.length * 0.95)].toFixed(2)}`);
  assert.ok(m.own.s > 6000, `yalnızca ${m.own.s.toFixed(0)} gidildi`);
  assert.ok(fix[Math.floor(fix.length * 0.95)] < 12, `düzeltmelerin %95'i ${fix[Math.floor(fix.length * 0.95)].toFixed(1)} altında`);
  for (const b of m.buses) assert.ok([b.X, b.Y, b.A].every(Number.isFinite));
});

test('gelmeyen girdide ayak gazdan çekilir, birikende eskiler atlanır', () => {
  const trip = new Trip({ crew: crewOf(2, [1, 2]), seed: 1, rules: [], start: 0.01 }), me = trip.byId.get(1); trip.cars.length = 0; trip.lanes = [[], []];
  trip.command(1, 1, Array(10).fill(1)); trip.command(1, 11, Array(10).fill(1)); assert.equal(trip.inbox.get(1).list.length, 20);
  trip.command(1, 5, [2, 2]); trip.command(1, -3, [1]); trip.command(1, 21, 'x'); trip.command(77, 1, [1]); assert.equal(trip.inbox.get(1).list.length, 20, 'eski, bozuk ve yabancı girdi sayılmaz');
  trip.step(); assert.ok(trip.inbox.get(1).list.length <= 5); assert.ok(me.input.gas);
  for (let i = 0; i < 40; i++) trip.step(); assert.ok(!me.input.gas, 'bağlantı kesilince gaz bırakılır');
  trip.punish(1); assert.ok(me.fx.flip > 2);
});

// Süreleri elle ilerletilen oda
function makeRoom(names, bots, options = {}) {
  const room = new Room('TEST', { rng: dice(5), ...options });
  room.setPhase = function (phase, ms, next) { this.phase = phase; this.pending = next ?? null; this.phaseEndsAt = null; }; room.runLoop = () => {};
  const people = names.map((name) => { const seat = { frames: [], view: null, toasts: [] }; seat.p = room.addPlayer(name, { send: (d) => { if (typeof d !== 'string') return seat.frames.push(decode(new Uint8Array(d))); const m = JSON.parse(d); if (m.t === 'room') seat.view = m; if (m.t === 'toast') seat.toasts.push(m.text); } }); seat.say = (m) => room.handle(seat.p, m); return seat; });
  for (let i = 0; i < bots; i++) room.addBot();
  people[0].say({ t: 'mode', mode: 'durak' });
  return { room, people, next: () => { const f = room.pending; room.pending = null; f(); } };
}
// Dolmuşları verilen sırayla son durağın önüne koyar, sefer bitene kadar sürer
function race(room, order) {
  const { trip } = room.match; trip.cars.length = 0; trip.lanes = [[], []];
  order.forEach((id, i) => { const b = trip.byId.get(id), s = trip.road.finish - 40 - i * 170, p = trip.road.at(s, 0); Object.assign(b, { x: p.x, y: p.y, a: p.a, s, off: 0, main: true, vx: Math.cos(p.a) * 500, vy: Math.sin(p.a) * 500 }); });
  for (let i = 0; i < 60 * (CLOSING + 20) && !trip.over; i++) { if (i % 2 === 0) for (const id of trip.inbox.keys()) trip.command(id, i + 1, [1, 1]); trip.step(); room.match.send(); }
  assert.ok(trip.over, 'sefer bitti'); room.endRound();
}
function law({ room, next }) { next(); assert.equal(room.phase, 'picking'); const p = room.find(room.pick.by); if (!p.bot) { room.select(p, { who: room.pick.who[0], what: room.pick.what.find((w) => !room.pick.blocked.includes(`${room.pick.who[0]}/${w}`)) ?? room.pick.what[0] }); room.handle(p, { t: 'stamp' }); } let guard = 0; while (room.phase !== 'countdown' && room.phase !== 'final' && guard++ < 6) next(); }

test('beş sefer: sıraya göre para, sonuncu yasa yazar, kasası dolu olan arkadan kalkar', () => {
  const g = makeRoom(['Ayşe', 'Can'], 2), { room, people: [a, b], next } = g; a.say({ t: 'start' });
  assert.equal(room.phase, 'countdown'); assert.equal(a.view.rounds, 5); assert.equal(a.view.durak.crew.length, 4); assert.equal(a.view.durak.tour, room.tour);
  next(); assert.equal(room.phase, 'playing');
  const ids = room.players.map((p) => p.id), first = [ids[0], ids[2], ids[3], ids[1]]; race(room, first);
  assert.equal(room.phase, 'roundEnd'); const { result } = a.view.durak;
  assert.equal(result[0].id, ids[0]); assert.equal(result[0].prize, PRIZE[0]); assert.equal(room.last.loser, result.at(-1).id);
  for (const r of result) assert.equal(room.find(r.id).score, r.total, 'kasa fişteki kadardır');
  assert.equal(room.find(ids[0]).wins, 1); assert.equal(room.match.purse(room.find(ids[0])), Math.floor(result[0].total / POINT));
  assert.ok(a.frames.some((f) => f.trip && f.ack > 0), 'girdinin işlendiği geri bildirilir');
  law(g); assert.equal(room.phase, 'countdown'); assert.ok(room.history.length === 1 && room.history[0].who);
  const { crew, seed } = room.match, scores = crew.map((c) => room.find(c.id).score); assert.deepEqual(scores, [...scores].sort((x, y) => x - y), 'en zengin en arkada'); assert.notEqual(seed, undefined);
  for (let n = 2; n <= 5; n++) { next(); assert.equal(room.round, n); assert.equal(room.match.trip.power, n === 5 ? 2 : 1); race(room, room.players.map((p) => p.id)); if (n < 5) law(g); else next(); }
  assert.equal(room.phase, 'final'); assert.match(a.view.gazette.lead.text, /₺/); assert.doesNotMatch(JSON.stringify(a.view.gazette), /düşüş|kurban|undefined|NaN/);
  room.close();
});

test('sayım sürerken yolu herkes bitirince beklenmez', () => {
  const { room, people: [a, b] } = makeRoom(['Ayşe', 'Can'], 1); let ends; room.setPhase = function (phase, ms, next) { this.phase = phase; this.pending = next; this.phaseEndsAt = Date.now() + (ms ?? 0); ends = ms; };
  a.say({ t: 'start' }); const { ride, grid } = room.timing; assert.equal(ends, ride + grid); close(room.match.trip.t, -(ride + grid) / 1000, 0.05, 'başlangıç saati');
  a.say({ t: 'pass', of: 'ride' }); assert.equal(ends, ride + grid); b.say({ t: 'pass', of: 'ride' }); assert.equal(ends, grid); close(room.match.trip.t, -grid / 1000, 0.05, 'saat kısalır');
  room.close();
});

test('oyun gecesinde para, puana çevrilmeden sıraya göre sayılır; gazete yolculuğu anlatır', () => {
  const g = makeRoom(['Ayşe', 'Can', 'Ece'], 0), { room, people: [a] } = g; a.say({ t: 'evening', goal: 3 }); a.say({ t: 'mode', mode: 'durak' }); a.say({ t: 'start' });
  room.players.forEach((p, i) => Object.assign(p, { played: 1, score: [120, 480, 300][i], wins: i })); room.finish();
  const { rows, matches } = a.view.evening, of = (name) => rows.find((r) => r.name === name).total;
  assert.deepEqual([of('Can'), of('Ece'), of('Ayşe')], EVENING.places.slice(0, 3)); assert.equal(matches[0].score, '480₺'); room.close();
  const person = (id, name, score, wins, deeds = {}) => ({ id, name, score, wins, ownGoals: 0, bot: false, deeds });
  const news = writeGazette({ mode: 'durak', rng: () => 0, history: [{ who: 'gaz', what: 'kayar', kills: 30, owner: 1, ownerName: 'Ayşe' }], players: [person(1, 'Ayşe', 400, 1, { d_crash: 9, d_boarded: 4 }), person(2, 'Can', 390, 3, { d_grabbed: 4, d_boarded: 6 })] });
  assert.deepEqual(news.lead, { name: 'Ayşe', title: 'Kıl payı', text: 'Kasasında 400₺. Can yalnızca 10₺ geride.' });
  for (const text of ['"Gaza abanan yağda gibi kayar" 30 kez uygulandı. Yazan: Ayşe.', 'Can 3 seferde birinci oldu ama kasası yetmedi.', 'Ayşe, trafikteki 9 araca çarptı.', 'Can, rakiplerinden 4 yolcu kaptı.']) assert.ok(news.items.some((i) => i.text === text), text);
});
