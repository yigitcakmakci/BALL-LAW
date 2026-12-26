// Son Durak örneği: yarış bu tarayıcıda, yedi bot şoförle döner. Beğenilirse aynı dosyalar (public/durak) oyuna bağlanır.
import { COUNT, Race, trainOf } from '../public/durak/race.js';
import { View } from '../public/durak/view.js';
import { Flat } from '../public/durak/flat.js';
import { City } from '../public/durak/city.js';
import { Hud, face } from '../public/durak/hud.js';
import { Noise, readyLoops } from '../public/durak/noise.js';
import { NEEDS, PIECES } from '../public/durak/radyo.js';
import { DURAK_WHAT, DURAK_WHO, lawText } from '../public/durak/rules.js';
import { TICK } from '../public/durak/bus.js';
import { Aim } from '../public/durak/aim.js';
import { makeKit, makeMaster } from '../public/instruments.js';
import { context, isMuted, onLoud, play, setMuted, unlock, warmClips } from '../public/sound.js';
import { COLORS } from '../public/shared.js';
import { dot, h } from '../public/dom.js';
const { min, max, abs, sin, cos, atan2, random, floor, ceil } = Math;

const root = document.getElementById('durak'), ME = 1, MAX = 5, NAMES = ['Virajcı Ekrem', 'Kaptan Sevim', 'Kestirme Kadir', 'Abla Gülten', 'Roket Rıza', 'Şoför Nuri', 'Gazcı Melek'];
await Promise.all([600, 800].map((w) => document.fonts.load(`${w} 40px "Barlow Condensed"`, 'AĞĞİşç₺')));
let color = Number(localStorage.getItem('durak-renk') ?? 2) % COLORS.length, laws = [], seq = 0, trip = 1, race, me, hud = null, noise = null, stage = 'garaj', acc = 0, last = 0, total = new Map(), spin = 0;
const crew = () => { const free = COLORS.map((_, i) => i).filter((i) => i !== color); return [...NAMES.map((name, i) => ({ id: i + 2, name, color: free[i], bot: true })).slice(0, 4), { id: ME, name: 'Sen', color, bot: false }, ...NAMES.map((name, i) => ({ id: i + 2, name, color: free[i], bot: true })).slice(4)]; };
const fresh = () => { race = new Race({ crew: crew(), rules: laws, seed: floor(random() * 1e6) }); me = race.byId.get(ME); for (const b of [...race.buses, ...race.cars]) Object.assign(b, { ox: b.x, oy: b.y, oa: b.a }); };
fresh();

// --- iki görüntü: 2D (oyunun çizimiyle) ve 3D. Yarış aynıdır, yalnızca çizen değişir ---
const city = new City(race.road), made = {}; let look = localStorage.getItem('durak-gorunum') === '3d' ? '3d' : '2d', view, hold = 0;
function draw(kind) { if (!made[kind]) { const canvas = h('canvas', { class: 'yol' }); made[kind] = kind === '3d' ? new View(canvas, race.road, { city }) : new Flat(canvas, race.road, city); root.prepend(canvas); } return made[kind]; }
function show2(kind) {
  let next; try { next = draw(kind); } catch { hud?.note1('Bu tarayıcı 3D çizemiyor', 'kotu'); return; } view = next; look = kind; localStorage.setItem('durak-gorunum', kind); for (const [k, v] of Object.entries(made)) v.canvas.hidden = k !== kind; root.classList.toggle('duz', kind === '2d'); view.fresh(); aim = new Aim();
  if (hud) { hud.view = view; hud.fit(); } if (stage === 'yaris' && !race.over && race.t > -1) { hold = 1.3; root.querySelector('.sd-gec')?.remove(); const el = h('div', { class: 'sd-panel sd-gec' }, h('b', {}, kind.toUpperCase()), h('div', { class: 'sd-keys' }, ...rows(driving()))); root.append(el); setTimeout(() => el.remove(), 1500); }
}

