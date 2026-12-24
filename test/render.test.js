import test from 'node:test';
import assert from 'node:assert/strict';

globalThis.matchMedia = () => ({ matches: true });
const { Renderer } = await import('../public/render.js');

const snap = (n, x, extra) => ({ t: 's', n, R: 500, p: [[1, x, 0, 27, 0, 0]], d: [], b: [], e: [], ...extra });

function renderer() {
  const r = Object.create(Renderer.prototype);
  Object.assign(r, { event() {}, inkCtx: { clearRect() {} } });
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
