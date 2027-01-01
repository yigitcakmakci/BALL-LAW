import test from 'node:test';
import assert from 'node:assert/strict';
import { Arena, TICK } from '../server/arena.js';
import { MAX_CHAIN, ROUND_LIMIT, SLIPPER_TIME, WHAT, WHO } from '../public/shared.js';

function seeded(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const law = (id, who, what) => ({ id, who, what, owner: 1, kills: 0 });
const duo = (rules = [], extra = {}) => {
  const a = new Arena({ players: [{ id: 1 }, { id: 2 }], rules, rng: seeded(1), ...extra });
  Object.assign(a.byId.get(1), { x: -100, y: 0 });
  Object.assign(a.byId.get(2), { x: 100, y: 0 });
  return a;
};
const run = (a, seconds, log = []) => {
  for (let i = 0; i < seconds / TICK; i++) { a.step(); log.push(...a.events); a.events = []; }
  return log;
};

test('144 kuralın her biri, normal ve finalde, turu sorunsuz bitirir', () => {
  let seed = 1;
  for (const who of Object.keys(WHO)) {
    for (const what of Object.keys(WHAT)) {
      for (const power of [1, 2]) {
        const helpers = [law(2, 'dash', 'bomb'), law(3, 'hit', 'swap')];
        const a = new Arena({
          players: [1, 2, 3, 4, 5, 6].map((id) => ({ id, bot: true, leader: id === 1, last: id === 2 })),
          rules: [law(1, who, what), ...helpers], power, rng: seeded(seed++),
        });
        while (!a.over) {
          a.step();
          assert.ok(a.t <= ROUND_LIMIT + 0.1, `${who}+${what} bitmedi`);
          for (const p of a.players) assert.ok(Number.isFinite(p.x + p.y + p.vx + p.vy + p.size), `${who}+${what} sayı bozuldu`);
          for (const e of a.events) if (e[0] === 'r') assert.ok(e[4] <= MAX_CHAIN);
          a.events = [];
        }
        assert.equal(new Set(a.order).size, 6, 'herkes sıralamada bir kez olmalı');
      }
    }
  }
});

test('8 bot ve 7 kural bir kareden çok daha hızlı hesaplanır', () => {
  const rules = [law(1, 'dash', 'bomb'), law(2, 'blasted', 'swap'), law(3, 'swapped', 'bomb'), law(4, 'hit', 'decoy'), law(5, 'edge', 'pull'), law(6, 'still', 'grow'), law(7, 'kill', 'bomb')];
  let worst = 0;
  for (let s = 0; s < 20; s++) {
    const a = new Arena({ players: [1, 2, 3, 4, 5, 6, 7, 8].map((id) => ({ id, bot: true })), rules, power: 2, rng: seeded(s) });
    const t0 = performance.now();
    while (!a.over) a.step();
    worst = Math.max(worst, (performance.now() - t0) / a.tick);
  }
  assert.ok(worst < 4, `kare başına ${worst.toFixed(2)} ms`);
});

test('örnek zincir: atıl, büyü, çarp, yer değiştir, bomba', () => {
  const a = duo([law(1, 'dash', 'grow'), law(2, 'hit', 'swap'), law(3, 'swapped', 'bomb')]);
  a.setInput(1, 1, 0);
  a.pressDash(1);
  const log = run(a, 1.2);
  const fired = log.filter((e) => e[0] === 'r').map((e) => e[3]);
  assert.deepEqual(fired.slice(0, 2), ['grow', 'swap']);
  assert.equal(fired.filter((f) => f === 'bomb').length, 2, 'yer değişen iki kişi de bomba bırakır');
});

test('kendini besleyen zincir 5. adımda durur', () => {
  const a = duo([law(1, 'dash', 'swap'), law(2, 'swapped', 'swap')]);
  a.pressDash(1);
  const steps = run(a, 4).filter((e) => e[0] === 'r').map((e) => e[4]);
  assert.equal(Math.max(...steps), MAX_CHAIN);
  a.events = [];
  assert.equal(run(a, 1).filter((e) => e[0] === 'r').length, 0);
});

test('kural yoksa atılan oyuncu rakibi iter ve düşüren olarak sayılır', () => {
  const a = duo();
  Object.assign(a.byId.get(1), { x: 380 });
  Object.assign(a.byId.get(2), { x: 455 });
  a.setInput(1, 1, 0);
  a.pressDash(1);
  run(a, 0.6);
  assert.ok(a.over);
  assert.deepEqual(a.order, [2, 1]);
  assert.deepEqual(a.falls[0], { id: 2, killer: 1, rule: null, at: a.falls[0].at, slipper: null });
});

test('düşüş, onu tetikleyen yasaya yazılır', () => {
  const bomb = law(9, 'still', 'bomb');
  const a = duo([bomb]);
  Object.assign(a.byId.get(1), { x: 0 });
  Object.assign(a.byId.get(2), { x: 440 });
  a.bombs.push({ id: 5, x: 380, y: 0, at: 0, rule: bomb, owner: 1, depth: 0 });
  run(a, 0.5);
  assert.equal(a.falls[0].id, 2);
  assert.equal(a.falls[0].rule, bomb);
});

test('itişmek akıcıdır: basılı tutan oyuncu geri sekmez, çarpan yerinde çakılmaz', () => {
  const push = duo();
  push.setInput(1, 1, 0);
  push.setInput(2, -1, 0);
  run(push, 0.8); // ilk çarpmanın sekmesi geçsin
  let back = 0;
  for (let i = 0; i < 90; i++) { push.step(); if (push.byId.get(1).vx < -20) back++; }
  assert.equal(back, 0);

  const chase = duo();
  chase.setInput(1, 1, 0);
  let before = 0;
  while (!chase.events.some((e) => e[0] === 'h')) { before = chase.byId.get(1).vx; chase.step(); }
  assert.ok(chase.byId.get(1).vx > before * 0.4, `${before} -> ${chase.byId.get(1).vx}`);
});

test('ters kontrol yönü çevirir, 2 saniye durmak kuralı tetikler', () => {
  const a = duo([law(1, 'still', 'reverse')]);
  run(a, 2.1);
  a.setInput(1, 0, 1);
  run(a, 0.3);
  assert.ok(a.byId.get(1).y < -5);
});

test('tur bitince kazanan rakibinin peşinden boşluğa kaymaz', () => {
  for (const [shape, x] of [['disc', 455], ['spin', 455], ['ring', 530], ['ring', 190], ['twin', 590]]) {
    const a = duo([], { shape }), way = x === 190 ? -1 : 1;
    Object.assign(a.byId.get(1), { x: x - 75 * way }); Object.assign(a.byId.get(2), { x });
    a.setInput(1, way, 0); a.pressDash(1);
    for (let i = 0; i < 180; i++) { a.step(); if (a.over) assert.ok(a.margin(a.byId.get(1)) > -1, `${shape}: ${a.margin(a.byId.get(1))}`); }
    assert.deepEqual(a.order, [2, 1], shape);
  }
});

// 1 düşmüştür, 2 ve 3 durur
const thrown = () => {
  const a = new Arena({ players: [{ id: 1 }, { id: 2 }, { id: 3 }], rng: seeded(3) });
  assert.equal(a.ghostPush(1, 0, 0), false, 'arenadaki terlik atamaz');
  a.byId.get(1).x = 9999;
  a.step();
  Object.assign(a.byId.get(2), { x: 0, y: 0 }); Object.assign(a.byId.get(3), { x: 0, y: 260 });
  return [a, a.byId.get(2), a.byId.get(3)];
};

test('düşenin terliği havada kalır, indiği yerin çevresini iter, aralıklı atılır', () => {
  const [a, p, far] = thrown();
  assert.equal(a.ghostPush(1, -20, 0), true);
  run(a, SLIPPER_TIME - 0.05);
  assert.equal(p.vx, 0, 'havadayken itmez');
  run(a, 0.06);
  assert.ok(p.vx > 200 && Math.abs(p.vy) < 1, `${p.vx}`);
  assert.equal(far.vy, 0, '150 birimden uzaktaki itilmez');
  assert.equal(a.ghostPush(1, 0, 0), false);
  run(a, 1.5 - SLIPPER_TIME);
  assert.equal(a.ghostPush(1, 0, 0), true);
});

test('terlik yiyen 1,5 saniye içinde düşerse atan da yazılır, iten yine itendir', () => {
  const fall = (after, near = 0) => {
    const [a, p, q] = thrown(), log = [];
    a.ghostPush(1, near, 0);
    run(a, SLIPPER_TIME + 0.02, log);
    p.lastHit = { by: q.id, t: a.t };
    run(a, after, log);
    p.x = 9999;
    run(a, 0.05, log);
    return [a.falls.at(-1), log.findLast((e) => e[0] === 'f')];
  };
  const [f, e] = fall(1.3);
  assert.deepEqual([f.id, f.killer, f.slipper, e[4], e[8]], [2, 3, 1, 3, 1]);
  assert.equal(fall(1.6)[0].slipper, null, 'geç düşüş terliğin işi değildir');
  assert.equal(fall(0.2, 200)[0].slipper, null, 'uzağa inen terlik sayılmaz');
});

test('atılarak vurulan savrulur, karşılıklı atılışta ikisi de geri uçar', () => {
  const duel = (both, gap = 130) => {
    const a = new Arena({ players: [{ id: 1 }, { id: 2 }], rng: () => 0.5 }), [p, q] = a.players;
    Object.assign(p, { x: -gap / 2, y: 0, fx: 1, fy: 0 });
    Object.assign(q, { x: gap / 2, y: 0, fx: -1, fy: 0 });
    a.setInput(1, 1, 0);
    a.setInput(2, -1, 0);
    a.pressDash(1);
    if (both) a.pressDash(2);
    let left = 0, right = 0;
    for (let i = 0; i < 55; i++) { a.step(); left = Math.min(left, p.x); right = Math.max(right, q.x); }
    return [left, right];
  };
  assert.ok(duel(false)[1] > 180, 'karşı koyan rakip savrulur');
  const [left, right] = duel(true);
  assert.ok(left < -120 && right > 120, `${left} / ${right}`);
});

test('ip: uzaklaşan öbürünü sürükler, düşen peşinden çeker ve düşüş yasaya yazılır', () => {
  const rope = law(1, 'dash', 'rope');
  const a = duo([rope]);
  a.setInput(1, -1, 0);
  a.pressDash(1);
  run(a, 0.1);
  assert.deepEqual(a.snapshot().i, [[1, 2]]);
  run(a, 0.6);
  const [p, q] = a.players;
  assert.ok(q.x < 60 && Math.hypot(p.x - q.x, p.y - q.y) < 170, `${p.x} / ${q.x}`);

  const b = new Arena({ players: [{ id: 1 }, { id: 2 }, { id: 3 }], rules: [rope], rng: seeded(2) });
  const [x, y, z] = b.players;
  Object.assign(x, { x: 440, y: 0 }); Object.assign(y, { x: 340, y: 0 }); Object.assign(z, { x: -300, y: 0 });
  b.apply(rope, x, 0);
  x.vx = 900;
  run(b, 1);
  assert.deepEqual(b.falls.map((f) => [f.id, f.rule]), [[1, rope], [2, rope]], 'ikisi de gider');
  assert.equal(b.ropes.length, 0);
});

test('kalkan ilk çarpanı geri uçurur, sonra biter', () => {
  const shield = law(1, 'still', 'shield');
  const a = duo([shield]);
  const [p, q] = a.players;
  a.apply(shield, q, 0);
  a.setInput(1, 1, 0);
  a.pressDash(1);
  const log = run(a, 0.6);
  assert.equal(log.filter((e) => e[0] === 'k').length, 1);
  assert.ok(p.x < -60 && q.x < 130, `çarpan ${p.x}, kalkanlı ${q.x}`);
  assert.deepEqual([q.shield <= 0, p.lastHit.by, p.lastRule.rule], [true, 2, shield]);
  p.x = -100; p.vx = 0; p.dashCd = 0;
  const from = q.x;
  a.pressDash(1);
  run(a, 0.6);
  assert.ok(q.x > from + 60, 'ikinci çarpma normal işler');
});

test('buz izinde bırakan değil basan kayar, görünmez olanın düşürdüğü yasaya yazılır', () => {
  const trail = law(1, 'dash', 'trail'), hide = law(2, 'dash', 'hide');
  const a = duo([]);
  const [p, q] = a.players;
  q.y = 200;
  a.apply(trail, p, 0);
  a.setInput(1, 1, 0);
  const log = run(a, 0.8);
  assert.ok(log.filter((e) => e[0] === 'z').length >= 4);
  assert.ok(p.ice <= 0);
  Object.assign(q, { x: a.frost[0].x, y: 0 });
  a.step();
  assert.ok(q.ice > 0 && q.lastRule.rule === trail);
  run(a, 7);
  assert.equal(a.frost.filter((f) => f.until <= a.t).length, 0);

  const b = duo([hide]);
  Object.assign(b.byId.get(1), { x: 380 }); Object.assign(b.byId.get(2), { x: 455 });
  b.setInput(1, 1, 0);
  b.pressDash(1);
  b.step();
  assert.ok(b.snapshot().p[0][4] & 16);
  run(b, 0.6);
  assert.deepEqual([b.falls[0].id, b.falls[0].rule], [2, hide]);
});

test('çarpılan, ortaya giren, sonuncu ve üstüne oynanan tetiklenir', () => {
  const who = (a, log) => log.filter((e) => e[0] === 'r').map((e) => [e[1], e[2]]);
  const hit = duo([law(1, 'struck', 'grow'), law(2, 'center', 'grow')]);
  hit.byId.get(1).x = -160;
  hit.setInput(1, 1, 0);
  hit.pressDash(1);
  const fired = who(hit, run(hit, 0.6));
  assert.ok(fired.some(([r, p]) => r === 1 && p === 2) && !fired.some(([r, p]) => r === 1 && p === 1), 'yalnızca çarpılan');
  assert.equal(fired.filter(([r, p]) => r === 2 && p === 1).length, 1, 'ortaya bir kez girdi');

  const a = new Arena({ players: [{ id: 1, leader: true }, { id: 2, last: true }, { id: 3 }], rules: [law(1, 'last', 'grow'), law(2, 'betted', 'bomb')], rng: seeded(4) });
  assert.deepEqual(who(a, run(a, 5.5)), [[1, 2]]);
  a.fire('betted', a.byId.get(3));
  assert.deepEqual(who(a, run(a, 0.2)), [[2, 3]]);
});

// --- aşırma ---

// 2, sağ kenara yakın duran 1'i sağa doğru iter
const squeeze = (rules = [], extra = {}) => {
  const a = duo(rules, extra);
  Object.assign(a.byId.get(1), { x: 400 });
  Object.assign(a.byId.get(2), { x: 345 });
  a.setInput(2, 1, 0);
  run(a, 0.1);
  return a;
};
const toss = (a, x = 1) => { a.setInput(1, x, 0); a.pressDash(1); };

test('aşırma: yapışandan uzağa basıp atılan, onu üstünden dışarı atar, kendisi içeride kalır', () => {
  const a = squeeze();
  toss(a);
  const log = run(a, 1.5);
  assert.deepEqual(log.filter((e) => 'adyf'.includes(e[0])).map((e) => e.slice(0, 2)), [['a', 1], ['y', 2], ['f', 2]]);
  assert.deepEqual(a.order, [2, 1]);
  assert.equal(a.falls[0].killer, 1);
  assert.ok(a.byId.get(1).dashCd > 0 || a.t > 1, 'atılışın bekleme süresi harcanır');
});

test('aşırma yalnızca temasta ve uzağa basınca olur, yoksa bilinen atılış', () => {
  const far = duo();
  far.setInput(1, -1, 0);
  far.pressDash(1);
  assert.ok(run(far, 0.1).some((e) => e[0] === 'd'), 'uzaktaki aşırılmaz');

  const into = squeeze();
  toss(into, -1);
  const log = run(into, 0.1);
  assert.ok(log.some((e) => e[0] === 'd') && !log.some((e) => e[0] === 'a'), 'üstüne basan atılır');

  const late = squeeze(), [p, q] = late.players;
  Object.assign(q, { x: -200, vx: 0, ix: 0 });
  Object.assign(p, { vx: 0 });
  run(late, 0.25);
  toss(late);
  assert.ok(!run(late, 0.1).some((e) => e[0] === 'a'), 'temas çoktan bitti');
});

test('kalkanlı ve sahte kopya aşırılmaz, kopya da aşıramaz', () => {
  const a = squeeze();
  Object.assign(a.byId.get(2), { shield: 5, charges: 1 });
  toss(a);
  assert.ok(!run(a, 0.1).some((e) => e[0] === 'a'));

  for (let seed = 0; seed < 15; seed++) {
    const b = new Arena({ players: [1, 2, 3, 4, 5, 6].map((id) => ({ id, bot: true })), rules: [law(1, 'hit', 'decoy')], rng: seeded(seed) });
    while (!b.over) { b.step(); for (const e of b.events) if (e[0] === 'a') assert.ok(b.byId.has(e[1]) && b.byId.has(e[2])); b.events = []; }
  }
});

test('havadaki çarpmaz, düşmez, bombadan etkilenmez; çarpma yasası yere konunca işler', () => {
  const swap = law(3, 'hit', 'swap'), a = squeeze();
  a.rules = [swap];
  toss(a);
  a.step();
  const o = a.byId.get(2);
  assert.ok(o.air && !a.bodies().includes(o));
  a.bombs.push({ id: 5, x: o.x, y: 0, at: 0, rule: swap, owner: 1, depth: 0 });
  a.byId.get(1).x = 0; // bombanın dışında kalsın
  const log = [];
  while (o.air) { assert.ok(o.alive); run(a, TICK, log); }
  const at = (type) => log.findIndex((e) => e[0] === type);
  assert.ok(at('x') >= 0 && at('y') > at('x'));
  run(a, TICK * 2, log);
  assert.ok(at('w') > at('y'), 'yer değiştirme konduktan sonra');
});

test('mahallede aşırma yoktur', async () => {
  const { Hall } = await import('../server/hall.js'), hall = new Hall({ players: [{ id: 1, name: 'A', color: 0 }, { id: 2, name: 'B', color: 1 }], rng: seeded(1) });
  const [p, q] = hall.players;
  Object.assign(q, { x: p.x - 54, y: p.y });
  hall.setInput(2, 1, 0);
  for (let i = 0; i < 6; i++) hall.step();
  hall.setInput(1, 1, 0);
  hall.pressDash(1);
  for (let i = 0; i < 6; i++) hall.step();
  assert.ok(hall.events.some((e) => e[0] === 'd') && !hall.events.some((e) => e[0] === 'a'));
});

test('aşırma her arenada, her yasayla ve finalde turu bozmaz', () => {
  let count = 0, seed = 1;
  for (const shape of ['disc', 'ring', 'twin', 'spin']) for (const what of Object.keys(WHAT)) for (const who of ['hit', 'struck', 'dash', 'edge']) {
    const a = new Arena({ players: [1, 2, 3, 4, 5, 6].map((id) => ({ id, bot: true })), rules: [law(1, who, what)], power: 1 + (seed % 2), shape, rng: seeded(seed++) });
    while (!a.over) {
      a.step();
      assert.ok(a.t <= ROUND_LIMIT + 0.1);
      for (const p of a.players) assert.ok(Number.isFinite(p.x + p.y + p.vx + p.vy));
      for (const e of a.events) { if (e[0] === 'a') count++; if (e[0] === 'f') assert.ok(!a.byId.get(e[1]).air, 'havadayken düşülmez'); }
      a.events = [];
    }
  }
  assert.ok(count > 100, `aşırma sayısı ${count}`);
});
