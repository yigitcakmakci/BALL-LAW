// Terlik: düşen oyuncu, tribünde taşındığı yerden arenaya atar. Bandı atanın rengindedir, ineceği yere gölgesi düşer.
import { SLIPPER_TIME } from '../shared.js';

const { hypot, max, min, sin, PI } = Math, TAU = PI * 2;
const STAY = 0.14; // indikten sonra göründüğü süre
const calm = matchMedia('(prefers-reduced-motion: reduce)');
export const flat = ({ at }, t) => t - at >= SLIPPER_TIME; // yere indi mi
export const gone = ({ at }, t) => t - at >= SLIPPER_TIME + STAY;

const sole = (c, k) => { // üstten ayak biçimi: burnu geniş, beli dar
  c.beginPath(); c.moveTo(-26 * k, 0);
  c.bezierCurveTo(-26 * k, -13 * k, -8 * k, -9 * k, 2 * k, -10 * k); c.bezierCurveTo(12 * k, -15 * k, 30 * k, -14 * k, 30 * k, 0);
  c.bezierCurveTo(30 * k, 14 * k, 12 * k, 14 * k, 2 * k, 10 * k); c.bezierCurveTo(-8 * k, 9 * k, -26 * k, 13 * k, -26 * k, 0); c.fill();
};
function slipper(c, color) {
  c.fillStyle = '#4a3322'; sole(c, 1);
  c.fillStyle = '#d9b27c'; sole(c, 0.84);
  c.fillStyle = color; c.beginPath(); c.moveTo(3, -14); c.quadraticCurveTo(12, -19, 21, -15); c.quadraticCurveTo(25, 0, 21, 15); c.quadraticCurveTo(12, 19, 3, 14); c.quadraticCurveTo(8, 0, 3, -14); c.fill();
}

// q: { x, y, from: [x, y], at, turn }, t: turun saati
export function shade(c, { x, y, at }, t) {
  const u = min(1, (t - at) / SLIPPER_TIME);
  c.fillStyle = `rgba(28,36,48,${0.1 + 0.25 * u})`;
  c.beginPath(); c.ellipse(x, y + 6, 14 + 20 * u, 6 + 9 * u, 0, 0, TAU); c.fill();
}
export function throwing(c, q, t, color) {
  const { x, y, from: [fx, fy], at, turn } = q, u = min(1, max(0, (t - at) / SLIPPER_TIME)), up = sin(u * PI), down = t - at - SLIPPER_TIME;
  c.save();
  c.translate(fx + (x - fx) * u, fy + (y - fy) * u - up * (50 + hypot(x - fx, y - fy) * 0.16));
  if (down > 0) c.scale(1.22 - down, 0.8 + down);
  c.rotate(turn - (calm.matches ? 0 : (1 - u) * TAU * 2));
  c.scale(1 + up * 0.35, 1 + up * 0.35);
  slipper(c, color);
  c.restore();
}
