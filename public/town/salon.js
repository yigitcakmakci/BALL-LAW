// Haritanın batısı: kumarhanenin içi ve çatısı, garaj, küçük park. Değişmeyen çizimdir, zeminle birlikte boyanır.
// Fişler, kartlar, çark ve tabelalar gibi hareketliler felt.js'tedir.
import { CARD_TABLES, DESK, GARAGE, GRID, LINE, LUCK, PARK, SOFA, TYRES, WHEEL } from './plan.js';
import { SPOTS } from './luck.js';
import { BUS } from './rules.js';
import { INK, PAPER, ROOFS, ROOF_GLOW, SPRITES, TAU, add, cols, lawn, oval, panel, pick, rows, shade, shape, tiles, vanBody, write } from './art.js';

const { sin, cos, PI, floor } = Math;
export const GOLD = '#f2c230', FELT = '#17594a', WINE = '#5a1f2b', TONES = { kırmızı: '#a32a26', siyah: '#1c2430', yeşil: '#2f8a5f' };

// --- salon ---------------------------------------------------------------------------------

const { x: LX, y: LY, w: LW, h: LH } = LUCK, TOP = LY + 96;

// Yarım ay masa: düz kenarı yukarıda. k: kenardan içeri pay
export function moon(c, q, k = 0) { c.beginPath(); c.moveTo(q.x - q.rx + k, q.y + k * 0.7); c.lineTo(q.x + q.rx - k, q.y + k * 0.7); c.ellipse(q.x, q.y + k * 0.7, q.rx - k, q.ry - k * 1.3, 0, 0, PI); c.closePath(); }

