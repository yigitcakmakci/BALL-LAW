// Voltaj: elektronik ve rock karışımı, daha sert müzik seti. Re minör, düz 4/4.
// Ezgisi Mahalle setiyle aynı yedi heceyi söyler: "kay-be-den ku-ral ko-yar".
import { line, placed, sing7 } from './music.js';

// r: kök (bas ve gitar), t: akorun üç sesi
const CHORDS = {
  Dm: { r: 38, t: [62, 65, 69] }, F: { r: 41, t: [60, 65, 69] }, Gm: { r: 43, t: [62, 67, 70] },
  A: { r: 45, t: [61, 64, 69] }, Bb: { r: 34, t: [62, 65, 70] }, C: { r: 36, t: [60, 64, 67] },
};
// Her ölçü: akor, ezgi (sekizlikler), özel durum
const TUNE = {
  A: [ // nakarat
    ['Dm', 'D5 D5 F5:2 D5 C5 A4 C5'], ['Dm', 'D5 D5 F5:2 G5 F5 D5 C5'], ['Bb', 'Bb4 Bb4 D5:2 C5 Bb4 A4 Bb4'], ['C', 'C5 C5 E5:2 D5 C5 E5 G5'],
    ['Dm', 'D5 D5 F5:2 D5 C5 A4 C5'], ['Dm', 'D5 D5 A5:2 G5 F5 D5 F5'], ['Gm', 'G4 A4 Bb4:2 C5 D5 E5 F5'], ['A', 'E5 C#5 A4:2 -:4', 'stop'],
  ],
  B: [ // geniş, yarı hızda duyulan ara
    ['Bb', 'D5:3 C5 D5:4'], ['F', 'C5:3 A4 C5:4'], ['C', 'G5:3 E5 G5:4'], ['Dm', 'F5:3 E5 D5:4'],
    ['Bb', 'D5:3 F5 G5:4'], ['F', 'A5:3 G5 F5:4'], ['Gm', 'Bb5:2 A5:2 G5:2 F5:2'], ['A', 'E5:4 C#5:4', 'rise'],
  ],
  C: [ // pesten gelen riff
    ['Dm', 'D4 D4 F4:2 G4 F4 D4 C4'], ['Dm', 'D4 D4 G4:2 Ab4 G4 F4 D4'], ['Bb', 'Bb3 Bb3 D4:2 F4 D4 Bb3 D4'], ['C', 'C4 C4 E4:2 G4 E4 C4 E4'],
    ['Dm', 'D4 D4 F4:2 G4 F4 D4 C4'], ['Dm', 'D4 D4 G4:2 Ab4 G4 F4 D4'], ['Gm', 'G4 A4 Bb4:2 A4 G4 F4 E4'], ['A', 'A4 A4 A4:2 -:4', 'stop'],
  ],
};
const SCALE = [2, 4, 5, 7, 9, 10, 0]; // re minör
// Dizide k basamak ötesi
function step(m, k) {
  let i = SCALE.indexOf(m % 12), n = m;
  if (i < 0) { i = SCALE.indexOf((m + 11) % 12); n = m - 1; }
  for (; k > 0; k--) { const j = (i + 1) % 7; n += (SCALE[j] - SCALE[i] + 12) % 12; i = j; }
  for (; k < 0; k++) { const j = (i + 6) % 7; n -= (SCALE[i] - SCALE[j] + 12) % 12; i = j; }
  return n;
}
const { min, max, floor } = Math;
const chance = (p) => Math.random() < p;
// "X..x" -> vuruş sırası ve gücü. Büyük harf vurgulu
const beats = (text, fn) => [...text].forEach((c, k) => { if (c !== '.') fn(k, c === c.toUpperCase() ? 1 : 0.55, c); });

// "X.x." -> tek sesle çalınacak notalar: her nota bir sonrakine kadar yer tutar, en çok iki onaltılık duyulur
function lane(text, q, note) {
  const at = [...text].flatMap((c, x) => (c === '.' ? [] : [x]));
  return [...(at[0] ? [{ m: null, d: at[0] * q }] : []), ...at.map((x, k) => { const len = (at[k + 1] ?? text.length) - x; return { d: len * q, cut: (min(len, 2) * 0.75) / len, ...note(x, text[x]) }; })];
}

const ROOTS = [34, 36, 38, 41, 43, 45];
export const NEEDS = {
  menu: { room: { seconds: 1.6, dark: 0.2, wet: 0.4 }, hits: ['kick', 'snare', 'ghost', 'hat', 'hatOpen', 'crash', 'tom', 'drop'], plucks: [['chug', ROOTS], ['power', ROOTS]] },
  sumo: { room: { seconds: 0.9, dark: 0.3, wet: 0.35 }, hits: ['kick', 'snare', 'ghost', 'hat', 'hatOpen', 'crash', 'tom', 'clap', 'hey'], plucks: [['chug', ROOTS], ['zemin', ROOTS]] },
  pvp: { room: { seconds: 3, dark: 0.1, wet: 0.6 }, hits: ['kick', 'snare', 'hat', 'tom', 'anvil', 'drop', 'thump', 'sonar'], plucks: [] },
  durak: { room: { seconds: 1.3, dark: 0.25, wet: 0.35 }, hits: ['kick', 'snare', 'ghost', 'hat', 'hatOpen', 'crash', 'tom', 'clap', 'drop'], plucks: [['chug', ROOTS], ['zemin', ROOTS]] },
  derbi: { room: { seconds: 2.4, dark: 0.18, wet: 0.5 }, hits: ['kick', 'snare', 'hat', 'hatOpen', 'crash', 'tom', 'clap', 'drop', 'hey'], plucks: [['chug', ROOTS], ['power', ROOTS]] },
  yol: { room: { seconds: 1, dark: 0.3, wet: 0.32 }, hits: ['kick', 'snare', 'hat', 'hatOpen', 'crash', 'tom', 'clap', 'anvil', 'drop', 'hey'], plucks: [['chug', ROOTS], ['zemin', ROOTS]] },
  cevirme: { room: { seconds: 1.1, dark: 0.28, wet: 0.34 }, hits: ['kick', 'snare', 'ghost', 'hat', 'hatOpen', 'crash', 'tom', 'clap', 'drop'], plucks: [['chug', ROOTS], ['zemin', ROOTS]] },
  ferman: { room: { seconds: 2.2, dark: 0.15, wet: 0.45 }, hits: ['taiko', 'kick', 'snare', 'ghost', 'anvil', 'crash', 'drop', 'thump', 'hey'], plucks: [['chug', ROOTS], ['power', ROOTS]] },
};

// --- ANA MENÜ: ağır ve kendinden emin ------------------------------------------------

