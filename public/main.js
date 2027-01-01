import { APPEAL_COST, BET_POINTS, BRIBE_MAX, COLORS, GUESS_POINTS } from './shared.js';
import { LAW_NAME, MODES, lawName, skin, standing, worth as worthIn } from './modes.js';
import { createPvp } from './pvp-client.js';
import { createFerman } from './ferman-client.js';
import { createSteer } from './steer.js';
import { createHands } from './eller.js';
import { RANK, captionOf, createCamera } from './foto.js';
import { createSeal } from './muhur.js';
import { createNara, cry, laugh, learn, naraOff, ouch, setNaraOff } from './nara.js';
import { LINE_NAME, createDurak } from './durak-client.js';
import { SITE_NAME, createYol } from './yol-client.js';
import { createHisar } from './hisar-client.js';
import { NIGHT_NOISES } from './hisar/noises.js';
import { createDivan } from './divan-client.js';
import { createCevirme } from './cevirme-client.js';
import { ride as flight } from './cevirme/ride.js';
import { createParti } from './parti-client.js';
import { ABOUT, from } from './parti/about.js';
import { PARTI_NOISES, SHARED } from './parti/noises.js';
import { COUNCIL_NOISES } from './divan/noises.js';
import { ride as rollout } from './durak/ride.js';
import { createDerbi } from './derbi-client.js';
import { ride as walkout } from './derbi/ride.js';
import { createTown } from './town-client.js';
import { CLINKS } from './town/clinks.js';
import { createChat } from './chat.js';
import { hush, proclaim } from './filozof/filozof.js';
import { isMotto } from './filozof/soz.js';
import { createLobby, soundButton } from './lobby.js';
import { watchButtons, watchHover } from './buttons.js';
import { CUES } from './cues.js';
import { desk as table } from './noir/desk.js';
import { NOISES } from './noir/noises.js';
import { BAG_NOISES } from './emanet/noises.js';
import { RIVAL_NOISES } from './hasim/noises.js';
import { SHOTS } from './noir/shots.js';
import { NOISES as CAMPAIGN } from './sefer/noises.js';
import { ride as march } from './sefer/ride.js';
import { tent } from './sefer/tent.js';
import { ride } from './noir/ride.js';
import { ride as outing } from './panayir/ride.js';
import { createCazgir, speechIn } from './panayir/cazgir.js';
import { NOISES as FAIR } from './panayir/noises.js';
import { CATCH } from './panayir/carry.js';
import { prepareFair, stands } from './panayir/air.js';
import { spoken } from './sefer/crier.js';
import { curtain, enact, iris, part, stamping } from './curtain.js';
import { scene, secret, strip } from './art/cards.js';
import { bench, token } from './art/lobby.js';
import { player as kitted, ride as mount } from './art/kursu.js';
import { createAccount } from './account.js';
import { onAdopt } from './prefs.js';
import { createTips } from './tips.js';
import { dot, h } from './dom.js';
import { Renderer } from './render.js';
import { setupInput, stickPad } from './input.js';
import { decode, decodeTape, isTape, receipts } from './wire.js';
import { createReplay } from './replay.js';
import { directLink } from './direct.js';
import { canCopy, copyImage, saveImage, today } from './gazette.js';
import { eveningPaper, eveningSteps, standings } from './evening.js';
import { SHAPES } from './shapes.js';
import { onWipe } from './vault.js';
import { addClips, isMuted, play, plays, prepareNext, setMuted, setSoundLevel, soundLevel, unlock } from './sound.js';
import { yieldTo, follow, isMusicOff, musicLevel, musicSet, setMusicLevel, setMusicOff, setMusicSet } from './soundtrack.js';
import { LAW_BAND } from './music.js';

const $ = (id) => document.getElementById(id);
const overlay = $('overlay'), banner = $('banner');

let ws = null;
let direct = null; // tünele uğramayan bağlantı
let moves = 0, heading = [0, 0]; // son yollanan yön
let me = null; // { id, token, code }
let room = null;
let endsAt = 0;
let retry = 0;
let homeError = '';
let lastDash = 0;
let lastTick = 0;
let pings = new Map(); // oyuncu -> ms
let openLaw = null; // tahmin ve dava paneli açık olan yasa
let draft = null; // hazırlanan rüşvet: { round, kind, card, want, points }
let held = false; // ekran geçişi sürüyor, gelen oda bilgisi ve kareler bekliyor
let quiet = false; // ekranı geçiş değiştiriyor, panolar ayrıca canlanmasın
const waiting = [];

// --- bağlantı ------------------------------------------------------------------

