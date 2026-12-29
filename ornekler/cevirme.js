// Çevirme örneği: geceler bu tarayıcıda, beş bot şoförle döner. Beğenilirse aynı dosyalar (public/cevirme) oyuna bağlanır.
import { Chase } from '../public/cevirme/chase.js';
import { Night } from '../public/cevirme/view.js';
import { Scene } from '../public/cevirme/scene.js';
import { theTown } from '../public/cevirme/map.js';
import { Hud, badge } from '../public/cevirme/hud.js';
import { Noise, readyLoops } from '../public/cevirme/noise.js';
import { NEEDS, PIECES } from '../public/cevirme/kacak.js';
import { ride } from '../public/cevirme/ride.js';
import { CEVIRME_WHAT, CEVIRME_WHO, COUNT, LAST, lawText } from '../public/cevirme/rules.js';
import { TICK } from '../public/durak/bus.js';
import { Compass, wheel } from '../public/durak/aim.js';
import { makeKit, makeMaster } from '../public/instruments.js';
import { context, isMuted, onLoud, play, setMuted, unlock, warmClips } from '../public/sound.js';
import { COLORS } from '../public/shared.js';
import { dot, h } from '../public/dom.js';
const { min, max, abs, sin, cos, atan2, random, floor, ceil } = Math;

const root = document.getElementById('cevirme'), ME = 1, MAX = 6, NAMES = ['Virajcı Ekrem', 'Kaptan Sevim', 'Kestirme Kadir', 'Abla Gülten', 'Roket Rıza'], NIGHTS = NAMES.length + 1;
await Promise.all([600, 800].map((w) => document.fonts.load(`${w} 40px "Barlow Condensed"`, 'AĞĞİşç₺')));
const saved = (k, d) => Number(localStorage.getItem(k) ?? d); let color = saved('cevirme-renk', 2) % COLORS.length, way = localStorage.getItem('durak-tus') === 'yon' ? 'yon' : 'araba', chief = saved('cevirme-rol', 0);
let laws = [], seq = 0, night = 1, race, me, hud = null, noise = null, stage = 'giris', acc = 0, last = 0, total = new Map(), aim = new Compass(), tour = 0;
const crew = () => { const free = COLORS.map((_, i) => i).filter((i) => i !== color); return [{ id: ME, name: 'Sen', color, bot: false }, ...NAMES.map((name, i) => ({ id: i + 2, name, color: free[(i * 2 + 1) % free.length], bot: true }))]; };
// Zabıtalık sırayla herkese gelir; ilki seçime göre sende ya da sen ikinci gecede olursun
const chiefOf = (n) => { const turn = chief ? [1, 3, 5, 2, 4, 6] : [2, 1, 4, 3, 6, 5]; return turn[(n - 1) % turn.length]; };
const fresh = () => { race = new Chase({ crew: crew(), cop: chiefOf(night), rules: laws, seed: floor(random() * 1e6), power: night === NIGHTS ? 2 : 1 }); me = race.byId.get(ME); for (const b of [...race.rides, ...race.cars]) Object.assign(b, { ox: b.x, oy: b.y, oa: b.a }); };
fresh();

const canvas = h('canvas', { class: 'yol' }), view = new Night(canvas, theTown(), new Scene(theTown())); root.append(canvas);

// --- tuşlar ---
const down = new Set(), WAYS = ['KeyW', 'ArrowUp', 'KeyS', 'ArrowDown', 'KeyA', 'ArrowLeft', 'KeyD', 'ArrowRight', 'Space', 'KeyE'], on = (...codes) => codes.some((c) => down.has(c));
addEventListener('keydown', (e) => {
  if (!e.repeat) { if (e.code === 'KeyM') setMuted(!isMuted()); if (e.code === 'KeyR' && stage === 'gece') race.back(ME); }
  if (!WAYS.includes(e.code)) return; down.add(e.code); if (stage === 'gece' || (e.code === 'Space' && e.repeat)) e.preventDefault();
});
addEventListener('keyup', (e) => down.delete(e.code)); addEventListener('blur', () => down.clear()); addEventListener('pointerdown', () => unlock()); addEventListener('keydown', () => unlock());
const keys = () => { const k = { up: on('KeyW', 'ArrowUp'), down: on('KeyS', 'ArrowDown'), left: on('KeyA', 'ArrowLeft'), right: on('KeyD', 'ArrowRight') }; return { ...(way === 'yon' ? aim.read(me, k) : wheel(k)), boost: on('Space'), horn: on('KeyE') }; };

