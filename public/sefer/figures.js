// FERMAN'ın minyatür figürleri: sarıklı komutan, at, sancak ve bulut. Yolculuk, savaş yaprağı, kitap ve savaş alanı ortak kullanır.
const { PI, cos } = Math, TAU = PI * 2;
export const INK = '#241c2b', GOLD = '#e0a92e', GILT = '#f8df86', LAPIS = '#1d4a9a', RED = '#c0341f', IVORY = '#f7ebcd', SANS = '"Barlow Condensed", "Arial Narrow", sans-serif';
export const HUE = [['#e8927c', '#c8644f', '#f7beab'], ['#6cc0b4', '#3b8f86', '#a9e2d8'], ['#b99ad8', '#8a68b4', '#dcc8f0'], ['#e9b95a', '#c48d2c', '#f8dc98'], ['#8ab4dd', '#5684b6', '#bfdaf2'], ['#e89ab4', '#c26886', '#f8cddb']]; // kayaların renkleri
export const COATS = ['#8a5a33', '#efe6d6', '#3f3440', '#c07a43', '#9db3d6', '#d9b071']; // atların donu

// Komutanın sarığı: beyaz dolama, takım renginde külah, altın sorguç. r: topun yarıçapı
export function turban(c, r, hue) {
  const shape = (fill, draw, w = 0.1) => { c.fillStyle = fill; c.beginPath(); draw(); c.fill(); c.strokeStyle = INK; c.lineWidth = r * w; c.stroke(); };
  c.save(); c.lineJoin = c.lineCap = 'round';
  shape(hue, () => { c.moveTo(-r * 0.42, -r * 1.1); c.quadraticCurveTo(-r * 0.3, -r * 1.95, 0, -r * 2); c.quadraticCurveTo(r * 0.3, -r * 1.95, r * 0.42, -r * 1.1); c.closePath(); });
  shape('#fffaf0', () => c.ellipse(0, -r * 0.98, r * 0.98, r * 0.5, 0, 0, TAU));
  c.strokeStyle = '#b9a98c'; c.lineWidth = r * 0.07;
  for (const k of [-0.62, -0.2, 0.24]) { c.beginPath(); c.moveTo(r * k, -r * 1.4); c.quadraticCurveTo(r * (k + 0.5), -r * 1.05, r * (k + 0.34), -r * 0.56); c.stroke(); }
  c.strokeStyle = INK; c.lineWidth = r * 0.1; c.beginPath(); c.moveTo(r * 0.05, -r * 1.25); c.quadraticCurveTo(r * 0.06, -r * 1.9, r * 0.5, -r * 2.3); c.stroke();
  shape('#fffaf0', () => { c.moveTo(r * 0.16, -r * 1.75); c.quadraticCurveTo(-r * 0.02, -r * 2.5, r * 0.72, -r * 2.62); c.quadraticCurveTo(r * 0.72, -r * 2, r * 0.16, -r * 1.75); }, 0.08);
  shape(GOLD, () => c.arc(r * 0.05, -r * 1.2, r * 0.17, 0, TAU), 0.08);
  c.restore();
}
// Oyuncunun topu. look: baktığı yön (-1..1), mood: 'glad', 'sad' ya da boş
export function chief(c, x, y, r, color, { look = 1, mood = '', hue = null } = {}) {
  c.save(); c.translate(x, y);
  c.fillStyle = color; c.strokeStyle = INK; c.lineWidth = r * 0.13; c.beginPath(); c.arc(0, 0, r, 0, TAU); c.fill(); c.stroke();
  for (const e of [-1, 1]) {
    const ex = e * r * 0.38 + look * r * 0.2, ey = r * 0.02;
    c.fillStyle = '#fff'; c.beginPath(); c.arc(ex, ey, r * 0.31, 0, TAU); c.fill();
    c.fillStyle = INK; c.beginPath(); c.arc(ex + look * r * 0.13, ey + (mood === 'sad' ? r * 0.1 : 0), r * 0.16, 0, TAU); c.fill();
    if (mood === 'sad') { c.strokeStyle = INK; c.lineWidth = r * 0.1; c.beginPath(); c.moveTo(ex - r * 0.28, ey - r * (e < 0 ? 0.28 : 0.46)); c.lineTo(ex + r * 0.28, ey - r * (e < 0 ? 0.46 : 0.28)); c.stroke(); }
  }
  if (hue) turban(c, r, hue);
  c.restore();
}