function connect(first) {
  ws?.close();
  const sock = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}`);
  ws = sock;
  sock.binaryType = 'arraybuffer';
  sock.onopen = () => { retry = 0; sock.send(JSON.stringify(first)); };
  sock.onmessage = (e) => {  if (sock === ws) incoming(e.data); };
  sock.onclose = (e) => {
    if (sock !== ws) return;
    direct?.close();
    direct = null;
    if (e.code === 4001) { leave('Oyun başka bir sekmede açıldı.', true); return; }
    if (!me) { homeError ||= 'Sunucuya ulaşılamadı. Linki atan kişinin oyunu açık mı?'; renderHome(); return; }
    document.body.classList.add('offline');
    if (++retry > 20) { leave('Bağlantı koptu.', true); return; }
    setTimeout(() => connect({ t: 'join', code: me.code, token: me.token, name: savedName() }), Math.min(400 * retry, 3000));
  };
}

// Hem tünelden hem doğrudan yoldan gelen mesajlar buraya düşer
function incoming(data) {
  if (typeof data !== 'string') {
    if (isTape(data)) return pass(decodeTape(data), (tape) => { if (room?.phase === 'roundEnd') replay.load(tape, room.pvp ? pvp.view : renderer); });
    const snap = decode(data);
    acks.got(snap);
    return pass(snap, watch);
  }
  const m = JSON.parse(data);
  if (m.t === 'room') m.at = performance.now();
  if (['room', 'plan', 'bid', 'divan'].includes(m.t)) pass(m, receive); else receive(m);
}
const watch = (snap) => (snap.battle ? pvp : snap.war ? ferman : snap.trip ? durak : snap.chase ? cevirme : snap.derby ? derbi : snap.dig ? yol : snap.siege ? hisar : snap.parti ? parti : snap.town ? town : renderer)[snap.battle || snap.war || snap.trip || snap.chase || snap.derby || snap.dig || snap.siege || snap.parti ? 'frame' : 'push'](snap);
const pass = (x, use) => { if (held) waiting.push([x, use]); else use(x); };

const viaTunnel = (m) => { if (ws?.readyState === WebSocket.OPEN) ws.send(JSON.stringify(m)); };
const send = (m) => { if (!direct?.send(JSON.stringify(m))) viaTunnel(m); };
const acks = receipts((k, w) => send({ t: 'a', k, w }));
const steer = () => pvp.active() || (['ferman', 'durak', 'derbi', 'yol', 'hisar', 'divan', 'cevirme'].includes(room?.mode) && room.phase !== 'lobby') || !!room?.parti || send({ t: 'in', x: heading[0], y: heading[1], s: ++moves });
const isLocal = ['localhost', '127.0.0.1'].includes(location.hostname);
const savedName = () => localStorage.getItem('ad') ?? '';

const seatIn = (box) => { try { return JSON.parse(box.getItem('oda')); } catch { return null; } };
// Odadaki yerini unut; başka sekmenin yeri durur
function forget(any = false) { if (any || seatIn(localStorage)?.token === me?.token) localStorage.removeItem('oda'); }

function leave(message = '', keep = false) {
  if (!keep) forget();
  const old = ws;
  ws = null;
  old?.close();
  direct?.close();
  direct = null;
  me = null;
  room = null;
  held = false;
  waiting.length = 0;
  openLaw = null;
  $('sheet').hidden = true;
  lobby.reset();
  chat.reset();
  hush();
  town.reset();
  homeError = message;
  sessionStorage.removeItem('oda');
  document.body.classList.remove('offline');
  renderHome();
  if (account.me) account.refresh().then(() => { if (!room && !me) renderHome(); }); // sicili odada değişti
}

function receive(m) {
  if (m.t === 'joined') {
    me = { id: m.id, token: m.token, code: m.code };
    for (const box of [sessionStorage, localStorage]) box.setItem('oda', JSON.stringify(me)); // ikincisi, sekme kapanırsa diye
    history.replaceState(null, '', `?oda=${m.code}`);
    document.body.classList.remove('offline');
    waiting.length = 0;
    renderer.tour = null;
    acks.reset();
    pvp.reset();
    ferman.reset();
    durak.reset();
    derbi.reset();
    yol.reset();
    hisar.reset();
    divan.reset();
    cevirme.reset();
    parti.reset();
    town.reset();
    direct?.close();
    direct = isLocal ? null : directLink({ signal: (s) => viaTunnel({ t: 'rtc', ...s }), message: incoming });
    direct?.start();
  } else if (m.t === 'home') { ws.close(); ws = null; forget(true); } // eski yeri tutulmuyor, davet ekranında kalır
  else if (m.t === 'rtc') direct?.receive(m);
  else if (m.t === 'yol') {
    renderer.resync(); // iki yolun gecikmesi farklı
    pvp.view.resync();
    ferman.resync();
    hisar.resync();
    town.resync();
    direct?.path(m.dogrudan);
    steer(); // kopan yolda kaybolan son yön basılı kalmasın
  } else if (m.t === 'room') {
    if (me) { enter(m); requestAnimationFrame(() => chat.dodge()); } // kimlik mesajından önce gelen ilk oda bilgisi atlanır; hemen ardından yenisi gelir
  } else if (m.t === 'plan') { if (room) ferman.plan(m); }
  else if (m.t === 'bid') { if (room) ferman.bids(m.bids); }
  else if (m.t === 'divan') { if (room) divan.table(m); }
  else if (m.t === 'mark') { if (room?.pvp) pvp.mark(m); else if (room?.ferman) ferman.mark(m); else if (room?.derbi) derbi.mark(m); }
  else if (m.t === 'koy') yol.aim(m);
  else if (m.t === 'chat') { chat.add(m); if (!m.note) { town.said(m); if (room && isMotto(m.text)) proclaim(!outside(room)); } }
  else if (m.t === 'chats') chat.load(m.list);
  else if (m.t === 'town') town.news(m);
  else if (m.t === 'luck') town.casino(m);
  else if (m.t === 'ping') { pings = new Map(m.p); renderPings(); }
  else if (m.t === 'el' || m.t === 'tokat') { if (room) hands.news(m); }
  else if (m.t === 'toast') { toast(m.text, m.kind); if (m.kind === 'guilty') play('guilty'); if (m.kind === 'solved') play('win'); if (m.kind === 'coin') play('coin'); }
  else if (m.t === 'error') { if (m.taken) account.way = 'giris'; leave(m.text); if (m.taken) $('pass')?.focus(); }
}

// --- ekran geçişleri -----------------------------------------------------------------

const outside = (r) => ['lobby', 'final'].includes(r.phase); // maç dışı ekranlar
function setRoom(m) {
  const prev = room;
  m.all = [...m.players, ...m.gone]; // tur sürerken çıkanın da adı ve rengi bilinsin
  room = m;
  endsAt = m.left == null ? 0 : m.at + m.left;
  if (!prev || prev.mac !== m.mac) camera.reset(); // fotoğraf yalnızca kendi maçının gazetesine girer
  learn(m); nara.enter(); hands.enter();
  onRoom(prev);
  nara.paint();
  account.renew();
}

// Ekranı kökten değiştiren bilgi, geçiş hazır olunca işlenir. Sonradan gelenler de sırasını bekler
function enter(m) {
  if (room && outside(room) && !outside(m)) {
    const calm = document.hidden || matchMedia('(prefers-reduced-motion: reduce)').matches, others = m.players.filter((p) => p.in && p.id !== me.id);
    if (room.phase === 'lobby' && m.phase === 'buy' && !calm) return hold(m, (go) => ride({ riders: others, me: m.players.find((p) => p.id === me.id)?.color ?? 0, place: MODES.pvp.maps[m.pvp.map], note: m.evening ? opening(m).title : MODES[m.mode].name }, go));
    if (room.phase === 'lobby' && m.phase === 'tender' && !calm) return hold(m, (go) => march({ riders: m.players.filter((p) => p.on && p.id !== me.id), me: m.players.find((p) => p.id === me.id) ?? { color: 0, team: 0 }, place: MODES.ferman.maps[m.ferman.map], note: m.evening ? opening(m).title : 'FERMAN, 1. savaş', ready: ferman.fits }, go));
    if (room.phase === 'lobby' && m.mode === 'klasik' && m.phase === 'countdown' && !calm) return hold(m, (go) => outing({ riders: others, me: m.players.find((p) => p.id === me.id) ?? { id: 0, name: '', color: 0 }, place: m.evening ? opening(m).title : 'SUMO', note: m.evening ? opening(m).note : `${m.rounds} tur, tek kazanan` }, go));
    if (room.phase === 'lobby' && m.mode === 'durak' && m.phase === 'countdown' && !calm) return hold(m, (go) => rollout({ crew: m.durak.crew, me: m.durak.crew.find((p) => p.id === me.id) ?? m.durak.crew[0], place: m.evening ? opening(m).title.toLocaleUpperCase('tr') : 'SON DURAK', note: m.evening ? opening(m).note : `${LINE_NAME}, ${m.rounds} sefer` }, go));
    if (room.phase === 'lobby' && m.mode === 'cevirme' && m.phase === 'countdown' && !calm) return hold(m, (go) => flight({ crew: m.cevirme.crew, me: m.cevirme.crew.find((p) => p.id === me.id) ?? m.cevirme.crew[0], place: m.evening ? opening(m).title.toLocaleUpperCase('tr') : 'ÇEVİRME', note: m.evening ? opening(m).note : `Bu gecenin zabıtası: ${m.cevirme.crew.find((p) => p.id === m.cevirme.cop).name}` }, go));
    if (room.phase === 'lobby' && m.mode === 'derbi' && m.phase === 'countdown' && !calm) return hold(m, (go) => walkout({ crew: m.derbi.crew, me: m.derbi.crew.find((p) => p.id === me.id) ?? m.derbi.crew[0], place: m.evening ? opening(m).title : MODES.derbi.name, note: m.evening ? opening(m).note : MODES.derbi.teams.join(', ') }, go));
    return hold(m, (go) => curtain({ mode: skin(m.mode), ...opening(m) }, go, () => (m.mode === 'hisar' ? hisar.fits(m) : m.mode !== 'ferman' || ferman.fits())));
  }
  const swap = room ? outside(m) && (m.phase !== room.phase || (m.mode !== room.mode && (m.phase !== 'lobby' || town.shown)) || !!m.evening?.closed !== !!room.evening?.closed) : overlay.dataset.view === 'home';
  if (!swap || document.hidden) return setRoom(m);
  // Daire, basılan mod kartından ya da girişteki düğmeden açılır
  const from = (room ? room.mode !== m.mode && (document.querySelector(`[data-key=mod-${m.mode}]`) ?? document.querySelector(`[data-kind=${MODES[m.mode].kind}]`)) : overlay.querySelector('.primary'))?.getBoundingClientRect?.(), start = performance.now();
  hold(m, (go) => {
    // Mahallenin ve FERMAN'ın zemini önceden boyanır
    const ready = () => (m.phase === 'lobby' ? town.ahead(m) : m.mode !== 'ferman' || !outside(m)) || document.body.classList.contains('camp') || ferman.ahead(m.ferman?.map ?? m.map) || performance.now() - start > 1500;
    const poll = () => { if (ready()) iris(go, from ? { x: from.x + from.width / 2, y: from.y + from.height / 2 } : null, m.phase === 'final'); else setTimeout(poll, 12); };
    poll();
  });
}
function hold(m, start) {
  held = true;
  waiting.unshift([m, setRoom]);
  start(() => {
    held = false;
    quiet = true;
    const first = waiting.shift();
    first?.[1](first[0]);
    paint(performance.now(), 0);
    quiet = false;
    requestAnimationFrame(() => chat.dodge()); // yeni ekranın düğmeleri sohbetin altında kalmasın
    while (waiting.length && !held) { const [x, use] = waiting.shift(); use(x); }
  });
}
const opening = (m) => (m.evening?.crown ? { title: 'Gece finali', note: ABOUT.taht.note(1, m.parti) } : m.evening ? { title: `${m.evening.no}. maç`, note: `${MODES[m.mode].name}${m.evening.final ? ', puanlar iki kat' : ''}` } : {
  title: ABOUT[m.mode]?.sheet.title(m.round) ?? (m.mode === 'ferman' ? `${m.round}. savaş` : m.mode === 'durak' ? `${m.round}. sefer` : m.mode === 'derbi' ? MODES.derbi.name : m.mode === 'yol' ? 'Yol Çalışması' : m.mode === 'hisar' ? `${m.round}. nöbet` : m.mode === 'divan' ? `${m.round}. mevsim` : m.mode === 'cevirme' ? `${m.round}. gece` : `${m.round}. tur`),
  note: m.parti ? ABOUT[m.mode].note(m.rounds, m.parti) : m.mode === 'durak' ? LINE_NAME : m.mode === 'derbi' ? MODES.derbi.teams.join(', ') : m.mode === 'yol' ? `${SITE_NAME}, ${m.rounds} yarış` : m.mode === 'hisar' ? `${MODES.hisar.maps[m.hisar.night]}, sabaha ${m.hisar.rounds} nöbet` : m.mode === 'divan' ? `${MODES.divan.maps[m.divan.map]}, ${m.rounds} mevsim` : m.mode === 'cevirme' ? `Semt, ${m.rounds} gece` : m.mode === 'klasik' ? SHAPES[m.arena?.shape]?.name ?? 'Düz arena' : MODES[m.mode].maps[(m.pvp ?? m.ferman)?.map] ?? '',
});

// --- arena ------------------------------------------------------------------------

const renderer = new Renderer($('arena'), $('stage'), { onEvent, onCheer: (p) => play('cheer', p) });
const bearer = (id) => { const p = room?.all.find((q) => q.id === id); return { name: p?.name ?? '?', color: COLORS[p?.color ?? 7].hex }; };
const pvp = createPvp({
  face: bearer,
  room: () => room, me: () => me, send, toast, cry, flashLaw, lawText: (r) => lawText(r), nameOf: (id) => nameOf(id), heading: () => heading,
  teamOf: (id) => room?.all.find((p) => p.id === id)?.team, reportButton: (p) => reportButton(p), pad: stickPad, left: () => Math.max(0, endsAt - performance.now()),
});
const ferman = createFerman({
  face: bearer,
  room: () => room, me: () => me, send, toast, flashLaw, lawText: (r) => lawText(r), nameOf: (id) => nameOf(id), reportButton: (p) => reportButton(p),
  left: () => Math.max(0, endsAt - performance.now()), busy: stamping, newcomer: () => tips.fresh('ferman-ordu'),
});
const tips = createTips($('tip'));
new ResizeObserver(() => document.body.style.setProperty('--ipucu', `${$('tip').offsetHeight}px`)).observe($('tip')); // telefonda panolar ipucu kadar aşağı kayar
// Dik telefonda skorlar üstten, yasalar alttan büyür: modların göstergeleri bu iki kenarın arasına dizilir (public/dik.css)
const edges = new ResizeObserver(() => { const s = $('scores').getBoundingClientRect(), l = $('laws').getBoundingClientRect(), css = document.body.style; css.setProperty('--tavan', `${Math.round(s.height ? s.bottom : $('bar').getBoundingClientRect().bottom)}px`); if (l.height) css.setProperty('--taban', `${Math.round(innerHeight - l.top)}px`); });
for (const id of ['bar', 'scores', 'laws', 'kit', 'touch', 'hud']) edges.observe($(id));

const wheel = createSteer({ racing: () => ['durak', 'yol', 'cevirme'].includes(room?.mode) && ['countdown', 'playing'].includes(room.phase), send, heading: () => heading, redraw: () => town.shown && desk() });
const nara = createNara({ room: () => room, me: () => me, toast, redraw: () => { if (room?.phase === 'final' && !room.evening?.closed) show('final', finalView()); else if (town.shown) desk(); } });
const durak = createDurak({ room: () => room, me: () => me, send, flashLaw, ouch, nameOf: (id) => nameOf(id), reportButton: (p) => reportButton(p), steer: wheel });
const yol = createYol({ room: () => room, me: () => me, send, left: () => Math.max(0, endsAt - performance.now()), steer: wheel });
const derbi = createDerbi({ room: () => room, me: () => me, send, flashLaw, ouch, nameOf: (id) => nameOf(id), face: bearer, heading: () => heading, reportButton: (p) => reportButton(p), sheet: () => sheet() });
const hisar = createHisar({ room: () => room, me: () => me, send, left: () => Math.max(0, endsAt - performance.now()), flashLaw, sheet: () => watchSheet() });
const cevirme = createCevirme({ room: () => room, me: () => me, send, flashLaw, ouch, nameOf: (id) => nameOf(id), reportButton: (p) => reportButton(p), steer: wheel });
const parti = createParti({ room: () => room, me: () => me, send, flashLaw, ouch, nameOf: (id) => nameOf(id), heading: () => heading, reportButton: (p) => reportButton(p), panel: () => renderScores() });
const divan = createDivan({ room: () => room, me: () => me, send, flashLaw, sheet: () => ledger() });
const ledger = () => show(divan.opened ? `defter${room.round}` : '', divan.opened ? divan.receipt() : null);
const watchSheet = () => show(hisar.opened ? `nobet${room.round}` : '', hisar.opened ? hisar.receipt() : null); // nöbetin cetveli, kaleye bir an bakıldıktan sonra açılır
// Son golün sevincinden sonra maçın cetveli açılır
const sheet = () => { if (room.phase === 'roundEnd') show(derbi.ended && room.derbi.sheet ? 'cetvel' : '', derbi.ended && room.derbi.sheet ? derbi.sheet() : null); };

const cazgir = renderer.guest = createCazgir({
  room: () => room, me: () => me?.id, left: () => Math.max(0, endsAt - performance.now()), send, crowd: renderer.crowd, player: (id) => room.all.find((p) => p.id === id) ?? { name: '?', color: 7 },
});

// Modların ekrandaki sözleri
const TALK = {
  klasik: { round: (n) => `Tur ${n} / ${room.rounds}`, writer: 'İlk düşen sendin.', binds: 'seni de', cash: 'puanın', none: 'İlk düşen, ilk yasayı yazar.', victim: 'kurban', turn: 'tur', count: (n) => `${n} tur` },
  pvp: { round: (n) => `${n}. tur`, writer: 'Takımından ilk düşen sendin.', binds: 'iki takımı da', cash: 'paran', none: 'İlk düşen, ilk yasayı yazar.', victim: 'kurban', turn: 'tur', count: (n) => `${n} tur` },
  emanet: { round: (n) => `${n}. tur`, writer: 'Takımından çantaya son dokunan sendin.', binds: 'iki takımı da', cash: 'paran', none: 'Turu kaybeden takım, ilk yasayı yazar.', victim: 'kurban', turn: 'tur', count: (n) => `${n} tur` },
  hasimlar: { round: (n) => `Tur ${n} / ${room.rounds}`, writer: 'Turun sonuncusu sendin.', binds: 'seni de', cash: 'puanın', none: 'Turun sonuncusu, ilk yasayı yazar.', victim: 'kurban', turn: 'tur', count: (n) => `${n} tur` },
  ferman: { round: (n) => `${n}. savaş`, writer: 'Takımında en çok kayıp veren sendin.', binds: 'iki orduyu da', cash: 'paran', none: 'Savaşı kaybeden, ilk yasayı yazar.', victim: 'asker', turn: 'savaş', count: (n) => `${n} savaş` },
  durak: { round: (n) => (n === room.rounds ? 'Son sefer' : `${n}. sefer`), writer: 'Son durağa en son sen vardın.', binds: 'seni de', cash: 'paran', none: 'Son durağa en son varan, ilk yasayı yazar.', victim: 'kez', turn: 'sefer', count: (n) => `${n} sefer` },
  derbi: { round: (n) => `${n}. gol`, writer: 'Topu takımından en son sen kaptırdın.', binds: 'iki takımı da', cash: 'primin', none: 'Golü yiyen takım, ilk yasayı yazar.', victim: 'kez', count: (n) => `${n} gol`,
    once: 'İki gol arasında tek tahmin hakkın var.', again: 'Tahminini kullandın, ilk golden sonra yine dene.', trial: 'Duruşma ilk golden sonra başlar.' },
  hisar: { round: (n) => (n === room.hisar?.rounds ? 'Son nöbet' : `${n}. nöbet`), writer: room => (room.hisar.result?.fallen ? 'İlk senin kapın düştü.' : 'En çok senin kapın hasar aldı.'), binds: 'düşmanı da sizi de', cash: 'paran', none: 'Kapısı ilk düşen, ilk yasayı yazar.', victim: 'asker', turn: 'nöbet', count: (n) => `${n} nöbet` },
  divan: { round: (n) => (n === room.rounds ? 'Son mevsim' : `${n}. mevsim`), writer: 'Bu mevsim en az sen kazandın.', binds: 'seni de', cash: 'altının', none: 'Mevsimde en az kazanan, ilk yasayı yazar.', victim: 'kez', turn: 'mevsim', count: (n) => `${n} mevsim` },
  cevirme: { round: (n) => (n === room.rounds ? 'Son gece' : `${n}. gece`), writer: 'Bu gece en az sen kazandın.', binds: 'seni de', cash: 'paran', none: 'Gecenin en az kazananı, ilk yasayı yazar.', victim: 'kez', turn: 'gece', count: (n) => `${n} gece` },
  ...Object.fromEntries(Object.entries(ABOUT).map(([id, a]) => [id, { round: a.round ?? ((n) => (n === room.rounds ? 'Son tur' : `Tur ${n} / ${room.rounds}`)), writer: a.writer, binds: a.binds ?? 'seni de', cash: 'puanın', none: a.none, victim: 'kez', turn: 'tur', count: (n) => `${n} tur` }])),
  yol: { round: (n) => (n === room.rounds ? 'Son yarış' : `${n}. yarış`), count: (n) => `${n} yarış` }, // yasası yok
};
const talk = () => TALK[room.mode];
const board = () => room?.hisar ?? room?.divan; // yürünmeyen, haritaya bakılarak oynanan modlar
const match = () => (room.pvp?.solo ? null : room.pvp) ?? room.ferman ?? room.derbi ?? (room.parti?.wins ? room.parti : null); // takımlı maç sürüyorsa bilgisi (HASIMLAR'da takım yok)

// Seçili modun kartları ve para birimi
const deck = () => MODES[room.mode];
const worth = (points) => worthIn(points, room.mode);
const wallet = () => room.durak ?? room.derbi ?? room.hisar ?? room.divan ?? room.cevirme; // paranın puan hanesinde durduğu modlar
const settled = () => match() ?? (room.skor ? { wins: room.skor } : null); // maç sonunda da takımların skoru
const purse = () => (room.parti ? myself()?.score ?? 0 : wallet() ? Math.floor((myself()?.score ?? 0) / deck().point) : match() ? Math.floor(match().money / match().point) : myself()?.score ?? 0);

const camera = createCamera();
// Öteki oyunlarda fotoğraf o an çizilen sahnenin tamamıdır
const wholeScene = () => { const canvas = [...document.querySelectorAll('#parti canvas, #durak canvas, #cevirme canvas, #derbi canvas')].find((c) => c.offsetParent !== null || c.getClientRects().length); return canvas && { canvas, x: canvas.width / 2, y: canvas.height / 2 }; };
const hands = createHands({ room: () => room, me: () => me?.id, left: () => endsAt - performance.now(), send, cry: (id) => cry(id, { vol: 0.5, size: 13, own: id === me.id }), name: (id) => nameOf(id), color: (id) => room.all.find((p) => p.id === id)?.color ?? 7 });
const ownSeal = createSeal({ room: () => room, me: () => me, nameOf: (id) => nameOf(id), land: () => { play('stamp'); setTimeout(laugh, 180); } });
// Yasa işledi. who: yakalanan; kendi yasasıysa herkes duyar
function flashLaw(id, who) {
  document.querySelector(`#laws [data-law="${id}"]`)?.animate([{ backgroundColor: 'var(--sari)' }, { backgroundColor: 'transparent' }], { duration: 700, easing: 'ease-out' });
  ownSeal(id, who);
  const law = who && room?.rules.find((r) => r.id === id); if (!law || ['klasik', 'pvp', 'emanet', 'hasimlar'].includes(room.mode)) return;
  const kind = law.owner === who ? 'own' : 'law'; camera.aim(RANK[kind], captionOf(kind, nameOf(who), lawName(law), room.round), wholeScene);
}

