// Kapalı pist: köşeleri yuvarlatılmış bir çokgen, kendini bir kez dörtyol ağzında keser.
// Arayüzü durak/road.js'teki yolla aynıdır (at, near), böylece sürüş ve duvar kodu değişmeden çalışır.
import { WALK } from '../../public/durak/road.js';
const { PI, sin, cos, tan, atan2, hypot, min, max, floor, ceil, abs, sign } = Math, wrap = (a) => atan2(sin(a), cos(a));

// Köşe: [x, y, yarıçap, köşeden sonraki yarı genişlik, köşeden sonraki bölüm]. Yarış başlangıçtan sağa doğru başlar
export const TRACK = {
  name: 'Sanayi Çevre Yolu', start: [-700, 760], half: 150, zone: 'sanayi',
  corners: [
    [800, 760, 330, 138, 'sanayi'], [800, -640, 280, 138, 'bulvar'], [1740, -640, 340, 138, 'bulvar'], [1740, 60, 340, 146, 'bulvar'],
    [-700, 60, 200, 108, 'carsi'], [-260, -640, 200, 132, 'carsi'], [-1840, -640, 300, 138, 'istasyon'], [-1840, 760, 330, 150, 'sanayi'],
  ],
};
const STEP = 34, CELL = 420;

export class Loop {
  constructor(track = TRACK) {
    const pts = this.trace(track), last = pts.at(-1); this.track = track; this.length = last.s;
    const main = { id: 0, main: true, walk: WALK, pts }; this.main = main; this.strips = [main]; this.finish = 1e9; // seyirci bitişte değil, yanından geçilince zıplar
   
    this.grid = new Map();
    pts.forEach((p, i) => {
      const q = pts[i + 1]; if (!q) return; const pad = p.half + 420, seg = { st: main, i, p, q };
      for (let gx = floor((min(p.x, q.x) - pad) / CELL); gx <= floor((max(p.x, q.x) + pad) / CELL); gx++) for (let gy = floor((min(p.y, q.y) - pad) / CELL); gy <= floor((max(p.y, q.y) + pad) / CELL); gy++) { const k = gx * 4096 + gy; let l = this.grid.get(k); if (!l) this.grid.set(k, (l = [])); l.push(seg); }
    });
    this.cross = this.meet(); this.box = { x0: min(...pts.map((p) => p.x)), x1: max(...pts.map((p) => p.x)), y0: min(...pts.map((p) => p.y)), y1: max(...pts.map((p) => p.y)) };
    this.rail = { x: 1e9, y: 1e9 }; this.lights = []; this.stops = []; // ortak ses kodu trene bakar; burada yok
  }

  trace({ start, corners, half, zone }) {
    const n = corners.length, pts = [], arcs = corners.map(([x, y, r], i) => {
      const [ax, ay] = corners[(i + n - 1) % n], [bx, by] = corners[(i + 1) % n], a = atan2(y - ay, x - ax), b = atan2(by - y, bx - x), turn = wrap(b - a), t = r * tan(abs(turn) / 2);
      return { a, turn, r, x0: x - cos(a) * t, y0: y - sin(a) * t, x1: x + cos(b) * t, y1: y + sin(b) * t };
    });
    let at = [...start], s = 0, h = half, z = zone; const push = (x, y, a, k) => pts.push({ x, y, a, s, k, half: h, zone: z });
    const run = (x, y, a) => { const len = hypot(x - at[0], y - at[1]), m = max(1, ceil(len / STEP)); for (let i = 0; i < m; i++) { push(at[0] + ((x - at[0]) * i) / m, at[1] + ((y - at[1]) * i) / m, a, 0); s += len / m; } at = [x, y]; };
    corners.forEach((c, i) => {
      const { a, turn, r, x0, y0, x1, y1 } = arcs[i], way = sign(turn), cx = x0 - sin(a) * r * way, cy = y0 + cos(a) * r * way, m = ceil((r * abs(turn)) / (STEP * 0.7)); run(x0, y0, a);
      for (let j = 0; j < m; j++) { const q = a + (turn * j) / m; push(cx + sin(q) * r * way, cy - cos(q) * r * way, q, way / r); s += (r * abs(turn)) / m; if (j === m >> 1) { h = c[3]; z = c[4]; } } at = [x1, y1];
    });
    run(...start, atan2(start[1] - at[1], start[0] - at[0])); s = s; push(...start, pts[0].a, 0);
    const raw = pts.map((p) => p.half), m = pts.length - 1, R = 9; pts.forEach((p, i) => { let t = 0; for (let k = -R; k <= R; k++) t += raw[(((i + k) % m) + m) % m]; p.half = t / (2 * R + 1); }); pts[m].half = pts[0].half;
    return pts;
  }
  // Pistin kendini kestiği yer: iki yoldaki uzaklığı ve yönü
  meet() {
    const { pts } = this.main;
    for (let i = 0; i < pts.length - 1; i++) for (let j = i + 12; j < pts.length - 1; j++) {
      const p = pts[i], q = pts[i + 1], a = pts[j], b = pts[j + 1], ex = q.x - p.x, ey = q.y - p.y, fx = b.x - a.x, fy = b.y - a.y, d = ex * fy - ey * fx; if (abs(d) < 1e-6) continue;
      const t = ((a.x - p.x) * fy - (a.y - p.y) * fx) / d, u = ((a.x - p.x) * ey - (a.y - p.y) * ex) / d; if (t < 0 || t >= 1 || u < 0 || u >= 1) continue;
      return { x: p.x + ex * t, y: p.y + ey * t, s: [p.s + (q.s - p.s) * t, a.s + (b.s - a.s) * u] };
    }
    return null;
  }
  mod(s) { const L = this.length; return ((s % L) + L) % L; }
  // a'dan b'ye en kısa yol: işaretli
  gap(a, b) { const L = this.length, d = this.mod(b - a); return d > L / 2 ? d - L : d; }
  bend(s) { return this.main.pts[this.index(this.mod(s))].k; }
  index(s) { const { pts } = this.main; let i = max(0, min(pts.length - 2, floor((s / this.length) * (pts.length - 1)))); while (i > 0 && pts[i].s > s) i--; while (i < pts.length - 2 && pts[i + 1].s <= s) i++; return i; }

