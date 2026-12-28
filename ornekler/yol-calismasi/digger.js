// Kepçenin sürüşü: ağır, çabuk hızlanır, belinden kırılarak döner. Tarayıcısız çalışır.
// Duvar ve araç çarpışması SON DURAK'ınkiyle aynıdır (durak/bus.js: wall, clash).
import { TICK, speedOf } from '../../public/durak/bus.js';
const { sin, cos, exp, min, max, abs, sign, atan2 } = Math;

export const TOP = 540, TURBO = 800, BURST = 0.95, BACK = 260; // hız, turbo hızı, turbonun süresi, geri vites
// rings: gövde boyunca çemberler [ileri, yarıçap]; sonuncusu kovadır
export const DIGGER = { len: 124, wide: 58, rings: [[-32, 25], [0, 25], [36, 27]], m: 2.4, spin: 1150 };
export const FX = ['slick', 'flat', 'ghost', 'air'];
export const rig = (x, y, a) => ({ ...DIGGER, x, y, a, vx: 0, vy: 0, w: 0, st: 0, f: 0, load: 0, boost: 0, fx: Object.fromEntries(FX.map((k) => [k, 0])) });

// inp: { gas, brake, steer: -1..1 }. Gaz ve fren birlikte: el freniyle savrulur
export function drive(b, inp, dt = TICK) {
  const { fx } = b, air = fx.air > 0, want = air ? 0 : inp.steer, rate = abs(want) < abs(b.st) || want * b.st < 0 ? 13 : 8.5;
  for (const k of FX) if (fx[k] > 0) fx[k] = max(0, fx[k] - dt); if (b.boost > 0) b.boost = max(0, b.boost - dt);
  b.st += max(-rate * dt, min(rate * dt, want - b.st));
  const v0 = speedOf(b), back = v0 < -5 && !inp.gas, slide = !air && inp.brake && inp.gas && abs(b.st) > 0.25 && v0 > 210, pace = max(inp.gas ? 0.36 : 0, min(1, abs(v0) / 100)) * (1 - 0.36 * min(1, max(0, v0) / TOP));
  // Direksiyon bırakılınca yola hizalanır; hızlıyken yoldan yana dönmek giderek zorlaşır
  const rel = b.ra === undefined ? 0 : atan2(sin(b.a - b.ra), cos(b.a - b.ra)), fast = min(1, max(0, v0 - 150) / 240), away = b.st * rel > 0 && !slide ? 1 - fast * min(1, max(0, abs(rel) - 0.5) / 0.5) : 1, aid = abs(rel) < 1.4 && !slide ? -rel * 2.6 * fast * max(0, 1 - abs(b.st) * 1.6) : 0;
  const turn = b.st * 3.35 * pace * away * (back ? -1 : 1) * (slide ? 1.4 : 1) + aid - (inp.gas && b.scrape && abs(rel) < 1.9 && b.off * rel > 0 ? rel * 5 : 0); // duvara sürten burun duvar boyunca kayar
  if (!air) b.w += (turn - b.w) * min(1, 14 * dt); b.a += b.w * dt;
  const c = cos(b.a), s = sin(b.a); let f = b.vx * c + b.vy * s, l = b.vy * c - b.vx * s;
  if (!air) {
    const boost = b.boost > 0, top = (boost ? TURBO : TOP * (b.pace ?? 1)) * (b.load ? 0.95 : 1) * (fx.flat > 0 ? 0.6 : 1) * (b.walk ? 0.84 : 1);
    if (inp.gas && (!inp.brake || slide)) f += f < top ? (boost ? 1700 : 650) * max(0.06, 1 - (max(0, f) / top) ** 2) * (slide ? 0.55 : 1) * dt : -(f - top) * 2 * dt;
    else if (inp.brake) f = f > 8 ? max(0, f - 940 * dt) : max(-BACK, f - 560 * dt); else f -= f * 0.7 * dt + sign(f) * min(abs(f), 34 * dt);
    const was = l; l *= exp(-(fx.slick > 0 ? 0.8 : slide ? 2.4 : b.walk ? 6.5 : b.zone === 'kazi' ? 6 : 9.5) * dt); // toprakta biraz kayar
    if (f > 0) f += (abs(was) - abs(l)) * 0.3; if (fx.flat > 0) l += sin((b.flap = (b.flap ?? 0) + dt * 22)) * 14;
  }
  b.vx = f * c - l * s; b.vy = f * s + l * c; b.x += b.vx * dt; b.y += b.vy * dt; b.slip = abs(l); b.f = f; b.slide = slide;
}
