// Derbinin çizimleri: çim, tribün, taraftar, formalı toplar, kaleci, hakem, top. Mahalledeki dil: düz boya, koyu kontur.
// Bakış hafif eğiktir; yüksekliği olan her şey ekranda yukarı doğru uzar (LIFT).
import { BALL, BAR, BOARD, BOX, CUT, DEEP, FX, FY, RING, TEAMS, dice } from './rules.js';
const { sin, cos, abs, min, max, floor, ceil, hypot, atan2, PI } = Math;
export const TAU = PI * 2, INK = '#161c2b', FONT = '"Barlow Condensed", "Arial Narrow", sans-serif', LIFT = 0.72, LINE = '#eef6ea';
export const EDGE = { x: FX + 440, top: -FY - 436, bottom: FY + 262 }; // stadyum resminin sınırları
export const HEADS = [-1, 1].map((s) => ({ x: s * (FX - 90), y: -FY - 372 }));
export const LAMPS = [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([x, y]) => ({ x: x * (FX + 230), y: y * (FY + 150) }));
const part = (hex, i) => parseInt(hex.slice(i, i + 2), 16);
export const mix = (hex, to, k) => `rgb(${[1, 3, 5].map((i) => Math.round(part(hex, i) * (1 - k) + part(to, i) * k)).join()})`;
export const rgba = (hex, a) => `rgba(${[1, 3, 5].map((i) => part(hex, i)).join()},${a})`;
const shelf = new Map();
export function sprite(key, w, h, paint, res = 2) { let s = shelf.get(key); if (!s) { s = document.createElement('canvas'); s.width = ceil(w * res); s.height = ceil(h * res); const c = s.getContext('2d'); c.scale(res, res); c.lineJoin = c.lineCap = 'round'; paint(c); shelf.set(key, s); } return s; }
export const glow = (color) => sprite(`ışık|${color}`, 128, 128, (c) => { const g = c.createRadialGradient(64, 64, 2, 64, 64, 64); for (const [p, a] of [[0, 1], [0.25, 0.55], [0.6, 0.16], [1, 0]]) g.addColorStop(p, rgba(color, a)); c.fillStyle = g; c.fillRect(0, 0, 128, 128); }, 1);
export const text = (c, t, x, y, px, color, { wide = 0, align = 'center', line = 0, stroke = INK } = {}) => { c.font = `800 ${px}px ${FONT}`; if (wide) { const w = c.measureText(t).width; if (w > wide) c.font = `800 ${(px * wide) / w}px ${FONT}`; } c.textAlign = align; c.textBaseline = 'middle'; if (line) { c.lineWidth = line; c.strokeStyle = stroke; c.strokeText(t, x, y); } c.fillStyle = color; c.fillText(t, x, y); };
const blob = (c, x, y, a, b, fill) => { c.fillStyle = fill; c.beginPath(); c.ellipse(x, y, a, b, 0, 0, TAU); c.fill(); };

// --- tribünün yerleri ---------------------------------------------------------------------------------

