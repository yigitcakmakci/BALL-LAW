// Gezilen lobi: mahallenin ekranı, tuşları ve sesleri. Kuralları sunucuda işler (server/hall.js); Tab, asıl lobiyi açar.
import { MODES } from './modes.js';
import { mayName, onField } from './evening.js';
import { keep } from './prefs.js';
import { h } from './dom.js';
import { playAt, warmClips } from './sound.js';
import { CELLAR, FLOOR, GARAGE, HAN, MUHTAR, PAINTER, PARK, PITCH, SALON, TOOLS, TOWN, inside, roomAt, standAt, zoneAt } from './town/plan.js';
import { LATE, SONGS } from './town/rules.js';
import { Mirror } from './town/mirror.js';
import { View } from './town/view.js';
import { leaveHan, playHan, strike } from './town/band.js';
import { createTable } from './town/table.js';
import { FALLS, luckSpot } from './town/felt.js';
import { SPINNING, inSalon } from './town/luck.js';

const $ = (id) => document.getElementById(id), BANDS = ['Han takımı', 'Orta Çağ hanı'];
const PLACES = [
  [(x, y) => zoneAt(x, y) === CELLAR, 'Mahzen'], [(x, y) => zoneAt(x, y) === SALON, 'Talih Salonu'], [(x, y) => roomAt(x, y) === HAN, 'Kırık Mühür Hanı'], [(x, y) => roomAt(x, y) === MUHTAR, 'Muhtarlık'],
  [(x, y) => x < GARAGE.x + GARAGE.w + 30 && y > GARAGE.y - 30, 'Garaj'], [(x, y) => x < PARK.x + PARK.w + 30 && y > PARK.y - 30, 'Ağaçlık'],
  [(x, y) => x > 2650 && y < 940, 'Çınaraltı'], [(x, y) => y < PAINTER.y + 440 && y > PAINTER.y && x < 1040, 'Boyacı'], [(x, y) => inside(PITCH, x, y, -70), 'Kova Sahası'],
  [(x, y) => x > 2920 && y > 1240, 'Bostan'], [(x, y) => x > 1230 && x < 2630 && y < 970, 'Meydan'],
];
// Olayın sesi ve gücü. FAIR: herkes aynı duyar, kalanı uzaklaştıkça kısılır. PLACED: olayın kendi yeri vardır
const SOUND = {
  d: ['dash', 0.4], h: ['hit', 0.8], tea: ['over-flash', 0.7], drank: ['copied', 0.6], spill: ['smoke', 0.5], kick: ['over-map', 0.8], goal: ['applause', 0.7], color: ['pick', 0.8], deny: ['denied', 0.5],
  bump: ['over-ferman', 0.5], say: ['chat', 0.5], quip: ['chat', 0.35], tool: ['over-card', 0.7], wish: ['copied', 0.9], link: ['vote', 0.6], sit: ['over-ferman', 0.5], push: ['over-map', 0.5], armready: ['ready', 0.8], armgo: ['ready', 1], armwin: ['applause', 0.8],
  pet: ['over-flash', 0.5], hiss: ['dash', 0.3], flap: ['smoke', 0.18], seal: ['stamp', 1], hidden: ['ready', 0.5], pass: ['over-ball', 0.9], launch: ['curtain-down', 0.8], horn: ['denied', 1], open: ['ready', 1], tick: ['over-card', 1], board: ['over-ball', 0.8], suck: ['iris', 1], leave: ['curtain-down', 0.9],
  count: ['tick', 1], swap: ['stamp', 0.7], hop: ['pocket', 0.8], stake: ['bet', 0.9], unstake: ['bet', 0.6], ante: ['bet', 0.9], spin: ['roulette', 0.8], card: ['deal', 0.8], flip: ['deal', 1], win: ['payout', 1], lose: ['broke', 0.8], even: ['bet', 0.7], bust: ['broke', 1], chair: ['over-ferman', 0.5], stay: ['over-map', 0.5], aid: ['coin', 0.7],
  hole: ['deal', 0.9], street: ['deal', 1], fold: ['deal', 0.5], check: ['knock', 0.8], call: ['bet', 0.9], raise: ['bet', 1], lever: ['lever', 0.8], jackpot: ['jackpot', 1], throw: ['dice', 0.9], race: ['bell', 0.8], finish: ['bell', 1], lift: ['lift', 0.8], snap: ['snap', 0.9],
};
const FAIR = new Set(['goal', 'launch', 'open', 'tick', 'suck', 'leave', 'hidden', 'count', 'swap']), PLACED = new Set(['h', 'spill', 'kick', 'bump', 'hiss', 'flap']);

