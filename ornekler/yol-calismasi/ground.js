// Şantiyenin yere yatan resmi: çimen, toprak, yolun beş ayrı zemini, bariyerler ve güneşin gölgeleri.
// Bir kez kurulur; karelere bölünüp saklanır (sight.js). Proje paftası da aynı yollardan çizilir.
import { INK, TAU, write } from '../../public/town/art.js';
import { WALK, dice } from '../../public/durak/road.js';
import { SUN, corners } from './site.js';
const { sin, cos, min, max, abs, floor, hypot, sign, PI } = Math;
export const YEL = '#f2c230', RED = '#d9402f', CREAM = '#f6efdc', GRASS = '#a3c266', SOIL = '#dcb482';
const TAR = { kapi: '#5b5f6b', beton: '#cbc6b7', kazi: '#bd9061', kopru: '#676c79', depo: '#857d72' }, SIDE = { kapi: '#cdbb98', beton: '#d8c9a6', kazi: '#cfa474', kopru: '#c9bfa6', depo: '#cdb48c' }, SHADE = 'rgba(58,36,48,.3)';
const poly = (list, p = new Path2D()) => { list.forEach((q, i) => p[i ? 'lineTo' : 'moveTo'](...q)); p.closePath(); return p; };
const round = (l) => { const p = new Path2D(), n = l.length; l.forEach((q, i) => { const e = l[(i + 1) % n], x = (q[0] + e[0]) / 2, y = (q[1] + e[1]) / 2; if (i) p.quadraticCurveTo(q[0], q[1], x, y); else p.moveTo(x, y); }); p.quadraticCurveTo(l[0][0], l[0][1], (l[0][0] + l[1][0]) / 2, (l[0][1] + l[1][1]) / 2); p.closePath(); return p; };
const hull = (list) => { const l = [...list].sort((a, b) => a[0] - b[0] || a[1] - b[1]), half = (q) => { const o = []; for (const p of q) { while (o.length > 1 && (o.at(-1)[0] - o.at(-2)[0]) * (p[1] - o.at(-2)[1]) - (o.at(-1)[1] - o.at(-2)[1]) * (p[0] - o.at(-2)[0]) <= 0) o.pop(); o.push(p); } o.pop(); return o; }; return [...half(l), ...half(l.reverse())]; };

