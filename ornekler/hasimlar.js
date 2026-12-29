// HASIMLAR denemesi: PvP'nin ikinci çeşidi, botlarla ve yasasız. Maç sunucusuz, bu tarayıcıda oynanır.
// Silahlar, haritalar, çizim ve sesler oyununkidir; oyunun hiçbir dosyası değişmez.
import { ware, token } from '../../public/art/lobby.js';
import { CUES } from '../../public/cues.js';
import { h } from '../../public/dom.js';
import { setupInput, stickPad } from '../../public/input.js';
import { LOW, createKit } from '../../public/kit.js';
import { MAPS } from '../../public/maps.js';
import { night, prepareNight } from '../../public/noir/ambience.js';
import { NOISES } from '../../public/noir/noises.js';
import { SHOTS } from '../../public/noir/shots.js';
import { Pilot, battleInput } from '../../public/pilot.js';
import { ARMOR, GUNS, NADES, STEP, angleOf } from '../../public/pvp.js';
import { COLORS } from '../../public/shared.js';
import { addClips, isMuted, play, playAt, prepareNext, setMuted, unlock, warmClips } from '../../public/sound.js';
import { follow, isMusicOff, setMusicOff } from '../../public/soundtrack.js';
import { RivalBattle } from './battle.js';
import { createBoard } from './board.js';
import { RIVAL_NOISES } from './noises.js';
import { BACK, PLAIN, PRIZE, ROUND, TIP, TOURS } from './rules.js';
import { Scene } from './scene.js';

const { hypot, random, min, max, ceil, floor } = Math, $ = (id) => document.getElementById(id), store = (k, v) => (v === undefined ? localStorage.getItem(`hasim-${k}`) : localStorage.setItem(`hasim-${k}`, v));
addClips(RIVAL_NOISES); addClips(SHOTS, { lazy: true, of: 'pvp' }); addClips(NOISES, { lazy: true, of: 'pvp' }); addClips(CUES, { lazy: true });

const ME = 1, COUNT = 3600, SHOW = 1000, REST = 14000, HOT = 15; // SHOW: bitişten sonuca, REST: sonuçtan yeni tura (ms), HOT: müziğin sıkıştığı son saniyeler
const NAMES = ['Sen', 'Cemal', 'Nuri', 'Rıza', 'Şükran', 'Hale', 'Perihan', 'Kadir'], FOR_BOTS = ['smg', 'shotgun', 'rifle', 'rifle', 'sniper'];
const pick = { map: store('harita') ?? 'rastgele', gun: store('silah') ?? 'rifle', size: Number(store('kisi') ?? 6) }, ids = Object.keys(MAPS);
let battle = null, phase = 'home', until = 0, round = 0, total = new Map(), tour = 0, acc = 0, last = 0, map = null, paused = false, survey = false, shown = false, steer = [0, 0], frameOf = null, ticked = 0;
const room = { round: 0, rounds: 0, rules: [], get phase() { return phase === 'home' ? 'countdown' : phase; }, players: [] };
const name = (id) => NAMES[id - 1] ?? '', live = () => phase === 'playing' && !paused;

// --- görüntü ve kontrol ---

const view = new Scene($('arena'), $('stage'), { onEvent }), kit = createKit($('kit'), $('bos')), board = createBoard($('sira'), $('hedef'), $('geri'));
const input = battleInput({ pad: (fn) => stickPad($('aim'), fn), toWorld: (x, y) => view.toWorld(x, y), enabled: live, assist: (me, a) => a, wantSlot: (slot) => !!pilot.me && pilot.me.slot !== slot && !!pilot.me.guns[slot] });
const pilot = new Pilot({
  send: (k, list) => battle.command(ME, k, Math.round(view.shown), list),
  read: (me, peek) => input.read(me, peek),
  fired(gun) { view.fire(ME, gun, pilot.me.x, pilot.me.y, angleOf(pilot.me.aim)); play('shot', gun); if (every('shell', 130)) setTimeout(play, gun === 'shotgun' || gun === 'sniper' ? 750 : 400, 'shell'); },
  struck: (x, y, a) => view.chip(x, y, a),
});
const keys = setupInput({ onMove: (x, y) => { steer = [x, y]; }, onDash: () => { if (live()) input.press(4); else if (phase === 'roundEnd' && shown && !paused) start(); }, enabled: () => phase !== 'home' && !paused });
for (const el of document.querySelectorAll('#touch [data-bit]')) el.addEventListener('pointerdown', (e) => { e.preventDefault(); input.press(Number(el.dataset.bit)); });
addEventListener('pointerdown', unlock);
addEventListener('keydown', (e) => { unlock(); if (e.code === 'Escape' && phase !== 'home') { if (paused) resume(); else pause(); } });

