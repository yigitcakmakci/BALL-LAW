// Tarzların ortak arazi aletleri: ekran dışına uzayan dere, yollar, serpme ve kabartma.
import { FIELD, H, SEAL, TENTS, W, onHill } from './land.js';
import { grain } from './view.js';
const { PI, cos, sin, hypot, atan2, min, max, floor, ceil, sqrt, abs } = Math;

// Dere haritanın kenarında bitmesin, ekranın dışına aksın
const bend = (y) => 34 * sin(((y - 450) / 450) * PI), far = Array.from({ length: 30 }, (_, i) => { const y = -930 + i * 30; return [800 + bend(y), y]; });
const loop = Array.from({ length: 73 }, (_, i) => { const a = (i / 72) * PI * 2; return [SEAL.x + cos(a) * 171, SEAL.y + sin(a) * 213]; }); // kurallardaki köşeli halkanın yuvarlağı
export const STREAMS = [[...far, ...FIELD.courses[0]], loop, [...far.map(([x, y]) => [W - x, H - y]), ...FIELD.courses[2]]];
// Çadırdan köprüye, köprüden mühre giden patika
const way = [[TENTS[0].x - 700, 430], [TENTS[0].x - 160, 462], [TENTS[0].x + 20, 462], [210, 474], [360, 452], [480, 438], [582, 450], [674, 450], [730, 450]];
export const ROADS = [way, way.map(([x, y]) => [W - x, H - y])];

const reach = (list, x, y) => { let d = 1e9; for (const c of list) for (let i = 1; i < c.length; i++) { const [px, py] = c[i - 1], dx = c[i][0] - px, dy = c[i][1] - py, k = max(0, min(1, ((x - px) * dx + (y - py) * dy) / (dx * dx + dy * dy))); d = min(d, hypot(x - px - dx * k, y - py - dy * k)); } return d; };
export const toWater = (x, y) => reach(STREAMS, x, y);
export const toRoad = (x, y) => reach(ROADS, x, y);
export const outside = (x, y) => max(-x, x - W, -y, y - H); // savaş alanının ne kadar dışında
const wood = (x, y, k = 1) => FIELD.woods.some((s) => ((x - s.x) / (s.rx * k)) ** 2 + ((y - s.y) / (s.ry * k)) ** 2 < 1);
// Savaş alanında süs konabilecek boş çayır
export const open = (x, y, gap = 12) => !onHill(FIELD, x, y) && !wood(x, y, 1.1) && hypot(x - SEAL.x, y - SEAL.y) > SEAL.r + gap + 14 && toWater(x, y) > FIELD.river + gap && toRoad(x, y) > 14 + gap && TENTS.every((t) => hypot(t.x - x, t.y - y) > 60);

export function curve(c, pts) { c.beginPath(); c.moveTo(...pts[0]); for (let i = 1; i < pts.length - 1; i++) c.quadraticCurveTo(...pts[i], (pts[i][0] + pts[i + 1][0]) / 2, (pts[i][1] + pts[i + 1][1]) / 2); c.lineTo(...pts.at(-1)); }
export function* walk(pts, step) { // yol boyunca eşit aralıklı noktalar
  let left = 0, k = 0;
  for (let i = 1; i < pts.length; i++) { const [x, y] = pts[i - 1], dx = pts[i][0] - x, dy = pts[i][1] - y, l = hypot(dx, dy); while (left <= l) { yield { x: x + (dx * left) / l, y: y + (dy * left) / l, a: atan2(dy, dx), k: k++ }; left += step; } left -= l; }
}
// Kutunun içine titrek ızgarayla serper; hep aynı yere düşer
export function* scatter({ x0, y0, x1, y1 }, step, seed = 1) {
  for (let j = floor(y0 / step); j <= ceil(y1 / step); j++) for (let i = floor(x0 / step); i <= ceil(x1 / step); i++) { const r = grain(i * 7.3 + j * 131.7 + seed * 17.9), q = grain(i * 53.1 + j * 3.7 + seed * 5.3), t = grain(i * 11.9 + j * 29.3 + seed * 71.1); yield { x: (i + 0.1 + r * 0.8) * step, y: (j + 0.1 + q * 0.8) * step, r: t, q: grain(t * 997 + r) }; }
}

// --- kabartma: yüksekliği ve ışığı nokta nokta hesaplanan zemin ----------------------------

