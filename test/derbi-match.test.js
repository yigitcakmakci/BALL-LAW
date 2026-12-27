// GECE DERBİSİ maçı: tel biçimi, gecikmeli ağda kendi oyuncunun tahmini, bağlantısı kopanın yerini tutan bot,
// golden yasaya akış, primler, gecedeki yeri ve gazetesi
import test from 'node:test';
import assert from 'node:assert/strict';
import { Room } from '../server/room.js';
import { Derby } from '../server/derbi.js';
import { writeGazette } from '../server/gazette.js';
import { EVENING } from '../public/shared.js';
import { Bot } from '../public/derbi/bot.js';
import { encodeDerby, openMove, packMove } from '../public/derbi/frames.js';
import { Mirror } from '../public/derbi/mirror.js';
import { FX, GOALS, POINT, PRIM, TICK, dice } from '../public/derbi/rules.js';
import { Marks } from '../public/marks.js';
import { decode, withEvents } from '../public/wire.js';

const close = (a, b, d, what) => assert.ok(Math.abs(a - b) <= d, `${what}: ${a} yerine ${b}`);
const crewOf = (n, humans) => Array.from({ length: n }, (_, i) => ({ id: i + 1, name: `B${i}`, color: i, bot: !humans.includes(i + 1), team: i % 2 }));
const framed = (m, tour, ack) => { const b = encodeDerby(m, tour, false).slice(); new DataView(b.buffer).setUint32(10, ack); return b; };

test('tuşlar ve kare gidiş dönüşte bozulmaz', () => {
  for (const [x, y] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]]) for (const kick of [false, true]) for (const a of [-3, -0.4, 0, 1.7, 3.1]) {
    const k = openMove(packMove({ x, y, a, kick, dash: !kick })), l = Math.hypot(x, y) || 1, r = Math.hypot(k.x, k.y) || 1;
    close(k.x / r, x / l, 0.08, 'yön x'); close(k.y / r, y / l, 0.08, 'yön y'); assert.deepEqual([!!k.kick, !!k.dash], [kick, !kick]); close(Math.cos(k.a - a), 1, 1e-5, 'bakış');
  }
  const m = new Derby({ crew: crewOf(8, [2]), seed: 4, rules: [{ id: 1, who: 'sut', what: 'dev' }], wait: 0.5 });
  for (let i = 0; i < 60 * 9; i++) m.step();
  const body = withEvents(framed(m, 7, 1234), [{ type: 'out', id: 3 }]), s = decode(new Uint8Array(body));
  assert.deepEqual([s.derby, s.tour, s.ack, s.e], [true, 7, 1234, [{ type: 'out', id: 3 }]]); assert.ok(body.length < 420, `${body.length} bayt`);
  const c = new Mirror({ crew: crewOf(8, [2]), score: [0, 0], first: null, at: 0 }, { rules: [], me: 2, send() {} }); c.frame(s);
  c.players.forEach((p, i) => { if (p === c.own) return; close(p.x, m.players[i].x, 0.2, 'x'); close(p.y, m.players[i].y, 0.2, 'y'); }); close(c.ball.x, m.ball.x, 0.2, 'top');
});

test('kötü hatta da kendi oyuncun yerinden oynamaz', () => {
  const rng = dice(9), crew = crewOf(6, [1]), rules = [{ id: 1, who: 'sut', what: 'dev' }, { id: 2, who: 'dusen', what: 'kayar' }], fix = [], ball = [];
  for (let g = 0; g < 3; g++) {
    const srv = new Derby({ crew, rules, seed: 21 + g, wait: 1 }), up = [], down = []; let t = 0;
    const m = new Mirror({ crew, score: [0, 0], first: null, at: 0 }, { rules, me: 1, send: (k, list) => up.push({ at: t + 0.07 + rng() * 0.03, k, list: [...list] }) }), bot = new Bot(m, m.own); bot.extras = () => {}; m.rng = rng;
    const read = () => { const keep = m.own.input; bot.step(); const i = m.own.input; m.own.input = keep; return i; };
    while (t < 25 && !srv.over) {
      t += TICK;
      for (const q of up.filter((q) => q.at <= t)) { up.splice(up.indexOf(q), 1); srv.command(1, q.k, q.list); }
      srv.step();
      if (srv.tick % 2 === 0) { const news = srv.told(); if (rng() > 0.05 || news.length) down.push({ at: t + 0.07 + rng() * 0.03, body: Uint8Array.from(withEvents(framed(srv, 1, srv.inbox.get(1).ack), news)) }); }
      for (const q of down.filter((q) => q.at <= t)) { down.splice(down.indexOf(q), 1); const { x, y } = m.own, b = m.ball, bx = b.x, by = b.y; m.frame(decode(q.body)); if (m.t > 1 && m.phase === 'play') { fix.push(Math.hypot(m.own.x - x, m.own.y - y)); if (m.ball === b) ball.push(Math.hypot(b.x - bx, b.y - by)); } }
      for (let i = 0; i < 3; i++) { m.update(TICK / 3, read); m.pose(); } m.events.length = 0;
      for (const o of [...m.players, ...m.keepers, m.ref, m.ball]) assert.ok([o.X, o.Y].every(Number.isFinite));
    }
  }
  const at = (l, k) => l.sort((a, b) => a - b)[Math.floor(l.length * k)];
  assert.ok(fix.length > 600, `${fix.length} kare`); assert.ok(at(fix, 0.95) < 14, `kendi: ${at(fix, 0.95).toFixed(1)}`); assert.ok(at(ball, 0.95) < 60, `top: ${at(ball, 0.95).toFixed(1)}`);
});

