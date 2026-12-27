// PvP'nin silah ve isabet sesleri: her silahın kendi patlaması, ete ve duvara giren mermi, eleme. Biçimi noises.js ile aynıdır.
const { random } = Math, any = (a, b) => a + random() * (b - a);
// Patlama: barutun çatlaması, gövdenin vurması ve karanlıkta kalan kuyruk
const blast = (d, q, { crack, body, low, tail, hard }) => {
  q.hiss(d, 1, crack[0], ['hp', crack[1], 0.7]); q.hiss(d, 1.1, body[0], ['bp', body[1] * any(0.92, 1.08), 0.6]); q.skin(d, low[0], low[1], low[2], 1.4, low[3]); q.hiss(d, tail[0], tail[1], ['lp', tail[2], 0.7], 0.012);
  q.crush(d, hard);
};
// Metalin yerine oturması: pompa ve sürgü
const clack = (d, q, at, a, f = 1) => { q.hiss(d, a, 0.007, ['bp', 2300 * f, 0.9], at); q.ring(d, [[860 * f, 0.5 * a, 0.016], [1740 * f, 0.35 * a, 0.01], [3100 * f, 0.15 * a, 0.006]], at); q.skin(d, 210, 120, 0.01, 0.4 * a, 0.02, at); };

export const SHOTS = {
  'gun-pistol': [0.42, (d, q) => blast(d, q, { crack: [0.003, 2300], body: [0.018, 1150], low: [230, 66, 0.016, 0.042], tail: [0.22, 0.05, 900], hard: 1.7 }), 3, 0.3],
  'gun-smg': [0.26, (d, q) => blast(d, q, { crack: [0.0025, 2900], body: [0.011, 1500], low: [250, 82, 0.012, 0.026], tail: [0.16, 0.03, 1100], hard: 1.6 }), 5, 0.22],
  'gun-rifle': [0.46, (d, q) => blast(d, q, { crack: [0.0042, 2500], body: [0.017, 1700], low: [220, 58, 0.014, 0.046], tail: [0.26, 0.06, 1000], hard: 2.1 }), 4, 0.34],
  'gun-shotgun': [0.75, (d, q) => { blast(d, q, { crack: [0.005, 1500], body: [0.045, 700], low: [165, 41, 0.026, 0.11], tail: [0.42, 0.085, 720], hard: 2.6 }); clack(d, q, 0.33, 0.34, 0.8); clack(d, q, 0.45, 0.4, 1); }, 2, 0.56],
  'gun-sniper': [1.15, (d, q) => { blast(d, q, { crack: [0.007, 2100], body: [0.03, 1300], low: [190, 37, 0.024, 0.13], tail: [0.4, 0.13, 640], hard: 2.8 }); q.hiss(d, 0.24, 0.05, ['lp', 900, 0.7], 0.16); q.hiss(d, 0.13, 0.07, ['lp', 600, 0.7], 0.31); clack(d, q, 0.5, 0.26, 1.15); clack(d, q, 0.68, 0.3, 0.9); }, 2, 0.66],
  // Vurdum, vuruldum, düşürdüm
  struck: [0.2, (d, q) => { q.skin(d, 390, 128, 0.009, 1.1, 0.026); q.hiss(d, 0.8, 0.0055, ['bp', 2700, 0.8]); q.ring(d, [[2350, 0.28, 0.009]]); q.crush(d, 1.5); }, 3, 0.32],
  wound: [0.42, (d, q) => { q.skin(d, 170, 47, 0.02, 1.4, 0.085); q.hiss(d, 0.9, 0.022, ['lp', 1100, 0.7]); q.ring(d, [[312, 0.35, 0.03]]); q.crush(d, 2); }, 3, 0.44],
  down: [0.95, (d, q) => { q.hiss(d, 1, 0.009, ['bp', 1900, 0.7]); q.skin(d, 260, 60, 0.02, 1, 0.05); q.skin(d, 120, 36, 0.05, 1.5, 0.15, 0.035); q.hiss(d, 0.5, 0.05, ['lp', 700, 0.7], 0.035); q.crush(d, 2.2); }, 2, 0.52],
  // Duvar ve yere düşen kovan
  chip: [0.2, (d, q) => { q.hiss(d, 1, 0.007, ['bp', any(2400, 3600), 0.8]); q.ring(d, [[any(1500, 2600), 0.4, 0.014], [any(3200, 4300), 0.2, 0.01]]); q.skin(d, 240, 120, 0.01, 0.5, 0.016); q.hiss(d, 0.2, 0.03, ['hp', 3000, 0.7], 0.01); }, 5, 0.16],
  shell: [0.26, (d, q) => { let at = 0; for (const a of [1, 0.55, 0.3]) { q.ring(d, [[any(3900, 5300), a, 0.018], [any(6200, 7600), 0.4 * a, 0.01]], at); at += any(0.045, 0.09); } }, 4, 0.05],
};
