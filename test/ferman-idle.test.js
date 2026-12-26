import test from 'node:test';
import assert from 'node:assert/strict';
import { Unled, lacks } from '../public/ferman/idle.js';
import { ADA, MAPS } from '../public/ferman/land.js';
import { War, dice } from '../public/ferman/war.js';
import { rivalArmy } from '../public/ferman/rival.js';

const spear = (extra) => ({ type: 'spear', x: 300, y: 300, path: [], ...extra });

test('yolu olmayan bölük emirsizdir; bilerek bırakılan ve şahi sayılmaz', () => {
  assert.ok(lacks(spear()));
  assert.ok(!lacks(spear({ path: [[500, 400]] })));
  assert.ok(!lacks(spear({ stay: true })));
  assert.ok(!lacks(spear({ type: 'bombard' })));
});

test('savaşa emirsiz giren bölük, ulak emri ulaştırana kadar listede kalır', () => {
  const army = [spear({ owner: 1 }), spear({ y: 420, stay: true, owner: 1 }), spear({ y: 540, path: [[600, 540]], owner: 1 }), spear({ type: 'archer', y: 660, owner: 1 })];
  const war = new War({ armies: [army, [spear({ x: 1200 })]], seed: 1, land: ADA }), unled = new Unled();
  unled.start(war.units.filter((u) => u.owner === 1), army);
  assert.deepEqual([...unled.ids], [0, 3]);
  assert.ok(war.order(0, 0, [[420, 300]]));
  assert.ok(!unled.has(0, war.couriers), 'emri yolda');
  assert.ok(unled.has(0, []), 'ulak vurulursa yeniden görünür');
  for (let i = 0; i < 2000 && war.units[0].mode === 'hold'; i++) { war.step(); war.events.length = 0; }
  unled.tick(war.units);
  assert.deepEqual([...unled.ids], [3]);
  Object.assign(war.units[3], { oath: true }); unled.tick(war.units);
  assert.equal(unled.ids.size, 0);
});

test('kese taşıyan ya da düşmanın ulağı emir sayılmaz', () => {
  const unled = new Unled(); unled.start([{ id: 4, type: 'spear', mode: 'hold' }], null);
  assert.ok(unled.has(4, [{ id: 4, side: 0, purse: 300 }, { id: 4, side: 1 }]));
  assert.ok(!unled.has(4, [{ id: 4, side: 0 }]));
});

test('hazır ordunun her bölüğünün yolu vardır, uyarı çıkmaz', () => {
  for (const land of Object.values(MAPS)) for (let s = 1; s < 12; s++) assert.equal(rivalArmy(dice(s), 0, { land }).army.filter(lacks).length, 0, land.id);
});