function menuPiece(kit, target) {
  const desk = kit.desk(target, NEEDS.menu.room), { hit, pluck, synth, saws, swell } = kit, p = {};
  const s = {
    davul: desk.strip('Davul', 0.44, { send: 0.12 }), zil: desk.strip('Ziller', 0.26, { pan: 0.25, send: 0.15 }), bas: desk.strip('Bozuk bas', 0.25, { send: 0.03, drive: 3, tone: 2600, pump: true }),
    gitar: desk.strip('Elektro gitar', 0.56, { send: 0.12, pump: true }), synth: desk.strip('Synth ezgi', 0.36, { pan: -0.08, send: 0.35 }), arpej: desk.strip('Arpej', 0.2, { pan: 0.35, send: 0.4, pump: true }), genis: desk.strip('Geniş akor', 0.36, { send: 0.4, pump: true }), kabaran: desk.strip('Kabaran gürültü', 0.16, { send: 0.3 }),
  };
  // I giriş, A nakarat, B ara, T gerilim
  const FORM = ['I', 'A', 'A', 'B', 'T', 'A', 'B'], LENGTH = { I: 2, A: 8, B: 8, T: 4 }, q = 60 / 112 / 4;
  const RIFF = 'X..xX..xX.xxX.X.', DEGREE = { 4: 7, 8: 2, 10: 3, 11: 2, 14: -1 }; // dizide kaçıncı basamak
  const KICK = ['X..x..X...X.....', 'X..x..X...X..x..', 'X..x..X...X.....', 'X..x..X.X.X.....'];
  let part = 0, i = 0, take = false;
  const kick = (t, v) => { hit(s.davul, 'kick', t, v); desk.pump(t); };

  function riff(t, root, v = 0.85) { synth(s.bas, 'bas', t, lane(RIFF, q, (x) => ({ m: step(root, DEGREE[x] ?? 0), v: x ? v * 0.85 : v }))); }
  function drums(t, k, busy) {
    beats(KICK[k % 4], (x, v) => kick(t + x * q, v));
    for (const x of [4, 12]) hit(s.davul, 'snare', t + x * q, 0.85);
    if (busy) { for (const x of [7, 15]) hit(s.davul, 'ghost', t + x * q, 0.28); beats('X.x.X.x.X.x.X.x.', (x, v) => hit(s.zil, x === 14 && k % 2 ? 'hatOpen' : 'hat', t + x * q, v * 0.7)); beats('...x...x...x...x', (x) => hit(s.zil, 'hat', t + (x + 0.18) * q, 0.24)); }
    if (k % 8 === 7) for (const [n, x] of [12, 13, 14, 15].entries()) hit(s.davul, 'tom', t + x * q, 0.6 + n * 0.1, [1.3, 1.15, 1, 0.85][n]);
  }

  function bar(t, sec) {
    if (sec === 'I') { // bas uzaktan yaklaşır
      riff(t, 38, 0.45 + i * 0.25);
      beats('X.x.X.x.X.x.X.x.', (x, v) => hit(s.zil, 'hat', t + x * q, v * (0.3 + i * 0.3)));
      if (i === 0) hit(s.davul, 'drop', t, 0.7);
      if (i) { swell(s.kabaran, t, 16 * q, 0.8, 400, 6000); for (let x = 8; x < 16; x++) hit(s.davul, 'snare', t + x * q, 0.2 + (x - 8) * 0.08); }
      return;
    }
    if (sec === 'T') { // davul çekilir, gerilim artar
      const c = CHORDS[['Dm', 'Bb', 'Gm', 'A'][i]];
      synth(s.bas, 'bas', t, [{ m: c.r, d: 16 * q, v: 0.75, cut: 0.95 }]);
      synth(s.arpej, 'asit', t, Array.from({ length: 16 }, (_, x) => ({ m: c.t[[0, 1, 2, 1][x % 4]] + (x % 8 > 5 ? 12 : 0), d: q, v: 0.45 + i * 0.14, cut: 0.7 })));
      if (i < 3) { kick(t, 0.8); hit(s.zil, 'hatOpen', t + 8 * q, 0.5); }
      for (let x = i < 2 ? 8 : 0; x < 16; x += i < 3 ? 2 : 1) if (i) hit(s.davul, i === 3 ? 'snare' : 'tom', t + x * q, 0.25 + i * 0.1 + x * 0.02, i === 3 ? 1 : 1.2);
      if (i === 2) swell(s.kabaran, t, 32 * q, 1, 300, 7000);
      return;
    }
    const [name, text, kind] = TUNE[sec][i], notes = placed(line(text)), c = CHORDS[name], at = (x) => t + x * 2 * q, sung = sec === 'B' || take || i > 3; // ilk nakaratta ezgi yarıda girer
    if (i === 0) hit(s.zil, 'crash', t, 0.9);
    if (sung && sec === 'A') sing7(p, notes, at);
    if (sung) synth(s.synth, 'lead', t, notes.map((n) => ({ m: n.m, d: n.d * 2 * q, v: n.at % 2 ? 0.7 : 0.9, cut: n.d > 1 ? 0.92 : 0.74 })));
    if (sec === 'A') {
      if (kind === 'stop') { for (const n of notes) if (n.m) { kick(at(n.at), 0.95); pluck(s.gitar, n.d > 1 ? 'power' : 'chug', 45, at(n.at), 1); synth(s.bas, 'bas', at(n.at), [{ m: 45 - (n.at > 1 ? 12 : 0), d: n.d * 2 * q, v: 0.9, cut: 0.8 }]); } for (let x = 8; x < 16; x++) hit(s.davul, x % 3 ? 'ghost' : 'snare', at(x / 2), 0.3 + (x - 8) * 0.08); return; }
      riff(t, c.r); drums(t, i, true);
      beats(i % 4 === 3 ? 'X.xxX.xxX.X.X...' : 'X.xxX.x.X.xxX.x.', (x, v) => pluck(s.gitar, 'chug', c.r, t + x * q, v * 0.9));
      if (i % 4 === 3) pluck(s.gitar, 'power', c.r, t + 12 * q, 0.8);
    } else {
      // Ara: davul yarı hızda, gitar uzun basar
      beats('X.....x...X.....', (x, v) => kick(t + x * q, v)); hit(s.davul, 'snare', t + 8 * q, 1);
      beats('X...X...X...X...', (x, v) => hit(s.zil, 'hat', t + x * q, v * 0.5));
      pluck(s.gitar, 'power', c.r, t, 0.95); if (i % 2) pluck(s.gitar, 'power', c.r, t + 10 * q, 0.7);
      synth(s.bas, 'bas', t, [{ m: c.r, d: 10 * q, v: 0.85, cut: 0.95 }, { m: c.r, d: 4 * q, v: 0.7, cut: 0.9 }, { m: step(c.r, 1), d: 2 * q, v: 0.6, cut: 0.8 }]);
      saws(s.genis, 'sawtooth', c.t, t, 15 * q, 0.8, { cut: 700, to: 2400, spread: 13, attack: 0.03, release: 0.2 });
      synth(s.arpej, 'arp', t, Array.from({ length: 8 }, (_, x) => ({ m: c.t[x % 3] + 12, d: 2 * q, v: 0.6, cut: 0.55 })));
      if (kind === 'rise') { swell(s.kabaran, t, 16 * q, 0.9, 500, 7000); for (let x = 12; x < 16; x++) hit(s.davul, 'snare', t + x * q, 0.4 + (x - 12) * 0.15); }
    }
  }

  desk.level(0.37);
  return {
    p, desk, strips: () => Object.values(s),
    step(t) {
      const sec = FORM[part];
      bar(t, sec);
      if (++i >= LENGTH[sec]) { i = 0; take = sec === 'A' || sec === 'T'; part = (part + 1) % FORM.length || 1; } // giriş yalnız başta
      return 16 * q;
    },
  };
}

// --- SUMO: hızlı ve kavgacı -------------------------------------------------------------

// Her yeni yasayla katılanlar, sırayla
export const LAW_BAND = ['Hi-hat', 'Boğuk gitar', 'Arpej', 'Alkış', 'Açık gitar', 'Tom davullar', 'İkinci synth', 'Asit bas', 'Siren'];

