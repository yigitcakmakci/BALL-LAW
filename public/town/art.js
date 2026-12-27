// Mahallenin değişmeyen çizimi: zeminler, evler, binaların içi, mahzen. Kare kare çizilip saklanır (view.js).
// Yüksek duran şeyler (ağaç, kule, direk, çatı) ayrı resimlerdir, oyuncularla sıraya girer.
import { COLORS } from '../shared.js';
import { BUS } from './rules.js';
import { ARM, BARRELS, BEDS, BOARD, CANS, CELLAR, DEEP, FENCE, FLOOR, FOUNTAIN, GOAL, H, HAN, HATCH, HOUSES, KIOSK, MAZE, MUHTAR, PAINTER, PITCH, ROAD, SEATS, SHED, STAGE, STAND, TABLES, TEA, TEA_TABLES, W, WEST, cellAt } from './plan.js';

export const INK = '#1c2430', PAPER = '#f3f6f5', STAMP = '#4b2ba0', TAU = Math.PI * 2;
export const FONT = '"Barlow Condensed", "Arial Narrow", sans-serif', TYPE = '"Courier Prime", "Courier New", monospace';
export const SIDES = ['#4b2ba0', '#b92525'];
const { sin, cos, PI, floor, round, max, min } = Math;
const PAINTS = COLORS.map((q) => q.hex);
export const pick = (i, k) => { const v = sin(i * 127.1 + k * 311.7) * 43758.5453; return v - floor(v); };

export function write(ctx, text, x, y, px, color, { weight = 800, font = FONT, align = 'center', base = 'middle', gap = 0 } = {}) {
  ctx.font = `${weight} ${px}px ${font}`;
  ctx.textAlign = align;
  ctx.textBaseline = base;
  ctx.letterSpacing = `${gap}px`;
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
  ctx.letterSpacing = '0px';
}
export function panel(ctx, x, y, w, h, fill, { r = 0, line = 3, stroke = INK } = {}) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fillStyle = fill; ctx.fill();
  if (line) { ctx.lineWidth = line; ctx.strokeStyle = stroke; ctx.stroke(); }
}
export const shade = (ctx, x, y, w, h, a = 0.16, r = 8) => { ctx.fillStyle = `rgba(38,34,20,${a})`; ctx.beginPath(); ctx.roundRect(x, y, w, h, r); ctx.fill(); };
export const oval = (ctx, x, y, a, b, fill) => { ctx.fillStyle = fill; ctx.beginPath(); ctx.ellipse(x, y, a, b, 0, 0, TAU); ctx.fill(); };
export const shape = (ctx, points, fill, line = 0) => { ctx.beginPath(); points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.closePath(); ctx.fillStyle = fill; ctx.fill(); if (line) { ctx.lineWidth = line; ctx.strokeStyle = INK; ctx.stroke(); } };
export const rows = (ctx, x, y, w, h, gap, color, line = 2) => { ctx.strokeStyle = color; ctx.lineWidth = line; ctx.beginPath(); for (let at = y + gap; at < y + h; at += gap) { ctx.moveTo(x, at); ctx.lineTo(x + w, at); } ctx.stroke(); };
export const cols = (ctx, x, y, w, h, gap, color, line = 2) => { ctx.strokeStyle = color; ctx.lineWidth = line; ctx.beginPath(); for (let at = x + gap; at < x + w; at += gap) { ctx.moveTo(at, y); ctx.lineTo(at, y + h); } ctx.stroke(); };

export function glass(ctx, x, y, s = 1, left = 1) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.ellipse(0, 12, 14, 5, 0, 0, TAU); ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.stroke();
  const body = () => { ctx.beginPath(); ctx.moveTo(-8, -13); ctx.quadraticCurveTo(-3, -3, -7, 9); ctx.lineTo(7, 9); ctx.quadraticCurveTo(3, -3, 8, -13); ctx.closePath(); };
  body(); ctx.fillStyle = 'rgba(232,243,243,.92)'; ctx.fill();
  ctx.save(); body(); ctx.clip(); ctx.fillStyle = '#b8431a'; ctx.fillRect(-10, 9 - 17 * left, 20, 20); ctx.restore();
  body(); ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.stroke();
  ctx.restore();
}

// Dolmuşun gövdesi: gelen de garajdaki de bu
export function vanBody(c, name, tone) {
  c.translate(6, 12); const { w } = BUS, h = 78 + BUS.h - 14;
  c.beginPath(); c.moveTo(0, 26); c.quadraticCurveTo(0, 0, 26, 0); c.lineTo(w - 62, 0); c.quadraticCurveTo(w - 34, 2, w - 22, 48); c.lineTo(w - 4, 78); c.quadraticCurveTo(w + 2, 84, w + 2, 96); c.lineTo(w + 2, h - 6); c.lineTo(0, h - 6); c.closePath(); c.fillStyle = '#f6efdc'; c.fill(); c.lineWidth = 4; c.strokeStyle = INK; c.stroke();
  c.save(); c.clip(); c.fillStyle = tone; c.fillRect(0, h * 0.56, w + 6, 26); c.fillStyle = '#f2c230'; c.fillRect(0, h * 0.56 + 28, w + 6, 6); c.fillStyle = 'rgba(60,50,30,.16)'; c.fillRect(0, h - 26, w + 6, 24); c.restore();
  for (let i = 0; i < 3; i++) if (i !== 1) panel(c, 16 + i * 62 + (i ? 78 : 0) - (i ? 62 : 0), 22, 66 + (i ? 0 : 38), 48, '#bfe0ea', { r: 6 }); shape(c, [[w - 92, 22], [w - 58, 22], [w - 36, 68], [w - 92, 68]], '#bfe0ea', 3);
  panel(c, w - 14, h - 40, 14, 16, '#ffe7a0', { r: 4, line: 2.5 }); panel(c, 0, h - 42, 9, 18, '#d23c36', { r: 2, line: 2.5 });
  write(c, name, 74, h * 0.56 + 14, 24, '#fff', { gap: 1 });
}

export const SKYLINE = 80; // 40'ın katı olmalı (view.fit): kuzey evlerinin damı: üst şeridin arkasında kalan pay

// --- parçalar: [x, y, w, h, çizen]. Bir kareye değmeyen hiç çizilmez --------------------------------
const parts = [];
export const add = (x, y, w, h, fn) => parts.push([x, y, w, h, fn]);
export const GLOW = []; // geceleri yanan pencereler: [x, y, w, h]
export function paintTile(ctx, x, y, w, h) {
  for (const [px, py, pw, ph, fn] of parts) if (px < x + w && px + pw > x && py < y + h && py + ph > y) { ctx.save(); fn(ctx, [x, y, x + w, y + h]); ctx.restore(); }
}

// --- zemin -------------------------------------------------------------------------------------------

// Arnavut kaldırımı: yalnızca çizilen kareye düşen taşlar
function cobble(ctx, [x0, y0, x1, y1], base, tones, bw = 54, bh = 34) {
  ctx.fillStyle = base; ctx.fillRect(x0, y0, x1 - x0, y1 - y0);
  for (let r = floor(y0 / bh) - 1; r * bh < y1; r++) for (let c = floor(x0 / bw) - 1; c * bw < x1; c++) {
    const i = r * 97 + c, x = c * bw + (r % 2 ? bw / 2 : 0);
    ctx.fillStyle = tones[floor(pick(i, 1) * tones.length)];
    ctx.beginPath(); ctx.roundRect(x + 2 + pick(i, 2) * 3, r * bh + 2 + pick(i, 3) * 3, bw - 6 - pick(i, 4) * 4, bh - 6 - pick(i, 5) * 3, 9); ctx.fill();
  }
}
export function lawn(ctx, [x0, y0, x1, y1], x, y, w, h, base = '#a5bb74') {
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 18); ctx.fillStyle = base; ctx.fill(); ctx.clip();
  for (let gy = floor(max(y, y0) / 46); gy * 46 < min(y + h, y1); gy++) for (let gx = floor(max(x, x0) / 58); gx * 58 < min(x + w, x1); gx++) {
    const i = gy * 131 + gx, px = gx * 58 + pick(i, 1) * 50, py = gy * 46 + pick(i, 2) * 40, k = pick(i, 3);
    ctx.strokeStyle = k < 0.5 ? '#8ea65e' : '#bccf8c'; ctx.lineWidth = 3; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(px - 5, py - 7); ctx.lineTo(px, py); ctx.lineTo(px + 6, py - 8); ctx.stroke();
    if (k > 0.9) { oval(ctx, px + 18, py, 4, 4, ['#fff', '#f5b5c6', '#f8dc6b'][i % 3 < 0 ? 0 : i % 3]); oval(ctx, px + 18, py, 1.6, 1.6, '#c98a3b'); }
  }
}
add(WEST, 0, W - WEST, H, (c, t) => cobble(c, t, '#c3b48f', ['#d3c5a2', '#cbbc97', '#dacdac']));

