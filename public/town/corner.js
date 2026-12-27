// Hanın talih köşesi, garaj ve yanındaki ağaçlık: zeminle birlikte boyanan, değişmeyen çizim.
// Masalar burada küçük ve sadedir; fişler, kartlar ve ayrıntılı masa ekranı felt.js'tedir.
import { BAR, CARD_TABLES, GARAGE, HAN, LINE, NOOK, PARK, ROULETTE, TYRES } from './plan.js';
import { SPOTS, GRID } from './luck.js';
import { BUS } from './rules.js';
import { INK, PAPER, SPRITES, TAU, add, cols, glass, lawn, oval, panel, pick, rows, shade, shape, vanBody, write } from './art.js';

const { sin, PI } = Math;
export const GOLD = '#f2c230', FELT = '#17594a', TONES = { kırmızı: '#a32a26', siyah: '#1c2430', yeşil: '#2f8a5f' };

// Yarım ay masa: düz kenarı yukarıda. k: kenardan içeri pay
export function moon(c, { x, y, rx, ry }, k = 0) { c.beginPath(); c.moveTo(x - rx + k, y + k * 0.7); c.lineTo(x + rx - k, y + k * 0.7); c.ellipse(x, y + k * 0.7, rx - k, ry - k * 1.3, 0, 0, PI); c.closePath(); }
export const shoe = (c, x, y) => { panel(c, x, y, 34, 21, INK, { r: 4, line: 2 }); panel(c, x + 4, y + 3, 26, 14, '#4b2ba0', { r: 2, line: 1.5, stroke: PAPER }); }; // kart kutusu
export const rack = (c, x, y) => { panel(c, x, y, 58, 15, '#331b0e', { r: 4, line: 2 }); ['#a32a26', PAPER, '#2f5d8a', GOLD].forEach((tone, i) => panel(c, x + 4 + i * 13, y - 2, 11, 13, tone, { r: 3, line: 1.5 })); }; // dağıtanın fişleri

// Küçük rulet masası: çarkın ortası ve örtünün köşesi
export const BOWL = { x: ROULETTE.x + 54, y: ROULETTE.y + 48, r: 45 }, CLOTH = { x: ROULETTE.x + 112, y: ROULETTE.y + 18, k: 0.115 };

