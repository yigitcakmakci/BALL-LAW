import test from 'node:test';
import assert from 'node:assert/strict';
import { Battle } from '../server/battle.js';
import { MAPS, cellCenter, cellOf, clear, isWall, loadMap } from '../public/maps.js';
import { GUNS, PVP_WHAT, PVP_WHO, STEP, aimOf } from '../public/pvp.js';
import { encodeBattle } from '../public/battle-wire.js';
import { decode } from '../public/wire.js';
import { Pilot } from '../public/pilot.js';

// Hep aynı sırayı üreten rastgelelik
function seeded(n) { return () => { n = (n * 1664525 + 1013904223) >>> 0; return n / 2 ** 32; }; }

const duel = (extra = {}) => new Battle({ players: [{ id: 1, team: 0 }, { id: 2, team: 1 }], rng: seeded(7), ...extra });
const put = (b, id, x, y) => { const p = b.byId.get(id); Object.assign(p, { x, y, vx: 0, vy: 0, past: [] }); return p; };
const order = (b, id, n, { x = 0, y = 0, angle = 0, bits = 0, v = null, far = 420 } = {}) => b.command(id, n, v, [[x, y, aimOf(angle), bits, far]]);

// Haritada aralarında yatay boşluk olan iki nokta
function openPair(map, gap) {
  for (let y = -map.h / 2 + 120; y < map.h / 2 - 120; y += 20) {
    for (let x = -map.w / 2 + 120; x < map.w / 2 - gap - 120; x += 20) {
      if ([-40, 0, 40].every((o) => clear(map, x - 60, y + o, x + gap + 60, y + o))) return [x, y];
    }
  }
  throw new Error('açık yer yok');
}

test('haritalar iki takım için eşittir ve doğuş yerleri birbirini görmez', () => {
  for (const id of Object.keys(MAPS)) {
    const map = loadMap(id);
    assert.equal(map.spawns[0].length, map.spawns[1].length);
    for (const b of map.blocks) {
      const [c, r] = cellOf(map, -(b.x + 5), -(b.y + 5));
      assert.ok(isWall(map, c, r), `${id}: karşı köşede duvar yok`);
    }
    for (const a of map.spawns[0]) for (const b of map.spawns[1]) assert.ok(!clear(map, a.x, a.y, b.x, b.y), id);
    // Kapalı kalan boşluk yok: botlar ve bombalar her hücreye ulaşabilir
    const seen = new Set(), walk = [cellOf(map, map.spawns[0][0].x, map.spawns[0][0].y)];
    while (walk.length) {
      const [c, r] = walk.pop(), key = r * map.cols + c;
      if (isWall(map, c, r) || seen.has(key)) continue;
      seen.add(key); walk.push([c + 1, r], [c - 1, r], [c, r + 1], [c, r - 1]);
    }
    assert.equal(seen.size, map.wall.filter((w) => !w).length, `${id}: ulaşılamayan yer var`);
    assert.equal(map.wall.length, map.cols * map.rows, `${id}: satırlar aynı uzunlukta değil`);
  }
});

test('düşmanın yeri, görülmüyorsa ağdan hiç gitmez', () => {
  const b = duel();
  const [mine, his] = [{ id: 1, team: 0 }, { id: 2, team: 1 }];
  const look = () => { b.step(); return b.views([mine, his]).map((v) => decode(encodeBattle({ ...v, tour: 1 }))); };
  let [a, c] = look();
  assert.deepEqual(a.p.map((p) => p[0]), [1]);
  assert.deepEqual(c.p.map((p) => p[0]), [2]);

  const [x, y] = openPair(b.map, 500);
  put(b, 1, x, y); put(b, 2, x + 500, y);
  [a] = look();
  assert.deepEqual(a.p.map((p) => p[0]).sort(), [1, 2]);
  assert.equal(a.p.find((p) => p[0] === 2)[7], 0, 'düşmanın canı gönderilmez');

  b.smoke(x + 250, y, 150, 9);
  for (let i = 0; i < 30; i++) b.step();
  [a] = look();
  assert.deepEqual(a.p.map((p) => p[0]), [1], 'sis görüşü keser');
});

