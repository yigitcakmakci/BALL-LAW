// Arayüz önerisi: aynı iskeletin üç derisi, resimli kartlar, ekranlar arası geçiş. Oyuna bağlı değildir.
import { Renderer } from '../../public/render.js';
import { Miniature } from '../../public/ferman/look-miniature.js';
import { sketch } from '../../public/ferman/scenery.js';
import { MAPS as LANDS } from '../../public/ferman/land.js';
import { TICK, War, dice } from '../../public/ferman/war.js';
import { rivalArmy } from '../../public/ferman/rival.js';
import { MAPS as HALLS, loadMap } from '../../public/maps.js';
import { MODES, ruleText } from '../../public/modes.js';
import { GEAR, GUNS, TEAMS } from '../../public/pvp.js';
import { COLORS } from '../../public/shared.js';
import { h } from '../../public/dom.js';
import { DECK, RINGS, poster, ring, scene, token, ware } from './art.js';

const $ = (id) => document.getElementById(id), root = document.documentElement, calm = matchMedia('(prefers-reduced-motion: reduce)');
const state = { mode: 'klasik', screen: 'lobi', cards: 'buyuk', color: 0, who: null, what: null, map: null, bag: new Set(['frag']) };
const laws = { klasik: [['edge', 'bomb'], ['hit', 'swap']], pvp: [['still', 'reveal'], ['hurt', 'hide']], ferman: [['seal', 'defect'], ['hill', 'grow']] };
const PEOPLE = [['Deniz', 0], ['Can', 1], ['Elif', 5], ['Bot Nuri', 2, true], ['Bot Şükran', 3, true], ['Bot Cemal', 4, true]];
const HINT = { klasik: 'Rakibini mühürden aşağı it', pvp: 'İki takım, silah ve para', ferman: 'Ordunu kur, emri ulakla yolla' };
const KEYS = {
  klasik: [[['W', 'A', 'S', 'D'], 'Hareket'], [['Boşluk'], 'Atıl'], [[], 'İlk düşen yasayı yazar']],
  pvp: [[['W', 'A', 'S', 'D'], 'Hareket'], [['Sol tuş'], 'Ateş'], [['R'], 'Şarjör'], [['3', '4', '5'], 'Bombalar'], [['Boşluk'], 'Atıl']],
  ferman: [[['Tıkla'], 'Asker kur'], [['Sürükle'], 'Yol çiz, emir ver'], [[], 'Mührü 35 saniye tutan kazanır']],
};
const ICONS = { link: 'M8 12l4-4M6.500 9.500L4 12a3 3 0 0 0 4 4l2.500-2.500M13.500 10.500L16 8a3 3 0 0 0-4-4L9.500 6.500', note: 'M7 15V4l9-2v11M7 15a2.500 2 0 1 1-5 0 2.500 2 0 0 1 5 0zM16 13a2.500 2 0 1 1-5 0 2.500 2 0 0 1 5 0z', door: 'M8 3H4v14h4M9 10h8M14 6.500l3.500 3.500-3.500 3.500', book: 'M10 5C8 3 5 3 3 3.500v12C5 15 8 15 10 17c2-2 5-2 7-1.500v-12C15 3 12 3 10 5zM10 5v12' };
const icon = (id) => { const t = document.createElement('template'); t.innerHTML = `<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${ICONS[id]}"/></svg>`; return t.content.firstChild; };
const button = (cls, onclick, props, ...kids) => h('button', { type: 'button', class: cls, onclick, ...props }, ...kids);
const act = (text, id, onclick) => button('act', onclick, {}, id && icon(id), text);

// --- arka plan: oyunun kendi çizimi ---------------------------------------------------------

const renderer = new Renderer($('arena'), $('stage'), { onEvent() {} });
const guests = PEOPLE.map(([name, color], id) => ({ id, name, color }));
let camp = null, last = performance.now();
function pitch() { // FERMAN'ın zemini uzun sürer, sayfa açılınca hazırlanır; geçişte bekletmez
  const land = LANDS.ada, view = Object.assign(new Miniature($('field')), { land, scars: [] }), rng = dice(7);
  view.resize(innerWidth, innerHeight, { l: 24, r: 24, t: 24, b: 70 });
  camp = { view, acc: 0, war: new War({ armies: [rivalArmy(rng, 0, { land }).army, rivalArmy(rng, 1, { land }).army], seed: 7, land }) };
}
function paint(now, dt) {
  if (state.mode !== 'ferman') return renderer.draw(now, dt, { room: null, meId: null, guests, dark: state.mode === 'pvp' });
  if (!camp) pitch();
  for (camp.acc = Math.min(0.1, camp.acc + dt); camp.acc >= TICK; camp.acc -= TICK) if (!camp.war.over) camp.war.step(TICK);
  camp.war.events.length = 0;
  camp.view.draw({ war: camp.war, now, dt, reveal: true });
}
function loop(now) { paint(now, Math.min(0.05, (now - last) / 1000)); last = now; requestAnimationFrame(loop); }
addEventListener('resize', () => { if (camp) pitch(); });

