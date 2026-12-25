// Savaş alanının sesleri: kılıç, yay, top, nal, ayak sesi, boru ve askerin bağırışı.
import { addClips, warmClips } from '../sound.js';
const { sin, tanh, random, min, max, PI } = Math, TAU = PI * 2;
const any = (a, b) => a + random() * (b - a);

// Pirinç boru. notes: [başlangıç, süre, frekans]
export function brass(d, { SR, biquad }, notes, { voices = 2, cut = 1500 } = {}) {
  const top = biquad('lp', cut), bell = biquad('bp', cut * 0.8, 0.9);
  for (let v = 0; v < voices; v++) {
    const off = 1 + (v - (voices - 1) / 2) * 0.007;
    let ph = random();
    for (const [at, len, f] of notes) {
      const s = Math.floor(at * SR), n = min(d.length - s, Math.floor((len + 0.12) * SR));
      for (let i = 0; i < n; i++) {
        const t = i / SR, env = min(1, t / 0.035) * (t > len ? max(0, 1 - (t - len) / 0.12) : 1) * (0.82 + 0.18 * min(1, t / 0.3));
        ph += (f * off * (1 - 0.03 * max(0, 1 - t / 0.05)) * (1 + 0.004 * sin(TAU * 5.2 * t) * min(1, t / 0.5))) / SR;
        const x = sin(TAU * ph);
        d[s + i] += tanh((x + 0.35 * sin(TAU * 2 * ph + 0.6)) * (0.6 + env * 2.6)) * env;
      }
    }
  }
  for (let i = 0; i < d.length; i++) d[i] = top(d[i]) + bell(d[i]) * 0.7;
}
// Kalabalığın sesi: birkaç kalın ses, ağzın biçimini veren üç süzgeçten geçer
export function crowd(d, { SR, biquad }, { from, to, len, mouth, n = 7 }) {
  const raw = new Float32Array(d.length);
  for (let v = 0; v < n; v++) {
    const base = any(95, 190), late = any(0, 0.09), hold = len * any(0.75, 1);
    let ph = random();
    for (let i = Math.floor(late * SR); i < d.length; i++) {
      const t = i / SR - late;
      if (t > hold + 0.25) break;
      ph = (ph + (base * (from + (to - from) * min(1, t / hold)) * (1 + 0.012 * sin(TAU * 5.5 * t + v))) / SR) % 1;
      raw[i] += (ph * 2 - 1 + (random() - 0.5) * 0.7) * min(1, t / 0.05) * (t > hold ? max(0, 1 - (t - hold) / 0.25) : 1);
    }
  }
  const [a, b, c] = mouth.map((f, i) => biquad('bp', f, [4, 6, 7][i]));
  for (let i = 0; i < d.length; i++) d[i] = a(raw[i]) * 1.2 + b(raw[i]) * 0.8 + c(raw[i]) * 0.35;
}
const blade = (d, { ring, hiss }, at, a) => { const f = any(0.82, 1.22); ring(d, [[1480, 0.7, 0.07], [2230, 0.8, 0.1], [3170, 0.6, 0.075], [4390, 0.45, 0.05], [6120, 0.25, 0.03]].map(([q, k, tau]) => [q * f * any(0.985, 1.015), a * k * any(0.6, 1), tau * any(0.6, 1.3)]), at); hiss(d, a * 0.9, 0.006, ['hp', 2400], at); };
const wood = (d, { ring, hiss }, at, a) => { const f = any(0.8, 1.2); ring(d, [[285 * f, a * 0.9, 0.03], [520 * f, a * 0.7, 0.02], [860 * f, a * 0.45, 0.012]], at); hiss(d, a * 0.8, 0.012, ['bp', 1500, 0.8], at); };

