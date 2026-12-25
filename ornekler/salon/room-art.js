// Salonun değişmeyen çizimi: zemin, duvar, tezgâhlar, minder, halılar. Bir kez çizilir, saklanır.
import { BENCHES, BENCH_H, BIN, BINS, DESKS, FLOOR, FRONT, H, MATS, RANGE, RING, RUGS, SEAT, TEA, W, WALL } from './plan.js';

const INK = '#1c2430', PAPER = '#f3f6f5', STAMP = '#4b2ba0', TAU = Math.PI * 2;
export const FONT = '"Barlow Condensed", "Arial Narrow", sans-serif', TYPE = '"Courier Prime", "Courier New", monospace';
export const SIDES = ['#4b2ba0', '#b92525'];
const { sin, cos, PI } = Math;
const pick = (i, k) => { const v = sin(i * 127.1 + k * 311.7) * 43758.5453; return v - Math.floor(v); };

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
const shade = (ctx, x, y, w, h, a = 0.16) => { ctx.fillStyle = `rgba(38,34,20,${a})`; ctx.beginPath(); ctx.roundRect(x, y, w, h, 8); ctx.fill(); };
const shape = (ctx, points, fill) => { ctx.beginPath(); points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.closePath(); ctx.fillStyle = fill; ctx.fill(); };

export function paintRoom(ctx, posters) {
  floor(ctx);
  wall(ctx);
  teaHouse(ctx);
  desks(ctx);
  range(ctx);
  ring(ctx);
  BENCHES.forEach((b) => bench(ctx, b));
  RUGS.forEach((r) => rug(ctx, r));
  MATS.forEach((m) => mat(ctx, m, posters));
  BINS.forEach((b) => bin(ctx, b));
  // Yan duvarlar ve ön kenar
  ctx.fillStyle = '#3f6f5f';
  ctx.fillRect(0, 0, FLOOR.x0, H + 4); ctx.fillRect(FLOOR.x1, 0, W + 4 - FLOOR.x1, H + 4); ctx.fillRect(0, FLOOR.y1, W + 4, H + 4 - FLOOR.y1);
  ctx.fillStyle = '#2d5447';
  ctx.fillRect(FLOOR.x0 - 5, WALL, 5, FLOOR.y1 - WALL + 5); ctx.fillRect(FLOOR.x1, WALL, 5, FLOOR.y1 - WALL + 5); ctx.fillRect(FLOOR.x0 - 5, FLOOR.y1, FLOOR.x1 - FLOOR.x0 + 10, 5);
  for (const b of BINS) { ctx.fillStyle = '#20292f'; ctx.fillRect(b.side ? FLOOR.x1 : FLOOR.x0 - 22, b.y - BIN.half, 22, BIN.half * 2); }
}

