// Mahallenin planı: yerler, engeller, gizli geçitler. Kurallar da çizim de buradan okur.
// Mahzen ve kumar salonu mahallenin altında iki ayrı bölgedir: aynı koordinatlarda, aşağıda dururlar.
// WEST ve W: sol ve sağ kenar. Han sonradan batıya büyüdü, bu yüzden orada x eksidir.
export const WEST = -640, W = 4000, H = 2080, DEEP = 3400;
export const TOWN = { x: WEST, y: 0, w: W - WEST, h: H }, GROUND = { x0: WEST + 40, y0: 160, x1: 3960, y1: 2040 };
const box = (x, y, w, h, tag = '') => ({ x, y, w, h, tag }), post = (x, y, r, tag = '') => ({ x, y, r, tag });

// --- içine girilen binalar: girince çatısı kalkar. front: önden görünen duvarın boyu -------------
export const HAN = { id: 'han', x: -560, y: 200, w: 1760, h: 700, front: 118, door: { x: 600, w: 170 }, side: { y: 712, h: 150 } }; // side: sağ duvardaki kapı
export const MUHTAR = { id: 'muhtar', x: 1110, y: 1262, w: 470, h: 410, front: 104, door: { x: 1272, w: 150 } };
export const ROOMS = [HAN, MUHTAR];
const WALL = 26, FACE = 96; // yan duvarın kalınlığı, içeriden görünen arka duvarın boyu
export const floorOf = (b) => ({ x0: b.x + WALL, y0: b.y + FACE, x1: b.x + b.w - WALL, y1: b.y + b.h - WALL });
const shell = (b) => [
  box(b.x, b.y, b.w, FACE), box(b.x, b.y, WALL, b.h),
  ...(b.side ? [box(b.x + b.w - WALL, b.y, WALL, b.side.y - b.y), box(b.x + b.w - WALL, b.side.y + b.side.h, WALL, b.y + b.h - b.side.y - b.side.h)] : [box(b.x + b.w - WALL, b.y, WALL, b.h)]),
  box(b.x, b.y + b.h - WALL, b.door.x - b.x, WALL), box(b.door.x + b.door.w, b.y + b.h - WALL, b.x + b.w - b.door.x - b.door.w, WALL),
];

// --- han ----------------------------------------------------------------------------------------
export const STAGE = { x: 430, y: 296, w: 460, h: 104 };
export const FLOOR = { x: 400, y: 446, w: 500, h: 282 }; // oyun pisti
export const TIPS = post(962, 356, 24, 'kutu');
export const TOOLS = [['saz', 'Bağlama'], ['klarnet', 'Klarnet'], ['keman', 'Keman'], ['davul', 'Darbuka']].map(([id, name], i) => ({ id, name, x: 192 + i * 62, y: 334 }));
export const ARM = { x: 1000, y: 488, w: 92, h: 54, seats: [{ x: 962, y: 516 }, { x: 1130, y: 516 }] };
export const TABLES = [box(196, 478, 128, 62), box(196, 640, 128, 62), box(966, 632, 128, 56), box(-506, 506, 128, 62), box(-36, 484, 128, 62)];
export const HATCH = { x: 158, y: 776, w: 108, h: 84 }; // mahzene inen merdiven
const BARRELS = [post(470, 836, 30), post(836, 836, 30), post(-506, 842, 26, 'fıçı'), post(-442, 846, 26, 'fıçı'), post(900, 842, 26)];

// Hanın batı kanadı: tezgâh, şömine ve alt kattaki salona inen merdiven (önü açık, üç yanı korkuluk)
export const BAR = box(-520, 296, 240, 50, 'tezgâh'), HEARTH = box(-172, 290, 176, 40, 'şömine'), STAIRS = { x: -326, y: 596, w: 216, h: 118 };
const RAILS = [box(STAIRS.x - 8, STAIRS.y - 14, STAIRS.w + 16, 14), box(STAIRS.x - 12, STAIRS.y - 14, 12, STAIRS.h + 14), box(STAIRS.x + STAIRS.w, STAIRS.y - 14, 12, STAIRS.h + 14)];

