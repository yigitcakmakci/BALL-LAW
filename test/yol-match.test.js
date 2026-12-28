// YOL ÇALIŞMASI maçı: tel biçimi, gecikmeli ağda kendi kepçenin tahmini, yarış ve parça koyma sırası, para, gece puanı ve gazete
import test from 'node:test';
import assert from 'node:assert/strict';
import { Room } from '../server/room.js';
import { Dig } from '../server/yol.js';
import { writeGazette } from '../server/gazette.js';
import { EVENING } from '../public/shared.js';
import { TICK } from '../public/durak/bus.js';
import { dice } from '../public/durak/road.js';
import { PRIZE } from '../public/durak/rules.js';
import { encodeDig } from '../public/yol/frames.js';
import { Mirror } from '../public/yol/mirror.js';
import { Pilot } from '../public/yol/pilot.js';
import { CLOSING, LAPS, RACES, ROAD } from '../public/yol/race.js';
import { WORKS, built, fit, refuse, spare } from '../public/yol/works.js';
import { decode, withEvents } from '../public/wire.js';

const close = (a, b, d, what) => assert.ok(Math.abs(a - b) <= d, `${what}: ${a} yerine ${b}`), KINDS = Object.keys(WORKS);
const crewOf = (n, humans) => Array.from({ length: n }, (_, i) => ({ id: i + 1, name: `B${i}`, color: i, bot: !humans.includes(i + 1) }));
const strew = (n, rng) => { const works = []; for (const kind of KINDS.slice(0, n)) works.push(built(spare(ROAD, works, kind, rng), works.length + 1, { id: 1, name: 'B0', color: 0 })); return works; };

test('kare gidiş dönüşte bozulmaz', () => {
  const dig = new Dig({ crew: crewOf(8, [2]), works: strew(4, dice(2)), seed: 4, start: 1 });
  for (let i = 0; i < 60 * 12; i++) dig.step();
  const v = dig.view(2, 7, false), body = withEvents(encodeDig(v), [{ type: 'horn', id: 3 }]), s = decode(new Uint8Array(body));
  assert.deepEqual([s.dig, s.tour, s.n, s.eye, s.rigs.length, s.works.length], [true, 7, dig.tick, 1, 8, 4]); assert.deepEqual(s.e, [{ type: 'horn', id: 3 }]);
  s.rigs.forEach((b, i) => { const o = dig.rigs[i]; close(b.x, o.x, 0.02, 'x'); close(b.y, o.y, 0.02, 'y'); close(b.vx, o.vx, 0.1, 'vx'); close(b.run, o.run, 0.1, 'yol'); });
  assert.ok(body.length < 900, `${body.length} bayt`); assert.equal(dig.eyeOf(99).done, null, 'yarışta olmayan öndekini izler');
});

test('kötü ağda da kendi kepçen yerinden oynamaz', () => {
  const rng = dice(22), crew = crewOf(8, [4]), works = strew(3, dice(6)), dig = new Dig({ crew, works, seed: 3, start: 3 }), up = [], down = [], fix = []; let t = 0;
  const m = new Mirror({ crew, works: structuredClone(works), seed: 3, clock: 0 }, { me: 4, send: (k, list) => up.push({ at: t + 0.05 + rng() * 0.02, k, list: [...list] }) }), hand = new Pilot(m, m.own, rng);
  while (t < 40) {
    t += TICK;
    for (const q of up.filter((q) => q.at <= t)) { dig.command(4, q.k, q.list); up.splice(up.indexOf(q), 1); }
    dig.step();
    if (dig.tick % 2 === 0) { const v = dig.view(4, 1, false), told = dig.told().filter((e) => dig.hears(v, e)); if (rng() > 0.05 || told.length) down.push({ at: t + 0.05 + rng() * 0.02, body: Uint8Array.from(withEvents(encodeDig(v), told)) }); }
    for (const q of down.filter((q) => q.at <= t)) { down.splice(down.indexOf(q), 1); const { x, y } = m.own; m.frame(decode(q.body)); if (m.t > 0 && m.own.done === null) fix.push(Math.hypot(m.own.x - x, m.own.y - y)); }
    m.update(TICK, () => { if (m.t <= 0) return { gas: true, brake: false, steer: 0 }; const i = hand.think(); return { ...i, boost: i.act, steer: Math.abs(i.steer) < 0.25 ? 0 : Math.sign(i.steer) }; }); m.pose(); m.events.length = 0;
  }
  fix.sort((a, b) => a - b); assert.ok(m.own.run > 6000, `yalnızca ${m.own.run.toFixed(0)} gidildi`); assert.ok(fix[Math.floor(fix.length * 0.95)] < 12, `düzeltmelerin %95'i ${fix[Math.floor(fix.length * 0.95)].toFixed(1)} altında`);
  for (const b of m.rigs) assert.ok([b.X, b.Y, b.A].every(Number.isFinite));
});

