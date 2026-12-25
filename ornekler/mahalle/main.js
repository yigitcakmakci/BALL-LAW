// Mahalle örneği: arkadaşların yerinde botlar gezer. Oyuna bağlı değildir, odası ve linki temsilîdir.
import { COLORS } from '../../public/shared.js';
import { MODES } from '../../public/modes.js';
import { h } from '../../public/dom.js';
import { setupInput } from '../../public/input.js';
import { addClips, isMuted, playAt, prepareNext, setMuted, setSoundLevel, soundLevel, unlock, warmClips } from '../../public/sound.js';
import { CUES } from '../../public/cues.js';
import { follow, isMusicOff, musicLevel, setMusicLevel, setMusicOff } from '../../public/soundtrack.js';
import { Hall, SONGS } from './hall.js';
import { FLOOR, HAN, MUHTAR, PAINTER, PITCH, TOOLS, below, inside, roomAt } from './plan.js';
import { View } from './view.js';
import { playHan, strike } from './band.js';
import { createDesk } from './desk.js';

const $ = (id) => document.getElementById(id), ME = 1, STEP = 1 / 60;
const BOTS = ['Bot Nuri', 'Bot Şükran', 'Bot Cemal', 'Bot Perihan', 'Bot Rıza', 'Bot Müjgan', 'Bot Hilmi'], WHO = ['Han takımı', 'Orta Çağ hanı'];

const hall = new Hall({ players: [{ id: ME, name: 'Sen', color: 0, team: 0 }, ...BOTS.map((name, i) => ({ id: i + 2, name, color: [1, 3, 8, 5, 2, 6, 10][i], team: (i + 1) % 2, bot: true }))] });
const view = new View($('town'));
let next = 20, told = 0, hint = '', learned = 0;
const me = () => hall.byId.get(ME);

// --- ses: olayın yeri ve uzaklığı duyulur ---------------------------------------------

addClips(CUES, { lazy: true });
setInterval(prepareNext, 120);
const SOUND = {
  d: ['dash', 0.4], h: ['hit', 0.8], tea: ['over-flash', 0.7], drank: ['copied', 0.6], spill: ['smoke', 0.5], kick: ['over-map', 0.8], goal: ['applause', 0.7], color: ['pick', 0.8], deny: ['denied', 0.5],
  bump: ['over-ferman', 0.5], say: ['chat', 0.5], quip: ['chat', 0.35], tool: ['over-card', 0.7], wish: ['copied', 0.9], link: ['vote', 0.6], sit: ['over-ferman', 0.5], push: ['over-map', 0.5], armready: ['ready', 0.8], armgo: ['ready', 1], armwin: ['applause', 0.8],
  pet: ['over-flash', 0.5], hiss: ['dash', 0.3], flap: ['smoke', 0.18], seal: ['stamp', 1], hidden: ['ready', 0.5], pass: ['over-ball', 0.9], launch: ['curtain-down', 0.8], horn: ['denied', 1], open: ['ready', 1], tick: ['over-card', 1], board: ['over-ball', 0.8], suck: ['iris', 1], leave: ['curtain-down', 0.9], launched: ['iris', 1],
};
const FAIR = new Set(['goal', 'launch', 'open', 'tick', 'suck', 'leave', 'launched', 'hidden']), PLACED = new Set(['h', 'spill', 'kick', 'bump', 'hiss', 'flap']); // FAIR: herkes aynı duyar
function hear(e) {
  const s = SOUND[e[0]], p = PLACED.has(e[0]) || typeof e[1] !== 'number' ? null : hall.byId.get(e[1]), at = PLACED.has(e[0]) ? { x: e[1], y: e[2] } : e[0] === 'quip' ? hall.clerks[e[1]] : p, m = me();
  if (!s || ((e[0] === 'deny' || e[0] === 'seal') && e[1] !== ME)) return;
  const d = at && m ? Math.hypot(at.x - m.x, at.y - m.y) : 0, mine = FAIR.has(e[0]) || p?.id === ME;
  playAt(s[0], { vol: s[1] * (mine ? 1 : Math.max(0, 1 - d / 850) * 0.8), pan: at && m ? Math.max(-0.7, Math.min(0.7, (at.x - m.x) / 1100)) : 0, dip: 1 }, e[0] === 'h' ? Math.min(1, e[3] / 1400) : undefined);
}
const setting = (id, value, on) => { const el = $(id); el[el.type === 'range' ? 'value' : 'checked'] = value; el.oninput = () => on(el.type === 'range' ? Number(el.value) : el.checked); };
setting('fx-on', !isMuted(), (v) => setMuted(!v)); setting('fx-level', soundLevel(), setSoundLevel); setting('music-on', !isMusicOff(), (v) => setMusicOff(!v)); setting('music-level', musicLevel(), setMusicLevel);

