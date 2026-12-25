// Savaş alanı: dere, ada, tepeler, ormanlar. Harita ortasına göre simetriktir, iki tarafın şansı eşittir.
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
export const COURSES = [[...up, [800 + bend(236) * 0.4, 236]], ring, [...up, [800 + bend(236) * 0.4, 236]].map(([x, y]) => [W - x, H - y])];

export const FIELD = {
  courses: COURSES, river: RIVER,
  hills: both([{ x: 520, y: 668, rx: 128, ry: 92 }]),
  woods: both([{ x: 560, y: 196, rx: 112, ry: 80 }, { x: 330, y: 830, rx: 96, ry: 52 }]),
  bridges: both([{ x: 628, y: 450, a: 0, len: 92, w: 52 }]),
};
export const FLAT = { courses: [], river: 0, hills: [], woods: [], bridges: [] }; // denge ölçümü için düz ova

const inside = (s, x, y) => ((x - s.x) / s.rx) ** 2 + ((y - s.y) / s.ry) ** 2 < 1;
export const onHill = (land, x, y) => land.hills.some((s) => inside(s, x, y));
export const inWood = (land, x, y) => land.woods.some((s) => inside(s, x, y));
export const onBridge = (b, x, y) => { const dx = x - b.x, dy = y - b.y; return Math.abs(dx * cos(b.a) + dy * sin(b.a)) < b.len / 2 && Math.abs(dy * cos(b.a) - dx * sin(b.a)) < b.w / 2; };
function near(p, q, x, y) {
  const dx = q[0] - p[0], dy = q[1] - p[1], k = Math.max(0, Math.min(1, ((x - p[0]) * dx + (y - p[1]) * dy) / (dx * dx + dy * dy)));
  return hypot(x - p[0] - dx * k, y - p[1] - dy * k);
}
export const inWater = (land, bridges, x, y) => land.courses.some((c) => c.some((p, i) => i && near(c[i - 1], p, x, y) < land.river)) && !bridges.some((b) => onBridge(b, x, y));
