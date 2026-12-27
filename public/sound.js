// Dosya gerektirmeyen, anlık üretilen sesler.
import { makeTools } from './instruments.js';
let ctx = null, main = null, out = null;
let muted = localStorage.getItem('sessiz') === '1', level = Number(localStorage.getItem('efekt-sesi') ?? 70), gain = null;
if (!(level >= 0 && level <= 100)) level = 70;
let loud = () => {}; // müzik, önemli seslerin altında bir an geri çekilir

export const context = () => (ctx?.state === 'running' ? ctx : null);
export const onLoud = (fn) => { loud = fn; };
export const outlet = () => main; // sürekli çalan çevre sesleri de efekt düzeyine uyar

export const isMuted = () => muted;
export function setMuted(v) {
  muted = v;
  localStorage.setItem('sessiz', v ? '1' : '0');
}

const loudness = () => 0.35 * (level / 70) ** 2; // kulak farkı eşit duysun
export const soundLevel = () => level;
export function setSoundLevel(v) {
  level = v;
  localStorage.setItem('efekt-sesi', String(v));
  gain?.gain.setTargetAtTime(loudness(), ctx.currentTime, 0.03);
}

// Tarayıcılar sesi ancak bir tıklamadan sonra açar.
export function unlock() {
  if (!ctx) {
    ctx = new AudioContext();
    main = out = ctx.createDynamicsCompressor();
    gain = ctx.createGain();
    gain.gain.value = loudness();
    main.connect(gain).connect(ctx.destination);
  }
  if (ctx.state === 'suspended') ctx.resume();
}

function tone(type, from, to, dur, vol = 0.5, delay = 0) {
  const t = ctx.currentTime + delay;
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(from, t);
  o.frequency.exponentialRampToValueAtTime(to, t + dur);
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g).connect(out);
  o.start(t);
  o.stop(t + dur);
}