// --- Tab'daki lobi ----------------------------------------------------------------------

function addBot() {
  const name = BOTS.find((n) => !hall.players.some((p) => p.name === n));
  if (name && hall.players.length < 8) hall.add({ id: next++, name, color: COLORS.findIndex((_, i) => !hall.players.some((p) => p.color === i)), team: hall.players.filter((p) => p.team).length < hall.players.length / 2 ? 1 : 0, bot: true });
}
function dropBot() { const bot = hall.players.findLast((p) => p.bot); if (bot) hall.remove(bot.id); }
const desk = createDesk(hall, ME, { toast: tell, addBot, dropBot, start: (mode) => { songs(false); hall.launch(mode); } });
$('open').onclick = () => (desk.shown ? desk.close() : desk.open());
$('back').onclick = () => { $('gone').hidden = true; hall.reopen(); };
$('hour').oninput = () => { hall.clock = Number($('hour').value) / 100; };

// --- şarkı isteği ve çalgı tuşları ---------------------------------------------------------

$('songs').append(h('h2', {}, 'Ne çalsınlar?'), ...WHO.map((name, b) => h('div', {}, h('h3', {}, name), SONGS.map((s, i) => s.band === b && h('button', { type: 'button', onclick: () => ask(i) }, h('kbd', {}, String(i + 1)), s.name, s.dance && h('small', {}, 'halay')))))); 
function songs(open) { $('songs').hidden = !open; }
function ask(i) { if (!SONGS[i]) return; if (!hall.request(ME, SONGS[i].id)) tell('Az önce istedin, biraz bekle'); songs(false); }
$('notes').append(...Array.from({ length: 8 }, (_, i) => h('button', { type: 'button', tabindex: -1, onpointerdown: (e) => { e.preventDefault(); hall.note(ME, i); } }, String(i + 1))));

// --- sohbet: yazdığın, topunun üstünde balon olur ----------------------------------------

const line = $('line');
function talk(open) { $('talk').hidden = !open; if (open) line.focus(); else { line.value = ''; line.blur(); } }
$('talk').onsubmit = (e) => { e.preventDefault(); const text = line.value.trim(); if (text) { hall.say(ME, text); setTimeout(answer, 1300 + Math.random() * 1200); } talk(false); };
line.onblur = () => talk(false);
function answer() { const m = me(), bots = hall.alive().filter((p) => p.bot && m && Math.hypot(p.x - m.x, p.y - m.y) < 800); if (bots.length) hall.say(bots[Math.floor(Math.random() * bots.length)].id, ['Aynen', 'Dilekçeyle yaz', 'Handa konuşalım', 'Çayım bitsin geliyorum', 'Olur mu öyle şey'][Math.floor(Math.random() * 5)]); }

// --- klavye ve ipucu ------------------------------------------------------------------------

const busy = () => desk.shown || !$('gone').hidden || !$('talk').hidden;
function act() { const kind = hall.offer(me())?.kind; if (kind === 'tips') { songs($('songs').hidden); learned |= 4; } else if (hall.act(ME)) learned |= 4; }
setupInput({ onMove: (x, y) => { hall.setInput(ME, x, y); if (x || y) learned |= 1; }, onDash: () => { hall.pressDash(ME); learned |= 2; }, enabled: () => !busy() });
addEventListener('keydown', (e) => {
  unlock();
  if (e.target === line) { if (e.key === 'Escape') talk(false); return; }
  if (e.key === 'Tab' && $('gone').hidden && !hall.bus) { e.preventDefault(); if (desk.shown) desk.close(); else { songs(false); desk.open(); } return; }
  if (e.key === 'Escape') { desk.close(); songs(false); }
  if (busy() || e.ctrlKey || e.metaKey || e.altKey) return;
  const n = /^(Digit|Numpad)([1-8])$/.exec(e.code)?.[2];
  if (n && !e.repeat) { if (!$('songs').hidden) ask(n - 1); else hall.note(ME, n - 1); }
  if (e.code === 'KeyE' && !e.repeat) act();
  if (e.key === 'Enter' && !e.target.closest('button')) { e.preventDefault(); talk(true); }
});
addEventListener('pointerdown', unlock);
$('use').addEventListener('pointerdown', (e) => { e.preventDefault(); if (!busy()) act(); });
document.querySelector('header').addEventListener('click', () => document.activeElement.blur()); // boşluk tuşu düğmeye değil topa gitsin