function sumoPiece(kit, target) {
  const desk = kit.desk(target, NEEDS.sumo.room), { hit, pluck, synth } = kit, p = { heat: 0.2, laws: 0 };
  const davul = desk.strip('Davul', 0.43, { send: 0.08 }), bas = desk.strip('Bozuk bas', 0.24, { send: 0.03, drive: 3.4, tone: 2800, pump: true }), ezgi = desk.strip('Synth ezgi', 0.35, { send: 0.22 }), halk = desk.strip('Tribün', 0.42, { send: 0.5 });
  const [hihat, boguk, arpej, alkis, acik, tom, ikinci, asit, siren] = [[0.28, 0.3, 0.1], [0.42, 0, 0.08, true], [0.15, -0.4, 0.3, true], [0.42, 0.15, 0.3], [0.36, 0, 0.15, true], [0.3, -0.2, 0.2], [0.21, 0.3, 0.3], [0.22, 0.2, 0.15, true], [0.16, -0.3, 0.4]]
    .map(([v, pan, send, pump], k) => desk.strip(LAW_BAND[k], v, { pan, send, pump }));
  const FORM = ['A', 'C', 'A', 'B'];
  // Heyecan arttıkça sıklaşan davul
  const KICK = ['X.......X.......', 'X.....x.X.......', 'X..x..X.X..x..x.', 'X.xx..X.X.xx..Xx'], SNARE = ['....X.......X...', '....X.......X..x', '....X..x.x..X..x', '....X..x.x..X.xx'];
  const BASS = ['X...X...X...X...', 'X.x.X.x.X.x.X.x.', 'X.x.X.xxX.x.X.xx', 'X.xxX.xxX.xxX.xx'];
  let n = 0, q = 60 / 150 / 4;

  return {
    p, desk,
    strips: () => [davul, bas, ezgi, halk, ...LAW_BAND.slice(0, p.laws).map((x) => desk.list.get(x))],
    step(t) {
      const sec = FORM[floor(n / 8) % 4], i = n % 8, h = p.heat, L = p.laws, tight = h > 0.8 ? 3 : h > 0.5 ? 2 : h > 0.2 ? 1 : 0, half = sec === 'B';
      desk.level((0.25 + 0.07 * h) / (1 + L * 0.045), t, 0.2);
      const [name, text, kind] = TUNE[sec][i], notes = placed(line(text)), c = CHORDS[name], stop = kind === 'stop';
      q += (60 / (146 + 30 * h + 1.5 * L) / 4 - q) * 0.5; // heyecanlandıkça hızlanır
      const at = (x) => t + x * 2 * q, kick = (x, v) => { hit(davul, 'kick', t + x * q, v); desk.pump(t + x * q, 0.45); };
      if (sec !== 'B') sing7(p, notes, at);

      // Ezgi: coştukça bir oktav yukarıdan da duyulur
      const up = sec === 'C' ? 12 : 0, tune = (o, v) => notes.map((x) => ({ m: x.m && x.m + o, d: x.d * 2 * q, v: (x.at % 2 ? 0.72 : 0.92) * v, cut: x.d > 1 ? 0.92 : 0.72, from: x.m && x.d > 1 && chance(h * 0.6) ? x.m + o - 2 : undefined }));
      synth(ezgi, 'lead', t, tune(up, 0.85 + h * 0.15));

      // Davul ve bas
      if (stop) synth(bas, 'bas', t, notes.map((x) => ({ m: x.m && 33, d: x.d * 2 * q, v: 1, cut: 0.7 })));
      if (stop) for (const x of notes) { if (x.m) { kick(x.at * 2, 1); hit(davul, 'snare', at(x.at), 0.8); } }
      else if (half) { kick(0, 1); kick(10, 0.8); if (tight > 1) kick(6, 0.6); hit(davul, 'snare', t + 8 * q, 1); synth(bas, 'bas', t, [{ m: c.r, d: 6 * q, v: 0.95 }, { m: c.r, d: 4 * q, v: 0.7 }, { m: step(c.r, 4), d: 4 * q, v: 0.8 }, { m: step(c.r, 1), d: 2 * q, v: 0.7 }]); }
      else {
        beats(KICK[tight], kick); beats(SNARE[tight], (x, v) => hit(davul, v < 1 ? 'ghost' : 'snare', t + x * q, v < 1 ? 0.35 : 0.95));
        synth(bas, 'bas', t, lane(BASS[tight], q, (x, X) => ({ m: x === 14 && i % 2 ? step(c.r, 1) : x % 8 === 4 ? c.r + 12 : c.r, v: X === 'x' ? 0.65 : 0.92 })));
      }
      if (stop || (i === 3 && tight > 1)) for (let x = stop ? 8 : 12; x < 16; x++) hit(davul, x % 2 && !stop ? 'ghost' : 'snare', t + x * q, 0.35 + (x % 8) * 0.07);
      if (i === 0) hit(davul, 'crash', t, 0.3);
      if (h > 0.45) for (const x of [4, 12]) hit(halk, 'clap', t + x * q, (h - 0.3) * 0.8);
      if (h > 0.6 && i % 4 === 3) { hit(halk, 'hey', t + 12 * q, h); if (h > 0.8) hit(halk, 'hey', t + 8 * q, h * 0.7, 0.94); }

      // Yasalar
      if (L >= 1) beats(tight > 1 ? 'XxxxXxxxXxxxXxxx' : 'X.x.X.x.X.x.X.x.', (x, v) => hit(hihat, x === 14 ? 'hatOpen' : 'hat', t + x * q, v * 0.8));
      if (L >= 2 && !half && !stop) beats(tight > 1 ? 'XxxXxxXxXxxXxxXx' : 'X.xxX.x.X.xxX.x.', (x, v) => pluck(boguk, 'chug', c.r, t + x * q, v * 0.95));
      if (L >= 3) synth(arpej, 'arp', t, Array.from({ length: 16 }, (_, x) => ({ m: c.t[[0, 1, 2, 1, 2, 0][x % 6]] + 12, d: q, v: x % 4 ? 0.5 : 0.85, cut: 0.7 })));
      if (L >= 4) for (const x of half ? [8] : [4, 12]) { hit(alkis, 'clap', t + x * q, 0.95); if (i % 2) hit(alkis, 'clap', t + (x + 3) * q, 0.5); }
      if (L >= 5) { // hep basla davulun birlikte vurduğu yerde; akor değişmeden, bas yürürken ve ezgi akora ters düşerken susar
        const end = 2 * (notes.find((x) => x.m && (x.m - c.r) % 12 === 6)?.at ?? 8);
        for (const [x, len] of stop ? [[0, 2], [2, 2], [4, 4]] : half ? [[0, 10], [10, 4]] : i % 2 ? [[0, 8], [8, 6]] : [[0, 16]]) if (x < end) pluck(acik, 'zemin', c.r, t + x * q, x ? 0.8 : 0.95, (min(len, end - x) - 0.3) * q);
      }
      if (L >= 6) { beats(half ? 'X..x..X...x.X.x.' : '......X..x....X.', (x, v) => hit(tom, 'tom', t + x * q, v * 0.9, x > 8 ? 0.84 : 1.12)); if (i % 4 === 3) for (let x = 8; x < 16; x++) hit(tom, 'tom', t + x * q, 0.5 + x * 0.03, 1.5 - x * 0.05); }
      if (L >= 7) synth(ikinci, 'lead', t, notes.map((x) => ({ m: x.m && step(x.m + up, half ? 2 : -3), d: x.d * 2 * q, v: 0.8, cut: x.d > 1 ? 0.9 : 0.7 })));
      if (L >= 8 && !stop) synth(asit, 'asit', t, Array.from({ length: 16 }, (_, x) => ({ m: 'X.xXx.Xx.xXxX.xx'[x] === '.' ? null : step(c.r + 12, [0, 0, 2, 0, 4, 0, 7, 0, 0, 2, 0, 3, 0, 0, 7, 4][x]), d: q, v: x % 3 ? 0.6 : 0.95, cut: x % 5 === 2 ? 1 : 0.6 })));
      if (L >= 9 && (i % 4 === 0 || stop)) synth(siren, 'lead', t, Array.from({ length: 4 }, (_, k) => ({ m: k % 2 ? 81 : 74, d: 4 * q, v: 0.9, cut: 1, from: k ? undefined : 62 })));
      n++;
      return 16 * q;
    },
  };
}

// --- PvP ARENA: endüstriyel, soğuk ---------------------------------------------------------

