// Çevirme'nin semti: caddeler, ara sokaklar, meydan, duraklar ve trafiğin döndüğü halkalar. Sunucu ve tarayıcı aynı semti kurar.
// Sokak, orta çizgisi ve yarı genişliğiyle anlatılır; duvar o çizgiye uzaklıktan hesaplanır (durak/bus.js, wall).
const { hypot, atan2, sin, cos, min, max, abs, floor, round, PI } = Math;
const CELL = 300, wrap = (a) => atan2(sin(a), cos(a));

export const WIDE = 4600, TALL = 3220, SHORE = 2978; // semtin eni ve boyu, denizin başladığı yer
export const ISLE = { x: 2300, y: 1580, r: 92 }; // meydanın ortasındaki saat kulesi
const CADDE = 76, SOKAK = 47;
// [ad, yarı genişlik, [x, y]...]
const STREETS = [
  ['Üst Cadde', CADDE, [260, 360], [1280, 360], [2300, 360], [3320, 360], [4340, 360]],
  ['Çarşı Caddesi', CADDE, [260, 1580], [1280, 1580], [2300, 1580], [3320, 1580], [4340, 1580]],
  ['Sahil Yolu', CADDE + 8, [260, 2820], [1280, 2820], [2300, 2820], [3320, 2820], [4340, 2820]],
  ['Garaj Caddesi', CADDE, [260, 360], [260, 970], [260, 1580], [260, 2200], [260, 2820]],
  ['Okul Caddesi', CADDE, [1280, 360], [1280, 970], [1280, 1580], [1280, 2200], [1280, 2820]],
  ['Hastane Caddesi', CADDE, [3320, 360], [3320, 970], [3320, 1580], [3320, 2200], [3320, 2820]],
  ['Stat Caddesi', CADDE, [4340, 360], [4340, 970], [4340, 1580], [4340, 2200], [4340, 2820]],
  ['İskele Caddesi', CADDE - 10, [2300, 1580], [2300, 2200], [2300, 2820]],
  ['Yokuş', SOKAK + 6, [2300, 360], [2300, 970], [2300, 1580]],
  ['Fırın Sokağı', SOKAK, [260, 970], [1280, 970]],
  ['Kuyumcular', SOKAK, [1280, 970], [2300, 1580]],
  ['Postane Sokağı', SOKAK, [2300, 970], [3320, 970]],
  ['Lojmanlar', SOKAK, [3320, 970], [4340, 970]],
  ['Hurdacılar', SOKAK, [260, 2200], [1280, 2200]],
  ['Balıkçılar', SOKAK, [1280, 2200], [2300, 2200]],
  ['Pazar Sokağı', SOKAK, [2300, 1580], [3320, 2200]],
  ['Tribün Sokağı', SOKAK, [3320, 2200], [4340, 2200]],
];
// Durak: adı, yeri, levhasının durduğu yan (yolun sağı 1), rengi
const STOPS = [
  ['İstasyon', 760, 360, 0, 1, '#ffb545'], ['Hastane', 3820, 360, 0, 1, '#ff6b6b'], ['Okul', 1280, 1290, PI / 2, -1, '#4fd0ff'], ['Stadyum', 4340, 1890, PI / 2, 1, '#7be36b'],
  ['Çarşı', 760, 1580, 0, -1, '#ff8ad0'], ['Lunapark', 3820, 2820, 0, -1, '#c99bff'], ['İskele', 1880, 2820, 0, -1, '#5ee0c0'], ['Garaj', 260, 2520, PI / 2, -1, '#f4e06a'],
];
export const WALK = 34, ALLEY = 5, PLAZA = 285; // kaldırım, ara sokağın kenar payı, meydanın yarıçapı
// Trafiğin halkaları: köşeler sırayla, araç hep sağdan gider. Meydandan geçen, saat kulesinin sağından dolanır
const E = [[2030, 1580], [2170, 1700], [2300, 1740], [2430, 1700], [2570, 1580]], W = E.map(([x, y]) => [x, 3160 - y]).reverse();
const LOOPS = [
  [[260, 360], [4340, 360], [4340, 2820], [260, 2820]],
  [[260, 360], [260, 2820], [4340, 2820], [4340, 360]],
  [[260, 360], [1280, 360], [1280, 1580], [260, 1580]],
  [[3320, 360], [3320, 1580], [4340, 1580], [4340, 360]],
  [[1280, 1580], ...E, [3320, 1580], [3320, 2820], [1280, 2820]],
  [[3320, 1580], ...W, [1280, 1580], [1280, 360], [3320, 360]],
  [[260, 1580], [1280, 1580], [1280, 2820], [260, 2820]],
];

