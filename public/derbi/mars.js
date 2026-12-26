// Derbinin müziği: karşılıklı iki tribünün bandosu. Mi minör marş, davul ve trampet; ezgiyi önce soldaki borular söyler,
// sağdakiler karşılık verir. Ezgi öbür parçalar gibi yedi heceyi söyler: "kay-be-den ku-ral ko-yar".
import { line, placed, sing7 } from '../music.js';
const { floor, max } = Math, chance = (p) => Math.random() < p;
const CHORDS = { Em: { r: 40, t: [59, 64, 67] }, C: { r: 36, t: [60, 64, 67] }, G: { r: 43, t: [59, 62, 67] }, Am: { r: 45, t: [60, 64, 69] }, B: { r: 47, t: [59, 63, 66] }, D: { r: 38, t: [57, 62, 66] } };
// [akor, ezgi, tribün (0 sol, 1 sağ, 2 ikisi), tür]
const TUNE = {
  A: [['Em', 'B4 B4 D5:2 B4 A4 G4 A4', 0], ['Em', 'B4:2 G4:2 E4:2 -:2', 0], ['C', 'C5 C5 E5:2 C5 B4 A4 B4', 1], ['G', 'D5:2 B4:2 G4:2 -:2', 1], ['Am', 'C5 C5 E5:2 D5 C5 B4 C5', 0], ['Em', 'B4 B4 D5:2 B4 A4 G4 A4', 1], ['B', 'B4 A4 B4:2 D#5 C5 B4 A4', 2], ['Em', 'G4 F#4 E4:2 -:4', 2, 'stop']],
  B: [['G', 'D5:3 B4 G4:4', 2], ['D', 'F#5:3 E5 D5:4', 2], ['Em', 'E5:3 D5 B4:4', 2], ['C', 'C5:2 D5:2 E5:4', 2], ['Am', 'E5:3 D5 C5:4', 2], ['Em', 'B4:3 A4 G4:4', 2], ['C', 'A4:2 B4:2 C5:2 E5:2', 2], ['B', 'D#5:4 F#5:4', 2, 'rise']],
  C: [['Em', 'E4:2 -:2 E4 G4 A4:2', 0], ['Em', '-:8', 0, 'clap'], ['G', 'G4:2 -:2 G4 A4 B4:2', 1], ['D', '-:8', 1, 'clap'], ['Am', 'A4:2 -:2 A4 B4 C5:2', 0], ['C', '-:8', 0, 'clap'], ['B', 'B4:2 -:2 B4 C5 D#5:2', 1], ['Em', '-:8', 2, 'clap']],
};
const beats = (text, fn) => [...text].forEach((c, k) => { if (c !== '.') fn(k, c === c.toUpperCase() ? 1 : 0.5); });
export const NEEDS = { derbi: { room: { seconds: 2.1, dark: 0.26, wet: 0.5 }, hits: ['davul', 'cubuk', 'kos', 'snare', 'ghost', 'def', 'defSoft', 'clap', 'crash', 'hey'], plucks: [] } };

