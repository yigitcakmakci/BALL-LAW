// Kepçenin resmi: ön ve arka gövde ayrı dilimlerdir, belinden kırılınca ayrı döner. Kova ve kollar ayrı çizilir.
import { INK, TAU, oval, panel } from '../../public/town/art.js';
import { art, model, tint } from '../../public/durak/flat-art.js';
import { COLORS } from '../../public/shared.js';
const STEEL = '#8d94a8', DARK = '#2b2f3c', YEL = '#f2c230';
const flat = (color) => (c) => { c.fillStyle = color; c.fillRect(-120, -60, 240, 120); }, box = (x0, x1, y, r = 5) => (c) => c.roundRect(x0, -y, x1 - x0, y * 2, r);
const wheels = (x) => [2, 14, (c) => { for (const y of [-30, 15]) c.roundRect(x - 16, y, 32, 15, 5); }, '#1b1e27', (c) => { flat('#363a48')(c); c.fillStyle = '#1b1e27'; for (let i = -16; i < 18; i += 6) c.fillRect(x + i, -30, 2.6, 60); }];

// Lastiğin üstündeki çamurluk
const guard = (x, hex) => [14.5, 17, (c) => { for (const y of [-25, 14]) c.roundRect(x - 12, y, 24, 11, 4); }, tint(hex, -0.35), (c) => { flat(hex)(c); c.fillStyle = tint(hex, 0.28); c.fillRect(x - 12, -25, 24, 2.5); c.fillRect(x - 12, 14, 24, 2.5); }];
export const rear = (color) => { const hex = COLORS[color].hex; return model(`kepçe-arka|${color}`, 120, 62, [
  wheels(-32), [6, 13, box(-55, 8, 14), '#23262f', flat(DARK)], guard(-32, hex),
  [13, 24, box(-58, -20, 17, 6), tint(hex, -0.32), (c) => { // motor kaputu
    flat(hex)(c); c.fillStyle = tint(hex, 0.28); c.fillRect(-58, -17, 40, 3); c.fillStyle = YEL; c.fillRect(-58, -17, 8, 34); c.fillStyle = INK; for (let y = -20; y < 20; y += 9) { c.beginPath(); c.moveTo(-58, y); c.lineTo(-50, y + 6); c.lineTo(-50, y + 10.5); c.lineTo(-58, y + 4.5); c.closePath(); c.fill(); }
    c.fillStyle = tint(hex, -0.35); for (let x = -44; x < -30; x += 4.5) c.fillRect(x, -10, 2.2, 20); }],
  [13, 19, box(-19, 8, 17, 4), tint(hex, -0.2), (c) => { flat('#4a5063')(c); panel(c, -15, -9, 15, 18, '#23262f', { r: 4, line: 1.6 }); c.strokeStyle = hex; c.lineWidth = 4; c.strokeRect(-18, -16, 25, 32); }],
  [24, 35, (c) => c.arc(-29, 10, 3.8, 0, TAU), '#6d7284', flat('#171922')],
]); };
export const front = (color) => { const hex = COLORS[color].hex; return model(`kepçe-ön|${color}`, 120, 62, [
  wheels(30), [6, 13, box(-4, 46, 14), '#23262f', flat(DARK)], guard(30, hex), [14, 20, box(2, 40, 13, 4), tint(hex, -0.3), (c) => { flat(hex)(c); c.fillStyle = tint(hex, 0.28); c.fillRect(2, -13, 40, 3); c.fillStyle = tint(hex, -0.35); c.fillRect(11, -13, 3, 26); c.fillRect(27, -13, 3, 26); }],
]); };
const lumps = [[-6, -20, 6, '#b7a894'], [2, -13, 7, '#9d8f80'], [-5, -5, 7.5, '#c9bba6'], [4, 1, 6, '#c2553d'], [-4, 9, 7, '#a99a89'], [4, 15, 6.5, '#c9bba6'], [-5, 21, 5.5, '#8f8375'], [5, -22, 4.5, '#c2553d']];
// Kova: dolu iken ağzında moloz tepesi
export const bucket = (full) => model(`kova|${full}`, 56, 66, [
  [0, 2.5, (c) => { for (let y = -29; y <= 23; y += 13) c.roundRect(11, y, 10, 6.5, 2); }, '#4a5063', flat('#c9cede')],
  [0, 13, (c) => { c.moveTo(-14, -26); c.lineTo(-9, -32); c.lineTo(14, -32); c.lineTo(14, 32); c.lineTo(-9, 32); c.lineTo(-14, 26); c.closePath(); }, '#59607a', (c) => { flat(STEEL)(c); c.fillStyle = full ? '#8f8375' : '#3b4155'; c.beginPath(); c.roundRect(-9, -27, 22, 54, 3); c.fill(); c.fillStyle = 'rgba(255,255,255,.35)'; c.fillRect(-13, -26, 2.5, 52); }],
  ...(full ? [[13, 20, (c) => { for (const [x, y, r] of lumps) { c.moveTo(x + r, y); c.arc(x, y, r, 0, TAU); } }, '#7d7164', (c) => { flat('#a99a89')(c); for (const [x, y, r, tone] of lumps) { oval(c, x, y, r, r, INK); oval(c, x, y, r - 1.4, r - 1.4, tone); oval(c, x - r * 0.25, y - r * 0.3, r * 0.35, r * 0.28, 'rgba(255,255,255,.45)'); } }]] : []),
]);

// Baretli baş: operatörler oyuncunun renginde, işçiler kendi ten renginde. Göz ayrıca çizilir
const SKIN = ['#d98f5c', '#e8a27a', '#9a6b4b', '#7d9ad6', '#8fbf6a', '#c98ad1', '#e07a5f', '#6fb7b0'], HAT = ['#f2c230', '#f6f2e6', '#3f7fd0', '#e8663f'];
export const helmet = (skin, hat) => art(`baret|${skin}|${hat}`, 64, 64, (c) => {
  oval(c, 32, 32, 26, 26, INK); oval(c, 32, 32, 23.4, 23.4, skin); c.save(); c.beginPath(); c.arc(32, 32, 23.4, 0, TAU); c.clip(); c.fillStyle = 'rgba(20,16,50,.16)'; c.beginPath(); c.arc(32, 32, 24, 0, TAU); c.arc(28, 27, 27, 0, TAU, true); c.fill('evenodd'); c.restore();
  c.beginPath(); c.moveTo(7, 22); c.bezierCurveTo(7, -4, 57, -4, 57, 22); c.quadraticCurveTo(32, 12, 7, 22); c.closePath(); c.fillStyle = hat; c.fill(); c.lineWidth = 3.2; c.strokeStyle = INK; c.stroke(); c.fillStyle = 'rgba(255,255,255,.4)'; c.beginPath(); c.ellipse(22, 8, 6, 3, -0.5, 0, TAU); c.fill(); c.fillStyle = tint(hat, -0.25); c.fillRect(30, 2, 4, 12);
}, 1.8);
export const driver = (color) => helmet(COLORS[color].hex, color === 8 ? HAT[1] : HAT[0]);
export const worker = (k) => helmet(SKIN[k % SKIN.length], HAT[(k * 7 + (k >> 3)) % HAT.length]);
