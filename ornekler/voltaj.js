// Voltaj: elektronik ve rock karışımı, daha sert müzik seti. Re minör, düz 4/4.
// Ezgisi Mahalle setiyle aynı yedi heceyi söyler: "kay-be-den ku-ral ko-yar".
import { line, placed, sing7 } from '../public/music.js';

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

export const PIECES = { menu: menuPiece, sumo: sumoPiece, pvp: pvpPiece };