add(LX - 10, LY - 10, LW + 20, LH + 20, (c, [x0, y0, x1, y1]) => {
  c.save(); c.beginPath(); c.rect(LX, LY, LW, LH); c.clip();
  // Halı kaplı zemin: lacivert üstüne mühür baklavaları
  c.fillStyle = '#29425f'; c.fillRect(LX, LY, LW, LH);
  for (let r = floor((Math.max(y0, TOP) - TOP) / 42) - 1; TOP + r * 42 < Math.min(y1, LY + LH) + 42; r++) for (let k = floor((Math.max(x0, LX) - LX) / 84) - 1; LX + k * 84 < Math.min(x1, LX + LW) + 84; k++) {
    const x = LX + k * 84 + (r % 2 ? 42 : 0), y = TOP + r * 42;
    shape(c, [[x, y - 30], [x + 30, y], [x, y + 30], [x - 30, y]], '#314d6d'); shape(c, [[x, y - 11], [x + 11, y], [x, y + 11], [x - 11, y]], '#3f5f82'); oval(c, x + 42, y, 3, 3, '#c9a24b');
  }
  // Kapıdan ve handan gelen yol halısı
  const run = (x, y, w, h) => { c.fillStyle = '#8d1f1c'; c.fillRect(x, y, w, h); c.fillStyle = GOLD; if (w > h) for (const k of [6, h - 10]) c.fillRect(x, y + k, w, 4); else for (const k of [6, w - 10]) c.fillRect(x + k, y, 4, h); };
  const mid = LUCK.door.x + LUCK.door.w / 2; run(mid - 39, 591, 78, LY + LH - 591); run(mid - 39, LUCK.side.y + 32, LX + LW - mid + 39, 78);
  c.fillStyle = '#8d1f1c'; c.fillRect(mid - 29, LUCK.side.y + 42, 58, 58); // iki halının köşesi
  c.restore();

  // Arka duvar: kumaş kaplama, altın çıta, ahşap lambri
  c.fillStyle = '#6d2434'; c.fillRect(LX, LY, LW, 62); for (let i = 0; i < LW / 26; i++) { c.fillStyle = i % 2 ? WINE : '#652030'; c.fillRect(LX + i * 26, LY, 13, 58); }
  c.fillStyle = GOLD; c.fillRect(LX, LY + 58, LW, 4); c.fillStyle = '#4a2a18'; c.fillRect(LX, LY + 62, LW, 34); for (let i = 0; i < LW / 78; i++) panel(c, LX + 8 + i * 78, LY + 67, 62, 22, '#6b3f26', { line: 2 }); c.fillStyle = '#331b0e'; c.fillRect(LX, LY + 91, LW, 5);
  for (const x of [-1422, -1116, -350, 44]) { panel(c, x - 5, LY + 22, 10, 26, GOLD, { r: 3, line: 2 }); shape(c, [[x - 15, LY + 26], [x + 15, LY + 26], [x + 10, LY + 6], [x - 10, LY + 6]], '#ffe9b0', 2.5); }
  // Koltuğun üstündeki levha
  const t = SOFA.x + SOFA.w / 2; panel(c, t - 112, LY + 8, 224, 46, '#f8efd9', { r: 4 }); panel(c, t - 106, LY + 14, 212, 34, 'transparent', { r: 3, line: 2, stroke: '#a5683a' }); write(c, 'BU DAİREDE SAAT YOKTUR', t, LY + 33, 21, INK);

  // Bahis halısı
  const { x, y, cell: C, row: R } = GRID, w = C * 14, h = C * 3 + R * 2;
  c.fillStyle = 'rgba(10,16,26,.35)'; c.fillRect(x - 12, y - 6, w + 28, h + 24); panel(c, x - 14, y - 14, w + 28, h + 28, '#6b3f26', { r: 6 }); panel(c, x - 7, y - 7, w + 14, h + 14, FELT, { line: 2, stroke: GOLD });
  SPOTS.forEach((q, i) => {
    const cx = q.x + q.w / 2, cy = q.y + q.h / 2;
    if (i === 0) { c.beginPath(); c.moveTo(q.x + q.w, q.y); c.lineTo(q.x + 26, q.y); c.lineTo(q.x + 3, cy); c.lineTo(q.x + 26, q.y + q.h); c.lineTo(q.x + q.w, q.y + q.h); c.closePath(); c.fillStyle = TONES.yeşil; c.fill(); c.strokeStyle = PAPER; c.lineWidth = 2.5; c.stroke(); write(c, '0', cx + 5, cy + 2, 42, PAPER); return; }
    if (i < 37) { c.fillStyle = TONES[q.tone]; c.fillRect(q.x, q.y, q.w, q.h); c.strokeStyle = PAPER; c.lineWidth = 2.5; c.strokeRect(q.x, q.y, q.w, q.h); write(c, q.name, cx, cy + 2, 34, PAPER); return; }
    c.strokeStyle = PAPER; c.lineWidth = 2.5; c.strokeRect(q.x, q.y, q.w, q.h);
    if (q.tone) { shape(c, [[cx - 40, cy], [cx, cy - 19], [cx + 40, cy], [cx, cy + 19]], TONES[q.tone]); c.strokeStyle = PAPER; c.lineWidth = 2; c.stroke(); return; }
    if (i < 40) { write(c, '2 kat', cx, cy + 1, 25, PAPER); return; }
    write(c, q.name.toLocaleUpperCase('tr'), cx, cy + 2, q.w > 150 ? 31 : 29, PAPER, { gap: 1 });
  });

  // Çarkın ahşap teknesi; dönen kısmı felt.js çizer
  oval(c, WHEEL.x + 5, WHEEL.y + 16, WHEEL.r + 2, WHEEL.r, 'rgba(10,16,26,.4)'); oval(c, WHEEL.x, WHEEL.y, WHEEL.r, WHEEL.r, INK); oval(c, WHEEL.x, WHEEL.y, WHEEL.r - 4, WHEEL.r - 4, '#6b3f26'); oval(c, WHEEL.x, WHEEL.y, WHEEL.r - 9, WHEEL.r - 9, '#8a5a34');
  for (let i = 0; i < 8; i++) { const a = (i + 0.5) * TAU / 8, px = WHEEL.x + cos(a) * (WHEEL.r - 15), py = WHEEL.y + sin(a) * (WHEEL.r - 15); c.save(); c.translate(px, py); c.rotate(a); shape(c, [[-6, 0], [0, -4], [6, 0], [0, 4]], GOLD, 1.5); c.restore(); }

  // 21 masaları, tabureler
  CARD_TABLES.forEach((q) => {
    c.save(); c.translate(4, 16); moon(c, q); c.fillStyle = 'rgba(10,16,26,.4)'; c.fill(); c.restore();
    for (const s of q.seats) { oval(c, s.x, s.y + 9, 25, 18, 'rgba(10,16,26,.35)'); c.beginPath(); c.ellipse(s.x, s.y + 2, 24, 17, 0, 0, TAU); c.fillStyle = '#8d1f1c'; c.fill(); c.strokeStyle = INK; c.lineWidth = 3; c.stroke(); oval(c, s.x, s.y - 1, 15, 9, '#a93a30'); }
    c.save(); c.translate(0, 9); moon(c, q); c.fillStyle = '#4a2a18'; c.fill(); c.lineWidth = 3; c.strokeStyle = INK; c.stroke(); c.restore();
    moon(c, q); c.fillStyle = '#7a4a2e'; c.fill(); c.stroke(); moon(c, q, 12); c.fillStyle = FELT; c.fill(); c.lineWidth = 2; c.strokeStyle = GOLD; c.stroke();
    panel(c, q.x + 74, q.y + 10, 58, 15, '#331b0e', { r: 4, line: 2 }); ['#a32a26', PAPER, '#2f5d8a', GOLD].forEach((tone, i) => { panel(c, q.x + 78 + i * 13, q.y + 8, 11, 13, tone, { r: 3, line: 1.5 }); }); // memurun fişleri
    panel(c, q.x - 132, q.y + 6, 34, 21, INK, { r: 4, line: 2 }); panel(c, q.x - 128, q.y + 9, 26, 14, '#4b2ba0', { r: 2, line: 1.5, stroke: PAPER }); // kart kutusu
  });

  // Vezne: demirli pencere, tezgâh
  const d = DESK; panel(c, d.x - 8, LY + 4, d.w + 16, 92, '#4a2a18'); c.fillStyle = '#ffd98a'; c.fillRect(d.x + 10, LY + 34, d.w - 20, 62);
  c.fillStyle = 'rgba(120,70,20,.35)'; for (let i = 0; i < 5; i++) c.fillRect(d.x + 22 + i * 42, LY + 42, 30, 18);
  panel(c, d.x + 34, LY + 6, d.w - 68, 27, FELT, { r: 5, line: 2.5, stroke: GOLD }); write(c, 'VEZNE', d.x + d.w / 2, LY + 21, 24, '#f8dc6b', { gap: 3 });
  shade(c, d.x + 4, d.y + 14, d.w, d.h, 0.4); panel(c, d.x, d.y + 16, d.w, d.h - 16, '#6b3f26'); cols(c, d.x + 2, d.y + 20, d.w - 4, d.h - 24, 40, 'rgba(30,14,6,.35)', 3); panel(c, d.x - 6, d.y, d.w + 12, 20, '#a5683a', { r: 4 });

  // Koltuk
  const s = SOFA; shade(c, s.x + 5, s.y + 12, s.w, s.h + 4, 0.4, 14); panel(c, s.x, s.y - 26, s.w, 44, '#a32a26', { r: 14 }); panel(c, s.x + 12, s.y + 4, s.w - 24, 42, '#c24a3c', { r: 9 }); c.fillStyle = INK; c.fillRect(s.x + s.w / 2 - 1, s.y + 8, 2.5, 34); for (const k of [0, s.w - 22]) panel(c, s.x + k, s.y - 6, 22, 56, '#8d1f1c', { r: 9 });

  // Yukarıdan görünen duvarlar
  const wall = (a, b, w, h) => { c.fillStyle = '#2f0f18'; c.fillRect(a, b, w, h); c.fillStyle = '#7d3343'; c.fillRect(a + 5, b + 5, w - 10, h - 10); }, { door, side } = LUCK, foot = LY + LH - 26;
  wall(LX, LY, 26, LH); wall(LX + LW - 26, LY, 26, side.y - LY); wall(LX + LW - 26, side.y + side.h, 26, LY + LH - side.y - side.h); wall(LX, foot, door.x - LX, 26); wall(door.x + door.w, foot, LX + LW - door.x - door.w, 26);
  panel(c, door.x + 14, LY + LH - 20, door.w - 28, 26, '#17594a', { r: 3, line: 2 }); write(c, 'SIRA ALINIZ', mid, LY + LH - 6, 18, '#f8dc6b', { gap: 1.5 });
});

