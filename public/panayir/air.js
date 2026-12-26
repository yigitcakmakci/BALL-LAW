// SUMO'nun çevre sesi: kabaran tribün, her arenanın kendi yeri ve yoldan duyulan davulla zurna. Tribünün uğultusu maçın
// ısısını izler; iki kişi kalınca herkes nefesini tutar.
import { SLICE, addLoops, air, loop, need, work } from '../loops.js';
import { context, isMuted, playAt } from '../sound.js';

const { random, sin, floor, min, max, abs, PI } = Math, TAU = PI * 2, any = (a, b) => a + random() * (b - a);

// Aynı anda konuşan insanlar: her biri kendi perdesinde hece hece mırıldanır. rate: saniyedeki hece, hold: hecenin ne kadarı sesli
export function* murmur(d, { SR }, voices, low, high, rate, hold) {
  for (let v = 0; v < voices; v++) {
    const base = any(low, high), loud = any(0.4, 1);
    let ph = random(), hz = base, want = base, amp = 0, on = false, left = 0;
    for (let i = 0; i < d.length; i++) {
      if (--left < 0) { on = random() < hold; left = floor((any(0.6, 1.5) / rate) * SR); want = base * any(0.86, 1.2); }
      hz += (want - hz) * 0.0006; amp += ((on ? loud : 0) - amp) * 0.0011;
      ph += hz / SR; if (ph > 1) ph -= 1;
      d[i] += (ph * 2 - 1) * amp;
      if (i % 24000 === 23999) yield;
    }
  }
}
// Ağzın biçimi: tek tek sesler seçilmesin diye üç geniş süzgeç
export const mouth = (d, q, list) => { const f = list.map(([hz, k, a]) => [q.biquad('bp', hz, k), a]); for (let i = 0; i < d.length; i++) { const x = d[i]; let y = 0; for (const [b, a] of f) y += b(x) * a; d[i] = y; } };

// Yoldaki ezgi: dokuz sekizlik iki ölçü, hicaz. [nota (la: 0), kaç sekizlik]
const CALL = [[7, 2], [5, 1], [4, 1], [5, 2], [4, 1], [1, 1], [0, 1], [4, 1], [5, 1], [7, 1], [8, 1], [7, 1], [5, 1], [4, 3]], EIGHTH = 0.3;
addLoops({
  tribun: [8, function* (d, q) {
    yield* murmur(d, q, 15, 95, 250, 4.6, 0.62);
    mouth(d, q, [[430, 1.1, 1], [920, 1.6, 0.62], [2350, 2, 0.12]]);
    yield;
    const hum = q.biquad('bp', 360, 0.5);
    yield* air(d, q, (x) => hum(x) * 0.5);
  }],
  cosku: [6, function* (d, q) {
    yield* murmur(d, q, 13, 170, 390, 1.5, 0.86);
    mouth(d, q, [[640, 1.4, 1], [1250, 1.8, 0.8], [2700, 2, 0.2]]);
    yield;
    const breath = q.biquad('bp', 1100, 0.6);
    yield* air(d, q, (x, t) => breath(x) * (0.55 + 0.12 * sin((TAU * t) / 3)));
    for (let i = 0; i < 260; i++) { q.hiss(d, any(0.15, 0.6), 0.006, ['bp', any(900, 1700), 1.1], any(0, 5.8)); if (i % 40 === 0) yield; } // dağınık alkış
  }],
  alay: [EIGHTH * 18, function* (d, q) { // davulla zurna
    const table = new Float32Array(512), amps = [0.5, 0.85, 1, 0.92, 0.6, 0.5, 0.42, 0.3, 0.24, 0.18, 0.14, 0.1, 0.07];
    for (let i = 0; i < 512; i++) for (let k = 0; k < amps.length; k++) table[i] += amps[k] * sin((TAU * i * (k + 1)) / 512);
    for (const cents of [1, 1.0065]) {
      let ph = 0, hz = 440, at = 0;
      for (const [note, len] of CALL) {
        const from = floor(at * EIGHTH * q.SR), n = floor(len * EIGHTH * q.SR), f = 440 * cents * 2 ** (note / 12);
        for (let i = 0; i < n && from + i < d.length; i++) {
          const t = i / q.SR, rest = len * EIGHTH - t;
          hz += (f * (1 + 0.007 * sin(TAU * 5.6 * t) * min(1, t / 0.2) + (len > 2 && t > 0.3 ? 0.055 * (sin(TAU * 9 * t) > 0 ? 1 : 0) : 0)) - hz) * 0.004;
          ph = (ph + (hz / q.SR) * 512) % 512;
          d[from + i] += table[floor(ph)] * 0.09 * min(1, t / 0.012) * min(1, rest / 0.03);
        }
        at += len; yield;
      }
    }
    for (let bar = 0; bar < 2; bar++) {
      for (const [x, a] of [[0, 1], [4, 0.8], ...(bar ? [[6, 0.7], [7, 0.9]] : [])]) { const at = (bar * 9 + x) * EIGHTH; q.skin(d, 128, 63, 0.03, a, 0.16, at); q.hiss(d, a * 0.5, 0.01, ['lp', 1300], at); }
      for (const x of [2, 3, 5, 6, 7, 8]) { q.hiss(d, 0.42, 0.007, ['bp', 2500, 1], (bar * 9 + x) * EIGHTH + any(0, 0.008)); q.ring(d, [[340, 0.14, 0.025]], (bar * 9 + x) * EIGHTH); }
      yield;
    }
  }],
  cay: [8, function* (d, q) { // çay bahçesi: kaşık, bardak, tabak
    const low = q.biquad('lp', 300);
    yield* air(d, q, (x) => low(x) * 0.25);
    for (let k = 0; k < 7; k++) { const at = any(0, 6.6), f = any(2500, 3300); for (let i = 0; i < 5 + floor(random() * 5); i++) q.ring(d, [[f * any(0.98, 1.02), 0.3 * random() + 0.1, 0.05], [f * 2.31, 0.12, 0.02]], at + i * 0.13 + any(0, 0.03)); yield; }
    for (let k = 0; k < 9; k++) q.ring(d, [[any(1500, 2100), 0.32, 0.03], [any(3400, 4300), 0.16, 0.016]], any(0, 7.4));
  }],
  park: [6, function* (d, q) { // lunapark: dönme dolabın dişlisi ve elektrik motoru
    const low = q.biquad('lp', 240), belt = q.biquad('bp', 760, 1.4);
    yield* air(d, q, (x, t) => low(x) * 0.5 + belt(x) * 0.16 * (0.6 + 0.4 * sin(TAU * t * 1.5)) + sin(TAU * 98 * t) * 0.09 + sin(TAU * 196 * t) * 0.04);
    for (let i = 0; i < 42; i++) q.ring(d, [[any(980, 1080), 0.24, 0.008], [2240, 0.09, 0.005]], i / 7);
  }],
});

