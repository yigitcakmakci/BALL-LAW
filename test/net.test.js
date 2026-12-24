import test from 'node:test';
import assert from 'node:assert/strict';
import { Arena } from '../server/arena.js';
import { Pacer } from '../server/pace.js';
import { Room } from '../server/room.js';
import { decode, encode, frameId, receipts, withEvents } from '../public/wire.js';

test('kare ikili biçime çevrilip aynen geri okunur', () => {
  const rules = [['dash', 'bomb'], ['hit', 'decoy'], ['edge', 'grow'], ['blasted', 'swap']].map(([who, what], id) => ({ id, who, what }));
  let bombs = 0, decoys = 0, events = 0;
  for (let g = 0; g < 5; g++) {
    const a = new Arena({ players: Array.from({ length: 8 }, (_, i) => ({ id: i + 250, bot: true })), rules });
    while (!a.over) {
      a.step();
      const s = { ...JSON.parse(JSON.stringify(a.snapshot())), tour: 200 }, back = decode(withEvents(encode(s), s.e));
      s.b.forEach((b, i) => { assert.ok(Math.abs(b[3] - back.b[i][3]) <= 10); back.b[i][3] = b[3]; });
      assert.deepEqual(back, s);
      bombs += s.b.length; decoys += s.d.length; events += s.e.length;
    }
  }
  assert.ok(bombs && decoys && events);
  const still = decode(encode({ still: true, tour: 1, n: 0, R: 500, p: [[1, 9999, -9999, 27, 0, 0]], d: [], b: [], i: [] }));
  assert.ok(still.still && still.p[0][1] > 3000 && still.p[0][2] < -3000, 'sınır dışı konum taşmaz');
});

// 50+50 ms gecikmeli bir hat; saniyede kaç kare taşıyacağı her çağrıda verilir
function line(pacer, clock) {
  let free = 0, last = -Infinity;
  const arrive = [], acks = [];
  return (perSec, seconds) => {
    let sent = 0, ping = 0, step = 1;
    for (let i = 0; i < seconds * 60; i++) {
      clock.t += 1000 / 60;
      while (arrive.length && arrive[0] <= clock.t) {
        const at = arrive.shift();
        if (at - last >= 100) { last = at; acks.push({ at: at + 50, id: arrive.id - arrive.length }); }
      }
      while (acks.length && acks[0].at <= clock.t) {
        pacer.ack(acks.shift().id);
        ping = Math.max(ping, pacer.ping);
        step = Math.max(step, pacer.step);
      }
      if (!pacer.ready()) continue;
      pacer.sent(arrive.id = (arrive.id ?? 0) + 1);
      sent++;
      free = Math.max(free, clock.t) + 1000 / perSec;
      arrive.push(free + 50);
    }
    return { sent, ping, step };
  };
}

test('hat yetişmeyince kareler seyrelir, ping birikmez, hat düzelince toparlar', () => {
  const clock = { t: 0 }, pacer = new Pacer(() => clock.t), run = line(pacer, clock);
  const good = run(200, 5);
  assert.ok(good.step === 1 && good.sent === 300 && good.ping < 125, JSON.stringify(good));
  run(25, 5); // yavaşladığı an kısa bir sıçrama olur
  const slow = run(25, 30);
  assert.ok(slow.ping < 260 && slow.step > 1, JSON.stringify(slow));
  assert.ok(slow.sent > 15 * 30, 'oyun akmaya devam eder');
  run(200, 20);
  assert.equal(run(200, 5).sent, 300, 'hat düzelince yine saniyede 60 kare');
});

test('onay hiç gelmezse akış yavaşlar ama durmaz, uydurma onay sayılmaz', () => {
  const clock = { t: 0 }, pacer = new Pacer(() => clock.t);
  let sent = 0;
  for (let i = 0; i < 60 * 20; i++) { clock.t += 1000 / 60; if (pacer.ready()) { pacer.sent(++sent); } }
  assert.ok(sent > 20 && sent < 45, `${sent} kare`);
  for (const bad of [-1, 0, 1.5, 9999, '3', null, undefined, NaN]) pacer.ack(bad);
  assert.equal(pacer.ping, null);
  const before = pacer.flight.length;
  pacer.ack(3, 'x');
  assert.equal(pacer.flight.length, before - 3, 'eski kareler de yoldan düşer');
});

test('ufak duraklamalar akışı kesmez: sunucu ile tarayıcı birbirini beklemez', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  let now = 0, seed = 7;
  t.mock.method(performance, 'now', () => now);
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const pacer = new Pacer(), down = [], up = [], tab = receipts((k, w) => up.push({ at: now + 2, k, w }));
  let n = 0, next = 0, block = 0, last = 0, worst = 0;
  for (now = 1; now < 180_000; now++) {
    t.mock.timers.tick(1);
    if (rnd() < 0.0005) block = now + 15 + rnd() * 45; // tarayıcı bir an takılır
    while (up.length && up[0].at <= now) { const a = up.shift(); pacer.ack(a.k, a.w); }
    if (now >= next) { next += 1000 / 60; if (pacer.ready()) { const f = { tour: 1, n: ++n }; pacer.sent(frameId(f)); down.push({ at: now + 2, f }); } }
    if (now < block) continue;
    while (down.length && down[0].at <= now) { tab.got(down.shift().f); if (last) worst = Math.max(worst, now - last); last = now; }
  }
  assert.ok(worst < 90, `en uzun ${worst} ms kare gelmedi`);
  assert.ok(n > 180 * 59, `${n} kare`);
});

test('atlanan karelerin olayları kaybolmaz', () => {
  const room = new Room('TEST'), got = [];
  let open = true;
  const p = room.addPlayer('Ayşe', { send: (d) => { if (typeof d !== 'string') got.push(decode(d)); }, pace: { ready: () => open, sent() {}, ping: 40 } });
  room.addBot();
  const snap = (n, e, extra) => ({ n, R: 500, p: [], d: [], b: [], i: [], e, ...extra });
  room.sendFrame(snap(1, [['d', 1]]));
  open = false;
  room.sendFrame(snap(2, [['f', 2]]));
  room.sendFrame(snap(3, []));
  open = true;
  room.sendFrame(snap(4, [['d', 9]]));
  assert.deepEqual(got.map((s) => [s.n, s.e]), [[1, [['d', 1]]], [4, [['f', 2], ['d', 9]]]]);
  open = false;
  room.sendFrame(snap(5, [['d', 1]]));
  room.sendFrame(snap(0, [], { still: true }));
  assert.deepEqual([got.at(-1).still, got.at(-1).e], [true, []], 'yeni turun ilk karesi hep gider, eski olay taşımaz');
  room.disconnect(p);
  room.close();
});
