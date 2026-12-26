// PvP'nin çevre sesi: her haritanın kendi gecesi, bozuk lambaların vızıltısı ve dolmuşun motoru. Döngüler dosyadan
// gelmez, boş anlarda azar azar hesaplanır. Silah seslerinin yönünü örtmesin diye hepsi çok kısıktır.
import { context, isMuted, outlet, playAt } from '../sound.js';
import { makeTools } from '../instruments.js';

const { random, sin, tanh, floor, exp, min, max, abs, PI } = Math, TAU = PI * 2, any = (a, b) => a + random() * (b - a);
const SLICE = 2.5; // karede en çok bu kadar hesap (ms)

// Uzunluk (sn) ve doldurma. Her yield, hesabın bölünebileceği bir yerdir. Uçları kendiliğinden birleştirilir
function* air(d, q, fn) { for (let i = 0; i < d.length; i++) { d[i] += fn(random() * 2 - 1, i / q.SR); if (i % 6000 === 5999) yield; } }
const LOOPS = {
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
  motor: [2, function* (d, q) {
    const low = q.biquad('lp', 260), rattle = q.biquad('bp', 1400, 1.5);
    yield* air(d, q, (x, t) => tanh((sin(TAU * 41 * t) + 0.6 * sin(TAU * 82 * t + 1) + 0.4 * sin(TAU * 123 * t + 0.4)) * 1.4) * (0.55 + 0.12 * sin(TAU * 20.5 * t)) + low(x) * 0.8 + rattle(x) * 0.09 * abs(sin(TAU * 10.5 * t)));
  }],
  cizirti: [2, function* (d, q) {
    const a = q.biquad('bp', 2600, 0.6); let g = 0, want = 0;
    yield* air(d, q, (x, t) => { if (random() < 0.0009) want = random() < 0.45 ? any(0.25, 1) : 0.08; g += (want - g) * 0.01; return a(x) * g + (random() < 0.0012 ? any(-0.9, 0.9) : 0) + sin(TAU * 1900 * t + 3 * sin(TAU * 7 * t)) * 0.05 * g; });
  }],
};
// Haritanın gecesi: döngüsü, düzeyi ve arada bir uzaktan gelenler. Düzeyler tüfek sesinin 15 dB altına göre ölçüldü
const NIGHTS = {
  adliye: ['salon', 0.115, ['siren', 'gicirti']], arsiv: ['depo', 0.095, ['gicirti']], meydan: ['yagmur', 0.105, ['gok']],
  metro: ['tunel', 0.1, ['tren', 'damla']], matbaa: ['makine', 0.105, ['buhar']], liman: ['deniz', 0.11, ['duduk', 'samandira']],
};

const ready = new Map(), jobs = [];
function* build(name, ctx) {
  const [seconds, fill] = LOOPS[name], rate = ctx.sampleRate / 2, n = floor(seconds * rate), over = floor(0.3 * rate), raw = new Float32Array(n + over), q = makeTools(rate);
  yield* fill(raw, q);
  const b = ctx.createBuffer(1, n, rate), d = b.getChannelData(0);
  let top = 1e-9;
  for (let i = 0; i < n; i++) { const k = i / over; d[i] = i < over ? raw[i] * k + raw[n + i] * (1 - k) : raw[i]; top = max(top, abs(d[i])); } // sonu başına karışır, ek yeri duyulmaz
  for (let i = 0; i < n; i++) d[i] /= top;
  ready.set(name, b);
}
const asked = new Set();
function need(name) {
  if (ready.has(name) || asked.has(name)) return ready.has(name);
  asked.add(name);
  jobs.push(build(name, context()));
  return false;
}
function work(ms) { const end = performance.now() + ms; while (jobs.length && performance.now() < end) if (jobs[0].next().done) jobs.shift(); }
// Maçtan önce hazırlık: yolculuğun sesleri ve seçili haritanın gecesi
export function prepareNight(map) {
  if (!context()) return;
  for (const name of ['motor', 'cizirti', 'viz', ...(NIGHTS[map] ? [NIGHTS[map][0]] : [])]) need(name);
  work(SLICE);
}

// Bir döngüyü iki kulağa ayrı yerinden çalar: tek kayıt geniş duyulur
function loop(name, wide = 0.75) {
  while (!ready.has(name)) { need(name); work(50); }
  const ctx = context(), g = ctx.createGain(), lp = ctx.createBiquadFilter(), buf = ready.get(name), src = [];
  g.gain.value = 0; lp.type = 'lowpass'; lp.frequency.value = 9000; lp.Q.value = 0.4;
  for (const side of wide ? [-1, 1] : [0]) {
    const s = ctx.createBufferSource(), p = ctx.createStereoPanner();
    s.buffer = buf; s.loop = true; p.pan.value = side * wide;
    s.connect(p).connect(lp); s.start(0, side > 0 ? buf.duration * 0.47 : 0); src.push(s);
  }
  lp.connect(g).connect(outlet());
  const set = (to, tau = 0.4) => g.gain.setTargetAtTime(to, ctx.currentTime, tau);
  return { src, lp, set, end(tau = 0.4) { set(0, tau); for (const s of src) s.stop(ctx.currentTime + tau * 6); }, cut: (hz, tau = 0.4) => lp.frequency.setTargetAtTime(hz, ctx.currentTime, tau) };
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
