// Gece Derbisi örneği: maç bu tarayıcıda, botlarla oynanır. Beğenilirse aynı dosyalar (public/derbi) oyuna bağlanır.
import { Match, wrap } from '../public/derbi/match.js';
import { Bot } from '../public/derbi/bot.js';
import { View } from '../public/derbi/view.js';
import { Hud } from '../public/derbi/hud.js';
import { Noise, readyLoops } from '../public/derbi/noise.js';
import { NEEDS, PIECES } from '../public/derbi/mars.js';
import { DERBI_WHAT, DERBI_WHO, FX, TEAMS, TICK, lawText } from '../public/derbi/rules.js';
import { makeKit, makeMaster } from '../public/instruments.js';
import { context, isMuted, onLoud, play, setMuted, unlock, warmClips } from '../public/sound.js';
import { COLORS } from '../public/shared.js';
import { dot, h } from '../public/dom.js';
const { min, max, random, floor, atan2, hypot } = Math;

const root = document.getElementById('derbi'), ME = 1, NAMES = ['Kanat Kâzım', 'Frikik Fikret', 'Libero Leman', 'Çalım Çetin', 'Duvar Duygu', 'Vole Vedat', 'Rövaşata Rana'], store = (k, v) => (v === undefined ? localStorage.getItem(`derbi-${k}`) : localStorage.setItem(`derbi-${k}`, v));
await Promise.all([600, 800].map((w) => document.fonts.load(`${w} 40px "Barlow Condensed"`, 'AĞĞİşç')));
const wish = { color: Number(store('renk') ?? 2) % COLORS.length, size: Number(store('kisi') ?? 3), team: Number(store('takim') ?? 0) };
const crew = (live) => { const free = COLORS.map((_, i) => i).filter((i) => i !== wish.color); return Array.from({ length: wish.size * 2 }, (_, i) => (i === 0 ? { id: ME, name: 'Sen', color: wish.color, bot: !live, team: wish.team } : { id: i + 1, name: NAMES[i - 1], color: free[i - 1], bot: true, team: i % 2 ? 1 - wish.team : wish.team })); };
let m, me, hud = null, noise = null, stage = 'soyunma', acc = 0, last = 0, seq = 0, wait = 0;
const bodies = () => [...m.players, ...m.keepers, m.ref, ...m.balls], keep = () => { for (const b of bodies()) { b.ox = b.x; b.oy = b.y; b.oz = b.z; } };
const fresh = (live) => {  m = new Match({ crew: crew(live), seed: floor(random() * 1e6) }); me = m.byId.get(ME); if (noise) Object.assign(noise, { m, me }); keep(); settle(1); };
const canvas = h('canvas', { class: 'saha' }), view = new View(canvas); root.append(canvas); addEventListener('resize', () => { clearTimeout(view.later); view.later = setTimeout(() => view.paint(), 250); });

// --- tuşlar ---
const down = new Set(), WAYS = ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'], on = (...codes) => codes.some((c) => down.has(c)), mouse = { x: innerWidth * 0.7, y: innerHeight / 2, kick: false };
const playing = () => stage === 'mac' && !panel, aim = () => { const p = view.world(mouse.x, mouse.y); return { x: p.x, y: p.y, a: atan2(p.y - me.Y, p.x - me.X), d: hypot(p.x - me.X, p.y - me.Y) }; };
addEventListener('keydown', (e) => {
  unlock(); if (WAYS.includes(e.code)) { down.add(e.code); if (playing() || (e.code === 'Space' && e.repeat)) e.preventDefault(); } if (e.repeat) return;
  if (e.code === 'KeyM') setMuted(!isMuted()); if (!playing()) return; if (e.code === 'KeyE') { const p = aim(); if (!m.flare(ME, p.x, p.y) && m.phase === 'play' && me.out <= 0) hud.say('Tribün henüz coşmadı'); } if (e.code === 'KeyV') m.review(ME);
});
addEventListener('keyup', (e) => down.delete(e.code)); addEventListener('blur', () => { down.clear(); mouse.kick = false; });
addEventListener('pointermove', (e) => { mouse.x = e.clientX; mouse.y = e.clientY; }); addEventListener('pointerdown', (e) => { unlock(); mouse.x = e.clientX; mouse.y = e.clientY; if (e.button === 0 && playing()) mouse.kick = true; }); addEventListener('pointerup', (e) => { if (e.button === 0) mouse.kick = false; }); canvas.addEventListener('contextmenu', (e) => e.preventDefault());
const keys = () => ({ x: (on('KeyD', 'ArrowRight') ? 1 : 0) - (on('KeyA', 'ArrowLeft') ? 1 : 0), y: (on('KeyS', 'ArrowDown') ? 1 : 0) - (on('KeyW', 'ArrowUp') ? 1 : 0), a: aim().a, kick: mouse.kick, dash: on('Space') });