// --- akış ---

function start(fresh = false) {
  if (fresh || round >= TOURS) { total = new Map(); round = 0; }
  if (pick.map !== 'rastgele') map = pick.map; else map = ids.filter((id) => id !== map)[floor(random() * (map ? ids.length - 1 : ids.length))];
  const players = Array.from({ length: pick.size }, (_, i) => { const mine = i === 0, gun = mine ? pick.gun : FOR_BOTS[floor(random() * FOR_BOTS.length)]; return { id: i + 1, bot: !mine, kit: { gun: gun === 'pistol' ? null : gun, armor: ARMOR, ...(mine ? Object.fromEntries(NADES.map((k) => [k, true])) : { [NADES[floor(random() * 3)]]: true }) } }; });
  battle = new RivalBattle({ players, map }); round++; tour = (tour + 1) % 256; room.round = round; acc = 0; survey = shown = false; ticked = 0;
  room.players = players.map((p, i) => ({ id: p.id, name: name(p.id), bot: p.bot, color: i, team: p.id === ME ? 0 : 1, in: true, on: true })); // ekranda iki yan vardır: ben ve ötekiler
  view.setMap(map); view.reset(); view.tour = null; pilot.map = view.map; pilot.clear(); pilot.tour = null; input.calm(); keys.release(); board.seat(room.players, ME);
  phase = 'countdown'; until = performance.now() + COUNT; $('akis').replaceChildren(); card(null); send(true); play('ha-hedef');
}
function send(still = false) { const [s] = battle.views([{ id: ME }]); s.tour = tour; s.still = still; frameOf = s; view.push(s); pilot.frame(s); }
let wait = 0;
function pause() { paused = true; wait = until - performance.now(); input.calm(); keys.release(); card(menu()); }
function resume() { paused = false; until = performance.now() + wait; card(shown ? result() : null); last = performance.now(); view.resync(); }

// --- ses ---

const from = (x, y) => { const f = view.focus ?? { x, y }, d = hypot(x - f.x, y - f.y); return { vol: max(0.04, 1 - d / 1500) ** 1.6, pan: max(-0.8, min(0.8, (x - f.x) / 700)) }; };
const spot = (id) => { const p = view.bodies?.find((b) => b.id === id); return p ? from(p.x, p.y) : { vol: 0.4, pan: 0 }; };
const seen = {}, every = (k, ms) => { const now = performance.now(); if (now - (seen[k] ?? -1e9) < ms) return false; seen[k] = now; return true; };
let row = 0, rowAt = 0, beats = 0, nextBeat = 0;
function landed() { const now = performance.now(); row = now - rowAt < 900 ? row + 1 : 0; rowAt = now; play('struck', 1, 0.94 + min(row, 8) * 0.045); }
function onEvent(e) {
  const [type, a, b, c] = e, guns = Object.keys(GUNS);
  switch (type) {
    case 'ense': if (live()) play('ha-ense'); break;
    case 'ihbar': play('ha-ihbar'); break;
    case 'hedef': if (phase === 'playing') setTimeout(play, 420, 'ha-hedef'); break; // önce vuruşun sesi biter
    case 'av': if (a === ME) play(c ? 'ha-vur' : 'ha-bir'); told(a, b, c); break;
    case 'dondu': if (a === ME) play('shield'); break;
    case 'b': if (a !== ME) playAt('shot', from(b, c), guns[e[4]]); break;
    case 'n': playAt(c < 0 ? 'boom' : 'shot', { ...from(a, b), vol: from(a, b).vol * 0.6 }, guns[c]); break;
    case 'h': if (c === ME) { if (every('wound', 60)) play('wound', min(1, 0.55 + e[5] / 80)); } else if (e[4] === ME) { if (every('struck', 45)) landed(); } else if (every('hit', 45)) playAt('hit', from(a, b), 0.3); break;
    case 'chip': if (every('chip', 40)) playAt('chip', { ...from(a, b), dip: 1 }); break;
    case 'x': playAt('boom', from(a, b)); break;
    case 'q': playAt('flash', from(a, b)); break;
    case 's': playAt('smoke', from(a, b)); break;
    case 'd': case 't': playAt('dash', spot(a)); break;
    case 'l': playAt('reload', spot(a)); break;
    case 'k': playAt('shield', from(b, c)); break;
    case 'f': if (a === ME) play('fall'); else if (e[4] !== ME) playAt('swap', { vol: 0.35, pan: 0 }); if (e[4] == null) line([name(a), ' düştü'], a === ME); break;
    case 'lamp': playAt('breaker', { ...from(a, b), dip: 1 }); break;
    case 'photo': playAt('shutter', { vol: 0.8, pan: 0, dip: 1 }); break;
  }
}
// Kim kimi vurdu herkese açıktır; hedef vurulunca artık sır değildir
function told(by, id, prize) { line([`${name(by)} → ${name(id)}`, prize ? h('em', {}, ' hedefiydi') : ''], [by, id].includes(ME)); }
function line(text, mine) { const li = h('li', { class: mine ? 'ben' : '' }, text), list = $('akis'); list.append(li); while (list.children.length > 4) list.firstChild.remove(); setTimeout(() => li.remove(), 5000); }

