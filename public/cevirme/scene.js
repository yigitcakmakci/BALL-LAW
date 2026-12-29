// Semtin çevresi: evler, lambalar, ağaçlar, stat, garaj, lunapark. Sokaklardan ve sabit tohumdan hesaplanır, herkeste aynıdır.
import { dice } from '../durak/road.js';
import { Grid, LOTS, TONE, WORDS, apart, corners } from '../durak/city.js';
import { ISLE, PLAZA, SHORE, TALL, WALK, WIDE } from './map.js';
const { sin, cos, min, max, abs, floor, hypot, PI } = Math;

const MORE = { ara: ['BAKIRCI', 'YORGANCI', 'ÇAYCI', 'AKTAR', 'KÖFTECİ', 'SAHAF', 'NALBUR', 'KALAYCI'], sahil: ['WAFFLE', 'BALIKÇI'], istasyon: ['TOPTAN', 'ÇORBACI', 'OTOGAZ', 'BERBER', 'KAHVE'], carsi: ['BERBER', 'SİMİT', 'KASETÇİ', 'NOTER'] };
// Yapı girmeyen yerler: [x0, y0, x1, y1]
export const PITCH = [3560, 1706, 4120, 2064], YARD = [470, 2316, 1130, 2560], PARK = [2420, 1096, 3190, 1330];
const KEEP = [PITCH, YARD, PARK].map(([a, b, c, d]) => [a - 40, b - 40, c + 40, d + 40]);
export const zoneAt = (x, y) => (y > 2560 ? 'sahil' : y < 640 ? (x < 1800 ? 'istasyon' : 'bulvar') : x < 1200 && y > 1700 ? 'sanayi' : x > 3420 ? 'bulvar' : 'carsi');
const rise = (a) => { const k = max(0, min(1, (cos(a) + 0.5) / 0.9)); return 0.08 + 0.92 * k * k * (3 - 2 * k); }; // flat.js'in çizdiği yükseklik payı

