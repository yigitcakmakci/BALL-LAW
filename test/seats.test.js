// Oturma düzeni: dolu odada bot yer açar, kopan oyuncu puanıyla döner, takımlar eksik kalmaz
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Arena } from '../server/arena.js';
import { Battle } from '../server/battle.js';
import { createGame, listen } from '../server/index.js';
import { Room } from '../server/room.js';

const dice = (seed) => () => { seed = (seed * 48271) % 2147483647; return seed / 2147483647; };
// Süreleri elle ilerletilen oda
function makeRoom(names, bots, mode) {
  const room = new Room('TEST', { rng: dice(7) });
  room.setPhase = function (phase, ms, next) { this.phase = phase; this.pending = next ?? null; this.phaseEndsAt = null; }; room.runLoop = () => {};
  const come = (name) => { const seat = { toasts: [] }; seat.p = room.addPlayer(name, { send: (d) => { if (typeof d !== 'string') return; const m = JSON.parse(d); if (m.t === 'room') seat.view = m; if (m.t === 'toast') seat.toasts.push(m.text); } }); return seat; };
  const people = names.map(come);
  for (let i = 0; i < bots; i++) room.addBot();
  room.setUp({ t: 'mode', mode });
  return { room, people, come, next: () => { const f = room.pending; room.pending = null; f(); } };
}
const sizes = (room) => [0, 1].map((t) => room.players.filter((p) => p.team === t).length);

test('dolu odaya gelen insana bot yer açar, takım sayıları bozulmaz; sekiz insan varsa oda doludur', () => {
  const { room, people: [a], come } = makeRoom(['Ayşe'], 7, 'pvp'), before = sizes(room);
  assert.deepEqual(before, [4, 4]);
  const b = come('Barış');
  assert.ok(b.p); assert.equal(room.players.length, 8); assert.equal(room.players.filter((p) => p.bot).length, 6); assert.deepEqual(sizes(room), before);
  assert.match(b.toasts[0], /yerini sana bıraktı/); assert.match(a.toasts[0], /Barış geldi/);
  for (let i = 0; i < 6; i++) assert.ok(come(`Kişi ${i}`).p);
  assert.equal(come('Fazla').p, null); assert.equal(room.players.length, 8);
  room.close();
});

test('maç sürerken yer açan botun topu tur bitene kadar arenada, adı ekranda kalır', () => {
  for (const mode of ['klasik', 'pvp', 'emanet', 'ferman', 'durak', 'yol', 'derbi']) {
    const { room, people: [a], come, next } = makeRoom(['Ayşe'], 7, mode); room.start(a.p);
    while (room.phase !== 'playing') next();
    const ids = room.players.filter((p) => p.bot).map((p) => p.id), b = come('Barış'), [gone] = a.view.gone;
    assert.ok(b.p, mode); assert.ok(ids.includes(gone.id)); assert.ok(gone.bot && gone.name); assert.ok(!room.find(gone.id));
    for (let i = 0; i < 60; i++) room.arena.step();
    assert.equal(b.view.players.find((p) => p.id === b.p.id).in, false, 'sıradaki turda girer');
    room.close();
  }
});

test('FERMAN\'da ordular kurulurken botun yerine geçen, onun parasını ve ordusunu alır', () => {
  const { room, people: [a], come, next } = makeRoom(['Ayşe'], 7, 'ferman'); room.start(a.p);
  while (room.phase !== 'plan') next();
  const had = new Map(room.players.map((p) => [p.id, { money: p.money, units: room.match.plans.get(p.id) }])), b = come('Barış'), old = had.get(a.view.gone[0].id);
  assert.equal(b.p.money, old.money); assert.deepEqual(room.match.plans.get(b.p.id), old.units); assert.ok(b.view.players.find((p) => p.id === b.p.id && !p.late));
  next(); assert.ok(room.arena.units.some((u) => u.owner === b.p.id)); room.close();
});

test('SUMO: yasanın puanını ancak yazan arenadayken alır, bilerek düşüp yasa biriktirmek kazandırmaz', () => {
  const { room, people: [a, b, c], next } = makeRoom(['Ayşe', 'Barış', 'Can'], 0, 'klasik'); room.start(a.p); next();
  const rule = { id: 1, owner: a.p.id, kills: 0 }, fall = (p) => { room.arena.byId.get(p.id).alive = false; room.scoreFall({ id: p.id, rule, killer: null }); };
  assert.ok(room.arena instanceof Arena);
  fall(b.p); assert.equal(a.p.score, 1); assert.equal(rule.kills, 1);
  fall(a.p); assert.equal(a.p.ownGoals, 1); fall(c.p); assert.equal(a.p.score, 1, 'düşmüşken puan yok'); assert.equal(rule.kills, 3, 'yasa yine sayılır');
  room.close();
});