test('girdisi gelmeyenin ayağı gazdan çekilir, uzarsa operatör sürer', () => {
  const dig = new Dig({ crew: crewOf(2, [1, 2]), seed: 1, start: 0.01 }), me = dig.byId.get(1);
  dig.command(1, 1, Array(10).fill(1)); dig.command(77, 1, [1]); dig.command(1, 11, 'x'); dig.step(); assert.ok(me.input.gas);
  for (let i = 0; i < 60; i++) dig.step(); assert.ok(!me.input.gas); for (let i = 0; i < 60 * 5; i++) dig.step(); assert.ok(me.auto, 'yolun ortasında kalmaz');
  dig.command(1, 12, [0]); dig.step(); assert.ok(!me.auto, 'dönünce direksiyon onda');
});

// Süreleri elle ilerletilen oda
function makeRoom(names, bots, options = {}) {
  const room = new Room('TEST', { rng: dice(5), ...options });
  room.setPhase = function (phase, ms, next) { this.phase = phase; this.pending = next ?? null; this.ms = ms; this.phaseEndsAt = null; }; room.runLoop = () => {};
  const people = names.map((name) => { const seat = { view: null, frames: [], shown: [] }; seat.p = room.addPlayer(name, { send: (d) => { if (typeof d !== 'string') return seat.frames.push(decode(new Uint8Array(d))); const m = JSON.parse(d); if (m.t === 'room') seat.view = m; if (m.t === 'koy') seat.shown.push(m); } }); seat.say = (m) => room.handle(seat.p, m); return seat; });
  for (let i = 0; i < bots; i++) room.addBot();
  people[0].say({ t: 'mode', mode: 'yol' });
  return { room, people, next: () => { const f = room.pending; room.pending = null; f(); } };
}
// Kepçeleri verilen sırayla son turun sonuna koyar, yarış bitene kadar sürer
function race(room, order) {
  const dig = room.arena; if (dig.t < 0) dig.t = 0;
  order.forEach((id, i) => { const b = dig.byId.get(id), back = 60 + i * 190, { x, y, a, s } = ROAD.at(-back, 0); Object.assign(b, { x, y, a, s, off: 0, vx: Math.cos(a) * 300, vy: Math.sin(a) * 300, run: ROAD.length * LAPS - back, lap: LAPS - 1 }); });
  for (let i = 0; i < 60 * (CLOSING + 20) && !dig.over; i++) { if (i % 2 === 0) for (const id of dig.inbox.keys()) dig.command(id, i + 1, [1, 1]); dig.step(); room.match.send(); }
  assert.ok(dig.over, 'yarış bitti'); room.endRound();
}
const lay = (room, seat, i = 0) => { const q = spare(ROAD, room.yol.works, room.yol.lay.kinds[i], dice(room.round)); seat.say({ t: 'koy', i, s: q.s, off: q.off, put: true }); return q; };

test('beş yarış: sonuncu parça koyar, parça kalır, yasa yazılmaz', () => {
  const g = makeRoom(['Ayşe', 'Can'], 2), { room, people: [a, b], next } = g; a.say({ t: 'start' });
  assert.equal(room.phase, 'countdown'); assert.equal(a.view.rounds, RACES); assert.equal(a.view.yol.crew.length, 4); next(); assert.equal(room.phase, 'playing');
  const ids = room.players.map((p) => p.id), last = b.p.id, order = [...ids.filter((id) => id !== last), last]; race(room, order);
  assert.equal(room.phase, 'roundEnd'); const { result } = a.view.yol; assert.equal(result[0].prize, PRIZE[0]); assert.equal(result.at(-1).id, last); assert.equal(room.find(result[0].id).wins, 1);
  for (const r of result) assert.equal(room.find(r.id).score, r.kasa, 'kasa hakedişteki kadardır');
  next(); assert.equal(room.phase, 'koy'); const { lay: L } = a.view.yol; assert.equal(L.by, last); assert.equal(new Set(L.kinds).size, 3);
  // Yalnızca sonuncu koyar; uygunsuz yer ve bozuk ileti sayılmaz
  a.say({ t: 'koy', i: 0, s: 2000, off: 0, put: true }); for (const bad of [{ i: 7, s: 1, off: 0 }, { i: 0, s: 'x', off: 0 }, { i: 0, s: null, off: null, put: true }, { i: 0, s: 0, off: 0, put: true }]) b.say({ t: 'koy', ...bad });
  assert.equal(room.yol.works.length, 0); b.say({ t: 'koy', i: 1, s: 2100.4, off: 5 }); assert.deepEqual(a.shown.at(-1), { t: 'koy', i: 1, s: 2100, off: 5 }, 'gösterilen yer herkese gider'); assert.equal(b.shown.length, 0);
  lay(room, b, 1); assert.equal(room.yol.works.length, 1); assert.equal(a.view.yol.works[0].owner.name, 'Can'); assert.equal(a.view.yol.lay.done, 1); lay(room, b, 2); assert.equal(room.yol.works.length, 1, 'ikinci parça konmaz');
  next(); assert.equal(room.phase, 'countdown'); assert.equal(room.round, 2); assert.equal(room.yol.crew[0].id, last, 'sonuncu önde kalkar'); assert.equal(room.arena.works.length, 1);
  for (let n = 2; n <= RACES; n++) { next(); race(room, order); next(); if (n < RACES) { assert.equal(room.phase, 'koy'); const kinds = room.yol.lay.kinds; assert.ok(kinds.every((k) => !room.yol.works.some((p) => p.kind === k)), 'yolda olan parça yeniden gelmez'); lay(room, b); next(); } }
  assert.equal(room.phase, 'final'); assert.equal(room.history.length, 0); assert.equal(a.view.yol.works.length, RACES - 1); assert.match(JSON.stringify(a.view.gazette), /₺/); assert.doesNotMatch(JSON.stringify(a.view.gazette), /yasa|düşüş|puan|undefined|NaN/); room.close();
});