// Meydan: havuzun çevresinde halka halka taş
add(1230, 150, 1400, 810, (c) => {
  c.beginPath(); c.roundRect(1230, 150, 1400, 810, 30); c.fillStyle = '#d9ccac'; c.fill(); c.clip();
  const { x, y } = FOUNTAIN;
  for (let r = 150, k = 0; r < 960; r += 46, k++) {
    c.strokeStyle = k % 4 === 1 ? '#b5876a' : k % 2 ? '#e8ddc2' : '#e0d3b5'; c.lineWidth = 38; c.beginPath(); c.arc(x, y, r, 0, TAU); c.stroke();
    c.strokeStyle = 'rgba(110,92,60,.28)'; c.lineWidth = 2; c.beginPath();
    for (let i = 0, n = floor((TAU * r) / 58); i < n; i++) { const a = (i / n) * TAU + k * 0.13; c.moveTo(x + cos(a) * (r - 19), y + sin(a) * (r - 19)); c.lineTo(x + cos(a) * (r + 19), y + sin(a) * (r + 19)); }
    c.stroke();
  }
});
// Çay bahçesi, bostan
add(2640, 150, 1330, 800, (c, t) => {
  lawn(c, t, 2650, 160, 1300, 776);
  c.strokeStyle = '#e4d4a8'; c.lineCap = c.lineJoin = 'round'; c.lineWidth = 92;
  c.beginPath(); c.moveTo(2620, 545); c.quadraticCurveTo(2900, 520, 3000, 480); c.quadraticCurveTo(3160, 420, 3230, 340); c.moveTo(3225, 960); c.quadraticCurveTo(3240, 700, 3230, 340); c.stroke();
  for (let i = 0; i < 90; i++) oval(c, 2680 + pick(i, 31) * 700, 330 + pick(i, 32) * 560, 3, 2.4, 'rgba(120,96,50,.35)');
});
add(2910, 1230, 1050, 810, (c, t) => { lawn(c, t, 2920, 1240, 1030, 795, '#9db36a'); });
for (const b of BEDS) add(b[0] - 10, b[1] - 40, b[2] + 20, b[3] + 60, (c) => {
  const [x, y, w, h] = b, kind = (b[0] + b[1]) % 3;
  panel(c, x, y, w, h, '#7c5433', { r: 10 }); rows(c, x + 8, y, w - 16, h, 26, '#5f3f26', 5);
  for (let i = 0; i < floor(w / 40); i++) for (const row of [22, h - 20]) {
    const px = x + 24 + i * 40, py = y + row;
    if (kind === 0) { oval(c, px, py, 14, 10, '#4c8c46'); oval(c, px, py - 3, 8, 6, '#7ab55c'); }
    if (kind === 1) { shape(c, [[px - 9, py - 12], [px, py - 28], [px + 9, py - 12]], '#4c8c46'); oval(c, px, py - 3, 7, 9, '#e07a35'); }
    if (kind === 2) { c.strokeStyle = '#3f7a3a'; c.lineWidth = 3; c.beginPath(); c.moveTo(px, py + 4); c.lineTo(px, py - 24); c.stroke(); oval(c, px - 6, py - 12, 6, 6, '#d23c36'); oval(c, px + 6, py - 20, 6, 6, '#d23c36'); }
  }
});

// Yol ve kaldırımlar
add(WEST, ROAD.y - 30, W - WEST, ROAD.h + 60, (c, [x0, , x1]) => {
  const { y, h } = ROAD;
  c.fillStyle = '#e2dccb'; c.fillRect(x0, y - 24, x1 - x0, h + 48);
  cols(c, floor(x0 / 60) * 60, y - 24, x1 - x0 + 120, h + 48, 60, 'rgba(70,64,44,.25)');
  c.fillStyle = '#666e79'; c.fillRect(x0, y, x1 - x0, h);
  c.fillStyle = INK; c.fillRect(x0, y - 3, x1 - x0, 3); c.fillRect(x0, y + h, x1 - x0, 3);
  for (let i = floor(x0 / 24); i * 24 < x1; i++) { c.fillStyle = pick(i, 9) > 0.5 ? '#737b86' : '#5b636e'; c.fillRect(i * 24 + pick(i, 7) * 20, y + 8 + pick(i, 8) * (h - 16), 7, 4); }
  c.fillStyle = '#f3e6bd'; for (let i = floor(x0 / 130); i * 130 < x1; i++) c.fillRect(i * 130, y + h / 2 - 4, 74, 8);
  for (const zx of [1420, 2520, 680, -150]) for (let i = 0; i < 6; i++) { c.fillStyle = PAPER; c.fillRect(zx, y + 9 + i * 28, 96, 16); } // yaya geçitleri
});
// Durak
add(1690, 1090, 480, 90, (c) => { c.strokeStyle = '#f2c230'; c.lineWidth = 6; c.setLineDash([20, 12]); c.strokeRect(1706, 1104, 440, 64); c.setLineDash([]); write(c, 'DURAK', 1932, 1138, 48, '#f2c230', { gap: 16 }); });

// Boyacının avlusu
add(110, 1326, 930, 340, (c) => {
  panel(c, 130, 1330, 880, 320, '#cfc9bd', { r: 14, line: 3, stroke: '#8d8674' });
  cols(c, 130, 1332, 880, 316, 146, 'rgba(70,64,50,.18)'); rows(c, 132, 1330, 876, 320, 160, 'rgba(70,64,50,.18)');
  CANS.forEach((q, i) => { for (let k = 0; k < 5; k++) { const a = pick(i * 9 + k, 3) * TAU, d = 52 + pick(i * 9 + k, 4) * 22, r = 3 + pick(i * 9 + k, 5) * 7; oval(c, q.x + cos(a) * d, q.y + sin(a) * d * 0.8, r, r * 0.8, PAINTS[i]); } });
});

// Saha: çizgileri tebeşir, kaleleri evrak kovası
add(PITCH.x - 90, PITCH.y - 40, PITCH.w + 180, PITCH.h + 80, (c) => {
  const { x, y, w, h } = PITCH, mid = y + h / 2;
  panel(c, x - 14, y - 14, w + 28, h + 28, '#8d8674', { r: 14 });
  for (let i = 0; i < 9; i++) { c.fillStyle = i % 2 ? '#5aa574' : '#50996a'; c.fillRect(x + (i * w) / 9, y, w / 9 + 1, h); }
  c.strokeStyle = 'rgba(255,255,255,.85)'; c.lineWidth = 6; c.strokeRect(x + 10, y + 10, w - 20, h - 20);
  c.beginPath(); c.moveTo(x + w / 2, y + 10); c.lineTo(x + w / 2, y + h - 10); c.moveTo(x + w / 2 + 92, mid); c.arc(x + w / 2, mid, 92, 0, TAU); c.stroke();
  for (const k of [0, 1]) {
    const gx = k ? x + w - 4 : x - 70, d = k ? 1 : -1;
    c.strokeStyle = 'rgba(255,255,255,.85)'; c.lineWidth = 6; c.strokeRect(k ? x + w - 150 : x + 10, mid - GOAL - 50, 140, GOAL * 2 + 100);
    shade(c, gx + 4, mid - GOAL - 4, 74, GOAL * 2 + 20);
    c.fillStyle = '#cfd6d8'; c.fillRect(gx, mid - GOAL, 74, GOAL * 2);
    c.save(); c.beginPath(); c.rect(gx, mid - GOAL, 74, GOAL * 2); c.clip();
    c.strokeStyle = 'rgba(60,72,84,.55)'; c.lineWidth = 2.5; c.beginPath();
    for (let i = -14; i < 24; i++) { c.moveTo(gx + i * 16, mid - GOAL); c.lineTo(gx + i * 16 + 192, mid + GOAL); c.moveTo(gx + i * 16, mid + GOAL); c.lineTo(gx + i * 16 + 192, mid - GOAL); }
    c.stroke();
    const g = c.createLinearGradient(k ? gx + 74 : gx, 0, k ? gx : gx + 74, 0); g.addColorStop(0, 'rgba(20,28,34,.75)'); g.addColorStop(1, 'rgba(20,28,34,0)');
    c.fillStyle = g; c.fillRect(gx, mid - GOAL, 74, GOAL * 2); c.restore();
    for (const s of [-1, 1]) panel(c, gx, mid + s * (GOAL + 6) - 7, 76, 14, SIDES[k], { r: 4 });
    c.save(); c.translate(x + w / 2 + d * 250, mid); write(c, ['İKTİDAR', 'MUHALEFET'][k], 0, 0, 56, 'rgba(255,255,255,.3)', { gap: 3 }); c.restore();
  }
});
add(STAND.x - 20, STAND.y - 20, STAND.w + 40, STAND.h + 40, (c) => { shade(c, STAND.x + 6, STAND.y + 12, STAND.w, STAND.h); for (const dy of [0, 22]) { panel(c, STAND.x, STAND.y + dy, STAND.w, 20, ['#b9804c', '#a5683a'][dy ? 1 : 0], { r: 4 }); } });