test('görülmeyen silah sesi yalnızca kabaca yer bildirir', () => {
  // Birbirini görmeyen ama sesi duyacak kadar yakın iki yer
  const b = duel(), far = b.byId.get(2), { map } = b, spots = [];
  for (let c = 1; c < map.cols - 1; c++) for (let r = 1; r < map.rows - 1; r++) if (!isWall(map, c, r)) spots.push(cellCenter(map, c, r));
  const pair = spots.flatMap((p) => spots.map((q) => [p, q])).find(([p, q]) => Math.hypot(p.x - q.x, p.y - q.y) < 700 && Math.hypot(p.x - q.x, p.y - q.y) > 400 && !b.sight(p.x, p.y, q.x, q.y));
  put(b, 1, pair[0].x, pair[0].y); put(b, 2, pair[1].x, pair[1].y);
  b.views([]);
  b.shoot(far, { n: 5 });
  const heard = b.heard(0).map((s) => s.e);
  assert.deepEqual(heard.map((e) => e[0]), ['n']);
  assert.equal(Math.abs(heard[0][1] % 90) + Math.abs(heard[0][2] % 90), 0);
});

test('gecikmeli oyuncu, hedefi ekranında gördüğü yere göre vurur', () => {
  const run = (late) => {
    const b = duel(), [x, y] = openPair(b.map, 420);
    put(b, 1, x, y);
    const enemy = put(b, 2, x + 420, y - 40);
    for (let i = 0; i < 40; i++) { enemy.x = x + 420; enemy.y = y - 40 + Math.max(0, i - 24) * 4.5; b.step(); } // hedef koşuyor
    const seenTick = b.tick - 12, was = { ...enemy.past[12] };
    was.y += 4.5 * 10; // ekrandaki hedef, mermi yoldayken de koşar
    order(b, 1, 1, { angle: Math.atan2(was.y - y, was.x - x), bits: 1, v: late ? seenTick * STEP * 1000 : null });
    for (let i = 0; i < 20; i++) { enemy.y += 4.5; enemy.vx = enemy.vy = 0; b.step(); }
    return enemy.hp;
  };
  assert.ok(run(true) < 100, 'geçmişteki yeri vuruldu');
  assert.equal(run(false), 100, 'telafisiz ıskalardı');
});

test('her sonuç, iki etki gücünde de turu bozmadan işler', () => {
  for (const what of Object.keys(PVP_WHAT)) {
    for (const power of [1, 2]) {
      const rules = Object.keys(PVP_WHO).map((who, i) => ({ id: i + 1, who, what }));
      const b = new Battle({
        players: Array.from({ length: 6 }, (_, i) => ({ id: i + 1, team: i % 2, bot: true, rich: i === 0, kit: { gun: ['smg', 'rifle', 'shotgun', 'sniper'][i % 4], frag: true, smoke: true, flash: true, armor: 50 } })),
        rules, power, map: Object.keys(MAPS)[power], rng: seeded(what.length * 31 + power),
      });
      let fired = 0;
      while (!b.over && b.t < 100) {
        b.step();
        const [v] = b.views([{ id: 1, team: 0 }]);
        fired += v.e.filter((e) => e[0] === 'r').length;
        const s = decode(encodeBattle({ ...v, tour: 1 }));
        assert.equal(s.p.length, v.p.length);
        for (const p of b.bodies()) assert.ok([p.x, p.y, p.vx, p.vy, p.hp].every(Number.isFinite) && !isWall(b.map, ...cellOf(b.map, p.x, p.y)), `${what}: ${p.x} ${p.y}`);
      }
      assert.ok(b.over && fired > 0, `${what} x${power}: ${fired} kez işledi, bitti: ${b.over}`);
    }
  }
});

