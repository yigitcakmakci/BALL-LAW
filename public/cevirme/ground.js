// Semtin zemini: toprak, deniz, kaldırım, asfalt, çizgiler, meydan, stat ve garaj. Kare kare bir kez çizilip saklanır (view.js).
import { INK, TAU, oval, panel, write } from '../town/art.js';
import { dice } from '../durak/road.js';
import { tint } from '../durak/flat-art.js';
import { ISLE, PLAZA, SHORE, TALL, WALK, WIDE } from './map.js';
import { ZONE } from './chase.js';
import { PARK, PITCH, YARD } from './scene.js';
const { sin, cos, max, hypot, floor, PI } = Math;
const TAR = '#737a8e', LANE = '#8d8078', PAVE = '#c4b99f', STONE = '#cdbb96', SEA = '#3f83ad', LAND = [[0, 0, WIDE, 970, [172, 176, 140]], [0, 970, 1280, 1230, [180, 166, 136]], [1280, 970, 2040, 1230, [188, 170, 136]], [3320, 970, 1280, 1230, [174, 172, 140]], [0, 2200, WIDE, 780, [196, 182, 144]]]; // sınırları sokakların altında kalır

export class Ground {
  constructor(town) { this.town = town; this.lay(); }
  lay() {
    const { town } = this, P = () => new Path2D(), seg = (path, g, u0, o0, u1, o1) => { const a = town.on(g, u0, o0), b = town.on(g, u1, o1); path.moveTo(a.x, a.y); path.lineTo(b.x, b.y); }, quad = (path, g, u0, u1, o0, o1) => { [[u0, o0], [u1, o0], [u1, o1], [u0, o1]].forEach(([u, o], i) => { const p = town.on(g, u, o); path[i ? 'lineTo' : 'moveTo'](p.x, p.y); }); path.closePath(); };
    this.lines = town.strips.map((st) => { const p = P(); st.pts.forEach((q, i) => p[i ? 'lineTo' : 'moveTo'](q.x, q.y)); return { p, st }; });
    this.paving = P(); this.mid = P(); this.zebra = P(); this.sett = P(); this.kerb = town.stops.map(() => P());
    const wide = (n, g) => Math.max(0, ...n.ways.filter((w) => w.seg.st !== g.st).map((w) => w.seg.st.half)), plaza = (n) => (n.x === ISLE.x && n.y === ISLE.y ? PLAZA : 0);
    for (const g of town.segs) {
      const { half, alley } = g.st, a = max(wide(g.from, g), plaza(g.from)), b = max(wide(g.to, g), plaza(g.to));
      if (alley) { for (let u = a + 6; u < g.len - b; u += 17) seg(this.sett, g, u, -half + 3, u, half - 3); continue; }
      for (let u = a + 74; u < g.len - b - 70; u += 46) quad(this.mid, g, u, u + 24, -2.4, 2.4);
      for (let u = 14; u < g.len - 8; u += 27) for (const z of [-1, 1]) { const p = town.on(g, u, z * (half + WALK / 2)); if (town.near(p.x, p.y).edge > 6) seg(this.paving, g, u, z * (half + 3), u, z * (half + WALK - 2)); }
      for (const [n, base, way] of [[g.from, a, 1], [g.to, g.len - b, -1]]) if ((wide(n, g) > 60 || plaza(n)) && n.ways.length > 1) { const u = base + way * (plaza(n) ? 20 : WALK + 6); for (let o = -half + 9; o < half - 6; o += 19) quad(this.zebra, g, u, u + way * 30, o, o + 10); }
    }
    for (const q of town.stops) for (const z of [-1, 1]) { const u = (q.x - q.seg.x) * q.seg.ux + (q.y - q.seg.y) * q.seg.uy; quad(this.kerb[q.i], q.seg, u - ZONE, u + ZONE, z * (q.half + 7), z * (q.half - 4)); }
    this.shore = P(); this.shore.rect(-400, SHORE, WIDE + 800, 900);
  }
  draw(c, x, y, r) {
    const { town } = this, all = (width, color, pick = () => true) => { c.strokeStyle = color; for (const { p, st } of this.lines) if (pick(st)) { c.lineWidth = width(st); c.stroke(p); } }, disc = (q, R, color) => oval(c, q.x, q.y, R, R, color), G = 120, spots = []; for (let i = floor((x - r) / G); i <= (x + r) / G; i++) for (let j = floor((y - r) / G); j <= (y + r) / G; j++) { const q = dice((i + 40) * 977 + (j + 40) * 31 + 5); spots.push([(i + q()) * G, (j + q()) * G, q()]); } // yere bağlı: komşu kareler birbirini tutar
    c.lineCap = c.lineJoin = 'round'; c.fillStyle = 'rgb(182,170,138)'; c.fillRect(x - r, y - r, r * 2, r * 2);
    for (const [a, b, w, h, k] of LAND) if (x + r > a && x - r < a + w && y + r > b && y - r < b + h) { c.fillStyle = `rgb(${k.join()})`; c.fillRect(a - (a ? 0 : 400), b - (b ? 0 : 400), w + (a ? 0 : 400) + 400, h + (b ? 0 : 400)); }
    c.strokeStyle = 'rgba(86,104,62,.42)'; c.lineWidth = 3; c.beginPath(); for (const [X, Y] of spots) { if (Y > SHORE - 30) continue; c.moveTo(X, Y); c.quadraticCurveTo(X + 1, Y - 7, X - 4, Y - 10); c.moveTo(X + 5, Y); c.quadraticCurveTo(X + 6, Y - 8, X + 10, Y - 11); } c.stroke();
    this.park(c); this.yard(c); this.pitch(c);
    // Deniz ve rıhtım
    if (y + r > SHORE - 60) {
      c.fillStyle = SEA; c.fill(this.shore); c.strokeStyle = 'rgba(214,238,246,.34)'; c.lineWidth = 3; c.beginPath(); for (const [X, Y] of spots) { if (Y < SHORE + 24) continue; c.moveTo(X, Y); c.quadraticCurveTo(X + 10, Y - 6, X + 20, Y); c.quadraticCurveTo(X + 30, Y + 6, X + 40, Y); } c.stroke();
      c.fillStyle = 'rgba(16,28,60,.3)'; c.fillRect(-400, SHORE, WIDE + 800, 16); panel(c, -420, SHORE - 58, WIDE + 840, 58, '#cdbc94', { line: 5 }); c.fillStyle = 'rgba(60,50,40,.2)'; for (let X = floor((x - r) / 46) * 46; X < x + r; X += 46) c.fillRect(X, SHORE - 56, 2.4, 54);
      panel(c, 3690, SHORE - 6, 260, 220, '#b98a58', { r: 4, line: 5 }); c.fillStyle = 'rgba(74,48,34,.5)'; for (let Y = SHORE + 8; Y < SHORE + 210; Y += 15) c.fillRect(3692, Y, 256, 2.4);
    }
    // Sokaklar: önce hepsinin kaldırımı, sonra bordürü, sonra asfaltı; kavşaklar böyle birleşir
    all((s) => (s.half + s.walk) * 2 + 6, INK); disc(ISLE, PLAZA + WALK + 3, INK); all((s) => (s.half + s.walk) * 2, PAVE); disc(ISLE, PLAZA + WALK, STONE); c.strokeStyle = 'rgba(60,52,60,.24)'; c.lineWidth = 2; c.stroke(this.paving);
    all((s) => s.half * 2 + 13, INK); disc(ISLE, PLAZA + 6.5, INK); all((s) => s.half * 2 + 8, '#efe6d0'); disc(ISLE, PLAZA + 4, '#efe6d0'); all((s) => s.half * 2, LANE, (s) => s.alley); all((s) => s.half * 2, TAR, (s) => !s.alley);
    c.lineCap = 'butt'; c.strokeStyle = 'rgba(52,44,52,.2)'; c.lineWidth = 2.2; c.stroke(this.sett); c.fillStyle = 'rgba(40,42,58,.12)'; for (const [X, Y, q] of spots) if (q < 0.3 && town.near(X, Y).edge < -24) c.fillRect(X - 22, Y - 12, 44 + q * 90, 26);
    this.square(c); c.fillStyle = '#e6e4e8'; c.fill(this.mid); c.fill(this.zebra);
    for (const q of town.stops) { if (hypot(q.x - x, q.y - y) > r + 320) continue; c.fillStyle = q.color; c.fill(this.kerb[q.i]); c.strokeStyle = INK; c.lineWidth = 2.6; c.stroke(this.kerb[q.i]); for (const z of [-1, 1]) { const o = z * (q.half - 34); c.save(); c.translate(q.x - sin(q.a) * o, q.y + cos(q.a) * o); if (q.a) c.rotate(-PI / 2); write(c, 'DURAK', 0, 3, 34, 'rgba(242,194,48,.72)', { gap: 7 }); c.restore(); } }
  }
  square(c) {
    const { x, y, r } = ISLE; oval(c, x, y, PLAZA - 3, PLAZA - 3, '#857f86'); c.strokeStyle = 'rgba(52,44,52,.22)'; c.lineWidth = 2.4; for (const R of [128, 160, 192, 224, 256]) { c.beginPath(); c.arc(x, y, R, 0, TAU); c.stroke(); } c.beginPath(); for (let i = 0; i < 48; i++) { const a = (i / 48) * TAU + 0.03; c.moveTo(x + cos(a) * (r + 12), y + sin(a) * (r + 12)); c.lineTo(x + cos(a) * (PLAZA - 6), y + sin(a) * (PLAZA - 6)); } c.stroke();
    oval(c, x, y, r + 5, r + 5, INK); oval(c, x, y, r + 1, r + 1, '#efe6d0'); oval(c, x, y, r - 9, r - 9, INK); oval(c, x, y, r - 12, r - 12, '#7f9e58'); for (let i = 0; i < 22; i++) { const a = (i / 22) * TAU, R = r - 24 - (i % 2) * 9; oval(c, x + cos(a) * R, y + sin(a) * R, 5.5, 5.5, INK); oval(c, x + cos(a) * R, y + sin(a) * R, 3.8, 3.8, ['#ff7a9a', '#ffd23c', '#fff'][i % 3]); }
  }
  park(c) {
    const [a, b, d, e] = PARK; panel(c, a, b, d - a, e - b, '#9fb469', { r: 26, line: 4 }); c.strokeStyle = '#d9c69a'; c.lineWidth = 26; c.beginPath(); c.moveTo(a + 20, e - 40); c.quadraticCurveTo((a + d) / 2, b - 20, d - 20, e - 50); c.stroke(); oval(c, d - 170, b + 84, 74, 46, INK); oval(c, d - 170, b + 84, 70, 42, SEA); oval(c, d - 180, b + 78, 40, 18, 'rgba(255,255,255,.18)');
  }
  yard(c) {
    const [a, b, d, e] = YARD; panel(c, a, b, d - a, e - b, '#8f8a8c', { r: 6, line: 5 }); c.strokeStyle = '#f2c230'; c.lineWidth = 4; c.beginPath(); for (let i = 0; i < 7; i++) { c.moveTo(a + 9 + i * 106, b + 74); c.lineTo(a + 9 + i * 106, b + 200); } c.stroke(); oval(c, a + 380, b + 150, 34, 20, 'rgba(30,26,34,.28)'); write(c, 'GARAJ', (a + d) / 2, b + 38, 44, 'rgba(255,255,255,.5)', { gap: 10 });
  }
  pitch(c) {
    const [a, b, d, e] = PITCH, w = d - a, h = e - b; panel(c, a - 30, b - 30, w + 60, h + 60, '#a9a3a6', { r: 40, line: 5 }); for (let i = 0; i < 3; i++) { c.strokeStyle = ['#c2504a', '#d9d2c0', '#c2504a'][i]; c.lineWidth = 5; c.beginPath(); c.roundRect(a - 23 + i * 7, b - 23 + i * 7, w + 46 - i * 14, h + 46 - i * 14, 34 - i * 6); c.stroke(); }
    panel(c, a, b, w, h, '#5e9a4e', { r: 4, line: 4 }); c.fillStyle = tint('#5e9a4e', 0.12); for (let i = 0; i < 8; i += 2) c.fillRect(a + 2 + (i * (w - 4)) / 8, b + 2, (w - 4) / 8, h - 4); c.strokeStyle = '#eef5e4'; c.lineWidth = 3; c.strokeRect(a + 14, b + 14, w - 28, h - 28); c.beginPath(); c.moveTo(a + w / 2, b + 14); c.lineTo(a + w / 2, e - 14); c.moveTo(a + w / 2 + 44, b + h / 2); c.arc(a + w / 2, b + h / 2, 44, 0, TAU); c.stroke(); for (const X of [a + 14, d - 74]) c.strokeRect(X, b + h / 2 - 66, 60, 132);
  }
}
void TALL;
