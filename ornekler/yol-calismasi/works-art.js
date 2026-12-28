// Parçaların resmi. Her parça yol boyunca (u) ve yola dik (v) ölçülerle anlatılır; kalem bunları yarışta kıvrılan yola,
// kuşbakışında küçük piste, kartta düz bir yol parçasına aynı biçimde döker.
import { INK, TAU, panel, write } from '../../public/town/art.js';
import { CREAM, LIFT, tint } from '../../public/durak/flat-art.js';
import { WALK, dice } from '../../public/durak/road.js';
import { BELT, BOOTH, BUMPS, FRAME, OIL, PIT, RAMP, SIGN, WORKS, beltAt, gate, master } from './works.js';
const { sin, cos, min, max, abs, PI, floor, ceil, atan2 } = Math;
export const YEL = '#f2c230', RED = '#d9402f', GAS = '#4fe3ff', WOOD = '#c08a4e', STEEL = '#9aa1b5', GO = '#3df08a';

export class Pen {
  // P(u, v, z): ekrandaki yer, S: ölçek, half: yolun yarısı
  constructor(ctx, P, S, half) { Object.assign(this, { ctx, P, S, half }); }
  go(list) { const { ctx, P } = this; ctx.beginPath(); list.forEach(([u, v, z], i) => { const [x, y] = P(u, v, z ?? 0); if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y); }); return ctx; }
  shape(list, fill, line = 3, stroke = INK) { const c = this.go(list); c.closePath(); c.fillStyle = fill; c.fill(); if (line) { c.lineWidth = line * this.S; c.strokeStyle = stroke; c.lineJoin = 'round'; c.stroke(); } }
  // Köşesiz leke: noktaların arasından geçer
  soft(list, fill, line = 0) { const { ctx } = this, l = list.map(([u, v]) => this.P(u, v)), n = l.length; ctx.beginPath(); l.forEach((q, i) => { const r = l[(i + 1) % n], x = (q[0] + r[0]) / 2, y = (q[1] + r[1]) / 2; if (i) ctx.quadraticCurveTo(q[0], q[1], x, y); else ctx.moveTo(x, y); }); const a = l[0], b = l[1]; ctx.quadraticCurveTo(a[0], a[1], (a[0] + b[0]) / 2, (a[1] + b[1]) / 2); ctx.closePath(); ctx.fillStyle = fill; ctx.fill(); if (line) { ctx.lineWidth = line * this.S; ctx.strokeStyle = INK; ctx.stroke(); } }
  line(list, w, color, rim = 0) { const c = this.go(list); c.lineCap = c.lineJoin = 'round'; if (rim) { c.lineWidth = (w + rim) * this.S; c.strokeStyle = INK; c.stroke(); } c.lineWidth = w * this.S; c.strokeStyle = color; c.stroke(); }
  strip(u0, u1, v0, v1, z = 0) { const n = max(1, ceil(abs(u1 - u0) / 42)), a = [], b = []; for (let i = 0; i <= n; i++) { const u = u0 + ((u1 - u0) * i) / n; a.push([u, v0, z]); b.unshift([u, v1, z]); } return [...a, ...b]; }
  dot(u, v, z, r, fill, rim = 0) { const { ctx, S } = this, [x, y] = this.P(u, v, z); if (rim) { ctx.beginPath(); ctx.arc(x, y, (r + rim) * S, 0, TAU); ctx.fillStyle = INK; ctx.fill(); } ctx.beginPath(); ctx.arc(x, y, r * S, 0, TAU); ctx.fillStyle = fill; ctx.fill(); }
  // Yola göre dönük küçük resim
  on(u, v, z, fn, upright = false) { const { ctx, S } = this, [x, y] = this.P(u, v, z), [X, Y] = this.P(u + 6, v, z); ctx.save(); ctx.translate(x, y); if (!upright) ctx.rotate(atan2(Y - y, X - x)); ctx.scale(S, S); fn(ctx); ctx.restore(); }
  // Dik kutu: ekrana bakan yanları görünür
  box(u0, u1, v0, v1, z0, z1, side, top, line = 3) {
    const { P } = this, mid = P((u0 + u1) / 2, (v0 + v1) / 2)[1], walls = [[[u0, v1], [u1, v1]], [[u0, v0], [u1, v0]], [[u0, v0], [u0, v1]], [[u1, v0], [u1, v1]]].map(([a, b]) => ({ a, b, y: P((a[0] + b[0]) / 2, (a[1] + b[1]) / 2)[1] })).filter((q) => q.y > mid + 0.5).sort((p, q) => p.y - q.y);
    walls.forEach(({ a, b }, i) => this.shape([[...a, z0], [...b, z0], [...b, z1], [...a, z1]], i === walls.length - 1 ? side : tint(side, -0.18), line)); this.shape([[u0, v0, z1], [u1, v0, z1], [u1, v1, z1], [u0, v1, z1]], top, line);
  }
  arrow(u, v, k, color, r = 11, z = 0) { this.line([[u - k * r * 0.6, v - r, z], [u + k * r * 0.6, v, z], [u - k * r * 0.6, v + r, z]], 6, color); }
  bars(list, w, a, b, step = 18) { const [p, q] = list, len = Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]), n = max(2, floor(len / step)), at = (t) => p.map((x, i) => x + (q[i] - x) * t); this.line(list, w, a, 4); this.ctx.lineCap = 'butt'; for (let i = 0; i < n; i += 2) { const c = this.go([at(i / n), at((i + 1) / n)]); c.lineCap = 'butt'; c.lineWidth = w * this.S; c.strokeStyle = b; c.stroke(); } }
}