function pvpPiece(kit, target) {
  const desk = kit.desk(target, NEEDS.pvp.room), { hit, synth, saws, swell } = kit, p = { state: 'buy', close: 0 };
  const motor = desk.strip('Motor bas', 0.28, { send: 0.05, drive: 4, tone: 1700, pump: true }), davul = desk.strip('Ağır davul', 0.54, { send: 0.25 }), metal = desk.strip('Metal', 0.27, { pan: 0.4, send: 0.6 }), tik = desk.strip('Saat gibi hi-hat', 0.16, { pan: -0.3, send: 0.2 }), pes = desk.strip('Pes ezgi', 0.26, { pan: -0.1, send: 0.4, drive: 2, tone: 2200, pump: true });
  const nabiz = desk.strip('Nabız', 0.5, { send: 0.1 }), ugultu = desk.strip('Uğultu', 0.28, { send: 0.35 }), sonar = desk.strip('Sonar', 0.06, { pan: 0.5, send: 1 }), alarm = desk.strip('Alarm', 0.1, { pan: 0.15, send: 0.5 }), kabaran = desk.strip('Kabaran gürültü', 0.14, { send: 0.4 });
  const PARTS = { buy: [motor, davul, metal, tik, pes, ugultu], fight: [nabiz, ugultu, sonar], ink: [nabiz, motor, tik, alarm, kabaran, ugultu] };
  // Ezgi yarı hızda: her sekizlik bir vuruş olur
  const slow = TUNE.C.flatMap(([c, text], b) => placed(line(text)).map((x) => ({ ...x, at: x.at + b * 8, chord: c })));
  const RIFF = ['X.xX..x.X.xX..Xx', 'X.xX..x.X.xXx.X.'];
  let beat = 0, state = p.state;
  const drone = (t, d, v) => saws(ugultu, 'sawtooth', [26, 38, 45], t, d, v, { cut: 150, to: 300, spread: 12, attack: d * 0.4, release: d * 0.4 });

  function buy(t) {
    const b = 60 / 96, k = beat % 64, u = k % 4, c = CHORDS[slow.findLast((x) => x.at <= k).chord], q = b / 4;
    synth(motor, 'bas', t, lane(RIFF[floor(k / 4) % 2].slice(u * 4, u * 4 + 4), q, (x, X) => ({ m: u === 3 && x > 1 ? step(c.r, x === 2 ? 2 : 1) : c.r, v: X === 'X' ? 0.95 : 0.6 })));
    for (let x = 0; x < 4; x++) hit(tik, 'hat', t + x * q, x % 2 ? 0.3 : 0.65);
    if (u === 0 || (u === 2 && k % 8 > 3)) { hit(davul, 'kick', t, 1); desk.pump(t); }
    if (u === 1) { hit(davul, 'kick', t + b * 0.75, 0.7); desk.pump(t + b * 0.75); }
    if (u === 2) { hit(davul, 'snare', t, 0.9, 0.82); hit(metal, 'anvil', t, 0.6); }
    if (k % 8 === 7) hit(metal, 'anvil', t + b / 2, 0.8, 1.26);
    if (k % 32 === 31) for (let x = 0; x < 4; x++) hit(davul, 'tom', t + x * q, 0.6 + x * 0.12, 1.1 - x * 0.1);
    if (k % 32 === 0) hit(davul, 'drop', t, 0.8);
    const x = slow.find((s) => s.at === k);
    if (x?.m) { synth(pes, 'motor', t, [{ m: x.m - 12, d: x.d * b, v: 0.9, cut: 0.93 }]); p.words?.push({ t, k: slow.filter((s) => s.m && s.at >= k - (k % 8) && s.at < k).length, m: x.m + 7 }); }
    if (k % 8 === 0) drone(t, 8 * b, 0.5);
    return b;
  }

  function fight(t) {
    const b = 60 / 72;
    if (beat % 2 === 0) { hit(nabiz, 'thump', t, 0.6); hit(nabiz, 'thump', t + b / 4, 0.3, 0.9); }
    if (beat % 8 === 0) { drone(t, 8 * b, 0.45); if (chance(0.7)) hit(sonar, 'sonar', t + 3 * b, 0.6, chance(0.5) ? 1 : 0.84); }
    return b;
  }

  function ink(t) {
    const c = p.close, b = 60 / (76 + 74 * c), q = b / 4;
    hit(nabiz, 'thump', t, 0.5 + c * 0.45); if (c > 0.3) hit(nabiz, 'thump', t + b / 2, 0.25 + c * 0.45, 0.9);
    for (let x = 0; x < 4; x += c > 0.55 ? 1 : 2) hit(tik, 'hat', t + x * q, 0.25 + c * 0.55);
    if (c > 0.2) synth(motor, 'bas', t, lane(RIFF[0].slice((beat % 4) * 4, (beat % 4) * 4 + 4), q, () => ({ m: beat % 16 > 11 ? 39 : 38, v: 0.25 + c * 0.6 })));
    if (beat % 4 === 0 && c > 0.4) synth(alarm, 'lead', t, [{ m: 69, d: 2 * b, v: 0.2 + c * 0.6, cut: 1 }, { m: 63, d: 2 * b, v: 0.2 + c * 0.6, cut: 0.95 }]); // artık dörtlü aralığı
    if (beat % 8 === 0) { drone(t, 8 * b, 0.55); if (c > 0.35) swell(kabaran, t + 4 * b, 4 * b, max(0.05, c * 0.7), 300, 2600); }
    return b;
  }

  return {
    p, desk, strips: () => PARTS[p.state],
    step(t) {
      if (state !== p.state) { state = p.state; beat = 0; if (state === 'fight') hit(davul, 'drop', t, 1); }
      // Çatışmada müzik iyice geri çekilir: silah sesi düşmanın yerini ele verir
      desk.level({ buy: 0.31, fight: 0.17, ink: 0.13 + 0.07 * min(1, p.close) }[state], t, 0.5);
      const d = { buy, fight, ink }[state](t);
      beat++;
      return d;
    },
  };
}

// --- SON DURAK: boş otoyolda gece sürüşü ----------------------------------------------------

// heat: hız ve boğuşma, son: son düzlük. Bas motor gibi hiç durmadan döner, davul düz vurur, gitar hızlandıkça girer
function durakPiece(kit, target) {
  const desk = kit.desk(target, NEEDS.durak.room), { hit, pluck, synth, saws, swell } = kit, p = { heat: 0.3, son: 0 };
  const davul = desk.strip('Davul', 0.42, { send: 0.12 }), zil = desk.strip('Ziller', 0.24, { pan: 0.22, send: 0.12 }), bas = desk.strip('Motor bas', 0.25, { send: 0.02, drive: 2.6, tone: 2400, pump: true }), ezgi = desk.strip('Synth ezgi', 0.33, { pan: -0.06, send: 0.4 });
  const serit = desk.strip('Yol çizgileri', 0.14, { pan: 0.4, send: 0.45, pump: true }), genis = desk.strip('Geniş akor', 0.3, { send: 0.45, pump: true }), boguk = desk.strip('Boğuk gitar', 0.4, { pan: -0.2, send: 0.08, pump: true }), acik = desk.strip('Açık gitar', 0.34, { send: 0.15, pump: true }), siren = desk.strip('Siren', 0.13, { pan: -0.35, send: 0.5 }), kabaran = desk.strip('Kabaran gürültü', 0.16, { send: 0.3 });
  const FORM = ['C', 'A', 'B', 'A'], ROLL = [0, 0, 12, 0, 0, 12, 0, 0, 12, 0, 0, 12, 0, 12, 0, 12]; // basın oktav zıplaması üçer üçer döner
  let n = 0, q = 60 / 134 / 4;

  return {
    p, desk,
    step(t) {
      const sec = FORM[floor(n / 8) % 4], i = n % 8, h = p.son ? 1 : p.heat, [name, text, kind] = TUNE[sec][i], c = CHORDS[name], notes = placed(line(text)), stop = kind === 'stop', wide = sec === 'B', end = stop ? 8 : 16, at = (x) => t + x * 2 * q;
      desk.level(0.285 + 0.035 * h, t, 0.25); q += (60 / (130 + 12 * h + (p.son ? 8 : 0)) / 4 - q) * 0.4;
      if (sec === 'A') sing7(p, notes, at);
      const kick = (x, v) => { hit(davul, 'kick', t + x * q, v); desk.pump(t + x * q, 0.45); };

      for (let x = 0; x < end; x += 4) kick(x, 1); if (h > 0.7 && !stop && i % 2) kick(14, 0.7);
      for (const x of [4, 12]) if (x < end) { hit(davul, 'snare', t + x * q, 0.85); if (h > 0.45) hit(davul, 'clap', t + x * q, 0.4 + 0.3 * h); }
      for (let x = 2; x < end; x += 4) hit(zil, 'hatOpen', t + x * q, 0.6); if (h > 0.35) for (let x = 0; x < end; x++) if (x % 4 !== 2) hit(zil, 'hat', t + x * q, x % 2 ? 0.28 : 0.5);
      if (stop) { for (const x of notes) if (x.m) { hit(davul, 'snare', at(x.at), 0.8); pluck(acik, 'zemin', 45, at(x.at), 0.9, (x.d * 2 - 0.4) * q); } for (let x = 8; x < 16; x++) hit(davul, 'tom', t + x * q, 0.45 + (x - 8) * 0.06, 1.5 - (x - 8) * 0.09); }
      if (i === 0) hit(zil, 'crash', t, 0.7); if (i === 0 && sec === 'C') hit(davul, 'drop', t, 0.6);

      // Motor bas: vites büyür, süzgeç açılır
      if (stop) synth(bas, 'bas', t, notes.map((x) => ({ m: x.m && 33, d: x.d * 2 * q, v: 1, cut: 0.7 })));
      else synth(bas, 'bas', t, ROLL.map((o, x) => ({ m: x > 13 && i % 2 ? step(c.r, x - 13) : c.r + o, d: q, v: x % 4 ? 0.6 + 0.15 * h : 0.95, cut: 0.45 + 0.35 * h })));
      // Yol çizgileri: soldan sağa akan arpej
      if (!stop) synth(serit, 'arp', t, Array.from({ length: 16 }, (_, x) => ({ m: c.t[[0, 1, 2, 1, 0, 2, 1, 2][x % 8]] + (floor(x / 4) % 2 ? 24 : 12), d: q, v: x % 4 ? 0.45 : 0.85, cut: 0.5 + 0.3 * h })));
      // Ezgi: C bölümünde pesten, son düzlükte bir de oktav üstten
      synth(ezgi, 'lead', t, notes.map((x) => ({ m: x.m && x.m + (sec === 'C' && h > 0.55 ? 12 : 0), d: x.d * 2 * q, v: (x.at % 2 ? 0.7 : 0.9) * (0.8 + 0.2 * h), cut: x.d > 1 ? 0.94 : 0.74, from: x.m && x.d > 2 ? x.m - 2 : undefined })));
      if (wide || (h > 0.3 && !stop)) saws(genis, 'sawtooth', c.t, t, 15 * q, wide ? 0.85 : 0.45, { cut: 700 + 900 * h, to: 2600, spread: 14, attack: wide ? 0.05 : 0.02, release: 0.2 });
      if (h > 0.5 && !stop && !wide) beats('X.xX.xX.xX.xX.x.', (x, v) => pluck(boguk, 'chug', c.r, t + x * q, v * 0.9));
      if (h > 0.4 && wide) pluck(acik, 'zemin', c.r, t, 0.85, 15 * q);
      if (p.son && !stop) synth(siren, 'lead', t, Array.from({ length: 4 }, (_, k) => ({ m: k % 2 ? 81 : 77, d: 4 * q, v: 0.8, cut: 1 })));
      if (kind === 'rise') { swell(kabaran, t, 16 * q, 0.9, 400, 7000); for (let x = 8; x < 16; x++) hit(davul, 'snare', t + x * q, 0.25 + (x - 8) * 0.07); }
      n++;
      return 16 * q;
    },
  };
}

