// Hattın çevresi: binalar, lambalar, tabelalar, deniz. Yoldan ve tohumdan hesaplanır, herkeste aynıdır.
import { WALK, dice } from './road.js';
const { sin, cos, min, max, abs, floor, hypot, PI } = Math;

export const TONE = { // bölümün ışığı: lamba, neonlar, zemin
  sanayi: { lamp: '#ff9a3c', neon: ['#ff8a2b', '#ffd23c', '#ff5a3c'], land: '#17131c', road: '#201d2b', walk: '#38303f' },
  bulvar: { lamp: '#ffc27a', neon: ['#ff3d9a', '#2de2e6', '#b06bff', '#ffd23c', '#ff5a5a'], land: '#141125', road: '#1c1b30', walk: '#3a3358' },
  carsi: { lamp: '#ffb347', neon: ['#ffd23c', '#ff6a3d', '#7be36b', '#ff4f8b'], land: '#1b1320', road: '#251c2d', walk: '#473545' },
  istasyon: { lamp: '#c8f0c0', neon: ['#5ef0a8', '#ffd23c', '#39c6ff'], land: '#101820', road: '#1a202c', walk: '#303a48' },
  kopru: { lamp: '#9fd8ff', neon: ['#2de2e6', '#b06bff'], land: '#0b1c33', road: '#1a1e33', walk: '#38406a' },
  sahil: { lamp: '#ffd9a0', neon: ['#39c6ff', '#ff7a6b', '#ffd23c', '#ff5fb0'], land: '#13182a', road: '#1b2034', walk: '#3d4160' },
  iskele: { lamp: '#ffe2b0', neon: ['#ff5a5a', '#ffffff', '#ffd23c'], land: '#141728', road: '#1d2033', walk: '#41415c' },
  ara: { lamp: '#ffb347', neon: ['#ff6a3d', '#7be36b'], land: '#1b1320', road: '#2a2130', walk: '#3a2c3a' },
};
export const WORDS = {
  sanayi: ['OTO LASTİK', 'KAPORTA', 'EGZOZ', 'OTO YIKAMA', 'HURDACI', 'JANT', 'AKÜ', 'TORNACI', 'ÇAY OCAĞI', 'CAM FİLMİ'],
  bulvar: ['OTEL YILDIZ', 'DÜĞÜN SALONU', 'LOKANTA', 'ECZANE', 'KEBAP', 'SİNEMA', 'BİLARDO', 'KUAFÖR', 'ÇORBACI', 'DÖNER', 'PASTANE', '24 SAAT', 'KURUYEMİŞ', 'FOTOĞRAF', 'GAZİNO', 'OTOPARK'],
  carsi: ['MANAV', 'KASAP', 'TUHAFİYE', 'TERZİ', 'KUYUMCU', 'BAKKAL', 'FIRIN', 'BALIKÇI', 'AKTAR', 'ÇEYİZ', 'HAMAM', 'ZÜCCACİYE'],
  istasyon: ['GAR LOKANTASI', 'EMANET', 'BÜFE', 'OTEL GAR', 'DEPO', 'KARGO', 'SAATÇİ'],
  sahil: ['BALIK EKMEK', 'DONDURMA', 'ÇAY BAHÇESİ', 'PLAJ', 'OTEL MAVİ', 'MİDYE', 'LUNAPARK', 'LANGIRT', 'KUMPİR'],
  iskele: ['VAPUR', 'BİLET', 'SİMİT', 'BÜFE', 'DANIŞMA'],
  ara: ['PAZAR', 'TURŞUCU', 'KAHVE', 'BAHARAT'],
};
// [cephe, derinlik, en az ve en çok yükseklik]
export const LOTS = {
  sanayi: [[210, 170, 60, 84], [160, 150, 56, 76], [270, 190, 70, 92], [120, 130, 50, 70]],
  bulvar: [[180, 170, 130, 215], [140, 160, 120, 200], [230, 190, 120, 180], [110, 150, 140, 230], [300, 200, 110, 150]],
  carsi: [[110, 120, 74, 118], [90, 110, 70, 110], [140, 130, 80, 124], [170, 130, 66, 96]],
  istasyon: [[260, 180, 70, 100], [160, 150, 80, 130], [200, 160, 64, 96]],
  sahil: [[200, 160, 80, 160], [130, 130, 60, 110], [260, 170, 90, 170]],
  iskele: [[180, 140, 56, 80], [120, 120, 50, 70]],
  ara: [[90, 100, 60, 92], [120, 110, 58, 88], [150, 110, 60, 80]],
};
const WALLS = { sanayi: ['#4a3b45', '#3d3a4c', '#53424a'], bulvar: ['#3a2f5e', '#2d3566', '#4a2f5a', '#30305a'], carsi: ['#5a3a4a', '#4d3f55', '#62453f', '#3f4058'], istasyon: ['#2f4452', '#3b4a55', '#344056'], sahil: ['#38436e', '#4a4468', '#30507a'], iskele: ['#3d4266', '#4c4a68'], ara: ['#52384a', '#4a3a42'] };