const noise = (p) => dice((p.seed ?? 1) * 97 + 13);
const blob = (r, n, ru, rv, rough, du = 0, dv = 0) => Array.from({ length: n }, (_, i) => { const a = (i / n) * TAU, k = 1 - rough + r() * rough * 2; return [du + cos(a) * ru * k, dv + sin(a) * rv * k]; });

// --- yere yatan kısım -------------------------------------------------------------------------------
const FLOOR = {
  rampa(k, p) {
    const { w, h } = RAMP, a = -65, b = 58, o = p.off, near = k.P(0, o + w)[1] > k.P(0, o - w)[1] ? w : -w;
    k.shape([[a, o - w], [b + 26, o - w + 12], [b + 26, o + w + 6], [a, o + w + 4]], 'rgba(24,20,40,.34)', 0);
    k.shape([[b, o - w, 0], [b, o + w, 0], [b, o + w, h], [b, o - w, h]], '#5f4330'); k.shape([[a, o - near], [b, o - near], [b, o - near, h]], '#7a5636');
    k.shape([[a, o - w, 0], [b, o - w, h], [b, o + w, h], [a, o + w, 0]], '#d2a05e'); for (let i = 1; i < 7; i++) { const u = a + (i / 7) * (b - a), z = (i / 7) * h; k.line([[u, o - w + 3, z], [u, o + w - 3, z]], 1.8, 'rgba(60,40,26,.55)'); }
    const at = (t) => [a + t * (b - a), t * h]; for (const t of [0.26, 0.52]) { const [u, z] = at(t), [U, Z] = at(t + 0.2); k.shape([[u, o - 34, z], [U, o, Z], [u, o + 34, z], [u + 17, o + 34, z + 4.6], [U + 17, o, Z + 4.6], [u + 17, o - 34, z + 4.6]], INK, 0); }
    for (let i = 0; i < 6; i++) { const v = o - w + (i * w) / 3, [u, z] = at(0.9); k.shape([[u, v, z], [b, v, h], [b, v + w / 3, h], [u, v + w / 3, z]], i % 2 ? CREAM : RED, 0); } k.line([[a, o - w, 0], [b, o - w, h], [b, o + w, h], [a, o + w, 0], [a, o - w, 0]], 3, INK);
    k.shape([[a, o + near], [b, o + near], [b, o + near, h]], '#9c6f42');
  },
  cukur(k, p) {
    const r = noise(p), rim = blob(r, 18, 60, PIT.w, 0.07, 0, p.off); k.shape(rim.map(([u, v]) => [u * 1.16, p.off + (v - p.off) * 1.12]), '#a39c9c', 3);
    k.shape(rim, '#5b4236', 3); k.shape(rim.map(([u, v]) => [u * 0.9 + 4, p.off + (v - p.off) * 0.9 + 4]), '#31232a', 0); k.shape(rim.map(([u, v]) => [u * 0.7 + 7, p.off + (v - p.off) * 0.74 + 6]), '#140f18', 0);
    for (const [u, v, s] of [[-30, -48, 7], [24, 46, 8], [30, -40, 6], [-34, 40, 6]]) k.dot(u, p.off + v, 0, s, '#7d685c', 2);
    k.shape([[-70, p.off - 13], [74, p.off - 10], [74, p.off + 18], [-70, p.off + 22]], 'rgba(10,8,16,.5)', 0);
    for (const [v0, v1, u0, u1] of [[-17, -1, -74, 70], [1, 17, -70, 75]]) { k.shape([[u0, p.off + v0], [u1, p.off + v0], [u1, p.off + v1], [u0, p.off + v1]], '#e0ac66', 3); k.line([[u0 + 12, p.off + (v0 + v1) / 2], [u1 - 14, p.off + (v0 + v1) / 2 + 1]], 1.6, 'rgba(96,62,34,.6)'); }
  },
  yag(k, p) {
    const r = noise(p), pool = blob(r, 20, 128, OIL.w, 0.12, 0, p.off); k.soft(pool, '#17131f'); for (let i = 0; i < 7; i++) { const a = r() * TAU; k.dot(cos(a) * 142, p.off + sin(a) * OIL.w * 1.12, 0, 4 + r() * 7, '#17131f'); }
    const wave = (ru, rv, a0, a1, w, color) => k.line(Array.from({ length: 12 }, (_, i) => { const a = a0 + ((a1 - a0) * i) / 11; return [cos(a) * ru, p.off + sin(a) * rv]; }), w, color); wave(96, 58, 3.5, 4.9, 8, '#6a55b8'); wave(82, 46, 3.6, 4.7, 5, '#3f9fb4'); wave(92, 56, 0.5, 1.5, 6, '#5a4a92'); wave(40, 22, 3.4, 5, 5, '#7d6fd0');
    k.on(-104, p.off - OIL.w * 0.78, 0, (c) => { c.rotate(0.5); panel(c, -24, -15, 48, 30, '#b5382f', { r: 6 }); c.fillStyle = tint('#b5382f', -0.3); c.fillRect(-10, -14, 4, 28); c.fillRect(8, -14, 4, 28); c.fillStyle = INK; c.beginPath(); c.arc(20, 3, 4, 0, TAU); c.fill(); });
  },
  gise(k, p) {
    const { half } = k, e = half - 4; for (const s of [-1, 1]) { k.shape(k.strip(BOOTH.line - 4, BOOTH.line + 4, s * 20, s * e), '#e9e7ea', 0); k.on(-46, s * (half / 2 + 10), 0, (c) => { if (abs(k.turn ?? 0) > PI / 2) c.rotate(PI); write(c, 'GİŞE', 0, 2, 34, 'rgba(242,194,48,.8)', { gap: 3 }); }); }
    k.shape([[-66, 0], [-46, -19], [50, -19], [50, 19], [-46, 19]], '#cfc8b6', 3); for (let i = 0; i < 3; i++) k.line([[-52 + i * 12, -12 - i * 2], [-60 + i * 12, 0], [-52 + i * 12, 12 + i * 2]], 5, i % 2 ? INK : YEL);
  },
  kasis(k, p) {
    const { half } = k, s = p.side, a = s * (half - 3), b = -s * (half - BUMPS.gap); for (const u of BUMPS.at) {
      const n = 9, w = (b - a) / n; k.shape(k.strip(u - 11, u + 15, a, b), 'rgba(24,20,40,.4)', 0); for (let i = 0; i < n; i++) { const v = a + i * w; k.shape([[u - 10, v], [u - 5, v, 8], [u - 5, v + w, 8], [u - 10, v + w]], i % 2 ? '#c9981c' : '#17141f', 0); k.shape([[u - 5, v, 8], [u + 7, v, 8], [u + 7, v + w, 8], [u - 5, v + w, 8]], i % 2 ? YEL : '#2b2736', 0); }
      k.line([[u - 10, a], [u - 5, a, 8], [u + 7, a, 8], [u + 7, b, 8], [u - 5, b, 8], [u - 10, b], [u - 10, a]], 2.4, INK); }
  },
  tabela(k, p, { a }) { const c = cos(a), s = sin(a); k.line([[-c * 20 + 8, p.off - s * 20 + 10], [c * SIGN.r + 8, p.off + s * SIGN.r + 10]], 14, 'rgba(24,20,40,.35)'); k.line(Array.from({ length: 41 }, (_, i) => [cos((i / 40) * TAU) * (SIGN.r + 8), p.off + sin((i / 40) * TAU) * (SIGN.r + 8)]), 2.5, 'rgba(242,194,48,.5)'); k.dot(0, p.off, 0, 25, '#c9c2b2', 3); k.dot(0, p.off, 0, 17, '#a59d8e'); },
  iskele(k, p) {
    const { half } = k, r = noise(p); for (const s of [-1, 1]) { const e = half + 16, m = (FRAME.w + 12 + e) / 2, w = (e - FRAME.w - 12) / 2, heap = blob(r, 22, 82, w, 0.06, 0, s * m); k.soft(heap, '#b28e57', 3); k.soft(heap.map(([u, v]) => [u * 0.74, s * m + (v - s * m) * 0.7 - 4]), '#d8b67c'); k.soft(heap.map(([u, v]) => [u * 0.4, s * m + (v - s * m) * 0.36 - 7]), '#ecd09a'); for (let i = 0; i < 9; i++) k.dot((r() - 0.5) * 120, s * m + (r() - 0.5) * w * 1.3, 0, 2.2, '#8f6f42'); }
    k.shape(k.strip(-80, 80, -FRAME.w + 6, FRAME.w - 6), '#8d7a68', 0); for (let u = -72; u <= 72; u += 24) k.line([[u, -FRAME.w + 8], [u, FRAME.w - 8]], 1.8, 'rgba(52,40,36,.5)');
  },
  bant(k, p, { t }) {
    const { half } = k, { fast, slow } = beltAt(p, half); for (const [v, w, dir, base, tone] of [[slow, BELT.slow, -1, '#46323a', '#ff6a55'], [fast, BELT.fast, 1, '#2c424c', GAS]]) {
      k.shape(k.strip(-220, 220, v - w, v + w), base, 3.5); const step = 44, move = ((((t * BELT.v * dir) % step) + step) % step); for (let u = -218 + move; u < 218; u += step) { k.line([[u, v - w + 3], [u, v + w - 3]], 2, 'rgba(12,10,20,.45)'); if (u > -196 && u < 196) k.arrow(u + 20, v, dir, tone, w * 0.52); }
      for (const z of [-w, w]) k.line(k.strip(-222, 222, v + z, v + z).slice(0, 12), 4, STEEL, 2.4); for (const u of [-222, 222]) k.line([[u, v - w], [u, v + w]], 8, '#c9cede', 3); }
  },
};
// Çevresindeki şantiye izi: yamalı asfalt, sarı geçici çizgi, ustanın yerini gösteren turkuaz oklar
function patch(k, p) {
  const { half } = k, r = noise(p), L = WORKS[p.kind].len / 2 + 74, n = 7, edge = (u, d) => Array.from({ length: n + 1 }, (_, i) => [u + (r() - 0.5) * 34, (d * (i / n - 0.5)) * 2 * (half - 5)]);
  const side = (v) => k.strip(-L, L, v, v).slice(1, ceil((2 * L) / 42)); k.shape([...edge(-L, 1), ...side(half - 5), ...edge(L, -1), ...side(-half + 5).reverse()], '#5c6072', 0);
  for (const s of [-1, 1]) for (let u = -L + 10; u < L - 20; u += 44) k.line([[u, s * (half - 12)], [u + 24, s * (half - 12)]], 4.5, YEL);
  const v = master(p, half); if (v !== null) for (let i = 0; i < 3; i++) k.arrow(-WORKS[p.kind].len / 2 - 40 - i * 26, v, 1, GAS, 10);
}
// now: { t: parçaların saati, a: döner kolun yola göre açısı }
export function floorOf(k, p, now) { patch(k, p); FLOOR[p.kind](k, p, now); }