// --- müzik ---
let kit = null, master, piece = null, next = 0, jobs = null; const LOUD = 0.4;
function music() {
  const ctx = context(); if (!ctx) return; if (!kit) { kit = makeKit(ctx); master = makeMaster(ctx, LOUD); onLoud(master.duck); jobs = kit.jobs(NEEDS.derbi); }
  if (jobs.length) { const end = performance.now() + 4; while (jobs.length && performance.now() < end) jobs.shift()(); return; } if (!piece) { piece = PIECES.derbi(kit, master.input); next = ctx.currentTime + 0.1; }
  const live = stage === 'mac' && m.phase !== 'law', b = m.ball; master.soft(!live || m.phase === 'video'); master.gain.gain.setTargetAtTime(isMuted() ? 0 : LOUD, ctx.currentTime, 0.05);
  piece.p.heat = !live ? 0.1 : m.phase === 'goal' ? 1 : m.phase === 'video' ? 0 : min(1, 0.25 + max(0, Math.abs(b.X) / FX - 0.35) * 0.75 + max(m.sides[0].fire, m.sides[1].fire) * 0.2); piece.p.lean = live && m.phase === 'goal' ? (m.scorer.side ? 1 : -1) : max(-1, min(1, -b.X / FX)); piece.p.son = live && m.point ? 1 : 0;
}
setInterval(() => { if (!piece) return; const t = kit.ctx.currentTime; if (next < t) next = t + 0.05; while (next < t + (document.hidden ? 2 : 0.2)) next += piece.step(next); }, 50);

