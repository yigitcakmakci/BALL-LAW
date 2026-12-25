// Dinleme sayfası: parçayı çalar, düğmeleri bağlar, çalan çalgıyı ve heceyi ışıklandırır.
// Oyunun kendi müzik kodunu kullanır; burada duyulan her değişiklik oyunda da geçerlidir.
import { context, onLoud, play as effect, playAt, unlock } from '../public/sound.js';
import { makeKit, makeMaster } from '../public/instruments.js';
import * as mahalle from '../public/music.js';
import * as voltaj from '../public/voltaj.js';

const $ = (id) => document.getElementById(id);
const state = { menu: {}, sumo: { heat: 0.2, laws: 0 }, pvp: { state: 'buy', close: 0.5 } };
const SETS = { mahalle, voltaj }, volumes = [...document.querySelectorAll('.volume input')], toggle = document.querySelector('.switch');
const muted = new Set();
let pick = 'voltaj', silent = false; // silent: menü panelinden kapatıldı
let ctx = null, kit = null, master = null, now = null; // now: { name, piece, next }

async function open() {
  unlock();
  while (!context()) await new Promise((r) => setTimeout(r, 20));
  if (ctx) return;
  ctx = context();
  kit = makeKit(ctx, { watch: true });
  master = makeMaster(ctx);
  onLoud(master.duck);
  setVolume();
}
const setVolume = () => { if (master) master.gain.gain.setTargetAtTime((volumes[0].value / 70) ** 2 * 0.8, ctx.currentTime, 0.03); };

function stop() {
  if (!now) return;
  const { out } = now.piece.desk;
  out.gain.setTargetAtTime(0, ctx.currentTime, 0.09);
  setTimeout(() => out.disconnect(), 700);
  now = null;
  simulate(false);
  paint();
}

async function start(name) {
  await open();
  stop();
  silent = false;
  const { NEEDS, PIECES } = SETS[pick];
  for (const job of kit.jobs(NEEDS[name])) job();
  const piece = PIECES[name](kit, master.input);
  Object.assign(piece.p, state[name], { words: [] });
  now = { name, piece, next: ctx.currentTime + 0.12 };
  for (const s of piece.desk.list.values()) if (muted.has(`${pick}/${name}/${s.name}`)) s.mute(true);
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
for (const v of volumes) v.oninput = () => { for (const x of volumes) x.value = v.value; setVolume(); };
toggle.onclick = () => { silent = !silent; if (silent) { stop(); paint(); } else start('menu'); };
// Set değişince çalan bölüm yeni setle baştan başlar, heyecan ve yasalar aynı kalır
for (const group of document.querySelectorAll('.sets')) group.onclick = async (e) => {
  if (!e.target.value || e.target.value === pick) return;
  pick = e.target.value;
  const name = now?.name, playing = match;
  if (!name) return paint();
  match = null; // yarıda kalan maç yeni sette sürsün
  await start(name);
  match = playing;
  paint();
};
// Elle ayar yapılınca maç denemesi durur
for (const [key, by] of [['heat', 100], ['laws', 1]]) $(key).oninput = (e) => { const v = e.target.value / by; simulate(false); set('sumo', key, v); };
$('close').oninput = () => set('pvp', 'close', $('close').value / 100);

// Maç gibi: çarpışmalar ve yasalar oyunda ölçülen sıklıkta gelir
let match = null;
async function simulate(on) {
  if (!on && !match) return;
  if (on && now?.name !== 'sumo') await start('sumo');
  match = on ? { left: 19 } : null;
  if (on) { set('sumo', 'heat', 0.1); set('sumo', 'laws', 0); }
  paint();
}
$('match').onclick = () => simulate(!match);
function advance(dt) {
  let { heat, laws } = state.sumo;
  heat *= Math.exp(-dt / 7);
  if (Math.random() < dt * 3.6) { const p = Math.min(1.3, (200 + Math.random() ** 1.3 * 1500) / 1100); heat = Math.min(1, heat + p * 0.05); effect('hit', Math.min(1, p)); }
  if ((match.left -= dt) < 0) { match.left = 19; heat *= 0.4; laws = Math.min(9, laws + 1); }
  state.sumo.heat = heat;
  if (now) now.piece.p.heat = heat;
  if (laws !== state.sumo.laws) set('sumo', 'laws', laws);
  dials();
}

// Önce kendi silahın, sonra uzaktan ve yandan gelenler
$('shot').onclick = async () => { await open(); [[0, 1, 0], [140, 1, 0], [1100, 0.35, -0.8], [1240, 0.35, -0.8], [2300, 0.14, 0.8], [2440, 0.14, 0.8]].forEach(([ms, vol, pan]) => setTimeout(() => playAt('shot', { vol, pan }, 'rifle'), ms)); };

// --- görünüm -----------------------------------------------------------------------

function dials() {
  const { heat, laws } = state.sumo;
  $('heat').value = Math.round(heat * 100); $('laws').value = laws;
  $('heatText').textContent = heat > 0.85 ? 'çılgınca' : heat > 0.55 ? 'coşkulu' : heat > 0.25 ? 'ısınıyor' : 'sakin';
  $('lawsText').textContent = laws ? `${laws}, son katılan: ${SETS[pick].LAW_BAND[laws - 1]}` : 'yasa yok';
  $('closeText').textContent = `%${Math.round(state.pvp.close * 100)}`;
}

const shown = {}; // her bölümün masası; çalmıyorken adları göstermek için
function paint() {
  dials();
  document.body.dataset.set = pick;
  for (const b of document.querySelectorAll('.sets button')) b.setAttribute('aria-pressed', String(b.value === pick));
  toggle.setAttribute('aria-checked', String(!silent));
  document.querySelector('.panel').toggleAttribute('data-off', silent);
  $('match').setAttribute('aria-pressed', String(!!match));
  $('match').textContent = match ? 'Maçı durdur' : 'Maç gibi oynat';
  for (const s of document.querySelectorAll('section')) {
    const on = now?.name === s.id;
    s.querySelector('.play').textContent = on ? 'Durdur' : 'Çal';
    for (const group of s.querySelectorAll('[data-param]')) for (const b of group.children) b.setAttribute('aria-pressed', String(state[s.id][group.dataset.param] === b.value));
    const names = on ? now.piece.strips().map((x) => x.name) : [], key = on ? pick + names.join() : '';
    const list = s.querySelector('.band ul');
    s.querySelector('.band').style.visibility = on ? '' : 'hidden';
    if (shown[s.id] === key) continue;
    shown[s.id] = key;
    list.replaceChildren(...names.map((name) => {
      const li = document.createElement('li'), b = document.createElement('button'), id = `${pick}/${s.id}/${name}`;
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
  if (match) advance(dt);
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