// --- geçişler -------------------------------------------------------------------------------

// Yeni ekran, tıklanan yerden açılan bir daireyle gelir. Yeni zemin hazır olmadan başlamaz, eski modun resmi görünmez
function change(set, e) {
  const go = () => { Object.assign(state, set); render(); paint(performance.now(), 0); }, r = e?.currentTarget?.getBoundingClientRect?.();
  root.style.setProperty('--x', `${r ? r.x + r.width / 2 : innerWidth / 2}px`); root.style.setProperty('--y', `${r ? r.y + r.height / 2 : innerHeight / 2}px`);
  if (document.startViewTransition && !calm.matches) document.startViewTransition(go); else go();
}
// Maç başlarken: modun renginde perde iner, tur adı görünür, arkada yeni ekran kurulur
async function curtain(title, note, set) {
  const c = $('curtain'), ms = calm.matches ? 1 : 320, all = 'inset(0)', ease = 'cubic-bezier(.6, 0, .2, 1)';
  c.dataset.mode = state.mode; c.children[0].textContent = title; c.children[1].textContent = note; c.style.visibility = 'visible';
  await c.animate({ clipPath: ['inset(0 0 100%)', all] }, { duration: ms, easing: ease, fill: 'forwards' }).finished;
  Object.assign(state, set); render();
  await new Promise((r) => setTimeout(r, 620));
  await c.animate({ clipPath: [all, 'inset(100% 0 0)'] }, { duration: ms, easing: ease, fill: 'forwards' }).finished;
  c.style.visibility = 'hidden';
}

// --- ekranlar -------------------------------------------------------------------------------

const seat = ([name, color, bot], i) => i === 0
  ? button('seat', (e) => openPaint(e.currentTarget), { 'aria-label': 'Rengini değiştir' }, token(COLORS[state.color].hex), h('span', {}, h('b', {}, name), h('small', {}, 'Rengini seç')))
  : h('div', { class: 'seat' }, token(COLORS[color].hex, { bot, look: [i % 2 ? -0.6 : 0.6, 0.2] }), h('span', {}, h('b', {}, name), h('small', {}, bot ? 'bot' : i === 1 ? '34 ms' : '51 ms')));
const free = () => h('div', { class: 'seat free' }, h('i'), 'Boş');
const seats = (list, size) => h('div', { class: 'seats' }, ...list.map((p) => seat(p, PEOPLE.indexOf(p))), ...Array.from({ length: Math.max(0, size - list.length) }, free));

function openPaint(at) {
  const box = $('paint'), r = at.getBoundingClientRect();
  box.replaceChildren(...COLORS.map((c, i) => button('', () => { state.color = i; box.hidePopover(); render(); }, { 'aria-label': c.name, title: c.name }, token(c.hex))));
  box.style.left = `${r.x}px`; box.style.top = `${r.bottom + 6}px`; box.showPopover();
}

function hall(id) { // PvP haritasının kuşbakışı
  const m = loadMap(id), c = Object.assign(document.createElement('canvas'), { width: 192, height: 108 }), x = c.getContext('2d'), k = Math.min(184 / m.w, 100 / m.h);
  x.fillStyle = '#0a0e14'; x.fillRect(0, 0, 192, 108); x.translate(96, 54); x.scale(k, k); x.fillStyle = '#262d39'; x.fillRect(-m.w / 2, -m.h / 2, m.w, m.h);
  for (const [s, color] of [[0, '#a98bf5'], [1, '#ff5a4d']]) { x.fillStyle = color; for (const p of m.spawns[s]) x.fillRect(p.x - 40, p.y - 40, 80, 80); }
  x.fillStyle = '#a88a63'; for (const b of m.blocks) x.fillRect(b.x, b.y, b.w, b.h);
  return c;
}
function maps() {
  const pick = (id, name, art) => button('chart-pick', () => { state.map = id; render(); }, { 'aria-pressed': String(state.map === id) }, art, name);
  if (state.mode === 'klasik') return [h('h3', {}, 'Arenalar turdan tura değişir'), h('div', { class: 'charts', style: { 'grid-template-columns': 'repeat(4, 1fr)' } }, ...Object.keys(RINGS).map((n) => h('div', { class: 'chart-pick' }, ring(n), n)))];
  if (state.mode === 'pvp') return [h('h3', {}, 'Harita'), h('div', { class: 'charts', style: { 'grid-template-columns': 'repeat(3, 1fr)' } }, ...Object.entries(HALLS).map(([id, name]) => pick(id, name, hall(id))))];
  return [h('h3', {}, 'Harita'), h('div', { class: 'charts', style: { 'grid-template-columns': 'repeat(4, 1fr)' } }, ...Object.values(LANDS).map((m) => pick(m.id, m.name, sketch(m))))];
}

