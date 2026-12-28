// Pistin çevresindeki şantiye: hangi eşya nerede durur. Resimleri site-art.js'tedir.
import { WALK, dice } from '../../public/durak/road.js';
import { Grid } from '../../public/durak/city.js';
const { sin, cos, min, max, abs, floor, hypot, PI } = Math;

export const SUN = [0.5, 0.36]; // birim yüksekliğin yere düşen gölgesi
// tür: [cephe, derinlik, yükseklik]
export const KIT = {
  konteyner: [128, 56, 44], ikikat: [128, 56, 88], silo: [170, 92, 128], mikser: [150, 54, 48], agrega: [190, 96, 30], kamyon: [150, 56, 40], ekskavator: [170, 80, 60], toprak: [150, 104, 40], demir: [200, 52, 18], kalip: [110, 70, 36], iskele: [120, 60, 110],
  kunk: [150, 84, 52], tugla: [130, 60, 30], kereste: [170, 54, 26], makara: [120, 56, 46], tuvalet: [76, 34, 50], jenerator: [74, 44, 34], tabela: [150, 14, 92], bina: [250, 170, 128], silindir: [110, 62, 40],
};
const ZONE = {
  kapi: ['konteyner', 'ikikat', 'konteyner', 'tuvalet', 'jenerator', 'kamyon', 'konteyner', 'tabela'], beton: ['silo', 'mikser', 'agrega', 'agrega', 'jenerator', 'mikser', 'konteyner'],
  kazi: ['toprak', 'ekskavator', 'kamyon', 'toprak', 'silindir', 'toprak', 'tabela'], kopru: ['demir', 'kalip', 'iskele', 'demir', 'konteyner', 'silindir', 'kalip'], depo: ['kunk', 'tugla', 'kereste', 'makara', 'kunk', 'demir', 'tugla', 'konteyner'],
};
const FAR = { kapi: ['bina', 'bina', 'toprak'], beton: ['bina', 'agrega', 'toprak'], kazi: ['toprak', 'bina', 'toprak'], kopru: ['bina', 'demir', 'kunk'], depo: ['bina', 'kereste', 'toprak', 'kunk'] };
const SIGNS = ['ŞANTİYE ŞEFLİĞİ', 'YEMEKHANE', 'MALZEME', 'ÇAY OCAĞI', 'İSG', 'PROJE', 'ATÖLYE', 'BEKÇİ'], BOARDS = ['BİTİŞ: 90 GÜN', 'BARETSİZ GİRİLMEZ', 'BİTİŞ: 2019', 'VERDİĞİMİZ RAHATSIZLIKTAN', 'YAVAŞ', 'İŞ GÜVENLİĞİ HERKESE'];
export const corners = (b, pad = 0) => { const c = cos(b.a), s = sin(b.a), w = b.w / 2 + pad, d = b.d / 2 + pad; return [[-w, -d], [w, -d], [w, d], [-w, d]].map(([x, y]) => [b.x + x * c - y * s, b.y + x * s + y * c]); };
const apart = (p, q, a) => { const c = cos(a), s = sin(a); for (const [ux, uy] of [[c, s], [-s, c]]) { const f = (l) => l.map(([x, y]) => x * ux + y * uy), m = f(p), n = f(q); if (max(...m) <= min(...n) || max(...n) <= min(...m)) return true; } return false; };
const inside = (l, x, y) => { let k = false; for (let i = 0, j = l.length - 1; i < l.length; j = i++) if (l[i][1] > y !== l[j][1] > y && x < ((l[j][0] - l[i][0]) * (y - l[i][1])) / (l[j][1] - l[i][1]) + l[i][0]) k = !k; return k; };
const ring = (x, y, rx, ry, n, r, rough = 0.07) => Array.from({ length: n }, (_, i) => { const a = (i / n) * PI * 2, k = 1 - rough + r() * rough * 2, c = cos(a), s = sin(a), e = (abs(c) ** 3.2 + abs(s) ** 3.2) ** (-1 / 3.2); return [x + c * e * rx * k, y + s * e * ry * k]; });