function floor(ctx) {
  ctx.fillStyle = '#e9e4d3';
  ctx.fillRect(0, 0, W, H);
  const S = 78;
  for (let y = WALL, r = 0; y < H; y += S, r++) for (let x = 0, c = 0; x < W; x += S, c++) {
    ctx.fillStyle = (r + c) % 2 ? '#dde0cf' : pick(r * 40 + c, 1) > 0.5 ? '#ece8d9' : '#e8e2d0';
    ctx.fillRect(x, y, S, S);
  }
  // Karo mozaik benekleri
  for (const [color, n, k] of [['#b9b8a2', 1500, 3], ['#cdb48f', 700, 5], ['#9fb3a4', 700, 7]]) {
    ctx.fillStyle = color;
    ctx.globalAlpha = 0.55;
    ctx.beginPath();
    for (let i = 0; i < n; i++) { const x = pick(i, k) * W, y = WALL + pick(i, k + 1) * (H - WALL), a = 1.2 + pick(i, k + 2) * 2.2; ctx.moveTo(x + a, y); ctx.ellipse(x, y, a, a * 0.7, i, 0, TAU); }
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.strokeStyle = 'rgba(92,88,66,.2)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let x = 0; x < W; x += S) { ctx.moveTo(x, WALL); ctx.lineTo(x, H); }
  for (let y = WALL; y < H; y += S) { ctx.moveTo(0, y); ctx.lineTo(W, y); }
  ctx.stroke();
  // Gişelerin önündeki yolluk ve sarı çizgi
  const [first, last] = [DESKS[0].x - 6, DESKS[2].x + DESKS[2].w + 6];
  ctx.fillStyle = '#2f7560'; ctx.fillRect(first, FRONT - 6, last - first, 126);
  ctx.strokeStyle = '#5a9c86'; ctx.lineWidth = 3; ctx.strokeRect(first + 9, FRONT + 5, last - first - 18, 106);
  ctx.fillStyle = '#f2c230'; ctx.fillRect(first, 332, last - first, 22);
  for (const x of [740, 1260]) write(ctx, 'SARI ÇİZGİDE BEKLEYİNİZ', x, 344, 19, INK, { gap: 2.5 });
  // Tavandaki lambaların yerdeki ışığı
  for (const [x, y] of [[330, 560], [1670, 560], [1000, 570], [330, 880], [1670, 880]]) {
    const g = ctx.createRadialGradient(x, y, 30, x, y, 330);
    g.addColorStop(0, 'rgba(255,252,226,.34)'); g.addColorStop(1, 'rgba(255,252,226,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x - 330, Math.max(WALL, y - 330), 660, 660);
  }
}

function wall(ctx) {
  ctx.fillStyle = '#f0e8d2'; ctx.fillRect(0, 0, W, 92);
  ctx.fillStyle = '#86b39f'; ctx.fillRect(0, 88, W, WALL - 88);
  ctx.fillStyle = '#3f6f5f'; ctx.fillRect(0, 86, W, 5);
  ctx.fillStyle = 'rgba(255,255,255,.14)'; ctx.fillRect(0, 96, W, 5);
  ctx.fillStyle = '#4c5f58'; ctx.fillRect(0, WALL - 11, W, 11);
  const g = ctx.createLinearGradient(0, WALL, 0, WALL + 34);
  g.addColorStop(0, 'rgba(38,34,20,.3)'); g.addColorStop(1, 'rgba(38,34,20,0)');
  ctx.fillStyle = g; ctx.fillRect(0, WALL, W, 34);
}

const planks = (ctx, x, w, y = 150) => {
  shade(ctx, x + 4, y + 20, w - 2, FRONT - y - 8);
  panel(ctx, x, y + 8, w, FRONT - y - 8, '#a5683a');
  ctx.strokeStyle = 'rgba(70,38,16,.5)'; ctx.lineWidth = 2;
  ctx.beginPath();
  for (let i = 1; i < Math.round(w / 44); i++) { const at = x + (i * w) / Math.round(w / 44); ctx.moveTo(at, y + 12); ctx.lineTo(at, FRONT - 2); }
  ctx.stroke();
  panel(ctx, x - 6, y - 6, w + 12, 16, '#c58a4e', { r: 3 });
};

function teaHouse(ctx) {
  const { x, w } = TEA;
  panel(ctx, x, 34, w, 124, '#6b4630');
  panel(ctx, x + 14, 78, w - 28, 8, '#a5683a', { line: 2 });
  // Rafta bardaklar ve kutular
  for (let i = 0; i < 9; i++) { const at = x + 34 + i * 32; if (i === 4) continue; ctx.fillStyle = i % 3 === 2 ? '#d8583f' : '#e9f0ee'; ctx.fillRect(at - 7, 60, 14, 18); ctx.fillStyle = i % 3 === 2 ? '#f8dc6b' : '#b9cfd0'; ctx.fillRect(at - 7, 66, 14, 4); }
  planks(ctx, x, w);
  // Semaver ve demlik tezgâhta
  const sx = x + 262;
  panel(ctx, sx - 20, 96, 40, 48, '#d9a441', { r: 10 });
  panel(ctx, sx - 13, 78, 26, 20, '#e9bd62', { r: 6 });
  ctx.fillStyle = INK; ctx.fillRect(sx - 27, 118, 9, 6);
  for (let i = 0; i < 4; i++) glass(ctx, x + 40 + i * 25, 134, 0.8);
  // Tente
  const n = 11, s = (w + 20) / n;
  for (let i = 0; i < n; i++) {
    const at = x - 10 + i * s;
    ctx.fillStyle = i % 2 ? PAPER : '#d23c36';
    ctx.beginPath(); ctx.moveTo(at, 6); ctx.lineTo(at + s, 6); ctx.lineTo(at + s, 40); ctx.arc(at + s / 2, 40, s / 2, 0, PI); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.stroke();
  }
  panel(ctx, x + w / 2 - 82, 4, 164, 32, '#17594a', { r: 6 });
  write(ctx, 'ÇAY OCAĞI', x + w / 2, 21, 25, '#f8dc6b', { gap: 1.5 });
  pad(ctx, TEA.pad, '#17594a');
}

export function glass(ctx, x, y, s = 1, left = 1) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.ellipse(0, 12, 14, 5, 0, 0, TAU); ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.stroke();
  const body = () => { ctx.beginPath(); ctx.moveTo(-8, -13); ctx.quadraticCurveTo(-3, -3, -7, 9); ctx.lineTo(7, 9); ctx.quadraticCurveTo(3, -3, 8, -13); ctx.closePath(); };
  body(); ctx.fillStyle = 'rgba(232,243,243,.92)'; ctx.fill();
  ctx.save(); body(); ctx.clip(); ctx.fillStyle = '#b8431a'; ctx.fillRect(-10, 9 - 17 * left, 20, 20); ctx.restore();
  body(); ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.stroke();
  ctx.restore();
}

// Üstünde durulacak yer: yerdeki kesik çizgili daire
function pad(ctx, { x, y, r }, color) {
  ctx.save();
  ctx.strokeStyle = color; ctx.globalAlpha = 0.75; ctx.lineWidth = 4; ctx.setLineDash([13, 9]);
  ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.stroke();
  ctx.restore();
}

function desks(ctx) {
  const x0 = DESKS[0].x, w = 780;
  panel(ctx, x0, 10, w, 148, '#c58a4e');
  DESKS.forEach((d, i) => {
    panel(ctx, d.x + 18, 54, d.w - 36, 100, '#2b3d45');
    ctx.fillStyle = '#3a525c'; ctx.fillRect(d.x + 20, 56, d.w - 40, 30);
    for (let k = 0; k < 5; k++) { ctx.fillStyle = ['#c9a24b', '#8a5a7a', '#4e8a78', '#b5604c', '#5d7ba6'][(k + i) % 5]; ctx.fillRect(d.x + 26 + k * 13, 58, 11, 28); } // klasörler
    panel(ctx, d.x + 38, 14, d.w - 76, 34, '#14181c', { r: 5 });
  });
  planks(ctx, x0, w);
  DESKS.forEach((d, i) => {
    panel(ctx, d.x + d.w / 2 - 44, 172, 88, 30, PAPER, { r: 3 });
    write(ctx, `GİŞE ${i + 1}`, d.x + d.w / 2, 188, 23, INK);
    pad(ctx, d.pad, '#bfe0d3');
    if (i) { ctx.fillStyle = INK; ctx.fillRect(d.x - 2, 12, 4, 146); }
  });
  note(ctx, DESKS[0].x + 42, 112, ['ÖĞLE', 'ARASI'], -0.08, '#f8dc6b');
  note(ctx, DESKS[2].x + 218, 112, ['SİSTEM', 'YOK'], 0.07, '#f5b5c6');
  note(ctx, DESKS[1].x + 42, 112, ['BOZUK', 'PARA YOK'], 0.05, PAPER);
}

function note(ctx, x, y, lines, tilt, color) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(tilt);
  panel(ctx, -33, -25, 66, 50, color, { line: 2 });
  lines.forEach((t, i) => write(ctx, t, 0, -9 + i * 20, 17, INK));
  ctx.fillStyle = 'rgba(255,255,255,.7)'; ctx.fillRect(-12, -30, 24, 9);
  ctx.restore();
}