// --- evler ------------------------------------------------------------------------------------------------

const WALLS = ['#f1dca4', '#e8b9a2', '#a9cdc2', '#d2bfe0', '#f0e8d2', '#c6d6a4', '#e9c98a'], SHUT = ['#2f7560', '#8a3f2a', '#2f5d8a', '#6b3f7a', '#a5683a'];
// Önden görünen cephe: pencereler, kepenkler, kapı. Pencereler geceleri yanar
function front(x, y, w, h, seed, { door = true, paint = true } = {}) {
  const n = max(2, floor((w - 10) / 78)), gap = w / n, at = door ? floor(pick(seed, 3) * n) : -1, windows = [];
  for (let i = 0; i < n; i++) if (i !== at) windows.push([x + gap * (i + 0.5) - 19, y + h * 0.24, 38, min(52, h * 0.46), pick(seed * 7 + i, 5) > 0.3]);
  for (const q of windows) if (q[4]) GLOW.push(q.slice(0, 4));
  if (!paint) return null;
  return (c) => {
    panel(c, x, y, w, h, WALLS[seed % WALLS.length]);
    c.fillStyle = 'rgba(90,60,30,.2)'; c.fillRect(x + 2, y + h - 16, w - 4, 14);
    for (const [wx, wy, ww, wh] of windows) {
      const s = SHUT[(seed + 1) % SHUT.length];
      panel(c, wx - 17, wy - 2, 15, wh + 4, s, { line: 2 }); panel(c, wx + ww + 2, wy - 2, 15, wh + 4, s, { line: 2 });
      panel(c, wx, wy, ww, wh, '#9fc4cf', { line: 2.5 }); c.fillStyle = 'rgba(255,255,255,.55)'; c.fillRect(wx + 5, wy + 5, 7, wh - 10);
      c.fillStyle = INK; c.fillRect(wx + ww / 2 - 1.5, wy, 3, wh); c.fillRect(wx, wy + wh * 0.45, ww, 3);
      if (pick(seed + wx, 8) > 0.45) { panel(c, wx - 3, wy + wh, ww + 6, 9, '#b5603c', { line: 2 }); for (let k = 0; k < 5; k++) oval(c, wx + 3 + k * 8, wy + wh - 3, 5, 5, k % 2 ? '#e25ba0' : '#4c8c46'); }
    }
    if (at >= 0) { const dx = x + gap * (at + 0.5) - 23; panel(c, dx, y + h - 78, 46, 78, SHUT[(seed + 3) % SHUT.length], { r: 0 }); c.fillStyle = 'rgba(255,255,255,.25)'; c.fillRect(dx + 7, y + h - 70, 13, 26); c.fillRect(dx + 26, y + h - 70, 13, 26); oval(c, dx + 38, y + h - 34, 3, 3, '#f2c230'); }
  };
}
export function tiles(c, x, y, w, h, tone = ['#c4623e', '#b45435', '#d0724a']) {
  panel(c, x, y, w, h, tone[0], { r: 5 });
  c.save(); c.beginPath(); c.roundRect(x, y, w, h, 5); c.clip();
  for (let r = 0; r * 22 < h; r++) for (let k = -1; k * 30 < w; k++) {
    const i = r * 53 + k, tx = x + k * 30 + (r % 2 ? 15 : 0), ty = y + r * 22;
    c.fillStyle = tone[floor(pick(i, 6) * 3)]; c.beginPath(); c.moveTo(tx, ty); c.lineTo(tx + 30, ty); c.lineTo(tx + 30, ty + 14); c.arc(tx + 15, ty + 14, 15, 0, PI); c.closePath(); c.fill();
    c.strokeStyle = 'rgba(70,24,10,.35)'; c.lineWidth = 2; c.beginPath(); c.arc(tx + 15, ty + 14, 15, 0, PI); c.stroke();
  }
  const g = c.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, 'rgba(60,16,6,.34)'); g.addColorStop(0.46, 'rgba(60,16,6,.1)'); g.addColorStop(0.5, 'rgba(255,220,170,.22)'); g.addColorStop(1, 'rgba(255,220,170,0)');
  c.fillStyle = g; c.fillRect(x, y, w, h);
  c.restore();
  panel(c, x, y, w, h, 'transparent', { r: 5 }); panel(c, x - 4, y + h / 2 - 7, w + 8, 14, tone[1], { r: 7 });
}
for (const [from, to, seed] of [[0, W, 0], [WEST, 0, 200]]) for (let x = from, i = seed; x < to; i++) { // kuzeydeki sokak cepheleri
  const left = to - x, wide = 190 + floor(pick(i, 21) * 5) * 26, w = to === W || left - wide > 180 ? wide : left, paint = front(x, 6, w, 152, i, {}); // batıdakiler eskilerin tam yanında biter
  const at = x; add(at - 6, -SKYLINE, w + 12, SKYLINE + 172, (c) => { shade(c, at, 150, w, 22, 0.2, 0); paint(c); tiles(c, at - 6, -110, w + 12, 134); });
  x += w;
}
HOUSES.forEach((q, i) => { const paint = front(q.x + 6, q.y + q.h - 104, q.w - 12, 104, i + 40); add(q.x - 20, q.y - 20, q.w + 50, q.h + 40, (c) => { shade(c, q.x + 8, q.y + 14, q.w + 8, q.h + 4, 0.22); paint(c); tiles(c, q.x - 10, q.y - 8, q.w + 20, q.h - 92, i % 2 ? ['#8f6f8f', '#7d5e7d', '#9f7f9f'] : undefined); panel(c, q.x + q.w - 90, q.y - 14, 34, 44, '#a45b45'); c.fillStyle = INK; c.fillRect(q.x + q.w - 82, q.y - 14, 18, 8); }); });

