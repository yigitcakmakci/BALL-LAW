// Yol Çalışması örneği: gündüz şantiyesinde kepçe yarışı, beş yarış. Her yarışın sonuncusu yola kalıcı bir parça koyar.
// Yarış bu tarayıcıda, beş botla döner. Oyunun public/yol/ kodunu kullanır.
import { LAPS, RACES, ROAD, Race } from '../public/yol/race.js';
import { Site } from '../public/yol/site.js';
import { Sight } from '../public/yol/sight.js';
import { Board, icon } from '../public/yol/board.js';
import { Din, readyLoops } from '../public/yol/noise.js';
import { Place } from '../public/yol/place.js';
import { WORKS, built, fit, label, refuse, spare } from '../public/yol/works.js';
import { NEEDS, PIECES } from '../public/yol/havasi.js';
import { TICK } from '../public/durak/bus.js';
import { Aim, turned, wheel } from '../public/durak/aim.js';
import { makeKit, makeMaster } from '../public/instruments.js';
import { context, isMuted, onLoud, play, prepareNext, setMuted, unlock, warmClips } from '../public/sound.js';
import { COLORS } from '../public/shared.js';
import { dot, h } from '../public/dom.js';
const { min, max, abs, sin, cos, atan2, random, floor, ceil } = Math, smooth = (t) => { const k = max(0, min(1, t)); return k * k * (3 - 2 * k); };

const root = document.getElementById('santiye'), ME = 1, NAMES = ['Ekrem', 'Sevim', 'Kadir', 'Gülten', 'Rıza'], keep = (k, v) => localStorage.setItem(k, v), saved = (k, d) => localStorage.getItem(k) ?? d;
await Promise.all([600, 800].map((w) => document.fonts.load(`${w} 40px "Barlow Condensed"`, 'AĞİışç₺')));
let color = Number(saved('durak-renk', 2)) % COLORS.length, name = saved('yol-ad', ''), way = saved('durak-tus', 'araba'), look = saved('durak-bakis', 'yan');
let works = [], round = 1, total = new Map(), order = null, race, me, board = null, noise = null, place = null, stage = 'giris', acc = 0, last = 0, dive = 1, rise = 0, skip = false, over = 0, said = null, aim = new Aim();

const crew = () => { const free = COLORS.map((_, i) => i).filter((i) => i !== color), all = [{ id: ME, name: name || 'Sen', anon: !name, color, bot: false, mine: true }, ...NAMES.map((n, i) => ({ id: i + 2, name: n, color: free[i * 2 % free.length], bot: true, mine: false }))]; return order ? order.map((id) => all.find((c) => c.id === id)) : [all[1], all[2], all[3], all[0], all[4], all[5]]; };
const settle = (k) => { for (const b of race.rigs) { const dx = b.x - b.ox, dy = b.y - b.oy, da = b.a - b.oa; if (abs(dx) + abs(dy) > 160) { b.X = b.x; b.Y = b.y; b.A = b.a; } else { b.X = b.ox + dx * k; b.Y = b.oy + dy * k; b.A = b.oa + atan2(sin(da), cos(da)) * k; } } };
function fresh() { race = new Race({ crew: crew(), works, seed: floor(random() * 1e6), clock: race?.clock ?? 0 }); me = race.byId.get(ME); for (const b of race.rigs) Object.assign(b, { ox: b.x, oy: b.y, oa: b.a, X: b.x, Y: b.y, A: b.a }); }
fresh();
const canvas = h('canvas', { class: 'yol' }); root.append(canvas); const view = new Sight(canvas, ROAD, new Site(ROAD)), dress = () => { view.behind = look === 'arka'; }; dress();
const PADS = { open: { l: 24, r: 24, t: 24, b: 24 }, cards: { l: 24, r: 24, t: 82, b: 212 } }; view.pads = PADS.open;

