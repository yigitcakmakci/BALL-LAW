// EMANET: çantanın kuralları, yasalarla birlikte çalışması, maçın akışı ve çantanın ağdan geçişi.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Room } from '../server/room.js';
import { EmanetBattle } from '../server/emanet-battle.js';
import { BACK, GOAL, GRIP, LAST, PAY, SAFE, SLOW, beatOf, burden } from '../public/emanet/rules.js';
import { decodeBattle, encodeBattle } from '../public/battle-wire.js';
import { MAPS, clear } from '../public/maps.js';
import { ARMOR, B_FIRE, B_FRAG, B_SWITCH, MONEY, STEP, aimOf } from '../public/pvp.js';

const make = (o = {}) => new EmanetBattle({ map: 'arsiv', players: [{ id: 1, team: 0, kit: { gun: 'rifle', frag: true } }, { id: 2, team: 1, kit: { gun: 'rifle' } }, { id: 3, team: 0, kit: {} }], ...o });
const run = (b, s) => { const n = b.tick + Math.round(s / STEP); while (b.tick < n && !b.over) b.step(); };
const put = (b, id, x, y) => Object.assign(b.byId.get(id), { x, y, vx: 0, vy: 0, past: [] }), bag = (b, x, y) => Object.assign(b.bag, { x, y, vx: 0, vy: 0, by: null });
let n = 0; const cmd = (b, id, c) => b.command(id, ++n, null, [[c.x ?? 0, c.y ?? 0, aimOf(c.a ?? 0), c.bits ?? 0, c.far ?? 400]]);
const law = (who, what, id = 9) => ({ id, who, what, owner: 2, kills: 0 });

test('çanta hiçbir haritada erken ya da geç patlamaz, orta çizgide başlar', () => {
  for (const map of Object.keys(MAPS)) for (let i = 0; i < 20; i++) { const b = make({ map }); assert.ok(b.fuse >= SAFE && b.fuse <= LAST); assert.equal(b.bag.x, 0); }
});
test('kimse dokunmadıysa tur sayılmaz', () => { const b = make(); b.fuse = 1; run(b, 2); assert.ok(b.over); assert.equal(b.loser, null); assert.equal(b.winner, null); });
for (const [x, loser] of [[-500, 0], [500, 1]]) test(`x=${x}: ${loser}. takım kaybeder, yasayı o takımdan son dokunan yazar`, () => {
  const b = make(); for (const id of [1, 2, 3]) b.take(b.byId.get(id));
  for (const p of b.players) put(b, p.id, p.team ? 900 : -900, 0);
  bag(b, x, 0); b.fuse = b.t + 0.2; run(b, 1);
  assert.deepEqual([b.loser, b.winner, b.author], [loser, 1 - loser, loser ? 2 : 3]);
});
test('takımdan kimse dokunmadıysa çantaya en yakını yazar', () => { const b = make(); put(b, 1, -900, 0); put(b, 3, -300, 300); b.bag.hands = 1; b.bag.last[1] = 2; bag(b, -400, 0); b.fuse = 0.1; run(b, 1); assert.equal(b.author, 3); });
test('bütün takım düşse de tur bitmez, düşen 5 saniyede silahıyla ve kısa bir korumayla döner', () => {
  const b = make(); b.fuse = 60; b.hurt(b.byId.get(2), 999, { how: 'rifle', by: 1 });
  run(b, BACK - 0.1); assert.ok(!b.over && !b.byId.get(2).alive); assert.equal(b.risen, 0);
  run(b, 0.3); const p = b.byId.get(2); assert.ok(p.alive && p.hp === 100 && p.guns[0] === 'rifle' && p.x > 0); assert.equal(b.risen, 1);
  b.hurt(p, 50, { how: 'frag', by: 1 }); assert.equal(p.hp, 100);
  run(b, 2); b.hurt(p, 50, { how: 'frag', by: 1 }); assert.equal(p.hp, 50);
});
test('taşıyan yavaştır, tabancaya geçer, silah değiştiremez, herkese görünür', () => {
  const b = make(); b.fuse = 60; put(b, 1, -900, -560); const p = b.byId.get(1); bag(b, p.x, p.y); run(b, 0.05);
  assert.deepEqual([b.bag.by, p.slot], [1, 1]);
  for (let i = 0; i < 40; i++) { cmd(b, 1, { x: 1, bits: B_SWITCH }); b.step(); }
  assert.equal(p.slot, 1); assert.ok(Math.hypot(p.vx, p.vy) <= 255 * SLOW + 3 && p.vx > 150); assert.ok(b.seen[1].has(p));
});
test('erken basılan atış tutma süresini bekler, bomba harcanmaz, ana silah geri gelir', () => {
  const b = make(); b.fuse = 60; put(b, 1, -900, -560); const p = b.byId.get(1); bag(b, p.x, p.y); run(b, 0.1);
  cmd(b, 1, { bits: B_FRAG, far: 400 }); run(b, GRIP - 0.3); assert.equal(b.bag.by, 1);
  for (let i = 0; i < 40; i++) { cmd(b, 1, {}); b.step(); }
  assert.equal(b.bag.by, null); assert.ok(b.bag.x > p.x + 60); assert.deepEqual([p.slot, p.nades], [0, 1]);
  run(b, 2); assert.ok(Math.abs(b.bag.x - p.x - 400) < 30, `${b.bag.x - p.x}`);
});
test('düşen taşıyan çantayı bırakır, çarpan düşürtür', () => {
  const b = make(); b.fuse = 60; b.take(b.byId.get(1)); b.hurt(b.byId.get(1), 5, { how: 'dash', by: 2, dx: 1, dy: 0 });
  assert.deepEqual([b.bag.by, b.byId.get(2).rams], [null, 1]);
  b.take(b.byId.get(1)); b.hurt(b.byId.get(1), 999, { how: 'rifle', by: 2 }); assert.equal(b.bag.by, null);
});
test('çanta duvarın içinde kalmaz', () => {
  const b = make(); b.fuse = 60;
  for (let i = 0; i < 150; i++) { const p = b.byId.get(1); b.take(p); b.hurl(p, Math.random() * 7, 420); for (let k = 0; k < 60; k++) { b.step(); assert.ok(clear(b.map, b.bag.x, b.bag.y, b.bag.x + 2, b.bag.y)); } b.t = 0; b.tick = 0; b.nextBeat = 0; }
});
test('tik tak giderek sıklaşır ama patlama anına bakmaz', () => {
  assert.equal(beatOf(10), 1); assert.ok(beatOf(40) < 1 && beatOf(69) < beatOf(40) && beatOf(69) >= 0.32);
  const a = make(), b = make(); a.fuse = 30; b.fuse = 60; run(a, 29); run(b, 29); assert.equal(a.beats, b.beats);
});
test('yük iki kez uygulanınca değişmez', () => { const one = burden({ x: 0.7, y: 0.71, bits: B_FIRE | B_SWITCH }); assert.deepEqual(burden(one), one); });

