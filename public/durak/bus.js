// Dolmuşun sürüşü. Sunucu ve tarayıcı aynı kodu çalıştırır, oyuncu kendi direksiyonunu ping beklemeden görür.
const { sin, cos, exp, min, max, abs, sign, hypot, atan2 } = Math;

export const TICK = 1 / 60, SEATS = 6, TOP = 640, FAST = 900, BOOST = 1.25, TANK = 3, BACK = 260;
// rings: aracın boyunca dizili çemberler [ileri, yarıçap]; m: ağırlık, spin: dönmeye direnci
export const SHAPES = {
  dolmus: { len: 92, wide: 44, rings: [[-27, 22], [0, 22], [27, 22]], m: 1.5, spin: 900 },
  sedan: { len: 76, wide: 36, rings: [[-20, 18], [0, 18], [20, 18]], m: 1, spin: 640, v: 255 },
  taksi: { len: 76, wide: 36, rings: [[-20, 18], [0, 18], [20, 18]], m: 1, spin: 640, v: 290 },
  kamyonet: { len: 104, wide: 42, rings: [[-31, 21], [0, 21], [31, 21]], m: 1.8, spin: 1100, v: 225 },
  otobus: { len: 176, wide: 50, rings: [[-63, 25], [-31, 25], [0, 25], [31, 25], [63, 25]], m: 3.4, spin: 2900, v: 205 },
};
export const EFFECTS = ['slick', 'flip', 'dark', 'flat', 'giant', 'ghost', 'loose', 'stuck', 'air', 'spin']; // süreli yasa etkileri

export const body = (kind, x, y, a) => ({ kind, x, y, a, vx: 0, vy: 0, w: 0, st: 0, ...SHAPES[kind] });
export const speedOf = (b) => b.vx * cos(b.a) + b.vy * sin(b.a);

// inp: { gas, brake, steer: -1..1 }. b.load yolcu sayısı, b.walk kaldırımda mı, b.draft öndekinin rüzgârında mı
export function drive(b, inp, dt = TICK) {
  const { fx } = b, spun = fx.spin > 0, out = spun || fx.air > 0, want = out ? 0 : (fx.flip > 0 ? -1 : 1) * inp.steer, rate = abs(want) < abs(b.st) || want * b.st < 0 ? 18 : 14;
  for (const k of EFFECTS) if (fx[k] > 0) fx[k] = max(0, fx[k] - dt);
  if (spun && !(fx.spin > 0) && b.ra !== undefined && cos(b.a - b.ra) < 0.8) fx.spin = dt; // savrulan dolmuş yola bakarken durur
  if (b.boost > 0) b.boost -= dt;
  b.st += max(-rate * dt, min(rate * dt, want - b.st));
  const v0 = speedOf(b), back = v0 < -5 && !inp.gas, drift = !out && inp.brake && inp.gas && abs(b.st) > 0.25 && v0 > 230, pace = max(inp.gas ? 0.4 : 0, min(1, abs(v0) / 90)) * (1 - 0.42 * min(1, max(0, v0) / TOP)); // gazdayken yerinde de döner; geri tepince direksiyon ters çalışmaz
  // Direksiyon bırakılınca yola hizalanır; hızlıyken yoldan yana dönmek giderek zorlaşır (kayarken serbest)
  const rel = b.ra === undefined ? 0 : atan2(sin(b.a - b.ra), cos(b.a - b.ra)), fast = min(1, max(0, v0 - 160) / 260), away = b.st * rel > 0 && !drift ? 1 - fast * min(1, max(0, abs(rel) - 0.5) / 0.5) : 1, aid = abs(rel) < 1.4 && !drift ? -rel * 2.6 * fast * max(0, 1 - abs(b.st) * 1.6) : 0;
  const turn = b.st * 3.6 * pace * away * (back ? -1 : 1) * (1 - 0.016 * b.load) * (drift ? 1.4 : 1) + aid - (inp.gas && b.scrape && abs(rel) < 1.9 && b.off * rel > 0 ? rel * 5 : 0); // duvara sürten burun duvar boyunca kayar
  b.w += ((spun ? 9.5 * (b.whirl ?? 1) : turn) - b.w) * min(1, (spun ? 20 : fx.air > 0 ? 0 : 20) * dt);
  b.a += b.w * dt;
  const c = cos(b.a), s = sin(b.a);
  let f = b.vx * c + b.vy * s, l = b.vy * c - b.vx * s;
  if (!(fx.air > 0)) {
    const boost = b.boost > 0, top = (boost ? FAST : TOP * (b.draft ? 1.07 : 1) * (b.pace ?? 1)) * (1 - 0.02 * b.load) * (fx.flat > 0 ? 0.62 : 1) * (b.walk ? 0.78 : 1) * (fx.giant > 0 ? 0.9 : 1);
    if (spun) f *= exp(-1.1 * dt);
    else if (inp.gas && (!inp.brake || drift)) f += f < top ? (boost ? 1500 : 560) * (1 - 0.035 * b.load) * max(0.06, 1 - (max(0, f) / top) ** 2) * (drift ? 0.55 : 1) * dt : -(f - top) * 1.7 * dt;
    else if (inp.brake) f = f > 8 ? max(0, f - (fx.loose > 0 ? 130 : 900) * dt) : max(-BACK, f - 520 * dt);
    else f -= f * 0.55 * dt + sign(f) * min(abs(f), 26 * dt);
    if (inp.gas && f > top) f -= (f - top) * 0.6 * dt;
    const grip = spun ? 1.1 : fx.slick > 0 ? 0.75 : drift ? 2.3 : b.walk ? 7 : 11, was = l;
    l *= exp(-grip * dt);
    if (f > 0 && !spun) f += (abs(was) - abs(l)) * 0.3; // kayarken hızın bir kısmı ileri döner
    if (fx.flat > 0) l += sin((b.flap = (b.flap ?? 0) + dt * 22)) * 14;
  }
  b.vx = f * c - l * s; b.vy = f * s + l * c;
  b.x += b.vx * dt; b.y += b.vy * dt;
  b.slip = abs(l); b.f = f; b.drift = drift;
}

