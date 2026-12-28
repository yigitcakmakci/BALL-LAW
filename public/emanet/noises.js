// Çantanın sesleri: saatin tik takı, kapma, fırlatma, yere düşme, son cızırtı ve patlama. Biçimi public/noir/noises.js ile aynıdır.
const { random, sin, exp, min, floor, tanh, PI } = Math, TAU = PI * 2, any = (a, b) => a + random() * (b - a);
// Eski masa saati: dişlinin vurması, zembereğin tınısı, tahta kasa
const tick = (d, q, f, wood) => { q.hiss(d, 1, 0.0025, ['bp', 3900 * f, 1.1]); q.ring(d, [[2450 * f, 0.7, 0.009], [4100 * f, 0.35, 0.005], [1180 * f, 0.5, 0.013]], 0.001); q.skin(d, wood, wood * 0.7, 0.008, 0.9, 0.022, 0.002); q.hiss(d, 0.5, 0.002, ['bp', 5200 * f, 1], 0.026); q.ring(d, [[3050 * f, 0.22, 0.007]], 0.027); };
const latch = (d, q, at, a, f = 1) => { q.hiss(d, a, 0.004, ['bp', 3000 * f, 0.9], at); q.ring(d, [[1650 * f, 0.5 * a, 0.014], [2900 * f, 0.3 * a, 0.008]], at); };
const leather = (d, q, at, a, len = 0.05) => { q.hiss(d, a, len, ['lp', 950, 0.7], at); q.skin(d, 150, 74, 0.014, 1.1 * a, 0.045, at); };

export const BAG_NOISES = {
  'em-tik': [0.14, (d, q) => tick(d, q, 1, 330), 2, 0.5],
  'em-tak': [0.14, (d, q) => tick(d, q, 0.74, 250), 2, 0.5],
  'em-al': [0.3, (d, q) => { leather(d, q, 0, 1); latch(d, q, 0.05, 0.7); latch(d, q, 0.1, 0.5, 1.15); }, 2, 0.4],
  'em-at': [0.42, (d, q) => { const b = q.biquad('bp', 820, 0.8); for (let i = 0; i < min(d.length, 0.34 * q.SR); i++) { const u = i / (0.34 * q.SR); d[i] += b(random() * 2 - 1) * sin(PI * u) ** 1.6 * 2.4; } leather(d, q, 0, 0.6, 0.03); latch(d, q, 0.03, 0.3); }, 2, 0.34],
  'em-dus': [0.34, (d, q) => { leather(d, q, 0, 1.2, 0.04); latch(d, q, 0.015, 0.6, 0.8); leather(d, q, 0.11, 0.45, 0.03); latch(d, q, 0.13, 0.3); }, 3, 0.42],
  // Son cızırtı: fitil yanar, zil boğulur
  'em-fitil': [0.75, (d, q) => { const h = q.biquad('hp', 2600), b = q.biquad('bp', 5200, 0.7); for (let i = 0; i < d.length; i++) { const t = i / q.SR, u = min(1, t / 0.7); d[i] = h(random() * 2 - 1) * (0.25 + 0.75 * u) * (random() < 0.35 + 0.4 * u ? 1 : 0.35) + b(random() * 2 - 1) * u * 0.8 + sin(TAU * (900 + 900 * u * u) * t) * 0.16 * u; } }, 1, 0.42],
  // Patlama: çatırtı, gövde, uzun gümbürtü ve savrulan kâğıtlar
  'em-infilak': [2.6, (d, q) => {
    q.hiss(d, 1.2, 0.012, ['hp', 1500, 0.7]); q.hiss(d, 1.5, 0.11, ['lp', 1700, 0.7]); q.skin(d, 150, 27, 0.06, 2.2, 0.34); q.skin(d, 74, 24, 0.12, 1.4, 0.5, 0.03); q.hiss(d, 0.9, 0.42, ['lp', 420, 0.7], 0.02);
    for (let i = 0; i < d.length; i++) d[i] = tanh(d[i] * 1.7);
    for (let k = 0; k < 34; k++) q.hiss(d, any(0.03, 0.1), any(0.004, 0.014), ['bp', any(1400, 3600), 1], any(0.35, 2.2));
    const n = floor(0.5 * q.SR); for (let i = 0; i < n; i++) d[d.length - 1 - i] *= 1 - exp(-i / (0.1 * q.SR));
  }, 1, 0.6],
};
