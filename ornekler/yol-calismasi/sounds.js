// Şantiyenin sesleri: dizel motorlar, kova, moloz, geri vites uyarısı, uzaktaki çekiçler. Hiçbiri kayıt değildir.
// Çarpma, kırılma ve geri sayım sesleri SON DURAK'ın listesinden gelir.
import { addClips, context, isMuted, outlet, play, playAt } from '../../public/sound.js';
import { addLoops, air, loop, need, work } from '../../public/loops.js';
import '../../public/durak/noise.js';
const { sin, cos, exp, min, max, PI, abs, tanh, hypot, random } = Math, TAU = PI * 2;
const rocks = (q, d, from, len, n, low, high, k = 0.5) => { for (let i = 0; i < n; i++) { const at = from + random() ** 1.4 * len; q.hiss(d, k * (0.5 + random() * 0.6), 0.008 + random() * 0.012, ['bp', low + random() * (high - low), 2.2], at); if (random() < 0.4) q.skin(d, 150 + random() * 120, 80, 0.01, k * 0.7, 0.03, at); } };

addLoops({
  // Uzakta kompresör, arada çekiç ve cıvıltı
  'yc-santiye': [6, function* (d, q) { const lo = q.biquad('lp', 220), mid = q.biquad('bp', 640, 1.4); for (const [at, f] of [[0.4, 1560], [0.86, 1560], [1.32, 1500], [3.5, 1180], [3.8, 1180], [4.1, 1180], [4.4, 1140]]) q.ring(d, [[f, 0.1, 0.05], [f * 2.31, 0.05, 0.03]], at); for (const at of [2.2, 2.42, 5.1, 5.24, 5.4]) q.ring(d, [[3900 + random() * 500, 0.05, 0.03]], at); yield* air(d, q, (x, t) => (lo(x) * 1.1 + mid(x) * 0.25) * (0.75 + 0.25 * sin(TAU * 11 * t)) * 0.5); }],
  'yc-toprak': [2, function* (d, q) { const a = q.biquad('bp', 520, 0.7), b = q.biquad('hp', 2600); yield* air(d, q, (x) => a(x) + b(x) * (random() < 0.03 ? 1.6 : 0.16)); }],
  'yc-lastik': [1.6, function* (d, q) { const a = q.biquad('bp', 610, 9), b = q.biquad('bp', 980, 10); yield* air(d, q, (x, t) => (a(x) * 1.2 + b(x) * 0.7) * (0.8 + 0.2 * sin(TAU * 17 * t))); }],
});
addClips({
  // Rampa: altı boş tahtaya binen teker, sonra boşluğa çıkış
  ycRampa: [0.8, (d, q) => { q.skin(d, 190, 104, 0.03, 0.9, 0.06); q.skin(d, 160, 86, 0.03, 1, 0.07, 0.1); const f = q.biquad('bp', 700, 0.9); for (let i = 0; i < d.length; i++) { const t = i / q.SR, u = max(0, t - 0.12); d[i] += f(random() * 2 - 1) * sin(min(1, u / 0.62) * PI) ** 2 * 0.9; } }, 2, 0.6],
  ycKondu: [0.7, (d, q) => { q.skin(d, 104, 40, 0.03, 1, 0.15); q.skin(d, 130, 54, 0.02, 0.6, 0.08, 0.12); q.hiss(d, 0.9, 0.05, ['lp', 1300]); q.ring(d, [[230, 0.4, 0.07], [410, 0.25, 0.05]], 0.02); rocks(q, d, 0.06, 0.3, 7, 900, 2400, 0.3); }, 2, 0.8],
  ycCukur: [0.8, (d, q) => { q.skin(d, 96, 40, 0.04, 1, 0.16); q.hiss(d, 1.1, 0.04, ['lp', 900], 0.03); q.ring(d, [[188, 0.6, 0.1], [402, 0.4, 0.08], [660, 0.2, 0.05]], 0.04); rocks(q, d, 0.12, 0.4, 8, 1400, 2800, 0.4); q.crush(d, 1.6); }, 3, 0.9],
  ycKasis: [0.3, (d, q) => { q.skin(d, 150, 78, 0.016, 1, 0.05); q.skin(d, 130, 70, 0.016, 0.8, 0.05, 0.085); q.hiss(d, 0.5, 0.014, ['lp', 1200]); }, 3, 0.6],
  ycKum: [0.6, (d, q) => { const f = q.biquad('bp', 2300, 0.6); for (let i = 0; i < d.length; i++) { const t = i / q.SR; d[i] += f(random() * 2 - 1) * min(1, t * 26) * exp(-t * 4.5) * (0.7 + 0.3 * abs(sin(TAU * 17 * t))); } }, 2, 0.4],
  ycUsta: [0.6, (d, q) => { q.ring(d, [[1175, 1, 0.14], [2350, 0.3, 0.07]]); q.ring(d, [[1760, 1, 0.2], [3520, 0.3, 0.09]], 0.08); }, 1, 0.34],
  // Yola inen parça: ağır düşüş, zincir boşalması, iki çekiç
  ycKoy: [1.2, (d, q) => { q.skin(d, 90, 38, 0.04, 1, 0.2); q.hiss(d, 1, 0.07, ['lp', 1100]); for (let k = 0; k < 9; k++) q.ring(d, [[1500 + random() * 1600, 0.12, 0.025]], 0.08 + k * 0.032); for (const at of [0.55, 0.78]) { q.ring(d, [[920, 0.6, 0.07], [2210, 0.4, 0.05], [3480, 0.2, 0.03]], at); q.hiss(d, 0.5, 0.01, ['bp', 2600, 1], at); } }, 1, 0.85],
  // Kova: taşın çeliğe dolması, savrulurken hidrolik, yere saçılma, üstüne dökülme
  ycDoldu: [0.6, (d, q) => { rocks(q, d, 0, 0.26, 16, 900, 3000, 0.7); q.ring(d, [[310, 0.35, 0.06], [742, 0.2, 0.05]], 0.03); q.skin(d, 130, 70, 0.02, 0.6, 0.06, 0.02); }, 3, 0.62],
  ycSavur: [0.6, (d, q) => { const a = q.biquad('bp', 1500, 3), b = q.biquad('bp', 520, 1); let ph = 0; for (let i = 0; i < d.length; i++) { const t = i / q.SR, x = random() * 2 - 1, u = min(1, t / 0.16); ph += (TAU * (210 + 420 * u)) / q.SR; d[i] += (tanh(sin(ph) * 2) * 0.28 + a(x) * 0.5) * (t < 0.2 ? u : exp(-(t - 0.2) / 0.05)) + b(x) * 1.3 * sin(min(1, t / 0.5) * PI) ** 2; } q.ring(d, [[260, 0.7, 0.07], [590, 0.4, 0.05]], 0.17); rocks(q, d, 0.17, 0.16, 7, 1300, 3000, 0.4); }, 3, 0.62],
  ycBos: [0.35, (d, q) => { let ph = 0; for (let i = 0; i < d.length; i++) { const t = i / q.SR; ph += (TAU * (240 + 260 * min(1, t / 0.12))) / q.SR; d[i] += tanh(sin(ph) * 1.8) * 0.4 * min(1, t / 0.02) * exp(-max(0, t - 0.1) / 0.05); } q.ring(d, [[280, 0.5, 0.05]], 0.16); }, 2, 0.34],
  ycIndi: [0.7, (d, q) => { q.skin(d, 110, 46, 0.03, 0.9, 0.1); q.hiss(d, 0.8, 0.05, ['lp', 1200]); rocks(q, d, 0.02, 0.45, 18, 700, 2600, 0.6); }, 3, 0.66],
  ycGomdu: [0.9, (d, q) => { q.skin(d, 130, 44, 0.03, 1, 0.14); q.ring(d, [[205, 0.6, 0.1], [388, 0.5, 0.1], [702, 0.3, 0.07]]); q.hiss(d, 1.1, 0.05, ['lp', 2200]); rocks(q, d, 0.03, 0.5, 20, 800, 3200, 0.7); q.crush(d, 1.7); }, 3, 0.9],
  ycDevir: [0.9, (d, q) => { q.ring(d, [[176, 0.8, 0.14], [342, 0.6, 0.12], [611, 0.4, 0.09], [1240, 0.2, 0.05]]); q.skin(d, 140, 50, 0.03, 1, 0.14); const f = q.biquad('bp', 640, 0.9); for (let i = 0; i < d.length; i++) { const t = i / q.SR; d[i] += f(random() * 2 - 1) * sin(min(1, max(0, t - 0.06) / 0.7) * PI) ** 2 * 1.2; } q.crush(d, 1.6); }, 2, 0.88],
  ycTurbo: [1.1, (d, q) => { const f = q.biquad('bp', 1100, 0.7); let ph = 0, wh = 0; for (let i = 0; i < d.length; i++) { const t = i / q.SR, x = random() * 2 - 1, e = min(1, t / 0.04) * exp(-t / 0.4); ph += (TAU * (62 + 130 * min(1, t / 0.6))) / q.SR; wh += (TAU * (1700 + 2300 * min(1, t / 0.5))) / q.SR; d[i] += f(x) * 1.1 * e + tanh(sin(ph) * 2.4) * 0.5 * e + sin(wh) * 0.07 * e; } q.skin(d, 110, 48, 0.03, 1, 0.1); }, 2, 0.72],
  ycGeri: [0.26, (d, q) => { for (let i = 0; i < d.length; i++) { const t = i / q.SR; d[i] += tanh(sin(TAU * 1240 * t) * 2) * min(1, t / 0.004) * (t < 0.2 ? 1 : exp(-(t - 0.2) / 0.008)); } }, 1, 0.13],
  // Hakediş: kaşe ve kâğıt
  ycKase: [0.8, (d, q) => { const f = q.biquad('hp', 2400); for (let i = 0; i < d.length; i++) { const t = i / q.SR; d[i] += f(random() * 2 - 1) * 0.5 * sin(min(1, t / 0.26) * PI) ** 2; } q.skin(d, 170, 62, 0.02, 1, 0.09, 0.36); q.hiss(d, 0.8, 0.018, ['lp', 1500], 0.36); }, 1, 0.7],
}, { lazy: true, of: 'yol' });

