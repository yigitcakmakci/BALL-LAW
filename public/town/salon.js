// Hanın altındaki kumar salonunun değişmeyen çizimi: mermer, halılar, kadife perdeler, masaların kendisi.
// Fişler, kartlar, çark ve ayrıntılı masa ekranları felt.js ile screens.js'tedir.
import { BARBUT, CARD_TABLES, CASH, KITE, POKER, ROULETTE, SALON, SLOTS, SOFAS, TRACK } from './plan.js';
import { SPOTS, GRID } from './luck.js';
import { SNAILS } from './games.js';
import { INK, PAPER, SPRITES, TAU, add, cols, oval, panel, pick, rows, shade, shape, write } from './art.js';

const { sin, cos, floor, PI } = Math;
export const GOLD = '#f2c230', FELT = '#17594a', VELVET = '#a81c30', WINE = '#6d0f1c', TONES = { kırmızı: '#a32a26', siyah: '#1c2430', yeşil: '#2f8a5f' };
const BRASS = '#c9a24b', MARBLE = '#efe5d8', WOOD = '#4a2418';
const { x: X, y: Y, w: WIDE, h: TALL } = SALON, FOOT = Y + SALON.face, MID = X + WIDE / 2;

// --- masaların ortak parçaları -------------------------------------------------------------------

// Yarım ay masa: düz kenarı yukarıda. k: kenardan içeri pay
export function moon(c, { x, y, rx, ry }, k = 0) { c.beginPath(); c.moveTo(x - rx + k, y + k * 0.7); c.lineTo(x + rx - k, y + k * 0.7); c.ellipse(x, y + k * 0.7, rx - k, ry - k * 1.3, 0, 0, PI); c.closePath(); }
export const shoe = (c, x, y) => { panel(c, x, y, 34, 21, INK, { r: 4, line: 2 }); panel(c, x + 4, y + 3, 26, 14, '#4b2ba0', { r: 2, line: 1.5, stroke: PAPER }); }; // kart kutusu
export const rack = (c, x, y) => { panel(c, x, y, 58, 15, '#331b0e', { r: 4, line: 2 }); ['#a32a26', PAPER, '#2f5d8a', GOLD].forEach((tone, i) => panel(c, x + 4 + i * 13, y - 2, 11, 13, tone, { r: 3, line: 1.5 })); }; // dağıtanın fişleri
// Salyangoz: sağa gider, önü (0, 0)'da. step: 0-1 sürünme, tone: kabuğunun rengi
export function snail(c, tone, step = 0, n = '') {
  const s = sin(step * TAU) * 2.5;
  oval(c, -20, 1, 25, 4, 'rgba(20,30,16,.3)'); c.strokeStyle = INK; c.lineWidth = 2; c.lineJoin = 'round';
  c.beginPath(); c.moveTo(-44 + s, 0); c.quadraticCurveTo(-30, -9, -14, -7); c.quadraticCurveTo(-8, -22, 0, -20); c.quadraticCurveTo(7, -17, 1 + s * 0.5, -3); c.quadraticCurveTo(-2, 1, -10, 0); c.closePath(); c.fillStyle = '#e8d3a2'; c.fill(); c.stroke();
  for (const [x, y] of [[4, -30], [-3, -31]]) { c.beginPath(); c.moveTo(-1, -19); c.lineTo(x + s * 0.4, y); c.stroke(); oval(c, x + s * 0.4, y, 3.6, 3.6, INK); oval(c, x + s * 0.4, y, 2.600, 2.600, '#fff'); oval(c, x + s * 0.4 + 1, y, 1.3, 1.3, INK); }
  c.beginPath(); c.arc(-22, -14, 13.500, 0, TAU); c.fillStyle = tone; c.fill(); c.stroke(); c.strokeStyle = 'rgba(255,255,255,.55)'; c.lineWidth = 2.5; c.beginPath(); for (let i = 0; i <= 22; i++) { const a = i * 0.42, r = 11 - i * 0.42; c.lineTo(-22 + cos(a) * r, -14 + sin(a) * r); } c.stroke();
  if (n) write(c, n, -22, -13, 17, PAPER); c.lineJoin = 'miter';
}

