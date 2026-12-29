// ÇEVİRME maçı: tel biçimi, gecikmeli ağda kendi aracının tahmini, gecelerin sırası, zabıtanın el değiştirmesi, parası
import test from 'node:test';
import assert from 'node:assert/strict';
import { Room } from '../server/room.js';
import { Beat } from '../server/cevirme.js';
import { writeGazette } from '../server/gazette.js';
import { EVENING } from '../public/shared.js';
import { TICK } from '../public/durak/bus.js';
import { dice } from '../public/durak/road.js';
import { FX } from '../public/cevirme/chase.js';
import { encodeNight } from '../public/cevirme/frames.js';
import { Mirror } from '../public/cevirme/mirror.js';
import { Wheel } from '../public/cevirme/wheel.js';
import { FARE, NIGHT, POINT } from '../public/cevirme/rules.js';
import { decode, withEvents } from '../public/wire.js';

const close = (a, b, d, what) => assert.ok(Math.abs(a - b) <= d, `${what}: ${a} yerine ${b}`);
const crewOf = (n, humans) => Array.from({ length: n }, (_, i) => ({ id: i + 1, name: `B${i}`, color: i, bot: !humans.includes(i + 1) }));

test('kare gidiş dönüşte bozulmaz: araçlar, yolcular, duraklar, çevirmeler, devrilenler', () => {
  const beat = new Beat({ crew: crewOf(8, [2]), cop: 5, seed: 4, rules: [{ id: 1, who: 'korna', what: 'kayar' }], start: 1 }); let most = 0, gates = 0, loose = 0;
  for (let i = 0; i < 60 * 70; i++) {
    beat.step(); if (i % 97) continue; const v = beat.view(2, 7, false), body = withEvents(encodeNight(v), [{ type: 'horn', id: 3 }]), s = decode(new Uint8Array(body)); most = Math.max(most, body.length); gates += beat.gates.length; loose += beat.cars.filter((c) => c.mode === 'loose').length;
    assert.deepEqual([s.chase, s.tour, s.n, s.eye, s.rides.length, s.cars.length], [true, 7, beat.tick, 1, 8, beat.cars.length]); assert.deepEqual(s.e, [{ type: 'horn', id: 3 }]);
    s.rides.forEach((b, k) => { const o = beat.rides[k]; close(b.x, o.x, 0.01, 'x'); close(b.vx, o.vx, 0.06, 'vx'); close(b.w, o.w, 0.002, 'dönüş'); assert.equal(b.cash, o.cash); assert.deepEqual(b.riders.map((r) => [r.skin, r.to]), o.riders.map((r) => [r.skin, r.to])); for (const f of FX) close(b.fx[f], o.fx[f], 0.051, f); });
    assert.deepEqual(s.stops.map((q) => [q.to, q.folk]), beat.stops.map((q) => [q.to, q.folk])); assert.deepEqual(s.wreck, [...beat.wreck].sort((a, b) => a - b)); s.gates.forEach((g, k) => { close(g.x, beat.gates[k].x, 0.6, 'çevirme'); close(g.until, beat.gates[k].until, 0.06, 'ömrü'); });
    s.cars.forEach((c, k) => { const o = beat.cars[k]; assert.equal(c.mode, o.mode); if (c.mode === 'lane') close(c.s, o.s, 0.2, 'yeri'); else close(c.x, o.x, 0.2, 'yeri'); });
  }
  assert.ok(most < 900, `${most} bayt`); assert.ok(gates > 0 && loose > 0, 'çevirme ve savrulan araç da görüldü'); assert.equal(beat.eyeOf(99), beat.cop, 'gecede olmayan zabıtayı izler');
});

