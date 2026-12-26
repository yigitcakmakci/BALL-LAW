// 2D yarışın parçaları, mahallenin kalemiyle: koyu kontur, düz boya. Hepsi gündüz rengindedir, geceyi ışık haritası yapar (flat.js).
// Her parça bir kez çizilip saklanır.
import { drop, onWipe, store } from '../vault.js';
import { INK, TAU, oval, panel, shape, write } from '../town/art.js';
import { spriteAtlas } from './atlas.js';
import { COLORS } from '../shared.js';
import { dice } from './road.js';
const { sin, cos, min, max, floor, ceil, PI } = Math;

export const SEAT = [[20, -9.5], [4, 10], [4, -10], [-14, 10], [-14, -10], [-31, 10], [-31, -10]]; // ilki şoför
export const LIFT = 0.62, RES = 1.6; // yükseklik ekranda bu kadar yukarı kayar; saklanan resmin inceliği
const CREAM = '#f6efdc', GLASS = '#93b7c6', LIT = '#ffdc8c', GLOW = 'rgba(255,184,92,';

const LIMIT = 380, shelf = new Map();
onWipe(() => shelf.clear());
export const wipe = () => { for (const s of shelf.values()) drop(s.canvas); shelf.clear(); };
let beat = 0;
export const tick = () => { beat++; };
// Saklanan resim; en uzun süredir kullanılmayan yer açar
export function art(key, w, h, paint, res = RES) {
  let s = shelf.get(key); if (s) { s.at = beat; return s.canvas; }
  if (shelf.size >= LIMIT) { let old = null; for (const [k, q] of shelf) if (!old || q.at < old[1].at) old = [k, q]; drop(old[1].canvas); shelf.delete(old[0]); }
  const canvas = store(ceil(w * res), ceil(h * res)), c = canvas.getContext('2d'); c.scale(canvas.width / w, canvas.height / h); c.lineJoin = c.lineCap = 'round'; paint(c); shelf.set(key, { canvas, at: beat }); return canvas;
}
export const have = (key) => shelf.has(key);

const part = (hex, i) => parseInt(hex.slice(i, i + 2), 16);
export const tint = (hex, k) => { const to = k < 0 ? [28, 26, 44] : [255, 250, 236], t = Math.abs(k); return `rgb(${[1, 3, 5].map((i, n) => Math.round(part(hex, i) + (to[n] - part(hex, i)) * t)).join()})`; };
export const rgba = (hex, a) => `rgba(${[1, 3, 5].map((i) => part(hex, i)).join()},${a})`;

// Işık lekesi
export const glow = (color) => art(`ışık|${color}`, 128, 128, (c) => { const g = c.createRadialGradient(64, 64, 2, 64, 64, 64); for (const [p, a] of [[0, 1], [0.3, 0.62], [0.62, 0.2], [1, 0]]) g.addColorStop(p, rgba(color, a)); c.fillStyle = g; c.fillRect(0, 0, 128, 128); }, 1);
// Far: burundan ileri açılan ışık
export const cone = () => art('far', 256, 160, (c) => { const g = c.createRadialGradient(4, 80, 4, 4, 80, 250); for (const [p, a] of [[0, 1], [0.25, 0.62], [0.65, 0.2], [1, 0]]) g.addColorStop(p, `rgba(255,232,186,${a})`); c.fillStyle = g; c.filter = 'blur(7px)'; c.beginPath(); c.moveTo(6, 70); c.lineTo(250, 14); c.lineTo(250, 146); c.lineTo(6, 90); c.closePath(); c.fill(); }, 1);

// --- insanlar ---------------------------------------------------------------------------------------

