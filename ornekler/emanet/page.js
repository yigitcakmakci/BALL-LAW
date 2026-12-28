// EMANET denemesi: PvP'nin ilk çeşidi, botlarla. Maç bu tarayıcıda oynanır; PvP'nin kurallarını, çizimini ve seslerini
// olduğu gibi kullanır, üstüne çantayı koyar. Oyuna bağlı değildir.
import { BACK, Emanet, HURL, SAFE, burden } from './bag.js';
import { BAG_NOISES } from './noises.js';
import { Scene } from './scene.js';
import { h } from '../../public/dom.js';
import { setupInput, stickPad } from '../../public/input.js';
import { LOW, createKit } from '../../public/kit.js';
import { MAPS } from '../../public/maps.js';
import { Pilot, battleInput } from '../../public/pilot.js';
import { ARMOR, B_FRAG, GUNS, NADES, STEP, angleOf } from '../../public/pvp.js';
import { ware } from '../../public/art/lobby.js';
import { CUES } from '../../public/cues.js';
import { night, prepareNight } from '../../public/noir/ambience.js';
import { NOISES } from '../../public/noir/noises.js';
import { SHOTS } from '../../public/noir/shots.js';
import { addClips, isMuted, play, playAt, prepareNext, setMuted, unlock, warmClips } from '../../public/sound.js';
import { follow, isMusicOff, setMusicOff } from '../../public/soundtrack.js';

const { hypot, random, min, max, ceil, floor } = Math, $ = (id) => document.getElementById(id), store = (k, v) => (v === undefined ? localStorage.getItem(`emanet-${k}`) : localStorage.setItem(`emanet-${k}`, v));
addClips(BAG_NOISES); addClips(SHOTS, { lazy: true, of: 'pvp' }); addClips(NOISES, { lazy: true, of: 'pvp' }); addClips(CUES, { lazy: true });

const ME = 1, TEAM = 0, GOAL = 4, COUNT = 3000, SHOW = 1000, REST = 8000; // GOAL: maçı alan tur sayısı. SHOW: patlamadan sonuca, REST: sonuçtan yeni tura (ms)
const NAMES = ['Sen', 'Bot Cemal', 'Bot Nuri', 'Bot Rıza', 'Bot Şükran', 'Bot Hale', 'Bot Perihan', 'Bot Kadir'], FOR_BOTS = ['smg', 'shotgun', 'rifle', 'rifle', 'sniper'];
const pick = { map: store('harita') ?? 'rastgele', gun: store('silah') ?? 'rifle', size: Number(store('kisi') ?? 3) }, ids = Object.keys(MAPS);
let battle = null, phase = 'home', until = 0, round = 0, wins = [0, 0], tour = 0, acc = 0, last = 0, map = null, paused = false, clock = 0, survey = false, shown = false, steer = [0, 0];
const room = { round: 0, rounds: 0, rules: [], get phase() { return phase === 'home' ? 'countdown' : phase; }, players: [] };
const name = (id) => NAMES[id - 1] ?? '', team = (id) => (id - 1) % 2, live = () => phase === 'playing' && !paused, holds = () => battle?.bag.by === ME;

// --- görüntü ve kontrol ---

