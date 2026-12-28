// Yola konan parçalar: nereye sığar, üstünden geçene ne yapar, ustası nereden geçer.
// u: parçanın ortasından yol boyunca uzaklık, v: yolun ortasından sağa uzaklık. Resimleri works-art.js'tedir.
import { TICK } from '../durak/bus.js';
import { TOP, TURBO } from './digger.js';
const { sin, cos, min, max, abs, hypot, sign, exp } = Math, clamp = (v, a, b) => max(a, min(b, v));

export const WORKS = {
  rampa: { name: 'Rampa', his: 'Rampası', your: 'Rampan', len: 130, hint: 'Uçurur. Düz inenin turbosu ateşlenir' },
  cukur: { name: 'Çukur', his: 'Çukuru', your: 'Çukurun', len: 124, hint: 'Düşen yavaşlar. Kalası var, moloz da örter' },
  yag: { name: 'Yağ', his: 'Yağı', your: 'Yağın', len: 260, hint: 'Direksiyon tutmaz. Düz çıkana turbo' },
  gise: { name: 'Gişe', his: 'Gişesi', your: 'Gişen', len: 150, hint: 'İki bariyer sırayla iner. Kıl payı geçene turbo' },
  kasis: { name: 'Kasis', his: 'Kasisleri', your: 'Kasislerin', len: 270, hint: 'Hızlı geçeni sarsar, kenarı boştur' },
  tabela: { name: 'Döner tabela', his: 'Tabelası', your: 'Tabelan', len: 200, hint: 'Durmadan döner, değdiğini savurur' },
  iskele: { name: 'İskele', his: 'İskelesi', your: 'İskelen', len: 170, hint: 'Ortası dar, kenarları kum' },
  bant: { name: 'Bant', his: 'Bandı', your: 'Bandın', len: 440, hint: 'Dar yanı ileri, geniş yanı geri akar' },
};
export const RAMP = { w: 54, h: 34 }, PIT = { w: 78, plank: 17 }, OIL = { w: 88 }, BOOTH = { T: 3.4, shut: 1.35, turn: 0.3, line: 12 }, BUMPS = { at: [-117, -39, 39, 117], gap: 64 }, SIGN = { r: 96, w: 2 }, FRAME = { w: 50 }, BELT = { v: 200, fast: 30, slow: 54 };
export const beltAt = (p, half) => ({ fast: p.side * (half - 34), slow: p.side * (half - 34 - BELT.fast - BELT.slow - 4) });

export const label = (p) => (p.owner.anon ? `Senin ${WORKS[p.kind].your}` : `${p.owner.name} ${WORKS[p.kind].his}`);

// Farenin gösterdiği yere sığdırır: yana kayma ve hangi yanda durduğu
export function fit(road, kind, s, off) {
  const half = road.at(s).half, side = off < 0 ? -1 : 1, room = { rampa: half - RAMP.w - 6, cukur: half - PIT.w + 4, yag: half - OIL.w + 10, tabela: max(0, half - SIGN.r - 8) }[kind] ?? 0;
  return { kind, s: road.mod(s), off: clamp(off, -room, room), side };
}
// Boş bırakılacak yerler: ızgara ve çizgi, dörtyol, öbür parçalar
export function refuse(road, works, { kind, s }) {
  const r = WORKS[kind].len / 2, d = road.gap(0, s); if (d > -560 - r && d < 240 + r) return 'Başlangıç boş kalmalı';
  if (road.cross.s.some((q) => abs(road.gap(q, s)) < 210 + r)) return 'Dörtyol boş kalmalı';
  if (works.some((q) => abs(road.gap(q.s, s)) < r + WORKS[q.kind].len / 2 + 46)) return 'Burada bir parça var'; return null;
}

// Parçanın sığacağı rastgele bir yer; rampayı viraja koymaz
export function spare(road, works, kind, rng) { for (let k = 0; k < 400; k++) { const q = fit(road, kind, rng() * road.length, (rng() - 0.5) * 240); if (!refuse(road, works, q) && (kind !== 'rampa' || !road.bend(q.s))) return q; } return null; }
// Yoldaki parça: numarası, resminin tohumu ve sahibi
export const built = (q, id, owner) => ({ ...q, id, seed: id * 7 + Math.floor(q.s), owner });

