import test from 'node:test';
import assert from 'node:assert/strict';
import { FLAT, H, SEAL, TENTS, W, ZONE, inWater, FIELD } from '../ornekler/ferman/land.js';
import { BUDGET, HOLD_WIN, LIMIT, ORDERS, TICK, TROOPS, War, dice, priceOf } from '../ornekler/ferman/war.js';
import { PLANS, Rival, rivalArmy } from '../ornekler/ferman/rival.js';

const until = (war, stop, limit = LIMIT) => { while (!war.over && war.t < limit && !stop()) war.step(TICK); return !war.over && war.t < limit; };
const fought = (seed) => { const rng = dice(seed), war = new War({ armies: [rivalArmy(rng, 0).army, rivalArmy(rng, 1).army], seed }), r = [new Rival(war, 0, rng), new Rival(war, 1, rng)]; while (!war.over) { war.step(TICK); r[0].think(); r[1].think(); } return war; };

test('Harita iki taraf için aynıdır', () => {
  for (let i = 0; i < 400; i++) { const x = (i * 97) % W, y = (i * 53) % H; assert.equal(inWater(FIELD, FIELD.bridges, x, y), inWater(FIELD, FIELD.bridges, W - x, H - y), `${x},${y}`); }
  assert.ok(!inWater(FIELD, FIELD.bridges, SEAL.x, SEAL.y));
});

test('Aynı başlangıç hep aynı savaşı verir, sayılar bozulmaz', () => {
  const [a, b] = [fought(12), fought(12)];
  assert.deepEqual([a.over, a.t, a.hold], [b.over, b.t, b.hold]);
  for (let s = 1; s <= 4; s++) { const war = fought(s); assert.ok(war.men.every((m) => Number.isFinite(m.x + m.y + m.vx + m.vy + m.a + m.hp))); assert.ok(war.t <= LIMIT + 1); assert.ok(war.hold.every((h) => h <= HOLD_WIN + 1)); }
});

test('Rakip orduları bütçeyi aşmaz ve kendi alanında kurulur', () => {
  for (const plan of PLANS) for (const side of [0, 1]) { const { army } = rivalArmy(dice(4), side, plan); assert.ok(priceOf(army) <= BUDGET); assert.ok(army.length === plan.army.length, plan.name); assert.ok(army.every((u) => (side ? W - u.x : u.x) <= ZONE + 13)); }
});

// Eşit paralık ordular düz ovada
const winner = (a, b, seed) => {
  const army = (type, side) => { const k = Math.round(480 / TROOPS[type].price); return Array.from({ length: k }, (_, i) => { const y = 450 + (i - (k - 1) / 2) * 130; return { type, x: side ? 1000 : 600, y, path: TROOPS[type].range ? [] : [[side ? 560 : 1040, y]] }; }); };
  const war = new War({ armies: [army(a, 0), army(b, 1)], seed, land: FLAT });
  while (!war.over) { war.hold = [0, 0]; war.step(TICK); }
  return war.over.winner;
};
for (const [a, b] of [['spear', 'horse'], ['horse', 'archer'], ['shield', 'archer'], ['horse', 'cannon']]) test(`${TROOPS[a].name}, ${TROOPS[b].name} karşısında üstündür`, () => {
  let won = 0;
  for (let s = 0; s < 4; s++) { won += winner(a, b, s) === 0; won += winner(b, a, s) === 1; }
  assert.ok(won >= 7, `${won}/8`);
});

test('Emir ancak ulak varınca duyulur, hak üçtür', () => {
  const war = new War({ armies: [[{ type: 'spear', x: 300, y: 450 }], [{ type: 'spear', x: 1400, y: 450 }]], land: FLAT }), u = war.units[0];
  assert.ok(war.order(0, 0, [[500, 300]]));
  war.step(TICK);
  assert.equal(u.mode, 'hold');
  assert.ok(until(war, () => u.mode === 'march', 5));
  assert.ok(war.t > 1);
  assert.ok(until(war, () => u.mode === 'hold', 20));
  assert.ok(Math.hypot(u.cx - 500, u.cy - 300) < 30);
  assert.equal(war.order(0, 1, [[1, 1]]), false, 'rakibe emir verilmez');
  for (let i = 1; i < ORDERS; i++) assert.ok(war.order(0, 0, [[400, 400]]));
  assert.equal(war.order(0, 0, [[400, 400]]), false);
});

test('Casus ulağı avlar, emir kaybolur', () => {
  const war = new War({ armies: [[{ type: 'spear', x: 620, y: 450 }], [{ type: 'spy', x: 300, y: 470 }, { type: 'spear', x: 1400, y: 450 }]], land: FLAT });
  assert.ok(war.units[1].type === 'spy');
  war.step(TICK);
  for (let i = 0; i < 6; i++) war.step(TICK);
  assert.ok(war.units[1].hidden);
  war.order(0, 0, [[700, 200]]);
  until(war, () => !war.couriers.length, 6);
  assert.equal(war.tally[1].shotDown, 1);
  assert.equal(war.units[0].mode, 'hold');
});

test('Müteahhit dereye köprü, durduğu yere barikat kurar', () => {
  const war = new War({ armies: [[{ type: 'builder', x: 600, y: 90, path: [[930, 90]] }], [{ type: 'spear', x: 1500, y: 800 }]] }), n = war.bridges.length;
  assert.ok(until(war, () => war.bridges.length > n, 20));
  assert.ok(!inWater(war.land, war.bridges, war.bridges.at(-1).x, war.bridges.at(-1).y));
  assert.ok(until(war, () => war.walls.length === 1, 40));
});

test('Dağılan bölük kaçar, kovalayan yoksa toparlanır', () => {
  const war = new War({ armies: [[{ type: 'spear', x: 700, y: 450 }, { type: 'shield', x: 300, y: 200 }], [{ type: 'spear', x: 1500, y: 800 }]], land: FLAT }), u = war.units[0];
  u.morale = 5;
  war.step(TICK);
  assert.equal(u.mode, 'rout');
  assert.ok(until(war, () => u.mode === 'hold', 20));
  assert.ok(u.cx < 700);
});

test('Mührü tutan kazanır', () => {
  const war = new War({ armies: [[{ type: 'spear', x: SEAL.x, y: SEAL.y }], [{ type: 'spear', x: TENTS[1].x, y: 100 }]] });
  until(war, () => false);
  assert.deepEqual([war.over.winner, war.over.why], [0, 'seal']);
});
