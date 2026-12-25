// Bekleme Salonu örneği: arkadaşların yerinde botlar gezer. Oyuna bağlı değildir, odası ve linki temsilîdir.
import { COLORS } from '../../public/shared.js';
import { h } from '../../public/dom.js';
import { setupInput } from '../../public/input.js';
import { addClips, isMuted, playAt, prepareNext, setMuted, unlock, warmClips } from '../../public/sound.js';
import { CUES } from '../../public/cues.js';
import { follow, setMusicOff } from '../../public/soundtrack.js';
import { poster, token } from '../../public/art/lobby.js';
import { Hall } from './hall.js';
import { MATS } from './plan.js';
import { View } from './view.js';

const $ = (id) => document.getElementById(id), ME = 1, STEP = 1 / 60;
const NAMES = { klasik: 'SUMO', pvp: 'PvP Arena', ferman: 'FERMAN' }, TEAM = ['İktidar', 'Muhalefet'];
const BOTS = ['Bot Nuri', 'Bot Şükran', 'Bot Cemal', 'Bot Perihan', 'Bot Rıza', 'Bot Müjgan', 'Bot Hilmi'];
const HINTS = {
  tea: 'Çayını al, 9 saniyede içersen hızlanırsın. Sert çarpan döker', range: 'Boşluk: damga fırlat. Evrakın altına yürüyerek nişan al', desk: 'Numaran varsa ve gişe yanıyorsa burada dur',
  rug: 'Bu takıma geçtin', mat: 'Bu moda oy verdin', tin: 'Istampaya bastın',
};

const hall = new Hall({ players: [{ id: ME, name: 'Sen', color: 0, team: 0 }, ...BOTS.slice(0, 4).map((name, i) => ({ id: i + 2, name, color: [1, 3, 8, 5][i], team: (i + 1) % 2, bot: true }))] });
const view = new View($('salon'));
let next = 20, told = 0, hint = '', learned = 0;
const me = () => hall.byId.get(ME);

// --- ses: olayın yeri ve uzaklığı duyulur ---------------------------------------------

addClips(CUES, { lazy: true });
setInterval(prepareNext, 120);
const SOUND = {
  d: ['dash', 0.4], h: ['hit', 0.8], out: ['fall', 0.6], tea: ['over-flash', 0.7], drank: ['copied', 0.6], spill: ['smoke', 0.5], slip: ['over-card', 0.9], call: ['ready', 1], reply: ['denied', 0.5], served: ['stamp', 0.9],
  kick: ['over-map', 0.8], goal: ['applause', 0.7], throw: ['dash', 0.25], stamp: ['stamp', 0.45], score: ['copied', 0.8], color: ['pick', 0.8], deny: ['denied', 0.5], team: ['vote', 0.8], vote: ['vote', 0.7],
  bump: ['over-ferman', 0.5], say: ['chat', 0.5], launch: ['curtain-down', 1], fall: ['over-ball', 1], launched: ['iris', 1],
};
const FAIR = new Set(['call', 'goal', 'launch', 'launched', 'served', 'fall']); // herkes aynı duyar
function hear(e) {
  const s = SOUND[e[0]], p = hall.byId.get(e[0] === 'served' || typeof e[1] === 'number' ? e[1] : null), at = ['h', 'spill', 'kick', 'stamp', 'bump'].includes(e[0]) ? { x: e[1], y: e[2] } : p;
  if (!s || (e[0] === 'deny' && e[1] !== ME)) return;
  const d = at && me() ? Math.hypot(at.x - me().x, at.y - me().y) : 0, mine = FAIR.has(e[0]) || p?.id === ME;
  playAt(s[0], { vol: s[1] * (mine ? 1 : Math.max(0.06, 1 - d / 900) * 0.8), pan: at ? Math.max(-0.7, Math.min(0.7, (at.x - (me()?.x ?? 1000)) / 1100)) : 0, dip: 1 }, e[0] === 'h' ? Math.min(1, e[3] / 1400) : undefined);
}

// --- üst çubuk ve yan panel ------------------------------------------------------------

const votes = (mode) => hall.players.filter((p) => p.vote === mode).length;
const chosen = () => MATS.map((m) => m.mode).sort((a, b) => votes(b) - votes(a))[0];
function start() { if (hall.launching) return; panel(false); hall.launch(chosen()); }
function panel(open = $('panel').hidden) { $('panel').hidden = !open; $('open').setAttribute('aria-expanded', String(open)); if (open) fill(); }

function addBot() {
  const name = BOTS.find((n) => !hall.players.some((p) => p.name === n));
  if (!name || hall.players.length >= 8) return;
  hall.add({ id: next++, name, color: COLORS.findIndex((_, i) => !hall.players.some((p) => p.color === i)), team: hall.players.filter((p) => p.team).length < hall.players.length / 2 ? 1 : 0, bot: true });
  fill();
}
function dropBot() { const bot = hall.players.findLast((p) => p.bot); if (bot) hall.remove(bot.id); fill(); }