// --- ekranlar ---
let panel = null; const show = (el) => { panel?.remove(); panel = el; if (el) root.append(el); root.classList.toggle('oyunda', stage === 'mac' && !el); };
const KEY_LIST = [[['W', 'A', 'S', 'D'], 'Koş. Yüzün imlece döner'], [['Sol tık'], 'Kısa dokun: baktığın arkadaşına pas'], [['Basılı tut'], 'Şut. Halka dolunca bırak, geç kalırsan tribüne gider'], [['Boşluk'], 'Kay: topu söker, geç kalırsan faul'], [['E'], 'Tribün coşunca meşale at: dumanı hakemi de kaleciyi de kör eder'], [['V'], "Hakemin görmediğini VAR'a götür"]];
const rows = (list) => list.flatMap(([k, t]) => [h('span', {}, ...k.flatMap((x) => [h('kbd', {}, x), ' '])), h('span', {}, t)]);
function choice(label, cls, list, key, name) { const box = h('div', { class: cls }, ...list.map(([v, text, style]) => h('button', { type: 'button', style, title: text, 'aria-label': text, 'aria-pressed': String(wish[key] === v), onclick: (e) => { wish[key] = v; store(name, v); for (const b of box.children) b.setAttribute('aria-pressed', String(b === e.currentTarget)); fresh(false); view.fresh(); } }, cls === 'renk' ? '' : text))); return h('div', { class: 'db-sec' }, h('small', {}, label), box); }
function locker() {
  stage = 'soyunma'; hud?.end(); hud = null; fresh(false); view.fresh(); noise ??= new Noise(m, me, view, { far: true }); Object.assign(noise, { m, me }); noise.open(true); const go = h('button', { type: 'button', onclick: () => start() }, 'Sahaya çık');
  show(h('div', { class: 'db-panel db-soyunma' }, h('div', {}, h('h1', {}, 'Gece Derbisi'), h('p', { class: 'hat' }, 'Yasa, hakem gördüyse işler. Beş gol atan kazanır, golü yiyen takım yasa yazar.')), h('div', { class: 'db-tus' }, ...rows(KEY_LIST)),
    choice('Takımın', 'takim', TEAMS.map((t, i) => [i, t.name, { '--c': t.color }]), 'team', 'takim'), choice('Kaça kaç', 'kisi', [1, 2, 3, 4].map((n) => [n, `${n}'e ${n}`]), 'size', 'kisi'), choice('Topun rengi', 'renk', COLORS.map((c, i) => [i, c.name, { '--c': c.hex }]), 'color', 'renk'), go)); go.focus();
}
function start() { unlock(); hud?.end(); fresh(true); stage = 'mac'; acc = 0; view.fresh(); view.party = [0, 0]; view.woe = [0, 0]; hud = new Hud(root, m, me, view); view.said = (id) => hud.said(id); Object.assign(noise, { m, me }); noise.open(false); show(null); chant(); }
const CHANTS = ['HÜCUM', 'HAYDİ', 'BASKI', 'KOŞUN', 'YÜKLE', 'VUR']; const chant = () => { const l = [...CHANTS]; for (const s of [0, 1]) view.say(s, l.splice(floor(random() * l.length), 1)[0], 2.6); };
const deal = (set, n) => { const l = Object.keys(set); return Array.from({ length: n }, () => l.splice(floor(random() * l.length), 1)[0]); };
function pass(who, what, by) { const rule = { id: ++seq, who, what, owner: by.id }; m.resume(rule); keep(); hud.setLaws(); play('stamp'); chant(); show(null); const el = h('div', { class: 'db-ilan' }, h('small', {}, dot(by.color), by.id === ME ? 'Yasan yürürlükte' : `${by.name} yasa yazdı`), h('p', {}, lawText(rule))); root.append(el); setTimeout(() => el.remove(), 4200); }
function write() {
  let who = null, what = null; const out = h('output', {}, 'İki kart seç.'), ok = h('button', { type: 'button', disabled: true, onclick: () => pass(who, what, me) }, 'Mühürle, maç başlasın');
  const row = (set, pick) => h('div', { class: 'sira' }, ...deal(set, 3).map((k) => h('button', { type: 'button', class: 'kart', 'aria-pressed': 'false', onclick: (e) => { for (const b of e.currentTarget.parentNode.children) b.setAttribute('aria-pressed', String(b === e.currentTarget)); pick(k); out.textContent = `Madde ${m.rules.length + 1}: ${who ? DERBI_WHO[who].text : '…'} ${what ? DERBI_WHAT[what].text : '…'}.`; ok.disabled = !(who && what); } }, set[k].text, h('small', {}, set[k].hint))));
  show(h('div', { class: 'db-orta' }, h('div', { class: 'db-panel db-yaz' }, h('h2', {}, 'Golü yediniz, kuralı sen koyarsın'), row(DERBI_WHO, (k) => { who = k; }), row(DERBI_WHAT, (k) => { what = k; }), out, ok)));
}
function bot(p) { let who, what; do { [who] = deal(DERBI_WHO, 1); [what] = deal(DERBI_WHAT, 1); } while (m.rules.some((l) => l.who === who && l.what === what)); pass(who, what, p); }
function sheet() {
  const won = m.over.side === me.team, btn = h('button', { type: 'button', onclick: () => locker() }, 'Soyunma odasına dön'), T = (i) => h('span', { style: { '--c': TEAMS[i].color } }, TEAMS[i].name);
  show(h('div', { class: 'db-orta' }, h('div', { class: 'db-cetvel' }, h('h2', {}, won ? 'Derbi sizin' : 'Derbi gitti'), h('div', { class: 'sonuc' }, T(0), h('b', {}, `${m.sides[0].score}-${m.sides[1].score}`), T(1)),
    h('table', {}, h('tr', {}, ...['Oyuncu', 'Gol', 'Şut', 'Top çalma', 'Düşme', 'Kart'].map((x) => h('th', {}, x))), ...[...m.players].sort((a, b) => a.team - b.team || m.stats.get(b.id).goals - m.stats.get(a.id).goals).map((p) => { const s = m.stats.get(p.id); return h('tr', { class: p.id === ME ? 'me' : '' }, h('td', { style: { '--c': TEAMS[p.team].color } }, dot(p.color), p.name), ...[s.goals, s.shots, s.steals, s.falls, s.cards].map((x) => h('td', {}, String(x)))); })), btn))); setTimeout(() => btn.focus(), 900);
}

