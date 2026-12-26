// Ekran kartına verilen iki resim: yazılar (neon tabelalar, levhalar) ve parçalar (yolcular, gözler, ışık, duman, ağaç).
const { PI, sin, cos, ceil, random } = Math, TAU = PI * 2, INK = '#1d2430';
export const ROUTE = 'SAHİL · İSKELE';
export const SAYINGS = ['HATALIYSAM ARA', 'KADERİMSE ÇEKERİM', 'RAMPALARIN USTASI', 'GELİN ALMA', 'KISMETSE OLUR', 'SOLLAMA PİŞMAN EDERİM', 'BABAMIN PARASI', 'YOLLAR BENİM'];
export const PLATES = ['TAKSİ', 'NAKLİYAT', 'KARPUZCU', '34 YOL 34', '61 HAMSİ 61', '35 KUMRU 35', '118 SAHİL', '7 GAR', 'DURAK', 'GARAJ', 'İSKELE', 'SON DURAK', 'YOLDA BIRAKMAZ', 'LUNAPARK', 'GAR', 'DUR', '₺'];

export function textAtlas(words) {
  const W = 2048, H = 1024, R = 60, c = document.createElement('canvas'), x = c.getContext('2d'), at = new Map(); c.width = W; c.height = H;
  x.font = `700 42px 'Barlow Condensed', sans-serif`; x.textBaseline = 'middle'; let px = 4, py = 0;
  for (const word of new Set(words)) {
    const w = ceil(x.measureText(word).width) + 28; if (px + w > W - 4) { px = 4; py += R; }
    x.globalCompositeOperation = 'lighter'; x.shadowColor = '#00ff00'; x.shadowBlur = 13; x.fillStyle = '#00c800'; x.fillText(word, px + 14, py + R / 2 + 2);
    x.shadowBlur = 0; x.fillStyle = '#ff3700'; x.fillText(word, px + 14, py + R / 2 + 2);
    at.set(word, { u0: px / W, v0: (py + 3) / H, u1: (px + w) / W, v1: (py + R - 3) / H, ratio: w / (R - 6) }); px += w + 6;
  }
  return { canvas: c, at };
}

const CELL = 128;
export const cell = (i, n = 1) => { const x = (i % 8) * CELL, y = Math.floor(i / 8) * CELL; return [(x + 1) / 1024, (y + 1) / 1024, (x + CELL * n - 1) / 1024, (y + CELL * n - 1) / 1024]; };
export const C = { folk: 12, ball: 12, crown: 13, eyes: 16, shut: 24, glow: 26, star: 27, puff: 28, ring: 29, shade: 30, dee: 31, plane: 32, palm: 34, pine: 36, streak: 48, coin: 49, hand: 50, spark: 51, up: 52, cone: 53 };