test('gelmeyen girdide oyuncu durur, üç saniye sonra yerine bot geçer; dönen yerini geri alır', () => {
  const m = new Derby({ crew: crewOf(4, [1, 2]), seed: 1, rules: [], wait: 0.01 }), me = m.byId.get(1), go = packMove({ x: 1, y: 0, a: 0, kick: true, dash: false });
  m.command(1, 1, Array(10).fill(go)); m.command(1, 5, 'x'); m.command(77, 1, [go]); assert.equal(m.inbox.get(1).list.length, 10);
  m.step(); assert.ok(m.inbox.get(1).list.length <= 5); assert.ok(me.input.x > 0.9 && me.input.kick);
  for (let i = 0; i < 40; i++) m.step(); assert.ok(!me.input.x && !me.input.kick, 'bağlantı kesilince durur'); assert.equal(m.stand.has(1), false);
  for (let i = 0; i < 180; i++) m.step(); assert.equal(m.stand.has(1), true, 'yerine bot geçti');
  m.command(1, 11, [go]); assert.equal(m.stand.has(1), false, 'dönen yerini alır'); m.setInput(1, 0, 0); assert.equal(m.stand.has(1), true, 'kopan hemen bota geçer');
  m.phase = 'play'; m.punish(1); assert.equal(me.cards, 1);
});

// Süreleri elle ilerletilen oda
function makeRoom(names, bots, options = {}) {
  const room = new Room('TEST', { rng: dice(5), ...options });
  room.setPhase = function (phase, ms, next) { this.phase = phase; this.pending = next ?? null; this.phaseEndsAt = null; }; room.runLoop = () => {};
  const people = names.map((name) => { const seat = { frames: [], view: null, toasts: [] }; seat.p = room.addPlayer(name, { send: (d) => { if (typeof d !== 'string') return seat.frames.push(decode(new Uint8Array(d))); const m = JSON.parse(d); if (m.t === 'room') seat.view = m; if (m.t === 'toast') seat.toasts.push(m.text); } }); seat.say = (m) => room.handle(seat.p, m); return seat; });
  for (let i = 0; i < bots; i++) room.addBot();
  people[0].say({ t: 'mode', mode: 'derbi' });
  return { room, people, next: () => { const f = room.pending; room.pending = null; f(); } };
}
// Topu verilen oyuncunun ayağından karşı ağa yollar
function score(room, id) {
  const { derby } = room.match, p = derby.byId.get(id), s = p.team ? -1 : 1; derby.phase = 'play'; derby.left = 0;
  for (let i = 0; i < 400 && !derby.over; i++) { const b = derby.ball; if (derby.phase === 'play' && i % 40 === 0) { Object.assign(b, { x: s * (FX - 12), y: 0, z: 0, vx: s * 900, vy: 0, vz: 0, owner: null, last: id, lastTeam: p.team }); for (const k of derby.keepers) { k.y = 220; k.hold = 0; } } derby.step(); room.match.send(); }
  assert.ok(derby.over, 'gol oldu'); for (let i = 0; i < 30; i++) derby.step(); room.endRound();
}
function law({ room, next }) { next(); assert.equal(room.phase, 'picking'); const p = room.find(room.pick.by); if (!p.bot) { room.select(p, { who: room.pick.who[0], what: room.pick.what.find((w) => !room.pick.blocked.includes(`${room.pick.who[0]}+${w}`)) }); room.handle(p, { t: 'enact' }); } let guard = 0; while (room.phase !== 'countdown' && room.phase !== 'final' && guard++ < 6) next(); }

