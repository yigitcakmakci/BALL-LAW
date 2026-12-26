// Araçların, eşyanın ve durakların üç boyutlu biçimi; hepsi burada kodla kurulur. Araç +x yönüne bakar, z yukarıdır.
import { ROUTE } from './atlas.js';
const { abs, sin, cos, PI, hypot } = Math;
export const hexed = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
const FLAT = 0, PAINT = 1, SHINE = 2, BRAKE = 3, GLASS = 4, INNER = 5, TEXT = 6;

// Köşe: yer 3, yön 3, renk+malzeme 4, doku 2
export class Shape {
  constructor(at = [0, 0, 20]) { this.d = []; this.mid = at; }
  face(p, col, mat = FLAT, uv = null, out = this.mid) {
    const [a, b, c] = p, u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]]; let n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; const l = hypot(...n) || 1, m = [0, 1, 2].map((k) => p.reduce((q, w) => q + w[k], 0) / p.length - out[k]);
    const s = n[0] * m[0] + n[1] * m[1] + n[2] * m[2] < 0 ? -1 / l : 1 / l; n = n.map((q) => q * s); const rgb = typeof col === 'string' ? hexed(col) : col;
    for (let i = 1; i < p.length - 1; i++) for (const k of [0, i, i + 1]) this.d.push(...p[k], ...n, ...rgb, mat, ...(uv?.[k] ?? [0, 0]));
    return this;
  }
  // Kutu; k: üst yüzün daralması
  box(x0, x1, y0, y1, z0, z1, col, mat = FLAT, { kx = 0, ky = 0, floor = false, top = true } = {}) {
    const a = [[x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0]], b = [[x0 + kx, y0 + ky, z1], [x1 - kx, y0 + ky, z1], [x1 - kx, y1 - ky, z1], [x0 + kx, y1 - ky, z1]], o = [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2];
    for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; this.face([a[i], a[j], b[j], b[i]], col, mat, null, o); }
    if (top) this.face(b, col, mat, null, o); if (floor) this.face(a, col, mat, null, o); return this;
  }
  // Yandan görünüşü verilen gövde: list [x, z, yarı genişlik]. skip: çizilmeyen kenarlar
  hull(list, col, mat = PAINT, { skip = [], sides = true } = {}) {
    const n = list.length, m = [list.reduce((a, p) => a + p[0], 0) / n, 0, list.reduce((a, p) => a + p[1], 0) / n];
    for (let i = 0; i < n; i++) { if (skip.includes(i)) continue; const p = list[i], q = list[(i + 1) % n]; this.face([[p[0], -p[2], p[1]], [q[0], -q[2], q[1]], [q[0], q[2], q[1]], [p[0], p[2], p[1]]], col, mat, null, m); }
    if (sides) for (const s of [-1, 1]) { const c = [m[0], s * list.reduce((a, p) => a + p[2], 0) / n, m[2]]; for (let i = 0; i < n; i++) { const p = list[i], q = list[(i + 1) % n]; this.face([c, [p[0], s * p[2], p[1]], [q[0], s * q[2], q[1]]], col, mat, null, m); } }
    return this;
  }
  wheel(x, y, r = 9, w = 7) {
    const pts = Array.from({ length: 10 }, (_, i) => [cos((i / 10) * PI * 2) * r, sin((i / 10) * PI * 2) * r]), s = y > 0 ? 1 : -1, o = [x, y, r];
    pts.forEach((p, i) => { const q = pts[(i + 1) % 10]; this.face([[x + p[0], y - w / 2, r + p[1]], [x + q[0], y - w / 2, r + q[1]], [x + q[0], y + w / 2, r + q[1]], [x + p[0], y + w / 2, r + p[1]]], '#16161e', FLAT, null, o); });
    this.face(pts.map((p) => [x + p[0], y + (s * w) / 2, r + p[1]]), '#1c1c26', FLAT, null, o); return this.face(pts.map((p) => [x + p[0] * 0.5, y + s * (w / 2 + 0.3), r + p[1] * 0.5]), '#aab0c4', FLAT, null, o);
  }
  // Yan camlar, şeritler, farlar: yüzeyin hafif dışında dörtgen
  side(x0, x1, z0, z1, y, col, mat = FLAT, y1 = y) { for (const s of [-1, 1]) this.face([[x0, s * y, z0], [x1, s * y, z0], [x1, s * y1, z1], [x0, s * y1, z1]], col, mat, null, [(x0 + x1) / 2, 0, z0]); return this; }
  end(x, y0, y1, z0, z1, col, mat = FLAT, uv = null, xt = x) { return this.face([[x, y0, z0], [x, y1, z0], [xt, y1, z1], [xt, y0, z1]], col, mat, uv, [0, (y0 + y1) / 2, z0]); }
  text(x, y0, y1, z0, z1, t, col) { const back = x < 0; const [l, r] = back ? [t.u0, t.u1] : [t.u1, t.u0]; return this.end(x, y0, y1, z0, z1, col, TEXT, [[l, t.v1], [r, t.v1], [r, t.v0], [l, t.v0]]); }
}
const DARK = '#12131c', PANE = '#1a2236';