export const TOP = { rows: 7, step: 27, y: -FY - 78, gap: 30, cols: 37 }, SIDE = { rows: 7, step: 36, x: FX + DEEP + 74 }, LOW = { rows: 4, step: 30, y: FY + 122 };
// Her taraftar: yeri, takımı, bakışı. Üst tribün iki takıma ikiye bölünür; kart yazıları burada çıkar
export function seats() {
  const r = dice(7), list = []; const add = (q) => list.push({ v: floor(r() * 9), ph: r(), temper: 0.6 + r() * 0.4, e: 0, sad: 0, ...q });
  for (let row = TOP.rows - 1; row >= 0; row--) for (const side of [0, 1]) for (let i = 0; i < TOP.cols; i++) add({ block: 'top', side, row, col: i, x: (side ? 38 : -38 - (TOP.cols - 1) * TOP.gap) + i * TOP.gap + (row % 2) * 6 - 3, y: TOP.y - row * TOP.step, back: false });
  for (const side of [0, 1]) for (let row = SIDE.rows - 1; row >= 0; row--) for (let i = 0; i < 23; i++) add({ block: 'end', side, row, col: i, x: (side ? 1 : -1) * (SIDE.x + row * SIDE.step) + (r() - 0.5) * 8, y: -FY + 20 + i * 47 + (row % 2) * 20, back: false });
  for (let row = 0; row < LOW.rows; row++) for (let i = 0; i < 68; i++) { const x = (i - 33.5) * 31 + (row % 2) * 12; if (abs(x) > FX + 90) continue; add({ block: 'low', side: x < 0 ? 0 : 1, row, col: i, x, y: LOW.y + row * LOW.step, back: true }); }
  return list.sort((a, b) => a.y - b.y);
}
const SKIN = ['#e9d2ae', '#d3a883', '#f0dfae', '#bd8d68', '#e6bcb0'], COAT = ['#465a7c', '#6b5680', '#73614a', '#42665b', '#7f525c', '#566070'], HAIR = ['#2b2430', '#5a3b28', '#8a6a3a', '#3a3f52', '#c9b48a'];
// Poz: 0 durur, 1 kolları havada, 2 başını tutar
export const fan = (side, v, pose, back) => sprite(`t|${side}|${v}|${pose}|${back}`, 34, 48, (c) => {
  const T = TEAMS[side], skin = SKIN[v % 5], coat = v % 3 === 0 ? T.color : COAT[v % 6], hair = HAIR[(v * 3) % 5], arm = (x0, y0, x1, y1) => { c.strokeStyle = INK; c.lineWidth = 6.6; c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.stroke(); c.strokeStyle = coat; c.lineWidth = 4.2; c.stroke(); blob(c, x1, y1, 2.7, 2.7, skin); };
  if (pose === 1) { arm(9, 32, 5, 14); arm(25, 32, 29, 14); }
  c.fillStyle = coat; c.strokeStyle = INK; c.lineWidth = 1.8; c.beginPath(); c.roundRect(6.5, 27, 21, 22, [8, 8, 2, 2]); c.fill(); c.stroke();
  blob(c, 17, 19, 8.6, 8.8, INK); blob(c, 17, 19, 7.3, 7.5, back ? hair : skin);
  if (!back) { c.fillStyle = hair; c.beginPath(); c.arc(17, 18, 7.4, PI, TAU); c.quadraticCurveTo(17, 14 + (v % 3), 9.6, 18); c.fill(); for (const s of [-1, 1]) blob(c, 17 + s * 2.8, 20, 1.15, pose === 2 ? 0.6 : 1.3, INK); if (pose === 1) blob(c, 17, 23.6, 2, 1.8, '#7c2430'); }
  if (v % 4 === 1) { c.fillStyle = T.deep; c.beginPath(); c.arc(17, 16.5, 8, PI, TAU); c.fill(); blob(c, 17, 8.6, 2.2, 2.2, T.pale); }
  for (let i = 0; i < 5; i++) { c.fillStyle = i % 2 ? T.pale : T.color; c.fillRect(8.5 + i * 3.4, 26.5, 3.5, 5); } c.lineWidth = 1.1; c.strokeRect(8.5, 26.5, 17, 5); if (!back) { c.fillStyle = T.color; c.fillRect(20, 31, 4.5, 9); c.strokeRect(20, 31, 4.5, 9); }
  if (pose === 2) { arm(8, 32, 10, 17); arm(26, 32, 24, 17); }
});

// Kart yazısının harfleri: 4x5
const GLYPH = { A: '0110 1001 1111 1001 1001', C: '0111 1000 1000 1000 0111', E: '1111 1000 1110 1000 1111', G: '0111 1000 1011 1001 0111', H: '1001 1001 1111 1001 1001', K: '1001 1010 1100 1010 1001', L: '1000 1000 1000 1000 1111', N: '1001 1101 1011 1001 1001', O: '0110 1001 1001 1001 0110', R: '1110 1001 1110 1010 1001', S: '0111 1000 0110 0001 1110', U: '1001 1001 1001 1001 0110', V: '1001 1001 1001 0101 0010', Y: '1001 1001 0111 0001 0110', T: '1111 0110 0110 0110 0110', D: '1110 1001 1001 1001 1110', P: '1110 1001 1110 1000 1000', B: '1110 1001 1110 1001 1110', I: '0110 0110 0110 0110 0110', M: '1001 1111 1111 1001 1001', Z: '1111 0010 0100 1000 1111', '?': '1110 0001 0110 0000 0100', '!': '0100 0100 0100 0000 0100', ' ': '0000 0000 0000 0000 0000' };
const MARK = { 'İ': ['0110 0110 0110 0110 0110', 'nokta'], 'Ş': ['0111 1000 0110 0001 1110', 'kuyruk'], 'Ö': ['0110 1001 1001 1001 0110', 'nokta2'], 'Ü': ['1001 1001 1001 1001 0110', 'nokta2'] };
export function mosaic(word, side = 0) { // tribünün 7 sırası için sütun sütun açık/kapalı; üst ve alt sıra harf işaretlerine kalır
  const cols = []; for (const ch of word) { const [rows, mark] = MARK[ch] ?? [GLYPH[ch] ?? GLYPH[' ']], l = rows.split(' '); for (let x = 0; x < 4; x++) cols.push([mark === 'nokta' ? (x === 1 || x === 2 ? 1 : 0) : mark === 'nokta2' ? (x === 0 || x === 3 ? 1 : 0) : 0, ...l.map((q) => +q[x]), mark === 'kuyruk' && x === 1 ? 1 : 0]); cols.push([0, 0, 0, 0, 0, 0, 0]); }
  cols.pop(); const pad = max(0, floor((TOP.cols - cols.length) * (side ? 0.66 : 0.34))); return (col, row) => cols[col - pad]?.[TOP.rows - 1 - row] ?? 0;
}

