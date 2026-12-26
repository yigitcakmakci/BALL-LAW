// Hattın yolu: garajdan iskeleye tek güzergâh, iki kestirme. Sunucu ve tarayıcı aynı yolu buradan kurar.
// Yol, orta çizgisi ve yarı genişliğiyle anlatılır; "duvar" o çizgiye uzaklıktan hesaplanır. Ölçü: dolmuş 92 x 44.
const { PI, sin, cos, atan2, hypot, min, max, floor, ceil, round, abs } = Math, RAD = PI / 180;

export const LANE = 62, WALK = 44; // şerit, kaldırım
const CELL = 420;
export function dice(seed) { let s = seed >>> 0; return () => { s = (s + 0x6d2b79f5) >>> 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

// d: düz, r/l: sağa/sola [yarıçap, derece]. lanes: bir yöndeki şerit. sol/sag: yolun kenarında ne var
const SAHIL = {
  id: 'sahil', name: 'Sahil Hattı', from: 'Garaj', to: 'İskele', start: [0, 0, -90],
  parts: [
    { zone: 'sanayi', lanes: 2, go: [['d', 2300], ['r', 560, 90], ['d', 1500]] },
    { zone: 'bulvar', lanes: 3, go: [['l', 950, 45], ['d', 2700], ['r', 950, 45], ['d', 3000]] },
    { zone: 'carsi', lanes: 1, go: [['r', 440, 90], ['d', 1000], ['l', 400, 62], ['d', 900], ['r', 400, 62], ['d', 800], ['l', 440, 90]] },
    { zone: 'istasyon', lanes: 2, go: [['d', 2100], ['l', 620, 90], ['d', 1200]] },
    { zone: 'kopru', lanes: 3, go: [['r', 950, 70], ['d', 5200]] },
    { zone: 'sahil', lanes: 2, go: [['r', 1050, 110], ['d', 900], ['r', 720, 46], ['d', 1000], ['l', 760, 88], ['d', 1500], ['r', 900, 74], ['d', 1300], ['l', 900, 52], ['d', 900]] },
    { zone: 'iskele', lanes: 2, go: [['l', 640, 60], ['d', 2100]] },
  ],
  stops: [['Sanayi', 3900], ['Meydan', 7500], ['Çarşı', 13050], ['İstasyon', 17400], ['Köprübaşı', 20400], ['Balıkçılar', 29000], ['Lunapark', 31450]],
  crossings: [6300, 10150, 20900], // ışıklı kavşaklar
  rail: 18450,
  cuts: [{ name: 'Pazar içi', from: 11150, to: 15800, half: 66, via: [[0.16, 330], [0.5, 640], [0.82, 420]] }, { name: 'Lunapark', from: 29650, to: 34350, half: 70, via: [[0.25, -40], [0.5, -90], [0.75, -30]] }],
};
export const LINES = { sahil: SAHIL };

const STEP = 40;
function trace({ start: [x, y, deg], parts }) {
  const pts = [], at = { x, y, a: deg * RAD, s: 0 };
  const push = (part, zone) => pts.push({ x: at.x, y: at.y, a: at.a, s: at.s, half: part.lanes * LANE + 8, lanes: part.lanes, zone });
  for (const part of parts) for (const [kind, p, q] of part.go) {
    const len = kind === 'd' ? p : p * q * RAD, n = max(1, round(len / STEP)), d = len / n, turn = kind === 'd' ? 0 : ((kind === 'r' ? 1 : -1) * d) / p;
    for (let i = 0; i < n; i++) { push(part, part.zone); at.a += turn / 2; at.x += cos(at.a) * d; at.y += sin(at.a) * d; at.a += turn / 2; at.s += d; }
  }
  push(parts.at(-1), parts.at(-1).zone);
  // Genişlik bölümden bölüme yumuşak geçer
  const raw = pts.map((p) => p.half), R = 6;
  pts.forEach((p, i) => { let t = 0; for (let k = -R; k <= R; k++) t += raw[max(0, min(raw.length - 1, i + k))]; p.half = t / (2 * R + 1); });
  return pts;
}

export class Road {
  constructor(line) {
    this.line = line;
    const main = { id: 0, main: true, walk: WALK, pts: trace(line) };
    this.main = main; this.length = main.pts.at(-1).s;
    this.strips = [main, ...line.cuts.map((c, i) => this.cut(c, i + 1))];
    this.grid = new Map();
    for (const st of this.strips) st.pts.forEach((p, i) => {
      const q = st.pts[i + 1]; if (!q) return;
      const pad = p.half + 420, seg = { st, i, p, q };
      for (let gx = floor((min(p.x, q.x) - pad) / CELL); gx <= floor((max(p.x, q.x) + pad) / CELL); gx++) for (let gy = floor((min(p.y, q.y) - pad) / CELL); gy <= floor((max(p.y, q.y) + pad) / CELL); gy++) {
        const k = gx * 4096 + gy; let l = this.grid.get(k); if (!l) this.grid.set(k, (l = [])); l.push(seg);
      }
    });
    this.stops = line.stops.map(([name, s], i) => { const p = this.at(s); const off = p.half - LANE / 2; return { i, name, s, ...this.at(s, off), a: p.a, off, half: p.half }; });
    this.stops.push({ i: line.stops.length, name: line.to, s: this.length - 700, last: true, ...this.at(this.length - 700, 0) });
    this.lights = line.crossings.map((s, i) => ({ i, s, ...this.at(s) }));
    this.rail = { s: line.rail, ...this.at(line.rail) };
    this.finish = this.length - 760; this.grid0 = 620; // bitiş çizgisi, başlangıç yeri
  }

  // Kestirme: ana yoldan ayrılıp ileride yine ona katılan dar yol. Ara noktalar iki ucun arasındaki çizgiye göredir [ne kadarı, yana kayma]
  cut({ name, from, to, half, via }, id) {
    const a = this.at(from), b = this.at(to), dx = b.x - a.x, dy = b.y - a.y, len = hypot(dx, dy), nx = -dy / len, ny = dx / len;
    const knots = [[a.x - cos(a.a) * 260, a.y - sin(a.a) * 260], [a.x, a.y], ...via.map(([k, o]) => [a.x + dx * k + nx * o, a.y + dy * k + ny * o]), [b.x, b.y], [b.x + cos(b.a) * 260, b.y + sin(b.a) * 260]], raw = [];
    for (let i = 1; i < knots.length - 2; i++) { // Catmull-Rom
      const [p0, p1, p2, p3] = knots.slice(i - 1, i + 3), n = ceil(hypot(p2[0] - p1[0], p2[1] - p1[1]) / 12);
      for (let j = 0; j < n; j++) { const t = j / n, f = (k) => 0.5 * (2 * p1[k] + (p2[k] - p0[k]) * t + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * t * t + (3 * p1[k] - p0[k] - 3 * p2[k] + p3[k]) * t * t * t); raw.push([f(0), f(1)]); }
    }
    raw.push([b.x, b.y]);
    let run = 0; const along = raw.map((p, i) => (i ? (run += hypot(p[0] - raw[i - 1][0], p[1] - raw[i - 1][1])) : 0)), pts = [], n = round(run / STEP);
    for (let i = 0, k = 0; i <= n; i++) {
      const want = (run * i) / n; while (k < raw.length - 2 && along[k + 1] < want) k++;
      const t = (want - along[k]) / (along[k + 1] - along[k] || 1), x = raw[k][0] + (raw[k + 1][0] - raw[k][0]) * t, y = raw[k][1] + (raw[k + 1][1] - raw[k][1]) * t;
      pts.push({ x, y, a: atan2(raw[k + 1][1] - raw[k][1], raw[k + 1][0] - raw[k][0]), s: from + ((to - from) * i) / n, half, lanes: 0, zone: 'ara' });
    }
    return { id, name, main: false, walk: 6, pts, from, to, len: run };
  }

  // Ana yolun s noktasındaki yer; off: sağa kayma
  at(s, off = 0) {
    const { pts } = this.main, k = max(0, min(pts.length - 1.0001, (s / this.length || 0) * (pts.length - 1)));
    let i = floor(k); while (i > 0 && pts[i].s > s) i--; while (i < pts.length - 2 && pts[i + 1].s <= s) i++;
    const p = pts[i], q = pts[i + 1], t = (s - p.s) / (q.s - p.s || 1), da = atan2(sin(q.a - p.a), cos(q.a - p.a)), a = p.a + da * t;
    return { x: p.x + (q.x - p.x) * t - sin(a) * off, y: p.y + (q.y - p.y) * t + cos(a) * off, a, half: p.half + (q.half - p.half) * t, lanes: p.lanes, zone: p.zone };
  }

  // En yakın yol: d < 0 ise içeride (duvara kalan yol), n: duvardan içeri bakan yön, s: hattaki yeri, off: ortaya göre sağa kayma
  near(x, y, out = {}) {
    const list = this.grid.get(floor(x / CELL) * 4096 + floor(y / CELL));
    let best = 1e9; out.d = 1e9; out.st = null; out.edge = 1e9;
    if (!list) return out;
    for (let j = 0; j < list.length; j++) {
      const { st, i, p, q } = list[j], ex = q.x - p.x, ey = q.y - p.y, t = max(0, min(1, ((x - p.x) * ex + (y - p.y) * ey) / (ex * ex + ey * ey))), cx = p.x + ex * t, cy = p.y + ey * t, r = hypot(x - cx, y - cy), half = p.half + (q.half - p.half) * t, d = r - half - st.walk;
      if (r - half < out.edge) out.edge = r - half; // kaldırım taşına uzaklık; artı ise kaldırımda
      if (d < best) { best = d; out.d = d; out.st = st; out.i = i; out.t = t; out.nx = (cx - x) / (r || 1); out.ny = (cy - y) / (r || 1); out.s = p.s + (q.s - p.s) * t; out.a = atan2(ey, ex); out.off = ex * (y - p.y) - ey * (x - p.x) > 0 ? r : -r; out.half = half; out.zone = p.zone; }
    }
    return out;
  }
}