function onEvent(e) {
  switch (e[0]) {
    case 'd': if (e[1] !== me?.id) play('dash'); break;
    case 'h': play('hit', Math.min(1, e[3] / 1000)); break;
    case 'a': play('bez'); if (e[1] === me?.id) { play('hey'); tossed = true; } break; // aşırma
    case 'y': play('konma'); break;
    case 'x': play('boom'); break;
    case 'w': play('swap'); break;
    case 'k': play('shield'); break;
    case 'seal': play('stamp'); if (e[1]) setTimeout(laugh, 180); break; // yasanın mührü zemine değdi
    case 'gitti': if (!cry(e[1], { size: e[2], often: 0 })) play('fall'); break; // asılı kaldı, şimdi gidiyor
    case 'catch': play('yakala'); break; // tribün düşeni tuttu
    case 'g': play('terlik'); break;
    case 'slap': play('slap'); break;
    case 'f': {
      const [, id, x, y, killer, ruleId, , , slipper] = e;
      const law = room?.rules.find((r) => r.id === ruleId);
      const pusher = killer && nameOf(killer), why = [pusher && `İten: ${pusher}.`, law && (law.owner === id ? 'Yasayı kendi yazmıştı.' : !law.title && law.owner === killer ? 'Yasa da ondan.' : `${lawName(law)}.`), slipper && `Terlik: ${nameOf(slipper)}.`];
      if (law) renderer.seal(law, law.owner === id, x, y);
      const kind = !law ? 'fall' : law.owner === id ? 'own' : 'law'; camera.aim(RANK[kind], captionOf(kind, nameOf(id), law && lawName(law), room.round), () => { const [bx, by] = renderer.carry.where(id) ?? [x, y]; return renderer.spot(bx * 0.86, by * 0.86, 640); }); // boşlukta asılıyken
      toast([`${nameOf(id)} düştü.`, ...why].filter(Boolean).join(' '), 'fall');
      break;
    }
    case 'r': {
      if (e[4] > 1) play('chain', e[4]);
      flashLaw(e[1]);
      break;
    }
  }
}

// Son vuruş tekrarı
const replay = createReplay({
  cry,
  caption: (clip) => {
    if (room.pvp) return pvp.caption(clip);
    const law = room.rules.find((r) => r.id === clip.law);
    return [`${nameOf(clip.id)} düştü`, [clip.by && `İten: ${nameOf(clip.by)}`, law && lawName(law), clip.slipper && `Terlik: ${nameOf(clip.slipper)}`].filter(Boolean).join(', ')];
  },
});
let endedAt = 0; // tur ne zaman bitti
function rerun(now, dt) {
  if (room?.phase !== 'roundEnd') { replay.stop(); return false; }
  return replay.draw(now, dt, { since: now - endedAt, left: endsAt - now, room, guests: room.all, meId: me?.id });
}

let prevFrame = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - prevFrame) / 1000);
  prevFrame = now;
  requestAnimationFrame(frame); // önce istenir: çizimde bir hata çıkarsa oyun donup kalmasın
  paint(now, dt); camera.tick(now);
  score();
  if (now - advised > 200) { advised = now; tips.tick(now, facts()); }
}
// İpuçlarının baktığı durum. Geçişte, tekrarda, cazgır konuşurken ve maç dışında ipucu çıkmaz
let advised = 0, tossed = false;
// Birine değiyor muyum?
function clinched() {
  const at = renderer.trail, a = at.get(me.id);
  return !!a && room.players.some((p) => { const b = p.id !== me.id && p.in && p.alive && at.get(p.id); return b && Math.hypot(a.x - b.x, a.y - b.y) < a.r + b.r + 8; });
}
function facts() {
  const mine = myself();
  if (!room || !mine || held || quiet || replay.on || outside(room) || cazgir.speaking() || $('ride') || document.querySelector(':popover-open')) return null;
  const { mode, phase, round, pick, rules } = room, own = mode === 'klasik' ? (mine.in && mine.alive ? { alive: true, close: phase === 'playing' && clinched(), tossed } : phase === 'picking' ? {} : null) : ({ pvp, ferman, durak, derbi, yol, hisar, divan, cevirme }[skin(mode)] ?? parti).clue();
  return own && {
    mode, phase, round, touch: matchMedia('(pointer: coarse)').matches, coin: (match() && !room.parti) || wallet() ? 'para' : 'puan', crowd: room.players.some((p) => p.team === mine.team && p.id !== me.id && !p.bot && p.on),
    bribe: phase === 'picking' && bribable(), secret: rules.some(canGuess), appeal: rules.some(canAppeal), laws: rules.length > 0, ...own,
  };
}
// SUMO'nun meydanı: cazgır ve kabaran tribün
function fair() {
  cazgir.frame();
  const left = room.phase === 'playing' ? room.players.filter((p) => p.in && p.alive).length : 9;
  stands(room.arena?.shape ?? 'disc', { heat: renderer.crowd.heat, tense: left === 2 && room.players.length > 2, far: ['picking', 'court'].includes(room.phase) });
}
let surveying = false; // tekrar bitti, olay yerine yukarıdan bakılıyor
function paint(now, dt) {
  if (!pvp.active()) pvp.rest();
  if (!ferman.active()) ferman.rest();
  if (!durak.active()) durak.rest();
  if (!derbi.active()) derbi.rest();
  if (!yol.active()) yol.rest();
  if (!hisar.active()) hisar.rest();
  if (!divan.active()) divan.rest();
  if (!cevirme.active()) cevirme.rest();
  if (!parti.active()) parti.rest();
  if (room?.mode === 'klasik' && !outside(room)) fair(); else { cazgir.rest(); stands(null); if (room?.phase === 'lobby' && room.mode === 'klasik') prepareFair(); }
  if (rerun(now, dt)) return tickTimers(now);
  const over = !!room?.pvp && room.phase === 'roundEnd' && now - endedAt > 1150;
  if (over !== surveying) { surveying = over; if (over) renderBanner(); }
  if (room?.phase === 'final') tickTimers(now);
  if (room?.phase === 'lobby') {
    town.draw(now, dt);
    if (skin(room.mode) === 'pvp') pvp.rehearse(now); else if (room.mode === 'klasik') renderer.rehearse(now); // maçın efektleri arkada hazırlanır
    return tickTimers(now);
  }
  if (durak.active()) { durak.draw(dt); return tickTimers(now); }
  if (cevirme.active()) { cevirme.draw(dt); return tickTimers(now); }
  if (parti.active()) { parti.draw(dt); return tickTimers(now); }
  if (derbi.active()) { derbi.draw(dt); return tickTimers(now); }
  if (yol.active()) { yol.draw(dt); return tickTimers(now); }
  if (hisar.active()) { hisar.draw(now, dt); return tickTimers(now); }
  if (divan.active()) { divan.draw(now, dt); return tickTimers(now); }
  const camp = ferman.camp(now, dt); // FERMAN gazetesinin kendi sahnesi var
  if (pvp.active()) {
    pvp.draw(now, dt, surveying);
    tickTimers(now);
  } else if (ferman.active()) {
    ferman.draw(now, dt);
    tickTimers(now);
  } else if (camp) return;
  else if (room && !outside(room)) {
    renderer.draw(now, dt, { room, guests: room.all, meId: me?.id });
    tickTimers(now);
  } else renderer.draw(now, dt, { room: null, meId: null, guests: room?.players ?? [], party: room?.phase === 'final', dark: skin(room?.mode) === 'pvp' });
  if (!room) renderer.rehearse(now);
}
requestAnimationFrame(frame);

// Sahnenin müziği. Yasa yazılırken ve mahkemede boğuklaşır; lobide seçili modun müziği hazırlanır.
function score() {
  const phase = room?.phase, hush = phase === 'picking' || phase === 'court' || replay.on;
  if (!room || phase === 'lobby' || phase === 'final') follow('menu', {}, { soon: room && ({ klasik: 'sumo', hisar: 'ferman', divan: 'ferman' }[room.mode] ?? (ABOUT[room.mode] ? 'sumo' : null) ?? skin(room.mode)), hush: phase === 'lobby' && town.deep() });
  else if (room.pvp) follow('pvp', pvp.mood(), { hush });
  else if (room.ferman) follow('ferman', ferman.mood(), { hush: hush || phase === 'roundEnd' });
  else if (room.durak) follow('durak', durak.mood(), { hush });
  else if (room.parti) follow('sumo', parti.mood(), { hush });
  else if (room.cevirme) follow('cevirme', cevirme.mood(), { hush });
  else if (room.derbi) follow('derbi', derbi.mood(), { hush: hush || derbi.hushed() });
  else if (room.yol) follow('yol', yol.mood(), { hush: phase !== 'playing' });
  else if (room.hisar) follow('ferman', hisar.mood(), { hush });
  else if (room.divan) follow('ferman', divan.mood(), { hush });
  else follow('sumo', { heat: renderer.crowd.heat, laws: Math.min(LAW_BAND.length, room.rules.length) }, { hush });
  if (room && phase !== 'lobby') yieldTo(room.pvp && pvp.alone() ? 0 : cazgir.speaking() ? 0.45 : 1);
}

// Mağaza, ihale ya da plan benim için sürüyor mu
function hurry() {
  const mine = myself();
  return mine && (room.ferman ? !mine.late : mine.in) && !mine.ready && (['buy', 'plan'].includes(room.phase) || (room.phase === 'tender' && !room.ferman.tender.result));
}

function tickTimers(now) {
  if (!endsAt) return;
  const left = Math.max(0, endsAt - now);
  for (const el of document.querySelectorAll('[data-timer]')) {
    const total = Number(el.dataset.timer);
    el.style.setProperty('--left', Math.min(1, left / total));
  }
  const count = $('count');
  if (count && room.phase === 'countdown') {
    const n = Math.ceil(left / 1000);
    const text = n > 3 || n < 1 ? '' : String(n);
    if (room.pvp) [...count.children].forEach((el, i) => el.classList.toggle('on', left <= (3 - i) * 1000)); // lambaların kendi sesi var
    else if (room.ferman) ferman.beats(left, count);
    else if (count.textContent !== text) { count.textContent = text; if (text) play('tick'); }
  }
  const writing = room.phase === 'picking' && room.pick.by === me?.id, s = Math.ceil(left / 1000);
  if (s <= 5 && s > 0 && s !== lastTick) { if (writing) play('tick'); else if (hurry()) play('last', 1.3 - s * 0.1, [1.34, 1.12][s - 1] ?? 1); }
  lastTick = s;
}

// --- girdiler ------------------------------------------------------------------------

const myself = () => room?.players.find((p) => p.id === me?.id);
const nameOf = (id) => room?.all.find((p) => p.id === id)?.name ?? '?';