addClips({
  clang: [0.5, (d, q) => { blade(d, q, 0, 1); q.ring(d, [[any(190, 240), 0.5, 0.02]]); if (random() < 0.5) blade(d, q, any(0.05, 0.09), 0.5); }, 6, 0.42],
  thrust: [0.3, (d, q) => { wood(d, q, 0, 1); q.hiss(d, 0.7, 0.03, ['lp', 600]); }, 5, 0.55],
  slam: [0.7, (d, q) => { q.skin(d, 170, 58, 0.025, 1, 0.12); q.hiss(d, 1, 0.045, ['lp', 1000]); for (let i = 0; i < 4; i++) (i % 2 ? blade : wood)(d, q, any(0, 0.07), 0.4); }, 4, 0.8],
  bow: [0.34, (d, { SR, ring, biquad }) => { const f = any(0.9, 1.15), a = biquad('bp', 1300 * f, 1.3), b = biquad('bp', 2700 * f, 1.3); ring(d, [[146 * f, 0.5, 0.045], [292 * f, 0.4, 0.03], [441 * f, 0.25, 0.018]]); for (let i = 0; i < d.length; i++) { const k = min(1, i / SR / 0.24), n = random() * 2 - 1; d[i] += (a(n) * (1 - k) + b(n) * k) * sin(PI * k) ** 2 * 1.3; } }, 5, 0.45],
  cannon: [2.6, (d, { skin, hiss, crush, SR }) => { hiss(d, 1, 0.012, ['hp', 1100]); skin(d, 150, 34, 0.07, 1.2, 0.4); hiss(d, 1, 0.15, ['lp', 800]); hiss(d, 1.2, 0.55, ['lp', 260]); crush(d, 2); const far = Math.floor(SR * 0.37); for (let i = d.length - 1; i >= far; i--) d[i] += d[i - far] * 0.16; }, 2, 1, true],
  blast: [1.9, (d, { skin, hiss, crush }) => { skin(d, 115, 36, 0.05, 1, 0.28); hiss(d, 1.1, 0.08, ['lp', 1700]); hiss(d, 0.8, 0.24, ['bp', 420, 0.6]); crush(d, 1.9); for (let i = 0; i < 18; i++) hiss(d, any(0.05, 0.18), any(0.004, 0.014), ['bp', any(700, 2600), 1.2], any(0.12, 1.2)); }, 3, 1, true],
  hoof: [0.5, (d, { ring, hiss }) => { for (let h = 0; h < 3; h++) { const late = any(0, 0.13); for (const at of [0, 0.105, 0.2]) { const a = any(0.5, 1); ring(d, [[any(400, 560), a * 0.6, 0.012], [any(860, 1100), a * 0.35, 0.008]], late + at); hiss(d, a, 0.015, ['lp', 700], late + at); } } }, 4, 0.55],
  march: [0.36, (d, { ring, hiss }) => { for (let i = 0; i < 9; i++) { const at = any(0, 0.1); hiss(d, any(0.4, 0.9), 0.014, ['lp', any(500, 950)], at); ring(d, [[any(85, 130), 0.5, 0.02], [any(3600, 5400), 0.05, 0.02]], at); } }, 4, 0.5, true],
  thud: [0.3, (d, { skin, hiss }) => { skin(d, any(150, 190), any(62, 78), 0.02, 1, 0.05); hiss(d, 0.8, 0.028, ['lp', 900]); }, 4, 0.6],
  hammer: [0.3, (d, { ring, hiss }) => { const f = any(0.92, 1.1); ring(d, [[410 * f, 0.7, 0.03], [1250 * f, 0.45, 0.03], [2140 * f, 0.3, 0.02]]); hiss(d, 0.7, 0.004, ['hp', 1800]); }, 4, 0.5],
  pen: [0.24, (d, { SR, biquad }) => { const f = biquad('bp', any(2200, 3000), 1.1); for (let i = 0; i < d.length; i++) { const t = i / SR; d[i] = f(random() * 2 - 1) * sin(PI * min(1, t / 0.22)) * (0.6 + 0.4 * sin(TAU * 21 * t)); } }, 3, 0.22],
  bugle: [0.85, (d, q) => brass(d, q, [[0, 0.09, 587.3], [0.125, 0.09, 587.3], [0.25, 0.36, 880]], { cut: 2600 }), 1, 0.34],
  mehter: [2, (d, { skin, hiss, ring }) => { for (const [at, a] of [[0, 1], [0.5, 0.7], [0.75, 0.7], [1, 1], [1.5, 0.8]]) { skin(d, 118, 58, 0.03, a, 0.16, at); hiss(d, a * 0.4, 0.02, ['lp', 900], at); } for (const at of [0.25, 1.25, 1.75]) { ring(d, [[3300, 0.12, 0.09], [4700, 0.08, 0.06]], at); hiss(d, 0.25, 0.03, ['hp', 3000], at); } }, 1, 0.6, true],
  trumpet: [1.1, (d, q) => { brass(d, q, [[0, 0.16, 392], [0.15, 0.62, 587]], { voices: 3, cut: 2900 }); q.hiss(d, 0.5, 0.3, ['bp', 1900, 0.8], 0.1); }, 2, 0.5, true],
  horn: [2.6, (d, q) => brass(d, q, [[0, 0.42, 146.8], [0.44, 1.7, 220]], { voices: 3, cut: 1100 }), 1, 0.8, true],
  wail: [1.2, (d, q) => crowd(d, q, { from: 1.25, to: 0.7, len: 0.75, mouth: [480, 900, 2400] }), 3, 0.55, true],
  shout: [1.25, (d, q) => crowd(d, q, { from: 1.25, to: 1.55, len: 0.8, mouth: [740, 1150, 2500], n: 8 }), 3, 0.6, true],
});
export const warm = warmClips;
