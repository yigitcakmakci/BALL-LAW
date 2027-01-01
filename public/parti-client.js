// Parti oyunlarının tarayıcı tarafı, hepsi için bir kez: kopya (parti/mirror.js), görüntü, girdiler, canlı puan ve turun cetveli.
// Oyunun kendi parçaları public/<oyun>/ altındadır: game.js kurallar, view.js görüntü, about.js sözler.
import { GAMES } from './parti/games.js';
import { ABOUT } from './parti/about.js';
import { VIEWS } from './parti/views.js';
import { Mirror } from './parti/mirror.js';
import { A, B, C } from './parti/table.js';
import { MODES } from './modes.js';
import { COLORS } from './shared.js';
import { play } from './sound.js';
import { dot, h } from './dom.js';
const { ceil, min } = Math;

const $ = (id) => document.getElementById(id), SPACE = { Space: A, KeyE: B, ShiftLeft: B, ShiftRight: B };

// app: { room(), me(), send(m), flashLaw(id), nameOf(id), heading(), reportButton(p) }
export function createParti(app) {
  const root = $('parti'), extra = $('ek');
  let mirror = null, view = null, tour = null, mode = null, lastSay = null, bits = 0, tap = 0, mouse = { x: 0, y: 0, down: false, seen: false }, list = null, listKey = '';
  const room = () => app.room(), live = () => ['countdown', 'playing'].includes(room()?.phase), active = () => !!room()?.parti && !!mirror;
  const typing = (e) => e.target.closest?.('input, textarea'), about = () => ABOUT[room()?.mode];

  // --- girdiler ---

  const on = () => active() && live() && !typing({ target: document.activeElement ?? document.body });
  addEventListener('keydown', (e) => { if (!SPACE[e.code] || !on() || e.ctrlKey || e.metaKey || e.altKey) return; if (!e.repeat) { bits |= SPACE[e.code]; tap |= SPACE[e.code]; view.key?.(e.code, true); } e.preventDefault(); });
  addEventListener('keyup', (e) => { if (SPACE[e.code]) bits &= ~SPACE[e.code]; });
  addEventListener('blur', () => { bits = 0; mouse.down = false; });
  for (const [el, bit] of [[$('dash'), A], [extra, B]]) { el.addEventListener('pointerdown', () => { if (on()) { bits |= bit; tap |= bit; view.key?.(bit === A ? 'Space' : 'KeyE', true); } }); for (const t of ['pointerup', 'pointercancel', 'pointerleave']) el.addEventListener(t, () => { bits &= ~bit; }); }
  const at = (e) => { mouse.x = e.clientX; mouse.y = e.clientY; mouse.seen = true; mouse.touch = e.pointerType !== 'mouse'; };
  addEventListener('pointermove', (e) => { if (!active() || (mouse.finger != null && e.pointerId !== mouse.finger)) return; at(e); if (live()) view.drag?.(...view.toWorld(mouse.x, mouse.y), mouse); }, { passive: true });
  $('stage').addEventListener('pointerdown', (e) => { if (!on() || e.button > 0) return; at(e); mouse.finger = e.pointerId; mouse.down = true; bits |= C; tap |= C; view.click?.(...view.toWorld(e.clientX, e.clientY), mouse); });
  const up = (e) => { if (e.pointerId !== mouse.finger) return; mouse.finger = null; mouse.down = false; bits &= ~C; if (active()) view.drop?.(...view.toWorld(mouse.x, mouse.y), mouse); };
  addEventListener('pointerup', up); addEventListener('pointercancel', up);
  $('stage').addEventListener('contextmenu', (e) => { if (active()) e.preventDefault(); });
  // tap: iki adım arasında basılıp bırakılan tuş da bir adım görünür
  function read() { const [x, y] = app.heading(), act = bits | tap; tap = 0; return { x, y, act, a: 0, ...view.read?.({ x, y, act, mouse }) }; }

  // --- tur ---

  function build(info) {
    const r = room(), def = GAMES[r.mode]; tour = info.tour; lastSay = null; bits = tap = 0; list = null;
    mirror = new Mirror({ shape: def.shape, step: def.step ? (b, input) => def.step(b, input, undefined, { ...info, others: mirror.list.at(-1)?.men?.filter((m) => info.crew[m.i]?.id !== app.me().id) }) : null, send: (k, v) => app.send({ t: 'c', k, v }) });
    if (mode !== r.mode || !view) { mode = r.mode; root.querySelector('canvas')?.remove(); const canvas = h('canvas', { 'aria-hidden': 'true' }); root.prepend(canvas); view = new VIEWS[mode](canvas, { ...app, play, act: (m) => app.send({ t: 'o', ...m }), latest: () => mirror?.list.at(-1), about: () => ABOUT[mode] }); }
    view.fresh?.(info); view.cam = null; view.bits = []; view.pops = [];
  }
  function onRoom() {
    const info = room().parti; document.body.toggleAttribute('data-parti', !!info || (!!GAMES[room().mode] && room().phase !== 'lobby'));
    const second = about()?.touch?.[1]; extra.hidden = !info || !second; if (second) extra.textContent = second;
    if (!info) return;
    if (info.tour !== tour || !mirror) build(info);
    view.info = info.info; view.tur = info; view.onRoom?.(info);
    if (info.result && lastSay !== 'son') { lastSay = 'son'; play('tur-sonu'); }
  }
  function shout(text, go) { root.querySelector('.pt-say')?.remove(); const el = h('p', { class: `pt-say${go ? ' go' : ''}` }, text); root.append(el); setTimeout(() => el.remove(), 800); }
  function count() {
    const { t } = view, c = t < 0 && t > -3 ? ceil(-t) : t >= 0 && t < 0.5 ? 0 : null;
    if (c !== null && c !== lastSay && lastSay !== 'son') { lastSay = c; shout(c || about().go, !c); play(c ? 'tick' : 'go'); }
  }

  let fresh = 0;
  function draw(dt) {
    root.hidden = false; const r = room(), info = r.parti;
    view.begin(dt);
    mirror.update(dt, read, r.phase === 'playing' || mirror.clock > 0);
    const now = mirror.now; if (!now) return;
    Object.assign(view, { t: now.at, sharp: mirror.clock, me: mirror.mine(), my: app.me().id, crew: info.crew, over: !!info.result, live: live(), rules: r.rules, round: r.round, power: info.power, mouse, heading: app.heading() });
    for (const e of mirror.events.splice(0)) { if (e.type === 'law') { app.flashLaw(e.rule, e.id); law(e); } app.ouch(mode, e, e.id === app.me().id || e.hit === app.me().id ? 1 : 0.7); view.hear?.(e); }
    view.draw(now, dt); if (live() && (fresh -= dt) <= 0) { fresh = 0.25; app.panel(); } // canlı puanlar
    if (r.phase === 'countdown' || now.at < 1) count();
  }
  // Yasa yakalayınca: etkisi ekranda bir kelimeyle söylenir. Yeri yollanmadıysa yalnızca panoda parlar
  function law(e) { const card = MODES[mode].what[e.what], mine = e.id === app.me().id; if (e.x !== undefined && (mine || view.near(e.x, e.y))) view.pop(card.shout ?? 'YASA', e.x, e.y - 30, { color: mine ? '#ffe066' : '#fff', size: mine ? 30 : 24 }); if (mine) play('yasa-tik', 0.8); }

  // --- ekranlar ---

  const color = (i) => room().parti.crew[i]?.color ?? 7;
  // Canlı puan: maçın toplamı + bu turda toplanan
  function scores() {
    if (!mirror?.now?.pano || !live()) return list = null;
    const { crew } = room().parti, team = MODES[mode].teams, rows = mirror.list.at(-1).pano.map((q) => { const c = crew[q.i], p = room().players.find((o) => o.id === c?.id); return c && { ...q, c, p, sum: (p?.score ?? 0) + q.score }; }).filter(Boolean).sort((a, b) => (team ? a.c.team - b.c.team : 0) || b.sum - a.sum || a.i - b.i);
    const line = (q) => about().row?.(q) ?? '', key = rows.map((q) => [q.i, q.sum, q.out, line(q), q.p?.on].join()).join('/') + room().rules.length;
    if (key === listKey && list) return list; listKey = key;
    return list = h('ol', { class: 'pt-liste' }, rows.map((q, i) => h('li', { class: [q.out && 'out', !q.p?.on && 'off', q.c.id === app.me().id && 'me', team && `t${q.c.team}`, team && i && rows[i - 1].c.team !== q.c.team && 'yeni'].filter(Boolean).join(' ') }, dot(q.c.color), h('b', {}, q.c.name), line(q) && h('small', {}, line(q)), !q.c.bot && h('span', { class: 'ping', 'data-ping': q.c.id }), q.p && app.reportButton(q.p), h('strong', {}, String(q.sum)))));
  }
  function receipt() {
    const { result, crew } = room().parti, a = about(), trial = room().rules.some((r) => r.trial), mine = result.writer === app.me().id, cols = a.sheet.cols, of = (id) => crew.find((p) => p.id === id);
    return h('section', { class: 'pt-cetvel' }, h('h2', {}, result.last ? a.sheet.last ?? 'Son tur bitti' : a.sheet.title(room().round)), h('p', {}, typeof a.sheet.sub === 'function' ? a.sheet.sub(result, (id) => of(id)?.name ?? '?', MODES[mode].teams) : a.sheet.sub),
      h('table', {}, h('tr', {}, ['', 'Oyuncu', ...cols.map(([, name]) => name), 'bu tur', 'toplam'].map((x) => h('th', {}, x))),
        ...result.rows.map((r, i) => h('tr', { class: r.id === app.me().id ? 'me' : '' }, h('td', {}, `${i + 1}.`), h('td', {}, dot(of(r.id)?.color ?? 7), of(r.id)?.name ?? '?'), ...cols.map(([k, , say]) => h('td', {}, say ? say(r[k], r) : String(r[k] ?? 0))), h('td', {}, `${r.points > 0 ? '+' : ''}${r.points}`), h('td', {}, String(r.total))))),
      h('p', { class: 'dip' }, result.last ? 'Maç bitti, gazete basılıyor.' : room().law ? `${trial ? 'Önce mahkeme toplanıyor. ' : ''}${mine ? `${a.writer} Yasayı sen yazacaksın.` : `Yasayı yazacak: ${app.nameOf(result.writer)}`}` : 'Sıradaki tur hazırlanıyor.'));
  }
  // Lobide seçili oyunun yanında: tur sayısı ve puanın nereden geldiği
  function board(id) { const r = room(), { points, place } = ABOUT[id], def = GAMES[id]; return [h('h3', {}, `${place}, ${r.law ? def.rounds : def.bare} tur`), h('ul', { class: 'pt-puan' }, points.map(([n, text]) => h('li', {}, h('b', {}, n), text))), r.players.length < def.least && h('p', { class: 'hat-not' }, `${def.least} kişiden azsanız eksiği bot tamamlar.`)].filter(Boolean); }
  function clue() { if (!mirror?.own || !view || room().parti?.result) return room().phase === 'picking' ? {} : null; return { t: view.t ?? -9, alive: true, ...view.clue?.() }; }

  return {
    active, draw, onRoom, scores, receipt, clue, color, board,
    dash: () => about()?.touch?.[0] ?? 'Yap',
    frame(s) { if (mirror && s.tour === tour) mirror.frame(s); },
    mood: () => ({ heat: view && live() && view.t > 0 ? min(1, view.mood?.() ?? 0.4) : 0.15, laws: min(4, room().rules.length) }),
    rest() { if (!root.hidden) root.hidden = true; const r = room(); if (!r || r.phase === 'lobby') { mirror = null; tour = null; list = null; } },
    reset() { tour = null; mirror = null; },
    get mirror() { return mirror; }, get view() { return view; }, colorOf: (p) => COLORS[p.color].hex,
  };
}