const walk = setupInput({
  enabled: () => (room?.phase === 'lobby' ? town.roaming() : !['ferman', 'hisar', 'divan'].includes(room?.mode) && (!['durak', 'derbi', 'yol', 'cevirme'].includes(room?.mode) || matchMedia('(pointer: coarse)').matches) && ['playing', 'countdown', 'roundEnd'].includes(room?.phase)),
  onMove: (x, y) => { heading = [x, y]; steer(); if (room?.phase === 'lobby') town.moved(x, y); },
  onDash: () => {
    if (room?.phase === 'lobby') return town.dash();
    if (pvp.active()) return pvp.input.press(4);
    if (room?.durak || room?.yol || room?.cevirme) return wheel.press();
    if (room?.derbi) return derbi.slide();
    if (room?.parti) return; // tuşu parti-client.js okur
    if (cazgir.pass()) return;
    send({ t: 'dash' });
    const now = performance.now();
    if (room?.phase === 'playing' && myself()?.alive && now - lastDash > 1100) { lastDash = now; play('dash'); }
  },
});

// Elenenler arenaya tıklayarak iter
$('stage').addEventListener('pointerdown', (e) => {
  if (cazgir.pass()) return;
  if (match() || room?.parti || room?.pvp || room?.durak || room?.yol || room?.cevirme || board() || room?.phase !== 'playing' || myself()?.alive || !myself()?.in) return;
  const [x, y] = renderer.toWorld(e.clientX, e.clientY);
  send({ t: 'ghost', x, y });
});

addEventListener('pointerdown', unlock);
addEventListener('keydown', unlock);
addClips(SHOTS, { lazy: true, of: 'pvp' });
addClips(NOISES, { lazy: true, of: 'pvp' });
addClips(BAG_NOISES, { lazy: true, of: 'emanet' });
addClips(RIVAL_NOISES, { lazy: true, of: 'hasimlar' });
addClips(CAMPAIGN, { lazy: true, of: 'ferman' });
addClips(FAIR, { lazy: true, of: 'klasik' });
addClips(NIGHT_NOISES, { lazy: true, of: 'hisar' });
addClips(COUNCIL_NOISES, { lazy: true, of: 'divan' });
addClips(CUES, { lazy: true });
addClips(SHARED, { lazy: true });
for (const [of, clips] of Object.entries(PARTI_NOISES)) addClips(clips, { lazy: true, of });
addClips(CLINKS, { lazy: true });
watchHover(play);
watchButtons(play, plays);
setInterval(() => { if (!room || outside(room) || ['buy', 'tender', 'plan', 'picking', 'koy'].includes(room.phase)) for (const of of new Set([room?.mode, skin(room?.mode)])) prepareNext(of); }, 200);
$('mute').addEventListener('click', () => { setMuted(!isMuted()); renderAudio(); });
$('music-on').addEventListener('click', () => { setMusicOff(!isMusicOff()); renderAudio(); });
$('music-level').addEventListener('input', (e) => setMusicLevel(Number(e.target.value)));
$('look').addEventListener('click', (e) => { if (e.target.value) { ferman.setLook(e.target.value); renderAudio(); } });
$('nara-on').addEventListener('click', () => { setNaraOff(!naraOff()); renderAudio(); play('stamp'); });
$('fx-on').addEventListener('click', () => { setMuted(!isMuted()); renderAudio(); play('stamp'); });
$('tip-on').addEventListener('click', () => { tips.toggle(); renderAudio(); });
$('fx-level').addEventListener('input', (e) => setSoundLevel(Number(e.target.value)));
$('fx-level').addEventListener('change', () => play(`press-${skin(room?.mode) ?? 'klasik'}`)); // yeni düzeyi duyursun
$('music-set').addEventListener('click', (e) => { if (e.target.value) { setMusicSet(e.target.value); renderAudio(); } });
// Maçı bozmak: oda sahibi iki basışta bozar, öbürleri ister
let sure = 0;
$('halt-go').addEventListener('click', (e) => {
  if (sure && e.detail > 1) return; // çift tıklama onay sayılmaz
  if (room.host === me.id && !sure) sure = setTimeout(() => { sure = 0; renderHalt(); }, 4000); else { settle(); send({ t: 'halt' }); }
  renderHalt();
});
const settle = () => { clearTimeout(sure); sure = 0; };
function renderHalt() {
  const on = !!room && !outside(room);
  $('halt').hidden = !on;
  if (!on) return settle();
  const mine = room.host === me.id, n = room.quits.length, asked = room.quits.includes(me.id), need = Math.floor(room.players.filter((p) => !p.bot && p.on).length / 2) + 1;
  $('halt-go').textContent = mine ? (sure ? 'Eminim, boz' : 'Maçı boz') : asked ? 'Vazgeç' : 'Bozmayı iste';
  $('halt-go').classList.toggle('sure', !!sure);
  $('halt-why').textContent = mine ? `${n ? `${n} kişi bozulmasını istiyor.` : 'Herkes mahalleye döner.'} Bu maç sayılmaz.`
    : `${nameOf(room.host)} hemen bozabilir. ${n ? `${n}/${need} kişi istedi.` : `${need} kişi isterse de bozulur.`}`;
}
// Ayarlar maçta Esc ile de açılır
addEventListener('keydown', (e) => {
  if (e.key !== 'Escape' || e.defaultPrevented || e.repeat || !room || outside(room) || openLaw || e.target.closest?.('input, textarea') || document.querySelector(':popover-open')) return;
  e.preventDefault(); // yoksa tarayıcı açılanı aynı tuşla geri kapatır
  $('tune').showPopover();
});
// Ayarlar, düğmesinin hemen altında açılır
$('tune').addEventListener('beforetoggle', (e) => {
  settle(); renderHalt();
  if (e.newState !== 'open') return;
  const at = [...document.querySelectorAll('[popovertarget=tune]')].find((b) => b.checkVisibility({ visibilityProperty: true })), r = (at ?? $('stage')).getBoundingClientRect(), wide = room?.mode === 'ferman' ? 430 : 340;
  $('tune').style.left = `${Math.max(8, Math.min(r.left, innerWidth - Math.min(wide, innerWidth - 16) - 8))}px`;
  $('tune').style.top = `${r.bottom + 8}px`;
});
function renderAudio() {
  $('mute').setAttribute('aria-pressed', String(!isMuted()));
  $('mute').title = isMuted() ? 'Efekt kapalı, aç' : 'Efekt açık, kapat';
  $('music-on').setAttribute('aria-checked', String(!isMusicOff()));
  $('music-level').value = musicLevel();
  $('fx-on').setAttribute('aria-checked', String(!isMuted()));
  $('nara-on').setAttribute('aria-checked', String(!naraOff()));
  $('fx-level').value = soundLevel();
  $('tip-on').setAttribute('aria-checked', String(!tips.off));
  for (const b of $('look').children) b.setAttribute('aria-pressed', String(b.value === ferman.look()));
  $('tune').dataset.set = musicSet();
  for (const b of $('music-set').children) b.setAttribute('aria-pressed', String(b.value === musicSet()));
}
renderAudio();

// --- ekranlar ----------------------------------------------------------------------------

// Turun ve maçın sonu: kaybeden takım zafer sesi duymaz
function finish(mine) {
  const teams = settled(), over = room.phase === 'final', winner = teams && (over ? Number(teams.wins[1] > teams.wins[0]) : room.last.winner);
  if (!over && room.last.void) return play('stamp'); // sayılmayan tur
  if (room.hisar && !room.hisar.won) return play('defeat'); // kale hepinizin
  if (room.pvp?.solo || room.divan || room.cevirme || (ABOUT[room.mode] && !teams)) { // herkes tek başına: ses de kişiye göre
    const first = over ? [...room.players].sort((a, b) => b.score - a.score || b.wins - a.wins)[0].id : room.last.winner;
    if (first !== mine?.id) return play(!over && room.last.loser === mine?.id ? 'lost' : 'stamp');
  }
  if (teams && winner !== mine?.team) return play(over ? 'defeat' : room.pvp ? 'lost' : 'guilty');
  play('win');
  if (over) setTimeout(() => play('applause'), 380);
}
// Arkadaşın gelişi ve gidişi; botlar ses vermez
function greet(prev) {
  const here = (r) => r.players.filter((p) => !p.bot && p.on && p.id !== me.id).map((p) => p.id), was = here(prev), now = here(room);
  if (now.some((id) => !was.includes(id))) play('join'); else if (was.some((id) => !now.includes(id))) play('leave');
}

const clearView = () => { for (const id of ['tune', 'paint', 'guide', 'sicil', 'nara']) $(id).hidePopover(); };

function onRoom(prev) {
  const phase = room.phase;
  document.body.dataset.phase = phase;
  if (prev && outside(prev) !== outside(room)) clearView(); // maç başlarken ve biterken önü açılsın
  renderHalt();
  document.body.dataset.mode = skin(room.mode);
  document.body.dataset.game = room.mode;
  document.body.classList.toggle('lawless', !room.law);
  const mine = myself(), out = phase === 'playing' && !!mine?.in && !mine.alive;
  document.body.classList.toggle('night', skin(room.mode) === 'pvp');
  document.body.classList.toggle('ghost', out && !match() && !room.pvp && !room.parti);
  document.body.classList.toggle('fallen', out && !!room.pvp && !room.pvp.solo); // HASIMLAR'da üç saniyede dönülür

  if (phase === 'lobby') document.body.classList.remove('camp');
  town.onRoom(prev);
  if (phase === 'lobby' && town.shown) walk.release();
  if (room.leaving && !prev?.leaving) clearView(); // dolmuş görünsün
  if (prev?.phase === 'lobby' && phase === 'lobby' && prev.mode !== room.mode && !town.shown && !room.leaving && !room.coming) toast(`Sıradaki mod: ${MODES[room.mode].name}`);
  if (prev?.phase === 'lobby' && !prev.leaving && !prev.coming && phase === 'lobby' && room.leaving && room.scope !== 'tek') toast(`Torbadan çıkan: ${MODES[room.mode].name}`);
  if (prev?.phase === 'lobby' && phase === 'lobby' && prev.law !== room.law && room.host !== me.id) toast(room.law ? 'LAW açıldı: kaybeden yasa yazar' : 'LAW kapandı: yasasız, kısa maç', 'report');
  const dawn = !!room.evening?.closed && !prev?.evening?.closed; // gecenin gazetesi açıldı
  if (prev?.phase !== phase || prev?.round !== room.round || dawn) {
    if (phase === 'countdown' || phase === 'lobby') steer(); // tuşu basılı tutan yeni yerde de yürüsün
    if (phase === 'countdown' && !match() && !room.pvp && !room.durak && !room.yol && !room.cevirme && !room.parti && !board()) renderer.reset();
    if (room.parade || ((room.durak || room.derbi || room.yol || room.cevirme || room.parti || board()) && phase === 'countdown' && room.round === 1)) send({ t: 'pass', of: 'ride' }); // yol bitti, meydandayım
    if (phase === 'playing') {
      const old = room.round === 1 && room.rules.find((r) => r.orf !== undefined); if (old) toast(`Örf: ${lawName(old)}, ${standing(old.orf)}`, 'report');
      if (room.divan) play('mehter');
      else if (!room.durak && !room.derbi && !room.yol && !room.hisar && !room.cevirme && !room.parti) play(room.pvp ? 'power' : 'go');
      if (matchMedia('(pointer: coarse)').matches) openLaw = null; // telefonda panel tuşların üstünü örter
    }
    if (phase === 'roundEnd') endedAt = performance.now();
    if (phase === 'roundEnd' && room.mode === 'klasik') setTimeout(() => room?.phase === phase && finish(mine), CATCH * 1000); // son düşen ele düşünce
    else if ((phase === 'roundEnd' && !room.durak && !room.derbi && !room.yol && !room.cevirme && !room.parti && !board()) || phase === 'final') finish(mine);
  }
  if (prev?.phase === 'picking' && phase !== 'picking' && room.newRule) { if (room.ferman) setTimeout(() => play('tugra'), 40); setTimeout(() => play('stamp'), room.ferman ? 640 : 120); }
  if (phase === 'court') { // toplanırken iki, karar çıkınca bir vuruş
    const opens = prev?.court?.rule.id !== room.court.rule.id;
    if (opens) play('gavel');
    if (opens || (room.court.result && !prev.court.result)) setTimeout(() => play('gavel'), 250); // karar, son oyun pusula sesine binmesin
  }
  if (prev?.code === room.code) greet(prev);
  if (room.evening?.waiting && !prev?.evening?.waiting) play('ready'); // oylama açıldı
  if (room.evening?.waiting && prev?.evening?.waiting && room.evening.votes.some(([id, v]) => id !== me.id && !prev.evening.votes.some(([a, b]) => a === id && b === v))) play('vote');
  if (prev?.evening?.waiting && phase === 'lobby' && !room.evening?.waiting) play('stamp'); // sandık açıldı
  if (phase === 'picking' && room.pick.by === me.id && room.pick.offers.length > (prev?.pick?.offers.length ?? 0)) play('coin');
  if (prev?.phase !== phase && outside(room)) $('toasts').replaceChildren(); // maçtan kalan duyurular panonun üstünde durmasın
  if (room.notice) toast(room.notice, 'report');

  $('round').className = room.evening ? 'two' : '';
  $('dash').textContent = { durak: 'Gaz', derbi: 'Kay', yol: 'Kova', cevirme: room.cevirme?.cop === me.id ? 'Çevir' : 'Çök' }[phase !== 'lobby' && room.mode] ?? (room.parti ? parti.dash() : 'Atıl');
  $('round').textContent = phase === 'lobby' ? '' : (room.evening ? room.evening.crown ? 'Gece finali' : `${room.evening.no}. maç\n` : '') + (!match() && !room.durak && !room.yol && !room.cevirme && !room.parti && !board() && room.round === room.rounds ? 'Final turu' : talk().round(room.round));
  ferman.onRoom();
  durak.onRoom();
  derbi.onRoom();
  yol.onRoom();
  hisar.onRoom();
  divan.onRoom();
  cevirme.onRoom();
  parti.onRoom();
  renderScores();
  renderBets();
  renderLaws();
  renderBanner();
  renderSheet();

  score(); // sekme arkadayken kare çizilmez, müzik yine de sahneyi izlesin

  if (prev?.phase === 'picking' && phase !== 'picking' && room.newRule && !quiet) sealed(room.newRule);
  const scene = ['picking', 'final'].includes(phase) && !room.evening?.closed ? phase : '', linger = prev?.phase === 'picking' && room.newRule && !quiet && !document.hidden ? 790 : 0; // yasanın yazıldığı, belgenin açıldığı yer
  if (table(room.pvp ? scene : '', linger) && !quiet) play(phase === 'final' ? 'folder' : 'lamp');
  if (tent(room.ferman ? scene : '', linger) && !quiet && phase === 'picking') play('yaprak');
  if (phase === 'lobby') desk();
  else if (phase === 'buy') show(`shop${room.round}`, pvp.shopView());
  else if (phase === 'roundEnd' && room.durak) show(`fis${room.round}`, durak.receipt());
  else if (phase === 'roundEnd' && room.cevirme) show(`gece${room.round}`, cevirme.receipt());
  else if (phase === 'roundEnd' && room.parti) show(`parti${room.round}`, parti.receipt());
  else if (phase === 'roundEnd' && room.derbi) sheet();
  else if (phase === 'roundEnd' && room.yol) show(`hakedis${room.round}`, yol.receipt());
  else if (phase === 'roundEnd' && room.hisar) watchSheet();
  else if (phase === 'roundEnd' && room.divan) ledger();
  else if (phase === 'picking') show(`pick${room.round}`, pickView());
  else if (phase === 'court') show(`court${room.court.rule.id}`, courtView());
  else if (phase === 'final') show(room.evening?.closed ? 'dawn' : 'final', room.evening?.closed ? dawnView() : finalView());
  else show('', null);
}

