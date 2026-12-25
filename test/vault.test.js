import test from 'node:test';
import assert from 'node:assert/strict';

// Sahte tarayıcı: tuvalin içi alpha ile gösterilir, ekran kartının sıfırlanması olayla bildirilir
let alpha = 255;
const asked = [];
class Canvas extends EventTarget {
  getContext(kind, options) { asked.push(options); return { clearRect() {}, drawImage() {}, getImageData: (x, y, w, h) => ({ data: Array.from({ length: w * h * 4 }, (_, i) => (i % 4 < 3 ? 90 : alpha)) }) }; }
}
Object.assign(globalThis, { document: { createElement: () => new Canvas(), addEventListener() {} }, createImageBitmap: async () => ({ close() {} }) });
const { drop, guard, onWipe, store } = await import('../public/vault.js');
let wiped = 0;
onWipe(() => wiped++);
const settle = () => new Promise((r) => setImmediate(() => setImmediate(r)));

test('ekran kartı sıfırlanınca saklanan resimler bir kez yeniden çizilir', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const all = [store(10, 10), store(20, 20), store(30, 30)];
  for (const c of all) c.dispatchEvent(new Event('contextlost'));
  t.mock.timers.tick(500);
  assert.equal(wiped, 0, 'ekran kartı daha dönmedi');
  for (const c of all) { c.dispatchEvent(new Event('contextrestored')); t.mock.timers.tick(20); }
  t.mock.timers.tick(100);
  assert.equal(wiped, 1);
  all[0].dispatchEvent(new Event('contextrestored')); // geç kalan haber yeniden başlatmaz
  t.mock.timers.tick(3000);
  assert.equal(wiped, 1);
  all[0].dispatchEvent(new Event('contextlost')); // geri geldiği hiç bildirilmese de beklenmez
  t.mock.timers.tick(1500);
  assert.equal(wiped, 2);
});

test('habersiz boşalan zemin fark edilir, dolu olana dokunulmaz', async () => {
  const ground = store(100, 50), from = wiped;
  guard(ground, 10_000); await settle();
  assert.equal(wiped, from, 'dolu resim');
  alpha = 0;
  guard(ground, 12_000); await settle();
  assert.equal(wiped, from, 'her karede bakılmaz');
  guard(ground, 16_000); await settle();
  assert.equal(wiped, from + 1);
  asked.length = 0; store(5, 5);
  assert.equal(asked[0], undefined);
  guard(ground, 22_000); await settle(); // yeniden çizilen de boşaldı: ekran kartına güvenilmez
  assert.equal(wiped, from + 2);
  asked.length = 0; store(5, 5);
  assert.deepEqual(asked[0], { willReadFrequently: true });
  drop(ground);
  guard(ground, 90_000); await settle();
  assert.equal(wiped, from + 2, 'bırakılmış tuvale bakılmaz');
});