// Küçük masaların içindeki yerler
export const BOWL = { x: ROULETTE.x + 54, y: ROULETTE.y + 48, r: 45 }, CLOTH = { x: ROULETTE.x + 112, y: ROULETTE.y + 18, k: 0.115 };
export const REELS = SLOTS.map((q) => ({ x: q.x + 13, y: q.y - 46, w: 19, h: 34, gap: 21.500 })), LANES = { x: TRACK.x + 40, y: TRACK.y + 9, w: TRACK.w - 72, h: 19 }; // makaraların camı, salyangoz yolları
export const SKYBOX = { x: KITE.x + 4, y: Y + 8, w: KITE.w - 8, h: 112 }, RICH = { x: MID + 140, y: Y + 16, w: 118, h: 84 }, PRIZE = { x: SLOTS[0].x - 4, y: Y + 6, w: SLOTS[3].x + 92 - SLOTS[0].x, h: 30 }; // gökyüzü, en çok fişi olanlar, ortak ikramiye

add(X, Y - 120, WIDE, TALL + 800, (c) => { c.fillStyle = '#1d080e'; c.fillRect(X, Y - 120, WIDE, TALL + 800); }); // duvarların dışı

// --- zemin ve halılar ------------------------------------------------------------------------------

add(X, Y, WIDE, TALL, (c, [x0, y0, x1, y1]) => {
  c.beginPath(); c.rect(X, Y, WIDE, TALL); c.clip();
  const S = 80;
  for (let r = floor(Math.max(y0, FOOT) / S); r * S < Math.min(y1, Y + TALL); r++) for (let k = floor(Math.max(x0, X) / S); k * S < Math.min(x1, X + WIDE); k++) {
    const i = r * 61 + k, x = k * S, y = r * S; c.fillStyle = (r + k) % 2 ? MARBLE : '#ddcbbd'; c.fillRect(x, y, S, S);
    c.strokeStyle = 'rgba(150,112,104,.22)'; c.lineWidth = 1.6; c.beginPath(); c.moveTo(x + pick(i, 71) * S, y); c.bezierCurveTo(x + pick(i, 72) * S, y + 26, x + pick(i, 73) * S, y + 50, x + pick(i, 74) * S, y + S); c.stroke();
  }
  rows(c, X, FOOT - (FOOT % S), WIDE, TALL, S, 'rgba(110,70,62,.2)', 1.5); cols(c, X - (X % S), FOOT, WIDE + S, TALL, S, 'rgba(110,70,62,.2)', 1.5);
  // Kenar bordürü
  const e = 44; c.strokeStyle = '#6b2430'; c.lineWidth = 15; c.strokeRect(X + e, FOOT + 20, WIDE - e * 2, TALL - SALON.face - e - 20); c.strokeStyle = GOLD; c.lineWidth = 2.5; for (const k of [-10, 10]) c.strokeRect(X + e + k, FOOT + 20 + k, WIDE - (e + k) * 2, TALL - SALON.face - e - 20 - k * 2);
});
const weave = (c, x, y, w, h) => { for (let r = 0; r * 30 < h + 30; r++) for (let k = 0; k * 60 < w + 60; k++) { const px = x + k * 60 + (r % 2 ? 30 : 0), py = y + r * 30; shape(c, [[px, py - 17], [px + 17, py], [px, py + 17], [px - 17, py]], '#97192b'); oval(c, px, py, 3, 3, BRASS); } };
function carpet(x, y, w, h, round = 0) {
  add(x - 14, y - 6, w + 28, h + 24, (c) => {
    const path = (k) => { c.beginPath(); if (round) c.ellipse(x + w / 2, y + h / 2, w / 2 - k, h / 2 - k, 0, 0, TAU); else c.rect(x + k, y + k, w - k * 2, h - k * 2); };
    c.save(); c.translate(4, 7); path(0); c.fillStyle = 'rgba(38,16,14,.25)'; c.fill(); c.restore();
    path(0); c.fillStyle = WINE; c.fill(); c.lineWidth = 3; c.strokeStyle = INK; c.stroke(); path(7); c.lineWidth = 3; c.strokeStyle = GOLD; c.stroke(); path(20); c.fillStyle = '#8a1628'; c.fill(); c.lineWidth = 2; c.stroke();
    c.save(); path(21); c.clip(); weave(c, x, y, w, h); c.restore();
    if (!round) { c.strokeStyle = GOLD; c.lineWidth = 3; c.beginPath(); for (let i = 5; i < w; i += 11) for (const yy of [y - 5, y + h]) { c.moveTo(x + i, yy); c.lineTo(x + i, yy + 6); } c.stroke(); } // saçaklar
  });
}
carpet(MID - 62, FOOT, 124, 160); carpet(2150, 2570, 360, 540); carpet(POKER.x - 324, POKER.y - 164, 648, 350, 1); carpet(3372, 2570, 348, 480); carpet(TRACK.x - 60, TRACK.y - 62, TRACK.w + 120, TRACK.h + 126);

