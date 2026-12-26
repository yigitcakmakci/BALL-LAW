// Otağın içi: ferman burada yazılır, savaş kitabı burada açılır. Duvarda çintamani desenli kadife, yerde halı, iki yanda şamdan.
import { backdrop } from '../backdrop.js';
import { GILT, GOLD, INK } from './figures.js';
const { PI, sin, cos, min, max, ceil } = Math, TAU = PI * 2;

export const tent = backdrop('otag', (c, w, h, scene) => {
  const whole = scene === 'final', u = min(1.15, max(0.62, h / 900)), floor = h * (whole ? 0.2 : 0.74), mid = w / 2;
  c.lineJoin = c.lineCap = 'round';
  // Kadife duvar: üç benek ve kaplan postu çizgisi
  c.fillStyle = '#5d1822'; c.fillRect(0, 0, w, h);
  const step = 128 * u;
  for (let j = 0; j * step * 0.62 < floor + step; j++) for (let i = -1; i < w / step + 1; i++) {
    const x = mid + (i - ceil(w / step / 2) + (j % 2) / 2) * step, y = 74 * u + j * step * 0.62;
    c.fillStyle = '#7c2630'; for (const [a, b] of [[-11, 6], [11, 6], [0, -11]]) { c.beginPath(); c.arc(x + a * u, y + b * u, 8.6 * u, 0, TAU); c.fill(); }
    c.fillStyle = '#5d1822'; for (const [a, b] of [[-9, 4], [13, 4], [2, -13]]) { c.beginPath(); c.arc(x + a * u, y + b * u, 4.6 * u, 0, TAU); c.fill(); }
    c.strokeStyle = '#7c2630'; c.lineWidth = 4.5 * u; for (const d of [0, 9]) { c.beginPath(); c.moveTo(x - 24 * u, y + (24 + d) * u); c.bezierCurveTo(x - 10 * u, y + (16 + d) * u, x + 10 * u, y + (32 + d) * u, x + 24 * u, y + (24 + d) * u); c.stroke(); }
  }
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) { const x = mid + s * (w / 2 - i * 34 * u), g = c.createLinearGradient(x, 0, x - s * 34 * u, 0); g.addColorStop(0, 'rgba(20,4,10,.55)'); g.addColorStop(1, 'rgba(20,4,10,0)'); c.fillStyle = g; c.fillRect(min(x, x - s * 34 * u), 0, 34 * u, h); } // kenardaki kıvrımlar
  // Saçak
  c.fillStyle = '#1b3f86'; c.strokeStyle = INK; c.lineWidth = 3 * u; const lobe = w / ceil(w / (92 * u));
  c.beginPath(); c.moveTo(-4, -4); c.lineTo(-4, 26 * u); for (let x = 0; x < w - 1; x += lobe) c.quadraticCurveTo(x + lobe / 2, 74 * u, x + lobe, 26 * u); c.lineTo(w + 4, -4); c.fill(); c.stroke();
  c.strokeStyle = GOLD; c.lineWidth = 3 * u; c.beginPath(); c.moveTo(0, 18 * u); for (let x = 0; x < w - 1; x += lobe) c.quadraticCurveTo(x + lobe / 2, 62 * u, x + lobe, 18 * u); c.stroke();
  for (let x = 0; x < w; x += lobe) { c.fillStyle = GILT; for (let i = 0; i < 6; i++) { c.beginPath(); c.arc(x + lobe / 2 + cos(i * TAU / 6) * 5.4 * u, 20 * u + sin(i * TAU / 6) * 5.4 * u, 3.6 * u, 0, TAU); c.fill(); } c.fillStyle = '#c0341f'; c.beginPath(); c.arc(x + lobe / 2, 20 * u, 3 * u, 0, TAU); c.fill(); c.fillStyle = GOLD; c.beginPath(); c.arc(x + lobe / 2, 58 * u, 5 * u, 0, TAU); c.fill(); }
  // Halı
  c.fillStyle = '#152f63'; c.fillRect(0, floor, w, h);
  const strip = (y, t, fill) => { c.fillStyle = fill; c.fillRect(0, y, w, t); };
  strip(floor, 5 * u, GOLD); strip(floor + 5 * u, 40 * u, '#8d2430'); strip(floor + 45 * u, 4 * u, GOLD);
  for (let x = mid % (62 * u) - 62 * u; x < w + 62 * u; x += 62 * u) { c.fillStyle = GILT; c.beginPath(); c.moveTo(x, floor + 12 * u); c.lineTo(x + 13 * u, floor + 25 * u); c.lineTo(x, floor + 38 * u); c.lineTo(x - 13 * u, floor + 25 * u); c.fill(); c.fillStyle = '#1b3f86'; c.beginPath(); c.arc(x, floor + 25 * u, 5 * u, 0, TAU); c.fill(); c.strokeStyle = GILT; c.lineWidth = 2.4 * u; c.beginPath(); c.moveTo(x + 18 * u, floor + 25 * u); c.quadraticCurveTo(x + 31 * u, floor + 12 * u, x + 44 * u, floor + 25 * u); c.stroke(); }
  for (let j = 0; floor + (92 + j * 58) * u < h + 40 * u; j++) for (let x = mid - ceil(w / 2 / (96 * u)) * 96 * u + (j % 2) * 48 * u; x < w + 50 * u; x += 96 * u) { const y = floor + (92 + j * 58) * u; c.strokeStyle = '#2a509a'; c.lineWidth = 3 * u; c.beginPath(); for (let i = 0; i <= 16; i++) { const a = (i / 16) * TAU, r = (i % 2 ? 15 : 22) * u; c.lineTo(x + cos(a) * r, y + sin(a) * r * 0.72); } c.stroke(); c.fillStyle = '#2a509a'; c.beginPath(); c.ellipse(x, y, 7 * u, 5 * u, 0, 0, TAU); c.fill(); }
  if (!whole) { const g = c.createLinearGradient(0, floor - 40 * u, 0, floor); g.addColorStop(0, 'rgba(20,4,10,0)'); g.addColorStop(1, 'rgba(20,4,10,.5)'); c.fillStyle = g; c.fillRect(0, floor - 40 * u, w, 40 * u); }

  // Şamdanlar ve ışıkları; dar ekranda sığmaz
  const far = mid - max(690 * u, 660) > 60 ? max(690 * u, 660) : 0, lamps = far ? [mid - far, mid + far] : [];
  const base = whole ? h * 0.42 : h * 0.86, k = u * 1.25;
  for (const x of lamps) candle(c, x, base, k);
  const dark = c.createRadialGradient(mid, h * 0.42, h * 0.2, mid, h * 0.5, max(w * 0.62, h * 0.9)); dark.addColorStop(0, 'rgba(14,6,16,.16)'); dark.addColorStop(0.6, 'rgba(14,6,16,.42)'); dark.addColorStop(1, 'rgba(10,4,14,.84)'); c.fillStyle = dark; c.fillRect(0, 0, w, h);
  for (const x of lamps) { const y = base - 226 * k, g = c.createRadialGradient(x, y, 4, x, y, 330 * u); g.addColorStop(0, 'rgba(255,214,128,.62)'); g.addColorStop(0.18, 'rgba(255,176,84,.26)'); g.addColorStop(1, 'rgba(255,150,60,0)'); c.fillStyle = g; c.fillRect(x - 330 * u, y - 330 * u, 660 * u, 660 * u); flame(c, x, y, k); }
});

