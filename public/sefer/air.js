// FERMAN'ın çevre sesi: her haritanın rüzgârı, planın yapıldığı ordugâhın ateşi ve yürüyen kalabalık. Yalnızca görünen
// bölüklerin ayak sesi duyulur; görünmeyen düşman sesiyle de ele verilmez.
import { SLICE, addLoops, air, loop, need, work } from '../loops.js';
import { context, isMuted, playAt } from '../sound.js';

const { random, sin, floor, min, max, abs, PI } = Math, TAU = PI * 2, any = (a, b) => a + random() * (b - a);
const gust = (t, len, k, p) => (0.5 + 0.5 * sin((TAU * t * k) / len + p)) ** 1.6; // k tam sayı olursa döngünün ucu tutar

addLoops({
  dere: [7, function* (d, q) { // Ada
    const low = q.biquad('lp', 300), a = q.biquad('bp', 620, 1.6), b = q.biquad('bp', 1500, 1.2);
    yield* air(d, q, (x, t) => low(x) * 0.3 + a(x) * (0.34 + 0.16 * sin(TAU * t * 9 / 7 + 2 * sin(TAU * t * 2 / 7))) + b(x) * (0.14 + 0.08 * sin(TAU * t * 13 / 7)));
    for (let i = 0; i < 190; i++) { const f = any(420, 1300); q.ring(d, [[f, 0.11 * random(), any(0.015, 0.05)], [f * 1.5, 0.05 * random(), 0.02]], any(0, 6.8)); if (i % 30 === 0) yield; }
  }],
  sahil: [8, function* (d, q) { // Boğaz
    const low = q.biquad('lp', 380), foam = q.biquad('bp', 1700, 0.6);
    yield* air(d, q, (x, t) => { const s = gust(t, 8, 2, 0) * 0.7 + gust(t, 8, 3, 2) * 0.4; return low(x) * (0.35 + s * 0.8) + foam(x) * s * s * 0.34; });
    for (let i = 0; i < 9; i++) { q.ring(d, [[any(190, 260), 0.12, 0.05], [any(420, 520), 0.06, 0.03]], any(0, 7.4)); yield; } // bağlı kayıklar
  }],
  ova: [9, function* (d, q) { // Bozkır
    const low = q.biquad('lp', 420), mid = q.biquad('bp', 760, 0.8), dry = q.biquad('hp', 3200);
    yield* air(d, q, (x, t) => { const g = gust(t, 9, 1, 0.4) * 0.75 + gust(t, 9, 3, 1) * 0.3; return low(x) * (0.35 + g) + mid(x) * g * 0.34 + dry(x) * g * g * 0.13; });
  }],
  tipi: [9, function* (d, q) { // Karakış
    const low = q.biquad('lp', 340), a = q.biquad('bp', 560, 9), b = q.biquad('bp', 830, 12), snow = q.biquad('hp', 4200);
    yield* air(d, q, (x, t) => { const g = gust(t, 9, 1, 0), k = gust(t, 9, 2, 2.2); return low(x) * (0.4 + g * 0.7) + a(x) * g * 1.5 + b(x) * k * k * 1.2 + snow(x) * 0.05 * (0.4 + g); });
  }],
  gece: [6, function* (d, q) { // Geçit
    const low = q.biquad('lp', 260);
    yield* air(d, q, (x, t) => { const s = (hz, rate, p) => sin(TAU * hz * t) * max(0, sin(TAU * rate * t + p)) ** 2; return low(x) * 0.7 * (0.6 + 0.4 * gust(t, 6, 1, 0)) + s(4150, 14, 0) * 0.05 * (t % 1.5 < 0.62 ? 1 : 0) + s(3720, 11, 1) * 0.032 * ((t + 0.7) % 2 < 0.8 ? 1 : 0); });
  }],
  sur: [8, function* (d, q) { // Hisar
    const low = q.biquad('lp', 360), a = q.biquad('bp', 470, 5), cloth = q.biquad('bp', 900, 0.7);
    yield* air(d, q, (x, t) => { const g = gust(t, 8, 1, 0) * 0.7 + gust(t, 8, 3, 1.4) * 0.35; return low(x) * (0.35 + g * 0.8) + a(x) * g * 0.7 + cloth(x) * g * 0.42 * abs(sin(TAU * t * 5.5 + 2 * sin(TAU * t / 2))) ** 3; }); // burçtaki bayrak
  }],
  kum: [8, function* (d, q) { // Kumullar
    const low = q.biquad('lp', 300), sand = q.biquad('bp', 4600, 0.7), mid = q.biquad('bp', 640, 2);
    yield* air(d, q, (x, t) => { const g = gust(t, 8, 1, 1) * 0.8 + gust(t, 8, 2, 0) * 0.3; return low(x) * (0.35 + g * 0.6) + sand(x) * g * g * 0.42 + mid(x) * g * 0.3; });
  }],
  orman: [8, function* (d, q) { // Karaorman
    const low = q.biquad('lp', 280), leaf = q.biquad('bp', 2300, 0.6);
    yield* air(d, q, (x, t) => { const g = gust(t, 8, 1, 0) * 0.7 + gust(t, 8, 2, 1.9) * 0.4; return low(x) * 0.5 + leaf(x) * (0.07 + g * g * 0.4); });
    for (let i = 0; i < 260; i++) { q.hiss(d, 0.4 * random() ** 2, any(0.002, 0.008), ['bp', any(1500, 4200), 1.4], any(0, 7.8)); if (i % 40 === 0) yield; }
  }],
  ates: [5, function* (d, q) { // ordugâh ateşi
    const low = q.biquad('lp', 210), mid = q.biquad('bp', 520, 0.8);
    yield* air(d, q, (x, t) => low(x) * 0.7 * (0.7 + 0.3 * sin(TAU * t * 7 / 5 + sin(TAU * t * 3 / 5))) + mid(x) * 0.13);
    for (let i = 0; i < 70; i++) { q.hiss(d, random() ** 2, any(0.001, 0.005), ['bp', any(1200, 3600), 1], any(0, 4.8)); if (i % 20 === 0) yield; }
  }],
  ayak: [4, function* (d, q) { // yürüyen kalabalık: adımlar kabaca bir arada, üstünde hafif silah şıkırtısı
    for (let i = 0; i < 230; i++) { const beat = floor(random() * 8) / 2 + any(-0.11, 0.13), at = (beat + 4) % 4; q.hiss(d, any(0.2, 0.7), any(0.012, 0.024), ['lp', any(320, 760)], at); if (i % 4 === 0) q.ring(d, [[any(2400, 4300), 0.045, 0.02]], at); if (i % 24 === 0) yield; }
  }],
  nal: [2, function* (d, q) { // dört nala giden atlılar
    for (let h = 0; h < 4; h++) { const late = h * 0.071; for (let k = 0; k < 5; k++) for (const [at, a] of [[0, 0.6], [0.1, 0.8], [0.2, 1]]) { const s = (k * 0.4 + at + late) % 1.95; q.ring(d, [[any(380, 540), a * 0.5, 0.013], [any(840, 1080), a * 0.28, 0.008]], s); q.hiss(d, a * 0.9, 0.018, ['lp', 700], s); } yield; }
    for (let k = 0; k < 10; k++) q.ring(d, [[any(3900, 4300), 0.07, 0.05], [any(5200, 5600), 0.05, 0.04]], k * 0.2 + any(0, 0.02)); // koşumdaki çıngıraklar
  }],
});
// Haritanın havası: döngüsü, düzeyi ve arada bir uzaktan gelenler
const AIRS = {
  ada: ['dere', 0.075, ['kus']],
  bogaz: ['sahil', 0.1, ['marti']],
  bozkir: ['ova', 0.105, ['dogan']],
  karakis: ['tipi', 0.1, ['kurt', 'buz']],
  gecit: ['gece', 0.095, ['baykus', 'kurt']],
  hisar: ['sur', 0.1, ['karga']],
  kumullar: ['kum', 0.095, ['dogan']],
  karaorman: ['orman', 0.09, ['baykus', 'agackakan']],
};
const FIRE = 0.05, TREAD = 0.2; // ateşin ve en kalabalık yürüyüşün düzeyi