test('koyacak kişi oyalanırsa ya da giderse parça yine konur', () => {
  const g = makeRoom(['Ayşe', 'Can', 'Ece'], 0), { room, people: [a, b], next } = g; a.say({ t: 'start' }); next(); const order = [a.p.id, 3, b.p.id]; order[1] = room.players.find((p) => p.name === 'Ece').id;
  race(room, order); next(); const kind = room.yol.lay.kinds[2], q = spare(ROAD, [], kind, dice(3)); b.say({ t: 'koy', i: 2, s: q.s, off: q.off }); next(); assert.equal(room.yol.works[0].kind, kind, 'süre bitince gösterdiği yere'); close(room.yol.works[0].s, fit(ROAD, kind, q.s, q.off).s, 0.1, 'yer'); next();
  next(); race(room, order); next(); room.disconnect?.(b.p, b.p.socket); room.yol.hurry(b.p); assert.ok(room.ms < room.timing.lay, 'gideni bekletmez'); next(); assert.equal(room.yol.works.length, 2); assert.equal(refuse(ROAD, [room.yol.works[0]], room.yol.works[1]) || null, null); next();
  assert.equal(room.phase, 'countdown'); room.close();
});

test('sonuncu botsa üç yer gösterip kendisi koyar', async () => {
  const g = makeRoom(['Ayşe'], 1, { timing: { botLay: 200 } }), { room, people: [a], next } = g; a.say({ t: 'start' }); next(); race(room, room.players.map((p) => p.id)); next();
  assert.equal(room.phase, 'koy'); assert.equal(room.yol.lay.total, room.timing.botLay); await new Promise((r) => setTimeout(r, room.timing.botLay * 0.75 + 60)); assert.ok(a.shown.length >= 2, `${a.shown.length} yer gösterdi`); next(); assert.equal(room.yol.works.length, 1); room.close();
});

test('gece puanı yarış sırasına göredir; gazete şantiyeyi anlatır', () => {
  const g = makeRoom(['Ayşe', 'Can', 'Ece'], 0), { room, people: [a] } = g; a.say({ t: 'evening', goal: 3 }); a.say({ t: 'mode', mode: 'yol' }); a.say({ t: 'start' });
  room.players.forEach((p, i) => Object.assign(p, { played: 1, score: [120, 480, 300][i], wins: i })); room.finish();
  const { rows, matches } = a.view.evening, of = (name) => rows.find((r) => r.name === name).total; assert.deepEqual([of('Can'), of('Ece'), of('Ayşe')], EVENING.places.slice(0, 3)); assert.equal(matches[0].score, '480₺'); room.close();
  const person = (id, name, score, wins, deeds = {}) => ({ id, name, score, wins, ownGoals: 0, bot: false, deeds }), can = { id: 2, name: 'Can', color: 1 };
  const news = writeGazette({ mode: 'yol', rng: () => 0, history: [], yol: { works: [{ kind: 'yag', owner: can, caught: 14, own: 3 }, { kind: 'rampa', owner: can, caught: 2 }] }, players: [person(1, 'Ayşe', 400, 1, { y_moloz: 6 }), person(2, 'Can', 390, 3, { first: 2 })] });
  assert.deepEqual(news.lead, { name: 'Ayşe', title: 'Kıl payı', text: 'Kasasında 400₺. Can yalnızca 10₺ geride.' }); const all = JSON.stringify(news.items);
  for (const text of ['Can Yağı 14 kez birini yakaladı.', 'Can 3 yarışta birinci oldu ama kasası yetmedi.', 'yola kendi koyduğu parçaya 3 kez yakalandı']) assert.ok(all.includes(text), `${text} yok: ${all}`);
});
