// Kovalamacanın müziği: parmak ucunda yürüyen bir curcuna (10/8: 3+2+2+3), la üstüne, artık ikilili. Fagot sinsi sinsi gezer,
// zabıta yaklaştıkça klarnet, kemanlar ve darbuka telaşa kapılır. Ezgi öbür parçalar gibi yedi heceyi söyler: "kay-be-den ku-ral ko-yar".
import { line, placed, sing7 } from '../music.js';
const { floor, random } = Math, chance = (p) => random() < p;
const CHORDS = { Am: { r: 33, f: 40, t: [57, 60, 64] }, F: { r: 41, f: 36, t: [57, 60, 65] }, E: { r: 40, f: 35, t: [56, 59, 64] }, B: { r: 35, f: 39, t: [59, 63, 69] } }, SCALE = [9, 11, 0, 3, 4, 5, 8];
const TUNE = {
  A: [['Am', 'A4 B4 C5 D#5:2 E5:2 C5 B4:2'], ['Am', 'A4 B4 C5 B4:2 A4:2 -:3'], ['F', 'F5 E5 D#5 E5:2 C5:2 A4 C5:2'], ['E', 'B4 C5 B4 G#4:2 E4:2 -:3', 'stop'], ['Am', 'A4 B4 C5 D#5:2 E5:2 C5 B4:2'], ['F', 'E5 F5 E5 D#5:2 C5:2 A4:3'], ['E', 'B4 D#5 E5 F5:2 E5:2 D#5 B4:2'], ['Am', 'A4 E4 G#4 A4:2 -:5', 'end']],
  B: [['Am', 'E5:3 A5:2 G#5:2 E5:3'], ['F', 'F5:3 E5:2 D#5:2 C5:3'], ['B', 'D#5:3 F5:2 E5:2 D#5:3'], ['E', 'E5:5 B4:5'], ['Am', 'A5:3 G#5:2 A5:2 B5:3'], ['F', 'A5:3 F5:2 E5:2 C5:3'], ['E', 'D#5 E5 F5 E5:2 D#5:2 C5 B4:2'], ['Am', 'A4:3 C5:2 A4:2 -:3', 'stop']],
  C: [['Am', 'A4 - A4 C5 - B4 - A4 G#4 A4'], ['Am', 'E4 - E4 A4 - G#4 - F4 E4 D#4'], ['F', 'F4 A4 C5 F5 E5 D#5 C5 B4 C5 A4'], ['E', 'G#4 B4 E5 -:2 B4 G#4 E4:3'], ['Am', 'A4 - A4 C5 - B4 - A4 G#4 A4'], ['B', 'B4 D#5 A5 G#5 F5 E5 D#5 C5 B4 A4'], ['E', 'G#4 A4 B4 C5 B4 A4 G#4 F4 E4 D#4'], ['Am', 'E4 G#4 A4:3 -:5', 'end']],
};
const near = (m, k) => { const i = SCALE.indexOf(m % 12); if (i < 0) return m; const to = SCALE[(i + k + 7) % 7]; return k < 0 ? m - ((m % 12 - to + 12) % 12) : m + ((to - (m % 12) + 12) % 12); };
const WALK = [...new Set(Object.values(CHORDS).flatMap((c) => [c.r, c.f, c.r + 12, c.f + 12]))].sort((a, b) => a - b), TIP = [...new Set(Object.values(TUNE).flat().flatMap(([, t]) => line(t).map((n) => n.m).filter(Boolean)))].sort((a, b) => a - b);
export const NEEDS = { kacak: { room: { seconds: 1.2, dark: 0.35, wet: 0.36 }, hits: ['dum', 'tek', 'ka', 'tick', 'tock', 'kasik', 'davul', 'clap', 'zilShut', 'zil', 'defSoft', 'bell', 'hey'], plucks: [['bas', WALK], ['pizz', TIP]] } };

