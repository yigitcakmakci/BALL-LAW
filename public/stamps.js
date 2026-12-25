// Hazır basılan yazılar. Kamera yaklaşırken doğrudan yazılan yazı her karede yeni boyda baştan üretilir ve
// kareyi düşürür. Burada bir kez ayrı bir tuvale çizilir, sonra resim gibi basılır.
import { onWipe, store } from './vault.js';

const { hypot, ceil, log2, max, min } = Math;
const LIMIT = 24;
const ready = new Map();
onWipe(() => ready.clear());
globalThis.document?.fonts?.addEventListener?.('loadingdone', () => ready.clear()); // yazı tipi sonradan gelirse yeniden

// w, h: dünya ölçüsünde boyu. paint(c): sol üstü (0, 0) olacak şekilde çizer.
// Çözünürlük yakınlığa göre yarım basamaklarla artar: yazı net kalır, yenisi seyrek üretilir.
export function stamp(ctx, key, w, h, paint) {
  const m = ctx.getTransform(), k = 2 ** (ceil(log2(max(0.25, min(4, hypot(m.a, m.b)))) * 2) / 2), id = `${key}|${k}`;
  let sheet = ready.get(id);
  if (!sheet) {
    sheet = store(ceil(w * k), ceil(h * k));
    const c = sheet.getContext('2d');
    c.scale(sheet.width / w, sheet.height / h);
    paint(c);
    if (ready.size >= LIMIT) ready.delete(ready.keys().next().value);
    ready.set(id, sheet);
  }
  return sheet;
}
