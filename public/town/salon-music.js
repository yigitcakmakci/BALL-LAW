// Hanın altındaki kumar salonunun parçaları: tango, salon cazı ve ağır çiftetelli. Ezgiler özgündür.
// p.joy (0..1): masalarda heyecan arttıkça yükselir; çalgılar çoğalır, ritim sıkılaşır.
import { DARB, beats, lead, song, strum, under } from './pieces.js';

const KADIFE = {
  A: [['Dm', 'A4:3 F4 A4:2 D5:2'], ['Dm', 'C#5 D5 E5 C#5 D5:4'], ['Gm', 'Bb4:3 G4 Bb4:2 D5:2'], ['A7', 'C#5:2 Bb4 A4 G4:2 E4:2'],
    ['Gm', 'G4:3 A4 Bb4:2 G4:2'], ['Dm', 'F4 G4 A4 D5 A4:4'], ['A7', 'G4 A4 Bb4 A4 G4 F4 E4 C#4'], ['Dm', 'D4:2 A4 F4 D4:2 -:2', 'end']],
  B: [['F', 'C5:3 A4 C5:2 F5:2'], ['C7', 'E5 F5 E5 D5 Bb4:4'], ['C7', 'Bb4:3 G4 Bb4:2 E5:2'], ['F', 'D5:2 C5 Bb4 A4:4'],
    ['Gm', 'Bb4:3 D5 G5:2 F5:2'], ['Dm', 'F5 E5 D5 A4 F5:4'], ['A7', 'E5:2 C#5 E5 G5 E5 C#5 A4'], ['Dm', 'D5:2 A4:2 D5:2 -:2', 'end']],
};
const AVIZE = {
  A: [['Gm7', '- D5 F5 D5 A4:3 Bb4'], ['C7', '- E5 D5 Bb4 G4:4'], ['Fmaj7', '- C5 E5 C5 A4:3 G4'], ['Dm7', 'A4 C5 D5 F5 D5:4'],
    ['Gm7', '- Bb4 D5 F5 G5:2 F5:2'], ['C7', 'E5 D5 C5 Bb4 A4 G4 E4:2'], ['Fmaj7 D7', 'A4:2 C5 A4 F#4:2 A4 C5'], ['Gm7 C7', 'Bb4 A4 G4 E4 F4:2 -:2', 'end']],
  B: [['Cm7', 'Eb5:3 D5 C5:2 G4:2'], ['F7', 'A4 C5 Eb5 D5 C5:4'], ['Bbmaj7', 'D5:3 C5 Bb4:2 F4:2'], ['Bbmaj7', 'A4 Bb4 D5 F5 D5:4'],
    ['Dm7', 'F5:3 E5 D5:2 A4:2'], ['G7', 'B4 D5 F5 E5 D5:4'], ['Gm7', 'Bb4 D5 F5 A5 G5:2 D5:2'], ['C7', 'E5:2 D5 C5 Bb4:2 -:2', 'end']],
};
const IPEK = {
  A: [['D', 'A4:4 Bb4 A4 G4 F#4'], ['D', 'G4:2 F#4 Eb4 D4:4'], ['Eb', 'G4:3 Bb4 A4 G4 F#4 G4'], ['D', 'A4:2 G4 F#4 Eb4 F#4 D4:2'],
    ['Gm', 'Bb4:3 A4 Bb4 C5 D5:2'], ['D', 'C5 Bb4 A4 Bb4 A4:4'], ['Eb', 'G4 A4 Bb4 A4 G4 F#4 Eb4 F#4'], ['D', 'D4:6 -:2', 'end']],
  B: [['Gm', 'D5:4 C5 Bb4 C5 D5'], ['Gm', 'Eb5:2 D5 C5 Bb4:4'], ['Cm', 'C5:3 D5 Eb5 D5 C5 Bb4'], ['D', 'A4 Bb4 C5 Bb4 A4:4'],
    ['Gm', 'Bb4:2 D5:2 C5 Bb4 A4 G4'], ['Cm', 'Eb5:2 D5 C5 Bb4 A4 G4:2'], ['Eb', 'G4 A4 Bb4 C5 Bb4 A4 G4 F#4'], ['D', 'D4:6 -:2', 'end']],
};
const SALON = { seconds: 1.5, dark: 0.22, wet: 0.5 };