function lobby() {
  const { mode } = state, team = mode !== 'klasik';
  return h('section', { class: 'file' },
    h('div', { class: 'top' }, h('h1', { class: 'code' }, h('small', {}, 'Oda'), 'ENKH'), act('Davet linkini kopyala', 'link'), h('i', { class: 'gap' }), act('Ses', 'note'), act('Bütün kurallar', 'book'), act('Çık', 'door')),
    h('div', { class: 'plays', role: 'group', 'aria-label': 'Oyun modu' }, Object.entries(MODES).map(([id, m]) => button('play', (e) => id !== mode && change({ mode: id, who: null, what: null, map: null }, e), { 'data-mode': id, 'aria-pressed': String(id === mode) }, poster(id), h('span', {}, h('b', {}, m.name), HINT[id])))),
    h('div', { class: 'half' },
      h('div', {}, team ? [0, 1].map((t) => h('div', { class: 'side' }, h('h3', {}, TEAMS[t]), seats(PEOPLE.filter((_, i) => i % 2 === t), 4))) : [h('h3', {}, '6 / 8 kişi'), seats(PEOPLE, 8)]),
      h('div', {}, maps())),
    h('ul', { class: 'keys' }, KEYS[mode].map(([keys, text]) => h('li', {}, keys.map((k) => h('kbd', {}, k)), text))),
    h('div', { class: 'foot' }, act('Bot ekle'), act('Bot çıkar'), team && act('Takımları karıştır'), button('main', () => curtain(mode === 'ferman' ? '1. savaş' : '1. tur', mode === 'ferman' ? 'Ada' : mode === 'pvp' ? 'Adliye' : 'Düz arena', { screen: mode === 'pvp' ? 'dukkan' : 'yasa' }), {}, 'Maçı başlat')));
}

const strip = (who, what) => h('div', { class: 'strip' }, who ? scene(state.mode, who) : h('i', {}, 'kim?'), what ? scene(state.mode, what) : h('i', {}, 'ne olur?'));
function write() {
  const { mode, who, what } = state, deck = MODES[mode];
  const card = (kind, id) => button(`card ${kind}`, () => { state[kind] = id; render(); }, { 'aria-pressed': String(state[kind] === id) }, scene(mode, id), h('span', {}, h('b', {}, deck[kind][id].text), h('small', {}, deck[kind][id].hint)));
  const stamp = button('main', () => seal(), { disabled: !who || !what }, 'Damgayı bas');
  return h('section', { class: 'file write' },
    h('header', {}, token(COLORS[state.color].hex, { look: [0, 1] }), h('div', {}, h('h2', {}, 'Yasayı sen yazıyorsun, Deniz'), h('p', {}, 'Bir "kim", bir "ne olur" seç. Yasa seni de bağlar.'))),
    h('div', {}, [['who', 'Kim?'], ['what', 'Ne olur?']].map(([kind, title]) => h('div', { class: 'row' }, h('h3', {}, title), h('div', { class: 'cards', role: 'group', 'aria-label': title }, DECK[mode][kind].map((id) => card(kind, id)))))),
    h('div', { class: 'draft' }, h('div', { class: 'slip' }, strip(who, what), h('p', { class: 'law' }, h('mark', {}, who ? deck.who[who].text : '...'), ' ', h('mark', {}, what ? deck.what[what].text : '...'))), stamp,
      h('h3', {}, 'Rüşvet teklifi'), h('div', { class: 'offer' }, token(COLORS[1].hex), h('span', {}, h('b', {}, 'Can: '), `"${deck.what[DECK[mode].what[1]].text}" olsun`), button('act', () => { state.what = DECK[mode].what[1]; render(); }, {}, mode === 'pvp' ? '1000₺ al' : mode === 'ferman' ? '100₺ al' : '2 puan al'))));
}
async function seal() { // damga iner, yasa uçup anayasadaki yerine konur
  const { mode, who, what } = state, slip = document.querySelector('.slip');
  document.querySelector('.write .main').disabled = true;
  slip.append(h('i', { class: 'stamp' }, 'Kabul edildi'));
  await new Promise((r) => setTimeout(r, calm.matches ? 300 : 700));
  const from = slip.getBoundingClientRect(), copy = slip.cloneNode(true);
  laws[mode] = [...laws[mode].slice(-3), [who, what]];
  Object.assign(state, { screen: 'anayasa', who: null, what: null }); render();
  const to = document.querySelector('.book li:last-child').getBoundingClientRect();
  Object.assign(copy.style, { position: 'fixed', zIndex: 7, left: `${from.x}px`, top: `${from.y}px`, width: `${from.width}px`, transformOrigin: '0 0' });
  document.body.append(copy);
  await copy.animate([{ transform: 'none' }, { transform: `translate(${to.x - from.x}px, ${to.y - from.y}px) scale(${to.width / from.width})`, opacity: 0.2 }], { duration: calm.matches ? 1 : 460, easing: 'cubic-bezier(.5, 0, .3, 1)' }).finished;
  copy.remove();
}