export class Site {
  constructor(road, seed = 23) {
    const rng = dice(seed); Object.assign(this, { road, things: [], near: new Grid(480), grid: new Grid(480), signs: 0, boards: 0 });
    // Kazı çukuru: basamak basamak iner, dibinde su
    this.pit = { x: 870, y: -160, rings: [[196, 286], [160, 246], [120, 200]].map(([rx, ry]) => ring(870, -160, rx, ry, 22, rng)), water: ring(884, -66, 86, 78, 14, rng, 0.12) };
    // Bitmemiş viyadük ve iki kule vinç: yeri elle verilir
    this.put('viyaduk', { x: 1190, y: 800, a: 0, w: 960, d: 128, h: 96 }); this.put('ekskavator', { x: 796, y: -330, a: 0.5, w: 120, d: 80, h: 40, low: true }); this.put('kamyon', { x: 930, y: -262, a: -0.35, w: 140, d: 56, h: 40, low: true });
    this.cranes = [{ x: 30, y: 700, h: 250, jib: 330, t: 0, v: 0.1, tone: '#f2c230' }, { x: 1010, y: 200, h: 270, jib: 360, t: 2.4, v: -0.08, tone: '#e8663f' }]; for (const q of this.cranes) this.put('vinc', { x: q.x, y: q.y, a: 0, w: 74, d: 74, h: 30, crane: q });
    for (const row of [0, 1, 2]) for (const side of [-1, 1]) this.line(side, row, rng); this.trees(rng); for (const q of this.things) this.grid.add(q);
  }
  put(kind, o) { const q = { id: this.things.length, kind, seed: this.things.length * 37 + 5, row: 0, ...o }; this.things.push(q); this.near.add(q); return q; }
  line(side, row, rng) {
    const { road } = this, last = [];
    for (let s = row * 60; s < road.length;) {
      const zone = road.at(s).zone, pool = (row ? FAR : ZONE)[zone].filter((k) => !last.includes(k) || k === 'toprak'), kind = pool[floor(rng() * pool.length)], [w, d, h] = KIT[kind], at = road.at(s + w / 2), out = at.half + WALK + max(12 + rng() * 14, h * 0.62 - 34) + (row ? 110 + (row - 1) * 210 + rng() * 60 : 0); // yüksek olan yolu örtmesin
      const q = { w, d, h, a: at.a + (side > 0 ? PI : 0) + (h > 80 ? 0 : (rng() - 0.5) * 0.12), x: at.x - sin(at.a) * side * (out + d / 2), y: at.y + cos(at.a) * side * (out + d / 2), row, zone, k: rng() };
      const post = kind === 'tabela' && min(s + w / 2, road.length - (s + w / 2)) < 120; // başlangıç kapısının direği yazıyı bölmesin
      if (!post && this.fits(q)) { if (kind === 'konteyner' || kind === 'ikikat') q.text = SIGNS[this.signs++ % SIGNS.length]; if (kind === 'tabela') q.text = BOARDS[this.boards++ % BOARDS.length]; this.put(kind, q); last.unshift(kind); last.length = min(last.length, 2); s += w + 26 + rng() * (row ? 160 : 90); } else s += 44;
    }
  }
  fits(q) {
    const c = corners(q, 6), mid = c.map(([x, y], i) => [(x + c[(i + 1) % 4][0]) / 2, (y + c[(i + 1) % 4][1]) / 2]);
    for (const [x, y] of [...c, ...mid, [q.x, q.y]]) if (this.road.near(x, y).d < 8 || inside(this.pit.rings[0], x, y)) return false;
    return !this.near.around(q.x, q.y, 620).some((o) => hypot(o.x - q.x, o.y - q.y) < (o.w + q.w) / 2 + (o.d + q.d) / 2 && !apart(c, corners(o, 4), q.a) && !apart(c, corners(o, 4), o.a));
  }
  // Çitin dışı kırdır: ağaçlar orada başlar
  trees(rng) {
    const { x0, x1, y0, y1 } = this.road.box; for (let x = x0 - 760; x < x1 + 760; x += 100) for (let y = y0 - 700; y < y1 + 700; y += 100) { const q = { x: x + rng() * 80, y: y + rng() * 80, r: 20 + rng() * 9 }; if (rng() < 0.4 || this.road.near(q.x, q.y).d < 270 || this.near.around(q.x, q.y, 300).some((b) => { const c = cos(b.a), s = sin(b.a), dx = q.x - b.x, dy = q.y - b.y; return abs(dx * c + dy * s) < b.w / 2 + 40 && abs(dy * c - dx * s) < b.d / 2 + 46; })) continue; this.things.push({ ...q, id: this.things.length, kind: 'agac', a: 0, w: 40, d: 40, h: 46 }); }
  }
}