// --- hanın altındaki kumar salonu. Masaların ayrıntısı ekranda açılır (felt.js, screens.js) ----------------
export const SALON = { id: 'salon', x: 2060, y: 2300, w: 1840, h: 1040, face: 130, top: 78 }; // face: arka duvarın boyu, top: duvar üstteki yazıların altında kalmasın diye bırakılan boşluk
const S = SALON, around = (x, y, list) => list.map(([dx, dy]) => ({ x: x + dx, y: y + dy }));
// Masanın düz kenarı kâğıt dağıtanın önündedir; oyuncular yarım ayın çevresinde oturur
export const CARD_TABLES = [2632, 2950].map((y) => ({ x: 2330, y, rx: 130, ry: 80, seats: around(2330, y, [[-106, 76], [-38, 108], [38, 108], [106, 76]]) }));
export const POKER = { x: 2980, y: 2720, rx: 196, ry: 92, seats: around(2980, 2720, [[-228, -14], [-168, 84], [-60, 124], [60, 124], [168, 84], [228, -14]]) };
export const ROULETTE = box(3430, 2612, 230, 104, 'rulet'), BARBUT = box(3420, 2880, 250, 104, 'barbut'), TRACK = box(2680, 3052, 600, 132, 'pist');
export const SLOTS = [0, 1, 2, 3].map((i) => ({ ...box(2116 + i * 122, 2416, 88, 66, 'makine'), at: { x: 2160 + i * 122, y: 2524 } }));
export const CASH = { ...box(2632, 2404, 200, 48, 'tezgâh'), at: { x: 2732, y: 2494 } }, KITE = box(3300, 2432, 520, 16, 'uçurtma'); // KITE: gökyüzü panosunun önündeki korkuluk
export const SOFAS = [box(2110, 3196, 250, 56, 'kanepe'), box(3600, 3196, 250, 56, 'kanepe')], PALMS = [[2122, 2836], [3838, 2836], [2580, 3256], [3380, 3256], [2126, 2560], [3834, 2560]].map(([x, y]) => post(x, y, 20, 'palmiye'));

// --- garaj ve yanındaki ağaçlık -------------------------------------------------------------------
export const GARAGE = { x: -590, y: 1216, w: 440, h: 118 }, PARKED = [box(-548, 1450, 356, 84, 'dolmuş')], TYRES = post(-180, 1646, 30, 'lastik');
export const PARK = { x: -116, y: 1236, w: 206, h: 430 }, LINE = [post(-104, 1500, 9, 'direk'), post(78, 1500, 9, 'direk')];

