// Panayırın ortak çizimleri: cazgır, toplar ve balonlar. Seyirciler gibi düz renklidir, dış çizgileri yoktur (crowd.js).
const TAU = Math.PI * 2, { sin, cos, abs, min, max, PI } = Math;
export const INK = '#1c2430', PAPER = '#f3f6f5', GOLD = '#e3b400', PURPLE = '#4b2ba0', RED = '#c92a2a';
export const PARTY = ['#f8dc6b', '#f5b5c6', '#f3f6f5', '#7fd0c0', '#f08a5d'];

const disc = (c, x, y, r, fill, ry = r) => { c.fillStyle = fill; c.beginPath(); c.ellipse(x, y, r, ry, 0, 0, TAU); c.fill(); };
const poly = (c, list, fill) => { c.fillStyle = fill; c.beginPath(); list.forEach(([x, y], i) => c[i ? 'lineTo' : 'moveTo'](x, y)); c.fill(); };

// Oyuncu topu: arenadakiyle aynı, look: gözlerin baktığı yön
export function ball(c, x, y, r, hex, { look = [1, 0], bot = false, shut = false } = {}) {
  if (bot) { c.strokeStyle = INK; c.lineWidth = r * 0.12; c.beginPath(); c.moveTo(x, y - r * 0.9); c.lineTo(x, y - r * 1.4); c.stroke(); disc(c, x, y - r * 1.5, r * 0.18, '#f8dc6b'); }
  disc(c, x, y, r, hex);
  for (const s of [-1, 1]) {
    const ex = x + s * r * 0.36 + look[0] * r * 0.22, ey = y - r * 0.12 + look[1] * r * 0.22;
    disc(c, ex, ey, r * 0.3, '#fff', shut ? r * 0.05 : r * 0.3);
    if (!shut) disc(c, ex + look[0] * r * 0.13, ey + look[1] * r * 0.13, r * 0.15, INK);
  }
}

// Balon demeti. (x, y): iplerin toplandığı el
export function bunch(c, x, y, k, now, list = PARTY) {
  const at = list.map((color, i) => { const a = -PI / 2 + (i - (list.length - 1) / 2) * 0.42, d = (62 + (i % 2) * 26) * k; return [x + cos(a) * d + sin(now * 1.3 + i) * 4 * k, y + sin(a) * d + cos(now * 1.1 + i * 2) * 3 * k, color]; });
  c.strokeStyle = 'rgba(28,36,48,.45)'; c.lineWidth = 1.6 * k;
  c.beginPath(); for (const [bx, by] of at) { c.moveTo(x, y); c.lineTo(bx, by + 17 * k); } c.stroke();
  for (const [bx, by, color] of at) { disc(c, bx, by, 15 * k, color, 18 * k); disc(c, bx - 5 * k, by - 7 * k, 3 * k, 'rgba(255,255,255,.6)', 5 * k); }
}