// Çay ocağı
add(KIOSK.x - 20, 0, KIOSK.w + 40, 300, (c) => {
  const { x, y, w, h } = KIOSK, foot = y + h;
  shade(c, x + 6, foot - 10, w, 24); panel(c, x, 60, w, 130, '#6b4630');
  panel(c, x + 14, 118, w - 28, 8, '#a5683a', { line: 2 });
  for (let i = 0; i < 11; i++) { const at = x + 30 + i * 32; c.fillStyle = i % 3 === 2 ? '#d8583f' : '#e9f0ee'; c.fillRect(at - 7, 99, 14, 19); c.fillStyle = i % 3 === 2 ? '#f8dc6b' : '#b9cfd0'; c.fillRect(at - 7, 106, 14, 4); }
  panel(c, x, 196, w, foot - 196, '#a5683a'); cols(c, x, 200, w, foot - 204, 42, 'rgba(70,38,16,.5)'); panel(c, x - 7, 184, w + 14, 18, '#c58a4e', { r: 4 });
  const sx = x + w - 74; panel(c, sx - 22, 134, 44, 52, '#d9a441', { r: 10 }); panel(c, sx - 14, 112, 28, 24, '#e9bd62', { r: 6 }); c.fillStyle = INK; c.fillRect(sx - 30, 158, 10, 6);
  for (let i = 0; i < 4; i++) glass(c, x + 40 + i * 27, 173, 0.85);
  const n = 13, s = (w + 24) / n;
  for (let i = 0; i < n; i++) { const at = x - 12 + i * s; c.fillStyle = i % 2 ? PAPER : '#d23c36'; c.beginPath(); c.moveTo(at, 26); c.lineTo(at + s, 26); c.lineTo(at + s, 62); c.arc(at + s / 2, 62, s / 2, 0, PI); c.closePath(); c.fill(); c.strokeStyle = INK; c.lineWidth = 2; c.stroke(); }
  panel(c, x + w / 2 - 110, 14, 220, 40, '#17594a', { r: 7 }); write(c, 'ÇINARALTI ÇAY', x + w / 2, 35, 29, '#f8dc6b', { gap: 1.5 });
});
add(TEA.x - 80, TEA.y - 80, 160, 160, (c) => { c.strokeStyle = '#17594a'; c.globalAlpha = 0.8; c.lineWidth = 5; c.setLineDash([14, 10]); c.beginPath(); c.arc(TEA.x, TEA.y, TEA.r, 0, TAU); c.stroke(); });
TEA_TABLES.forEach((q, i) => add(q.x - 60, q.y - 40, q.w + 120, q.h + 90, (c) => {
  shade(c, q.x + 4, q.y + 16, q.w, q.h);
  for (const [dx, dy] of [[-34, 14], [q.w + 6, 14]]) { panel(c, q.x + dx, q.y + dy, 28, 30, '#c9591c', { r: 7 }); panel(c, q.x + dx + 3, q.y + dy + 2, 22, 14, '#ef7f33', { r: 5, line: 0 }); }
  panel(c, q.x, q.y - 8, q.w, q.h, '#c58a4e', { r: 8 }); c.fillStyle = '#a5683a'; c.fillRect(q.x + 2, q.y + q.h - 20, q.w - 4, 10);
  for (let k = 0; k < 16; k++) { c.fillStyle = (k + floor(k / 8)) % 2 ? '#d23c36' : PAPER; c.fillRect(q.x + 24 + (k % 8) * 7, q.y + 6 + floor(k / 8) * 12, 7, 12); }
  glass(c, q.x + 14, q.y + 12, 0.7, pick(i, 3)); glass(c, q.x + q.w - 12, q.y + 22, 0.7, pick(i, 4));
}));

// Boyacı dükkânı
add(PAINTER.x - 20, PAINTER.y - 40, PAINTER.w + 40, PAINTER.h + 60, (c) => {
  const { x, y, w, h } = PAINTER;
  shade(c, x + 8, y + h - 8, w, 20); panel(c, x, y - 8, w, h + 8, '#e9c98a');
  panel(c, x + 26, y + 46, 250, h - 50, '#3d2a1c'); panel(c, x + w - 276, y + 46, 250, h - 50, '#3d2a1c');
  for (const ox of [x + 36, x + w - 266]) for (let i = 0; i < 14; i++) { const k = i % 7, r = floor(i / 7); panel(c, ox + k * 33, y + 58 + r * 30, 26, 22, PAINTS[(i * 5 + (ox > 500 ? 3 : 0)) % 12], { r: 3, line: 2 }); c.fillStyle = 'rgba(255,255,255,.6)'; c.fillRect(ox + k * 33 + 4, y + 66 + r * 30, 18, 6); }
  panel(c, x + 312, y + 40, w - 624, h - 40, '#8a3f2a'); c.fillStyle = '#6d2f1f'; c.fillRect(x + 312 + (w - 624) / 2 - 2, y + 42, 4, h - 44);
  const n = 21, s = (w + 20) / n; for (let i = 0; i < n; i++) { const at = x - 10 + i * s; c.fillStyle = PAINTS[i % 12]; c.beginPath(); c.moveTo(at, y - 12); c.lineTo(at + s, y - 12); c.lineTo(at + s, y + 20); c.arc(at + s / 2, y + 20, s / 2, 0, PI); c.closePath(); c.fill(); c.strokeStyle = INK; c.lineWidth = 2; c.stroke(); }
  panel(c, x + w / 2 - 170, y - 30, 340, 46, PAPER, { r: 7 }); write(c, 'BOYACI NECMİ', x + w / 2, y - 5, 34, STAMP, { gap: 2 });
});
// Kömürlük
add(SHED.x - 20, SHED.y - 20, SHED.w + 40, SHED.h + 50, (c) => {
  const { x, y, w, h } = SHED;
  shade(c, x + 8, y + 14, w, h); panel(c, x, y + 60, w, h - 60, '#8d7a62'); cols(c, x, y + 62, w, h - 64, 30, 'rgba(50,34,20,.4)', 3);
  tiles(c, x - 10, y - 8, w + 20, 74, ['#6d747c', '#5f666e', '#7c838b']);
  panel(c, x + w / 2 - 34, y + 66, 68, h - 66, '#3d2a1c'); shape(c, [[x + w / 2 - 34, y + 66], [x + w / 2 - 14, y + 72], [x + w / 2 - 14, y + h - 8], [x + w / 2 - 34, y + h]], '#6b4630', 3);
  write(c, 'KÖMÜRLÜK', x + 52, y + 84, 17, PAPER);
});

FENCE.forEach((q) => add(q.x - 6, q.y - 34, q.w + 16, q.h + 50, (c) => {
  c.strokeStyle = INK; c.lineWidth = 2.5; c.fillStyle = '#f0e8d2';
  if (q.w > q.h) { panel(c, q.x, q.y - 12, q.w, 7, '#d9c9a4', { line: 2 }); for (let x = q.x; x < q.x + q.w - 8; x += 26) { c.beginPath(); c.moveTo(x, q.y + 14); c.lineTo(x, q.y - 22); c.lineTo(x + 7, q.y - 31); c.lineTo(x + 14, q.y - 22); c.lineTo(x + 14, q.y + 14); c.closePath(); c.fillStyle = '#f0e8d2'; c.fill(); c.stroke(); } } else for (let y = q.y; y < q.y + q.h - 6; y += 26) { panel(c, q.x, y - 20, 13, 34, '#f0e8d2', { r: 4, line: 2.5 }); }
}));

// Meydanın bankları ve havuzun taşı
SEATS.forEach((q) => add(q.x - 10, q.y - 20, q.w + 30, q.h + 40, (c) => { shade(c, q.x + 5, q.y + 14, q.w, q.h); panel(c, q.x + 8, q.y + q.h - 10, q.w - 16, 9, '#5b6675', { line: 2 }); panel(c, q.x, q.y - 12, q.w, 22, '#8a5a34', { r: 5 }); panel(c, q.x, q.y + 12, q.w, 22, '#a5683a', { r: 5 }); }));
add(FOUNTAIN.x - 130, FOUNTAIN.y - 130, 260, 270, (c) => {
  const { x, y, r } = FOUNTAIN;
  oval(c, x + 4, y + 18, r + 12, r + 4, 'rgba(38,34,20,.22)');
  const ring = (k, fill, line = 4) => { c.beginPath(); for (let i = 0; i < 8; i++) { const a = (i + 0.5) * PI / 4; c.lineTo(x + cos(a) * k * 1.08, y + sin(a) * k * 1.08); } c.closePath(); c.fillStyle = fill; c.fill(); if (line) { c.lineWidth = line; c.strokeStyle = INK; c.lineJoin = 'round'; c.stroke(); } };
  c.save(); c.translate(0, 10); ring(r, '#a89a7c'); c.restore(); ring(r, '#efe6cf'); ring(r - 20, '#4fa3bf'); ring(r - 34, '#6cbad2', 0);
});

// --- han -----------------------------------------------------------------------------------------------------

