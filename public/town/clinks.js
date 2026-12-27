// Kumarhanenin sesleri: fiş, kart, çark, top, kazanç, kayıp. Biçimi noir/shots.js ile aynıdır.
const { random, sin } = Math, any = (a, b) => a + random() * (b - a);
// Kil fişin öbürüne değmesi
const clink = (d, q, at, a = 1, f = 1) => { q.ring(d, [[2350 * f, 0.6 * a, 0.012], [3900 * f, 0.45 * a, 0.008], [1250 * f, 0.35 * a, 0.01]], at); q.hiss(d, 0.4 * a, 0.004, ['bp', 3200, 0.8], at); };
// Fildişi topun ahşaba ve bölmeye çarpması
const tock = (d, q, at, a = 1) => { q.ring(d, [[any(1500, 1900), 0.7 * a, 0.014], [any(2900, 3500), 0.4 * a, 0.008], [620, 0.5 * a, 0.018]], at); q.hiss(d, 0.5 * a, 0.004, ['bp', 2600, 0.8], at); };

export const CLINKS = {
  bet: [0.2, (d, q) => { const f = any(0.92, 1.1); clink(d, q, 0, 1, f); clink(d, q, any(0.035, 0.05), 0.6, f * 1.06); clink(d, q, any(0.075, 0.1), 0.3, f * 1.1); }, 4, 0.24],
  deal: [0.18, (d, q) => { q.hiss(d, 0.7, 0.022, ['bp', any(3000, 4200), 0.7]); q.hiss(d, 1, 0.006, ['bp', 1700, 0.8], 0.06); q.skin(d, 240, 130, 0.01, 0.5, 0.014, 0.06); }, 4, 0.22],
  // Top yolda döner: uğultu yavaşlayıp söner
  roulette: [4.3, (d, q) => { const n = d.length, low = q.biquad('bp', 900, 0.8), high = q.biquad('bp', 2100, 1.2); let ph = 0; for (let i = 0; i < n; i++) { const u = i / n; ph += (6.28 * (9 - 6.5 * u)) / q.SR; const r = random() * 2 - 1; d[i] = (low(r) + high(r) * 0.6) * (0.55 + 0.45 * sin(ph)) * Math.min(1, i / (0.12 * q.SR)) * (1 - u * 0.75); } }, 1, 0.2, true],
  pocket: [1.7, (d, q) => { let at = 0, gap = 0.3, a = 1; while (at < 1.5) { tock(d, q, at, a); at += gap; gap *= 0.7; a *= 0.86; if (gap < 0.025) break; } tock(d, q, Math.min(1.5, at + 0.05), 0.9); }, 2, 0.26],
  payout: [0.95, (d, q) => { for (let i = 0; i < 9; i++) { const at = i * 0.055 + any(0, 0.02), f = 1 + i * 0.045; clink(d, q, at, 0.7, f); q.ring(d, [[1318 * f, 0.25, 0.07], [1976 * f, 0.16, 0.05]], at); } }, 2, 0.26],
  broke: [0.42, (d, q) => { q.skin(d, 210, 92, 0.03, 1, 0.06); q.skin(d, 150, 66, 0.03, 1, 0.09, 0.13); q.hiss(d, 0.25, 0.03, ['lp', 900, 0.7], 0.13); }, 2, 0.17],
};
