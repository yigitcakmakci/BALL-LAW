// Derbinin sesleri: iki tribünün uğultusu, düdük, vuruş, direk, file, meşale. Hiçbiri kayıt değildir.
import { crowd } from '../instruments.js';
import { addClips, context, isMuted, play, playAt } from '../sound.js';
import { addLoops, air, loop, need, work } from '../loops.js';
import { mouth, murmur } from '../panayir/air.js';
import { FX } from './rules.js';
const { sin, min, max, abs, exp, floor, tanh, random, PI, hypot } = Math, TAU = PI * 2, any = (a, b) => a + random() * (b - a);

addLoops({
  'db-ugultu': [9, function* (d, q) { yield* murmur(d, q, 20, 90, 230, 3.8, 0.7); mouth(d, q, [[380, 1, 1], [820, 1.5, 0.5], [2200, 2, 0.08]]); yield; const hum = q.biquad('bp', 320, 0.5), wind = q.biquad('bp', 900, 0.5); yield* air(d, q, (x, t) => hum(x) * 0.8 + wind(x) * (0.16 + 0.05 * sin((TAU * t) / 4.5))); }],
  'db-kukre': [7, function* (d, q) { yield* murmur(d, q, 18, 175, 400, 1.1, 0.92); mouth(d, q, [[620, 1.3, 1], [1180, 1.7, 0.85], [2600, 2, 0.24]]); yield; const breath = q.biquad('bp', 1000, 0.55), top = q.biquad('hp', 2600); yield* air(d, q, (x, t) => breath(x) * (0.8 + 0.14 * sin((TAU * t) / 3.5)) + top(x) * 0.12); for (let k = 0; k < 3; k++) { const at = any(0.4, 5.6), f = any(2100, 2700); let ph = 0; for (let i = 0; i < 0.7 * q.SR; i++) { const t = i / q.SR; ph += (f * (1 + 0.16 * sin(min(1, t / 0.6) * PI))) / q.SR; const j = floor(at * q.SR) + i; if (j < d.length) d[j] += sin(TAU * ph) * 0.14 * min(1, t / 0.04) * min(1, (0.7 - t) / 0.12); } yield; } }],
  'db-mesale': [3, function* (d, q) { const hi = q.biquad('hp', 2200), mid = q.biquad('bp', 900, 0.7); yield* air(d, q, (x, t) => hi(x) * (0.6 + 0.3 * sin(TAU * 7 * t) * sin(TAU * 1.3 * t)) + mid(x) * 0.5 + (random() < 0.002 ? x * 2.4 : 0)); }],
});
// Nohutlu düdük: iki yakın ses, nohut dönerken kesik kesik titrer
const whistle = (d, q, at, len, loud = 1) => { const f = q.biquad('bp', 2900, 1.2); let a = 0, b = 0; const s = floor(at * q.SR); for (let i = 0; i < len * q.SR && s + i < d.length; i++) { const t = i / q.SR, e = min(1, t / 0.012) * min(1, (len - t) / 0.03), pea = 0.5 + 0.5 * sin(TAU * 41 * t + 1.7 * sin(TAU * 6 * t)), hz = 2380 * (1 + 0.012 * pea) * (1 - 0.05 * exp(-t / 0.03)); a += hz / q.SR; b += (hz * 1.27) / q.SR; d[s + i] += (sin(TAU * a) * 0.8 + sin(TAU * b) * 0.45 + f(random() * 2 - 1) * 0.5) * (0.35 + 0.65 * pea) * e * loud; } };
const voices = (d, q, o, level = 1, at = 0) => { const v = new Float32Array(max(1, d.length - floor(at * q.SR))); crowd(v, q, o); let top = 1e-9; for (const x of v) top = max(top, abs(x)); const s = floor(at * q.SR); for (let i = 0; i < v.length; i++) d[s + i] += (v[i] / top) * level; };
const rush = (d, q, hz, k, fn, level = 1) => { const f = q.biquad('bp', hz, k); for (let i = 0; i < d.length; i++) d[i] += f(random() * 2 - 1) * fn(i / q.SR) * level; };
addClips({
  dbVur: [0.4, (d, q) => { q.skin(d, 190, 62, 0.018, 1, 0.075); q.hiss(d, 1.1, 0.008, ['bp', 1300, 0.7]); q.ring(d, [[236, 0.4, 0.05], [410, 0.2, 0.03]]); q.crush(d, 1.6); }, 4, 0.8],
  dbPas: [0.25, (d, q) => { q.skin(d, 170, 84, 0.014, 1, 0.045); q.hiss(d, 0.6, 0.006, ['bp', 1000, 0.8]); }, 4, 0.5],
  dbDirek: [1.6, (d, q) => { q.ring(d, [[402, 1, 0.42], [1011, 0.75, 0.34], [1876, 0.5, 0.2], [2904, 0.3, 0.11], [406, 0.7, 0.4]].map(([f, a, t]) => [f * any(0.99, 1.01), a, t])); q.skin(d, 160, 90, 0.01, 0.9, 0.05); q.hiss(d, 0.7, 0.004, ['hp', 2400]); }, 3, 0.85],
  dbPano: [0.5, (d, q) => { q.skin(d, 128, 74, 0.02, 1, 0.09); q.ring(d, [[173, 0.6, 0.08], [297, 0.4, 0.05], [520, 0.2, 0.03]]); q.hiss(d, 0.6, 0.02, ['lp', 1500]); }, 4, 0.55],
  dbAg: [0.7, (d, q) => { rush(d, q, 3300, 0.8, (t) => min(1, t / 0.02) * exp(-t / 0.12), 1.2); rush(d, q, 1500, 1.2, (t) => min(1, t / 0.05) * exp(-t / 0.2), 0.7); }, 3, 0.6],
  dbKay: [0.55, (d, q) => { rush(d, q, 1250, 0.7, (t) => min(1, t / 0.03) * exp(-t / 0.17) * (0.7 + 0.3 * sin(TAU * 31 * t))); rush(d, q, 420, 0.9, (t) => min(1, t / 0.03) * exp(-t / 0.13), 0.8); }, 4, 0.55],
  dbDus: [0.45, (d, q) => { q.skin(d, 128, 52, 0.025, 1, 0.09); q.hiss(d, 0.7, 0.03, ['lp', 900]); q.skin(d, 105, 56, 0.02, 0.5, 0.06, 0.13); }, 3, 0.7],
  dbEldiven: [0.3, (d, q) => { q.skin(d, 260, 130, 0.012, 1, 0.045); q.hiss(d, 1.2, 0.014, ['bp', 1700, 0.7]); q.crush(d, 1.3); }, 3, 0.75],
  dbDuduk: [0.42, (d, q) => whistle(d, q, 0, 0.34), 2, 0.42], dbUzun: [0.95, (d, q) => whistle(d, q, 0, 0.85), 1, 0.42], dbSon: [2.7, (d, q) => { whistle(d, q, 0, 0.36); whistle(d, q, 0.52, 0.36); whistle(d, q, 1.04, 1.5); }, 1, 0.45],
  dbOoo: [1.7, (d, q) => { voices(d, q, { from: 1.35, to: 0.86, len: 1.3, mouth: [430, 860, 2400], n: 14 }); rush(d, q, 620, 0.7, (t) => min(1, t / 0.08) * exp(-t / 0.55), 0.7); }, 3, 0.55, true],
  dbGol: [4.2, (d, q) => { voices(d, q, { from: 0.95, to: 1.75, len: 3.6, mouth: [690, 1180, 2600], n: 11 }); voices(d, q, { from: 1.2, to: 1.5, len: 2.6, mouth: [560, 980, 2500], n: 6 }, 0.7, 0.25); rush(d, q, 1050, 0.5, (t) => min(1, t / 0.16) * (t > 2.4 ? exp(-(t - 2.4) / 0.6) : 1), 1.5); for (let k = 0; k < 90; k++) q.hiss(d, any(0.1, 0.4), 0.006, ['bp', any(900, 1800), 1.1], any(0.7, 4)); d.forEach((x, i) => { d[i] = tanh(x * 1.3); }); }, 2, 0.8, true],
  dbVah: [1.9, (d, q) => { voices(d, q, { from: 1.05, to: 0.62, len: 1.5, mouth: [380, 760, 2300], n: 14 }); rush(d, q, 450, 0.8, (t) => min(1, t / 0.1) * exp(-t / 0.5), 0.6); }, 2, 0.5, true],
  dbYuh: [1.7, (d, q) => { voices(d, q, { from: 0.86, to: 0.74, len: 1.4, mouth: [300, 640, 2200], n: 16 }); for (const at of [0.1, 0.42, 0.7]) { const f = any(2000, 2600), s = floor(at * q.SR); let ph = 0; for (let i = 0; i < 0.5 * q.SR && s + i < d.length; i++) { const t = i / q.SR; ph += (f * (1 + 0.2 * t)) / q.SR; d[s + i] += sin(TAU * ph) * 0.16 * min(1, t / 0.03) * min(1, (0.5 - t) / 0.1); } } }, 2, 0.5, true],
  dbMesale: [1.4, (d, q) => { q.skin(d, 210, 70, 0.02, 0.8, 0.07); rush(d, q, 1900, 0.5, (t) => min(1, t / 0.02) * (0.4 * exp(-t / 0.5) + exp(-t / 0.08)), 1.2); for (let k = 0; k < 26; k++) q.hiss(d, any(0.2, 0.7), 0.004, ['hp', 2500], random() ** 1.6 * 1.2); }, 2, 0.65],
  dbKart: [0.3, (d, q) => { rush(d, q, 2600, 0.9, (t) => min(1, t / 0.02) * exp(-t / 0.035)); q.ring(d, [[1250, 0.3, 0.012]], 0.06); }, 2, 0.5],
  dbVar: [0.9, (d, q) => { q.ring(d, [[784, 1, 0.13], [1568, 0.3, 0.07]]); q.ring(d, [[1175, 1, 0.24], [2350, 0.3, 0.12]], 0.17); }, 1, 0.42],
  // Tünel: beton üstünde kramponlar; tribün duvarın arkasından gelir, kapıya yaklaştıkça açılır
  dbKram: [0.16, (d, q) => { for (const at of [0, any(0.03, 0.05)]) { q.hiss(d, 0.8, 0.004, ['bp', any(2300, 3100), 1.4], at); q.ring(d, [[any(900, 1300), 0.3, 0.012]], at); } q.skin(d, 150, 95, 0.01, 0.4, 0.02); }, 5, 0.3],
  dbTunel: [5.6, (d, q) => {
    const low = q.biquad('lp', 210), mid = q.biquad('bp', 520, 0.7), high = q.biquad('bp', 1250, 0.6), n = d.length;
    for (let i = 0; i < n; i++) { const t = i / q.SR, x = random() * 2 - 1, k = max(0, min(1, (t - 2.1) / 1.9)), out = t > 4.7 ? exp(-(t - 4.7) / 0.28) : 1, sway = 0.8 + 0.2 * sin(TAU * 0.7 * t); d[i] += (low(x) * 1.5 * min(1, t / 0.5) + mid(x) * (0.25 + 1.1 * k * k) + high(x) * 0.9 * k ** 3) * sway * out; }
    voices(d, q, { from: 0.9, to: 1.5, len: 2, mouth: [600, 1080, 2500], n: 9 }, 0.55, 2.9);
    for (let k = 0; k < 9; k++) { const at = 0.3 + k * 0.52, near = 0.45 + 0.55 * min(1, at / 4); q.skin(d, 88, 54, 0.03, 1.5 * near, 0.16, at); if (k % 2) q.skin(d, 88, 54, 0.03, 1.1 * near, 0.13, at + 0.26); }
    d.forEach((x, i) => { d[i] = tanh(x * 1.1); });
  }, 1, 0.8, true],
}, { lazy: true, of: 'derbi' });