// --- meydan, çay bahçesi, boyacı, saha, bostan ------------------------------------------------------
export const TOWER = box(1838, 318, 124, 74, 'kule'), FOUNTAIN = post(1900, 690, 104, 'havuz'), BOARD = box(1330, 286, 270, 26, 'pano'), CART = box(2230, 330, 150, 62, 'simit');
export const SEATS = [box(1556, 566, 140, 40), box(2104, 566, 140, 40), box(1346, 870, 140, 40), box(2314, 870, 140, 40)];
export const KIOSK = { x: 3040, y: 150, w: 380, h: 126 }, TEA = post(3230, 342, 64);
export const PLANE = post(3580, 566, 64, 'çınar');
export const TEA_TABLES = [[2790, 390], [2790, 660], [3060, 560], [3060, 770], [3340, 760], [3740, 300], [3740, 800]].map(([x, y]) => box(x, y, 104, 64, 'masa'));
export const PAINTER = { x: 140, y: 1216, w: 860, h: 118 };
export const CANS = Array.from({ length: 12 }, (_, i) => ({ x: 220 + (i % 6) * 140, y: i < 6 ? 1444 : 1574, r: 42 }));
export const PITCH = { x: 1720, y: 1340, w: 1080, h: 540 }, GOAL = 96, BALL_R = 33;
export const STAND = box(1960, 1926, 600, 44);
export const WELL = post(3420, 1660, 54, 'kuyu'), SHED = box(3620, 1262, 240, 130), SCARE = post(3140, 1470, 16);
export const HOUSES = [[120, 1740, 400, 270], [630, 1740, 380, 270], [1110, 1790, 470, 220], [-590, 1750, 380, 260], [-170, 1760, 250, 250]].map(([x, y, w, h]) => box(x, y, w, h, 'ev'));
export const TREES = [[1400, 520], [2420, 520], [1292, 940], [2540, 940], [2560, 260], [3040, 1890], [3800, 1880], [1640, 1960], [2860, 1960], [3800, 640], [-70, 1330], [50, 1610]].map(([x, y]) => post(x, y, 26, 'ağaç'));
export const BEDS = [[2990, 1560, 220, 90], [2990, 1690, 220, 90], [3560, 1560, 260, 80], [3560, 1690, 260, 80], [3200, 1860, 300, 80]];
export const ROAD = { y: 1000, h: 176 }, LAMPS = [[1290, 430], [1448, 962], [2352, 962], [2520, 430], [2700, 960], [3320, 960], [3850, 960], [960, 960], [300, 960], [1070, 1300], [1660, 1290], [2860, 1290], [1050, 1712], [3500, 1300], [-470, 960], [-90, 960], [-134, 1300]].map(([x, y]) => post(x, y, 9, 'lamba'));
// Oyun gecesinde oyunların seçildiği halkalar, soldan sağa. Hepsi havuzun ortasına eşit uzaklıktadır
export const STANDS = [[1480, 718], [1620, 1005], [2180, 1005], [2320, 718]].map(([x, y]) => ({ x, y, r: 120 }));
export const standAt = (x, y) => STANDS.findIndex((q) => near(q, x, y));
const FENCE = [box(2650, 170, 14, 270), box(2650, 650, 14, 290), box(2650, 926, 420, 14), box(3380, 926, 560, 14), box(2920, 1240, 14, 250), box(2920, 1690, 14, 330), box(2920, 1240, 360, 14), box(3470, 1240, 480, 14)];

// --- mahzen: dolambaçlı koridorlar, hep aynı ---------------------------------------------------------
const CELL = 164, NX = 11, NY = 6;
export const CELLAR = { x: 60, y: 2300, w: NX * CELL, h: NY * CELL + 60 }, VAULT = { x: 60, y: 2360 };
export const cellAt = (c, r) => ({ x: VAULT.x + (c + 0.5) * CELL, y: VAULT.y + (r + 0.5) * CELL });
export const MAZE = (() => {
  let seed = 61;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const open = new Set(), seen = new Set(['0,0']), path = [[0, 0]], key = (a, b) => [a, b].map(String).sort().join('|');
  while (path.length) {
    const [c, r] = path.at(-1), next = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([x, y]) => [c + x, r + y]).filter(([x, y]) => x >= 0 && y >= 0 && x < NX && y < NY && !seen.has(`${x},${y}`));
    if (!next.length) { path.pop(); continue; }
    const to = next[Math.floor(rnd() * next.length)];
    open.add(key([c, r], to)); seen.add(String(to)); path.push(to);
  }
  const walls = [], T = 38;
  for (let c = 0; c < NX; c++) for (let r = 0; r < NY; r++) for (const [dc, dr] of [[1, 0], [0, 1]]) {
    const x = c + dc, y = r + dr;
    if (x >= NX || y >= NY || open.has(key([c, r], [x, y])) || rnd() < 0.2) continue; // birkaç duvar eksik: çıkmaz sokaklar azalsın
    walls.push(dc ? box(VAULT.x + x * CELL - T / 2, VAULT.y + r * CELL - T / 2, T, CELL + T, 'taş') : box(VAULT.x + c * CELL - T / 2, VAULT.y + y * CELL - T / 2, CELL + T, T, 'taş'));
  }
  return walls;
})();
export const KEGS = [[3, 0], [6, 2], [8, 5], [2, 4], [9, 1]].map(([c, r]) => { const q = cellAt(c, r); return post(q.x + 46, q.y - 42, 24, 'fıçı'); });

