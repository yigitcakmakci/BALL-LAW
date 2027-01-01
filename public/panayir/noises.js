// SUMO'nun yeni kısa sesleri: korna, kasis, cazgırın davulu ve zurnası, tribünün "hey"i ve uzaktan gelenler. Biçimi cues.js ile aynıdır.
import { crowd } from '../instruments.js';
const { random, sin, tanh, min, max, floor, exp, PI } = Math, TAU = PI * 2, any = (a, b) => a + random() * (b - a);
const hump = (u) => sin(PI * min(1, max(0, u))) ** 1.5;
const wind = (d, q, at, len, f, a, k = 0.8) => { const b = q.biquad('bp', f, k), s = floor(at * q.SR), n = min(d.length - s, floor(len * q.SR)); for (let i = 0; i < n; i++) d[s + i] += b(random() * 2 - 1) * a * hump(i / n); };
const veil = (d, q, f) => { const l = q.biquad('lp', f), m = q.biquad('lp', f); for (let i = 0; i < d.length; i++) d[i] = m(l(d[i])); }; // uzaklık
const echo = (d, q, gap, k) => { const s = floor(gap * q.SR); for (let i = s; i < d.length; i++) d[i] += d[i - s] * k; };
const glide = (d, { SR }, at, len, hz, amp, wave = sin) => { let ph = 0; const s = floor(at * SR), n = min(d.length - s, floor(len * SR)); for (let i = 0; i < n; i++) { const t = i / SR; ph += (TAU * hz(t)) / SR; d[s + i] += wave(ph) * amp(t); } };
const kaba = (d, q, at, a) => { q.skin(d, 134, 64, 0.03, a, 0.17, at); q.hiss(d, a * 0.5, 0.014, ['lp', 1300], at); };
const cubuk = (d, q, at, a) => { q.hiss(d, a, 0.007, ['bp', 2600, 1], at); q.ring(d, [[340, a * 0.45, 0.028]], at); };
const reedy = (p) => tanh(2.2 * (0.5 * sin(p) + 0.8 * sin(2 * p) + 0.9 * sin(3 * p) + 0.6 * sin(4 * p) + 0.3 * sin(6 * p)) / 1.6);

