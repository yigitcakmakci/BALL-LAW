// FERMAN'ın yeni kısa sesleri: kös, sancak, tellalın davulu, kâğıt işleri ve uzaktan gelenler. Biçimi cues.js ile aynıdır.
const { random, sin, tanh, min, max, floor, exp, PI } = Math, TAU = PI * 2, any = (a, b) => a + random() * (b - a);
const hump = (u) => sin(PI * min(1, max(0, u))) ** 1.5;
const wind = (d, q, at, len, f, a, k = 0.8) => { const b = q.biquad('bp', f, k), s = floor(at * q.SR), n = min(d.length - s, floor(len * q.SR)); for (let i = 0; i < n; i++) d[s + i] += b(random() * 2 - 1) * a * hump(i / n); };
const veil = (d, q, f) => { const l = q.biquad('lp', f), m = q.biquad('lp', f); for (let i = 0; i < d.length; i++) d[i] = m(l(d[i])); }; // uzaklık
const echo = (d, q, gap, k) => { const s = floor(gap * q.SR); for (let i = s; i < d.length; i++) d[i] += d[i - s] * k; };
// Sesi kayan bir nefes: hz(t) perdesi, amp(t) düzeyi
const glide = (d, { SR }, at, len, hz, amp, wave = sin) => { let ph = 0; const s = floor(at * SR), n = min(d.length - s, floor(len * SR)); for (let i = 0; i < n; i++) { const t = i / SR; ph += (TAU * hz(t)) / SR; d[s + i] += wave(ph) * amp(t); } };
const kaba = (d, q, at, a) => { q.skin(d, 132, 66, 0.03, a, 0.15, at); q.hiss(d, a * 0.5, 0.014, ['lp', 1300], at); }, ince = (d, q, at, a) => { q.hiss(d, a, 0.008, ['bp', 2500, 1], at); q.ring(d, [[330, a * 0.5, 0.03], [610, a * 0.3, 0.02]], at); }; // davulun tokmağı ve çubuğu