test('beş gol: golü yiyen takım yasa yazar, skor ve meşale sonraki başlangıca taşınır, cetvel ve gazete çıkar', () => {
  const g = makeRoom(['Ayşe', 'Can'], 2), { room, people: [a], next } = g; a.say({ t: 'start' });
  assert.equal(room.phase, 'countdown'); const { crew, wins, point } = a.view.derbi; assert.deepEqual([crew.length, wins, point], [4, [0, 0], POINT]); assert.equal(a.view.derbi.tour, room.tour); assert.equal(crew.filter((p) => p.team === 0).length, 2);
  next(); assert.equal(room.phase, 'playing'); room.match.derby.sides[0].fire = 0.4;
  const me = a.view.derbi.crew.find((p) => p.name === 'Ayşe'); score(room, me.id);
  assert.equal(room.phase, 'roundEnd'); assert.deepEqual(room.match.wins, me.team ? [0, 1] : [1, 0]); const { result } = a.view.derbi;
  assert.deepEqual([result.id, result.side, result.over], [me.id, me.team, false]); assert.ok(room.find(me.id).score >= PRIM.gol); assert.notEqual(room.find(room.last.loser).team, me.team, 'yasayı golü yiyen yazar');
  assert.equal(room.match.purse(room.find(me.id)), Math.floor(room.find(me.id).score / POINT)); assert.ok(a.frames.some((f) => f.derby));
  law(g); assert.equal(room.phase, 'countdown'); assert.equal(room.history.length, 1); assert.deepEqual(a.view.derbi.score, room.match.wins); assert.equal(a.view.derbi.first, 1 - me.team, 'golü yiyen başlar'); assert.ok(room.match.derby.sides[0].fire > 0.3, 'coşku kalır');
  for (let n = 2; n <= GOALS; n++) { next(); assert.equal(room.round, n); score(room, me.id); if (n < GOALS) law(g); }
  assert.equal(a.view.derbi.result.over, true); const row = a.view.derbi.sheet.find((r) => r.id === me.id); assert.deepEqual([row.goals, a.view.derbi.sheet.length], [GOALS, 4]); assert.equal(row.prim, room.find(me.id).score);
  next(); assert.equal(room.phase, 'final'); assert.equal(room.rules.length <= 5, true); assert.match(a.view.gazette.lead.text, /5 - 0/); assert.doesNotMatch(JSON.stringify(a.view.gazette), /undefined|NaN|kurban/);
  room.close();
});

test('tüneli herkes geçince beklenmez; meşale ve VAR odadan sahaya ulaşır', () => {
  const { room, people: [a, b] } = makeRoom(['Ayşe', 'Can'], 0); let ends; room.setPhase = function (phase, ms, next) { this.phase = phase; this.pending = next; this.phaseEndsAt = Date.now() + (ms ?? 0); ends = ms; };
  a.say({ t: 'start' }); const { ride, whistle } = room.timing; assert.equal(ends, ride + whistle);
  a.say({ t: 'pass', of: 'ride' }); assert.equal(ends, ride + whistle); b.say({ t: 'pass', of: 'ride' }); assert.equal(ends, whistle); close(room.match.derby.left, whistle / 1000, 0.01, 'düdük öne çekilir');
  room.pending(); const { derby } = room.match, p = derby.byId.get(a.p.id); derby.phase = 'play'; derby.sides[p.team].fire = 1;
  a.say({ t: 'flare', x: 100, y: 50 }); assert.equal(derby.smokes.length, 1); assert.ok(derby.sides[p.team].fire < 0.1);
  a.say({ t: 'flare', x: 'x', y: null }); a.say({ t: 'var' }); a.say({ t: 'c', k: 'x', v: {} }); derby.step(); assert.equal(derby.smokes.length, 1, 'bozuk istek sayılmaz');
  room.close();
});