export class Ground {
  constructor(road, site) {
    Object.assign(this, { road, site, chunks: [] }); const { pts } = road.main, n = pts.length - 1, N = 14, pt = (p, o) => [p.x - sin(p.a) * o, p.y + cos(p.a) * o], { cross } = road, hub = {};
    const free = (s, r) => cross.s.every((q) => abs(road.gap(q, s)) > r) && abs(road.gap(0, s)) > 60, open = ([x, y], walk) => { const q = road.near(x, y, hub); return walk ? q.edge - WALK > -6 : q.edge > -6; }; this.line = poly(pts.slice(0, n).map((p) => [p.x, p.y]));
    for (let i = 0; i < n;) {
      let e = i + 1; while (e < n && e - i < N && pts[e].zone === pts[i].zone) e++; const l = [...pts.slice(i, e), pts[e % n]], { zone, a: a0 } = l[0], mid = l[l.length >> 1], band = (f) => poly([...l.map((p) => pt(p, -f(p))), ...[...l].reverse().map((p) => pt(p, f(p)))]), q = { zone, x: mid.x, y: mid.y, walk: band((p) => p.half + WALK), road: band((p) => p.half + 1) }, r = dice(i * 13 + 5); void a0;
      for (const k of ['edge', 'rim', 'red', 'dash', 'kerb', 'kerb2', 'joint', 'rut', 'stones', 'crack']) q[k] = new Path2D();
      for (let k = 1; k < l.length; k++) {
        const a = l[k - 1], b = l[k], seg = (path, f) => { path.moveTo(...pt(a, f(a))); path.lineTo(...pt(b, f(b))); }, at = (u, o) => { const A = pt(a, o), B = pt(b, o); return [A[0] + (B[0] - A[0]) * u, A[1] + (B[1] - A[1]) * u]; };
        for (const z of [-1, 1]) {
          if (open(pt(b, z * b.half)) && open(pt(a, z * a.half))) { seg(q.edge, (p) => z * (p.half - 7)); if (b.k && z === sign(b.k)) seg((i + k) % 2 ? q.kerb : q.kerb2, (p) => z * (p.half - 2)); }
          if (open(pt(b, z * (b.half + WALK)), true) && open(pt(a, z * (a.half + WALK)), true)) { seg(q.rim, (p) => z * (p.half + WALK)); q.red.moveTo(...at(0.06, z * (a.half + WALK))); q.red.lineTo(...at(0.5, z * (a.half + WALK))); }
          if (zone !== 'kazi' && zone !== 'beton' && (i + k) % 4 < 2 && free(b.s, 210)) seg(q.dash, (p) => (z * p.half) / 3);
          if (zone === 'kazi') for (const o of [0.3, 0.62]) seg(q.rut, (p) => z * p.half * o + sin(p.s / 90 + o * 9) * 7);
        }
        if (zone === 'beton') { for (const o of [-0.5, 0, 0.5]) seg(q.joint, (p) => p.half * o); if ((i + k) % 3 === 0) { q.joint.moveTo(...pt(a, -a.half)); q.joint.lineTo(...pt(a, a.half)); } }
        if (zone === 'kazi' || r() < 0.3) for (let j = 0; j < (zone === 'kazi' ? 4 : 1); j++) { const o = zone === 'kazi' ? (r() - 0.5) * 2 * a.half : (r() < 0.5 ? -1 : 1) * (a.half + 8 + r() * (WALK - 18)), [x, y] = at(r(), o), s = 2 + r() * 3.5; q.stones.moveTo(x + s, y); q.stones.arc(x, y, s, 0, TAU); }
        if ((zone === 'kopru' || zone === 'depo') && r() < 0.16) { let [x, y] = at(r(), (r() - 0.5) * 1.6 * a.half); q.crack.moveTo(x, y); for (let j = 0; j < 4; j++) q.crack.lineTo((x += (r() - 0.5) * 46), (y += (r() - 0.5) * 46)); }
      }
      this.chunks.push(q); i = e;
    }
    // Çizgi, ızgara, dörtyolun sarı taraması, yöndeki oklar
    const bar = (path, p, x0, x1, y0, y1) => { const c = cos(p.a), s = sin(p.a); poly([[x0, y0], [x1, y0], [x1, y1], [x0, y1]].map(([x, y]) => [p.x + x * c - y * s, p.y + x * s + y * c]), path); }, white = new Path2D(), black = new Path2D(), yellow = new Path2D(), f = road.at(0), m = 14, h = (f.half * 2 - 12) / m;
    for (let i = 0; i < 4; i++) for (let k = 0; k < m; k++) bar((i + k) % 2 ? white : black, f, i * 15 - 30, i * 15 - 15, -f.half + 6 + k * h, -f.half + 6 + (k + 1) * h); for (let i = 0; i < 6; i++) { const g = road.at(-100 - floor(i / 3) * 176 - (i % 3) * 26 + 72, [-88, 0, 88][i % 3]); bar(white, g, -3, 2, -35, 35); bar(white, g, -30, 2, -35, -31); bar(white, g, -30, 2, 31, 35); }
    { const p = road.at(cross.s[0]), a = road.at(cross.s[1]).half - 14, b = p.half - 14, c = cos(p.a), s = sin(p.a), P = (x, y) => [p.x + x * c - y * s, p.y + x * s + y * c]; for (let k = -a - b + 40; k < a + b; k += 56) for (const z of [-1, 1]) { const x0 = max(-a, k - b), x1 = min(a, k + b); if (x1 <= x0) continue; yellow.moveTo(...P(x0, z * (x0 - k))); yellow.lineTo(...P(x1, z * (x1 - k))); } }
    for (let s = 480; s < road.length - 600; s += 700) { const p = road.at(s); if (p.zone === 'kazi' || road.bend(s) || !free(s, 400)) continue; const c = cos(p.a), q = sin(p.a); poly([[-34, -4], [8, -4], [8, -15], [38, 0], [8, 15], [8, 4], [-34, 4]].map(([x, y]) => [p.x + x * c - y * q, p.y + x * q + y * c]), white); }
    this.paint = { white, black, yellow }; this.pit = site.pit.rings.map(round); this.water = round(site.pit.water);
    for (const q of site.things) if (q.kind !== 'agac') { const [z0, z1] = q.kind === 'viyaduk' ? [78, 96] : [0, q.low ? 0 : q.h], c = q.kind === 'toprak' ? Array.from({ length: 14 }, (_, i) => { const t = (i / 14) * TAU, u = cos(t) * q.w * 0.48, v = sin(t) * q.d * 0.48; return [q.x + u * cos(q.a) - v * sin(q.a), q.y + u * sin(q.a) + v * cos(q.a)]; }) : corners(q); q.shade = hull([z0, z1].flatMap((z) => c.map(([x, y]) => [x + SUN[0] * z, y + SUN[1] * z]))); }
  }
  // Yarışta yerdeki her şey
  draw(c, x, y, r) {
    const near = this.chunks.filter((q) => hypot(q.x - x, q.y - y) < r + 420), all = (fn) => { for (const q of near) fn(q); }, { site, line } = this; c.lineJoin = c.lineCap = 'round'; c.fillStyle = GRASS; c.fillRect(x - r, y - r, r * 2, r * 2);
    const cells = (G, fn) => { for (let gx = floor((x - r) / G); gx <= (x + r) / G; gx++) for (let gy = floor((y - r) / G); gy <= (y + r) / G; gy++) { const d = dice((gx * 8192 + gy) * 7 + G); fn((gx + d()) * G, (gy + d()) * G, d); } };
    const tufts = new Path2D(); cells(62, (X, Y) => { tufts.moveTo(X - 6, Y - 7); tufts.lineTo(X, Y); tufts.lineTo(X + 6, Y - 8); }); c.strokeStyle = 'rgba(84,124,48,.5)'; c.lineWidth = 3; c.stroke(tufts);
    // Kazılmış alan: pistin iki yanında geniş toprak
    for (const [w, tone] of [[1010, '#8a6a48'], [998, '#cda06c'], [900, SOIL]]) { c.lineWidth = w; c.strokeStyle = tone; c.stroke(line); }
    const pale = new Path2D(), dark = new Path2D(), grit = new Path2D(); cells(150, (X, Y, d) => { const k = d(), a = 26 + d() * 44, b = a * (0.4 + d() * 0.3), t = d() * PI, p = k < 0.4 ? pale : k < 0.7 ? dark : null; if (p) { p.moveTo(X + cos(t) * a, Y + sin(t) * a); p.ellipse(X, Y, a, b, t, 0, TAU); } }); cells(48, (X, Y, d) => { if (this.road.near(X, Y).d > 250) return; const s = 1.6 + d() * 2.6; grit.moveTo(X + s, Y); grit.arc(X, Y, s, 0, TAU); }); c.save(); c.beginPath(); c.fillStyle = 'rgba(255,238,204,.22)'; c.fill(pale); c.fillStyle = 'rgba(120,76,40,.1)'; c.fill(dark); c.fillStyle = 'rgba(110,74,48,.42)'; c.fill(grit); c.restore();
    const tone = ['#b98553', '#a06f45', '#875a39']; this.pit.forEach((p, i) => { c.fillStyle = tone[i]; c.fill(p); c.lineWidth = i ? 3 : 5; c.strokeStyle = i ? 'rgba(60,38,30,.55)' : INK; c.stroke(p); }); c.fillStyle = '#6fa3b4'; c.fill(this.water); c.lineWidth = 3; c.strokeStyle = '#5a3d2c'; c.stroke(this.water);
    all((q) => { c.fillStyle = SIDE[q.zone]; c.fill(q.walk); }); near.sort((a, b) => (a.zone !== 'kazi') - (b.zone !== 'kazi')); all((q) => { c.fillStyle = TAR[q.zone]; c.fill(q.road); });
    c.lineWidth = 11; c.strokeStyle = 'rgba(104,66,38,.28)'; all((q) => c.stroke(q.rut)); c.fillStyle = 'rgba(92,64,46,.6)'; all((q) => c.fill(q.stones)); c.lineWidth = 2.6; c.strokeStyle = 'rgba(92,86,76,.5)'; all((q) => c.stroke(q.joint)); c.lineWidth = 2.4; c.strokeStyle = 'rgba(30,28,40,.35)'; all((q) => c.stroke(q.crack));
    c.lineCap = 'butt'; c.lineWidth = 5; all((q) => { c.strokeStyle = q.zone === 'kazi' ? 'rgba(96,62,38,.55)' : q.zone === 'beton' ? YEL : '#f4f1ea'; c.stroke(q.edge); }); c.lineWidth = 11; c.strokeStyle = RED; all((q) => c.stroke(q.kerb)); c.strokeStyle = '#fbf7ec'; all((q) => c.stroke(q.kerb2));
    c.lineWidth = 5; c.strokeStyle = '#f4f1ea'; all((q) => c.stroke(q.dash)); c.strokeStyle = YEL; c.lineWidth = 5; c.stroke(this.paint.yellow); c.fillStyle = '#f7f4ec'; c.fill(this.paint.white); c.fillStyle = INK; c.fill(this.paint.black);
    // Gölgeler: tek dolgu, üst üste binen koyulaşmaz
    const dim = new Path2D(); for (const q of site.grid.around(x, y, r + 260)) if (q.kind === 'agac') { const X = q.x + SUN[0] * 46, Y = q.y + SUN[1] * 46; dim.moveTo(X + 27, Y); dim.ellipse(X, Y, 27, 23, 0, 0, TAU); } else poly(q.shade, dim); c.fillStyle = SHADE; c.fill(dim); c.save(); c.translate(SUN[0] * 14, SUN[1] * 14); c.lineCap = 'round'; c.lineWidth = 11; c.strokeStyle = SHADE; all((q) => c.stroke(q.rim)); c.restore();
    c.lineCap = 'round'; c.lineWidth = 15; c.strokeStyle = INK; all((q) => c.stroke(q.rim)); c.lineWidth = 9.5; c.strokeStyle = '#fbf7ec'; all((q) => c.stroke(q.rim)); c.lineCap = 'butt'; c.strokeStyle = RED; all((q) => c.stroke(q.red));
  }
  // Proje paftası: mavi kâğıda beyaz çizgi. k: bir ekran noktası kaç birim
  sheet(c, k, view) {
    const { road, site } = this, { x0, x1, y0, y1 } = road.box, ink = (a) => `rgba(236,246,255,${a})`, all = (fn) => { for (const q of this.chunks) fn(q); }; c.lineCap = 'butt'; c.lineJoin = 'round'; c.fillStyle = '#1f55a0'; c.fillRect(view[0], view[1], view[2], view[3]);
    for (const [G, a] of [[100, 0.07], [500, 0.15]]) { c.lineWidth = k; c.strokeStyle = ink(a); c.beginPath(); for (let x = floor(view[0] / G) * G; x < view[0] + view[2]; x += G) { c.moveTo(x, view[1]); c.lineTo(x, view[1] + view[3]); } for (let y = floor(view[1] / G) * G; y < view[1] + view[3]; y += G) { c.moveTo(view[0], y); c.lineTo(view[0] + view[2], y); } c.stroke(); }
    c.lineWidth = 1.2 * k; c.strokeStyle = ink(0.5); for (const p of this.pit) c.stroke(p); c.setLineDash([5 * k, 4 * k]); c.stroke(this.water); c.setLineDash([]);
    c.beginPath(); for (const q of site.things) { if (q.kind === 'agac') { if (q.id % 3) continue; c.moveTo(q.x + 20, q.y); c.arc(q.x, q.y, 20, 0, TAU); c.moveTo(q.x - 6, q.y); c.lineTo(q.x + 6, q.y); continue; } const l = corners(q); l.forEach((p, i) => c[i ? 'lineTo' : 'moveTo'](...p)); c.closePath(); if (q.kind === 'bina' || q.kind === 'viyaduk') { c.moveTo(...l[0]); c.lineTo(...l[2]); c.moveTo(...l[1]); c.lineTo(...l[3]); } } c.strokeStyle = ink(0.36); c.stroke();
    c.setLineDash([9 * k, 6 * k]); c.strokeStyle = ink(0.4); for (const q of site.cranes) { c.beginPath(); c.arc(q.x, q.y, q.jib, 0, TAU); c.stroke(); } c.setLineDash([]);
    all((q) => { c.fillStyle = '#2f69b8'; c.fill(q.walk); }); all((q) => { c.fillStyle = '#163f80'; c.fill(q.road); }); c.lineWidth = 1.4 * k; c.strokeStyle = ink(0.6); all((q) => c.stroke(q.rim)); c.lineWidth = 2.6 * k; c.strokeStyle = ink(1); all((q) => c.stroke(q.edge)); c.setLineDash([16 * k, 5 * k, 3 * k, 5 * k]); c.lineWidth = 1.2 * k; c.strokeStyle = ink(0.75); c.stroke(this.line); c.setLineDash([]); c.strokeStyle = ink(0.5); c.stroke(this.paint.yellow); c.fillStyle = ink(0.95); c.fill(this.paint.white);
    // Yolun kilometresi
    for (let s = 700; s < road.length - 300; s += 700) { const p = road.at(s), q = road.at(s, -p.half - WALK - 4), e = road.at(s, -p.half - WALK - 34), t = road.at(s, -p.half - WALK - 74); if (road.cross.s.some((w) => abs(road.gap(w, s)) < 330)) continue; c.lineWidth = 1.4 * k; c.strokeStyle = ink(0.8); c.beginPath(); c.moveTo(q.x, q.y); c.lineTo(e.x, e.y); c.stroke(); write(c, `0+${String(floor(s / 14)).padStart(3, '0')}`, t.x, t.y, 13 * k, ink(0.85), { weight: 600 }); }
    // Başlık kutusu: üst solda boş kalan köşede
    const bx = x0 - 150, by = y0 - 190, w = 1130, h = 560, row = (y) => { c.beginPath(); c.moveTo(bx, by + y); c.lineTo(bx + w, by + y); c.stroke(); }; c.fillStyle = '#1b4c92'; c.fillRect(bx, by, w, h); c.lineWidth = 2.4 * k; c.strokeStyle = ink(0.95); c.strokeRect(bx, by, w, h); c.lineWidth = 1.2 * k; c.strokeRect(bx + 14, by + 14, w - 28, h - 28); row(260); row(410); c.beginPath(); c.moveTo(bx + w / 2, by + 260); c.lineTo(bx + w / 2, by + h - 14); c.stroke();
    const text = (t, x, y, px, a = 1, weight = 800) => write(c, t, bx + x, by + y, px, ink(a), { align: 'left', weight }); text('YOL ÇALIŞMASI', 46, 108, 138); text(`Kavşak Şantiyesi, ${floor(road.length / 14)} m`, 50, 206, 64, 0.8, 600); text('Başlangıç', 46, 304, 42, 0.65, 600); text('2016', 46, 360, 66); text('Bitiş', w / 2 + 34, 304, 42, 0.65, 600); text('Çok yakında', w / 2 + 34, 360, 66); text('Çizen', 46, 450, 42, 0.65, 600); text('Kaybedenler', 46, 505, 60); text('Onaylayan', w / 2 + 34, 450, 42, 0.65, 600); text('Yok', w / 2 + 34, 505, 60); void y1; void x1;
  }
}