// --- müzik ---
let kit = null, master, piece = null, next = 0, jobs = null;
function music() {
  const ctx = context(); if (!ctx) return; if (!kit) { kit = makeKit(ctx); master = makeMaster(ctx, 0.42); onLoud(master.duck); jobs = kit.jobs(NEEDS.kacak); }
  if (jobs.length) { const end = performance.now() + 4; while (jobs.length && performance.now() < end) jobs.shift()(); return; } if (!piece) { piece = PIECES.kacak(kit, master.input); next = ctx.currentTime + 0.1; }
  master.gain.gain.setTargetAtTime(isMuted() ? 0 : 0.42, ctx.currentTime, 0.05); piece.p.heat = stage === 'gece' && race.t > 0 ? tension(race, me, view) : 0.12; piece.p.son = stage === 'gece' && race.t > race.night - LAST ? 1 : 0;
}
// Müziğin telaşı: zabıta yaklaştıkça ve halka doldukça artar; zabıtada, peşindeki kaçağa göre
const tension = (r, b, v) => (b.cop ? 0.3 + 0.65 * max(0, ...r.buses.map((q) => (q.close ? 0.5 + q.ring / 2 : 0))) : min(1, 0.14 + v.dread * 0.6 + (b.close ? 0.3 : 0)));
setInterval(() => { if (!piece) return; const t = kit.ctx.currentTime; if (next < t) next = t + 0.05; while (next < t + (document.hidden ? 2 : 0.2)) next += piece.step(next); }, 50);

