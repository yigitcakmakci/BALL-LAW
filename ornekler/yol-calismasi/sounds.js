// Parçaların sesleri. Motor, lastik, çarpma ve kornalar SON DURAK'ın ses kodundan gelir.
import { addClips, play, playAt } from '../../public/sound.js';
import { Noise } from '../../public/durak/noise.js';
const { sin, exp, min, max, PI, abs } = Math, TAU = PI * 2;

addClips({
  // Rampa: altı boş tahtaya binen teker, sonra yaylanıp boşluğa çıkış
  ycRampa: [0.8, (d, q) => { q.skin(d, 210, 120, 0.03, 0.8, 0.05); q.skin(d, 180, 96, 0.03, 0.9, 0.06, 0.09); const f = q.biquad('bp', 900, 0.9); for (let i = 0; i < d.length; i++) { const t = i / q.SR, u = max(0, t - 0.12); d[i] += f(Math.random() * 2 - 1) * sin(min(1, u / 0.62) * PI) ** 2 * 1.1; } }, 2, 0.6],
  ycKondu: [0.6, (d, q) => { q.skin(d, 120, 48, 0.03, 1, 0.12); q.skin(d, 150, 62, 0.02, 0.6, 0.07, 0.1); q.hiss(d, 0.8, 0.04, ['lp', 1500]); q.ring(d, [[310, 0.3, 0.05], [540, 0.2, 0.04]], 0.02); }, 2, 0.75],
  // Çukur: boşluğa düşen teker, dibe vuran karter, seken taşlar
  ycCukur: [0.8, (d, q) => { q.skin(d, 96, 40, 0.04, 1, 0.16); q.hiss(d, 1.1, 0.04, ['lp', 900], 0.03); q.ring(d, [[188, 0.6, 0.1], [402, 0.4, 0.08], [660, 0.2, 0.05]], 0.04); for (let k = 0; k < 6; k++) q.hiss(d, 0.4, 0.012, ['bp', 1500 + Math.random() * 1400, 2], 0.14 + Math.random() * 0.34); q.crush(d, 1.6); }, 3, 0.9],
  ycKasis: [0.3, (d, q) => { q.skin(d, 160, 84, 0.016, 1, 0.045); q.skin(d, 140, 78, 0.016, 0.8, 0.045, 0.085); q.hiss(d, 0.5, 0.014, ['lp', 1400]); }, 3, 0.6],
  ycKum: [0.6, (d, q) => { const f = q.biquad('bp', 2300, 0.6); for (let i = 0; i < d.length; i++) { const t = i / q.SR; d[i] += f(Math.random() * 2 - 1) * min(1, t * 26) * exp(-t * 4.5) * (0.7 + 0.3 * abs(sin(TAU * 17 * t))); } }, 2, 0.4],
  ycUsta: [0.6, (d, q) => { q.ring(d, [[1175, 1, 0.14], [2350, 0.3, 0.07]]); q.ring(d, [[1760, 1, 0.2], [3520, 0.3, 0.09]], 0.08); }, 1, 0.36],
  // Yola inen parça: ağır düşüş, zincir boşalması, iki çekiç
  ycKoy: [1.2, (d, q) => { q.skin(d, 90, 38, 0.04, 1, 0.2); q.hiss(d, 1, 0.07, ['lp', 1100]); for (let k = 0; k < 9; k++) q.ring(d, [[1500 + Math.random() * 1600, 0.12, 0.025]], 0.08 + k * 0.032); for (const at of [0.55, 0.78]) { q.ring(d, [[920, 0.6, 0.07], [2210, 0.4, 0.05], [3480, 0.2, 0.03]], at); q.hiss(d, 0.5, 0.01, ['bp', 2600, 1], at); } }, 1, 0.85],
}, { lazy: true, of: 'yol' });

export class Din extends Noise {
  update() { super.update(); if (this.on) this.loops.yagmur.set(0); } // kuru gece
  hear(e) {
    super.hear(e); const { race, me } = this, b = race.byId.get(e.id); if (!b) return; const mine = e.id === me.id, at = this.ear(b.x, b.y), say = (name, k = 1) => (mine ? play(name, k) : playAt(name, { ...at, vol: at.vol * k * 0.6 }));
    if (e.type === 'usta' && mine) play('ycUsta'); if (e.type === 'kondu') say('ycKondu', 0.9); if (e.type === 'tur' && mine) play('sdBip');
    if (e.type === 'is') { const name = { ucus: 'ycRampa', dustu: 'ycCukur', gate: 'sdBariyer', sarsildi: 'ycKasis', kasis: 'ycKasis', savruldu: 'sdCarpma', kum: 'ycKum' }[e.what]; if (name) say(name); }
  }
}
