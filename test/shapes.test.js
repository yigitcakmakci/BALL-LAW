import test from 'node:test';
import assert from 'node:assert/strict';
import { Arena, TICK } from '../server/arena.js';
import { Room } from '../server/room.js';
import { ROUND_LIMIT, WHAT } from '../public/shared.js';
import { SHAPES, margin, startAt } from '../public/shapes.js';

const crowd = (n) => Array.from({ length: n }, (_, i) => ({ id: i + 1, bot: true }));

test('boşluklar doğru yerde: delik, adaların arası, köprü', () => {
  const inside = (shape, x, y) => margin(shape, x, y, 100) > 0;
  assert.deepEqual([[0, 0], [20, 0], [60, 0], [99, 0], [101, 0]].map(([x, y]) => inside('ring', x, y)), [false, false, true, true, false]);
  assert.deepEqual([[0, 0], [0, 20], [56, 0], [-56, 40], [99, 0], [56, 50]].map(([x, y]) => inside('twin', x, y)), [true, false, true, true, true, false]);
  assert.ok(inside('disc', 0, 0) && inside('spin', 60, 60) && !inside('disc', 80, 80));
});

test('herkes zemine doğar, kimse üst üste binmez', () => {
  for (const shape of Object.keys(SHAPES)) {
    for (let n = 2; n <= 8; n++) {
      for (let k = 0; k < 12; k++) {
        const R = 500 * SHAPES[shape].size, all = crowd(n).map((_, i) => startAt(shape, i, n, k / 2, R));
        for (const [i, p] of all.entries()) {
          assert.ok(margin(shape, p.x, p.y, R) > 60, `${shape} ${n} kişi`);
          for (const q of all.slice(i + 1)) assert.ok(Math.hypot(p.x - q.x, p.y - q.y) > 100, `${shape} ${n} kişi`);
        }
      }
    }
  }
});

test('her arena her etkiyle, normal ve finalde, turu sorunsuz bitirir', () => {
  for (const shape of Object.keys(SHAPES)) {
    for (const what of Object.keys(WHAT)) {
      for (const power of [1, 2]) {
        const rules = [{ id: 1, who: 'dash', what }, { id: 2, who: 'edge', what }, { id: 3, who: 'center', what: 'bomb' }];
        const a = new Arena({ players: crowd(6), rules, power, shape });
        while (!a.over) {
          a.step();
          a.events = [];
          assert.ok(a.t <= ROUND_LIMIT + 0.1);
          for (const p of a.players) assert.ok(Number.isFinite(p.x + p.y + p.vx + p.vy));
          if (!a.over) for (const p of a.alive()) assert.ok(a.margin(p) >= 0, 'boşlukta duran düşer'); // son ikisi birlikte düşerse kazanan boşlukta kalır
        }
        assert.equal(new Set(a.order).size, 6);
      }
    }
  }
});

test('dönen zemin duranı, bombayı ve buzu götürür; duran yine "duran" sayılır', () => {
  const a = new Arena({ players: [{ id: 1 }, { id: 2 }], shape: 'spin', rules: [{ id: 1, who: 'still', what: 'bomb' }], rng: () => 0.9 });
  const p = a.byId.get(1);
  Object.assign(p, { x: 200, y: 0 });
  a.byId.get(2).x = -200; a.byId.get(2).y = 0;
  let bomb = null;
  for (let i = 0; i < 2.6 / TICK; i++) { a.step(); bomb ??= a.bombs[0] && { ...a.bombs[0], ref: a.bombs[0] }; }
  assert.ok(p.y > 80 && Math.hypot(p.x, p.y) > 205, `sürüklenir ve dışa savrulur: ${p.x}, ${p.y}`);
  assert.ok(bomb && Math.hypot(bomb.ref.x - bomb.x, bomb.ref.y - bomb.y) > 20, 'bomba da döner');
});

test('botlar köprüden geçip karşı adadakini bulur, deliğe kendiliğinden düşmez', () => {
  let met = 0, alone = 0, falls = 0;
  for (let g = 0; g < 20; g++) {
    const a = new Arena({ players: crowd(2), shape: 'twin' });
    while (!a.over && a.t < 20) a.step();
    if (a.players[0].lastHit || a.players[1].lastHit) met++;
    const b = new Arena({ players: crowd(5), shape: 'ring' });
    while (!b.over) b.step();
    for (const f of b.falls) { falls++; alone += !f.killer; }
  }
  assert.ok(met >= 17, `${met}/20 karşılaştı`);
  assert.ok(alone / falls < 0.1, `${alone}/${falls} kendi düştü`);
});

test('maçın ilk turu düzdür, üç farklı arena da en az bir kez çıkar, kalabalık isteyen azken düze döner', () => {
  for (let g = 0; g < 50; g++) {
    const room = new Room('T');
    const shapes = room.drawShapes();
    assert.equal(shapes.length, 10);
    assert.equal(shapes[0], 'disc');
    assert.equal(new Set(shapes).size, 4);
    assert.equal(shapes.filter((s) => s === 'disc').length, 5);
  }
  const room = new Room('T');
  room.setPhase = function (phase) { this.phase = phase; };
  let view;
  const p = room.addPlayer('Ayşe', { send: (d) => { if (typeof d === 'string') view = JSON.parse(d); } });
  room.addBot(); room.addBot();
  room.start(p);
  room.shapes[0] = 'twin';
  room.prepare();
  assert.equal(room.arena.shape, 'disc');
  room.addBot();
  room.prepare();
  assert.equal(room.arena.shape, 'twin');
  room.shapes[0] = 'spin';
  room.prepare();
  assert.deepEqual(view.arena, { shape: 'spin', spin: room.arena.spin });
  assert.ok(room.arena.spin);
  room.close();
});
