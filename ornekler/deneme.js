// Bütün modları gerçek tarayıcıda baştan sona oynatır: npm run deneme  (yalnızca biri için: npm run deneme pvp)
// Her modda iki ayrı oyuncu penceresi açılır: oda kurulur, dolmuşa binilir, iki tur oynanır, araya yasa yazılır (Yol Çalışması'nda parça konur), gazete çıkar, mahalleye dönülür.
// Tarayıcıda ya da sunucuda tek bir hata, duran bir çizim ya da yetişemeyen bir ekran denemeyi düşürür. LAW=kapali: oda sahibi lobide LAW'ı kapatır, maç yasasız oynanır. RESIM=klasör verilirse her evrenin görüntüsü oraya yazılır.
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { WebSocket } from 'ws';
import { createGame, listen } from '../server/index.js';
import { FINALE, MODES } from '../public/modes.js';
import { STEP, WIN_ROUNDS } from '../public/pvp.js';
import { GOAL as BAG_ROUNDS } from '../public/emanet/rules.js';
import { ROUND } from '../public/hasim/rules.js';
import { WIN_WARS } from '../public/ferman/rules.js';
import { HOLD_WIN } from '../public/ferman/war.js';
import { FX, GOALS } from '../public/derbi/rules.js';
import { LAPS } from '../public/yol/race.js';
import { SITTINGS } from '../public/divan/rules.js';
import { NIGHT } from '../public/cevirme/rules.js';
import { TIME } from '../public/kalabalik/rules.js';

const LIVE = Number(process.env.TUR ?? 5) * 1000, LIMIT = 100_000 + LIVE * 2, LAG = 9000; // modun en uzun süresi, ekranın sunucuya yetişme payı (yolculuk sürebilir), turun kendi hâlinde oynandığı süre
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const LANES = Number(process.env.AYNI ?? 3); // aynı anda en çok bu kadar mod oynanır (her biri iki pencere), bilgisayar boğulmasın
const HOST = 'Ayla', GUEST = 'Bora', wanted = process.argv.slice(2), shots = process.env.RESIM, LAW = process.env.LAW !== 'kapali';

// --- tarayıcı ---------------------------------------------------------------------------------

const BROWSERS = [process.env.TARAYICI, 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Google/Chrome/Application/chrome.exe', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/usr/bin/google-chrome', '/usr/bin/chromium'];

