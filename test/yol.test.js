// YOL ÇALIŞMASI'nın yarışı: botlar her parçayla bitirir, parça kuralları, kova ve aynı tohumdan aynı yarış
import test from 'node:test';
import assert from 'node:assert/strict';
import { dice } from '../public/durak/road.js';
import { PRIZE } from '../public/durak/rules.js';
import { CLOSING, ROAD, Race } from '../public/yol/race.js';
import { WORKS, built, fit, refuse, spare } from '../public/yol/works.js';

const KINDS = Object.keys(WORKS), owner = (id) => ({ id, name: `B${id}`, color: id }), crewOf = (n, humans = []) => Array.from({ length: n }, (_, i) => ({ id: i + 1, name: `B${i}`, color: i, bot: !humans.includes(i + 1) }));
const strew = (kinds, rng, works = []) => { for (const kind of kinds) { const q = spare(ROAD, works, kind, rng); assert.ok(q, `${kind} için yer var`); assert.equal(refuse(ROAD, works, q) || null, null); works.push(built(q, works.length + 1, owner(1))); } return works; };
const run = (race, limit = 90) => { const all = []; while (!race.over && race.t < limit) { race.step(); all.push(...race.events.splice(0)); } return all; };

test('botlar boş yolda da dört parçalı yolda da yarışı bitirir, para sıraya göredir', () => {
  for (const [seed, n] of [[2, 0], [5, 4]]) {
    const race = new Race({ crew: crewOf(8), works: strew(KINDS.slice(seed - 2, seed - 2 + n), dice(seed)), seed }), all = run(race);
    assert.ok(race.over, 'yarış biter'); assert.equal(race.over.length, 8); assert.ok(race.over[0].time > 15 && race.over[0].time < 75, `birinci ${race.over[0].time}`);
    assert.deepEqual(race.over.map((r) => r.place), [1, 2, 3, 4, 5, 6, 7, 8]); assert.deepEqual(race.over.map((r) => r.prize), PRIZE.slice(0, 8));
    assert.ok(race.over.at(-1).time === null || race.over.at(-1).time <= race.over[0].time + CLOSING + 0.1);
    assert.ok(all.some((e) => e.type === 'savur'), 'moloz savrulur'); for (const b of race.rigs) assert.ok([b.x, b.y, b.a].every(Number.isFinite));
  }
});

test('her parça tek başına botları durdurmaz', () => {
  for (const kind of KINDS) { const race = new Race({ crew: crewOf(4), works: strew([kind], dice(11)), seed: 7 }); run(race); assert.ok(race.over.filter((r) => r.time !== null).length >= 3, `${kind}: ${race.over.filter((r) => r.time !== null).length} kepçe vardı`); }
});

test('aynı tohum aynı yarışı verir', () => {
  const go = () => { const race = new Race({ crew: crewOf(5), works: strew(['rampa', 'yag'], dice(3)), seed: 9 }); run(race, 25); return race.rigs.map((b) => [b.x, b.y, b.f]); };
  assert.deepEqual(go(), go());
});

test('parça başka parçanın ve ızgaranın üstüne konamaz', () => {
  const works = strew(['tabela'], dice(4)), [p] = works;
  assert.ok(refuse(ROAD, works, fit(ROAD, 'gise', p.s, 0)), 'dolu yer'); assert.ok(refuse(ROAD, [], fit(ROAD, 'gise', 0, 0)), 'başlangıç çizgisi');
  for (const kind of KINDS) { const rng = dice(8), all = strew(KINDS.filter((k) => k !== kind).slice(0, 3), rng); assert.ok(spare(ROAD, all, kind, rng), `${kind}: dördüncü parçaya yer kalır`); }
});