const cellarHole = (c, x, y, w, h) => { panel(c, x, y, w, h, '#120d10', { r: 4, line: 4 }); for (let i = 0; i < 4; i++) { c.fillStyle = ['#8a6a48', '#6d5238', '#4c3827', '#2c2018'][i]; c.fillRect(x + 6 + i * 5, y + 8 + i * 19, w - 12 - i * 10, 13); } };
export const barrel = (c, x, y, r) => { oval(c, x + 3, y + 12, r, r * 0.6, 'rgba(20,12,6,.3)'); panel(c, x - r * 0.86, y - r * 0.9, r * 1.72, r * 1.8, '#a5683a', { r: r * 0.5 }); c.fillStyle = '#5b6675'; c.fillRect(x - r * 0.86 + 2, y - r * 0.45, r * 1.72 - 4, 6); c.fillRect(x - r * 0.86 + 2, y + r * 0.35, r * 1.72 - 4, 6); c.fillStyle = '#c58a4e'; c.beginPath(); c.ellipse(x, y - r * 0.82, r * 0.74, r * 0.3, 0, 0, TAU); c.fill(); c.strokeStyle = INK; c.lineWidth = 2.5; c.stroke(); };
add(HAN.x - 10, HAN.y - 10, HAN.w + 20, HAN.h + 20, (c) => {
  const { x, y, w, h } = HAN, top = y + 96;
  c.beginPath(); c.rect(x - 2, y - 2, w + 4, h + 10); c.clip();
  c.fillStyle = '#b07a48'; c.fillRect(x, y, w, h); rows(c, x, top - 4, w, h - 92, 32, 'rgba(66,34,14,.45)');
  c.strokeStyle = 'rgba(66,34,14,.4)'; c.beginPath(); for (let r = 0; r < 20; r++) for (let i = 0; i < 7; i++) { const px = x + 60 + i * 160 + (r % 3) * 52; c.moveTo(px, top + r * 32 - 4); c.lineTo(px, top + r * 32 + 28); } c.stroke();
  // Arka duvar
  c.fillStyle = '#8f5536'; c.fillRect(x, y, w, 96); c.fillStyle = '#a96a45'; c.fillRect(x, y, w, 46); c.fillStyle = '#5d3520'; c.fillRect(x, y + 88, w, 8); c.fillRect(x, y + 44, w, 5);
  for (let i = 0; i < 8; i++) panel(c, x + 8 + i * 148, y, 16, 90, '#6b3f26', { line: 2 });
  // Sahne: perde, podyum
  const s = STAGE; panel(c, s.x - 18, y + 4, s.w + 36, 92, '#7d1717');
  for (let i = 0; i < 17; i++) { c.fillStyle = i % 2 ? '#a32a26' : '#8d1f1c'; c.fillRect(s.x - 16 + i * 29.1, y + 6, 15, 88); }
  for (let i = 0; i < 8; i++) { c.fillStyle = '#f2c230'; c.beginPath(); c.arc(s.x + 11 + i * 62, y + 8, 31, 0, PI); c.fill(); c.strokeStyle = INK; c.lineWidth = 2; c.stroke(); }
  shade(c, s.x, s.y + s.h - 4, s.w, 22, 0.3, 0); panel(c, s.x, s.y - 4, s.w, s.h - 18, '#c58a4e'); rows(c, s.x + 3, s.y, s.w - 6, s.h - 24, 24, 'rgba(66,34,14,.4)'); panel(c, s.x, s.y + s.h - 24, s.w, 24, '#6b3f26');
  for (let i = 0; i < 9; i++) shape(c, [[s.x + 14 + i * 51, s.y + s.h - 12], [s.x + 30 + i * 51, s.y + s.h - 21], [s.x + 46 + i * 51, s.y + s.h - 12], [s.x + 30 + i * 51, s.y + s.h - 3]], '#f2c230');
  // Oyun pisti: büyük kilim
  const f = FLOOR; shade(c, f.x + 4, f.y + 6, f.w, f.h, 0.2, 0);
  for (const [m, color] of [[0, '#8d1f1c'], [13, '#f4ecd6'], [19, '#23446b'], [48, '#f2c230'], [53, '#a32a26']]) { c.fillStyle = color; c.fillRect(f.x + m, f.y + m, f.w - m * 2, f.h - m * 2); }
  for (let i = 0; i < 20; i++) for (const yy of [f.y + 33, f.y + f.h - 33]) shape(c, [[f.x + 30 + i * 23, yy], [f.x + 41 + i * 23, yy - 9], [f.x + 52 + i * 23, yy], [f.x + 41 + i * 23, yy + 9]], i % 2 ? '#f2c230' : '#f4ecd6');
  for (const [k, color] of [[0, '#23446b'], [14, '#f2c230'], [22, '#a32a26'], [44, '#f4ecd6'], [52, '#23446b']]) shape(c, [[f.x + 90 + k * 1.7, f.y + f.h / 2], [f.x + f.w / 2, f.y + 58 + k], [f.x + f.w - 90 - k * 1.7, f.y + f.h / 2], [f.x + f.w / 2, f.y + f.h - 58 - k]], color);
  c.strokeStyle = '#f4ecd6'; c.lineWidth = 3; c.beginPath(); for (let i = 0; i <= 24; i++) { const yy = f.y + 6 + i * 11.2; c.moveTo(f.x - 11, yy); c.lineTo(f.x, yy); c.moveTo(f.x + f.w, yy); c.lineTo(f.x + f.w + 11, yy); } c.stroke();
  // Kumarhaneye geçit
  panel(c, x - 4, HAN.west.y + 32, 190, 78, '#8d1f1c', { line: 0 }); c.fillStyle = '#f2c230'; for (const yy of [38, 100]) c.fillRect(x - 4, HAN.west.y + yy, 190, 4); c.fillRect(x + 182, HAN.west.y + 32, 4, 78); shape(c, [[x + 24, HAN.west.y + 71], [x + 42, HAN.west.y + 58], [x + 42, HAN.west.y + 84]], '#f2c230'); write(c, 'KUMARHANE', x + 112, HAN.west.y + 73, 28, '#f8ecd2', { gap: 1 });
  // Çalgı rafı, dolap, mahzen kapağı
  panel(c, 168, y + 76, 230, 10, '#6b3f26', { line: 2 });
  panel(c, 1060, y + 2, 104, 112, '#7a4a26'); c.fillStyle = '#17100c'; c.fillRect(1104, y + 14, 18, 94); shape(c, [[1066, y + 10], [1104, y + 16], [1104, y + 104], [1066, y + 110]], '#a5683a', 3); panel(c, 1122, y + 10, 38, 100, '#a5683a'); oval(c, 1097, y + 62, 3.5, 3.5, '#f2c230'); oval(c, 1129, y + 62, 3.5, 3.5, '#f2c230');
  cellarHole(c, HATCH.x, HATCH.y, HATCH.w, HATCH.h); shape(c, [[HATCH.x - 8, HATCH.y - 34], [HATCH.x + HATCH.w + 8, HATCH.y - 34], [HATCH.x + HATCH.w, HATCH.y], [HATCH.x, HATCH.y]], '#8a5a34', 3); write(c, 'MAHZEN', HATCH.x + 54, HATCH.y - 16, 19, '#f4ecd6', { gap: 1 });
  // Masalar ve bilek güreşi masası
  for (const q of TABLES) { shade(c, q.x + 4, q.y + 14, q.w, q.h, 0.28); panel(c, q.x, q.y - 8, q.w, q.h, '#8a5a34', { r: 8 }); c.fillStyle = '#6b3f26'; c.fillRect(q.x + 2, q.y + q.h - 20, q.w - 4, 10); for (let k = 0; k < 3; k++) { panel(c, q.x + 18 + k * 38, q.y + 6 + (k % 2) * 8, 15, 19, '#d9c9a4', { r: 3, line: 2 }); oval(c, q.x + 25.500 + k * 38, q.y + 6 + (k % 2) * 8, 6, 3, '#fffbe8'); } }
  shade(c, ARM.x + 4, ARM.y + 14, ARM.w, ARM.h, 0.3); panel(c, ARM.x, ARM.y - 6, ARM.w, ARM.h, '#c58a4e', { r: 26 }); c.strokeStyle = '#d23c36'; c.lineWidth = 3; c.beginPath(); c.moveTo(ARM.x + ARM.w / 2, ARM.y - 4); c.lineTo(ARM.x + ARM.w / 2, ARM.y + ARM.h - 8); c.stroke();
  for (const q of ARM.seats) { oval(c, q.x, q.y + 9, 24, 17, 'rgba(38,20,10,.3)'); c.beginPath(); c.ellipse(q.x, q.y + 2, 22, 16, 0, 0, TAU); c.fillStyle = '#6b3f26'; c.fill(); c.strokeStyle = INK; c.lineWidth = 3; c.stroke(); }
  write(c, 'BİLEK GÜREŞİ', ARM.x + ARM.w / 2, ARM.y - 34, 23, 'rgba(255,236,206,.85)', { gap: 1 });
  for (const q of BARRELS) barrel(c, q.x, q.y, q.r);
  // Alçak görünen yan ve ön duvarlar
  c.fillStyle = '#4a2a18'; for (const [a, b] of [[y, HAN.west.y], [HAN.west.y + HAN.west.h, y + h]]) c.fillRect(x, a, 26, b - a); c.fillRect(x + w - 26, y, 26, HAN.side.y - y); c.fillRect(x + w - 26, HAN.side.y + HAN.side.h, 26, y + h - HAN.side.y - HAN.side.h); c.fillRect(x, y + h - 26, HAN.door.x - x, 26); c.fillRect(HAN.door.x + HAN.door.w, y + h - 26, x + w - HAN.door.x - HAN.door.w, 26);
  c.fillStyle = '#7a4a2e'; c.fillRect(x + 5, y + 5, 16, HAN.west.y - y - 8); c.fillRect(x + 5, HAN.west.y + HAN.west.h + 4, 16, y + h - HAN.west.y - HAN.west.h - 9); c.fillRect(x + w - 21, y + 5, 16, HAN.side.y - y - 8); c.fillRect(x + w - 21, HAN.side.y + HAN.side.h + 4, 16, y + h - HAN.side.y - HAN.side.h - 9); c.fillRect(x + 5, y + h - 21, HAN.door.x - x - 8, 16); c.fillRect(HAN.door.x + HAN.door.w + 4, y + h - 21, x + w - HAN.door.x - HAN.door.w - 9, 16);
  panel(c, HAN.door.x + 14, y + h - 20, HAN.door.w - 28, 26, '#7d1717', { r: 3, line: 2 }); write(c, 'BUYRUN', HAN.door.x + HAN.door.w / 2, y + h - 6, 18, '#f4ecd6', { gap: 2 });
});