// Mahallede Tab ile açılan lobi
function desk() {
  show(town.shown ? 'lobby' : '', town.shown ? lobby.view() : null);
  if (town.shown) overlay.append(h('button', { type: 'button', class: 'chip', key: 'don', onclick: () => town.toggle(false) }, 'Mahalleye dön ', h('kbd', {}, 'Tab')));
}
overlay.addEventListener('pointerdown', (e) => { if (e.target === overlay && room?.phase === 'lobby') town.toggle(false); });

// Ekranı yeniden kurarken yazılan metni ve odağı korur
function show(name, view) {
  const active = document.activeElement?.dataset?.key;
  const typed = [...overlay.querySelectorAll('input[data-key]:not([readonly])')].map((i) => ({ key: i.dataset.key, value: i.value, pos: i.selectionStart }));
  const scroll = overlay.scrollTop;
  const fresh = overlay.dataset.view !== name, old = overlay.firstElementChild;
  if (fresh && old && !quiet) part(old);
  overlay.dataset.view = name;
  overlay.hidden = !view;
  overlay.replaceChildren(...(view ? [view] : []));
  if (!view) return;
  if (view.classList.contains('form')) view.prepend(h('i', { class: 'sus', 'aria-hidden': 'true' })); // modun süsü: tente, tampon, surun mazgalı (kilik.css)
  view.classList.toggle('enter', fresh && !quiet);
  if (fresh) { overlay.scrollTop = 0; return; }
  overlay.scrollTop = scroll;
  const same = (t) => overlay.querySelector(`input[data-key="${t.key}"]`);
  for (const t of typed) { const i = same(t); if (i) i.value = t.value; }
  if (active) {
    const el = overlay.querySelector(`[data-key="${active}"]`);
    el?.focus({ preventScroll: true });
    const t = typed.find((q) => q.key === active);
    if (el && t) el.setSelectionRange(t.pos, t.pos);
  }
}

// Damgalanan yasa panoda görünür, sonra anayasadaki yerine uçar
function sealed(rule) {
  const view = overlay.firstElementChild, paper = room.pvp || room.ferman ? (room.pvp ? pvp : ferman).sealed(rule, lawText(rule)) : h('div', { class: 'paper' }, strip(rule, room.mode), h('p', { class: 'law' }, lawText(rule)), h('i', { class: 'stamp' }, rule.secret ? 'Gizli madde' : 'Kabul edildi'));
  const spot = view?.querySelector('.paper');
  if (!spot) return;
  spot.replaceWith(paper);
  enact(view, paper, () => [document.querySelector(`#laws [data-law="${rule.id}"]`), $('laws')].find((el) => el?.checkVisibility()));
}

const chat = createChat({ send, play, me: () => me?.id, roomy: () => !room || (outside(room) && !town.roaming()) });
const town = createTown({
  room: () => room, me: () => me, send, invite: () => lobby.invite(),
  change(open) {
    walk.release();
    clearView();
    desk();
    if (open) overlay.querySelector('.play[aria-pressed=true]:not(:disabled)')?.focus({ preventScroll: true }); else document.activeElement?.blur?.();
    chat.dodge();
  },
});
// Metin verilmezse ekrandaki uyarı yerinde kalır
const again = (error = homeError) => { if (room) { if (town.shown) desk(); } else { homeError = error; renderHome(); } };
const account = createAccount({
  room: () => room, me: () => me, toast, forget: () => forget(true),
  redraw: again,
  rejoin: () => connect({ t: 'join', code: me.code, token: me.token, name: savedName() }),
});
onAdopt(() => renderAudio());
const lobby = createLobby({
  account,
  room: () => room, me: () => me, send, toast, isLocal, savedName,
  leave: () => iris(() => { send({ t: 'leave' }); history.replaceState(null, '', '/'); leave(); }),
  open: () => town.toggle(true),
  redraw: again, nara: (title) => nara.line(title),
  create: (name, mode, scope) => join(name, { t: 'create', mode, scope }), join: (name, code) => join(name, { t: 'join', code }),
  how: { pvp: () => pvp.how(), emanet: () => pvp.howBag(), hasimlar: () => pvp.howRival(), ferman: () => ferman.how(), durak: () => durak.how(), derbi: () => derbi.how(), yol: () => yol.how(), hisar: () => hisar.how(), divan: () => divan.how(), cevirme: () => cevirme.how(), ...Object.fromEntries(Object.entries(ABOUT).map(([id, a]) => [id, () => a.how])) }, keys: { durak: () => durak.keyRow(), yol: () => yol.keyRow(), cevirme: () => cevirme.keyRow() }, settings: { durak: () => durak.settings(), yol: () => yol.settings(), cevirme: () => cevirme.settings() }, maps: { ...Object.fromEntries(Object.keys(ABOUT).map((id) => [id, () => parti.board(id)])), pvp: () => pvp.mapPicker(), emanet: () => pvp.mapPicker(), hasimlar: () => pvp.mapPicker(), ferman: () => ferman.mapPicker(), durak: () => durak.mapPicker(), derbi: () => derbi.mapPicker(), yol: () => yol.mapPicker(), hisar: () => hisar.mapPicker(), divan: () => divan.mapPicker(), cevirme: () => cevirme.mapPicker() },
});
function join(name, msg) {
  localStorage.setItem('ad', name);
  homeError = '';
  unlock();
  const color = localStorage.getItem('renk');
  connect({ ...msg, name, color: color === null ? null : Number(color) });
}

function renderHome() {
  clearView();
  document.body.dataset.phase = 'home';
  table('');
  tent('');
  document.body.dataset.mode = document.body.dataset.game = '';
  document.body.classList.remove('ghost', 'fallen', 'night', 'war', 'camp', 'lawless');
  show('home', lobby.home(homeError));
}

const face = (p, props) => token(COLORS[p?.color ?? 7].hex, { bot: p?.bot, ...props });

// Yazarken izleyen, parası varsa ve teklif verilmediyse rüşvet gönderebilir
const bribable = () => { const { pick } = room; return pick.by !== me.id && !pick.deal && !!room.players.find((p) => p.id === pick.by)?.on && Math.min(BRIBE_MAX, purse()) > 0; };

const NARROW = matchMedia('(max-width: 760px), (max-height: 480px)');
function pickView() {
  const { pick } = room;
  const mine = pick.by === me.id;
  const author = room.players.find((p) => p.id === pick.by);
  const { who, what, drop } = pick.sel;
  const clash = who && what && pick.blocked.includes(`${who}+${what}`);
  const { deal } = pick;
  const locked = (kind, id) => !!deal && deal.kind === kind && (deal.card === id) !== deal.want;
  const budget = Math.min(BRIBE_MAX, purse()), canBribe = bribable();
  const { who: WHO, what: WHAT } = deck();
  if (!canBribe || draft?.round !== room.round) draft = null;
  if (draft) draft.points = Math.min(draft.points, budget);

  const card = (kind, id, dict) => h('button', {
    type: 'button', key: `${kind}-${id}`, disabled: mine && locked(kind, id),
    class: `card ${kind}${locked(kind, id) ? ' locked' : ''}${draft?.kind === kind && draft.card === id ? ' aim' : ''}`,
    'aria-pressed': String(pick.sel[kind] === id),
    onclick: () => { if (mine) send({ t: 'sel', [kind]: id }); else if (canBribe) { draft = { want: false, points: 1, ...draft, round: room.round, kind, card: id }; redraw(); } },
  }, scene(room.mode, id), h('span', {}, h('b', {}, dict[id].text), h('small', {}, dict[id].hint)));
  // Telefonda panonun altına yapışır: kartlara bakarken de görünür
  const stamp = mine && h('button', { type: 'button', class: `primary${NARROW.matches ? ' stuck' : ''}`, key: 'enact', disabled: pick.sealed || !who || !what || clash, onclick: () => send({ t: 'enact', title: nameBox() }) }, pick.sealed ? 'Damga hazır, tutanak bekleniyor' : NARROW.matches && (!who || !what) ? 'İki kart seç' : room.ferman ? 'Tuğrayı çek' : 'Damgayı bas');
  const row = (title, cards) => h('div', {}, h('h3', {}, title), h('div', { class: 'cards', role: 'group', 'aria-label': title }, cards));

  return h('section', { class: `form pick${mine ? ' mine' : ''}` },
    h('i', { class: 'timer', 'data-timer': pick.total }),
    h('header', {}, face(author, { look: [0, 1] }), h('div', {},
      h('h2', {}, mine ? `${typeof talk().writer === 'function' ? talk().writer(room) : talk().writer} Kalem sende.` : `Yasayı yazan: ${author?.name ?? '?'}`),
      h('p', { class: 'lead' }, mine ? `Yazdığın ${talk().binds} bağlar, ona göre.` : `${canBribe ? 'Karta dokun, rüşvet teklif et. ' : ''}Basılı tut, elinle kapat; yazan eline vurabilir.`))),
    pick.secret && h('p', { class: 'warn' }, mine
      ? `Gizli madde: "kim" kısmını senden başkası göremeyecek. İlk çözen ${worth(GUESS_POINTS)} alır, belli etme.`
      : `Gizli madde: kimi tetiklediği karalanacak. Oyunda ilk çözen ${worth(GUESS_POINTS)} alır.`),
    pick.tutanak && docket(pick.tutanak),
    h('div', { class: 'col' },
      row('Kim?', pick.who ? pick.who.map((id) => card('who', id, WHO)) : [0, 1, 2].map(() => h('div', { class: 'card who' }, secret(), h('span', {}, redacted(), h('small', {}, 'yalnızca yazan görür'))))),
      row('Ne olur?', pick.what.map((id) => card('what', id, WHAT))),
      pick.blank && !deal?.want && (mine
        ? h('form', { class: 'blank', onsubmit: (e) => { e.preventDefault(); send({ t: 'enact', text: overlay.querySelector('[data-key=blank]').value, title: nameBox() }); } },
          h('label', { for: 'blank' }, pick.spoken ? 'Boş kart. Lafa da yasa konur, kimin çiğnediğine masa bakar.' : 'Boş kart. Ne istersen yaz, uymayanı ihbar edersiniz.'),
          pick.spoken && h('div', { class: 'sozler' }, pick.spoken.map((t) => h('button', { type: 'button', key: `soz-${t}`, onclick: () => { const box = overlay.querySelector('[data-key=blank]'); box.value = t; box.focus(); } }, t))),
          h('div', { class: 'or' },
            h('input', { id: 'blank', key: 'blank', maxlength: 60, minlength: 3, required: true, placeholder: 'Kimse "abi" diyemez', autocomplete: 'off' }),
            h('button', { type: 'submit', key: 'blankgo', disabled: !!pick.sealed }, 'Bunu damgala')))
        : h('p', { class: 'warn' }, `${author?.name ?? '?'} boş kart çekti. Ne yazacağı belli olmaz.`)),
      mine && pick.full && h('div', { class: 'drop' },
        h('h3', {}, 'Anayasa dolu, çizili yasa kalkacak'),
        room.rules.map((r, i) => h('button', {
          type: 'button', key: `drop-${r.id}`,
          'aria-pressed': String(drop ? drop === r.id : i === 0), onclick: () => send({ t: 'sel', drop: r.id }),
        }, lawText(r))))),
    h('div', { class: 'col' },
      room.pvp ? pvp.typing(author?.name ?? '?', who && WHO[who].text, what && WHAT[what].text, !pick.who) : room.ferman ? ferman.writing(author?.name ?? '?', who && WHO[who].text, what && WHAT[what].text, !pick.who) : h('div', { class: 'paper' }, naming(pick, mine, author),
        h('div', { class: 'strip' }, !pick.who ? secret() : who ? scene(room.mode, who) : h('i', {}, 'kim?'), what ? scene(room.mode, what) : h('i', {}, 'ne olur?')),
        h('p', { class: 'law' }, pick.who ? h('mark', { class: who ? 'y' : 'y gap' }, who ? WHO[who].text : '...') : redacted(), ' ', h('mark', { class: what ? 'p' : 'p gap' }, what ? WHAT[what].text : '...'))),
      (room.pvp || room.ferman) && naming(pick, mine, author),
      clash && h('p', { class: 'warn' }, 'Bu yasa zaten yürürlükte, başka bir eşleşme seç.'),
      !NARROW.matches && stamp,
      bribeBox({ mine, author, canBribe, budget }),
      !mine && room.rules.length > 0 && h('div', {},
        h('h3', {}, pick.full ? 'Anayasa dolu, çizili yasa kalkacak' : 'Yürürlükteki yasalar'),
        lawList(pick.full ? drop ?? room.rules[0].id : null))),
    NARROW.matches && stamp);
}

