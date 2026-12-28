// Kalenin planı: kapı sayısı kadar kenarı olan bir sur. Yol bulma ve "içeride mi" soruları buradan cevaplanır.
const { hypot, atan2, cos, sin, min, max, abs, floor, PI } = Math, TAU = PI * 2;

export const W = 1920, H = 1080, CX = W / 2, CY = H / 2;
export const THICK = 40; // surun kalınlığı
export const DOOR = 68; // kapının açıklığı
export const GAP = 164; // kapı kırılınca yanındaki sur da çöker: gediğin açıklığı
export const TOWER = 32; // köşedeki burcun yarıçapı

// Kenarlar eşit uzunlukta olsun diye köşeler elipsin çevresine eşit aralıkla dizilir. 0. kapı yukarıdadır, sıra saat yönünde
export function castle(n) {
  const [rx, ry] = n <= 4 ? [430, 296] : [492, 288], M = 1440, ring = Array.from({ length: M + 1 }, (_, i) => { const a = (i / M) * TAU - PI / 2; return [CX + cos(a) * rx, CY + sin(a) * ry]; }), run = [0];
  for (let i = 1; i <= M; i++) run.push(run[i - 1] + hypot(ring[i][0] - ring[i - 1][0], ring[i][1] - ring[i - 1][1]));
  const at = (k) => { const d = (((k % n) + n) % n) / n * run[M]; let i = 1; while (run[i] < d) i++; return ring[i]; };
  const posts = Array.from({ length: n }, (_, i) => at(i + 0.5));
  const sides = posts.map((b, i) => {
    const a = posts[(i + n - 1) % n], l = hypot(b[0] - a[0], b[1] - a[1]), tx = (b[0] - a[0]) / l, ty = (b[1] - a[1]) / l;
    return { i, a, b, x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2, tx, ty, nx: ty, ny: -tx, half: l / 2 };
  });
  const far = posts.map(([x, y]) => { const d = hypot(x - CX, y - CY); return [x + ((x - CX) / d) * 74, y + ((y - CY) / d) * 74]; }); // dışarıdan dolaşanın döndüğü köşeler
  return { n, sides, posts, far };
}

// En yakın kenar ve surun ortasına uzaklık: eksi içerisi, artı dışarısı
export function probe(keep, x, y, out = {}) {
  let s = -1e9, i = 0;
  for (const q of keep.sides) { const v = (x - q.x) * q.nx + (y - q.y) * q.ny; if (v > s) { s = v; i = q.i; } }
  out.s = s; out.i = i;
  return out;
}
export const lateral = (q, x, y) => (x - q.x) * q.tx + (y - q.y) * q.ty;
export const spot = (q, s, l = 0) => [q.x + q.nx * s + q.tx * l, q.y + q.ny * s + q.ty * l]; // kenara göre bir yer