// Ustanın geçtiği çizgi; yoksa null
export function master(p, half) { return { rampa: p.off, cukur: p.off, kasis: -p.side * (half - 28), iskele: 0, bant: beltAt(p, half).fast }[p.kind] ?? null; }
// Parçaya hiç bulaşmadan geçilen yer
export function around(p, half) {
  const w = { rampa: RAMP.w + 28, cukur: PIT.w + 34, yag: OIL.w + 28, tabela: SIGN.r + 30, kasis: 0, bant: 0, gise: 0, iskele: 0 }[p.kind], out = (v) => clamp(v, -half - 12, half + 12);
  if (p.kind === 'kasis') return -p.side * (half - 28); if (p.kind === 'bant') return -p.side * (half - 28); if (p.kind === 'iskele') return p.side * (half - 20); if (p.kind === 'gise') return p.side * (half / 2 + 12);
  return out(p.off > 0 ? p.off - w : p.off + w);
}

// Parçanın yaklaşımına dizilen koniler; çarpan devirir
export const cones = (road, works) => works.flatMap((p) => { const half = road.at(p.s).half, L = WORKS[p.kind].len / 2; return [[-L - 96, -1, 6], [-L - 58, -1, 14], [-L - 96, 1, 6], [-L - 58, 1, 14], [L + 40, -1, 10], [L + 40, 1, 10]].map(([u, side, d]) => ({ ...road.at(p.s + u, side * (half - d)), kind: 'koni', r: 9, tone: 0 })); }).filter((q) => road.cross.s.every((s) => abs(road.gap(s, q.s)) > 190)).map((q, id) => ({ ...q, id }));

// Bariyer: yan (-1 sol, 1 sağ). shut kapalı mı, arm kolun inişi 0..1, soon kapanmasına ne kaldı, since açılalı ne oldu
export function gate(p, side, clock) {
  const { T, shut, turn } = BOOTH, k = (((clock + (side > 0 ? T / 2 : 0)) % T) + T) % T, broken = (p.broke?.[side] ?? -9) > clock;
  if (broken) return { shut: false, arm: 0, soon: 9, since: 9, broken };
  return { shut: k < shut, arm: k < shut ? min(1, k / 0.12) : max(0, 1 - (k - shut) / turn), soon: k < shut ? 0 : T - k, since: k < shut ? 0 : k - shut, broken };
}
export const turnOf = (p, clock) => clock * SIGN.w * p.side + p.s; // döner kolun dünyadaki açısı

// Duran ya da dönen demire çarpma. x, y: değilen nokta, r: yarıçapı, sx sy: demirin hızı
function knock(b, x, y, r, sx = 0, sy = 0, hard = 0.45) {
  const c = cos(b.a), s = sin(b.a); let hit = 0;
  for (const [at, q] of b.rings) {
    const dx = b.x + c * at - x, dy = b.y + s * at - y, d = hypot(dx, dy) || 0.01, deep = q + r - d; if (deep <= 0) continue;
    const nx = dx / d, ny = dy / d; b.x += nx * deep; b.y += ny * deep;
    const rx = c * at - nx * q, ry = s * at - ny * q, vn = (b.vx - b.w * ry - sx) * nx + (b.vy + b.w * rx - sy) * ny; if (vn >= 0) continue;
    const arm = rx * ny - ry * nx, j = (-(1 + hard) * vn) / (1 + (arm * arm) / b.spin); b.vx += j * nx; b.vy += j * ny; b.w = clamp(b.w + (arm * j) / b.spin, -7, 7); hit = max(hit, -vn); b.hx = x; b.hy = y;
  }
  return hit;
}
// Direğe önden vuran yana sıyrılır, orada kalmaz
function slip(race, b, k, h) { const a = race.road.at(b.s).a, q = (k || 1) * min(230, h); b.vx -= sin(a) * q; b.vy += cos(a) * q; race.thud(b, h); }
const slow = (b, k) => { b.vx *= k; b.vy *= k; };