const view = new Scene($('arena'), $('stage'), { onEvent }), kit = createKit($('kit'), $('bos'));
const input = battleInput({ pad: (fn) => stickPad($('aim'), fn), toWorld: (x, y) => view.toWorld(x, y), enabled: live, assist: (me, a) => a, wantSlot: (slot) => !holds() && !!pilot.me && pilot.me.slot !== slot && !!pilot.me.guns[slot] });
const pilot = new Pilot({
  send: (k, list) => battle.command(ME, k, Math.round(view.shown), list),
  read(me, peek) { // çanta sendeyken bomba tuşları onu atar, yürüyüş ağırlaşır
    if (peek || !holds()) return input.read(me, peek);
    const go = input.state.once & (HURL | 128), cmd = burden(input.read(me)); return { ...cmd, bits: (cmd.bits & ~(HURL | 128)) | (go ? B_FRAG : 0) };
  },
  fired(gun) { view.fire(ME, gun, pilot.me.x, pilot.me.y, angleOf(pilot.me.aim)); play('shot', gun); if (every('shell', 130)) setTimeout(play, gun === 'shotgun' || gun === 'sniper' ? 750 : 400, 'shell'); },
  struck: (x, y, a) => view.chip(x, y, a),
});
const keys = setupInput({ onMove: (x, y) => { steer = [x, y]; }, onDash: () => { if (live()) input.press(4); else if (phase === 'roundEnd' && shown) start(); }, enabled: () => phase !== 'home' && !paused });
for (const el of document.querySelectorAll('#touch [data-bit]')) el.addEventListener('pointerdown', (e) => { e.preventDefault(); input.press(Number(el.dataset.bit)); });
addEventListener('pointerdown', (e) => { unlock(); if (live() && !pilot.me && !e.target.closest?.('button')) view.watch++; });
addEventListener('keydown', (e) => { unlock(); if (e.code === 'Escape' && phase !== 'home') { if (paused) resume(); else pause(); } });

// --- akış ---

function start(fresh = false) {
  if (fresh || max(...wins) >= GOAL) { wins = [0, 0]; round = 0; }
  if (pick.map !== 'rastgele') map = pick.map; else if (!map || round % 2 === 0) map = ids.filter((id) => id !== map)[floor(random() * (ids.length - 1))];
  const guns = Array.from({ length: pick.size }, () => FOR_BOTS[floor(random() * FOR_BOTS.length)]); // iki takımın botlarına aynı silahlar
  const players = Array.from({ length: pick.size * 2 }, (_, i) => { const mine = i === 0, n = floor(random() * 3), gun = mine ? pick.gun : guns[i >> 1]; return { id: i + 1, team: i % 2, bot: !mine, kit: { gun: gun === 'pistol' ? null : gun, armor: ARMOR, ...(mine ? Object.fromEntries(NADES.map((k) => [k, true])) : { [NADES[n]]: true }) } }; });
  battle = new Emanet({ players, map }); round++; tour = (tour + 1) % 256; room.round = round; acc = 0; survey = shown = false; clock = 0;
  room.players = players.map((p) => ({ id: p.id, name: p.id === ME ? 'Sen' : name(p.id), color: (p.id * 3 - 3) % 8, team: p.team, in: true, on: true }));
  view.setMap(map); view.reset(); view.tour = null; view.hot = false; view.ticks = 0; pilot.map = view.map; pilot.clear(); pilot.tour = null; input.calm(); keys.release();
  phase = 'countdown'; until = performance.now() + COUNT; $('akis').replaceChildren(); card(null); send(true);
}
function send(still = false) { const [s] = battle.views([{ id: ME, team: TEAM }]); s.tour = tour; s.still = still; view.push(s); pilot.frame(s); }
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
  const [type, a, b, c] = e, ids = Object.keys(GUNS);
  switch (type) {
    case 'tik': { view.ticks = a; const q = view.bag ? from(view.bag.x, view.bag.y) : { vol: 1, pan: 0 }; playAt(a % 2 ? 'em-tak' : 'em-tik', { vol: 0.3 + 0.7 * q.vol, pan: q.pan * 0.7, dip: 1 }); break; } // tik tak her yerden duyulur
    case 'fitil': { const q = view.bag ? from(view.bag.x, view.bag.y) : { vol: 1, pan: 0 }; playAt('em-fitil', { vol: 0.4 + 0.6 * q.vol, pan: q.pan }); break; }
    case 'al': playAt('em-al', a === ME ? { vol: 1, pan: 0 } : from(b, c)); break;
    case 'at': playAt('em-at', from(b, c)); break;
    case 'tak': if (every('tak', 60)) playAt('em-dus', { ...from(a, b), dip: 1 }); break;
    case 'dustu': playAt('em-dus', from(b, c)); break;
    case 'patladi': playAt('em-infilak', { vol: 0.65 + 0.35 * from(a, b).vol, pan: from(a, b).pan, dip: 0.1 }); break;
    case 'dondu': if (a === ME) play('shield'); break;
    case 'b': if (a !== ME) playAt('shot', from(b, c), ids[e[4]]); break;
    case 'n': playAt(c < 0 ? 'boom' : 'shot', { ...from(a, b), vol: from(a, b).vol * 0.6 }, ids[c]); break;
    case 'h': if (c === ME) { if (every('wound', 60)) play('wound', min(1, 0.55 + e[5] / 80)); } else if (e[4] === ME) { if (every('struck', 45)) landed(); } else if (every('hit', 45)) playAt('hit', from(a, b), 0.3); break;
    case 'chip': if (every('chip', 40)) playAt('chip', { ...from(a, b), dip: 1 }); break;
    case 'x': if (c < 300) playAt('boom', from(a, b)); break;
    case 'q': playAt('flash', from(a, b)); break;
    case 's': playAt('smoke', from(a, b)); break;
    case 'd': case 't': playAt('dash', spot(a)); break;
    case 'l': playAt('reload', spot(a)); break;
    case 'k': playAt('shield', from(b, c)); break;
    case 'f': fallen(e); break;
    case 'lamp': playAt('breaker', { ...from(a, b), dip: 1 }); break;
    case 'photo': playAt('shutter', { vol: 0.8, pan: 0, dip: 1 }); break;
  }
}
const HOW = { frag: 'el bombası', dash: 'çarparak', canta: 'çanta' };
function fallen([, id, , , killer, , how]) {
  if (killer === ME && id !== ME) play('down'); else play(id === ME ? 'fall' : 'swap');
  const li = h('li', { class: [id, killer].includes(ME) ? 'ben' : '' }, `${killer ? `${name(killer)} → ${name(id)}` : `${name(id)} düştü`} · ${GUNS[how]?.name ?? HOW[how] ?? ''}`), list = $('akis');
  list.append(li); while (list.children.length > 4) list.firstChild.remove(); setTimeout(() => li.remove(), 4500);
}