// --- arka duvar -------------------------------------------------------------------------------------

const drape = (c, x, y, w, h, tie = 0) => { // tie: perdenin toplandığı yan, -1 sol, 1 sağ
  c.beginPath(); c.moveTo(x, y); c.lineTo(x + w, y); if (tie) { const a = tie < 0 ? x : x + w, b = tie < 0 ? x + w : x; c.moveTo(a, y); c.lineTo(b, y); c.quadraticCurveTo(b, y + h * 0.5, a + (b - a) * 0.34, y + h * 0.62); c.quadraticCurveTo(a + (b - a) * 0.6, y + h * 0.8, a + (b - a) * 0.56, y + h); c.lineTo(a, y + h); } else { c.lineTo(x + w, y + h); c.lineTo(x, y + h); } c.closePath();
  c.fillStyle = VELVET; c.fill(); c.lineWidth = 3; c.strokeStyle = INK; c.stroke(); c.save(); c.clip(); for (let i = 0; i * 15 < w; i++) { c.fillStyle = i % 2 ? 'rgba(60,4,14,.32)' : 'rgba(255,150,150,.14)'; c.fillRect(x + i * 15, y, 7, h); } c.restore();
  if (tie) { const a = tie < 0 ? x : x + w; panel(c, a - (tie < 0 ? 0 : w * 0.4), y + h * 0.58, w * 0.4, 7, GOLD, { r: 3, line: 2 }); }
};
add(X, Y - 4, WIDE, SALON.face + 40, (c) => {
  c.beginPath(); c.rect(X, Y, WIDE, SALON.face + 34); c.clip();
  c.fillStyle = '#7d1a2b'; c.fillRect(X, Y, WIDE, SALON.face); for (let k = 0; k * 46 < WIDE; k++) for (let r = 0; r < 3; r++) { const x = X + 20 + k * 46 + (r % 2 ? 23 : 0), y = Y + 26 + r * 27; shape(c, [[x, y - 9], [x + 6, y], [x, y + 9], [x - 6, y]], 'rgba(242,194,48,.2)'); } // duvar kâğıdı
  c.fillStyle = WOOD; c.fillRect(X, FOOT - 34, WIDE, 34); for (let x = X + 10; x < X + WIDE; x += 62) panel(c, x, FOOT - 28, 52, 20, '#5f3022', { r: 2, line: 1.5, stroke: BRASS }); panel(c, X, FOOT - 40, WIDE, 7, GOLD, { line: 2 }); panel(c, X, Y, WIDE, 9, GOLD, { line: 2 });
  const g = c.createLinearGradient(0, FOOT, 0, FOOT + 26); g.addColorStop(0, 'rgba(40,12,14,.45)'); g.addColorStop(1, 'rgba(40,12,14,0)'); c.fillStyle = g; c.fillRect(X, FOOT, WIDE, 26);
  // Mermer sütunlar ve aplikler
  for (const x of [2604, 2862, MID + 112, 3284, 3856]) { panel(c, x - 13, Y + 10, 26, SALON.face - 14, MARBLE); c.fillStyle = 'rgba(150,112,104,.25)'; c.fillRect(x + 3, Y + 12, 7, SALON.face - 18); for (const y of [Y + 8, FOOT - 14]) panel(c, x - 17, y, 34, 12, GOLD, { r: 2, line: 2.5 }); panel(c, x - 4, Y + 58, 8, 16, BRASS, { r: 3, line: 2 }); shape(c, [[x - 11, Y + 58], [x + 11, Y + 58], [x + 7, Y + 40], [x - 7, Y + 40]], '#ffe9b0', 2); }

  // Yukarı çıkan merdiven: iki yanında perde
  const w = 156, a = MID - w / 2, N = 6, h = (SALON.face - 14) / N;
  panel(c, a - 8, Y + 6, w + 16, SALON.face - 4, '#2a0c10', { r: 6 }); 
  for (let i = 0; i < N; i++) { const y = FOOT - (i + 1) * h, k = i * 6, lit = 0.62 + i * 0.075; const tone = (q) => `rgb(${q.map((v) => Math.min(255, Math.round(v * lit))).join()})`; c.fillStyle = tone([232, 220, 204]); c.fillRect(a + k, y, w - k * 2, h - 2); c.fillStyle = tone([196, 30, 52]); c.fillRect(a + 34 + k * 0.7, y, w - 68 - k * 1.4, h - 2); c.fillStyle = tone([242, 194, 48]); for (const e of [a + 34 + k * 0.7, a + w - 37 - k * 0.7]) c.fillRect(e, y, 3, h - 2); }
  const up = c.createLinearGradient(0, Y, 0, FOOT); up.addColorStop(0, 'rgba(255,214,140,.65)'); up.addColorStop(0.7, 'rgba(255,214,140,0)'); c.fillStyle = up; c.fillRect(a, Y + 8, w, SALON.face - 10);
  drape(c, a - 14, Y + 10, 54, SALON.face - 14, -1); drape(c, a + w - 40, Y + 10, 54, SALON.face - 14, 1);
  for (let i = 0; i < 5; i++) { c.beginPath(); c.arc(a + 6 + i * 36, Y + 10, 19, 0, PI); c.fillStyle = i % 2 ? '#c42a40' : VELVET; c.fill(); c.lineWidth = 2.5; c.strokeStyle = INK; c.stroke(); } panel(c, a - 18, Y + 3, w + 36, 9, GOLD, { r: 3, line: 2.5 });
  panel(c, MID - 32, Y + 26, 64, 24, WINE, { r: 5, line: 2.5, stroke: GOLD }); write(c, 'HAN', MID, Y + 39, 19, '#f8dc6b', { gap: 2 });

  // Kasa: duvarda kemerli bölme, içinde fiş dolapları
  const q = CASH; panel(c, q.x + 8, Y + 14, q.w - 16, 100, '#2a0c10', { r: 12 }); for (let r = 0; r < 2; r++) { panel(c, q.x + 16, Y + 44 + r * 28, q.w - 32, 5, BRASS, { line: 1.5 }); for (let i = 0; i < 9; i++) if (i < 3 || i > 5) panel(c, q.x + 22 + i * 18, Y + 28 + r * 28, 12, 16, ['#a32a26', PAPER, '#2f5d8a', '#2f8a5f'][(i + r) % 4], { r: 2, line: 1.5 }); }
  panel(c, q.x + 46, Y + 4, q.w - 92, 24, WINE, { r: 5, line: 2.5, stroke: GOLD }); write(c, 'KASA', q.x + q.w / 2, Y + 17, 21, '#f8dc6b', { gap: 3 });
  // Panolar: en çok fişi olanlar, gökyüzü
  const r = RICH; panel(c, r.x - 6, r.y - 6, r.w + 12, r.h + 12, GOLD, { r: 5 }); panel(c, r.x, r.y, r.w, r.h, '#2f0f18', { line: 2 });
  const s = SKYBOX; panel(c, s.x - 8, s.y - 6, s.w + 16, s.h + 14, GOLD, { r: 6 }); for (const [x, y] of [[s.x - 4, s.y - 2], [s.x + s.w + 4, s.y - 2], [s.x - 4, s.y + s.h + 4], [s.x + s.w + 4, s.y + s.h + 4]]) oval(c, x, y, 5, 5, WINE); panel(c, s.x, s.y, s.w, s.h, '#8cc6e0', { line: 2.5 });
  // Ortak ikramiyenin ışıklı tabelası
  const p = PRIZE; panel(c, p.x, p.y, p.w, p.h, '#2f0f18', { r: 8, line: 3.5 }); for (let i = 0; i * 17 < p.w - 14; i++) for (const y of [p.y + 4, p.y + p.h - 4]) oval(c, p.x + 10 + i * 17, y, 2.500, 2.500, i % 2 ? '#ffe27a' : '#ff9a5c');
});