const N = 256, WAVES = (() => { // kenarları birleşen gürültü
  const out = new Float32Array(N * N);
  for (const [cells, gain] of [[8, 0.5], [16, 0.27], [32, 0.15], [64, 0.08]]) {
    const v = (i, j) => grain((i % cells) * 3.17 + (j % cells) * 57.31 + cells), size = N / cells;
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const fx = x / size, fy = y / size, i = floor(fx), j = floor(fy), u = fx - i, w = fy - j, a = u * u * (3 - 2 * u), b = w * w * (3 - 2 * w); out[y * N + x] += gain * ((v(i, j) * (1 - a) + v(i + 1, j) * a) * (1 - b) + (v(i, j + 1) * (1 - a) + v(i + 1, j + 1) * a) * b); }
  }
  return out;
})();
const noise = (x, y) => { const i = floor(x), j = floor(y), u = x - i, w = y - j, a = (j & 255) * N, b = ((j + 1) & 255) * N, p = i & 255, q = (i + 1) & 255; return (WAVES[a + p] * (1 - u) + WAVES[a + q] * u) * (1 - w) + (WAVES[b + p] * (1 - u) + WAVES[b + q] * u) * w; };
const ease = (k) => (k <= 0 ? 0 : k >= 1 ? 1 : k * k * (3 - 2 * k));

// shade(o): o.d suya, o.r yola uzaklık; o.h yükseklik; o.hill tepe, o.wood orman, o.out dışarısı; o.nx/ny eğim; o.n/m gürültü. o.R/G/B'yi doldurur
export function relief(view, shade, { rough = 7, bank = 9, tall = 40, swell = (k) => ease(k * 1.7) } = {}) {
  const full = view.canvas, z = min(1, sqrt(1.9e6 / (full.width * full.height))), w = round2(full.width * z), h = round2(full.height * z), k = view.s * z, ox = view.ox * z, oy = view.oy * z;
  const { x0, y0, x1, y1 } = view.box, G = 6, gw = ceil((x1 - x0) / G) + 2, gh = ceil((y1 - y0) / G) + 2, coarse = new Float32Array(gw * gh * 5);
  for (let j = 0; j < gh; j++) for (let i = 0; i < gw; i++) {
    const x = x0 + i * G, y = y0 + j * G, o = (j * gw + i) * 5;
    let hill = 0, trees = 0;
    for (const s of FIELD.hills) hill = max(hill, 1 - ((x - s.x) / (s.rx * 1.12)) ** 2 - ((y - s.y) / (s.ry * 1.12)) ** 2);
    for (const s of FIELD.woods) trees = max(trees, 1.25 - ((x - s.x) / s.rx) ** 2 - ((y - s.y) / s.ry) ** 2);
    coarse[o] = toWater(x, y); coarse[o + 1] = toRoad(x, y); coarse[o + 2] = max(0, hill); coarse[o + 3] = max(0, trees); coarse[o + 4] = max(0, outside(x, y));
  }
  const high = new Float32Array(w * h), f = new Float32Array(5), river = FIELD.river;
  const read = (x, y) => { const gx = (x - x0) / G, gy = (y - y0) / G, i = min(gw - 2, max(0, floor(gx))), j = min(gh - 2, max(0, floor(gy))), u = gx - i, v = gy - j, a = (1 - u) * (1 - v), b = u * (1 - v), c = (1 - u) * v, d = u * v, p = (j * gw + i) * 5, q = p + gw * 5; for (let n = 0; n < 5; n++) f[n] = coarse[p + n] * a + coarse[p + 5 + n] * b + coarse[q + n] * c + coarse[q + 5 + n] * d; };
  for (let py = 0, o = 0; py < h; py++) for (let px = 0; px < w; px++, o++) {
    const x = (px - ox) / k, y = (py - oy) / k; read(x, y);
    const n = noise(x * 0.16 + 40, y * 0.16), wide = noise(x * 0.045, y * 0.045 + 90), shore = ease((f[0] - river + 2) / 16);
    high[o] = shore * (bank + swell(f[2]) * tall + (n - 0.5) * rough + (wide - 0.5) * rough * 1.6 + ease(f[4] / 260) * (14 + wide * 60) * ease((f[0] - 40) / 90));
  }
  const img = new ImageData(w, h), D = img.data, o = { d: 0, r: 0, hill: 0, wood: 0, out: 0, x: 0, y: 0, h: 0, nx: 0, ny: 0, n: 0, m: 0, R: 0, G: 0, B: 0 };
  for (let py = 0, i = 0; py < h; py++) for (let px = 0; px < w; px++, i++) {
    const x = (px - ox) / k, y = (py - oy) / k; read(x, y);
    o.x = x; o.y = y; o.d = f[0]; o.r = f[1]; o.hill = f[2]; o.wood = f[3]; o.out = f[4]; o.h = high[i];
    o.nx = (high[px ? i - 1 : i] - high[px < w - 1 ? i + 1 : i]) * k * 0.5; o.ny = (high[py ? i - w : i] - high[py < h - 1 ? i + w : i]) * k * 0.5;
    o.n = noise(x * 0.31, y * 0.31 + 17); o.m = noise(x * 1.3 + 9, y * 1.3);
    shade(o);
    const q = i * 4; D[q] = o.R; D[q + 1] = o.G; D[q + 2] = o.B; D[q + 3] = 255;
  }
  const out = Object.assign(document.createElement('canvas'), { width: w, height: h });
  out.getContext('2d').putImageData(img, 0, 0);
  return out;
}
const round2 = (v) => max(2, Math.round(v));
export const mixer = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
export { ease, abs };