function tell(text, ms = 3200) { hint = text; told = performance.now() + ms; }
const PLACES = [[(x, y) => below(y), 'Mahzen'], [(x, y) => roomAt(x, y) === HAN, 'Kırık Mühür Hanı'], [(x, y) => roomAt(x, y) === MUHTAR, 'Muhtarlık'], [(x, y) => x > 2650 && y < 940, 'Çınaraltı'], [(x, y) => y < PAINTER.y + 440 && y > PAINTER.y && x < 1040, 'Boyacı'], [(x, y) => inside(PITCH, x, y, -70), 'Kova Sahası'], [(x, y) => x > 2920 && y > 1240, 'Bostan'], [(x, y) => x > 1230 && x < 2630 && y < 970, 'Meydan']];
function advise(now) {
  const p = me(), bus = hall.bus, i = hall.chain.indexOf(ME), touch = matchMedia('(pointer: coarse)').matches;
  let text = now < told ? hint : '';
  if (bus?.phase === 'come') text = `${MODES[bus.mode].name} dolmuşu geliyor, durağa koş`;
  if (bus?.phase === 'wait') text = p.aboard ? `Bindin. Kalkışa ${Math.ceil(bus.left)}` : `Dolmuş durakta, kapısına git. Kalkışa ${Math.ceil(bus.left)}`;
  if (bus?.phase === 'suck') text = 'Gelmeyenler kapıdan içeri çekiliyor';
  if (bus?.phase === 'go') text = '';
  if (!text && !bus) {
    if (learned < 3) text = touch ? 'Sol altı sürükle: yürü. Sağdaki tuşlar: atıl, kullan' : 'WASD: yürü. Boşluk: atıl. E: kullan. Enter: yaz. Tab: lobi';
    else if (p.seat !== null) text = { wait: 'Karşına biri otursun', ready: 'Hazırlan', go: 'Boşluğa art arda bas!', done: '' }[hall.arm.phase];
    else if (p.tool !== null) text = `${TOOLS[p.tool].name} sende. 1-8 ile çal`;
    else if (i === 0) text = hall.chain.length > 1 ? 'Halay başı sensin, gezdir' : 'Halay başı sensin, birinin katılmasını bekle';
    else if (i > 0) text = 'Halaydasın. Çıkmak için E ya da boşluk';
    else if (p.on === 'tea') text = 'Çayını 9 saniyede içersen hızlanırsın. Sert çarpan döker';
    else if (p.on?.startsWith('can')) text = 'Kazana girdin, rengin değişti';
    else if (below(p.y)) text = 'Yalnızca fenerinin aydınlattığını görürsün. Uzak köşedeki ip kuyuya çıkar';
    else if (inside(PITCH, p.x, p.y)) text = `Evrak topunu ${p.team ? 'soldaki' : 'sağdaki'} kovaya sok`;
    else if (roomAt(p.x, p.y) === HAN && inside(FLOOR, p.x, p.y)) text = 'Piste çıktın. E ile halay kur ya da zincire katıl';
  }
  if ($('hint').textContent !== text) { $('hint').textContent = text; $('hint').hidden = !text; }
  const place = PLACES.find(([is]) => is(p.x, p.y))?.[1] ?? 'Sokak';
  if ($('place').textContent !== place) $('place').textContent = place;
  if (document.activeElement !== $('hour')) $('hour').value = Math.round(hall.clock * 100);
  $('notes').hidden = p.tool === null;
  if (!$('songs').hidden && hall.offer(p)?.kind !== 'tips') songs(false);
}

// --- döngü ------------------------------------------------------------------------------------

let last = performance.now(), debt = 0, drawn = '';
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.1, (now - last) / 1000), gone = !$('gone').hidden;
  last = now;
  if (!gone) for (debt += dt; debt >= STEP; debt -= STEP) hall.step();
  if (busy()) hall.setInput(ME, 0, 0);
  for (const e of hall.events) {
    view.event(e, hall, ME);
    hear(e);
    if (e[0] === 'note') { const m = me(), p = hall.byId.get(e[1]); if (m && p && roomAt(m.x, m.y) === HAN) strike(e[2], e[3], p === m ? 1 : 0.7); }
    if (e[0] === 'launched') { $('gone').querySelector('b').textContent = MODES[e[1]].name; $('gone').dataset.mode = e[1]; $('gone').hidden = false; $('back').focus(); }
  }
  hall.events.length = 0;
  if (gone) return;
  view.draw(dt, now, hall, ME, busy() ? null : hall.offer(me()));
  advise(now);
  playHan(hall, me());
  const key = hall.players.map((p) => `${p.id}${p.team}${p.color}`).join();
  if (key !== drawn) { drawn = key; desk.draw(); }
  follow('menu', {}, { hush: below(me().y) });
  warmClips();
}
window.mahalle = { hall, view, desk }; // denemek için
requestAnimationFrame(frame);
