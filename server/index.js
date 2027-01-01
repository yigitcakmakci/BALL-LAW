// Web sunucusu + WebSocket. Çalıştırma: npm start  (arkadaşlarla: npm run davet)
import { createServer } from 'node:http';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { extname, join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawn } from 'node:child_process';
import { WebSocketServer } from 'ws';
import { Accounts } from './accounts.js';
import { createDesk, sessionOf } from './desk.js';
import { Direct } from './direct.js';
import { Ledger } from './ledger.js';
import { Customs } from './orf.js';
import { Pacer } from './pace.js';
import { pack } from './pack.js';
import { Room, cleanText } from './room.js';
import { openTunnel } from './tunnel.js';
import { createVoices } from './nara.js';
import { withEvents } from '../public/wire.js';

const PUBLIC = fileURLToPath(new URL('../public/', import.meta.url));
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.woff2': 'font/woff2', '.svg': 'image/svg+xml', '.txt': 'text/plain; charset=utf-8', '.mp3': 'audio/mpeg',
};
const CODE_LETTERS = 'ABCDEFGHJKLMNPRSTUVYZ'; // karışan harfler yok
const MAX_ROOMS = 50;

// Sunulacak dosyalar baştan listelenir; listede olmayan hiçbir yol açılmaz.
function listFiles(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? listFiles(join(dir, e.name)) : [join(dir, e.name)]);
}

// Davet linkini açanın, odaya girmeden önce gördükleri
const invitation = (room) => room && {
  mode: room.mode, scope: room.lucky ? room.scope : 'tek', law: room.law, live: room.phase !== 'lobby' && room.phase !== 'final', host: room.host()?.name ?? null, evening: room.evening && !room.evening.closed ? room.evening.goal : 0,
  players: room.players.filter((p) => p.connected).map((p) => ({ color: p.color, bot: p.bot })),
};

// Sunucunun çalıştığı bilgisayardaki tarayıcı mı? Tünelden gelenin adresi ve başlıkları farklıdır.
const isNear = ({ socket, headers }) => /^(::ffff:)?127\.|^::1$/.test(socket.remoteAddress ?? '') && /^(localhost|127\.0\.0\.1)(:\d+)?$/.test(headers.host ?? '') && !headers['cf-ray'] && !headers['x-forwarded-for'];

