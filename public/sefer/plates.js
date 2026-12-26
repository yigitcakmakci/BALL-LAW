// Savaş kitabının cildi ve ilk sayfası: deri kapakta altın şemse, içeride maçın en çok asker düşüren komutanı.
import { SIDES } from '../ferman/view.js';
import { TEAMS } from '../pvp.js';
import { COLORS } from '../shared.js';
import { COATS, GILT, GOLD, INK, LAPIS, RED, SANS, banner, chief, cloud, horse } from './figures.js';
import { TALL, WIDE, paper } from './leaf.js';
const { PI, cos, sin, min, round } = Math, TAU = PI * 2;

const hueOf = (team) => SIDES.find((s) => s.name === TEAMS[team]) ?? SIDES[0];
const sized = (w, paint) => { const k = min(2, devicePixelRatio || 1), el = Object.assign(document.createElement('canvas'), { width: round(w * k), height: round((w * k * TALL) / WIDE) }), c = el.getContext('2d'); c.scale((w * k) / WIDE, (w * k) / WIDE); paint(c); el.style.width = `${w}px`; return el; };
const line = (c, text, y, size, color = INK, weight = 800) => { let z = size; do c.font = `${weight} ${z}px ${SANS}`; while (c.measureText(text).width > 660 && --z > 20); c.fillStyle = color; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(text, WIDE / 2, y); };
// Şemse: dilimli oval madalyon
function shamsa(c, x, y, rx, ry, n, dent) { c.beginPath(); for (let i = 0; i <= n; i++) { const a = (i / n) * TAU - PI / 2, b = ((i - 0.5) / n) * TAU - PI / 2; if (i) c.quadraticCurveTo(x + cos(b) * rx * dent, y + sin(b) * ry * dent, x + cos(a) * rx, y + sin(a) * ry); else c.moveTo(x + cos(a) * rx, y + sin(a) * ry); } c.closePath(); }

export const cover = (w) => sized(w, (c) => {
  c.fillStyle = '#6d1f24'; c.fillRect(0, 0, WIDE, TALL);
  for (let i = 0; i < 500; i++) { c.fillStyle = `rgba(${i % 2 ? '20,4,6' : '190,90,80'},.07)`; c.beginPath(); c.arc((i * 137.5) % WIDE, (i * 71.3) % TALL, 4 + (i % 7) * 3, 0, TAU); c.fill(); }
  c.strokeStyle = GOLD; for (const [d, lw] of [[34, 9], [52, 3], [92, 3]]) { c.lineWidth = lw; c.strokeRect(d, d, WIDE - d * 2, TALL - d * 2); }
  c.fillStyle = GILT; for (let x = 72; x < WIDE - 60; x += 42) for (const y of [72, TALL - 72]) { c.beginPath(); c.arc(x, y, 6, 0, TAU); c.fill(); } for (let y = 114; y < TALL - 80; y += 42) for (const x of [72, WIDE - 72]) { c.beginPath(); c.arc(x, y, 6, 0, TAU); c.fill(); }
  c.fillStyle = GOLD; c.strokeStyle = '#3d0d12'; c.lineWidth = 5; shamsa(c, 450, 500, 200, 268, 16, 1.13); c.fill(); c.stroke();
  c.fillStyle = '#4f1319'; shamsa(c, 450, 500, 170, 232, 16, 1.12); c.fill();
  c.strokeStyle = GILT; c.lineWidth = 5; for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; c.beginPath(); c.moveTo(450, 500); c.bezierCurveTo(450 + cos(a + 0.5) * 80, 500 + sin(a + 0.5) * 110, 450 + cos(a - 0.4) * 110, 500 + sin(a - 0.4) * 150, 450 + cos(a) * 138, 500 + sin(a) * 190); c.stroke(); c.fillStyle = GILT; c.beginPath(); c.arc(450 + cos(a) * 112, 500 + sin(a) * 154, 10, 0, TAU); c.fill(); }
  c.fillStyle = GOLD; c.beginPath(); c.arc(450, 500, 34, 0, TAU); c.fill(); c.fillStyle = '#4f1319'; c.beginPath(); c.arc(450, 500, 16, 0, TAU); c.fill();
  for (const s of [-1, 1]) { c.fillStyle = GOLD; c.beginPath(); c.moveTo(450, 500 + s * 330); c.quadraticCurveTo(486, 500 + s * 308, 450, 500 + s * 284); c.quadraticCurveTo(414, 500 + s * 308, 450, 500 + s * 330); c.fill(); }
  c.strokeStyle = GOLD; c.lineWidth = 6; for (const [x, y, a] of [[92, 92, 0], [WIDE - 92, 92, 1], [WIDE - 92, TALL - 92, 2], [92, TALL - 92, 3]]) { c.save(); c.translate(x, y); c.rotate((a * PI) / 2); c.fillStyle = GOLD; c.beginPath(); c.moveTo(0, 0); c.lineTo(150, 0); c.quadraticCurveTo(112, 18, 104, 48); c.quadraticCurveTo(66, 40, 62, 66); c.quadraticCurveTo(40, 66, 48, 104); c.quadraticCurveTo(18, 112, 0, 150); c.closePath(); c.fill(); c.restore(); }
});

// title: sayfanın başlığı, note: altındaki satır, star: { name, color, score, team }
export const frontispiece = (w, { title, note, star, best }) => sized(w, (c) => {
  paper(c, 7);
  c.strokeStyle = GOLD; c.lineWidth = 7; c.strokeRect(62, 62, 776, 876); c.strokeStyle = LAPIS; c.lineWidth = 3; c.strokeRect(50, 50, 800, 900);
  line(c, title, 128, 74, LAPIS); line(c, note, 186, 31, '#6a4a2c', 600);
  const hue = hueOf(star.team), foe = star.team === best ? 1 : -1;
  c.save(); c.fillStyle = GOLD; c.strokeStyle = INK; c.lineWidth = 4; shamsa(c, 450, 492, 292, 262, 22, 1.09); c.fill(); c.stroke();
  c.fillStyle = LAPIS; shamsa(c, 450, 492, 268, 240, 22, 1.08); c.fill(); c.stroke(); shamsa(c, 450, 492, 250, 224, 22, 1.07); c.clip();
  c.fillStyle = '#efc65a'; c.fillRect(150, 230, 600, 540); c.strokeStyle = 'rgba(255,240,190,.6)'; c.lineWidth = 2; for (let y = 250; y < 600; y += 13) { c.beginPath(); c.moveTo(150, y); c.lineTo(750, y); c.stroke(); }
  c.fillStyle = '#b4d27c'; c.strokeStyle = INK; c.lineWidth = 3; c.beginPath(); c.moveTo(140, 640); c.quadraticCurveTo(450, 590, 760, 640); c.lineTo(760, 800); c.lineTo(140, 800); c.closePath(); c.fill(); c.stroke();
  cloud(c, 270, 372, 1); cloud(c, 610, 336, 0.85);
  c.restore();
  banner(c, 300, 668, 330, hue, { k: 1.9 });
  horse(c, 456, 682, 2.35, { coat: COATS[(star.color * 5) % COATS.length], hue: hue.body, pale: hue.pale, rider: () => chief(c, 0, 0, 64, COLORS[star.color].hex, { look: 1, mood: foe > 0 ? 'glad' : '', hue: hue.body }) });
  line(c, star.name, 806, 64, RED); line(c, star.score ? `Maçın en çok asker düşüren komutanı: ${star.score}` : 'Maçın galibi', 866, 32, INK, 600);
});