// --- tuşlar ---
const down = new Set(), WAYS = ['KeyW', 'ArrowUp', 'KeyS', 'ArrowDown', 'KeyA', 'ArrowLeft', 'KeyD', 'ArrowRight', 'Space', 'KeyE'], on = (...codes) => codes.some((c) => down.has(c)), typing = (e) => e.target.closest?.('input');
addEventListener('keydown', (e) => {
  unlock(); if (typing(e)) return; if (!e.repeat) { if (e.code === 'KeyM') setMuted(!isMuted()); if (e.code === 'KeyR' && stage === 'yaris') race.back(ME); if ((e.code === 'Space' || e.code === 'Enter') && stage === 'yaris' && dive < 1) skip = true; }
  if (!WAYS.includes(e.code)) return; down.add(e.code); if (stage === 'yaris' || stage === 'koy' || (e.code === 'Space' && e.repeat)) e.preventDefault(); // varışta basılı kalan boşluk düğmeye basmasın
});
addEventListener('keyup', (e) => down.delete(e.code)); addEventListener('blur', () => down.clear()); addEventListener('pointerdown', () => { unlock(); if (stage === 'yaris' && dive < 1) skip = true; });
const keys = () => { const k = { up: on('KeyW', 'ArrowUp'), down: on('KeyS', 'ArrowDown'), left: on('KeyA', 'ArrowLeft'), right: on('KeyD', 'ArrowRight') }; return { ...(way === 'yon' ? aim.read(me, look === 'arka' ? turned(k) : k) : wheel(k)), act: on('Space') && dive >= 1, horn: on('KeyE') }; };

// --- müzik ---
let kit = null, master, piece = null, next = 0, jobs = null;
function music() {
  const ctx = context(); if (!ctx) return; if (!kit) { kit = makeKit(ctx); master = makeMaster(ctx, 0.4); onLoud(master.duck); jobs = kit.jobs(NEEDS.santiye); }
  if (jobs.length) { const end = performance.now() + 4; while (jobs.length && performance.now() < end) jobs.shift()(); return; } if (!piece) { piece = PIECES.santiye(kit, master.input); next = ctx.currentTime + 0.1; }
  const live = stage === 'yaris' && race.t > 0 && !race.over; master.soft(!live); master.gain.gain.setTargetAtTime(isMuted() ? 0 : 0.4, ctx.currentTime, 0.05); piece.p.heat = live ? min(1, 0.15 + abs(me.f ?? 0) / 1500 + (me.boost > 0 ? 0.3 : 0) + (race.rigs.some((b) => b !== me && abs(b.run - me.run) < 300) ? 0.25 : 0)) : 0.12; piece.p.son = live && me.done === null && me.lap === LAPS - 1 ? 1 : 0;
}
setInterval(() => { if (!piece) return; const t = kit.ctx.currentTime; if (next < t) next = t + 0.05; while (next < t + (document.hidden ? 2 : 0.2)) next += piece.step(next); }, 50);

