// Sürekli çalan çevre seslerinin ortak motoru. Döngüler dosyadan gelmez, boş anlarda azar azar hesaplanır.
// Haritaların kendi sesleri noir/ambience.js ve sefer/air.js içindedir.
import { context, outlet } from './sound.js';
import { makeTools } from './instruments.js';

const { random, sin, tanh, floor, max, min, abs, PI } = Math, TAU = PI * 2;
export const SLICE = 2.5; // karede en çok bu kadar hesap (ms)
const LOOPS = {};
// list: { ad: [uzunluk (sn), doldurma] }. Doldurmadaki her yield, hesabın bölünebileceği bir yerdir. Uçları kendiliğinden birleştirilir
export const addLoops = (list) => void Object.assign(LOOPS, list);
export function* air(d, q, fn) { for (let i = 0; i < d.length; i++) { d[i] += fn(random() * 2 - 1, i / q.SR); if (i % 6000 === 5999) yield; } }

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
export function need(name) {
  if (ready.has(name) || asked.has(name)) return ready.has(name);
  asked.add(name);
  jobs.push(build(name, context()));
  return false;
}
export function work(ms) { const end = performance.now() + ms; while (jobs.length && performance.now() < end) if (jobs[0].next().done) jobs.shift(); }

// Bir döngüyü iki kulağa ayrı yerinden çalar: tek kayıt geniş duyulur
export function loop(name, wide = 0.75, pan = 0) { // pan: sesin geldiği yan
  while (!ready.has(name)) { need(name); work(50); }
  const ctx = context(), g = ctx.createGain(), lp = ctx.createBiquadFilter(), buf = ready.get(name), src = [];
  g.gain.value = 0; lp.type = 'lowpass'; lp.frequency.value = 9000; lp.Q.value = 0.4;
  for (const side of wide ? [-1, 1] : [0]) {
    const s = ctx.createBufferSource(), p = ctx.createStereoPanner();
    s.buffer = buf; s.loop = true; p.pan.value = max(-1, min(1, side * wide + pan));
    s.connect(p).connect(lp); s.start(0, side > 0 ? buf.duration * 0.47 : 0); src.push(s);
  }
  lp.connect(g).connect(outlet());
  const set = (to, tau = 0.4) => g.gain.setTargetAtTime(to, ctx.currentTime, tau);
  return { src, lp, gain: g.gain, set, end(tau = 0.4) { set(0, tau); for (const s of src) s.stop(ctx.currentTime + tau * 6); }, cut: (hz, tau = 0.4) => lp.frequency.setTargetAtTime(hz, ctx.currentTime, tau) };
}

// Dolmuşun motoru: her modun yolculuğunda aynı araç
addLoops({
  motor: [2, function* (d, q) {
    const low = q.biquad('lp', 260), rattle = q.biquad('bp', 1400, 1.5);
    yield* air(d, q, (x, t) => tanh((sin(TAU * 41 * t) + 0.6 * sin(TAU * 82 * t + 1) + 0.4 * sin(TAU * 123 * t + 0.4)) * 1.4) * (0.55 + 0.12 * sin(TAU * 20.5 * t)) + low(x) * 0.8 + rattle(x) * 0.09 * abs(sin(TAU * 10.5 * t)));
  }],
});
