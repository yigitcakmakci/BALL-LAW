// Kumar salonunun sesleri: fiş, kart, çark, zar, makine, kazanç, kayıp. Biçimi noir/shots.js ile aynıdır.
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
  // Makinenin kolu: yay, dönen makaralar, tek tek duran üç makara (games.js STOPS)
  lever: [2.6, (d, q) => { q.hiss(d, 0.8, 0.02, ['bp', 900, 0.8]); q.ring(d, [[420, 0.5, 0.05], [1130, 0.3, 0.03]], 0.02); q.skin(d, 190, 90, 0.02, 0.8, 0.05, 0.1); for (let at = 0.16; at < 2.3; at += 0.047) q.ring(d, [[any(1700, 2100), 0.13 * (at < 0.9 ? 1 : at < 1.6 ? 0.7 : 0.45), 0.006]], at); for (const at of [0.9, 1.6, 2.35]) { q.skin(d, 240, 95, 0.012, 1, 0.045, at); q.ring(d, [[980, 0.35, 0.02], [2450, 0.2, 0.012]], at); } }, 2, 0.24],
  jackpot: [2.4, (d, q) => { for (let i = 0; i < 26; i++) { const at = i * 0.075, f = 1 + (i % 8) * 0.09; clink(d, q, at + any(0, 0.03), 0.6, f); q.ring(d, [[[1047, 1319, 1568, 2093][i % 4], 0.45, 0.09], [[1047, 1319, 1568, 2093][i % 4] * 2.01, 0.16, 0.05]], at); } }, 1, 0.3],
  // Avuçta sallanıp masada seken zarlar
  dice: [1.3, (d, q) => { for (let i = 0; i < 5; i++) tock(d, q, i * 0.055 + any(0, 0.015), 0.4); let at = 0.36, gap = 0.17; while (at < 1.1) { for (const k of [0, any(0.012, 0.04)]) { tock(d, q, at + k, 1 - at * 0.55); q.skin(d, 180, 90, 0.01, 0.4 * (1 - at * 0.6), 0.03, at + k); } at += gap; gap *= 0.8; if (gap < 0.03) break; } }, 3, 0.26],
  bell: [1.3, (d, q) => { for (const at of [0, 0.16]) q.ring(d, [[1480, 0.8, 0.32], [2960, 0.4, 0.16], [4390, 0.22, 0.08]], at); }, 1, 0.16],
  lift: [0.9, (d, q) => { const low = q.biquad('bp', 700, 0.9), n = d.length; for (let i = 0; i < n; i++) { const u = i / n; d[i] = low(random() * 2 - 1) * sin(u * 3.14) ** 1.5 * (0.7 + 0.3 * sin(i / 700)); } }, 2, 0.16],
  snap: [0.5, (d, q) => { q.hiss(d, 1, 0.003, ['hp', 2600, 0.8]); q.ring(d, [[740, 0.7, 0.07], [1490, 0.3, 0.03]]); q.skin(d, 520, 130, 0.09, 0.8, 0.1, 0.01); }, 2, 0.24],
  knock: [0.28, (d, q) => { for (const at of [0, 0.1]) { q.skin(d, 230, 130, 0.01, 1, 0.022, at); q.ring(d, [[520, 0.3, 0.014]], at); } }, 3, 0.2],
  broke: [0.42, (d, q) => { q.skin(d, 210, 92, 0.03, 1, 0.06); q.skin(d, 150, 66, 0.03, 1, 0.09, 0.13); q.hiss(d, 0.25, 0.03, ['lp', 900, 0.7], 0.13); }, 2, 0.17],
};
