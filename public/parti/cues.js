// Parti oyunlarının düğme ve kart sesleri: over- üzerine gelince, tile- oyun seçilince, press- basınca
const { sin, min, PI, floor } = Math, TAU = PI * 2;
export const tap = (d, q, f, a = 1, at = 0) => { q.ring(d, [[f, a * 0.8, 0.016], [f * 2.1, a * 0.4, 0.01], [f * 3.4, a * 0.2, 0.006]], at); q.hiss(d, a * 0.4, 0.003, ['bp', f * 4, 1], at); };
// Sesi kayan ton: from'dan to'ya, len sn
export const slide = (d, q, from, to, len, a = 1, at = 0, buzz = 0) => { let p = 0; for (let i = floor(at * q.SR), n = floor(len * q.SR), k = 0; k < n && i + k < d.length; k++) { const u = k / n; p += (TAU * (from + (to - from) * u)) / q.SR; d[i + k] += a * min(1, k / 120, (n - k) / (n * 0.35)) * (sin(p) + buzz * sin(p * 2) * 0.6 + buzz * sin(p * 3) * 0.35); } };
export const thud = (d, q, a = 1, at = 0) => { q.skin(d, 150, 70, 0.02, a, 0.05, at); q.hiss(d, a * 0.5, 0.012, ['lp', 900], at); };
export const PARTI_CUES = {
  // KALABALIK: file sapı, tezgâh; seçilince satıcının iki notalı seslenişi
  'over-kalabalik': [0.12, (d, q) => { tap(d, q, 620); q.hiss(d, 0.4, 0.008, ['bp', 1800, 0.8]); }, 2, 0.3],
  'tile-kalabalik': [0.48, (d, q) => { slide(d, q, 392, 400, 0.13, 0.6, 0, 0.7); slide(d, q, 523, 440, 0.26, 0.7, 0.15, 0.7); }, 1, 0.2],
  'press-kalabalik': [0.22, (d, q) => { tap(d, q, 430); thud(d, q, 0.7); }, 2, 0.5],
  // TEK KEPENK: maşanın tezgâha vuruşu; seçilince cızırtı ve servis zili
  'over-kepenk': [0.12, (d, q) => { tap(d, q, 1450, 0.7); tap(d, q, 1900, 0.4, 0.035); }, 2, 0.28],
  'tile-kepenk': [0.5, (d, q) => { q.hiss(d, 0.45, 0.045, ['hp', 3200]); q.ring(d, [[2093, 0.6, 0.08], [4190, 0.2, 0.05]], 0.1); q.ring(d, [[2093, 0.5, 0.06], [4190, 0.2, 0.05]], 0.22); }, 1, 0.24],
  'press-kepenk': [0.25, (d, q) => { thud(d, q, 1); q.hiss(d, 0.35, 0.05, ['hp', 3000], 0.03); }, 2, 0.45],
  // KİRLİ ÇAMAŞIR: tahta mandal; seçilince kalemin iki çiziği
  'over-camasir': [0.12, (d, q) => { tap(d, q, 980, 0.8); tap(d, q, 760, 0.6, 0.03); }, 2, 0.28],
  'tile-camasir': [0.42, (d, q) => { for (const [at, f] of [[0, 2600], [0.13, 3300]]) for (let i = 0; i < 6; i++) q.hiss(d, 0.5, 0.012, ['bp', f, 1.2], at + i * 0.016); tap(d, q, 980, 0.7, 0.27); }, 1, 0.3],
  'press-camasir': [0.22, (d, q) => { tap(d, q, 620); tap(d, q, 820, 0.7, 0.05); thud(d, q, 0.6); }, 2, 0.5],
  // SON KAT: su damlası; seçilince zıplayış ve cup
  'over-sonkat': [0.12, (d, q) => { slide(d, q, 700, 1250, 0.06, 0.7); }, 2, 0.28],
  'tile-sonkat': [0.42, (d, q) => { slide(d, q, 330, 700, 0.12, 0.7); q.hiss(d, 0.8, 0.07, ['bp', 1100, 0.8], 0.17); slide(d, q, 900, 1500, 0.06, 0.5, 0.26); }, 1, 0.35],
  'press-sonkat': [0.22, (d, q) => { slide(d, q, 300, 620, 0.1, 0.8); thud(d, q, 0.6); }, 2, 0.5],
  // YAKARTOP: plastik topun asfaltta sekişi
  'over-yakartop': [0.14, (d, q) => { slide(d, q, 300, 170, 0.05, 1); q.hiss(d, 0.4, 0.015, ['bp', 1900, 1]); }, 2, 0.3],
  'tile-yakartop': [0.42, (d, q) => { for (const [at, k] of [[0, 1], [0.15, 0.7], [0.25, 0.45]]) { slide(d, q, 320, 170, 0.05, k, at); q.hiss(d, 0.4 * k, 0.014, ['bp', 1900, 1], at); } }, 1, 0.35],
  'press-yakartop': [0.24, (d, q) => { q.hiss(d, 0.9, 0.03, ['bp', 1300, 0.8]); slide(d, q, 420, 150, 0.09, 1); }, 2, 0.5],
  // MİNYATÜR GOLF: sopanın topa değişi; seçilince topun çukurda takırdayışı
  'over-golf': [0.1, (d, q) => { tap(d, q, 1500, 0.8); }, 2, 0.28],
  'tile-golf': [0.44, (d, q) => { tap(d, q, 1500); for (const [at, f, k] of [[0.16, 620, 0.9], [0.22, 540, 0.7], [0.265, 480, 0.5], [0.3, 440, 0.35]]) tap(d, q, f, k, at); }, 1, 0.35],
  'press-golf': [0.2, (d, q) => { tap(d, q, 1300); thud(d, q, 0.6); }, 2, 0.5],
  // KAÇAK KAT: tuğlaya mala; seçilince vincin zinciri ve oturan kat
  'over-kacak': [0.12, (d, q) => { q.hiss(d, 0.7, 0.03, ['bp', 2600, 1.2]); tap(d, q, 520, 0.5, 0.02); }, 2, 0.28],
  'tile-kacak': [0.46, (d, q) => { for (const at of [0, 0.05, 0.1, 0.15]) tap(d, q, 1900, 0.35, at); thud(d, q, 1, 0.24); }, 1, 0.38],
  'press-kacak': [0.24, (d, q) => { thud(d, q, 1); tap(d, q, 420, 0.5, 0.03); }, 2, 0.5],
  // GECE FİNALİ: madenî şıngırtı; seçilince borazan
  'over-taht': [0.16, (d, q) => { q.ring(d, [[1760, 0.5, 0.04], [2640, 0.3, 0.03]]); }, 2, 0.24],
  'tile-taht': [0.48, (d, q) => { for (const [at, f] of [[0, 392], [0.1, 392], [0.2, 587]]) slide(d, q, f, f, at > 0.15 ? 0.24 : 0.09, 0.6, at, 0.7); }, 1, 0.24],
  'press-taht': [0.24, (d, q) => { thud(d, q, 0.8); q.ring(d, [[1175, 0.4, 0.06]], 0.02); }, 2, 0.45],
};