// app: { room(), me(), send(m), invite(), change() } change: panel açıldı ya da kapandı, lobi yeniden çizilsin
export function createTown(app) {
  const canvas = $('town'), street = $('street'), mirror = new Mirror(), view = new View(canvas);
  const id = () => app.me()?.id, active = () => app.room()?.phase === 'lobby', touch = matchMedia('(pointer: coarse)');
  let shown = false; // Tab'daki lobi açık mı
  view.stands.thud = (x) => { const m = self(); playAt('over-map', { vol: 0.9, pan: m ? Math.max(-0.7, Math.min(0.7, (x - m.x) / 1100)) : 0, dip: 1 }); };
  const table = createTable({ send: app.send, mirror, view, me: () => mirror.byId.get(id()) });
  let hopped = false; // top yuvaya düşerken seksek sesi bir kez çalar
  let late = false; // oylamanın son saniyeleri
  let hailed = false; // dolmuşa binmek istedi, kapının açılmasını bekliyor
  let learned = 0, dashed = 0; // 1 yürüdü, 2 atıldı, 4 bir şey kullandı

  // --- ekrandaki yazılar ---------------------------------------------------------------

  const code = h('strong'), place = h('span'), hint = h('p', { class: 'chip', role: 'status', hidden: true });
  const door = h('button', { type: 'button', class: 'chip', 'aria-expanded': 'false', 'aria-controls': 'overlay', onclick: () => toggle() }, 'Lobi ', h('kbd', {}, 'Tab'));
  const songs = h('section', { id: 'songs', 'aria-label': 'Şarkı isteği', hidden: true }, h('h2', {}, 'Ne çalsınlar?'),
    BANDS.map((name, b) => h('div', {}, h('h3', {}, name), SONGS.map((s, i) => s.band === b && h('button', { type: 'button', onclick: () => ask(i) }, h('kbd', {}, String(i + 1)), s.name, s.dance && h('small', {}, 'halay'))))));
  const notes = h('div', { id: 'notes', 'aria-label': 'Çalgı tuşları', hidden: true }, Array.from({ length: 8 }, (_, i) => h('button', { type: 'button', tabindex: -1, onpointerdown: (e) => { e.preventDefault(); note(i); } }, String(i + 1))));
  const use = h('button', { type: 'button', id: 'use', tabindex: -1, onpointerdown: (e) => { e.preventDefault(); act(); } }, 'Kullan');
  street.append(h('header', {},
    h('div', {}, h('div', { class: 'chip' }, code, place), h('button', { type: 'button', class: 'chip', onclick: () => app.invite() }, 'Davet et')),
    hint, h('div', {}, door)), songs, notes, table.panel, use);
  street.addEventListener('click', () => { if (street.contains(document.activeElement)) document.activeElement.blur(); }); // boşluk tuşu düğmeye değil topa gitsin

  const PROMPT = [() => (touch.matches ? 'Sol altı sürükle: yürü. Sağdaki tuşlar: atıl, kullan' : 'WASD: yürü. Boşluk: atıl. E: kullan. Enter: yaz. Tab: lobi')];
  const BOARD = () => (touch.matches ? 'Kullan\'a bas, bin' : 'E: hemen bin');
  function advise(p) {
    const { bus, chain, arm, poll } = mirror, i = chain.indexOf(id()), room = app.room(), kick = bus && Math.max(0, Math.ceil(bus.left));
    let text = '';
    if (!bus) hailed = false;
    const pick = room.coming && room.evening?.picker === id() && MODES[room.mode].maps ? ' Haritayı lobiden seçebilirsin.' : '';
    if (view.stands.naming) text = ''; // tabelalar devrilirken sonucu yazı söylemesin
    else if (bus?.phase === 'come') text = hailed ? `${MODES[room.mode].name} dolmuşu geliyor, gelince binersin` : `${room.scope === 'tek' || room.coming ? '' : 'Torbadan çıktı: '}${MODES[room.mode].name} dolmuşu geliyor.${pick || ` ${BOARD()}`}`;
    else if (bus?.phase === 'wait') text = p?.aboard ? `Bindin. Kalkışa ${kick}` : `Dolmuş durakta. ${BOARD()}. Kalkışa ${kick}${pick && `.${pick}`}`;
    else if (bus?.phase === 'suck') text = 'Gelmeyenler kapıdan içeri çekiliyor';
    else if (poll) text = p && standAt(p.x, p.y) < 0 ? 'İstediğin oyunun halkasında dur' : '';
    else if (!bus && p) {
      if (table.busy) text = '';
      else if (learned < 3) text = PROMPT[0]();
      else if (p.seat !== null) text = { wait: 'Karşına biri otursun', ready: 'Hazırlan', go: touch.matches ? 'Atıl tuşuna art arda bas!' : 'Boşluğa art arda bas!', done: '' }[arm.phase];
      else if (p.tool !== null) text = `${TOOLS[p.tool].name} sende. ${touch.matches ? 'Aşağıdaki tuşlarla' : '1-8 ile'} çal`;
      else if (i === 0) text = chain.length > 1 ? 'Halay başı sensin, gezdir' : 'Halay başı sensin, birinin katılmasını bekle';
      else if (i > 0) text = 'Halaydasın. Çıkmak için E ya da boşluk';
      else if (p.on === 'tea') text = 'Çayını 9 saniyede içersen hızlanırsın. Sert çarpan döker';
      else if (p.on?.startsWith('can')) text = 'Kazana girdin, rengin değişti';
      else if (inSalon(p)) text = table.tip(p);
      else if (zoneAt(p.x, p.y) === CELLAR) text = 'Yalnızca fenerinin aydınlattığını görürsün. Uzak köşedeki ip kuyuya çıkar';
      else if (inside(PITCH, p.x, p.y)) text = `Evrak topunu ${p.team ? 'soldaki' : 'sağdaki'} kovaya sok`;
      else if (roomAt(p.x, p.y) === HAN && inside(FLOOR, p.x, p.y)) text = 'Piste çıktın. E ile halay kur ya da zincire katıl';
      else if (room.players.length === 1) text = 'Davet linkini kopyala, arkadaşlarına at. Tab\'daki lobiden bot da ekleyebilirsin';
    }
    if (hint.textContent !== text) { hint.textContent = text; hint.hidden = !text; }
    const way = poll?.left > LATE && mayName(room, id()) ? 'Aday göster ' : 'Lobi ';
    if (door.firstChild.data !== way) door.firstChild.data = way;
    const where = p ? PLACES.find(([is]) => is(p.x, p.y))?.[1] ?? 'Sokak' : 'Meydan';
    if (place.textContent !== where) place.textContent = where;
    notes.hidden = shown || !p || p.tool === null;
    table.show(shown ? null : p, performance.now());
    if (!songs.hidden && (shown || mirror.offer(p)?.kind !== 'tips')) songs.hidden = true;
  }

  // --- tuşlar -----------------------------------------------------------------------------

  const self = () => mirror.byId.get(id()), roaming = () => active() && !shown;
  function toggle(open = !shown) {
    if (open === shown || (open && (!active() || app.room().leaving))) return;
    shown = open;
    songs.hidden = true;
    app.change(open);
    render();
    if (open && onField(app.room())) document.querySelector('#overlay .turn')?.scrollIntoView(); // telefonda kartlar panelin altında kalıyor
  }
  function ask(i) { if (SONGS[i]) app.send({ t: 'song', id: SONGS[i].id }); songs.hidden = true; }
  function note(n) { const p = self(); if (p?.tool == null) return; app.send({ t: 'note', n }); mirror.strum(p.id); strike(p.tool, n); } // kendi sesini beklemeden duyar
  function act() {
    if (roaming() && ['come', 'wait'].includes(mirror.bus?.phase)) { hailed = true; app.send({ t: 'act' }); return; }
    if (roaming() && table.act()) { learned |= 4; return; }
    const kind = roaming() && mirror.offer(self())?.kind;
    if (!kind) return;
    learned |= 4;
    if (kind === 'tips') songs.hidden = !songs.hidden; else app.send({ t: 'act' });
  }
  addEventListener('keydown', (e) => {
    if (!active() || e.target.closest?.('input, textarea') || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === 'Tab') { e.preventDefault(); if (!e.repeat) toggle(); return; }
    if (e.key === 'Escape' && table.leave()) return;
    if (e.key === 'Escape') { if (shown && !document.querySelector(':popover-open')) toggle(false); songs.hidden = true; return; }
    if (shown || e.repeat) return;
    const n = /^(?:Digit|Numpad)([1-8])$/.exec(e.code)?.[1];
    if (n && !songs.hidden) ask(n - 1); else if (n && !table.digit(+n)) note(n - 1);
    if (e.code === 'KeyQ') table.second();
    if (e.code === 'KeyE') act();
  });

  // --- sesler: yeri ve uzaklığı duyulur ---------------------------------------------------------

  function hear(e, m) {
    const spot = luckSpot(e, mirror);
    if (spot) { bet(e, m, spot); return; }
    const [kind, a, b, power] = e, s = SOUND[kind], put = PLACED.has(kind), p = put || typeof a !== 'number' ? null : mirror.byId.get(a), at = put ? { x: a, y: b } : kind === 'quip' ? mirror.clerks[a] : p, mine = a === id() && !put;
    if (!s || ((kind === 'deny' || kind === 'seal') && !mine) || (kind === 'd' && mine)) return;
    const far = at && m ? Math.hypot(at.x - m.x, at.y - m.y) : 0, near = FAIR.has(kind) || mine ? 1 : Math.max(0, 1 - far / 850) * 0.8;
    playAt(s[0], { vol: s[1] * near, pan: at && m ? Math.max(-0.7, Math.min(0.7, (at.x - m.x) / 1100)) : 0, dip: 1 }, kind === 'h' ? Math.min(1, power / 1400) : undefined);
  }

  // Salonun sesi yukarı çıkmaz, uzaktaki masa kısılır; başkasının kazancı kendininkinden kısık duyulur
  function bet([kind, a], m, at) {
    const s = SOUND[kind], mine = a === id() && !['card', 'flip', 'drop', 'street', 'dice', 'finish', 'snap'].includes(kind);
    if (!s || !m || !inSalon(m)) return;
    const near = mine ? 1 : Math.max(0, 1 - Math.hypot(at.x - m.x, at.y - m.y) / 760) * (['win', 'lose', 'bust', 'lever'].includes(kind) ? 0.35 : 0.75);
    playAt(s[0], { vol: s[1] * near, pan: Math.max(-0.7, Math.min(0.7, (at.x - m.x) / 1100)), dip: 1 });
  }
  function hop(m) {
    const { wheel: q } = mirror.luck, falling = q.phase === 'spin' && 1 - (q.until - mirror.t) / SPINNING > FALLS;
    if (falling && !hopped && m) bet(['hop'], m, luckSpot(['spin'], mirror));
    hopped = falling;
  }

  // --- her kare --------------------------------------------------------------------------------

  function draw(now, dt) {
    const room = app.room(), events = mirror.show(now, dt, room.players, room.mode), me = self();
    for (const e of events) {
      view.event(e, mirror, id());
      hear(e, me);
      if (e[0] === 'color' && e[1] === id()) keep('renk', String(e[2])); // sonraki odada da bu renkle girer
      if (e[0] === 'note' && e[1] !== id() && me && roomAt(me.x, me.y) === HAN) strike(e[2], e[3], 0.7);
    }
    hop(me);
    if (late !== (late = mirror.poll?.left <= LATE) && late && shown) toggle(false); // paneldeki de halkasına koşsun
    view.stands.show(room.evening);
    view.draw(dt, now, mirror, id(), shown || table.busy ? null : mirror.offer(me));
    advise(me);
    playHan(mirror, me);
    warmClips();
  }
  setInterval(() => { if (document.hidden && active()) playHan(mirror, self()); }, 400); // sekme arkadayken kare çizilmez, müzik sürsün

  function render() {
    const on = active();
    canvas.hidden = !on;
    street.hidden = !on || shown;
    document.body.classList.toggle('stroll', on && !shown);
    door.disabled = !!app.room()?.leaving;
    if (on) code.textContent = app.room().code;
  }
  // Maç başladı ya da odadan çıkıldı: resimler bellekten atılır, han susar
  function rest() { shown = false; songs.hidden = true; mirror.reset(); mirror.tour = null; view.rest(); leaveHan(); }

  return {
    draw, toggle, roaming,
    get shown() { return shown; },
    ahead: (m) => view.ahead(m?.evening), // zemini önceden boyar; görünecek yer hazırsa true
    push: (snap) => mirror.push(snap), news: (m) => mirror.news(m), casino: (m) => mirror.casino(m), resync: () => mirror.resync(),
    said: (m) => { if (active()) view.bubble(m.id, m.text); },
    deep: () => { const p = self(); return !!p && zoneAt(p.x, p.y) === CELLAR; },
    moved(x, y) { if (x || y) learned |= 1; table.walk(!!(x || y)); },
    dash() {
      if (table.space()) return;
      const now = performance.now(), p = self();
      learned |= 2;
      app.send({ t: 'dash' });
      if (p?.alive && p.seat === null && now - dashed > 1100) { dashed = now; playAt('dash', { vol: 0.6, pan: 0, dip: 1 }); }
    },
    onRoom(prev) {
      const room = app.room();
      if (active() && room.leaving) shown = false; // herkes dolmuşu görsün
      else if (active() && room.evening?.waiting && !room.evening.stands && !(prev?.phase === 'lobby' && prev.evening?.waiting)) shown = true; // oylama açıldı
      else if (active() && shown && onField(room) && !mayName(room, id()) && mayName(prev ?? room, id())) shown = false; // adayını gösterdi, halkasına yürüsün
      if (!active() && prev?.phase === 'lobby') rest();
      render();
    },
    reset() { rest(); render(); },
    mirror, view, // denemek ve ölçmek için
  };
}