// --- duvarın önündekiler ------------------------------------------------------------------------------

SLOTS.forEach((q, i) => add(q.x - 8, q.y - 70, q.w + 30, q.h + 90, (c) => {
  const tone = [VELVET, '#1d4a7a', '#1f6b4f', '#6a3a9a'][i], top = q.y - 56;
  shade(c, q.x + 5, q.y + q.h - 12, q.w, 22, 0.35); panel(c, q.x, q.y + 2, q.w, q.h - 4, tone, { r: 6 }); panel(c, q.x + 5, top, q.w - 10, 64, tone, { r: 12 });
  c.beginPath(); c.arc(q.x + q.w / 2, top + 3, 24, PI, 0); c.closePath(); c.fillStyle = GOLD; c.fill(); c.lineWidth = 3; c.strokeStyle = INK; c.stroke(); write(c, '★', q.x + q.w / 2, top - 7, 15, WINE);
  panel(c, q.x + 8, q.y - 51, 72, 44, GOLD, { r: 5, line: 2.5 }); panel(c, q.x + 11, q.y - 48, 66, 38, '#1c1014', { r: 3, line: 0 });
  panel(c, q.x + 10, q.y + 10, 68, 15, '#2f0f18', { r: 4, line: 2, stroke: GOLD }); ['#d23c36', '#f8dc6b', '#73b161'].forEach((t, k) => oval(c, q.x + 25 + k * 19, q.y + 17.500, 4, 4, t)); panel(c, q.x + 16, q.y + 34, 56, 17, '#17100c', { r: 6, line: 2.5, stroke: BRASS });
}));
add(CASH.x - 10, CASH.y - 40, CASH.w + 20, CASH.h + 60, (c) => {
  const q = CASH; shade(c, q.x + 4, q.y + 16, q.w, q.h, 0.35); panel(c, q.x, q.y + 12, q.w, q.h - 12, WOOD); for (let i = 0; i < 4; i++) panel(c, q.x + 8 + i * 47, q.y + 20, 42, q.h - 28, '#6b3322', { r: 3, line: 1.5, stroke: BRASS }); panel(c, q.x - 6, q.y, q.w + 12, 17, MARBLE, { r: 4 });
  // Tezgâhta fiş kuleleri, veresiye defteri
  for (const [k, tone, n] of [[14, '#a32a26', 4], [30, '#2f5d8a', 3], [46, '#2f8a5f', 2]]) for (let i = 0; i < n; i++) { c.beginPath(); c.ellipse(q.x + k, q.y + 8 - i * 4, 8, 4, 0, 0, TAU); c.fillStyle = tone; c.fill(); c.lineWidth = 1.5; c.strokeStyle = INK; c.stroke(); }
  c.save(); c.translate(q.x + q.w - 38, q.y + 5); c.rotate(-0.06); panel(c, -26, -9, 52, 17, '#f8efd9', { line: 2 }); c.fillStyle = INK; c.fillRect(-1, -9, 2, 17); write(c, 'VERE', -13, 0, 10, '#a32a26'); write(c, 'SİYE', 13, 0, 10, '#a32a26'); c.restore();
  c.strokeStyle = INK; for (const [tone, w] of [[INK, 7], [BRASS, 4]]) { c.strokeStyle = tone; c.lineWidth = w; c.beginPath(); for (const x of [q.x + 4, q.x + q.w - 4]) { c.moveTo(x, q.y + 3); c.lineTo(x, q.y - 34); } c.stroke(); }
});
add(KITE.x - 14, KITE.y - 40, KITE.w + 28, 80, (c) => { // kadife ipli korkuluk
  const y = KITE.y + 12, n = 5, gap = (KITE.w - 16) / n;
  for (let i = 0; i < n; i++) for (const [tone, w] of [[INK, 11], [VELVET, 7]]) { c.strokeStyle = tone; c.lineWidth = w; c.beginPath(); c.moveTo(KITE.x + 8 + i * gap, y - 24); c.quadraticCurveTo(KITE.x + 8 + (i + 0.5) * gap, y - 2, KITE.x + 8 + (i + 1) * gap, y - 24); c.stroke(); }
  for (let i = 0; i <= n; i++) { const x = KITE.x + 8 + i * gap; oval(c, x, y + 3, 13, 6, INK); oval(c, x, y + 1, 11, 5, BRASS); panel(c, x - 3.500, y - 30, 7, 31, GOLD, { r: 3, line: 2 }); oval(c, x, y - 32, 7, 7, INK); oval(c, x, y - 32, 5, 5, '#ffe27a'); }
});

