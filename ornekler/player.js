// Dinleme sayfası: parçayı çalar, düğmeleri bağlar, çalan çalgıyı ve heceyi ışıklandırır.
'use strict';

const $ = (id) => document.getElementById(id);
const state = { menu: { style: 'daire' }, sumo: { heat: 0.2, laws: 0 }, pvp: { state: 'buy', close: 0.5 } };
const muted = new Set();
let ctx = null, kit = null, master = null, effects = null, now = null; // now: { name, piece, next }

function open() {
  if (!ctx) {
    ctx = new AudioContext();
    kit = makeKit(ctx);
    master = makeMaster(ctx);
    effects = ctx.createDynamicsCompressor();
    const g = ctx.createGain();
    g.gain.value = 0.35; // oyundaki efekt düzeyi
    effects.connect(g).connect(ctx.destination);
    setVolume();
  }
  if (ctx.state === 'suspended') ctx.resume();
}
const setVolume = () => { if (master) master.gain.gain.setTargetAtTime((document.querySelector('#volume input').value / 70) ** 2 * 0.8, ctx.currentTime, 0.03); };

function stop() {
  if (!now) return;
  const { out } = now.piece.desk;
  out.gain.setTargetAtTime(0, ctx.currentTime, 0.09);
  setTimeout(() => out.disconnect(), 700);
  now = null;
  simulate(false);
  paint();
}

function start(name) {
  open();
  stop();
  const piece = PIECES[name](kit, master.input);
  Object.assign(piece.p, state[name]);
  piece.warm();
  now = { name, piece, next: ctx.currentTime + 0.12 };
  for (const s of piece.desk.list.values()) if (muted.has(`${name}/${s.name}`)) s.mute(true);
  pump();
  paint();
}

// Notalar az önceden sıraya konur; sekme arkadayken tarayıcı saati yavaşlattığı için daha önceden
function pump() {
  if (!now) return;
  if (now.next < ctx.currentTime) now.next = ctx.currentTime + 0.05; // bilgisayar uyudu
  while (now.next < ctx.currentTime + (document.hidden ? 1.8 : 0.16)) now.next += now.piece.step(now.next);
}
setInterval(pump, 40);

// --- düğmeler ----------------------------------------------------------------------

function set(name, key, value) {
  state[name][key] = value;
  if (now?.name === name) now.piece.p[key] = value;
  paint();
}

for (const s of document.querySelectorAll('section')) {
  s.querySelector('.play').onclick = () => (now?.name === s.id ? stop() : start(s.id));
  for (const group of s.querySelectorAll('[data-param]')) group.onclick = (e) => { if (e.target.value) { set(s.id, group.dataset.param, e.target.value); if (now?.name !== s.id) start(s.id); } };
}
document.querySelector('#volume input').oninput = setVolume;
$('heat').oninput = () => { simulate(false); set('sumo', 'heat', $('heat').value / 100); };
$('laws').oninput = () => { simulate(false); set('sumo', 'laws', Number($('laws').value)); };
$('close').oninput = () => set('pvp', 'close', $('close').value / 100);

// Maç gibi: çarpışmalar ve yasalar oyunda ölçülen sıklıkta gelir
let match = null;
function simulate(on) {
  if (!on && !match) return;
  match = on ? { round: 0, left: 19 } : null;
  if (on) { if (now?.name !== 'sumo') start('sumo'); match = { left: 19 }; set('sumo', 'heat', 0.1); set('sumo', 'laws', 0); }
  $('match').setAttribute('aria-pressed', String(!!match));
  $('match').textContent = match ? 'Maçı durdur' : 'Maç gibi oynat';
}
$('match').onclick = () => simulate(!match);
function play(dt) {
  let { heat, laws } = state.sumo;
  heat *= Math.exp(-dt / 7);
  if (Math.random() < dt * 3.6) { const p = Math.min(1.3, (200 + Math.random() ** 1.3 * 1500) / 1100); heat = Math.min(1, heat + p * 0.05); effect.hit(p); }
  if ((match.left -= dt) < 0) { match.left = 19; heat *= 0.4; laws = Math.min(9, laws + 1); }
  state.sumo.heat = heat;
  if (now) now.piece.p.heat = heat;
  if (laws !== state.sumo.laws) set('sumo', 'laws', laws);
  dials();
}

