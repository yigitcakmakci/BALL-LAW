// Topun yüzü: çarpışınca ezilir, sersemler, boşluğun kıyısında korkar. Arenadaki, düşen ve taşınan top aynı yüzü taşır.
import { margin } from '../shapes.js';

const { PI, abs, atan2, cos, hypot, max, min, sin } = Math, TAU = PI * 2, INK = '#1c2430';
const DENT = 0.3, DAZE = 0.55; // ezilmenin ve 'x' gözlerin süresi (sn)
const SCARED = 48; // kenarına boşluk bundan yakınsa korkmaya başlar
export const HARD = 600; // bundan sert çarpışma yüzde görünür

// Çarpışmanın izi. a: darbenin geldiği yön, hurt: yiyen o
export const dent = (at, a, power, hurt) => ({ at, a, hurt, k: 0.2 + 0.16 * min(1, max(0, power - HARD) / 800) });
// Şu anki ezilme: darbede en çok, sonra bir kez geri taşar. Eksiyse uzamıştır
export const squash = ({ at, k }, t) => { const u = (t - at) / DENT; return u < 0 || u >= 1 ? 0 : k * (1 - u) ** 1.6 * cos(u * PI * 1.7); };
export const dazed = (q, t) => q.hurt && t - q.at < DAZE;
export const healed = (q, t) => t - q.at >= DAZE;

// En yakın boşluk: [uzaklığı, yönü x, y]
export function brink(shape, x, y, R) {
  const m = (a, b) => margin(shape, x + a, y + b, R), gx = m(-2, 0) - m(2, 0), gy = m(0, -2) - m(0, 2), d = hypot(gx, gy) || 1;
  return [m(0, 0), gx / d, gy / d];
}
export const fear = (room, r) => max(0, min(1, (r + SCARED - room) / 30));

// look: bakılan yön, front: ekrana bakar, wide: gözlerin büyümesi (0-1), dizzy: 'x', spin: fırıl fırıl, rim: beyaz kâğıtta seçilsin diye çizgi
export function eyes(c, r, [lx, ly], { front = false, wide = 0, dizzy = false, spin = null, rim = false } = {}) {
  const e = r * (0.3 + 0.12 * wide), far = front ? 0 : e * 0.45;
  for (const side of [-1, 1]) {
    const cx = side * r * (0.36 + 0.06 * wide) + lx * r * 0.22, cy = -r * 0.12 + ly * r * 0.22, a = spin === null ? atan2(ly, lx) : spin * side;
    c.fillStyle = '#fff';
    c.beginPath(); c.arc(cx, cy, e, 0, TAU); c.fill();
    if (rim) { c.strokeStyle = INK; c.lineWidth = 1.5; c.stroke(); }
    if (dizzy) {
      const q = e * 0.58;
      c.strokeStyle = INK; c.lineWidth = r * 0.12;
      c.beginPath(); c.moveTo(cx - q, cy - q); c.lineTo(cx + q, cy + q); c.moveTo(cx + q, cy - q); c.lineTo(cx - q, cy + q); c.stroke();
      continue;
    }
    c.fillStyle = INK;
    c.beginPath(); c.arc(cx + cos(a) * far, cy + sin(a) * far, e * (0.5 - 0.16 * wide), 0, TAU); c.fill();
  }
}

// Tek ter damlası: boşluğun tersindeki şakaktan süzülür, biter, yenisi çıkar
export function sweat(c, r, t, side) {
  const u = (t / 0.9) % 1, s = r * 0.21 * min(1, u * 6, (1 - u) * 6), x = side * r * (0.72 + 0.3 * sin(u * 2.4)), y = r * (u * 1.1 - 0.8);
  c.fillStyle = '#5db7f2'; c.strokeStyle = '#fff'; c.lineWidth = 1.5;
  c.beginPath(); c.arc(x, y, s, -0.25 * PI, 1.25 * PI); c.lineTo(x, y - s * 2.1); c.closePath(); c.fill(); c.stroke();
}
