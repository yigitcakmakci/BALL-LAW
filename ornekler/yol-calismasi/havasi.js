// Şantiyenin müziği: sol majör, dokuz sekizlik roman havası. Klarnet söyler, tuba yürür, örs ve çubuk işçilerin elindedir.
// Ezgi öbür parçalar gibi yedi heceyi söyler: "kay-be-den ku-ral ko-yar".
import { line, placed, sing7 } from '../../public/music.js';
const { floor, random } = Math, chance = (p) => random() < p;
const CHORDS = { G: { r: 43, f: 38, t: [59, 62, 67] }, C: { r: 36, f: 43, t: [60, 64, 67] }, D: { r: 38, f: 45, t: [57, 62, 66] }, Em: { r: 40, f: 47, t: [59, 64, 67] } }, SCALE = [7, 9, 11, 0, 2, 4, 6];
const TUNE = {
  A: [['G', 'D5 D5 G5:2 E5 D5 C5 D5:2'], ['C', 'C5 C5 E5:2 D5 C5 B4 C5:2'], ['G', 'B4 B4 D5:2 C5 B4 A4 B4:2'], ['D', 'A4 C5 B4 A4:2 -:4', 'stop'], ['G', 'D5 D5 G5:2 E5 D5 C5 D5:2'], ['C', 'C5 C5 E5:2 D5 C5 B4 C5:2'], ['D', 'A4 B4 C5:2 B4 A4 F#4 A4:2'], ['G', 'G4 G4 G4:2 -:5', 'end']],
  B: [['Em', 'G5:3 F#5 E5:2 D5 E5:2'], ['C', 'E5:3 D5 C5:2 B4 C5:2'], ['G', 'D5:3 C5 B4:2 A4 B4:2'], ['D', 'A4:4 D5:2 D5:3'], ['Em', 'G5:3 F#5 E5:2 D5 E5:2'], ['C', 'E5:3 D5 C5:2 B4 A4:2'], ['D', 'F#5:2 E5 D5:2 C5 B4 A4:2'], ['G', 'B4:2 A4 G4:3 -:3', 'stop']],
  C: [['G', 'G5 F#5 G5 A5 G5 F#5 E5 D5:2'], ['G', 'B4 C5 D5 E5 D5 C5 B4 G4:2'], ['C', 'E5 D5 E5 F#5 E5 D5 C5 B4:2'], ['D', 'A4 B4 C5 D5 C5 B4 A4:3'], ['G', 'G5 F#5 G5 A5 G5 F#5 E5 D5:2'], ['Em', 'B4 C5 D5 E5 D5 C5 B4 G4:2'], ['D', 'A4 C5 B4 A4 F#4 G4 A4 D5:2'], ['G', 'G4 G4 G4:2 -:5', 'end']],
};
const near = (m, k) => { const i = SCALE.indexOf(m % 12); if (i < 0) return m; const to = SCALE[(i + k + 7) % 7]; return k < 0 ? m - ((m % 12 - to + 12) % 12) : m + ((to - (m % 12) + 12) % 12); };
export const NEEDS = { santiye: { room: { seconds: 1.1, dark: 0.25, wet: 0.34 }, hits: ['dum', 'tek', 'ka', 'slap', 'anvil', 'cubuk', 'davul', 'clap', 'zil', 'zilShut', 'hey'], plucks: [] } };