const hub = { x: 0, y: 0, d: 0, nx: 0, ny: 0 };
// Duvar: her çemberin yola uzaklığına bakılır, giren kısım geri itilir. Dönüş: çarpmanın hızı
export function wall(b, road) {
  const c = cos(b.a), s = sin(b.a), big = b.fx?.giant > 0 ? 1.35 : 1; let hit = 0;
  for (const [at, r] of b.rings) {
    const x = b.x + c * at * big, y = b.y + s * at * big, q = road.near(x, y, hub), d = q.d + r * big;
    if (!(d > 0) || !q.st) continue;
    const k = min(d, 60); b.x += q.nx * k; b.y += q.ny * k;
    const rx = c * at - q.nx * r, ry = s * at - q.ny * r, vn = (b.vx - b.w * ry) * q.nx + (b.vy + b.w * rx) * q.ny;
    if (vn >= 0) continue;
    const arm = rx * q.ny - ry * q.nx, j = (-1.3 * vn) / (1 + (arm * arm) / b.spin);
    b.vx += j * q.nx; b.vy += j * q.ny; b.w += (arm * j) / b.spin; b.vx *= 0.992; b.vy *= 0.992;
    hit = max(hit, -vn); b.hx = x - q.nx * r; b.hy = y - q.ny * r;
  }
  return hit;
}

// İki aracın çarpışması. Dönüş: { v: çarpma hızı, x, y, nx, ny } ya da null. n: a'dan b'ye
export function clash(a, b) {
  const reach = (a.len + b.len) * 0.62; if (abs(a.x - b.x) > reach || abs(a.y - b.y) > reach) return null;
  const ca = cos(a.a), sa = sin(a.a), cb = cos(b.a), sb = sin(b.a), ga = a.fx?.giant > 0 ? 1.35 : 1, gb = b.fx?.giant > 0 ? 1.35 : 1; let deep = 0, px = 0, py = 0, nx = 0, ny = 0;
  for (const [i, ri] of a.rings) for (const [j, rj] of b.rings) {
    const ax = a.x + ca * i * ga, ay = a.y + sa * i * ga, dx = b.x + cb * j * gb - ax, dy = b.y + sb * j * gb - ay, d = hypot(dx, dy) || 0.01, over = ri * ga + rj * gb - d;
    if (over > deep) { deep = over; nx = dx / d; ny = dy / d; px = ax + nx * ri * ga; py = ay + ny * ri * ga; }
  }
  if (!deep) return null;
  const ma = a.m * (1 + 0.1 * (a.load ?? 0)) * (ga > 1 ? 3 : 1), mb = b.m * (1 + 0.1 * (b.load ?? 0)) * (gb > 1 ? 3 : 1), share = mb / (ma + mb);
  a.x -= nx * deep * share; a.y -= ny * deep * share; b.x += nx * deep * (1 - share); b.y += ny * deep * (1 - share);
  const ax = px - a.x, ay = py - a.y, bx = px - b.x, by = py - b.y;
  const v = (b.vx - b.w * by - a.vx + a.w * ay) * nx + (b.vy + b.w * bx - a.vy - a.w * ax) * ny, hit = { v: max(0, -v), x: px, y: py, nx, ny };
  if (v >= 0) return hit;
  const ka = ax * ny - ay * nx, kb = bx * ny - by * nx, j = (-1.4 * v) / (1 / ma + 1 / mb + (ka * ka) / (ma * a.spin) + (kb * kb) / (mb * b.spin));
  a.vx -= (j * nx) / ma; a.vy -= (j * ny) / ma; a.w -= (ka * j) / (ma * a.spin); b.vx += (j * nx) / mb; b.vy += (j * ny) / mb; b.w += (kb * j) / (mb * b.spin);
  return hit;
}