let folks = null; onWipe(() => { folks = null; });
export const atlas = () => (folks ??= spriteAtlas());
export const ball = (color) => art(`top|${color}`, 64, 64, (c) => { c.fillStyle = INK; c.beginPath(); c.arc(32, 32, 26, 0, TAU); c.fill(); c.fillStyle = COLORS[color].hex; c.beginPath(); c.arc(32, 32, 23.4, 0, TAU); c.fill(); c.globalAlpha = 0.18; c.fillStyle = '#141032'; c.beginPath(); c.arc(32, 32, 23.4, 0, TAU); c.arc(27, 26, 28, 0, TAU, true); c.fill('evenodd'); });

// --- binalar ----------------------------------------------------------------------------------------

const WALL = {
  sanayi: ['#b98f7a', '#a89a90', '#b0a07e', '#93a09a'], bulvar: ['#e2bd8b', '#cf8f78', '#a9bba0', '#d4a9a0', '#9fb6c6', '#e6cf9c'], carsi: ['#e8b483', '#d98c78', '#bfcfa2', '#e9cf90', '#cfa3a8'],
  istasyon: ['#c4c0a4', '#9fb5ac', '#c9a88b'], kopru: ['#b9b7a0'], sahil: ['#efe2c4', '#a9ccd2', '#ebb8a4', '#d3ddb9'], iskele: ['#ece1c6', '#b7d0d6', '#e2c39a'], ara: ['#d9a27a', '#c9b48c', '#b8906f'],
};
const ROOF = ['#b8644a', '#98939c', '#c07a50', '#8a9aa2'], STRIPE = ['#d23c36', '#2f7d5a', '#e0902a', '#2f6fb0'];
export const wallOf = (b) => { const l = WALL[b.zone]; return l[b.seed % l.length]; };
export const roofOf = (b) => ROOF[b.roof], heightOf = (b) => 24 + b.h * 0.58; // ekrandaki boyu