// --- Yol Çalışması: iş makinesi gibi vuran tartım -------------------------------------------

// heat: boğuşma, son: son tur. Şahmerdan üçer üçer vurur, örs aralarında cevap verir, gitar yolu kazır
function yolPiece(kit, target) {
  const desk = kit.desk(target, NEEDS.yol.room), { hit, pluck, synth, saws, swell } = kit, p = { heat: 0.3, son: 0 };
  const davul = desk.strip('Şahmerdan', 0.46, { send: 0.12 }), ors = desk.strip('Örs', 0.19, { pan: 0.28, send: 0.4 }), zil = desk.strip('Ziller', 0.18, { pan: 0.2, send: 0.1 }), isci = desk.strip('İşçiler', 0.36, { send: 0.45 }), bas = desk.strip('Dizel bas', 0.27, { send: 0.02, drive: 3.2, tone: 1700, pump: true });
  const kazi = desk.strip('Kazıyan gitar', 0.46, { pan: -0.18, send: 0.08, pump: true }), acik = desk.strip('Açık gitar', 0.32, { send: 0.15, pump: true }), ezgi = desk.strip('Synth ezgi', 0.3, { pan: 0.08, send: 0.3 }), genis = desk.strip('Geniş akor', 0.24, { send: 0.4, pump: true }), kabaran = desk.strip('Kabaran gürültü', 0.15, { send: 0.3 });
  const FORM = ['C', 'A', 'B', 'A'], STOMP = 'X..X..X...X..X..', IRON = ['..x.....x.....x.', '..x..x..x..x..x.', '.xx.xx.x.xx.xx.x'], DIG = 'X.xX.xX.xxX.xX.x';
  let n = 0, q = 60 / 118 / 4;

  return {
    p, desk,
    step(t) {
      const sec = FORM[floor(n / 8) % 4], i = n % 8, h = p.son ? 1 : p.heat, tight = h > 0.65 ? 2 : h > 0.3 ? 1 : 0, [name, text, kind] = TUNE[sec][i], c = CHORDS[name], notes = placed(line(text)), stop = kind === 'stop', wide = sec === 'B', end = stop ? 8 : 16, at = (x) => t + x * 2 * q;
      desk.level(0.28 + 0.035 * h, t, 0.25); q += (60 / (114 + 14 * h + (p.son ? 8 : 0)) / 4 - q) * 0.4;
      if (sec === 'A') sing7(p, notes, at);

      beats(STOMP.slice(0, end), (x, v) => { hit(davul, 'kick', t + x * q, v); if (x % 6 === 0) hit(davul, 'tom', t + x * q, 0.5 * v, 0.8); desk.pump(t + x * q, 0.4); });
      for (const x of [4, 12]) if (x < end) { hit(davul, 'snare', t + x * q, 0.9); if (h > 0.45) hit(davul, 'clap', t + x * q, 0.35 + 0.3 * h); }
      beats(IRON[tight].slice(0, end), (x, v) => hit(ors, 'anvil', t + x * q, v * (0.7 + 0.3 * h), x % 4 === 2 ? 1 : 1.19));
      if (h > 0.4) for (let x = 0; x < end; x += 2) hit(zil, x % 8 === 6 ? 'hatOpen' : 'hat', t + x * q, x % 4 ? 0.35 : 0.55);
      if (stop) { for (const x of notes) if (x.m) { hit(davul, 'snare', at(x.at), 0.8); hit(ors, 'anvil', at(x.at), 0.9, 0.84); pluck(acik, 'zemin', 45, at(x.at), 0.9, (x.d * 2 - 0.4) * q); } for (let x = 8; x < 16; x++) hit(davul, 'tom', t + x * q, 0.45 + (x - 8) * 0.06, 0.95 + (x - 8) * 0.07); if (h > 0.5) hit(isci, 'hey', t + 12 * q, 0.8); }
      if (i === 0) hit(zil, 'crash', t, 0.65); if (i === 0 && sec === 'C') hit(davul, 'drop', t, 0.6);

      // Dizel bas şahmerdanla birlikte vurur, gitar aralarını kazır
      if (stop) synth(bas, 'bas', t, notes.map((x) => ({ m: x.m && 33, d: x.d * 2 * q, v: 1, cut: 0.7 })));
      else synth(bas, 'bas', t, [3, 3, 4, 3, 3].map((d, k) => ({ m: k === 4 && i % 2 ? step(c.r, 2) : c.r + (k === 2 ? 12 : 0), d: d * q, v: k ? 0.75 : 1, cut: 0.4 + 0.3 * h })));
      if (!stop && (!wide || h > 0.6)) beats(DIG, (x, v) => pluck(kazi, 'chug', c.r, t + x * q, v * (0.55 + 0.4 * h)));
      if (wide) pluck(acik, 'zemin', c.r, t, 0.8, 15 * q);
      synth(ezgi, 'lead', t, notes.map((x) => ({ m: x.m && x.m + (sec === 'C' && h > 0.55 ? 12 : 0), d: x.d * 2 * q, v: (x.at % 2 ? 0.7 : 0.9) * (0.8 + 0.2 * h), cut: x.d > 1 ? 0.9 : 0.6 })));
      if (wide || (p.son && !stop)) saws(genis, 'sawtooth', c.t, t, 15 * q, wide ? 0.8 : 0.45, { cut: 700 + 900 * h, to: 2400, spread: 14, attack: 0.04, release: 0.2 });
      if (kind === 'rise') { swell(kabaran, t, 16 * q, 0.9, 400, 6500); for (let x = 8; x < 16; x++) hit(davul, 'snare', t + x * q, 0.25 + (x - 8) * 0.07); }
      n++;
      return 16 * q;
    },
  };
}