export const corners = (b, pad = 0) => { const c = cos(b.a), s = sin(b.a), w = b.w / 2 + pad, d = b.d / 2 + pad; return [[-w, -d], [w, -d], [w, d], [-w, d]].map(([x, y]) => [b.x + x * c - y * s, b.y + x * s + y * c]); };
export const apart = (p, q, a) => { const c = cos(a), s = sin(a); for (const [ux, uy] of [[c, s], [-s, c]]) { const f = (l) => l.map(([x, y]) => x * ux + y * uy), m = f(p), n = f(q); if (max(...m) <= min(...n) || max(...n) <= min(...m)) return true; } return false; };
export function inside(poly, x, y) { let r = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [a, b] = poly[i], [c, d] = poly[j]; if (b > y !== d > y && x < ((c - a) * (y - b)) / (d - b) + a) r = !r; } return r; }

export class Grid { // yere göre arama
  constructor(size) { this.size = size; this.map = new Map(); }
  add(q, x = q.x, y = q.y) { const k = floor(x / this.size) * 4096 + floor(y / this.size); let l = this.map.get(k); if (!l) this.map.set(k, (l = [])); l.push(q); }
  around(x, y, r, out = []) { const { size: z } = this; for (let i = floor((x - r) / z); i <= floor((x + r) / z); i++) for (let j = floor((y - r) / z); j <= floor((y + r) / z); j++) { const l = this.map.get(i * 4096 + j); if (l) for (const q of l) out.push(q); } return out; }
}

export class City {
  constructor(road, seed = 7) {
    const rng = dice(seed); Object.assign(this, { road, blocks: [], lamps: [], strings: [], trees: [], posts: [], sea: [] });
    // Deniz: köprünün iki yanı, sahil yolunun solu
    const L = road.length, edge = []; for (let s = 27650; s <= L; s += 60) { const p = road.at(s); const q = road.at(s, -(p.half + WALK + (s > L - 1500 ? 60 : 96))); edge.push([q.x, q.y]); }
    const end = road.at(L, 0), last = edge.at(-1); this.quay = edge; // rıhtım çizgisi
    this.sea.push([...edge, [last[0] + cos(end.a) * 700, last[1] + sin(end.a) * 700], ...[[1200, -300], [1200, 2200]].map(([f, r]) => [end.x + cos(end.a) * f - sin(end.a) * r, end.y + sin(end.a) * f + cos(end.a) * r]), [30000, 6500], [30000, -9000], [edge[0][0], -9000]]);
    const [a, b] = [22980, 26900].map((s) => road.at(s)), off = (p, r) => [p.x - sin(p.a) * r, p.y + cos(p.a) * r]; this.strait = [off(a, -2600), off(b, -2600), off(b, 2600), off(a, 2600)]; this.sea.push(this.strait);
    this.near = new Grid(480);
    for (const st of road.strips) for (const row of [0, 1]) for (const side of [-1, 1]) this.line(st, side, row, rng);
    this.furnish(rng);
  }
  wet(x, y) { return this.sea.some((p) => inside(p, x, y)); }
  // Kavşak yolu ve raylar boş kalır
  clear(x, y, pad) { const { road } = this; for (const j of road.lights) { const dx = x - j.x, dy = y - j.y; if (abs(dx * cos(j.a) + dy * sin(j.a)) < 84 + pad && hypot(dx, dy) < 1500) return false; } const r = road.rail, dx = x - r.x, dy = y - r.y; return !(abs(dx * cos(r.a) + dy * sin(r.a)) < 74 + pad && hypot(dx, dy) < 1800); }