// Cephe: üst yarısı gündüz resmi, alt yarısı yalnızca yanan ışıklar. front: dükkânlı ön yüz
export const faceKey = (b, front) => `${b.id}|${front ? 'ön' : 'yan'}`;
export function face(b, front) {
  const w = front ? b.w : b.d, h = heightOf(b);
  return art(faceKey(b, front), w, h * 2, (c) => {
    const r = dice(b.seed + (front ? 1 : 2)), wall = wallOf(b), sign = front ? b.sign : null, base = sign ? 47 : 9, lit = (fn) => { c.save(); c.translate(0, h); c.beginPath(); c.rect(0, 0, w, h); c.clip(); fn(); c.restore(); };
    c.fillStyle = front ? wall : tint(wall, -0.16); c.fillRect(0, 0, w, h);
    c.fillStyle = 'rgba(28,26,44,.16)'; c.fillRect(0, 0, w, 6); c.fillRect(0, h - 5, w, 5);
    for (let i = 0; i < w / 16; i++) c.fillRect(r() * w, 8 + r() * (h - 16), 7, 2.5); // dökülen sıva
    const F = 26, floors = max(0, floor((h - base - 4) / F)), n = max(1, floor((w - 8) / 28)), gap = w / n;
    for (let i = 0; i < floors; i++) {
      const y = h - base - (i + 1) * F + 4; c.fillStyle = 'rgba(28,26,44,.13)'; if (i) c.fillRect(0, y + F - 3, w, 2.5);
      for (let k = 0; k < n; k++) {
        const x = gap * (k + 0.5) - 8, on = r() < b.lit, what = r(); panel(c, x, y, 16, 16, on ? LIT : GLASS, { r: 1.5, line: 2.2 }); c.fillStyle = on ? '#e0a03c' : 'rgba(255,255,255,.35)'; if (what < 0.4) c.fillRect(x + 1.4, y + 1.4, 4, 13); if (what < 0.2) c.fillRect(x + 10.6, y + 1.4, 4, 13); c.fillStyle = INK; c.fillRect(x + 7.2, y, 1.7, 16);
        if (on && what > 0.93) { oval(c, x + 8, y + 12, 5, 5, INK); lit(() => { c.fillStyle = `${GLOW}.62)`; c.fillRect(x + 1, y + 1, 14, 5); }); } else if (on) lit(() => { c.fillStyle = `${GLOW}.62)`; c.fillRect(x + 1, y + 1, 6, 14); c.fillRect(x + 9, y + 1, 6, 14); });
        if (front && what > 0.45 && what < 0.62) { panel(c, x - 5, y + 11, 26, 9, tint(wall, 0.3), { r: 1, line: 2 }); if (what < 0.52) for (let q = 0; q < 4; q++) oval(c, x - 1 + q * 6, y + 10, 3, 3, q % 2 ? '#d95f76' : '#5f8f57'); } else { c.fillStyle = tint(wall, 0.4); c.fillRect(x - 2, y + 16.5, 20, 2.5); }
      }
    }
    if (sign) {
      const y = h - 47, awning = b.awning ?? (r() < 0.45 ? floor(r() * 4) : null), door = 22, side = r() < 0.5, dx = side ? 7 : w - 7 - door, wx = side ? 7 + door + 5 : 7, ww = w - 19 - door;
      panel(c, wx, h - 23, ww, 17, '#ffe7b4', { r: 1.5, line: 2.4 }); panel(c, dx, h - 23, door, 23, '#7a4f3a', { r: 1.5, line: 2.4 }); panel(c, dx + 4, h - 19, door - 8, 10, '#ffe7b4', { r: 1, line: 1.6 });
      for (let i = 0; i < ww / 11 - 1; i++) { const k = r(); oval(c, wx + 7 + i * 11, h - 10.5, 4, 4.5, ['#d95f4a', '#5f8f57', '#4a7fae', '#e0a03c', '#8a5a7a'][floor(k * 5)]); }
      lit(() => { c.fillStyle = `${GLOW}.5)`; c.fillRect(wx + 1, h - 22, ww - 2, 9); c.fillRect(dx + 5, h - 18, door - 10, 8); });
      if (awning !== null) { const m = max(4, floor(w / 13)), q = (w - 6) / m; for (let i = 0; i < m; i++) { c.fillStyle = i % 2 ? CREAM : STRIPE[awning]; c.beginPath(); c.moveTo(3 + i * q, h - 26); c.lineTo(3 + (i + 1) * q, h - 26); c.lineTo(3 + (i + 1) * q, h - 18); c.arc(3 + (i + 0.5) * q, h - 18, q / 2, 0, PI); c.closePath(); c.fill(); c.lineWidth = 1.5; c.strokeStyle = INK; c.stroke(); } }
      panel(c, 4, y, w - 8, 21, '#20202c', { r: 2, line: 2.6 });
      const px = min(20, ((w - 20) / b.sign.text.length) * 2.05); write(c, b.sign.text, w / 2, y + 11.5, px, tint(b.sign.color, 0.15), { gap: 0.6 });
      lit(() => { c.shadowColor = b.sign.color; c.shadowBlur = 16; for (let i = 0; i < 2; i++) write(c, b.sign.text, w / 2, y + 11.5, px, rgba(b.sign.color, 0.85), { gap: 0.6 }); c.shadowBlur = 0; });
    }
    c.lineWidth = 3; c.strokeStyle = INK; c.strokeRect(1.5, 1.5, w - 3, h - 3);
  });
}
// Dam: kiremit ya da düz; düz damda su deposu, çanak, çamaşır
export const roofKey = (b) => `${b.id}|dam`;
export const roof = (b) => art(roofKey(b), b.w, b.d, (c) => {
  const { w, d } = b, r = dice(b.seed + 5), base = roofOf(b); c.fillStyle = base; c.fillRect(0, 0, w, d);
  if (b.roof % 2 === 0) {
    c.fillStyle = tint(base, 0.12); c.fillRect(0, d / 2, w, d / 2); c.strokeStyle = tint(base, -0.24); c.lineWidth = 1.8; c.beginPath(); for (let y = 11; y < d; y += 11) { c.moveTo(0, y); for (let x = 0; x < w; x += 9) c.quadraticCurveTo(x + 4.5, y + 5, x + 9, y); } c.stroke();
    c.fillStyle = tint(base, -0.35); c.fillRect(0, d / 2 - 3, w, 6);
    if (r() < 0.7) { const x = 20 + r() * (w - 50), y = d * 0.62; panel(c, x, y, 17, 17, '#a88a78', { r: 2, line: 2.5 }); oval(c, x + 8.5, y + 8.5, 4.5, 4.5, INK); }
  } else {
    c.strokeStyle = tint(base, 0.3); c.lineWidth = 7; c.strokeRect(6, 6, w - 12, d - 12); c.strokeStyle = tint(base, -0.35); c.lineWidth = 2; c.strokeRect(10, 10, w - 20, d - 20);
    c.fillStyle = tint(base, -0.08); for (let i = 0; i < 3; i++) c.fillRect(16 + r() * (w - 60), 16 + r() * (d - 50), 26, 18);
    const put = (fn) => { c.save(); c.translate(26 + r() * max(4, w - 62), 26 + r() * max(4, d - 58)); fn(); c.restore(); };
    if (w > 100) put(() => { c.fillStyle = 'rgba(28,26,44,.3)'; c.fillRect(-13, -4, 34, 20); panel(c, -16, -10, 32, 20, '#cfd8dc', { r: 9, line: 2.5 }); c.fillStyle = '#e9f0f2'; c.fillRect(-10, -6, 20, 4); }); // su deposu
    if (r() < 0.6) put(() => { oval(c, 3, 4, 11, 11, 'rgba(28,26,44,.3)'); oval(c, 0, 0, 11, 11, INK); oval(c, 0, 0, 8.5, 8.5, '#e4e8ea'); oval(c, 2, 2, 3, 3, '#7c8794'); }); // çanak
    if (r() < 0.45) put(() => { c.strokeStyle = INK; c.lineWidth = 1.6; c.beginPath(); c.moveTo(-24, 0); c.lineTo(28, 0); c.stroke(); for (let i = 0; i < 4; i++) panel(c, -21 + i * 12, 0, 9, 13, ['#d95f4a', '#f3f6f5', '#4a7fae', '#f2c230'][i], { r: 1, line: 1.6 }); }); // çamaşır
  }
  c.lineWidth = 3; c.strokeStyle = INK; c.strokeRect(1.5, 1.5, w - 3, d - 3);
}, 1.2);

