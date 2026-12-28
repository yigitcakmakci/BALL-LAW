import test from 'node:test';
import assert from 'node:assert/strict';

globalThis.matchMedia = () => ({ matches: true });
const { Renderer } = await import('../public/render.js');

const snap = (n, x, extra) => ({ t: 's', tour: 1, n, R: 500, p: [[1, x, 0, 27, 0, 0]], d: [], b: [], i: [], e: [], ...extra });

function renderer() {
  const r = Object.create(Renderer.prototype);
  Object.assign(r, { tour: null, event() {}, inkCtx: { clearRect() {}, setTransform() {} } });
  r.reset();
  return r;
}

test('geri sayımdaki bekleme turun başını takıltmaz', (t) => {
  let now = 1000;
  t.mock.method(performance, 'now', () => now);
  const r = renderer();
  r.push(snap(0, 0, { still: true }));
  assert.equal(r.sample(now).players[0].x, 0);
  now += 3000;
  const seen = [];
  for (let i = 1; i <= 60; i++) { // saniyede 60 kare, her karede 5 birim sağa
    now += 1000 / 60;
    r.push(snap(Math.round(i * 1000 / 60), i * 5));
    seen.push(r.sample(now).players[0].x);
  }
  const steps = seen.slice(1).map((x, i) => x - seen[i]);
  assert.ok(steps.every((s) => s >= 0 && s < 9), `adımlar: ${steps.map((s) => s.toFixed(1))}`);
  assert.ok(seen.at(-1) < 300, 'gelmemiş kareleri uydurmaz');
});

test('sunucu duraklarsa saat kendini hemen toparlar', (t) => {
  let now = 0;
  t.mock.method(performance, 'now', () => now);
  const r = renderer();
  for (let i = 1; i <= 100; i++) { now += 16; r.push(snap(i * 16, 0)); }
  now += 1000;
  for (let i = 101; i <= 106; i++) { now += 16; r.push(snap(i * 16, 0)); }
  assert.ok(now - r.offset - r.delay <= r.snaps.at(-1).n);
});

test('kaybolan ve sırası şaşan kareler hareketi bozmaz, geç gelen olay yine işlenir', (t) => {
  let now = 1000;
  t.mock.method(performance, 'now', () => now);
  const r = renderer(), seen = [], events = [];
  r.event = (e) => events.push(e[1]);
  const queue = [];
  for (let i = 1; i <= 240; i++) {
    const frame = snap(Math.round(i * 1000 / 60), i, { e: i % 40 === 0 ? [['x', i]] : [] });
    if (i % 9 === 0 && i % 40) continue; // kayıp
    queue.push({ at: 1000 + i * 1000 / 60 + (i % 40 === 0 ? 45 : i % 7 === 0 ? 20 : 0), frame });
  }
  queue.sort((a, b) => a.at - b.at);
  for (let f = 0; f < 240; f++) {
    now += 1000 / 60;
    while (queue.length && queue[0].at <= now) r.push(queue.shift().frame);
    if (r.snaps.length) seen.push(r.sample(now).players[0].x);
  }
  const steps = seen.slice(30).map((x, i, l) => (i ? x - l[i - 1] : 1));
  assert.ok(steps.every((s) => s >= 0 && s < 3), `${Math.min(...steps)} - ${Math.max(...steps)}`);
  assert.deepEqual(events, [40, 80, 120, 160, 200]);

  r.push(snap(3, 77, { tour: 2 }));
  r.push(snap(9999, 5));
  assert.deepEqual(r.snaps.map((s) => s.tour), [2], 'önceki arenadan kalan kare atılır');
});

test('aşırılan havada bir yay çizer, konunca yere iner', () => {
  const r = renderer(), lifts = [];
  delete r.event;
  Object.assign(r, { onEvent() {}, colors: new Map() });
  for (let i = 0; i <= 40; i++) r.push(snap(1000 + i * 17, i * 4, { e: i === 5 ? [['a', 2, 1, 0, 0]] : [] }));
  for (let t = 1000; t <= 1680; t += 17) { r.playhead = t; lifts.push(r.sample(0).players[0].lift ?? 0); }
  const top = Math.max(...lifts), k = lifts.indexOf(top);
  assert.ok(top > 80 && lifts[0] === 0 && lifts.at(-1) === 0);
  assert.ok(lifts.slice(6, k).every((v, i, all) => !i || v >= all[i - 1]) && lifts.slice(k).every((v, i, all) => !i || v <= all[i - 1]));
  assert.equal(r.flights.size, 0);
});
