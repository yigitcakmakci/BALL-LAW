import test from 'node:test';
import assert from 'node:assert/strict';
import { ADA, FLAT, GECIT, H, MAPS, SEAL, TENTS, W, ZONE, blocked, detour, inWater, inside } from '../public/ferman/land.js';
import { BUDGET, HOLD_WIN, LIMIT, ORDERS, TICK, TROOPS, WAVER, War, dice, priceOf } from '../public/ferman/war.js';
import { PLANS, Rival, rivalArmy } from '../public/ferman/rival.js';

const until = (war, stop, limit = LIMIT) => { while (!war.over && war.t < limit && !stop()) war.step(TICK); return !war.over && war.t < limit; };
const lands = Object.values(MAPS);
const fought = (seed, land) => { const rng = dice(seed), war = new War({ armies: [rivalArmy(rng, 0, { land }).army, rivalArmy(rng, 1, { land }).army], seed, land }), r = [new Rival(war, 0, rng), new Rival(war, 1, rng)]; while (!war.over) { war.step(TICK); r[0].think(); r[1].think(); } return war; };

for (const land of lands) test(`${land.name} haritası iki taraf için aynıdır`, () => {
  for (let i = 0; i < 400; i++) { const x = (i * 97) % W, y = (i * 53) % H; assert.equal(inWater(land, land.bridges, x, y), inWater(land, land.bridges, W - x, H - y), `${x},${y}`); assert.equal(land.cliffs.some((c) => inside(c, x, y)), land.cliffs.some((c) => inside(c, W - x, H - y))); }
  assert.ok(land.frozen || !inWater(land, land.bridges, SEAL.x, SEAL.y));
  assert.ok(land.cliffs.every((c) => !inside(c, SEAL.x, SEAL.y, SEAL.r * 0.5) && c.x - c.rx > ZONE && c.x + c.rx < W - ZONE));
});

for (const land of lands) test(`${land.name}: aynı başlangıç hep aynı savaşı verir, sayılar bozulmaz`, () => {
  const [a, b] = [fought(12, land), fought(12, land)];
  assert.deepEqual([a.over, a.t, a.hold], [b.over, b.t, b.hold]);
  for (let s = 1; s <= 3; s++) { const war = fought(s, land); assert.ok(!war.men.some((m) => m.hp > 0 && land.cliffs.some((c) => inside(c, m.x, m.y, 5))), 'dağın içinde asker'); assert.ok(war.men.every((m) => Number.isFinite(m.x + m.y + m.vx + m.vy + m.a + m.hp))); assert.ok(war.t <= LIMIT + 1); assert.ok(war.hold.every((h) => h <= HOLD_WIN + 1)); }
});

test('Rakip orduları bütçeyi aşmaz ve kendi alanında kurulur', () => {
  for (const land of lands) for (const plan of PLANS[land.id]) for (const side of [0, 1]) { const { army } = rivalArmy(dice(4), side, { land, plan }); assert.ok(priceOf(army) <= BUDGET); assert.ok(army.length === plan.army.length, plan.name); assert.ok(army.every((u) => (side ? W - u.x : u.x) <= ZONE + 13)); }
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
  assert.ok(u.mode === 'hold' && u.shaky > 0, 'önce sarsılır');
  assert.ok(until(war, () => { u.calm = 0; return u.mode === 'rout'; }, WAVER + 0.1));
  assert.ok(until(war, () => u.mode === 'hold', 20));
  assert.ok(u.cx < 700);
});

test('Mührü tutan kazanır', () => {
  const war = new War({ armies: [[{ type: 'spear', x: SEAL.x, y: SEAL.y }], [{ type: 'spear', x: TENTS[1].x, y: 100 }]] });
  until(war, () => false);
  assert.deepEqual([war.over.winner, war.over.why], [0, 'seal']);
});