export function spriteAtlas() {
  const c = document.createElement('canvas'), x = c.getContext('2d'); c.width = c.height = 1024;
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
  at(C.ball, 1, () => ball('#ffffff'));
  at(C.crown, 1, () => { x.fillStyle = '#ffd23c'; x.strokeStyle = INK; x.lineWidth = 6; x.lineJoin = 'round'; x.beginPath(); x.moveTo(-42, 26); x.lineTo(-48, -24); x.lineTo(-20, -2); x.lineTo(0, -38); x.lineTo(20, -2); x.lineTo(48, -24); x.lineTo(42, 26); x.closePath(); x.stroke(); x.fill(); });
  for (let k = 0; k < 8; k++) at(C.eyes + k, 1, () => { const a = (k / 8) * TAU, dx = cos(a), dy = sin(a); for (const s of [-1, 1]) { disc(s * 17, -4, 14.5, '#fff'); disc(s * 17 + dx * 6.5, -4 + dy * 6.5, 7.6, INK); } });
  at(C.shut, 1, () => { for (const s of [-1, 1]) pen(INK, 5, () => { x.moveTo(s * 17 - 11, -4); x.quadraticCurveTo(s * 17, 3, s * 17 + 11, -4); }); });
  const radial = (r, stops) => { const g = x.createRadialGradient(0, 0, 0, 0, 0, r); stops.forEach(([p, a]) => g.addColorStop(p, `rgba(255,255,255,${a})`)); x.fillStyle = g; x.fillRect(-64, -64, 128, 128); };
  at(C.glow, 1, () => radial(62, [[0, 1], [0.12, 0.62], [0.35, 0.22], [0.7, 0.05], [1, 0]]));
  at(C.star, 1, () => { radial(62, [[0, 1], [0.1, 0.5], [0.3, 0.1], [1, 0]]); x.globalCompositeOperation = 'lighter'; for (const a of [0, PI / 2]) { x.save(); x.rotate(a); const g = x.createLinearGradient(-60, 0, 60, 0); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.5, 'rgba(255,255,255,.9)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.beginPath(); x.ellipse(0, 0, 60, 2.4, 0, 0, TAU); x.fill(); x.restore(); } });
  at(C.puff, 1, () => { for (const [a, b, r] of [[-16, 6, 34], [18, 10, 32], [2, -16, 34]]) { x.save(); x.translate(a, b); const g = x.createRadialGradient(0, 0, 4, 0, 0, r); g.addColorStop(0, 'rgba(255,255,255,.55)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(-r, -r, r * 2, r * 2); x.restore(); } });
  at(C.ring, 1, () => pen('rgba(255,255,255,.9)', 5, () => x.arc(0, 0, 54, 0, TAU)));
  at(C.shade, 1, () => { x.filter = 'blur(7px)'; x.fillStyle = '#fff'; x.beginPath(); x.roundRect(-46, -46, 92, 92, 22); x.fill(); x.filter = 'none'; });
  at(C.dee, 1, () => { x.fillStyle = '#0d2f6e'; x.beginPath(); x.roundRect(-52, -52, 104, 104, 16); x.fill(); x.fillStyle = '#2f7bff'; x.beginPath(); x.roundRect(-46, -46, 92, 92, 12); x.fill(); x.fillStyle = '#fff'; x.font = `700 88px 'Barlow Condensed', sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('D', 0, 6); });
  // Ağaçlar: gece ışığında, sokak lambası bir yandan vurur
  at(C.plane, 2, () => { pen('#3a2a30', 15, () => { x.moveTo(0, 124); x.lineTo(0, 30); x.moveTo(0, 60); x.lineTo(-34, 10); x.moveTo(0, 50); x.lineTo(34, 4); }); for (const [tone, dx, dy] of [['#142a2c', 0, 6], ['#1f4a3c', -5, -3], ['#3b7a48', -14, -14]]) for (const [a, b, r] of [[-58, 4, 38], [-32, -42, 44], [22, -56, 46], [62, -12, 40], [10, 6, 46], [-6, -76, 34]]) disc(a + dx, b + dy, r * (tone === '#3b7a48' ? 0.6 : 1), tone); });
  at(C.palm, 2, () => { pen('#5a4038', 13, () => { x.moveTo(10, 124); x.quadraticCurveTo(-8, 40, 0, -40); }); for (const [tone, w, d] of [['#123038', 17, 5], ['#2b6b52', 11, 0]]) for (const a of [-2.95, -2.45, -1.9, -1.25, -0.7, -0.2, 0.25, 2.9]) pen(tone, w, () => { x.moveTo(0, -42 + d); x.quadraticCurveTo(cos(a) * 62, -42 + sin(a) * 62 - 22 + d, cos(a) * 112, -42 + sin(a) * 76 + 34 + d); }); });
  at(C.pine, 2, () => { pen('#3a2a30', 13, () => { x.moveTo(0, 124); x.lineTo(0, 60); }); for (const [tone, k, dx] of [['#12282e', 1, 0], ['#1f4a44', 0.72, -8]]) { x.fillStyle = tone; x.beginPath(); x.moveTo(dx, -118); x.quadraticCurveTo(46 * k + dx, 0, 34 * k + dx, 92); x.lineTo(-34 * k + dx, 92); x.quadraticCurveTo(-46 * k + dx, 0, dx, -118); x.fill(); } });
  at(C.streak, 1, () => { const g = x.createLinearGradient(0, -60, 0, 60); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.8, 'rgba(255,255,255,1)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.beginPath(); x.ellipse(0, 0, 26, 60, 0, 0, TAU); x.fill(); });
  at(C.coin, 1, () => { disc(0, 0, 54, INK); disc(0, 0, 47, '#ffd23c'); disc(0, 0, 36, '#e8a71c'); x.fillStyle = '#fff6d0'; x.font = `700 62px 'Barlow Condensed', sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('₺', 0, 4); });
  at(C.hand, 1, () => { pen(INK, 26, () => { x.moveTo(0, 50); x.lineTo(0, -10); }); pen('#fff', 16, () => { x.moveTo(0, 50); x.lineTo(0, -10); }); disc(0, -22, 26, INK); disc(0, -22, 20, '#fff'); });
  at(C.spark, 1, () => radial(40, [[0, 1], [0.3, 1], [0.5, 0.3], [1, 0]]));
  at(C.up, 1, () => pen('#fff', 20, () => { x.moveTo(-36, 24); x.lineTo(0, -22); x.lineTo(36, 24); }));
  at(C.cone, 1, () => { const g = x.createLinearGradient(0, 62, 0, -62); g.addColorStop(0, 'rgba(255,255,255,.9)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(-60, -62, 120, 124); });
  return c;
}