// Maçtan önce hazırlık: yolculuğun sesleri ve seçili haritanın havası
export function prepareField(map) {
  if (!context()) return;
  for (const name of ['motor', 'nal', 'ates', 'ayak', ...(AIRS[map] ? [AIRS[map][0]] : [])]) need(name);
  work(SLICE);
}

const on = {}; let next = 0;
// Bir katmanı istenen düzeyde tutar; 0 olunca kapatır
function layer(slot, name, level, tau = 0.6) {
  const was = on[slot];
  if (was && (was.name !== name || !level)) { was.end(0.6); delete on[slot]; }
  if (!level || !need(name)) return;
  const l = (on[slot] ??= Object.assign(loop(name), { name, level: -1 }));
  if (abs(l.level - level) > 0.002) { l.level = level; l.set(level, tau); }
}
// Her karede çağrılır. camp: plan yapılıyor, tread: görünen askerlerin ne kadarı yürüyor (0..1), hush: müzik susmuş, rüzgâr öne çıkar
export function field(map, { camp = false, tread = 0, hush = false } = {}) {
  if (!context()) return;
  work(SLICE);
  const [name, level, far] = (!isMuted() && AIRS[map]) || [];
  layer('air', name, name ? level * (hush ? 1.35 : 1) : 0);
  layer('fire', 'ates', name && camp ? FIRE : 0);
  layer('tread', 'ayak', name && tread > 0.03 ? TREAD * min(1, tread) ** 0.7 : 0, 0.35);
  if (!name) { next = 0; return; }
  if (!next) next = performance.now() + any(5000, 11000);
  if (performance.now() > next) { next = performance.now() + any(15000, 32000); playAt(far[floor(random() * far.length)], { vol: any(0.6, 1), pan: any(-0.8, 0.8), dip: 1 }); }
}

// Dolmuşun motoru, altın çizgi camı süpürürken nal sesine dönüşür. from, to: dönüşümün başı ve sonu (sn)
export function coach(from, to) {
  if (!context() || isMuted()) return { stop() {} };
  const m = loop('motor', 0.4), n = loop('nal', 0.5), at = context().currentTime, slope = (to - from) / 3;
  m.cut(300, 0.01); m.set(0.34, 0.15);
  const turn = (l, level) => l.gain.setTargetAtTime(level, at + from, slope);
  turn(m, 0); turn(n, 0.3);
  return { stop() { m.end(0.05); n.end(0.18); } };
}