// Kamyon kornası: iki pes ses birden; herkesin perdesi ayrı
function horn(k, vol = 1, pan = 0) {
  const ctx = context(); if (!ctx || isMuted() || vol < 0.03) return; const f = 128 * 2 ** ((k * 5 % 12) / 24), out = ctx.createGain(), side = ctx.createStereoPanner(), lp = ctx.createBiquadFilter(), t = ctx.currentTime + 0.01; lp.type = 'lowpass'; lp.frequency.value = 1500; lp.Q.value = 2; out.gain.value = 0; side.pan.value = pan; lp.connect(out).connect(side).connect(outlet());
  const l = [1, 1.26, 1.5, 2.005].map((r) => { const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.setValueAtTime(f * r * 0.96, t); o.frequency.setTargetAtTime(f * r, t, 0.02); o.connect(lp); o.start(t); return o; }); for (const [a, b] of [[0, 0.13], [0.19, 0.62]]) { out.gain.setTargetAtTime(vol * 0.085, t + a, 0.012); out.gain.setTargetAtTime(0, t + b, 0.02); } for (const o of l) o.stop(t + 0.85);
}

// Ağır dizel: rölantide tıkırdar, gazda hırlar, devirle ince bir turbo ıslığı çıkar
class Diesel {
  constructor(ctx, k = 1) {
    this.ctx = ctx; this.k = k; this.rpm = 0.1; this.g = ctx.createGain(); this.g.gain.value = 0; this.pan = ctx.createStereoPanner(); this.lp = ctx.createBiquadFilter(); this.lp.type = 'lowpass'; this.lp.Q.value = 1.6; const bend = ctx.createWaveShaper(); bend.curve = Float32Array.from({ length: 257 }, (_, i) => tanh((i / 128 - 1) * 3.4));
    this.o = [['sawtooth', 1, 0.5], ['square', 0.5, 0.6], ['sawtooth', 1.501, 0.24], ['triangle', 0.25, 0.4]].map(([type, r, a]) => { const o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; g.gain.value = a; o.connect(g).connect(bend); o.start(); return [o, r]; });
    this.knock = ctx.createGain(); this.knock.gain.value = 0.75; const lfo = (this.lfo = ctx.createOscillator()), d = ctx.createGain(); lfo.type = 'sawtooth'; d.gain.value = 0.25; lfo.connect(d).connect(this.knock.gain); lfo.start(); bend.connect(this.lp).connect(this.knock).connect(this.g).connect(this.pan).connect(outlet()); this.wh = ctx.createOscillator(); this.wg = ctx.createGain(); this.wg.gain.value = 0; this.wh.connect(this.wg).connect(this.g); this.wh.start();
  }
  set({ f = 0, gas, boost = 0, load = 0 }, vol, pan) {
    const t = this.ctx.currentTime, v = abs(f), G = [0, 130, 280, 430, 900], i = max(0, G.findLastIndex((x) => v >= x && x < 900)), r = (v - G[i]) / (G[i + 1] - G[i]), want = v < 12 ? (gas ? 0.7 : 0.08) : 0.28 + 0.6 * min(1, r) + (boost > 0 ? 0.25 : 0); this.rpm += (want - this.rpm) * 0.16; const hz = (27 + 52 * this.rpm) * this.k * (load ? 0.95 : 1);
    for (const [o, k] of this.o) o.frequency.setTargetAtTime(hz * k, t, 0.03); this.lfo.frequency.setTargetAtTime(hz * 0.25, t, 0.03); this.lp.frequency.setTargetAtTime(230 + 680 * this.rpm * (gas ? 1 : 0.5) + (boost > 0 ? 500 : 0), t, 0.05); this.wh.frequency.setTargetAtTime(1300 + 2100 * this.rpm, t, 0.12); this.wg.gain.setTargetAtTime(gas ? 0.05 * this.rpm : 0, t, 0.1); this.g.gain.setTargetAtTime(vol * (gas ? 1 : 0.66), t, 0.06); this.pan.pan.setTargetAtTime(pan, t, 0.05);
  }
  end() { const t = this.ctx.currentTime; this.g.gain.setTargetAtTime(0, t, 0.1); for (const o of [...this.o.map((q) => q[0]), this.lfo, this.wh]) o.stop(t + 0.8); }
}
const LOOPS = ['yc-santiye', 'yc-toprak', 'yc-lastik'];
export const readyLoops = () => { for (const k of LOOPS) need(k); work(2); };