export class Town {
  constructor() {
    this.strips = STREETS.map(([name, half, ...pts], id) => ({ id, name, half, alley: half < 60, walk: half < 60 ? ALLEY : WALK, pts: pts.map(([x, y]) => ({ x, y })) }));
    this.nodes = new Map(); this.segs = [];
    for (const st of this.strips) st.pts.forEach((p, i) => {
      const q = st.pts[i + 1], from = this.node(p.x, p.y); if (!q) return;
      const to = this.node(q.x, q.y), len = hypot(q.x - p.x, q.y - p.y), seg = { id: this.segs.length, st, from, to, x: p.x, y: p.y, len, a: atan2(q.y - p.y, q.x - p.x), ux: (q.x - p.x) / len, uy: (q.y - p.y) / len };
      this.segs.push(seg); from.ways.push({ seg, to, len }); to.ways.push({ seg, to: from, len });
    });
    // Yere göre arama
    this.grid = new Map();
    for (const g of this.segs) { const pad = g.st.half + g.st.walk + 130, x1 = g.x + g.ux * g.len, y1 = g.y + g.uy * g.len; for (let gx = floor((min(g.x, x1) - pad) / CELL); gx <= floor((max(g.x, x1) + pad) / CELL); gx++) for (let gy = floor((min(g.y, y1) - pad) / CELL); gy <= floor((max(g.y, y1) + pad) / CELL); gy++) { const k = gx * 512 + gy; let l = this.grid.get(k); if (!l) this.grid.set(k, (l = [])); l.push(g); } }
    this.square = { id: 99, name: 'Meydan', square: true, half: PLAZA, walk: WALK };
    this.stops = STOPS.map(([name, x, y, a, side, color], i) => { const seg = this.segs.find((g) => abs((x - g.x) * g.uy - (y - g.y) * g.ux) < 1 && (x - g.x) * g.ux + (y - g.y) * g.uy > 0 && (x - g.x) * g.ux + (y - g.y) * g.uy < g.len), off = side * (seg.st.half + 14); return { i, name, x, y, a, side, color, seg, half: seg.st.half, px: x - sin(a) * off, py: y + cos(a) * off }; });
    this.loops = LOOPS.map((l) => new Ring(l));
  }
  node(x, y) { const k = `${x},${y}`; let n = this.nodes.get(k); if (!n) this.nodes.set(k, (n = { id: this.nodes.size, x, y, ways: [] })); return n; }

  // En yakın sokak: d < 0 ise içeride (duvara kalan yol), n: duvardan içeri bakan yön, edge: kaldırım taşına uzaklık.
  // way verilirse a, o yöne en yakın bakan sokağın yönüdür; kavşakta hangi sokağa dönüldüğü böyle bilinir
  near(x, y, out = {}, way = null) {
    out.d = out.edge = 1e9; out.st = null; out.seg = null; let turn = 9;
    const list = this.grid.get(floor(x / CELL) * 512 + floor(y / CELL)) ?? [];
    for (let i = 0; i < list.length; i++) {
      const g = list[i], u = max(0, min(g.len, (x - g.x) * g.ux + (y - g.y) * g.uy)), cx = g.x + g.ux * u, cy = g.y + g.uy * u, r = hypot(x - cx, y - cy), edge = r - g.st.half, d = edge - g.st.walk;
      if (edge < out.edge) out.edge = edge;
      if (d < out.d) { out.d = d; out.nx = (cx - x) / (r || 1); out.ny = (cy - y) / (r || 1); out.near = g; }
      const da = way === null ? 0 : abs(wrap(g.a - way)), bend = min(da, PI - da);
      if (way === null ? d === out.d : d < 0 && bend < turn - 0.02) { turn = bend; out.st = g.st; out.seg = g; out.u = u; out.off = (y - cy) * g.ux - (x - cx) * g.uy; out.a = way === null || da < PI / 2 ? g.a : g.a + PI; if (out.a !== g.a) out.off = -out.off; }
    }
    if (!out.st && out.near) { const g = out.near; out.st = g.st; out.seg = g; out.u = 0; out.off = 0; out.a = way !== null && abs(wrap(g.a - way)) > PI / 2 ? g.a + PI : g.a; }
    const dx = ISLE.x - x, dy = ISLE.y - y, r = hypot(dx, dy), edge = r - PLAZA; if (edge < out.edge) out.edge = edge;
    if (edge - WALK < out.d) { out.d = edge - WALK; out.nx = dx / (r || 1); out.ny = dy / (r || 1); out.st = this.square; }
    const gap = ISLE.r - r; if (gap > out.d) { out.d = gap; out.nx = -dx / (r || 1); out.ny = -dy / (r || 1); out.st ??= this.square; } // saat kulesinin kaidesi
    return out;
  }
  // Sokağın üstündeki nokta
  on(seg, u, off = 0) { return { x: seg.x + seg.ux * u - seg.uy * off, y: seg.y + seg.uy * u + seg.ux * off, a: seg.a }; }