// --- ekranlar ---
let panel = null; const show = (el) => { panel?.remove(); panel = el; if (el) root.append(el); }, middle = (...kids) => h('div', { class: 'st-orta' }, ...kids);
const seg = (of, now, pick) => h('div', { class: 'st-sec' }, ...Object.entries(of).map(([k, t]) => h('button', { type: 'button', 'aria-pressed': String(k === now()), onclick: (e) => { pick(k); for (const b of e.currentTarget.parentNode.children) b.setAttribute('aria-pressed', String(b === e.currentTarget)); keysOf(); } }, t)));
let keyBox = null; const keysOf = () => { const ahead = way === 'araba' ? [[['W', 'S'], 'Gaz, fren'], [['A', 'D'], 'Direksiyon']] : look === 'arka' ? [[['W', 'S'], 'İleri, fren'], [['A', 'D'], 'Sola, sağa']] : [[['D', 'A'], 'İleri, fren'], [['W', 'S'], 'Yukarı, aşağı']]; keyBox.replaceChildren(...[...ahead, [['Boşluk'], 'Dolu kovayı savurur, boş kovayla öndekini kaldırır. Frenle birlikte arkana döker'], [['E', 'R'], 'Korna, yola dönüş']].map(([k, t]) => h('p', {}, h('span', {}, ...k.map((x) => h('kbd', {}, x))), h('i', { style: { fontStyle: 'normal' } }, t)))); };
function gate() {
  stage = 'giris'; board?.el.remove(); board = null; noise?.end(); noise = null; works = []; round = 1; total = new Map(); order = null; view.scrub(); view.pads = PADS.open; fresh(); view.fresh(); view.setWorks(works); rise = 0;
  const go = h('button', { type: 'button', onclick: () => start() }, 'İşe başla'), paint = h('div', { class: 'st-renk' }, ...COLORS.map((c, i) => h('button', { type: 'button', style: { '--c': c.hex }, title: c.name, 'aria-label': c.name, 'aria-pressed': String(i === color), onclick: (e) => { color = i; keep('durak-renk', i); for (const b of paint.children) b.setAttribute('aria-pressed', String(b === e.currentTarget)); fresh(); } }))); keyBox = h('dd', { class: 'tus' }); keysOf();
  const row = (t, el) => [h('dt', {}, t), el.tagName === 'DD' ? el : h('dd', {}, el)];
  show(h('div', { class: 'st-tabela' }, h('header', {}, h('h1', {}, 'Yol Çalışması'), h('p', {}, `${RACES} yarış, ${LAPS} tur. Her yarışın sonuncusu yola bir parça koyar, parça bir daha kalkmaz.`)), h('dl', {}, ...row('Yüklenici', h('input', { type: 'text', maxlength: 12, value: name, placeholder: 'Adın', 'aria-label': 'Adın', oninput: (e) => { name = e.target.value.trim(); keep('yol-ad', name); }, onkeydown: (e) => { if (e.key === 'Enter') start(); } })), ...row('Kepçe', paint), ...row('Tuşlar', seg({ araba: 'Direksiyon', yon: 'Yön tuşları' }, () => way, (k) => { way = k; keep('durak-tus', k); })), ...row('Bakış', seg({ yan: 'Yandan', arka: 'Arkadan' }, () => look, (k) => { look = k; keep('durak-bakis', k); dress(); })), ...row('Kumanda', keyBox)), go)); go.focus();
}
function start() { unlock(); show(null); board?.el.remove(); noise?.end(); fresh(); aim = new Aim(); view.fresh(); view.setWorks(works); stage = 'yaris'; acc = 0; dive = 0; rise = 0; skip = false; over = 0; said = null; board = new Board(root, race, me, view); board.el.hidden = true; noise = new Din(race, me); }
function shout(text, go) { root.querySelector('.st-say')?.remove(); const el = h('p', { class: `st-say${go ? ' go' : ''}` }, text); root.append(el); setTimeout(() => el.remove(), 800); }
const clock = (t) => { if (t === null) return 'yolda'; const q = Math.round(t * 10); return `${floor(q / 600)}:${((q % 600) / 10).toFixed(1).padStart(4, '0')}`; };
function results() {
  stage = 'fis'; for (const r of race.over) total.set(r.id, (total.get(r.id) ?? 0) + r.prize); const loser = race.over.at(-1), end = round === RACES; order = race.over.map((r) => r.id).reverse(); play('ycKase'); let left = 9;
  const go = () => { clearInterval(timer); if (end) final(); else choose(loser); }, text = end ? 'Yolun son hâli' : loser.mine ? 'Yola parça koy' : 'Devam', btn = h('button', { type: 'button', onclick: go }, text), timer = setInterval(() => { if (panel !== el) { clearInterval(timer); return; } if (--left <= 0) go(); }, 1000);
  const el = middle(h('div', { class: 'st-hakedis' }, h('h2', {}, `${round} no'lu hakediş`), h('p', {}, `Kavşak Şantiyesi, ${round}. yarış`), h('table', {}, h('tr', {}, h('th'), h('th', {}, 'Yüklenici'), h('th', {}, 'Süre'), h('th', {}, 'Vurduğu'), h('th', {}, 'Para'), h('th', {}, 'Kasa')), ...race.over.map((r) => h('tr', { class: r.mine ? 'me' : r === loser ? 'son' : '' }, h('td', {}, `${r.place}.`), h('td', {}, dot(r.color), r.name), h('td', {}, clock(r.time)), h('td', {}, String(r.hits)), h('td', {}, `${r.prize} ₺`), h('td', {}, `${total.get(r.id)} ₺`)))), h('p', { class: 'dip' }, end ? 'Yol trafiğe kapandı.' : loser.mine ? 'Sonuncusun: yola kalıcı bir parça koyacaksın.' : `Sonuncu ${loser.name} yola bir parça koyacak.`), btn)); show(el); setTimeout(() => btn.focus(), 700); setTimeout(() => { view.pads = end ? PADS.open : PADS.cards; }, 120);
}
function choose(loser) { show(null); stage = 'koy'; view.bits.length = view.junk.length = 0; board?.el.remove(); board = null; noise?.end(); noise = null; const b = race.byId.get(loser.id); view.pads = PADS.cards; const pool = Object.keys(WORKS).filter((k) => !works.some((p) => p.kind === k)), kinds = Array.from({ length: 3 }, () => pool.splice(floor(random() * pool.length), 1)[0]), owner = { id: b.id, name: b.name, color: b.color, mine: !!b.mine, anon: !!b.anon }, total = b.mine ? 15 : 3.8, from = performance.now(), left = () => 1 - (performance.now() - from) / 1000 / total; let shown = null;
  const close = (q) => { if (!place) return; clearInterval(clock); place.end(); put(built(q, works.length + 1, owner)); }, tell = (m) => { shown = m; if (m.put) close(fit(ROAD, kinds[m.i], m.s, m.off)); }, look = () => { const i = floor(random() * 3), q = spare(ROAD, works, kinds[i], random); shown = { i, s: q.s, off: q.off }; place.aim(shown); };
  let shows = 0; const clock = setInterval(() => { if (!place) return clearInterval(clock); if (!b.mine && left() < 0.95 - shows * 0.26 && shows < 3) { shows++; look(); } if (left() <= 0) close(shown && !refuse(ROAD, works, fit(ROAD, kinds[shown.i], shown.s, shown.off)) ? fit(ROAD, kinds[shown.i], shown.s, shown.off) : spare(ROAD, works, kinds[0], random)); }, 100);
  place = new Place({ root, canvas, view, race, owner, kinds, left, tell }); }
