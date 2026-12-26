// PvP'nin çevre sesi: her haritanın kendi gecesi, bozuk lambaların vızıltısı ve dolmuşun motoru. Silah seslerinin
// yönünü örtmesin diye hepsi çok kısıktır.
import { SLICE, addLoops, air, loop, need, work } from '../loops.js';
import { context, isMuted, playAt } from '../sound.js';

const { random, sin, tanh, floor, min, abs, PI } = Math, TAU = PI * 2, any = (a, b) => a + random() * (b - a);

addLoops({
  yagmur: [7, function* (d, q) {
    const a = q.biquad('hp', 900), b = q.biquad('lp', 5200), low = q.biquad('lp', 420);
    yield* air(d, q, (x, t) => b(a(x)) * (0.3 + 0.05 * sin(TAU * t * 2 / 7)) + low(x) * 0.22);
    for (let i = 0; i < 620; i++) { q.hiss(d, 0.9 * random() ** 3, any(0.001, 0.004), ['bp', any(1800, 6200), 1.6], any(0, 6.9)); if (i % 40 === 0) yield; }
    for (let i = 0; i < 46; i++) { q.ring(d, [[any(700, 1900), 0.16 * random(), any(0.012, 0.03)]], any(0, 6.8)); if (i % 20 === 0) yield; } // birikintiye düşenler
  }],
  deniz: [8, function* (d, q) {
    const low = q.biquad('lp', 460), foam = q.biquad('bp', 2100, 0.5), swell = (t, k, p) => (0.5 + 0.5 * sin(TAU * (t * k) / 8 + p)) ** 2;
    yield* air(d, q, (x, t) => { const s = swell(t, 1, 0) * 0.7 + swell(t, 2, 1.7) * 0.45; return low(x) * (0.35 + s) + foam(x) * s ** 2.4 * 0.55; });
  }],
  tunel: [6, function* (d, q) {
    const low = q.biquad('lp', 190), fan = q.biquad('bp', 640, 2);
    yield* air(d, q, (x, t) => low(x) * 1.2 + fan(x) * 0.12 + (sin(TAU * 50 * t) * 0.07 + sin(TAU * 100 * t) * 0.05) * (1 + 0.3 * sin(TAU * t / 3)));
  }],
  salon: [8, function* (d, q) {
    const low = q.biquad('lp', 240);
    yield* air(d, q, (x) => low(x) * 0.55);
    for (let s = 0; s < 8; s++) for (const [far, a] of [[0, 1], [0.11, 0.35], [0.23, 0.2], [0.38, 0.1]]) q.ring(d, [[s % 2 ? 1250 : 1010, 0.2 * a, 0.012], [s % 2 ? 2600 : 2250, 0.1 * a, 0.006]], s + 0.05 + far); // duvar saati, boş salonda yankısıyla
  }],
  depo: [6, function* (d, q) {
    const low = q.biquad('lp', 260), hum = q.biquad('bp', 1500, 1.2);
    yield* air(d, q, (x, t) => low(x) * 0.6 + hum(tanh(sin(TAU * 100 * t) * 5)) * 0.1 * (1 + 0.25 * sin(TAU * t / 2)));
  }],
  makine: [6, function* (d, q) { // yan salonda dönen baskı makinesi
    const low = q.biquad('lp', 330), rub = q.biquad('bp', 900, 1.1);
    yield* air(d, q, (x, t) => { const u = (t * 1.5) % 1; return low(x) * 0.5 + rub(x) * 0.22 * sin(PI * u) ** 2 + sin(TAU * 100 * t) * 0.05; });
    for (let k = 0; k < 9; k++) { q.skin(d, 96, 62, 0.02, 0.55, 0.05, k / 1.5 + 0.02); q.skin(d, 120, 84, 0.02, 0.3, 0.035, k / 1.5 + 0.3); yield; }
  }],
  viz: [2, function* (d, q) { // sönüp yanan lamba
    const top = q.biquad('hp', 900), edge = q.biquad('bp', 2700, 0.8);
    let j = 0;
    yield* air(d, q, (x, t) => { j += (x - j) * 0.002; return edge(top(tanh(sin(TAU * 100 * t) * 9 + x * 0.15))) * (0.7 + j * 9); });
  }],
  cizirti: [2, function* (d, q) {
    const a = q.biquad('bp', 2600, 0.6); let g = 0, want = 0;
    yield* air(d, q, (x, t) => { if (random() < 0.0009) want = random() < 0.45 ? any(0.25, 1) : 0.08; g += (want - g) * 0.01; return a(x) * g + (random() < 0.0012 ? any(-0.9, 0.9) : 0) + sin(TAU * 1900 * t + 3 * sin(TAU * 7 * t)) * 0.05 * g; });
  }],
});
// Haritanın gecesi: döngüsü, düzeyi ve arada bir uzaktan gelenler. Düzeyler tüfek sesinin 15 dB altına göre ölçüldü
const NIGHTS = {
  adliye: ['salon', 0.115, ['siren', 'gicirti']], arsiv: ['depo', 0.095, ['gicirti']], meydan: ['yagmur', 0.105, ['gok']],
  metro: ['tunel', 0.1, ['tren', 'damla']], matbaa: ['makine', 0.105, ['buhar']], liman: ['deniz', 0.11, ['duduk', 'samandira']],
};