test('oyun gecesinde takım puanı sayılır; gazete golcüyü ve hakemi anlatır', () => {
  const g = makeRoom(['Ayşe', 'Can', 'Ece', 'Efe'], 0), { room, people: [a] } = g; a.say({ t: 'evening', goal: 3 }); a.say({ t: 'mode', mode: 'derbi' }); a.say({ t: 'start' });
  room.match.wins = [2, 5]; room.players.forEach((p, i) => Object.assign(p, { played: 1, score: [10, 90, 20, 60][i], team: i % 2 })); room.finish();
  const { rows, matches } = a.view.evening, of = (name) => rows.find((r) => r.name === name).total;
  assert.deepEqual([of('Can'), of('Efe'), of('Ece'), of('Ayşe')], [EVENING.win + EVENING.star, EVENING.win, EVENING.star, 0]); assert.deepEqual([matches[0].winner, matches[0].score], ['İskelegücü', '5 - 2']); room.close();
  const person = (id, name, team, score, deeds = {}) => ({ id, name, team, score, wins: 0, deaths: 0, ownGoals: 0, bot: false, deeds });
  const news = writeGazette({ mode: 'derbi', rng: () => 0, derbi: { wins: [5, 3] }, history: [{ who: 'sut', what: 'dev', kills: 14, owner: 1, ownerName: 'Ayşe' }], players: [person(1, 'Ayşe', 0, 190, { d_gol: 3, d_sut: 9 }), person(2, 'Can', 1, 60, { d_gol: 1, d_kart: 2, d_kirmizi: 1 }), person(3, 'Ece', 0, 90, { d_asist: 3 }), person(4, 'Efe', 1, 30, { d_dusme: 8, d_hakem: 2 })] });
  assert.match(JSON.stringify(news.lead), /Yokuşspor/); assert.doesNotMatch(JSON.stringify(news), /undefined|NaN|kurban/); assert.ok(news.items.length >= 3);
});

test('takım işareti derbide yalnızca takıma gider, saha dışına taşmaz, yasa yazılırken konmaz', () => {
  const g = makeRoom(['Ayşe', 'Barış', 'Can', 'Ece'], 0), { room, people, next } = g, got = people.map(() => []); people.forEach((s, i) => { s.p.team = i % 2; const { send } = s.p; s.p.send = (d) => { if (typeof d === 'string' && JSON.parse(d).t === 'mark') got[i].push(JSON.parse(d)); else send(d); }; });
  const [a, b] = people; a.say({ t: 'mark', x: 0, y: 0 }); assert.equal(got.flat().length, 0, 'lobide işaret yok');
  a.say({ t: 'start' }); next(); assert.equal(room.phase, 'playing'); const team = (i) => people[i].p.team, mates = [0, 1, 2, 3].filter((i) => team(i) === team(0));
  a.say({ t: 'mark', x: 99999, y: -40.4, foe: true }); for (const i of [0, 1, 2, 3]) assert.deepEqual(got[i], mates.includes(i) ? [{ t: 'mark', id: a.p.id, x: FX, y: -40, foe: true }] : []);
  a.say({ t: 'mark', x: 1, y: 1 }); assert.equal(got[0].length, 1, 'hemen ardından bir daha konmaz');
  room.match.derby.byId.get(b.p.id).out = 5; b.say({ t: 'mark', x: 5, y: 6 }); assert.equal(got[1].at(-1)?.id, b.p.id, 'kart gören de koyabilir');
  score(room, a.p.id); next(); assert.equal(room.phase, 'picking'); a.p.markedAt = 0; const before = got.flat().length; a.say({ t: 'mark', x: 1, y: 1 }); assert.equal(got.flat().length, before); room.close?.();
});

test('işaretin yazısı moda göre: derbide rakip, savaşta düşman, boş yerde yalnızca ad', () => {
  const said = [], ctx = new Proxy({ globalAlpha: 1, fillText: (t) => said.push(t) }, { get: (o, k) => o[k] ?? (() => {}), set: (o, k, v) => ((o[k] = v), true) }), marks = new Marks(), view = { s: 1, ox: 0, oy: 0, box: { left: 0, top: 0, right: 800, bottom: 600 }, life: 4, who: () => ({ name: 'Can', color: '#fff' }) };
  marks.add({ id: 1, x: 400, y: 300, foe: true }, 0); marks.draw(ctx, 500, { ...view, foe: 'rakip' }); marks.draw(ctx, 500, view); marks.add({ id: 1, x: 400, y: 300, foe: false }, 0); marks.draw(ctx, 500, view); marks.draw(ctx, 4100, view);
  assert.deepEqual(said, ['Can: rakip', 'Can: düşman', 'Can']); assert.equal(marks.list.length, 0, 'süresi dolan silinir');
});
