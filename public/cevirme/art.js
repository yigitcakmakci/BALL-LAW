// Çevirme'nin kendi parçaları, mahallenin kalemiyle: zabıta cipi, memur, dubalar, levha, saat kulesi. Gündüz rengindedir, geceyi ışık haritası yapar.
import { INK, TAU, oval, panel, shape, write } from '../town/art.js';
import { CREAM, art, model, tint } from '../durak/flat-art.js';
import { COLORS } from '../shared.js';
const { sin, cos, PI, max, min } = Math;
const box = (x0, x1, y, r = 6) => (c) => c.roundRect(x0, -y, x1 - x0, y * 2, r), flat = (color) => (c) => { c.fillStyle = color; c.fillRect(-120, -60, 240, 120); };
export const NAVY = '#24356e', RED = '#ff3b3b', BLUE = '#3f7dff';

// Üstü açık cip: beyaz gövde, lacivert kuşak; kapağı sürücünün renginde
export const jeep = (color) => model(`zabıta|${color}`, 88, 44, [
  [1, 6, (c) => { for (const x of [-34, 17]) for (const y of [-22.5, 13.5]) c.roundRect(x, y, 18, 9, 3); c.rect(-40, -16, 80, 32); }, '#14161d', flat('#14161d')],
  [6, 12, box(-43, 43, 19.5, 7), tint(NAVY, -0.1), flat(NAVY)],
  [12.5, 17, box(-42, 42, 19, 7), '#d3dae8', (c) => {
    flat('#f4f7fc')(c); panel(c, 15, -16.5, 26, 33, COLORS[color].hex, { r: 5, line: 2 }); c.strokeStyle = tint(COLORS[color].hex, -0.35); c.lineWidth = 1.6; c.beginPath(); for (const y of [-8, 0, 8]) { c.moveTo(21, y); c.lineTo(36, y); } c.stroke();
    shape(c, [[8, -16], [14, -14.5], [14, 14.5], [8, 16]], '#93b7c6', 2); panel(c, -34, -16, 40, 32, '#4a5368', { r: 4, line: 2 }); for (const y of [-14, 1.5]) { panel(c, -14, y, 15, 12.5, NAVY, { r: 3, line: 1.6 }); panel(c, -33, y, 14, 12.5, NAVY, { r: 3, line: 1.6 }); }
  }],
]);
// Tepe lambasının taşıdığı kemer
export const bar = () => model('zabıta kemeri', 88, 44, [[30, 34, (c) => c.roundRect(-21, -19, 9, 38, 4), tint(NAVY, -0.2), (c) => { flat(NAVY)(c); panel(c, -20, -17, 7, 15, RED, { r: 2, line: 1.4 }); panel(c, -20, 2, 7, 15, BLUE, { r: 2, line: 1.4 }); }]]);

// Siperlikli şapka: başın üstüne konur
export const cap = () => art('zabıta şapkası', 64, 64, (c) => {
  c.translate(32, 32); c.fillStyle = INK; c.beginPath(); c.ellipse(0, -17, 27, 13.5, 0, 0, TAU); c.fill(); c.fillStyle = NAVY; c.beginPath(); c.ellipse(0, -18, 24.5, 11, 0, 0, TAU); c.fill(); c.fillStyle = tint(NAVY, 0.2); c.beginPath(); c.ellipse(-3, -21, 17, 6, 0, 0, TAU); c.fill();
  panel(c, -20, -14, 40, 7, '#e9c75a', { r: 2, line: 2 }); c.fillStyle = INK; c.beginPath(); c.ellipse(0, -6.5, 21, 5, 0, 0, TAU); c.fill(); oval(c, 0, -21, 4.6, 5.2, INK); oval(c, 0, -21, 3.2, 3.8, '#f6d45f');
}, 2);
// Memurun gövdesi: fosforlu yelekli
export const vest = () => art('zabıta yeleği', 64, 64, (c) => { c.translate(32, 32); c.beginPath(); c.arc(0, 0, 24, 0.12, PI - 0.12); c.closePath(); c.fillStyle = '#d9f04a'; c.fill(); c.lineWidth = 3.4; c.strokeStyle = INK; c.stroke(); c.save(); c.clip(); c.fillStyle = '#eef0f4'; c.fillRect(-26, 9, 52, 4.5); c.restore(); }, 2);

