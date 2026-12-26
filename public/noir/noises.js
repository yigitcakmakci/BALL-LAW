// PvP'nin kısa sesleri: yol, şalter, daktilo, fotoğraf makinesi ve uzaktan gelenler. Biçimi cues.js ile aynıdır.
const { random, sin, tanh, min, max, floor, exp, PI } = Math, TAU = PI * 2, any = (a, b) => a + random() * (b - a);
const hump = (u) => sin(PI * min(1, max(0, u))) ** 1.5;
const slide = (d, { SR }, from, to, len, a, wave = sin) => { let ph = 0; for (let i = 0; i < min(d.length, len * SR); i++) { const u = i / (len * SR); ph += (TAU * (from + (to - from) * u)) / SR; d[i] += a * wave(ph) * hump(u); } };
const wind = (d, q, at, len, f, a, k = 0.8) => { const b = q.biquad('bp', f, k), s = floor(at * q.SR), n = min(d.length - s, floor(len * q.SR)); for (let i = 0; i < n; i++) d[s + i] += b(random() * 2 - 1) * a * hump(i / n); };
const veil = (d, q, f) => { const l = q.biquad('lp', f), m = q.biquad('lp', f); for (let i = 0; i < d.length; i++) d[i] = m(l(d[i])); }; // uzaklık
const echo = (d, q, gap, k) => { const s = floor(gap * q.SR); for (let i = s; i < d.length; i++) d[i] += d[i - s] * k; };

// Daktilonun bir tuşu: kol, kâğıda vuran harf, silindirin tınısı
const key = (d, q, at = 0, a = 1) => { q.hiss(d, a, 0.0035, ['bp', any(2300, 3400), 0.8], at); q.ring(d, [[any(1500, 1900), 0.5 * a, 0.01], [any(390, 470), 0.55 * a, 0.018], [any(3300, 4100), 0.2 * a, 0.006]], at + 0.002); q.skin(d, 230, 150, 0.01, 0.5 * a, 0.018, at + 0.003); };