// --- tuşlar ---
// Garajda seçilir. yon: basılan yön gidilen yöndür, öbür modlardaki gibi (yalnızca 2D'de). araba: W gaz, A ve D direksiyon
const down = new Set(), WAYS = ['KeyW', 'ArrowUp', 'KeyS', 'ArrowDown', 'KeyA', 'ArrowLeft', 'KeyD', 'ArrowRight', 'Space', 'KeyE'], on = (...codes) => codes.some((c) => down.has(c)); let way = localStorage.getItem('durak-tus') === 'araba' ? 'araba' : 'yon', aim = new Aim();
const byWay = () => look === '2d' && way === 'yon';
addEventListener('keydown', (e) => {
  if (!e.repeat) { if (e.code === 'KeyM') setMuted(!isMuted()); if (e.code === 'KeyV') show2(look === '2d' ? '3d' : '2d'); if (e.code === 'KeyR' && stage === 'yaris') { race.back(ME); aim = new Aim(); } }
  if (!WAYS.includes(e.code)) return; down.add(e.code); if (stage === 'yaris' || (e.code === 'Space' && e.repeat)) e.preventDefault(); // varışta basılı kalan boşluk düğmeye basmasın
});
addEventListener('keyup', (e) => down.delete(e.code)); addEventListener('blur', () => down.clear()); addEventListener('pointerdown', () => unlock()); addEventListener('keydown', () => unlock());
function keys() {
  const k = { up: on('KeyW', 'ArrowUp'), down: on('KeyS', 'ArrowDown'), left: on('KeyA', 'ArrowLeft'), right: on('KeyD', 'ArrowRight') };
  return { ...(byWay() ? aim.read(me, k) : { gas: k.up, brake: k.down, steer: (k.right ? 1 : 0) - (k.left ? 1 : 0) }), boost: on('Space'), horn: on('KeyE') };
}

// --- müzik ---
let kit = null, master, piece = null, next = 0, jobs = null;
function radio() {
  const ctx = context(); if (!ctx) return; if (!kit) { kit = makeKit(ctx); master = makeMaster(ctx, 0.42); onLoud(master.duck); jobs = kit.jobs(NEEDS.yaris); master.soft(true); }
  if (jobs.length) { const end = performance.now() + 4; while (jobs.length && performance.now() < end) jobs.shift()(); return; } if (!piece) { piece = PIECES.yaris(kit, master.input); next = ctx.currentTime + 0.1; }
  master.gain.gain.setTargetAtTime(isMuted() ? 0 : 0.42, ctx.currentTime, 0.05); const v = abs(me.f ?? 0); piece.p.heat = stage === 'yaris' && race.t > 0 ? min(1, 0.2 + v / 1400 + (me.boost > 0 ? 0.3 : 0) + (race.buses.some((b) => b !== me && abs(b.s - me.s) < 260) ? 0.2 : 0)) : 0.15; piece.p.son = stage === 'yaris' && me.done === null && me.s > race.road.finish - 5200 ? 1 : 0;
}
setInterval(() => { if (!piece) return; const t = kit.ctx.currentTime; if (next < t) next = t + 0.05; while (next < t + (document.hidden ? 2 : 0.2)) next += piece.step(next); }, 50);

