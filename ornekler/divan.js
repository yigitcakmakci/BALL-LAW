// DİVAN denemesi: kapalı zarfla verilen emirler, tutulan ve tutulmayan sözler. Botlarla, sunucusuz oynanır.
// Kuralları, botları, masası ve sesleri oyununkidir (public/divan).
import { CUES } from '../public/cues.js';
import { Council, EVERY } from '../public/divan/council.js';
import { createDesk } from '../public/divan/desk.js';
import { COUNCIL_NOISES } from '../public/divan/noises.js';
import { DIVAN_MAPS, DIVAN_WHAT, DIVAN_WHO, NOTES, SEASONS } from '../public/divan/rules.js';
import { Vizier } from '../public/divan/viziers.js';
import { h } from '../public/dom.js';
import '../public/ferman/noise.js';
import { COLORS } from '../public/shared.js';
import { addClips, isMuted, play, prepareNext, setMuted, unlock, warmClips } from '../public/sound.js';
import { follow, isMusicOff, setMusicOff } from '../public/soundtrack.js';

const { min, floor, random } = Math, $ = (id) => document.getElementById(id), store = (k, v) => (v === undefined ? localStorage.getItem(`divan-${k}`) : localStorage.setItem(`divan-${k}`, v));
addClips(COUNCIL_NOISES); addClips(CUES, { lazy: true });
const NAMES = ['Sen', 'Cemal', 'Nuri', 'Rıza', 'Şükran', 'Hale', 'Perihan', 'Kadir'], REST = 1100;
const pick = { size: Number(store('kisi') ?? 6), map: store('harita') ?? 'ova', laws: store('yasa') !== 'yok' };
let council = null, crew = [], rules = [], phase = 'home', until = 0, acc = 0, last = 0, stamp = -1, paused = false;

const desk = createDesk($('divan'), {
  send(m) {
    if (m.k === 'emir') council.write(0, m.list);
    if (m.k === 'muhur') council.seal(0, m.on);
    if (m.k === 'mektup') council.send(0, m);
    push();
  },
  noise: (name, v) => play(name, ...(v === undefined ? [] : [v])), live: () => phase === 'playing' && !paused, pad: () => ({ l: 12, r: 292, t: 30, b: 96 }),
  law(id) { const li = $('yasalar').querySelector(`[data-id="${id}"]`); li?.classList.add('isledi'); setTimeout(() => li?.classList.remove('isledi'), 1100); },
});
function push() { if (council && council.stamp !== stamp) { stamp = council.stamp; desk.sync(council.view(phase === 'home' ? -1 : 0), crew); } }

function start(show = false) {
  crew = NAMES.slice(0, pick.size).map((name, i) => ({ id: i + 1, name, bot: i > 0, color: i, hex: COLORS[i].hex })); rules = []; council = new Council({ crew, kind: pick.map });
  const viziers = crew.map((_, i) => (i || show ? new Vizier(council, i) : null)); council.think = (dt) => viziers.forEach((v) => v?.think(dt));
  desk.reset(); stamp = -1; if (show) council.begin(rules, 1); else season();
}
// Girişte arkada botlar kendi aralarında oynar
function lobby() { phase = 'home'; start(true); card(home()); }
function season() { phase = 'playing'; council.begin(rules, council.season === SEASONS - 1 ? 2 : 1); drawLaws(); card(null); push(); play('mehter'); }
function drawLaws() { $('yasalar').replaceChildren(...rules.map((r) => h('li', { 'data-id': r.id, style: { '--c': COLORS[r.by].hex } }, `${DIVAN_WHO[r.who].text} ${DIVAN_WHAT[r.what].text}.`, h('small', {}, `Yazan: ${NAMES[r.by]}`)))); }

// --- kartlar ---
function card(el) { document.body.classList.toggle('ev', phase === 'home'); $('kart').hidden = !el; $('kart').replaceChildren(...(el ? [el] : [])); $('menu').hidden = phase === 'home'; }
const choice = (name, key, list) => [h('span', {}, name), h('div', { role: 'group', 'aria-label': name }, list.map(([v, text]) => h('button', { type: 'button', 'aria-pressed': String(pick[key] === v), onclick: () => { pick[key] = v; store({ size: 'kisi', map: 'harita', laws: 'yasa' }[key], v === false ? 'yok' : v); card(home()); } }, text)))];
const RULES = [
  'Herkes bir kale ve bir köyle başlar. Her divanda en çok üç emir verirsin, bütün zarflar aynı anda açılır.',
  'Kalabalık olan alır. Birlikte saldıranların askeri toplanır, toprağı en çok asker yollayan tutar.',
  'Bir paşaya tıkla, mektup yaz. Mektubu kimin kime yazdığını herkes görür, içini yalnız ikiniz bilirsiniz.',
  'Tutulan söz iki tarafa da 1 altın getirir. Söz verdiğine saldırırsan gafil avlarsın ama herkes öğrenir.',
  'Kale alınmaz, yağmalanır. Suru 3 asker sayılır.', 'Her toprak 1, Payitaht 3 altın getirir. Beş mevsimin sonunda altını en çok olan kazanır.',
];
const home = () => h('section', { class: 'form' }, h('h1', {}, 'Divan'), h('p', { class: 'ozet' }, 'Bir masa, bir harita, kapalı zarflar. Kimseye güvenme, ama herkes sana güvensin.'), h('ul', { class: 'kural' }, RULES.map((t) => h('li', {}, t))),
  h('div', { class: 'sec' }, ...choice('Paşa', 'size', [4, 5, 6, 7, 8].map((n) => [n, String(n)])), ...choice('Harita', 'map', Object.entries(DIVAN_MAPS)), ...choice('Yasa', 'laws', [[true, 'Her mevsim bir yasa'], [false, 'Yasasız']])), h('p', { class: 'note' }, NOTES[pick.map]),
  h('button', { type: 'button', class: 'primary', onclick: () => { unlock(); start(); } }, 'Masaya otur'));