// Arenanın yeri: döngüsü, düzeyi ve arada bir uzaktan gelenler
const PLACES = { disc: [null, 0, ['islik', 'zil']], ring: ['cay', 0.05, ['islik', 'zil']], twin: ['sahil', 0.075, ['marti', 'vapur']], spin: ['park', 0.05, ['islik', 'neseli']] };
const MURMUR = 0.12, ROAR = 0.2;

// Maçtan önce hazırlık: yolun ve tribünün sesleri
export function prepareFair() {
  if (!context()) return;
  for (const name of ['motor', 'alay', 'tribun', 'cosku', 'cay', 'park', 'sahil']) need(name);
  work(SLICE);
}

const on = {}; let next = 0;
function layer(slot, name, level, tau) {
  const was = on[slot];
  if (was && (was.name !== name || !level)) { was.end(0.5); delete on[slot]; }
  if (!level || !need(name)) return;
  const l = (on[slot] ??= Object.assign(loop(name), { name, level: -1 }));
  if (abs(l.level - level) > 0.003) { l.level = level; l.set(level, tau); }
}
// Her karede çağrılır. heat: tribünün ısısı (0..1), tense: iki kişi kaldı, far: yasa yazılıyor, ses dışarıda kalır
export function stands(shape, { heat = 0, tense = false, far = false } = {}) {
  if (!context()) return;
  work(SLICE);
  const [name, level, calls] = PLACES[shape] ?? [], open = !!shape && !isMuted(), k = far ? 0.35 : 1;
  layer('murmur', 'tribun', open ? MURMUR * k * (tense ? 0.3 : 0.55 + 0.45 * min(1, heat * 1.6)) : 0, tense ? 0.25 : 0.7);
  layer('roar', 'cosku', open && heat > 0.12 ? ROAR * k * (tense ? 0.25 : 1) * min(1, heat) ** 1.5 : 0, tense ? 0.2 : heat > (on.roar?.heat ?? 0) ? 0.12 : 0.9);
  if (on.roar) on.roar.heat = heat;
  layer('place', name, open && name ? level * k : 0, 0.8);
  if (!open) { next = 0; return; }
  const now = performance.now();
  if (!next) next = now + any(5000, 9000);
  if (now > next) { next = now + any(9000, 21000); if (!tense) playAt(calls[floor(random() * calls.length)], { vol: any(0.6, 1) * (far ? 0.4 : 1), pan: any(-0.8, 0.8), dip: 1 }); }
}

// Yol: motorun üstüne uzaktan davulla zurna, sonra kalabalık biner. arrive: varış (sn)
export function truck(arrive) {
  if (!context() || isMuted()) return { brake() {}, stop() {} };
  const m = loop('motor', 0.4), band = loop('alay', 0.35), people = loop('cosku', 0.8), at = context().currentTime;
  m.cut(420, 0.01); m.set(0.26, 0.15);
  band.cut(500, 0.01); band.lp.frequency.setTargetAtTime(6500, at + arrive * 0.35, arrive * 0.22); band.gain.setTargetAtTime(0.34, at + 0.2, arrive * 0.3);
  people.cut(700, 0.01); people.lp.frequency.setTargetAtTime(7000, at + arrive * 0.4, arrive * 0.2); people.gain.setTargetAtTime(0.2, at + arrive * 0.35, arrive * 0.25);
  return {
    brake(len) { m.set(0.12, len * 0.5); for (const s of m.src) s.playbackRate.setTargetAtTime(0.55, context().currentTime, len * 0.45); },
    stop() { m.end(0.06); band.end(0.22); people.end(0.5); },
  };
}