test('bozuk komutlar sunucuyu etkilemez', () => {
  const b = duel(), p = b.byId.get(1), { x, y } = p;
  for (const args of [[null, 0, []], [1, 0, 'x'], [-1, 0, [[1, 0, 0, 0, 0]]], [1.5, 0, [[1, 0, 0, 0]]], [1, 0, [null, [NaN, 0, 0, 0], ['a', 1, 2, 3], []]]]) b.command(1, ...args);
  b.command(99, 1, 0, [[1, 0, 0, 0]]);
  b.command(1, 1, 0, [[], [1], [1, 0, 0]]);
  b.step();
  assert.deepEqual([p.x, p.y], [x, y]);
  b.command(1, 10, 0, Array.from({ length: 500 }, () => [50, 0, 0, 0, 1e9]));
  assert.ok(p.inbox.length <= 10 && p.inbox.every((c) => Math.hypot(c.x, c.y) <= 1.0001 && c.far <= 760));
  // Çok komut yollamak hız kazandırmaz
  const start = { ...put(b, 1, ...openPair(b.map, 600)) };
  for (let i = 0; i < 60; i++) { b.command(1, 100 + i * 10, 0, Array.from({ length: 10 }, () => [1, 0, 0, 0, 1])); b.step(); }
  assert.ok(p.x - start.x < 255 * 1.35, `bir saniyede ${Math.round(p.x - start.x)} birim`);
});

// Gerçek istemci öngörüsünü gecikmeli ve düzensiz bir hatta sunucuya karşı çalıştırır
function play({ delay, jitter = 0, seconds = 12, rules = [] }) {
  const rng = seeded(41), b = new Battle({ players: [{ id: 1, team: 0, kit: { gun: 'rifle' } }, { id: 2, team: 1 }], rules, rng: seeded(3) });
  const up = [], down = [], jumps = [];
  let now = 0, hold = { x: 0, y: 0, angle: 0, bits: 0, far: 400 }, fired = 0, late = 0;
  const wait = () => delay + Math.floor(rng() * (jitter + 1));
  const pilot = new Pilot({
    send: (k, c) => { const at = Math.max(late, now + wait()); late = at; up.push({ at, k, c: JSON.parse(JSON.stringify(c)) }); },
    read: () => hold, fired: () => fired++,
  });
  pilot.map = b.map;
  let last = 0;
  for (; now < seconds * 60; now++) {
    if (now % 20 === 0) { const a = rng() * 7; hold = { x: Math.cos(a), y: Math.sin(a), angle: rng() * 6.28, bits: (rng() < 0.5 ? 1 : 0) | (rng() < 0.25 ? 4 : 0) | (rng() < 0.1 ? 2 : 0), far: 400 }; }
    pilot.update(STEP * 1.0001, true, []);
    while (up[0]?.at <= now) { const m = up.shift(); b.command(1, m.k, null, m.c); }
    b.step();
    if (now % 2 === 0) { const at = Math.max(last, now + wait()); last = at; down.push({ at, f: encodeBattle({ ...b.views([{ id: 1, team: 0 }])[0], tour: 1 }) }); }
    while (down[0]?.at <= now) {
      const before = pilot.me && { x: pilot.me.x, y: pilot.me.y };
      pilot.frame(decode(down.shift().f));
      if (before) jumps.push(Math.hypot(pilot.me.x - before.x, pilot.me.y - before.y));
    }
  }
  return { jumps, fired, shots: b.byId.get(1).shots, moved: b.byId.get(1) };
}

test('öngörü sunucuyla birebir aynıdır, oyuncu geri çekilmez', () => {
  for (const line of [{ delay: 0 }, { delay: 6 }, { delay: 9, jitter: 5 }]) {
    const { jumps, fired, shots } = play(line);
    const worst = Math.max(...jumps);
    assert.ok(worst < 0.05, `${JSON.stringify(line)}: en büyük düzeltme ${worst.toFixed(3)}`);
    assert.ok(fired > 20 && Math.abs(fired - shots) <= 5, `atış ${fired} / sunucu ${shots}`);
  }
});

test('silahların hepsi bir düşmanı eleyebilir, zırh dayanıklılığı artırır', () => {
  for (const gun of Object.keys(GUNS)) {
    const time = (armor) => {
      const b = duel({ players: [{ id: 1, team: 0, kit: { gun: gun === 'pistol' ? null : gun } }, { id: 2, team: 1, kit: { armor } }] }), [x, y] = openPair(b.map, 200);
      put(b, 1, x, y); put(b, 2, x + 200, y);
      for (let n = 1; n < 1200 && !b.over; n++) { order(b, 1, n, { bits: 1 }); const e = b.byId.get(2); e.x = x + 200; e.y = y; e.vx = e.vy = 0; b.step(); }
      assert.equal(b.winner, 0, gun);
      return b.t;
    };
    assert.ok(time(50) >= time(0), gun);
  }
});