// --- stadyum: bir kez çizilir --------------------------------------------------------------------------

const ADS = ['SİMİTÇİ BEKİR', 'HAN ÇAYEVİ', 'SON DURAK DOLMUŞ HATTI', 'MÜHÜR KIRTASİYE', 'İTİRAZ DİLEKÇESİ 5₺', 'USTA KAPORTA', 'NOTER ABLA', 'GÖZLÜKÇÜ HAKEM'], PAINT = [['#f3ead2', '#b3261e'], ['#1d5c8f', '#fff'], ['#f2c230', '#2a1d08'], ['#ffffff', '#1c6b46'], ['#b3261e', '#fff3dc'], ['#20283c', '#7fe0ff'], ['#f07d9a', '#3a1020'], ['#2b8a5a', '#fff']];
const field = (c, grow = 0) => { c.beginPath(); c.roundRect(-FX - grow, -FY - grow, (FX + grow) * 2, (FY + grow) * 2, CUT + grow); };
export function stadium(res) {
  const { x: EX, top, bottom } = EDGE, s = document.createElement('canvas'); s.width = ceil(EX * 2 * res); s.height = ceil((bottom - top) * res); const c = s.getContext('2d'), r = dice(21); c.scale(res, res); c.translate(EX, -top); c.lineJoin = c.lineCap = 'round';
  c.fillStyle = '#141b2d'; c.fillRect(-EX, top, EX * 2, bottom - top);
  // Üst tribün: basamaklar, koltuklar, arka duvar
  const steps = (x, y, w, h, tone) => { c.fillStyle = tone; c.fillRect(x, y, w, h); c.fillStyle = 'rgba(8,12,24,.35)'; c.fillRect(x, y + h - 6, w, 6); };
  c.fillStyle = '#232c45'; c.fillRect(-EX, top, EX * 2, 184); for (let x = -EX; x < EX; x += 88) { c.fillStyle = '#1a2238'; c.fillRect(x, top, 10, 172); c.fillStyle = '#ffe9b0'; c.fillRect(x + 34, top + 124, 30, 9); }
  for (let i = TOP.rows - 1; i >= 0; i--) { const y = TOP.y - i * TOP.step; steps(-EX, y - 13, EX * 2, TOP.step, i % 2 ? '#39435f' : '#414c6b'); for (const side of [0, 1]) for (let k = 0; k < TOP.cols; k++) { c.fillStyle = rgba(TEAMS[side].color, 0.34); c.fillRect((side ? 28 : -28 - TOP.cols * TOP.gap) + k * TOP.gap + 4, y - 9, 20, 9); } }
  c.fillStyle = '#5b6684'; c.fillRect(-20, TOP.y - TOP.rows * TOP.step, 40, TOP.rows * TOP.step + 16); for (let y = TOP.y - TOP.rows * TOP.step; y < TOP.y + 14; y += 9) { c.fillStyle = '#48536f'; c.fillRect(-20, y, 40, 3); }
  for (const { x, y } of HEADS) { c.fillStyle = '#0d1322'; c.fillRect(x - 6, y + 20, 12, 90); c.strokeStyle = '#0d1322'; c.lineWidth = 5; c.fillStyle = '#39435f'; c.fillRect(x - 92, y - 30, 184, 58); c.strokeRect(x - 92, y - 30, 184, 58); for (let i = 0; i < 8; i++) for (let k = 0; k < 2; k++) blob(c, x - 77 + i * 22, y - 14 + k * 27, 9.4, 9.4, '#fffbe6'); }
  // Yan tribünler
  for (const q of [-1, 1]) for (let i = SIDE.rows - 1; i >= 0; i--) { const x = q * (SIDE.x + i * SIDE.step); c.fillStyle = i % 2 ? '#39435f' : '#414c6b'; c.fillRect(x - SIDE.step / 2, -FY - 40, SIDE.step, FY * 2 + 110); c.fillStyle = 'rgba(8,12,24,.3)'; c.fillRect(q > 0 ? x - SIDE.step / 2 : x + SIDE.step / 2 - 5, -FY - 40, 5, FY * 2 + 110); }
  for (let i = 0; i < LOW.rows; i++) steps(-EX, LOW.y - 10 + i * LOW.step, EX * 2, LOW.step, i % 2 ? '#39435f' : '#414c6b');
  // Saha kenarı ve çim
  field(c, 78); c.fillStyle = '#2a3550'; c.fill(); field(c, 78); c.lineWidth = 5; c.strokeStyle = '#1a2238'; c.stroke(); field(c, 34); c.fillStyle = '#8c4a3c'; c.fill(); // toprak pist
  c.save(); field(c); c.clip(); c.fillStyle = '#3d9450'; c.fillRect(-FX, -FY, FX * 2, FY * 2);
  const w = (FX * 2) / 18, h = (FY * 2) / 10; for (let i = 0; i < 18; i++) for (let k = 0; k < 10; k++) { const n = (i % 2) + (k % 2) * 0.5; if (!n) continue; c.fillStyle = `rgba(150,226,120,${0.13 * n})`; c.fillRect(-FX + i * w, -FY + k * h, w + 0.5, h + 0.5); }
  for (const [x, y, a, b, k] of [[-FX + 40, 0, 95, 150, 0.4], [FX - 40, 0, 95, 150, 0.4], [0, 0, 120, 80, 0.2], [-FX + 240, 0, 50, 44, 0.25], [FX - 240, 0, 50, 44, 0.25]]) for (let i = 0; i < 90; i++) { const t = r() * TAU, d = r() ** 0.7; blob(c, x + cos(t) * a * d, y + sin(t) * b * d, 5 + r() * 15, 4 + r() * 9, `rgba(140,122,72,${k * 0.32})`); } // eskimiş çim
  c.lineWidth = 2; for (let i = 0; i < 2600; i++) { const x = (r() * 2 - 1) * FX, y = (r() * 2 - 1) * FY; c.strokeStyle = r() < 0.5 ? 'rgba(20,70,36,.22)' : 'rgba(190,240,150,.2)'; c.beginPath(); c.moveTo(x, y); c.lineTo(x + 2, y - 6); c.stroke(); }
  c.strokeStyle = LINE; c.fillStyle = LINE; c.lineWidth = 5; c.globalAlpha = 0.92; c.beginPath(); c.moveTo(0, -FY); c.lineTo(0, FY); c.stroke(); c.beginPath(); c.arc(0, 0, RING, 0, TAU); c.stroke(); blob(c, 0, 0, 8, 8, LINE);
  for (const q of [-1, 1]) { c.strokeRect(q > 0 ? FX - BOX.x : -FX - 10, -BOX.y, BOX.x + 10, BOX.y * 2); c.strokeRect(q > 0 ? FX - 100 : -FX - 10, -205, 110, 410); blob(c, q * (FX - 175), 0, 6, 6, LINE); c.beginPath(); c.arc(q * (FX - 175), 0, 130, q > 0 ? PI - 0.95 : -0.95, q > 0 ? PI + 0.95 : 0.95); c.stroke(); } c.globalAlpha = 1; c.restore();
  field(c, -2); c.lineWidth = 5; c.strokeStyle = LINE; c.stroke();
  boards(c);
  // Işık: saha aydınlık, kenarlar gece
  c.globalCompositeOperation = 'multiply'; const g = c.createRadialGradient(0, 0, 260, 0, 0, 1); void g; c.save(); c.scale(1, 0.66); const n = c.createRadialGradient(0, 0, 700, 0, 0, 1560); n.addColorStop(0, '#ffffff'); n.addColorStop(0.45, '#c3cbe6'); n.addColorStop(1, '#56608c'); c.fillStyle = n; c.fillRect(-EX, top * 1.6, EX * 2, (bottom - top) * 1.7); c.restore();
  c.globalCompositeOperation = 'lighter'; for (const { x, y } of LAMPS) { const L = c.createRadialGradient(x * 0.56, y * 0.5, 20, x * 0.56, y * 0.5, 560); L.addColorStop(0, 'rgba(255,248,214,.15)'); L.addColorStop(1, 'rgba(255,248,214,0)'); c.fillStyle = L; field(c); c.fill(); } c.globalCompositeOperation = 'source-over';
  return s;
}
// Reklam panoları: üstte yüzleri, altta sırtları görünür
function boards(c) {
  const x0 = -FX + CUT, W = (FX - CUT) * 2, n = ADS.length, w = W / n, h = BOARD * LIFT + 6; c.lineWidth = 3; c.strokeStyle = INK;
  for (let i = 0; i < n; i++) { const [bg, fg] = PAINT[i]; c.fillStyle = bg; c.fillRect(x0 + i * w, -FY - h, w, h); c.strokeRect(x0 + i * w, -FY - h, w, h); text(c, ADS[i], x0 + (i + 0.5) * w, -FY - h / 2 + 1, 25, fg, { wide: w - 22 }); }
  c.lineWidth = 15; c.strokeStyle = INK; for (const [sx, sy, a] of [[-1, -1, PI], [1, -1, -PI / 2], [1, 1, 0], [-1, 1, PI / 2]]) { c.beginPath(); c.arc(sx * (FX - CUT), sy * (FY - CUT), CUT + 7, a, a + PI / 2); c.stroke(); c.save(); c.lineWidth = 9; c.strokeStyle = sy < 0 ? '#dfe5f2' : '#3b4664'; c.stroke(); c.restore(); }
  c.fillStyle = '#3b4664'; c.fillRect(x0, FY + 2, W, 11); c.strokeRect(x0, FY + 2, W, 11); for (const q of [-1, 1]) for (const s of [-1, 1]) { const y = s > 0 ? 210 : -FY + CUT, H = FY - CUT - 210; c.lineWidth = 3; c.fillStyle = '#dfe5f2'; c.fillRect(q > 0 ? FX + 2 : -FX - 13, y, 11, H); c.strokeRect(q > 0 ? FX + 2 : -FX - 13, y, 11, H); }
  // Ceza köşesi: kırmızı gören burada bekler
  c.fillStyle = '#9b2430'; c.strokeRect(-105, FY + 22, 210, 62); c.fillRect(-105, FY + 22, 210, 62); text(c, 'CEZA KÖŞESİ', 0, FY + 76, 15, '#ffd9d4');
}

