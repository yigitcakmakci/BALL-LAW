// Handaki müzisyenler için parçalar: iki ekip, her birinden bir ağır, bir oynak, bir halka havası.
// Ezgiler özgündür. p.joy (0..1): halaydaki zincir uzadıkça artar; hız, süs ve kalabalık onunla çoğalır.
import { line, placed } from '../music.js';

const note = (n) => line(n)[0].m, chance = (p) => Math.random() < p;
const chords = new Map();
// r: bas, f: beşlisi, t: ortadaki üç ses (yedililerde kök yerine yedinci ses)
function chord(name) {
  if (!chords.has(name)) {
    const [, root, minor, more] = /^([A-G][#b]?)(m?)(7|maj7)?$/.exec(name), pc = note(`${root}4`) % 12, low = (p, from) => from + ((p - from) % 12 + 12) % 12, r = low(pc, 36);
    chords.set(name, { r, f: r > 42 ? r - 5 : r + 7, t: [more ? (more === '7' ? 10 : 11) : 0, minor ? 3 : 4, 7].map((k) => low((pc + k) % 12, 54)).sort((a, b) => a - b) });
  }
  return chords.get(name);
}

// --- ezgiler: her ölçü [akor ya da iki akor, notalar (sekizlik), özel durum] ----------------

const KOZ = {
  A: [['Dm', 'D4:2 A4:3 G4 A4 B4'], ['Dm C', 'C5:2 B4 A4 G4:4'], ['C', 'E4:2 G4:3 F4 G4 A4'], ['Dm', 'F4:2 E4 F4 D4:4'],
    ['Dm', 'D4:2 A4:3 G4 A4 B4'], ['G', 'C5 B4 D5:2 B4:4'], ['C', 'C5:2 B4 A4 G4:2 F4 E4'], ['Dm', 'E4 F4 D4:6', 'end']],
  B: [['F', 'C5:3 D5 C5:2 A4:2'], ['C', 'B4 C5 B4 A4 G4:4'], ['Dm', 'A4:3 B4 A4:2 F4:2'], ['C', 'G4 A4 G4 F4 E4:4'],
    ['F', 'F4:2 A4:2 C5:3 D5'], ['G', 'E5:2 D5 C5 B4:4'], ['C', 'C5:2 B4 A4 G4 F4 E4 C4'], ['Dm', 'D4:8', 'end']],
};
const KASIK = {
  A: [['G', 'D5 D5 E5 D5 B4 C5 D5:2'], ['G', 'B4 C5 D5 B4 A4 B4 G4:2'], ['F', 'C5 C5 D5 C5 A4 B4 C5:2'], ['G', 'B4 A4 G4 A4 B4 D4 G4:2'],
    ['G', 'D5 D5 E5 D5 B4 C5 D5:2'], ['C', 'E5 D5 C5 E5 D5 B4 C5:2'], ['F', 'C5 B4 A4 C5 B4 A4 F4 A4'], ['G', 'G4 D4 G4:2 G4:2 -:2', 'end']],
  B: [['C', 'E5:2 G5 E5 D5 C5 E5:2'], ['G', 'D5:2 E5 D5 B4 A4 B4:2'], ['F', 'C5:2 D5 C5 A4 G4 A4:2'], ['G', 'B4 C5 D5 E5 D5:4'],
    ['C', 'E5:2 G5 E5 D5 C5 E5:2'], ['G', 'D5:2 F5 D5 B4 G4 D5:2'], ['F', 'C5 D5 C5 A4 F4 A4 C5 A4'], ['G', 'G4:2 B4 A4 G4:2 -:2', 'end']],
};
const OMUZ = {
  A: [['Dm', 'A4:2 A4 Bb4 A4 G4 F4 G4'], ['Dm', 'A4:2 G4 F4 Eb4:2 F4:2'], ['Cm', 'G4:2 G4 A4 G4 F4 Eb4 F4'], ['Dm', 'F4 Eb4 D4:2 D4:4'],
    ['Dm', 'D5:2 D5 C5 Bb4 C5 D5 C5'], ['Bb Dm', 'Bb4:2 C5 Bb4 A4:4'], ['Cm', 'G4 A4 Bb4 A4 G4 F4 Eb4 F4'], ['Dm', 'D4:2 D4:2 D4:2 -:2', 'end']],
  B: [['Dm', 'D5:4 C5 D5 Eb5 D5'], ['Cm', 'C5:4 Bb4 C5 D5 C5'], ['Bb', 'Bb4:4 A4 Bb4 C5 Bb4'], ['Dm', 'A4 Bb4 A4 G4 A4:4'],
    ['Dm', 'D5:2 F5:2 Eb5 D5 C5 D5'], ['Cm', 'Eb5:2 C5:2 D5 C5 Bb4 C5'], ['Gm', 'Bb4 A4 G4 A4 Bb4 G4 F4 Eb4'], ['Dm', 'D4:2 D4:2 D4:2 -:2', 'end']],
};
const OCAK = {
  A: [['Am', 'A4:2 B4 C5:2 B4'], ['G', 'A4:2 G4 E4:3'], ['Am', 'A4:2 B4 C5:2 D5'], ['Em', 'E5:3 B4:3'],
    ['F', 'C5:2 D5 E5:2 C5'], ['G', 'D5:2 B4 G4:3'], ['F G', 'A4:2 C5 B4:2 G4'], ['Am', 'A4:5 -', 'end']],
  B: [['C', 'E5:2 D5 E5:2 G5'], ['G', 'D5:3 B4:3'], ['Am', 'C5:2 B4 C5:2 E5'], ['Em', 'B4:3 G4:3'],
    ['F', 'A4:2 C5 F5:2 E5'], ['C', 'E5:2 D5 C5:3'], ['G', 'B4:2 C5 D5:2 B4'], ['Am', 'A4:5 -', 'end']],
};
const FICI = {
  A: [['Dm', 'D4 F4 A4 D5:2 C5'], ['Dm', 'A4 B4 A4 G4 F4 E4'], ['C', 'E4 G4 C5 E5:2 D5'], ['C', 'C5 B4 A4 G4 F4 E4'],
    ['Dm', 'D4 F4 A4 D5:2 E5'], ['G', 'F5 E5 D5 B4:2 G4'], ['C', 'A4 C5 B4 G4 E4 C4'], ['Dm', 'D4:2 E4 D4:3', 'end']],
  B: [['F', 'F5 E5 F5 C5:2 A4'], ['C', 'E5 D5 E5 C5:2 G4'], ['Dm', 'D5 E5 D5 A4 B4 C5'], ['C', 'B4 A4 G4 E4:3'],
    ['F', 'F5 E5 F5 G5 F5 E5'], ['G', 'D5 E5 D5 B4:2 G4'], ['C', 'C5 D5 C5 A4 G4 E4'], ['Dm', 'F4 E4 C4 D4:3', 'end']],
};
const HALKA = {
  A: [['Em', 'E4 E4 G4 A4 B4:2 B4:2'], ['D', 'A4 B4 A4 G4 F#4:2 D4:2'], ['Em', 'E4 E4 G4 A4 B4:2 E5:2'], ['D Em', 'D5 B4 A4 F#4 E4:4'],
    ['G', 'B4:2 D5 B4 A4 B4 G4:2'], ['D', 'A4:2 B4 A4 F#4 A4 D4:2'], ['Em D', 'E4 G4 F#4 A4 G4 B4 A4 F#4'], ['Em', 'E4:2 E4:2 E4:2 -:2', 'end']],
  B: [['G', 'D5:2 D5 E5 D5 B4 G4 B4'], ['A', 'A4:2 C#5 D5 C#5 A4 E4 A4'], ['Em', 'B4:2 B4 C#5 D5:2 E5:2'], ['Bm', 'F#5 E5 D5 C#5 B4:4'],
    ['G', 'D5:2 G5 F#5 E5 D5 B4 D5'], ['A', 'C#5:2 E5 D5 C#5 B4 A4 C#5'], ['Em D', 'B4 G4 E4 G4 F#4 A4 D5 B4'], ['Em', 'E5:2 E4:2 E4:2 -:2', 'end']],
};

// --- ortak iskelet -------------------------------------------------------------------

// strips: { kısa ad: [görünen ad, güç, yön, yankı] }. play her ölçüde bir kez çağrılır, form: A/B sırası
export function song({ room, strips, tune, form = 'AABA', units = 8, beat, swing = 0, level = 0.6, play }) {
  return (kit, target) => {
    const desk = kit.desk(target, room), p = { joy: 0.3 }, s = {};
    for (const [k, [name, vol, pan, send]] of Object.entries(strips)) s[k] = desk.strip(name, vol, { pan, send });
    let n = 0, e = 0;
    desk.level(level);
    return {
      p, desk,
      strips: () => Object.values(s),
      step(t) {
        const take = Math.floor(n / 8) % form.length, sec = form[take], i = n % 8, [names, text, kind] = tune[sec][i], notes = placed(line(text));
        const [c1, c2 = c1] = names.split(' ').map(chord), want = beat(p);
        e = e ? e + (want - e) * 0.5 : want;
        // swing: ikişerli ya da üçerli kümenin ilk sekizliği uzar, sonuncusu kısalır
        const group = units === 6 ? 3 : 2, at = (x) => { const w = Math.floor(x / group) * group, r = (x - w) / group; return t + (w + group * (r + swing * Math.sin(Math.PI * r) * 0.5)) * e; };
        play({ kit, s, p, t, e, at, i, take, sec, notes, kind, end: kind === 'end', first: n < 8, chordAt: (x) => (x < units / 2 ? c1 : c2), last: take === form.length - 1 });
        n++;
        return units * e;
      },
    };
  };
}

// Nefesli ya da yaylı ezgi. grace: uzun notaya komşusundan kayma olasılığı
export function lead({ kit, at, t, notes }, strip, name, { up = 0, v = 0.85, long = 0.94, short = 0.78, grace = 0.2, add = null } = {}) {
  kit.reed(strip, name, t, notes.map((x) => ({
    m: x.m && x.m + up + (add ? add(x.m) : 0), d: at(x.at + x.d) - at(x.at), v: v * (x.at % 2 ? 0.8 : 1), cut: x.d > 1 ? long : short, slide: x.d > 1 ? 0.016 : 0.008,
    ...(x.m && x.d > 1 && chance(grace) && { from: x.m + up + (add ? add(x.m) : 0) + (chance(0.6) ? 2 : -2) }),
  })));
}
// Telli çalgının ezgisi; uzun notayı tekrar tekrar vurarak sürdürür
export function strum({ kit, at, notes }, strip, name, { up = 0, v = 0.8, roll = 0.5, from = 2 } = {}) {
  for (const x of notes) if (x.m) for (let q = 0; q < x.d; q += roll) if (!q || x.d >= from) kit.pluck(strip, name, x.m + up, at(x.at + q), v * (q ? 0.42 + (q % 1 ? 0 : 0.12) : x.at % 2 ? 0.8 : 1));
}
export const beats = ({ kit, at }, strip, pattern, map, v = 1) => [...pattern].forEach((c, k) => { if (map[c]) kit.hit(strip, map[c][0], at(k / 2), map[c][1] * v); });
// Dizideki üçlü altı: ikinci ses için
export const under = (scale) => (m) => { const at = scale.indexOf(((m % 12) + 12) % 12), to = scale[(at + scale.length - 2) % scale.length]; return at < 0 ? -3 : -(((m - to) % 12 + 12) % 12); };

export const DARB = { D: ['dum', 0.95], T: ['tek', 0.8], t: ['tek', 0.5], k: ['ka', 0.36], S: ['slap', 0.8] };
const BEND = { D: ['bendir', 0.95], d: ['bendir', 0.55], T: ['bendirTek', 0.8], t: ['bendirTek', 0.42] };
const crowdOf = ({ kit, s, at, p, end, i, units = 8 }, claps) => {
  if (p.joy > 0.35) for (const x of claps) kit.hit(s.halk, 'clap', at(x), 0.35 + p.joy * 0.5);
  if (end && p.joy > 0.2) kit.hit(s.halk, 'hey', at(units - 2), 0.5 + p.joy * 0.5);
  if (!end && i % 4 === 3 && p.joy > 0.7) kit.hit(s.halk, 'hey', at(units - 2), p.joy * 0.6, 0.94);
};

const HAN = { seconds: 1.1, dark: 0.2, wet: 0.5 };

const koz = song({
  room: { seconds: 1.8, dark: 0.16, wet: 0.6 }, tune: KOZ, beat: (p) => 60 / (70 + p.joy * 10) / 2, swing: 0.06, level: 1.15,
  strips: { saz: ['Bağlama', 0.44, -0.3, 0.3], klarnet: ['Klarnet', 0.24, 0.12, 0.45], kanun: ['Kanun', 0.3, 0.45, 0.4], bas: ['Bas', 0.42, 0, 0.12], def: ['Bendir', 0.4, -0.1, 0.25] },
  play(b) {
    const { kit, s, at, e, notes, i, take, sec, end, chordAt, first } = b, c = chordAt(0), d = chordAt(4);
    // Bağlama: kökten yukarı kırık akor, boş tel hep tınlar
    [c.r, c.t[0], c.t[1], c.t[2], d.r + 12, d.t[1], d.t[2], d.t[1]].forEach((m, k) => { if (!(end && k > 5)) kit.pluck(s.saz, 'saz', m < 38 ? m + 12 : m, at(k), [0.75, 0.4, 0.45, 0.55, 0.6, 0.42, 0.5, 0.36][k]); });
    kit.pluck(s.bas, 'bas', c.r, at(0), 0.8); if (!end) kit.pluck(s.bas, 'bas', d.f, at(5), 0.5);
    if (take === 0 && i < 4) strum(b, s.saz, 'saz', { v: 0.95, from: 3, roll: 0.5 });
    else lead(b, s.klarnet, 'klarnet', { long: 1, short: 0.98, grace: 0.55, v: sec === 'B' ? 0.9 : 0.8 });
    if (take || i > 3) beats(b, s.def, i % 2 ? 'D.....t.D...t.t.' : 'D.....t...d.t...', BEND, 0.8);
    if (sec === 'B' || take === 3) for (const x of notes) if (x.m && x.d >= 3) for (let k = 0; k < x.d * 2 - 1; k++) kit.pluck(s.kanun, 'kanun', x.m + 12 + (k % 2 ? -2 : 0), at(x.at + 0.5 + k / 2), 0.28 + k * 0.04);
    else if (x.m && x.at === 0) kit.pluck(s.kanun, 'kanun', x.m + 12, at(0), 0.5);
    if (end) d.t.forEach((m, k) => kit.pluck(s.kanun, 'kanun', m + 12, at(6) + k * 0.05 * (1 + e), 0.5));
  },
});

const kasik = song({
  room: HAN, tune: KASIK, form: 'AABBA', beat: (p) => 60 / (112 + p.joy * 22) / 2, level: 0.76,
  strips: { saz: ['Bağlama', 0.46, -0.3, 0.2], klarnet: ['Klarnet', 0.3, 0.15, 0.3], kanun: ['Kanun', 0.3, 0.5, 0.3], bas: ['Bas', 0.5, 0, 0.1], kasik: ['Kaşık', 0.34, 0.4, 0.15], darbuka: ['Darbuka', 0.39, -0.12, 0.15], halk: ['Handakiler', 0.4, 0, 0.45] },
  play(b) {
    const { kit, s, p, at, notes, i, take, sec, end, chordAt, first, last } = b, c = chordAt(0);
    strum(b, s.saz, 'saz', { up: sec === 'B' ? -12 : 0, v: 0.9 });
    if (take) lead(b, s.klarnet, 'klarnet', { long: 0.8, short: 0.6, grace: 0.3 + p.joy * 0.3, v: 0.85 });
    if (!end) for (const [x, m] of [[0, c.r], [3, c.r], [4, c.f], [6, c.r]]) kit.pluck(s.bas, 'bas', m, at(x), x ? 0.6 : 0.9);
    else for (const x of [0, 2, 4]) kit.pluck(s.bas, 'bas', c.r, at(x), 0.9);
    if (!end) for (const x of [1, 3, 5, 7]) c.t.forEach((m, k) => kit.pluck(s.kanun, 'kanun', m + 12, at(x) + k * 0.006, 0.34));
    if (last || p.joy > 0.6) for (const x of notes) if (x.m && x.d > 1) kit.pluck(s.kanun, 'kanun', x.m + 12, at(x.at), 0.55);
    beats(b, s.kasik, end ? 'x.x.x.x.x.......' : i % 2 ? 'x.xxx.x.x.xxx.xx' : 'x.x.x.xxx.x.xxx.', { x: ['kasik', 0.75] });
    if (!first || i > 3) beats(b, s.darbuka, end ? 'D...D...D...tkTk' : i % 4 === 3 ? 'D.tkT.t.DkDkT.tk' : 'D..tT.t.D.D.T.t.', DARB, 0.85 + p.joy * 0.15);
    crowdOf(b, [2, 6]);
  },
});

const omuz = song({
  room: HAN, tune: OMUZ, form: 'AABAB', beat: (p) => 60 / (92 + p.joy * 46) / 2, level: 0.52,
  strips: { davul: ['Davul', 0.5, 0, 0.18], zurna: ['Zurna', 0.25, 0.12, 0.35], dem: ['Dem tutan zurna', 0.1, -0.3, 0.35], klarnet: ['Klarnet', 0.36, 0.2, 0.3], saz: ['Bağlama', 0.6, -0.4, 0.2], bas: ['Bas', 0.4, 0, 0.1], halk: ['Halaydakiler', 0.55, 0, 0.4] },
  play(b) {
    const { kit, s, p, t, e, at, i, take, sec, end, chordAt } = b, c = chordAt(0), loud = take >= 2 || p.joy > 0.55;
    // Davul: düm tokmakla, tekler ince çubukla
    beats(b, s.davul, end ? 'D...D...D...c.cc' : ['D..cc.c.D.c.D.c.', 'D..cc.c.D.ccD.cc'][i % 2], { D: ['davul', 1], c: ['cubuk', 0.42] }, 0.85 + p.joy * 0.15);
    if (p.joy > 0.6 && !end) for (const x of [1.5, 3.5, 5.5]) kit.hit(s.davul, 'cubuk', at(x), 0.3);
    strum(b, s.saz, 'saz', { v: 0.85, up: sec === 'B' ? -12 : 0 });
    if (loud) lead(b, s.zurna, 'zurna', { long: 0.96, short: 0.84, grace: 0.45, v: 0.85 }); else if (take || i > 3) lead(b, s.klarnet, 'klarnet', { long: 0.9, short: 0.7, grace: 0.4 });
    if (loud && !end) kit.reed(s.dem, 'zurna2', t, [{ m: 62, d: 8 * e, v: 0.7, cut: 1 }]);
    for (const x of end ? [0, 2, 4] : [0, 3, 4, 6]) kit.pluck(s.bas, 'bas', x === 3 ? c.f : c.r, at(x), x ? 0.6 : 0.9);
    crowdOf(b, end ? [0, 2, 4] : [0, 4]);
  },
});

const ocak = song({
  room: { seconds: 1.9, dark: 0.15, wet: 0.6 }, tune: OCAK, form: 'ABAB', units: 6, beat: (p) => 0.262 - p.joy * 0.03, level: 1.15,
  strips: { lavta: ['Lavta', 0.46, -0.25, 0.3], flut: ['Flüt', 0.24, 0.25, 0.5], keman: ['Keman', 0.17, -0.1, 0.5], bendir: ['Bendir', 0.24, 0.1, 0.25] },
  play(b) {
    const { kit, s, at, i, take, sec, end, chordAt, first } = b, c = chordAt(0), d = chordAt(3);
    [c.r + 12, c.t[0], c.t[1], d.f + 12, d.t[2], d.t[1]].forEach((m, k) => { if (!(end && k > 3)) kit.pluck(s.lavta, 'lavta', m, at(k), [0.85, 0.42, 0.5, 0.62, 0.52, 0.42][k]); });
    if (first) strum(b, s.lavta, 'lavta', { up: 0, v: 0.9, from: 9 });
    else if (sec === 'A') { lead(b, s.flut, 'flut', { long: 1, short: 0.95, grace: 0.35 }); lead(b, s.keman, 'keman', { long: 1, short: 0.98, grace: 0.1, v: 0.6, add: under([9, 11, 0, 2, 4, 5, 7]) }); }
    else if (take === 1) lead(b, s.keman, 'keman', { up: 0, long: 1, short: 0.98, grace: 0.4 });
    else { lead(b, s.flut, 'flut', { long: 1, short: 0.95, grace: 0.3 }); lead(b, s.keman, 'keman', { up: -12, long: 1, short: 0.98, v: 0.75 }); }
    if (take) beats(b, s.bendir, i % 2 ? 'D.....d...t.' : 'D.....t.....', BEND, 0.75);
  },
});

const fici = song({
  room: HAN, tune: FICI, form: 'AABBA', units: 6, swing: 0.1, beat: (p) => 60 / (104 + p.joy * 22) / 3, level: 0.6,
  strips: { keman: ['Keman', 0.31, 0.15, 0.3], flut: ['Flüt', 0.27, 0.4, 0.35], lavta: ['Lavta', 0.5, -0.35, 0.15], bendir: ['Bendir', 0.38, -0.05, 0.15], tef: ['Tef', 0.36, 0.5, 0.2], ayak: ['Ayaklar', 0.5, 0, 0.2], halk: ['Handakiler', 0.4, 0, 0.45] },
  play(b) {
    const { kit, s, p, at, i, take, end, chordAt, first } = b, c = chordAt(0);
    if (first) strum(b, s.lavta, 'lavta', { v: 0.95, from: 9 });
    lead(b, s.keman, 'keman', { long: 0.84, short: 0.72, grace: 0.25 + p.joy * 0.3, v: first ? 0.6 : 0.9 });
    if (take === 1 || take >= 3) lead(b, s.flut, 'flut', { up: 12, long: 0.8, short: 0.6, v: 0.7, grace: 0.2 });
    kit.pluck(s.lavta, 'lavta', c.r + 12, at(0), 0.9); if (!end) kit.pluck(s.lavta, 'lavta', c.f + 12, at(3), 0.75);
    if (!end) for (const x of [2, 5]) c.t.forEach((m, k) => kit.pluck(s.lavta, 'lavta', m, at(x) + k * 0.007, 0.5));
    if (!first || i > 3) beats(b, s.bendir, end ? 'D...t.D.....' : i % 4 === 3 ? 'D.t.T.D.tttt' : 'D...t.D.t.T.', BEND);
    for (const x of [0, 3]) kit.hit(s.ayak, 'ayak', at(x), 0.45 + p.joy * 0.5);
    for (const x of [2, 5]) kit.hit(s.tef, x === 5 ? 'def' : 'defSoft', at(x), 0.4 + p.joy * 0.4);
    crowdOf({ ...b, units: 6 }, [3]);
  },
});

const halka = song({
  room: HAN, tune: HALKA, form: 'AABAB', beat: (p) => 60 / (98 + p.joy * 44) / 2, level: 0.56,
  strips: { keman: ['Keman', 0.31, 0.15, 0.3], flut: ['Flüt', 0.27, 0.4, 0.35], dem: ['Kol çevirmeli', 0.15, -0.3, 0.25], lavta: ['Lavta', 0.44, -0.4, 0.15], davul: ['Davul', 0.44, 0, 0.15], bendir: ['Bendir', 0.5, 0.2, 0.15], halk: ['Halkadakiler', 0.55, 0, 0.4] },
  play(b) {
    const { kit, s, p, at, e, i, take, end, chordAt, first } = b, c = chordAt(0), d = chordAt(4);
    lead(b, s.keman, 'keman', { long: 0.86, short: 0.74, grace: 0.3, v: 0.9 });
    if (take) lead(b, s.flut, 'flut', { up: 12, long: 0.8, short: 0.62, v: 0.7, grace: 0.2 });
    if (!end) kit.saws(s.dem, 'sawtooth', [40, 47, 52], at(0), 8 * e, 0.7, { cut: 900, to: 750, spread: 6, attack: 0.03, release: 0.1 });
    for (const [x, q] of end ? [[0, c], [2, c], [4, c]] : [[0, c], [2, c], [3, c], [4, d], [6, d], [7, d]]) { if (x % 4 === 0 || end) kit.pluck(s.lavta, 'lavta', q.r + 12, at(x), 0.9); q.t.forEach((m, k) => kit.pluck(s.lavta, 'lavta', m, at(x) + k * 0.007, x % 4 ? 0.5 : 0.36)); }
    beats(b, s.davul, end ? 'D...D...D.......' : i % 2 ? 'D.....D.D...D.D.' : 'D.....D.D.......', { D: ['davul', 0.9] }, first ? 0.7 : 0.85 + p.joy * 0.15);
    if (!first) beats(b, s.bendir, end ? '............tttt' : '....T..t....T.tt', BEND);
    crowdOf(b, end ? [0, 2, 4] : [2, 6]);
  },
});

export const PIECES = { koz, kasik, omuz, ocak, fici, halka };

// Çalmadan önce hazırlanacak sesler: parça sessizce bir kez baştan sona "çalınır", ne kullandığı yazılır
export function needsOf(name, pieces = PIECES) {
  const hits = new Set(), plucks = new Map();
  let room = null;
  const nothing = () => {}, strip = () => ({ mark: nothing });
  const kit = { desk: (_, r) => { room = r; return { strip, level: nothing, list: new Map() }; }, hit: (_, h) => hits.add(h), pluck: (_, n, m) => { if (!plucks.has(n)) plucks.set(n, new Set()); plucks.get(n).add(m); }, reed: nothing, saws: nothing };
  const piece = pieces[name](kit, null);
  for (const joy of [0, 1]) { piece.p.joy = joy; for (let k = 0; k < 40; k++) piece.step(0); }
  return { room, hits: [...hits], plucks: [...plucks].map(([n, set]) => [n, [...set].sort((a, b) => a - b)]) };
}
