// PvP haritaları ve üstlerindeki geometri. Çarpışma, görüş ve çizim hep buradan hesaplanır.
// Yalnızca üst yarı yazılır; alt yarı 180 derece döndürülerek tamamlanır, böylece iki takımın yolu eşittir.
// # duvar, . zemin, A birinci takımın doğduğu yer (ikincininki dönünce B olur)
export const CELL = 80;

const PLANS = {
  adliye: {
    name: 'Adliye',
    top: [
      '###########################',
      '#.......#.........#.......#',
      '#.......#.........#.......#',
      '#..###......###......###..#',
      '#....#......#........#....#',
      '#AA..#..##..#..##.........#',
      '#AA.....##.....##...##....#',
      '#AA.#........#......##..#.#',
      '#AA.#..##....#....##..#.BB#',
    ],
  },
  arsiv: {
    name: 'Arşiv',
    top: [
      '###########################',
      '#.........................#',
      '#.....##..####..####..##..#',
      '#AA...#................#..#',
      '#AA......##..###..##......#',
      '#AA...#..#.........#..#...#',
      '#AA...#..#..#####..#..#...#',
      '#.....................#...#',
      '#..##....###...###....##..#',
    ],
  },
  meydan: {
    name: 'Meydan',
    top: [
      '###########################',
      '#AAA....#.................#',
      '#AAA....#....###....##....#',
      '#AA..........#........#...#',
      '#....###..........##..#...#',
      '#....#.......##...........#',
      '###..#..#...........#..####',
      '#.......#....###....#.....#',
      '#..........#####..........#',
    ],
  },
  // Uzun koridorlar, ortada duran tren: uzaktan nişan
  metro: {
    name: 'Metro',
    top: [
      '###############################',
      '#.............................#',
      '#.............................#',
      '#..######.###########.######..#',
      '#.............................#',
      '#AA......#...........#....#...#',
      '#AA.#.........................#',
      '#AA.#..#######.#.#######..#.BB#',
    ],
  },
  // Dar odalar, tek kişilik kapılar: yakın dövüş
  matbaa: {
    name: 'Matbaa',
    top: [
      '#########################',
      '#AAA..#.....#.....#.....#',
      '#AAA......#....#..#..#..#',
      '#AAA..#.....#........#..#',
      '##.####.#####.###.###.###',
      '#.....#.....#.....#.....#',
      '#..#.....#.....#.....#..#',
      '#.....#.....#.....#.....#',
    ],
  },
  // Ortası açık rıhtım, kenarları konteyner: arkadan dolanma
  liman: {
    name: 'Liman',
    top: [
      '###########################',
      '#.........................#',
      '#.####..####...####..####.#',
      '#.......................#.#',
      '#AA..#..................#.#',
      '#AA..#....##.......##.....#',
      '#AA.....................#.#',
      '#AA..#..................#.#',
      '#....#......###......#....#',
    ],
  },
};

export const MAPS = Object.fromEntries(Object.entries(PLANS).map(([id, p]) => [id, p.name]));

const flip = (row) => [...row].reverse().map((c) => (c === 'A' ? 'B' : c === 'B' ? 'A' : c)).join('');
const cache = new Map();

export function loadMap(id) {
  if (cache.has(id)) return cache.get(id);
  const { name, top } = PLANS[id];
  const rows = [...top, ...top.slice(0, -1).reverse().map(flip)];
  const H = rows.length, W = rows[0].length;
  const map = { id, name, cols: W, rows: H, w: W * CELL, h: H * CELL, wall: new Uint8Array(W * H), spawns: [[], []] };
  rows.forEach((row, r) => [...row].forEach((ch, c) => {
    map.wall[r * W + c] = ch === '#' ? 1 : 0;
    if (ch === 'A' || ch === 'B') map.spawns[ch === 'A' ? 0 : 1].push(cellCenter(map, c, r));
  }));
  map.blocks = merge(map);
  map.corners = corners(map);
  cache.set(id, map);
  return map;
}

export const cellCenter = (map, c, r) => ({ x: (c + 0.5) * CELL - map.w / 2, y: (r + 0.5) * CELL - map.h / 2 });
export const cellOf = (map, x, y) => [Math.floor((x + map.w / 2) / CELL), Math.floor((y + map.h / 2) / CELL)];
export const isWall = (map, c, r) => c < 0 || r < 0 || c >= map.cols || r >= map.rows || map.wall[r * map.cols + c] === 1;
export const wallAt = (map, x, y) => isWall(map, ...cellOf(map, x, y));