// --- ekranlar ---
let panel = null; const show = (el) => { panel?.remove(); panel = el; if (el) root.append(el); };
const keyList = () => [...(way === 'yon' ? [[['W', 'A', 'S', 'D'], 'Bastığın yöne gidersin']] : [[['W'], 'Gaz'], [['A', 'D'], 'Direksiyon'], [['S'], 'Fren, sonra geri (W ile birlikte: yan yan kay)']]), [['Boşluk'], 'Dolmuşta "Çökün!", zabıtada çevirme kurar'], [['E'], 'Korna: öndekiler kenara çekilir'], [['R'], 'Sıkışınca yola döndürür']];
const rows = () => keyList().flatMap(([k, t]) => [h('span', {}, ...k.flatMap((x) => [h('kbd', {}, x), ' '])), h('span', {}, t)]);
function pickRow(name, list, now, set) { return h('div', { class: 'cv-sec', role: 'group', 'aria-label': name }, ...list.map(([v, text]) => h('button', { type: 'button', 'aria-pressed': String(v === now), onclick: () => { set(v); front(); } }, text))); }
function front() {
  stage = 'giris'; tour = 0; night = 1; laws = []; total = new Map(); hud?.el.remove(); hud = null; noise?.end(); noise = null; fresh();
  const paint = h('div', { class: 'cv-renk' }, ...COLORS.map((c, i) => h('button', { type: 'button', style: { '--c': c.hex }, title: c.name, 'aria-label': c.name, 'aria-pressed': String(i === color), onclick: (e) => { color = i; localStorage.setItem('cevirme-renk', i); for (const b of paint.children) b.setAttribute('aria-pressed', String(b === e.currentTarget)); fresh(); } })));
  const go = h('button', { type: 'button', onclick: () => { unlock(); show(null); ride({ crew: crew(), me: crew()[0], note: `Bu gecenin zabıtası: ${race.cop.name}` }, () => start()); } }, 'Geceye çık');
  show(h('div', { class: 'cv-giris' }, h('div', {}, h('h1', {}, 'Çevirme'), h('p', { class: 'alt' }, 'Biriniz zabıta, gerisi dolmuş.')), h('p', { class: 'kural' }, 'Duraktan al, gideceği yere bırak. ', h('b', {}, 'Altısı oturur, fazlası ayakta gider'), ' ve ayakta yolcu yasaktır. Zabıta dibinde durursa cezayı yazar; Boşluk herkesi çöktürür, üç saniye görünmezler.'), h('div', { class: 'cv-tuslar' }, ...rows()), pickRow('Tuşlar', [['araba', 'Direksiyon'], ['yon', 'Yön tuşları']], way, (v) => { way = v; localStorage.setItem('durak-tus', v); }), pickRow('İlk gece', [[0, 'İlk gece dolmuş'], [1, 'İlk gece zabıta']], chief, (v) => { chief = v; localStorage.setItem('cevirme-rol', v); }), paint, go)); go.focus();
}
let lastSay = null;
function start() { show(null); hud?.el.remove(); noise?.end(); fresh(); stage = 'gece'; acc = 0; aim = new Compass(); view.fresh(); view.cam = null; hud = new Hud(root, race, me, view); noise = new Noise(race, me); lastSay = null; }
function shout(text, go = false) { root.querySelector('.cv-say')?.remove(); const el = h('p', { class: `cv-say${go ? ' go' : ''}` }, text); root.append(el); setTimeout(() => el.remove(), 800); }
function results() {
  stage = 'son'; for (const r of race.over) total.set(r.id, (total.get(r.id) ?? 0) + r.cash); const loser = race.over.at(-1), mine = loser.id === ME, end = night === NIGHTS, sum = (id) => `${total.get(id)} ₺`;
  const btn = h('button', { type: 'button', onclick: () => (end ? front() : mine ? write() : bot(loser)) }, end ? 'Baştan başla' : mine ? 'Yasayı sen yazıyorsun' : `Yasayı ${loser.name} yazıyor`), list = end ? [...race.over].sort((a, b) => total.get(b.id) - total.get(a.id)) : race.over;
  show(h('div', { class: 'cv-orta' }, h('div', { class: 'cv-defter' }, h('h2', {}, end ? 'Geceler bitti' : `${night}. gece`), h('p', {}, end ? 'Kasası en dolu olan kazanır.' : 'Gün ağardı, defterler kapandı.'), h('table', {}, h('tr', {}, ...['', 'Şoför', 'yolcu', 'ceza', 'bu gece', 'kasa'].map((x) => h('th', {}, x))), ...list.map((r, i) => h('tr', { class: r.id === ME ? 'me' : r === loser && !end ? 'son' : '' }, h('td', {}, `${i + 1}.`), h('td', {}, dot(r.color), r.name, r.cop && badge()), h('td', {}, r.cop ? '–' : String(r.tally.dropped)), h('td', {}, r.cop ? `${r.tally.fined} kesti` : String(r.tally.caught)), h('td', {}, `${r.cash} ₺`), h('td', {}, sum(r.id))))), btn))); setTimeout(() => btn.focus(), 900);
}
const deal = (set, n) => { const l = Object.keys(set); return Array.from({ length: n }, () => l.splice(floor(random() * l.length), 1)[0]); };
const pass = (who, what, by) => { laws = [...laws, { id: ++seq, who, what, owner: by }].slice(-MAX); night++; play('stamp'); };
function write() {
  let who = null, what = null; const out = h('output', {}, 'İki kart seç.'), ok = h('button', { type: 'button', disabled: true, onclick: () => { pass(who, what, ME); start(); } }, 'Mühürle ve geceye çık');
  const row = (set, pick) => h('div', { class: 'sira' }, ...deal(set, 3).map((k) => h('button', { type: 'button', class: 'kart', 'aria-pressed': 'false', onclick: (e) => { for (const b of e.currentTarget.parentNode.children) b.setAttribute('aria-pressed', String(b === e.currentTarget)); pick(k); out.textContent = `Madde ${laws.length + 1}: ${who ? CEVIRME_WHO[who].text : '…'} ${what ? CEVIRME_WHAT[what].text : '…'}`; ok.disabled = !(who && what); } }, set[k].text, h('small', {}, set[k].hint))));
  show(h('div', { class: 'cv-orta' }, h('div', { class: 'cv-yaz' }, h('h2', {}, 'En az kazanan sensin, kuralı sen koyarsın'), row(CEVIRME_WHO, (k) => { who = k; }), row(CEVIRME_WHAT, (k) => { what = k; }), out, ok)));
}
function bot(r) { let who, what; do { [who] = deal(CEVIRME_WHO, 1); [what] = deal(CEVIRME_WHAT, 1); } while (laws.some((l) => l.who === who && l.what === what)); pass(who, what, r.id); show(h('div', { class: 'cv-orta' }, h('div', { class: 'cv-yaz' }, h('h2', {}, `${r.name} yasasını yazdı`), h('output', {}, `Madde ${laws.length}: ${lawText({ who, what })}`), h('button', { type: 'button', onclick: () => start() }, 'Geceye çık')))); panel.querySelector('button').focus(); }