function put(p) { place = null; works = [...works, p]; race.works = works; view.setWorks(works); play('ycKoy'); const q = ROAD.at(p.s); for (let i = 0; i < 16; i++) view.puff(q.x + (random() - 0.5) * WORKS[p.kind].len, q.y + (random() - 0.5) * 200, 8, 1, { v: 120, up: 60, life: 1, r: 26, grow: 60, col: [0.9, 0.86, 0.8, 0.5], cell: 30, soft: true }); const el = h('p', { class: 'st-kondu' }, dot(p.owner.color), label(p)); show(el); round++; setTimeout(() => { if (stage === 'koy') start(); }, 1500); }
function final() {
  stage = 'son'; board?.el.remove(); board = null; noise?.end(); noise = null; const all = race.rigs.map((b) => ({ ...b, sum: total.get(b.id) })).sort((a, b) => b.sum - a.sum), WORD = { rampa: 'uçuş', cukur: 'düşen', yag: 'kayan', gise: 'kırılan bariyer', kasis: 'sarsılan', tabela: 'savrulan', iskele: 'takılan', bant: 'geri giden' };
  const pic = (list, cap) => h('figure', {}, view.photo(1120, 700, list), h('figcaption', {}, cap));
  show(middle(h('div', { class: 'st-son' }, h('h2', {}, all[0].mine ? 'İhale senin' : `İhale ${all[0].name} şantiyesinin`), h('div', { class: 'st-resim' }, pic(null, 'Proje'), pic(works, 'Uygulama')), h('div', { class: 'st-iki' }, h('ol', {}, ...all.map((b, i) => h('li', { class: b.mine ? 'me' : '' }, h('b', {}, `${i + 1}.`), dot(b.color), h('span', {}, b.name), h('i', {}, `${b.sum} ₺`)))), h('ol', { class: 'st-parca' }, ...works.map((p) => h('li', {}, h('b', { style: { '--c': COLORS[p.owner.color].hex } }, String(p.id)), h('img', { src: icon(p), alt: '' }), h('span', {}, label(p)), h('i', {}, `${p.caught ?? 0} ${WORD[p.kind]}`))))), h('button', { type: 'button', onclick: () => gate() }, 'Yeni ihale')))); setTimeout(() => panel?.querySelector('.st-son > button')?.focus(), 500);
}

