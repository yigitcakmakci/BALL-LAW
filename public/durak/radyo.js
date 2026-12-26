// Dolmuşun radyosu: elektro sazlı gece diskosu. Re hicaz, düz davul, darbuka ve synth bas.
// Ezgi öbür parçalar gibi yedi heceyi söyler: "kay-be-den ku-ral ko-yar".
import { line, placed, sing7 } from '../music.js';
const { floor, min } = Math, chance = (p) => Math.random() < p;
const CHORDS = { D: { r: 38, t: [62, 66, 69] }, Eb: { r: 39, t: [63, 67, 70] }, Cm: { r: 36, t: [60, 63, 67] }, Gm: { r: 43, t: [62, 67, 70] }, Bb: { r: 34, t: [62, 65, 70] }, F: { r: 41, t: [60, 65, 69] }, A: { r: 45, t: [61, 64, 69] } };
const TUNE = {
  A: [['D', 'D5 D5 F#5:2 G5 F#5 Eb5 D5'], ['Cm', 'C5 C5 Eb5:2 F#5 Eb5 D5 C5'], ['D', 'D5 D5 F#5:2 A5 G5 F#5 G5'], ['Gm', 'Bb5 A5 G5:2 -:4'], ['D', 'D5 D5 F#5:2 G5 F#5 Eb5 D5'], ['Cm', 'C5 C5 Eb5:2 F#5 Eb5 D5 C5'], ['Eb', 'Bb4 C5 D5 Eb5 F#5 Eb5 D5 C5'], ['D', 'Eb5 D5 D5:2 -:4', 'stop']],
  B: [['Gm', 'G5:3 A5 Bb5:4'], ['F', 'A5:3 G5 F5:4'], ['Eb', 'G5:3 F5 Eb5:4'], ['D', 'F#5:3 Eb5 D5:4'], ['Gm', 'Bb5:2 A5 G5 A5:2 Bb5:2'], ['Cm', 'G5:3 F5 Eb5:4'], ['Eb', 'Eb5 F#5 G5 A5 Bb5:2 A5 G5'], ['D', 'A5:2 F#5:2 D5:4', 'rise']],
  C: [['D', 'D4 A4 D4 Bb4 A4 G4 F#4 Eb4'], ['D', 'D4 F#4 G4:2 A4 G4 F#4 G4'], ['Cm', 'C5 Bb4 A4 G4 F#4 Eb4 D4 Eb4'], ['D', 'F#4 D4 D4:2 -:4'], ['D', 'D4 A4 D4 Bb4 A4 G4 F#4 Eb4'], ['Gm', 'G4 A4 Bb4:2 C5 Bb4 A4 G4'], ['Eb', 'Bb4 A4 G4 F#4 Eb4 F#4 G4 A4'], ['D', 'F#4 Eb4 D4:2 -:4', 'stop']],
};
const beats = (text, fn) => [...text].forEach((c, k) => { if (c !== '.') fn(k, c === c.toUpperCase() ? 1 : 0.5); });
const LEAD = [...new Set(Object.values(TUNE).flat().flatMap(([, t]) => line(t).map((n) => n.m).filter(Boolean)))].sort((a, b) => a - b);
export const NEEDS = { yaris: { room: { seconds: 1.4, dark: 0.2, wet: 0.4 }, hits: ['kick', 'snare', 'clap', 'hat', 'hatOpen', 'dum', 'tek', 'ka', 'crash', 'tom', 'zil', 'hey'], plucks: [['saz', LEAD]] } };