// --- ÇEVİRME: arka sokakta parmak ucunda, sonra köşe kapmaca -------------------------------------

// heat: zabıta ne kadar yakın, son: son saniyeler. Sakinken yarı hızda yürüyen bas ve parmak şıklatması; siren yaklaşınca davul iki katına çıkar
function cevirmePiece(kit, target) {
  const desk = kit.desk(target, NEEDS.cevirme.room), { hit, pluck, synth, saws, swell } = kit, p = { heat: 0.2, son: 0 };
  const davul = desk.strip('Davul', 0.4, { send: 0.1 }), sik = desk.strip('Parmak şıklatması', 0.34, { pan: -0.24, send: 0.4 }), zil = desk.strip('Ziller', 0.2, { pan: 0.26, send: 0.12 }), bas = desk.strip('Yürüyen bas', 0.27, { send: 0.04, drive: 2.2, tone: 1900 });
  const gitar = desk.strip('Kesik gitar', 0.42, { pan: 0.2, send: 0.12, pump: true }), acik = desk.strip('Açık gitar', 0.32, { send: 0.15, pump: true }), ezgi = desk.strip('Synth ezgi', 0.31, { pan: -0.08, send: 0.34 }), genis = desk.strip('Geniş akor', 0.24, { send: 0.42, pump: true }), siren = desk.strip('Siren', 0.13, { pan: 0.36, send: 0.5 }), kabaran = desk.strip('Kabaran gürültü', 0.15, { send: 0.3 });
  const FORM = ['C', 'A', 'B', 'A'], WALK = [0, 2, 4, 5]; // bas dizide yürür: kök, üçlü, beşli, altılı
  let n = 0, q = 60 / 148 / 4;

  return {
    p, desk,
    step(t) {
      const sec = FORM[floor(n / 8) % 4], i = n % 8, h = p.son ? 1 : p.heat, tight = h > 0.6 ? 2 : h > 0.3 ? 1 : 0, [name, text, kind] = TUNE[sec][i], c = CHORDS[name], notes = placed(line(text)), stop = kind === 'stop', wide = sec === 'B' && tight > 0, end = stop ? 8 : 16, at = (x) => t + x * 2 * q;
      desk.level(0.27 + 0.045 * h, t, 0.25); q += (60 / (144 + 16 * h + (p.son ? 10 : 0)) / 4 - q) * 0.45;
      if (sec === 'A') sing7(p, notes, at);
      const kick = (x, v) => { hit(davul, 'kick', t + x * q, v); desk.pump(t + x * q, 0.35); };

      // Davul: yarı hız, düz, sonra her aralığa bir trampet
      if (!tight) { kick(0, 0.8); if (i % 2 && !stop) kick(10, 0.5); if (!stop) { hit(sik, 'clap', t + 8 * q, 0.6); if (i % 4 === 3) hit(sik, 'clap', t + 14 * q, 0.35); } for (let x = 0; x < end; x += 4) hit(zil, 'hat', t + x * q, x % 8 ? 0.28 : 0.42); }
      else for (let x = 0; x < end; x += 4) { if (tight > 1 || x % 8 === 0) kick(x, x ? 0.85 : 1); if (tight > 1) hit(davul, 'snare', t + (x + 2) * q, 0.62); else if (x % 8 === 4) hit(davul, 'snare', t + x * q, 0.85); hit(zil, tight > 1 && x === 12 ? 'hatOpen' : 'hat', t + (x + 2) * q, 0.6); hit(zil, 'hat', t + x * q, 0.4); }
      if (tight === 1 && !stop) for (const x of [7, 10]) hit(davul, 'ghost', t + x * q, 0.35);
      if (stop) { for (const x of notes) if (x.m) { hit(davul, 'snare', at(x.at), 0.5 + 0.35 * h); hit(sik, 'clap', at(x.at), 0.5); pluck(acik, 'zemin', 45, at(x.at), 0.55 + 0.35 * h, (x.d * 2 - 0.4) * q); } if (tight) for (let x = 10; x < 16; x++) hit(davul, 'tom', t + x * q, 0.4 + (x - 10) * 0.08, 1.5 - (x - 10) * 0.1); }
      if (i === 0 && tight) hit(zil, 'crash', t, 0.6); if (i === 0 && sec === 'C') hit(davul, 'drop', t, 0.45 + 0.2 * h);

      // Bas: sakinken dörtlüklerle yürür, telaşta sekizliklerle koşar
      if (stop) synth(bas, 'bas', t, notes.map((x) => ({ m: x.m && 33, d: x.d * 2 * q, v: 0.95, cut: 0.6 })));
      else if (tight > 1) synth(bas, 'bas', t, Array.from({ length: 8 }, (_, x) => ({ m: x === 7 ? step(c.r, i % 2 ? 1 : -1) : c.r + (x % 2 ? 12 : 0), d: 2 * q, v: x % 2 ? 0.7 : 0.95, cut: 0.6 })));
      else synth(bas, 'bas', t, WALK.map((k, x) => ({ m: i % 2 ? step(c.r, WALK[3 - x]) : step(c.r, k), d: 4 * q, v: x ? 0.75 : 0.95, cut: 0.62 })));
      // Gitar: tek tek dokunur, zabıta yaklaşınca tarar
      if (!stop && tight > 1) beats('XxxXxxXxXxxXxxXx', (x, v) => pluck(gitar, 'chug', c.r, t + x * q, v * 0.85)); else if (!stop) beats(tight ? 'X..X..X...X..X..' : '......X.......X.', (x, v) => pluck(gitar, 'chug', c.r, t + x * q, v * (tight ? 0.8 : 0.5)));
      if (wide && !stop) { pluck(acik, 'zemin', c.r, t, 0.7, 15 * q); saws(genis, 'sawtooth', c.t, t, 15 * q, 0.6, { cut: 600 + 800 * h, to: 2200, spread: 13, attack: 0.04, release: 0.2 }); }
      // Ezgi: sakinken pesten fısıldar
      const low = tight ? (sec === 'C' && h > 0.6 ? 12 : 0) : sec === 'C' ? 0 : -12; synth(ezgi, 'lead', t, notes.map((x) => ({ m: x.m && x.m + low, d: x.d * 2 * q, v: (x.at % 2 ? 0.66 : 0.86) * (0.72 + 0.28 * h), cut: x.d > 1 ? 0.8 : 0.45, from: x.m && x.d > 1 && chance(0.3) ? x.m + low - 1 : undefined })));
      // Siren: iki ses, dörtlü aralık; yaklaştıkça yükselir
      if (h > 0.5 && !stop) synth(siren, 'lead', t, [0, 1].map((k) => ({ m: k ? 74 : 69, d: 8 * q, v: 0.25 + 0.55 * h, cut: 0.98 })));
      if (kind === 'rise' && tight) { swell(kabaran, t, 16 * q, 0.5 + 0.4 * h, 400, 6500); for (let x = 8; x < 16; x++) hit(davul, 'snare', t + x * q, 0.2 + (x - 8) * 0.06); }
      n++;
      return 16 * q;
    },
  };
}

// --- GECE DERBİSİ: ayakta vuran tribün, iki yandan atışan synth borular --------------------------