// --- geçitler: girilen yer, çıkılan yer ----------------------------------------------------------------
// auto: üstüne basınca, öbürleri E ile. to: çıkılan yerin sırası. DOWN: salona inen merdiven, UP: çıkan
export const DOWN = 8, UP = 9;
export const DOORS = [
  { id: 'merdiven', x: HATCH.x + 54, y: HATCH.y + 40, r: 44, auto: true, to: 1, out: [98, 0] },
  { id: 'merdiven', ...cellAt(0, 0), r: 44, auto: true, to: 0, out: [96, -10] },
  { id: 'kuyu', text: 'Kuyuya in', x: WELL.x, y: WELL.y, r: 104, to: 3, out: [0, 62] },
  { id: 'ip', ...cellAt(NX - 1, NY - 1), r: 44, auto: true, to: 2, out: [0, -98] },
  { id: 'dolap', text: 'Dolabın arkasına geç', x: 1112, y: 330, r: 62, to: 5, out: [0, 50] },
  { id: 'kovuk', text: 'Kovuğa gir', x: PLANE.x, y: PLANE.y + 74, r: 70, to: 4, out: [0, 34] },
  { id: 'dosya', text: 'Dosya dolabına gir', x: 1178, y: 1392, r: 56, to: 7, out: [0, 42] },
  { id: 'kömürlük', text: 'Kömürlüğe gir', x: 3740, y: 1424, r: 62, to: 6, out: [0, 36] },
  { id: 'salon', x: STAIRS.x + STAIRS.w / 2, y: STAIRS.y + 46, r: 50, auto: true, to: UP, out: [0, 128] },
  { id: 'han', x: S.x + S.w / 2, y: S.y + S.face, r: 50, auto: true, to: DOWN, out: [0, 124] },
];

// --- kayıp mühürlerin saklanabileceği yerler -------------------------------------------------------------
export const HIDES = [
  [570, 1990], [1052, 1950], [1650, 1700], [90, 1690], [2600, 1990], [3900, 1500], [3700, 1960], [2960, 1330], [3910, 200], [2700, 880], [3890, 880], [2460, 200],
  [1260, 200], [1780, 230], [80, 940], [930, 780], [180, 590], [1500, 1600], [1230, 1600], [3330, 1980], [2320, 440], [-560, 1640], [-150, 1712], [-420, 770], [60, 360],
].map(([x, y]) => ({ x, y })).concat([[4, 5], [7, 0], [10, 2], [2, 2]].map(([c, r]) => cellAt(c, r)));

export const inside = (r, x, y, m = 0) => x > r.x + m && x < r.x + r.w - m && y > r.y + m && y < r.y + r.h - m;
export const near = (c, x, y, m = 0) => Math.hypot(c.x - x, c.y - y) < c.r + m;
export const roomAt = (x, y) => ROOMS.find((b) => x > b.x + 8 && x < b.x + b.w - 8 && y > b.y && y < b.y + b.h - 6) ?? null;
export const below = (y) => y > H + 60; // yer altında mı
export const zoneAt = (x, y) => (!below(y) ? TOWN : x > (CELLAR.x + CELLAR.w + SALON.x) / 2 ? SALON : CELLAR);