// p: heat (hız ve boğuşma, 0-1), son (son düzlük)
function yaris(kit, target) {
  const desk = kit.desk(target, NEEDS.yaris.room), { hit, pluck, synth, saws, swell } = kit, p = { heat: 0.3, son: 0 };
  const davul = desk.strip('Davul', 0.42, { send: 0.06 }), dar = desk.strip('Darbuka', 0.34, { pan: 0.22, send: 0.2 }), zil = desk.strip('Ziller', 0.2, { pan: -0.2, send: 0.12 }), bas = desk.strip('Synth bas', 0.3, { send: 0.02, drive: 2, tone: 2200, pump: true }), saz = desk.strip('Elektro saz', 0.62, { pan: -0.06, send: 0.32, drive: 1.7, tone: 5600 }), genis = desk.strip('Yaylılar', 0.24, { send: 0.45, pump: true }), arp = desk.strip('Arpej', 0.13, { pan: 0.4, send: 0.4, pump: true }), ince = desk.strip('Synth ezgi', 0.2, { pan: 0.1, send: 0.35 }), halk = desk.strip('El çırpma', 0.3, { send: 0.4 });
  const FORM = ['A', 'C', 'A', 'B', 'C', 'B'], DARBUKA = ['X.kxX.k.X.kxX.xk', 'X.xkX.kxX.xkXkxk']; let n = 0, q = 60 / 128 / 4;
  return {
    p, desk,
    step(t) {
      const sec = FORM[floor(n / 8) % FORM.length], i = n % 8, h = p.son ? 1 : p.heat, [name, text, kind] = TUNE[sec][i], c = CHORDS[name], notes = placed(line(text)), stop = kind === 'stop', at = (x) => t + x * 2 * q;
      desk.level(0.3 + 0.05 * h, t, 0.2); q += (60 / (126 + 10 * h + (p.son ? 8 : 0)) / 4 - q) * 0.4; if (sec === 'A') sing7(p, notes, at);
      // Elektro saz: kısa notalar çekilir, uzunların sonu titretilir
      for (const x of notes) { if (!x.m) continue; pluck(saz, 'saz', x.m, at(x.at), x.at % 2 ? 0.72 : 0.95); if (x.d === 2 && h > 0.35) pluck(saz, 'saz', x.m, at(x.at + 1), 0.5); if (x.d >= 3) for (let k = 2; k < x.d * 2; k++) pluck(saz, 'saz', x.m, t + (x.at * 2 + k) * q, 0.34 + 0.03 * k); }
      if (sec === 'B' || h > 0.6) synth(ince, 'lead', t, notes.map((x) => ({ m: x.m && x.m + (sec === 'C' ? 12 : 0), d: x.d * 2 * q, v: 0.75, cut: x.d > 1 ? 0.95 : 0.7 })));
      // Düz davul ve darbuka
      const end = stop ? 8 : 16; for (let x = 0; x < end; x += 4) { hit(davul, 'kick', t + x * q, 1); desk.pump(t + x * q, 0.42); }
      for (const x of [4, 12]) if (x < end) { hit(davul, 'snare', t + x * q, 0.62); hit(halk, 'clap', t + x * q, 0.45 + 0.4 * h); }
      beats(h > 0.5 ? DARBUKA[1] : DARBUKA[0], (x, v) => { if (x < end) hit(dar, x % 8 === 0 ? 'dum' : v < 1 ? 'ka' : 'tek', t + x * q, v * (0.6 + 0.3 * h)); });
      for (let x = 2; x < end; x += 4) hit(zil, 'hatOpen', t + x * q, 0.75); if (h > 0.4) for (let x = 0; x < end; x++) if (x % 4 !== 2) hit(zil, 'hat', t + x * q, x % 2 ? 0.3 : 0.5);
      if (stop) { beats('........X.xXX.X.', (x, v) => hit(dar, v < 1 ? 'ka' : 'tek', t + x * q, v)); if (h > 0.5) hit(halk, 'hey', t + 12 * q, 0.8); }
      // Bas: sekizliklerde oktav zıplar
      synth(bas, 'bas', t, stop ? [{ m: c.r, d: 2 * q, v: 1, cut: 0.7 }, { m: c.r + 12, d: 2 * q, v: 0.8, cut: 0.6 }, { m: c.r, d: 4 * q, v: 1, cut: 0.6 }] : Array.from({ length: 8 }, (_, x) => ({ m: x === 7 && i % 2 ? c.r + 7 : c.r + (x % 2 ? 12 : 0), d: 2 * q, v: x % 2 ? 0.7 : 0.95, cut: 0.62 })));
      // Disko yaylıları
      if (sec === 'B') saws(genis, 'sawtooth', c.t.map((m) => m + 12), t, 15 * q, 0.8, { cut: 1500, to: 2600, attack: 0.06, release: 0.2 }); else if (!stop) for (const x of [6, 14]) if (chance(0.7 + h)) saws(genis, 'sawtooth', c.t.map((m) => m + 12), t + x * q, 1.2 * q, 0.75, { cut: 2600, attack: 0.006, release: 0.1 });
      if (h > 0.25 && !stop) synth(arp, 'arp', t, Array.from({ length: 16 }, (_, x) => ({ m: c.t[[0, 1, 2, 1][x % 4]] + (x % 8 > 3 ? 24 : 12), d: q, v: x % 4 ? 0.5 : 0.8, cut: 0.6 })));
      if (i === 0) hit(zil, 'crash', t, 0.6); if (kind === 'rise') { swell(zil, t + 8 * q, 8 * q, 0.3, 500, 5000); for (let x = 8; x < 16; x++) hit(davul, 'snare', t + x * q, 0.2 + (x - 8) * 0.06); } if (i === 7 && h > 0.6) for (let x = 12; x < 16; x++) hit(dar, 'tek', t + x * q, 0.9, 1 + (x - 12) * 0.08);
      n++; return 16 * q;
    },
  };
}
export const PIECES = { yaris };
void min;