const LOOPS = ['db-ugultu', 'db-kukre', 'db-mesale'];
export const readyLoops = () => { for (const k of LOOPS) need(k); work(2); };

// view: tribünün ısısı ve kameranın yeri. far: soyunma odasındayken stat duvarın arkasından gelir
export class Noise {
  constructor(m, me, view, { far = false } = {}) { Object.assign(this, { m, me, view, far, on: null, quiet: 0 }); }
  start() { if (this.on || !context() || !LOOPS.every(need)) return; this.on = { murmur: loop('db-ugultu', 0.8), roar: [loop('db-kukre', 0.3, -0.5), loop('db-kukre', 0.3, 0.5)], fizz: loop('db-mesale', 0.4) }; this.wall(0.01); }
  // Soyunma odasından sahaya: duvar kalkar
  open(far) { this.far = far; this.wall(0.5); }
  wall(tau) { if (this.on) for (const l of [this.on.murmur, ...this.on.roar, this.on.fizz]) l.cut(this.far ? 420 : 9000, tau); }
  end() { if (!this.on) return; const { murmur, roar, fizz } = this.on; for (const l of [murmur, ...roar, fizz]) l.end(0.3); this.on = null; }
  ear(x, y) { const { cam } = this.view, dx = x - cam.x; return { pan: max(-0.8, min(0.8, dx / 900)), vol: max(0.25, 1 - hypot(dx, y - cam.y) / 2600), dip: 1 }; }
  update(dt) {
    this.start(); if (!this.on) return; const { m, view, on } = this, open = isMuted() ? 0 : 1, hush = m.phase === 'video' ? 0.3 : m.phase === 'law' || this.calm ? 0.45 : 1, k = open * (this.far ? 0.8 : 1); this.quiet += ((hush < 1 ? 1 : 0) - this.quiet) * min(1, dt * 4);
    on.murmur.set(k * (0.1 + 0.05 * max(...view.heat)) * hush, 0.35); view.heat.forEach((h, i) => on.roar[i].set(k * 0.2 * max(0, h - 0.12) ** 1.4 * hush, h > (this.was?.[i] ?? 0) ? 0.12 : 0.6)); this.was = [...view.heat];
    const near = m.smokes.reduce((n, s) => (s.fly > 0 ? n : max(n, 1 - hypot(s.x - view.cam.x, s.y - view.cam.y) / 1100)), 0); on.fizz.set(k * 0.07 * max(0, near), 0.2);
  }
  stand(name, side, vol = 1) { if (!this.far) playAt(name, { vol, pan: side ? 0.5 : -0.5, dip: 1 }); } // bir tribün
  hear(e) {
    if (this.far) return; const { m, me } = this, p = m.byId.get(e.id), at = (x, y, k) => { const q = this.ear(x, y); return { ...q, vol: q.vol * min(1, k) }; };
    if (e.type === 'kick') playAt(e.pass || e.v < 620 ? 'dbPas' : 'dbVur', at(e.x, e.y, e.pass ? 0.8 : 0.45 + e.v / 1900)); else if (e.type === 'bounce') playAt('dbPas', at(e.x, e.y, min(0.6, e.v / 900)));
    else if (e.type === 'steal') { playAt('dbPas', at(p.x, p.y, 0.9)); if (e.id === me.id || e.from === me.id) play('swap'); } else if (e.type === 'poke' || e.type === 'block') playAt('dbVur', at(e.x, e.y, 0.6)); else if (e.type === 'refball') playAt('dbPas', at(e.x, e.y, 0.9));
    else if (e.type === 'post') { playAt('dbDirek', at(e.x, e.y, 0.5 + e.v / 1400)); this.stand('dbOoo', 0, 0.8); this.stand('dbOoo', 1, 0.8); } else if (e.type === 'board') playAt('dbPano', at(e.x, e.y, 0.15 + e.v / 1300));
    else if (e.type === 'out') { this.stand('dbOoo', p?.side ?? 0, 0.6); } else if (e.type === 'throw') playAt('dbPas', at(e.x, e.y, 0.6)); else if (e.type === 'slide') playAt('dbKay', at(p.x, p.y, 0.9)); else if (e.type === 'fall') playAt('dbDus', at(e.x, e.y, 0.95));
    else if (e.type === 'save') { playAt('dbEldiven', at(e.x, e.y, 1)); this.stand('dbOoo', 1 - e.side, 0.9); } else if (e.type === 'catch') playAt('dbEldiven', at(m.keepers[e.side].x, m.keepers[e.side].y, 0.6));
    else if (e.type === 'goal') { playAt('dbAg', at(e.x, e.y, 1)); this.stand('dbGol', e.side, 1); this.stand('dbVah', 1 - e.side, 0.8); setTimeout(() => !this.far && play('dbUzun'), 420); }
    else if (e.type === 'start') play('dbDuduk'); else if (e.type === 'end') play('dbSon'); else if (e.type === 'foul') { if (e.seen) { play('dbDuduk'); this.stand('dbYuh', m.byId.get(e.on).side, 0.7); } } else if (e.type === 'card') { play('dbKart'); if (e.kind === 'red') { play('dbUzun'); this.stand('dbYuh', p.team, 0.9); } }
    else if (e.type === 'miss') { if (e.kind === 'foul') this.stand('dbYuh', m.byId.get(e.on).side, 1); } else if (e.type === 'refdown') { this.stand('dbOoo', 0, 1); this.stand('dbOoo', 1, 1); }
    else if (e.type === 'law') { if (e.id === me.id) play('stamp'); else playAt('stamp', at(e.x, e.y, 0.35)); } else if (e.type === 'video') play('dbVar'); else if (e.type === 'verdict') play('dbDuduk'); else if (e.type === 'smoke') playAt('dbMesale', at(e.x, e.y, 1)); else if (e.type === 'ready') { if (e.side === me.team) this.stand('cheer', e.side, 0.6); }
  }
}
void FX;