for (const chief of [false, true]) test(`kötü hatta da ${chief ? 'zabıtanın cipi' : 'kendi dolmuşun'} yerinden oynamaz`, () => {
  const rng = dice(9), crew = crewOf(8, [4]), cop = chief ? 4 : 2, rules = [{ id: 1, who: 'indiren', what: 'kayar' }, { id: 2, who: 'carpilan', what: 'dev' }], beat = new Beat({ crew, cop, seed: 3, rules, start: 3 }), up = [], down = [], fix = [], leap = [], heard = [];
  const m = new Mirror({ seed: 3, crew, cop }, { rules, power: 1, me: 4, send: (k, list) => up.push({ at: t + 0.07 + rng() * 0.03, k, list: [...list] }) }), drv = new Wheel(m, m.own, rng); m.own.skill = 1;
  let t = 0, way = 0;
  while (t < 60) {
    t += TICK;
    for (const q of up.filter((q) => q.at <= t)) { beat.command(4, q.k, q.list); up.splice(up.indexOf(q), 1); }
    beat.step();
    if (beat.tick % 2 === 0) { const v = beat.view(4, 1, false), told = beat.news().filter((e) => beat.hears(v, e)); if (rng() > 0.05 || told.length) down.push({ at: t + 0.07 + rng() * 0.03, body: Uint8Array.from(withEvents(encodeNight(v), told)) }); }
    for (const q of down.filter((q) => q.at <= t)) { down.splice(down.indexOf(q), 1); const { x, y } = m.own; m.frame(decode(q.body)); if (m.t > 0) { const d = Math.hypot(m.own.x - x, m.own.y - y); if (d < 190) fix.push(d); } }
    for (let i = 0; i < 3; i++) {
      const o = m.own, x = o.X, y = o.Y; m.update(TICK / 3, () => { if (m.t <= 0) return { gas: true, brake: false, steer: 0 }; const i = drv.think(); return { ...i, steer: Math.abs(i.steer) < 0.25 ? 0 : Math.sign(i.steer) }; }); m.pose();
      const v = Math.hypot(o.vx, o.vy); if (m.t > 0) way += (v * TICK) / 3; if (m.t > 0 && v > 150) leap.push(Math.abs(Math.hypot(o.X - x, o.Y - y) / ((v * TICK) / 3) - 1));
    }
    heard.push(...m.events.splice(0));
  }
  fix.sort((a, b) => a - b); leap.sort((a, b) => a - b); const at = (list, k) => list[Math.floor(list.length * k)];
  assert.ok(way > 5000, `yalnızca ${way.toFixed(0)} gidildi`); assert.ok(at(fix, 0.95) < 12, `düzeltmelerin %95'i ${at(fix, 0.95).toFixed(1)} altında`); assert.ok(at(leap, 0.95) < 0.4, `çizilen yer sıçrıyor: ${at(leap, 0.95).toFixed(2)}`);
  for (const b of m.rides) assert.ok([b.X, b.Y, b.A].every(Number.isFinite)); assert.equal(m.own.cash, m.own.cash | 0); assert.ok(heard.some((e) => e.type === (chief ? 'cevirme' : 'board')), 'sunucunun olayları gelir'); if (!chief) assert.ok(!heard.some((e) => e.type === 'ihbar'), 'ihbarı yalnızca zabıta duyar');
  assert.ok(Math.abs(m.own.riders.length - beat.byId.get(4).riders.length) <= 2);
});

test('gelmeyen girdide ayak gazdan çekilir, dört saniye gelmezse bot sürer; dönen yeniden alır', () => {
  const beat = new Beat({ crew: crewOf(4, [1, 2]), cop: 3, seed: 1, rules: [], start: 0.01 }), me = beat.byId.get(1); beat.cars.length = 0;
  beat.command(1, 1, Array(10).fill(1)); beat.command(1, 5, [2, 2]); beat.command(1, -3, [1]); beat.command(1, 11, 'x'); beat.command(77, 1, [1]); assert.equal(beat.inbox.get(1).list.length, 10, 'eski, bozuk ve yabancı girdi sayılmaz');
  beat.step(); assert.ok(me.input.gas); for (let i = 0; i < 40; i++) beat.step(); assert.ok(!me.input.gas, 'bağlantı kesilince gaz bırakılır');
  const { x, y } = me; for (let i = 0; i < 60 * 9; i++) beat.step(); assert.ok(Math.hypot(me.x - x, me.y - y) > 200, 'yerine bot sürer');
  beat.command(1, 400, Array(10).fill(2)); beat.step(); assert.ok(me.input.brake && !me.input.gas, 'dönen direksiyonu geri alır'); beat.punish(1); assert.ok(me.fx.flip > 2);
});

// --- oda ---------------------------------------------------------------------------------------------