// Tango: akordeon keser keser basar, keman ezgiyi alır
const kadife = song({
  room: SALON, tune: KADIFE, form: 'AABA', beat: (p) => 60 / (112 + p.joy * 14) / 2, level: 0.7,
  strips: { keman: ['Keman', 0.27, 0.15, 0.4], akordeon: ['Akordeon', 0.34, -0.3, 0.3], bas: ['Kontrbas', 0.55, 0, 0.12], kanun: ['Kanun', 0.26, 0.45, 0.35], firca: ['Fırça', 0.2, 0.25, 0.2] },
  play(b) {
    const { kit, s, p, at, e, notes, i, take, sec, end, chordAt, first } = b, c = chordAt(0);
    for (const [x, m, v] of end ? [[0, c.r, 0.9], [2, c.f, 0.7], [4, c.r, 0.95]] : [[0, c.r, 0.95], [3, c.f, 0.55], [4, c.r + 12, 0.7], [6, c.f, 0.6]]) kit.pluck(s.bas, 'bas', m, at(x), v);
    for (const x of end ? [0, 2, 4] : [0, 2, 3, 4, 6]) kit.saws(s.akordeon, 'square', c.t, at(x), (x === 3 ? 0.4 : 0.55) * e, x % 4 ? 0.42 : 0.6, { cut: 1500, to: 1100, spread: 7, attack: 0.012, release: 0.05 });
    if (first) lead(b, s.akordeon, 'klarnet', { long: 0.9, short: 0.55, grace: 0.3, v: 0.75 });
    else lead(b, s.keman, 'keman', { up: 0, long: 0.98, short: 0.7, grace: sec === 'B' ? 0.55 : 0.4, v: 0.9 });
    if (take === 3 || p.joy > 0.6) lead(b, s.akordeon, 'klarnet', { long: 0.9, short: 0.7, grace: 0.1, v: 0.45, add: under([2, 4, 5, 7, 9, 10, 1]) });
    if (sec === 'B') [c.t[0], c.t[1], c.t[2], c.t[1] + 12, c.t[2], c.t[1], c.t[0], c.t[2]].forEach((m, k) => kit.pluck(s.kanun, 'kanun', m + 12, at(k), k ? 0.3 : 0.5));
    else if (i % 4 === 3) notes.forEach((x) => x.m && kit.pluck(s.kanun, 'kanun', x.m + 12, at(x.at), 0.36));
    if (!first) beats(b, s.firca, end ? 'x...x...x.......' : 'x...x.x.x...x...', { x: ['firca', 0.6] }, 0.7 + p.joy * 0.3);
  },
});