// --- kare ---
function step() { for (const b of race.rigs) { b.ox = b.x; b.oy = b.y; b.oa = b.a; } if (stage !== 'yaris' || race.over) { race.idle(); return; } race.input(ME, keys()); race.step(); for (const e of race.events.splice(0)) { view.hear(e, race, ME); board?.hear(e); noise?.hear(e); } }
let slow = 0, seen = 0, ready = 0;
function frame(now) {
  const real = (now - last) / 1000, dt = min(0.05, max(0.001, real)); last = now; requestAnimationFrame(frame); if (globalThis.dur) return; // sıradaki kare baştan istenir: bir hata yarışı dondurmasın
  acc += dt; while (acc >= TICK) { step(); acc -= TICK; } settle(race.over ? 1 : acc / TICK);
  if (stage === 'yaris') {
    if (dive < 1) { dive = min(1, dive + (dt / 2.2) * (skip ? 9 : 1)); if (skip) race.t = max(race.t, -1.3); }
    const c = race.t < 0 && race.t > -3 ? ceil(-race.t) : race.t >= 0 && race.t < 0.5 ? 0 : null; if (c !== said && c !== null) { shout(c || 'Bas gaza!', c === 0); play(c ? 'sdBip' : 'sdBasla'); } if (c !== null) said = c; if (race.over && (over += dt) > 0.9) results();
  }
  if (stage === 'koy') { rise = min(1, rise + dt / 0.9); place?.update(dt); } const wide = stage === 'yaris' ? 1 - smooth(dive) : stage === 'koy' ? smooth(rise) : stage === 'son' ? 1 : 0, done = me.done !== null || race.over;
  view.look(me, dt, stage === 'giris' ? { near: 0.62, at: 0.66 } : done && stage !== 'koy' ? { near: 0.25, at: 0.42 } : {}); view.draw(race, me, dt, { wide, ghost: wide >= 1 ? place?.ghost : null, crew: stage === 'yaris', names: stage !== 'son' }); if (wide >= 1) view.air(dt); if (board && (stage !== 'yaris' || dive >= 0.55)) { board.el.hidden = !!race.over; board.update(dt); } if (stage !== 'yaris' || wide > 0.5) view.prepare(); if (stage === 'fis' || stage === 'giris') view.picture();
  if (context()) { if (stage === 'yaris') noise?.update(); warmClips(1.5); readyLoops(); music(); if ((stage !== 'yaris' || race.t < 0) && ++ready % 5 === 0) prepareNext(ready % 15 ? 'yol' : 'durak'); } // kısa sesler yarış başlamadan hazır olsun
  // Yavaş bilgisayarda çözünürlük kendiliğinden düşer
  if (stage === 'yaris' && dive >= 1 && real < 0.2 && !document.hidden) { slow = slow * 0.97 + real * 0.03; if (++seen > 150 && slow > 0.0235 && view.quality > 0.55) { view.quality -= 0.15; seen = 0; } }
}
gate(); last = performance.now(); requestAnimationFrame(frame);
globalThis.yol = { view, ROAD, get race() { return race; }, get me() { return me; }, get stage() { return stage; }, get place() { return place; }, get works() { return works; }, set works(v) { works = v; view.setWorks(v); }, get round() { return round; }, get dive() { return dive; }, down, start, results, final, step, settle, robot(v = true) { me.bot = v; }, ilerle(sec) { for (let i = 0; i < sec * 60 && !race.over; i++) step(); settle(1); } };