add(NOOK.x - 10, HAN.y - 4, NOOK.w + 20, HAN.h, (c) => {
  // Halı
  const n = NOOK;
  shade(c, n.x + 4, n.y + 6, n.w, n.h, 0.25, 0); panel(c, n.x, n.y, n.w, n.h, '#8d1f1c'); panel(c, n.x + 10, n.y + 10, n.w - 20, n.h - 20, '#29425f', { line: 4, stroke: GOLD });
  c.save(); c.beginPath(); c.rect(n.x + 12, n.y + 12, n.w - 24, n.h - 24); c.clip();
  for (let r = 0; r * 42 < n.h + 42; r++) for (let k = 0; k * 84 < n.w + 84; k++) { const x = n.x + k * 84 + (r % 2 ? 42 : 0), y = n.y + r * 42; shape(c, [[x, y - 30], [x + 30, y], [x, y + 30], [x - 30, y]], '#314d6d'); shape(c, [[x, y - 11], [x + 11, y], [x, y + 11], [x - 11, y]], '#3f5f82'); oval(c, x + 42, y, 3, 3, '#c9a24b'); }
  c.restore();

  // Tezgâhın arkası: raflar, şişeler, bardaklar
  const b = BAR, top = HAN.y;
  panel(c, b.x - 6, top + 6, b.w + 12, 90, '#5d3520'); for (const y of [38, 74]) { c.fillStyle = 'rgba(255,196,110,.16)'; c.fillRect(b.x, top + y - 28, b.w, 26); panel(c, b.x, top + y, b.w, 6, '#a5683a', { line: 2 }); }
  for (let i = 0; i < 11; i++) { const x = b.x + 16 + i * 21; if (i % 4 === 3) { oval(c, x, top + 28, 9, 9, '#c58a4e'); continue; } const tone = ['#2f8a5f', '#a32a26', '#c98a2a', '#4f7a9a'][(i * 3) % 4]; panel(c, x - 6, top + 20, 12, 17, tone, { r: 3, line: 2 }); panel(c, x - 2.500, top + 13, 5, 8, tone, { line: 1.5 }); }
  for (let i = 0; i < 9; i++) glass(c, b.x + 20 + i * 25, top + 62, 0.62, 0);
  // Tezgâh ve üstündeki veresiye defteri
  shade(c, b.x + 4, b.y + 14, b.w, b.h, 0.35); panel(c, b.x, b.y + 16, b.w, b.h - 16, '#6b3f26'); cols(c, b.x + 2, b.y + 20, b.w - 4, b.h - 24, 40, 'rgba(30,14,6,.35)', 3); panel(c, b.x - 6, b.y, b.w + 12, 20, '#a5683a', { r: 4 });
  panel(c, b.x + 66, b.y + 24, 108, 21, '#f8efd9', { r: 3, line: 2 }); write(c, 'VERESİYE', b.x + 120, b.y + 36, 18, '#a32a26', { gap: 1.5 });
  panel(c, b.x + 176, b.y + 2, 38, 14, '#f8efd9', { line: 2 }); c.fillStyle = INK; c.fillRect(b.x + 194, b.y + 2, 2, 14); for (let i = 0; i < 3; i++) { c.fillRect(b.x + 180, b.y + 5 + i * 3, 11, 1.2); c.fillRect(b.x + 199, b.y + 5 + i * 3, 11, 1.2); }
  // Köşenin tabelası
  panel(c, -18, top + 8, 180, 42, '#17594a', { r: 7, line: 3.5 }); panel(c, -13, top + 13, 170, 32, 'transparent', { r: 5, line: 2, stroke: GOLD }); write(c, 'TALİH KÖŞESİ', 72, top + 31, 27, '#f8dc6b', { gap: 1 });

  // 21 masaları ve tabureleri
  for (const q of CARD_TABLES) {
    c.save(); c.translate(4, 14); moon(c, q); c.fillStyle = 'rgba(10,16,26,.4)'; c.fill(); c.restore();
    for (const s of q.seats) { oval(c, s.x, s.y + 9, 23, 16, 'rgba(10,16,26,.35)'); c.beginPath(); c.ellipse(s.x, s.y + 2, 22, 15, 0, 0, TAU); c.fillStyle = '#6b3f26'; c.fill(); c.strokeStyle = INK; c.lineWidth = 3; c.stroke(); oval(c, s.x, s.y - 1, 14, 8, '#a5683a'); }
    c.save(); c.translate(0, 8); moon(c, q); c.fillStyle = '#4a2a18'; c.fill(); c.lineWidth = 3; c.strokeStyle = INK; c.stroke(); c.restore();
    moon(c, q); c.fillStyle = '#7a4a2e'; c.fill(); c.stroke(); moon(c, q, 10); c.fillStyle = FELT; c.fill(); c.lineWidth = 2; c.strokeStyle = GOLD; c.stroke();
    c.save(); c.translate(q.x, q.y + 11); c.scale(0.7, 0.7); shoe(c, -136, -4); rack(c, 84, 0); c.restore();
  }

  // Rulet masası
  const r = ROULETTE;
  shade(c, r.x + 5, r.y + 16, r.w, r.h, 0.4, 24); panel(c, r.x, r.y + 9, r.w, r.h - 6, '#4a2a18', { r: 24 }); panel(c, r.x, r.y, r.w, r.h - 8, '#7a4a2e', { r: 24 }); panel(c, r.x + 8, r.y + 7, r.w - 16, r.h - 22, FELT, { r: 18, line: 2, stroke: GOLD });
  oval(c, BOWL.x + 3, BOWL.y + 6, BOWL.r, BOWL.r, 'rgba(10,16,26,.4)'); oval(c, BOWL.x, BOWL.y, BOWL.r, BOWL.r, INK); oval(c, BOWL.x, BOWL.y, BOWL.r - 3, BOWL.r - 3, '#8a5a34');
  c.save(); c.translate(CLOTH.x, CLOTH.y); c.scale(CLOTH.k, CLOTH.k * 1.75); c.translate(-GRID.x, -GRID.y); // örtü uzaktan yalnızca renkleriyle seçilir
  SPOTS.forEach((q) => { if (q.tone) { c.fillStyle = TONES[q.tone]; c.fillRect(q.x, q.y, q.w, q.h); } c.strokeStyle = 'rgba(243,246,245,.7)'; c.lineWidth = 7; c.strokeRect(q.x, q.y, q.w, q.h); }); c.restore();
});

// --- garaj ---------------------------------------------------------------------------------------