// Oyundaki efektlerin aynısı (public/sound.js); müziğin onları örtüp örtmediği duyulsun diye
function tone(type, from, to, dur, vol, out = effects) {
  const t = ctx.currentTime, o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(from, t); o.frequency.exponentialRampToValueAtTime(to, t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g).connect(out); o.start(t); o.stop(t + dur);
}
function noise(dur, freq, vol, out = effects) {
  const b = ctx.createBuffer(1, ctx.sampleRate * dur, ctx.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 2;
  const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  s.buffer = b; f.frequency.value = freq; g.gain.value = vol;
  s.connect(f).connect(g).connect(out); s.start();
}
const effect = {
  hit: (p) => { tone('sine', 190, 60, 0.13, 0.3 + p * 0.6); noise(0.05, 900, 0.3 * p); },
  shot: (vol, pan) => { const g = ctx.createGain(), side = ctx.createStereoPanner(); g.gain.value = vol; side.pan.value = pan; g.connect(side).connect(effects); master.duck(); noise(0.11, 2000, 0.5, g); tone('triangle', 190, 50, 0.09, 0.4, g); },
};
// Önce kendi silahın, sonra uzaktan ve yandan gelenler
$('shot').onclick = () => { open(); [[0, 1, 0], [140, 1, 0], [1100, 0.35, -0.8], [1240, 0.35, -0.8], [2300, 0.14, 0.8], [2440, 0.14, 0.8]].forEach(([ms, vol, pan]) => setTimeout(() => effect.shot(vol, pan), ms)); };

// --- görünüm -----------------------------------------------------------------------

function dials() {
  const { heat, laws } = state.sumo;
  $('heat').value = Math.round(heat * 100); $('laws').value = laws;
  $('heatText').textContent = heat > 0.85 ? 'çılgınca' : heat > 0.55 ? 'coşkulu' : heat > 0.25 ? 'ısınıyor' : 'sakin';
  $('lawsText').textContent = laws ? `${laws}, son katılan: ${LAW_BAND[laws - 1]}` : 'yasa yok';
  $('closeText').textContent = `%${Math.round(state.pvp.close * 100)}`;
}

const shown = {}; // her bölümün masası; çalmıyorken adları göstermek için
function paint() {
  dials();
  for (const s of document.querySelectorAll('section')) {
    const on = now?.name === s.id;
    s.querySelector('.play').textContent = on ? 'Durdur' : 'Çal';
    for (const group of s.querySelectorAll('[data-param]')) for (const b of group.children) b.setAttribute('aria-pressed', String(state[s.id][group.dataset.param] === b.value));
    const names = on ? now.piece.strips().map((x) => x.name) : [], key = names.join();
    const list = s.querySelector('.band ul');
    s.querySelector('.band').style.visibility = on ? '' : 'hidden';
    if (shown[s.id] === key) continue;
    shown[s.id] = key;
    list.replaceChildren(...names.map((name) => {
      const li = document.createElement('li'), b = document.createElement('button'), id = `${s.id}/${name}`;
      b.textContent = name; b.dataset.name = name;
      b.setAttribute('aria-pressed', String(muted.has(id)));
      b.onclick = () => { const off = !muted.has(id); muted[off ? 'add' : 'delete'](id); b.setAttribute('aria-pressed', String(off)); now?.piece.desk.list.get(name).mute(off); };
      li.append(b);
      return li;
    }));
  }
  $('closeDial').toggleAttribute('data-off', state.pvp.state !== 'ink');
  $('close').disabled = state.pvp.state !== 'ink';
}

const words = [...$('words').children], off = new Map();
let last = 0;
function frame(ms) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.1, (ms - last) / 1000);
  last = ms;
  if (match) play(dt);
  const t = ctx ? ctx.currentTime - (ctx.outputLatency || 0) : 0;
  if (now) {
    const { p, desk } = now.piece;
    for (const b of document.querySelectorAll(`#${now.name} .band button`)) {
      const s = desk.list.get(b.dataset.name);
      let beat = false;
      while (s.marks.length && s.marks[0] <= t) beat = s.marks.shift() > t - 0.15 || beat;
      if (beat && s.on) { b.classList.add('beat'); off.set(b, t + 0.07); }
    }
    for (const s of desk.list.values()) if (s.marks.length > 600) s.marks.splice(0, 300);
    while (p.words.length && p.words[0].t <= t) {
      const w = p.words.shift(), el = words[w.k];
      if (el && w.t > t - 0.2) { el.style.setProperty('--up', (w.m - 58) * 2.1); el.classList.add('now'); off.set(el, t + 0.13); }
    }
  }
  for (const [el, until] of off) if (t > until || !now) { el.classList.remove('beat', 'now'); off.delete(el); }
}
requestAnimationFrame(frame);
paint();