// Tutanak: ağız yasasını bu tur kim çiğnedi? Oylar açıktır, baskı da işin içinde
function docket({ law, jury, votes, done }) {
  const rule = room.rules.find((r) => r.id === law), may = jury.includes(me.id) && !done, mine = votes[me.id], by = (id) => Object.entries(votes).filter(([, v]) => v === id).map(([v]) => room.all.find((p) => p.id === Number(v))).filter(Boolean);
  if (!rule) return null;
  const pick = (id, ...inside) => h(may ? 'button' : 'div', { class: `sanik${done && done.id === id ? ' suclu' : ''}`, ...(may && { type: 'button', key: `sanik-${id}`, 'aria-pressed': String(mine === id), onclick: () => send({ t: 'tutanak', id }) }) }, inside, h('span', { class: 'oylar' }, by(id).map((p) => dot(p.color))));
  return h('div', { class: 'tutanak' }, h('h3', {}, done ? (done.id ? `Tutanak tutuldu: ${nameOf(done.id)}` : 'Tutanak boş çıktı') : 'Bu tur kim çiğnedi?'), h('p', {}, rule.text),
    h('div', { class: 'saniklar' }, room.players.filter((p) => !p.bot && p.on).map((p) => pick(p.id, face(p), h('b', {}, p.name))), pick(0, h('b', {}, 'Kimse'))));
}

// Yasanın adı: yazan koyar, ötekiler yazılırken görür
let namer = 0;
const nameBox = () => overlay.querySelector('[data-key=yasa-adi]')?.value; // damgadan hemen önce yazılan da gitsin
const naming = (pick, mine, author) => (mine
  ? h('label', { class: 'adi' }, h('span', {}, 'Yasanın adı'), h('input', {
    key: 'yasa-adi', maxlength: LAW_NAME, value: pick.sel.title, placeholder: `${author.name} Yasası`, autocomplete: 'off', spellcheck: 'false', enterkeyhint: 'done',
    oninput: (e) => { const title = e.target.value; clearTimeout(namer); namer = setTimeout(() => { if (room?.phase === 'picking') send({ t: 'sel', title }); }, 500); },
    onkeydown: (e) => { if (e.key === 'Enter') { e.preventDefault(); e.target.blur(); } },
  }))
  : pick.sel.title && h('p', { class: 'adi' }, h('span', {}, 'Yasanın adı'), h('b', {}, pick.sel.title)));

const redraw = () => { if (room?.phase === 'picking') show(`pick${room.round}`, pickView()); };
const wish = (o) => `"${deck()[o.kind][o.card].text}" ${o.want ? 'olsun' : 'olmasın'}`;

// Masadaki rüşvet teklifleri; yazan birini kabul eder, diğerleri teklif hazırlar
function bribeBox({ mine, author, canBribe, budget }) {
  const { deal, offers } = room.pick;
  const choice = (key, on, text, change, disabled = false) => h('button', {
    type: 'button', key, disabled, 'aria-pressed': String(on), onclick: () => { Object.assign(draft, change); redraw(); },
  }, text);

  return h('div', { class: 'bribe' },
    h('h3', {}, 'Rüşvet'),
    deal && h('p', { class: 'warn' }, `${deal.name} ${worth(deal.points)} ödedi: ${wish(deal)}.`),
    offers.length > 0 && h('ul', { class: 'people' }, offers.map((o) => h('li', {},
      face(room.players.find((p) => p.id === o.by)), h('b', {}, nameOf(o.by)), h('span', {}, wish(o)), h('strong', {}, worth(o.points)),
      mine && h('button', { type: 'button', key: `kabul-${o.id}`, onclick: () => send({ t: 'accept', id: o.id }) }, 'Kabul et'),
      o.by === me.id && h('button', { type: 'button', key: 'geri', onclick: () => send({ t: 'offer', cancel: true }) }, 'Geri çek')))),
    draft && h('div', { class: 'deal' },
      h('p', { class: 'law' }, wish(draft)),
      h('div', { role: 'group', 'aria-label': 'İsteğin' },
        choice('olmasin', !draft.want, 'Olmasın', { want: false }), choice('olsun', draft.want, 'Olsun', { want: true })),
      h('div', { role: 'group', 'aria-label': 'Ne kadar' },
        Array.from({ length: BRIBE_MAX }, (_, i) => choice(`puan-${i + 1}`, draft.points === i + 1, worth(i + 1), { points: i + 1 }, i + 1 > budget))),
      h('button', {
        type: 'button', class: 'sue', key: 'teklif',
        onclick: () => { const { kind, card, want, points } = draft; draft = null; send({ t: 'offer', kind, card, want, points }); redraw(); },
      }, 'Teklif et')),
    !deal && (mine || author?.on) && h('p', { class: 'fine' }, mine
      ? offers.length ? 'Birini seçebilirsin. Parayı alan sözünü tutar.' : 'Daha kimse elini cebine atmadı.'
      : !canBribe ? `Teklif verecek ${talk().cash} yok. Dil dök.`
        : `${draft ? 'Kabul ederse hemen ödersin.' : 'Bir karta dokun, fiyatını söyle.'}${author.bot ? ' Kim çok verirse onun.' : ''}`));
}

function courtView() {
  const { rule, result, byName, by, jury, voted, mine, total } = room.court;
  const names = (ids) => ids.map(nameOf).join(', ') || 'kimse';
  const ballot = (cancel, text) => h('button', {
    type: 'button', class: 'ballot', key: `oy-${cancel}`, 'aria-pressed': String(mine === cancel), onclick: () => send({ t: 'vote', cancel }),
  }, text);

  return h('section', { class: 'form court' },
    !result && h('i', { class: 'timer', 'data-timer': total }),
    h('div', { class: `judge${result ? ' done' : ''}` }, bench()),
    h('header', {}, h('h2', {}, 'Anayasa Mahkemesi'),
      h('p', { class: 'lead' }, `${byName} iptalini istiyor: ${lawName(rule)}${rule.title ? `, yazan ${rule.ownerName}` : ''}.`)),
    h('div', { class: 'paper wide' }, strip(rule, room.mode), h('p', { class: 'law' }, lawText(rule))),
    result ? [
      h('p', { class: `ruling${result.cancelled ? ' no' : ''}` }, result.cancelled ? 'İptal' : 'Kalsın'),
      h('dl', { class: 'how' },
        h('dt', {}, `İptal: ${result.yes.length}`), h('dd', {}, names(result.yes)),
        h('dt', {}, `Kalsın: ${result.no.length}`), h('dd', {}, names(result.no))),
      !result.cancelled && h('p', { class: 'wait' }, result.lost ? `${byName} ${worth(result.lost)} kaybetti.` : `${byName} davayı kaybetti ama ödeyecek bir şeyi yoktu.`),
    ] : [
      jury.includes(me.id)
        ? h('div', { class: 'ballots', role: 'group', 'aria-label': 'Oyun' }, ballot(true, 'İptal edilsin'), ballot(false, 'Yürürlükte kalsın'))
        : h('p', { class: 'wait' }, by === me.id ? 'Davacı sensin. Anlat derdini.' : rule.owner === me.id ? 'Yasa senin. Savun bakalım.' : 'Karar bekleniyor.'),
      h('ul', { class: 'jury' }, jury.map((id) => h('li', { class: voted.includes(id) ? 'voted' : '' }, face(room.players.find((p) => p.id === id), { look: [0, -1] }), h('b', {}, nameOf(id)), h('span', {}, voted.includes(id) ? 'oyunu verdi' : ['dosyayı okuyor', 'çay istedi', 'saate baktı', 'burnunu sildi'][(id + rule.id) % 4])))),
      h('p', { class: 'fine' }, `Berabere biterse yasa kalır, davacı ${worth(APPEAL_COST)} öder.`),
    ]);
}

function finalView() {
  const host = room.host === me.id;
  const rank = [...room.players].sort((a, b) => b.score - a.score || b.wins - a.wins);
  const laws = room.history, e = room.evening;
  const top = Math.max(0, ...laws.map((l) => l.kills));
  const teams = settled(), best = teams && Number(teams.wins[1] > teams.wins[0]), rounds = teams || room.hisar ? room.round : room.rounds;
  if (teams) rank.sort((a, b) => (b.team === best) - (a.team === best) || b.score - a.score || a.deaths - b.deaths);
  const cur = ['durak', 'derbi', 'yol', 'hisar', 'cevirme'].includes(room.mode) ? '₺' : room.divan ? ' altın' : '', TEAMS = deck().teams, played = (p) => { const r = room.derbi?.sheet?.find((q) => q.id === p.id); return [[r?.goals, 'gol'], [r?.assists, 'asist'], [r?.steals, 'top çalma']].filter(([n]) => n).map(([n, what]) => `, ${n} ${what}`).join(''); };
  const note = (p) => (ABOUT[room.mode] ? [teams && TEAMS[p.team], ABOUT[room.mode].final(p)].filter(Boolean).join(', ') : room.ferman ? `${TEAMS[p.team]}, ${p.deaths} asker kaybetti` : room.pvp?.solo ? `${p.wins} tur birinciliği, ${p.deaths} kez düştü` : room.pvp ? `${TEAMS[p.team]}, ${p.deaths} kez düştü` : room.derbi ? `${TEAMS[p.team]}${played(p)}` : ['durak', 'yol'].includes(room.mode) ? `${p.wins} birincilik` : room.mode === 'cevirme' ? (p.wins ? `${p.wins} geceyi önde kapattı` : 'hiçbir geceyi önde kapatamadı') : room.hisar ? hisar.note(p) : room.divan ? divan.note(p) : `${p.wins} tur`);
  const earned = (p) => { const n = e?.rows.find((r) => r.id === p.id)?.points.at(-1); return e && h('em', { class: n ? '' : 'nil', title: 'Gece puanı' }, `+${n ?? 0}`); };
  const data = { photo: camera.photo(), paper: PAPERS[room.mode], code: room.code, rounds: talk().count(rounds), gazette: room.gazette, rank: rank.map((p) => ({ ...p, note: note(p) })) };

  const book = room.yol ? yol.book() : laws.length > 0 && h('div', { class: 'book' }, h('h2', {}, room.pvp ? 'Ekler: yasalar' : room.ferman ? 'Yazılan fermanlar' : 'Anayasa'),
        h('ol', { class: 'constitution' }, laws.map((l) => h('li', { class: l.dropped ? 'dropped' : '' }, strip(l, room.mode),
          h('div', { class: 'text' }, h('b', {}, l.text), h('span', {}, `${signed(l)}${l.cancelled ? ', mahkeme iptal etti' : l.dropped ? ', kaldırıldı' : ''}${l.solvedBy ? `, gizliydi, çözen ${l.solvedBy}` : l.wasSecret ? ', gizliydi, çözen çıkmadı' : ''}${l.bribe ? `, rüşvet: ${l.bribe.name}, ${worth(l.bribe.points)}` : ''}`),
            top > 0 && l.kills === top && h('em', {}, 'En ölümcül')),
          h('div', { class: 'hesap' }, h('strong', {}, l.custom ? (l.kills ? `${l.kills} tutanak` : '–') : `${l.kills} ${talk().victim}`),
            room.orfVotes && !l.cancelled && l.orf === undefined && h('button', { type: 'button', class: 'orf', key: `orf-${l.id}`, 'aria-pressed': String(room.orfVotes[me.id] === l.id), title: 'Çoğunluk isterse bu oyunda hep yürürlükte başlar', onclick: () => send({ t: 'orf', id: l.id }) }, 'Örf olsun', Object.entries(room.orfVotes).filter(([, v]) => v === l.id).map(([v]) => dot(room.players.find((p) => p.id === Number(v))?.color ?? 7))))))));
  const next = [
      e && room.left !== null && h('i', { class: 'timer', 'data-timer': e.time }), // süre dolunca gece kendiliğinden sürer
      e?.over && h('p', { class: 'lead' }, e.finale ? `Son maç iki kat yazıldı. Taç şimdilik ${e.rows[0]?.name}, kapan alır.` : 'Son maç iki kat yazıldı.'),
      e ? host ? h('button', { type: 'button', class: 'primary again', key: 'lobby', onclick: () => send({ t: 'lobby' }) }, e.finale ? 'Finale geç' : e.over ? 'Gecenin gazetesini çıkar' : 'Oylamaya geç') : h('p', { class: 'wait again' }, `${e.finale ? 'Finali' : e.over ? 'Gecenin gazetesini' : 'Oylamayı'} ${nameOf(room.host)} ${e.finale ? 'başlatacak' : 'açacak'}.`) : host
        ? h('div', { class: 'or again' },
          h('button', { type: 'button', class: 'primary', key: 'again', onclick: () => send({ t: 'start' }) }, room.scope === 'tek' ? 'Tekrar oyna' : 'Torbadan yenisini çek'),
          room.scope !== 'tek' && h('button', { type: 'button', key: 'same', onclick: () => send({ t: 'start', same: true }) }, 'Aynısını oyna'),
          h('button', { type: 'button', key: 'lobby', onclick: () => send({ t: 'lobby' }) }, 'Lobiye dön'))
        : h('p', { class: 'wait again' }, `Yeni maçı ${nameOf(room.host)} başlatabilir.`)];
  if (room.ferman?.tales?.length) return ferman.closing(rank, best, { sound: soundButton(), images: images({ ...data, ...ferman.picture(best) }, 'Kitap'), laws: book, again: [nara.dare(), ...next], earned });
  if (room.pvp) return pvp.closing(rank, best, { sound: soundButton(), images: images({ ...data, ...pvp.picture(best) }, 'Dosya'), laws: book, again: [nara.dare(), ...next], earned });

  return h('section', { class: 'form final' },
    h('div', { class: 'col' }, ...frontPage([today(), `Oda ${room.code}`, talk().count(rounds)], data), book),
    h('div', { class: 'col' },
      h('div', { class: 'top' }, h('h2', {}, teams ? `Maçı ${TEAMS[best]} aldı, ${teams.wins[best]} - ${teams.wins[1 - best]}` : room.hisar ? (room.hisar.won ? 'Gün doğdu, kale sizin' : `Kale ${room.round}. nöbette düştü`) : `Kazanan ${rank[0].name}`), h('i', { class: 'gap' }), soundButton()),
      room.hisar ? garrison(rank) : podium(rank, teams ? best : null),
      h('ol', { class: 'rank' }, rank.map((p) => h('li', {}, face(p), h('b', {}, p.name), h('span', {}, note(p)), h('strong', {}, `${p.score}${cur}`), earned(p)))), nara.dare(), ...next));
}