// Dolmuş: camlı tavanından yolcuları görünür. Boyası oyuncunun rengi
export const SEAT = [[20, -9.5], [4, 10], [4, -10], [-14, 10], [-14, -10], [-31, 10], [-31, -10]]; // ilki şoför
export function dolmus(text, saying) {
  const s = new Shape([0, 0, 22]), glass = new Shape([0, 0, 22]), W = 21.5;
  s.hull([[-44, 7, 20], [-46, 13, W], [-46, 27, W], [37, 27, W], [44, 22, W - 1.5], [46.5, 13, W - 1.5], [45, 7, 19]], '#ffffff', PAINT, { skip: [2] });
  s.face([[-44, -20, 15], [36, -20, 15], [36, 20, 15], [-44, 20, 15]], '#5a4632', INNER, null, [0, 0, 0]);
  s.side(-45.6, 40, 19.5, 23.5, W + 0.25, '#f6efdc'); s.side(-45.6, 42, 16.8, 18.4, W + 0.25, '#f2c230'); s.side(-44, 45, 7, 9.4, W - 0.6, DARK);
  for (const [x, , , ] of SEAT.slice(1)) s.box(x - 9, x - 6, -19, 19, 15, 26, '#7d3b46', INNER);
  for (const x of [-44.5, -24, -5, 14]) for (const y of [-1, 1]) s.box(x - 1.4, x + 1.4, y * 20 - 1.2, y * 20 + 1.2, 27, 45, '#f6efdc');
  for (const y of [-1, 1]) s.face([[37, y * 20.6, 27], [39.5, y * 20.6, 27], [30, y * 19.4, 45], [27.5, y * 19.4, 45]], '#f6efdc');
  s.box(-46, -38, -20.5, 20.5, 44, 47.5, '#ffffff', PAINT); s.box(23, 31, -19.8, 19.8, 44, 47.5, '#ffffff', PAINT); for (const y of [-1, 1]) s.box(-38, 23, y * 19.2 - 1.8, y * 19.2 + 1.8, 44, 47.5, '#ffffff', PAINT);
  s.box(-8, -5, -18, 18, 44.6, 46.8, '#f6efdc');
  s.box(23.5, 29.5, -15, 15, 47.5, 56, '#2a2014'); const r = text.get(ROUTE); s.text(29.8, -14, 14, 48.4, 55.4, r, '#ffd23c'); s.end(23.3, -14, 14, 48.4, 55.4, '#ffb02e', TEXT, [[r.u0, r.v1], [r.u1, r.v1], [r.u1, r.v0], [r.u0, r.v0]]);
  for (const y of [-14, 14]) { s.end(46.7, y - 4.2, y + 4.2, 14, 20.5, '#fff3cf', SHINE, null, 45.6); s.end(-46.3, y - 3.4 + Math.sign(y) * 3, y + 3.4 + Math.sign(y) * 3, 15, 24, '#ff2a2a', BRAKE); }
  s.end(-46.2, -10, 10, 19.5, 26, '#191720'); s.text(-46.6, -10.5, 10.5, 19.4, 26.2, text.get(saying), '#ffd23c'); s.end(46.8, -8, 8, 9, 13, '#c9cede');
  s.box(-47.5, -45, -20, 20, 8, 12, '#c9cede'); s.box(45, 48.5, -19, 19, 7.5, 11.5, '#c9cede');
  for (const y of [-1, 1]) { s.box(33, 35, y * 25 - 2.5, y * 25 + 2.5, 28, 35, DARK); for (const x of [-28, 28]) s.wheel(x, y * 18.5); }
  for (const y of [-4, 4]) s.box(31, 38, y - 1.2, y + 1.2, 47, 49.4, '#ffd98a', FLAT); // havalı korna
  glass.face([[38.5, -20.5, 27.3], [38.5, 20.5, 27.3], [29.5, 19.3, 45], [29.5, -19.3, 45]], '#ffffff', GLASS); glass.face([[-38, -17.5, 47], [23, -17.5, 47], [23, 17.5, 47], [-38, 17.5, 47]], '#ffffff', GLASS);
  for (const y of [-1, 1]) glass.face([[-44, y * 21, 27], [36, y * 21, 27], [28, y * 19.6, 45], [-44, y * 19.6, 45]], '#ffffff', GLASS);
  return { body: s.d, glass: glass.d };
}
export function sedan(text, taxi) {
  const s = new Shape([0, 0, 18]), W = 17.6;
  s.hull([[-36, 6, 16], [-38, 12, W], [-37, 20, W - 0.6], [-22, 22.5, W - 0.8], [16, 22.5, W - 0.8], [34, 19, W - 1.4], [38, 13, W - 1], [36.5, 6, 16]], '#ffffff', PAINT);
  s.hull([[-26, 22, 15.6], [-17, 33, 12.6], [5, 33.4, 12.6], [18, 22, 15.6]], PANE, FLAT); s.box(-16, 4.5, -12.4, 12.4, 33, 34.4, '#ffffff', PAINT);
  for (const y of [-1, 1]) s.face([[-7, y * 15.9, 22], [-4.6, y * 15.9, 22], [-4.6, y * 12.9, 33.2], [-7, y * 12.9, 33.2]], '#ffffff', PAINT);
  for (const y of [-12, 12]) { s.end(38.2, y - 3.6, y + 3.6, 12, 17, '#fff0c8', SHINE, null, 37); s.end(-38.4, y - 4, y + 4, 13, 18, '#ff2a2a', BRAKE, null, -37.8); }
  s.side(-36, 36, 6, 8, W - 1, DARK);
  if (taxi) { for (let i = 0; i < 12; i++) s.side(-33 + i * 5.5, -30.2 + i * 5.5, i % 2 ? 14.6 : 12, i % 2 ? 17.2 : 14.6, W + 0.2, DARK); s.box(-9, -3, -8, 8, 34.4, 40.4, '#3a2a10'); const t = text.get('TAKSİ'); s.end(-9.3, -8, 8, 34.6, 40.4, '#ffd23c', TEXT, [[t.u0, t.v1], [t.u1, t.v1], [t.u1, t.v0], [t.u0, t.v0]]); s.text(-2.6 + 0.1, -8, 8, 34.6, 40.4, { ...t, u0: t.u1, u1: t.u0 }, '#ffd23c'); }
  else s.end(-38.6, -7, 7, 9, 12.4, '#e9ebf2');
  for (const x of [-23, 23]) for (const y of [-1, 1]) s.wheel(x, y * 15, 7.6, 6); return s.d;
}
export function truck(text) {
  const s = new Shape([0, 0, 24]), W = 20;
  s.hull([[20, 8, W - 1], [20, 44, W - 2], [38, 44, W - 2], [49, 29, W - 1], [52, 16, W - 1], [51, 8, W - 1]], '#ffffff', PAINT); s.face([[49.4, -17, 29.5], [49.4, 17, 29.5], [39, 16.5, 42.5], [39, -16.5, 42.5]], PANE); s.side(26, 41, 29, 41, W - 0.6, PANE, FLAT, W - 1.6);
  s.box(-52, 18, -W, W, 10, 16, '#2c2e3c'); for (const y of [-1, 1]) s.box(-52, 18, y * W - 1.4, y * W + 1.4, 16, 31, '#8a5a34'); s.box(-53, -50, -W, W, 14, 31, '#8a5a34'); s.box(15, 18, -W, W, 16, 33, '#8a5a34');
  for (const [x, y, r] of [[-40, -9, 10], [-40, 9, 10], [-22, -8, 11], [-22, 11, 9], [-4, 8, 11], [-5, -10, 9], [-31, 0, 9], [-13, 0, 10]]) for (const [a, col] of [[0, '#2f7d3b'], [0.5, '#4fae4d']]) s.box(x - r * (1 - a * 0.5), x + r * (1 - a * 0.5), y - r * (1 - a * 0.5), y + r * (1 - a * 0.5), 16 + r * a, 16 + r * (1 + a), col, FLAT, { kx: 3, ky: 3 });
  s.end(-53.3, -17, 17, 18, 28.5, '#1a1720'); s.text(-53.6, -17, 17, 18.4, 28, text.get('KARPUZCU'), '#ffd23c');
  for (const y of [-14, 14]) { s.end(52.2, y - 4, y + 4, 14, 20, '#fff0c8', SHINE); s.end(-53.6, y - 4, y + 4, 11, 15, '#ff2a2a', BRAKE); }
  for (const x of [-32, 34]) for (const y of [-1, 1]) s.wheel(x, y * 17, 9.6, 7); return s.d;
}
export function coach(text) {
  const s = new Shape([0, 0, 28]), W = 24;
  s.hull([[-86, 8, W], [-88, 30, W], [-86, 55, W - 1.5], [82, 55, W - 1.5], [87, 38, W], [88, 8, W]], '#ffffff', PAINT);
  for (let i = 0; i < 7; i++) s.side(-80 + i * 22.5, -61 + i * 22.5, 29, 47, W + 0.2, i % 3 === 1 ? '#ffd9a0' : '#ffe9c4', SHINE, W - 1); s.side(-88, 88, 14, 18, W + 0.3, '#f6efdc'); s.end(88.2, -20, 20, 26, 48, PANE, FLAT, null, 86);
  s.end(-88.4, -18, 18, 32, 46, '#ffdca0', SHINE, null, -87.6); s.end(-88.6, -20, 20, 47.5, 54.5, '#14121a'); s.text(-88.9, -16, 16, 47.4, 54.6, text.get('118 SAHİL'), '#ff9a2e'); s.box(-50, -20, -14, 14, 55, 60, '#c9cede'); s.box(20, 46, -12, 12, 55, 59, '#c9cede');
  for (const y of [-18, 18]) { s.end(88.6, y - 4, y + 4, 13, 19, '#fff0c8', SHINE); s.end(-88.6, y - 4, y + 4, 12, 24, '#ff2a2a', BRAKE); }
  for (const x of [-52, 54]) for (const y of [-1, 1]) s.wheel(x, y * 21, 10, 7); return s.d;
}
// Tren: yerel eksende +x gidiş yönü, başı 0'da
export function train(len) {
  const s = new Shape([-len / 2, 0, 40]), W = 34, n = 5, w = len / n;
  for (let k = 0; k < n; k++) { const x0 = -(k + 1) * w + 8, x1 = -k * w - 4, m = [(x0 + x1) / 2, 0, 40]; s.box(x0, x1, -W, W, 14, 74, k ? '#274b78' : '#b5343c', FLAT, { ky: 6 }); s.box(x0 + 8, x1 - 8, -26, 26, 74, 80, '#b9c2d4'); for (const y of [-1, 1]) { s.face([[x0, y * (W + 0.3), 24], [x1, y * (W + 0.3), 24], [x1, y * (W + 0.1), 30], [x0, y * (W + 0.1), 30]], '#f6efdc', FLAT, null, m); if (k) for (let i = 0; i < 6; i++) { const a = x0 + 14 + (i * (x1 - x0 - 24)) / 6; s.face([[a, y * (W - 1.2), 40], [a + 24, y * (W - 1.2), 40], [a + 24, y * (W - 3), 60], [a, y * (W - 3), 60]], '#ffe2a6', SHINE, null, m); } } }
  s.end(-3.6, -22, 22, 44, 64, '#ffe2a6', SHINE); for (const y of [-20, 20]) s.end(-3.4, y - 6, y + 6, 24, 34, '#fffbe6', SHINE); return s.d;
}
// Devrilen eşya
export const PROPS = {
  kutu: (s) => s.box(-10, 10, -10, 10, 0, 26, '#2f7d5a').box(-11.5, 11.5, -11.5, 11.5, 26, 30, '#215c42'),
  sandalye: (s, t) => { const c = ['#e8433f', '#f2c230', '#3b9bd9', '#f6efdc', '#e06aa8'][t]; s.box(-8, 8, -8, 8, 11, 13.5, c).box(-9, -6.5, -8, 8, 13, 28, c); for (const x of [-6, 6]) for (const y of [-6, 6]) s.box(x - 1.2, x + 1.2, y - 1.2, y + 1.2, 0, 11, c); },
  masa: (s) => { s.box(-16, 16, -16, 16, 18, 21, '#f6efdc').box(-16.4, 16.4, -5, 5, 21, 21.4, '#d23c36').box(-2.5, 2.5, -2.5, 2.5, 0, 18, '#59606e'); for (const [x, y] of [[-8, -9], [8, 9]]) s.box(x - 2.4, x + 2.4, y - 2.4, y + 2.4, 21, 27, '#c4521e', SHINE); },
  kasa: (s, t) => { s.box(-14, 14, -11, 11, 0, 13, '#a9713c'); for (const x of [-8, 0, 8]) for (const y of [-5, 5]) s.box(x - 3.6, x + 3.6, y - 3.6, y + 3.6, 12, 18, ['#f0861e', '#e3402f', '#8ec63f', '#f2c230', '#b6458f'][t], FLAT, { kx: 1.4, ky: 1.4 }); },
  tezgah: (s, t) => { const c = ['#e3402f', '#2f8fd0', '#1f9640', '#f07d00', '#8a35d1'][t]; s.box(-26, 26, -18, 18, 0, 16, '#8a5a34'); for (const [x, k] of [[-17, '#f0861e'], [0, '#e3402f'], [17, '#8ec63f']]) s.box(x - 7, x + 7, -14, 14, 16, 20, k); for (const x of [-25, 25]) for (const y of [-17, 17]) s.box(x - 1.2, x + 1.2, y - 1.2, y + 1.2, 16, 52, '#d8dbe6'); for (let i = 0; i < 6; i++) s.box(-30 + i * 10, -20 + i * 10, -23, 23, 52, 56, i % 2 ? '#fdf6e6' : c); s.box(-2.5, 2.5, -2.5, 2.5, 46, 50, '#ffe2a6', SHINE); },
  karpuz: (s) => { for (const [x, y, z] of [[-13, -7, 0], [0, -8, 0], [13, -6, 0], [-7, 7, 0], [8, 7, 0], [-6, 0, 12], [7, -1, 12]]) for (const [a, c] of [[0, '#2f7d3b'], [6, '#4fae4d']]) s.box(x - 7, x + 7, y - 7, y + 7, z + a, z + a + 6.5, c, FLAT, a ? { kx: 2.6, ky: 2.6 } : {}); },
  koni: (s) => s.box(-8, 8, -8, 8, 0, 2.5, '#26262f').box(-5.5, 5.5, -5.5, 5.5, 2.5, 13, '#ff6a1e', FLAT, { kx: 2, ky: 2 }).box(-3.5, 3.5, -3.5, 3.5, 13, 17, '#fff', FLAT, { kx: 0.6, ky: 0.6 }).box(-2.9, 2.9, -2.9, 2.9, 17, 25, '#ff6a1e', FLAT, { kx: 2, ky: 2 }),
  saksi: (s) => s.box(-10, 10, -10, 10, 0, 14, '#b5603c', FLAT, { kx: -1.5, ky: -1.5 }).box(-11, 11, -11, 11, 14, 24, '#2b6b46', FLAT, { kx: 3, ky: 3 }).box(-5, 5, -5, 5, 24, 29, '#e35f9d', FLAT, { kx: 2, ky: 2 }),
};
export function prop(kind, tone) { const s = new Shape([0, 0, 10]); PROPS[kind](s, tone); return s.d; }
export const gateArm = () => { const s = new Shape([60, 0, 0]); s.box(-14, 0, -4, 4, -5, 5, '#c9cede'); for (let i = 0; i < 8; i++) s.box(i * 17, i * 17 + 17, -2, 2, -2.4, 2.4, i % 2 ? '#ffffff' : '#e3302f', FLAT); s.box(132, 138, -3, 3, -3, 3, '#ff3a2a', SHINE); return s.d; };