// Yandan görünen at, sağa bakar. run: dörtnala gidiyor. rider(c): sırtındakini çizer
export function horse(c, x, y, k, { coat, hue, pale, flip = 1, run = false, rider }) {
  c.save(); c.translate(x, y); c.scale(k * flip, k); c.lineJoin = c.lineCap = 'round';
  const limb = (pts, w = 8.5) => { for (const [color, lw] of [[INK, w + 4], [coat, w]]) { c.strokeStyle = color; c.lineWidth = lw; c.beginPath(); c.moveTo(...pts[0]); c.quadraticCurveTo(...pts[1], ...pts[2]); c.stroke(); } const [hx, hy] = pts[2]; c.fillStyle = INK; c.beginPath(); c.ellipse(hx + 1.5, hy + 1, 6, 4.2, 0, 0, TAU); c.fill(); };
  const legs = run ? [[[-30, -44], [-52, -34], [-66, -12]], [[24, -44], [52, -44], [74, -24]]] : [[[-28, -44], [-36, -24], [-30, -3]], [[24, -44], [26, -22], [22, -3]]];
  const near = run ? [[[-22, -40], [-36, -20], [-56, -4]], [[30, -42], [58, -32], [66, -10]]] : [[[-20, -40], [-26, -20], [-18, 0]], [[32, -44], [52, -44], [48, -20]]];
  for (const l of legs) limb(l);
  c.strokeStyle = INK; c.lineWidth = 13; c.beginPath(); c.moveTo(-44, -62); c.bezierCurveTo(-64, -66, run ? -84 : -62, run ? -62 : -44, run ? -96 : -66, run ? -50 : -16); c.stroke(); // kuyruk
  c.fillStyle = coat; c.strokeStyle = INK; c.lineWidth = 3;
  c.beginPath(); // gövde, boyun ve baş tek çizgide
  c.moveTo(-46, -58); c.bezierCurveTo(-44, -84, -14, -78, 6, -76); c.bezierCurveTo(26, -78, 36, -96, 50, -116); c.lineTo(54, -128); c.lineTo(61, -118); c.bezierCurveTo(72, -112, 82, -100, 88, -88);
  c.bezierCurveTo(90, -78, 80, -76, 74, -82); c.bezierCurveTo(66, -88, 62, -88, 58, -84); c.bezierCurveTo(52, -66, 50, -50, 38, -40); c.bezierCurveTo(16, -28, -16, -30, -34, -36); c.bezierCurveTo(-46, -42, -48, -50, -46, -58); c.closePath(); c.fill(); c.stroke();
  for (const l of near) limb(l);
  c.fillStyle = INK; c.beginPath(); c.arc(69, -103, 2.6, 0, TAU); c.fill(); c.beginPath(); c.arc(84, -86, 1.6, 0, TAU); c.fill();
  for (const [mx, my] of [[48, -114], [41, -104], [34, -95], [27, -87]]) { c.beginPath(); c.ellipse(mx - 4, my, 6, 9, 0.7, 0, TAU); c.fill(); } // yele
  c.fillStyle = hue; c.lineWidth = 2.6; c.beginPath(); c.moveTo(-26, -80); c.lineTo(20, -79); c.quadraticCurveTo(24, -58, 20, -44); c.lineTo(-28, -44); c.quadraticCurveTo(-32, -62, -26, -80); c.closePath(); c.fill(); c.stroke(); // eyer örtüsü
  c.strokeStyle = GILT; c.lineWidth = 2.4; c.beginPath(); c.moveTo(-22, -75); c.lineTo(15, -74); c.quadraticCurveTo(18, -60, 15, -50); c.lineTo(-23, -50); c.stroke();
  c.fillStyle = GOLD; c.strokeStyle = INK; c.lineWidth = 1.4; for (let i = 0; i < 6; i++) { c.beginPath(); c.arc(-25 + i * 8.6, -42, 3.4, 0, TAU); c.fill(); c.stroke(); }
  c.fillStyle = pale; c.beginPath(); c.arc(-3, -62, 6, 0, TAU); c.fill(); c.stroke();
  c.strokeStyle = GOLD; c.lineWidth = 2.6; c.beginPath(); c.moveTo(82, -84); c.quadraticCurveTo(66, -96, 60, -112); c.moveTo(74, -92); c.quadraticCurveTo(40, -82, 14, -84); c.stroke();
  c.fillStyle = RED; for (const [bx, by] of [[42, -62], [46, -54], [40, -47]]) { c.beginPath(); c.arc(bx, by, 2.6, 0, TAU); c.fill(); }
  c.restore();
  if (rider) { c.save(); c.translate(x - 4 * k * flip, y - 98 * k); rider(c); c.restore(); }
}