function makeRoom(names, bots, options = {}) {
  const room = new Room('TEST', { rng: dice(5), ...options });
  room.setPhase = function (phase, ms, next) { this.phase = phase; this.pending = next ?? null; this.phaseEndsAt = null; }; room.runLoop = () => {};
  const join = (name) => { const seat = { frames: [], view: null, toasts: [] }; seat.p = room.addPlayer(name, { send: (d) => { if (typeof d !== 'string') return seat.frames.push(decode(new Uint8Array(d))); const m = JSON.parse(d); if (m.t === 'room') seat.view = m; if (m.t === 'toast') seat.toasts.push(m.text); } }); seat.say = (m) => room.handle(seat.p, m); return seat; };
  const people = names.map(join); for (let i = 0; i < bots; i++) room.addBot();
  people[0].say({ t: 'mode', mode: 'cevirme' });
  return { room, people, join, next: () => { const f = room.pending; room.pending = null; f(); } };
}
// Gece sonuna kadar sürer; en az kazanan bellidir
function pass(room, loser) {
  const { beat } = room.match; beat.t = Math.max(beat.t, NIGHT - 0.5); for (const b of beat.rides) b.cash = b.id === loser ? 0 : 50 + b.i * 10;
  for (let i = 0; i < 90 && !beat.over; i++) { if (i % 2 === 0) for (const id of beat.inbox.keys()) beat.command(id, i + 1, [1, 1]); beat.step(); room.match.send(); }
  assert.ok(beat.over, 'gece bitti'); room.endRound();
}
function law({ room, next }) { next(); if (room.phase === 'court') while (room.phase === 'court') next(); assert.equal(room.phase, 'picking'); const p = room.find(room.pick.by); if (!p.bot) { room.select(p, { who: room.pick.who[0], what: room.pick.what.find((w) => !room.pick.blocked.includes(`${room.pick.who[0]}/${w}`)) ?? room.pick.what[0] }); room.handle(p, { t: 'stamp' }); } let guard = 0; while (room.phase === 'picking' && guard++ < 9) next(); }

test('dört gece: herkes bir kez zabıta olur, en az kazanan yazar, kasalar birikir', () => {
  const g = makeRoom(['Ayşe', 'Can'], 2), { room, people: [a], next } = g; a.say({ t: 'start' });
  assert.equal(room.phase, 'countdown'); assert.equal(a.view.rounds, 4); assert.equal(a.view.cevirme.crew.length, 4); assert.equal(a.view.cevirme.tour, room.tour); assert.ok(room.find(a.view.cevirme.cop).bot, 'ilk gecenin zabıtası bottur');
  const chiefs = [], ids = room.players.map((p) => p.id);
  for (let n = 1; n <= 4; n++) {
    assert.equal(room.round, n); chiefs.push(room.match.cop); next(); assert.equal(room.phase, 'playing'); assert.equal(room.match.beat.power, n === 4 ? 2 : 1); const loser = ids[n % 4]; pass(room, loser);
    const { result, final } = a.view.cevirme; assert.equal(result.at(-1).id, loser); assert.equal(room.last.loser, loser); assert.equal(final, n === 4); for (const r of result) assert.equal(room.find(r.id).score, r.kasa, 'kasa defterdeki kadardır'); assert.equal(result.filter((r) => r.cop).length, 1);
    if (n < 4) { law(g); assert.equal(room.phase, 'countdown'); assert.equal(room.history.length, n); assert.equal(room.history.at(-1).owner, loser); } else next();
  }
  assert.deepEqual(chiefs.toSorted(), ids.toSorted()); assert.equal(room.phase, 'final'); assert.match(a.view.gazette.lead.text, /₺/); assert.doesNotMatch(JSON.stringify(a.view.gazette), /düşüş|kurban|undefined|NaN/); assert.ok(a.frames.some((f) => f.chase && f.ack > 0), 'girdinin işlendiği geri bildirilir'); assert.equal(room.match?.purse?.(room.players[0]) ?? 0, room.match ? Math.floor(room.players[0].score / POINT) : 0); room.close();
});

test('iki kişilik odayı bot tamamlar; sonradan gelen botun yerine geçer ve ona da gece düşer', () => {
  const g = makeRoom(['Ayşe', 'Can'], 0), { room, people: [a], join, next } = g; a.say({ t: 'start' }); assert.equal(room.match.crew.length, 4); assert.equal(room.players.filter((p) => p.sub).length, 2); next();
  const late = join('Ece'); assert.ok(late.view.cevirme && !late.view.cevirme.crew.some((p) => p.id === late.p.id), 'bu geceyi izler'); assert.equal(room.players.filter((p) => p.connected).length, 4, 'botun yerini alır'); for (let i = 0; i < 8; i++) { room.match.beat.step(); room.match.send(); } assert.ok(late.frames.length > 0);
  pass(room, a.p.id); law(g); assert.ok(room.match.crew.some((p) => p.id === late.p.id)); const seen = new Set([room.match.cop]); while (room.phase !== 'final') { next(); pass(room, a.p.id); if (room.match.lastRound()) { next(); break; } law(g); seen.add(room.match.cop); }
  assert.ok(seen.has(late.p.id), 'sonradan gelen de zabıta olur'); assert.ok(room.round <= 6); assert.equal(room.phase, 'final'); room.close();
});