test('çantanın iki kartı işler: alan kalkan kazanır, ateş edince kalkanı gitmez; atan yavaşlamaz, düşürülen atmış sayılmaz', () => {
  const b = make({ rules: [law('taker', 'shield'), law('passer', 'smoke', 10)] }), p = b.byId.get(1); b.fuse = 60;
  b.take(p); run(b, 0.1); assert.ok(p.shield > 0, 'kalkan');
  cmd(b, 1, { bits: B_FIRE }); run(b, 0.1); assert.ok(p.shield > 0, 'yasanın kalkanı ateş edince sönmez');
  b.release(p, 0, 0, 1); run(b, 0.1); assert.equal(b.smokes.length, 0);
  b.take(p); p.tossAt = 0; b.hurl(p, 0, 200); run(b, 0.1); assert.equal(b.smokes.length, 1);
});
test('patlamada düşenler kimsenin ve hiçbir yasanın hanesine yazılmaz', () => {
  const b = make(), p = b.byId.get(3); put(b, 3, -500, 0); put(b, 1, -900, 500); put(b, 2, 900, 500);
  b.take(p); b.hurt(p, 20, { how: 'rifle', by: 2, rule: 9 }); b.fuse = b.t + 0.05; run(b, 1);
  const fall = b.falls.find((f) => f.id === 3); assert.ok(fall); assert.equal(fall.killer ?? null, null); assert.equal(fall.rule ?? null, null);
});

test('çanta ağdan aynı çıkar, PvP karesinde yer tutmaz', () => {
  const b = make(); b.fuse = 60; b.take(b.byId.get(2)); b.hurt(b.byId.get(1), 999, { how: 'rifle', by: 2 }); run(b, 1);
  const [s] = b.views([{ id: 1, team: 0 }]), full = encodeBattle({ ...s, tour: 3 }), { bag: q } = decodeBattle(new DataView(full.buffer)).s;
  assert.ok(Math.abs(q[0] - s.bag[0]) < 0.1 && Math.abs(q[1] - s.bag[1]) < 0.1); assert.deepEqual(q.slice(2, 4), [2, 0]); assert.ok(Math.abs(q[4] - (BACK - 1)) < 0.15, `${q[4]}`);
  const plain = encodeBattle({ ...s, tour: 3, bag: null }); assert.equal(full.length - plain.length, 8); assert.equal(decodeBattle(new DataView(plain.buffer)).s.bag, undefined);
});