// --- göstergeler ---

function hud(now) {
  const on = phase !== 'home' && !paused; $('menu').hidden = !on;
  if (!on || shown) { board.hide(); kit.hide(); if (!on) return; }
  const { sir, score, left } = frameOf;
  if (!shown) board.show({ score, seconds: left, sir, player: (id) => ({ ...room.players[id - 1], alive: battle.byId.get(id).alive }), seen: view.bodies.some((b) => b.who === sir.prey && !b.decoy) && !!pilot.me, big: phase === 'countdown', fallenBy: sir.fell?.by ? name(sir.fell.by) : '' });
  if (pilot.me && !shown) kit.show(pilot.me, 0); else kit.hide();
  if (live() && pilot.me?.hp > 0 && pilot.me.hp <= LOW) { if (now > nextBeat) { nextBeat = now + 950; play('heart', beats++ < 3 ? 1 : 0.5); } } else beats = 0;
  const s = ceil(left); if (live() && s <= 10 && s > 0 && s !== ticked) { ticked = s; play('ha-saat'); }
}

// --- kartlar ---

function card(el) { const box = $('kart'); box.hidden = !el; box.classList.toggle('son', !!el?.classList.contains('sonuc')); box.replaceChildren(...(el ? [el] : [])); document.body.classList.toggle('kart', !!el); document.body.dataset.phase = el && phase !== 'roundEnd' ? 'countdown' : phase; }
const choice = (label, kind, list, cls = '') => [h('span', { id: `ad-${kind}` }, label), h('div', { role: 'group', class: cls, 'aria-labelledby': `ad-${kind}` }, list.map(([id, ...text]) => h('button', { type: 'button', 'aria-pressed': String(pick[kind] === id), onclick: () => { pick[kind] = id; store({ map: 'harita', gun: 'silah', size: 'kisi' }[kind], id); card(menu()); } }, ...text)))];
const flip = (on, text, go) => h('button', { type: 'button', 'aria-pressed': String(on), onclick: () => { go(); card(menu()); } }, `${text} ${on ? 'açık' : 'kapalı'}`);
function menu() {
  return h('section', { class: 'form' }, h('h1', {}, 'Hasımlar'), h('p', { class: 'ozet' }, 'Herkes tek başına. Herkesin gizli bir hedefi var, sen de birinin hedefisin.'),
    h('ul', { class: 'kural' }, ...[`Hedefini vurmak ${PRIZE}, başkasını vurmak ${PLAIN} puan. Hedefini vurunca yenisini alırsın.`, 'Avcın nişanını sana çevirince başının üstünde bir göz açılır. Kim olduğunu söylemez.', `Hedefinin yeri ${TIP} saniyede bir ihbar edilir. Yaklaşırken nişanını başka yana tut, sezmesin.`, `Düşen ${BACK} saniyede döner. Tur ${ROUND} saniye, maç ${TOURS} tur. Turun sonuncusu yasa yazar.`].map((t) => h('li', {}, t))),
    h('p', { class: 'tus' }, ...[['WASD', 'yürü'], ['Sol tuş', 'ateş'], ['Sağ tuş', 'bomba at'], ['Boşluk', 'atıl'], ['R', 'doldur'], ['1 2', 'silah']].map(([k, t]) => h('span', {}, h('kbd', {}, k), ` ${t}`))),
    h('div', { class: 'sec' }, ...choice('Harita', 'map', [['rastgele', 'Rastgele'], ...Object.entries(MAPS)]), ...choice('Silahın', 'gun', Object.entries(GUNS).map(([id, g]) => [id, ware(id), g.name]), 'silah'), ...choice('Kişi', 'size', [4, 6, 8].map((n) => [n, `${n} kişi`])),
      h('span', { id: 'ad-ses' }, 'Ses'), h('div', { role: 'group', 'aria-labelledby': 'ad-ses' }, flip(!isMuted(), 'Efekt', () => setMuted(!isMuted())), flip(!isMusicOff(), 'Müzik', () => setMusicOff(!isMusicOff())))),
    phase === 'home' ? h('button', { type: 'button', class: 'primary', onclick: () => start(true) }, 'Başla') : h('button', { type: 'button', class: 'primary', onclick: resume }, 'Sürdür'),
    phase !== 'home' && h('button', { type: 'button', class: 'plain', onclick: () => { paused = false; start(true); } }, 'Seçtiklerimle baştan başla'));
}
// Tur sonu sırları açar: kim kimin peşindeydi
function result() {
  const list = battle.rank(), me = battle.byId.get(ME), place = list.indexOf(me) + 1, done = round >= TOURS, all = [...list].sort((a, b) => total.get(b.id) - total.get(a.id)), best = all[0].id;
  const row = (p) => h('li', { class: p.id === ME ? 'ben' : '' }, token(COLORS[p.id - 1].hex, { bot: p.id !== ME }), h('span', {}, name(p.id), h('small', {}, `${p.hitlist} hedef, ${p.others} başka, ${p.downs} düşme`)), h('b', {}, `+${p.score}`), h('u', { title: 'Maçtaki toplam' }, String(total.get(p.id))));
  const after = [...new Set(me.sought)].map(name), title = done ? (best === ME ? 'Maçı aldın' : `Maçı ${name(best)} aldı`) : place === 1 ? 'Turun birincisi sensin' : place === list.length ? 'Turun sonuncususun' : `Turda ${place}. oldun`;
  return h('section', { class: 'form sonuc' }, h('div', {}, h('h1', { class: (done ? best === ME : place === 1) ? 'iyi' : !done && place === list.length ? 'kotu' : '' }, title),
    h('p', {}, `Peşine düşenler: ${after.join(', ')}.`), h('p', {}, battle.author === ME ? 'Yasayı sen yazardın' : `Yasayı ${name(battle.author)} yazardı`, h('small', {}, ' (bu denemede yasa yok).')),
    h('button', { type: 'button', class: 'primary', onclick: () => start() }, done ? 'Yeni maç (Boşluk)' : `${round + 1}. tur (Boşluk)`)),
    h('ol', { style: { '--n': String(ceil(list.length / 2)) } }, (done ? all : list).map(row)));
}