// accounts: verilmezse hesaplar yalnızca bellekte durur
export function createGame({ roomOptions = {}, accounts = new Accounts(), ledger = null, customs = new Customs() } = {}) {
  // Dosyalar baştan belleğe alınır: oyun açıkken klasörde yapılan değişiklik oynayanları etkilemez.
  const files = new Map(listFiles(PUBLIC).map((f) => ['/' + relative(PUBLIC, f).split(sep).join('/'), { ext: extname(f), body: readFileSync(f) }]));
  const packed = pack(files);
  const rooms = new Map();
  const desk = createDesk(accounts, (a) => { for (const r of rooms.values()) if (!r.running && r.players.some((p) => p.account === a)) r.sync(); });
  const voices = createVoices(rooms);
  let link = { url: null, pending: false }; // url varken pending: link alındı, dışarıdan daha açılmıyor

  const http = createServer((req, res) => {
    if (!URL.canParse(req.url, 'http://x')) return void res.writeHead(400, { 'content-type': 'text/plain; charset=utf-8' }).end('Bulunamadı'); // "//" gibi çözülemeyen adres sunucuyu düşürmesin
    const path = new URL(req.url, 'http://x').pathname;
    if (path.startsWith('/hesap/')) return void desk(req, res, path.slice(7));
    if (path.startsWith('/nara/')) return void voices(req, res, path.slice(6));
    const card = path.startsWith('/oda/') && invitation(rooms.get(path.slice(5).toUpperCase()));
    if (card) {
      res.writeHead(200, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' }).end(JSON.stringify(card));
      return;
    }
    const { file, fixed } = packed.find(path === '/' ? '/index.html' : path);
    if (!file || (req.method !== 'GET' && req.method !== 'HEAD')) {
      res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' }).end('Bulunamadı');
      return;
    }
    const [body, coding] = packed.body(file, String(req.headers['accept-encoding'] ?? ''));
    res.writeHead(200, {
      'content-type': TYPES[file.ext] ?? 'application/octet-stream',
      'cache-control': fixed ? 'max-age=31536000, immutable' : file.ext === '.woff2' ? 'max-age=604800' : 'no-cache',
      vary: 'accept-encoding', ...(coding && { 'content-encoding': coding }),
      'x-content-type-options': 'nosniff',
      'referrer-policy': 'no-referrer',
    });
    res.end(req.method === 'HEAD' ? undefined : body);
  });

  const wss = new WebSocketServer({ server: http, maxPayload: 16384 });
  // ws, sunucunun hatalarını kendi üzerinden de yayar; dinleyen olmazsa süreç çöker.
  // Dolu kapı gibi hataları listen() zaten ele alıyor.
  wss.on('error', () => {});

  function newRoom() {
    if (rooms.size >= MAX_ROOMS) return null;
    let code;
    do code = Array.from({ length: 4 }, () => CODE_LETTERS[Math.floor(Math.random() * CODE_LETTERS.length)]).join('');
    while (rooms.has(code));
    const room = new Room(code, { town: true, ...roomOptions, accounts, ledger, customs, getLink: () => link, onEmpty: () => rooms.delete(code) });
    rooms.set(code, room);
    return room;
  }

  wss.on('connection', (ws, req) => {
    let room = null, player = null, budget = 120, moved = 0;
    const refill = setInterval(() => { budget = 120; }, 1000);
    ws.alive = true;
    ws.on('pong', () => { ws.alive = true; });
    ws.on('error', () => {});

    const pace = new Pacer();
    const viaTunnel = (data) => { if (ws.readyState === ws.OPEN) ws.send(data); };
    // Yol değiştiğini hep tünelden bildiririz: tarayıcı bunu görene kadar öbür yoldan geleni bekletir,
    // böylece oda bilgisi sırasını kaybetmez. Ardından herkese güncel durum gider.
    const switched = (dogrudan) => { viaTunnel(JSON.stringify({ t: 'yol', dogrudan })); pace.reset(); };
    const direct = new Direct({
      signal: (m) => viaTunnel(JSON.stringify({ t: 'rtc', ...m })),
      message: (raw) => receive(raw),
      open: () => { switched(true); setImmediate(() => { room?.sync(); if (player) room.match?.show?.(player); }); },
      close: () => { switched(false); room?.sync(); if (player) room.match?.show?.(player); },
    });
    const send = (data) => { if (direct.ready) direct.send(data); else viaTunnel(data); };
    const frame = (body, events, first) => {
      if (!direct.ready) viaTunnel(withEvents(body, events));
      else if (first || events.length) direct.send(withEvents(body, events)); // kaybolmaması gerekenler
      else direct.fast(body);
    };
    const path = () => (direct.ready ? 'dogrudan' : req.headers['cf-ray'] ? 'tunel' : 'yerel');
    const near = isNear(req), session = sessionOf(req), link = { send, frame, pace, path, near };
    const fail = (text, more) => send(JSON.stringify({ t: 'error', text, ...more }));

    ws.on('message', (raw) => receive(raw));
    function receive(raw) {
      if (--budget < 0) return;
      let m;
      try { m = JSON.parse(raw); } catch { return; }
      if (!m || typeof m !== 'object') return;
      if (m.t === 'a') return pace.ack(m.k, m.w);
      if (m.t === 'ping') return send(JSON.stringify({ t: 'pong', c: m.c }));
      if (player && m.t === 'leave') {
        const gone = player;
        player = null;
        return room.remove(gone);
      }
      if (m.t === 'rtc') { if (player) direct.receive(m); return; }
      // Yol değişirken eski yön bilgisi yenisinden sonra gelebilir
      if (m.t === 'in' && Number.isInteger(m.s)) { if (m.s <= moved) return; moved = m.s; }
      if (player) return room.handle(player, m);

      if (m.t !== 'create' && m.t !== 'join') return;
      const account = accounts.bySession(session), name = account?.name ?? cleanText(m.name ?? '', 14);
      // Hesabı olan adı başkası kullanamaz
      const unfit = () => (!name ? ['Önce adını yaz.'] : !account && accounts.find(name) ? [`${accounts.find(name).name} adı bir hesaba ait. Seninse şifreni yaz, değilse başka bir ad seç.`, { taken: true }] : null);
      if (m.t === 'create') {
        if (unfit()) return fail(...unfit());
        room = newRoom();
        if (!room) return fail('Sunucu dolu, biraz sonra tekrar dene.');
      } else {
        room = rooms.get(String(m.code ?? '').toUpperCase());
        const home = () => { room = null; send(JSON.stringify({ t: 'home' })); };
        if (!room) return m.back ? home() : fail('Bu kodla açık bir oda yok.');
        const mine = (m.token && room.players.find((p) => p.token === m.token)) || (account && room.players.find((p) => p.account === account)) || null;
        // back: sekmesi kapanan oyuncunun yeni sayfası soruyor. Yeri duruyor ve boşsa oturur, yoksa davet ekranında kalır
        if (m.back && (!mine || mine.connected)) return home();
        if (!mine && unfit()) { room = null; return fail(...unfit()); }
        // Başka tarayıcıdan aynı adla gelen de kopmuş olan yerine döner
        const old = mine ?? room.players.find((p) => !p.bot && !p.connected && !p.account && p.name === name);
        if (old) {
          old.takeover?.();
          if (account) room.bind(old, account);
          player = room.reconnect(old.token, link);
        }
      }
      if (!player) {
        player = room.addPlayer(name, { ...link, account, color: Number.isInteger(m.color) ? m.color : null });
        if (!player) { room = null; return fail('Oda dolu (en fazla 8 kişi).'); }
      }
      if (m.t === 'create' && m.mode) room.setUp({ t: 'mode', mode: m.mode });
      if (m.t === 'create' && m.scope) room.setUp({ t: 'scope', scope: m.scope });
      const me = player;
      me.takeover = () => { player = null; ws.close(4001, 'baska sekme'); };
      send(JSON.stringify({ t: 'joined', id: me.id, token: me.token, code: room.code }));
      room.recall(me);
      room.sync();
      room.match?.show?.(me); // Divan'ın masası yalnızca değişince yollanır
    }

    ws.on('close', () => {
      direct.end();
      clearInterval(refill);
      if (player) room.disconnect(player);
      player = null;
    });
  });

  // Kopmuş ama kapanmamış bağlantıları temizle
  const heartbeat = setInterval(() => {
    for (const ws of wss.clients) {
      if (!ws.alive) { ws.terminate(); continue; }
      ws.alive = false;
      ws.ping();
    }
  }, 10_000);

  return {
    http, rooms, accounts,
    setLink(url, pending = false) { link = { url, pending }; for (const r of rooms.values()) r.sync(); },
    close() {
      clearInterval(heartbeat);
      for (const r of [...rooms.values()]) r.close();
      for (const ws of wss.clients) ws.terminate();
      wss.close();
      http.close();
      accounts.close(); // odalar kapanırken masadaki fişler sahibine döndü
    },
  };
}

export function listen(http, port, host, tries = 10) {
  return new Promise((resolve, reject) => {
    http.once('error', (e) => {
      if (e.code === 'EADDRINUSE' && tries > 0 && !process.env.PORT) resolve(listen(http, port + 1, host, tries - 1));
      else reject(e);
    });
    http.listen(port, host, () => resolve(http.address().port));
  });
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const data = process.env.VERI ?? fileURLToPath(new URL('../veri/', import.meta.url)); // hesaplar ve maç kaydı burada durur
  const log = (text) => console.log(`\n  ${text}`), game = createGame({ accounts: new Accounts(data, { log }), ledger: new Ledger(data, { log }), customs: new Customs(data, { log }) });
  // Pencere kapatılınca da son hâl yazılsın
  process.on('exit', () => game.close());
  for (const sign of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(sign, () => process.exit(0));
  // Bu bilgisayara özel ek (varsa); depoda durmaz
  const extra = new URL('../yerel/ek.js', import.meta.url);
  if (existsSync(extra)) await import(extra.href).catch((e) => console.log(`\n  Yerel ek yüklenemedi: ${e.message}`));
  // Varsayılan olarak yalnızca bu bilgisayardan erişilir; dışarıya tünel açar.
  // Bir barındırma sitesinde HOST=0.0.0.0 verilmeli.
  const port = await listen(game.http, Number(process.env.PORT) || 3131, process.env.HOST ?? '127.0.0.1');
  const local = `http://localhost:${port}`;
  console.log(`\n  BALL-LAW çalışıyor\n  Senin için:  ${local}`);

  if (process.argv.includes('--davet')) {
    game.setLink(null, true);
    console.log('  Arkadaşların için link hazırlanıyor...');
    openTunnel(port, {
      onFetch() { console.log('  Davet için küçük bir program iniyor (55 MB, yalnızca ilk açılışta)...'); },
      onUrl(url) {
        game.setLink(url, true);
        console.log(`\n  Arkadaşlarına at:  ${url}\n  Link bir iki dakika içinde açılır. Bu pencere açık kaldığı sürece çalışır, kapatmak için Ctrl+C.`);
      },
      onReady(url) {
        game.setLink(url);
        console.log('\n  Link açıldı, arkadaşların girebilir.\n');
      },
      onFail(text) {
        game.setLink(null);
        console.log(`\n  ${text}\n`);
      },
    });
  }
  if (process.argv.includes('--ac') && process.platform === 'win32') {
    spawn('cmd', ['/c', 'start', '', local], { stdio: 'ignore', windowsHide: true });
  }
}