// --- göstergeler ---

const put = (el, text) => { if (el.textContent !== text) el.textContent = text; };
function hud(now) {
  const on = phase !== 'home', { bag } = battle ?? {}, me = battle?.byId.get(ME);
  $('serit').hidden = $('menu').hidden = !on || paused; if (!on) return;
  put($('biz'), String(wins[0])); put($('onlar'), String(wins[1]));
  const x = view.bag?.x ?? bag.x, half = (view.burnt ?? -1) >= 0 ? view.burnt : x < -1 ? 0 : x > 1 ? 1 : null, w = view.map.w; $('canta').style.left = `${(50 + (x / w) * 96).toFixed(2)}%`;
  document.querySelectorAll('.yari span').forEach((el, i) => el.classList.toggle('var', half === i));
  const by = view.bag?.by, where = phase === 'countdown' ? 'Çanta orta çizgide' : !by ? 'Çanta yerde' : by === ME ? 'Çanta sende: sağ tıkla at' : team(by) === TEAM ? `Çanta takımında: ${name(by)}` : `Çanta rakipte: ${name(by)}`;
  const safe = ceil(SAFE - battle.t), text = phase === 'roundEnd' ? '' : `${where}|${safe > 0 ? `${safe} sn patlamaz` : 'Her an patlayabilir'}`;
  if (hud.text !== text) { hud.text = text; const [a, b] = text.split('|'); $('durum').replaceChildren(...(b ? [h('b', { class: by === ME ? 'sen' : '' }, a), h('em', { class: safe > 0 ? '' : 'kizgin' }, b)] : [])); }
  const back = phase === 'playing' && me && !me.alive ? max(1, ceil(me.backAt - battle.t)) : 0; $('geri').hidden = !back; if (back && hud.back !== back) $('geri').replaceChildren(h('b', {}, String(back)), 'saniye sonra dönüyorsun'); hud.back = back;
  if (pilot.me && !paused && !shown) { kit.show(pilot.me, 0); $('kit').classList.toggle('yuk', holds()); } else kit.hide();
  if (live() && pilot.me?.hp > 0 && pilot.me.hp <= LOW) { if (now > nextBeat) { nextBeat = now + 950; play('heart', beats++ < 3 ? 1 : 0.5); } } else beats = 0;
}

