// Savaş haritaları: dere, göl, tepeler, ormanlar, dağlar. Her harita ortasına göre simetriktir, iki tarafın şansı eşittir.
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

// look: haritanın kendi görünümü, tint: mevsimi ve renkleri (look-*.js), roads: patikalar (süs)
// ways: soldaki ordunun mühre giden yolları; bot komutan ve hazır ordular bunlara göre yürür
const chart = (m) => ({ courses: [], river: 0, lakes: [], hills: [], woods: [], bridges: [], cliffs: [], roads: [], sight: 0, tint: '', frozen: false, ...m, wet: !!(m.courses?.length || m.lakes?.length) });

export const ADA = chart({
  id: 'ada', name: 'Ada', look: 'minyatur', note: 'Ortada ada, iki köprü. Dereyi geçen yavaşlar.', sight: 0, cliffs: [],
  courses: COURSES, river: RIVER,
  hills: both([{ x: 520, y: 668, rx: 128, ry: 92 }]),
  woods: both([{ x: 560, y: 196, rx: 112, ry: 80 }, { x: 330, y: 830, rx: 96, ry: 52 }]),
  bridges: both([{ x: 628, y: 450, a: 0, len: 92, w: 52 }]),
  roads: [[210, 474], [360, 452], [480, 438], [582, 450], [674, 450], [730, 450]],
  ways: { center: [[584, 450], [800, 450]] },
});
// Dağların arasında üç yol. Gecedir: asker sight kadar uzağı görür, tepeden daha uzağı
const brook = [[640, -30], [628, 40], [604, 120], [578, 190], [562, 250]];
export const GECIT = chart({
  id: 'gecit', name: 'Geçit', look: 'masa', note: 'Üç dağ yolu, gece. Askerlerinin göremediği düşman çizilmez.', sight: 235,
  cliffs: both([{ x: 560, y: 300, rx: 105, ry: 78 }, { x: 600, y: 612, rx: 112, ry: 80 }]),
  courses: [brook, brook.map(([x, y]) => [W - x, H - y])], river: 24,
  hills: both([{ x: 800, y: 190, rx: 105, ry: 70 }]),
  woods: both([{ x: 400, y: 120, rx: 84, ry: 54 }, { x: 392, y: 800, rx: 74, ry: 46 }]),
  bridges: [],
  roads: [[210, 470], [360, 462], [470, 452], [600, 456], [730, 450]],
  ways: { center: [[584, 450], [800, 450]] },
});
// Mühür köprünün üstünde. Karşı kıyıya iki uçtaki dar köprülerden de geçilir
const strait = Array.from({ length: 33 }, (_, i) => { const y = -30 + i * 30; return [800 + 1.3 * bend(y), y]; });
export const BOGAZ = chart({
  id: 'bogaz', name: 'Boğaz', look: 'minyatur', note: 'Mühür büyük köprünün üstünde. Kuzeyde ve güneyde birer dar köprü var.', courses: [strait], river: 74,
  hills: both([{ x: 556, y: 292, rx: 104, ry: 70 }]),
  woods: both([{ x: 480, y: 786, rx: 100, ry: 54 }]),
  bridges: [{ x: 800, y: 450, a: 0, len: 238, w: 208 }, ...both([{ x: 800 + 1.3 * bend(126), y: 126, a: 0, len: 204, w: 56 }])],
  roads: [[210, 464], [360, 456], [520, 450], [682, 450]],
  ways: { center: [[655, 450], [800, 450]], north: [[660, 126], [900, 126], [985, 270], [935, 440], [830, 450]], south: [[690, 774], [930, 774], [985, 640], [935, 470], [830, 450]], raid: [[660, 126], [900, 126], [1180, 170], [1230, 420], [960, 445], [830, 450]] },
});
export const BOZKIR = chart({
  id: 'bozkir', name: 'Bozkır', look: 'minyatur', tint: 'guz', note: 'Dümdüz ova, saklanacak yer az. Atlının haritası.',
  hills: both([{ x: 586, y: 188, rx: 118, ry: 72 }]),
  woods: both([{ x: 500, y: 742, rx: 72, ry: 46 }, { x: 806, y: 84, rx: 78, ry: 40 }]),
  roads: [[210, 470], [360, 446], [520, 458], [700, 450]],
  ways: { center: [[600, 450], [800, 450]], north: [[586, 190], [740, 270], [800, 420]], south: [[590, 700], [750, 640], [800, 480]], raid: [[610, 70], [980, 150], [1130, 270], [1010, 440], [830, 450]] },
});
// Donmuş su yavaşlatmaz ama kaydırır: üstünde duran da dönen de geç durur
export const KARAKIS = chart({
  id: 'karakis', name: 'Karakış', look: 'minyatur', tint: 'kis', note: 'Mühür donmuş gölün ortasında. Buzda asker kayar, vuruşu zayıflar.', frozen: true,
  lakes: [{ x: 800, y: 450, rx: 262, ry: 178 }], river: 22,
  courses: ((c) => [c, c.map(([x, y]) => [W - x, H - y])])([[918, -30], [902, 50], [862, 130], [830, 210], [812, 292]]),
  hills: both([{ x: 612, y: 152, rx: 112, ry: 68 }]),
  woods: both([{ x: 448, y: 330, rx: 80, ry: 56 }, { x: 570, y: 776, rx: 112, ry: 58 }]),
  roads: [[210, 470], [360, 456], [530, 450]],
  ways: { center: [[570, 450], [800, 450]], north: [[620, 175], [770, 300], [800, 420]], south: [[570, 680], [740, 610], [800, 480]], raid: [[640, 50], [1000, 70], [1150, 250], [1080, 430], [830, 450]] },
});
// Dört burcun ortasında avlu, her yönde bir kapı
export const HISAR = chart({
  id: 'hisar', name: 'Hisar', look: 'masa', tint: 'kale', note: 'Mühür kalenin avlusunda. Dört kapısı var, surlar aşılmaz.',
  cliffs: both([{ x: 612, y: 286, rx: 108, ry: 78, wall: true }, { x: 612, y: 614, rx: 108, ry: 78, wall: true }]),
  hills: both([{ x: 812, y: 96, rx: 118, ry: 58 }]),
  woods: both([{ x: 470, y: 108, rx: 84, ry: 48 }, { x: 440, y: 800, rx: 78, ry: 46 }]),
  roads: [[210, 470], [360, 456], [520, 450], [700, 450]],
  ways: { center: [[600, 450], [800, 450]], north: [[620, 172], [800, 200], [800, 420]], south: [[620, 728], [800, 700], [800, 480]], raid: [[620, 160], [1000, 150], [1170, 270], [1150, 440], [990, 450], [830, 450]] },
});
export const KUMULLAR = chart({
  id: 'kumullar', name: 'Kumullar', look: 'masa', tint: 'col', note: 'Mühür kum tepesinin üstünde. Önce çıkan yukarıdan vurur.',
  hills: [{ x: 800, y: 450, rx: 216, ry: 150 }, ...both([{ x: 500, y: 214, rx: 128, ry: 78 }, { x: 556, y: 716, rx: 118, ry: 72 }])],
  cliffs: both([{ x: 806, y: 150, rx: 76, ry: 54 }]),
  roads: [[210, 470], [360, 452], [560, 450]],
  ways: { center: [[580, 450], [800, 450]], north: [[500, 220], [690, 320], [800, 420]], south: [[556, 706], [700, 590], [800, 480]], raid: [[600, 60], [1010, 62], [1160, 250], [1060, 430], [830, 450]] },
});
export const KARAORMAN = chart({
  id: 'karaorman', name: 'Karaorman', look: 'masa', tint: 'orman', note: 'Yolun iki yanı sık orman. İçine giren, dibine gelinmedikçe görünmez.',
  woods: both([{ x: 560, y: 206, rx: 168, ry: 104 }, { x: 452, y: 636, rx: 104, ry: 82 }, { x: 716, y: 776, rx: 132, ry: 60 }]),
  roads: [[210, 470], [360, 452], [520, 436], [700, 450]],
  ways: { center: [[600, 440], [800, 450]], north: [[560, 206], [730, 280], [800, 420]], south: [[470, 640], [660, 620], [790, 490]], raid: [[600, 60], [940, 120], [1200, 330], [1080, 450], [830, 450]] },
});
export const MAPS = Object.fromEntries([ADA, GECIT, BOGAZ, BOZKIR, KARAKIS, HISAR, KUMULLAR, KARAORMAN].map((m) => [m.id, m]));
export const FLAT = chart({}); // denge ölçümü için düz ova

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
export const inWater = (land, bridges, x, y) => land.wet && (land.lakes.some((s) => inside(s, x, y)) || land.courses.some((c) => c.some((p, i) => i && near(c[i - 1], p, x, y) < land.river))) && !bridges.some((b) => onBridge(b, x, y));