// --- araçlar: üst üste konan dilimler -------------------------------------------------------------

// parts: [alt, üst yükseklik, biçim(c), yan renk, üst yüzü boyayan]. Her parça dört satır: ışıltı, kontur, yan, üst
export function model(key, len, wide, parts) {
  const w = len + 16, h = wide + 16, canvas = art(key, w, h * 4 * parts.length, (c) => parts.forEach(([, , path, side, top], i) => {
    const row = (k, fn) => { c.save(); c.translate(w / 2, h * (i * 4 + k + 0.5)); c.beginPath(); path(c); fn(); c.restore(); };
    row(0, () => { c.lineWidth = 11; c.strokeStyle = c.fillStyle = '#fff6df'; c.stroke(); c.fill(); }); row(1, () => { c.lineWidth = 5; c.strokeStyle = c.fillStyle = INK; c.stroke(); c.fill(); });
    row(2, () => { c.fillStyle = side; c.fill(); }); row(3, () => { c.save(); c.clip(); top(c); c.restore(); });
  }), 1.8);
  return { canvas, w, h, parts, rh: canvas.height / (4 * parts.length) };
}
const box = (x0, x1, y, r = 6) => (c) => c.roundRect(x0, -y, x1 - x0, y * 2, r), flat = (color) => (c) => { c.fillStyle = color; c.fillRect(-120, -60, 240, 120); };

