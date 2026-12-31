// Hisar Nöbeti'nin tarayıcı tarafı: kuşatmanın kopyası (hisar/mirror.js), görüntü, emirler, göstergeler, sesler ve nöbet cetveli.
import { CX, CY, W, castle } from './hisar/keep.js';
import { Mirror } from './hisar/mirror.js';
import { RUSH, SUPPLY, TROOPS } from './hisar/siege.js';
import { HISAR_WHAT, NIGHTS, PAY, PLAIN } from './hisar/rules.js';
import { FOE, Ramparts, hueOf } from './hisar/view.js';
import { SIDES } from './ferman/view.js';
import './ferman/noise.js';
import { COLORS } from './shared.js';
import { play, playAt, warmClips } from './sound.js';
import { checkNow, onWipe } from './vault.js';
import { chooserOf } from './evening.js';
import { dot, h } from './dom.js';
const { hypot, max, min, round, ceil, floor, random, abs, PI } = Math;

const $ = (id) => document.getElementById(id);
const SHOW = { last: 3800, fell: 2600, watch: 900 }; // cetvel açılmadan önce kaleye bakılan süre (ms)
const COMING = ['Kapının önü dolunca zift dök.', 'Okçular geldi. Atlı bölüğü baskınla susturur.', 'Koçbaşı geldi. Zift onu çabuk yakar.', 'Topçu ve atlı geldi. Topu karanlıktan atar, yerini ateşinden bul.', 'Deliler de geldi. Onlar kaçmaz.', 'Son nöbet. Gün doğana kadar dayanın.'];
const ICONS = {
  kapi: 'M4 29V13a13 13 0 0 1 26 0v16M17 1v28M4 14h26M4 22h26', zift: 'M4 11h26c0 11-5 17-13 17S4 22 4 11zM11 6c0-2 2-2 2-4M20 6c0-2 2-2 2-4',
  cagri: 'M6 23c3-3 3-6 3-10a8 8 0 0 1 16 0c0 4 0 7 3 10zM14 27a3 3 0 0 0 6 0M17 5V2',
};
const icon = (id) => { const t = document.createElement('template'); t.innerHTML = `<svg viewBox="0 0 34 30" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="${ICONS[id]}"/></svg>`; return t.content.firstChild; };
const put = (el, text) => { if (el.textContent !== text) el.textContent = text; };