function noise(dur, freq, vol = 0.5, type = 'lowpass') {
  const buf = ctx.createBuffer(1, ctx.sampleRate * dur, ctx.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 2;
  const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  s.buffer = buf;
  f.type = type;
  f.frequency.value = freq;
  g.gain.value = vol;
  s.connect(f).connect(g).connect(out);
  s.start();
}

const SHOTS = { pistol: [0.09, 2400, 0.4, 260], smg: [0.06, 3000, 0.3, 300], shotgun: [0.22, 1300, 0.8, 130], rifle: [0.11, 2000, 0.5, 190], sniper: [0.4, 1500, 0.9, 110] };

const SOUNDS = {
  shot: (gun) => { const [dur, freq, vol, low] = SHOTS[gun] ?? SHOTS.pistol; noise(dur, freq, vol); tone('triangle', low, 50, dur * 0.8, vol * 0.8); },
  reload: () => { noise(0.03, 2600, 0.3, 'bandpass'); tone('square', 240, 180, 0.03, 0.12, 0.12); },
  hurt: () => { tone('sawtooth', 260, 120, 0.12, 0.35); noise(0.06, 700, 0.4); },
  mark: () => tone('square', 1500, 1500, 0.035, 0.12),
  flash: () => { noise(0.2, 6000, 0.6, 'highpass'); tone('sine', 3200, 2900, 0.7, 0.12); },
  smoke: () => noise(0.7, 900, 0.3, 'bandpass'),
  dash: () => noise(0.14, 1800, 0.35, 'bandpass'),
  hit: (p = 0.5) => { tone('sine', 190, 60, 0.13, 0.3 + p * 0.6); noise(0.05, 900, 0.3 * p); },
  boom: () => { tone('sine', 130, 32, 0.45, 1); noise(0.4, 500, 1); },
  swap: () => { tone('square', 320, 760, 0.09, 0.14); tone('square', 760, 320, 0.09, 0.14, 0.08); },
  chain: (n = 1) => tone('triangle', 300 * 1.19 ** n, 420 * 1.19 ** n, 0.12, 0.45),
  fall: () => tone('sawtooth', 520, 70, 0.5, 0.2),
  stamp: () => { tone('sine', 110, 45, 0.18, 1); noise(0.07, 1400, 0.6); },
  tick: () => tone('square', 660, 660, 0.05, 0.12),
  go: () => tone('square', 990, 990, 0.2, 0.16),
  win: () => [587, 740, 880, 1175].forEach((f, i) => tone('triangle', f, f, 0.2, 0.35, i * 0.1)),
  shield: () => { tone('triangle', 700, 1900, 0.16, 0.4); noise(0.06, 3000, 0.3, 'bandpass'); },
  // Tribün: uğultu ve üstünde birkaç "ooo"
  cheer: (p = 0.5) => {
    const dur = 0.7 + p * 0.7, buf = ctx.createBuffer(1, ctx.sampleRate * dur, ctx.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.sin((Math.PI * i) / d.length) ** 1.5;
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = buf; f.type = 'bandpass'; f.frequency.value = 780 + p * 420; f.Q.value = 0.9; g.gain.value = 0.16 + p * 0.3;
    s.connect(f).connect(g).connect(out);
    s.start();
    for (const hz of [262, 311, 370]) tone('triangle', hz * (0.9 + Math.random() * 0.1), hz * (1.1 + p * 0.3), dur * 0.8, 0.03 + p * 0.05, Math.random() * 0.08);
  },
  coin: () => { tone('triangle', 1180, 1180, 0.07, 0.3); tone('triangle', 1570, 1570, 0.25, 0.3, 0.07); },
  guilty: () => { tone('sawtooth', 220, 180, 0.25, 0.25); tone('sawtooth', 165, 120, 0.4, 0.25, 0.22); },
};

// Önceden hesaplanıp bellekten çalınan sesler. list: { ad: [saniye, doldur(d, aletler), kaç çeşit, güç, kaba] }
// kaba: tizi olmayan sesler yarı sıklıkta hesaplanır, yarı sürede hazır olur
// lazy: kısacık sesler bu sıraya girmez. Boş anlarda tek tek hazırlanır, yetişmeyen ilk çalınışta hesaplanır.
// of: sesin modu, o mod seçiliyken sırada öne geçer
const waiting = [], idle = [];
export function addClips(list, { lazy = false, of = null } = {}) {
  const all = Object.entries(list).map(([name, [seconds, fill, kinds, vol, coarse]]) => {
    const ready = [];
    SOUNDS[name] = (v = 1, rate = 0.95 + Math.random() * 0.1) => {
      if (lazy && !ready.length) make();
      if (!ready.length) return;
      const s = ctx.createBufferSource(), g = ctx.createGain();
      s.buffer = ready[Math.floor(Math.random() * ready.length)];
      s.playbackRate.value = rate;
      g.gain.value = vol * v;
      s.connect(g).connect(out);
      s.start();
    };
    const make = () => {
      const rate = ctx.sampleRate / (coarse ? 2 : 1), b = ctx.createBuffer(1, Math.floor(seconds * rate), rate), d = b.getChannelData(0), n = d.length;
      fill(d, makeTools(rate));
      let top = 1e-9;
      for (let i = 0; i < n; i++) top = Math.max(top, Math.abs(d[i]));
      for (let i = 0; i < n; i++) d[i] *= Math.min(1, (n - i) / 400) / top;
      ready.push(b);
    };
    return { make, kinds, ready, of };
  });
  if (lazy) idle.push(...all); else for (let k = 0; all.some((x) => x.kinds > k); k++) waiting.push(...all.filter((x) => x.kinds > k).map((x) => x.make)); // önce her sesten birer tane
}
// Sıradakileri hazırlar. Her karede çağrılır, birkaç milisaniyeden uzun sürmez
export function warmClips(ms = 2) {
  if (!waiting.length || context() === null) return;
  const end = performance.now() + ms;
  do waiting.shift()(); while (waiting.length && performance.now() < end);
}

// Boş bir anda çağrılır, kısa seslerden birini hazırlar
export function prepareNext(mode) {
  const mine = (c) => c.of === mode;
  if (context()) (idle.find((c) => mine(c) && !c.ready.length) ?? idle.find((c) => mine(c) && c.ready.length < c.kinds) ?? idle.find((c) => c.ready.length < c.kinds))?.make();
}

// Müziğin ineceği düzey (1: hiç inmez)
const DIP = { shot: () => 0.2, boom: () => 0.2, flash: () => 0.2, stamp: () => 0.5, fall: () => 0.55, hit: (p = 0.5) => 1 - 0.55 * p, lost: () => 0.5, defeat: () => 0.3, gavel: () => 0.5, ink: () => 0.5 };

let count = 0;
export const plays = () => count; // kaç ses çalındı

export function play(name, ...args) {
  if (muted || !ctx || ctx.state !== 'running') return;
  count++;
  if (DIP[name]) loud(DIP[name](...args));
  SOUNDS[name]?.(...args);
}

// Hazır kayıt: indirip çözer, sonra çalar. Kayıt sürdükçe müzik geride durur; dönen işlev susturur
export const record = async (url) => { const r = await fetch(url); if (!r.ok) throw new Error(url); return ctx.decodeAudioData(await r.arrayBuffer()); };
export function playRecord(buffer, vol = 1) {
  if (muted || !context()) return () => {};
  const s = ctx.createBufferSource(), g = ctx.createGain(), hold = setInterval(() => { if (muted) stop(); else loud(0.25); }, 150);
  const stop = () => { clearInterval(hold); s.onended = null; s.stop(); };
  s.buffer = buffer;
  g.gain.value = vol;
  s.connect(g).connect(main);
  s.onended = () => clearInterval(hold);
  s.start();
  loud(0.25);
  return stop;
}

// Uzaktan ve yandan gelen ses. vol: 0..1, pan: -1 sol, 1 sağ
export function playAt(name, { vol, pan, dip = 0.2 }, arg) { // dip: müzik ne kadar insin (1: inmesin)
  if (muted || !ctx || ctx.state !== 'running' || vol < 0.03) return;
  if (dip < 1) loud(dip); // başkalarının sesi yerlerini ele verir, hiçbiri müziğin altında kalmasın
  const gain = ctx.createGain(), side = ctx.createStereoPanner();
  gain.gain.value = vol;
  side.pan.value = pan;
  gain.connect(side).connect(main);
  out = gain;
  SOUNDS[name](arg);
  out = main;
}