// heat: atak ve tribün, lean: hangi takım bastırıyor (-1 sol, 1 sağ), son: altın gol. Ezgiyi bir sol bir sağ yan söyler
function derbiPiece(kit, target) {
  const desk = kit.desk(target, NEEDS.derbi.room), { hit, pluck, synth, saws, swell } = kit, p = { heat: 0.3, lean: 0, son: 0 };
  const ayak = desk.strip('Ayaklar', 0.5, { send: 0.3 }), davul = desk.strip('Davul', 0.42, { send: 0.16 }), alkis = desk.strip('Alkış', 0.42, { send: 0.45 }), zil = desk.strip('Ziller', 0.2, { pan: 0.2, send: 0.2 }), halk = desk.strip('Tribün', 0.55, { send: 0.55 }), bas = desk.strip('Bozuk bas', 0.24, { send: 0.03, drive: 3, tone: 2300, pump: true });
  const gitar = desk.strip('Sert gitar', 0.5, { send: 0.12, pump: true }), genis = desk.strip('Geniş akor', 0.28, { send: 0.45, pump: true }), siren = desk.strip('Siren', 0.12, { send: 0.5 }), kabaran = desk.strip('Kabaran gürültü', 0.17, { send: 0.35 });
  const yan = [-1, 1].map((s) => desk.strip(s < 0 ? 'Sol yan' : 'Sağ yan', 0.31, { pan: s * 0.5, send: 0.35, drive: 1.4, tone: 3400 }));
  const FORM = ['C', 'A', 'B', 'A'], SIDE = { A: [0, 0, 1, 1, 0, 0, 1, 2], B: [2, 2, 2, 2, 2, 2, 2, 2], C: [0, 0, 1, 1, 0, 0, 1, 2] }, CLAP = 'X..X..X.X...X...'; // ayak üçer vurur, alkış araya girer
  const FEET = ['X.......X.....x.', 'X..X....X..X....', 'X..X..X.X..X..X.'];
  let n = 0, q = 60 / 104 / 4, bar = { t: 0, q, n: 0 }, past = bar;

  return {
    p, desk, beat: (now) => { const b = now >= bar.t ? bar : past; return b.n * 4 + (now - b.t) / (4 * b.q); },
    step(t) {
      const sec = FORM[floor(n / 8) % 4], i = n % 8, h = p.son ? 1 : p.heat, tight = h > 0.6 ? 2 : h > 0.25 ? 1 : 0, [name, text, kind] = TUNE[sec][i], c = CHORDS[name], notes = placed(line(text)), stop = kind === 'stop', wide = sec === 'B', cheer = sec === 'C' && i % 2 === 1 && !stop, at = (x) => t + x * 2 * q;
      desk.level(0.268 + 0.025 * h, t, 0.25); q += (60 / (100 + 14 * h + (p.son ? 6 : 0)) / 4 - q) * 0.35; past = bar; bar = { t, q, n };
      if (sec === 'A') sing7(p, notes, at);
      for (const s of [0, 1]) yan[s].level.gain.setTargetAtTime(yan[s].vol * (0.82 + 0.4 * max(-0.5, (s ? 1 : -1) * p.lean)), t, 0.4);
      const kick = (x, v) => { hit(davul, 'kick', t + x * q, v); desk.pump(t + x * q, 0.4); };

      // Ayaklar ve alkış; coştukça üstüne davul biner
      if (stop) { for (const x of notes) if (x.m) { kick(x.at * 2, 1); hit(davul, 'snare', at(x.at), 0.85); pluck(gitar, x.d > 1 ? 'power' : 'chug', 45, at(x.at), 0.9, x.d > 1 ? 3.6 * q : 0); } for (let x = 8; x < 16; x++) hit(ayak, 'tom', t + x * q, 0.45 + (x - 8) * 0.06, 1.3 - (x - 8) * 0.06); if (h > 0.3) hit(halk, 'hey', t + 12 * q, 0.4 + 0.5 * h, 0.92); }
      else beats(FEET[tight], (x, v) => { hit(ayak, 'tom', t + x * q, v * (0.75 + 0.25 * h), 0.72); if (x % 8 === 0 || tight > 1) kick(x, v * 0.9); });
      if (cheer) { beats(CLAP, (x, v) => hit(alkis, 'clap', t + x * q, v * (0.5 + 0.45 * h))); if (h > 0.3) for (const x of [8, 12]) hit(halk, 'hey', t + x * q, 0.35 + 0.5 * h, x > 8 ? 1 : 0.92); }
      else if (!stop) for (const x of [4, 12]) { hit(alkis, 'clap', t + x * q, 0.55 + 0.35 * h); if (tight) hit(davul, 'snare', t + x * q, 0.55 + 0.35 * h, 0.94); }
      if (tight > 1 && !stop) for (let x = 0; x < 16; x += 2) hit(zil, x % 8 === 6 ? 'hatOpen' : 'hat', t + x * q, x % 4 ? 0.5 : 0.8);
      if (i === 0) { hit(zil, 'crash', t, 0.8); if (sec !== 'A') hit(davul, 'drop', t, 0.55); }

      // Bas ayakla birlikte vurur; gitar coşunca girer
      synth(bas, 'bas', t, stop ? notes.map((x) => ({ m: x.m && 33, d: x.d * 2 * q, v: 1, cut: 0.7 })) : lane(wide ? 'X.......X.....x.' : 'X..X..x.X..X..x.', q, (x, X) => ({ m: x === 14 && i % 2 ? step(c.r, 1) : c.r, v: X === 'X' ? 0.9 : 0.62 })));
      if (h > 0.4 && !stop && !wide) beats('X..X..X.X..X..X.', (x, v) => pluck(gitar, 'chug', c.r, t + x * q, v * 0.9)); if (wide && h > 0.3) pluck(gitar, 'power', c.r, t, 0.85, 14 * q);
      if (wide) saws(genis, 'sawtooth', c.t, t, 15 * q, 0.6 + 0.3 * h, { cut: 600 + 700 * h, to: 2400, spread: 13, attack: 0.05, release: 0.2 });

      // Ezgi: sırası gelen yan söyler; karşı yan ölçünün sonunda kısa kısa laf atar
      const who = SIDE[sec][i], tune = (o, v) => notes.map((x) => ({ m: x.m && x.m + o, d: x.d * 2 * q, v: (x.at % 2 ? 0.72 : 0.92) * v, cut: x.d > 1 ? 0.92 : 0.7, from: x.m && x.d > 1 && chance(0.15 + h * 0.3) ? x.m + o - 2 : undefined }));
      for (const s of who === 2 ? [0, 1] : [who]) synth(yan[s], 'lead', t, tune(sec === 'C' ? 12 : 0, 0.74 + 0.22 * h));
      if (h > 0.55 && who < 2 && !stop) synth(yan[1 - who], 'lead', t + 12 * q, [0, 1].map((k) => ({ m: c.t[k ? 2 : 1], d: 2 * q, v: 0.6, cut: 0.5 })));
      if (p.son && !stop) synth(siren, 'lead', t, Array.from({ length: 4 }, (_, k) => ({ m: k % 2 ? 81 : 77, d: 4 * q, v: 0.8, cut: 1 })));
      if (kind === 'rise') { swell(kabaran, t, 16 * q, 0.9, 400, 6500); for (let x = 8; x < 16; x++) hit(davul, 'snare', t + x * q, 0.25 + (x - 8) * 0.07); }
      n++;
      return 16 * q;
    },
  };
}

// --- FERMAN: savaş davulları ve sert gitar ----------------------------------------------