// p: heat (atak ve tribün, 0-1), lean (hangi takım bastırıyor, -1 sol, 1 sağ), son (altın gol)
function derbi(kit, target) {
  const desk = kit.desk(target, NEEDS.derbi.room), { hit, reed, saws, swell } = kit, p = { heat: 0.3, lean: 0, son: 0 };
  const davul = desk.strip('Davul', 0.5, { send: 0.2 }), trampet = desk.strip('Trampet', 0.34, { pan: 0.12, send: 0.22 }), zil = desk.strip('Zil', 0.17, { pan: -0.15, send: 0.3 }), el = desk.strip('Alkış', 0.4, { send: 0.45 }), ses = desk.strip('Tribün', 0.6, { send: 0.55 }), def = desk.strip('Tef', 0.26, { pan: 0.3, send: 0.2 }), tuba = desk.strip('Tuba', 0.42, { send: 0.1 }), orta = desk.strip('Trombon', 0.27, { send: 0.3 });
  const boru = [-1, 1].map((s) => [desk.strip(s < 0 ? 'Sol borular' : 'Sağ borular', 0.3, { pan: s * 0.5, send: 0.35 }), desk.strip(s < 0 ? 'Sol ikinci' : 'Sağ ikinci', 0.19, { pan: s * 0.7, send: 0.4 })]);
  const FORM = ['C', 'A', 'B', 'A'], DAVUL = ['X.......X.......', 'X.....x.X...x...', 'X..x..x.X.x.x.x.'], ROLL = ['', '....X..x....X..x', 'x.xxX.xxx.xxX.xx'], CLAP = 'X...X...X.X.X...'; let n = 0, q = 60 / 112 / 4, bar = { t: 0, q, n: 0 }, past = bar;
  return {
    p, desk, beat: (now) => { const b = now >= bar.t ? bar : past; return b.n * 4 + (now - b.t) / (4 * b.q); },
    step(t) {
      const sec = FORM[floor(n / 8) % FORM.length], i = n % 8, h = p.son ? 1 : p.heat, tight = h > 0.6 ? 2 : h > 0.25 ? 1 : 0, [name, text, who, kind] = TUNE[sec][i], c = CHORDS[name], notes = placed(line(text)), stop = kind === 'stop', clap = kind === 'clap', at = (x) => t + x * 2 * q;
      desk.level(0.3 + 0.05 * h, t, 0.2); q += (60 / (108 + 16 * h + (p.son ? 6 : 0)) / 4 - q) * 0.35; past = bar; bar = { t, q, n }; if (sec === 'A') sing7(p, notes, at);
      for (const s of [0, 1]) for (const b of boru[s]) b.level.gain.setTargetAtTime(b.vol * (0.82 + 0.4 * max(-0.5, (s ? 1 : -1) * p.lean)), t, 0.4);
      // Davul ve trampet
      if (clap) { beats(CLAP, (x, v) => { hit(el, 'clap', t + x * q, v * (0.55 + 0.45 * h)); hit(davul, 'cubuk', t + x * q, 0.6); }); if (h > 0.3) for (const x of [12, 14]) hit(ses, 'hey', t + x * q, 0.4 + 0.5 * h, x > 12 ? 1.05 : 1); hit(davul, 'kos', t, 0.8); } else beats(stop ? 'X..X..X.........' : DAVUL[tight], (x, v) => hit(davul, x % 8 ? 'davul' : 'kos', t + x * q, v * (0.7 + 0.3 * h)));
      if (!stop) beats(ROLL[tight], (x, v) => hit(trampet, v < 1 ? 'ghost' : 'snare', t + x * q, v * (0.45 + 0.45 * h))); else { for (let x = 8; x < 16; x++) hit(trampet, 'ghost', t + x * q, 0.3 + (x - 8) * 0.08); if (h > 0.35) hit(ses, 'hey', t + 8 * q, 0.5 + 0.5 * h); }
      if (!stop && !clap) for (let x = 2; x < 16; x += tight > 1 ? 2 : 4) hit(def, x % 4 === 2 ? 'def' : 'defSoft', t + x * q, x % 4 === 2 ? 0.55 + 0.35 * h : 0.4);
      if (i === 0 || (h > 0.7 && i === 4)) hit(zil, 'crash', t, 0.8); if (tight > 1 && !stop) for (const x of [4, 12]) hit(el, 'clap', t + x * q, 0.4);
      if (kind === 'rise') { swell(zil, t + 8 * q, 8 * q, 0.3, 500, 4200); for (let x = 8; x < 16; x++) hit(trampet, 'snare', t + x * q, 0.2 + (x - 8) * 0.07); }
      // Borular: ezgiyi sırası gelen tribün söyler, coşunca ikinci ses katılır
      const sing = (up, v) => notes.map((x) => ({ m: x.m && x.m + up, d: x.d * 2 * q, v: (x.at % 2 ? 0.74 : 0.95) * v, cut: x.d > 1 ? 0.9 : 0.74, from: x.m && x.d > 1 && chance(0.12 + h * 0.2) ? x.m + up - 1 : undefined })), low = (m) => m && [...c.t, ...c.t.map((x) => x + 12)].filter((x) => x < m - 2).pop();
      for (const s of who === 2 ? [0, 1] : [who]) { reed(boru[s][0], 'boru', t, sing(0, 0.72 + 0.28 * h)); if (h > 0.35 || who === 2) reed(boru[s][1], 'boru', t + 0.012, notes.map((x) => ({ m: low(x.m), d: x.d * 2 * q, v: 0.7, cut: x.d > 1 ? 0.88 : 0.7 }))); if (h > 0.75 && sec === 'B') reed(boru[s][1], 'boru', t + 0.02, sing(12, 0.4)); }
      // Tuba yürür, trombonlar arada vurur
      const walk = stop ? [[0, 1.5], [0, 1.5], [0, 3]] : clap ? [[0, 2], [null, 6]] : [[0, 2], [7, 2], [0, 2], [i % 2 ? 5 : 7, 2]]; reed(tuba, 'tuba', t, walk.map(([m, d]) => ({ m: m === null ? null : c.r + (m === 7 ? -5 : m) + (c.r < 40 ? 12 : 0), d: d * 2 * q, v: 0.9, cut: 0.72 })));
      if (sec === 'B') saws(orta, 'sawtooth', c.t.map((m) => m - (m > 64 ? 12 : 0)), t, 14 * q, 0.8, { cut: 700, to: 1500, attack: 0.05, release: 0.14 }); else if (!stop && !clap && tight) for (const x of [2, 6]) saws(orta, 'sawtooth', c.t, at(x), 1.1 * q, 0.7, { cut: 1500, attack: 0.012, release: 0.07 });
      n++; return 16 * q;
    },
  };
}
export const PIECES = { derbi };