test('Yol dağın içinden geçmez, bölük çevresinden dolaşıp varır', () => {
  const [c] = GECIT.cliffs, from = [c.x - c.rx - 60, c.y], to = [c.x + c.rx + 60, c.y], path = detour(GECIT, from, [to]);
  assert.deepEqual(path.at(-1), to);
  [from, ...path].forEach((p, i, all) => i && assert.ok(!blocked(GECIT, ...all[i - 1], ...p)));
  const war = new War({ armies: [[{ type: 'spear', x: from[0], y: from[1], path: [to] }], [{ type: 'spear', x: 1500, y: 820 }]], land: GECIT }), u = war.units[0];
  assert.ok(until(war, () => u.mode === 'hold', 30));
  assert.ok(Math.hypot(u.x - to[0], u.y - to[1]) < 12);
});

test('Gece uzaktaki bölük görünmez, yaklaşınca görünür', () => {
  const at = (x, type = 'spear') => { const war = new War({ armies: [[{ type: 'spear', x: 300, y: 450 }], [{ type, x, y: 450 }]], land: GECIT }); for (let i = 0; i < 12; i++) war.step(TICK); return war.units[1]; };
  assert.ok(at(600).hidden);
  assert.ok(!at(500).hidden);
  const day = new War({ armies: [[{ type: 'spear', x: 300, y: 450 }], [{ type: 'spear', x: 1100, y: 450 }]], land: ADA });
  for (let i = 0; i < 12; i++) day.step(TICK);
  assert.ok(!day.units[1].hidden, 'gündüz her yer görünür');
});

test('Sarsılan bölük ulak yetişirse ya da düşman çekilirse kaçmaz', () => {
  const war = new War({ armies: [[{ type: 'spear', x: 180, y: 450 }], [{ type: 'spear', x: 1500, y: 800 }]], land: FLAT }), u = war.units[0];
  u.morale = 60;
  war.step(TICK);
  assert.equal(u.shaky, 0);
  Object.assign(u, { morale: 20, calm: 0 });
  war.step(TICK);
  assert.equal(u.shaky, WAVER);
  assert.ok(war.order(0, 0, [[600, 450]]));
  assert.ok(until(war, () => { u.calm = 0; return u.mode === 'march'; }, WAVER));
  assert.equal(u.shaky, 0);
  assert.ok(war.events.some((e) => e.type === 'waver') && war.events.some((e) => e.type === 'steady'));
  Object.assign(u, { morale: 20, calm: 0 });
  war.step(TICK);
  assert.equal(u.shaky, WAVER);
  until(war, () => false, war.t + WAVER + 1);
  assert.ok(u.mode !== 'rout' && u.shaky === 0, 'kimse vurmayınca kendiliğinden toparlanır');
});

test('Ölümüne diren: kaçmaz, emir almaz, komutan başına tek bölük; ulak vurulursa hak geri gelir', () => {
  const side = [['spear', 300, 300], ['horse', 300, 600], ['merc', 200, 200], ['mad', 200, 700], ['elephant', 120, 120]].map(([type, x, y]) => ({ type, x, y, owner: 7 }));
  const war = new War({ armies: [[...side, { type: 'shield', x: 150, y: 450, owner: 8 }], [{ type: 'spear', x: 1500, y: 800, owner: 9 }]], land: FLAT }), [spear, horse] = war.units;
  war.left = [Infinity, Infinity];
  assert.deepEqual([2, 3, 4].map((id) => war.swear(0, id)), [false, false, false], 'paralı asker, deliler ve fil almaz');
  assert.ok(!war.swear(0, 6), 'düşmanınkine verilmez');
  assert.ok(war.swear(0, 0));
  assert.ok(!war.swear(0, 1), 'emir yoldayken ikinci bölüğe verilmez');
  war.wound(war.couriers[0], 9);
  war.step(TICK);
  assert.ok(war.swear(0, 1), 'ulak vurulunca hak geri gelir');
  assert.ok(war.swear(0, 5), 'öbür komutanın kendi hakkı var');
  assert.ok(until(war, () => horse.oath, 6));
  assert.ok(!war.swear(0, 0) && !war.order(0, 1, [[800, 450]]));
  horse.morale = 1; spear.morale = 1;
  until(war, () => { horse.calm = spear.calm = 0; return false; }, war.t + WAVER + 0.5);
  assert.deepEqual([horse.mode, horse.shaky, spear.mode], ['hold', 0, 'rout']);
  war.rout(horse);
  assert.equal(horse.mode, 'hold');
});