// app: { room(), me(), send(m), left(), flashLaw(id), sheet(): cetveli aç }
export function createHisar(app) {
  const root = $('hisar'), canvas = root.querySelector('canvas'), mirror = new Mirror();
  let view = null, keep = null, siege = mirror.siege, run = null, laid = '', names = [], mine = -1, was = null, chosen = new Set(), drag = null;
  let heat = 0, feet = 0, news = 0, greet = 0, sheetAt = 0, opened = false, slow = 0, rows = '', offer = '', moonAt = -1;
  const noted = new Set(), heard = {}, did = { sent: false, poured: false, called: false, toggled: false };
  const room = () => app.room(), info = () => room()?.hisar, active = () => !!info() && room().phase !== 'lobby';
  const live = () => active() && mine >= 0 && ['countdown', 'playing'].includes(room().phase) && !siege.over;
  const army = () => siege.units.filter((u) => u && !u.side && u.owner === mine), ready = (u) => u?.live && u.mode !== 'rout' && u.mode !== 'gone', unit = (id) => siege.units.find((u) => u.id === id);
  const order = (m) => app.send({ t: 'h', ...m });
  const once = (k, v) => { const key = `${k}${v}`; if (noted.has(key)) return false; noted.add(key); return true; };

  // --- göstergeler: bir kez kurulur ---

  const button = (id, key, text, act) => { const b = h('button', { type: 'button', class: `hn-${id}`, onclick: () => { act(); b.blur(); } }, h('kbd', {}, key), icon(id), h('span', {}, text)); return b; }; // odak düğmede kalmaz: Boşluk kazana gitsin
  const ay = h('canvas', { width: 48, height: 48 }), state = h('b', { class: 'hn-durum' }), sky = h('div', { class: 'hn-gece' }, h('div', { class: 'hn-gok' }, h('i'), h('i'), h('i'), h('i'), h('i'), h('i'), ay), state);
  const say = h('p', { class: 'hn-haber', role: 'status', hidden: true }), ranks = h('section', { class: 'hn-ordu', 'aria-label': 'Bölüklerin' }), supply = h('section', { class: 'hn-takviye', 'aria-label': 'Takviye', hidden: true });
  const door = button('kapi', 'E', 'Kapıyı aç', () => gate()), pot = button('zift', 'Boşluk', 'Zift dök', () => pour()), bell = button('cagri', 'F', 'Yardım', () => call()), tools = h('section', { class: 'hn-is', 'aria-label': 'Kapın' }, door, pot, bell);
  root.append(sky, say, ranks, supply, tools);
  function tell(text, s = 3) { say.textContent = text; say.hidden = !text; news = s; }

  // --- kale ---

  // Kapıların sahipleri ve renkleri. Askerlerin boyası FERMAN'ın çizimindedir; çıkarken eski renkler geri konur
  function man(crew) {
    const i = crew.findIndex((q) => q.id === app.me().id), hues = crew.map((q) => COLORS[q.color].hex), key = JSON.stringify([i, crew.map((q) => [q.name, q.color])]);
    if (!view) view = new Ramparts(canvas);
    if (view.crew === key && was) return;
    was ??= SIDES.slice(); mine = i; names = crew.map((q, k) => (k === i ? 'Sen' : q.name));
    if (keep?.n !== crew.length) keep = castle(crew.length);
    const own = hueOf(hues[max(0, i)]);
    SIDES.length = 2; SIDES[0] = own; SIDES[1] = FOE; hues.forEach((c, k) => { SIDES[2 + k] = hueOf(c, names[k]); });
    Object.assign(view, { crew: key, me: i, keep, mine: own, tints: hues.join(), size: null }); laid = rows = offer = '';
  }
  // Zemin her çağrıda birkaç milisaniye boyanır; bitince true
  function lay(ms) {
    const key = `${innerWidth}x${innerHeight}`;
    if (laid !== key) { laid = key; run = view.stage(innerWidth, innerHeight, innerHeight > innerWidth ? { l: 0, r: 0, t: 110, b: 220 } : { l: 0, r: 0, t: 48, b: 6 }); }
    if (!run) return true;
    const end = performance.now() + ms; let done;
    do done = run.next().done; while (!done && performance.now() < end);
    if (done) { run = null; view.show(); rows = offer = ''; }
    return done;
  }
  onWipe(() => { if (view) { view.spoil?.(); view.size = null; laid = rows = offer = ''; } });

  // --- emirler ---

  const world = (e) => [(e.clientX * (canvas.width / innerWidth) - view.ox) / view.s, (e.clientY * (canvas.height / innerHeight) - view.oy) / view.s];
  function under([x, y]) {
    let best = null, d0 = 1e9;
    for (const u of army()) if (ready(u)) { const d = min(hypot(u.cx - x, u.cy - y), ...u.men.map((m) => hypot(m.x - x, m.y - y) + 12)); if (d < 32 * max(1, view.px * 0.7) && d < d0) { d0 = d; best = u; } }
    return best;
  }
  const onGate = ([x, y]) => { const q = keep.sides[mine]; return abs((x - q.x) * q.nx + (y - q.y) * q.ny) < 30 && abs((x - q.x) * q.tx + (y - q.y) * q.ty) < 40; };
  const list = () => [...chosen].map(unit).filter(ready);
  const course = (u, p) => { const { at } = siege.aim(u.type, ...p), path = siege.trace(u, at); return { from: { x: u.cx, y: u.cy }, path, shut: !path.length || hypot(path.at(-1)[0] - at[0], path.at(-1)[1] - at[1]) > 6 }; };
  function go(p, still = false) { // still: seçim bırakılmasın
    const ids = list().map((u) => u.id);
    if (ids.length) { if (list().some((u) => course(u, p).shut)) tell('Kapı kapalı, önünde bekleyecekler.', 2.6); play('pen'); order({ k: 'yolla', ids, x: round(p[0]), y: round(p[1]) }); did.sent = true; }
    if (!still) chosen.clear();
  }
  const toggle = (u, add) => { const had = chosen.has(u.id); if (!add) chosen.clear(); if (had) chosen.delete(u.id); else chosen.add(u.id); };
  function gate() { if (!live()) return; if (siege.gates[mine]?.broken) return tell('Kapın kırık. Nöbet bitince onarılır.', 2.4); order({ k: 'kapi' }); did.toggled = true; }
  function pour() { if (!live()) return; const g = siege.gates[mine]; if (!g || g.broken) return tell('Kazan surla birlikte devrildi.', 1.6); if (g.pot.load < 0.99) return tell('Zift daha kaynamadı.', 1.6); order({ k: 'zift' }); did.poured = true; }
  function call() { if (live()) { order({ k: 'cagri' }); did.called = true; } }
  canvas.addEventListener('pointerdown', (e) => {
    if (!live() || !view.ground) return;
    const p = world(e);
    if (e.button === 2) { if (chosen.size) go(p, true); return; }
    if (e.button) return;
    const u = under(p);
    if (u) { const had = chosen.has(u.id); if (!e.shiftKey && !had) chosen.clear(); chosen.add(u.id); canvas.setPointerCapture(e.pointerId); drag = { start: p, had, id: u.id, lines: [], moved: false }; return; }
    if (chosen.size) return go(p);
    if (onGate(p)) gate();
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!live() || !view.ground) return;
    const p = world(e), u = under(p);
    canvas.classList.toggle('sec', !!u || (!chosen.size && onGate(p))); canvas.classList.toggle('yolla', chosen.size > 0 && !u);
    if (drag && (drag.moved || hypot(p[0] - drag.start[0], p[1] - drag.start[1]) > 24)) { drag.moved = true; drag.lines = list().map((q) => course(q, p)); }
  });
  canvas.addEventListener('pointerup', (e) => { if (!drag) return; const { moved, had, id } = drag; drag = null; if (!live()) return; if (moved) go(world(e)); else if (had) chosen.delete(id); });
  canvas.addEventListener('pointercancel', () => { drag = null; });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  addEventListener('keydown', (e) => {
    if (!live() || e.repeat || e.ctrlKey || e.altKey || e.metaKey || e.target.closest?.('input, textarea') || document.querySelector(':popover-open')) return;
    if (e.code === 'Escape') { if (chosen.size) { chosen.clear(); e.preventDefault(); } return; } // seçim yoksa Ayarlar açılır
    const n = /^(?:Digit|Numpad)([1-5])$/.exec(e.code)?.[1], u = n && army()[n - 1];
    if (ready(u)) toggle(u, e.shiftKey);
    if (e.code === 'KeyA') chosen = new Set(army().filter(ready).map((q) => q.id));
    if (e.code === 'KeyE') gate(); if (e.code === 'KeyF') call();
    if (e.code === 'Space' && !e.target.closest?.('button')) { e.preventDefault(); pour(); }
  });

  // --- sesler ve haberler ---

  function noise(name, x, y, vol, { gap = 0.07, dip = 1 } = {}) { // kendi kapındaki daha yakından gelir
    const now = performance.now() / 1000; if (now - (heard[name] ?? -9) < gap) return; heard[name] = now;
    const g = siege.gates[mine] ?? { x: CX, y: CY }, near = min(1, hypot(x - g.x, y - g.y) / 900);
    playAt(name, { vol: vol * (1 - near * 0.62), pan: max(-0.8, min(0.8, (x - W / 2) / (W / 2))), dip });
  }
  function steps(dt) {
    if ((feet -= dt) > 0) return; feet = 0.36;
    const g = siege.gates[mine] ?? { x: CX, y: CY }, going = siege.units.filter((u) => u.live && (u.mode === 'march' || u.mode === 'rout') && !u.fight && !u.busy).sort((a, b) => hypot(a.cx - g.x, a.cy - g.y) - hypot(b.cx - g.x, b.cy - g.y));
    for (const [name, some, vol] of [['hoof', going.filter((u) => u.type === 'horse'), 0.36], ['march', going.filter((u) => u.type !== 'horse'), 0.22]]) some.slice(0, 2).forEach((u) => noise(name, u.cx, u.cy, vol, { gap: 0 }));
  }
  const HEAR = { // e: [ad, x, y, ...]
    clash: (x, y) => { noise(random() < 0.55 ? 'clang' : 'thrust', x, y, 0.34, { gap: 0.06 }); heat = min(1, heat + 0.014); },
    charge: (x, y) => { noise('slam', x, y, 0.6, { gap: 0.12 }); noise('shout', x, y, 0.36, { gap: 3 }); },
    brace: (x, y) => noise('clang', x, y, 0.5), bow: (x, y) => noise('bow', x, y, 0.26, { gap: 0.09 }),
    boom: (x, y) => noise('cannon', x, y, 0.7, { gap: 0.1, dip: 0.5 }), blast: (x, y) => noise('blast', x, y, 0.7, { gap: 0.1, dip: 0.4 }),
    death: (x, y) => noise('thud', x, y, 0.3, { gap: 0.09 }),
    ram: (x, y, g, big) => { noise(big ? 'hn-koc' : 'hn-vur', x, y, big ? 0.9 : 0.42, { gap: big ? 0.12 : 0.1 }); heat = min(1, heat + 0.01); const q = siege.gates[g]; if (g === mine && q.hp < q.max * 0.5 && once('yari', room().round)) tell('Kapın dayanmıyor. Yardım çağır ya da arkasını tut.', 4); },
    door: (x, y) => noise('hn-kapi', x, y, 0.8), shut: (x, y) => noise('hn-kapan', x, y, 0.8), pour: (x, y) => noise('hn-zift', x, y, 0.95, { gap: 0.1, dip: 0.6 }),
    break: (x, y, g) => { noise('hn-kirik', x, y, 1, { gap: 0, dip: 0.3 }); noise('shout', x, y, 0.6, { gap: 1 }); tell(g === mine ? 'Kapın düştü! Sancağa koşuyorlar.' : `${names[g]} kapısını kaybetti.`, 4); },
    call: (x, y, g) => { noise('hn-can', x, y, 0.9, { gap: 0.4, dip: 0.6 }); if (g !== mine) tell(`${names[g]} yardım istiyor.`, 3.4); },
    rout: (x, y, id, owner, type) => { noise('wail', x, y, 0.4, { gap: 0.8 }); if (owner !== null && owner === mine) tell(`${TROOPS[type].name} bölüğün dağıldı, sancağın dibinde toparlanıyor.`, 3); },
    horn: () => { play('horn'); tell(room().round === info().rounds ? COMING.at(-1) : COMING[siege.watch], 5.5); }, retreat: () => play('trumpet'),
    chose: (x, y, p) => { if (p === mine) play('stamp'); }, held: () => play('mehter'),
    over: (x, y, won) => { if (won) { play('hn-horoz'); setTimeout(() => play('win'), 1500); } else play('lost'); },
    law: (x, y, rule, what, depth) => { app.flashLaw(rule); play('chain', depth); view.cry(HISAR_WHAT[what].shout, x, y, '#ffd84d'); },
  };
  // Olay dizisi, çizimin beklediği adlarla
  const SHAPE = { ram: ['g', 'big'], death: ['side', 'kind', 'by'], door: ['g', 'open'], pour: ['g', 'n'], shut: ['g'], jam: ['g'], break: ['g'], call: ['g'], clash: ['big'], charge: ['big'], brace: ['big'], bow: ['big'], boom: ['big'], blast: ['big'], bluff: [] };
  function hear([type, x, y, ...rest]) {
    if (SHAPE[type]) view.note({ type, x, y, ...Object.fromEntries(SHAPE[type].map((k, i) => [k, rest[i]])) });
    HEAR[type]?.(x, y, ...rest);
  }

  // --- her kare ---

  function moon(k) { // ay göğün üstünde ilerler, sabaha güneş olur
    ay.style.left = `${k * 100}%`; const step = floor(k * 40); if (step === moonAt) return; moonAt = step;
    const c = ay.getContext('2d'); c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, 48, 48); c.translate(24, 24); c.strokeStyle = '#1c1522'; c.lineWidth = 3;
    if (k > 0.9) { c.fillStyle = '#ffb53d'; c.beginPath(); for (let i = 0; i < 20; i++) { const a = (i / 20) * PI * 2, d = i % 2 ? 14 : 21; c.lineTo(Math.cos(a) * d, Math.sin(a) * d); } c.closePath(); c.fill(); c.stroke(); c.fillStyle = '#fff0c0'; c.beginPath(); c.arc(0, 0, 9, 0, PI * 2); c.fill(); return; }
    c.fillStyle = '#f6edd0'; c.beginPath(); c.arc(0, 0, 18, 0, PI * 2); c.fill(); c.stroke(); c.save(); c.clip(); c.fillStyle = 'rgba(28,22,56,.86)'; c.beginPath(); c.arc(-13 + k * 5, -4, 17, 0, PI * 2); c.fill(); c.restore();
  }
  function hud(dt) {
    const { phase } = room(), on = ['countdown', 'playing', 'roundEnd'].includes(phase) && !opened;
    sky.hidden = !on; ranks.hidden = tools.hidden = !on || mine < 0; if ((news -= dt) < 0 || !on) say.hidden = true;
    const q = info().crew[mine], want = on && phase === 'countdown' && q?.offer && !q.picked ? `${info().tour}/${q.offer.join()}` : '';
    if (offer !== want) {
      offer = want;
      if (want) supply.replaceChildren(h('p', {}, 'Birini seç'), ...q.offer.map((k, i) => { const face = h('canvas'), b = h('button', { type: 'button', onclick: () => { order({ k: 'sec', i }); q.picked = true; } }, face, h('span', {}, SUPPLY[k].name, h('small', {}, SUPPLY[k].note))); view.picture(face, k); return b; }));
    }
    supply.hidden = !want; root.classList.toggle('hn-secim', !!want);
    if (!on) return;
    moon(siege.hour);
    const sinking = siege.near[1] > siege.near[0], sec = ceil(app.left() / 1000); state.classList.toggle('acil', !siege.over && (sinking || siege.flag < 0.5));
    put(state, siege.over ? '' : phase === 'countdown' ? `Düşman ${sec} sn sonra` : sinking ? 'Sancak iniyor! Avluya koşun' : siege.flag < 0.98 ? `Sancak ${round(siege.flag * 100)}%` : siege.retreat ? 'Düşman çekiliyor' : siege.clock > RUSH - 40 && siege.clock < RUSH ? `${ceil(RUSH - siege.clock)} sn daha dayanın` : 'Düşman geliyor');
    if (mine < 0) return;
    const mates = army(), key = mates.map((u) => `${u.id}${u.type}`).join();
    if (rows !== key) { rows = key; ranks.replaceChildren(...mates.map((u, i) => { const face = h('canvas'), b = h('button', { type: 'button', 'aria-label': `${TROOPS[u.type].name} bölüğü`, onclick: (e) => { const q = unit(u.id); if (live() && ready(q)) toggle(q, e.shiftKey); b.blur(); } }, h('kbd', {}, String(i + 1)), face, h('b'), h('div', { class: 'can' }, h('i'))); view.picture(face, u.type); return b; })); }
    mates.forEach((u, i) => { const b = ranks.children[i], out = u.mode === 'rout'; put(b.querySelector('b'), u.live ? (out ? 'dağıldı' : `${u.live}`) : 'yok'); b.setAttribute('aria-pressed', String(chosen.has(u.id))); b.classList.toggle('kacti', out); b.classList.toggle('bitti', !u.live); b.querySelector('i').style.width = `${(100 * u.live) / u.n}%`; });
    for (const id of chosen) if (!ready(unit(id))) chosen.delete(id);
    const g = siege.gates[mine]; if (!g) return;
    const shut = !g.open && !g.broken, full = g.pot.load >= 0.99; put(door.lastChild, g.broken ? 'Kırık' : shut ? 'Kapıyı aç' : 'Kapıyı kapat'); door.classList.toggle('acik', !shut && !g.broken); door.classList.toggle('kirik', g.broken);
    pot.style.setProperty('--dolu', g.pot.load.toFixed(2)); pot.classList.toggle('hazir', full); put(pot.lastChild, g.broken ? 'Devrildi' : full ? 'Zift dök' : 'Kaynıyor'); pot.disabled = g.broken; bell.disabled = g.bell > 0;
  }

  function draw(now, dt) {
    root.hidden = false; man(info().crew); checkNow();
    if (!lay(view.ground ? 8 : 26) && !view.ground) return;
    const { phase } = room(), going = phase === 'playing' || phase === 'countdown';
    siege = mirror.show(now, dt, keep, hear);
    if (!siege.gates.length) return;
    heat = max(0, heat - dt * 0.12); if (phase === 'playing') steps(dt);
    if (drag && !live()) drag = null;
    view.draw({ siege, me: mine, chosen, drag: drag?.moved ? drag : null, now, dt, mix: 1, night: siege.hour, names, quiet: !going && phase !== 'roundEnd' });
    if (phase === 'countdown' && room().round === 1 && mine >= 0 && !$('ride')) { greet = greet || now + 7000; if (now < greet) view.hail(siege.gates[mine], now, (greet - now) / 1000); }
    if (sheetAt && now > sheetAt) { sheetAt = 0; opened = true; app.sheet(); }
    hud(dt); warmClips();
  }
  // Sunucudan yeni bilgi: nöbet başladı ya da bitti
  function onRoom() {
    const q = info(); if (!q) return;
    const { phase } = room();
    if (phase !== 'roundEnd') { sheetAt = 0; opened = false; }
    else if (!sheetAt && !opened) sheetAt = performance.now() + (q.result.last ? (q.result.won ? SHOW.last : SHOW.fell) : SHOW.watch);
    if (!['countdown', 'playing'].includes(phase)) { chosen.clear(); drag = null; }
    if (['countdown', 'playing'].includes(phase) && q.crew.every((p) => p.id !== app.me().id) && once('izle', q.tour)) tell('Bu nöbeti izliyorsun. Boş kapı olursa sıradaki nöbette senindir.', 9);
  }

  // --- ekranlar ---

  // Biten nöbetin cetveli
  function receipt() {
    const { result, crew } = info(), { won, last, author, fallen, watch } = result, me = app.me().id, who = crew.find((q) => q.id === author), n = info().rounds;
    return h('section', { class: 'form hn-cetvel' }, h('h2', {}, last ? (won ? 'Gün doğdu, kale sizin' : `Kale ${watch + 1}. nöbette düştü`) : `${watch + 1}. nöbet tutuldu`),
      last && h('p', { class: 'lead' }, won ? `${n} nöbetin ${n === 1 ? 'biri' : 'hepsi'} tutuldu.` : n - watch > 1 ? `Sancak indi. Sabaha ${n - watch - 1} nöbet kalmıştı.` : 'Sancak indi. Gün doğmak üzereydi.'),
      h('table', {}, h('thead', {}, h('tr', {}, ...['Nöbetçi', 'Düşürdüğü', 'Başkasının kapısında', 'Ziftle yakaladığı', 'Kapısı', 'Ulufe'].map((t) => h('th', { scope: 'col' }, t)))),
        h('tbody', {}, ...[...result.rows].sort((a, b) => b.pay - a.pay).map((r) => { const q = crew[r.i]; return h('tr', { class: q.id === me ? 'ben' : '' }, h('td', {}, dot(q.color), q.name), h('td', {}, String(r.kills)), h('td', {}, String(r.aid)), h('td', {}, String(r.burnt)), h('td', { class: r.fell ? 'dustu' : '' }, r.fell ? 'düştü' : `${max(1, round(r.low * 100))}%`), h('td', {}, `${r.pay}₺`)); }))),
      !last && room().law && h('p', { class: 'dip' }, author === me ? `Yasayı sen yazacaksın: ${fallen ? 'ilk senin kapın düştü' : 'en çok senin kapın hasar aldı'}.` : `Yasayı yazacak: ${who?.name ?? '?'}. ${fallen ? 'İlk onun kapısı düştü.' : 'En çok onun kapısı hasar aldı.'}`));
  }
  const how = () => [
    ['Kale', 'Herkes aynı tarafta, herkesin bir kapısı var. Gün doğana kadar altı nöbet dayanırsanız hepiniz kazanırsınız.'],
    ['Sancak', 'Düşman sancağın çevresinde sizden kalabalık kalırsa sancak iner. Dibe inerse kale düşer.'],
    ['Karanlık', 'Düşman karanlıkta gelir, ışığa girene kadar yalnız meşalesi görünür. Bazı meşaleler boştur.'],
    ['Bölükler', 'Sürükleyip yolla. Okçu sura çıkar ama kendi surunun dibini vuramaz; orayı zift temizler, komşunun okçusu yandan vurur.', 'Bölüğe dokun, sonra gideceği yere dokun. Okçu sura çıkar ama kendi surunun dibini vuramaz.'],
    ['Kapı', 'Kapın kırılırsa yanındaki sur da çöker. Gedik nöbet bitene kadar açık kalır.'],
    ['Yasa', 'Kapısı ilk düşen yazar, hiçbiri düşmediyse en çok hasar alan kapının sahibi. Yasa düşmanı da sizi de bağlar.'],
    ['Ulufe', `Düşürdüğün asker ${PAY.kill}₺, başkasının kapısındaysa ${PAY.kill + PAY.aid}₺. Kapısı ayakta kalan ${PAY.gate}₺ alır. Rüşvet bu paradan ödenir.`],
  ];
  // Lobide gecenin zorluğu
  const mapPicker = () => {
    const own = chooserOf(room()) === app.me().id, map = Object.hasOwn(NIGHTS, room().map ?? '') ? room().map : PLAIN, NOTE = { az: 'Düşman dörtte bir eksik gelir', orta: 'Düşman tam kadro gelir', cok: 'Düşman dörtte bir fazla gelir' };
    return [h('h3', {}, own ? 'Gece' : `Gece: ${NIGHTS[map]}`), h('div', { class: 'hn-geceler', role: 'group', 'aria-label': 'Gece' }, Object.entries(NIGHTS).map(([id, name]) => h('button', { type: 'button', key: `gece-${id}`, disabled: !own, 'aria-pressed': String(id === map), onclick: () => app.send({ t: 'map', map: id }) }, h('b', {}, name), h('small', {}, NOTE[id]))))];
  };
  // Maç sonu cetvelinde oyuncunun yanındaki söz
  function note(p) { const q = info()?.crew.find((x) => x.id === p.id); return q ? `${q.kills} asker düşürdü, kapısı ${q.fell ? `${q.fell} kez düştü` : 'hiç düşmedi'}` : 'kapısı yoktu'; }
  // İpuçlarının baktığı durum
  function clue() {
    if (mine < 0 || !siege.gates.length) return null;
    const g = siege.gates[mine], q = info().crew[mine];
    return { ...did, offer: room().phase === 'countdown' && !!q?.offer && !q.picked, low: !g.broken && g.hp < g.max * 0.55, crowd: siege.men.filter((m) => m.side && hypot(m.x - g.x, m.y - g.y) < 95).length > 4 && g.pot.load >= 0.99 && !g.broken, torches: siege.units.some((u) => u.lights), open: g.open && !g.broken && siege.units.some((u) => u.side && !u.hidden && u.live && hypot(u.cx - g.x, u.cy - g.y) < 260), sink: siege.near[1] > siege.near[0] };
  }

  return {
    clue, active, draw, onRoom, receipt, how, mapPicker, note,
    get opened() { return opened; },
    frame(s) { mirror.push(s); },
    // Perde kapalıyken kale boyanır
    fits(m) { if (!m.hisar) return true; man(m.hisar.crew); return lay(16); },
    mood: () => ({ state: room().phase === 'playing' && !siege.over ? 'war' : 'plan', heat: min(1, heat + siege.watch * 0.05), close: siege.flag < 0.6 ? 1 - siege.flag : siege.daylight * 0.6 }),
    // Maç dışında: tuval ve renkler bırakılır
    rest() {
      if (was && !info()) { SIDES.length = 0; SIDES.push(...was); was = null; if (view) { view.crew = null; view.clear(); } this.reset(); }
      if (!root.hidden && !active()) root.hidden = true;
    },
    reset() { mirror.tour = null; mirror.reset(); siege = mirror.siege; chosen.clear(); noted.clear(); drag = null; greet = sheetAt = heat = 0; opened = false; mine = -1; if (view) view.crew = null; rows = offer = ''; },
    resync: () => mirror.resync(),
    get siege() { return siege; }, get view() { return view; }, get mine() { return mine; }, get keep() { return keep; },
  };
}
