// Hanın batı kanadı (tezgâh, şömine, salona inen merdiven), garaj ve yanındaki ağaçlık: zeminle birlikte boyanan,
// değişmeyen çizim. Alttaki salonunki salon.js'tedir.
import { BAR, GARAGE, HAN, HEARTH, LINE, PARK, STAIRS, TYRES } from './plan.js';
import { BUS } from './rules.js';
import { INK, PAPER, SPRITES, TAU, add, cols, glass, lawn, oval, panel, pick, rows, shade, shape, vanBody, write } from './art.js';

const { sin, PI } = Math, GOLD = '#f2c230';

add(HAN.x, HAN.y - 4, 620, HAN.h, (c) => {
  // Tezgâhın arkası: raflar, şişeler, bardaklar
  const b = BAR, top = HAN.y;
  panel(c, b.x - 6, top + 6, b.w + 12, 90, '#5d3520'); for (const y of [38, 74]) { c.fillStyle = 'rgba(255,196,110,.16)'; c.fillRect(b.x, top + y - 28, b.w, 26); panel(c, b.x, top + y, b.w, 6, '#a5683a', { line: 2 }); }
  for (let i = 0; i < 11; i++) { const x = b.x + 16 + i * 21; if (i % 4 === 3) { oval(c, x, top + 28, 9, 9, '#c58a4e'); continue; } const tone = ['#2f8a5f', '#a32a26', '#c98a2a', '#4f7a9a'][(i * 3) % 4]; panel(c, x - 6, top + 20, 12, 17, tone, { r: 3, line: 2 }); panel(c, x - 2.500, top + 13, 5, 8, tone, { line: 1.5 }); }
  for (let i = 0; i < 9; i++) glass(c, b.x + 20 + i * 25, top + 62, 0.62, 0);
  // Tezgâh: tepsi, bardaklar, simit tabağı
  shade(c, b.x + 4, b.y + 14, b.w, b.h, 0.35); panel(c, b.x, b.y + 16, b.w, b.h - 16, '#6b3f26'); cols(c, b.x + 2, b.y + 20, b.w - 4, b.h - 24, 40, 'rgba(30,14,6,.35)', 3); panel(c, b.x - 6, b.y, b.w + 12, 20, '#a5683a', { r: 4 });
  c.beginPath(); c.ellipse(b.x + 52, b.y + 8, 32, 7, 0, 0, TAU); c.fillStyle = '#d8dde2'; c.fill(); c.strokeStyle = INK; c.lineWidth = 2; c.stroke(); for (const k of [-15, 0, 15]) glass(c, b.x + 52 + k, b.y - 4, 0.6, 1);
  oval(c, b.x + 196, b.y + 8, 24, 6, PAPER); c.strokeStyle = '#b5662a'; c.lineWidth = 5; for (const k of [-9, 8]) { c.beginPath(); c.ellipse(b.x + 196 + k, b.y + 3, 8, 5, 0, 0, TAU); c.stroke(); }

  // Şömine: taş ocak, raf, önünde yün post. Ateşi view.js yakar
  const f = HEARTH, m = f.x + f.w / 2;
  panel(c, f.x + 26, top - 2, f.w - 52, 60, '#8a7f74'); rows(c, f.x + 28, top, f.w - 56, 56, 19, 'rgba(40,30,24,.4)'); panel(c, f.x, top + 54, f.w, 76, '#a39788', { r: 4 });
  for (let r = 0; r < 4; r++) { cols(c, f.x + (r % 2 ? 14 : 0), top + 56 + r * 18, f.w - (r % 2 ? 16 : 2), 18, 30, 'rgba(50,38,30,.45)'); } rows(c, f.x + 2, top + 56, f.w - 4, 72, 18, 'rgba(50,38,30,.45)');
  panel(c, f.x - 10, top + 46, f.w + 20, 14, '#6b3f26', { r: 3 }); panel(c, m - 48, top + 70, 96, 60, '#17100c', { r: 6 });
  for (const [k, tone] of [[-60, '#c9a24b'], [58, '#4f7a9a']]) { panel(c, m + k - 7, top + 28, 14, 18, tone, { r: 4, line: 2 }); } write(c, 'OCAKBAŞI', m, top + 24, 21, '#ffe2b0', { gap: 1 });
  c.save(); c.translate(m, 386); c.beginPath(); for (let i = 0; i <= 26; i++) { const a = (i / 26) * TAU, k = i % 2 ? 0.93 : 1.04; c.lineTo(Math.cos(a) * 88 * k, sin(a) * 36 * k); } c.closePath(); c.fillStyle = '#f0e4cc'; c.fill(); c.lineWidth = 3; c.strokeStyle = INK; c.stroke(); c.restore(); oval(c, m, 386, 62, 22, 'rgba(190,160,112,.35)');

  // Salona inen merdiven: kırmızı halı, pirinç korkuluk, aşağıdan vuran ışık
  const s = STAIRS, mid = s.x + s.w / 2, N = 7, step = s.h / N;
  shade(c, s.x - 12, s.y - 6, s.w + 34, s.h + 12, 0.35, 4); panel(c, s.x, s.y, s.w, s.h, '#12070a', { line: 4 });
  for (let i = 0; i < N; i++) { const y = s.y + s.h - (i + 1) * step, dim = 1 - i / N, k = i * 5; c.fillStyle = `rgb(${[214, 200, 184].map((v) => Math.round(v * (0.28 + dim * 0.72))).join()})`; c.fillRect(s.x + 4 + k, y + 1, s.w - 8 - k * 2, step - 3); c.fillStyle = `rgb(${[168, 28, 48].map((v) => Math.round(v * (0.42 + dim * 0.6))).join()})`; c.fillRect(s.x + 46 + k * 0.8, y + 1, s.w - 92 - k * 1.6, step - 3); c.fillStyle = `rgba(242,194,48,${0.25 + dim * 0.6})`; for (const e of [s.x + 46 + k * 0.8, s.x + s.w - 50 - k * 0.8]) c.fillRect(e, y + 1, 4, step - 3); }
  const g = c.createLinearGradient(0, s.y, 0, s.y + s.h * 0.7); g.addColorStop(0, 'rgba(255,206,120,.5)'); g.addColorStop(1, 'rgba(255,206,120,0)'); c.fillStyle = g; c.fillRect(s.x + 3, s.y + 3, s.w - 6, s.h * 0.7);
  for (const x of [s.x - 7, s.x + s.w + 7]) { for (let i = 0; i < 5; i++) panel(c, x - 3, s.y - 20 + i * 27, 6, 28, '#c9a24b', { line: 1.5 }); panel(c, x - 5, s.y - 28, 10, s.h + 20, GOLD, { r: 5, line: 2.5 }); }
  for (let i = 0; i < 8; i++) panel(c, s.x + 8 + i * 28, s.y - 26, 5, 24, '#c9a24b', { line: 1.5 }); panel(c, s.x - 10, s.y - 32, s.w + 20, 9, GOLD, { r: 4, line: 2.5 });
  for (const x of [s.x - 7, s.x + s.w + 7]) { panel(c, x - 7, s.y + s.h - 22, 14, 32, GOLD, { r: 3, line: 2.5 }); oval(c, x, s.y + s.h - 26, 10, 10, INK); oval(c, x, s.y + s.h - 26, 7.500, 7.500, '#ffe27a'); }
  panel(c, mid - 104, s.y - 72, 208, 46, '#6d0f1c', { r: 8, line: 4 }); panel(c, mid - 98, s.y - 66, 196, 34, 'transparent', { r: 5, line: 2, stroke: GOLD }); write(c, 'TALİH SALONU', mid, s.y - 48, 28, '#f8dc6b', { gap: 1.5 });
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