export const dolmus = (color) => {
  const hex = COLORS[color].hex; return model(`dolmuş|${color}`, 94, 46, [
    [1, 5, (c) => { for (const x of [-37, 21]) for (const y of [-23, 15]) c.roundRect(x, y, 17, 8, 3); c.rect(-44, -18, 88, 36); }, '#14161d', flat('#14161d')],
    [5, 11, box(-46, 47, 21.5, 9), tint(hex, -0.3), flat(hex)],
    [11.5, 14, box(-46, 46, 21.5, 9), CREAM, flat(CREAM)],
    [14.5, 19, box(-46, 46, 21.5, 9), tint(hex, -0.12), (c) => {
      flat(hex)(c); c.fillStyle = tint(hex, 0.25); c.fillRect(-46, -21.5, 92, 3);
      panel(c, -42, -18, 72, 36, '#8a6446', { r: 5, line: 2.2 }); c.fillStyle = 'rgba(28,26,44,.2)'; for (let x = -36; x < 28; x += 8) c.fillRect(x, -17, 1.5, 34); for (const x of [-41, -24, -6]) for (const y of [-16.5, 1.5]) { panel(c, x, y, 17, 15, '#c4505f', { r: 3.5, line: 1.8 }); panel(c, x, y, 5, 15, '#94323f', { r: 2.5, line: 1.8 }); } panel(c, 10, -17, 16, 15, '#3f5f8a', { r: 3.5, line: 1.8 }); panel(c, 10, -17, 5, 15, '#2c4568', { r: 2.5, line: 1.8 });
      shape(c, [[29, -18], [35, -16], [35, 16], [29, 18]], GLASS, 2); c.fillStyle = 'rgba(255,255,255,.6)'; c.fillRect(31, -12, 2, 9); c.strokeStyle = tint(hex, -0.3); c.lineWidth = 1.8; c.beginPath(); for (const y of [-9, 0, 9]) { c.moveTo(38.5, y); c.lineTo(44, y); } c.stroke();
    }],
  ]);
};
// Kapıların üstündeki iki çember; öndekinde hat levhası yanar
export const hoop = (color) => { const hex = COLORS[color].hex; return model(`çember|${color}`, 94, 46, [[31, 34, (c) => { c.roundRect(24, -20.5, 7, 41, 3); c.roundRect(-46, -20.5, 6, 41, 3); }, tint(hex, -0.2), (c) => { flat(hex)(c); c.fillStyle = '#ffc65c'; c.fillRect(26, -11, 3, 22); }]]); };

