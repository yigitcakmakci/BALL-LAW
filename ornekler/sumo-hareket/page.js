// SUMO'ya eklenebilecek üç hareketin denemesi: her birini tek başına çalışırsın, sonra botlarla maçta açıp kapatırsın.
// Maç bu tarayıcıda oynanır, oyunun SUMO kurallarını (server/arena.js) ve çizimini olduğu gibi kullanır; oyuna bağlı değildir.
import { KINDS, MOVE, Ring, TICK, size } from './ring.js';
import { Scene } from './scene.js';
import { setupInput } from '../../public/input.js';
import { h } from '../../public/dom.js';
import { makeKit, makeMaster } from '../../public/instruments.js';
import { NEEDS, PIECES } from '../../public/music.js';
import { NOISES } from '../../public/panayir/noises.js';
import { addClips, context, isMuted, onLoud, play, prepareNext, setMuted, unlock, warmClips } from '../../public/sound.js';
const { hypot, random, min, max, sin, cos, PI, floor } = Math, $ = (id) => document.getElementById(id), store = (k, v) => (v === undefined ? localStorage.getItem(`hareket-${k}`) : localStorage.setItem(`hareket-${k}`, v));

const ME = 1, NAMES = ['Sen', 'Bot Nuri', 'Bot Şükran', 'Bot Cemal', 'Bot Perihan', 'Bot Rıza'], COLORS = [0, 1, 2, 3, 4, 5];
const HOW = {
  asir: ['Sana yapışandan ', ['uzağa bas'], ' ve ', 'Boşluk', '. Onu üstünden arkana atarsın.'],
  karsi: ['Sana atılana son anda ', ['doğru bas'], ' ve ', 'Boşluk', '. Sen kalırsın, o uçar.'],
  calim: ['Sana atılandan ', ['yana bas'], ' ve ', 'Boşluk', '. Boşa geçen tökezler.'],
};
const TASK = { asir: 'Bot seni kenara itecek. Ondan uzağa bas ve Boşluk.', karsi: 'Bot sana atılacak. Halka kapanınca ona doğru bas ve Boşluk.', calim: 'Bot sana atılacak. Halka kapanınca yana bas ve Boşluk.' };
const GOOD = { asir: 'Aşırdın!', karsi: 'Karşıladın!', calim: 'Sıyrıldın, bot tökezledi!' }, LEARNT = 3; // bu kadar başarıdan sonra işaret kalkar
const moves = { asir: store('asir') !== '0', karsi: store('karsi') === '1', calim: store('calim') === '1' }, tally = { asir: [0, 0], karsi: [0, 0], calim: [0, 0] };
let ring, stage = 'mac', drill = null, phase = 'countdown', until = 0, round = 0, won = 0, tour = 0, acc = 0, last = 0, lag = Number(store('ag') ?? 0), said = null, saidTill = 0, good = 0, tries = 0, judged = 0;

const scene = new Scene($('arena'), $('stage'), { onEvent, onCheer: (p) => play('cheer', p) });
addClips(NOISES, { lazy: true, of: 'klasik' });
const room = { round: 1, rounds: 0, rules: [], arena: { shape: 'disc', spin: 0 }, last: null, get phase() { return phase; }, get players() { return ring.players.map((p) => ({ id: p.id, name: p.id !== ME && drill ? 'Çırak' : NAMES[p.id - 1], color: COLORS[p.id - 1], in: true, alive: p.alive, connected: true })); } };

// --- çalışma ---

// Çırağın yaptığı: aşırmada durmadan iter, öbürlerinde uzakta dolaşır, gerilir, atılır
function coach(r, b) {
  const me = r.byId.get(ME), dx = me.x - b.x, dy = me.y - b.y, d = hypot(dx, dy) || 1, go = (x, y, k = 1) => { const l = hypot(x, y) || 1; b.ix = (x / l) * k; b.iy = (y / l) * k; }; b.mind ??= { do: 'gez', till: r.t + 0.7, turn: 1 }; const { mind } = b;
  if (!me.alive || r.over || phase !== 'playing') return go(0, 0);
  if (drill === 'asir') return r.t < 0.5 ? go(0, 0) : go(dx, dy);
  if (mind.do === 'gez') {
    const far = d - 235, out = r.margin(b) < 95; if (out) go(-b.x, -b.y); else go((dx / d) * far * 0.02 - (dy / d) * 0.35 * mind.turn, (dy / d) * far * 0.02 + (dx / d) * 0.35 * mind.turn, 0.75);
    if (r.t > mind.till && Math.abs(far) < 45 && me.dashCd <= 0 && (Math.abs(sin(4 * Math.atan2(dy, dx))) < 0.35 || r.t > mind.till + 3)) // klavyenin sekiz yönünden birinden gelsin
      Object.assign(mind, { do: 'ger', till: r.t + (good < LEARNT ? 0.55 : 0.12 + random() * 0.5), from: r.t });
  } else if (mind.do === 'ger') { go(0, 0); if (r.t >= mind.till) { go(dx, dy); b.dashBuffer = 0.05; Object.assign(mind, { do: 'atil', till: r.t + 0.5, from: r.t }); judged = 0; } }
  else if (r.t > mind.till) { go(0, 0); if (r.t > mind.till + 0.7) Object.assign(mind, { do: 'gez', till: r.t + 0.3 + random() * 0.9, turn: random() < 0.5 ? -1 : 1 }); }
}
// Halka tam kapandığında basılır: karşılamada atılıştan biraz sonra, çalımda hemen ardından
function hint() {
  if (!drill || good >= LEARNT || phase !== 'playing') return null; const me = ring.byId.get(ME), b = ring.players[1]; if (!me.alive || !b.alive || b.air) return null;
  if (drill === 'asir') { const d = hypot(me.x - b.x, me.y - b.y); return d < 72 && ring.margin(me) < 150 ? { kind: 'ok', x: me.x - b.x, y: me.y - b.y } : null; }
  const { mind } = b; if (!mind || !['ger', 'atil'].includes(mind.do)) return null; const best = (mind.do === 'ger' ? mind.till : mind.from) + (drill === 'karsi' ? 0.15 : 0.06) - lag / 2000, k = 1 - (best - ring.t) / 0.62; if (k > 1.25) return null;
  const dx = b.x - me.x, dy = b.y - me.y, side = -dy * me.x + dx * me.y > 0 ? -1 : 1; return drill === 'karsi' ? { kind: 'halka', k, x: dx, y: dy } : { kind: 'halka', k, x: -dy * side, y: dx * side };
}