// state: 'plan' ordu kurulurken, 'war' savaşta. heat: çarpışmanın kızgınlığı, close: sona ne kadar yakın
function fermanPiece(kit, target) {
  const desk = kit.desk(target, NEEDS.ferman.room), { hit, pluck, synth, saws, swell } = kit, p = { state: 'plan', heat: 0, close: 0 };
  const taiko = desk.strip('Savaş davulu', 0.4, { send: 0.3 }), davul = desk.strip('Davul', 0.4, { send: 0.12 }), ors = desk.strip('Örs', 0.3, { pan: 0.4, send: 0.5 }), zil = desk.strip('Zil', 0.6, { pan: 0.2, send: 0.25 });
  const gitar = desk.strip('Sert gitar', 0.66, { send: 0.1, pump: true }), bas = desk.strip('Bozuk bas', 0.25, { send: 0.03, drive: 3.2, tone: 2400, pump: true }), boru = desk.strip('Çelik boru', 0.4, { pan: -0.08, send: 0.4, drive: 1.6, tone: 3000 }), genis = desk.strip('Geniş akor', 0.3, { send: 0.4, pump: true });
  const ugultu = desk.strip('Uğultu', 0.26, { send: 0.35 }), arpej = desk.strip('Arpej', 0.13, { pan: 0.35, send: 0.5 }), kabaran = desk.strip('Kabaran gürültü', 0.24, { send: 0.35 }), asker = desk.strip('Asker', 0.6, { send: 0.5 });
  const PARTS = { plan: [taiko, ugultu, arpej, boru, gitar], war: [taiko, davul, ors, zil, gitar, bas, boru, genis, kabaran, asker] };
  const FORM = { plan: ['B', 'C'], war: ['R', 'A', 'R', 'B'] };
  // R: davul, gitar ve bas birlikte yedi heceyi vurur. Üçüncü hece uzundur
  const SEVEN = [[0, 2], [2, 2], [4, 4], [8, 2], [10, 2], [12, 2], [14, 2]];
  const TAIKO = ['X.......X.......', 'X..x..X.X..x..X.', 'X.xxX.x.X.xxX.xx', 'XxxXxxXxXxxXxxXX'];
  let state = p.state, part = 0, i = 0, q = 60 / 92 / 4;
  const kick = (t, v) => { hit(davul, 'kick', t, v); desk.pump(t, 0.4); };

  function plan(t, sec) { // karargâh: uzaktan davul, pes uğultu, sessiz arpej
    q = 60 / 80 / 4;
    const [name, text] = TUNE[sec][i], notes = placed(line(text)), c = CHORDS[name];
    beats(i % 4 === 3 ? 'X.....x...X.x.xx' : 'X.....x...X.....', (x, v) => hit(taiko, 'taiko', t + x * q, v * 0.6));
    if (i % 2 === 0) saws(ugultu, 'sawtooth', [26, 38], t, 32 * q, 0.55, { cut: 150, to: 290, spread: 11, attack: 5 * q, release: 6 * q });
    synth(arpej, 'arp', t, Array.from({ length: 8 }, (_, x) => ({ m: c.t[[0, 1, 2, 1][x % 4]], d: 2 * q, v: x % 4 ? 0.45 : 0.7, cut: 0.5 })));
    beats('X.....x.........', (x, v) => pluck(gitar, 'chug', c.r, t + x * q, v * 0.5));
    synth(boru, 'motor', t, notes.map((n) => ({ m: n.m && n.m - (sec === 'B' ? 12 : 0), d: n.d * 2 * q, v: n.at % 2 ? 0.24 : 0.32, cut: n.d > 1 ? 0.94 : 0.8 })));
  }

  function war(t, sec) {
    const h = p.heat, end = p.close, tight = h > 0.66 ? 3 : h > 0.4 ? 2 : h > 0.15 ? 1 : 0;
    q += (60 / (90 + 16 * h + 10 * end) / 4 - q) * 0.5;
    const [name, text, kind] = TUNE[sec === 'R' ? 'A' : sec][i], notes = placed(line(text)), c = CHORDS[name], at = (x) => t + x * 2 * q, stop = kind === 'stop';
    if (i === 0) { hit(zil, 'crash', t, 0.9); hit(taiko, 'drop', t, 0.6); }
    beats(TAIKO[end > 0.4 ? 3 : tight], (x, v) => hit(taiko, 'taiko', t + x * q, v * (0.75 + h * 0.2), x % 8 ? 1.1 : 1));
    if (stop) { // bütün ordu aynı anda vurur
      for (const n of notes) if (n.m) { kick(at(n.at), 1); hit(davul, 'snare', at(n.at), 0.8, 0.86); pluck(gitar, n.d > 1 ? 'power' : 'chug', 45, at(n.at), 1, n.d > 1 ? 7 * q : 0); }
      synth(bas, 'bas', t, notes.map((n) => ({ m: n.m && 33, d: n.d * 2 * q, v: 0.95, cut: 0.75 })));
      for (let x = 8; x < 16; x++) hit(davul, x % 2 ? 'ghost' : 'snare', t + x * q, 0.3 + (x - 8) * 0.08);
    } else if (sec === 'R') {
      for (const [x, len] of SEVEN) { const long = len > 2 || (x === 14 && i % 2 === 1); pluck(gitar, long ? 'power' : 'chug', c.r, t + x * q, x % 4 ? 0.8 : 0.98, long ? (len - 0.3) * q : 0); if (x % 4 === 0) kick(t + x * q, x ? 0.85 : 1); }
      synth(bas, 'bas', t, SEVEN.map(([x, len]) => ({ m: c.r, d: len * q, v: x % 4 ? 0.7 : 0.92, cut: 0.8 })));
      hit(davul, 'snare', t + 8 * q, 0.95, 0.84);
    } else if (sec === 'A') {
      beats(tight > 1 ? 'XxxXxxX.XxxXxxX.' : 'X.xxX.x.X.xxX.x.', (x, v) => pluck(gitar, 'chug', c.r, t + x * q, v * 0.92));
      synth(bas, 'bas', t, lane('X.xxX.x.X.xxX.x.', q, (x, X) => ({ m: c.r, v: X === 'X' ? 0.9 : 0.62 })));
      beats(tight > 1 ? 'X..x..X.X..x..X.' : 'X.....X.X.......', (x, v) => kick(t + x * q, v)); for (const x of tight > 1 ? [4, 12] : [8]) hit(davul, 'snare', t + x * q, 0.92, 0.88);
    } else {
      pluck(gitar, 'power', c.r, t, 0.95, 9.6 * q); if (i % 2) pluck(gitar, 'power', c.r, t + 10 * q, 0.75, 5.6 * q);
      synth(bas, 'bas', t, [{ m: c.r, d: 10 * q, v: 0.85, cut: 0.95 }, { m: c.r, d: 6 * q, v: 0.7, cut: 0.9 }]);
      saws(genis, 'sawtooth', c.t, t, 15 * q, 0.75, { cut: 600, to: 2200, spread: 13, attack: 0.03, release: 0.2 });
      kick(t, 1); kick(t + 10 * q, 0.8); hit(davul, 'snare', t + 8 * q, 1, 0.84);
      if (kind === 'rise') swell(kabaran, t, 16 * q, 0.9, 400, 6000);
    }
    // Çelik boru ezgiyi pesten söyler; R bölümünde yalnızca akorun kökünü üfler
    if (sec === 'R') { if (!stop && i % 2 === 0) synth(boru, 'motor', t + 4 * q, [{ m: c.t[0] - 12, d: 11 * q, v: 0.6 + h * 0.2, cut: 0.95 }]); }
    else synth(boru, 'lead', t, notes.map((n) => ({ m: n.m && n.m - 12, d: n.d * 2 * q, v: (n.at % 2 ? 0.72 : 0.92) * (0.85 + h * 0.15), cut: n.d > 1 ? 0.93 : 0.76 })));
    if (h > 0.3 && !stop) { hit(ors, 'anvil', t + 8 * q, 0.5 + h * 0.3); if (h > 0.6 && i % 2) hit(ors, 'anvil', t + 14 * q, 0.5, 1.26); }
    if (h > 0.45 && i % 4 === 3) { hit(asker, 'hey', t + 12 * q, h, 0.86); if (h > 0.75) hit(asker, 'hey', t + 8 * q, h * 0.7, 0.8); }
    if (end > 0.4) { for (let x = 0; x < 16; x++) hit(davul, 'ghost', t + x * q, (0.12 + 0.02 * x) * end * 2); if (i % 2) swell(kabaran, t, 16 * q, max(0.05, end), 300, 4500); }
  }

  return {
    p, desk, strips: () => PARTS[p.state],
    step(t) {
      if (state !== p.state) { state = p.state; part = i = 0; if (state === 'war') q = 60 / 92 / 4; }
      desk.level(state === 'war' ? 0.24 + 0.01 * p.heat : 0.42, t, 0.4);
      const sec = FORM[state][part];
      (state === 'war' ? war : plan)(t, sec);
      if (++i >= 8) { i = 0; part = (part + 1) % FORM[state].length; }
      return 16 * q;
    },
  };
}

export const PIECES = { menu: menuPiece, sumo: sumoPiece, pvp: pvpPiece, ferman: fermanPiece, durak: durakPiece, derbi: derbiPiece, yol: yolPiece, cevirme: cevirmePiece };