const HUES = ['#cfd5e2', '#a2434f', '#4a6fae', '#ece4cf', '#5d6274', '#8a9e70', '#c07848', '#5f9cab'];
export function car(kind, hue) {
  if (kind === 'otobus') return model('otobüs', 178, 52, [[1, 5, (c) => { for (const x of [-64, 44]) for (const y of [-27, 19]) c.roundRect(x, y, 22, 8, 3); }, '#14161d', flat('#14161d')], [5, 12, box(-88, 88, 25, 7), '#8f2b30', flat('#c23c3f')], [12.5, 18, box(-87, 87, 24.5, 7), '#7fa3b4', flat(GLASS)], [18.5, 21, box(-88, 88, 25, 7), '#b03539', (c) => { flat('#d9d2c0')(c); c.fillStyle = '#c23c3f'; c.fillRect(-88, -25, 176, 5); c.fillRect(-88, 20, 176, 5); panel(c, -46, -13, 34, 26, '#b9b3a4', { r: 3, line: 2 }); panel(c, 22, -9, 22, 18, '#b9b3a4', { r: 3, line: 2 }); write(c, '118', 66, 0, 17, INK); }]]);
  if (kind === 'kamyonet') { const col = HUES[(hue + 2) % 8]; return model(`kamyonet|${hue}`, 106, 44, [[1, 5, (c) => { for (const x of [-42, 24]) for (const y of [-23, 15]) c.roundRect(x, y, 18, 8, 3); }, '#14161d', flat('#14161d')], [5, 13, (c) => { c.roundRect(-52, -20.5, 72, 41, 3); c.roundRect(22, -20, 30, 40, 7); }, tint(col, -0.3), (c) => { flat(col)(c); panel(c, -48, -17, 64, 34, '#7a5a40', { r: 2, line: 2 }); }], [13.5, 20, (c) => { c.roundRect(24, -18, 20, 36, 5); if (hue % 2) for (let i = 0; i < 6; i++) { c.moveTo(-31 + (i % 3) * 21, i < 3 ? -8 : 8); c.arc(-40 + (i % 3) * 21, i < 3 ? -8 : 8, 9, 0, TAU); } else c.roundRect(-45, -14, 57, 28, 3); }, hue % 2 ? '#39703c' : '#8f7a5c', (c) => { flat(hue % 2 ? '#5fa852' : '#d9c39a')(c); if (hue % 2) { c.fillStyle = '#39703c'; for (let i = 0; i < 18; i++) c.fillRect(-50 + i * 4, -18, 1.5, 36); } else { c.fillStyle = '#b89e6e'; for (const x of [-27, -8]) c.fillRect(x, -14, 2.5, 28); } c.fillStyle = col; c.fillRect(22, -20, 30, 40); c.fillStyle = GLASS; c.fillRect(38, -14, 5, 28); }]]); }
  const cab = kind === 'taksi', col = cab ? '#f5b81e' : HUES[hue];
  return model(cab ? 'taksi' : `araba|${hue}`, 78, 38, [
    [1, 4, (c) => { for (const x of [-30, 16]) for (const y of [-19.5, 12.5]) c.roundRect(x, y, 14, 7, 3); }, '#14161d', flat('#14161d')],
    [4, 10, box(-38, 38, 17.5, 10), tint(col, -0.3), (c) => { flat(col)(c); c.strokeStyle = tint(col, -0.3); c.lineWidth = 1.6; c.beginPath(); c.moveTo(20, -13); c.lineTo(33, -11); c.moveTo(20, 13); c.lineTo(33, 11); c.stroke(); if (cab) for (let i = 0; i < 13; i++) for (const s of [-1, 1]) { c.fillStyle = i % 2 ? INK : '#fff'; c.fillRect(-32 + i * 5, s * 15.5 - 1.5, 5, 3); } }],
    [10.5, 16, box(-23, 15, 14, 6), '#5f7f92', (c) => { flat(GLASS)(c); c.fillStyle = col; c.beginPath(); c.roundRect(-16, -11.5, 23, 23, 4); c.fill(); c.lineWidth = 1.6; c.strokeStyle = INK; c.stroke(); }],
    ...(cab ? [[16.5, 20, box(-7, 0, 8, 2), '#c98a12', flat('#ffe9a8')]] : []),
  ]);
}

// Vapur yandan: üst yarısı gündüz, alt yarısı yanan lombozlar. Su çizgisi alttadır
export const ferry = () => art('vapur', 620, 330, (c) => {
  const lit = (fn) => { c.save(); c.translate(0, 165); fn(); c.restore(); }, deck = (x, y, w, h, n) => { panel(c, x, y, w, h, '#f3efe2', { r: 4 }); c.fillStyle = 'rgba(28,26,44,.14)'; c.fillRect(x + 2, y + 2, w - 4, 4); const gap = w / n; for (let i = 0; i < n; i++) { const q = x + gap * (i + 0.5) - 8; panel(c, q, y + 9, 16, h - 17, LIT, { r: 4, line: 2.2 }); lit(() => { c.fillStyle = `${GLOW}.6)`; c.beginPath(); c.roundRect(q + 1, y + 10, 14, h - 19, 3); c.fill(); }); } panel(c, x - 8, y - 5, w + 16, 7, '#c9b78c', { r: 3, line: 2.4 }); };
  c.fillStyle = INK; c.fillRect(150, 8, 3, 60); shape(c, [[153, 9], [184, 14], [153, 22]], '#d23c36', 2); // direk ve bayrak
  panel(c, 268, 6, 46, 46, '#f2c230', { r: 4 }); panel(c, 265, 4, 52, 15, '#2b2f3a', { r: 4 }); deck(214, 48, 176, 26, 6); deck(130, 78, 330, 28, 11); deck(66, 108, 470, 26, 15);
  c.beginPath(); c.moveTo(8, 126); c.lineTo(612, 122); c.quadraticCurveTo(600, 152, 566, 164); c.lineTo(48, 164); c.quadraticCurveTo(18, 150, 8, 126); c.closePath(); c.fillStyle = '#f8f5ea'; c.fill(); c.save(); c.clip(); c.fillStyle = '#c9382f'; c.fillRect(0, 153, 620, 12); c.fillStyle = '#2f6fb0'; c.fillRect(0, 144, 620, 4); c.restore(); c.lineWidth = 3.5; c.strokeStyle = INK; c.stroke();
  for (let x = 74; x < 460; x += 60) { oval(c, x, 137, 7, 7, INK); oval(c, x, 137, 5, 5, '#e8663f'); oval(c, x, 137, 2.4, 2.4, '#f8f5ea'); } write(c, 'SAHİL', 512, 138, 15, '#2f4a78', { gap: 1 });
}, 1.5);