function range(ctx) {
  const { x, w } = RANGE;
  panel(ctx, x, 10, w, 148, '#c8a06a');
  for (let i = 0; i < 260; i++) { ctx.fillStyle = i % 2 ? '#b98f58' : '#d6b27e'; ctx.fillRect(x + 6 + pick(i, 11) * (w - 14), 14 + pick(i, 12) * 136, 4, 3); }
  ctx.strokeStyle = '#5b6675'; ctx.lineWidth = 3;
  for (const y of RANGE.wires) { ctx.beginPath(); ctx.moveTo(x + 4, y); ctx.quadraticCurveTo(x + w / 2, y + 7, x + w - 4, y); ctx.stroke(); }
  planks(ctx, x, w);
  panel(ctx, x + w / 2 - 112, 168, 224, 34, STAMP, { r: 5 });
  write(ctx, 'DAMGA POLİGONU', x + w / 2, 186, 25, PAPER, { gap: 1 });
  const m = RANGE.mat;
  ctx.fillStyle = '#4b2ba0'; ctx.globalAlpha = 0.16; ctx.beginPath(); ctx.roundRect(m.x, m.y, m.w, m.h, 10); ctx.fill(); ctx.globalAlpha = 1;
  ctx.save(); ctx.strokeStyle = STAMP; ctx.globalAlpha = 0.7; ctx.lineWidth = 4; ctx.setLineDash([13, 9]); ctx.beginPath(); ctx.roundRect(m.x, m.y, m.w, m.h, 10); ctx.stroke(); ctx.restore();
}