async function openBrowser() {
  const path = BROWSERS.find((p) => p && existsSync(p));
  if (!path) throw new Error('Edge ya da Chrome bulunamadı. Yerini TARAYICI ile ver.');
  const profile = mkdtempSync(join(tmpdir(), 'kkk-deneme-'));
  const run = spawn(path, ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${profile}`, '--no-first-run', '--mute-audio', '--disable-extensions', '--autoplay-policy=no-user-gesture-required',
    '--disable-background-timer-throttling', '--disable-backgrounding-occluded-windows', '--disable-renderer-backgrounding', 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
  const url = await new Promise((ok, no) => { let text = ''; run.stderr.on('data', (d) => { text += d; const m = text.match(/ws:\/\/\S+/); if (m) ok(m[0]); }); run.on('exit', () => no(new Error('Tarayıcı açılmadı'))); });
  const ws = new WebSocket(url), asked = new Map(), ears = new Map();
  await new Promise((ok, no) => { ws.on('open', ok); ws.on('error', no); });
  let id = 0;
  ws.on('message', (raw) => { const m = JSON.parse(raw); if (m.id) { asked.get(m.id)?.(m); asked.delete(m.id); } else ears.get(m.sessionId)?.(m); });
  const call = (method, params = {}, sessionId = undefined) => new Promise((ok, no) => { asked.set(++id, (m) => (m.error ? no(new Error(`${method}: ${m.error.message}`)) : ok(m.result))); ws.send(JSON.stringify({ id, method, params, sessionId })); });

  // Her sayfa ayrı bir kişidir: çerezi ve kayıtları ortak değildir, penceresi hep görünür sayılır
  async function page(name, errors) {
    const { browserContextId } = await call('Target.createBrowserContext'), { targetId } = await call('Target.createTarget', { url: 'about:blank', browserContextId, newWindow: true, width: 1280, height: 760 });
    const { sessionId } = await call('Target.attachToTarget', { targetId, flatten: true }), cmd = (method, params) => call(method, params, sessionId);
    const add = (text) => { if (!errors.some((e) => e.endsWith(text))) errors.push(`${name}: ${text}`); };
    ears.set(sessionId, ({ method, params: p }) => {
      if (method === 'Runtime.exceptionThrown') add(p.exceptionDetails.exception?.description?.split('\n').slice(0, 3).join(' <- ') ?? p.exceptionDetails.text);
      if (method === 'Runtime.consoleAPICalled' && p.type === 'error') add(p.args.map((a) => a.value ?? a.description).join(' '));
      if (method === 'Log.entryAdded' && p.entry.level === 'error') add(`${p.entry.text} ${p.entry.url ?? ''}`);
    });
    for (const d of ['Runtime', 'Page', 'Log']) await cmd(`${d}.enable`);
    await cmd('Emulation.setDeviceMetricsOverride', { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false });
    await cmd('Page.addScriptToEvaluateOnNewDocument', { source: 'window.kareler = 0; (function say() { kareler++; requestAnimationFrame(say); })();' });
    const js = async (body) => { const r = await cmd('Runtime.evaluate', { expression: `(() => { ${body} })()`, returnByValue: true, awaitPromise: true }); if (r.exceptionDetails) throw new Error(`${name} sayfasında: ${r.exceptionDetails.exception?.description ?? r.exceptionDetails.text}`); return r.result.value; };
    return {
      name, cmd, js, tips: [],
      close: () => call('Target.disposeBrowserContext', { browserContextId }).catch(() => {}),
      go: (to) => cmd('Page.navigate', { url: to }),
      click: (css) => js(`const b = document.querySelector(${JSON.stringify(css)}); if (!b || b.disabled) return false; b.click(); return true`),
      key: async (code, key, ms = 60) => { for (const type of ['rawKeyDown', 'keyUp']) { await cmd('Input.dispatchKeyEvent', { type, code, key, windowsVirtualKeyCode: code === 'Space' ? 32 : code === 'Tab' ? 9 : key.toUpperCase().charCodeAt(0) }); await wait(type === 'keyUp' ? 0 : ms); } },
      shot: async (file) => writeFileSync(file, Buffer.from((await cmd('Page.captureScreenshot', { format: 'png' })).data, 'base64')),
    };
  }
  const close = async () => { run.removeAllListeners('exit'); const gone = new Promise((r) => run.on('exit', r)); await call('Browser.close').catch(() => run.kill()); await Promise.race([gone, wait(3000)]); run.kill(); try { rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); } catch { /* geçici klasör, sistem temizler */ } };
  return { page, close };
}

// --- modlar -----------------------------------------------------------------------------------

// near: maç başlayınca skor sona yaklaştırılır, iki tur yetsin. end: turu gerçek bitiş yolundan bitirir; loser hep ikinci oyuncunun tarafıdır ki yasayı bir insan yazsın
const twoRounds = ({ match }) => { match.rounds = 2; }, heard = (room) => (room.humans().every((p) => room.match.inbox.get(p.id)?.ack > 0) ? '' : 'Tuşlar sunucuya ulaşmadı');
// Turu bitirir; ikinci oyuncu en az puanla kalır
const closeWith = (loser, tail = () => {}) => (game, p = game.byId.get(loser.id)) => { for (const q of game.players) q.score = q === p ? 0 : 12 + q.i; tail(game, p); game.close(); };
// Oyun gecesinin üç maçını hesapça bitirir; oda sahibi önde kalır
function lastMatch(room) { room.sync = () => {}; for (let i = 0; i < 3; i++) { room.evening.waiting = false; room.begin(); room.players.forEach((p, k) => { p.played = 1; p.score = 9 - k; }); room.finish(); if (i < 2) room.backToLobby(); } delete room.sync; room.sync(); }
const PLAY = {
  taht: { near: () => {}, end: ({ arena: s }, loser) => { const p = s.byId.get(loser.id); if (p === s.king) return; p.score = 40; s.jewels = 0; s.close(p); }, done: (room) => (room.evening?.crown ? heard(room) : 'Final gece bitmeden başladı') },
  kacak: { near: twoRounds, end: ({ arena: s }, loser) => { if (s.over || s.ph > 2) return; s.falling = null; s.at_ = s.line.findIndex((q) => q.id === loser.id); for (const q of s.players) q.score += 3; while (s.floors.length < 5) s.floors.push({ ...s.block, x: s.floors.length * 90, weak: 0, by: 1, pay: 1, seen: 1 }); s.check(s.now); }, done: heard },
  golf: { near: twoRounds, end: ({ arena: s }, loser) => { if (s.over || s.ph === 3) return; const p = s.byId.get(loser.id), [x, y] = s.course.tee; Object.assign(p, { x, y, in: 0 }); s.order = s.order.filter((q) => q !== p); for (const q of s.players) if (q !== p && !q.in) { q.used ||= 1; s.sink(q); } s.stage(3); }, done: heard },
  yakartop: { near: ({ match }) => { match.rounds = 2; match.wins[1 - match.room.players.find((p) => p.name === GUEST).team] = 0; }, end: ({ arena: s }, loser) => { if (s.t < 3) return; const p = s.byId.get(loser.id); s.first ??= [null, null]; s.first[p.team] = p.id; for (const q of s.court(p.team).filter((q) => q !== p)) s.send(q); if (!s.over) s.send(p); }, done: heard },
  sonkat: { near: twoRounds, end: ({ arena: s }, loser) => { if (s.t < 3) return; const p = s.byId.get(loser.id); s.order = [p, ...s.order.filter((q) => q !== p)]; if (p.alive) p.y = s.water + 40; for (const q of s.dry.filter((q) => q !== p).slice(1)) q.y = s.water + 40; }, done: heard },
  camasir: { near: ({ match, arena }) => { match.rounds = 2; arena.players.forEach((p) => { if (p.name === GUEST) arena.liar = p; }); }, end: ({ arena: s }, loser) => { if (s.over || s.ph > 2) return; s.liar = s.byId.get(loser.id); for (const p of s.players) s.votes.set(p.id, p === s.liar ? s.players.find((q) => q !== p).id : loser.id); s.stage(2, 0.4); }, done: heard },
  kepenk: { near: twoRounds, end: ({ arena }, loser) => { if (!arena.over) closeWith(loser)(arena); }, done: heard },
  kalabalik: { near: twoRounds, end: ({ arena }, loser) => { const p = arena.byId.get(loser.id); if (p.alive && !arena.caught.length) arena.out(p, arena.players.find((q) => q !== p)); arena.caught.sort((a, b) => (b === p) - (a === p)); arena.t = Math.max(arena.t, TIME - 0.5); }, done: heard },
  klasik: { near() {}, keep: ({ arena }) => { // tur bitirilene dek her adımda bakılır: kendi kendine düşen olmasın, ilk düşen belli olsun
    if (Object.hasOwn(arena, 'step')) return; const { step } = arena;
    arena.step = function (...x) { for (const p of this.alive()) if (Math.hypot(p.x, p.y) > this.radius * 0.55) { p.x *= 0.5; p.y *= 0.5; } return step.apply(this, x); };
  }, end: (room, loser) => { delete room.arena.step; for (const p of room.arena.alive()) if (p.id === loser.id || p.bot) p.x = p.id === loser.id ? 4000 : 3000; } },
  pvp: { near: ({ match }) => { match.wins = [WIN_ROUNDS - 2, WIN_ROUNDS - 2]; }, end: (room, loser) => { const b = room.arena; for (const p of [b.byId.get(loser.id), ...b.players]) if (p.alive && p.team === loser.team) b.eliminate(p, null, 'gun', null); } },
  emanet: { near: ({ match }) => { match.wins = [BAG_ROUNDS - 2, BAG_ROUNDS - 2]; }, end: (room, loser) => { // çanta ikinci oyuncunun elinde, kendi yarısında patlar
    const b = room.arena, p = b.byId.get(loser.id);
    p.backAt = 0; b.rise(); b.take(p); Object.assign(p, b.map.spawns[p.team][0], { vx: 0, vy: 0 }); b.fuse = b.t + 0.8;
  } },
  hasimlar: { near: ({ match }) => { match.rounds = 2; }, end: (room, loser) => { // herkes birini vurur, ikinci oyuncu yalnızca düşer; son saniyeler gerçek sayaçla biter
    const b = room.arena, p = b.byId.get(loser.id);
    for (const q of b.players) if (q !== p && p.alive) { b.eliminate(p, q.id, 'gun', null); p.backAt = 0; b.rise(); }
    b.tick = Math.max(b.tick, Math.round((ROUND - 11) / STEP));
  } },
  ferman: { near: ({ match }) => { match.wins = [WIN_WARS - 2, WIN_WARS - 2]; }, end: (room, loser) => { room.arena.hold[1 - loser.team] = HOLD_WIN; } },
  hisar: { near() {}, end: ({ match: { hold, crew } }, loser) => { // ikinci oyuncunun kapısı kırılır, düşman biter; ikinci nöbette gün doğar
    const g = hold.gates[crew.findIndex((q) => q.id === loser.id)];
    hold.batter(g, 1e5, true, g.x, g.y); hold.plan.length = 0;
    for (const u of hold.units) if (u.side) { u.live = 0; for (const m of u.men) m.hp = 0; }
  } },
  divan: { near: ({ match }) => { match.rounds = 2; }, end: ({ match: { council: c } }, loser) => { // ikinci paşa dışında herkes altın toplar, mevsimin son zarfları açılır
    const i = c.seatOf(loser.id); c.pashas.forEach((_, p) => { if (p !== i) c.earn(p, 9, 'loot'); });
    c.sitting = SITTINGS; if (c.phase === 'emir') c.left = 0.1;
  }, done: ({ match: { council: c } }, loser) => (c.pashas[c.seatOf(loser.id)].orders.length ? '' : 'Emir verilemedi') },
  durak: { near: ({ match }) => { match.rounds = 2; }, end: (room, loser) => { // herkes bitiş çizgisinin önüne konur, ikinci oyuncu biraz geriye
    const { buses, road } = room.arena;
    buses.forEach((b, i) => { const { x, y, a } = road.at(road.finish - (b.id === loser.id ? 900 : 260), (i % 3 - 1) * 50); Object.assign(b, { x, y, a, vx: Math.cos(a) * 320, vy: Math.sin(a) * 320 }); });
    room.arena.closeAt = room.arena.t + 6;
  } },
  yol: { near: ({ match }) => { match.rounds = 2; }, end: (room, loser) => { // herkes son turun sonuna konur, ikinci oyuncu biraz geriye
    const { rigs, road } = room.arena;
    rigs.forEach((b, i) => { const back = b.id === loser.id ? 1100 : 240, { x, y, a, s } = road.at(-back, (i % 3 - 1) * 60); Object.assign(b, { x, y, a, s, vx: Math.cos(a) * 280, vy: Math.sin(a) * 280, run: road.length * LAPS - back, lap: LAPS - 1 }); });
    room.arena.closeAt = room.arena.t + 7;
  } },
  cevirme: { near() {}, end: (room, loser) => { // ikinci oyuncu dışında herkes kazanmış olur, gece son saniyesinden biter; ikinci gece sonuncudur
    const { match, arena } = room;
    if (room.round > 1) match.rounds = room.round;
    arena.rides.forEach((b, i) => { b.cash = b.id === loser.id ? 0 : 60 + i * 10; });
    arena.t = Math.max(arena.t, NIGHT - 1);
  }, done: (room) => (room.humans().every((p) => room.arena.inbox.get(p.id)?.ack > 0) ? '' : 'Direksiyon sunucuya ulaşmadı') },
  derbi: { near: ({ match, arena }) => { match.wins = [GOALS - 2, GOALS - 2]; arena.sides.forEach((s) => { s.score = GOALS - 2; }); }, keep: ({ arena: { balls: [b] } }) => { if (Math.abs(b.x) > FX * 0.7) Object.assign(b, { owner: null, x: 0, vx: 0, vy: 0 }); }, // erken gol olmasın
    end: (room, loser) => { // topu kaleye yuvarlar
    const d = room.arena, [b] = d.balls;
    d.blame[loser.team] = loser.id;
    if (d.phase === 'play') Object.assign(b, { owner: null, away: 0, x: (loser.team ? 1 : -1) * (FX + 30), y: 0, z: 0, vx: 0, vy: 0, vz: 0 });
  } },
};

// Ekrandaki düğmelerle oynar; her evrede yeni gelen birinin basacağı şeyler
const HANDS = {
  countdown: async (p) => { // Hisar Nöbeti: takviye seçer, ikinci bölüğü sancağa yollar
    if (!await p.click('.hn-takviye button')) return;
    await p.key('Digit2', '2'); for (const type of ['mouseMoved', 'mousePressed', 'mouseReleased']) await p.cmd('Input.dispatchMouseEvent', { type, x: 640, y: 400, button: type === 'mouseMoved' ? 'none' : 'left', clickCount: 1 });
  },
  buy: async (p) => { await p.click('.ware[aria-pressed=false]:not([disabled])'); await wait(250); await p.click('[data-key=hazir][aria-pressed=false]'); },
  tender: async (p) => { await p.js(`const b = [...document.querySelectorAll('#tender button')].find((b) => b.textContent.startsWith('Zarfı kapat')); b?.click()`); },
  plan: async (p) => {
    const press = (text) => p.js(`const b = [...document.querySelectorAll('#deal button')].find((b) => b.offsetParent && !b.disabled && b.textContent.startsWith('${text}')); b?.click(); return !!b`);
    if (!p.army) { p.army = await press('Hazır ordu kur'); await wait(400); }
    if (!await press('Hazırım')) await press('Eminim');
  },
  picking: async (p) => { await p.click('.pick.mine .card.who[aria-pressed=false]:not([disabled])'); await wait(200); await p.click('.pick.mine .card.what[aria-pressed=false]:not([disabled])'); await wait(200); await p.click('[data-key=enact]'); },
  koy: async (p) => { // ikinci parçayı seçer, paftada uygun bir yer bulana kadar tıklar
    if (!await p.js(`return !!document.querySelector('.st-kart')`)) return;
    await p.key('Digit2', '2');
    for (let i = 0; i < 6; i++) { const x = 240 + Math.random() * 800, y = 110 + Math.random() * 360; for (const type of ['mouseMoved', 'mousePressed', 'mouseReleased']) await p.cmd('Input.dispatchMouseEvent', { type, x, y, button: type === 'mouseMoved' ? 'none' : 'left', clickCount: 1 }); }
  },
  playing: async (p) => {
    const way = await p.js(`if (document.body.dataset.mode !== 'divan') return null; const { desk } = divan, { state: s, table: t, draft } = desk; if (s.phase !== 'emir' || draft.length) return []; const from = t.map.lands[s.me].near[0]; return [t.mid[s.me], t.mid[from]]`);
    if (way) { // Divan: ipucunu okuyunca kalesinden komşusuna ok çeker
      if (way.length && p.tips.length) for (const [type, [x, y]] of [['mouseMoved', way[0]], ['mousePressed', way[0]], ['mouseMoved', way[1]], ['mouseReleased', way[1]]]) await p.cmd('Input.dispatchMouseEvent', { type, x, y, button: type === 'mouseMoved' ? 'none' : 'left', buttons: type === 'mouseReleased' ? 0 : 1, clickCount: 1 });
      return;
    }
    const [code, key] = [['KeyW', 'w'], ['KeyA', 'a'], ['KeyS', 's'], ['KeyD', 'd'], ['Space', ' ']][Math.floor(Math.random() * 5)]; await p.key(code, key, 250);
  },
};

async function play(browser, mode) {
  const errors = [], began = Date.now(), log = [], late = (text) => { if (!errors.includes(text)) errors.push(text); };
  const game = createGame({ roomOptions: { rounds: 2 } }), port = await listen(game.http, 0, '127.0.0.1');
  const clock = () => `${((Date.now() - began) / 1000).toFixed(0)}. sn`;
  const until = async (what, test, ms = 12_000) => { for (const t = Date.now(); Date.now() - t < ms; await wait(60)) { const v = await test(); if (v) return v; } throw new Error(`${what} beklenirken takıldı`); };
  let pages = [], busy = true;
  try {
    // Oda: biri kurar, öbürü linkle gelir, iki bot eklenir, mod lobideki kartından seçilir
    pages = [await browser.page(HOST, errors), await browser.page(GUEST, errors)];
    const [a, b] = pages, url = `http://127.0.0.1:${port}/`;
    await a.go(url);
    await until('Giriş ekranı', () => a.js(`return !!document.getElementById('name')`));
    await a.js(`document.getElementById('name').value = '${HOST}'; [...document.querySelectorAll('button')].find((b) => b.textContent === 'Oda kur').click()`);
    const [code, room] = await until('Oda', () => [...game.rooms][0]);
    await b.go(`${url}?oda=${code}`);
    await until('Davet ekranı', () => b.js(`return !!document.getElementById('name')`));
    await b.js(`document.getElementById('name').value = '${GUEST}'; document.querySelector('#overlay .primary').click()`);
    await until('İkinci oyuncu', () => room.players.length === 2);
    await until('Mahalle', () => a.js(`return document.body.dataset.phase === 'lobby' && document.body.dataset.mode !== ''`));
    await wait(800);
    await a.key('Tab', 'Tab');
    if (mode !== FINALE) {
      await until('Tür', () => a.click(`[data-kind=${MODES[mode].kind}]`));
      await until('Lobi panosu', () => a.click(`[data-key=mod-${mode}]`));
    } else await until('Oyun gecesi', () => a.click('[data-key=gece-3]'));
    for (let n = 3; n <= 4; n++) { await until('Bot ekle', () => a.js(`const b = [...document.querySelectorAll('#overlay button')].find((b) => b.textContent === 'Bot ekle'); b?.click(); return !!b`)); await until('Bot', () => room.players.length === n); }
    if (!LAW) { await until('LAW düğmesi', () => a.click('[data-key=law]')); await until('LAW kapanması', () => b.js(`return document.body.classList.contains('lawless')`)); }
    if (mode === FINALE) lastMatch(room); // gecenin maçları oynanmış sayılır, finale gazetedeki düğmeyle geçilir
    else { await until('Maçı başlat', () => a.click('[data-key=start]')); await until('Dolmuş', () => room.hall.bus); }

    // Gözcü: evreler, ekranların yetişmesi ve kare sayısı
    let phase = '', since = Date.now(), hurried = '', started = false, back = false, laid = false, crowned = null, laws = []; // laws: maçın yasaları, oda lobiye dönünce unutur
    const seen = new Set(), loser = room.players.find((p) => p.name === GUEST);
    const watch = (async () => {
      while (busy) {
        for (const p of pages) {
          const s = await p.js(`const k = kareler; kareler = 0; return { phase: document.body.dataset.phase, tip: document.querySelector('#tip.on')?.textContent, off: document.body.classList.contains('offline'), k }`), now = Date.now(), fps = (s.k * 1000) / (now - (p.at ?? now - 1e6));
          if (p.at && fps < 8) late(`${p.name}: çizim durdu (${room.phase}, saniyede ${fps.toFixed(0)} kare, ${clock()})`);
          if (s.tip && !p.tips.includes(s.tip)) { p.tips.push(s.tip); if (shots) await p.shot(join(shots, `ipucu-${mode}-${String(p.tips.length).padStart(2, '0')}-${p.name}.png`)); }
          if (s.off) late(`${p.name}: bağlantı koptu (${room.phase}, ${clock()})`);
          p.at = now;
          p.lag = s.phase === room.phase ? 0 : p.lag || now;
          if (p.lag && now - p.lag > LAG) late(`${p.name}: ekran geride kaldı, sunucu ${room.phase} evresinde, ekran ${s.phase} (${clock()})`);
        }
        await wait(1000);
      }
    })();
    watch.catch(() => {}); // hatası aşağıda beklenirken görülür

    while (!back) {
      if (Date.now() - began > LIMIT) throw new Error(`${room.phase} evresinde süre doldu`);
      if (errors.length > 5) break;
      if (room.hall.bus?.phase === 'wait') room.hall.bus.left = Math.min(room.hall.bus.left, 1.2);
      const now = `${room.phase}${room.round}`;
      if (now !== phase) {
        if (room.phase !== 'lobby' && !started) { started = true; PLAY[mode].near(room); }
        if (seen.has('final') && room.phase === 'lobby') back = true;
        if (room.phase === 'final') laws = room.history;
        phase = now; since = Date.now(); seen.add(room.phase); log.push(`${room.phase} ${clock()}`);
      }
      for (const p of pages) if (shots && !p.lag && Date.now() - since > 1300 && p.taken !== phase && phase) { p.taken = phase; await p.shot(join(shots, `${mode}-${log.length}-${phase}-${p.name}.png`)); }
      if (room.phase === 'playing' && hurried !== phase && LIVE <= 5000) PLAY[mode].keep?.(room);
      if (room.phase === 'playing' && Date.now() - since > LIVE && (hurried !== phase || mode === 'derbi')) { hurried = phase; const missing = PLAY[mode].done?.(room, loser); if (missing) late(missing); PLAY[mode].end(room, loser); }
      if (room.phase === 'koy' && room.yol.lay.done && room.yol.lay.by === loser.id && Date.now() - since < 14_000) laid = true; // süre dolmadan, kendi eliyle
      if (room.evening?.crown?.winner) crowned = room.evening.crown.winner;
      if (room.phase === 'final' && Date.now() - since > 3000 && !a.lag) await a.click('[data-key=lobby]');
      const read = room.round > 1 || !['buy', 'tender', 'plan'].includes(room.phase) || Date.now() - since > 10_000; // ilk turda önce ipucu okunur
      if (Date.now() - since > 1500) for (const p of pages) if (!p.lag && (read || p.tips.length > (room.phase === 'plan'))) await HANDS[room.phase]?.(p);
      await wait(150);
    }
    const pause = mode === 'yol' ? 'koy' : LAW && mode !== FINALE ? 'picking' : 'final'; // yasasız maçta turlar art arda gelir
    for (const p of ['countdown', 'playing', 'roundEnd', pause, 'final']) if (!seen.has(p)) late(`${p} evresi hiç görülmedi`);
    if (mode === 'yol') { if (!laid) late('Parçayı oyuncu koyamadı'); } else if (mode === FINALE) { if (crowned !== loser.id) late('Taç el değiştirmedi'); } else if (!LAW) { if (laws.length || seen.has('picking') || seen.has('court')) late('LAW kapalıyken yasa çıktı'); } else if (!laws.some((r) => r.owner === loser.id || LIVE > 5000)) late('Yasayı oyuncu yazamadı');
    if (room.gazette === undefined) late('Gazete çıkmadı');
    for (const p of pages) if (!p.tips.length) late(`${p.name} ilk maçında hiç ipucu görmedi`);
    if (process.env.IPUCU) for (const p of pages) log.push(`\n        ${p.name}: ${p.tips.join(' | ')}`);
    await wait(3500); // mahalle yeniden çizilsin
    if (shots) for (const p of pages) await p.shot(join(shots, `${mode}-son-${p.name}.png`));
    busy = false;
    await watch;
  } catch (e) {
    late(e.message);
    if (shots) for (const p of pages) await p.shot(join(shots, `${mode}-hata-${p.name}.png`)).catch(() => {});
  }
  busy = false;
  await Promise.all(pages.map((p) => p.close())); // kapanmayan pencere arkada çizmeyi sürdürür, sonraki modları boğar
  game.close();
  return { mode, errors: [...errors], log, took: (Date.now() - began) / 1000 };
}