export class Scene {
  constructor(town, seed = 11) {
    const rng = dice(seed); Object.assign(this, { town, blocks: [], lamps: [], strings: [], trees: [], folk: [], parked: [], near: new Grid(420) });
    for (const row of [0, 1]) for (const g of town.segs) for (const side of [-1, 1]) this.line(g, side, row, rng);
    this.furnish(rng);
  }
  open(x, y) { return !KEEP.some(([a, b, c, d]) => x > a && x < c && y > b && y < d) && y < SHORE - 60 && x > -190 && x < WIDE + 190 && y > -210; }
  line(g, side, row, rng) {
    const { town } = this, edge = g.st.half + g.st.walk + 5;
    for (let u = -30; u < g.len + 30;) {
      const p = town.on(g, u, side * (edge + 60)), zone = g.st.alley && !row ? 'ara' : zoneAt(p.x, p.y), [w, d, lo, hi] = LOTS[zone][floor(rng() * LOTS[zone].length)], deep = min(d, 150), wide = min(w, 210);
      const at = town.on(g, u + wide / 2, side * (edge + (row ? 176 + rng() * 40 : rng() * 5) + deep / 2)), a = g.a + (side > 0 ? PI : 0), tall = min(hi, 178), q = { w: wide, d: deep, h: min(lo, 90) + rng() * (tall - min(lo, 90)), a, row, zone, x: at.x, y: at.y };
      if (this.fits(q)) { this.put(q, rng); u += wide + (rng() < 0.14 ? 40 + rng() * 50 : 5); } else u += 34;
    }
  }
  // Yola taşmaz, başka eve değmez, damı arkasındaki sokağı örtmez
  fits(q) {
    const { town } = this, c = corners(q), mid = c.map(([x, y], i) => [(x + c[(i + 1) % 4][0]) / 2, (y + c[(i + 1) % 4][1]) / 2]), up = (24 + q.h * 0.58) * rise(q.a);
    for (const [x, y] of [...c, ...mid, [q.x, q.y]]) if (!this.open(x, y) || town.near(x, y).d < 3 || town.near(x, y - up).edge < 4) return false;
    return !this.near.around(q.x, q.y, 300).some((o) => !apart(corners(q, -1), corners(o, -1), q.a) && !apart(corners(q, -1), corners(o, -1), o.a));
  }
  put(q, rng) {
    const t = TONE[q.zone], used = (this.used ??= []), pick = (l) => { const free = l.filter((w) => !used.slice(-9).includes(w)), w = free.length ? free[floor(rng() * free.length)] : l.reduce((p, q) => (used.lastIndexOf(q) < used.lastIndexOf(p) ? q : p)); used.push(w); return w; }, shop = !q.row && rng() < 0.82, words = [...WORDS[q.zone], ...(MORE[q.zone] ?? [])].filter((w) => !['EMANET', 'VAPUR', 'GAR LOKANTASI', 'OTEL GAR'].includes(w));
    Object.assign(q, { id: this.blocks.length + 5000, seed: floor(rng() * 1e9), roof: floor(rng() * 4), lit: 0.22 + rng() * 0.3, sign: shop ? { text: pick(words), color: t.neon[floor(rng() * t.neon.length)], up: false } : null, awning: shop && ['carsi', 'ara'].includes(q.zone) ? floor(rng() * 4) : undefined }); this.blocks.push(q); this.near.add(q); // kimliği yarışınkilerle karışmasın
  }
  furnish(rng) {
    const { town } = this, busy = (x, y, r = 210) => town.stops.some((s) => hypot(s.x - x, s.y - y) < r), junction = (g, u) => town.segs.some((o) => { if (o.st === g.st) return false; const p = town.on(g, u), v = max(0, min(o.len, (p.x - o.x) * o.ux + (p.y - o.y) * o.uy)); return hypot(p.x - o.x - o.ux * v, p.y - o.y - o.uy * v) < o.st.half + 26; });
    for (const g of town.segs) for (let u = 110, k = 0; u < g.len - 60; u += 250, k++) {
      if (junction(g, u)) continue; const z = k % 2 ? 1 : -1, off = g.st.alley ? g.st.half + 1 : g.st.half + 8, p = town.on(g, u, z * off); if (hypot(p.x - ISLE.x, p.y - ISLE.y) < PLAZA) continue; const zone = g.st.alley ? 'ara' : zoneAt(p.x, p.y);
      this.lamps.push({ is: 'lamp', x: p.x, y: p.y, a: g.a - (z * PI) / 2, zone, tall: g.st.alley ? 62 : 104, dead: rng() < 0.04 });
    }
    for (let i = 0; i < 6; i++) { const a = (i / 6) * PI * 2 + 0.52; this.lamps.push({ is: 'lamp', x: ISLE.x + cos(a) * (PLAZA + 12), y: ISLE.y + sin(a) * (PLAZA + 12), a: a + PI, zone: 'carsi', tall: 104, dead: false }); }
    // Ara sokaklarda karşıdan karşıya ampuller
    for (const g of town.segs) if (g.st.alley) for (let u = 170; u < g.len - 130; u += 205 + rng() * 60) { const a = town.on(g, u, -(g.st.half + 6)), b = town.on(g, u, g.st.half + 6); if (hypot(a.x - ISLE.x, a.y - ISLE.y) < PLAZA + 40) continue; this.strings.push({ is: 'string', x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, ax: a.x, ay: a.y, bx: b.x, by: b.y, n: 8, tone: floor(rng() * 3) }); }
    // Ağaçlar: boş avlularda, parkta ve rıhtımda
    const free = (x, y) => town.near(x, y).d > 26 && town.near(x, y - 88).edge > 6 && !this.near.around(x, y, 200).some((b) => { const c = cos(b.a), s = sin(b.a), dx = x - b.x, dy = y - b.y, u = (24 + b.h * 0.58) * rise(b.a); return abs(dx * c + dy * s) < b.w / 2 + 30 && abs(dy * c - dx * s) < b.d / 2 + 26 || (abs(dx) < b.w / 2 + 20 && y > b.y - b.d / 2 - u && y < b.y); });
    const plant = (x, y) => { if (free(x, y) && !this.trees.some((t) => hypot(t.x - x, t.y - y) < 74)) this.trees.push({ is: 'tree', x, y, palm: y > 2620, r: rng(), far: true }); };
    for (let i = 0; i < 1500 && this.trees.length < 150; i++) { const x = rng() * WIDE, y = rng() * (SHORE - 60); if (this.open(x, y)) plant(x, y); }
    for (let i = 0; i < 40; i++) plant(PARK[0] + rng() * (PARK[2] - PARK[0]), PARK[1] + 40 + rng() * (PARK[3] - PARK[1] - 40));
    // Rıhtımın palmiyeleri: denize bakan kaldırımın dışında
    for (let x = 140; x < WIDE - 100; x += 210 + rng() * 60) if (abs(x - 1880) > 330 && abs(x - 3820) > 240) this.trees.push({ is: 'tree', x, y: 2820 + 84 + WALK + 26, palm: true, r: rng(), far: false });
    // Kaldırımdaki halk
    for (const g of town.segs) for (let u = 160 + rng() * 120; u < g.len - 120; u += 170 + rng() * 240) { const z = rng() < 0.5 ? 1 : -1, p = town.on(g, u, z * (g.st.half + (g.st.alley ? -2 : 20) + rng() * 8)); if (busy(p.x, p.y) || junction(g, u) || hypot(p.x - ISLE.x, p.y - ISLE.y) < PLAZA + 30) continue; this.folk.push({ x: p.x, y: p.y, skin: floor(rng() * 12), t: rng() * 9, k: rng() }); }
    for (let i = 0; i < 16; i++) { const a = rng() * PI * 2; this.folk.push({ x: ISLE.x + cos(a) * (PLAZA + 18), y: ISLE.y + sin(a) * (PLAZA + 18), skin: floor(rng() * 12), t: rng() * 9, k: rng() }); }
    // Garajda yatan dolmuşlar
    for (let i = 0; i < 6; i++) if (i !== 3) this.parked.push({ X: YARD[0] + 62 + i * 106, Y: YARD[1] + 138, A: PI / 2 + (rng() - 0.5) * 0.06, color: [4, 7, 1, 0, 9, 5][i] });
    this.grid = new Grid(420); for (const [kind, l] of [['block', this.blocks], ['lamp', this.lamps], ['string', this.strings], ['tree', this.trees]]) for (const q of l) { q.is = kind; this.grid.add(q); }
  }
}
void TALL;