// --- masalar -----------------------------------------------------------------------------------------------

const stool = (c, s) => { oval(c, s.x, s.y + 9, 23, 16, 'rgba(38,8,12,.4)'); c.beginPath(); c.ellipse(s.x, s.y + 2, 22, 15, 0, 0, TAU); c.fillStyle = WOOD; c.fill(); c.strokeStyle = INK; c.lineWidth = 3; c.stroke(); oval(c, s.x, s.y - 1, 17, 10, VELVET); oval(c, s.x - 4, s.y - 4, 6, 3, 'rgba(255,190,190,.35)'); };
for (const q of CARD_TABLES) add(q.x - 150, q.y - 10, 300, 160, (c) => {
  c.save(); c.translate(4, 14); moon(c, q); c.fillStyle = 'rgba(38,8,12,.4)'; c.fill(); c.restore(); q.seats.forEach((s) => stool(c, s));
  c.save(); c.translate(0, 8); moon(c, q); c.fillStyle = WOOD; c.fill(); c.lineWidth = 3; c.strokeStyle = INK; c.stroke(); c.restore();
  moon(c, q); c.fillStyle = '#7a4a2e'; c.fill(); c.stroke(); moon(c, q, 10); c.fillStyle = FELT; c.fill(); c.lineWidth = 2; c.strokeStyle = GOLD; c.stroke();
  c.save(); c.translate(q.x, q.y + 11); c.scale(0.7, 0.7); shoe(c, -136, -4); rack(c, 84, 0); c.restore();
});
add(POKER.x - 270, POKER.y - 110, 540, 270, (c) => {
  const q = POKER, ring = (k, dy, fill, line, stroke = INK) => { c.beginPath(); c.ellipse(q.x, q.y + dy, q.rx - k, q.ry - k * 0.8, 0, 0, TAU); c.fillStyle = fill; c.fill(); if (line) { c.lineWidth = line; c.strokeStyle = stroke; c.stroke(); } };
  c.beginPath(); c.ellipse(q.x + 5, q.y + 18, q.rx, q.ry, 0, 0, TAU); c.fillStyle = 'rgba(38,8,12,.4)'; c.fill(); q.seats.forEach((s) => stool(c, s));
  ring(0, 9, WOOD, 3); ring(0, 0, '#5a1520', 3); ring(5, 0, '#7a2030', 0); ring(17, 0, FELT, 2.5, GOLD); ring(52, 2, 'transparent', 1.5, 'rgba(243,246,245,.35)');
  panel(c, q.x - 34, q.y - 74, 68, 18, '#331b0e', { r: 5, line: 2 }); ['#a32a26', PAPER, '#2f5d8a', GOLD, '#2f8a5f'].forEach((tone, i) => panel(c, q.x - 30 + i * 12.500, q.y - 76, 10, 15, tone, { r: 3, line: 1.5 }));
});
add(ROULETTE.x - 10, ROULETTE.y - 10, ROULETTE.w + 30, ROULETTE.h + 40, (c) => {
  const r = ROULETTE;
  shade(c, r.x + 5, r.y + 16, r.w, r.h, 0.4, 24); panel(c, r.x, r.y + 9, r.w, r.h - 6, WOOD, { r: 24 }); panel(c, r.x, r.y, r.w, r.h - 8, '#7a4a2e', { r: 24 }); panel(c, r.x + 8, r.y + 7, r.w - 16, r.h - 22, FELT, { r: 18, line: 2, stroke: GOLD });
  oval(c, BOWL.x + 3, BOWL.y + 6, BOWL.r, BOWL.r, 'rgba(10,16,26,.4)'); oval(c, BOWL.x, BOWL.y, BOWL.r, BOWL.r, INK); oval(c, BOWL.x, BOWL.y, BOWL.r - 3, BOWL.r - 3, '#8a5a34');
  c.save(); c.translate(CLOTH.x, CLOTH.y); c.scale(CLOTH.k, CLOTH.k * 1.75); c.translate(-GRID.x, -GRID.y); // örtü uzaktan yalnızca renkleriyle seçilir
  SPOTS.forEach((q) => { if (q.tone) { c.fillStyle = TONES[q.tone]; c.fillRect(q.x, q.y, q.w, q.h); } c.strokeStyle = 'rgba(243,246,245,.7)'; c.lineWidth = 7; c.strokeRect(q.x, q.y, q.w, q.h); }); c.restore();
});
add(BARBUT.x - 10, BARBUT.y - 10, BARBUT.w + 30, BARBUT.h + 40, (c) => {
  const q = BARBUT; // yüksek kenarlı zar masası
  shade(c, q.x + 5, q.y + 16, q.w, q.h, 0.4, 16); panel(c, q.x, q.y + 9, q.w, q.h - 6, WOOD, { r: 14 }); panel(c, q.x, q.y, q.w, q.h - 8, '#7a2030', { r: 14 }); panel(c, q.x + 11, q.y + 10, q.w - 22, q.h - 29, FELT, { r: 8, line: 2.5, stroke: GOLD }); shade(c, q.x + 12, q.y + 11, q.w - 24, 9, 0.35, 4);
  c.strokeStyle = 'rgba(243,246,245,.6)'; c.lineWidth = 2; for (const x of [q.x + 84, q.x + q.w - 84]) { c.beginPath(); c.moveTo(x, q.y + 14); c.lineTo(x, q.y + q.h - 24); c.stroke(); } write(c, 'KAZANIR', q.x + 48, q.y + 29, 13, '#f8dc6b'); write(c, 'KAYBEDER', q.x + q.w - 48, q.y + 29, 13, '#f8dc6b');
});
add(TRACK.x - 10, TRACK.y - 14, TRACK.w + 30, TRACK.h + 40, (c) => {
  const q = TRACK, { x, y, w, h } = LANES; // altı yollu salyangoz pisti
  shade(c, q.x + 5, q.y + 14, q.w, q.h, 0.4, 14); panel(c, q.x, q.y + 6, q.w, q.h, WOOD, { r: 12 }); panel(c, q.x, q.y - 4, q.w, q.h, '#7a4a2e', { r: 12 });
  for (let i = 0; i < 6; i++) { c.fillStyle = i % 2 ? '#8db56b' : '#7fa75e'; c.fillRect(x, y + i * h, w, h); panel(c, q.x + 9, y + i * h + 2, 24, h - 4, SNAILS[i].tone, { r: 4, line: 2 }); write(c, i + 1, q.x + 21, y + i * h + h / 2 + 1, 16, PAPER); }
  for (let i = 0; i < 90; i++) { c.fillStyle = 'rgba(50,90,40,.4)'; c.fillRect(x + pick(i, 81) * w, y + pick(i, 82) * h * 6, 5, 2); } c.strokeStyle = 'rgba(243,246,245,.75)'; c.lineWidth = 1.5; for (let i = 1; i < 6; i++) { c.beginPath(); c.moveTo(x, y + i * h); c.lineTo(x + w, y + i * h); c.stroke(); }
  c.fillStyle = PAPER; c.fillRect(x + 44, y, 3, h * 6); for (let r = 0; r < 12; r++) for (let k = 0; k < 2; k++) { c.fillStyle = (r + k) % 2 ? INK : PAPER; c.fillRect(x + w - 24 + k * 9.500, y + r * h / 2, 9.500, h / 2); } c.lineWidth = 2.5; c.strokeStyle = INK; c.strokeRect(x, y, w, h * 6);
});
SOFAS.forEach((q) => add(q.x - 12, q.y - 34, q.w + 30, q.h + 60, (c) => {
  shade(c, q.x + 4, q.y + 12, q.w, q.h, 0.35, 16); panel(c, q.x, q.y - 26, q.w, 48, WINE, { r: 18 }); for (let i = 0; i < 7; i++) { oval(c, q.x + 35 + i * 30, q.y - 6, 4, 4, INK); oval(c, q.x + 35 + i * 30, q.y - 7, 2.500, 2.500, GOLD); }
  panel(c, q.x + 14, q.y + 10, q.w - 28, 34, VELVET, { r: 9 }); c.strokeStyle = 'rgba(40,4,10,.5)'; c.lineWidth = 2.5; for (const k of [1, 2]) { c.beginPath(); c.moveTo(q.x + 14 + k * (q.w - 28) / 3, q.y + 12); c.lineTo(q.x + 14 + k * (q.w - 28) / 3, q.y + 42); c.stroke(); } for (const x of [q.x - 6, q.x + q.w - 20]) panel(c, x, q.y - 6, 26, 56, '#8a1628', { r: 12 }); 
}));
// Yan ve ön duvarlar
add(X - 6, Y - 6, WIDE + 12, TALL + 12, (c) => {
  for (const [x, y, w, h] of [[X, Y, 26, TALL], [X + WIDE - 26, Y, 26, TALL], [X, Y + TALL - 26, WIDE, 26]]) { panel(c, x, y, w, h, '#3a1414', { line: 0 }); c.fillStyle = '#6b2430'; c.fillRect(x + 5, y + 5, w - 10, h - 10); }
  c.strokeStyle = GOLD; c.lineWidth = 3; c.beginPath(); c.moveTo(X + 26, Y + 8); c.lineTo(X + 26, Y + TALL - 26); c.lineTo(X + WIDE - 26, Y + TALL - 26); c.lineTo(X + WIDE - 26, Y + 8); c.stroke();
});