  // s noktasındaki yer; off: sağa kayma
  at(s, off = 0) {
    s = this.mod(s); const { pts } = this.main, i = this.index(s), p = pts[i], q = pts[i + 1], t = (s - p.s) / (q.s - p.s || 1), a = p.a + wrap(q.a - p.a) * t;
    return { x: p.x + (q.x - p.x) * t - sin(a) * off, y: p.y + (q.y - p.y) * t + cos(a) * off, a, half: p.half + (q.half - p.half) * t, zone: p.zone, s };
  }
  put(out, st, i, x, y) {
    const p = st.pts[i], q = st.pts[i + 1], ex = q.x - p.x, ey = q.y - p.y, t = max(0, min(1, ((x - p.x) * ex + (y - p.y) * ey) / (ex * ex + ey * ey))), cx = p.x + ex * t, cy = p.y + ey * t, r = hypot(x - cx, y - cy), half = p.half + (q.half - p.half) * t;
    out.st = st; out.i = i; out.t = t; out.d = r - half - st.walk; out.nx = (cx - x) / (r || 1); out.ny = (cy - y) / (r || 1); out.s = p.s + (q.s - p.s) * t; out.a = p.a + wrap(q.a - p.a) * t; out.off = ex * (y - p.y) - ey * (x - p.x) > 0 ? r : -r; out.half = half; out.zone = p.zone; return out;
  }
  // En yakın yol: d < 0 ise içeride. Dörtyolda iki yolun birleşimine bakar
  near(x, y, out = {}) {
    const list = this.grid.get(floor(x / CELL) * 4096 + floor(y / CELL)); out.d = 1e9; out.st = null; out.edge = 1e9; if (!list) return out; let best = 1e9, k = -1;
    for (let j = 0; j < list.length; j++) {
      const { p, q } = list[j], ex = q.x - p.x, ey = q.y - p.y, t = max(0, min(1, ((x - p.x) * ex + (y - p.y) * ey) / (ex * ex + ey * ey))), r = hypot(x - p.x - ex * t, y - p.y - ey * t) - p.half - (q.half - p.half) * t;
      if (r < best) { best = r; k = list[j].i; }
    }
    this.put(out, this.main, k, x, y); out.edge = best; return out;
  }
  // Aracın kendi yolundaki yeri: yalnızca bildiği yerin çevresine bakar, dörtyolda öbür yola atlamaz
  locate(x, y, s, out = {}, reach = 420) {
    const { pts } = this.main, n = pts.length - 1, i0 = this.index(this.mod(s)), m = ceil(reach / (STEP * 0.7)); let best = 1e9, k = i0;
    for (let j = -m; j <= m; j++) { const i = (((i0 + j) % n) + n) % n, p = pts[i], q = pts[i + 1], ex = q.x - p.x, ey = q.y - p.y, t = max(0, min(1, ((x - p.x) * ex + (y - p.y) * ey) / (ex * ex + ey * ey))), r = (x - p.x - ex * t) ** 2 + (y - p.y - ey * t) ** 2; if (r < best) { best = r; k = i; } }
    return this.put(out, this.main, k, x, y);
  }
}
void PI;