// --- çatı ve ön cephe --------------------------------------------------------------------------

const WINDOWS = [-1376, -1206, -1036, -640, -470, -330];
export const SIGN = { x: -1010, y: LY + LH - LUCK.front - 72, w: 520, h: 84 }; // çevresinde ampuller yanar (felt.js)
ROOFS.talih = { box: [LX - 24, LY - 46, LW + 48, LH + 60], foot: LY + LH, paint(c) {
  const { front: f, door } = LUCK, top = LY + LH - f;
  shade(c, LX + 8, LY + LH - 6, LW - 10, 18, 0.25);
  panel(c, LX, top, LW, f, '#6d2434'); cols(c, LX, top + 2, LW, f - 34, 26, 'rgba(40,8,16,.3)', 10); c.fillStyle = '#4a2a18'; c.fillRect(LX + 2, LY + LH - 32, LW - 4, 30); c.fillStyle = GOLD; c.fillRect(LX + 2, LY + LH - 36, LW - 4, 4);
  for (const px of [LX + 6, -1112, -944, -556, -390, door.x - 32, door.x + door.w + 10, LX + LW - 46]) { panel(c, px, top + 6, 22, f - 6, '#efe2c0', { line: 2.5 }); panel(c, px - 5, LY + LH - 14, 32, 14, '#d1bf95', { line: 2.5 }); c.fillStyle = 'rgba(120,96,56,.35)'; c.fillRect(px + 7, top + 12, 2.5, f - 30); c.fillRect(px + 13, top + 12, 2.5, f - 30); }
  for (const wx of WINDOWS) { // perdeli pencereler
    panel(c, wx, top + 26, 70, 56, '#ffcf7a'); shape(c, [[wx + 2, top + 28], [wx + 32, top + 28], [wx + 10, top + 58], [wx + 14, top + 80], [wx + 2, top + 80]], '#a32a26'); shape(c, [[wx + 68, top + 28], [wx + 38, top + 28], [wx + 60, top + 58], [wx + 56, top + 80], [wx + 68, top + 80]], '#a32a26'); panel(c, wx, top + 26, 70, 56, 'transparent', { line: 3 }); panel(c, wx - 5, top + 80, 80, 8, GOLD, { line: 2 });
  }
  // Kapı ve kırmızı tente
  panel(c, door.x, top + 6, door.w, f - 6, '#1b0d12'); c.fillStyle = 'rgba(255,196,92,.6)'; c.fillRect(door.x + 3, top + 9, door.w - 6, f - 12); for (const k of [0, 1]) { const dx = k ? door.x + door.w - 34 : door.x; panel(c, dx, top + 14, 34, f - 14, '#8d1f1c'); panel(c, dx + 7, top + 34, 20, 34, '#ffd98a', { r: 3, line: 2 }); oval(c, dx + (k ? 7 : 27), top + 84, 3, 3, GOLD); }
  for (let i = 0, n = 9, s = (door.w + 44) / n; i < n; i++) { const at = door.x - 22 + i * s; c.fillStyle = i % 2 ? GOLD : '#a32a26'; c.beginPath(); c.moveTo(at, top - 22); c.lineTo(at + s, top - 22); c.lineTo(at + s, top + 12); c.arc(at + s / 2, top + 12, s / 2, 0, PI); c.closePath(); c.fill(); c.strokeStyle = INK; c.lineWidth = 2; c.stroke(); }
  tiles(c, LX - 22, LY - 40, LW + 40, top - LY + 44, ['#4f7a68', '#446b5b', '#5b8876']);
  // Çatı feneri: salonun ışığı buradan taşar
  panel(c, -900, LY + 40, 300, 96, '#efe2c0'); for (let i = 0; i < 6; i++) panel(c, -888 + i * 47, LY + 62, 41, 60, '#ffe2a0', { line: 2.5 }); tiles(c, -916, LY + 6, 332, 52, ['#6d2434', '#5a1f2b', '#7d3343']);
  const q = SIGN; for (const k of [40, q.w - 52]) panel(c, q.x + k, q.y + q.h - 6, 12, 30, '#3a4654', { line: 2 });
  panel(c, q.x, q.y, q.w, q.h, '#8d1f1c', { r: 16, line: 4 }); panel(c, q.x + 18, q.y + 16, q.w - 36, q.h - 32, '#2f0f18', { r: 8, line: 2.5, stroke: GOLD }); write(c, 'TALİH DAİRESİ', q.x + q.w / 2, q.y + q.h / 2 + 5, 46, '#f8dc6b', { gap: 6 });
} };
ROOF_GLOW.talih = [...WINDOWS.map((x) => [x + 14, LY + LH - LUCK.front + 28, 42, 52]), [LUCK.door.x + 36, LY + LH - LUCK.front + 16, LUCK.door.w - 72, LUCK.front - 18], ...Array.from({ length: 6 }, (_, i) => [-888 + i * 47, LY + 62, 41, 60])];