// --- ayakta duran kısım: araçlarla sıraya girer. [v, çizen] --------------------------------------------
export const bodyOf = {
  gise: [[0, (k) => { k.box(-30, 34, -14, 14, 0, 40, '#2f6f9e', '#d9d2c0'); const w = k.P(0, 14)[1] > k.P(0, -14)[1] ? 14 : -14; k.shape([[-20, w, 18], [22, w, 18], [22, w, 33], [-20, w, 33]], '#ffdc8c', 2.4); }]],
  iskele: [-1, 1].map((s) => [s * FRAME.w, (k) => {
    const v = s * FRAME.w; for (const z of [20, 38]) k.line([[-72, v, z], [72, v, z]], 3, STEEL, 2.6); for (let u = -72; u <= 72; u += 36) k.line([[u, v, 0], [u, v, 54]], 4.5, STEEL, 3); for (let u = -72; u < 72; u += 72) k.line([[u, v, 4], [u + 72, v, 50]], 2, STEEL, 2);
    k.bars([[-72, v, 2], [-72, v, 46]], 8, CREAM, RED, 12); for (const o of [-9, 3]) k.shape([[-82, v + o, 55], [82, v + o, 55], [82, v + o + 10, 55], [-82, v + o + 10, 55]], WOOD, 2.6);
  }]),
};