// --- muhtarlık ----------------------------------------------------------------------------------------------------

add(MUHTAR.x - 10, MUHTAR.y - 10, MUHTAR.w + 20, MUHTAR.h + 20, (c) => {
  const { x, y, w, h, door } = MUHTAR;
  c.beginPath(); c.rect(x, y - 4, w, h + 4); c.clip();
  c.fillStyle = '#e4dfcd'; c.fillRect(x, y, w, h); for (let r = 0; r * 54 < h - 92; r++) for (let k = 0; k < 9; k++) if ((r + k) % 2) { c.fillStyle = '#c9d3c2'; c.fillRect(x + k * 54, y + 92 + r * 54, 54, min(54, h - 92 - r * 54)); }
  c.fillStyle = '#f0e8d2'; c.fillRect(x, y, w, 58); c.fillStyle = '#86b39f'; c.fillRect(x, y + 56, w, 40); c.fillStyle = '#3f6f5f'; c.fillRect(x, y + 54, w, 5); c.fillStyle = '#4c5f58'; c.fillRect(x, y + 88, w, 8);
  // Duvardaki mahalle haritası, saat
  panel(c, x + 170, y + 8, 124, 70, '#f8efd9', { line: 3 }); c.fillStyle = '#a5bb74'; c.fillRect(x + 250, y + 12, 40, 26); c.fillRect(x + 260, y + 50, 30, 24); c.fillStyle = '#666e79'; c.fillRect(x + 173, y + 40, 118, 7); c.fillStyle = '#c4623e'; c.fillRect(x + 178, y + 14, 30, 20); c.fillRect(x + 200, y + 52, 14, 14); c.fillStyle = '#50996a'; c.fillRect(x + 222, y + 53, 28, 16); oval(c, x + 229, y + 27, 5, 5, '#4fa3bf');
  oval(c, x + 338, y + 34, 21, 21, INK); oval(c, x + 338, y + 34, 17.500, 17.500, PAPER); c.strokeStyle = INK; c.lineWidth = 3; c.beginPath(); c.moveTo(x + 338, y + 34); c.lineTo(x + 338, y + 22); c.moveTo(x + 338, y + 34); c.lineTo(x + 346, y + 38); c.stroke();
  // Dosya dolabı (geçit), masa, klasör rafı
  panel(c, x + 28, y - 2, 84, 112, '#8794a3'); for (let i = 0; i < 4; i++) { panel(c, x + 34, y + 4 + i * 26, i === 2 ? 60 : 72, 22, '#a4b0bd', { line: 2 }); panel(c, x + 56, y + 9 + i * 26, 26, 8, PAPER, { line: 1.5 }); } c.fillStyle = '#10151a'; c.fillRect(x + 96, y + 56, 11, 22);
  shade(c, 1236, 1420, 210, 50); panel(c, 1230, 1396, 210, 40, '#a5683a'); panel(c, 1230, 1434, 210, 24, '#7a4a26'); panel(c, 1250, 1404, 46, 26, PAPER, { line: 2 }); panel(c, 1306, 1402, 40, 24, '#f8dc6b', { line: 2 }); panel(c, 1392, 1392, 16, 26, '#7a4a26', { r: 5, line: 2 }); c.fillStyle = STAMP; c.fillRect(1386, 1416, 28, 6);
  panel(c, 1280, 1437, 110, 19, PAPER, { r: 3, line: 2 }); write(c, 'MUHTAR', 1335, 1448, 17, INK, { gap: 1 });
  panel(c, 1480, 1350, 62, 188, '#6b4630'); for (let r = 0; r < 5; r++) for (let i = 0; i < 4; i++) { c.fillStyle = ['#c9a24b', '#8a5a7a', '#4e8a78', '#b5604c', '#5d7ba6'][(r * 3 + i) % 5]; c.fillRect(1487 + i * 13, 1358 + r * 36, 11, 28); }
  c.fillStyle = '#2d5447'; c.fillRect(x, y, 26, h); c.fillRect(x + w - 26, y, 26, h); c.fillRect(x, y + h - 26, door.x - x, 26); c.fillRect(door.x + door.w, y + h - 26, x + w - door.x - door.w, 26);
  c.fillStyle = '#4c7a69'; c.fillRect(x + 5, y + 5, 16, h - 10); c.fillRect(x + w - 21, y + 5, 16, h - 10); c.fillRect(x + 5, y + h - 21, door.x - x - 9, 16); c.fillRect(door.x + door.w + 4, y + h - 21, x + w - door.x - door.w - 9, 16);
});

// --- mahzen ----------------------------------------------------------------------------------------------------------

add(WEST, H + 40, W - WEST, DEEP - H, (c, [x0, y0, x1, y1]) => { c.fillStyle = '#0d0a10'; c.fillRect(x0, max(y0, H + 40), x1 - x0, y1 - max(y0, H + 40)); });
add(CELLAR.x - 10, CELLAR.y, CELLAR.w + 20, CELLAR.h + 20, (c, t) => {
  c.beginPath(); c.rect(CELLAR.x, CELLAR.y + 40, CELLAR.w, CELLAR.h - 40); c.clip();
  cobble(c, t, '#4d4552', ['#6f6674', '#665d6b', '#796f7d'], 70, 48);
  for (let i = 0; i < 26; i++) { const x = CELLAR.x + pick(i, 41) * CELLAR.w, y = CELLAR.y + 80 + pick(i, 42) * (CELLAR.h - 100); oval(c, x, y, 30 + pick(i, 43) * 30, 14, 'rgba(60,90,110,.25)'); }
});
const stone = (c, q) => { // yerden yüksek duvar: üstü açık, önü koyu taş
  c.fillStyle = 'rgba(0,0,0,.35)'; c.fillRect(q.x + 4, q.y + 12, q.w, q.h + 6);
  panel(c, q.x, q.y - 14, q.w, q.h + 14, '#3f3645'); c.fillStyle = '#8a7f8f'; c.fillRect(q.x + 1.500, q.y - 12.500, q.w - 3, q.h - 9);
  c.strokeStyle = 'rgba(40,30,46,.5)'; c.lineWidth = 2; c.beginPath(); if (q.w > q.h) for (let x = q.x + 40; x < q.x + q.w; x += 46) { c.moveTo(x, q.y - 12); c.lineTo(x, q.y + q.h); } else for (let y = q.y + 24; y < q.y + q.h - 24; y += 40) { c.moveTo(q.x, y); c.lineTo(q.x + q.w, y); } c.stroke();
};
[...MAZE].sort((a, b) => a.y + a.h - b.y - b.h).forEach((q) => add(q.x - 6, q.y - 20, q.w + 16, q.h + 44, (c) => stone(c, q)));
for (const q of [[CELLAR.x - 22, CELLAR.y + 40, CELLAR.w + 44, 40], [CELLAR.x - 22, CELLAR.y + CELLAR.h - 20, CELLAR.w + 44, 40], [CELLAR.x - 22, CELLAR.y + 40, 40, CELLAR.h], [CELLAR.x + CELLAR.w - 18, CELLAR.y + 40, 40, CELLAR.h]].map(([x, y, w, h]) => ({ x, y, w, h }))) add(q.x - 6, q.y - 20, q.w + 16, q.h + 44, (c) => stone(c, q));
{
  const a = cellAt(0, 0), b = cellAt(10, 5);
  add(a.x - 70, a.y - 70, 140, 140, (c) => { for (let i = 0; i < 5; i++) panel(c, a.x - 46 + i * 4, a.y + 34 - i * 19, 92 - i * 8, 18, ['#6d5238', '#8a6a48', '#a5835a', '#c7a375', '#e6c594'][i], { r: 2 }); write(c, 'HAN', a.x, a.y + 2, 24, INK); });
  add(b.x - 70, b.y - 70, 140, 140, (c) => { oval(c, b.x, b.y + 4, 54, 42, '#b9d3dd'); oval(c, b.x, b.y + 4, 40, 30, '#e4f1f3'); c.strokeStyle = '#a5683a'; c.lineWidth = 6; c.beginPath(); c.moveTo(b.x - 14, b.y - 64); c.lineTo(b.x - 14, b.y + 18); c.moveTo(b.x + 14, b.y - 64); c.lineTo(b.x + 14, b.y + 18); for (let i = 0; i < 6; i++) { c.moveTo(b.x - 14, b.y - 54 + i * 14); c.lineTo(b.x + 14, b.y - 54 + i * 14); } c.stroke(); });
}