// Maçtan önce hazırlık: yolculuğun sesleri ve seçili haritanın gecesi
export function prepareNight(map) {
  if (!context()) return;
  for (const name of ['motor', 'cizirti', 'viz', ...(NIGHTS[map] ? [NIGHTS[map][0]] : [])]) need(name);
  work(SLICE);
}

let now = null, buzz = null, next = 0;
// Her karede çağrılır. near: 1 sokakta, 0'a yaklaştıkça duvarın arkasında, 1'den büyükse müzik susmuştur, gece öne çıkar. lamp: en yakın bozuk lamba { vol, pan }
export function night(map, { near = 1, lamp = null } = {}) {
  if (!context()) return;
  work(SLICE);
  const [name, level, far] = NIGHTS[map] ?? [], on = !!name && !isMuted();
  if (now && (!on || now.name !== name)) { now.end(0.5); now = null; }
  if (on && !now && need(name)) { now = Object.assign(loop(name), { name, near: -1 }); next = performance.now() + any(6000, 14000); }
  if (now && now.near !== near) { now.near = near; now.set(level * (0.45 + 0.55 * near), near > 1 ? 1.4 : 0.6); now.cut(near >= 1 ? 9000 : 500 + near * 1400, 0.5); }
  const loud = on && lamp ? lamp.vol * 0.05 : 0;
  if (loud > 0.002 && !buzz && need('viz')) buzz = loop('viz', 0);
  if (buzz) { buzz.set(loud, 0.02); if (!on) { buzz.end(0.1); buzz = null; } }
  if (now && performance.now() > next) { next = performance.now() + any(16000, 34000); playAt(far[floor(random() * far.length)], { vol: 0.4 + 0.6 * min(1, near), pan: any(-0.7, 0.7), dip: 1 }); }
}

// Dolmuşun motoru ve kapanan radyonun cızırtısı
export function engine() {
  const idle = { tunnel() {}, brake() {}, stop() {} };
  if (!context() || isMuted()) return idle;
  const m = loop('motor', 0.4), c = loop('cizirti', 0), t0 = context().currentTime;
  m.cut(300, 0.01); m.set(0.36, 0.15); c.set(0.05, 0.1);
  return {
    tunnel() { m.cut(900, 0.25); m.set(0.46, 0.2); c.set(0.24, 0.3); const at = t0 + 2.75; for (const s of c.src) s.stop(at); },
    brake(len) { m.cut(260, len * 0.4); m.set(0.22, len * 0.5); for (const s of m.src) s.playbackRate.setTargetAtTime(0.5, context().currentTime, len * 0.45); },
    stop() { m.end(0.05); c.end(0.02); },
  };
}