// --- ayrı duran resimler --------------------------------------------------------------------------------------

SPRITES.palmiye = [130, 180, (c) => {
  oval(c, 66, 164, 30, 9, 'rgba(38,8,12,.35)'); c.strokeStyle = '#7a4a26'; c.lineWidth = 9; c.beginPath(); c.moveTo(65, 140); c.quadraticCurveTo(60, 110, 65, 78); c.stroke();
  for (const [i, a] of [-2.9, -2.4, -1.9, -1.25, -0.75, -0.2, 0.25, 2.9].entries()) { const x = 65 + cos(a) * 58, y = 76 + sin(a) * 60 + 14, mx = 65 + cos(a) * 34, my = 58 + sin(a) * 52; c.beginPath(); c.moveTo(65, 78); c.quadraticCurveTo(mx - sin(a) * 9, my + cos(a) * 9 - 8, x, y); c.quadraticCurveTo(mx + sin(a) * 11, my - cos(a) * 11 + 10, 65, 78); c.closePath(); c.fillStyle = i % 2 ? '#3f7a3f' : '#5a9c50'; c.fill(); c.lineWidth = 2; c.strokeStyle = INK; c.stroke(); }
  shape(c, [[42, 132], [90, 132], [84, 168], [48, 168]], BRASS, 3); panel(c, 38, 126, 56, 11, GOLD, { r: 4, line: 2.5 });
}];
SPRITES.avize = [380, 200, (c) => {
  c.strokeStyle = INK; c.lineWidth = 7; c.beginPath(); c.moveTo(190, 0); c.lineTo(190, 60); c.stroke(); c.strokeStyle = GOLD; c.lineWidth = 3; c.stroke(); panel(c, 178, 46, 24, 30, GOLD, { r: 8, line: 2.5 });
  const cup = (x, y) => { panel(c, x - 5, y - 13, 10, 14, PAPER, { r: 2, line: 1.5 }); shape(c, [[x - 5, y - 13], [x, y - 28], [x + 5, y - 13]], '#fff3c0', 0); oval(c, x, y - 17, 3.500, 5, '#ffd257'); panel(c, x - 9, y - 1, 18, 6, GOLD, { r: 3, line: 1.5 }); };
  for (const [ry, r, y, tone] of [[30, 150, 118, BRASS], [16, 82, 82, GOLD]]) { for (const [t, w] of [[INK, 12], [tone, 7]]) { c.strokeStyle = t; c.lineWidth = w; c.beginPath(); c.ellipse(190, y, r, ry, 0, 0, TAU); c.stroke(); } const n = r > 100 ? 12 : 7; for (let i = 0; i < n; i++) { const a = (i / n) * TAU + 0.2, x = 190 + cos(a) * r, py = y + sin(a) * ry; shape(c, [[x, py + 5], [x + 4, py + 15], [x, py + 24], [x - 4, py + 15]], '#d6ecf0', 1.2); cup(x, py - 6); } }
  c.strokeStyle = BRASS; c.lineWidth = 3; for (const k of [-1, 1]) { c.beginPath(); c.moveTo(190, 60); c.quadraticCurveTo(190 + k * 60, 60, 190 + k * 148, 112); c.moveTo(190, 60); c.quadraticCurveTo(190 + k * 30, 56, 190 + k * 80, 80); c.stroke(); }
  shape(c, [[190, 142], [200, 160], [190, 186], [180, 160]], '#e6f6f8', 2);
}];
