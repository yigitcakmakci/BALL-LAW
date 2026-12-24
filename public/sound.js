// Dosya gerektirmeyen, anlık üretilen sesler.
let ctx = null, out = null;
let muted = localStorage.getItem('sessiz') === '1';

export const isMuted = () => muted;
export function setMuted(v) {
  muted = v;
  localStorage.setItem('sessiz', v ? '1' : '0');
}

// Tarayıcılar sesi ancak bir tıklamadan sonra açar.
export function unlock() {
  if (!ctx) {
    ctx = new AudioContext();
    out = ctx.createDynamicsCompressor();
    const gain = ctx.createGain();
    gain.gain.value = 0.35;
    out.connect(gain).connect(ctx.destination);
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

const SOUNDS = {
  dash: () => noise(0.14, 1800, 0.35, 'bandpass'),
  hit: (p = 0.5) => { tone('sine', 190, 60, 0.13, 0.3 + p * 0.6); noise(0.05, 900, 0.3 * p); },
  boom: () => { tone('sine', 130, 32, 0.45, 1); noise(0.4, 500, 1); },
  swap: () => { tone('square', 320, 760, 0.09, 0.14); tone('square', 760, 320, 0.09, 0.14, 0.08); },
  chain: (n = 1) => tone('triangle', 300 * 1.19 ** n, 420 * 1.19 ** n, 0.12, 0.45),
  fall: () => tone('sawtooth', 520, 70, 0.5, 0.2),
  stamp: () => { tone('sine', 110, 45, 0.18, 1); noise(0.07, 1400, 0.6); },
  tick: () => tone('square', 660, 660, 0.05, 0.12),
  go: () => tone('square', 990, 990, 0.2, 0.16),
  win: () => [523, 659, 784, 1047].forEach((f, i) => tone('triangle', f, f, 0.2, 0.35, i * 0.1)),
  shield: () => { tone('triangle', 700, 1900, 0.16, 0.4); noise(0.06, 3000, 0.3, 'bandpass'); },
  coin: () => { tone('triangle', 1180, 1180, 0.07, 0.3); tone('triangle', 1570, 1570, 0.25, 0.3, 0.07); },
  guilty: () => { tone('sawtooth', 220, 180, 0.25, 0.25); tone('sawtooth', 165, 120, 0.4, 0.25, 0.22); },
};

export function play(name, arg) {
  if (muted || !ctx || ctx.state !== 'running') return;
  SOUNDS[name](arg);
}
