// Menülerin, uyarıların ve geçişlerin kısa sesleri. Hepsi ilk gerektiğinde hesaplanır (sound.js).
import { PARTI_CUES } from './parti/cues.js';
import { brass, crowd } from './instruments.js';
const { random, sin, tanh, min, max, floor, exp, PI } = Math, TAU = PI * 2, any = (a, b) => a + random() * (b - a);

const pop = (d, { skin }, f, a = 1, at = 0, tau = 0.022) => skin(d, f * 1.5, f, 0.012, a, tau, at);
const click = (d, { ring, hiss }, f, a = 1, at = 0) => { ring(d, [[f, a * 0.6, 0.007], [f * 1.76, a * 0.45, 0.005], [f * 2.63, a * 0.25, 0.004]], at); hiss(d, a * 0.7, 0.004, ['bp', f * 1.6, 0.8], at); };
const knock = (d, { ring, hiss }, f, a = 1, at = 0) => { ring(d, [[f, a * 0.9, 0.016], [f * 2.1, a * 0.45, 0.01], [f * 3.4, a * 0.2, 0.006]], at); hiss(d, a * 0.5, 0.005, ['lp', 1800], at); };
const coin = (d, { ring }, a = 1, at = 0, f = any(0.95, 1.07)) => ring(d, [[3150 * f, a * 0.6, 0.05], [5080 * f, a * 0.45, 0.035], [7350 * f, a * 0.2, 0.02]], at);
const chime = (d, { ring, hiss }, f, a = 1, at = 0, tau = 0.14) => { ring(d, [[f, a, tau], [f * 2, a * 0.3, tau * 0.55], [f * 3.01, a * 0.12, tau * 0.3]], at); hiss(d, a * 0.12, 0.003, ['hp', 2500], at); };
// Kâğıt: hışırtı kabarıp söner, üstünde küçük çıtırtılar
function paper(d, { SR, biquad, hiss }, f, len) {
  const body = biquad('bp', f, 0.7), n = len * SR;
  for (let i = 0; i < n; i++) d[i] += body(random() * 2 - 1) * sin((PI * i) / n) ** 2 * 0.8;
  for (let k = 0; k < 5; k++) hiss(d, any(0.2, 0.6), 0.002, ['bp', f * any(1.2, 2), 1], any(0, len * 0.8));
}

// Frekansı kayan rüzgâr: f(u) ve güç(u), u: 0..1
function sweep(d, { SR }, at, len, f, amp, q = 1.4) {
  let low = 0, band = 0;
  const s = floor(at * SR), n = min(d.length - s, floor(len * SR));
  for (let i = 0; i < n; i++) {
    const u = i / n, k = 2 * sin((PI * min(f(u), SR / 7)) / SR);
    low += k * band;
    band += k * (random() * 2 - 1 - low - band / q);
    d[s + i] += band * amp(u);
  }
}
const hump = (u) => sin(PI * u) ** 1.5;

