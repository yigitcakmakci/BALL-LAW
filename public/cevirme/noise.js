// Kovalamacanın sesleri: uzaktan gelen siren, düdük, çöken yolcular, makbuz. Motorlar ve çarpmalar SON DURAK'ınkidir. Hiçbiri kayıt değildir.
import { addClips, context, isMuted, play, playAt } from '../sound.js';
import { addLoops, loop, need, work } from '../loops.js';
import { Engine, korna } from '../durak/noise.js';
const { sin, min, max, abs, exp, tanh, PI, hypot, random } = Math, TAU = PI * 2;

addLoops({
  // Siren: iki borulu, inip çıkan. Tam dört dalga sürer, ucu ucuna eklenir
  'cv-siren': [4.8, function* (d, q) { const f = q.biquad('bp', 1100, 0.8), lp = q.biquad('lp', 2600); let a = 0, b = 0; for (let i = 0; i < d.length; i++) { const t = i / q.SR, k = 0.5 - 0.5 * Math.cos((TAU * t) / 1.2), hz = 520 + 430 * k; a += (TAU * hz) / q.SR; b += (TAU * hz * 1.007) / q.SR; const x = tanh((sin(a) + 0.5 * sin(a * 2 + 0.4) + 0.6 * sin(b)) * 1.5); d[i] += lp(x * 0.5 + f(x) * 0.9) * (0.75 + 0.25 * k); if (i % 6000 === 5999) yield; } }],
});
const inharmonic = (q, d, list, at = 0) => q.ring(d, list.map(([f, a, t]) => [f * (0.95 + random() * 0.1), a, t]), at);
const pea = (d, q, at, len, hz = 2900) => { let ph = 0; const n0 = Math.floor(at * q.SR), n = Math.min(d.length - n0, Math.floor(len * q.SR)), f = q.biquad('bp', hz, 1.4); for (let i = 0; i < n; i++) { const t = i / q.SR, e = min(1, t / 0.012) * min(1, (len - t) / 0.03), trill = 0.5 + 0.5 * sin(TAU * 31 * t); ph += (TAU * (hz + 170 * trill)) / q.SR; d[n0 + i] += (sin(ph) * (0.55 + 0.45 * trill) + f(random() * 2 - 1) * 0.5) * e; } };
addClips({
  cvDuduk: [0.95, (d, q) => { pea(d, q, 0, 0.16); pea(d, q, 0.24, 0.6, 3000); }, 2, 0.4],
  // Çökün: art arda oturan gövdeler, kumaş hışırtısı
  cvCok: [0.6, (d, q) => { for (let k = 0; k < 5; k++) q.skin(d, 190 - k * 14, 84, 0.012, 0.8 - k * 0.08, 0.05, k * 0.045 + random() * 0.012); const f = q.biquad('bp', 1500, 0.6); for (let i = 0; i < d.length; i++) { const t = i / q.SR; d[i] += f(random() * 2 - 1) * sin(min(1, t / 0.34) * PI) ** 2 * 0.9; } }, 3, 0.6],
  cvKalk: [0.45, (d, q) => { for (let k = 0; k < 4; k++) { let ph = 0; const at = Math.floor(k * 0.05 * q.SR); for (let i = at; i < d.length; i++) { const t = (i - at) / q.SR; ph += (TAU * (260 + k * 60 + 420 * min(1, t / 0.09))) / q.SR; d[i] += sin(ph) * exp(-t / 0.05) * min(1, t / 0.004) * 0.5; } } }, 2, 0.32],
  // Çevirme kurulur: dubalar tak tak dizilir, levha açılır
  cvKur: [0.85, (d, q) => { for (const [k, at] of [0, 0.09, 0.17, 0.26].entries()) { q.skin(d, 260 - k * 18, 130, 0.01, 0.9, 0.035, at); q.hiss(d, 0.5, 0.012, ['bp', 900, 1], at); } q.hiss(d, 0.8, 0.02, ['bp', 1900, 0.8], 0.42); inharmonic(q, d, [[430, 0.6, 0.07], [980, 0.5, 0.06], [1720, 0.3, 0.04]], 0.42); }, 2, 0.6],
  // Ceza makbuzu: koçandan yırtılan kâğıt
  cvMakbuz: [0.75, (d, q) => { const f = q.biquad('bp', 3100, 0.7); for (let i = 0; i < d.length; i++) { const t = i / q.SR, u = t / 0.34; if (u < 1) d[i] += f(random() * 2 - 1) * (0.4 + 0.6 * abs(sin(TAU * 38 * t))) * (0.5 + 0.5 * u); } q.skin(d, 150, 60, 0.02, 1, 0.08, 0.42); q.hiss(d, 1.1, 0.016, ['lp', 1500], 0.42); }, 1, 0.55],
  cvTik: [0.12, (d, q) => { q.ring(d, [[880, 1, 0.028], [1760, 0.4, 0.016]]); }, 1, 0.4],
  cvOlmaz: [0.28, (d, q) => { q.ring(d, [[208, 1, 0.07], [311, 0.6, 0.05], [147, 0.6, 0.08]]); q.crush(d, 1.6); }, 1, 0.4],
  cvTelsiz: [0.7, (d, q) => { const f = q.biquad('bp', 1900, 1.4); for (let i = 0; i < d.length; i++) { const t = i / q.SR; d[i] += f(random() * 2 - 1) * (t < 0.07 || (t > 0.52 && t < 0.6) ? 1 : 0.16 * min(1, (0.62 - t) * 20 > 0 ? 1 : 0)); } q.ring(d, [[1318, 0.7, 0.05]], 0.1); q.ring(d, [[1318, 0.7, 0.05]], 0.2); q.ring(d, [[1760, 0.7, 0.09]], 0.3); }, 1, 0.4],
  // Meydan saatinin çanı
  cvCan: [2.2, (d, q) => { q.ring(d, [[293, 1, 0.7], [587, 0.6, 0.5], [698, 0.45, 0.42], [880, 0.3, 0.3], [1174, 0.35, 0.26], [1864, 0.15, 0.12]]); q.hiss(d, 0.4, 0.004, ['hp', 2500]); }, 1, 0.5],
}, { lazy: true, of: 'cevirme' });