// Bitişik duvar hücrelerini çizim için büyük dikdörtgenlerde toplar: { x, y, w, h, edge }
function merge(map) {
  const used = new Set(), out = [];
  for (let r = 0; r < map.rows; r++) {
    for (let c = 0; c < map.cols; c++) {
      if (!isWall(map, c, r) || used.has(r * map.cols + c)) continue;
      const free = (cc, rr) => isWall(map, cc, rr) && cc < map.cols && rr < map.rows && !used.has(rr * map.cols + cc);
      let w = 1, h = 1;
      while (free(c + w, r)) w++;
      const row = (rr) => Array.from({ length: w }, (_, i) => i).every((i) => free(c + i, rr));
      while (row(r + h)) h++;
      for (let i = 0; i < w; i++) for (let j = 0; j < h; j++) used.add((r + j) * map.cols + c + i);
      const edge = c === 0 || r === 0 || c + w === map.cols || r + h === map.rows;
      out.push({ x: c * CELL - map.w / 2, y: r * CELL - map.h / 2, w: w * CELL, h: h * CELL, edge });
    }
  }
  return out;
}

// Görüş çokgeni için duvar köşeleri: yalnızca zemine çıkıntı yapanlar gerekir
function corners(map) {
  const out = [];
  for (let r = 1; r < map.rows; r++) {
    for (let c = 1; c < map.cols; c++) {
      const n = isWall(map, c - 1, r - 1) + isWall(map, c, r - 1) + isWall(map, c - 1, r) + isWall(map, c, r);
      const diagonal = n === 2 && isWall(map, c - 1, r - 1) === isWall(map, c, r);
      if (n % 2 || diagonal) out.push([c * CELL - map.w / 2, r * CELL - map.h / 2]);
    }
  }
  return out;
}

// (x, y) noktasından birim (dx, dy) yönünde ilk duvara kadar olan yol, en çok max.
// ray.side: çarpılan yüz yatay eksene mi dik ('x'), düşeye mi ('y'), yoksa duvar yok mu (null)
export function ray(map, x, y, dx, dy, max) {
  let [c, r] = cellOf(map, x, y);
  ray.side = null;
  if (isWall(map, c, r)) return 0;
  const sx = dx > 0 ? 1 : -1, sy = dy > 0 ? 1 : -1;
  const left = c * CELL - map.w / 2, top = r * CELL - map.h / 2;
  const stepX = dx ? CELL / Math.abs(dx) : Infinity, stepY = dy ? CELL / Math.abs(dy) : Infinity;
  let tx = dx ? (dx > 0 ? left + CELL - x : x - left) / Math.abs(dx) : Infinity;
  let ty = dy ? (dy > 0 ? top + CELL - y : y - top) / Math.abs(dy) : Infinity;
  for (;;) {
    const across = tx < ty, t = across ? tx : ty;
    if (t >= max) return max;
    if (across) { c += sx; tx += stepX; } else { r += sy; ty += stepY; }
    if (isWall(map, c, r)) { ray.side = across ? 'x' : 'y'; return t; }
  }
}

export function clear(map, ax, ay, bx, by) {
  const d = Math.hypot(bx - ax, by - ay);
  return d < 1 || ray(map, ax, ay, (bx - ax) / d, (by - ay) / d, d) >= d;
}

// r yarıçaplı daireyi duvarların dışına iter. Değdiği yüzün yönünü (toplam) döndürür, değmediyse null.
export function pushOut(map, b, r) {
  let hit = null;
  for (let pass = 0; pass < 4; pass++) { // köşelerde birden çok yüze değilebilir
    const [c0, r0] = cellOf(map, b.x - r, b.y - r), [c1, r1] = cellOf(map, b.x + r, b.y + r);
    let deep = 0, px = 0, py = 0;
    for (let q = r0; q <= r1; q++) {
      for (let c = c0; c <= c1; c++) {
        if (!isWall(map, c, q)) continue;
        const left = c * CELL - map.w / 2, top = q * CELL - map.h / 2;
        const nx = Math.max(left, Math.min(b.x, left + CELL)), ny = Math.max(top, Math.min(b.y, top + CELL));
        let dx = b.x - nx, dy = b.y - ny, d = Math.hypot(dx, dy), depth = r - d;
        if (d < 1e-6) { // merkez duvarın içinde: en yakın açık yüze çıkar
          const ways = [[-1, 0, b.x - left, c - 1, q], [1, 0, left + CELL - b.x, c + 1, q], [0, -1, b.y - top, c, q - 1], [0, 1, top + CELL - b.y, c, q + 1]]
            .filter((w) => !isWall(map, w[3], w[4])).sort((m, n) => m[2] - n[2]);
          if (!ways.length) continue;
          [dx, dy] = ways[0]; d = 1; depth = ways[0][2] + r;
        }
        if (depth > deep + 1e-9) { deep = depth; px = dx / d; py = dy / d; }
      }
    }
    if (deep <= 0) break;
    b.x += px * deep; b.y += py * deep;
    hit = hit ? { x: hit.x + px, y: hit.y + py } : { x: px, y: py };
  }
  return hit;
}