  line(st, side, row, rng) {
    const { road } = this, end = st.main ? road.length + 300 : st.to;
    for (let s = st.main ? 0 : st.from + 60; s < end;) {
      const i = st.main ? null : ((s - st.from) / (st.to - st.from)) * (st.pts.length - 1), p = st.main ? road.at(min(s, road.length)) : st.pts[floor(i)], zone = p.zone;
      if (zone === 'kopru' || (['sahil', 'iskele'].includes(zone) && side < 0)) { s += 200; continue; }
      const [w, d, lo, hi] = LOTS[zone][floor(rng() * LOTS[zone].length)], half = p.half + st.walk + 5 + (row ? 210 + rng() * 60 : rng() * 5), q = { w, d, h: lo + rng() * (hi - lo) + (row ? 26 : 0), a: p.a + (side > 0 ? 0 : PI), row, zone };
      let at = st.main ? road.at(min(road.length, s + w / 2)) : p; q.a = at.a + (side > 0 ? PI : 0); // cephe yola bakar
      q.x = at.x - sin(at.a) * side * (half + d / 2); q.y = at.y + cos(at.a) * side * (half + d / 2);
      if (this.fits(q)) { this.put(q, rng, zone); s += w + (rng() < 0.16 ? 50 + rng() * 60 : 5); } else s += 46;
    }
  }
  fits(q) {
    const { road } = this, c = corners(q), mid = c.map(([x, y], i) => [(x + c[(i + 1) % 4][0]) / 2, (y + c[(i + 1) % 4][1]) / 2]);
    for (const [x, y] of [...c, ...mid, [q.x, q.y]]) if (road.near(x, y).d < 3 || !this.clear(x, y, 4) || this.wet(x, y)) return false;
    return !this.near.around(q.x, q.y, 380).some((o) => abs(o.x - q.x) < 420 && abs(o.y - q.y) < 420 && !apart(corners(q, -1), corners(o, -1), q.a) && !apart(corners(q, -1), corners(o, -1), o.a));
  }
  put(q, rng, zone) {
    const t = TONE[zone], pick = (l) => l[floor(rng() * l.length)], shop = !q.row && rng() < (zone === 'istasyon' ? 0.5 : 0.8);
    Object.assign(q, { id: this.blocks.length, seed: floor(rng() * 1e9), wall: pick(WALLS[zone]), roof: floor(rng() * 4), lit: 0.22 + rng() * 0.3, sign: shop ? { text: pick(WORDS[zone]), color: pick(t.neon), up: q.h > 118 && rng() < 0.4 } : null, awning: shop && zone === 'carsi' ? floor(rng() * 4) : null });
    this.blocks.push(q); this.near.add(q);
  }

  furnish(rng) {
    const { road } = this, L = road.length;
    for (let s = 260, k = 0; s < L - 120; s += 290, k++) {
      const p = road.at(s), side = p.lanes > 2 ? 0 : k % 2 ? 1 : -1;
      if (road.lights.some((j) => abs(j.s - s) < 120) || abs(road.rail.s - s) < 80) continue;
      for (const z of side ? [side] : [-1, 1]) { const q = road.at(s, z * (p.half + 9)); this.lamps.push({ x: q.x, y: q.y, a: p.a - (z * PI) / 2, zone: p.zone, tall: p.zone === 'carsi' ? 78 : 118, dead: rng() < 0.05 }); }
    }
    for (const st of road.strips.slice(1)) for (let i = 8; i < st.pts.length - 4; i += 7) { const p = st.pts[i], z = i % 2 ? 1 : -1; this.lamps.push({ x: p.x - sin(p.a) * z * (p.half + 2), y: p.y + cos(p.a) * z * (p.half + 2), a: p.a - (z * PI) / 2, zone: 'ara', tall: 62 }); }
    // Çarşıda ve kestirmelerde karşıdan karşıya ampul dizileri
    const across = (p, half, h, n) => this.strings.push({ x: p.x, y: p.y, ax: p.x + sin(p.a) * half, ay: p.y - cos(p.a) * half, bx: p.x - sin(p.a) * half, by: p.y + cos(p.a) * half, h, n, tone: floor(rng() * 3) });
    for (let s = 12200; s < 16700; s += 165 + rng() * 40) { const p = road.at(s); across(p, p.half + WALK, 92, 11); }
    for (const st of road.strips.slice(1)) for (let i = 14; i < st.pts.length - 8; i += 6) across(st.pts[i], st.pts[i].half + 8, 78, 8);
    // Ağaçlar: bulvarda ve sahilde
    for (let s = 700; s < L - 900; s += 150 + rng() * 120) { const p = road.at(s); if (!['bulvar', 'sahil', 'istasyon', 'iskele'].includes(p.zone) || rng() < 0.3) continue; const z = rng() < 0.5 ? 1 : -1, q = road.at(s, z * (p.half + 31)); if (this.clear(q.x, q.y, 20) && !road.stops.some((o) => abs(o.s - s) < 210 && z > 0)) this.trees.push({ x: q.x, y: q.y, palm: p.zone === 'sahil' || p.zone === 'iskele', r: 20 + rng() * 9, turn: rng() * 6 }); }
    this.grid = new Grid(480); for (const [kind, l] of [['block', this.blocks], ['lamp', this.lamps], ['string', this.strings], ['tree', this.trees]]) for (const q of l) { q.is = kind; this.grid.add(q); }
  }
}