// --- ışıklardan sonra, araçların üstünde: bariyerler, döner kol, iskelenin üst kirişleri ----------------
export const HIGH = {
  gise(k, p, { t }, lamp) {
    const { half } = k, u = BOOTH.line, e = half + WALK - 10; k.line([[u + 34, -half * 0.8, 62], [u + 34, half * 0.8, 62]], 5, '#6d7594', 3); k.line([[u + 34, 0, 36], [u + 34, 0, 62]], 5, '#6d7594', 3); // kol yola yatay açılır: havaya kalkan kol üst şeritte kapalı gibi duruyordu
    for (const s of [-1, 1]) {
      const g = gate(p, s, t), f = (1 - g.arm) * 1.5, len = e - 40, tip = [u + len * sin(f), s * (22 + len * cos(f)), 22], tone = g.broken ? '#6b6f80' : g.shut ? '#ff3b30' : g.soon < 0.7 ? '#ffc02e' : GO;
      if (g.broken) k.bars([[u, s * 22, 22], [u + 34, s * 50, 8]], 7, CREAM, RED); else k.bars([[u, s * 22, 24], tip], 7, CREAM, RED, 20); k.dot(u, s * 20, 22, 7, '#c9cede', 3);
      const v = s * (half / 2 + 10); k.on(u + 34, v, 62, (c) => { panel(c, -15, -15, 30, 30, '#14161d', { r: 7, line: 3 }); }, true); k.dot(u + 34, v, 62, 9.5, tone); lamp(u + 34, v, 62, tone, 40);
    }
  },
  tabela(k, p, { a }, lamp) {
    const c = cos(a), s = sin(a), z = 22, at = (d, n = 0, h = z) => [c * d - s * n, p.off + s * d + c * n, h]; k.line([[0, p.off, 0], [0, p.off, z]], 11, '#7a829f', 3.5); k.bars([at(-30), at(SIGN.r - 26)], 9, CREAM, RED, 14); k.shape([at(-44, -11), at(-24, -11), at(-24, 11), at(-44, 11)], '#59617e');
    k.shape([at(38, -13), at(66, -13), at(66, -25), at(SIGN.r + 4, 0), at(66, 25), at(66, 13), at(38, 13)], YEL, 3.5); k.dot(0, p.off, z + 3, 8, '#c9cede', 3); lamp(...at(SIGN.r - 14), '#ffb52e', 44); lamp(...at(-34), '#ff5a3c', 26);
  },
  iskele(k, p, now, lamp) { for (const u of [-72, 72]) k.line([[u, -FRAME.w, 55], [u, FRAME.w, 55]], 4.5, '#7d849c', 3); k.bars([[-72, -FRAME.w, 47], [-72, FRAME.w, 47]], 6, CREAM, RED, 14); for (const s of [-1, 1]) lamp(-76, s * FRAME.w, 58, '#ffb52e', 34); },
};

// Kart ve küçük resim: düz bir yol parçasında aynı çizim. tall: resme sığan yol genişliği, mid: ortası
export function card(canvas, p, now = { t: 0.6, a: 2.4 }, tall = 330, mid = 0) {
  const c = canvas.getContext('2d'), { width: W, height: H } = canvas, half = 140, S = tall < 330 ? H / tall : min(W / (WORKS[p.kind].len + 190), H / tall), P = (u, v, z = 0) => [W / 2 + u * S, H / 2 + (v - mid - z * LIFT) * S + 6 * S], k = new Pen(c, P, S, half); c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = '#b3a898'; c.fillRect(0, 0, W, H);
  const L = W / S; k.shape([[-L, -half], [L, -half], [L, half], [-L, half]], '#747889', 5); for (const v of [-half, half]) k.line([[-L, v], [L, v]], 5, '#efe6d0'); for (let u = -L; u < L; u += 80) for (const v of [-half / 3, half / 3]) k.line([[u, v], [u + 40, v]], 4, '#e9e7ea');
  floorOf(k, p, now); for (const [, fn] of bodyOf[p.kind] ?? []) fn(k, p, now); HIGH[p.kind]?.(k, p, now, () => {}); return canvas;
}