// --- eşya ve ağaçlar: hep ayakta duran resimler. Dayanak noktası alt ortadadır -----------------------

const FRUIT = ['#f0861e', '#e3402f', '#8ec63f', '#f2c230', '#b6458f'], CLOTH = ['#e8433f', '#f2c230', '#3b9bd9', CREAM, '#e06aa8'];
const THING = {
  kutu: (c) => { panel(c, -10, -25, 20, 25, '#3f8f66', { r: 2 }); panel(c, -12, -30, 24, 7, '#2f6f4e', { r: 2 }); },
  sandalye: (c, t) => { c.strokeStyle = INK; c.lineWidth = 2.5; c.beginPath(); for (const x of [-7, 7]) { c.moveTo(x, -8); c.lineTo(x, 0); } c.stroke(); panel(c, -9, -25, 18, 12, CLOTH[t], { r: 2, line: 2.5 }); panel(c, -10, -14, 20, 8, CLOTH[t], { r: 2, line: 2.5 }); },
  masa: (c) => { c.fillStyle = INK; c.fillRect(-2, -14, 4, 14); oval(c, 0, -18, 19, 13, INK); oval(c, 0, -18, 16.5, 10.5, CREAM); c.save(); c.beginPath(); c.ellipse(0, -18, 16.5, 10.5, 0, 0, TAU); c.clip(); c.fillStyle = '#d23c36'; for (let i = -3; i < 4; i++) c.fillRect(i * 7, -30, 3, 24); c.restore(); for (const x of [-6, 7]) { panel(c, x - 2.5, -26, 5, 8, '#c4521e', { r: 1, line: 1.5 }); } },
  kasa: (c, t) => { for (let i = 0; i < 7; i++) { oval(c, -11 + i * 3.7, -13 - (i % 2) * 3, 4.8, 4.8, INK); oval(c, -11 + i * 3.7, -13 - (i % 2) * 3, 3.5, 3.5, FRUIT[t]); } panel(c, -15, -12, 30, 12, '#c08a4e', { r: 1, line: 2.5 }); c.fillStyle = INK; c.fillRect(-13, -6.5, 26, 1.8); },
  tezgah: (c, t) => { panel(c, -27, -17, 54, 17, '#a9713c', { r: 1 }); for (const [x, k] of [[-17, 0], [0, 1], [17, 2]]) for (let i = 0; i < 4; i++) { oval(c, x - 6 + i * 4, -19 - (i % 2) * 2, 4, 4, INK); oval(c, x - 6 + i * 4, -19 - (i % 2) * 2, 2.8, 2.8, FRUIT[(k + t) % 5]); } c.fillStyle = INK; for (const x of [-26, 24]) c.fillRect(x, -44, 2.5, 42); for (let i = 0; i < 6; i++) { c.fillStyle = i % 2 ? CREAM : ['#e3402f', '#2f8fd0', '#1f9640', '#f07d00', '#8a35d1'][t]; c.beginPath(); c.moveTo(-27 + i * 9, -56); c.lineTo(-18 + i * 9, -56); c.lineTo(-20 + i * 10, -38); c.arc(-25 + i * 10, -38, 5, 0, PI); c.closePath(); c.fill(); c.lineWidth = 1.8; c.strokeStyle = INK; c.stroke(); } },
  karpuz: (c) => { for (const [x, y] of [[-14, -8], [0, -8], [14, -8], [-7, -19], [7, -19], [0, -29]]) { oval(c, x, y, 9, 9, INK); oval(c, x, y, 7, 7, '#5fae52'); c.strokeStyle = '#2f6b38'; c.lineWidth = 1.8; c.beginPath(); for (const q of [-3, 1, 5]) { c.moveTo(x + q, y - 6); c.quadraticCurveTo(x + q + 2, y, x + q, y + 6); } c.stroke(); } },
  koni: (c) => { oval(c, 0, -2, 10, 4, INK); shape(c, [[-7, -3], [-2, -22], [2, -22], [7, -3]], '#ff7a2e', 2.5); shape(c, [[-5, -9], [-3.5, -14], [3.5, -14], [5, -9]], '#fff'); },
  saksi: (c) => { for (const [x, y, r, k] of [[-7, -18, 8, '#4f9160'], [7, -18, 8, '#4f9160'], [0, -24, 9, '#6bb077']]) { oval(c, x, y, r + 2, r + 2, INK); oval(c, x, y, r, r, k); } for (const [x, y] of [[-6, -20], [5, -22], [0, -28]]) oval(c, x, y, 3, 3, '#ff9cc4'); shape(c, [[-9, -13], [9, -13], [7, 0], [-7, 0]], '#c8704a', 2.5); },
};
export const thing = (kind, tone) => art(`${kind}|${tone}`, 72, 72, (c) => { c.translate(36, 66); THING[kind](c, tone); }, 1.8);

