// Gece yarışının sesleri: motorlar, lastik, yağmur, kornalar, çarpmalar, tren. Hiçbiri kayıt değildir.
import { addClips, context, isMuted, outlet, play, playAt } from '../sound.js';
import { addLoops, air, loop, need, work } from '../loops.js';
const { sin, min, max, abs, exp, floor, tanh, PI, hypot, cos } = Math, TAU = PI * 2;

addLoops({
  'sd-yagmur': [4, function* (d, q) { const lo = q.biquad('lp', 900), hi = q.biquad('hp', 3800); yield* air(d, q, (x) => lo(x) * 0.5 + hi(x) * 0.5 + (Math.random() < 0.0016 ? x * 1.6 : 0)); }],
  'sd-lastik': [1.6, function* (d, q) { const a = q.biquad('bp', 930, 14), b = q.biquad('bp', 1390, 18), c = q.biquad('bp', 2100, 9); yield* air(d, q, (x, t) => (a(x) * 1.2 + b(x) + c(x) * 0.5) * (0.8 + 0.2 * sin(TAU * 23 * t))); }],
  'sd-ruzgar': [3, function* (d, q) { const a = q.biquad('bp', 420, 0.8), b = q.biquad('bp', 1100, 0.6); yield* air(d, q, (x, t) => a(x) * (0.8 + 0.2 * sin(TAU * t / 1.5)) + b(x) * 0.4); }],
  'sd-ray': [1.44, function* (d, q) { const a = q.biquad('lp', 240), b = q.biquad('bp', 760, 1.2); yield* air(d, q, (x, t) => { const k = t % 0.36, hitk = exp(-k / 0.03) + 0.7 * exp(-max(0, k - 0.11) / 0.03) * (k > 0.11 ? 1 : 0); return a(x) * 1.6 + b(x) * (0.12 + hitk * 1.5); }); }],
});
const inharmonic = (q, d, list, at = 0) => q.ring(d, list.map(([f, a, t]) => [f * (0.94 + Math.random() * 0.12), a, t]), at);
addClips({
  // Seferin fişi: yazıcı cızırtısı, sonunda kasa zili
  sdFis: [1.3, (d, q) => { for (let k = 0; k < 9; k++) q.hiss(d, 0.5 + 0.2 * (k % 2), 0.028, ['bp', 1900 + 500 * (k % 3), 2.2], k * 0.075); q.ring(d, [[2093, 1, 0.2], [4186, 0.4, 0.12], [5274, 0.25, 0.08]], 0.74); }, 1, 0.5],
  // Garaj: marş ve tutan motor, kalkan kepenk, hep birden kalkış
  sdMars: [0.95, (d, q) => { for (let k = 0; k < 4; k++) { q.hiss(d, 0.7, 0.03, ['bp', 620 + 60 * k, 1.6], k * 0.075); q.skin(d, 118, 92, 0.03, 0.6, 0.035, k * 0.075); } const lp = q.biquad('lp', 780), n = floor(0.3 * q.SR); for (let i = n; i < d.length; i++) { const t = i / q.SR - 0.3, f = 46 + 34 * exp(-t * 5), p = (t * f + 0.6 * exp(-t * 5)) % 1; d[i] += lp((p < 0.5 ? 1 : -0.7) * (1 - p) + (Math.random() - 0.5) * 0.5) * exp(-t * 3.6) * min(1, t * 40) * 1.5; } }, 3, 0.5],
  sdKepenk: [1.35, (d, q) => { const bp = q.biquad('bp', 1150, 0.7); for (let i = 0; i < d.length; i++) { const t = i / q.SR, u = t / 1.2; if (u < 1) d[i] += bp(Math.random() * 2 - 1) * (0.35 + 0.65 * abs(sin(PI * t * (17 + 9 * u))) ** 6) * min(1, t * 14) * (1 - u * 0.35); } for (let k = 0; k < 16; k++) inharmonic(q, d, [[540, 0.3, 0.03], [1310, 0.24, 0.022], [2240, 0.16, 0.014]], 0.04 + k * 0.071); q.skin(d, 128, 62, 0.02, 1, 0.09, 1.18); q.hiss(d, 0.9, 0.03, ['lp', 1600], 1.18); }, 1, 0.5],
  sdKalkis: [1.3, (d, q) => { const lp = q.biquad('lp', 950), hi = q.biquad('bp', 1500, 5); for (let i = 0; i < d.length; i++) { const t = i / q.SR, f = 60 + 95 * min(1, t * 1.3), p = (t * f * 0.8) % 1, r = Math.random() * 2 - 1, e = min(1, t * 9) * (t > 0.7 ? exp(-(t - 0.7) * 4.5) : 1); d[i] += (lp((p < 0.45 ? 1 : -0.8) + r * 0.35) * 0.9 + hi(r) * 0.8 * exp(-t * 2.4)) * e; } }, 1, 0.4],
  sdCarpma: [0.9, (d, q) => { q.skin(d, 150, 46, 0.03, 1, 0.16); q.hiss(d, 1.3, 0.05, ['lp', 2600]); inharmonic(q, d, [[212, 0.6, 0.09], [391, 0.5, 0.12], [683, 0.4, 0.09], [1130, 0.3, 0.07], [1890, 0.2, 0.05]]); for (let k = 0; k < 7; k++) inharmonic(q, d, [[2600 + k * 420, 0.14, 0.03]], 0.04 + Math.random() * 0.22); q.crush(d, 1.9); }, 4, 0.95],
  sdTok: [0.4, (d, q) => { q.skin(d, 170, 70, 0.02, 1, 0.07); q.hiss(d, 0.7, 0.02, ['lp', 1700]); inharmonic(q, d, [[320, 0.4, 0.05], [560, 0.25, 0.04]]); q.crush(d, 1.4); }, 4, 0.7],
  sdKasa: [0.5, (d, q) => { for (const at of [0, 0.03, 0.07, 0.12]) { inharmonic(q, d, [[430, 0.6, 0.03], [760, 0.5, 0.022], [1240, 0.3, 0.014]], at * (0.8 + Math.random() * 0.5)); q.hiss(d, 0.7, 0.012, ['bp', 1900, 0.7], at); } }, 4, 0.6],
  sdCam: [0.8, (d, q) => { q.hiss(d, 0.7, 0.03, ['hp', 3600]); for (let k = 0; k < 15; k++) inharmonic(q, d, [[2900 + Math.random() * 4200, 0.35, 0.03 + Math.random() * 0.05]], Math.random() ** 1.6 * 0.4); }, 3, 0.5],
  sdBariyer: [0.7, (d, q) => { q.hiss(d, 1.4, 0.018, ['bp', 1500, 0.6]); inharmonic(q, d, [[260, 0.8, 0.05], [540, 0.6, 0.06], [980, 0.4, 0.04]]); q.hiss(d, 0.7, 0.02, ['bp', 2500, 0.8], 0.09); inharmonic(q, d, [[610, 0.4, 0.08], [1420, 0.3, 0.09]], 0.16); }, 2, 0.85],
  sdKapi: [0.6, (d, q) => { const f = q.biquad('bp', 3300, 0.8), n = d.length; for (let i = 0; i < n; i++) { const t = i / q.SR; d[i] += f(Math.random() * 2 - 1) * min(1, t / 0.02) * exp(-t / 0.09) * 1.2; } q.skin(d, 140, 80, 0.02, 0.7, 0.05, 0.2); q.hiss(d, 0.4, 0.012, ['bp', 1200, 1], 0.2); }, 2, 0.45],
  sdBin: [0.22, (d, q) => { let ph = 0; for (let i = 0; i < d.length; i++) { const t = i / q.SR; ph += (TAU * (300 + 520 * min(1, t / 0.07))) / q.SR; d[i] += sin(ph) * exp(-t / 0.045) * min(1, t / 0.004); } }, 3, 0.4],
  sdZil: [1.1, (d, q) => { q.ring(d, [[1318, 1, 0.16], [2637, 0.35, 0.08], [3950, 0.12, 0.04]]); q.ring(d, [[1046, 1, 0.24], [2093, 0.35, 0.12], [3140, 0.12, 0.05]], 0.19); }, 1, 0.42],
  sdGaz: [1.2, (d, q) => { const f = q.biquad('bp', 900, 0.7), g = q.biquad('hp', 3000); let ph = 0; for (let i = 0; i < d.length; i++) { const t = i / q.SR, x = Math.random() * 2 - 1, e = min(1, t / 0.05) * exp(-t / 0.42); ph += (TAU * (70 + 190 * min(1, t / 0.6))) / q.SR; d[i] += (f(x) * 1.5 + g(x) * 0.5) * e + tanh(sin(ph) * 2.2) * 0.45 * e; } q.skin(d, 120, 52, 0.03, 1, 0.1); }, 2, 0.75],
  sdSiyir: [0.5, (d, q) => { const f = q.biquad('bp', 760, 1.1), g = q.biquad('bp', 1900, 1.4); for (let i = 0; i < d.length; i++) { const t = i / q.SR, x = Math.random() * 2 - 1, e = sin(min(1, t / 0.42) * PI) ** 2; d[i] += (f(x) * 1.4 + g(x) * 0.6) * e; } }, 3, 0.6],
  sdTren: [2.6, (d, q) => { const hz = [277, 349, 415, 554], ph = hz.map(() => 0), f = q.biquad('lp', 2300); for (let i = 0; i < d.length; i++) { const t = i / q.SR, e = min(1, t / 0.07) * (t > 1.9 ? exp(-(t - 1.9) / 0.16) : 1) * (t > 0.62 && t < 0.78 ? 0.08 : 1); let s = 0; hz.forEach((h, k) => { ph[k] = (ph[k] + (h * (1 + 0.003 * sin(TAU * 5 * t + k))) / q.SR) % 1; s += ph[k] * 2 - 1; }); d[i] += f(tanh(s * 0.7)) * e; } }, 1, 0.75],
  sdCan: [0.5, (d, q) => { q.ring(d, [[987, 1, 0.12], [1482, 0.5, 0.08], [2467, 0.4, 0.05]]); q.hiss(d, 0.3, 0.003, ['hp', 3000]); }, 1, 0.34],
  sdTas: [0.3, (d, q) => { q.skin(d, 190, 90, 0.012, 1, 0.04); q.skin(d, 170, 80, 0.012, 0.8, 0.04, 0.075); q.hiss(d, 0.5, 0.01, ['lp', 1200]); }, 2, 0.6],
  sdBip: [0.35, (d, q) => { q.ring(d, [[523, 1, 0.1], [1046, 0.4, 0.07], [1569, 0.2, 0.04]]); }, 1, 0.45],
  sdBasla: [0.9, (d, q) => { q.ring(d, [[1046, 1, 0.24], [1568, 0.6, 0.2], [2093, 0.4, 0.14]]); }, 1, 0.5],
}, { lazy: true, of: 'durak' });