// --- akış ---

function start() {
  tour = (tour + 1) % 256; judged = 0; const n = drill ? 2 : NAMES.length;
  ring = new Ring({ players: Array.from({ length: n }, (_, i) => ({ id: i + 1, bot: i > 0 })), moves: drill ? { [drill]: true } : moves, fixed: drill && (drill === 'asir' ? 300 : 340), coach: drill && coach });
  if (drill) { const [me, b] = ring.players, a = random() * PI * 2, [r1, r2] = drill === 'asir' ? [150, 60] : [40, -200]; for (const [p, r, s] of [[me, r1, 1], [b, r2, 1]]) Object.assign(p, { x: cos(a) * r, y: sin(a) * r, fx: cos(a) * s, fy: sin(a) * s }); if (drill !== 'asir') { me.fx = -me.fx; me.fy = -me.fy; } }
  else { round++; room.round = round; }
  phase = 'countdown'; until = performance.now() + (drill ? 450 : 1500); send(true); if (steer) steer.release(); draw();
}
function choose(kind) { drill = kind; stage = kind ? 'calis' : 'mac'; good = tries = 0; if (!kind) round = won = 0; say(kind ? TASK[kind] : null, 6000); start(); }
const say = (text, ms = 1600, fine = false) => { said = text && { text, fine }; saidTill = performance.now() + ms; paint(); };
function paint() {
  const status = drill ? `${KINDS[drill]}: ${good} başarı${good >= LEARNT ? ', artık işaret yok' : ''}` : `${round}. tur, kazandığın ${won}`, me = ring?.byId.get(ME), text = said?.text ?? (!drill && me && !me.alive && phase === 'playing' ? 'Düştün. Beklemek istemezsen Boşluk: yeni tur' : null);
  const key = `${status}|${text}`; if (key === paint.key) return; paint.key = key; $('soz').replaceChildren(...[text && h('b', { class: said?.fine ? 'iyi' : '' }, text), h('span', {}, status)].filter(Boolean));
}

function send(still = false) { const s = ring.snapshot(); s.tour = tour; s.still = still; const mine = tour; if (lag) setTimeout(() => { if (mine === tour) scene.push(s); }, lag / 2); else scene.push(s); }
const act = (f) => (lag ? setTimeout(f, lag / 2) : f()), steer = setupInput({
  onMove: (x, y) => act(() => ring.setInput(ME, x, y)),
  onDash: () => { unlock(); if (!drill && phase === 'playing' && !ring.byId.get(ME).alive) return start(); act(() => { if (phase === 'playing') ring.pressDash(ME); }); },
  enabled: () => !document.activeElement?.matches('button:focus-visible'),
});

// Ekrana gelen olaylar: ses, sayaç ve çalışmanın sözü
function onEvent(e) {
  const [type, a, b, c] = e;
  if (type === 'd') play('dash'); else if (type === 'h') { play('hit', min(1, e[3] / 1000)); if (drill && drill !== 'asir' && !judged && e[4] !== undefined && [e[4], e[5]].includes(ME)) judge(); } else if (type === 'f') { play('fall'); fell(a); } else if (type === 'catch') play('yakala');
  else if (type === 'kon') play('konma'); else if (type === 'hareket') {
    play(a === 'karsi' ? 'tokmak' : 'bez'); if (b === ME) play('hey'); if (!drill) { tally[a][b === ME ? 0 : 1]++; panel(); return; }
    if (b === ME) { judged = 1; good++; say(good === LEARNT ? `${GOOD[a]} Bundan sonra işaret yok.` : GOOD[a], 1700, true); }
  }
}
// Atılış geldi, hareket olmadı: erken mi geç mi
function judge() { judged = 1; const me = ring.byId.get(ME); say(me.dashT > 0 || me.dashCd > 0.5 ? (drill === 'karsi' ? 'Erken bastın, ikiniz de savruldunuz' : 'Yakalandın. Tam yana ve biraz daha erken') : 'Geç kaldın, halka kapanınca bas', 1700); }
function fell(id) { if (drill && id === ME && drill === 'asir') say('Düştün. Boşluk\'a basarken bottan uzağa basıyor ol', 1900); }

