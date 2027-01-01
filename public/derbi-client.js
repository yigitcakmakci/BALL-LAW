// Gece Derbisi'nin tarayıcı tarafı: tuşlar, kopya maç (derbi/mirror.js), görüntü, göstergeler ve sesler.
import { Mirror } from './derbi/mirror.js';
import { View } from './derbi/view.js';
import { Hud } from './derbi/hud.js';
import { Noise, readyLoops } from './derbi/noise.js';
import { DERBI_WHAT, FX, GOALS, PRIM, TEAMS } from './derbi/rules.js';
import { Marks } from './marks.js';
import { MARK } from './shared.js';
import { refereeSees } from './art/pitch.js';
import { beat } from './soundtrack.js';
import { context, playAt } from './sound.js';
import { dot, h } from './dom.js';
const { min, max, abs, atan2, hypot, random, floor } = Math;

const $ = (id) => document.getElementById(id), TOUCH = matchMedia('(pointer: coarse)');
const WAYS = ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'], CHANTS = ['HÜCUM', 'HAYDİ', 'BASKI', 'KOŞUN', 'YÜKLE', 'VUR'];
const GUEST = { id: 0, team: 0, side: 0, rest: 0, cards: 0, fx: {} }; // sahada olmayan, maçı izler

// app: { room(), me(), send(m), flashLaw(id), nameOf(id), face(id), heading(), reportButton(p), sheet() }
export function createDerbi(app) {
  const root = $('derbi'), canvas = root.querySelector('canvas');
  let slid = false, flagged = false; // ipuçları için: kaydım mı, işaret koydum mu
  let field = null, m = null, hud = null, noise = null, tour = null, over = false, look = 0, slow = 0, seen = 0;
  const room = () => app.room(), live = () => ['countdown', 'playing', 'roundEnd'].includes(room()?.phase);
  const active = () => !!m && (!!room()?.derbi?.crew || (room()?.phase === 'final' && room().mode === 'derbi'));
  const view = () => (field ??= new View(canvas));
  addEventListener('resize', () => { if (!field) return; clearTimeout(field.later); field.later = setTimeout(() => field.paint(), 250); });

  // --- tuşlar ---

  const down = new Set(), on = (...codes) => codes.some((c) => down.has(c)), mouse = { x: innerWidth * 0.7, y: innerHeight / 2, kick: false, tap: false }; let slide = false;
  const playing = () => active() && live() && !!m.own;
  function aim() {
    const { own } = m; if (!field?.S) return { x: 0, y: 0, a: own.a, d: 200 };
    if (TOUCH.matches) { const [x, y] = app.heading(); if (hypot(x, y) > 0.2) look = atan2(y, x); return { x: own.X + Math.cos(look) * 420, y: own.Y + Math.sin(look) * 420, a: look, d: 260 }; } // dokunmatikte koştuğu yöne bakar
    const p = field.world(mouse.x, mouse.y); return { ...p, a: atan2(p.y - own.Y, p.x - own.X), d: hypot(p.x - own.X, p.y - own.Y) };
  }
  // Bir karede basılıp bırakılan tuş da sayılır
  function read() {
    const kick = mouse.kick || mouse.tap, dash = on('Space') || slide, [tx, ty] = TOUCH.matches ? app.heading() : [0, 0]; mouse.tap = slide = false; if (dash) slid = true;
    return { x: on('KeyD', 'ArrowRight') - on('KeyA', 'ArrowLeft') + tx, y: on('KeyS', 'ArrowDown') - on('KeyW', 'ArrowUp') + ty, a: aim().a, kick, dash };
  }
  function flare() {
    const { own } = m; if (m.phase !== 'play' || own.out > 0) return;
    if (m.sides[own.team].fire < 1) return hud.say('Tribün henüz coşmadı');
    const { x, y } = aim(); app.send({ t: 'flare', x: Math.round(x), y: Math.round(y) });
  }
  const video = () => { if (m.claim(m.own.team)) app.send({ t: 'var' }); };
  // Takım işareti: F ya da tekerlek. İmleç bir rakibin üstündeyse onu işaretler
  const marks = new Marks(), marked = () => playing() && room().phase !== 'roundEnd' && m.phase !== 'video';
  function place() {
    if (!field?.S || !marked()) return;
    const { x, y } = field.world(mouse.x, mouse.y), far = (p) => hypot(p.X - x, p.Y - y), foe = m.players.filter((p) => p.side !== m.own.team && !(p.out > 0)).sort((a, b) => far(a) - far(b))[0], hit = !!foe && far(foe) < 58;
    flagged = true; app.send({ t: 'mark', x: Math.round(hit ? foe.X : x), y: Math.round(hit ? foe.Y - foe.r : y), foe: hit }); // iğne rakibin yüzünü kapatmasın
  }
  addEventListener('mousedown', (e) => { if (e.button === 1 && marked()) { e.preventDefault(); place(); } });
  addEventListener('keydown', (e) => {
    if (!playing() || e.ctrlKey || e.metaKey || e.altKey || e.target.closest?.('input, textarea')) return;
    if (WAYS.includes(e.code)) { down.add(e.code); if (e.code === 'Space' && !e.repeat) slide = true; e.preventDefault(); }
    if (e.repeat) return; if (e.code === 'KeyE') flare(); if (e.code === 'KeyV') video(); if (e.code === 'KeyF') place();
  });
  addEventListener('keyup', (e) => down.delete(e.code));
  addEventListener('blur', () => { down.clear(); mouse.kick = false; });
  addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') { mouse.x = e.clientX; mouse.y = e.clientY; } });
  addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || !playing() || e.target.closest?.('button, a, input, #touch, [popover]')) return;
    if (e.pointerType === 'mouse') { mouse.x = e.clientX; mouse.y = e.clientY; } mouse.kick = mouse.tap = true; mouse.by = e.pointerId;
  });
  for (const t of ['pointerup', 'pointercancel']) addEventListener(t, (e) => { if (e.button <= 0 && e.pointerId === mouse.by) mouse.kick = false; }); // çubuğu bırakan parmak şutu bozmaz
  addEventListener('contextmenu', (e) => { if (playing()) e.preventDefault(); });
  root.addEventListener('pointerdown', (e) => { if (!playing() || e.pointerType === 'mouse') return; const row = e.target.closest('.db-hak'); if (row) [flare, () => { slide = true; }, video][[...row.parentNode.children].indexOf(row)]?.(); else if (e.target.closest('.db-kacan')) video(); });

  // --- maç ---

  // Yasanın söylenişi; gizli maddenin neye bağlı olduğu belli edilmez
  const said = (id) => { const r = room().rules.find((q) => q.id === id); return !r ? '' : r.hidden ? `Gizli madde: ${DERBI_WHAT[r.what].text}` : r.text; };
  function chant() { if (m.point) { view().say(0, 'SON', 4); view().say(1, 'GOL', 4); return; } const l = [...CHANTS]; for (const s of [0, 1]) view().say(s, l.splice(floor(random() * l.length), 1)[0], 2.6); }
  function build(info) {
    tour = info.tour; over = false; down.clear(); mouse.kick = mouse.tap = slide = false; marks.clear(); view().fresh();
    m = new Mirror(info, { rules: room().rules, me: app.me().id, send: (k, v) => app.send({ t: 'c', k, v }) }); const me = m.own ?? GUEST; look = me.a ?? 0;
    hud?.end(); hud = new Hud(root, m, me, field, { said, guest: !m.own }); field.said = said; field.party = [0, 0]; field.woe = [0, 0];
    if (noise) Object.assign(noise, { m, me }); else noise = new Noise(m, me, field); chant();
  }
  function onRoom() {
    const info = room().derbi; if (!info?.crew) return;
    if (info.tour !== tour || !m) build(info);
    const { result } = info; if (result && !result.over && !hud.writer && room().law) hud.law(result.loser === app.me().id ? 'Yasayı sen yazacaksın' : `Yasayı ${app.nameOf(result.loser)} yazacak`);
  }

  function draw(dt) {
    root.hidden = false; const { phase } = room(), me = m.own; root.classList.toggle('oyunda', playing());
    if (live()) m.update(dt, read); m.pose();
    for (const e of m.events.splice(0)) { field.hear(e, m); hud.hear(e); if (live()) { noise.hear(e); app.ouch('derbi', e, e.id === app.me().id ? 0.9 : 0.5); } if (e.type === 'law') app.flashLaw(e.rule, e.id); if (e.type === 'end') { over = true; app.sheet(); } }
    field.beat = beat(); field.look(m, phase === 'final' ? null : me, dt); field.draw(m, me, dt, phase === 'playing' && me ? aim() : null); drawMarks(phase); hud.update();
    if (context()) { readyLoops(); noise.calm = !live(); if (phase === 'final') noise.end(); else noise.update(dt); }
    // Yavaş bilgisayarda çözünürlük kendiliğinden düşer
    if (dt < 0.05 && !document.hidden) { slow = slow * 0.97 + dt * 0.03; if (++seen > 150 && slow > 0.0235 && field.quality > 0.55) { field.quality -= 0.15; seen = 0; } }
  }

  // VAR tekrarı ekranı kaplarken çizilmez; golden sonra silinir
  function drawMarks(phase) {
    if (!['countdown', 'playing'].includes(phase) || m.phase === 'goal') return marks.clear();
    if (m.phase === 'video') return;
    const { S, cam, w, h: tall, q } = field;
    marks.draw(field.ctx, performance.now(), { s: S, ox: w / 2 - cam.x * S, oy: tall / 2 - cam.y * S, k: q, box: { left: 12, top: 40, right: w - 12, bottom: tall - 12 }, life: MARK.derbi, who: app.face, foe: 'rakip' });
  }

  // --- ekranlar ---

  function scores() {
    const r = room(), team = r.players.find((p) => p.id === app.me().id)?.team ?? 0;
    return [team, 1 - team].flatMap((t) => [h('h3', { style: { 'border-left-color': TEAMS[t].color } }, TEAMS[t].name, h('strong', {}, String(r.derbi.wins[t]))),
      h('ol', {}, r.players.filter((p) => p.team === t).sort((a, b) => b.score - a.score || a.id - b.id).map((p) => h('li', { class: [!p.on && 'off', p.id === app.me().id && 'me'].filter(Boolean).join(' ') },
        dot(p.color), h('b', {}, p.name), !p.bot && p.on && h('span', { class: 'ping', 'data-ping': p.id }), app.reportButton(p), h('strong', { title: 'prim' }, `${p.score}₺`))))]);
  }
  // Son golden sonra maçın cetveli
  function sheet() {
    const { sheet: rows, wins } = room().derbi, best = Number(wins[1] > wins[0]), mine = m.own?.team, COLS = [['goals', 'Gol'], ['assists', 'Asist'], ['shots', 'Şut'], ['steals', 'Top çalma'], ['blocks', 'Blok'], ['falls', 'Düşme'], ['cards', 'Kart']];
    const club = (t) => h('span', { style: { '--c': TEAMS[t].color } }, TEAMS[t].name), rank = [...rows].sort((a, b) => (m.byId.get(a.id).team - m.byId.get(b.id).team) * (best ? -1 : 1) || b.prim - a.prim);
    return h('section', { class: 'db-cetvel' }, h('h2', {}, mine === undefined ? `Derbi ${TEAMS[best].name} takımının` : mine === best ? 'Derbi sizin' : 'Derbi gitti'), h('div', { class: 'sonuc' }, club(0), h('b', {}, `${wins[0]}-${wins[1]}`), club(1)),
      h('table', {}, h('tr', {}, h('th', {}, 'Oyuncu'), COLS.map(([, name]) => h('th', {}, name)), h('th', {}, 'Prim')),
        rank.map((r) => { const p = m.byId.get(r.id); return h('tr', { class: r.id === app.me().id ? 'me' : '' }, h('td', { style: { '--c': TEAMS[p.team].color } }, dot(p.color), p.name), COLS.map(([k]) => h('td', {}, String(r[k]))), h('td', {}, `${r.prim}₺`)); })));
  }
  // Lobide harita yerine maçın tek kuralı çizilir: yasa, hakem gördüyse işler
  const mapPicker = () => [h('h3', {}, room().law ? 'Hakem gördüyse yasa işler' : 'Faul, hakem gördüyse fauldür'), refereeSees(room().law), h('p', { class: 'hat-not' }, `İlk ${GOALS} golü atan kazanır. Maç on dakika kadar sürer. Hakemin görmediği yerde ${room().law ? 'yasa da faul de' : 'faul'} yoktur.`)];
  // İpuçlarının baktığı durum
  function clue() {
    const me = m?.own; if (!me || me.out > 0) return room().phase === 'picking' ? {} : null;
    if (m.phase === 'video' || m.phase === 'goal') return null;
    const b = m.ball, holder = m.byId.get(b.owner);
    return { ball: b.owner === me.id, near: !!holder && holder.side !== me.side && hypot(holder.x - me.x, holder.y - me.y) < 210, slid, marked: flagged, torch: m.sides[me.team].fire >= 1 };
  }
  const how = () => [
    ['Maç', `İki takım, bir top. İlk ${GOALS} golü atan kazanır. Golü yiyen takımdan topu en son kaptıran yasa yazar.`],
    ['Top', 'W A S D ile koş, yüzün imlece döner. Sol tuşa kısa dokun: arkadaşına pas. Basılı tut: şut. Halka dolunca bırak, geç kalırsan top tribüne gider.', 'Sol altı sürükle: koş. Sahaya kısa dokun: pas, basılı tut: şut'],
    ['Boşluk', 'Farenin olduğu yere kayarsın. Topu söker, geç kalırsan rakibi devirirsin; hakem gördüyse sarı kart. İkinci sarı kırmızıdır, 7 saniye dışarıda beklersin.', 'Sağ alttaki tuş kaydırır'],
    ['Hakem', "Yasalar yalnızca ışığın içinde işler. Hakemin kaçırdığını V ile VAR'a götürebilirsin, her golde bir hakkınız var."],
    ['Meşale', 'Atak yaptıkça tribün coşar. Dolunca E ile imlecin olduğu yere meşale atılır: dumanı hakemi de kaleciyi de kör eder.'],
    ['İşaret', 'F ya da tekerlek, imlecin olduğu yere yalnızca takımının gördüğü bir işaret koyar. Rakibin üstündeyse onu gösterir.', 'Telefonda yok'],
    ['Prim', `Gol ${PRIM.gol}₺, asist ${PRIM.asist}₺, top çalma ve şut kesme ${PRIM.calma}₺. Rüşvet ve dava bu paradan ödenir.`],
  ];

  return {
    clue, active, draw, onRoom, scores, sheet, how, mapPicker, frame(s) { if (m && s.tour === tour) m.frame(s); },
    mark(q) { if (!m || !field) return; marks.add(q); playAt(q.foe ? 'beacon-foe' : 'beacon', { vol: 1, pan: max(-0.8, min(0.8, (q.x - field.cam.x) / 900)) }); }, slide() { slide = true; },
    get ended() { return over; },
    // Müziğin havası: top kaleye yaklaştıkça ısınır, hangi tribün bastırıyorsa onun boruları öne çıkar
    mood() {
      if (!m) return {}; const b = m.ball, go = room().phase === 'playing' || room().phase === 'roundEnd';
      return { heat: !go ? 0.12 : m.phase === 'goal' ? 1 : m.phase === 'video' ? 0 : min(1, 0.25 + max(0, abs(b.X) / FX - 0.35) * 0.75 + max(m.sides[0].fire, m.sides[1].fire) * 0.2), lean: m.phase === 'goal' ? 0 : max(-1, min(1, -b.X / FX)), son: go && m.point ? 1 : 0 };
    },
    hushed: () => m?.phase === 'video',
    // Maç dışında: ses kesilir; sıradaki mod buysa saha ve sesler boş anlarda hazırlanır
    rest() {
      if (!root.hidden) { root.hidden = true; noise?.end(); }
      const r = room(); if (!r || (r.phase === 'lobby' && m)) { hud?.end(); hud = null; m = null; tour = null; }
      if (r?.phase === 'lobby' && r.mode === 'derbi') { view(); if (context()) readyLoops(); }
    },
    reset() { tour = null; m = null; marks.clear(); },
    get match() { return m; }, get hud() { return hud; }, get view() { return field; }, get noise() { return noise; }, down, mouse,
  };
}