for (const mode of ['pvp', 'derbi']) {
  test(`${mode}: kopan oyuncunun yerine sonraki turda da bot oynar, dönen yerini geri alır`, () => {
    const { room, people: [a, b], next } = makeRoom(['Ayşe', 'Barış'], 2, mode); room.start(a.p); while (room.phase !== 'playing') next();
    room.disconnect(b.p); room.round--; room.nextRound();
    assert.equal(room.arena.players.length, 4, 'takımı eksik başlamaz'); while (room.phase !== 'playing') next();
    const me = room.arena.byId.get(b.p.id), from = [me.x, me.y], covered = () => (mode === 'pvp' ? me.stand : room.arena.stand.has(b.p.id));
    assert.ok(covered()); for (let i = 0; i < 600; i++) room.arena.step(); assert.notDeepEqual([me.x, me.y], from, 'bot yürütür');
    assert.equal(room.reconnect(b.p.token, { send() {} }), b.p); room.handle(b.p, { t: 'c', k: 1, v: mode === 'pvp' ? 0 : [0], c: [[0, 0, 0, 0]] }); assert.equal(covered(), false);
    room.close();
  });

  test(`${mode}: çıkanın yerini bot tutar, dönene ya da yeni gelene bırakır, maçtan sonra odada kalmaz`, () => {
    const { room, people: [a, b, c], come, next } = makeRoom(['Ayşe', 'Barış', 'Can', 'Derya'], 0, mode); room.start(a.p); while (room.phase !== 'playing') next();
    const was = sizes(room), { team } = b.p; room.remove(b.p);
    const sub = room.players.find((p) => p.sub); assert.equal(sub.team, team); assert.deepEqual(sizes(room), was); assert.match(a.toasts.at(-1), /Barış çıktı, yerine \S+ \S+ geçti/); assert.equal(a.view.gone[0].name, 'Barış');
    const d = come('Barış'); assert.equal(d.p.team, team); assert.ok(!room.find(sub.id)); assert.equal(room.players.length, 4);
    room.remove(c.p); assert.ok(room.players.some((p) => p.sub)); room.backToLobby('Maç bozuldu.'); assert.ok(!room.players.some((p) => p.bot)); assert.deepEqual(a.view.gone, []);
    room.close();
  });
}

test('PvP\'de yere düşmüşken dönen oyuncu bota karışmaz, iki kişilik maçta kalan tek başına bırakılmaz', () => {
  const { room, people: [a, b], next } = makeRoom(['Ayşe', 'Barış'], 0, 'pvp'); room.start(a.p); while (room.phase !== 'playing') next();
  assert.ok(room.arena instanceof Battle); room.remove(b.p); assert.equal(room.players.length, 1, 'tek kalana bot eklenmez');
  room.nextRound(); assert.equal(room.phase, 'lobby'); room.close();
});

test('gazeteden yeniden başlarken takımlar eşitlenir, lobide kurulan takıma dokunulmaz', () => {
  const { room, people: [a] } = makeRoom(['Ayşe', 'Barış', 'Can', 'Derya', 'Ece'], 0, 'pvp');
  room.players.forEach((p, i) => { p.team = Number(i > 0); }); room.start(a.p); assert.deepEqual(sizes(room), [1, 4]);
  room.phase = 'final'; room.start(a.p); assert.deepEqual(sizes(room), [2, 3]); room.close();
});

// --- gerçek bağlantıyla ---

async function online(fn) {
  const game = createGame(), port = await listen(game.http, 0, '127.0.0.1'), open = [];
  const client = (hello) => new Promise((resolve) => {
    const ws = new WebSocket(`ws://127.0.0.1:${port}`), c = { ws, got: [], send: (m) => ws.send(JSON.stringify(m)) }; open.push(ws); ws.binaryType = 'arraybuffer';
    c.until = async (ok) => { for (let i = 0; i < 200; i++) { if (ok(c)) return; await new Promise((r) => setTimeout(r, 10)); } assert.fail(`beklenen olmadı: ${ok}`); };
    ws.onopen = () => c.send(hello); ws.onmessage = ({ data }) => { if (typeof data !== 'string') return; const m = JSON.parse(data); c.got.push(m.t); if (m.t === 'joined') c.me = m; if (m.t === 'room') c.room = m; if (['joined', 'home', 'error'].includes(m.t)) resolve(c); };
  });
  try { await fn(client, game); } finally { for (const ws of open) ws.close(); game.close(); }
}

test('sekmesi kapanan, sayfayı yeniden açınca aynı yere puanıyla oturur; yer doluysa ya da kalktıysa davet ekranında kalır', () => online(async (client, game) => {
  const a = await client({ t: 'create', name: 'Ayşe' }), { code } = a.me, b = await client({ t: 'join', code, name: 'Barış' }), room = game.rooms.get(code), back = { t: 'join', code, name: 'Barış', token: b.me.token, back: true };
  room.find(b.me.id).score = 12;
  assert.deepEqual((await client(back)).got, ['home'], 'ilk sekme açıkken ikinci sekme onu düşürmez');
  b.ws.close(); await a.until((c) => c.room.players[1].on === false);
  const again = await client(back); assert.equal(again.me.id, b.me.id); await again.until((c) => c.room?.players[1].on); assert.equal(again.room.players[1].score, 12); assert.equal(room.players.length, 2);
  assert.deepEqual((await client({ ...back, token: 'yok' })).got, ['home']); assert.deepEqual((await client({ ...back, code: 'YOKK' })).got, ['home']);
}));

test('başka tarayıcıdan aynı adla gelen, kopmuş yerine döner; yer doluysa ikinci oyuncu olur', () => online(async (client) => {
  const a = await client({ t: 'create', name: 'Ayşe' }), { code } = a.me, b = await client({ t: 'join', code, name: 'Barış' });
  const twin = await client({ t: 'join', code, name: 'Barış' }); assert.notEqual(twin.me.id, b.me.id); twin.send({ t: 'leave' });
  b.ws.close(); await a.until((c) => c.room.players[1]?.on === false && c.room.players.length === 2);
  assert.equal((await client({ t: 'join', code, name: 'Barış' })).me.id, b.me.id);
}));