export const BOXES = [
  ...ROOMS.flatMap(shell), STAGE, box(ARM.x, ARM.y, ARM.w, ARM.h, 'masa'), ...TABLES, box(1062, 296, 100, 22, 'dolap'),
  box(1230, 1404, 210, 52), box(1136, 1358, 84, 14), box(1480, 1358, 62, 180),
  BAR, HEARTH, ...RAILS,
  ...CARD_TABLES.flatMap((q) => [box(q.x - 118, q.y, 236, 44, 'masa'), box(q.x - 74, q.y + 44, 148, 28, 'masa')]), box(POKER.x - 186, POKER.y - 44, 372, 88, 'masa'), box(POKER.x - 130, POKER.y - 86, 260, 172, 'masa'),
  ROULETTE, BARBUT, TRACK, ...SLOTS, CASH, KITE, ...SOFAS, box(GARAGE.x, GARAGE.y, GARAGE.w, GARAGE.h), ...PARKED,
  TOWER, BOARD, CART, ...SEATS, box(KIOSK.x, KIOSK.y, KIOSK.w, KIOSK.h), ...TEA_TABLES, box(PAINTER.x, PAINTER.y, PAINTER.w, PAINTER.h), STAND, SHED, ...HOUSES, ...FENCE, ...MAZE,
];
export const POSTS = [TIPS, ...PALMS, ...BARRELS, TYRES, ...LINE, FOUNTAIN, PLANE, WELL, SCARE, ...TREES, ...LAMPS, ...KEGS];
export { BARRELS, FENCE };

// Yakındaki engelleri hızlı bulmak için kaba ızgara
const BIG = 200, GX = Math.ceil((W - WEST) / BIG), shelf = (x, y) => Math.floor(y / BIG) * GX + Math.floor((x - WEST) / BIG), shelves = Array.from({ length: GX * Math.ceil(DEEP / BIG) }, () => [[], []]);
const file = (q, k, x0, y0, x1, y1) => { for (let x = Math.max(0, Math.floor((x0 - WEST - 80) / BIG)); x <= Math.min(GX - 1, Math.floor((x1 - WEST + 80) / BIG)); x++) for (let y = Math.max(0, Math.floor((y0 - 80) / BIG)); y <= Math.floor((y1 + 80) / BIG); y++) shelves[y * GX + x]?.[k].push(q); };
for (const q of BOXES) file(q, 0, q.x, q.y, q.x + q.w, q.y + q.h);
for (const c of POSTS) file(c, 1, c.x - c.r, c.y - c.r, c.x + c.r, c.y + c.r);

const BOUNDS = new Map([
  [TOWN, GROUND], [CELLAR, { x0: VAULT.x + 19, y0: VAULT.y + 19, x1: VAULT.x + NX * CELL - 19, y1: VAULT.y + NY * CELL - 19 }],
  [SALON, { x0: SALON.x + WALL, y0: SALON.y + SALON.face, x1: SALON.x + SALON.w - WALL, y1: SALON.y + SALON.h - WALL }],
]);
// Daireyi engellerin ve duvarların dışına iter; çarptığı yüzeyi hit(nx, ny, engel) ile bildirir. shut: o an kapalı olan binalar
export function settle(b, r, hit, shut = []) {
  const out = (nx, ny, d, what) => { b.x += nx * d; b.y += ny * d; hit?.(nx, ny, what); };
  const [boxes, posts] = shelves[shelf(b.x, b.y)] ?? [[], []];
  for (const q of shut.length ? [...shut, ...boxes] : boxes) {
    const px = Math.max(q.x, Math.min(q.x + q.w, b.x)), py = Math.max(q.y, Math.min(q.y + q.h, b.y)), dx = b.x - px, dy = b.y - py, d = Math.hypot(dx, dy);
    if (d >= r) continue;
    if (d > 0.001) out(dx / d, dy / d, r - d, q);
    else { // merkezi içeride: en yakın kenardan çıkar
      const [nx, ny, m] = [[-1, 0, b.x - q.x], [1, 0, q.x + q.w - b.x], [0, -1, b.y - q.y], [0, 1, q.y + q.h - b.y]].sort((a, c) => a[2] - c[2])[0];
      out(nx, ny, m + r, q);
    }
  }
  for (const c of posts) {
    const dx = b.x - c.x, dy = b.y - c.y, d = Math.hypot(dx, dy) || 0.01;
    if (d < r + c.r) out(dx / d, dy / d, r + c.r - d, c);
  }
  const g = BOUNDS.get(zoneAt(b.x, b.y));
  if (b.x < g.x0 + r) out(1, 0, g.x0 + r - b.x);
  if (b.x > g.x1 - r) out(-1, 0, b.x - g.x1 + r);
  if (b.y < g.y0 + r) out(0, 1, g.y0 + r - b.y);
  if (b.y > g.y1 - r) out(0, -1, b.y - g.y1 + r);
}