// --- garaj ---------------------------------------------------------------------------------------

add(GARAGE.x - 40, GARAGE.y - 50, GARAGE.w + 80, 520, (c) => {
  const { x, y, w, h } = GARAGE, foot = y + h;
  panel(c, x - 6, foot - 4, w + 12, 336, '#7a818b', { r: 14, stroke: '#565d67' });
  for (let i = 0; i < 70; i++) { c.fillStyle = pick(i, 61) > 0.5 ? '#868d97' : '#6e757f'; c.fillRect(x + 10 + pick(i, 62) * (w - 30), foot + 10 + pick(i, 63) * 300, 8, 4); }
  c.strokeStyle = '#f3e6bd'; c.lineWidth = 5; c.beginPath(); for (const px of [10, 446, 884]) { c.moveTo(x + px, foot + 24); c.lineTo(x + px, foot + 300); } c.stroke();
  for (const [px, py, r] of [[420, 270, 30], [640, 290, 22], [130, 288, 18]]) oval(c, x + px, foot + py, r, r * 0.5, 'rgba(24,26,34,.35)');
  shade(c, x + 8, foot - 8, w, 20); panel(c, x, y - 8, w, h + 8, '#c9cdd2'); rows(c, x + 2, y - 6, w - 4, h + 4, 30, 'rgba(60,66,76,.25)');
  for (let k = 0; k < 3; k++) { const gx = x + 34 + k * 290; panel(c, gx, y + 30, 252, h - 30, k === 1 ? '#22262d' : '#5f7f8f'); if (k === 1) { c.fillStyle = 'rgba(255,206,110,.28)'; c.fillRect(gx + 3, y + 33, 246, h - 36); panel(c, gx + 30, y + 70, 60, h - 70, '#a32a26', { r: 4, line: 2.5 }); for (let i = 0; i < 3; i++) { c.fillStyle = '#d8dde2'; c.fillRect(gx + 36, y + 78 + i * 13, 48, 3); } for (let i = 0; i < 3; i++) oval(c, gx + 200, foot - 12 - i * 20, 24, 10, INK); } else rows(c, gx + 2, y + 32, 248, h - 34, 13, 'rgba(20,34,44,.45)', 3); }
  panel(c, x + w / 2 - 150, y - 36, 300, 50, '#14181c', { r: 7, line: 4 }); write(c, 'GARAJ', x + w / 2, y - 9, 38, '#ffc65c', { gap: 8 });
  const t = TYRES; oval(c, t.x + 3, t.y + 12, 32, 20, 'rgba(38,34,20,.3)'); for (let i = 0; i < 3; i++) { oval(c, t.x, t.y - i * 13, 30, 19, INK); oval(c, t.x, t.y - i * 13 - 1, 13, 7, i === 2 ? '#8d8674' : '#3a4654'); }
});