// Maç sonu belgesini paylaşma düğmeleri
const images = (data, what) => h('div', { class: 'export' },
  canCopy() && h('button', { type: 'button', key: 'gazete-kopyala', onclick: () => copyImage(data).then(() => { play('copied'); toast(`${what} kopyalandı, sohbete yapıştır`); }, () => toast('Kopyalanamadı, görseli indirip gönder', 'report')) }, 'Görseli kopyala'),
  h('button', { type: 'button', key: 'gazete-indir', onclick: () => saveImage(data).catch(() => toast('Görsel hazırlanamadı', 'report')) }, 'Görseli indir'));

// Tekzip: hakkında haber çıkan, habere bir kez cevap yazdırır
let denying = null; // yazdığı haberin sırası
function rebuttal(n, i) {
  if (n.tekzip) return h('p', { class: 'tekzip' }, h('b', {}, 'Tekzip. '), `"${n.tekzip.text}" ${n.tekzip.name}`);
  if (room.phase !== 'final' || n.who !== me.id) return null;
  const again = () => show('final', finalView());
  if (denying !== i) return h('button', { type: 'button', class: 'plain', key: `tekzip-${i}`, onclick: () => { denying = i; again(); document.querySelector('[data-key=tekzip]')?.focus(); } }, 'Tekzip yaz');
  return h('form', { class: 'adkoy', onsubmit: (e) => { e.preventDefault(); send({ t: 'tekzip', i, text: overlay.querySelector('[data-key=tekzip]').value }); denying = null; } },
    h('input', { key: 'tekzip', 'aria-label': 'Tekzip', maxlength: 70, minlength: 2, required: true, placeholder: 'Öyle bir şey olmadı', autocomplete: 'off' }), h('button', { type: 'submit' }, 'Bastır'));
}

// Gazetenin ön yüzü: başlık, manşet, haberler ve görsel düğmeleri. data: görsele çevrilecek hâli (gazette.js)
function frontPage(dates, data) {
  const { lead, items } = room.gazette;
  return [
    h('header', { class: 'front' },
      h('p', { class: 'masthead' }, data.paper ?? 'Resmî Gazete'),
      h('p', { class: 'dateline' }, dates.map((d) => h('span', {}, d))),
      h('p', { class: 'kicker' }, lead.title),
      h('h1', {}, lead.name),
      h('p', { class: 'lead' }, lead.text)),
    data.photo && h('figure', { class: 'foto' }, data.photo.canvas, h('figcaption', {}, data.photo.caption)),
    h('div', { class: 'news' }, items.map((n, i) => h('article', {}, h('h3', {}, n.title), h('p', {}, n.text), rebuttal(n, i)))),
    images(data, 'Gazete'),
  ];
}

// Oyun gecesinin gazetesi
function dawnView() {
  const e = room.evening;
  return h('section', { class: 'form final dawn' },
    h('div', { class: 'col' }, ...frontPage([today(), 'Oyun gecesi baskısı', `${e.matches.length} maç`], eveningPaper(room))),
    h('div', { class: 'col' },
      h('div', { class: 'top' }, h('h2', {}, `Gecenin galibi ${e.rows[0]?.name ?? '?'}`), h('i', { class: 'gap' }), soundButton()),
      podium(e.rows, null), eveningSteps(e), standings(e, me.id),
      room.host === me.id ? h('button', { type: 'button', class: 'primary again', key: 'lobby', onclick: () => send({ t: 'lobby' }) }, 'Lobiye dön') : h('p', { class: 'wait again' }, `Lobiye ${nameOf(room.host)} döndürebilir.`)));
}

// Maç sonunda çıkan yayın; adı olmayan modda Resmî Gazete'dir
const PAPERS = { ...from('paper'), durak: 'İnecek Var', cevirme: 'Zabıta Bülteni', derbi: 'Gece Sporu', yol: 'Verdiğimiz Rahatsızlık', hisar: 'Nöbet Defteri', divan: 'Divan Havadisi' };
// Hisar Nöbeti'nde kürsü yoktur, kazanan da kaybeden de bütün kaledir
const garrison = (rank) => h('div', { class: `podium kadro${room.hisar.won ? '' : ' yenik'}` }, rank.map((p, i) => face(p, room.hisar.won ? { look: [i % 2 ? -0.4 : 0.4, -0.5] } : { look: [0, 1] })));
// Kürsü: SUMO'da ilk üç, takımlı modlarda kazanan takım
function podium(rank, best) {
  const step = (p, place) => h('li', { class: `step s${place}` }, mount(room.evening?.closed ? '' : room.mode, COLORS[p.color].hex, place) ?? face(p, { crown: place === 1, look: [place === 2 ? 0.7 : place === 3 ? -0.7 : 0, -0.4] }), h('b', {}, p.name), h('i', {}, String(place)));
  if (best == null) return h('ol', { class: 'podium' }, [[rank[1], 2], [rank[0], 1], [rank[2], 3]].filter(([p]) => p).map(([p, place]) => step(p, place)));
  return h('div', { class: `podium team t${best}` }, rank.filter((p) => p.team === best).slice(0, 4).map((p, i) => (room.derbi ? kitted(COLORS[p.color].hex, best, !i) : face(p, { crown: !i, look: [i % 2 ? -0.5 : 0.5, -0.4] }))), h('b', {}, deck().teams[best]),
    h('span', {}, rank.filter((p) => p.team !== best).slice(0, 4).map((p) => face(p, { look: [-0.4, 1] }))));
}

function renderScores() {
  if (!room.parti && (match() || room.pvp)) { $('scores').replaceChildren(...(room.pvp ? pvp : room.derbi ? derbi : ferman).scores()); renderPings(); return; }
  const live = (room.durak && durak.scores()) || (room.yol && yol.scores()) || (room.cevirme && cevirme.scores()) || (room.parti && parti.scores());
  if (live) { if ($('scores').firstElementChild !== live) $('scores').replaceChildren(live); renderPings(); return; }
  const rank = [...room.players].sort((a, b) => b.score - a.score || a.id - b.id);
  $('scores').replaceChildren(h('ol', {}, rank.map((p) => h('li', { class: [['playing', 'roundEnd'].includes(room.phase) && p.in && !p.alive && 'out', !p.on && 'off', p.id === me.id && 'me'].filter(Boolean).join(' ') },
    dot(p.color), h('b', {}, p.name), bettors(p.id), !p.bot && p.on && h('span', { class: 'ping', 'data-ping': p.id }),
    reportButton(p),
    h('strong', {}, `${p.score}${room.durak || room.yol || room.hisar || room.cevirme ? '₺' : ''}`)))));
  renderPings();
}

// Boş kartla yazılmış kural varsa uymayan ihbar edilir
const reportButton = (p) => room.rules.some((r) => r.custom) && !p.bot && p.id !== me.id && h('button', { type: 'button', onclick: () => send({ t: 'report', id: p.id }) }, 'İhbar et');

// Bu kişinin düşeceğine oynayan hayaletlerin renkleri
function bettors(id) {
  const list = room.players.filter((q) => q.bet?.won === null && q.bet.on === id);
  if (!list.length) return null;
  const label = `Düşeceğine oynayan: ${list.map((q) => q.name).join(', ')}`;
  return h('span', { class: 'bettors', role: 'img', 'aria-label': label, title: label }, list.map((q) => dot(q.color)));
}

// Düşen oyuncu sıradaki düşecek kişiye bir kez oynar
function renderBets() {
  const box = $('bets'), mine = myself();
  box.hidden = !document.body.classList.contains('ghost');
  if (box.hidden) { box.dataset.key = ''; return; }
  const rivals = room.players.filter((p) => p.in && p.id !== me.id);
  const { bet } = mine;
  const key = JSON.stringify([bet, rivals.map((p) => [p.id, p.alive])]);
  if (box.dataset.key === key) return; // basılan düğme parmağın altından kaymasın
  box.dataset.key = key;
  if (bet) {
    const who = nameOf(bet.on);
    box.replaceChildren(h('p', {}, bet.won === null ? `Bahsin ${who}. Sıradaki oysa ${bet.pays} puan.` : bet.won ? `Tuttu. ${who} düştü, ${bet.pays} puan.` : `Yattı. Giden ${who} değil.`));
    return;
  }
  const left = rivals.filter((p) => p.alive).length;
  box.replaceChildren(
    h('h3', {}, 'Sıradaki kim düşer?'),
    h('div', {}, rivals.map((p) => h('button', { type: 'button', key: `bahis-${p.id}`, disabled: !p.alive, onclick: () => send({ t: 'bet', on: p.id }) }, dot(p.color), h('span', {}, p.name.length > 10 ? p.name.split(' ')[0] : p.name)))),
    h('p', {}, `Turda tek bahis. Bilirsen ${left > 2 ? BET_POINTS : 1} puan.`));
}

function renderPings() {
  for (const el of document.querySelectorAll('#scores [data-ping]')) {
    const ms = pings.get(Number(el.dataset.ping));
    el.textContent = ms == null ? '' : `${ms} ms`;
    el.classList.toggle('slow', ms > 180);
  }
}

function renderLaws() {
  $('laws').hidden = !!room.yol || !room.law; // YOL ÇALIŞMASI'nın yasası yoldaki parçalardır
  if ($('laws').hidden) return;
  const { scrollTop } = $('laws');
  $('laws').replaceChildren(
    h('h2', {}, room.ferman ? ferman.fold('laws', `Anayasa${room.rules.length ? `, ${room.rules.length} yasa` : ''}`) : 'Anayasa'),
    room.rules.length
      ? lawList()
      : h('p', {}, `Henüz yasa yok. ${talk().none}`));
  $('laws').scrollTop = scrollTop;
}

// --- yasalar: gizli madde tahmini ve dava ---------------------------------------------------

const signed = (r) => `${lawName(r)}${r.title ? `, yazan ${r.ownerName}` : ''}${r.orf === undefined ? '' : `, ${standing(r.orf)}`}`; // adı, sahibi, örfse yaşı
const redacted = () => h('span', { class: 'redacted', role: 'img', 'aria-label': 'karalanmış' });
const lawText = (r) => (r.hidden ? [redacted(), ` ${deck().what[r.what].text}`] : [r.text]);

const courtClosed = () => (match() ?? board() ? (match() ?? board()).final : room.round === room.rounds) && ['playing', 'roundEnd'].includes(room.phase);
const canGuess = (r) => r.hidden && !myself()?.guessed;
const canName = (r) => r.owner === me.id && !r.title;
const canAppeal = (r) => r.owner !== me.id && !r.trial && !myself()?.appealed && !courtClosed();
const trialTime = () => talk().trial && room.phase !== 'picking' ? talk().trial : { ...(room.mode === 'klasik' && { countdown: 'Duruşma hemen başlar.' }), picking: 'Duruşma yeni yasa yazılınca başlar.' }[room.phase] ?? `Duruşma ${talk().turn} bitince başlar.`;
let suing = null; // mahkemeye verilecek yasayı seçiyor: `tur:evre`