function ledger(done) {
  const rank = council.standing(), all = [...rank].sort((a, b) => b.gold - a.gold), list = done ? all : rank, g = (p) => council.pashas[p].gain, writer = rank.at(-1).p;
  return h('section', { class: 'form' }, h('h2', {}, done ? `Kazanan: ${NAMES[all[0].p]}` : `${council.season}. mevsim bitti`),
    h('ol', {}, h('li', { class: 'bas' }, h('span'), h('span', {}, 'Paşa'), h('u', {}, 'Toprak'), h('u', {}, 'Söz'), h('u', {}, 'Yağma'), h('u', {}, 'Yasa'), h('b', {}, 'Altın')),
      list.map(({ p }) => h('li', { class: p === 0 ? 'ben' : '' }, h('i', { class: 'dot', style: { '--c': COLORS[p].hex } }), h('span', {}, NAMES[p]), h('u', {}, `+${g(p).land}`), h('u', {}, `+${g(p).oath}`), h('u', {}, `${g(p).loot > 0 ? '+' : ''}${g(p).loot}`), h('u', {}, `${g(p).law > 0 ? '+' : ''}${g(p).law}`), h('b', {}, String(council.pashas[p].gold))))),
    !done && pick.laws && h('p', { class: 'note' }, `En az kazanan yasa yazar: ${NAMES[writer]}. Bu denemede yasa kurayla seçilir.`),
    h('button', { type: 'button', class: 'primary', onclick: () => { if (done) return lobby(); if (pick.laws) { const any = (o) => { const k = Object.keys(o); return k[floor(random() * k.length)]; }; rules.push({ id: rules.length + 1, by: writer, who: any(DIVAN_WHO), what: any(DIVAN_WHAT) }); } season(); } }, done ? 'Baştan başla' : 'Sonraki mevsim'));
}
const menu = () => h('section', { class: 'form' }, h('h2', {}, 'Ayarlar'), h('div', { class: 'sec' }, h('span', {}, 'Ses'), h('div', {}, h('button', { type: 'button', 'aria-pressed': String(!isMuted()), onclick: () => { setMuted(!isMuted()); card(menu()); } }, 'Efektler'), h('button', { type: 'button', 'aria-pressed': String(!isMusicOff()), onclick: () => { setMusicOff(!isMusicOff()); card(menu()); } }, 'Müzik'))),
  h('button', { type: 'button', class: 'primary', onclick: toggle }, 'Devam et'), h('button', { type: 'button', onclick: () => { paused = false; lobby(); } }, 'Baştan başla'));
function toggle() { if (phase !== 'playing') return; paused = !paused; card(paused ? menu() : null); last = performance.now(); if (!paused) { stamp = -1; push(); } }
$('menu').onclick = toggle; addEventListener('pointerdown', unlock);
addEventListener('keydown', (e) => { unlock(); if (e.code === 'Escape' && !e.defaultPrevented && !desk.busy()) toggle(); });

function frame(now) {
  requestAnimationFrame(frame); const dt = min(0.1, (now - last) / 1000 || 0); last = now; warmClips(); prepareNext('divan');
  if (phase === 'home') follow('menu', {}, {}); else follow('ferman', { state: council.phase === 'emir' ? 'plan' : 'war', heat: council.phase === 'emir' ? 0.2 : 0.6, close: council.season / SEASONS * 0.5 }, { hush: paused });
  if (phase === 'home' && council.over) { if (council.season >= SEASONS) start(true); else council.begin(rules, 1); }
  if (!paused && (phase === 'playing' || phase === 'home')) { acc = min(acc + dt, 0.3); while (acc >= EVERY) { acc -= EVERY; council.step(); } push(); if (council.over && phase === 'playing') { phase = 'over'; until = now + REST; } }
  if (phase === 'over' && now > until) { phase = 'rest'; const done = council.season >= SEASONS; if (done) play('win'); card(ledger(done)); }
  if (!paused) desk.draw(now, dt);
}
lobby(); requestAnimationFrame(frame);
window.deneme = { desk, get council() { return council; }, get phase() { return phase; } }; // denemek ve ölçmek için