export class Noise {
  constructor(race, me) { Object.assign(this, { race, me, on: false, tick: 0, called: 0 }); }
  start() { const ctx = context(); if (!ctx || this.on) return; this.on = true; this.mine = new Engine(ctx, this.me.cop ? 1.16 : 1); this.rivals = [0, 1, 2].map((k) => new Engine(ctx, 0.92 + k * 0.09)); this.loops = { lastik: loop('sd-lastik', 0.7), siren: loop('cv-siren', 0.35) }; }
  end() { if (!this.on) return; this.on = false; this.mine.end(); for (const e of this.rivals) e.end(); for (const l of Object.values(this.loops)) l.end(0.2); }
  // Bakış dönmediği için sağdaki ses sağdan gelir
  ear(x, y, reach = 900) { const { me } = this, dx = x - me.x, dy = y - me.y; return { vol: max(0, 1 - hypot(dx, dy) / reach) ** 1.6, pan: max(-0.85, min(0.85, dx / 520)), dip: 1 }; }
  update() {
    if (!this.on) { this.start(); if (!this.on) return; } const { race, me, loops } = this, quiet = isMuted() ? 0 : 1, { cop } = race;
    this.mine.set(me, quiet * 0.16, 0); const list = race.rides.filter((b) => b !== me).map((b) => [b, this.ear(b.x, b.y, 760)]).sort((a, b) => b[1].vol - a[1].vol); this.rivals.forEach((e, i) => { const n = list[i]; e.set(n?.[0] ?? {}, n ? quiet * n[1].vol * 0.1 : 0, n?.[1].pan ?? 0); });
    loops.lastik.set(quiet * (me.fx.air > 0 ? 0 : 0.26 * min(1, max(0, (me.slip ?? 0) - 90) / 260)), 0.05);
    // Siren: dolmuştakinin tehlikeyi duyduğu yer. Uzakken boğuk ve kısık, yaklaştıkça açılır. Zabıta kendi sirenini yalnızca peşindeyken duyar
    if (cop) { const far = hypot(cop.x - me.x, cop.y - me.y), k = me === cop ? (race.buses.some((b) => b.close || b.ring > 0) ? 0.3 : 0) : max(0, 1 - far / 1500) ** 1.7; loops.siren.set(quiet * k * 0.42, me === cop ? 0.3 : 0.15); loops.siren.cut(500 + 6500 * k * k, 0.2); }
    // Halka doldukça hızlanan tık
    const hot = me === cop ? max(0, ...race.buses.map((b) => (b.close ? b.ring : 0))) : me.close ? max(0.05, me.ring) : 0; if (hot > 0 && race.t > this.tick) { this.tick = race.t + 0.26 - 0.17 * hot; play('cvTik', 0.4 + 0.6 * hot, 1 + hot * 0.7); }
  }
  hear(e) {
    const { race, me } = this, b = race.byId.get(e.id), mine = e.id === me.id || e.other === me.id || e.by === me.id, at = b ? this.ear(b.x, b.y) : { vol: 0, pan: 0, dip: 1 }, say = (name, k = 1) => (mine ? play(name, k) : playAt(name, { ...at, vol: at.vol * k * 0.7 }));
    if (e.type === 'horn') korna(b.color, mine ? 1 : at.vol * 0.75, mine ? 0 : at.pan);
    else if (e.type === 'crash') { say(e.v > 230 ? 'sdCarpma' : 'sdTok', min(1, 0.35 + e.v / 520)); if (e.v > 330) say('sdCam', 0.8); }
    else if (e.type === 'bump') say(e.v > 250 ? 'sdCarpma' : 'sdTok', min(1, 0.3 + e.v / 480)); else if (e.type === 'wall') say(e.v > 260 ? 'sdCarpma' : 'sdTok', min(0.9, 0.2 + e.v / 520));
    else if (e.type === 'smash') say('sdKasa', 0.9);
    else if (e.type === 'board') { say('sdBin', 0.9); if (mine && !(race.t < (this.door ?? 0))) play('sdKapi'); if (mine) this.door = race.t + 1.5; } else if (e.type === 'drop') { say('sdBin', 0.6); if (mine) play('coin'); } else if (e.type === 'grab') { if (mine || e.from === me.id) play('swap'); }
    else if (e.type === 'cok') { say('cvCok'); if (e.id === me.id && me.cop) play('cvOlmaz', 0.4); } else if (e.type === 'kalk') say('cvKalk', 0.8); else if (e.type === 'bos' || e.type === 'olmaz') { if (mine) play('cvOlmaz'); }
    else if (e.type === 'ceza') { say('cvDuduk'); if (mine) { play('cvMakbuz'); if (e.by === me.id) play('coin'); } } else if (e.type === 'cevirme') { const q = this.ear(e.x, e.y); if (mine) play('cvKur'); else playAt('cvKur', q); }
    else if (e.type === 'yuttu') { if (mine) play('cvKalk', 0.6); } else if (e.type === 'ihbar') { if (me.cop && !(race.t < this.called)) { this.called = race.t + 2; play('cvTelsiz'); } } else if (e.type === 'law') { if (mine) play('stamp'); } else if (e.type === 'son') play('cvCan'); else if (e.type === 'over') { play('cvCan'); play('whistle', 0.7); }
  }
}
export const readyLoops = () => { need('sd-lastik'); need('cv-siren'); work(2); };
