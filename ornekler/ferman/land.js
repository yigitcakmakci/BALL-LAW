// Savaş haritaları: dere, tepeler, ormanlar, dağlar. Her harita ortasına göre simetriktir, iki tarafın şansı eşittir.
const { hypot, sin, cos, PI } = Math;

export const W = 1600, H = 900;
export const ZONE = 390; // iki yanda, orduların kurulduğu alanın genişliği
export const SEAL = { x: 800, y: 450, r: 92 };
export const TENTS = [{ x: 46, y: 450 }, { x: W - 46, y: 450 }];
const mirror = (s) => ({ ...s, x: W - s.x, y: H - s.y });
const both = (list) => list.flatMap((s) => [s, mirror(s)]);

const RIVER = 27; // yarı genişlik
const bend = (y) => 34 * sin(((y - 450) / 450) * PI);
const up = Array.from({ length: 9 }, (_, i) => { const y = -30 + i * 30; return [800 + bend(y), y]; });
const ring = Array.from({ length: 25 }, (_, i) => { const a = (i / 24) * PI * 2; return [800 + cos(a) * 172, 450 + sin(a) * 214]; });
const COURSES = [[...up, [800 + bend(236) * 0.4, 236]], ring, [...up, [800 + bend(236) * 0.4, 236]].map(([x, y]) => [W - x, H - y])];

// look: haritanın kendi görünümü, roads: patikalar (süs)
export const ADA = {
  id: 'ada', name: 'Ada', look: 'minyatur', note: 'Ortada ada, iki köprü. Dereyi geçen yavaşlar.', sight: 0, cliffs: [],
  courses: COURSES, river: RIVER,
  hills: both([{ x: 520, y: 668, rx: 128, ry: 92 }]),
  woods: both([{ x: 560, y: 196, rx: 112, ry: 80 }, { x: 330, y: 830, rx: 96, ry: 52 }]),
  bridges: both([{ x: 628, y: 450, a: 0, len: 92, w: 52 }]),
  roads: [[210, 474], [360, 452], [480, 438], [582, 450], [674, 450], [730, 450]],
};
// Dağların arasında üç yol. Gecedir: asker sight kadar uzağı görür, tepeden daha uzağı
const brook = [[640, -30], [628, 40], [604, 120], [578, 190], [562, 250]];
export const GECIT = {
  id: 'gecit', name: 'Geçit', look: 'masa', note: 'Üç dağ yolu, gece. Askerlerinin göremediği düşman çizilmez.', sight: 235,
  cliffs: both([{ x: 560, y: 300, rx: 105, ry: 78 }, { x: 600, y: 612, rx: 112, ry: 80 }]),
  courses: [brook, brook.map(([x, y]) => [W - x, H - y])], river: 24,
  hills: both([{ x: 800, y: 190, rx: 105, ry: 70 }]),
  woods: both([{ x: 400, y: 120, rx: 84, ry: 54 }, { x: 392, y: 800, rx: 74, ry: 46 }]),
  bridges: [],
  roads: [[210, 470], [360, 462], [470, 452], [600, 456], [730, 450]],
};
export const MAPS = { ada: ADA, gecit: GECIT };
export const FLAT = { courses: [], river: 0, hills: [], woods: [], bridges: [], cliffs: [], sight: 0 }; // denge ölçümü için düz ova

export const inside = (s, x, y, g = 0) => ((x - s.x) / (s.rx + g)) ** 2 + ((y - s.y) / (s.ry + g)) ** 2 < 1;

// --- dağlar -------------------------------------------------------------------------------

// Dağın içine düşen noktayı kenarına çıkarır
export function clear(land, p, g = 10) {
  for (const e of land.cliffs) if (inside(e, p.x, p.y, g)) { const nx = (p.x - e.x) / (e.rx + g), ny = (p.y - e.y) / (e.ry + g), d = hypot(nx, ny) || 1; p.x = e.x + (nx / d) * (e.rx + g); p.y = e.y + (ny / d) * (e.ry + g); }
  return p;
}
// Aradaki ilk dağ; yol açıksa null
function wall(land, x, y, gx, gy, g) {
  let hit = null, first = 1;
  for (const e of land.cliffs) {
    const ax = (x - e.x) / (e.rx + g), ay = (y - e.y) / (e.ry + g), dx = (gx - e.x) / (e.rx + g) - ax, dy = (gy - e.y) / (e.ry + g) - ay, l = dx * dx + dy * dy;
    if (l < 1e-6) continue;
    const k = -(ax * dx + ay * dy) / l;
    if (k <= 0 || k > 1 || k >= first) continue;
    const px = ax + dx * k, py = ay + dy * k;
    if (px * px + py * py < 0.97) { first = k; hit = { e, ax, ay, turn: ax * py - ay * px >= 0 ? 1 : -1 }; }
  }
  return hit;
}
export const blocked = (land, x, y, gx, gy) => land.cliffs.length > 0 && !!wall(land, x, y, gx, gy, 0);
// Hedefe giderken dağın çevresinden dolaşmak için ilk varılacak yer
export function around(land, x, y, gx, gy, g = 14) {
  const hit = land.cliffs.length && wall(land, x, y, gx, gy, g);
  if (!hit) return [gx, gy];
  const { e, ax, ay, turn } = hit, d = hypot(ax, ay), a = Math.atan2(ay, ax) + turn * (d > 1.02 ? Math.acos(1 / d) + 0.12 : 0.4);
  return [e.x + cos(a) * (e.rx + g) * 1.04, e.y + sin(a) * (e.ry + g) * 1.04];
}
// Çizilen yolu dağların çevresinden geçirir
export function detour(land, from, path) {
  const out = []; let [x, y] = from;
  for (const q of path) { const p = clear(land, { x: q[0], y: q[1] }, 22); for (let n = 0; n < 9; n++) { const [gx, gy] = around(land, x, y, p.x, p.y, 20); [x, y] = [gx, gy]; out.push([gx, gy]); if (gx === p.x && gy === p.y) break; } }
  return out;
}

export const onHill = (land, x, y) => land.hills.some((s) => inside(s, x, y));
export const inWood = (land, x, y) => land.woods.some((s) => inside(s, x, y));
export const onBridge = (b, x, y) => { const dx = x - b.x, dy = y - b.y; return Math.abs(dx * cos(b.a) + dy * sin(b.a)) < b.len / 2 && Math.abs(dy * cos(b.a) - dx * sin(b.a)) < b.w / 2; };
function near(p, q, x, y) {
  const dx = q[0] - p[0], dy = q[1] - p[1], k = Math.max(0, Math.min(1, ((x - p[0]) * dx + (y - p[1]) * dy) / (dx * dx + dy * dy)));
  return hypot(x - p[0] - dx * k, y - p[1] - dy * k);
}
export const inWater = (land, bridges, x, y) => land.courses.some((c) => c.some((p, i) => i && near(c[i - 1], p, x, y) < land.river)) && !bridges.some((b) => onBridge(b, x, y));
