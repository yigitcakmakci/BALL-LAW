// Yolcuların, gözlerin ve küçük parçaların resmi: 128'lik karelerde tek tuval
const { PI, cos, sin } = Math, TAU = PI * 2, INK = '#1d2430';
const CELL = 128;
export const C = { folk: 12, crown: 13, coin: 14, hand: 15, eyes: 16, shut: 24, puff: 30, star: 31, ring: 32, spark: 33 }; // 30 ve sonrası çizilerek yapılır, resmi yoktur

export function spriteAtlas() {
  const c = document.createElement('canvas'), x = c.getContext('2d'); c.width = 1024; c.height = 512;
  const at = (i, n, fn) => { x.save(); x.translate((i % 8) * CELL + (CELL * n) / 2, Math.floor(i / 8) * CELL + (CELL * n) / 2); x.beginPath(); x.rect((-CELL * n) / 2 + 1, (-CELL * n) / 2 + 1, CELL * n - 2, CELL * n - 2); x.clip(); fn(); x.restore(); };
  const disc = (px, py, r, fill) => { x.fillStyle = fill; x.beginPath(); x.arc(px, py, r, 0, TAU); x.fill(); };
  const ball = (fill) => { disc(0, 0, 52, INK); disc(0, 0, 47, fill); x.save(); x.beginPath(); x.arc(0, 0, 47, 0, TAU); x.clip(); x.fillStyle = 'rgba(20,16,50,.2)'; x.beginPath(); x.arc(-9, -12, 58, 0, TAU); x.rect(60, -64, -124, 128); x.fill('evenodd'); x.restore(); };
  const pen = (color, w, fn) => { x.strokeStyle = color; x.lineWidth = w; x.lineCap = 'round'; x.lineJoin = 'round'; x.beginPath(); fn(); x.stroke(); };
  // Yolcular: ten yerine düz renkler, her birinin bir özelliği var
  const FOLK = [
    ['#d98f5c', () => { x.fillStyle = '#4a4f5e'; x.beginPath(); x.ellipse(0, -36, 42, 17, 0, 0, TAU); x.fill(); x.beginPath(); x.ellipse(0, -25, 47, 9, 0, 0, TAU); x.fill(); }], // kasket
    ['#e8a27a', () => { x.fillStyle = '#c93a5b'; x.beginPath(); x.arc(0, 0, 53, PI * 0.98, TAU + 0.06); x.quadraticCurveTo(0, -34, -52, 3); x.fill(); for (const [a, b] of [[-25, -34], [4, -42], [30, -30]]) disc(a, b, 4, '#ffd9a0'); }], // yazma
    ['#9a6b4b', () => pen('#2b1c14', 8, () => { x.moveTo(-20, 24); x.quadraticCurveTo(-9, 15, 0, 22); x.quadraticCurveTo(9, 15, 20, 24); })], // bıyık
    ['#7d9ad6', () => { for (const s of [-1, 1]) pen('#20242e', 5, () => x.arc(s * 17, -4, 16, 0, TAU)); }], // gözlük
    ['#f0b94a', () => { x.fillStyle = '#e3482f'; x.beginPath(); x.arc(0, -8, 47, PI * 1.05, TAU - 0.15); x.fill(); disc(0, -53, 9, '#fff'); x.fillStyle = '#fff'; x.fillRect(-45, -25, 90, 9); }], // bere
    ['#8fbf6a', () => pen('#3a2a20', 9, () => { for (let i = -3; i <= 3; i++) { x.moveTo(i * 11, -42); x.lineTo(i * 13, -57); } })], // dik saç
    ['#c98ad1', () => { x.fillStyle = '#3b2b57'; for (const [a, b, r] of [[-34, -30, 17], [-14, -43, 18], [12, -44, 18], [34, -29, 17], [-45, -10, 13], [45, -9, 13]]) disc(a, b, r, '#3b2b57'); }], // kıvırcık
    ['#e07a5f', () => { x.fillStyle = '#f4ead4'; x.beginPath(); x.ellipse(0, -30, 58, 13, 0, 0, TAU); x.fill(); x.fillStyle = '#e8d6b0'; x.beginPath(); x.ellipse(0, -40, 32, 19, 0, 0, TAU); x.fill(); x.fillStyle = '#c93a5b'; x.fillRect(-31, -37, 62, 7); }], // hasır şapka
    ['#6fb7b0', () => { pen('#20242e', 8, () => x.arc(0, -4, 50, PI * 1.08, TAU - 0.25)); for (const s of [-1, 1]) { x.fillStyle = '#e3482f'; x.beginPath(); x.ellipse(s * 48, 2, 10, 17, 0, 0, TAU); x.fill(); } }], // kulaklık
    ['#d9b38c', () => { x.fillStyle = '#e9e9ee'; x.beginPath(); x.arc(0, 12, 45, 0.15, PI - 0.15); x.quadraticCurveTo(0, 12, 44, 20); x.fill(); }], // ak sakal
    ['#b9a4e6', () => { x.fillStyle = '#ff5fa0'; for (const s of [-1, 1]) { x.beginPath(); x.moveTo(6, -45); x.lineTo(6 + s * 26, -60); x.lineTo(6 + s * 26, -32); x.closePath(); x.fill(); } disc(6, -46, 7, '#c93a5b'); }], // kurdele
    ['#a7adb8', () => { x.fillStyle = '#2f6fd0'; x.beginPath(); x.arc(0, -10, 45, PI, TAU); x.fill(); x.fillStyle = '#1b4c9b'; x.beginPath(); x.ellipse(20, -14, 38, 8, 0.1, 0, TAU); x.fill(); }], // şapka
  ];
  FOLK.forEach(([fill, more], i) => at(i, 1, () => { ball(fill); more(); }));
  at(C.crown, 1, () => { x.fillStyle = '#ffd23c'; x.strokeStyle = INK; x.lineWidth = 6; x.lineJoin = 'round'; x.beginPath(); x.moveTo(-42, 26); x.lineTo(-48, -24); x.lineTo(-20, -2); x.lineTo(0, -38); x.lineTo(20, -2); x.lineTo(48, -24); x.lineTo(42, 26); x.closePath(); x.stroke(); x.fill(); });
  for (let k = 0; k < 8; k++) at(C.eyes + k, 1, () => { const a = (k / 8) * TAU, dx = cos(a), dy = sin(a); for (const s of [-1, 1]) { disc(s * 17, -4, 14.5, '#fff'); disc(s * 17 + dx * 6.5, -4 + dy * 6.5, 7.6, INK); } });
  at(C.shut, 1, () => { for (const s of [-1, 1]) pen(INK, 5, () => { x.moveTo(s * 17 - 11, -4); x.quadraticCurveTo(s * 17, 3, s * 17 + 11, -4); }); });
  at(C.coin, 1, () => { disc(0, 0, 54, INK); disc(0, 0, 47, '#ffd23c'); disc(0, 0, 36, '#e8a71c'); x.fillStyle = '#fff6d0'; x.font = `700 62px 'Barlow Condensed', sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('₺', 0, 4); });
  at(C.hand, 1, () => { pen(INK, 26, () => { x.moveTo(0, 50); x.lineTo(0, -10); }); pen('#fff', 16, () => { x.moveTo(0, 50); x.lineTo(0, -10); }); disc(0, -22, 26, INK); disc(0, -22, 20, '#fff'); });
  return c;
}