// --- ekranlar ---
let panel = null; const show = (el) => { panel?.remove(); panel = el; if (el) root.append(el); };
const REST = [[['Boşluk'], 'Gaza abanır. Trafikten sıyrıldıkça dolar'], [['E'], 'Korna: öndekiler kenara çekilir'], [['R'], 'Sıkışınca yola döner'], [['V'], '2D ile 3D arasında geçer']];
const DRIVE = { yon: [[['D'], 'Sağa: gaz'], [['A'], 'Sola: fren, sonra geri'], [['W', 'S'], 'Yukarı, aşağı (D ile A birlikte: yan yan kay)']], araba: [[['W', 'S'], 'Gaz, fren ve geri'], [['A', 'D'], 'Direksiyon (gazla birlikte fren: yan yan kay)']] }, driving = () => DRIVE[byWay() ? 'yon' : 'araba'];
const rows = (list) => list.flatMap(([k, t]) => [h('span', {}, ...k.flatMap((x) => [h('kbd', {}, x), ' '])), h('span', { style: { 'white-space': 'normal' } }, t)]);
function garage() {
  stage = 'garaj'; hud?.el.remove(); hud = null; noise?.end(); noise = null; master?.soft(true);
  const go = h('button', { type: 'button', onclick: () => start() }, 'Direksiyona geç'), paint = h('div', { class: 'sd-renk' }, ...COLORS.map((c, i) => h('button', { type: 'button', style: { '--c': c.hex }, title: c.name, 'aria-label': c.name, 'aria-pressed': String(i === color), onclick: (e) => { color = i; localStorage.setItem('durak-renk', i); for (const b of paint.children) b.setAttribute('aria-pressed', String(b === e.currentTarget)); fresh(); } })));
  show(h('div', { class: 'sd-panel sd-garaj' }, h('div', {}, h('h1', {}, 'Son Durak'), h('p', { class: 'hat' }, 'İlk varan kazanır. Yolcu taşıyan yolunu bulur.')), h('ol', { class: 'sd-duraklar' }, ...['Garaj', 'Meydan', 'Çarşı', 'Köprü', 'Lunapark', 'İskele'].map((x) => h('li', {}, x))), h('div', { class: 'sd-iki', role: 'group', 'aria-label': 'Görüntü' }, ...['2d', '3d'].map((k) => h('button', { type: 'button', 'aria-pressed': String(k === look), onclick: () => { show2(k); garage(); } }, k.toUpperCase()))), h('div', { class: 'sd-keys' }, ...rows([...driving(), ...REST])), look === '2d' ? h('button', { type: 'button', class: 'sd-tus', onclick: () => { way = way === 'yon' ? 'araba' : 'yon'; localStorage.setItem('durak-tus', way); garage(); } }, way === 'yon' ? 'Tuşları değiştir: W gaz, A ve D direksiyon olsun' : 'Tuşları değiştir: bastığım yöne gitsin') : '', h('p', {}, 'Durağa yavaş yanaşırsan yolcu biner; ineceği durakta indirirsen parasını verir. Yolcu dolmuşu ağırlaştırır. Rakibine sertçe vurursan yolcusu sana geçer.'), paint, go)); go.focus();
}
function start() {
  unlock(); show(null); hud?.el.remove(); noise?.end(); fresh(); aim = new Aim(); stage = 'yaris'; acc = 0; spin = 0; hold = 0; view.fresh(); hud = new Hud(root, race, me, view); noise = new Noise(race, me); noise.train = trainOf; master?.soft(false); lastSay = null;
}
let lastSay = null;
function shout(text, big = false) { root.querySelector('.sd-say')?.remove(); const el = h('p', { class: `sd-say pat` }, text); el.style.color = big ? '#7dff9b' : '#fff3dc'; root.append(el); setTimeout(() => el.remove(), 800); }
function results() {
  stage = 'son'; for (const r of race.over) total.set(r.id, (total.get(r.id) ?? 0) + r.total); const loser = race.over.at(-1), mine = loser.id === ME, time = (t) => (t === null ? 'yolda kaldı' : `${floor(t / 60)}:${String((t % 60).toFixed(1)).padStart(4, '0')}`);
  const btn = h('button', { type: 'button', onclick: () => (mine ? write() : bot(loser)) }, mine ? 'Yasayı sen yazıyorsun' : `Yasayı ${loser.name} yazıyor`);
  show(h('div', { class: 'sd-son' }, h('div', { class: 'sd-fis' }, h('h2', {}, `${trip}. sefer`), h('p', {}, 'SAHİL HATTI · GARAJ-İSKELE'), h('table', {}, h('tr', {}, h('th'), h('th', {}, 'Şoför'), h('th', {}, 'süre'), h('th', {}, 'yol'), h('th', {}, 'toplam')), ...race.over.map((r) => h('tr', { class: r.id === ME ? 'me' : r === loser ? 'son' : '' }, h('td', {}, `${r.place}.`), h('td', {}, dot(r.color), r.name), h('td', {}, time(r.time)), h('td', {}, `${r.fares}`), h('td', {}, `${r.total} ₺`)))), h('p', {}, `Kasan: ${total.get(ME)} ₺`), btn))); setTimeout(() => btn.focus(), 900);
}
const deal = (set, n) => { const l = Object.keys(set); return Array.from({ length: n }, () => l.splice(floor(random() * l.length), 1)[0]); };
const pass = (who, what, by) => { laws = [...laws, { id: ++seq, who, what, owner: by }].slice(-MAX); trip++; play('stamp'); };
function write() {
  let who = null, what = null; const out = h('output', {}, 'İki kart seç.'), ok = h('button', { type: 'button', disabled: true, onclick: () => { pass(who, what, ME); start(); } }, 'Mühürle ve yola çık');
  const row = (set, pick) => h('div', { class: 'sira' }, ...deal(set, 3).map((k) => h('button', { type: 'button', class: 'kart', 'aria-pressed': 'false', onclick: (e) => { for (const b of e.currentTarget.parentNode.children) b.setAttribute('aria-pressed', String(b === e.currentTarget)); pick(k); out.textContent = `Madde ${laws.length + 1}: ${who ? DURAK_WHO[who].text : '…'} ${what ? DURAK_WHAT[what].text : '…'}`; ok.disabled = !(who && what); } }, set[k].text, h('small', {}, set[k].hint))));
  show(h('div', { class: 'sd-son' }, h('div', { class: 'sd-panel sd-yaz' }, h('h2', {}, 'Son sıradaydın, kuralı sen koyarsın'), row(DURAK_WHO, (k) => { who = k; }), row(DURAK_WHAT, (k) => { what = k; }), out, ok)));
}
function bot(r) { let who, what; do { [who] = deal(DURAK_WHO, 1); [what] = deal(DURAK_WHAT, 1); } while (laws.some((l) => l.who === who && l.what === what)); pass(who, what, r.id); show(h('div', { class: 'sd-son' }, h('div', { class: 'sd-panel sd-yaz' }, h('h2', {}, `${r.name} yasasını yazdı`), h('output', {}, `Madde ${laws.length}: ${lawText({ who, what })}`), h('button', { type: 'button', onclick: () => start() }, 'Yola çık')))); panel.querySelector('button').focus(); }