// Havalı korna: her rengin kısa bir ezgisi var [yarım ses, uzunluk]
const TUNES = [[[0, 1], [4, 1], [7, 2.4]], [[7, 1], [7, 1], [12, 2.4]], [[0, 1], [1, 1], [4, 1], [5, 2.2]], [[12, 1], [7, 1], [9, 1], [12, 2]], [[8, 0.8], [7, 0.8], [4, 0.8], [1, 0.8], [0, 2]], [[0, 1], [5, 0.7], [9, 0.7], [5, 2.2]], [[0, 0.7], [null, 0.5], [0, 2.6]], [[7, 1], [5, 1], [3, 1], [0, 2.2]], [[0, 0.7], [7, 0.7], [0, 0.7], [7, 2]], [[-5, 1], [0, 2.8]], [[4, 0.7], [5, 0.7], [7, 0.7], [11, 0.7], [12, 1.8]], [[12, 0.7], [11, 0.7], [7, 1.2], [4, 2]]];
export function korna(k, vol = 1, pan = 0) {
  const ctx = context(); if (!ctx || isMuted() || vol < 0.03) return;
  const out = ctx.createGain(), side = ctx.createStereoPanner(), body = ctx.createBiquadFilter(), hp = ctx.createBiquadFilter(), env = ctx.createGain(), o = [-7, 6].map((c) => { const x = ctx.createOscillator(); x.type = 'sawtooth'; x.detune.value = c; x.connect(body); return x; }), sq = ctx.createOscillator(); sq.type = 'square'; sq.connect(body); o.push(sq);
  body.type = 'peaking'; body.frequency.value = 1250; body.gain.value = 9; body.Q.value = 1.1; hp.type = 'highpass'; hp.frequency.value = 330; out.gain.value = vol * 0.13; side.pan.value = pan; env.gain.value = 0; body.connect(hp).connect(env).connect(out).connect(side).connect(outlet());
  let t = ctx.currentTime + 0.01; for (const [m, len] of TUNES[k % 12]) { const d = len * 0.1; if (m !== null) { const f = 392 * 2 ** (m / 12); for (const x of o) { x.frequency.setValueAtTime(f * 0.97, t); x.frequency.setTargetAtTime(f, t, 0.008); } env.gain.setTargetAtTime(1, t, 0.006); env.gain.setTargetAtTime(0, t + d * 0.86, 0.008); } t += d; }
  for (const x of o) { x.start(); x.stop(t + 0.15); }
}