// --- sırayla, üçer üçer -----------------------------------------------------------------------------

const modes = [...Object.keys(MODES), FINALE].filter((m) => !wanted.length || wanted.includes(m)), crashed = [];
if (!modes.length) { console.log(`Böyle bir mod yok. Olanlar: ${[...Object.keys(MODES), FINALE].join(', ')}`); process.exit(1); }
if (shots) mkdirSync(shots, { recursive: true });
process.on('uncaughtException', (e) => crashed.push(`Sunucu: ${e.stack.split('\n').slice(0, 3).join(' <- ')}`));
const browser = await openBrowser();
const queue = [...modes], results = [];
await Promise.all(modes.slice(0, LANES).map(async (_, i) => { await wait(i * 700); for (let mode; (mode = queue.shift());) { const r = await play(browser, mode); console.log(`${r.errors.length ? 'HATA ' : 'tamam'} ${MODES[mode].name}, ${r.took.toFixed(0)} sn${r.errors.map((e) => `\n        ${e}`).join('')}${r.errors.length || process.env.IPUCU ? `\n        akış: ${r.log.join(', ')}` : ''}`); results.push(r); } }));
await browser.close();
for (const e of crashed) console.log(`HATA  ${e}`);
const bad = results.filter((r) => r.errors.length).length + crashed.length;
console.log(bad ? '\nDeneme geçmedi, pushlama.' : `\n${modes.length} mod baştan sona oynandı, hata yok.`);
process.exit(bad ? 1 : 0);