export const cone = () => art('zabıta dubası', 40, 48, (c) => { c.translate(20, 42); oval(c, 0, -1, 13, 5, INK); oval(c, 0, -2, 11, 3.6, '#d9502a'); shape(c, [[-8, -4], [-2.4, -32], [2.4, -32], [8, -4]], '#ff7a2e', 2.6); shape(c, [[-6, -11], [-4.6, -18], [4.6, -18], [6, -11]], '#fff'); shape(c, [[-3.8, -23], [-3, -27], [3, -27], [3.8, -23]], '#fff'); }, 2);
export const plate = () => art('çevirme levhası', 108, 84, (c) => {
  c.translate(54, 78); c.strokeStyle = INK; c.lineWidth = 6; c.beginPath(); c.moveTo(-26, 0); c.lineTo(-18, -26); c.moveTo(26, 0); c.lineTo(18, -26); c.stroke(); c.strokeStyle = '#8a93b8'; c.lineWidth = 3; c.stroke();
  panel(c, -48, -66, 96, 42, '#f4f7fc', { r: 5, line: 3.4 }); panel(c, -43.5, -61.5, 87, 33, '#d3302b', { r: 3, line: 0 }); write(c, 'ZABITA', 0, -52, 15, '#fff', { gap: 2 }); write(c, 'DUR', 0, -37.5, 17, '#fff', { gap: 3 });
}, 2);

// Saat kulesi. turn: gecenin ne kadarı geçti (0-1), yelkovan onu gösterir
export const tower = () => art('saat kulesi', 120, 290, (c) => {
  c.translate(60, 282); const S = '#d8c49a', D = '#b79d70'; panel(c, -40, -16, 80, 16, tint(D, -0.1), { r: 3 }); panel(c, -33, -30, 66, 16, D, { r: 2 });
  panel(c, -25, -176, 50, 148, S, { r: 2 }); c.fillStyle = 'rgba(70,50,30,.16)'; c.fillRect(8, -174, 15.5, 144); c.strokeStyle = 'rgba(70,50,30,.28)'; c.lineWidth = 1.6; c.beginPath(); for (let y = -164, i = 0; y < -34; y += 13, i++) { c.moveTo(-23, y); c.lineTo(23, y); const x = i % 2 ? -8 : 6; c.moveTo(x, y); c.lineTo(x, y + 13); } c.stroke();
  for (const y of [-68, -112]) { panel(c, -7, y - 22, 14, 28, '#ffdc8c', { r: 7, line: 2.6 }); c.fillStyle = INK; c.fillRect(-0.9, y - 21, 1.8, 26); }
  panel(c, -32, -186, 64, 12, D, { r: 2 }); panel(c, -28, -236, 56, 52, S, { r: 3 }); panel(c, -34, -244, 68, 10, D, { r: 2 }); shape(c, [[-30, -244], [30, -244], [0, -276]], '#8f3f34', 3); oval(c, 0, -279, 4, 4, INK); oval(c, 0, -279, 2.4, 2.4, '#f6d45f');
  oval(c, 0, -210, 21, 21, INK); oval(c, 0, -210, 18, 18, '#fff6dc'); c.strokeStyle = INK; c.lineWidth = 2; c.beginPath(); for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; c.moveTo(cos(a) * 14, -210 + sin(a) * 14); c.lineTo(cos(a) * 17, -210 + sin(a) * 17); } c.stroke();
}, 1.8);
export const FACE = { x: 0, y: -210, r: 18 };
export function hands(c, turn, late) {
  const a = -PI / 2 + min(1, max(0, turn)) * TAU; if (turn > 0) { c.globalAlpha = 0.32; c.fillStyle = late ? RED : '#e08a2a'; c.beginPath(); c.moveTo(0, FACE.y); c.arc(0, FACE.y, 16, -PI / 2, a); c.closePath(); c.fill(); c.globalAlpha = 1; }
  c.strokeStyle = late ? '#c22' : INK; c.lineCap = 'round'; c.lineWidth = 2.8; c.beginPath(); c.moveTo(0, FACE.y); c.lineTo(cos(a) * 13.5, FACE.y + sin(a) * 13.5); c.stroke(); oval(c, 0, FACE.y, 2.4, 2.4, INK);
}
export { CREAM };