// Süreleri elle ilerletilen oda
function makeRoom(names, bots = 0) {
  const room = new Room('TEST');
  room.setPhase = function (phase, ms, next) { this.phase = phase; this.pending = next ?? null; this.phaseEndsAt = null; };
  room.runLoop = () => {};
  const people = names.map((name) => { const seat = { view: null }; seat.p = room.addPlayer(name, { send: (d) => { if (typeof d === 'string') { const m = JSON.parse(d); if (m.t === 'room') seat.view = m; } } }); seat.say = (m) => room.handle(seat.p, m); return seat; });
  for (let i = 0; i < bots; i++) room.addBot();
  people[0].say({ t: 'mode', mode: 'emanet' });
  return { room, people, next: () => { const f = room.pending; room.pending = null; f(); } };
}
const write = ({ room }, seat, who, what) => { Object.assign(room.pick.sel, { who, what }); seat.say({ t: 'enact' }); };
// Turu, çanta team'in yarısında ve id'nin elinde patlayarak bitirir
function blow({ room, next }, id) {
  const b = room.arena, p = b.byId.get(id), x = p.team ? 700 : -700;
  b.take(p); Object.assign(p, { x, y: 0 }); b.fuse = b.t; b.step();
  for (const f of b.falls) room.pvp.fall(f);
  room.endRound(); next();
}

test('maç: silah bedava seçilir, turu kaybeden takımın son dokunanı yazar, dört tur alan kazanır', () => {
  const g = makeRoom(['Ayşe', 'Barış']), [a, b] = g.people, { room } = g;
  a.say({ t: 'start' });
  assert.deepEqual([room.phase, a.view.pvp.bag, a.view.pvp.goal, a.view.pvp.kit.gun, a.view.pvp.money], ['buy', true, GOAL, 'rifle', PAY.start]);
  a.say({ t: 'buy', item: 'sniper' }); assert.deepEqual([a.p.kit.gun, a.p.money, room.arena.byId.get(a.p.id).guns[0]], ['sniper', PAY.start, 'sniper']);
  for (const item of ['pistol', 'armor', 'yok', '__proto__']) { a.say({ t: 'buy', item }); assert.equal(a.p.kit.gun, 'sniper'); }
  assert.equal(a.p.kit.armor, ARMOR);
  a.say({ t: 'ready' }); b.say({ t: 'ready' }); assert.equal(room.phase, 'countdown', 'herkes hazırsa beklenmez');
  g.next(); assert.equal(room.phase, 'playing');
  blow(g, b.p.id);
  assert.deepEqual([room.phase, room.pick.by, room.pvp.wins[a.p.team]], ['picking', b.p.id, 1]);
  assert.ok(b.p.money < MONEY.start + MONEY.loss, 'para PvP kadar bol değil');
  write(g, b, 'taker', 'grow'); assert.equal(room.phase, 'buy'); assert.equal(room.rules.at(-1).who, 'taker');
  assert.equal(a.p.kit.gun, 'sniper', 'silah sonraki turda da elinde');
  for (let i = 0; i < 3; i++) { if (room.phase === 'buy') { a.say({ t: 'ready' }); b.say({ t: 'ready' }); g.next(); } blow(g, b.p.id); if (room.phase === 'picking') write(g, b, 'passer', ['smoke', 'shield', 'jam'][i]); }
  assert.equal(room.phase, 'final'); assert.equal(room.pvp.wins[a.p.team], GOAL); assert.ok(a.view.gazette.lead.text.length > 5);
  room.close();
});
test('çantaya kimse dokunmadıysa kimse yasa yazmaz, sayı değişmez, yeni tur başlar', () => {
  const g = makeRoom(['Ayşe', 'Barış']), [a, b] = g.people, { room } = g;
  a.say({ t: 'start' }); a.say({ t: 'ready' }); b.say({ t: 'ready' }); g.next();
  room.arena.fuse = 0; room.arena.step(); room.endRound();
  assert.deepEqual([room.phase, a.view.last.void, room.pvp.wins], ['roundEnd', true, [0, 0]]);
  g.next(); assert.deepEqual([room.phase, room.round, room.rules.length], ['buy', 2, 0]);
  room.close();
});
test('düşen dönünce herkesin puan tablosunda yeniden sahadadır', () => {
  const g = makeRoom(['Ayşe', 'Barış']), [a, b] = g.people, { room } = g, alive = () => a.view.players.find((p) => p.id === b.p.id).alive;
  a.say({ t: 'start' }); a.say({ t: 'ready' }); b.say({ t: 'ready' }); g.next();
  const { arena } = room; arena.fuse = 60; arena.hurt(arena.byId.get(b.p.id), 999, { how: 'rifle', by: a.p.id }); room.sync(); assert.equal(alive(), false);
  for (let i = 0; i < (BACK + 0.2) / STEP; i++) arena.step(); room.match.send(); assert.equal(alive(), true);
  room.close();
});