// --- kare ---
const bodies = () => [...race.rides, ...race.cars], events = () => { for (const e of race.events.splice(0)) if (stage === 'gece') { view.hear(e, race, ME); hud?.hear(e); noise?.hear(e); } };
function step() { for (const b of bodies()) { b.ox = b.x; b.oy = b.y; b.oa = b.a; } if (stage !== 'gece') { if (stage === 'giris') race.moveCars(); return; } race.input(ME, keys()); race.step(); events(); }
const settle = (k) => { for (const b of bodies()) { const dx = b.x - b.ox, dy = b.y - b.oy, da = b.a - b.oa; if (abs(dx) + abs(dy) > 160) { b.X = b.x; b.Y = b.y; b.A = b.a; } else { b.X = b.ox + dx * k; b.Y = b.oy + dy * k; b.A = b.oa + atan2(sin(da), cos(da)) * k; } } };
let slow = 0, seen = 0, hintAt = 0;
function frame(now) {
  const real = (now - last) / 1000, dt = min(0.05, max(0.001, real)); last = now; requestAnimationFrame(frame); if (globalThis.dur) return;
  if (!race.over) { acc += dt; while (acc >= TICK) { step(); acc -= TICK; } } settle(race.over ? 1 : acc / TICK);
  if (stage === 'gece') { const c = race.t < 0 && race.t > -3 ? ceil(-race.t) : race.t >= 0 && race.t < 0.5 ? 0 : null; if (c !== lastSay && c !== null) { shout(c || (me.cop ? 'Yakala!' : 'Bas gaza!'), c === 0); play(c ? 'sdBip' : 'sdBasla'); } if (c !== null) lastSay = c; if (race.over && !panel) results(); }
  if (me.cop && (hintAt -= dt) < 0) { hintAt = 0.1; view.hint = race.t > 0 && race.t > me.gateAt && !race.over ? race.spot4(me) : null; } else if (!me.cop) view.hint = null;
  const idle = stage === 'giris'; if (idle) tour += dt * 0.06; const intro = stage === 'gece' && race.t < -0.4 ? min(1, (-0.4 - race.t) / (COUNT - 0.6)) : 0, e = intro * intro * (3 - 2 * intro);
  view.guide = !idle; view.look(me, dt, idle ? { at: [2300 + cos(tour) * 1250 - 300, 1560 + sin(tour) * 860], near: 0.12 } : { near: race.over ? 0.35 : e * 0.8 });
  view.draw(race, me, dt); hud?.update(dt); if (context()) { warmClips(1.5); readyLoops(); music(); if (stage === 'gece') noise?.update(); else noise?.end(); } if (real < 0.03) view.prepare();
  if (real < 0.2 && !document.hidden) { slow = slow * 0.97 + real * 0.03; if (++seen > 150 && slow > 0.0235 && view.quality > 0.55) { view.quality -= 0.15; seen = 0; } }
}
front(); last = performance.now(); requestAnimationFrame(frame);
globalThis.sahne = { view, get race() { return race; }, get me() { return me; }, get hud() { return hud; }, get stage() { return stage; }, get laws() { return laws; }, set laws(v) { laws = v; }, set night(v) { night = v; }, start, front, results, write, down, step, settle, ilerle(sec) { for (let i = 0; i < sec * 60 && !race.over; i++) step(); settle(1); } };