function fill() {
  const lead = chosen(), any = votes(lead) > 0;
  $('start').textContent = any ? `${NAMES[lead]} başlat` : 'Maçı başlat';
  if ($('panel').hidden) return;
  const at = document.activeElement?.dataset?.key;
  $('panel').replaceChildren(
    h('h2', {}, 'Ne oynayalım?'),
    h('div', { class: 'plays' }, MATS.map(({ mode }) => h('button', { type: 'button', class: 'play', key: mode, 'aria-pressed': String(me().vote === mode), onclick: () => { me().vote = mode; hall.events.push(['vote', ME, mode]); fill(); } }, poster(mode), h('span', {}, h('b', {}, NAMES[mode]), votes(mode) ? `${votes(mode)} oy` : 'oy yok')))),
    h('h2', {}, `${hall.players.length} / 8 kişi`),
    h('ul', { class: 'crew' }, hall.players.map((p) => h('li', {}, token(COLORS[p.color].hex, { bot: p.bot }), h('b', {}, p.name), h('small', {}, `${p.points} puan`),
      h('button', { type: 'button', key: `t${p.id}`, class: `team t${p.team}`, title: 'Karşı takıma geçir', onclick: () => { p.team = 1 - p.team; hall.events.push(['team', p.id, p.team]); fill(); } }, TEAM[p.team])))),
    h('div', { class: 'row' }, h('button', { type: 'button', key: 'bot+', disabled: hall.players.length >= 8, onclick: addBot }, 'Bot ekle'), h('button', { type: 'button', key: 'bot-', disabled: !hall.players.some((p) => p.bot), onclick: dropBot }, 'Bot çıkar')));
  if (at) $('panel').querySelector(`[data-key="${at}"]`)?.focus();
}

$('open').onclick = () => panel();
$('start').onclick = start;
$('copy').onclick = () => tell('Örnekte link yok, oyuna bağlanınca burada olacak');
$('mute').onclick = () => { setMuted(!isMuted()); setMusicOff(isMuted()); $('mute').textContent = isMuted() ? 'Ses kapalı' : 'Ses açık'; };
$('back').onclick = () => { $('gone').hidden = true; hall.reopen(); view.falling = []; };
$('mute').textContent = isMuted() ? 'Ses kapalı' : 'Ses açık';

// --- sohbet: yazdığın, topunun üstünde balon olur --------------------------------------

const line = $('line');
function talk(open) { $('talk').hidden = !open; if (open) line.focus(); else { line.value = ''; line.blur(); } }
$('talk').onsubmit = (e) => { e.preventDefault(); const text = line.value.trim(); if (text) { hall.say(ME, text); setTimeout(answer, 1300 + Math.random() * 1200); } talk(false); };
line.onblur = () => talk(false);
function answer() { const bots = hall.alive().filter((p) => p.bot); if (bots.length) hall.say(bots[Math.floor(Math.random() * bots.length)].id, ['Aynen', 'Dilekçeyle yaz', 'Minderde konuşalım', 'Çayım bitsin geliyorum', 'Olur mu öyle şey'][Math.floor(Math.random() * 5)]); }

// --- klavye, ipucu ---------------------------------------------------------------------

const busy = () => hall.launching || !$('gone').hidden || !$('talk').hidden;
setupInput({ onMove: (x, y) => { hall.setInput(ME, x, y); if (x || y) learned |= 1; }, onDash: () => { hall.pressDash(ME); learned |= 2; }, enabled: () => !busy() });
addEventListener('keydown', (e) => {
  unlock();
  if (e.target === line) { if (e.key === 'Escape') talk(false); return; }
  if (e.key === 'Tab' && $('gone').hidden && ($('panel').hidden || !e.target.closest('#panel'))) { e.preventDefault(); panel(); }
  if (e.key === 'Escape') panel(false);
  if (e.key === 'Enter' && !busy() && !e.target.closest('button')) { e.preventDefault(); talk(true); }
});
addEventListener('pointerdown', unlock);
document.querySelector('header').addEventListener('click', () => document.activeElement.blur()); // boşluk tuşu düğmeye değil topa gitsin

function tell(text, ms = 3200) { hint = text; told = performance.now() + ms; }
function advise(now) {
  const p = me(), c = hall.call;
  let text = hall.launching?.done ? '' : hall.launching ? 'Kapak açıldı, herkes içeri düşüyor' : now < told ? hint : '';
  if (!text && learned < 3) text = matchMedia('(pointer: coarse)').matches ? 'Sol altı sürükle: yürü. Sağ alttaki tuş: atıl' : 'WASD: yürü. Boşluk: atıl. Enter: yaz. Tab: panel';
  if (!text && c && p?.slip) text = `Gişe ${c.desk + 1} çağırıyor, ilk varan kazanır`;
  if (!text && c && p && !p.slip) text = `Gişe ${c.desk + 1} çağırıyor ama numaran yok. Kırmızı makineden al`;
  if (!text && p?.on) text = HINTS[p.on.replace(/\d+$/, '')] ?? '';
  if (!text && p?.inRing) text = 'Minderden düşüren ağa olur, taç takar';
  if ($('hint').textContent !== text) $('hint').textContent = text;
}

// --- döngü -------------------------------------------------------------------------------

let last = performance.now(), debt = 0, drawn = '';
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  for (debt += dt; debt >= STEP; debt -= STEP) hall.step();
  for (const e of hall.events) {
    view.event(e, hall, ME);
    hear(e);
    if (e[0] === 'launched') { $('gone').querySelector('b').textContent = NAMES[e[1]]; $('gone').dataset.mode = e[1]; $('gone').hidden = false; $('back').focus(); }
  }
  hall.events.length = 0;
  view.draw(dt, now, hall, ME);
  advise(now);
  const key = hall.players.map((p) => `${p.id}${p.team}${p.color}${p.vote}${p.points}`).join();
  if (key !== drawn) { drawn = key; fill(); }
  follow('menu');
  warmClips();
}
window.salon = { hall, view }; // denemek için
requestAnimationFrame(frame);