function lawList(goingId = null) {
  const at = `${room.round}:${room.phase}`, open = suing === at, free = room.rules.some(canAppeal);
  return h('div', { class: 'yasalar' }, h('ol', { class: 'laws' }, room.rules.map((r, i) => h('li', { 'data-law': r.id, class: r.id === goingId ? 'going' : '' },
    h('span', { class: 'no' }, String(i + 1)), strip(r, room.mode),
    h('div', { class: 'text' }, h('b', {}, lawText(r)), h('span', { class: 'by' }, dot(r.ownerColor), `${signed(r)}${r.secret && !r.hidden ? ', gizli' : ''}${r.trial ? ', davalı' : ''}`)),
    open && canAppeal(r) ? h('button', { type: 'button', class: 'sue', key: `dava-${r.id}`, onclick: () => { suing = null; send({ t: 'appeal', id: r.id }); } }, 'Bu kalksın') : (canGuess(r) || (canName(r) && room.phase !== 'picking')) && h('button', { type: 'button', key: `yasa-${r.id}`, 'aria-expanded': String(openLaw === r.id), onclick: () => { openLaw = openLaw === r.id ? null : r.id; renderSheet(); } }, canName(r) ? 'Ad koy' : 'Tahmin et')))),
    free && goingId === null && h('button', { type: 'button', key: 'dava', 'aria-expanded': String(open), onclick: () => { suing = open ? null : at; openLaw = null; if (room.phase === 'picking') redraw(); renderLaws(); renderSheet(); } }, open ? 'Vazgeç' : 'Mahkemeye ver'),
    free && open && h('p', { class: 'fine' }, `${trialTime()} Kaybedersen ${worth(APPEAL_COST)} gider. Maçta tek dava hakkın var.`));
}

function renderSheet() {
  const sheet = $('sheet');
  const r = !['lobby', 'final', 'court'].includes(room?.phase) && room?.rules.find((q) => q.id === openLaw);
  const beside = room?.phase !== 'picking' && !matchMedia('(max-width: 860px), (max-height: 520px)').matches; // anayasanın altında açılır; dar ekranda ve yasa yazılırken yeri CSS'tedir
  for (const li of $('laws').querySelectorAll('[data-law]')) li.classList.toggle('open', !!r && Number(li.dataset.law) === r.id);
  if (!r || (!r.hidden && !canName(r))) { openLaw = null; sheet.hidden = true; $('laws').style.maxHeight = ''; return; }
  const close = () => { openLaw = null; renderSheet(); };
  const focused = document.activeElement?.dataset?.key, old = Number(sheet.dataset.law) === r.id ? sheet.querySelector('[data-key=ad-koy]') : null, typed = old && { value: old.value, at: old.selectionStart }; // yazılmakta olan ad, odadan haber gelince silinmesin
  sheet.dataset.law = r.id;
  sheet.hidden = false;
  sheet.replaceChildren(...[
    !beside && h('div', { class: 'paper wide' }, strip(r, room.mode), h('p', { class: 'law' }, lawText(r))),
    canName(r) && h('form', { class: 'adkoy', onsubmit: (e) => { e.preventDefault(); send({ t: 'ad', id: r.id, title: sheet.querySelector('[data-key=ad-koy]').value }); close(); } },
      h('label', { class: 'adi' }, h('span', {}, 'Yasanın adı'), h('input', { key: 'ad-koy', maxlength: LAW_NAME, minlength: 2, required: true, placeholder: lawName(r), autocomplete: 'off', spellcheck: 'false' })), h('button', { type: 'submit' }, 'Adını koy')),
    r.hidden && h('h3', {}, 'Karalanan kısım hangisi?'),
    r.hidden && h('div', { class: 'guesses' }, Object.entries(deck().who).map(([id, w]) => h('button', {
      type: 'button', key: `tahmin-${id}`, class: r.wrong.includes(id) ? 'wrong' : '', disabled: !canGuess(r) || r.wrong.includes(id),
      onclick: () => send({ t: 'guess', id: r.id, who: id }),
    }, scene(room.mode, id), h('span', {}, w.text)))),
    r.hidden && h('p', { class: 'fine' }, canGuess(r) ? `${talk().once ?? `Her ${talk().turn} tek tahmin hakkın var.`} İlk bilen ${worth(GUESS_POINTS)} alır.` : talk().again ?? `Tahminini kullandın, sonraki ${talk().turn} yine dene.`),
    h('button', { type: 'button', class: 'plain', key: 'kapat', onclick: close }, 'Kapat')].filter(Boolean));
  const box = typed && sheet.querySelector('[data-key=ad-koy]'); if (box) box.value = typed.value;
  if (focused) sheet.querySelector(`[data-key="${focused}"]`)?.focus({ preventScroll: true });
  if (box && focused === 'ad-koy') box.setSelectionRange(typed.at, typed.at);
  // İkisi birden sığmazsa anayasa kısalır, sorulan yasa görünür kalır
  const laws = $('laws'), { left, right, top, width } = laws.getBoundingClientRect(), wide = Math.max(width, 310);
  sheet.style.cssText = beside ? `width:${wide}px;left:${Math.min(left, right - wide)}px;right:auto;top:0;max-height:${innerHeight - top - 178}px` : '';
  laws.style.maxHeight = beside ? `${Math.max(150, innerHeight - top - sheet.offsetHeight - 20)}px` : '';
  if (!beside) return;
  const row = laws.querySelector('.open');
  if (row) laws.scrollTop = row.offsetTop - laws.offsetTop - 4;
  sheet.style.top = `${Math.max(8, Math.min(laws.getBoundingClientRect().bottom + 10, innerHeight - sheet.offsetHeight - 8))}px`;
}
addEventListener('resize', () => { if (openLaw) renderSheet(); });
addEventListener('keydown', (e) => { if (e.key === 'Escape' && openLaw) { openLaw = null; renderSheet(); } });

// Yeni yasa arenanın tepesinde. SUMO'da cazgır kelime kelime okur
function decree(rule) {
  const text = h('b', {}, lawText(rule)), slip = h('div', { class: 'slip decree' }, strip(rule, room.mode), h('div', {}, h('span', {}, `${rule.secret ? 'Gizli madde, ' : ''}${signed(rule)}${rule.bribe ? `, ${rule.bribe.name} ${worth(rule.bribe.points)} ödedi` : ''}`), text));
  if (room.mode !== 'klasik' || matchMedia('(prefers-reduced-motion: reduce)').matches) return slip;
  const [open, speak] = speechIn(endsAt - performance.now());
  slip.style.animationDelay = `${open}ms`;
  spoken([...text.childNodes], speak, 130);
  return slip;
}

const twice = (what) => `${what}${room.law ? ': bütün etkiler iki kat' : ''}`; // son turun duyurusu
const pens = (text) => (room.law ? text : ''); // turun sonunda yasayı kimin yazacağı

function renderBanner() {
  const trial = room.rules.some((r) => r.trial);
  const key = `${room.phase}${room.round}${document.body.classList.contains('ghost')}${document.body.classList.contains('fallen')}${trial}${room.newRule?.hidden}${surveying}`;
  if (banner.dataset.key === key) return;
  banner.dataset.key = key;
  const { last, newRule } = room, TEAMS = deck().teams;
  if (room.phase === 'countdown') {
    banner.replaceChildren(
      ...(newRule && !room.ferman ? [decree(newRule)] : []),
      ...(room.pvp?.solo ? [h('p', { class: 'finale' }, pvp.mapName())] : room.pvp ? [h('p', { class: 'finale' }, room.pvp.final ? twice('Karar turu') : `${pvp.mapName()}, ${TEAMS[0]} ${room.pvp.wins.join(' - ')} ${TEAMS[1]}`)] : []),
      ...(room.ferman?.final ? [h('p', { class: 'finale' }, twice('Karar savaşı'))] : []),
      ...(room.hisar?.final && room.rules.length ? [h('p', { class: 'finale' }, 'Son nöbet: bütün etkiler iki kat')] : []),
      ...(room.divan?.final && room.rules.length ? [h('p', { class: 'finale' }, 'Son mevsim: bütün etkiler iki kat')] : []),
      ...((room.parti || !match()) && !room.yol && !board() && room.round === room.rounds ? [h('p', { class: 'finale' }, room.durak || room.cevirme ? `${room.durak ? 'Son sefer' : 'Son gece'}${room.law ? ': yasaların etkisi daha uzun' : ''}` : twice('Final turu'))] : []),
      ...(SHAPES[room.arena?.shape]?.name ? [h('p', { class: 'finale' }, SHAPES[room.arena.shape].name)] : []),
      ...(room.durak || room.derbi || room.yol || room.cevirme || room.parti || board() ? [] : [h('div', { id: 'count', class: room.pvp ? 'bulbs' : room.ferman && 'kettles' }, match() || room.pvp ? [h('i'), h('i'), h('i')] : [])]));
  } else if (room.phase === 'roundEnd' && (pvp.bagged() || pvp.solo())) {
    banner.replaceChildren(h('div', { class: `slip result${surveying ? ' findings' : ''}${pvp.solo() ? ' bilanco' : ''}` }, pvp.verdict(last, trial ? 'Önce mahkeme toplanıyor. ' : '', surveying)));
  } else if (room.phase === 'roundEnd' && room.pvp) {
    const over = room.pvp.wins.some((w) => w >= room.pvp.goal), ours = last.winner === myself()?.team;
    banner.replaceChildren(h('div', { class: `slip result${surveying ? ' findings' : ''}` },
      h('b', {}, `${ours ? 'Tur sizin' : 'Tur onların'}: ${room.pvp.wins[last.winner]} - ${room.pvp.wins[1 - last.winner]}`),
      surveying && h('ol', {}, pvp.evidence().map((m) => h('li', {}, h('i', { class: 'tent' }, String(m.n)), dot(room.players.find((p) => p.id === m.id)?.color ?? 7), h('b', {}, nameOf(m.id)), h('span', {}, m.by ? `${nameOf(m.by)}, ${m.how}` : m.how)))),
      h('span', {}, over ? `Maçı ${TEAMS[last.winner]} aldı.` : pens(`${trial ? 'Önce mahkeme toplanıyor. ' : ''}Yasayı yazacak: ${nameOf(last.loser)}.`))));
  } else if (room.phase === 'roundEnd' && room.ferman) {
    banner.replaceChildren(ferman.result(trial));
  } else if (document.body.classList.contains('fallen') && !pvp.bagged()) { // EMANET'te sayaç söyler
    banner.replaceChildren(h('p', { class: 'hint' }, `Düştün. Takımını izliyorsun, ${matchMedia('(pointer: coarse)').matches ? 'dokununca' : 'tıklayınca'} sıradakine geçer.`));
  } else if (room.phase === 'roundEnd' && !room.durak && !room.derbi && !room.yol && !room.cevirme && !room.parti && !board()) {
    banner.replaceChildren(h('div', { class: 'slip result' },
      h('b', {}, `Ayakta kalan: ${nameOf(last.winner)}`),
      h('span', {}, room.round < room.rounds ? pens(trial ? `İlk düşen: ${nameOf(last.loser)}. Önce mahkeme.` : `Kalemin yeni sahibi: ${nameOf(last.loser)}.`) : 'Son tur bitti.')));
  } else if (document.body.classList.contains('ghost')) {
    banner.replaceChildren(h('p', { class: 'hint' }, matchMedia('(pointer: coarse)').matches ? 'Düştün. Meydana dokun, terlik at.' : 'Düştün. Meydana tıkla, terlik at.'));
  } else banner.replaceChildren();
}

onWipe(() => { if (room && !held) setRoom(room); }); // ekrandaki küçük çizimler de yenilenir
if (['localhost', '127.0.0.1'].includes(location.hostname)) Object.assign(window, { pvp, ferman, town, durak, derbi, yol, hisar, divan, cevirme, parti }); // denemek ve ölçmek için

function toast(text, kind = 'ok') {
  const el = h('p', { class: `toast ${kind}` }, text);
  $('toasts').append(el);
  while ($('toasts').children.length > 4) $('toasts').firstChild.remove();
  setTimeout(() => el.remove(), kind === 'fall' ? 2600 : 4200);
}

// --- açılış: sayfa yenilendiyse aynı oyuncu olarak geri dön -------------------------------

const wanted = new URLSearchParams(location.search).get('oda'), here = (box) => { const r = seatIn(box); return r && (!wanted || wanted.toUpperCase() === r.code) ? r : null; };
const stored = here(sessionStorage), kept = here(localStorage);
if (stored) {
  me = stored;
  connect({ t: 'join', code: stored.code, token: stored.token, name: savedName() });
  account.refresh();
} else {
  // Geçen sefer hesapla girdiyse önce o sorulur ki giriş alanları bir an görünüp kaybolmasın
  if (localStorage.getItem('hesap')) await Promise.race([account.refresh(), new Promise((r) => setTimeout(r, 900))]);
  renderHome();
  if (kept) connect({ t: 'join', code: kept.code, token: kept.token, name: savedName(), back: true }); // sekmesi kapanan, yeri duruyorsa puanıyla döner
}