function ring(ctx) {
  const { x, y, r } = RING;
  ctx.fillStyle = 'rgba(38,34,20,.2)'; ctx.beginPath(); ctx.arc(x, y + 17, r + 16, 0, TAU); ctx.fill();
  for (const [dy, a, color] of [[9, 14, '#8a5c1f'], [0, 14, '#ddb765'], [0, 5, '#c49a48'], [0, 2, '#f6f8f7']]) { ctx.fillStyle = color; ctx.beginPath(); ctx.arc(x, y + dy, r + a, 0, TAU); ctx.fill(); }
  ctx.strokeStyle = 'rgba(75,43,160,.8)'; ctx.lineWidth = 2.5;
  for (const k of [r - 12, r - 42]) { ctx.beginPath(); ctx.arc(x, y, k, 0, TAU); ctx.stroke(); }
  const text = 'MÜHÜR MİNDERİ ★ DÜŞEN SIRAYA GİRER ★ '.repeat(2), da = TAU / text.length;
  ctx.save(); ctx.translate(x, y); ctx.rotate(-PI / 2 * 0.62);
  for (const c of text) { write(ctx, c, 0, -(r - 27), 22, 'rgba(75,43,160,.85)'); ctx.rotate(da); }
  ctx.restore();
  // Ortadaki mühür: terazi
  ctx.strokeStyle = 'rgba(75,43,160,.32)'; ctx.fillStyle = 'rgba(75,43,160,.32)'; ctx.lineWidth = 6; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(x, y - 46); ctx.lineTo(x, y + 48); ctx.moveTo(x - 28, y + 50); ctx.lineTo(x + 28, y + 50); ctx.moveTo(x - 52, y - 32); ctx.lineTo(x + 52, y - 32); ctx.stroke();
  for (const k of [-1, 1]) {
    ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x + k * 52, y - 32); ctx.lineTo(x + k * 52 - 22, y + 8); ctx.moveTo(x + k * 52, y - 32); ctx.lineTo(x + k * 52 + 22, y + 8); ctx.stroke();
    ctx.beginPath(); ctx.arc(x + k * 52, y + 8, 24, 0, PI); ctx.fill();
  }
  ctx.lineCap = 'butt';
}

function bench(ctx, { x, y, seats }) {
  const w = seats * SEAT;
  shade(ctx, x + 6, y + 14, w - 2, BENCH_H);
  panel(ctx, x + 8, y + BENCH_H - 14, w - 16, 9, '#8794a3', { line: 2 });
  for (let i = 0; i < seats; i++) {
    const at = x + i * SEAT;
    panel(ctx, at + 5, y - 8, SEAT - 10, 26, '#c9591c', { r: 9 });
    panel(ctx, at + 4, y + 12, SEAT - 8, 32, '#ef7f33', { r: 9 });
  }
}