function candle(c, x, y, k) {
  c.save(); c.translate(x, y); c.scale(k, k); c.strokeStyle = INK; c.lineWidth = 3.2;
  const brass = c.createLinearGradient(-40, 0, 40, 0); brass.addColorStop(0, '#8a5f1c'); brass.addColorStop(0.4, '#f3cc62'); brass.addColorStop(1, '#8a5f1c');
  c.fillStyle = 'rgba(8,4,14,.4)'; c.beginPath(); c.ellipse(0, 4, 62, 15, 0, 0, TAU); c.fill();
  c.fillStyle = brass; c.beginPath(); c.moveTo(-50, 0); c.quadraticCurveTo(-46, -34, -15, -44); c.lineTo(-9, -92); c.quadraticCurveTo(-24, -100, -9, -109); c.lineTo(-10, -128); c.lineTo(-27, -140); c.lineTo(27, -140); c.lineTo(10, -128); c.lineTo(9, -109); c.quadraticCurveTo(24, -100, 9, -92); c.lineTo(15, -44); c.quadraticCurveTo(46, -34, 50, 0); c.quadraticCurveTo(0, 13, -50, 0); c.fill(); c.stroke();
  c.fillStyle = '#fbf0d2'; c.beginPath(); c.moveTo(-10, -141); c.lineTo(-9, -206); c.quadraticCurveTo(0, -211, 9, -206); c.lineTo(10, -141); c.closePath(); c.fill(); c.stroke();
  c.beginPath(); c.moveTo(0, -208); c.lineTo(0, -217); c.stroke();
  c.restore();
}
function flame(c, x, y, k) {
  for (const [s, color] of [[1, '#f08a2c'], [0.66, '#ffd46b'], [0.34, '#fffbe6']]) { c.fillStyle = color; c.beginPath(); c.moveTo(x, y - 26 * k * s); c.bezierCurveTo(x + 13 * k * s, y - 4 * k * s, x + 9 * k * s, y + 9 * k * s, x, y + 9 * k * s); c.bezierCurveTo(x - 9 * k * s, y + 9 * k * s, x - 13 * k * s, y - 4 * k * s, x, y - 26 * k * s); c.fill(); }
}