// Salon cazı: yürüyen bas, fırça, vibrafon ve kısık klarnet
const avize = song({
  room: SALON, tune: AVIZE, form: 'AABA', swing: 0.62, beat: (p) => 60 / (104 + p.joy * 16) / 2, level: 0.86,
  strips: { klarnet: ['Klarnet', 0.24, 0.12, 0.4], vibra: ['Vibrafon', 0.34, -0.35, 0.4], bas: ['Kontrbas', 0.58, 0, 0.1], ride: ['Zil', 0.12, 0.4, 0.2], firca: ['Fırça', 0.2, 0.2, 0.2] },
  play(b) {
    const { kit, s, p, at, i, take, sec, end, chordAt, first } = b, c = chordAt(0), d = chordAt(4), low = (m) => (m > 45 ? m - 12 : m);
    // Yürüyen bas: kök, üçlü, beşli ve sonraki köke yaklaşan ses
    [c.r, low(c.t[1] - 12), d === c ? c.f : d.r, low(d.f + (i % 2 ? -1 : 1))].forEach((m, k) => { if (!(end && k === 3)) kit.pluck(s.bas, 'bas', m, at(k * 2), k ? 0.7 : 0.9); });
    if (first) strum(b, s.vibra, 'vibra', { v: 0.8, from: 9 });
    else if (sec === 'B') { strum(b, s.vibra, 'vibra', { v: 0.7, from: 9 }); lead(b, s.klarnet, 'klarnet', { up: -12, long: 0.9, short: 0.7, grace: 0.25, v: 0.5 }); }
    else lead(b, s.klarnet, 'klarnet', { long: 0.92, short: 0.66, grace: 0.4, v: 0.8 });
    if (!first) for (const x of end ? [0] : i % 2 ? [1, 5] : [3, 6]) (x < 4 ? c : d).t.forEach((m, k) => kit.pluck(s.vibra, 'vibra', m, at(x) + k * 0.008, 0.34));
    for (const x of end ? [0, 2, 3, 4] : [0, 2, 3, 4, 6, 7]) kit.hit(s.ride, 'ride', at(x), x % 4 === 2 ? 0.8 : 0.55);
    for (const x of [2, 6]) kit.hit(s.firca, 'firca', at(x), 0.6 + p.joy * 0.3);
    if (take) for (const x of [0, 4]) kit.hit(s.firca, 'sup', at(x), 0.5);
    if (p.joy > 0.5 && i % 4 === 3) kit.hit(s.firca, 'firca', at(7), 0.7);
  },
});

// Ağır çiftetelli: ney ve ud, altında darbuka, kanun süsler
const ipek = song({
  room: { seconds: 1.9, dark: 0.18, wet: 0.6 }, tune: IPEK, form: 'ABAB', beat: (p) => 60 / (82 + p.joy * 12) / 2, level: 0.86,
  strips: { ney: ['Ney', 0.3, 0.1, 0.5], klarnet: ['Klarnet', 0.22, 0.2, 0.45], ud: ['Lavta', 0.46, -0.35, 0.25], kanun: ['Kanun', 0.26, 0.45, 0.4], bas: ['Kontrbas', 0.5, 0, 0.12], darbuka: ['Darbuka', 0.36, -0.1, 0.2], zil: ['Parmak zili', 0.07, 0.5, 0.3] },
  play(b) {
    const { kit, s, p, at, notes, i, take, sec, end, chordAt, first } = b, c = chordAt(0);
    for (const [x, m, v] of end ? [[0, c.r, 0.9], [4, c.r, 0.8]] : [[0, c.r, 0.95], [3, c.f, 0.5], [4, c.r, 0.7], [7, c.f, 0.45]]) kit.pluck(s.bas, 'bas', m, at(x), v);
    if (first) strum(b, s.ud, 'lavta', { v: 0.95, roll: 0.5, from: 3 });
    else { [c.r + 12, c.t[1], c.t[2], c.t[1], c.r + 12, c.t[2], c.t[1], c.t[2]].forEach((m, k) => { if (!(end && k > 4)) kit.pluck(s.ud, 'lavta', m, at(k), k % 4 ? 0.36 : 0.6); }); lead(b, sec === 'B' ? s.klarnet : s.ney, sec === 'B' ? 'klarnet' : 'ney', { long: 1, short: 0.94, grace: 0.6, v: 0.85 }); }
    if (take > 1) for (const x of notes) if (x.m && x.d >= 2) for (let k = 0; k < x.d * 2; k++) kit.pluck(s.kanun, 'kanun', x.m + 12 + (k % 2 ? -1 : 0), at(x.at + k / 2), 0.26 + k * 0.03);
    if (!first || i > 3) beats(b, s.darbuka, end ? 'D...T...D.......' : i % 2 ? 'D.tkT.T.D.D.T.tk' : 'D...T.T.D.D.T...', DARB, 0.75 + p.joy * 0.25);
    if (take) for (const x of [2, 6]) kit.hit(s.zil, 'zil', at(x), 0.4);
    if (p.joy > 0.5) for (const x of [1, 3, 5, 7]) kit.hit(s.zil, 'zilShut', at(x), 0.4);
  },
});

export const SALON_PIECES = { kadife, avize, ipek };