// --- kale --------------------------------------------------------------------------------------------

const at = (x, y, z) => [x, y - z * LIFT];
const bar = (c, a, b, w = 9) => { c.lineCap = 'round'; c.beginPath(); c.moveTo(...a); c.lineTo(...b); c.lineWidth = w + 4; c.strokeStyle = INK; c.stroke(); c.lineWidth = w; c.strokeStyle = '#fbfdff'; c.stroke(); };
// push: topun ağı şişirmesi { x, y, k }
export function net(c, q, half, push) {
  const F = q * FX, B = q * (FX + DEEP), P = (u, v, w) => { // u: ağızdan arkaya, v: boyuna, w: 0 üst, 1 yan
    let x = F + (B - F) * u, y = (v * 2 - 1) * half * (1 - u * 0.04), z = BAR * (1 - u * u * 0.55) * w; if (push) { const k = push.k * Math.exp(-(((x - push.x) / 60) ** 2) - ((y - push.y) / 70) ** 2); x += q * 26 * k; z += 16 * k; } return at(x, y, z);
  };
  c.fillStyle = 'rgba(16,24,40,.26)'; c.beginPath(); c.moveTo(F, -half); c.lineTo(B, -half * 0.96); c.lineTo(B, half * 0.96); c.lineTo(F, half); c.fill();
  c.lineWidth = 1.6; c.strokeStyle = 'rgba(240,246,255,.62)'; c.beginPath(); const rows = max(10, floor(half / 11)); for (let i = 0; i <= rows; i++) for (let k = 0; k < 6; k++) { const a = P(k / 6, i / rows, 1), b = P((k + 1) / 6, i / rows, 1); c.moveTo(...a); c.lineTo(...b); } for (let k = 0; k <= 6; k++) for (let i = 0; i < rows; i++) { c.moveTo(...P(k / 6, i / rows, 1)); c.lineTo(...P(k / 6, (i + 1) / rows, 1)); }
  for (const v of [0, 1]) for (let k = 0; k <= 6; k++) { c.moveTo(...P(k / 6, v, 1)); c.lineTo(...P(k / 6, v, 0)); } for (let i = 0; i <= rows; i++) { c.moveTo(...P(1, i / rows, 1)); c.lineTo(...P(1, i / rows, 0)); } c.stroke();
}
export const post = (c, q, y) => { c.fillStyle = 'rgba(10,20,20,.3)'; c.beginPath(); c.ellipse(q * FX, y + 3, 11, 6, 0, 0, TAU); c.fill(); bar(c, at(q * FX, y, 0), at(q * FX, y, BAR)); };
export const crossbar = (c, q, half) => bar(c, at(q * FX, -half, BAR), at(q * FX, half, BAR));