export class Din {
  constructor(race, me) { Object.assign(this, { race, me, on: false, beep: 0 }); }
  start() { const ctx = context(); if (!ctx || this.on) return; this.on = true; this.mine = new Diesel(ctx); this.rivals = [0, 1, 2].map((k) => new Diesel(ctx, 0.9 + k * 0.1)); [this.site, this.dirt, this.tyre] = LOOPS.map((k) => loop(k, 0.7)); }
  end() { if (!this.on) return; this.on = false; this.mine.end(); for (const e of this.rivals) e.end(); for (const l of [this.site, this.dirt, this.tyre]) l.end(0.2); }
  ear(x, y, reach = 950) { const { me } = this, dx = x - me.x, dy = y - me.y, d = hypot(dx, dy), side = dy * cos(me.ra) - dx * sin(me.ra); return { vol: max(0, 1 - d / reach) ** 1.6, pan: max(-0.85, min(0.85, side / 420)), dip: 1 }; }
  update() {
    if (!this.on) { this.start(); if (!this.on) return; } const { race, me } = this, v = hypot(me.vx, me.vy), q = isMuted() ? 0 : 1; this.mine.set(me, q * 0.2, 0);
    const near = race.rigs.filter((b) => b !== me && b.done === null).map((b) => [b, this.ear(b.x, b.y, 760)]).sort((a, b) => b[1].vol - a[1].vol); this.rivals.forEach((e, i) => { const n = near[i]; e.set(n?.[0] ?? {}, n ? q * n[1].vol * 0.1 : 0, n?.[1].pan ?? 0); });
    this.site.set(q * 0.12); this.dirt.set(q * (me.fx.air > 0 ? 0 : min(1, v / 500) * (me.zone === 'kazi' || me.walk ? 0.24 : 0.05)), 0.1); this.tyre.set(q * (me.fx.air > 0 ? 0 : 0.16 * min(1, max(0, (me.slip ?? 0) - 90) / 240)), 0.05);
    if ((me.f ?? 0) < -30 && race.t > this.beep) { this.beep = race.t + 0.62; play('ycGeri'); }
  }
  hear(e) {
    const { race, me } = this, b = race.byId.get(e.id); if (!b) return; const mine = e.id === me.id || e.other === me.id, at = this.ear(e.x ?? b.x, e.y ?? b.y), say = (name, k = 1) => (mine ? play(name, k) : playAt(name, { ...at, vol: at.vol * k * 0.65 }));
    if (e.type === 'horn') horn(b.color, mine ? 1 : at.vol * 0.75, mine ? 0 : at.pan); else if (e.type === 'bump') say(e.v > 250 ? 'sdCarpma' : 'sdTok', min(1, 0.3 + e.v / 480)); else if (e.type === 'wall') say(e.v > 260 ? 'sdCarpma' : 'sdTok', min(0.9, 0.2 + e.v / 520)); else if (e.type === 'smash') say('sdTok', 0.5);
    else if (e.type === 'usta') { say('ycTurbo', 0.9); if (mine) play('ycUsta'); } else if (e.type === 'turbo') say('ycTurbo', 0.9); else if (e.type === 'kondu') say('ycKondu', 0.9); else if (e.type === 'tur') { if (mine) play('sdBip'); }
    else if (e.type === 'finish') { if (mine) { play('win'); play('cheer', 1); } else if (at.vol > 0.1) playAt('cheer', at, 0.6); } else if (e.type === 'lead') { if (mine) play('chain', 4); }
    else if (e.type === 'is') { const name = { ucus: 'ycRampa', dustu: 'ycCukur', gate: 'sdBariyer', sarsildi: 'ycKasis', kasis: 'ycKasis', savruldu: 'sdCarpma', kum: 'ycKum' }[e.what]; if (name) say(name); }
    else { const name = { doldu: 'ycDoldu', savur: 'ycSavur', bos: 'ycBos', indi: 'ycIndi', orttu: 'ycIndi', gomdu: 'ycGomdu', moloz: 'ycGomdu', devir: 'ycDevir' }[e.type]; if (name && (mine || at.vol > 0.04) && (e.type !== 'bos' || mine)) say(name, e.type === 'moloz' ? 0.75 : 1); }
  }
}
