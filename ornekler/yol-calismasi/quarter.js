// Pistin çevresindeki mahalle: binalar, lambalar, ağaçlar. durak/city.js'in kapalı piste uyarlanmış küçüğü.
import { WALK, dice } from '../../public/durak/road.js';
import { Grid, TONE } from '../../public/durak/city.js';
const { sin, cos, min, max, abs, floor, hypot, PI } = Math;

const WORDS = {
  sanayi: ['HAFRİYAT', 'NALBUR', 'KAPORTA', 'OTO LASTİK', 'DEMİRCİ', 'EGZOZ', 'KUM ÇAKIL', 'ÇAY OCAĞI', 'TORNACI', 'İNŞAAT'],
  bulvar: ['LOKANTA', 'DÜĞÜN SALONU', 'ECZANE', 'KEBAP', 'ÇORBACI', '24 SAAT', 'KUAFÖR', 'OTOPARK', 'PASTANE'],
  carsi: ['MANAV', 'KASAP', 'BAKKAL', 'FIRIN', 'TERZİ', 'KAHVE', 'BALIKÇI', 'AKTAR'],
  istasyon: ['DEPO', 'KARGO', 'EMANET', 'HURDACI', 'BÜFE', 'TARTI'],
};
const LOTS = { // [cephe, derinlik, en az ve en çok yükseklik]
  sanayi: [[230, 160, 56, 84], [180, 150, 50, 70], [280, 170, 60, 88]], bulvar: [[200, 160, 80, 130], [160, 150, 80, 140], [250, 170, 70, 110]],
  carsi: [[130, 120, 60, 96], [150, 130, 60, 90], [110, 110, 60, 100]], istasyon: [[270, 170, 56, 80], [200, 150, 60, 90]],
};
const corners = (b, pad = 0) => { const c = cos(b.a), s = sin(b.a), w = b.w / 2 + pad, d = b.d / 2 + pad; return [[-w, -d], [w, -d], [w, d], [-w, d]].map(([x, y]) => [b.x + x * c - y * s, b.y + x * s + y * c]); };
const apart = (p, q, a) => { const c = cos(a), s = sin(a); for (const [ux, uy] of [[c, s], [-s, c]]) { const f = (l) => l.map(([x, y]) => x * ux + y * uy), m = f(p), n = f(q); if (max(...m) <= min(...n) || max(...n) <= min(...m)) return true; } return false; };

export class Quarter {
  constructor(road, seed = 11) {
    const rng = dice(seed); Object.assign(this, { road, blocks: [], lamps: [], strings: [], trees: [], sea: [], near: new Grid(480), grid: new Grid(480), bags: {} });
    for (const row of [0, 1]) for (const side of [-1, 1]) this.line(side, row, rng); this.furnish(rng);
    for (const [kind, l] of [['block', this.blocks], ['lamp', this.lamps], ['string', this.strings], ['tree', this.trees]]) for (const q of l) { q.is = kind; this.grid.add(q); }
  }
  line(side, row, rng) {
    const { road } = this;
    for (let s = 0; s < road.length;) {
      const zone = road.at(s).zone, [w, d, lo, hi] = LOTS[zone][floor(rng() * LOTS[zone].length)], at = road.at(s + w / 2), half = at.half + WALK + 5 + (row ? 176 + rng() * 40 : rng() * 5);
      const q = { w, d, h: lo + rng() * (hi - lo), a: at.a + (side > 0 ? PI : 0), row, zone, x: at.x - sin(at.a) * side * (half + d / 2), y: at.y + cos(at.a) * side * (half + d / 2) }; // cephe yola bakar
      const far = hypot(q.x - road.cross.x, q.y - road.cross.y); if (far < 620) q.h = min(q.h, 34); // dörtyolun köşesinde yüksek bina yolu örter
      if (this.fits(q)) { this.put(q, rng, zone); s += w + (rng() < 0.2 ? 40 + rng() * 50 : 5); } else s += 38;
    }
  }
  fits(q) {
    const c = corners(q), mid = c.map(([x, y], i) => [(x + c[(i + 1) % 4][0]) / 2, (y + c[(i + 1) % 4][1]) / 2]);
    for (const [x, y] of [...c, ...mid, [q.x, q.y]]) if (this.road.near(x, y).d < 3) return false;
    return !this.near.around(q.x, q.y, 380).some((o) => abs(o.x - q.x) < 420 && abs(o.y - q.y) < 420 && !apart(corners(q, -1), corners(o, -1), q.a) && !apart(corners(q, -1), corners(o, -1), o.a));
  }
  put(q, rng, zone) {
    const pick = (l) => l[floor(rng() * l.length)], shop = !q.row && rng() < 0.62, word = () => { const l = (this.bags[zone] ??= []); if (!l.length) l.push(...WORDS[zone]); return l.splice(floor(rng() * min(l.length, 6)), 1)[0]; }; // hepsi asılmadan aynı tabela dönmez
    Object.assign(q, { id: this.blocks.length, seed: floor(rng() * 1e9), roof: floor(rng() * 4), lit: 0.2 + rng() * 0.28, sign: shop ? { text: word(), color: pick(TONE[zone].neon) } : null, awning: shop && zone === 'carsi' ? floor(rng() * 4) : null }); this.blocks.push(q); this.near.add(q);
  }
  furnish(rng) {
    const { road } = this;
    for (let s = 150, k = 0; s < road.length - 60; s += 270, k++) { const p = road.at(s), z = k % 2 ? 1 : -1, q = road.at(s, z * (p.half + 9)); if (road.near(q.x, q.y).edge < 0) continue; this.lamps.push({ x: q.x, y: q.y, a: p.a - (z * PI) / 2, zone: p.zone, tall: p.zone === 'carsi' ? 78 : 118 }); }
    for (let s = 0; s < road.length; s += 170) { const p = road.at(s), half = p.half + WALK; if (p.zone === 'carsi') this.strings.push({ x: p.x, y: p.y, ax: p.x + sin(p.a) * half, ay: p.y - cos(p.a) * half, bx: p.x - sin(p.a) * half, by: p.y + cos(p.a) * half, n: 9, tone: 0 }); }
    // Boş kalan arsalar ağaçlık
    const { x0, x1, y0, y1 } = road.box; for (let x = x0 - 700; x < x1 + 700; x += 105) for (let y = y0 - 620; y < y1 + 620; y += 105) { const q = { x: x + rng() * 80, y: y + rng() * 80 }; if (rng() < 0.45 || road.near(q.x, q.y).d < 40) continue; if (this.near.around(q.x, q.y, 260).some((b) => { const c = cos(b.a), s = sin(b.a), dx = q.x - b.x, dy = q.y - b.y; return abs(dx * c + dy * s) < b.w / 2 + 34 && abs(dy * c - dx * s) < b.d / 2 + 40; })) continue; this.trees.push({ ...q, palm: false, r: 20 + rng() * 9 }); }
  }
}