// --- botların yol bulması ----------------------------------------------------------------------------------
const STEP = 40, COLS = (W - WEST) / STEP, ROWS = DEEP / STEP, BODY = 30;
const blocked = Uint8Array.from({ length: COLS * ROWS }, (_, i) => {
  const at = { x: WEST + (i % COLS + 0.5) * STEP, y: (Math.floor(i / COLS) + 0.5) * STEP }, from = { ...at };
  settle(at, BODY); settle(at, BODY);
  return Math.hypot(at.x - from.x, at.y - from.y) > 14 ? 1 : 0;
});
const cell = (x, y) => Math.max(0, Math.min(ROWS - 1, Math.floor(y / STEP))) * COLS + Math.max(0, Math.min(COLS - 1, Math.floor((x - WEST) / STEP)));
const AROUND = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
const fields = new Map();

function field(goal) {
  if (fields.has(goal)) return fields.get(goal);
  const far = new Float32Array(COLS * ROWS).fill(Infinity), line = [goal];
  far[goal] = 0;
  for (let n = 0; n < line.length; n++) {
    const i = line[n], c = i % COLS, r = Math.floor(i / COLS);
    for (const [dx, dy] of AROUND) {
      const x = c + dx, y = r + dy, j = y * COLS + x, d = far[i] + (dx && dy ? 1.42 : 1);
      if (x < 0 || y < 0 || x >= COLS || y >= ROWS || blocked[j] || (dx && dy && (blocked[r * COLS + x] || blocked[y * COLS + c])) || d >= far[j] - 0.001) continue;
      far[j] = d;
      line.push(j);
    }
  }
  if (fields.size > 60) fields.delete(fields.keys().next().value);
  fields.set(goal, far);
  return far;
}
export const reaches = (x, y, tx, ty) => Number.isFinite(field(cell(tx, ty))[cell(x, y)]);

function clear(ax, ay, bx, by) {
  const n = Math.ceil(Math.hypot(bx - ax, by - ay) / 18);
  for (let i = 1; i < n; i++) if (blocked[cell(ax + ((bx - ax) * i) / n, ay + ((by - ay) * i) / n)]) return false;
  return true;
}

// (x, y) noktasından hedefe giden yolda şimdi yürünecek yön: [dx, dy], boyu 1
export function heading(x, y, tx, ty) {
  let gx = tx, gy = ty;
  if (!clear(x, y, tx, ty)) {
    const far = field(cell(tx, ty));
    let i = cell(x, y), best = i;
    for (let hop = 0; hop < 7; hop++) {
      const c = i % COLS, r = Math.floor(i / COLS);
      let next = i;
      for (const [dx, dy] of AROUND) { const j = (r + dy) * COLS + c + dx; if (c + dx >= 0 && c + dx < COLS && far[j] < far[next]) next = j; }
      if (next === i) break;
      i = next;
      const cx = WEST + (i % COLS + 0.5) * STEP, cy = (Math.floor(i / COLS) + 0.5) * STEP;
      if (!hop || clear(x, y, cx, cy)) best = i; else break;
    }
    gx = WEST + (best % COLS + 0.5) * STEP; gy = (Math.floor(best / COLS) + 0.5) * STEP;
  }
  const dx = gx - x, dy = gy - y, d = Math.hypot(dx, dy) || 1;
  return [dx / d, dy / d];
}