// --- kare ---
const bodies = () => [...race.buses, ...race.cars], events = () => { for (const e of race.events.splice(0)) { if (stage === 'yaris') { view.hear(e, race, ME); hud?.hear(e); noise?.hear(e); } } };
function step() { for (const b of bodies()) { b.ox = b.x; b.oy = b.y; b.oa = b.a; } if (stage === 'garaj') { race.tick++; race.moveCars(); return; } race.input(ME, keys()); race.step(); events(); }
const settle = (k) => { for (const b of bodies()) { const dx = b.x - b.ox, dy = b.y - b.oy, da = b.a - b.oa; if (abs(dx) + abs(dy) > 160) { b.X = b.x; b.Y = b.y; b.A = b.a; } else { b.X = b.ox + dx * k; b.Y = b.oy + dy * k; b.A = b.oa + atan2(sin(da), cos(da)) * k; } } };
let slow = 0, seen = 0;
function frame(now) {
  const real = (now - last) / 1000, dt = min(0.05, max(0.001, real)); last = now; requestAnimationFrame(frame); if (globalThis.dur) return; // sıradaki kare baştan istenir: bir hata yarışı dondurmasın
  if (hold > 0) hold -= dt; else if (!race.over) { acc += dt; while (acc >= TICK) { step(); acc -= TICK; } } settle(race.over ? 1 : acc / TICK);
  if (stage === 'yaris') { const c = race.t < 0 && race.t > -3 ? ceil(-race.t) : race.t >= 0 && race.t < 0.5 ? 0 : null; if (c !== lastSay && c !== null) { shout(c || 'Bas gaza!', c === 0); play(c ? 'sdBip' : 'sdBasla'); } if (c !== null) lastSay = c; if (race.over && !panel) { spin = 0; results(); } }
  const idle = stage === 'garaj'; if (idle || me.done !== null || race.over) spin += dt * (idle ? 0.11 : 0.22); const intro = stage === 'yaris' && race.t < -0.4 ? min(1, (-0.4 - race.t) / (COUNT - 0.6)) : 0, e = intro * intro * (3 - 2 * intro);
  view.look(me, dt, idle ? { near: 1, at: 0.6, orbit: { a: 2.5 + sin(spin) * 0.5, d: 330, h: 150, ahead: 40 } } : me.done !== null || race.over ? { near: 0.3, at: race.over ? 0.84 : 0.46, orbit: { a: spin * 1.4, d: 420, h: 250, ahead: 60 } } : e > 0 ? { near: e, at: 0.27 + e * 0.2, orbit: { a: e * 1.5, d: 348 - e * 90, h: 292 - e * 170, ahead: 215 - e * 150 } } : {});
  view.draw(race, me, dt, { rear: stage === 'yaris' }); hud?.update(dt); if (context()) { noise?.update(); warmClips(1.5); readyLoops(); radio(); }
  // Yavaş bilgisayarda çözünürlük kendiliğinden düşer
  if (real < 0.2 && !document.hidden) { slow = slow * 0.97 + real * 0.03; if (++seen > 150 && slow > 0.0235 && view.quality > 0.55) { view.quality -= 0.15; seen = 0; } }
}
addEventListener('resize', () => hud?.fit()); show2(look); garage(); last = performance.now(); requestAnimationFrame(frame); void face;
globalThis.sahne = { get view() { return view; }, show2, get race() { return race; }, get me() { return me; }, get hud() { return hud; }, get stage() { return stage; }, get laws() { return laws; }, set laws(v) { laws = v; }, start, garage, results, write, down, keys, step, settle, robot() { const { Driver } = race.drivers[0] ? { Driver: race.drivers[0].constructor } : {}; me.bot = true; race.drivers.push(new Driver(race, me, random)); }, ilerle(sec) { for (let i = 0; i < sec * 60 && !race.over; i++) step(); settle(1); } };