// --- kartlar ---

function card(el) { const box = $('kart'); box.hidden = !el; box.classList.toggle('son', !!el?.classList.contains('sonuc')); box.replaceChildren(...(el ? [el] : [])); document.body.classList.toggle('kart', !!el); document.body.dataset.phase = el && phase !== 'roundEnd' ? 'countdown' : phase; }
const choice = (label, kind, list, cls = '') => [h('span', { id: `ad-${kind}` }, label), h('div', { role: 'group', class: cls, 'aria-labelledby': `ad-${kind}` }, list.map(([id, ...text]) => h('button', { type: 'button', 'aria-pressed': String(pick[kind] === id), onclick: () => { pick[kind] = id; store({ map: 'harita', gun: 'silah', size: 'kisi' }[kind], id); card(menu()); } }, ...text)))];
function menu() {
  return h('section', { class: 'form' }, h('h1', {}, 'Emanet'), h('p', { class: 'ozet' }, 'Tik tak eden bir çanta var. Kimin yarısında patlarsa o takım turu kaybeder.'),
    h('ul', { class: 'kural' }, ...['Çantaya dokunan alır. Karşı yarıya götür ya da takım arkadaşına at.', 'Taşıyan yavaş yürür, yalnızca tabanca kullanır ve onu herkes görür.', `İlk ${SAFE} saniye patlamaz. Sonra her an patlayabilir, ne zaman olacağını kimse bilmez.`, `Düşen ${BACK} saniyede döner. Turu yalnızca çanta bitirir.`].map((t) => h('li', {}, t))),
    h('p', { class: 'tus' }, ...[['WASD', 'yürü'], ['Sol tuş', 'ateş'], ['Sağ tuş', 'çanta sendeyse at, değilse bomba'], ['Boşluk', 'atıl, çarptığın taşıyan çantayı düşürür'], ['R', 'doldur'], ['1 2', 'silah']].map(([k, t]) => h('span', {}, h('kbd', {}, k), ` ${t}`))),
    h('div', { class: 'sec' }, ...choice('Harita', 'map', [['rastgele', 'Rastgele'], ...Object.entries(MAPS)]), ...choice('Silahın', 'gun', Object.entries(GUNS).map(([id, g]) => [id, ware(id), g.name]), 'silah'), ...choice('Kişi', 'size', [2, 3, 4].map((n) => [n, `${n}'${n === 2 ? 'ye' : n === 3 ? 'e' : 'e'} ${n}`])),
      h('span', { id: 'ad-ses' }, 'Ses'), h('div', { role: 'group', 'aria-labelledby': 'ad-ses' }, h('button', { type: 'button', 'aria-pressed': String(!isMuted()), onclick: () => { setMuted(!isMuted()); card(menu()); } }, isMuted() ? 'Efekt kapalı' : 'Efekt açık'), h('button', { type: 'button', 'aria-pressed': String(!isMusicOff()), onclick: () => { setMusicOff(!isMusicOff()); card(menu()); } }, isMusicOff() ? 'Müzik kapalı' : 'Müzik açık'))),
    phase === 'home' ? h('button', { type: 'button', class: 'primary', onclick: () => start(true) }, 'Başla') : h('button', { type: 'button', class: 'primary', onclick: resume }, 'Sürdür'),
    phase !== 'home' && h('button', { type: 'button', class: 'plain', onclick: () => { paused = false; start(true); } }, 'Seçtiklerimle baştan başla'));
}
function result() {
  const { loser, author } = battle, won = loser === 1, done = max(...wins) >= GOAL, whose = `Yasayı ${author === ME ? 'sen yazardın' : `${name(author)} yazardı`}: ${won ? 'rakip' : 'sizin'} takımdan çantaya son ${author === ME ? 'sen dokundun' : 'o dokundu'}.`;
  return h('section', { class: 'form sonuc' }, h('div', {}, h('h1', { class: loser === null ? '' : won ? 'iyi' : 'kotu' }, loser === null ? 'Kimse dokunmadı' : done ? `Maçı ${won ? 'aldınız' : 'kaybettiniz'}: ${wins.join('-')}` : `Turu ${won ? 'aldınız' : 'kaybettiniz'}`),
    loser !== null && h('p', {}, `Çanta ${won ? 'karşı' : 'sizin'} yarıda patladı.`), loser !== null && h('p', { class: 'fine' }, `${whose} Bu denemede yasa yazılmaz.`)),
    h('button', { type: 'button', class: 'primary', onclick: () => start() }, done ? 'Yeni maç' : 'Sonraki tur (Boşluk)'));
}