// --- oyuncular ---------------------------------------------------------------------------------------

// Dört projektör, dört soluk gölge
export function shadows(c, x, y, r, z = 0) { for (const l of LAMPS) { const dx = x - l.x, dy = y - l.y, d = hypot(dx, dy) || 1, k = 0.5 + z * 0.02 + d / 2600; c.save(); c.translate(x + (dx / d) * r * k, y + (dy / d) * r * k); c.rotate(atan2(dy, dx)); c.fillStyle = 'rgba(8,26,20,.15)'; c.beginPath(); c.ellipse(0, 0, r * (1.05 + k * 0.5), r * 0.72, 0, 0, TAU); c.fill(); c.restore(); } }
export function eyes(c, x, y, r, a, { mood = null, t = 0 } = {}) {
  const ux = cos(a), uy = sin(a);
  for (const s of [-1, 1]) { const ex = x + s * r * 0.37 + ux * r * 0.2, ey = y + uy * r * 0.17, e = r * 0.31;
    if (mood === 'x') { c.strokeStyle = INK; c.lineWidth = r * 0.11; c.beginPath(); c.moveTo(ex - e * 0.6, ey - e * 0.6); c.lineTo(ex + e * 0.6, ey + e * 0.6); c.moveTo(ex + e * 0.6, ey - e * 0.6); c.lineTo(ex - e * 0.6, ey + e * 0.6); c.stroke(); continue; }
    if (mood === 'uyku') { c.strokeStyle = INK; c.lineWidth = r * 0.1; c.beginPath(); c.arc(ex, ey - 1, e * 0.7, 0.3, PI - 0.3); c.stroke(); continue; }
    blob(c, ex, ey, e, mood === 'güç' ? e * 0.72 : e, '#fff'); if (mood === 'ters') { c.strokeStyle = INK; c.lineWidth = r * 0.07; c.beginPath(); for (let k = 0; k < 14; k++) { const q = t * 9 + k * 0.7, R = e * 0.8 * (k / 14); c.lineTo(ex + cos(q) * R, ey + sin(q) * R); } c.stroke(); } else blob(c, ex + ux * e * 0.42, ey + uy * e * 0.4, e * 0.52, e * 0.52, INK); }
}
const boots = (c, r, step, dir, amp, color = '#f7f4ea') => { const ux = cos(dir), uy = sin(dir); for (const s of [-1, 1]) { const f = sin(step) * s * amp, x = -uy * s * r * 0.42 + ux * f * r * 0.62, y = ux * s * r * 0.2 + uy * f * r * 0.42 + r * 0.52 - max(0, cos(step) * s) * amp * r * 0.14; blob(c, x, y, r * 0.33, r * 0.24, INK); blob(c, x, y - 0.6, r * 0.23, r * 0.15, color); } };
const shirt = (c, r, T, number, plain = false) => { c.save(); c.beginPath(); c.arc(0, 0, r - 1.2, 0, TAU); c.clip(); c.fillStyle = T.color; c.beginPath(); c.moveTo(-r, r * 0.2); c.quadraticCurveTo(0, r * 0.52, r, r * 0.2); c.lineTo(r, r); c.lineTo(-r, r); c.fill(); if (!plain) { c.fillStyle = T.pale; for (const x of [-0.72, 0.42]) c.fillRect(x * r, 0, r * 0.3, r * 1.1); c.globalCompositeOperation = 'destination-over'; c.globalCompositeOperation = 'source-over'; } c.restore(); c.save(); c.beginPath(); c.arc(0, 0, r - 1.2, 0, TAU); c.clip(); c.lineWidth = r * 0.09; c.strokeStyle = INK; c.beginPath(); c.moveTo(-r, r * 0.2); c.quadraticCurveTo(0, r * 0.52, r, r * 0.2); c.stroke(); c.restore(); if (number != null) text(c, String(number), 0, r * 0.68, r * 0.52, '#fff', { line: r * 0.13 }); };
// q: { x, y, r, a, side, hex, id, dir, speed, step, down, slide, charge, fx, me, t }
export function player(c, q) {
  const { r, t, fx } = q, T = TEAMS[q.side], run = min(1, q.speed / 260), bob = abs(sin(q.step)) * run * r * 0.12; c.save(); c.translate(q.x, q.y);
  if (fx.kayar > 0) { c.fillStyle = 'rgba(180,232,255,.55)'; c.beginPath(); c.ellipse(0, r * 0.5, r * 1.7, r * 0.95, 0, 0, TAU); c.fill(); }
  if (!q.bare) { c.lineWidth = q.me ? 5 : 3.6; c.strokeStyle = q.me ? '#fff' : T.color; c.beginPath(); c.ellipse(0, r * 0.42, r * 1.22, r * 0.86, 0, 0, TAU); c.stroke(); } if (q.me && !q.bare) { c.lineWidth = 2.4; c.strokeStyle = T.color; c.beginPath(); c.ellipse(0, r * 0.42, r * 1.38, r, 0, 0, TAU); c.stroke(); }
  if (q.down) { c.translate(0, r * 0.15); c.rotate((q.vx >= 0 ? 1 : -1) * 1.35); } else { boots(c, r, q.step, q.dir, run, q.fx.barut > 0 ? '#ff8a2a' : '#f7f4ea'); c.translate(0, -r * 0.3 - bob); if (q.slide) { const a = q.dir; c.rotate(a); c.scale(1.24, 0.84); c.rotate(-a); } }
  if (fx.barut > 0) { c.globalCompositeOperation = 'lighter'; c.drawImage(glow('#ff7a1f'), -r * 2, -r * 1.2, r * 4, r * 4); c.globalCompositeOperation = 'source-over'; }
  blob(c, 0, 0, r + 1.4, r + 1.4, INK); blob(c, 0, 0, r - 1.2, r - 1.2, q.hex); c.save(); c.beginPath(); c.arc(0, 0, r - 1.2, 0, TAU); c.clip(); blob(c, -r * 0.28, -r * 0.42, r * 0.7, r * 0.5, 'rgba(255,255,255,.2)'); c.restore(); shirt(c, r, T, q.id); eyes(c, 0, -r * 0.2, r, q.a, { mood: q.down ? 'x' : fx.ters > 0 ? 'ters' : q.charge > 0.2 ? 'güç' : null, t });
  if (q.bot) { c.strokeStyle = INK; c.lineWidth = 2.2; c.beginPath(); c.moveTo(0, -r); c.lineTo(0, -r - 7); c.stroke(); blob(c, 0, -r - 8, 3.4, 3.4, '#f8dc6b'); }
  c.restore(); if (q.down) for (let i = 0; i < 3; i++) { const a = t * 5 + (i * TAU) / 3; star(c, q.x + cos(a) * r * 1.1, q.y - r * 1.15 + sin(a) * r * 0.32, 5.4); }
}
export function star(c, x, y, r, color = '#f8dc6b') { c.beginPath(); for (let i = 0; i < 10; i++) { const a = (i * PI) / 5 - PI / 2, q = i % 2 ? r * 0.45 : r; c.lineTo(x + cos(a) * q, y + sin(a) * q); } c.closePath(); c.fillStyle = color; c.fill(); c.lineWidth = 1.4; c.strokeStyle = INK; c.stroke(); }
export function keeper(c, q) {
  const { r, t } = q, T = TEAMS[q.side], d = q.side ? -1 : 1, dive = q.dive > 0 ? Math.sign(q.dvy) : 0; c.save(); c.translate(q.x, q.y); boots(c, r, q.step, PI / 2, min(1, abs(q.vy ?? 0) / 200), '#20283c'); c.translate(0, -r * 0.3); if (dive) c.scale(0.86, 1.2);
  blob(c, 0, 0, r + 1.4, r + 1.4, INK); blob(c, 0, 0, r - 1.2, r - 1.2, '#e8cfa6'); shirt(c, r, { color: T.deep, pale: T.color }, null, true); text(c, '1', 0, r * 0.68, r * 0.52, T.pale); c.fillStyle = T.color; c.strokeStyle = INK; c.lineWidth = 2; c.beginPath(); c.arc(0, -r * 0.42, r * 0.84, PI, TAU); c.closePath(); c.fill(); c.stroke(); c.beginPath(); c.roundRect(d > 0 ? 0 : -r * 1.25, -r * 0.52, r * 1.25, r * 0.2, 3); c.fillStyle = T.deep; c.fill(); c.stroke();
  eyes(c, 0, -r * 0.08, r * 0.92, q.a, { mood: q.sleep ? 'uyku' : null }); for (const s of [-1, 1]) { const x = d * r * 0.72, y = dive ? dive * r * 1.16 + s * r * 0.26 : s * r * 0.86 + r * 0.2; blob(c, x, y, r * 0.38, r * 0.38, INK); blob(c, x, y, r * 0.29, r * 0.29, '#fff7c2'); } c.restore();
  if (q.sleep) for (let i = 0; i < 3; i++) { const k = (t * 0.6 + i / 3) % 1; c.globalAlpha = 1 - k; text(c, 'Z', q.x + 14 + k * 18, q.y - r - 12 - k * 34, 16 + k * 12, '#fff', { line: 4 }); c.globalAlpha = 1; }
}
export function referee(c, q) {
  const { r, t, show } = q; c.save(); c.translate(q.x, q.y); if (q.down) { c.translate(0, r * 0.1); c.rotate(1.3); } else { boots(c, r, q.step, q.dir, min(1, q.speed / 200), '#20283c'); c.translate(0, -r * 0.3 - abs(sin(q.step)) * 2 * min(1, q.speed / 200)); }
  blob(c, 0, 0, r + 1.4, r + 1.4, INK); blob(c, 0, 0, r - 1.2, r - 1.2, '#f1ddb9'); c.save(); c.beginPath(); c.arc(0, 0, r - 1.2, 0, TAU); c.clip(); c.fillStyle = '#dcef3c'; c.beginPath(); c.moveTo(-r, r * 0.12); c.quadraticCurveTo(0, r * 0.45, r, r * 0.12); c.lineTo(r, r); c.lineTo(-r, r); c.fill(); c.lineWidth = 3.4; c.strokeStyle = INK; c.beginPath(); c.moveTo(-r, r * 0.12); c.quadraticCurveTo(0, r * 0.45, r, r * 0.12); c.stroke(); c.fillStyle = INK; c.beginPath(); c.moveTo(-6, r * 0.3); c.lineTo(6, r * 0.3); c.lineTo(0, r * 0.66); c.fill(); c.fillRect(-r, r * 0.74, r * 2, 3); c.restore(); c.strokeStyle = INK; c.lineWidth = 1.6; c.beginPath(); c.moveTo(r * 0.3, r * 0.3); c.lineTo(r * 0.52, r * 0.56); c.stroke(); blob(c, r * 0.55, r * 0.64, 4.4, 3.4, INK); blob(c, r * 0.55, r * 0.64, 2.9, 2, '#ff5b4a');
  eyes(c, 0, -r * 0.24, r * 1.06, q.a, { mood: q.down ? 'x' : null }); if (q.blind) { c.fillStyle = '#fff3dc'; c.strokeStyle = INK; c.lineWidth = 2; c.beginPath(); c.roundRect(-r, -r * 0.5, r * 2, r * 0.5, 4); c.fill(); c.stroke(); c.beginPath(); c.moveTo(r, -r * 0.3); c.lineTo(r * 1.4, -r * 0.6 + sin(t * 8) * 3); c.stroke(); } c.restore();
  if (show && !q.down) { const up = min(1, show.t * 5), x = q.x + r * 0.95, y = q.y - r * 1.5 - up * 14; c.strokeStyle = INK; c.lineWidth = 8; c.beginPath(); c.moveTo(q.x + r * 0.7, q.y - r * 0.3); c.lineTo(x, y + 8); c.stroke(); c.strokeStyle = '#dcef3c'; c.lineWidth = 4.6; c.stroke(); c.save(); c.translate(x, y); c.rotate(0.12); c.fillStyle = show.kind === 'red' ? '#e5262c' : show.kind === 'yellow' ? '#ffd42a' : '#fff8e2'; c.strokeStyle = INK; c.lineWidth = 2.4; const w = show.kind === 'law' ? 22 : 17, h = show.kind === 'law' ? 28 : 25; c.beginPath(); c.roundRect(-w / 2, -h, w, h, 2.5); c.fill(); c.stroke(); if (show.kind === 'law') { c.strokeStyle = '#b3261e'; c.lineWidth = 2; c.beginPath(); for (let i = 0; i < 3; i++) { c.moveTo(-6, -h + 8 + i * 6); c.lineTo(6 - i * 2, -h + 8 + i * 6); } c.stroke(); } c.restore(); }
}
// Topun benekleri küre üstünde döner
const DOTS = [[0, 0, 1], [0.89, 0, 0.45], [0.28, 0.85, 0.45], [-0.72, 0.53, 0.45], [-0.72, -0.53, 0.45], [0.28, -0.85, 0.45]].flatMap((p) => [p, p.map((x) => -x)]);
export const turnBall = (m, dx, dy) => { const d = hypot(dx, dy); if (d < 0.01) return m; const a = d / BALL, x = -dy / d, y = dx / d, C = cos(a), S = sin(a), rot = ([u, v, w]) => { const k = (x * u + y * v) * (1 - C); return [u * C + y * w * S + x * k, v * C - x * w * S + y * k, w * C + (x * v - y * u) * S]; }; return m.map(rot); };
export const freshBall = () => DOTS;
export function football(c, x, y, z, dots, { hot = 0, t = 0, extra = false } = {}) {
  const r = BALL * (1 + z * 0.0016), Y = y - z * LIFT - 4; if (hot > 0) { c.globalCompositeOperation = 'lighter'; const g = 74 + sin(t * 40) * 8; c.drawImage(glow('#ff7a1f'), x - g / 2, Y - g / 2, g, g); c.globalCompositeOperation = 'source-over'; }
  blob(c, x, Y, r + 1.6, r + 1.6, INK); blob(c, x, Y, r - 0.4, r - 0.4, extra ? '#ffe07a' : '#fdfdf8'); c.save(); c.beginPath(); c.arc(x, Y, r - 0.4, 0, TAU); c.clip(); for (const [u, v, w] of dots) if (w > -0.15) { c.save(); c.translate(x + u * r, Y + v * r); c.rotate(atan2(v, u)); blob(c, 0, 0, r * 0.3 * max(0.12, w), r * 0.3, INK); c.restore(); } blob(c, x - r * 0.35, Y - r * 0.45, r * 0.3, r * 0.2, 'rgba(255,255,255,.8)'); c.restore();
}
void min;
