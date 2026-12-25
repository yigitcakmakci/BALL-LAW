// Tarzların ortak arazi aletleri: ekran dışına uzayan dere, yollar, serpme ve kabartma.
import { H, SEAL, TENTS, W, inside, onHill } from './land.js';
import { onWipe, store } from '../vault.js';
const { PI, cos, sin, hypot, atan2, min, max, floor, ceil, sqrt, abs } = Math;

// Aynı yerde hep aynı çıkan rastgelelik: ağaçlar ve eğriler her çizimde yerinde kalsın
export const grain = (n) => { const x = sin(n * 127.1) * 43758.5453; return x - floor(x); };

const reach = (list, x, y) => { let d = 1e9; for (const c of list) for (let i = 1; i < c.length; i++) { const [px, py] = c[i - 1], dx = c[i][0] - px, dy = c[i][1] - py, k = max(0, min(1, ((x - px) * dx + (y - py) * dy) / (dx * dx + dy * dy))); d = min(d, hypot(x - px - dx * k, y - py - dy * k)); } return d; };
// Kenardan giren dere ekranın dışından gelsin; halka biçimli dere köşesiz çizilsin
const flow = (c) => {
  const [x, y] = c[0], [u, v] = c.at(-1);
  if (hypot(x - u, y - v) < 5) { const xs = c.map((p) => p[0]), ys = c.map((p) => p[1]), [a, b, l, r] = [min(...ys), max(...ys), min(...xs), max(...xs)]; return Array.from({ length: 73 }, (_, i) => { const q = (i / 72) * PI * 2; return [(l + r) / 2 + cos(q) * ((r - l) / 2), (a + b) / 2 + sin(q) * ((b - a) / 2)]; }); }
  if (y > 0 && y < H) return c;
  const out = y < 0 ? -1 : 1;
  return [...Array.from({ length: 30 }, (_, i) => { const k = 30 - i; return [x + out * sin(k * 0.21) * 32, y + out * k * 30]; }), ...c];
};
const known = new Map();
// Haritanın çizimde gereken yanları: uzayan dereler, patikalar, boş çayırlar
export function place(land) {
  if (known.has(land)) return known.get(land);
  const streams = land.courses.map(flow), way = [[TENTS[0].x - 700, 430], [TENTS[0].x - 160, 462], [TENTS[0].x + 20, 462], ...land.roads], roads = [way, way.map(([x, y]) => [W - x, H - y])];
  const wood = (x, y, k = 1) => land.woods.some((s) => ((x - s.x) / (s.rx * k)) ** 2 + ((y - s.y) / (s.ry * k)) ** 2 < 1), pool = (x, y) => land.lakes.reduce((d, s) => min(d, (hypot((x - s.x) / s.rx, (y - s.y) / s.ry) - 1) * min(s.rx, s.ry) + land.river), 1e9), toWater = (x, y) => min(reach(streams, x, y), pool(x, y)), toRoad = (x, y) => reach(roads, x, y);
  const open = (x, y, gap = 12) => !onHill(land, x, y) && !wood(x, y, 1.1) && !land.cliffs.some((c) => inside(c, x, y, 14)) && hypot(x - SEAL.x, y - SEAL.y) > SEAL.r + gap + 14 && toWater(x, y) > land.river + gap && toRoad(x, y) > 14 + gap && TENTS.every((t) => hypot(t.x - x, t.y - y) > 60);
  const q = { land, streams, roads, toWater, toRoad, open };
  known.set(land, q);
  return q;
}
export const outside = (x, y) => max(-x, x - W, -y, y - H); // savaş alanının ne kadar dışında