// --- pano ---

const flick = (f) => (e) => { unlock(); if (e.detail) e.currentTarget.blur(); f(); panel(); };
function panel() {
  $('pano').replaceChildren(h('h1', {}, 'SUMO: üç hareket'), h('p', {}, 'Önce birini çalış, sonra maçta açıp kapat. Hepsi kapalıyken bugünkü SUMO oynanır.'),
    ...Object.entries(KINDS).map(([k, name]) => h('section', { class: `hareket${drill === k ? ' on' : ''}` }, h('h2', { id: `ad-${k}` }, name),
      h('button', { type: 'button', class: 'anahtar', role: 'switch', 'aria-checked': String(moves[k]), 'aria-labelledby': `ad-${k}`, onclick: flick(() => { moves[k] = !moves[k]; store(k, moves[k] ? '1' : '0'); }) }),
      h('p', {}, ...HOW[k].map((x) => (Array.isArray(x) ? h('strong', {}, x[0]) : x === 'Boşluk' ? h('kbd', {}, x) : x))),
      h('small', {}, `Maçta sen ${tally[k][0]}, botlar ${tally[k][1]}`), h('button', { type: 'button', class: 'calis', onclick: flick(() => choose(k)) }, drill === k ? 'Baştan' : 'Çalış'))),
    h('button', { type: 'button', class: 'primary', onclick: flick(() => choose(null)) }, drill ? 'Botlarla maç' : 'Maçı baştan başlat'),
    h('div', { class: 'ag', role: 'group', 'aria-label': 'Bağlantı gecikmesi' }, 'Ping', ...[[0, 'Yok'], [70, '70 ms'], [130, '130 ms']].map(([ms, text]) => h('button', { type: 'button', 'aria-pressed': String(lag === ms), onclick: flick(() => { lag = ms; store('ag', ms); scene.resync(); }) }, text))));
}

// --- müzik ---

let kit = null, master, piece = null, next = 0, jobs = null; const LOUD = 0.34;
function music() {
  const ctx = context(); if (!ctx) return; if (!kit) { kit = makeKit(ctx); master = makeMaster(ctx, LOUD); onLoud(master.duck); jobs = kit.jobs(NEEDS.sumo); }
  if (jobs.length) { const end = performance.now() + 4; while (jobs.length && performance.now() < end) jobs.shift()(); return; } if (!piece) { piece = PIECES.sumo(kit, master.input); next = ctx.currentTime + 0.1; }
  master.gain.gain.setTargetAtTime(isMuted() ? 0 : LOUD, ctx.currentTime, 0.05); piece.p.heat = drill ? 0.15 : max(0.2, scene.crowd.heat); while (next < ctx.currentTime + 0.25) next += piece.step(max(next, ctx.currentTime + 0.02));
}
addEventListener('keydown', (e) => { unlock(); if (e.code === 'KeyM') setMuted(!isMuted()); }); addEventListener('pointerdown', unlock);

// --- her kare ---

function draw(now = performance.now(), dt = 0) { scene.cue = hint(); const b = drill && ring.players[1]; scene.shaky = b && b.mind?.do === 'ger' ? b.id : null; scene.draw(now, dt, { room, meId: ME }); }
function frame(now) {
  const dt = min(0.05, (now - last) / 1000); last = now; requestAnimationFrame(frame);
  if (phase === 'countdown') { if (now >= until) phase = 'playing'; acc = 0; } else { acc += dt; while (acc >= TICK) { acc -= TICK; ring.step(); send(); } }
  if (ring.over && phase === 'playing') { phase = 'roundEnd'; until = now + (drill ? 1100 : 2600); const winner = ring.order.at(-1); room.last = { winner }; if (!drill && winner === ME) { won++; play('win'); say('Turu kazandın!', 2200, true); } }
  if (phase === 'roundEnd' && now >= until) start();
  if (said && now > saidTill) said = null; paint(); draw(now, dt); music(); warmClips(); if (floor(now / 400) !== floor((now - dt * 1000) / 400)) prepareNext('klasik');
}
await Promise.all([600, 800].map((w) => document.fonts.load(`${w} 40px "Barlow Condensed"`, 'AĞĞİşç')));
panel(); start(); say('Önce Aşırma\'yı çalış, sonra maça geç', 4500); last = performance.now(); requestAnimationFrame(frame);
globalThis.deneme = { get ring() { return ring; }, get phase() { return phase; }, get drill() { return drill; }, get good() { return good; }, tally, moves, scene, choose };
