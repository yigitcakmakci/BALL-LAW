// Olay yeri: düşenin tebeşir izi, numaralı işareti, son düşenin çevresindeki şerit ve fotoğraf makinesinin çakışı.
import { glow, pick } from '../night.js';
import { stamp } from '../stamps.js';

const TAU = Math.PI * 2, { sin, cos, max, min } = Math;
const FONT = '"Barlow Condensed", "Arial Narrow", sans-serif', TAPE = '#ffc65c', DARK = '#12171f';

// Yerdeki mürekkebin üstüne bir kez çizilir. Topun izi: titrek bir halka, çarpı gözler
export function chalk(c, x, y, r, n) {
  c.save(); c.translate(x, y); c.lineCap = 'round';
  for (let k = 0; k < 3; k++) {
    c.strokeStyle = `rgba(236,240,238,${[0.75, 0.5, 0.35][k]})`; c.lineWidth = [2.6, 1.8, 4.5][k]; c.setLineDash(k === 2 ? [3, 7] : [26, 1.5, 11, 2]);
    c.beginPath();
    for (let i = 0; i <= 26; i++) { const a = (i / 25) * TAU - 1.4, q = r + 3 + (pick(n * 37 + (i % 25), k) - 0.5) * 4.5; c.lineTo(cos(a) * q, sin(a) * q); }
    c.stroke();
  }
  c.setLineDash([]); c.strokeStyle = 'rgba(236,240,238,.8)'; c.lineWidth = 2.8;
  for (const s of [-1, 1]) { const q = r * 0.2; c.beginPath(); c.moveTo(s * r * 0.36 - q, -r * 0.14 - q); c.lineTo(s * r * 0.36 + q, -r * 0.14 + q); c.moveTo(s * r * 0.36 + q, -r * 0.14 - q); c.lineTo(s * r * 0.36 - q, -r * 0.14 + q); c.stroke(); }
  c.fillStyle = 'rgba(236,240,238,.3)'; for (let i = 0; i < 22; i++) { const a = pick(n + i, 5) * TAU, q = r * (0.8 + pick(n + i, 6) * 0.6); c.fillRect(cos(a) * q, sin(a) * q, 1.6, 1.6); }
  c.restore();
}

// Sarı delil işareti. size: dünyadaki eni
export function tent(ctx, x, y, n, size, pop = 1) {
  const s = size * (pop < 1 ? pop * (1.9 - 0.9 * pop) : 1), sheet = stamp(ctx, `delil|${n}`, 40, 40, (c) => {
    c.fillStyle = 'rgba(3,5,8,.5)'; c.beginPath(); c.moveTo(3, 36); c.lineTo(38, 36); c.lineTo(39, 39); c.lineTo(5, 39); c.fill();
    c.fillStyle = '#a87a1e'; c.beginPath(); c.moveTo(9, 3); c.lineTo(33, 3); c.lineTo(39, 34); c.lineTo(35, 36); c.fill();
    c.fillStyle = TAPE; c.beginPath(); c.moveTo(8, 3); c.lineTo(31, 3); c.lineTo(35, 36); c.lineTo(3, 36); c.fill();
    c.fillStyle = DARK; c.font = `800 27px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(String(n), 19.5, 21.5);
  });
  ctx.drawImage(sheet, x - s / 2, y - s, s, s);
}

// Son düşenin çevresine gerilen şerit. k: 0..1 gerilme
export function tape(ctx, x, y, k, thick) {
  const R = 118, posts = [0, 1, 2, 3, 4].map((i) => { const a = i / 5 * TAU - 1.9 + (pick(i, 8) - 0.5) * 0.3; return [x + cos(a) * R * 1.12, y + sin(a) * R * 0.92]; });
  const strip = stamp(ctx, 'şerit', 300, 22, (c) => {
    c.fillStyle = TAPE; c.fillRect(0, 0, 300, 22); c.fillStyle = DARK;
    for (let i = 0; i < 2; i++) { for (const q of [0, 12]) { c.beginPath(); c.moveTo(i * 150 + q, 22); c.lineTo(i * 150 + q + 9, 0); c.lineTo(i * 150 + q + 15, 0); c.lineTo(i * 150 + q + 6, 22); c.fill(); } c.font = `800 18px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('OLAY YERİ', i * 150 + 89, 12); }
  });
  for (let i = 0; i < 5; i++) {
    const f = max(0, min(1, k * 5 - i)); if (!f) break;
    const [ax, ay] = posts[i], [bx, by] = posts[(i + 1) % 5], len = Math.hypot(bx - ax, by - ay) * f, a = Math.atan2(by - ay, bx - ax);
    ctx.save(); ctx.translate(ax, ay); ctx.rotate(a);
    const u = thick / 22; for (let d = 0; d < len; d += 300 * u) { const w = min(300 * u, len - d); ctx.drawImage(strip, 0, 0, (w / u / 300) * strip.width, strip.height, d, -thick / 2, w, thick); }
    ctx.restore();
  }
  for (const [px, py] of posts) { ctx.fillStyle = 'rgba(3,5,8,.5)'; ctx.beginPath(); ctx.arc(px + 2, py + 4, thick * 0.5, 0, TAU); ctx.fill(); ctx.fillStyle = '#d8433a'; ctx.beginPath(); ctx.arc(px, py, thick * 0.45, 0, TAU); ctx.fill(); ctx.fillStyle = '#f0f3f4'; ctx.beginPath(); ctx.arc(px, py, thick * 0.2, 0, TAU); ctx.fill(); }
}

export function pop(ctx, x, y, age) { // flaş
  if (age < 0 || age > 0.32) return;
  ctx.globalCompositeOperation = 'lighter';
  glow(ctx, x, y, 420, '226,236,255', (1 - age / 0.32) ** 2 * 0.95);
  ctx.globalCompositeOperation = 'source-over';
}