// p: heat (zabıta ne kadar yakın, 0-1), son (son saniyeler)
function kacak(kit, target) {
  const desk = kit.desk(target, NEEDS.kacak.room), { hit, reed, saws, pluck } = kit, p = { heat: 0.2, son: 0 };
  const fagot = desk.strip('Fagot', 0.34, { pan: -0.12, send: 0.24 }), klarnet = desk.strip('Klarnet', 0.29, { pan: 0.14, send: 0.3 }), pizz = desk.strip('Çimdik yaylılar', 0.34, { pan: 0.3, send: 0.28 }), bas = desk.strip('Kontrbas', 0.5, { send: 0.08 }), dar = desk.strip('Darbuka', 0.44, { pan: -0.18, send: 0.16 }), saat = desk.strip('Saat', 0.22, { pan: 0.38, send: 0.34 }), davul = desk.strip('Davul', 0.36, { send: 0.12 }), keman = desk.strip('Kemanlar', 0.2, { pan: -0.34, send: 0.36 }), zil = desk.strip('Ziller', 0.14, { pan: 0.46, send: 0.3 }), halk = desk.strip('El çırpma', 0.34, { send: 0.4 });
  const FORM = ['C', 'A', 'B', 'A'], GROOVE = ['D...t.t...D...t.t...', 'D..kt.t.k.D.k.t.tkt.', 'D.tkT.TktkD.tkT.TkTk'], STEPS = [0, 3, 5, 7]; let n = 0, e = 60 / 236;
  return {
    p, desk,
    step(t) {
      const sec = FORM[floor(n / 8) % 4], i = n % 8, h = p.son ? 1 : p.heat, tight = h > 0.62 ? 2 : h > 0.3 ? 1 : 0, [name, text, kind] = TUNE[sec][i], c = CHORDS[name], notes = placed(line(text)), at = (x) => t + x * e, brk = kind === 'stop' || kind === 'end', sly = h < 0.34;
      desk.level(0.34 + 0.08 * h, t, 0.25); e += (60 / (232 + 52 * h + (p.son ? 22 : 0)) - e) * 0.45; if (sec === 'A') sing7(p, notes, at);
      // Ezgi: sakinken fagot ve çimdik, telaşta klarnet; uzun notaya alttan kayar
      const sung = (down, len) => notes.map((x) => { const q = { m: x.m && x.m - down, d: x.d * e, v: (x.at % 2 ? 0.7 : 0.9) * (0.84 + h * 0.16), cut: x.d > 1 ? len : 0.5, slide: x.d > 1 ? 0.016 : 0.006 }; if (q.m && x.d > 1 && chance(0.4)) q.from = near(x.m, -1) - down; return q; });
      if (sly || sec === 'C') reed(fagot, 'fagot', t, sung(12, 0.72)); if (!sly || sec === 'B') reed(klarnet, 'klarnet', t, sung(sly ? 12 : 0, 0.9)); if (sly || sec !== 'B') for (const x of notes) if (x.m) pluck(pizz, 'pizz', x.m, at(x.at), sly ? 0.8 : 0.5);
      if (h > 0.55 && !brk) reed(keman, 'keman', t, notes.map((x) => ({ m: x.m && near(near(x.m, 1), 1), d: x.d * e, v: 0.75, cut: x.d > 1 ? 0.95 : 0.6 })));
      // Kontrbas parmak ucunda yürür: 3+2+2+3
      if (brk) for (const x of notes) { if (x.m) pluck(bas, 'bas', c.r + 12, at(x.at), 0.8); } else for (const [k, x] of STEPS.entries()) pluck(bas, 'bas', [c.r, c.f, c.r + 12, c.f][k], at(x), k ? 0.75 : 1); if (h > 0.6 && !brk) for (const x of [2, 9]) pluck(bas, 'bas', c.f + 12, at(x), 0.6);
      [...GROOVE[tight]].forEach((x, k) => { if (x !== '.' && !(brk && k > 13)) hit(dar, { D: 'dum', T: 'tek', t: 'tek', k: 'ka' }[x], at(k / 2), { D: 0.95, T: 0.85, t: 0.58, k: 0.32 }[x] * (0.72 + h * 0.3)); });
      // Meydandaki saat: sessizlikte tık tık, son saniyelerde çan
      if (sly) for (let x = 0; x < 10; x++) hit(saat, x % 2 ? 'tock' : 'tick', at(x), x % 5 ? 0.35 : 0.6); else for (const x of [1, 4, 6, 8, 9]) if (chance(0.5 + h * 0.4)) hit(saat, 'kasik', at(x), 0.5); if (p.son && i % 2 === 0) hit(saat, 'bell', at(0), 0.9, 0.5);
      if (h > 0.3) { hit(davul, 'davul', at(0), 0.85); if (!brk) hit(davul, 'davul', at(5), 0.65); } if (h > 0.45) for (const x of STEPS.slice(1)) hit(halk, 'clap', at(x), 0.25 + h * 0.4); if (h > 0.5) for (const x of [0, 3, 5, 7, 8.5]) hit(zil, x ? 'zilShut' : 'zil', at(x), 0.6);
      if (!sly && !brk) for (const x of STEPS) saws(keman, 'sawtooth', c.t, at(x) + (x ? 0 : e), 0.4 * e, 0.5, { cut: 1900, to: 1300, attack: 0.008, release: 0.05 });
      if (kind === 'end') { hit(zil, 'defSoft', at(5), 0.7); if (h > 0.6) hit(halk, 'hey', at(7), 0.7); } n++; return 10 * e;
    },
  };
}
export const PIECES = { kacak };