test('ihbar yalnızca zabıtaya gider; yasa uygulanınca sayılır', () => {
  const g = makeRoom(['Ayşe', 'Can'], 2), { room, people: [a, b], next } = g; a.say({ t: 'start' }); room.rules.push({ id: 9, who: 'indiren', what: 'kayar', owner: a.p.id, ownerName: 'Ayşe', kills: 0 }); room.match.cop = b.p.id; const { crew } = room.match;
  room.arena = new Beat({ crew, cop: b.p.id, rules: room.rules, seed: 3, start: 0 }); next(); const { beat } = room.match, me = beat.byId.get(a.p.id), q = beat.stops[0]; beat.cars.length = 0; me.riders = Array.from({ length: 6 }, () => ({ skin: 1, to: q.i })); q.folk = [1, 2]; const p = beat.town.on(q.seg, beat.along(q), 38); Object.assign(me, { x: p.x, y: p.y, a: p.a }); a.frames.length = b.frames.length = 0;
  me.riders = Array.from({ length: 6 }, () => ({ skin: 1, to: 5 })); for (let i = 0; i < 40; i++) { beat.step(); room.match.send(); } const types = (s) => s.frames.flatMap((f) => f.e ?? []).map((e) => e.type); assert.ok(types(b).includes('ihbar')); assert.ok(!types(a).includes('ihbar'));
  me.riders = [{ skin: 1, to: q.i }]; for (let i = 0; i < 40; i++) { beat.step(); room.match.send(); } assert.equal(me.cash >= FARE, true); assert.equal(room.rules.at(-1).kills, 1); assert.equal(a.p.ownGoals, 1); room.close();
});

test('sayım sürerken yolu herkes bitirince beklenmez', () => {
  const { room, people: [a, b] } = makeRoom(['Ayşe', 'Can'], 2); let ends; room.setPhase = function (phase, ms, next) { this.phase = phase; this.pending = next; this.phaseEndsAt = Date.now() + (ms ?? 0); ends = ms; };
  a.say({ t: 'start' }); const { night, curtain, ride } = room.timing, first = room.rode ? ride : curtain; assert.equal(ends, night + first); close(room.match.beat.t, -(night + first) / 1000, 0.05, 'başlangıç saati');
  room.rode = true; room.match.prepare(); assert.equal(ends, night + ride); a.say({ t: 'pass', of: 'ride' }); assert.equal(ends, night + ride); b.say({ t: 'pass', of: 'ride' }); assert.equal(ends, night); close(room.match.beat.t, -night / 1000, 0.05, 'saat kısalır'); room.close();
});

test('oyun gecesinde kasa sıraya göre sayılır; gazete geceyi anlatır', () => {
  const g = makeRoom(['Ayşe', 'Can', 'Ece'], 1), { room, people: [a] } = g; a.say({ t: 'evening', goal: 3 }); a.say({ t: 'mode', mode: 'cevirme' }); a.say({ t: 'start' });
  room.players.forEach((p, i) => Object.assign(p, { played: 1, score: [120, 480, 300, 20][i], wins: i })); room.finish(); const { rows, matches } = a.view.evening, of = (name) => rows.find((r) => r.name === name).total; assert.deepEqual([of('Can'), of('Ece'), of('Ayşe')], EVENING.places.slice(0, 3)); assert.equal(matches[0].score, '480₺'); room.close();
  const person = (id, name, score, wins, deeds = {}) => ({ id, name, score, wins, ownGoals: 0, bot: false, deeds }), news = writeGazette({ mode: 'cevirme', cevirme: {}, rng: () => 0, history: [{ who: 'ayakta', what: 'kayar', kills: 30, owner: 1, ownerName: 'Ayşe' }], players: [person(1, 'Ayşe', 400, 1, { c_inen: 22, c_ceza: 1 }), person(2, 'Can', 390, 2, { c_ceza: 6, c_yut: 3 }), person(3, 'Ece', 200, 0, { c_kesti: 5 })] });
  assert.ok(news.lead.text.includes('400₺')); const all = JSON.stringify(news); assert.doesNotMatch(all, /undefined|NaN|düşüş|kurban/); assert.ok(news.items.length >= 3, all); assert.deepEqual(news.lead, { name: 'Ayşe', title: 'Bir bilet farkla', text: 'Kasasında 400₺. Can yalnızca 10₺ geride.' });
});