// --- her kare ---

function finish(now) { phase = 'roundEnd'; until = now + SHOW; for (const p of battle.players) total.set(p.id, (total.get(p.id) ?? 0) + p.score); }
function frame(now) {
  requestAnimationFrame(frame);
  const dt = min(0.05, (now - last) / 1000); last = now;
  if (!paused && phase !== 'home') {
    if (phase === 'countdown' && now >= until) { phase = 'playing'; document.body.dataset.phase = phase; acc = 0; play('power'); }
    if (phase === 'playing' || phase === 'roundEnd') { acc += dt; while (acc >= STEP) { acc -= STEP; battle.step(); send(); } }
    if (battle.over && phase === 'playing') finish(now);
    if (phase === 'roundEnd' && now >= until) { if (!shown) { shown = survey = true; until = now + REST; play(battle.winner === ME ? 'win' : battle.author === ME ? 'lost' : 'stamp'); card(result()); } else if (round < TOURS) start(); }
  }
  if (battle) {
    [input.state.x, input.state.y] = live() ? steer : [0, 0];
    pilot.update(paused ? 0 : dt, live(), (view.bodies ?? []).filter((b) => b.id !== ME));
    if (!paused) view.draw(now, dt, { room, left: until - now, survey, meId: ME, pilot, pointer: input.state.pointer ?? (matchMedia('(pointer: coarse)').matches ? null : { x: innerWidth / 2 + 100, y: innerHeight / 2 }), floor: (x) => kit.floor(x, innerHeight) });
    night(paused ? null : map, { near: 1, lamp: phase === 'playing' ? view.hum(now) : null });
    const hot = battle.t - (ROUND - HOT); follow('pvp', phase === 'playing' && hot > 0 ? { state: 'ink', close: min(1, hot / HOT) } : { state: phase === 'playing' ? 'fight' : 'buy', close: 0 }, { hush: paused });
  } else prepareNight(map);
  hud(now); warmClips(); if (floor(now / 300) !== floor((now - dt * 1000) / 300)) prepareNext('pvp');
}

await Promise.all([600, 800].map((w) => document.fonts.load(`${w} 40px "Barlow Condensed"`, 'AĞĞİşç')));
card(menu()); last = performance.now(); requestAnimationFrame(frame);
$('menu').addEventListener('click', pause);
globalThis.deneme = { get battle() { return battle; }, get phase() { return phase; }, get total() { return total; }, view, pilot, input, start, pick, room };