// --- ayrı duran resimler: [genişlik, boy, çizen]. Dibi alttadır ------------------------------------------------------------

export const ROOFS = {
  han: { box: [HAN.x - 24, HAN.y - 46, HAN.w + 100, HAN.h + 60], foot: HAN.y + HAN.h, paint(c) {
    const { x, y, w, h, front: f, door, side } = HAN, top = y + h - f;
    // Yan kapının tentesi
    for (let i = 0; i < 6; i++) { c.fillStyle = i % 2 ? PAPER : '#a32a26'; c.fillRect(x + w - 4, side.y + i * 25, 62, 25); } panel(c, x + w - 4, side.y, 62, 150, 'transparent', { r: 4 });
    shade(c, x + 8, y + h - 6, w, 18, 0.25);
    panel(c, x, top, w, f, '#b98552'); rows(c, x, top, w, f, 24, 'rgba(66,34,14,.35)');
    for (const px of [x + 4, x + 220, door.x - 30, door.x + door.w + 12, x + w - 230, x + w - 24]) panel(c, px, top, 18, f, '#6b3f26', { line: 2.5 });
    panel(c, door.x, top + 6, door.w, f - 6, '#2a1710'); c.fillStyle = 'rgba(255,182,72,.5)'; c.fillRect(door.x + 3, top + 9, door.w - 6, f - 12); for (const k of [0, 1]) shape(c, k ? [[door.x + door.w, top + 6], [door.x + door.w - 30, top + 16], [door.x + door.w - 30, y + h - 8], [door.x + door.w, y + h]] : [[door.x, top + 6], [door.x + 30, top + 16], [door.x + 30, y + h - 8], [door.x, y + h]], '#8a3f2a', 3);
    for (const wx of HAN_WINDOWS) { panel(c, wx, top + 28, 74, 52, '#f6c667'); c.fillStyle = INK; c.fillRect(wx + 35, top + 28, 4, 52); c.fillRect(wx, top + 52, 74, 4); }
    tiles(c, x - 22, y - 40, w + 44, top - y + 44);
    panel(c, x + 150, y + 30, 50, 60, '#a45b45'); panel(c, x + 143, y + 22, 64, 14, '#c07a60');
    panel(c, door.x - 120, top - 34, door.w + 240, 58, '#17594a', { r: 9, line: 4 }); panel(c, door.x - 111, top - 26, door.w + 222, 42, '#17594a', { r: 6, line: 2.5, stroke: '#f2c230' }); write(c, 'KIRIK MÜHÜR HANI', door.x + door.w / 2, top - 3, 39, '#f8dc6b', { gap: 2 });
  } },
  muhtar: { box: [MUHTAR.x - 22, MUHTAR.y - 36, MUHTAR.w + 44, MUHTAR.h + 50], foot: MUHTAR.y + MUHTAR.h, paint(c) {
    const { x, y, w, h, front: f, door } = MUHTAR, top = y + h - f;
    shade(c, x + 8, y + h - 6, w, 18, 0.25); panel(c, x, top, w, f, '#f0e8d2'); c.fillStyle = '#86b39f'; c.fillRect(x + 2, y + h - 40, w - 4, 38);
    panel(c, door.x, top + 14, door.w, f - 14, '#24382f'); for (const k of [0, 1]) panel(c, door.x + (k ? door.w - 34 : 0), top + 14, 34, f - 14, '#2f7560'); 
    for (const wx of MUHTAR_WINDOWS) { panel(c, wx, top + 24, 62, 48, '#9fc4cf'); c.fillStyle = INK; c.fillRect(wx + 29, top + 24, 4, 48); c.fillRect(wx, top + 46, 62, 4); }
    tiles(c, x - 18, y - 32, w + 36, top - y + 38, ['#5f7f8f', '#527181', '#6f8f9f']);
    panel(c, door.x - 40, top - 18, door.w + 80, 40, PAPER, { r: 6 }); write(c, 'MUHTARLIK', door.x + door.w / 2, top + 3, 30, INK, { gap: 2 });
  } },
};
const HAN_WINDOWS = [HAN.x + 60, HAN.x + 300, HAN.x + 730, HAN.x + 940], MUHTAR_WINDOWS = [MUHTAR.x + 48, MUHTAR.x + MUHTAR.w - 112];
export const ROOF_GLOW = { han: [...HAN_WINDOWS.map((x) => [x, HAN.y + HAN.h - HAN.front + 28, 74, 52]), [HAN.door.x + 31, HAN.y + HAN.h - HAN.front + 25, HAN.door.w - 62, HAN.front - 27]], muhtar: MUHTAR_WINDOWS.map((x) => [x, MUHTAR.y + MUHTAR.h - MUHTAR.front + 24, 62, 48]) };