add(GARAGE.x - 20, GARAGE.y - 50, GARAGE.w + 60, 520, (c) => {
  const { x, y, w, h } = GARAGE, foot = y + h;
  panel(c, x - 6, foot - 4, w + 12, 330, '#7a818b', { r: 14, stroke: '#565d67' });
  for (let i = 0; i < 36; i++) { c.fillStyle = pick(i, 61) > 0.5 ? '#868d97' : '#6e757f'; c.fillRect(x + 10 + pick(i, 62) * (w - 30), foot + 10 + pick(i, 63) * 296, 8, 4); }
  c.strokeStyle = '#f3e6bd'; c.lineWidth = 5; c.beginPath(); for (const px of [16, w - 22]) { c.moveTo(x + px, foot + 24); c.lineTo(x + px, foot + 296); } c.stroke();
  for (const [px, py, r] of [[300, 270, 26], [110, 286, 18]]) oval(c, x + px, foot + py, r, r * 0.5, 'rgba(24,26,34,.35)');
  shade(c, x + 8, foot - 8, w, 20); panel(c, x, y - 8, w, h + 8, '#c9cdd2'); rows(c, x + 2, y - 6, w - 4, h + 4, 30, 'rgba(60,66,76,.25)');
  panel(c, x + 22, y + 30, 186, h - 30, '#5f7f8f'); rows(c, x + 24, y + 32, 182, h - 34, 13, 'rgba(20,34,44,.45)', 3); // inik kepenk
  const g = x + 228; panel(c, g, y + 30, 190, h - 30, '#22262d'); c.fillStyle = 'rgba(255,206,110,.28)'; c.fillRect(g + 3, y + 33, 184, h - 36); // açık bölme: alet dolabı, lastikler
  panel(c, g + 22, y + 66, 60, h - 66, '#a32a26', { r: 4, line: 2.5 }); for (let i = 0; i < 3; i++) { c.fillStyle = '#d8dde2'; c.fillRect(g + 28, y + 75 + i * 13, 48, 3); } for (let i = 0; i < 3; i++) oval(c, g + 142, foot - 12 - i * 20, 24, 10, INK);
  panel(c, x + w / 2 - 110, y - 36, 220, 50, '#14181c', { r: 7, line: 4 }); write(c, 'GARAJ', x + w / 2, y - 9, 38, '#ffc65c', { gap: 8 });
  const t = TYRES; oval(c, t.x + 3, t.y + 12, 32, 20, 'rgba(38,34,20,.3)'); for (let i = 0; i < 3; i++) { oval(c, t.x, t.y - i * 13, 30, 19, INK); oval(c, t.x, t.y - i * 13 - 1, 13, 7, i === 2 ? '#8d8674' : '#3a4654'); }
});
add(PARK.x - 10, PARK.y - 10, PARK.w + 20, PARK.h + 20, (c, t) => lawn(c, t, PARK.x, PARK.y, PARK.w, PARK.h, '#a5bb74'));

// Ayrı duran resimler
SPRITES.direk = [30, 160, (c) => { oval(c, 16, 150, 14, 5, 'rgba(38,34,20,.25)'); panel(c, 11, 12, 8, 138, '#7a4a26', { line: 2.5 }); panel(c, 0, 16, 30, 7, '#7a4a26', { line: 2 }); }];
SPRITES.yedek = [BUS.w + 30, 230, (c) => {
  const { w } = BUS, h = 78 + BUS.h - 14, dx = w - BUS.door; oval(c, w / 2 + 8, h + 20, w / 2 + 8, 20, 'rgba(28,30,36,.3)'); c.save(); vanBody(c, 'SANAYİ', '#2f7560'); c.restore(); c.translate(6, 12);
  panel(c, dx - 6, 20, 64, h - 26, '#e6dcc2', { line: 3.5 }); panel(c, dx + 2, 28, 48, 42, '#bfe0ea', { r: 5 }); c.fillStyle = INK; c.fillRect(dx + 24.5, 22, 3, h - 30);
  for (const x of [70, w - 74]) { oval(c, x, h + 1, 25, 25, INK); oval(c, x, h + 1, 13, 13, '#c3ccd1'); c.fillStyle = '#5b6675'; c.fillRect(x - 11, h - 1.5, 22, 5); c.fillRect(x - 2.5, h - 10, 5, 22); }
}];
// İpteki çamaşır: iki direk arasında
export function laundry(ctx, now) {
  const [a, b] = LINE, y = a.y - 128; ctx.strokeStyle = INK; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(a.x, y); ctx.quadraticCurveTo((a.x + b.x) / 2, y + 26, b.x, y); ctx.stroke();
  [['#a32a26', 38, 48], [PAPER, 46, 56], ['#2f5d8a', 34, 44]].forEach(([tone, w, h], i) => { const u = 0.22 + i * 0.28, x = a.x + (b.x - a.x) * u, top = y + 52 * u * (1 - u) - 2, s = sin(now / 800 + i * 1.3) * 5; ctx.beginPath(); ctx.moveTo(x - w / 2, top); ctx.lineTo(x + w / 2, top); ctx.lineTo(x + w / 2 + s, top + h); ctx.lineTo(x - w / 2 + s, top + h); ctx.closePath(); ctx.fillStyle = tone; ctx.fill(); ctx.stroke(); for (const k of [-1, 1]) { ctx.fillStyle = '#c58a4e'; ctx.fillRect(x + (k * w) / 2 - k * 6 - 2, top - 6, 4, 10); } });
}
