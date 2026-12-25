// Mahalle setinin besteleri. Üçü de aynı ezgiden çıkar: "kay-be-den ku-ral ko-yar" yedi hecedir, ezginin her ölçüsü bu yedi heceyi söyler.
// Menüde 4/4 yürür, SUMO'da son hece bir vuruş uzayınca kendiliğinden 9/8 olur, PvP'de yarı hızda ve pesten duyulur.
const STEP = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const midi = (n) => { const [, l, a, o] = /^([A-G])(#|b)?(\d)$/.exec(n); return STEP[l] + (a === '#') - (a === 'b') + 12 * (Number(o) + 1); };
// "A4 D5:2 -:4" -> sekizlik cinsinden notalar
export const line = (text) => text.split(' ').map((x) => { const [n, d = 1] = x.split(':'); return { m: n === '-' ? null : midi(n), d: Number(d) }; });

// r: kök, f: beşli (bas için), t: akorun üç sesi
const CHORDS = {
  D: { r: 38, f: 45, t: [54, 57, 62] }, Gm: { r: 43, f: 38, t: [55, 58, 62] }, Cm: { r: 36, f: 43, t: [55, 60, 63] },
  F: { r: 41, f: 36, t: [53, 57, 60] }, Bb: { r: 34, f: 41, t: [53, 58, 62] }, Eb: { r: 39, f: 34, t: [55, 58, 63] },
};

// Her ölçü: ilk yarının akoru, ikinci yarının akoru, ezgi, özel durum
const TUNE = {
  // Hicaz: nakarat
  A: [
    ['D', 'D', 'A4 A4 D5:2 Bb4 A4 G4 A4'],
    ['Gm', 'Gm', 'G4 G4 Bb4:2 A4 G4 F#4 G4'],
    ['D', 'D', 'F#4 F#4 A4:2 G4 F#4 Eb4 F#4'],
    ['D', 'D', 'Eb4 F#4 D4:2 -:4', 'stop'],
    ['D', 'D', 'A4 A4 D5:2 Bb4 A4 G4 A4'],
    ['Gm', 'Gm', 'G4 G4 Bb4:2 A4 G4 F#4 G4'],
    ['Cm', 'D', 'G4 A4 Bb4:2 A4 G4 F#4 Eb4'],
    ['D', 'D', 'D4 D4 D4:2 -:4', 'end'],
  ],
  // Nihavent: nakaratın arasındaki uzun nefes
  B: [
    ['Gm', 'Gm', 'D5:3 C5 Bb4:2 A4 Bb4'],
    ['Cm', 'Cm', 'C5:3 Bb4 G4:4'],
    ['F', 'F', 'C5:3 Bb4 A4:2 G4 A4'],
    ['Bb', 'Bb', 'Bb4:3 A4 F4:4'],
    ['Eb', 'Eb', 'G4 A4 Bb4:2 Eb5:2 D5 C5'],
    ['Gm', 'Gm', 'D5:3 C5 Bb4:2 A4 G4'],
    ['Cm', 'D', 'C5:2 Bb4 A4 G4:2 F#4 Eb4'],
    ['D', 'D', 'F#4:4 -:4', 'rise'],
  ],
  // Oyun havası: doğrudan dokuz sekizlik yazılmıştır
  C: [
    ['D', 'D', 'D5 C5 D5 Eb5 D5 C5 Bb4 A4:2'],
    ['Gm', 'Gm', 'Bb4 A4 Bb4 C5 Bb4 A4 G4:3'],
    ['Cm', 'Cm', 'C5 Bb4 C5 D5 C5 Bb4 A4 G4:2'],
    ['D', 'D', 'F#4 G4 A4:2 F#4 Eb4 D4:3'],
    ['D', 'D', 'D5 C5 D5 Eb5 D5 C5 Bb4 A4:2'],
    ['Gm', 'Gm', 'Bb4 A4 Bb4 C5 Bb4 A4 G4:3'],
    ['Cm', 'D', 'C5 Bb4 A4 G4 A4 G4 F#4 Eb4:2'],
    ['D', 'D', 'D4 D4 D4:2 -:5', 'end'],
  ],
  // Sefer: uzun, kısa kısa, uzun uzun; mehterin yürüyüş adımı
  M: [
    ['D', 'D', 'D5:2 D5 Eb5 D5:2 C5:2'], ['Gm', 'Gm', 'Bb4:2 C5 D5 Bb4:2 A4:2'], ['Cm', 'Cm', 'C5:2 C5 D5 C5:2 Bb4:2'], ['D', 'D', 'A4:3 G4 F#4:4'],
    ['D', 'D', 'D5:2 D5 Eb5 D5:2 C5:2'], ['Gm', 'Gm', 'Bb4:2 C5 D5 Eb5:2 D5:2'], ['Cm', 'D', 'C5 Bb4 A4 G4 A4:2 F#4:2'], ['D', 'D', 'D4:2 D4 D4 D4:4', 'end'],
  ],
  // Boru çağırır, zurna yanıtlar
  K: [
    ['D', 'D', 'D4 D4 D4:2 A4:4', 'call'], ['D', 'D', 'D5 C5 Bb4 A4 Bb4 A4 G4 F#4'], ['D', 'D', 'D4 D4 A4:2 D5:4', 'call'], ['Cm', 'D', 'Eb5 D5 C5 Bb4 A4 G4 F#4 Eb4'],
  ],
};
const HICAZ = [2, 3, 6, 7, 9, 10, 0], NIHAVENT = [7, 9, 10, 0, 2, 3, 5];
// Aynı dizide k basamak ötesi (ikinci ses ve süslemeler için)
function shift(m, k, scale) {
  const pc = m % 12, i = scale.indexOf(pc), near = i < 0 ? scale.indexOf(5) : i, to = scale[(near + k + 14) % 7];
  return k < 0 ? m - ((pc - to + 12) % 12) : m + ((to - pc + 12) % 12);
}
const nine = (notes) => notes.map((n, i) => (i === notes.length - 1 ? { ...n, d: n.d + 1 } : n));
const chance = (p) => Math.random() < p;

// Dinleme sayfası p.words verirse, çalınan heceler oraya yazılır
export function sing7(p, notes, at) { p.words?.push(...notes.filter((n) => n.m !== null).map((n, k) => ({ t: at(n.at), k, m: n.m }))); }

// Notaların ölçü içindeki yerini de ekler
export function placed(notes) { let at = 0; return notes.map((n) => { const x = { ...n, at }; at += n.d; return x; }); }

// Parçanın mekânı ve çalmadan önce hazırlanması gereken sesleri
export const NEEDS = {
  menu: {
    room: { seconds: 1.3, dark: 0.22, wet: 0.55 }, hits: ['key', 'zip', 'bell', 'stamp'],
    plucks: [['bas', [33, 34, 36, 38, 39, 41, 42, 43, 45, 46, 48, 50]], ['pizz', [50, 51, 53, 54, 55, 57, 58, 60, 62, 63, 65, 66, 67, 69, 70, 72, 74, 75]], ['metal', [74, 75, 78, 79, 81, 82, 86]]],
  },
  sumo: {
    room: { seconds: 1, dark: 0.28, wet: 0.45 }, hits: ['dum', 'tek', 'ka', 'slap', 'def', 'defSoft', 'zil', 'zilShut', 'davul', 'cubuk', 'clap', 'key', 'bell', 'hey'],
    plucks: [['saz', [50, 51, 53, 54, 55, 57, 58, 60, 62, 63]], ['kanun', [65, 66, 67, 69, 70, 72, 74, 75, 77, 78, 79]]],
  },
  pvp: { room: { seconds: 3.4, dark: 0.07, wet: 0.7 }, hits: ['davul', 'stamp', 'tick', 'tock', 'heart', 'far', 'impact'], plucks: [] },
  ferman: { room: { seconds: 1.9, dark: 0.18, wet: 0.5 }, hits: ['kos', 'davul', 'cubuk', 'nakkare', 'cevgan', 'crash', 'hey'], plucks: [['kanun', [65, 66, 67, 69, 70, 72, 74, 75, 77, 78, 79]], ['saz', [38, 41, 43, 46, 48, 50, 51, 53, 55]]] },
};

// --- ANA MENÜ ----------------------------------------------------------------------

function menuPiece(kit, target) {
  const desk = kit.desk(target, NEEDS.menu.room), { hit, pluck, reed, saws } = kit;
  const p = {};
  const s = {
    daktilo: desk.strip('Daktilo', 0.56, { pan: 0.35, send: 0.12 }), damga: desk.strip('Damga ve zil', 0.75, { send: 0.3 }),
    pizz: desk.strip('Yaylılar (çekme)', 0.42, { pan: -0.15, send: 0.3 }), bas: desk.strip('Bas', 0.5, { send: 0.1 }),
    fagot: desk.strip('Fagot', 0.3, { pan: -0.25, send: 0.25 }), klarnet: desk.strip('Klarnet', 0.24, { pan: 0.15, send: 0.35 }), metal: desk.strip('Metalofon', 0.34, { pan: 0.4, send: 0.45 }),
  };
  // I giriş, A nakarat, B ara, T daktilo ile damganın atışması
  const FORM = ['I', 'A', 'A', 'B', 'T', 'A'];
  const LENGTH = { I: 2, T: 4, A: 8, B: 8 };
  let part = 0, i = 0;

  function bar(t, sec) {
    const e = 60 / 112 / 2, take = part;
    // Hafif aksak yürüyüş: ikinci sekizlik biraz geç
    const at = (x) => { const w = Math.floor(x / 2) * 2, r = x - w; return t + (w + (r < 1 ? r * 1.14 : 1.14 + (r - 1) * 0.86)) * e; };
    const type = (pattern, v = 0.8) => [...pattern].forEach((c, k) => { if (c !== '.') hit(s.daktilo, 'key', at(k / 2), c === 'X' ? v : v * 0.6); });
    if (sec === 'I') { // makine ezginin ritmini yazar, satır biter
      type(i ? 'x.xx..x.xxxx....' : 'X.X.X...X.X.X.X.', 0.9);
      if (i) { hit(s.daktilo, 'zip', at(5.6), 0.9); hit(s.damga, 'bell', at(5.2), 0.3); }
      return 8 * e;
    }
    if (sec === 'T') { // daktilo ile damganın atışması
      [38, 36, 34, 33].forEach((m, k) => { if (k === i) { pluck(s.bas, 'bas', m, at(0), 0.8); pluck(s.bas, 'bas', m, at(3), 0.5); if (k < 3) pluck(s.bas, 'bas', m + 12, at(6), 0.6); } });
      type(['X.X.X...X.X.X.X.', 'xxXxxxXx........', 'X.X.X...X.X.X.X.', 'xxxxXxxxXxxxX...'][i], 0.95);
      if (i === 1) { hit(s.damga, 'stamp', at(4), 0.9); hit(s.damga, 'stamp', at(6), 0.9); }
      if (i === 2) { hit(s.damga, 'stamp', at(3), 0.6); hit(s.damga, 'stamp', at(7), 0.7); }
      if (i === 3) { hit(s.damga, 'bell', at(6), 0.35); hit(s.daktilo, 'zip', at(6.2), 0.9); }
      return 8 * e;
    }
    const [c1, c2, text, kind] = TUNE[sec][i], notes = placed(line(text)), a = CHORDS[c1], b = CHORDS[c2];
    if (sec === 'A') sing7(p, notes, at);
    // Eşlik: um-pa, um-pa
    if (kind === 'stop' || kind === 'end') {
      for (const n of notes) if (n.m) { pluck(s.bas, 'bas', n.m - 24, at(n.at), 0.9); pluck(s.pizz, 'pizz', n.m - 12, at(n.at), 0.8); pluck(s.pizz, 'pizz', n.m, at(n.at), 0.5); }
      if (kind === 'stop') { type('........xxXxXx..', 0.9); hit(s.daktilo, 'zip', at(6.2), 0.8); hit(s.damga, 'bell', at(6), 0.35); }
      else { pluck(s.bas, 'bas', 38, at(6), 0.9); hit(s.damga, 'stamp', at(6), 1); }
    } else {
      pluck(s.bas, 'bas', a.r, at(0), 0.9); pluck(s.bas, 'bas', c1 === c2 ? a.f : b.r, at(4), 0.75);
      if (i % 2) pluck(s.bas, 'bas', (c1 === c2 ? a.r : b.f), at(7), 0.45);
      for (const x of [2, 6]) (x < 4 ? a : b).t.forEach((m, k) => pluck(s.pizz, 'pizz', m, at(x) + k * 0.009, 0.55));
      if (sec === 'A') type(i % 2 ? '..x...x...x.x.x.' : '..x...x...x...xx', 0.5);
      if (sec === 'B') [0, 1, 3, 4, 5, 7].forEach((x, k) => pluck(s.pizz, 'pizz', (x < 4 ? a : b).t[[0, 1, 2, 1, 2, 0][k]] + 12, at(x), 0.32));
    }
    const sing = (o) => notes.map((n) => ({ m: n.m && n.m + (o.up ?? 0), d: at(n.at + n.d) - at(n.at), v: (n.at % 2 ? 0.7 : 0.92) * o.v, cut: n.d > 1 ? o.long : o.short }));
    const last = take === 5;
    if (sec === 'B') {
      reed(s.klarnet, 'klarnet', t, sing({ v: 0.85, long: 1, short: 1 }));
      if (!kind) reed(s.fagot, 'fagot', t, [{ m: a.r + 12, d: 3 * e, v: 0.5, cut: 0.95 }, { m: a.r + 12, d: e, v: 0.35, cut: 0.6 }, { m: b.t[0] - 12, d: 4 * e, v: 0.45, cut: 0.9 }]);
      if (kind === 'rise') { type('....x.x.x.xxxxxx', 1); pluck(s.metal, 'metal', 81, at(6), 0.6); }
    } else {
      if (take === 1 || last) reed(s.fagot, 'fagot', t, sing({ v: last ? 0.65 : 0.9, up: -12, long: 0.6, short: 0.5 }));
      if (take > 1) reed(s.klarnet, 'klarnet', t, sing({ v: 0.8, long: 0.72, short: 0.55 }));
      if (take > 1) for (const n of notes) if (n.m && (last || n.d > 1 || n.at === 0)) pluck(s.metal, 'metal', n.m + 12, at(n.at), last ? 0.55 : 0.4);
    }
    return 8 * e;
  }

  desk.level(0.72);
  return {
    p, desk,
    strips: () => Object.values(s),
    step(t) {
      const sec = FORM[part], d = bar(t, sec);
      if (++i >= LENGTH[sec]) { i = 0; part = (part + 1) % FORM.length || 1; } // giriş yalnız başta
      return d;
    },
  };
}

// --- SUMO --------------------------------------------------------------------------

// Her yeni yasayla katılanlar, sırayla
export const LAW_BAND = ['Def', 'Bağlama', 'Akordeon', 'Parmak zili', 'Kanun', 'Davul ve alkış', 'İkinci klarnet', 'Daktilo', 'Düğün konvoyu'];

function sumoPiece(kit, target) {
  const desk = kit.desk(target, NEEDS.sumo.room), { hit, pluck, reed, saws } = kit;
  const p = { heat: 0.2, laws: 0 };
  const klarnet = desk.strip('Klarnet', 0.3, { pan: 0.05, send: 0.3 }), darbuka = desk.strip('Darbuka', 0.5, { pan: -0.15, send: 0.15 }), tuba = desk.strip('Tuba', 0.42, { send: 0.08 });
  const [def, saz, akordeon, zil, kanun, davul, ikinci, daktilo, korna] = [[0.3, 0.4, 0.2], [0.36, -0.35, 0.2], [0.36, 0.35, 0.2], [0.18, 0.5, 0.3], [0.3, -0.5, 0.3], [0.45, 0, 0.2], [0.2, -0.25, 0.3], [0.4, 0.55, 0.1], [0.17, -0.6, 0.35]]
    .map(([v, pan, send], k) => desk.strip(LAW_BAND[k], v, { pan, send }));
  const halk = desk.strip('Tribün', 0.6, { send: 0.5 });
  const FORM = ['A', 'B', 'A', 'C'];
  // On sekiz on altılık: D düm, T tek, k ke, S tokat
  const GROOVE = ['D...t...D...t...t.', 'D..kt.k.D..kt.k.t.', 'D.tkT.tkD.tkT.tkt.', 'DktkTktkDktkTktkTT'];
  const FILL = ['D...D...t.t.D.....', 'D...T...D.t.T.tkT.', 'D.D.T.tkD.tkTktkTT', 'DkDkTktkSktkTkTkSS'];
  let n = 0, e = 60 / 200;

  return {
    p, desk,
    strips: () => [klarnet, darbuka, tuba, halk, ...LAW_BAND.slice(0, p.laws).map((x) => desk.list.get(x))],
    step(t) {
      const sec = FORM[Math.floor(n / 8) % 4], i = n % 8, h = p.heat, L = p.laws, tight = h > 0.85 ? 3 : h > 0.55 ? 2 : h > 0.25 ? 1 : 0;
      desk.level((0.35 + 0.09 * h) / (1 + L * 0.035), t, 0.2);
      const [c1, c2, text, kind] = TUNE[sec][i], raw = line(text), notes = placed(sec === 'C' ? raw : nine(raw)), scale = sec === 'B' ? NIHAVENT : HICAZ;
      e += (60 / (198 + 62 * h + 2 * L) - e) * 0.5; // heyecanlandıkça hızlanır
      const at = (x) => t + x * e, ch = (x) => CHORDS[x < 4 ? c1 : c2], brk = kind === 'stop' || kind === 'end';
      if (sec === 'A') sing7(p, notes, at);

      // Klarnet: heyecan arttıkça süsler çoğalır
      const lead = [];
      for (const x of notes) {
        const v = (x.at % 2 ? 0.72 : 0.92) * (0.85 + h * 0.15), base = { m: x.m, d: x.d * e, v, cut: sec === 'B' ? 1 : x.d > 1 ? 0.9 : 0.78, slide: x.d > 1 ? 0.016 : 0.008 };
        if (x.m && x.d >= 3 && h > 0.5) { // uzun notanın sonu titrer
          const up = shift(x.m, 1, scale), k = 6;
          lead.push({ ...base, d: (x.d - 1.5) * e, cut: 1, from: shift(x.m, -1, scale) });
          for (let q = 0; q < k; q++) lead.push({ m: q % 2 ? x.m : up, d: (1.5 * e) / k, v: v * 0.85, cut: 1, slide: 0.004 });
        } else {
          if (x.m && x.d > 1 && chance(0.25 + h * 0.5)) base.from = shift(x.m, chance(0.6) ? 1 : -1, scale);
          lead.push(base);
        }
      }
      reed(klarnet, 'klarnet', t, lead);

      // Bas ve ritim
      if (brk) for (const x of notes) { if (x.m) reed(tuba, 'tuba', at(x.at), [{ m: x.m - 24, d: x.d * e, v: 0.95, cut: 0.7 }]); }
      else for (const [x, low] of [[0, 'r'], [2, 'f'], [4, 'r'], [6, 'f']]) reed(tuba, 'tuba', at(x), [{ m: ch(x)[low], d: 1.3 * e, v: x ? 0.75 : 0.95, cut: 0.75 }]);
      [...(i % 4 === 3 ? FILL : GROOVE)[tight]].forEach((c, k) => {
        if (c !== '.') hit(darbuka, { D: 'dum', T: 'tek', t: 'tek', k: 'ka', S: 'slap' }[c], at(k / 2), { D: 0.95, T: 0.85, t: 0.62, k: 0.36, S: 0.9 }[c] * (0.8 + h * 0.2));
      });
      if (h > 0.45) for (const x of [2, 6]) hit(halk, 'clap', at(x), (h - 0.3) * 0.9);
      if (h > 0.6 && i % 4 === 3) { hit(halk, 'hey', at(6), h); if (h > 0.8) hit(halk, 'hey', at(4), h * 0.7, 0.94); }

      // Yasalar
      if (L >= 1) for (let x = 0; x < 9; x++) hit(def, [2, 6, 8].includes(x) ? 'def' : 'defSoft', at(x), [2, 6, 8].includes(x) ? 0.9 : 0.35);
      if (L >= 2) for (const x of notes) if (x.m) for (let q = 0; q < x.d; q += 0.5) if (q === 0 || x.d > 1 || h > 0.4) pluck(saz, 'saz', x.m - 12, at(x.at + q), q === 0 ? 0.9 : 0.42);
      if (L >= 3 && !brk) for (const x of [1, 3, 5, 7, 8]) saws(akordeon, 'sawtooth', ch(x).t, at(x), 0.45 * e, 0.8, { cut: 2100, to: 1500, attack: 0.008, release: 0.05 });
      if (L >= 4) for (const [x, name] of [[0, 'zil'], [2, 'zilShut'], [3, 'zilShut'], [4, 'zil'], [6, 'zilShut'], [7, 'zilShut'], [8, 'zil']]) hit(zil, name, at(x), name === 'zil' ? 0.8 : 0.6);
      if (L >= 5 && !brk) for (let k = 0; k < 18; k++) { if (k % 9 === 8) continue; const c = ch(k / 2).t, q = [0, 1, 2, 3, 2, 1][k % 6]; pluck(kanun, 'kanun', (q === 3 ? c[0] + 12 : c[q]) + 12, at(k / 2), k % 2 ? 0.35 : 0.6); }
      if (L >= 6) { hit(davul, 'davul', at(0), 1); hit(davul, 'davul', at(4), 0.8); for (const x of [2, 3, 6, 7, 8]) hit(davul, 'cubuk', at(x), 0.32); for (const x of [2, 6, 8]) hit(davul, 'clap', at(x), 0.4); if (kind === 'end') for (const x of [5, 6, 7]) hit(davul, 'davul', at(x), 0.9); }
      if (L >= 7) reed(ikinci, 'klarnet', t, notes.map((x) => ({ m: x.m && shift(x.m, -2, scale), d: x.d * e, v: 0.8, cut: sec === 'B' ? 1 : 0.8 })));
      if (L >= 8) { [...'XxxxX.xxXxxxX.xxXx'].forEach((c, k) => c !== '.' && hit(daktilo, 'key', at(k / 2), c === 'X' ? 0.9 : 0.5)); if (i % 4 === 3) hit(daktilo, 'bell', at(8), 0.5); }
      if (L >= 9 && (i % 4 === 1 || kind === 'stop')) for (const x of kind === 'stop' ? [4, 5, 6, 7] : [0, 2, 4, 5, 6]) { const d = x === 7 || (x === 6 && !kind) ? 1.6 : 0.6; saws(korna, 'square', [69, 74], at(x), d * e, 0.9, { cut: 2300, spread: 11, attack: 0.012, release: 0.03 }); }
      n++;
      return 9 * e;
    },
  };
}

// --- PvP ARENA ---------------------------------------------------------------------

function pvpPiece(kit, target) {
  const desk = kit.desk(target, NEEDS.pvp.room), { hit, reed, saws, swell } = kit;
  const p = { state: 'buy', close: 0 }; // buy: alışveriş, fight: çatışma, ink: mürekkep daralıyor
  const yay = desk.strip('Pes yaylılar', 0.42, { pan: -0.2, send: 0.25 }), kalin = desk.strip('Pes üflemeli', 0.2, { pan: 0.2, send: 0.5 }), saat = desk.strip('Saat', 0.3, { pan: 0.35, send: 0.25 }), davul = desk.strip('Davul ve damga', 0.6, { send: 0.4 });
  const kalp = desk.strip('Kalp atışı', 0.5, { send: 0.12 }), ugultu = desk.strip('Uğultu', 0.3, { send: 0.4 }), uzak = desk.strip('Uzaktan metal', 0.12, { pan: 0.5, send: 1 }), gerilim = desk.strip('Gerilim', 0.16, { pan: -0.1, send: 0.5 });
  const PARTS = { buy: [yay, kalin, saat, davul, ugultu], fight: [kalp, ugultu, uzak], ink: [kalp, saat, yay, kalin, gerilim, ugultu] };
  // Ezgi yarı hızda: her sekizlik bir vuruş olur
  const slow = TUNE.A.slice(0, 4).concat(TUNE.A.slice(4)).flatMap(([c1, c2, text], b) => placed(line(text)).map((x) => ({ ...x, at: x.at + b * 8, chord: x.at < 4 ? c1 : c2 })));
  const RIFF = ['0', '', '0', '0', '', '0', '', '7', '0', '', '0', '0', '', '1', '', '0'];
  let beat = 0, state = p.state;

  const drone = (t, d, v, notes = [38, 45]) => saws(ugultu, 'sawtooth', notes, t, d, v, { cut: 170, to: 260, spread: 9, attack: d * 0.4, release: d * 0.5 });

  function buy(t) {
    const b = 60 / 100, k = beat % 64, chord = CHORDS[slow.findLast((x) => x.at <= k).chord], root = chord.r === 36 ? 36 : chord.r === 43 ? 43 : 38;
    for (let q = 0; q < 4; q++) {
      const s = RIFF[(k % 4) * 4 + q];
      if (s) for (const o of [0, 12]) saws(yay, 'sawtooth', [root + o + (s === '1' && root !== 38 ? 0 : Number(s))], t + (q * b) / 4, 0.09, (q ? 0.55 : 0.85) * (o ? 0.5 : 1), { cut: 1100, to: 320, attack: 0.006, release: 0.07 });
      if (q % 2 === 0) hit(saat, q ? 'tock' : 'tick', t + (q * b) / 4, 0.7);
    }
    const x = slow.find((s) => s.at === k);
    if (x?.m) { reed(kalin, 'kalin', t, [{ m: x.m - 24, d: x.d * b, v: 0.85, cut: 0.96 }]); reed(kalin, 'klarnet', t, [{ m: x.m - 12, d: x.d * b, v: 0.4, cut: 0.96 }]); p.words?.push({ t, k: slow.filter((s) => s.m && s.at >= k - (k % 8) && s.at < k).length, m: x.m }); }
    if (k % 4 === 0) hit(davul, 'davul', t, 0.9, 0.86);
    if (k % 4 === 2) hit(davul, 'davul', t + b / 2, 0.55, 0.86);
    if (k % 16 === 12) hit(davul, 'stamp', t + b * 2, 0.8);
    if (k % 32 === 31) for (let q = 0; q < 4; q++) hit(davul, 'davul', t + (q * b) / 4, 0.4 + q * 0.15, 1);
    if (k % 8 === 0) drone(t, 8 * b, 0.6, [root, root + 7]);
    return b;
  }

  function fight(t) {
    const b = 60 / 66;
    if (beat % 2 === 0) { hit(kalp, 'heart', t, 0.55); hit(kalp, 'heart', t + 0.27, 0.36, 0.94); }
    if (beat % 8 === 0) drone(t, 8 * b, 0.5);
    if (beat % 5 === 3 && chance(0.4)) hit(uzak, 'far', t + Math.random() * b, 0.5, [0.75, 0.84, 1, 1.12][Math.floor(Math.random() * 4)]);
    return b;
  }

  function ink(t) {
    const c = p.close, b = 60 / (70 + 66 * c);
    if (c > 0.3 || beat % 2 === 0) { hit(kalp, 'heart', t, 0.5 + c * 0.45); hit(kalp, 'heart', t + min(0.27, b * 0.38), 0.32 + c * 0.35, 0.94); }
    for (let q = 0; q < (c > 0.6 ? 4 : 2); q++) hit(saat, q % 2 ? 'tock' : 'tick', t + (q * b) / (c > 0.6 ? 4 : 2), 0.25 + c * 0.6);
    if (c > 0.25) for (let q = 0; q < 4; q++) if (RIFF[(beat % 4) * 4 + q]) saws(yay, 'sawtooth', [38 + (beat % 16 > 11 ? 1 : 0)], t + (q * b) / 4, 0.07, (c - 0.15) * (q ? 0.55 : 0.9), { cut: 500 + c * 900, to: 260, attack: 0.006, release: 0.06 });
    if (beat % 8 === 0) {
      drone(t, 8 * b, 0.6);
      // Yarım ses aralıklı yüksek küme: kulağı rahatsız etmesi istenir
      saws(gerilim, 'sawtooth', c > 0.55 ? [69, 70, 75, 81] : [62, 63, 69], t, 8 * b, 0.25 + c * 0.7, { cut: 500 + c * 700, to: 700 + c * 900, spread: 14, attack: 4 * b, release: b });
      if (c > 0.4) swell(gerilim, t + 4 * b, 4 * b, c * 0.7, 300, 1300);
      if (c > 0.45) reed(kalin, 'kalin', t, [{ m: 39, d: b, v: 0.9, cut: 0.9 }, { m: 42, d: b, v: 0.9, cut: 0.9 }, { m: 38, d: 4 * b, v: 1, cut: 0.95 }]);
    }
    return b;
  }

  const { min } = Math;
  return {
    p, desk,
    strips: () => PARTS[p.state],
    step(t) {
      if (state !== p.state) { state = p.state; beat = 0; if (state === 'fight') hit(davul, 'impact', t, 1); }
      // Çatışmada müzik iyice geri çekilir: silah sesi düşmanın yerini ele verir
      desk.level({ buy: 0.45, fight: 0.17, ink: 0.13 + 0.07 * p.close }[state], t, 0.5);
      const d = { buy, fight, ink }[state](t);
      beat++;
      return d;
    },
  };
}

// --- FERMAN: mehter ------------------------------------------------------------------

// state: 'plan' ordu kurulurken, 'war' savaşta. heat: çarpışmanın kızgınlığı, close: sona ne kadar yakın
function fermanPiece(kit, target) {
  const desk = kit.desk(target, NEEDS.ferman.room), { hit, pluck, reed } = kit, p = { state: 'plan', heat: 0, close: 0 };
  const kos = desk.strip('Kös', 0.4, { send: 0.3 }), davul = desk.strip('Davul', 0.42, { pan: -0.2, send: 0.2 }), nakkare = desk.strip('Nakkare', 0.36, { pan: 0.35, send: 0.2 }), zil = desk.strip('Zil', 0.2, { pan: 0.15, send: 0.3 }), cevgan = desk.strip('Çevgan', 0.17, { pan: -0.4, send: 0.25 });
  const zurna = desk.strip('Zurna', 0.3, { pan: 0.08, send: 0.3 }), ikinci = desk.strip('Zurnalar', 0.23, { pan: -0.28, send: 0.35 }), dem = desk.strip('Dem', 0.21, { pan: -0.1, send: 0.3 }), boru = desk.strip('Boru', 0.38, { pan: 0.3, send: 0.4 }), asker = desk.strip('Asker', 0.62, { send: 0.5 });
  const kanun = desk.strip('Kanun', 0.58, { pan: -0.35, send: 0.4 }), saz = desk.strip('Bağlama', 0.56, { pan: 0.3, send: 0.3 }), ney = desk.strip('Ney', 0.17, { send: 0.6 });
  const PARTS = { plan: [ney, kanun, saz, kos, cevgan], war: [kos, davul, nakkare, zil, cevgan, zurna, ikinci, dem, boru, asker] };
  const FORM = { plan: ['B', 'A'], war: ['M', 'A', 'M', 'K', 'A', 'K'] };
  // On altılıklar. Çarpışma kızıştıkça sıklaşır
  const KOS = ['X.......X.......', 'X.......X.....x.', 'X.....x.X.....x.', 'X..x..x.X..x..x.'], DAVUL = ['....x.x.....x.x.', 'X...x.x.X...x.x.', 'X..xx.x.X..xx.xx', 'X.xxx.xxX.xxX.xx'], NAKKARE = ['', 'X...x.x.X...x.x.', 'X.xxX.xxX.xxX.xx', 'XxxxXxxxXxxxXxxx'];
  const beats = (text, t, q, fn) => [...text].forEach((c, k) => { if (c !== '.') fn(t + k * q, c === 'X' ? 1 : 0.55, c === 'X'); });
  let state = p.state, part = 0, i = 0, e = 60 / 100 / 2;

  function plan(t, sec) { // çadırda hesap yapılırken: ney, kanun, uzaktan kös
    e = 60 / 80 / 2;
    const [c1, c2, text, kind] = TUNE[sec][i], notes = placed(line(text)), at = (x) => t + x * e, ch = (x) => CHORDS[x < 4 ? c1 : c2];
    reed(ney, 'ney', t, notes.map((n) => ({ m: n.m, d: n.d * e, v: n.at % 2 ? 0.6 : 0.8, cut: n.d > 1 ? 0.98 : 0.94, slide: 0.03 })));
    for (let k = 0; k < 8; k++) { const { t: c } = ch(k), q = [0, 1, 2, 3, 2, 1, 2, 1][k]; if (kind !== 'stop' || k < 4) pluck(kanun, 'kanun', (q === 3 ? c[0] + 12 : c[q]) + 12, at(k), k % 4 ? 0.38 : 0.62); }
    pluck(saz, 'saz', ch(0).r + (ch(0).r < 41 ? 12 : 0), at(0), 0.75); pluck(saz, 'saz', ch(4).r + (ch(4).r < 41 ? 12 : 0), at(4), 0.55);
    hit(kos, 'kos', at(0), 0.42); if (i % 2) hit(kos, 'kos', at(6), 0.24);
    hit(cevgan, 'cevgan', at(4), 0.4);
  }

  function war(t, sec) {
    const h = p.heat, end = p.close, tight = h > 0.66 ? 3 : h > 0.4 ? 2 : h > 0.15 ? 1 : 0;
    e += (60 / (98 + 20 * h + 12 * end) / 2 - e) * 0.5;
    const [c1, c2, text, kind] = TUNE[sec][i], notes = placed(line(text)), q = e / 2, at = (x) => t + x * e, call = kind === 'call', stop = kind === 'stop';
    // Vurmalılar
    if (stop || kind === 'end') for (const n of notes) { if (n.m) { hit(kos, 'kos', at(n.at), 0.9); hit(davul, 'davul', at(n.at), 0.8); } }
    else { beats(KOS[tight], t, q, (x, v) => hit(kos, 'kos', x, v)); beats(DAVUL[tight], t, q, (x, v, big) => hit(davul, big ? 'davul' : 'cubuk', x, big ? 0.9 : 0.5)); }
    beats(end > 0.3 ? NAKKARE[3] : NAKKARE[tight], t, q, (x, v) => hit(nakkare, 'nakkare', x, v * (0.6 + 0.4 * max(h, end)) * (end > 0.3 ? 0.6 + (0.4 * (x - t)) / (8 * e) : 1)));
    if (stop) for (let k = 8; k < 16; k++) hit(nakkare, 'nakkare', t + k * q, 0.3 + (k - 8) * 0.09); // boşluğu nakkare doldurur
    for (const x of [0, 2, 4, 6]) hit(cevgan, 'cevgan', at(x), x % 4 ? 0.75 : 0.45);
    if (i === 0) hit(zil, 'crash', t, 0.9, 0.86);
    if (tight) for (const x of tight > 2 ? [2, 4, 6] : [2, 6]) hit(zil, 'crash', at(x), 0.5, 1.12);
    // Ezgi: heyecan arttıkça süsler çoğalır, zurnalar kalabalıklaşır
    const sing = (up, v) => notes.map((n) => ({ m: n.m && n.m + up, d: n.d * e, v: (n.at % 2 ? 0.75 : 0.95) * v, cut: n.d > 1 ? 0.95 : 0.82, slide: 0.01, from: n.m && n.d > 1 && chance(0.2 + h * 0.4) ? shift(n.m, chance(0.6) ? 1 : -1, HICAZ) + up : undefined }));
    if (call) { reed(boru, 'boru', t, sing(0, 0.95)); reed(boru, 'boru', at(0.03), sing(-12, 0.8)); }
    else {
      reed(zurna, 'zurna', t, sing(0, 0.8 + h * 0.2)); reed(ikinci, 'zurna2', at(0.03), sing(h > 0.66 ? 0 : -12, 0.85));
      if (h > 0.5 && !stop) for (const x of [0, 4]) reed(boru, 'boru', at(x), [{ m: CHORDS[x ? c2 : c1].t[2], d: 1.6 * e, v: 0.65 + h * 0.2, cut: 0.8 }]);
    }
    reed(dem, 'kalin', t, [{ m: 50, d: (stop ? 4 : 8) * e, v: 0.6, cut: 0.98 }]);
    if (h > 0.45 && i % 4 === 3) { hit(asker, 'hey', at(6), h); if (h > 0.75) hit(asker, 'hey', at(4), h * 0.7, 0.94); }
    if (end > 0.45 && i % 2) reed(boru, 'boru', at(4), [{ m: 75, d: 2 * e, v: end, cut: 0.95 }, { m: 74, d: 2 * e, v: end, cut: 0.9 }]);
  }

  const { max } = Math;
  return {
    p, desk, strips: () => PARTS[p.state],
    step(t) {
      if (state !== p.state) { state = p.state; part = i = 0; if (state === 'war') e = 60 / 100 / 2; }
      desk.level(state === 'war' ? 0.31 + 0.02 * p.heat : 0.46, t, 0.4);
      const sec = FORM[state][part];
      (state === 'war' ? war : plan)(t, sec);
      if (++i >= TUNE[sec].length) { i = 0; part = (part + 1) % FORM[state].length; }
      return 8 * e;
    },
  };
}

export const PIECES = { menu: menuPiece, sumo: sumoPiece, pvp: pvpPiece, ferman: fermanPiece };