// Doğru parçası surun dış çizgisinden (g kadar şişirilmiş) geçiyor mu
function crosses(keep, x, y, gx, gy, g) {
  let from = 0, to = 1;
  for (const q of keep.sides) {
    const a = (x - q.x) * q.nx + (y - q.y) * q.ny - g, b = (gx - q.x) * q.nx + (gy - q.y) * q.ny - g;
    if (a > 0 && b > 0) return false;
    if (a > 0) from = max(from, a / (a - b)); else if (b > 0) to = min(to, a / (a - b));
    if (from >= to) return false;
  }
  return to - from > 1e-3;
}
// Dışarıdan dışarıya: kale aradaysa çevresinden dolaşır
function round(keep, x, y, gx, gy) {
  if (!crosses(keep, x, y, gx, gy, THICK / 2 + 2)) return [gx, gy];
  const { n, far } = keep, a0 = atan2((y - CY) * 1.6, x - CX), turn = (a) => { const t = (((a + PI) % TAU) + TAU) % TAU; return t - PI; }, swing = turn(atan2((gy - CY) * 1.6, gx - CX) - a0), dir = swing >= 0 ? 1 : -1;
  const ahead = far.map((p) => ({ p, d: (((turn(atan2((p[1] - CY) * 1.6, p[0] - CX) - a0) * dir) % TAU) + TAU) % TAU })).filter((q) => q.d > 0.03 && q.d < abs(swing) + 0.02).sort((p, q) => p.d - q.d);
  let best = ahead[0]?.p ?? [gx, gy];
  for (const { p } of ahead.slice(1, n)) { if (crosses(keep, x, y, p[0], p[1], THICK / 2 + 2)) break; best = p; }
  return best;
}
// Hedefe giderken ilk varılacak yer. pass(i): bu kapının geçilen yarı genişliği (0: kapalı), own: hiçbirinden geçilmiyorsa önünde beklenecek kapı
export function way(keep, x, y, gx, gy, pass, own = null) {
  const here = probe(keep, x, y).s - THICK / 2, there = probe(keep, gx, gy).s - THICK / 2; // surun üstü de içeridir
  if (here < 0 && there < 0) return [gx, gy];
  if (here >= 0 && there >= 0) return round(keep, x, y, gx, gy);
  let door = null, d0 = 1e9;
  for (const q of keep.sides) if (pass(q.i)) { const d = hypot(q.x - x, q.y - y) + hypot(q.x - gx, q.y - gy); if (d < d0) { d0 = d; door = q; } }
  const open = !!door, q = door ?? keep.sides[own ?? probe(keep, here < 0 ? gx : x, here < 0 ? gy : y).i], l = lateral(q, x, y), z = here < 0 ? -1 : 1, room = max(0, pass(q.i) - 18), lined = abs(l) < room + 6 && abs((x - q.x) * q.nx + (y - q.y) * q.ny) < 84, k = max(-room, min(room, l));
  if (lined && open) return spot(q, -z * 54, k);
  const wait = spot(q, z * 58, k);
  return z < 0 ? wait : round(keep, x, y, ...wait);
}
// Gidilecek yolun tamamı, ekrana çizmek için
export function route(keep, x, y, gx, gy, pass, own) {
  const out = [];
  for (let k = 0; k < 14; k++) { const [a, b] = way(keep, x, y, gx, gy, pass, own); if (hypot(a - x, b - y) < 2) break; out.push([a, b]); x = a; y = b; if (a === gx && b === gy) break; }
  return out;
}

// Tıklanan yerin karşılığı: okçu sura çıkar, öbürleri surun içine ya da dışına
export function aim(keep, type, x, y) {
  x = max(20, min(W - 20, x)); y = max(20, min(H - 20, y));
  const { s, i } = probe(keep, x, y), q = keep.sides[i];
  if (type === 'archer' && s > -78 && s < THICK) { const wall = { i, l: perch(q, lateral(q, x, y)) }; return { wall, at: spot(q, 0, wall.l) }; }
  const edge = THICK / 2 + 20, l = max(-q.half + 30, min(q.half - 30, lateral(q, x, y)));
  return { wall: null, at: s > -edge && s <= THICK / 2 ? spot(q, -edge - 8, l) : s > 0 && s < edge ? spot(q, edge, l) : [x, y] };
}
// Kapının geçilen yarı genişliği: kırıksa gedik, açıksa kapı, kapalıysa 0
export const opening = (g) => (g.broken ? GAP / 2 : g.k > 0.55 ? DOOR / 2 : 0);

// Okçunun surun üstünde duracağı yer: kapının sağı ya da solu
export function perch(q, l) { const lo = GAP / 2 + 16, hi = q.half - TOWER - 6, k = l < 0 ? -1 : 1; return k * max(lo, min(hi, abs(l))); }
export function perched(q, l, i, n) { // surda i. asker
  const lo = GAP / 2 + 8, hi = q.half - TOWER + 4, k = l < 0 ? -1 : 1, cols = max(2, min(n, floor((hi - lo) / 18) + 1)), row = floor(i / cols), wide = min(cols, n - row * cols), mid = max(lo + ((wide - 1) * 18) / 2, min(hi - ((wide - 1) * 18) / 2, abs(l)));
  return spot(q, 7 - row * 15, k * (mid + (i % cols - (wide - 1) / 2) * 18));
}
