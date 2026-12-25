// Bekleme Salonu'nun planı: ölçüler, engeller ve üstünde durulan yerler. Kurallar da çizim de buradan okur.
export const W = 2000, H = 1040, WALL = 170; // duvarın ön yüzü 0..WALL arasıdır
export const FLOOR = { x0: 30, y0: WALL, x1: 1970, y1: 1014 };
export const FRONT = 212; // tezgâhların ön kenarı

export const TEA = { x: 60, w: 330, pad: { x: 225, y: 268, r: 58 } };
export const DESKS = [0, 1, 2].map((i) => ({ x: 610 + i * 260, w: 260, pad: { x: 740 + i * 260, y: 268, r: 62 } }));
export const RANGE = { x: 1580, w: 360, mat: { x: 1600, y: 222, w: 320, h: 104 }, wires: [52, 104] };
export const RING = { x: 1000, y: 570, r: 200 };
export const BENCHES = [{ x: 118, y: 404, seats: 4 }, { x: 1594, y: 404, seats: 4 }];
export const SEAT = 72, BENCH_H = 52;
export const TICKET = { x: 505, y: 232, r: 32 };
export const COOLER = { x: 1488, y: 226, r: 28 };
export const PLANTS = [{ x: 66, y: 330, r: 30 }, { x: 1934, y: 360, r: 30 }, { x: 545, y: 805, r: 30 }, { x: 1455, y: 805, r: 30 }];
export const RUGS = [{ x: 66, y: 806, w: 350, h: 178, team: 0 }, { x: 1584, y: 806, w: 350, h: 178, team: 1 }];
export const TINS = Array.from({ length: 12 }, (_, i) => ({ x: (i < 6 ? 446 : 1314) + (i % 6) * 48, y: 962, r: 21 }));
export const MATS = ['klasik', 'pvp', 'ferman'].map((mode, i) => ({ mode, x: 706 + i * 199, y: 874, w: 190, h: 122 }));
export const BINS = [{ side: 0, x: 30, y: 640 }, { side: 1, x: 1970, y: 640 }]; // kovaların ağzı
export const BIN = { half: 84, depth: 74, rim: 12 };
export const DROP = { x: 1000, y: 818 }; // evrak topu buraya düşer

export const inside = (r, x, y, m = 0) => x > r.x + m && x < r.x + r.w - m && y > r.y + m && y < r.y + r.h - m;
export const near = (c, x, y, m = 0) => Math.hypot(c.x - x, c.y - y) < c.r + m;

const box = (x, y, w, h) => ({ x, y, w, h });
export const BOXES = [
  box(TEA.x, 0, TEA.w, FRONT), box(DESKS[0].x, 0, 780, FRONT), box(RANGE.x, 0, RANGE.w, FRONT),
  ...BENCHES.map((b) => box(b.x, b.y, b.seats * SEAT, BENCH_H)),
  ...BINS.flatMap((b) => [-1, 1].map((k) => box(b.side ? b.x - BIN.depth : b.x, b.y + k * (BIN.half + BIN.rim / 2) - BIN.rim / 2, BIN.depth, BIN.rim))),
];
export const POSTS = [TICKET, COOLER, ...PLANTS];

// Daireyi engellerin ve duvarların dışına iter; çarptığı yüzeyi hit(nx, ny, engel) ile bildirir
export function settle(b, r, hit) {
  const out = (nx, ny, d, what) => { b.x += nx * d; b.y += ny * d; hit?.(nx, ny, what); };
  for (const q of BOXES) {
    const px = Math.max(q.x, Math.min(q.x + q.w, b.x)), py = Math.max(q.y, Math.min(q.y + q.h, b.y)), dx = b.x - px, dy = b.y - py, d = Math.hypot(dx, dy);
    if (d >= r) continue;
    if (d > 0.001) out(dx / d, dy / d, r - d, q);
    else { // merkezi içeride: en yakın kenardan çıkar
      const [nx, ny, m] = [[-1, 0, b.x - q.x], [1, 0, q.x + q.w - b.x], [0, -1, b.y - q.y], [0, 1, q.y + q.h - b.y]].sort((a, c) => a[2] - c[2])[0];
      out(nx, ny, m + r, q);
    }
  }
  for (const c of POSTS) {
    const dx = b.x - c.x, dy = b.y - c.y, d = Math.hypot(dx, dy) || 0.01;
    if (d < r + c.r) out(dx / d, dy / d, r + c.r - d, c);
  }
  if (b.x < FLOOR.x0 + r) out(1, 0, FLOOR.x0 + r - b.x);
  if (b.x > FLOOR.x1 - r) out(-1, 0, b.x - FLOOR.x1 + r);
  if (b.y < FLOOR.y0 + r) out(0, 1, FLOOR.y0 + r - b.y);
  if (b.y > FLOOR.y1 - r) out(0, -1, b.y - FLOOR.y1 + r);
}

// --- botların yol bulması ------------------------------------------------------------

const CELL = 40, COLS = W / CELL, ROWS = H / CELL, BODY = 31;
const blocked = Uint8Array.from({ length: COLS * ROWS }, (_, i) => {
  const at = { x: (i % COLS + 0.5) * CELL, y: (Math.floor(i / COLS) + 0.5) * CELL }, from = { ...at };
  settle(at, BODY);
  return Math.hypot(at.x - from.x, at.y - from.y) > 14 ? 1 : 0;
});
const cell = (x, y) => Math.max(0, Math.min(ROWS - 1, Math.floor(y / CELL))) * COLS + Math.max(0, Math.min(COLS - 1, Math.floor(x / CELL)));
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
      if (x < 0 || y < 0 || x >= COLS || y >= ROWS || blocked[j] || (dx && dy && (blocked[r * COLS + x] || blocked[y * COLS + c])) || d >= far[j]) continue;
      far[j] = d;
      line.push(j);
    }
  }
  if (fields.size > 80) fields.delete(fields.keys().next().value);
  fields.set(goal, far);
  return far;
}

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
      const cx = (i % COLS + 0.5) * CELL, cy = (Math.floor(i / COLS) + 0.5) * CELL;
      if (!hop || clear(x, y, cx, cy)) best = i; else break;
    }
    gx = (best % COLS + 0.5) * CELL; gy = (Math.floor(best / COLS) + 0.5) * CELL;
  }
  const dx = gx - x, dy = gy - y, d = Math.hypot(dx, dy) || 1;
  return [dx / d, dy / d];
}