// Sancak: direğin tepesinde hilal, çatal uçlu bayrak. Pes edeninki beyaz ve süssüzdür
export const WHITE = { body: '#fffaf0', plain: true };
export function banner(c, x, y, tall, hue, { flip = 1, k = 1, now = 0 } = {}) { // now verilirse dalgalanır
  const a = now ? Math.sin(now / 210 + x) * 5 * k : 0, b = now ? Math.sin(now / 210 + x - 1.3) * 7 * k : 0;
  c.save(); c.translate(x, y); c.lineJoin = c.lineCap = 'round';
  c.strokeStyle = INK; c.lineWidth = 6 * k; c.beginPath(); c.moveTo(0, 0); c.lineTo(0, -tall); c.stroke(); c.strokeStyle = '#b07a3c'; c.lineWidth = 3 * k; c.stroke();
  c.fillStyle = GOLD; c.strokeStyle = INK; c.lineWidth = 1.8 * k; c.beginPath(); c.arc(0, -tall - 9 * k, 8 * k, PI * 0.72, PI * 2.28); c.arc(0, -tall - 13 * k, 6 * k, PI * 2.2, PI * 0.8, true); c.closePath(); c.fill(); c.stroke();
  c.scale(flip, 1); c.translate(2 * k, -tall + 3 * k); c.fillStyle = hue.body; c.lineWidth = 2.4 * k;
  c.beginPath(); c.moveTo(0, 0); c.bezierCurveTo(22 * k, -8 * k + a, 40 * k, 8 * k + a, 72 * k, -2 * k + b); c.lineTo(56 * k, 18 * k + b); c.lineTo(72 * k, 40 * k + b); c.bezierCurveTo(40 * k, 48 * k + a, 22 * k, 32 * k + a, 0, 40 * k); c.closePath(); c.fill(); c.stroke();
  if (hue.plain) return c.restore();
  c.strokeStyle = GILT; c.lineWidth = 2 * k; c.beginPath(); c.moveTo(5 * k, 6 * k); c.bezierCurveTo(24 * k, -1 * k + a, 40 * k, 13 * k + a, 60 * k, 5 * k + b); c.moveTo(5 * k, 34 * k); c.bezierCurveTo(24 * k, 27 * k + a, 40 * k, 41 * k + a, 60 * k, 34 * k + b); c.stroke();
  c.fillStyle = GILT; c.beginPath(); c.arc(25 * k, 20 * k + a * 0.7, 8 * k, 0, TAU); c.fill(); c.fillStyle = hue.body; c.beginPath(); c.arc(28 * k, 19 * k + a * 0.7, 6.4 * k, 0, TAU); c.fill();
  c.restore();
}
export function cloud(c, x, y, k, fill = '#fffaf0', edge = '#8fa3cf') { // kıvrımlı Çin bulutu
  c.save(); c.translate(x, y); c.scale(k, k); c.lineCap = 'round';
  const lobes = [[-34, 4, 13], [-15, -6, 17], [9, -9, 18], [31, 1, 14], [0, 7, 18]];
  c.fillStyle = INK; for (const [a, b, r] of lobes) { c.beginPath(); c.arc(a, b, r + 2.6, 0, TAU); c.fill(); }
  c.lineWidth = 8.6; c.strokeStyle = INK; c.beginPath(); c.moveTo(38, 10); c.quadraticCurveTo(64, 18, 84, 6); c.stroke(); c.lineWidth = 4; c.strokeStyle = fill; c.stroke();
  c.fillStyle = fill; for (const [a, b, r] of lobes) { c.beginPath(); c.arc(a, b, r, 0, TAU); c.fill(); }
  c.strokeStyle = edge; c.lineWidth = 2.4; for (const [a, b, r] of lobes.slice(0, 4)) { c.beginPath(); c.arc(a, b, r * 0.56, PI * 0.85, PI * 2.35); c.stroke(); }
  c.restore();
}