export const NOISES = {
  // Yol
  pass: [0.42, (d, q) => { wind(d, q, 0, 0.4, 620, 1, 0.7); wind(d, q, 0.05, 0.25, 1700, 0.35); q.skin(d, 90, 62, 0.02, 0.5, 0.05, 0.16); }, 2, 0.3, true],
  brake: [1.5, (d, q) => { slide(d, q, 2350, 1980, 0.95, 0.35); slide(d, q, 2410, 2020, 0.95, 0.22); wind(d, q, 0, 0.9, 1900, 0.35, 2); wind(d, q, 0.95, 0.5, 3400, 0.9, 0.5); q.skin(d, 90, 46, 0.04, 0.9, 0.1, 0.98); }, 1, 0.2],
  door: [0.8, (d, q) => { wind(d, q, 0, 0.36, 760, 0.8, 0.8); for (let i = 0; i < 9; i++) q.ring(d, [[any(700, 1100), 0.14, 0.008]], 0.04 + i * 0.03); q.skin(d, 130, 58, 0.03, 1.4, 0.09, 0.36); q.ring(d, [[212, 0.5, 0.06], [390, 0.3, 0.04]], 0.36); q.hiss(d, 0.6, 0.02, ['lp', 1400], 0.36); }, 1, 0.4],

  // Tur başı: her lambanın şalteri, sonuncusunda bütün hat
  breaker: [0.7, (d, q) => { q.skin(d, 170, 74, 0.012, 1, 0.05); q.ring(d, [[520, 0.5, 0.02], [1310, 0.35, 0.014], [2870, 0.2, 0.008]]); q.hiss(d, 0.9, 0.006, ['bp', 2400, 0.8]); for (let i = floor(0.02 * q.SR); i < d.length; i++) { const t = i / q.SR; d[i] += tanh(sin(TAU * 100 * t) * 3) * 0.1 * exp(-t / 0.13); } echo(d, q, 0.09, 0.3); }, 2, 0.4],
  power: [1.5, (d, q) => { q.skin(d, 130, 44, 0.03, 1.2, 0.2); q.ring(d, [[410, 0.5, 0.03], [980, 0.35, 0.02], [2300, 0.2, 0.01]]); q.hiss(d, 0.9, 0.01, ['bp', 2000, 0.7]); for (let i = 0; i < d.length; i++) { const t = i / q.SR; d[i] += tanh(sin(TAU * 50 * t) * 2 + sin(TAU * 100 * t)) * 0.24 * min(1, t / 0.02) * exp(-t / 0.4); } echo(d, q, 0.12, 0.35); }, 1, 0.46],

  // Olay yeri ve kâğıt işleri
  shutter: [0.5, (d, q) => { for (const [at, a] of [[0, 1], [0.045, 0.8]]) { q.hiss(d, a, 0.004, ['bp', 3600, 0.9], at); q.ring(d, [[1900, 0.4 * a, 0.007], [980, 0.3 * a, 0.01]], at); } slide(d, q, 5200, 9200, 0.45, 0.09); q.hiss(d, 0.5, 0.03, ['hp', 4200], 0.002); }, 2, 0.3],
  key: [0.12, (d, q) => key(d, q), 5, 0.2],
  strike: [0.42, (d, q) => { for (let i = 0; i < 6; i++) key(d, q, i * 0.052, any(0.7, 1)); }, 2, 0.3],
  carriage: [0.75, (d, q) => { q.ring(d, [[2093, 0.7, 0.16], [4190, 0.3, 0.08], [6300, 0.12, 0.04]]); for (let i = 0; i < 15; i++) q.ring(d, [[1500 + i * 25, 0.2, 0.005]], 0.16 + i * 0.019); q.skin(d, 190, 110, 0.02, 0.7, 0.03, 0.46); q.hiss(d, 0.6, 0.01, ['lp', 2000], 0.46); }, 1, 0.13],
  folder: [0.75, (d, q) => { wind(d, q, 0, 0.34, 1500, 0.9, 0.6); for (let i = 0; i < 8; i++) q.hiss(d, any(0.2, 0.6), 0.003, ['bp', any(1500, 3200), 1], any(0, 0.32)); q.skin(d, 160, 74, 0.02, 1.2, 0.06, 0.36); q.hiss(d, 0.9, 0.02, ['lp', 1300], 0.36); }, 1, 0.4],
  lamp: [0.3, (d, q) => { q.ring(d, [[1500, 0.5, 0.008], [640, 0.5, 0.014]]); q.hiss(d, 0.7, 0.003, ['bp', 2600, 1]); q.ring(d, [[900, 0.3, 0.02], [2100, 0.2, 0.012]], 0.05); }, 1, 0.34],

  // Uzaktan, arada bir
  gok: [4.6, (d, q) => { const l = q.biquad('lp', 110); for (let i = 0; i < d.length; i++) { const t = i / q.SR; d[i] = l(random() * 2 - 1) * (min(1, t / 0.5) * exp(-t / 1.5) * (1 + 0.7 * sin(t * 9) * sin(t * 3.7))) * 3; } }, 2, 0.16, true],
  siren: [5.2, (d, q) => { let ph = 0; for (let i = 0; i < d.length; i++) { const t = i / q.SR; ph += (TAU * (620 + 170 * sin(TAU * t * 0.42))) / q.SR; d[i] = tanh(sin(ph) * 1.4) * hump(t / 5.2); } veil(d, q, 720); }, 1, 0.1, true],
  gicirti: [1.1, (d, q) => { let ph = 0; const b = q.biquad('bp', 900, 2.5); for (let i = 0; i < d.length; i++) { const t = i / q.SR; ph += (16 + 34 * sin(t * 2.6) ** 2) / q.SR; if (ph > 1) { ph -= 1; d[i] = 1; } d[i] = b(d[i]) * hump(t / 1); } veil(d, q, 1500); }, 2, 0.12, true],
  tren: [6.5, (d, q) => { const l = q.biquad('lp', 240), r = q.biquad('bp', 900, 1); for (let i = 0; i < d.length; i++) { const t = i / q.SR, x = random() * 2 - 1, u = hump(t / 6.5) ** 1.4; d[i] = (l(x) * 1.6 + r(x) * 0.16 * (0.5 + 0.5 * sin(TAU * 2.2 * t) ** 8)) * u; } for (let k = 0; k < 12; k++) q.skin(d, 90, 60, 0.02, 0.4 * hump(k / 12), 0.05, 0.6 + k * 0.45); }, 1, 0.2, true],
  damla: [0.9, (d, q) => { slide(d, q, 900, 1500, 0.05, 1); echo(d, q, 0.13, 0.45); veil(d, q, 2600); }, 3, 0.05],
  buhar: [1.8, (d, q) => { wind(d, q, 0, 1.7, 2600, 1, 0.5); veil(d, q, 2300); }, 1, 0.06, true],
  duduk: [5, (d, q) => { let a = 0, b = 0; for (let i = 0; i < d.length; i++) { const t = i / q.SR; a += 87 / q.SR; b += 110.4 / q.SR; d[i] = tanh((sin(TAU * a) + sin(TAU * b) + 0.5 * sin(TAU * 2 * a)) * 1.3) * min(1, t / 0.35) * (t > 3.1 ? exp(-(t - 3.1) / 0.5) : 1); } veil(d, q, 420); }, 1, 0.1, true],
  samandira: [2.6, (d, q) => { for (const [at, a] of [[0, 1], [0.7, 0.55]]) q.ring(d, [[620, a, 0.5], [1488, a * 0.5, 0.26], [2350, a * 0.2, 0.12]], at); veil(d, q, 1700); }, 1, 0.03, true],
};