export function curve(c, pts) { c.beginPath(); c.moveTo(...pts[0]); for (let i = 1; i < pts.length - 1; i++) c.quadraticCurveTo(...pts[i], (pts[i][0] + pts[i + 1][0]) / 2, (pts[i][1] + pts[i + 1][1]) / 2); c.lineTo(...pts.at(-1)); }
export function* walk(pts, step) { // yol boyunca eşit aralıklı noktalar
  let left = 0, k = 0;
  for (let i = 1; i < pts.length; i++) { const [x, y] = pts[i - 1], dx = pts[i][0] - x, dy = pts[i][1] - y, l = hypot(dx, dy); while (left <= l) { yield { x: x + (dx * left) / l, y: y + (dy * left) / l, a: atan2(dy, dx), k: k++ }; left += step; } left -= l; }
}
// Kutunun içine titrek ızgarayla serper; hep aynı yere düşer
export function* scatter({ x0, y0, x1, y1 }, step, seed = 1) {
  for (let j = floor(y0 / step); j <= ceil(y1 / step); j++) for (let i = floor(x0 / step); i <= ceil(x1 / step); i++) { const r = grain(i * 7.3 + j * 131.7 + seed * 17.9), q = grain(i * 53.1 + j * 3.7 + seed * 5.3), t = grain(i * 11.9 + j * 29.3 + seed * 71.1); yield { x: (i + 0.1 + r * 0.8) * step, y: (j + 0.1 + q * 0.8) * step, r: t, q: grain(t * 997 + r) }; }
}

// Aşılmaz burç: kalın duvar, mazgallar, içinde kubbeli kule. q: { stone, shade, light, floor, line, dome }
export function bastion(c, { x, y, rx, ry }, q) {
  const tall = 34, up = y - tall * 0.5, low = y + 2, top = [rx - 3, ry - 8], arc = (cy, a, b, from, to, back) => c.ellipse(x, cy, a, b, 0, from, to, back);
  c.save(); c.lineJoin = 'round'; c.strokeStyle = q.line; c.lineWidth = 2.2;
  c.fillStyle = 'rgba(12,8,16,.32)'; c.beginPath(); arc(low + 9, rx + 7, ry + 3, 0, PI * 2); c.fill();
  const g = c.createLinearGradient(x - rx, 0, x + rx, 0); g.addColorStop(0, q.stone); g.addColorStop(0.35, q.light); g.addColorStop(1, q.shade);
  c.fillStyle = g; c.beginPath(); arc(low, rx, ry, 0, PI); arc(up, ...top, PI, PI * 2); c.closePath(); c.fill(); c.stroke();
  c.lineWidth = 1; c.globalAlpha = 0.5;
  for (let r = 1; r < 4; r++) { const v = r / 4, cy = up + (low - up) * v, a = top[0] + (rx - top[0]) * v, b = top[1] + (ry - top[1]) * v; c.beginPath(); arc(cy, a, b, 0.06, PI - 0.06); c.stroke(); for (let i = 0; i < 17; i++) { const t = ((i + (r % 2) * 0.5) / 17) * PI, px = x + cos(t) * a, py = cy + sin(t) * b; c.beginPath(); c.moveTo(px, py); c.lineTo(px, py - (tall + 8) / 8); c.stroke(); } }
  c.globalAlpha = 1; c.lineWidth = 2;
  c.fillStyle = q.light; c.beginPath(); arc(up, ...top, 0, PI * 2); c.fill(); c.stroke();
  c.fillStyle = q.floor; c.beginPath(); arc(up + 3, top[0] * 0.74, top[1] * 0.7, 0, PI * 2); c.fill(); c.stroke();
  const teeth = Array.from({ length: 26 }, (_, i) => (i / 26) * PI * 2).map((t) => [x + cos(t) * (top[0] - 4), up + sin(t) * (top[1] - 3)]).sort((a, b) => a[1] - b[1]);
  const tooth = ([px, py]) => { c.fillStyle = q.stone; c.beginPath(); c.rect(px - 5.5, py - 12, 11, 13); c.fill(); c.stroke(); c.fillStyle = q.light; c.fillRect(px - 4.5, py - 11, 9, 3); };
  for (const t of teeth) if (t[1] < up + 8) tooth(t);
  c.save(); c.translate(x, up + 10); c.scale(1.45, 1.45); c.translate(-x, -up - 8);
  c.fillStyle = g; c.beginPath(); c.rect(x - 20, up - 30, 40, 38); c.fill(); c.stroke(); // kule
  c.fillStyle = q.stone; for (const k of [-15, -5, 5, 15]) { c.beginPath(); c.rect(x + k - 3, up - 34, 6, 6); c.fill(); c.stroke(); }
  c.fillStyle = q.line; c.beginPath(); c.arc(x, up - 8, 5, PI, 0); c.rect(x - 5, up - 8, 10, 12); c.fill();
  c.fillStyle = q.dome; c.beginPath(); c.moveTo(x - 24, up - 30); c.quadraticCurveTo(x - 20, up - 56, x, up - 62); c.quadraticCurveTo(x + 20, up - 56, x + 24, up - 30); c.closePath(); c.fill(); c.stroke();
  c.beginPath(); c.moveTo(x, up - 62); c.lineTo(x, up - 78); c.stroke(); c.fillStyle = '#ffd36a'; c.beginPath(); c.moveTo(x, up - 78); c.lineTo(x + 17, up - 73); c.lineTo(x, up - 67); c.closePath(); c.fill(); c.stroke();
  c.restore();
  for (const t of teeth) if (t[1] >= up + 8) tooth(t);
  c.restore();
}