  // En kısa yol: iki nokta arasında geçilecek köşeler. cost(yol): fazladan bedel; way: aracın baktığı yön, geri dönmek pahalıdır
  route(from, to, cost = null, way = null) {
    const A = this.near(from.x, from.y), a = A.seg, au = A.u, B = this.near(to.x, to.y), b = B.seg, bu = B.u, end = { x: to.x, y: to.y };
    if (!a || !b) return [end]; const extra = (seg) => (cost ? cost(seg) : 0);
    const dist = new Map(), back = new Map(), open = []; const put = (n, d, prev) => { if (d < (dist.get(n) ?? 1e9)) { dist.set(n, d); back.set(n, prev); open.push(n); } };
    const along = way === null ? 0 : cos(way - a.a), behind = (sign) => (along * sign < -0.3 ? 320 : 0);
    let best = a === b ? abs(au - bu) + extra(a) + behind(bu - au) : 1e9, last = null;
    put(a.from, au + extra(a) * 0.5 + behind(-1), null); put(a.to, a.len - au + extra(a) * 0.5 + behind(1), null);
    while (open.length) {
      let k = 0; for (let i = 1; i < open.length; i++) if (dist.get(open[i]) < dist.get(open[k])) k = i;
      const n = open.splice(k, 1)[0], d = dist.get(n); if (d >= best) break;
      const tail = n === b.from ? bu : n === b.to ? b.len - bu : 1e9; if (d + tail < best) { best = d + tail; last = n; }
      for (const w of n.ways) put(w.to, d + w.len + extra(w.seg), n);
    }
    const path = [end]; for (let n = last; n; n = back.get(n)) path.unshift({ x: n.x, y: n.y, node: n }); path.len = best; return path;
  }
}

// Trafiğin kapalı yolu: köşeleri yuvarlanmış, sağ şeride kaymış
const LANE = 38, STEP = 20;
class Ring {
  constructor(corners) {
    const n = corners.length, lines = corners.map((p, i) => { const q = corners[(i + 1) % n], len = hypot(q[0] - p[0], q[1] - p[1]), ux = (q[0] - p[0]) / len, uy = (q[1] - p[1]) / len; return { x: p[0] - uy * LANE, y: p[1] + ux * LANE, ux, uy }; });
    const tips = lines.map((b, i) => { const a = lines[(i + n - 1) % n], det = a.ux * b.uy - a.uy * b.ux; if (abs(det) < 1e-6) return [b.x, b.y]; const t = ((b.x - a.x) * b.uy - (b.y - a.y) * b.ux) / det; return [a.x + a.ux * t, a.y + a.uy * t]; }), raw = [];
    tips.forEach((p, i) => {
      const a = tips[(i + n - 1) % n], b = tips[(i + 1) % n], la = hypot(p[0] - a[0], p[1] - a[1]), lb = hypot(b[0] - p[0], b[1] - p[1]), r = min(64, la * 0.45, lb * 0.45), P = [p[0] + ((a[0] - p[0]) / la) * r, p[1] + ((a[1] - p[1]) / la) * r], Q = [p[0] + ((b[0] - p[0]) / lb) * r, p[1] + ((b[1] - p[1]) / lb) * r];
      for (let k = 0; k <= 8; k++) { const t = k / 8, m = 1 - t; raw.push([m * m * P[0] + 2 * m * t * p[0] + t * t * Q[0], m * m * P[1] + 2 * m * t * p[1] + t * t * Q[1]]); }
    });
    raw.push(raw[0]); let run = 0; const along = raw.map((p, i) => (i ? (run += hypot(p[0] - raw[i - 1][0], p[1] - raw[i - 1][1])) : 0)), m = round(run / STEP); this.len = run; this.pts = [];
    for (let i = 0, k = 0; i < m; i++) { const want = (run * i) / m; while (k < raw.length - 2 && along[k + 1] <= want) k++; const t = (want - along[k]) / (along[k + 1] - along[k] || 1); this.pts.push([raw[k][0] + (raw[k + 1][0] - raw[k][0]) * t, raw[k][1] + (raw[k + 1][1] - raw[k][1]) * t]); }
  }
  // Halkanın s noktası; off: sağa kayma
  at(s, off = 0) {
    const { pts, len } = this, n = pts.length, k = (((s % len) + len) % len / len) * n, i = floor(k) % n, t = k - floor(k), p = pts[i], q = pts[(i + 1) % n], o = pts[(i + n - 1) % n], r = pts[(i + 2) % n];
    const a0 = atan2(q[1] - o[1], q[0] - o[0]), a = a0 + wrap(atan2(r[1] - p[1], r[0] - p[0]) - a0) * t; return { x: p[0] + (q[0] - p[0]) * t - sin(a) * off, y: p[1] + (q[1] - p[1]) * t + cos(a) * off, a };
  }
  // En yakın noktası
  find(x, y) { const { pts } = this; let best = 1e18, k = 0; pts.forEach((p, i) => { const d = (p[0] - x) ** 2 + (p[1] - y) ** 2; if (d < best) { best = d; k = i; } }); return { s: (k / pts.length) * this.len, d: Math.sqrt(best) }; }
}

let town = null;
export const theTown = () => (town ??= new Town());
export { wrap };