// --- kare ---
const settle = (k) => { for (const b of bodies()) { b.ox ??= b.x; b.oy ??= b.y; b.oz ??= b.z; const dx = b.x - b.ox, dy = b.y - b.oy; if (hypot(dx, dy) > 90) { b.X = b.x; b.Y = b.y; b.Z = b.z; } else { b.X = b.ox + dx * k; b.Y = b.oy + dy * k; b.Z = b.oz + (b.z - b.oz) * k; } } };
function step() {
  keep(); if (stage === 'mac' && !me.auto) m.input(ME, keys()); m.step();
  for (const e of m.events.splice(0)) {
    view.hear(e, m); if (stage !== 'mac') { if (e.type === 'law?') { m.resume(); keep(); } if (e.type === 'end') fresh(false); continue; } hud.hear(e); noise.hear(e);
    if (e.type === 'law?') { if (e.id === ME && !me.auto) write(); else wait = 0.5; } if (e.type === 'end') sheet();
  }
}
let slow = 0, seen = 0;
function frame(now) {
  const real = (now - last) / 1000, dt = min(0.05, max(0.001, real)); last = now; requestAnimationFrame(frame); if (globalThis.dur) return; // sıradaki kare baştan istenir: bir hata maçı dondurmasın
  acc += dt; while (acc >= TICK) { step(); acc -= TICK; } settle(acc / TICK); if (wait > 0 && (wait -= dt) <= 0 && m.phase === 'law') bot(m.byId.get(m.loser));
  if (piece) view.beat = piece.beat?.(kit.ctx.currentTime) ?? null; view.look(m, stage === 'mac' ? me : null, dt, stage !== 'mac'); view.draw(m, stage === 'mac' ? me : null, dt, playing() ? aim() : null); hud?.update(); if (context()) { noise?.update(dt); warmClips(1.5); readyLoops(); music(); }
  if (real < 0.2 && !document.hidden) { slow = slow * 0.97 + real * 0.03; if (++seen > 150 && slow > 0.0235 && view.quality > 0.55) { view.quality -= 0.15; seen = 0; } } // yavaş bilgisayarda çözünürlük kendiliğinden düşer
}
locker(); last = performance.now(); requestAnimationFrame(frame); void wrap;
globalThis.sahne = { view, wish, mouse, down, get m() { return m; }, get me() { return me; }, get hud() { return hud; }, get noise() { return noise; }, get piece() { return piece; }, get stage() { return stage; }, start, locker, write, sheet, step, settle, robot() { me.auto = true; me.bot = true; m.bots.push(new Bot(m, me)); }, ilerle(sec) { for (let i = 0; i < sec * 60; i++) { step(); if (m.phase === 'law' && !panel) { wait = 0; bot(m.byId.get(m.loser)); } } settle(1); } };