// Cazgır: çizgili mintan, işlemeli cepken, kırmızı kuşak, şalvar; başında poşu, elinde pirinç boru. (x, y): ayaklarının yeri, k: boy
// o: { look: bakış yönü, talk: ağız (0-1), point: gösterdiği yerin açısı ya da null, hop: zıplama, up: balonla ne kadar havada (0-1) }
export function cazgir(c, x, y, k, now, { look = [0, 0.4], talk = 0, point = null, hop = 0, up = 0 } = {}) {
  c.save();
  c.translate(x, y);
  c.lineCap = c.lineJoin = 'round';
  disc(c, 0, 2, 40 * k * (1 - up * 0.5), `rgba(8,24,30,${0.3 * (1 - up)})`, 11 * k * (1 - up * 0.5));
  c.translate(0, -hop * k - up * up * 900);
  c.scale(k, k);
  if (up > 0) { bunch(c, -40, -92, 1.15, now); c.rotate(sin(now * 5) * 0.06); }
  const swing = up > 0 ? sin(now * 14) * 7 : 0;

  // Çizme, şalvar, kuşak
  poly(c, [[-25, -16], [-9, -16], [-8 + swing, 2], [-30 + swing, 2]], INK); poly(c, [[9, -16], [25, -16], [30 - swing, 2], [8 - swing, 2]], INK);
  c.fillStyle = '#23406b'; c.beginPath(); c.moveTo(-25, -50); c.quadraticCurveTo(-42, -26, -27, -13); c.lineTo(-7, -13); c.quadraticCurveTo(0, -24, 7, -13); c.lineTo(27, -13); c.quadraticCurveTo(42, -26, 25, -50); c.fill();
  // Kolun arkada kalanı: boruyu tutan
  const horn = up > 0 ? null : [26, -84 + talk * 2];
  c.strokeStyle = PAPER; c.lineWidth = 13;
  if (point === null || up > 0) { c.beginPath(); c.moveTo(-22, -80); c.quadraticCurveTo(up > 0 ? -44 : -40, up > 0 ? -84 : -62, up > 0 ? -40 : -27, up > 0 ? -92 : -46); c.stroke(); disc(c, up > 0 ? -40 : -27, up > 0 ? -92 : -46, 7, '#d9b99a'); }
  // Gövde: çizgili mintan, üstünde cepken
  c.fillStyle = PAPER; c.beginPath(); c.moveTo(-27, -46); c.quadraticCurveTo(-32, -96, 0, -96); c.quadraticCurveTo(32, -96, 27, -46); c.fill();
  c.save(); c.clip(); c.strokeStyle = RED; c.lineWidth = 2.4; c.beginPath(); for (let i = -2; i <= 2; i++) { c.moveTo(i * 7, -100); c.lineTo(i * 7, -40); } c.stroke();
  for (const s of [-1, 1]) { poly(c, [[s * 34, -100], [s * 10, -98], [s * 14, -56], [s * 34, -44]], PURPLE); c.strokeStyle = GOLD; c.lineWidth = 2.6; c.beginPath(); c.moveTo(s * 10, -98); c.lineTo(s * 14, -56); c.lineTo(s * 30, -46); c.moveTo(s * 21, -90); c.arc(s * 21, -84, 4.5, -PI / 2, PI * 1.2); c.moveTo(s * 23, -70); c.arc(s * 23, -65, 3.6, -PI / 2, PI * 1.2); c.stroke(); }
  c.restore();
  c.fillStyle = RED; c.beginPath(); c.roundRect(-28, -58, 56, 16, 5); c.fill(); c.fillStyle = GOLD; for (let i = -2; i <= 2; i++) c.fillRect(i * 11 - 2, -56, 4, 12);
  poly(c, [[14, -46], [24, -46], [27, -26], [15, -28]], RED);

  // Baş
  const hy = -114, [lx, ly] = look;
  disc(c, 0, hy, 25, '#d9b99a');
  c.fillStyle = '#7d2f36'; c.beginPath(); c.moveTo(-18, hy - 12); c.lineTo(-14, hy - 42); c.quadraticCurveTo(0, hy - 48, 14, hy - 42); c.lineTo(18, hy - 12); c.fill(); // külah
  c.strokeStyle = '#f8dc6b'; c.lineWidth = 9; c.beginPath(); c.moveTo(-22, hy - 10); c.quadraticCurveTo(0, hy - 22, 22, hy - 12); c.stroke(); // poşu
  c.strokeStyle = '#f08a5d'; c.lineWidth = 3; c.beginPath(); c.moveTo(-20, hy - 8); c.quadraticCurveTo(0, hy - 18, 20, hy - 15); c.stroke();
  poly(c, [[20, hy - 16], [31, hy - 8 + sin(now * 4) * 2], [27, hy + 6 + sin(now * 4) * 3], [19, hy - 6]], '#f8dc6b');
  for (const s of [-1, 1]) { disc(c, s * 9 + lx * 3, hy - 1 + ly * 2, 7, '#fff'); disc(c, s * 9 + lx * 6, hy - 1 + ly * 5, 3.6, INK); }
  c.strokeStyle = INK; c.lineWidth = 4; c.beginPath(); for (const s of [-1, 1]) { c.moveTo(s * 4, hy - 10 - talk * 2); c.lineTo(s * 16, hy - 12 - talk * 3); } c.stroke();
  disc(c, lx * 3, hy + 14, 5 + talk * 1.5, '#5a1f24', 1.5 + talk * 6.5);
  c.fillStyle = INK; c.beginPath(); c.moveTo(lx * 3, hy + 6); for (const s of [1, -1]) { c.quadraticCurveTo(s * 14 + lx * 3, hy + 3, s * 25 + lx * 2, hy + 1); c.quadraticCurveTo(s * 20 + lx * 3, hy + 13, lx * 3, hy + 11); } c.fill(); // pala bıyık

  if (horn) { // pirinç boru
    const a = Math.atan2(ly * 0.7, lx || 0.2) * 0.35, dir = lx < -0.15 ? -1 : 1;
    c.save(); c.translate(lx * 3, hy + 14); c.scale(dir, 1); c.rotate(a * dir * 0.6 - 0.12);
    c.fillStyle = '#b98a1c'; c.beginPath(); c.moveTo(6, -4); c.lineTo(40, -8); c.quadraticCurveTo(52, -12, 60, -21); c.lineTo(60, 21); c.quadraticCurveTo(52, 12, 40, 8); c.lineTo(6, 4); c.fill();
    c.fillStyle = '#f0c844'; c.beginPath(); c.moveTo(6, -4); c.lineTo(40, -8); c.quadraticCurveTo(52, -12, 60, -21); c.lineTo(60, 0); c.lineTo(6, 0); c.fill(); disc(c, 60, 0, 5, '#7a5a10', 21);
    if (talk > 0.25) { c.strokeStyle = 'rgba(75,43,160,.55)'; c.lineWidth = 3.4; for (const q of [0, 1, 2]) { c.beginPath(); c.arc(56, 0, 20 + q * 13 + talk * 5, -0.55, 0.55); c.stroke(); } }
    c.strokeStyle = PURPLE; c.lineWidth = 13; c.beginPath(); c.moveTo(24 - lx * 3, 22); c.quadraticCurveTo(38, 20, 28, 7); c.stroke(); disc(c, 28, 6, 7, '#d9b99a');
    c.restore();
    if (point !== null) { // öbür kol tanıtılanı gösterir
      const s = dir, sx = -s * 22, px = sx + cos(point) * 44, py = -80 + sin(point) * 30;
      c.strokeStyle = PURPLE; c.lineWidth = 14; c.beginPath(); c.moveTo(sx, -82); c.lineTo(sx + (px - sx) * 0.55, -82 + (py + 82) * 0.55); c.stroke();
      c.strokeStyle = PAPER; c.lineWidth = 11; c.beginPath(); c.moveTo(sx + (px - sx) * 0.55, -82 + (py + 82) * 0.55); c.lineTo(px, py); c.stroke(); disc(c, px, py, 7.5, '#d9b99a');
    }
  }
  c.restore();
}
export { disc, poly };