// { ad: [saniye, doldur, kaç çeşit, güç, kaba] }
export const CUES = {
  ...PARTI_CUES,
  // Üzerine gelinen düğmeler
  'over-klasik': [0.12, (d, q) => pop(d, q, 560), 1, 0.13],
  'over-pvp': [0.07, (d, q) => click(d, q, 1900), 2, 0.29],
  'over-ferman': [0.13, (d, q) => knock(d, q, 540), 2, 0.23],
  // Sinyal kolu: tık ve cılız bir ışık çınlaması
  'over-durak': [0.09, (d, q) => { click(d, q, 1480, 0.8); q.hiss(d, 0.2, 0.012, ['bp', 900, 1.4], 0.004); }, 2, 0.24],
  // Topa hafifçe dokunuş
  'over-derbi': [0.1, (d, q) => { q.skin(d, 210, 130, 0.01, 0.8, 0.022); q.hiss(d, 0.35, 0.004, ['bp', 1500, 1]); }, 2, 0.24],
  // Kürek sapı: tok tahta, ucunda biraz çakıl
  'over-yol': [0.12, (d, q) => { knock(d, q, 460, 0.9); q.hiss(d, 0.35, 0.012, ['bp', 1700, 1.2], 0.012); }, 2, 0.24],
  // Kapı kolu: demir halkanın tahtaya değmesi
  'over-hisar': [0.13, (d, q) => { knock(d, q, 390, 0.9); q.ring(d, [[1320, 0.3, 0.02], [2210, 0.14, 0.012]], 0.006); }, 2, 0.24],
  // Zarfın kapağı: ince kâğıt, altında tahta masa
  'over-divan': [0.13, (d, q) => { paper(d, q, 2300, 0.08); knock(d, q, 520, 0.35); }, 2, 0.24],
  // Kısa dalga telsizi: mandalın tıkı, bir tutam hışırtı
  'over-cevirme': [0.11, (d, q) => { click(d, q, 1720, 0.7); q.hiss(d, 0.3, 0.016, ['bp', 2600, 1.6], 0.01); }, 2, 0.24],
  'over-ball': [0.14, (d, q) => pop(d, q, 520), 1, 0.16],
  'over-card': [0.13, (d, q) => paper(d, q, 2700, 0.1), 3, 0.17],
  'over-map': [0.2, (d, q) => paper(d, q, 1500, 0.17), 3, 0.15],
  // Mod kartları: iki top, silahın kurulması, çantanın tik takı, uzaktan kös
  'tile-klasik': [0.2, (d, q) => { pop(d, q, 520); pop(d, q, 730, 0.8, 0.07); }, 1, 0.17],
  'tile-pvp': [0.2, (d, q) => { click(d, q, 1250); click(d, q, 1850, 0.9, 0.075); }, 1, 0.34],
  'tile-emanet': [0.34, (d, q) => { for (const [at, f] of [[0, 1], [0.17, 0.74]]) { q.hiss(d, 1, 0.0025, ['bp', 3900 * f, 1.1], at); q.ring(d, [[2450 * f, 0.7, 0.009], [1180 * f, 0.5, 0.013]], at); q.skin(d, 330 * f, 230 * f, 0.01, 0.6, 0.02, at); } }, 1, 0.34],
  'tile-hasimlar': [0.46, (d, q) => { const b = q.biquad('bp', 3300, 1.4); q.skin(d, 170, 84, 0.014, 0.8, 0.04); for (let i = 0; i < d.length; i++) { const t = i / q.SR, p = t > 0.1 && t < 0.42 ? sin(Math.PI * (t - 0.1) / 0.32) : 0; d[i] += b(Math.random() * 2 - 1) * p * (0.7 + 0.3 * sin(TAU * 21 * t)); } }, 1, 0.34], // kurşunkalemle çizilen halka
  'tile-ferman': [0.5, (d, q) => { q.skin(d, 150, 78, 0.03, 1, 0.1); q.hiss(d, 0.4, 0.01, ['lp', 900]); }, 1, 0.62],
  // Kapı tokmağı: iki tok vuruş
  'tile-hisar': [0.46, (d, q) => { for (const [at, a] of [[0, 0.8], [0.17, 1]]) { knock(d, q, 210, a, at); q.skin(d, 170, 92, 0.02, a, 0.06, at); q.ring(d, [[980, a * 0.22, 0.05], [1630, a * 0.1, 0.03]], at); } }, 1, 0.52],
  // Zarf masaya bırakılır, üstüne mühür basılır
  'tile-divan': [0.44, (d, q) => { paper(d, q, 2500, 0.13); knock(d, q, 240, 1, 0.2); q.skin(d, 150, 72, 0.02, 1, 0.07, 0.2); q.hiss(d, 0.4, 0.03, ['lp', 800], 0.2); }, 1, 0.5],
  // Kısa iki korna
  'tile-durak': [0.4, (d, q) => { for (const [at, len, a] of [[0, 0.09, 0.8], [0.14, 0.15, 1]]) for (let i = floor(at * q.SR), n = floor(len * q.SR), k = 0; k < n && i + k < d.length; k++) { const t = k / q.SR, env = min(1, k / (0.006 * q.SR), (n - k) / (0.03 * q.SR)); d[i + k] += a * env * tanh(1.6 * (sin(TAU * 415 * t) + 0.8 * sin(TAU * 523 * t) + 0.3 * sin(TAU * 830 * t))) * 0.6; } }, 1, 0.12],
  // İki kısa düdük
  'tile-derbi': [0.36, (d, q) => { for (const [at, len] of [[0, 0.07], [0.12, 0.17]]) for (let i = floor(at * q.SR), n = floor(len * q.SR), k = 0; k < n && i + k < d.length; k++) { const t = k / q.SR, env = min(1, k / (0.008 * q.SR), (n - k) / (0.025 * q.SR)); d[i + k] += env * (0.72 + 0.28 * sin(TAU * 41 * t)) * (sin(TAU * 2290 * t) + 0.7 * sin(TAU * 2410 * t)) * 0.45; } }, 1, 0.11],
  // Geri vites uyarısı: iki kısa bip
  'tile-yol': [0.44, (d, q) => { for (const at of [0, 0.2]) for (let i = floor(at * q.SR), n = floor(0.11 * q.SR), k = 0; k < n && i + k < d.length; k++) { const t = k / q.SR, env = min(1, k / (0.004 * q.SR), (n - k) / (0.012 * q.SR)); d[i + k] += env * tanh(1.6 * sin(TAU * 1180 * t)) * 0.5; } q.skin(d, 120, 66, 0.02, 0.5, 0.05, 0.2); }, 1, 0.2],
  // Sirenin tek selamı: pesten tize, tizden pese
  'tile-cevirme': [0.46, (d, q) => { let a = 0; for (let i = 0; i < d.length; i++) { const t = i / q.SR, env = max(0, min(1, t / 0.02, (0.42 - t) / 0.09)); a += (TAU * (520 + 330 * sin(PI * min(1, t / 0.4)))) / q.SR; d[i] += env * tanh(1.5 * (sin(a) + 0.35 * sin(2 * a) + 0.16 * sin(3 * a))) * 0.6; } }, 1, 0.13],
  // PvP mağazası: eşyanın ele alınışı
  'over-smg': [0.14, (d, q) => { click(d, q, 2300); click(d, q, 2900, 0.7, 0.045); }, 1, 0.43],
  'over-shotgun': [0.32, (d, q) => { q.hiss(d, 0.7, 0.02, ['bp', 1300, 0.8]); knock(d, q, 520, 0.7); q.hiss(d, 0.7, 0.018, ['bp', 1700, 0.8], 0.12); knock(d, q, 640, 1, 0.13); click(d, q, 1300, 0.5, 0.13); }, 1, 0.32],
  'over-rifle': [0.22, (d, q) => { click(d, q, 1350); q.hiss(d, 0.35, 0.012, ['bp', 2400, 1], 0.02); click(d, q, 1050, 1, 0.09); knock(d, q, 420, 0.4, 0.09); }, 1, 0.36],
  'over-sniper': [0.42, (d, q) => { click(d, q, 1700, 0.7); q.hiss(d, 0.4, 0.03, ['bp', 1900, 1.2], 0.04); click(d, q, 820, 1, 0.17); q.ring(d, [[1240, 0.3, 0.05], [2480, 0.16, 0.035]], 0.17); }, 1, 0.4],
  'over-armor': [0.24, (d, q) => { q.skin(d, 210, 120, 0.02, 1, 0.035); q.hiss(d, 0.8, 0.02, ['lp', 1100]); q.ring(d, [[640, 0.2, 0.02]], 0.01); }, 1, 0.5],
  'over-frag': [0.3, (d, q) => { q.ring(d, [[3380, 0.5, 0.03], [4720, 0.4, 0.024], [6900, 0.2, 0.014]]); click(d, q, 1500, 0.8, 0.055); }, 1, 0.2],
  'over-smoke': [0.36, (d, q) => { click(d, q, 1500, 0.7); q.hiss(d, 0.9, 0.05, ['bp', 3300, 0.6], 0.02); }, 1, 0.23],
  'over-flash': [0.34, (d, q) => { click(d, q, 2100, 0.7); q.ring(d, [[4200, 0.5, 0.045], [6300, 0.25, 0.03]], 0.015); }, 1, 0.17],
  // FERMAN'ın askerleri
  'over-spear': [0.2, (d, q) => { knock(d, q, 420); q.ring(d, [[2900, 0.25, 0.02], [4300, 0.12, 0.014]], 0.03); }, 1, 0.34],
  'over-shield': [0.26, (d, q) => { q.skin(d, 240, 150, 0.02, 1, 0.04); knock(d, q, 330, 0.7); q.ring(d, [[1150, 0.18, 0.03]]); }, 1, 0.46],
  'over-archer': [0.34, (d, q) => { q.ring(d, [[196, 0.8, 0.05], [392, 0.6, 0.035], [590, 0.35, 0.022], [985, 0.15, 0.012]]); q.hiss(d, 0.5, 0.006, ['bp', 2300, 1]); }, 1, 0.4],
  'over-horse': [0.32, (d, q) => { for (const [at, a, f] of [[0, 0.8, 470], [0.075, 0.6, 520], [0.16, 1, 440]]) knock(d, q, f, a, at); }, 1, 0.3],
  'over-cannon': [0.36, (d, q) => { q.skin(d, 130, 66, 0.03, 1, 0.07); q.ring(d, [[610, 0.3, 0.05], [1480, 0.14, 0.03]]); q.hiss(d, 0.6, 0.012, ['lp', 900]); }, 1, 0.57],
  'over-spy': [0.2, (d, q) => { q.hiss(d, 0.8, 0.018, ['bp', 5200, 1.4]); q.ring(d, [[5200, 0.3, 0.03], [7100, 0.15, 0.02]], 0.02); }, 1, 0.2],
  'over-builder': [0.26, (d, q) => { knock(d, q, 640); q.ring(d, [[2100, 0.3, 0.02]]); knock(d, q, 660, 0.7, 0.11); }, 1, 0.33],
  'over-merc': [0.34, (d, q) => { for (const at of [0, 0.03, 0.075]) q.ring(d, [[any(3000, 3300), 0.5, 0.035], [any(4900, 5300), 0.35, 0.025], [any(7000, 7600), 0.18, 0.015]], at); }, 2, 0.13],

  // Kaybedince
  lost: [0.95, (d, q) => { for (const [at, f] of [[0, 392], [0.17, 311], [0.34, 261.6]]) chime(d, q, f, 0.8, at, 0.13); q.skin(d, 130, 70, 0.03, 0.8, 0.12, 0.34); const soft = q.biquad('lp', 1500); for (let i = 0; i < d.length; i++) d[i] = soft(d[i]); }, 1, 0.4],
  defeat: [2.3, (d, q) => { brass(d, q, [[0, 0.24, 261.6], [0.3, 0.24, 233.1], [0.6, 0.24, 207.7], [0.9, 0.95, 196]], { voices: 3, cut: 900 }); for (const at of [0, 0.9]) q.skin(d, 120, 58, 0.03, 1.4, 0.2, at); }, 1, 0.48, true],

  // Basma ve onay
  'press-klasik': [0.2, (d, q) => { pop(d, q, 330, 1, 0, 0.035); pop(d, q, 660, 0.35, 0.012); }, 1, 0.22],
  'press-pvp': [0.16, (d, q) => { click(d, q, 1150); q.skin(d, 230, 140, 0.01, 0.8, 0.018); click(d, q, 1700, 0.4, 0.035); }, 2, 0.61],
  'press-durak': [0.2, (d, q) => { click(d, q, 980); q.skin(d, 260, 150, 0.012, 0.7, 0.024); click(d, q, 1420, 0.5, 0.05); }, 2, 0.46],
  'press-derbi': [0.22, (d, q) => { q.skin(d, 180, 78, 0.014, 1, 0.045); q.hiss(d, 0.6, 0.006, ['bp', 1200, 0.8]); }, 2, 0.5],
  'press-yol': [0.26, (d, q) => { knock(d, q, 380); q.skin(d, 170, 90, 0.014, 0.8, 0.034); q.hiss(d, 0.6, 0.02, ['bp', 900, 0.9], 0.03); }, 2, 0.5],
  'press-hisar': [0.26, (d, q) => { knock(d, q, 290); q.skin(d, 160, 84, 0.018, 0.8, 0.045); q.ring(d, [[1180, 0.2, 0.03]], 0.01); }, 2, 0.5],
  'press-divan': [0.24, (d, q) => { q.skin(d, 165, 80, 0.018, 0.9, 0.05); q.hiss(d, 0.5, 0.03, ['lp', 900]); knock(d, q, 300, 0.4); }, 2, 0.5],
  'press-cevirme': [0.22, (d, q) => { click(d, q, 1120); q.skin(d, 210, 120, 0.012, 0.8, 0.028); q.hiss(d, 0.3, 0.02, ['bp', 2600, 1.6], 0.03); }, 2, 0.48],
  'press-ferman': [0.2, (d, q) => { knock(d, q, 340); q.skin(d, 190, 120, 0.015, 0.7, 0.03); }, 2, 0.55],
  buy: [0.45, (d, q) => { knock(d, q, 420, 0.5); for (const [at, a] of [[0, 0.8], [0.055, 1], [0.13, 0.7]]) coin(d, q, a, at); }, 3, 0.26],
  sell: [0.4, (d, q) => { q.hiss(d, 0.35, 0.03, ['bp', 2200, 0.8]); coin(d, q, 0.7, 0.05, 1.05); coin(d, q, 1, 0.15, 0.94); knock(d, q, 300, 0.4, 0.15); }, 2, 0.24],
  denied: [0.32, (d, q) => { for (const at of [0, 0.115]) { q.ring(d, [[164, 1, 0.035], [247, 0.5, 0.025], [410, 0.2, 0.012]], at); q.hiss(d, 0.5, 0.008, ['lp', 900], at); } q.crush(d, 1.6); }, 1, 0.5],
  pick: [0.24, (d, q) => { sweep(d, q, 0, 0.09, (u) => 1800 + u * 1800, hump, 0.9); q.hiss(d, 1, 0.012, ['lp', 2200], 0.08); knock(d, q, 260, 0.7, 0.08); }, 3, 0.36],
  ready: [0.6, (d, q) => { knock(d, q, 420, 0.5); chime(d, q, 587.3, 0.7, 0); chime(d, q, 880, 1, 0.1, 0.17); }, 1, 0.19],
  vote: [0.42, (d, q) => { sweep(d, q, 0, 0.13, (u) => 2600 - u * 900, hump, 0.9); q.skin(d, 260, 165, 0.02, 0.9, 0.05, 0.15); q.ring(d, [[212, 0.5, 0.06], [338, 0.35, 0.045], [720, 0.2, 0.02]], 0.15); }, 2, 0.5],
  offer: [0.5, (d, q) => { q.skin(d, 170, 95, 0.02, 0.8, 0.04); q.hiss(d, 0.5, 0.02, ['lp', 1200]); for (let i = 0; i < 7; i++) coin(d, q, any(0.3, 0.8), any(0, 0.1), any(0.85, 1.2)); }, 2, 0.26],
  copied: [0.4, (d, q) => { pop(d, q, 620); chime(d, q, 1244.5, 0.6, 0.075, 0.09); }, 1, 0.18],

  // Süre ve uyarı
  last: [0.3, (d, q) => { q.ring(d, [[1240, 0.7, 0.018], [2700, 0.3, 0.01], [620, 0.5, 0.03]]); q.hiss(d, 0.4, 0.002, ['bp', 2200, 1]); }, 1, 0.34],
  ink: [2.6, (d, q) => {
    let a = 0, b = 0;
    for (let i = 0; i < d.length; i++) { const t = i / q.SR, u = min(1, t / 1.5); a += (62 - 8 * u) / q.SR; b += (65.5 - 8 * u) / q.SR; d[i] += tanh((sin(TAU * a) + sin(TAU * b) + 0.5 * sin(TAU * 2 * a)) * 1.6) * u ** 1.6 * (t > 1.5 ? exp(-(t - 1.5) / 0.22) : 1) * 0.7; }
    sweep(d, q, 0, 1.6, (u) => 180 + 700 * u * u, (u) => u ** 1.5 * 1.1, 1);
    q.skin(d, 110, 40, 0.05, 1.5, 0.26, 1.5);
    for (let i = 0; i < 16; i++) pop(d, q, any(170, 420), any(0.15, 0.4), any(1.55, 2.25), 0.02); // taşan mürekkep fokurdar
  }, 1, 0.8, true],
  heart: [0.62, (d, q) => { for (const [at, a] of [[0, 1], [0.21, 0.75]]) { q.skin(d, 95, 54, 0.03, a, 0.06, at); q.ring(d, [[135, a * 0.35, 0.03]], at); } q.crush(d, 2.2); }, 1, 1, true],
  jam: [0.36, (d, q) => { click(d, q, 1050, 1); knock(d, q, 300, 0.5); click(d, q, 1350, 0.8, 0.14); q.ring(d, [[2350, 0.22, 0.05], [3720, 0.12, 0.035]], 0.14); }, 2, 0.54],

  // Haber
  join: [0.5, (d, q) => { pop(d, q, 392, 0.9, 0, 0.035); pop(d, q, 587.3, 1, 0.1, 0.035); chime(d, q, 1174.7, 0.3, 0.1, 0.12); }, 1, 0.29],
  chat: [0.2, (d, q) => { pop(d, q, 660, 0.7, 0, 0.018); pop(d, q, 990, 0.8, 0.055, 0.022); }, 1, 0.17], // sohbette yeni mesaj
  leave: [0.45, (d, q) => { pop(d, q, 523, 0.9, 0, 0.035); pop(d, q, 330, 1, 0.12, 0.05); }, 1, 0.28],
  delivered: [0.95, (d, q) => { for (const [at, a, f] of [[0, 0.35, 470], [0.07, 0.3, 520], [0.15, 0.5, 440], [0.25, 0.6, 480], [0.32, 0.5, 520], [0.4, 0.8, 440]]) knock(d, q, f, a, at); const h = new Float32Array(d.length); brass(h, q, [[0.5, 0.07, 587.3], [0.6, 0.16, 784]], { cut: 2300 }); for (let i = 0; i < d.length; i++) d[i] += h[i] * 0.35; }, 1, 0.16],
  waver: [0.8, (d, q) => { for (let i = 0; i < 8; i++) q.skin(d, 210 - i * 9, 130 - i * 7, 0.014, 0.75 - i * 0.05, 0.035, i * 0.052 + (i % 2) * 0.014); const h = new Float32Array(d.length); brass(h, q, [[0.1, 0.13, 392], [0.26, 0.3, 311.1]], { cut: 1500 }); for (let i = 0; i < d.length; i++) d[i] += h[i] * 0.4; }, 2, 0.34], // bölük sarsıldı
  oath: [1.5, (d, q) => { for (const [at, a] of [[0, 0.8], [0.24, 0.8], [0.48, 1.25]]) { q.skin(d, 150, 70, 0.03, a, 0.13, at); q.hiss(d, a * 0.3, 0.02, ['lp', 800], at); } const h = new Float32Array(d.length); brass(h, q, [[0.48, 0.16, 392], [0.66, 0.6, 587.3]], { cut: 2200 }); for (let i = 0; i < d.length; i++) d[i] += h[i] * 0.42; }, 1, 0.4], // ölümüne diren
  bridge: [0.85, (d, q) => { for (const at of [0, 0.17, 0.34]) { knock(d, q, 610, 0.9, at); q.ring(d, [[1980, 0.3, 0.025]], at); } q.skin(d, 210, 120, 0.02, 1.1, 0.07, 0.52); knock(d, q, 230, 0.9, 0.52); q.hiss(d, 0.5, 0.03, ['lp', 1100], 0.52); }, 2, 0.56],
  rally: [1.25, (d, q) => { for (let i = 0; i < 9; i++) q.skin(d, 230, 150, 0.015, 0.25 + i * 0.07, 0.035, i * 0.045); q.skin(d, 150, 80, 0.03, 1.2, 0.13, 0.42); const v = new Float32Array(d.length), s = floor(0.42 * q.SR); crowd(v, q, { from: 1.2, to: 1.5, len: 0.3, mouth: [640, 1500, 2500], n: 8 }); for (let i = s; i < d.length; i++) d[i] += v[i - s] * 0.5; }, 2, 0.32, true],

  // Geçişler ve törenler
  'curtain-down': [0.55, (d, q) => { sweep(d, q, 0, 0.28, (u) => 1700 - 900 * u, (u) => u ** 1.4 * 1.2, 0.8); q.skin(d, 130, 62, 0.025, 1.3, 0.07, 0.26); q.hiss(d, 0.8, 0.03, ['lp', 700], 0.26); }, 1, 0.6],
  'curtain-up': [0.36, (d, q) => sweep(d, q, 0, 0.34, (u) => 800 + 1500 * u, (u) => hump(min(1, u * 0.8 + 0.2)), 0.8), 1, 0.15],
  beacon: [0.42, (d, q) => { chime(d, q, 1180, 0.6, 0, 0.06); chime(d, q, 1770, 0.55, 0.085, 0.1); }, 1, 0.2], // takım arkadaşı işaret koydu
  'beacon-foe': [0.42, (d, q) => { for (const at of [0, 0.1]) { pop(d, q, 640, 0.8, at, 0.03); chime(d, q, 830, 0.4, at, 0.05); } }, 1, 0.22],
  rewind: [0.5, (d, q) => { sweep(d, q, 0, 0.44, (u) => 900 + 3000 * u * u, hump, 3.2); for (let k = 0; k < 7; k++) click(d, q, 900 + k * 260, 0.5, 0.05 + k * 0.052); pop(d, q, 520, 0.7, 0.42); }, 1, 0.2], // tekrar başlıyor
  iris: [0.52, (d, q) => { sweep(d, q, 0, 0.5, (u) => 380 + 2300 * u ** 1.6, hump, 2.2); pop(d, q, 300, 0.5); }, 1, 0.17],
  fly: [0.62, (d, q) => { sweep(d, q, 0, 0.42, (u) => 1500 + 1300 * u + 350 * sin(u * 38), (u) => hump(u) * (0.65 + 0.35 * sin(u * 62)), 1.1); q.hiss(d, 0.9, 0.012, ['lp', 2400], 0.42); knock(d, q, 280, 0.6, 0.42); }, 2, 0.21],
  gavel: [0.7, (d, q) => { q.skin(d, 420, 235, 0.012, 1, 0.05); knock(d, q, 410, 1); q.ring(d, [[655, 0.35, 0.035], [1120, 0.2, 0.02]]); const far = floor(0.055 * q.SR); for (let i = d.length - 1; i >= far; i--) d[i] += d[i - far] * 0.22; }, 2, 0.87],
  applause: [3.4, (d, q) => {
    const hands = Array.from({ length: 16 }, () => { const g = new Float32Array(floor(0.055 * q.SR)); q.hiss(g, 1, any(0.003, 0.006), ['bp', any(850, 2100), 1.1]); return g; });
    for (let k = 0; k < 620; k++) { const at = any(0, 3.2), a = min(1, at / 0.35) * min(1, (3.3 - at) / 1.7) ** 1.3 * any(0.3, 1), g = hands[k % 16], s = floor(at * q.SR); for (let i = 0; i < g.length; i++) d[s + i] += g[i] * a; }
    const v = new Float32Array(floor(1.4 * q.SR)); // alkışın altından gelen "heey"
    crowd(v, q, { from: 1.15, to: 1.5, len: 0.9, mouth: [700, 1200, 2500], n: 9 });
    for (let i = 0; i < v.length; i++) d[i] += v[i] * 0.22;
  }, 1, 0.36, true],
};