function book() {
  const { mode } = state, list = laws[mode];
  return h('div', {}, h('aside', { class: 'book' }, h('h2', {}, 'Anayasa'), h('ol', {}, list.map(([who, what], i) => h('li', { class: i === list.length - 1 ? 'fresh' : '' }, strip(who, what), h('div', {}, h('p', { class: 'law' }, ruleText({ who, what }, mode)), h('small', {}, `${['Can', 'Elif', 'Deniz'][Math.min(i, 2)]} Yasası`)))))),
    h('div', { class: 'note' }, h('h2', {}, 'Oyun sırasında'), h('p', {}, 'Yasalar sağ üstte resimleriyle durur. Oynarken okumadan, göz ucuyla tanırsın.')));
}

const power = (it) => [it.damage * it.pellets / 1.1, 7.5 / it.every, it.range / 17].map((v) => Math.round(Math.max(6, Math.min(100, v)))); // oyundaki gerçek değerlerden
function shop() {
  const cash = 3400 - [...state.bag].reduce((a, id) => a + (GUNS[id] ?? GEAR[id]).price, 0);
  const item = (id, it) => { const own = state.bag.has(id), dear = !own && it.price > cash; return button(`ware${dear ? ' dear' : ''}`, () => { if (own) state.bag.delete(id); else if (!dear) state.bag.add(id); render(); }, { 'aria-pressed': String(own) }, ware(id), h('b', {}, it.name, h('em', {}, own ? 'alındı' : `${it.price}₺`)),
    GUNS[id] ? h('div', { class: 'meters' }, ['Hasar', 'Hız', 'Menzil'].flatMap((n, i) => [n, h('i', { style: { '--v': power(it)[i] } })])) : h('small', {}, it.hint)); };
  return h('section', { class: 'file shop' }, h('header', {}, h('h2', {}, '1. tur, alışveriş'), h('strong', {}, `${cash}₺`)),
    h('div', { class: 'wares' }, Object.entries(GUNS).slice(1).map(([id, it]) => item(id, it)), Object.entries(GEAR).map(([id, it]) => item(id, it))),
    h('div', { class: 'foot' }, h('span', {}, 'Tabanca bedava ve hep yanında.'), button('main', () => curtain('Başla!', 'Adliye', { screen: 'yasa' }), {}, 'Hazırım')));
}

const SCREENS = { lobi: ['Lobi', lobby], yasa: ['Yasa yazma', write], anayasa: ['Oyun içi anayasa', book], dukkan: ['PvP dükkânı', shop] };
function render() {
  const focus = document.activeElement?.closest?.('#room button') && [...document.querySelectorAll('#room button')].indexOf(document.activeElement);
  if (state.screen === 'dukkan') state.mode = 'pvp';
  root.dataset.skin = state.mode; document.body.dataset.screen = state.screen; document.body.dataset.cards = state.cards;
  $('arena').hidden = state.mode === 'ferman'; $('field').hidden = state.mode !== 'ferman';
  $('room').replaceChildren(SCREENS[state.screen][1]());
  if (focus >= 0 && focus !== false) document.querySelectorAll('#room button')[focus]?.focus({ preventScroll: true });
  $('screens').replaceChildren(...Object.entries(SCREENS).map(([id, [name]]) => button('', () => change({ screen: id }), { 'aria-pressed': String(state.screen === id) }, name)));
  $('styles').replaceChildren('Kart resmi', ...[['buyuk', 'Büyük'], ['kucuk', 'Küçük']].map(([id, name]) => button('', () => change({ cards: id, screen: 'yasa' }), { 'aria-pressed': String(state.cards === id) }, name)));
}
render();
requestAnimationFrame(loop);
setTimeout(() => camp ?? pitch(), 600);