// --- her kare ---

function finish(now) { phase = 'roundEnd'; until = now + SHOW; if (battle.loser !== null) wins[battle.winner]++; }
function frame(now) {
  requestAnimationFrame(frame);
  const dt = min(0.05, (now - last) / 1000); last = now;
  if (!paused && phase !== 'home') {
    if (phase === 'countdown' && now >= until) { phase = 'playing'; document.body.dataset.phase = phase; acc = 0; play('power'); }
    if (phase === 'playing' || phase === 'roundEnd') { acc += dt; while (acc >= STEP) { acc -= STEP; battle.step(); send(); } }
    if (battle.over && phase === 'playing') finish(now);
    if (phase === 'roundEnd' && now >= until) { if (!shown) { shown = survey = true; until = now + REST; play(battle.loser === null ? 'stamp' : battle.winner === TEAM ? 'win' : 'lost'); card(result()); } else if (max(...wins) < GOAL) start(); }
    view.hot = battle.t >= SAFE;
  }
  if (battle) {
    [input.state.x, input.state.y] = live() ? steer : [0, 0];
    pilot.update(paused ? 0 : dt, live(), (view.bodies ?? []).filter((b) => b.id !== ME && team(b.who) !== TEAM));
    if (!paused) view.draw(now, dt, { room, left: until - now, survey, meId: ME, pilot, pointer: input.state.pointer ?? (matchMedia('(pointer: coarse)').matches ? null : { x: innerWidth / 2 + 100, y: innerHeight / 2 }), floor: (x) => kit.floor(x, innerHeight) });
    night(paused ? null : map, { near: 1, lamp: phase === 'playing' ? view.hum(now) : null });
    const hot = battle.t - SAFE; follow('pvp', phase === 'playing' && hot > 0 ? { state: 'ink', close: min(1, hot / 45) } : { state: phase === 'playing' ? 'fight' : 'buy', close: 0 }, { hush: paused });
  } else prepareNight(map);
  hud(now); warmClips(); if (floor(now / 300) !== floor((now - dt * 1000) / 300)) prepareNext('pvp');
}

await Promise.all([600, 800].map((w) => document.fonts.load(`${w} 40px "Barlow Condensed"`, 'AĞĞİşç')));
card(menu()); last = performance.now(); requestAnimationFrame(frame);
$('menu').addEventListener('click', pause);
globalThis.deneme = { get battle() { return battle; }, get phase() { return phase; }, get wins() { return wins; }, view, pilot, input, start, pick, room };