export const SPRITES = {
  // Ağaç: gövde ve üç kat yaprak
  ağaç: [190, 230, (c) => { oval(c, 98, 214, 52, 14, 'rgba(38,34,20,.22)'); panel(c, 85, 140, 22, 74, '#8a5a34', { r: 5 }); for (const [x, y, r, f] of [[95, 92, 82, '#4c8c46'], [62, 78, 44, '#5a9c50'], [126, 72, 46, '#5a9c50'], [92, 50, 44, '#73b161']]) { c.beginPath(); for (let i = 0; i <= 16; i++) { const a = (i / 16) * TAU, k = r * (i % 2 ? 0.9 : 1.04); c.lineTo(x + cos(a) * k, y + sin(a) * k * 0.86); } c.closePath(); c.fillStyle = f; c.fill(); if (r > 60) { c.strokeStyle = INK; c.lineWidth = 3; c.lineJoin = 'round'; c.stroke(); } } for (let i = 0; i < 12; i++) oval(c, 40 + pick(i, 51) * 112, 34 + pick(i, 52) * 100, 6, 3.500, 'rgba(255,255,255,.28)'); }],
  lamba: [60, 200, (c) => { oval(c, 32, 188, 18, 6, 'rgba(38,34,20,.25)'); panel(c, 26, 52, 8, 134, '#3a4654', { line: 2.5 }); panel(c, 20, 174, 20, 14, '#3a4654', { r: 3, line: 2.5 }); shape(c, [[16, 22], [44, 22], [38, 54], [22, 54]], '#fbe9ae', 3); shape(c, [[10, 22], [30, 4], [50, 22]], '#3a4654', 3); }],
  kule: [180, 400, (c) => {
    shade(c, 34, 376, 124, 22, 0.25); panel(c, 28, 130, 124, 260, '#efe2c0'); rows(c, 30, 130, 120, 260, 37, 'rgba(120,96,56,.4)'); for (let r = 0; r < 7; r++) cols(c, 30 + (r % 2 ? 20 : 0), 130 + r * 37, 118 - (r % 2 ? 20 : 0), 37, 40, 'rgba(120,96,56,.4)');
    panel(c, 18, 372, 144, 20, '#d1bf95'); panel(c, 18, 122, 144, 18, '#d1bf95'); panel(c, 36, 78, 108, 46, '#efe2c0'); for (const x of [46, 76, 106]) { c.beginPath(); c.moveTo(x, 122); c.lineTo(x, 98); c.arc(x + 13, 98, 13, PI, 0); c.lineTo(x + 26, 122); c.closePath(); c.fillStyle = '#3a4654'; c.fill(); c.strokeStyle = INK; c.lineWidth = 2; c.stroke(); }
    shape(c, [[26, 80], [90, 14], [154, 80]], '#5f7f8f', 3); c.fillStyle = '#f2c230'; c.beginPath(); c.arc(90, 12, 8, 0, TAU); c.fill(); c.lineWidth = 3; c.stroke();
    oval(c, 90, 194, 47, 47, INK); oval(c, 90, 194, 42, 42, '#fffaf0'); panel(c, 70, 318, 40, 54, '#8a3f2a'); panel(c, 72, 262, 36, 34, '#9fc4cf');
  }],
  pano: [310, 190, (c) => { for (const x of [36, 262]) panel(c, x, 40, 14, 144, '#6b3f26'); shade(c, 30, 176, 252, 12, 0.2); panel(c, 12, 12, 286, 134, '#8a5a34', { r: 5 }); panel(c, 21, 21, 268, 116, '#f8efd9', { line: 2 }); shape(c, [[0, 14], [155, -2], [310, 14], [310, 24], [0, 24]], '#5f7f8f', 3); }],
  simit: [210, 210, (c) => { shade(c, 34, 190, 150, 14, 0.25); for (const x of [58, 152]) { oval(c, x, 180, 22, 22, INK); oval(c, x, 180, 14, 14, '#c58a4e'); } panel(c, 28, 104, 154, 66, '#d23c36', { r: 6 }); panel(c, 36, 60, 138, 48, 'rgba(214,236,240,.85)', { r: 4 }); for (let i = 0; i < 8; i++) { c.strokeStyle = '#b5662a'; c.lineWidth = 7; c.beginPath(); c.arc(54 + (i % 4) * 34, 76 + floor(i / 4) * 19, 8, 0, TAU); c.stroke(); } write(c, 'TAZE SİMİT', 105, 139, 26, '#f8dc6b'); for (let i = 0; i < 7; i++) { c.fillStyle = i % 2 ? PAPER : '#d23c36'; c.beginPath(); c.moveTo(15 + i * 26, 26); c.lineTo(41 + i * 26, 26); c.lineTo(41 + i * 26, 42); c.arc(28 + i * 26, 42, 13, 0, PI); c.closePath(); c.fill(); c.strokeStyle = INK; c.lineWidth = 2; c.stroke(); } }],
  kuyu: [160, 210, (c) => { oval(c, 82, 176, 66, 28, 'rgba(38,34,20,.25)'); for (const x of [24, 124]) panel(c, x, 60, 12, 100, '#7a4a26'); c.beginPath(); c.ellipse(80, 142, 56, 30, 0, 0, TAU); c.fillStyle = '#10151a'; c.fill(); c.lineWidth = 12; c.strokeStyle = '#b7ad99'; c.stroke(); c.beginPath(); c.moveTo(18, 142); c.lineTo(18, 164); c.bezierCurveTo(24, 204, 136, 204, 142, 164); c.lineTo(142, 142); c.bezierCurveTo(136, 182, 24, 182, 18, 142); c.fillStyle = '#978d7a'; c.fill(); c.lineWidth = 3; c.strokeStyle = INK; c.stroke(); panel(c, 30, 72, 100, 10, '#a5683a', { r: 4, line: 2 }); c.strokeStyle = '#d9c9a4'; c.lineWidth = 4; c.beginPath(); c.moveTo(80, 82); c.lineTo(80, 138); c.stroke(); tiles(c, 6, 14, 148, 50); }],
  korkuluk: [120, 170, (c) => { oval(c, 60, 158, 26, 8, 'rgba(38,34,20,.25)'); panel(c, 56, 60, 8, 98, '#7a4a26', { line: 2 }); panel(c, 10, 74, 100, 8, '#7a4a26', { line: 2 }); shape(c, [[24, 68], [96, 68], [84, 128], [36, 128]], '#5d7ba6', 3); oval(c, 60, 46, 22, 22, INK); oval(c, 60, 46, 19, 19, '#efe0a4'); shape(c, [[24, 34], [96, 34], [78, 28], [70, 4], [48, 6], [42, 28]], '#c98a3b', 3); c.fillStyle = INK; for (const x of [52, 68]) { c.fillRect(x - 4, 42, 8, 3); c.fillRect(x - 1.500, 39, 3, 9); } c.lineWidth = 2; c.beginPath(); c.arc(60, 52, 7, 0.2, PI - 0.2); c.stroke(); }],
  fıçı: [70, 80, (c) => barrel(c, 35, 44, 26)],
  kutu: [70, 120, (c) => { oval(c, 36, 104, 26, 9, 'rgba(20,12,6,.35)'); panel(c, 30, 66, 10, 38, '#6b3f26', { line: 2 }); panel(c, 6, 26, 58, 46, '#17594a', { r: 6 }); c.fillStyle = INK; c.fillRect(20, 34, 30, 6); write(c, 'İSTEK', 35, 56, 21, '#f8dc6b'); }],
};
// Koca çınar: gövde ayrı, tepesi ayrı (altına girince saydamlaşır)
export const TRUNK = [220, 260, (c) => { oval(c, 112, 226, 96, 26, 'rgba(38,34,20,.25)'); c.beginPath(); c.moveTo(58, 0); c.bezierCurveTo(70, 90, 56, 150, 18, 222); c.quadraticCurveTo(60, 214, 74, 232); c.quadraticCurveTo(110, 214, 140, 234); c.quadraticCurveTo(164, 214, 206, 224); c.bezierCurveTo(158, 150, 152, 90, 166, 0); c.closePath(); c.fillStyle = '#9a6f48'; c.fill(); c.lineWidth = 4; c.strokeStyle = INK; c.stroke(); c.strokeStyle = 'rgba(70,40,16,.45)'; c.lineWidth = 3; c.beginPath(); for (const [x, k] of [[82, 6], [100, -4], [136, 5], [150, 10]]) { c.moveTo(x, 10); c.quadraticCurveTo(x + k, 90, x - k, 190); } c.stroke(); c.beginPath(); c.moveTo(82, 218); c.bezierCurveTo(74, 130, 144, 130, 138, 218); c.closePath(); c.fillStyle = '#1b110a'; c.fill(); c.strokeStyle = '#6b4327'; c.lineWidth = 7; c.stroke(); for (const x of [102, 120]) oval(c, x, 182, 4, 4, '#f8dc6b');
  const g = c.createLinearGradient(0, 0, 0, 80); g.addColorStop(0, '#000'); g.addColorStop(1, 'rgba(0,0,0,0)'); c.globalCompositeOperation = 'destination-out'; c.fillStyle = g; c.fillRect(0, 0, 220, 80); // üstü yapraklara karışır
}];
export const CANOPY = [700, 520, (c) => {
  for (const [x, y, r, f, line] of [[350, 270, 215, '#3f7a3f', 5], [262, 296, 128, '#4c8c46', 0], [446, 290, 130, '#4c8c46', 0], [350, 196, 138, '#5a9c50', 0], [280, 204, 78, '#6bab5a', 0], [430, 178, 78, '#6bab5a', 0], [350, 330, 96, '#5a9c50', 0]]) { const n = round(r / 13), at = (a, k) => [x + cos(a) * r * k * 1.22, y + sin(a) * r * k]; c.beginPath(); c.moveTo(...at(0, 0.95)); for (let i = 1; i <= n; i++) c.quadraticCurveTo(...at(((i - 0.5) / n) * TAU, 1.12), ...at((i / n) * TAU, 0.95)); c.closePath(); c.fillStyle = f; c.fill(); if (line) { c.lineWidth = line; c.lineJoin = 'round'; c.strokeStyle = INK; c.stroke(); } }
  for (let i = 0; i < 70; i++) { const a = pick(i, 61) * TAU, d = Math.sqrt(pick(i, 62)); oval(c, 350 + cos(a) * d * 240, 262 + sin(a) * d * 180, 10, 5.500, i % 3 ? 'rgba(255,255,255,.16)' : 'rgba(20,50,20,.22)'); }
}];