// Dizel motor: vites değiştikçe devir düşer, gaza basınca süzgeç açılır
export class Engine {
  constructor(ctx, k = 1) {
    this.ctx = ctx; this.g = ctx.createGain(); this.g.gain.value = 0; this.pan = ctx.createStereoPanner(); this.lp = ctx.createBiquadFilter(); this.lp.type = 'lowpass'; this.lp.Q.value = 1.2; this.lp.frequency.value = 300; const shaper = ctx.createWaveShaper(); shaper.curve = Float32Array.from({ length: 257 }, (_, i) => tanh((i / 128 - 1) * 2.6)); this.k = k; this.rpm = 0.2;
    this.o = [['sawtooth', 1, 0.5], ['sawtooth', 1.007, 0.4], ['square', 0.5, 0.45], ['triangle', 2, 0.25]].map(([type, r, a]) => { const o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; g.gain.value = a; o.connect(g).connect(shaper); o.start(); return [o, r]; }); shaper.connect(this.lp).connect(this.g).connect(this.pan).connect(outlet());
  }
  set({ f = 0, gas, boost = 0 }, vol, pan) {
    const t = this.ctx.currentTime, v = abs(f), GEAR = [0, 150, 300, 460, 1000], i = GEAR.findIndex((x, k) => v < (GEAR[k + 1] ?? 9e9)), r = (v - GEAR[i]) / (GEAR[i + 1] - GEAR[i]), want = v < 12 ? (gas ? 0.75 : 0.16) : 0.34 + 0.62 * r * (i === 3 ? 1.5 : 1) + (boost > 0 ? 0.12 : 0); this.rpm += (want - this.rpm) * 0.22; const hz = (34 + 74 * this.rpm) * this.k;
    for (const [o, k] of this.o) o.frequency.setTargetAtTime(hz * k, t, 0.025); this.lp.frequency.setTargetAtTime(260 + 900 * this.rpm * (gas ? 1 : 0.45) + (boost > 0 ? 700 : 0), t, 0.05); this.g.gain.setTargetAtTime(vol * (gas ? 1 : 0.62), t, 0.06); this.pan.pan.setTargetAtTime(pan, t, 0.05);
  }
  end() { this.g.gain.setTargetAtTime(0, this.ctx.currentTime, 0.1); for (const [o] of this.o) o.stop(this.ctx.currentTime + 0.8); }
}