function rug(ctx, { x, y, w, h, team }) {
  const main = SIDES[team], deep = ['#33206f', '#7d1717'][team], gold = '#f2c660', cream = '#f4ecd6';
  shade(ctx, x + 3, y + 5, w, h, 0.14);
  ctx.strokeStyle = cream; ctx.lineWidth = 3;
  ctx.beginPath();
  for (let i = 0; i <= 19; i++) { const at = y + 5 + (i * (h - 10)) / 19; ctx.moveTo(x - 13, at + (i % 2 ? 2 : -2)); ctx.lineTo(x, at); ctx.moveTo(x + w + 13, at + (i % 2 ? 2 : -2)); ctx.lineTo(x + w, at); }
  ctx.stroke();
  ctx.fillStyle = main; ctx.fillRect(x, y, w, h);
  ctx.fillStyle = deep; ctx.fillRect(x + 12, y + 12, w - 24, h - 24);
  ctx.fillStyle = main; ctx.fillRect(x + 30, y + 30, w - 60, h - 60);
  // Kenar suyu: testere dişi, iki uçta baklavalar
  for (let i = 0; i < 26; i++) { const at = x + 14 + i * ((w - 28) / 26), s = (w - 28) / 26; shape(ctx, [[at, y + 29], [at + s / 2, y + 15], [at + s, y + 29]], i % 2 ? gold : cream); shape(ctx, [[at, y + h - 29], [at + s / 2, y + h - 15], [at + s, y + h - 29]], i % 2 ? gold : cream); }
  for (const cx of [x + 57, x + w - 57]) for (const [a, b, c] of [[25, 42, gold], [18, 31, deep], [11, 19, cream], [5, 9, main]]) shape(ctx, [[cx - a, y + h / 2], [cx, y + h / 2 - b], [cx + a, y + h / 2], [cx, y + h / 2 + b]], c);
  write(ctx, ['İKTİDAR', 'MUHALEFET'][team], x + w / 2, y + h / 2 + 2, [38, 33][team], cream, { gap: 1 });
}

function mat(ctx, { mode, x, y, w, h }, posters) {
  shade(ctx, x + 3, y + 6, w, h, 0.18);
  panel(ctx, x, y, w, h, '#5b4632', { r: 6 });
  ctx.strokeStyle = 'rgba(255,240,210,.22)'; ctx.lineWidth = 2; ctx.setLineDash([5, 5]); ctx.strokeRect(x + 5, y + 5, w - 10, h - 10); ctx.setLineDash([]);
  if (posters[mode]) { ctx.drawImage(posters[mode], x + 11, y + 11, w - 22, (w - 22) * 0.375 + 6); ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.strokeRect(x + 11, y + 11, w - 22, (w - 22) * 0.375 + 6); }
  write(ctx, { klasik: 'SUMO', pvp: 'PvP ARENA', ferman: 'FERMAN' }[mode], x + 14, y + h - 21, 25, '#f8efd9', { align: 'left' });
}

function bin(ctx, { side, x, y }) {
  const k = side ? -1 : 1, { half, depth, rim } = BIN, x0 = side ? x - depth : x;
  shade(ctx, x0 + 3, y - half - 4, depth, half * 2 + 20);
  ctx.fillStyle = '#cfd6d8'; ctx.fillRect(x0, y - half, depth, half * 2);
  // Tel örgü
  ctx.save(); ctx.beginPath(); ctx.rect(x0, y - half, depth, half * 2); ctx.clip();
  ctx.strokeStyle = 'rgba(60,72,84,.55)'; ctx.lineWidth = 2.5; ctx.beginPath();
  for (let i = -12; i < 22; i++) { ctx.moveTo(x0 + i * 16, y - half); ctx.lineTo(x0 + i * 16 + half * 2, y + half); ctx.moveTo(x0 + i * 16, y + half); ctx.lineTo(x0 + i * 16 + half * 2, y - half); }
  ctx.stroke();
  const g = ctx.createLinearGradient(x, 0, x + k * depth, 0);
  g.addColorStop(0, 'rgba(20,28,34,.75)'); g.addColorStop(1, 'rgba(20,28,34,0)');
  ctx.fillStyle = g; ctx.fillRect(x0, y - half, depth, half * 2);
  ctx.restore();
  for (const s of [-1, 1]) panel(ctx, x0, y + s * (half + rim / 2) - rim / 2, depth, rim, SIDES[side], { r: 4 });
}