export const NOISES = {
  // Yol ve savaşın başı
  gild: [2, (d, q) => { wind(d, q, 0, 1.8, 2600, 0.35, 0.6); for (let i = 0; i < 26; i++) { const f = 1050 * 2 ** ([0, 2, 5, 7, 9][i % 5] / 12 + floor(i / 9)); q.ring(d, [[f, 0.2, 0.22], [f * 2.76, 0.07, 0.09]], 0.1 + i * 0.058 + any(0, 0.02)); } }, 1, 0.16],
  kos: [2.4, (d, q) => { q.skin(d, 104, 49, 0.045, 1.2, 0.42); q.skin(d, 156, 78, 0.03, 0.45, 0.22, 0.004); q.hiss(d, 0.8, 0.018, ['lp', 900]); q.hiss(d, 0.4, 0.2, ['lp', 220]); echo(d, q, 0.19, 0.22); }, 2, 0.95, true],
  sancak: [0.8, (d, q) => { wind(d, q, 0, 0.3, 700, 1, 0.7); for (let i = 0; i < 6; i++) wind(d, q, 0.12 + i * 0.09, 0.075, any(900, 1500), 0.75 - i * 0.09, 1); }, 3, 0.26, true],

  // Tellal
  davul: [1.9, (d, q) => { for (const [at, a] of [[0, 1], [0.6, 0.85], [0.9, 0.7], [1.2, 1]]) kaba(d, q, at, a); for (const at of [0.3, 0.45, 0.75, 1.05, 1.35, 1.42, 1.5]) ince(d, q, at, any(0.35, 0.5)); }, 1, 0.5],

  // Kalem, fırça, kâğıt
  kamis: [0.36, (d, q) => { const f = q.biquad('bp', any(1700, 2500), 1.6), len = any(0.18, 0.34); for (let i = 0; i < d.length; i++) { const t = i / q.SR; d[i] = f(random() * 2 - 1) * hump(t / len) * (0.55 + 0.45 * sin(TAU * 34 * t)); } }, 5, 0.13],
  firca: [0.6, (d, q) => { wind(d, q, 0, 0.5, any(2600, 3600), 1, 0.5); wind(d, q, 0.06, 0.34, 1300, 0.3); }, 4, 0.05],
  tugra: [1.1, (d, q) => { for (const [at, len, f] of [[0, 0.2, 1900], [0.16, 0.2, 2300], [0.32, 0.2, 2000], [0.48, 0.5, 1700]]) wind(d, q, at, len, f, 1, 1.4); for (let i = 0; i < 40; i++) q.hiss(d, any(0.1, 0.35), 0.002, ['hp', 3000], any(0, 0.95)); }, 1, 0.16],
  yaprak: [0.8, (d, q) => { wind(d, q, 0, 0.42, 2100, 0.8, 0.5); wind(d, q, 0.18, 0.4, 900, 0.55, 0.6); for (let i = 0; i < 16; i++) q.hiss(d, any(0.1, 0.4), 0.003, ['bp', any(1600, 4200), 1], 0.1 + any(0, 0.42)); q.hiss(d, 0.5, 0.02, ['lp', 900], 0.55); }, 3, 0.3],
  cilt: [1.1, (d, q) => { for (let i = 0; i < 6; i++) wind(d, q, i * 0.07, 0.12, any(1800, 2900), 0.5, 0.6); q.skin(d, 120, 52, 0.03, 1.3, 0.1, 0.52); q.hiss(d, 0.9, 0.03, ['lp', 1000], 0.52); q.ring(d, [[780, 0.15, 0.03]], 0.6); }, 1, 0.5],

  // Uzaktan, arada bir
  kus: [1.6, (d, q) => { let at = 0; for (let k = 0; k < 5; k++) { const f = any(2700, 3700), len = any(0.07, 0.14), up = any(-900, 1100); glide(d, q, at, len, (t) => f + (up * t) / len, (t) => hump(t / len) * 0.8); at += len + any(0.05, 0.2); } echo(d, q, 0.17, 0.2); }, 4, 0.035],
  marti: [1.8, (d, q) => { for (const [at, a] of [[0, 1], [0.42, 0.8], [0.78, 0.6]]) glide(d, q, at, 0.36, (t) => 1500 - 900 * t + 260 * sin(PI * min(1, t / 0.12)), (t) => a * hump(t / 0.34), (p) => tanh(sin(p) * 2.4 + 0.5 * sin(2 * p))); veil(d, q, 2400); echo(d, q, 0.21, 0.25); }, 2, 0.05],
  dogan: [1.7, (d, q) => { glide(d, q, 0, 1.3, (t) => 2950 - 720 * t + 60 * sin(TAU * 26 * t), (t) => min(1, t / 0.05) * exp(-t / 0.55), (p) => tanh(sin(p) * 1.8)); veil(d, q, 3200); echo(d, q, 0.31, 0.3); }, 1, 0.035],
  kurt: [4.4, (d, q) => { const hz = (t) => 330 + 190 * min(1, t / 0.7) - 40 * max(0, t - 2.1) - 90 * max(0, t - 2.9) + 5 * sin(TAU * 5 * t); glide(d, q, 0, 4, hz, (t) => min(1, t / 0.35) * (t > 2.6 ? exp(-(t - 2.6) / 0.45) : 1), (p) => sin(p) + 0.28 * sin(2 * p) + 0.12 * sin(3 * p)); veil(d, q, 900); echo(d, q, 0.37, 0.35); }, 1, 0.06, true],
  buz: [1.8, (d, q) => { glide(d, q, 0, 0.5, (t) => 900 * exp(-t * 9) + 130, (t) => exp(-t / 0.09)); for (let i = 0; i < 9; i++) q.hiss(d, any(0.2, 0.7), 0.004, ['bp', any(1200, 3000), 1.4], any(0, 0.3)); echo(d, q, 0.11, 0.55); veil(d, q, 2200); }, 2, 0.1],
  baykus: [2.4, (d, q) => { for (const [at, len] of [[0, 0.22], [0.5, 0.14], [0.7, 0.14], [0.98, 0.5]]) glide(d, q, at, len, (t) => 372 + 22 * sin(PI * min(1, t / len)), (t) => hump(t / len), (p) => sin(p) + 0.12 * sin(2 * p)); echo(d, q, 0.29, 0.22); }, 1, 0.06, true],
  karga: [1.5, (d, q) => { const f = q.biquad('bp', 1250, 1.1); for (const at of [0, 0.5]) glide(d, q, at, 0.34, (t) => 520 - 160 * t, (t) => hump(t / 0.34) * (0.6 + 0.4 * sin(TAU * 62 * t)), (p) => tanh(3 * sin(p)) + (random() - 0.5) * 0.8); for (let i = 0; i < d.length; i++) d[i] = f(d[i]); echo(d, q, 0.23, 0.25); }, 2, 0.05],
  agackakan: [1.4, (d, q) => { for (let i = 0; i < 15; i++) q.ring(d, [[880, 0.8, 0.012], [1420, 0.4, 0.007], [510, 0.4, 0.016]], i * 0.052 + i * i * 0.0004); echo(d, q, 0.16, 0.3); veil(d, q, 2300); }, 1, 0.05],
};