// p: heat (boğuşma, 0-1), son (son tur)
function santiye(kit, target) {
  const desk = kit.desk(target, NEEDS.santiye.room), { hit, reed, saws } = kit, p = { heat: 0.2, son: 0 };
  const klarnet = desk.strip('Klarnet', 0.3, { pan: 0.06, send: 0.28 }), ikinci = desk.strip('İkinci klarnet', 0.15, { pan: -0.3, send: 0.3 }), tuba = desk.strip('Tuba', 0.44, { send: 0.06 }), dar = desk.strip('Darbuka', 0.46, { pan: -0.16, send: 0.14 }), ors = desk.strip('Örs', 0.15, { pan: 0.42, send: 0.34 }), cubuk = desk.strip('Çubuk', 0.34, { pan: 0.3, send: 0.16 }), davul = desk.strip('Davul', 0.42, { send: 0.12 }), akor = desk.strip('Akordeon', 0.26, { pan: -0.38, send: 0.2 }), zil = desk.strip('Parmak zili', 0.15, { pan: 0.5, send: 0.3 }), halk = desk.strip('İşçiler', 0.4, { send: 0.4 });
  const FORM = ['A', 'C', 'A', 'B'], GROOVE = ['D...t...D...t.t...', 'D..kt.k.D..kt.tkt.', 'D.tkT.tkD.tkT.TkTk'], FILL = ['D...t...t.t.D.....', 'D..kt.D.t.tkT.TkT.', 'DkDkTktkDkTkTkTkTT']; let n = 0, e = 60 / 212;
  return {
    p, desk,
    step(t) {
      const sec = FORM[floor(n / 8) % 4], i = n % 8, h = p.son ? 1 : p.heat, tight = h > 0.65 ? 2 : h > 0.3 ? 1 : 0, [name, text, kind] = TUNE[sec][i], c = CHORDS[name], notes = placed(line(text)), at = (x) => t + x * e, brk = kind === 'stop' || kind === 'end';
      desk.level(0.36 + 0.07 * h, t, 0.2); e += (60 / (212 + 34 * h + (p.son ? 16 : 0)) - e) * 0.5; if (sec === 'A') sing7(p, notes, at);
      // Klarnet: uzun notaya alttan kayar, hızlanınca süsler
      reed(klarnet, 'klarnet', t, notes.flatMap((x) => { const q = { m: x.m, d: x.d * e, v: (x.at % 2 ? 0.7 : 0.9) * (0.85 + h * 0.15), cut: x.d > 1 ? 0.92 : 0.62, slide: x.d > 1 ? 0.016 : 0.007 }; if (x.m && x.d > 1 && chance(0.35 + h * 0.4)) q.from = near(x.m, -1); return x.m && x.d >= 3 && h > 0.4 ? [{ ...q, d: (x.d - 1) * e, cut: 1 }, { m: near(x.m, 1), d: e / 3, v: 0.7, cut: 1 }, { m: x.m, d: e / 3, v: 0.7, cut: 1 }, { m: near(x.m, 1), d: e / 3, v: 0.7, cut: 0.9 }] : [q]; }));
      if (h > 0.45 || sec === 'B') reed(ikinci, 'klarnet', t, notes.map((x) => ({ m: x.m && near(near(x.m, -1), -1), d: x.d * e, v: 0.8, cut: x.d > 1 ? 0.9 : 0.6 })));
      // Tuba: ikişer ikişer basar, üçlüğe yürür
      if (brk) for (const x of notes) { if (x.m) reed(tuba, 'tuba', at(x.at), [{ m: x.m - 24, d: x.d * e, v: 0.95, cut: 0.7 }]); } else for (const [x, m] of [[0, c.r], [2, c.f], [4, c.r], [6, c.f], ...(h > 0.5 ? [[8, c.f + 2]] : [])]) reed(tuba, 'tuba', at(x), [{ m, d: 1.2 * e, v: x ? 0.75 : 0.95, cut: 0.72 }]);
      [...(i % 4 === 3 ? FILL : GROOVE)[tight]].forEach((x, k) => { if (x !== '.') hit(dar, { D: 'dum', T: 'tek', t: 'tek', k: 'ka' }[x], at(k / 2), { D: 0.95, T: 0.85, t: 0.6, k: 0.34 }[x] * (0.8 + h * 0.2)); });
      // İşçiler: örs vuruşları tartımı sayar, çubuk aralarını doldurur
      for (const [x, v] of brk ? [[5, 0.8], [6, 0.6], [7, 0.9]] : [[2, 0.6], [6, 0.8], ...(h > 0.35 ? [[7.5, 0.4], [8, 0.6]] : [])]) hit(ors, 'anvil', at(x), v, x === 6 || x === 5 ? 1.5 : 1.68); for (const x of [1, 3, 5, 7, 8]) if (chance(0.55 + h * 0.4)) hit(cubuk, 'cubuk', at(x), 0.4);
      hit(davul, 'davul', at(0), 0.85); if (!brk) hit(davul, 'davul', at(4), 0.6); if (h > 0.5) hit(davul, 'davul', at(7), 0.5); if (h > 0.4) for (const x of [2, 6, 8]) hit(halk, 'clap', at(x), 0.3 + h * 0.4);
      if (!brk) for (const x of [1, 3, 5, 7, 8]) saws(akor, 'sawtooth', c.t, at(x), 0.42 * e, 0.75, { cut: 2000, to: 1400, attack: 0.008, release: 0.05 }); if (h > 0.6) for (const [x, q] of [[0, 'zil'], [2, 'zilShut'], [4, 'zil'], [6, 'zilShut'], [7, 'zilShut'], [8, 'zil']]) hit(zil, q, at(x), 0.7);
      if (kind === 'end' && h > 0.45) hit(halk, 'hey', at(6), 0.7); n++; return 9 * e;
    },
  };
}
export const PIECES = { santiye };