// --- park: çimen, bank, çamaşır ipi ------------------------------------------------------------------

add(PARK.x - 10, PARK.y - 10, PARK.w + 20, PARK.h + 20, (c, t) => {
  lawn(c, t, PARK.x, PARK.y, PARK.w, PARK.h, '#a5bb74'); c.strokeStyle = '#e4d4a8'; c.lineWidth = 74; c.lineCap = 'round'; c.beginPath(); c.moveTo(PARK.x - 20, PARK.y + 290); c.quadraticCurveTo(PARK.x + 260, PARK.y + 240, PARK.x + PARK.w + 20, PARK.y + 60); c.stroke();
});

// Ayrı duran resimler
SPRITES.saksı = [90, 130, (c) => { oval(c, 48, 116, 28, 9, 'rgba(10,16,26,.35)'); for (const [a, l] of [[-2.5, 44], [-2.05, 54], [-1.57, 60], [-1.1, 54], [-0.65, 44]]) { const x = 45 + cos(a) * l, y = 74 + sin(a) * l; c.beginPath(); c.moveTo(45, 78); c.quadraticCurveTo(45 + cos(a) * l * 0.4 - 8, 60 + sin(a) * l * 0.7, x, y); c.quadraticCurveTo(45 + cos(a) * l * 0.5 + 10, 74 + sin(a) * l * 0.4, 45, 78); c.fillStyle = '#4c8c46'; c.fill(); c.strokeStyle = INK; c.lineWidth = 2; c.stroke(); } shape(c, [[24, 78], [66, 78], [60, 116], [30, 116]], '#c9a24b', 3); panel(c, 21, 72, 48, 11, '#e0bd62', { r: 3, line: 2.5 }); }];
SPRITES.direk = [30, 160, (c) => { oval(c, 16, 150, 14, 5, 'rgba(38,34,20,.25)'); panel(c, 11, 12, 8, 138, '#7a4a26', { line: 2.5 }); panel(c, 0, 16, 30, 7, '#7a4a26', { line: 2 }); }];
for (const [id, name, tone] of [['yedek', 'SANAYİ', '#2f7560'], ['servis', 'SAHİL', '#4b2ba0']]) SPRITES[id] = [BUS.w + 30, 230, (c) => {
  const { w } = BUS, h = 78 + BUS.h - 14, dx = w - BUS.door; oval(c, w / 2 + 8, h + 20, w / 2 + 8, 20, 'rgba(28,30,36,.3)'); c.save(); vanBody(c, name, tone); c.restore(); c.translate(6, 12);
  panel(c, dx - 6, 20, 64, h - 26, '#e6dcc2', { line: 3.5 }); panel(c, dx + 2, 28, 48, 42, '#bfe0ea', { r: 5 }); c.fillStyle = INK; c.fillRect(dx + 24.5, 22, 3, h - 30);
  for (const x of [70, w - 74]) { oval(c, x, h + 1, 25, 25, INK); oval(c, x, h + 1, 13, 13, '#c3ccd1'); c.fillStyle = '#5b6675'; c.fillRect(x - 11, h - 1.5, 22, 5); c.fillRect(x - 2.5, h - 10, 5, 22); }
}];
// İpteki çamaşır: iki direk arasında
export function laundry(ctx, now) {
  const [a, b] = LINE, y = a.y - 128; ctx.strokeStyle = INK; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(a.x, y); ctx.quadraticCurveTo((a.x + b.x) / 2, y + 34, b.x, y); ctx.stroke();
  [['#a32a26', 40, 50], [PAPER, 52, 60], ['#2f5d8a', 34, 44], ['#f8dc6b', 46, 54], ['#8d1f1c', 30, 40]].forEach(([tone, w, h], i) => { const u = 0.14 + i * 0.18, x = a.x + (b.x - a.x) * u, top = y + 68 * u * (1 - u) - 2, s = sin(now / 800 + i * 1.3) * 5; ctx.beginPath(); ctx.moveTo(x - w / 2, top); ctx.lineTo(x + w / 2, top); ctx.lineTo(x + w / 2 + s, top + h); ctx.lineTo(x - w / 2 + s, top + h); ctx.closePath(); ctx.fillStyle = tone; ctx.fill(); ctx.stroke(); for (const k of [-1, 1]) { ctx.fillStyle = '#c58a4e'; ctx.fillRect(x + (k * w) / 2 - k * 6 - 2, top - 6, 4, 10); } });
}