export const NOISES = {
  // Yol. Kornanın ezgisi zurnanın makamındadır
  korna: [1.1, (d, q) => { for (const [at, len, f] of [[0, 0.1, 440], [0.13, 0.1, 554.4], [0.26, 0.1, 659.3], [0.41, 0.1, 587.3], [0.55, 0.34, 659.3]]) for (const k of [1, 1.26]) glide(d, q, at, len, () => f * k, (t) => min(1, t / 0.008) * min(1, (len - t) / 0.02) * 0.5, (p) => tanh(3 * sin(p) + sin(2 * p))); veil(d, q, 3400); }, 1, 0.15],
  kasis: [0.9, (d, q) => { q.skin(d, 96, 46, 0.03, 1.2, 0.1); q.skin(d, 110, 52, 0.03, 0.9, 0.09, 0.17); q.hiss(d, 0.7, 0.03, ['lp', 900]); for (let i = 0; i < 14; i++) q.ring(d, [[any(600, 2400), 0.22, any(0.01, 0.03)]], 0.02 + any(0, 0.42)); }, 1, 0.5],
  ziplama: [0.6, (d, q) => { glide(d, q, 0, 0.26, (t) => 260 + 900 * t, (t) => hump(t / 0.26) * 0.7); wind(d, q, 0.02, 0.34, 1200, 0.5); }, 3, 0.2],
  bez: [0.7, (d, q) => { wind(d, q, 0, 0.22, 900, 1, 0.7); for (let i = 0; i < 4; i++) wind(d, q, 0.14 + i * 0.09, 0.08, any(700, 1300), 0.7 - i * 0.13, 0.9); q.ring(d, [[420, 0.3, 0.03]], 0.2); }, 2, 0.24, true],

  // Cazgır: iniş, çağrı, her dizeye bir tokmak
  konma: [0.5, (d, q) => { q.skin(d, 150, 70, 0.02, 1, 0.07); q.hiss(d, 0.7, 0.02, ['lp', 1200]); wind(d, q, 0.02, 0.2, 700, 0.4); }, 1, 0.32],
  cagri: [1, (d, q) => { // zurnanın kısa çağrısı
    let hz = 440, ph = 0, at = 0;
    for (const [m, len] of [[0, 0.07], [4, 0.07], [5, 0.07], [7, 0.3], [8, 0.055], [7, 0.055], [5, 0.055], [7, 0.24]]) { const s = floor(at * q.SR), n = floor(len * q.SR), f = 440 * 2 ** (m / 12); for (let i = 0; i < n; i++) { const t = i / q.SR; hz += (f * (1 + 0.008 * sin(TAU * 5.8 * t) * min(1, t / 0.12)) - hz) * 0.004; ph += (TAU * hz) / q.SR; d[s + i] += reedy(ph) * min(1, t / 0.006) * min(1, (len - t) / 0.012); } at += len; }
    echo(d, q, 0.11, 0.18); veil(d, q, 5200);
  }, 1, 0.17],
  tokmak: [0.8, (d, q) => { kaba(d, q, 0, 1); cubuk(d, q, 0.17, 0.32); cubuk(d, q, 0.25, 0.22); }, 2, 0.391],
  tokmaklar: [1.5, (d, q) => { for (const [at, a] of [[0, 1], [0.34, 0.8], [0.51, 0.7], [0.68, 1], [1.02, 1]]) kaba(d, q, at, a); for (const at of [0.17, 0.255, 0.425, 0.595, 0.765, 0.85, 0.935]) cubuk(d, q, at, any(0.3, 0.45)); }, 1, 0.345],
  hey: [0.9, (d, q) => { crowd(d, q, { from: 1.75, to: 1.5, len: 0.34, mouth: [560, 1750, 2600], n: 9 }); echo(d, q, 0.09, 0.2); }, 3, 0.2],

  // Tribün düşeni yakalar
  yakala: [1.1, (d, q) => { crowd(d, q, { from: 1.2, to: 2, len: 0.42, mouth: [520, 980, 2500], n: 9 }); let top = 0; for (const x of d) top = max(top, x, -x); for (let i = 0; i < d.length; i++) d[i] *= 0.7 / top; for (let i = 0; i < 7; i++) q.hiss(d, any(0.4, 0.9), 0.012, ['bp', any(600, 1300), 0.9], 0.04 + i * any(0.018, 0.03)); q.skin(d, 120, 70, 0.02, 0.7, 0.06, 0.03); }, 2, 0.26],

  // Tribünden atılan terlik: dönerken hışıldar, yere düz iner
  terlik: [0.4, (d, q) => { const b = q.biquad('bp', 620, 1.1), h = q.biquad('bp', 1900, 1.6), n = d.length; for (let i = 0; i < n; i++) { const t = i / q.SR, x = random() * 2 - 1; d[i] = (b(x) + h(x) * 0.35) * hump(i / n) * (0.25 + 0.75 * max(0, sin(TAU * 11 * t)) ** 2); } }, 3, 0.2],
  slap: [0.2, (d, q) => { q.hiss(d, 0.2, 0.01, ['hp', 4200]); q.hiss(d, 2, 0.005, ['bp', 2300, 0.6], 0.013); q.hiss(d, 2.6, 0.016, ['bp', 980, 0.8], 0.014); q.skin(d, 230, 150, 0.01, 0.28, 0.016, 0.014); }, 3, 0.6],

  // Uzaktan, arada bir
  islik: [0.9, (d, q) => { glide(d, q, 0, 0.26, (t) => 1500 + 3600 * t, (t) => hump(t / 0.26)); glide(d, q, 0.32, 0.46, (t) => 2500 - 1500 * t * t * 3, (t) => hump(t / 0.46)); const b = q.biquad('bp', 2300, 1.4); for (let i = 0; i < d.length; i++) d[i] += b(random() * 2 - 1) * Math.abs(d[i]) * 0.8; echo(d, q, 0.16, 0.22); }, 2, 0.03],
  zil: [1.3, (d, q) => { for (let i = 0; i < 7; i++) q.ring(d, [[2350, 0.6, 0.12], [3790, 0.35, 0.07], [5630, 0.16, 0.04]], i * 0.13 + any(0, 0.02)); veil(d, q, 5200); }, 2, 0.022], // simitçinin çıngırağı
  neseli: [1.6, (d, q) => { crowd(d, q, { from: 3.1, to: 4.3, len: 0.9, mouth: [900, 1500, 3000], n: 5 }); echo(d, q, 0.21, 0.3); veil(d, q, 2200); }, 2, 0.05], // dolaptakiler tepeye çıkınca
  vapur: [2.8, (d, q) => { for (const [at, len] of [[0, 0.5], [0.72, 1.3]]) glide(d, q, at, len + 0.3, () => 164, (t) => min(1, t / 0.12) * (t > len ? exp(-(t - len) / 0.09) : 1), (p) => tanh(1.6 * (sin(p) + 0.6 * sin(1.5 * p) + 0.3 * sin(2 * p)))); echo(d, q, 0.4, 0.28); veil(d, q, 560); }, 1, 0.039, true],
};