export class Noise {
  constructor(race, me) { Object.assign(this, { race, me, on: false, bell: 0, tren: false, warned: new Set() }); }
  start() { const ctx = context(); if (!ctx || this.on) return; this.on = true; this.mine = new Engine(ctx); this.rivals = [0, 1, 2].map((k) => new Engine(ctx, 0.92 + k * 0.09)); this.loops = Object.fromEntries(['yagmur', 'lastik', 'ruzgar', 'ray'].map((k) => [k, loop(`sd-${k}`, k === 'ray' ? 0 : 0.7)])); }
  end() { if (!this.on) return; this.on = false; this.mine.end(); for (const e of this.rivals) e.end(); for (const l of Object.values(this.loops)) l.end(0.2); }
  // Kulağa göre: uzaklık sesi kısar, yan taraf sağa sola kaydırır
  ear(x, y, reach = 900) { const { me } = this, dx = x - me.x, dy = y - me.y, d = hypot(dx, dy), side = dy * cos(me.a) - dx * sin(me.a); return { vol: max(0, 1 - d / reach) ** 1.6, pan: max(-0.85, min(0.85, side / 380)), dip: 1 }; }
  update() {
    if (!this.on) { this.start(); if (!this.on) return; } const { race, me, loops } = this, v = hypot(me.vx, me.vy), quiet = isMuted() ? 0 : 1;
    this.mine.set(me, quiet * 0.17, 0); const near = race.buses.filter((b) => b !== me && b.done === null).map((b) => [b, this.ear(b.x, b.y, 760)]).sort((a, b) => b[1].vol - a[1].vol); this.rivals.forEach((e, i) => { const n = near[i]; e.set(n?.[0] ?? {}, n ? quiet * n[1].vol * 0.1 : 0, n?.[1].pan ?? 0); });
    loops.yagmur.set(quiet * 0.07); loops.ruzgar.set(quiet * 0.16 * min(1, v / 900) ** 2, 0.15); loops.lastik.set(quiet * (me.fx.air > 0 ? 0 : 0.26 * min(1, max(0, (me.slip ?? 0) - 90) / 260)), 0.05); loops.lastik.lp.playbackRate;
    const { rail } = race.road, tr = this.train?.(race.t), e = this.ear(rail.x, rail.y, 1700); loops.ray.set(quiet * (tr?.on ? e.vol * 0.7 : 0), 0.12); if (tr?.closed) { if (!this.tren) { this.tren = true; if (e.vol > 0.05) playAt('sdTren', e); } if (race.t > this.bell) { this.bell = race.t + 0.5; if (e.vol > 0.1) playAt('sdCan', { ...e, vol: e.vol * 0.8 }); } } else this.tren = false;
    for (const r of me.riders) if (!this.warned.has(r) && !r.sour) { const q = race.stops[r.to]; if (!q.last && q.s - me.s < 1500 && q.s > me.s) { this.warned.add(r); if (!(race.t < (this.rang ?? 0))) { this.rang = race.t + 1.5; play('sdZil'); } } }
  }
  hear(e) {
    const { race, me } = this, b = race.byId.get(e.id), mine = e.id === me.id || e.other === me.id, at = b ? this.ear(b.x, b.y) : { vol: 0, pan: 0, dip: 1 }, say = (name, k = 1) => (mine ? play(name, k) : playAt(name, { ...at, vol: at.vol * k * 0.7 }));
    if (e.type === 'horn') korna(b.color, mine ? 1 : at.vol * 0.75, mine ? 0 : at.pan);
    else if (e.type === 'crash') { say(e.v > 230 ? 'sdCarpma' : 'sdTok', min(1, 0.35 + e.v / 520)); if (e.v > 330) say('sdCam', 0.8); }
    else if (e.type === 'bump') say(e.v > 250 ? 'sdCarpma' : 'sdTok', min(1, 0.3 + e.v / 480)); else if (e.type === 'wall') say(e.v > 260 ? 'sdCarpma' : 'sdTok', min(0.9, 0.2 + e.v / 520));
    else if (e.type === 'smash') say('sdKasa', 0.9); else if (e.type === 'gate') say('sdBariyer'); else if (e.type === 'curb') say('sdTas', 0.7); else if (e.type === 'boost') say('sdGaz'); else if (e.type === 'close') { if (mine) playAt('sdSiyir', { vol: 1, pan: e.side * 0.7, dip: 1 }); }
    else if (e.type === 'board') { say('sdBin', 0.9); if (mine && !(race.t < (this.door ?? 0))) play('sdKapi'); if (mine) this.door = race.t + 1.5; } else if (e.type === 'drop') { say('sdBin', 0.6); if (mine) play('coin'); } else if (e.type === 'grab') { if (mine || e.from === me.id) play('swap'); } else if (e.type === 'law') { if (mine) play('stamp'); } else if (e.type === 'train') say('sdCarpma', 1);
    else if (e.type === 'finish') { if (mine) { play('win'); play('cheer', 1); } else if (at.vol > 0.1) playAt('cheer', at, 0.6); } else if (e.type === 'lead' && mine) play('chain', 4);
  }
}
export const readyLoops = () => { for (const k of ['yagmur', 'lastik', 'ruzgar', 'ray']) need(`sd-${k}`); work(2); };
void floor;