// Bir araç, bir parça, bir adım. was: önceki adımdaki u
const ACT = {
  rampa(race, b, p, u, was, v) {
    const lip = 58, inside = abs(v - p.off) < RAMP.w + 8;
    if (!inside || u < -65 || (u > lip && b.up !== p) || was > lip) { if (b.up === p) { b.up = null; b.lift = 0; } return; }
    if (b.up !== p) { // önden girmeyene rampanın yanı duvardır
      if (was > -40 || b.f < 0) { const k = sign(v - p.off) || 1, q = race.road.at(b.s); slow(b, 0.97); if (u > -30) { b.x -= sin(q.a) * k * 4; b.y += cos(q.a) * k * 4; } return; }
      b.up = p;
    }
    b.lift = (RAMP.h * clamp(u + 65, 0, 123)) / 123;
    if (u >= lip) { b.up = null; b.lift = 0; if (b.f > 190) { b.fx.air = b.flight = clamp(0.35 + b.f / 900, 0.55, 1.2); b.from = RAMP.h; slow(b, 1.06); b.jump = p; if (b.done === null) p.caught = (p.caught ?? 0) + 1; race.note('ucus', b, p); } }
  },
  cukur(race, b, p, u, was, v) {
    if (p.cover > race.clock) { b.plank = null; return; }
    const d = abs(v - p.off); if (abs(u) > 52 || d > PIT.w + 6 || (b.free.get(p) ?? -9) > race.t) { b.plank = b.plank === p && abs(u) <= 52 ? p : null; return; }
    if (b.plank !== p && was < -52 && d < PIT.plank) { b.plank = p; return; } if (b.plank === p && d < PIT.plank + 9) { if (u > 30) { b.plank = null; b.free.set(p, race.t + 1.5); race.skill(b, p, 'Kalastan geçtin'); } return; }
    b.plank = null; b.free.set(p, race.t + 1.5); slow(b, d > PIT.w - 12 ? 0.72 : 0.42); if (d < PIT.w - 12) b.fx.flat = max(b.fx.flat, 0.9); b.w += (race.luck(b, p.id * 10) - 0.5) * 5; b.dip = race.t; race.caught(b, p, 'dustu');
  },
  yag(race, b, p, u, was, v) {
    if (b.greasy === p && u > 128) { b.greasy = null; if (abs(sin(b.a - b.ra)) < 0.2 && b.f > 400) race.skill(b, p, 'Yağdan düz çıktın'); } if (p.cover > race.clock) return;
    if ((u / 130) ** 2 + ((v - p.off) / (OIL.w + 8)) ** 2 > 1) return; b.fx.slick = max(b.fx.slick, 0.6); b.oiled = race.t; b.greasy = p;
    if ((b.free.get(p) ?? -9) < race.t) race.caught(b, p, 'kaydi'); b.free.set(p, race.t + 1.5);
  },
  gise(race, b, p, u, was, v) {
    const q = race.road.at(p.s); for (const k of [-36, 0, 36]) { const h = knock(b, q.x + cos(q.a) * k, q.y + sin(q.a) * k, 17); if (h > 60) slip(race, b, sign(v), h); }
    const front = u + 46, before = was + 46, { line } = BOOTH; if (before >= line || front < line || b.f < 0) return;
    const side = v < 0 ? -1 : 1, g = gate(p, side, race.clock);
    if (g.shut) { (p.broke ??= {})[side] = race.clock + 4.5; slow(b, 0.4); race.caught(b, p, 'gate'); } else if (g.soon < 0.4 || g.since < 0.32) race.skill(b, p, 'Kıl payı');
  },
  kasis(race, b, p, u, was, v, half) {
    const clear = v * -p.side > half - BUMPS.gap + 14;
    for (const k of BUMPS.at) if (was < k && u >= k) {
      if (clear || b.f < 260) continue; const fast = b.f > (TOP + TURBO) / 2; slow(b, 1 - 0.15 * min(1, b.f / TOP)); b.w += (race.luck(b, p.id * 10 + k) - 0.5) * 1.6; b.jolt = race.t; if ((b.free.get(p) ?? -9) < race.t) race.caught(b, p, 'sarsildi'); else race.note('kasis', b, p); b.free.set(p, race.t + 1);
      if (fast) { b.fx.air = b.flight = 0.36; b.from = 0; b.jump = null; } // gaza abanan sekerek geçer, arkadaki çukura da düşmez
    }
  },
  tabela(race, b, p, u, was, v) {
    const q = race.road.at(p.s, p.off), a = turnOf(p, race.clock), w = SIGN.w * p.side, c = cos(a), s = sin(a), stem = knock(b, q.x, q.y, 13); if (stem > 60) slip(race, b, sign(v - p.off), stem);
    if ((b.free.get(p) ?? -9) > race.t) return; const C = cos(b.a), S = sin(b.a); let near = 0, best = 1e9; // kolun araca en yakın yeri
    for (const [at] of b.rings) { const x = b.x + C * at - q.x, y = b.y + S * at - q.y, k = clamp(x * c + y * s, 0, SIGN.r), d = hypot(x - k * c, y - k * s); if (d < best) { best = d; near = k; } }
    const h = knock(b, q.x + near * c, q.y + near * s, 8, -s * near * w, c * near * w, 0.6);
    if (h > 40) { race.thud(b, h); race.caught(b, p, 'savruldu'); b.free.set(p, race.t + 1.4); } else if (was < 105 && u >= 105 && abs(v - p.off) < SIGN.r) race.skill(b, p, 'Tabeladan sıyrıldın');
  },
  iskele(race, b, p, u, was, v) {
    let h = 0; if (abs(abs(v) - FRAME.w) < 60) for (const side of [-1, 1]) for (let k = -72; k <= 72; k += 24) { const q = race.road.at(p.s + k, side * FRAME.w); h = max(h, knock(b, q.x, q.y, 6, 0, 0, 0.2)); }
    if (h > 50) { slip(race, b, sign(abs(v) - FRAME.w) * sign(v), h); if (h > 140 && (b.free.get(p) ?? -9) < race.t) race.caught(b, p, 'takildi'); b.free.set(p, race.t + 1); }
    if (abs(v) > FRAME.w + 14 && abs(u) < 74 && b.f > 210) { slow(b, exp(-1.9 * TICK)); b.sand = race.t; if ((b.free.get(p) ?? -9) < race.t) race.note('kum', b, p); b.free.set(p, race.t + 0.8); }
    if (was < 60 && u >= 60 && abs(v) < FRAME.w && (b.free.get(p) ?? -9) < race.t) race.skill(b, p, 'Aradan geçtin');
  },
  bant(race, b, p, u, was, v, half) {
    const { fast, slow: back } = beltAt(p, half), k = abs(u) > 220 ? 0 : abs(v - fast) < BELT.fast + 4 ? 1 : abs(v - back) < BELT.slow + 4 ? -1 : 0; b.belt = k; if (!k) return; const q = race.road.at(b.s);
    b.x += cos(q.a) * k * BELT.v * TICK; b.y += sin(q.a) * k * BELT.v * TICK; if (k < 0 && (b.free.get(p) ?? -9) < race.t) race.caught(b, p, 'bant'); if (k < 0) b.free.set(p, race.t + 1);
  },
};
export function pass(race, b, p, was) {
  const { road } = race, u = road.gap(p.s, b.s), r = WORKS[p.kind].len / 2 + 70; b.lately.set(p, u); if (abs(u) > r) { if (b.up === p) { b.up = null; b.lift = 0; } return; }
  if (b.fx.air > 0) { if (b.jump && b.jump !== p && was <= 0 && u > 0) race.note('ustunden', b, p); return; }
  ACT[p.kind](race, b, p, u, was ?? u, b.off, b.half);
}