// Harita seçerken görünen küçük çizim
const SKETCH = { '': ['#b4d27c', '#4f9a4e'], guz: ['#e3c877', '#c9672c'], kis: ['#eaf1f6', '#4f8583'], kale: ['#9d977c', '#5e6b45'], col: ['#eec987', '#8d8a3c'], orman: ['#6f8f52', '#2b4a2c'], gece: ['#7c6b47', '#38452a'] };
const drawn = new Map();
onWipe(() => drawn.clear());
export function sketch(land) {
  if (!drawn.has(land.id)) {
    const q = store(192, 108), c = q.getContext('2d'), k = 192 / W, [ground, leaf] = SKETCH[land.sight ? 'gece' : land.tint], blob = (s, fill, z = 1) => { c.fillStyle = fill; c.beginPath(); c.ellipse(s.x, s.y, s.rx * z, s.ry * z, 0, 0, PI * 2); c.fill(); };
    c.scale(k, k); c.fillStyle = ground; c.fillRect(0, 0, W, H);
    for (const s of land.hills) { blob(s, '#a8642f'); blob({ ...s, y: s.y - 10 }, '#d99a55', 0.82); }
    const water = land.frozen ? '#9fcbe4' : '#1d4a9a';
    c.lineCap = c.lineJoin = 'round'; c.strokeStyle = water; c.lineWidth = land.river * 2 + 8; for (const s of land.courses) { curve(c, s); c.stroke(); } for (const s of land.lakes) blob(s, water);
    for (const s of land.woods) for (const p of scatter({ x0: s.x - s.rx, y0: s.y - s.ry, x1: s.x + s.rx, y1: s.y + s.ry }, 52, s.x)) if (((p.x - s.x) / s.rx) ** 2 + ((p.y - s.y) / s.ry) ** 2 < 1) blob({ x: p.x, y: p.y, rx: 34, ry: 34 }, leaf);
    for (const s of land.cliffs) { blob(s, s.wall ? '#5b564c' : '#54475a'); if (s.wall) blob(s, '#b8b29c', 0.78); else { c.fillStyle = '#efe6e0'; c.beginPath(); c.moveTo(s.x, s.y - s.ry * 0.8); c.lineTo(s.x + s.rx * 0.5, s.y + s.ry * 0.4); c.lineTo(s.x - s.rx * 0.5, s.y + s.ry * 0.4); c.fill(); } }
    for (const b of land.bridges) { c.save(); c.translate(b.x, b.y); c.rotate(b.a); c.fillStyle = '#f0dcae'; c.fillRect(-b.len / 2, -b.w / 2, b.len, b.w); c.restore(); }
    blob({ ...SEAL, rx: 78, ry: 78 }, '#241c2b'); blob({ ...SEAL, rx: 64, ry: 64 }, '#ffcf4a');
    if (land.sight) { c.fillStyle = 'rgba(12,8,30,.45)'; c.fillRect(0, 0, W, H); }
    drawn.set(land.id, q);
  }
  const out = Object.assign(document.createElement('canvas'), { width: 192, height: 108 });
  out.getContext('2d').drawImage(drawn.get(land.id), 0, 0);
  return out;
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

// shade(o): o.d suya, o.r yola uzaklık; o.h yükseklik; o.hill tepe, o.wood orman, o.rock dağ, o.out dışarısı; o.nx/ny eğim; o.n/m gürültü. o.R/G/B'yi doldurur
// Uzun sürer; satır satır ilerler ki oyun bu sırada akabilsin. Sonucu: zeminin resmi
export function* raise(view, shade, { rough = 7, bank = 9, tall = 40, swell = (k) => ease(k * 1.7) } = {}) {
  const { land } = view, { toWater, toRoad } = place(land), z = min(1, sqrt(1.9e6 / (view.w * view.h))), w = round2(view.w * z), h = round2(view.h * z), k = view.s * z, ox = view.ox * z, oy = view.oy * z;
  const { x0, y0, x1, y1 } = view.box, G = 6, gw = ceil((x1 - x0) / G) + 2, gh = ceil((y1 - y0) / G) + 2, F = 6, coarse = new Float32Array(gw * gh * F);
  for (let j = 0; j < gh; j++, yield) for (let i = 0; i < gw; i++) {
    const x = x0 + i * G, y = y0 + j * G, o = (j * gw + i) * F;
    let hill = 0, trees = 0, rock = 0;
    for (const s of land.hills) hill = max(hill, 1 - ((x - s.x) / (s.rx * 1.12)) ** 2 - ((y - s.y) / (s.ry * 1.12)) ** 2);
    for (const s of land.cliffs) if (!s.wall) rock = max(rock, 1.06 - ((x - s.x) / s.rx) ** 2 - ((y - s.y) / s.ry) ** 2);
    for (const s of land.woods) trees = max(trees, 1.25 - ((x - s.x) / s.rx) ** 2 - ((y - s.y) / s.ry) ** 2);
    coarse[o] = toWater(x, y) + rock * 160; // dere dağın altından çıkar
    coarse[o + 5] = rock; coarse[o + 1] = toRoad(x, y); coarse[o + 2] = max(0, hill); coarse[o + 3] = max(0, trees); coarse[o + 4] = max(0, outside(x, y));
  }
  const high = new Float32Array(w * h), f = new Float32Array(F), river = land.river || 1;
  const read = (x, y) => { const gx = (x - x0) / G, gy = (y - y0) / G, i = min(gw - 2, max(0, floor(gx))), j = min(gh - 2, max(0, floor(gy))), u = gx - i, v = gy - j, a = (1 - u) * (1 - v), b = u * (1 - v), c = (1 - u) * v, d = u * v, p = (j * gw + i) * F, q = p + gw * F; for (let n = 0; n < F; n++) f[n] = coarse[p + n] * a + coarse[p + F + n] * b + coarse[q + n] * c + coarse[q + F + n] * d; };
  for (let py = 0, o = 0; py < h; py++, yield) for (let px = 0; px < w; px++, o++) {
    const x = (px - ox) / k, y = (py - oy) / k; read(x, y);
    const n = noise(x * 0.16 + 40, y * 0.16), wide = noise(x * 0.045, y * 0.045 + 90), shore = ease((f[0] - river + 2) / 16);
    high[o] = shore * (bank + swell(f[2]) * tall + (n - 0.5) * rough + (wide - 0.5) * rough * 1.6 + (f[5] > 0 ? ease(f[5] * 2.2) * 34 + f[5] * (46 + n * 70) : 0) + ease(f[4] / 260) * (14 + wide * 60) * ease((f[0] - 40) / 90));
  }
  const img = new ImageData(w, h), D = img.data, o = { d: 0, r: 0, hill: 0, wood: 0, out: 0, rock: 0, x: 0, y: 0, h: 0, nx: 0, ny: 0, n: 0, m: 0, R: 0, G: 0, B: 0 };
  for (let py = 0, i = 0; py < h; py++, yield) for (let px = 0; px < w; px++, i++) {
    const x = (px - ox) / k, y = (py - oy) / k; read(x, y);
    o.x = x; o.y = y; o.d = f[0]; o.r = f[1]; o.hill = f[2]; o.wood = f[3]; o.out = f[4]; o.rock = f[5]; o.h = high[i];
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