// Ağaç: gece boyasıyla, çünkü ışıklardan sonra çizilir
export const tree = (palm, k) => art(`${palm ? 'palmiye' : 'çınar'}|${k}`, 110, 110, (c) => {
  c.translate(55, 100); const r = dice(k * 91 + 7);
  if (palm) {
    c.strokeStyle = INK; c.lineWidth = 9; c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(-7, -26, 0, -50); c.stroke(); c.strokeStyle = '#6d4d44'; c.lineWidth = 5; c.stroke();
    for (const [tone, w] of [[INK, 11], ['#2f7a5e', 7]]) for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU + k * 0.4, x = cos(a) * 36, y = sin(a) * 24; c.strokeStyle = tone; c.lineWidth = w; c.beginPath(); c.moveTo(0, -52); c.quadraticCurveTo(x * 0.6, -62 + y * 0.7, x, -46 + y); c.stroke(); } oval(c, 0, -52, 5, 5, '#8a5f3c'); return;
  }
  c.fillStyle = INK; c.fillRect(-5, -34, 10, 36); c.fillStyle = '#5a4048'; c.fillRect(-2.5, -34, 5, 34);
  const blobs = Array.from({ length: 7 }, (_, i) => { const a = (i / 6) * TAU; return i === 6 ? [0, -56, 24] : [cos(a) * 20, -54 + sin(a) * 15, 15 + r() * 5]; });
  for (const [x, y, q] of blobs) oval(c, x, y, q + 3, q + 3, INK); for (const [x, y, q] of blobs) oval(c, x, y, q, q, '#24573f'); for (const [x, y, q] of blobs) oval(c, x - 3, y - 4, q * 0.62, q * 0.6, '#35784f'); for (let i = 0; i < 6; i++) oval(c, -16 + r() * 28, -68 + r() * 24, 3.5, 2.5, '#57a067');
});
export { CREAM, GLASS, INK };
