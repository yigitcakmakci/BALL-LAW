// Kalenin sesleri: çan, kapının gıcırtısı, koçbaşının vuruşu, dökülen zift, kırılan kapı ve sabahın horozu.
import { addClips } from '../../public/sound.js';
const { random, sin, exp, min, max, PI, tanh } = Math, TAU = PI * 2, any = (a, b) => a + random() * (b - a);

addClips({
  // Yardım çanı: iki hızlı vuruş, bronzun kendi kısmileri
  'hn-can': [2.4, (d, q) => { for (const [at, a] of [[0, 1], [0.2, 0.85], [0.62, 1], [0.82, 0.85]]) { q.ring(d, [[587, 0.7, 0.5], [294, 0.35, 0.7], [704, 0.4, 0.34], [880, 0.34, 0.26], [1174, 0.3, 0.2], [1766, 0.16, 0.1], [2480, 0.09, 0.05]].map(([f, k, tau]) => [f, k * a, tau]), at); q.hiss(d, 0.5 * a, 0.004, ['bp', 3200, 0.8], at); } }, 1, 0.34],
  // Kapı: demir menteşenin inlemesi, ardından ağır tahta
  'hn-kapi': [0.95, (d, q) => { const b = q.biquad('bp', 640, 5), h = q.biquad('bp', 1450, 6); let ph = 0; for (let i = 0; i < d.length; i++) { const t = i / q.SR, u = min(1, t / 0.6); ph += (34 + 46 * u + 10 * sin(t * 31)) / q.SR; const grip = exp(-(ph % 1) * 9), env = sin(PI * min(1, u)) ** 0.7; d[i] = (b((random() * 2 - 1) * grip) * 3 + h((random() * 2 - 1) * grip) * 1.6) * env; } q.skin(d, 120, 62, 0.02, 0.9, 0.08, 0.02); }, 2, 0.32],
  'hn-kapan': [0.7, (d, q) => { q.skin(d, 128, 46, 0.03, 1.3, 0.14); q.hiss(d, 0.9, 0.03, ['lp', 1100]); q.ring(d, [[212, 0.5, 0.05], [388, 0.3, 0.035]]); q.skin(d, 105, 60, 0.015, 0.5, 0.05, 0.13); q.ring(d, [[1320, 0.14, 0.05], [2100, 0.08, 0.03]], 0.16); }, 2, 0.5],
  'hn-koc': [1, (d, q) => { q.skin(d, 96, 38, 0.04, 1.7, 0.2); q.hiss(d, 1.1, 0.045, ['lp', 900]); q.ring(d, [[168, 0.7, 0.07], [301, 0.45, 0.05], [474, 0.3, 0.03]]); for (let k = 0; k < 7; k++) q.hiss(d, any(0.08, 0.26), any(0.003, 0.012), ['bp', any(900, 2600), 1.2], any(0.03, 0.4)); for (let i = 0; i < d.length; i++) d[i] = tanh(d[i] * 1.5); }, 3, 0.6],
  'hn-vur': [0.26, (d, q) => { const f = any(0.85, 1.15); q.ring(d, [[190 * f, 0.8, 0.03], [350 * f, 0.5, 0.02]]); q.hiss(d, 0.7, 0.014, ['lp', 1500]); }, 4, 0.4],
  // Zift: koca bir şapırtı, sonra uzun cızırtı ve fokurtu
  'hn-zift': [2.3, (d, q) => { const h = q.biquad('hp', 2100), l = q.biquad('lp', 620); for (let i = 0; i < d.length; i++) { const t = i / q.SR, a = min(1, t / 0.05), n = random() * 2 - 1; d[i] = l(n) * a * exp(-t * 6) * 2.4 + h(n) * min(1, t / 0.14) * exp(-t * 1.7) * (random() < 0.5 ? 0.75 : 0.35); } for (let k = 0; k < 12; k++) { const f = any(140, 420); q.ring(d, [[f, any(0.1, 0.3), 0.02], [f * 1.5, 0.1, 0.012]], any(0.1, 1.5)); } }, 2, 0.6],
  'hn-kirik': [1.9, (d, q) => { q.skin(d, 110, 32, 0.05, 1.8, 0.3); q.hiss(d, 1.3, 0.09, ['lp', 1300]); for (let k = 0; k < 30; k++) { const at = any(0, 0.12) + random() ** 2 * 1.3, a = any(0.2, 0.75) * exp(-at * 1.4), f = any(0.7, 1.5); q.ring(d, [[260 * f, a, 0.03], [540 * f, a * 0.6, 0.02], [930 * f, a * 0.4, 0.012]], at); q.hiss(d, a, any(0.004, 0.02), ['bp', any(800, 2800), 1], at); } for (let i = 0; i < d.length; i++) d[i] = tanh(d[i] * 1.4); }, 1, 0.75],
  // Horoz: dört heceli, sonuncusu uzun ve düşen
  'hn-horoz': [2.1, (d, q) => {
    const f1 = q.biquad('bp', 1150, 2.4), f2 = q.biquad('bp', 2350, 3); let ph = 0;
    const parts = [[0.02, 0.16, 520, 640], [0.23, 0.12, 700, 690], [0.4, 0.34, 700, 930], [0.76, 1.05, 940, 560]];
    for (let i = 0; i < d.length; i++) { const t = i / q.SR, s = parts.find(([at, len]) => t >= at && t < at + len); if (!s) { d[i] = (f1(0) + f2(0)) * 0.5; continue; } const [at, len, a, b] = s, u = (t - at) / len, f = (a + (b - a) * (len > 1 ? u ** 1.6 : u)) * (1 + 0.012 * sin(TAU * 27 * t)); ph += f / q.SR; const saw = 2 * (ph % 1) - 1, env = min(1, u * 9) * min(1, (1 - u) * 5) ** 0.8, x = (saw + (random() * 2 - 1) * 0.16) * env; d[i] = f1(x) * 1.5 + f2(x) * 1.1 + x * 0.12; }
    const late = Math.floor(0.19 * q.SR); for (let i = d.length - 1; i >= late; i--) d[i] += d[i - late] * 0.2 * max(0, 1 - i / d.length);
  }, 1, 0.4],
});
