import test from 'node:test';
import assert from 'node:assert/strict';
import { WebSocket } from 'ws';
import { createServer, request } from 'node:http';
import { createGame, listen } from '../server/index.js';
import { Room, cleanText } from '../server/room.js';
import { URL_PATTERN, waitUntil } from '../server/tunnel.js';
import { decode } from '../public/wire.js';

const FAST = { countdown: 20, parade: 0, countdownWithRule: 20, roundEnd: 20, pick: 5000, pickBlank: 5000, botPick: 20, botBribe: 20 };

async function withGame(options, fn) {
  const game = createGame({ roomOptions: { town: false, ...options } }); // dolmuşu beklemeden başlasın
  await new Promise((r) => game.http.listen(0, '127.0.0.1', r));
  const port = game.http.address().port;
  try { await fn({ game, port, client: (first) => client(port, first) }); } finally { game.close(); }
}

async function client(port, first) {
  const ws = new WebSocket(`ws://127.0.0.1:${port}`);
  const c = { ws, msgs: [], room: null, me: null, send: (m) => ws.send(JSON.stringify(m)) };
  const waiters = new Set();
  ws.on('message', (d, binary) => {
    const m = binary ? decode(d) : JSON.parse(d);
    if (m.t === 'room') c.room = m;
    if (m.t === 'joined') c.me = m;
    c.msgs.push(m);
    for (const w of waiters) w();
  });
  c.until = (check, label = 'beklenen durum') => new Promise((resolve, reject) => {
    const timer = setTimeout(() => { waiters.delete(tryIt); reject(new Error(`zaman aşımı: ${label}`)); }, 8000);
    const tryIt = () => { const v = check(c); if (v) { clearTimeout(timer); waiters.delete(tryIt); resolve(v); } };
    waiters.add(tryIt);
    tryIt();
  });
  await new Promise((r) => ws.on('open', r));
  c.send(first);
  return c;
}

test('oda kurma, katılma, aynı ad, yanlış kod ve dolu oda', () => withGame({}, async ({ client: c }) => {
  const a = await c({ t: 'create', name: 'Ayşe' });
  await a.until((x) => x.room);
  const b = await c({ t: 'join', name: 'Ayşe', code: a.me.code.toLowerCase() });
  await b.until((x) => x.room);
  assert.deepEqual(b.room.players.map((p) => p.name), ['Ayşe', 'Ayşe 2']);
  assert.notEqual(b.room.players[0].color, b.room.players[1].color);

  const lost = await c({ t: 'join', name: 'X', code: 'QQQQ' });
  assert.match((await lost.until((x) => x.msgs.find((m) => m.t === 'error'))).text, /açık bir oda yok/);

  b.send({ t: 'bot', add: true }); // sahip değil, sayılmaz
  for (let i = 0; i < 6; i++) a.send({ t: 'bot', add: true });
  await a.until((x) => x.room.players.length === 8);
  const more = [];
  for (let i = 0; i < 6; i++) { more.push(await c({ t: 'join', name: `Kişi ${i}`, code: a.me.code })); await more[i].until((x) => x.room); } // her birine bir bot yer açar
  await a.until((x) => x.room.players.length === 8 && !x.room.players.some((p) => p.bot));
  const extra = await c({ t: 'join', name: 'Fazla', code: a.me.code });
  assert.match((await extra.until((x) => x.msgs.find((m) => m.t === 'error'))).text, /dolu/);

  b.send({ t: 'leave' });
  await a.until((x) => x.room.players.length === 7, 'çıkan oyuncu hemen silinir');
  for (const x of [a, ...more]) x.send({ t: 'leave' });
  const late = await c({ t: 'join', name: 'Geç', code: a.me.code });
  await late.until((x) => x.msgs.find((m) => m.t === 'error'), 'insansız oda kapanır');
}));

test('ilk düşen kuralı seçer, kural yürürlüğe girer, sayfa yenileyen geri döner', () => withGame({ timing: FAST, rng: () => 0.5 }, async ({ game, client: c }) => {
  const a = await c({ t: 'create', name: 'Ayşe' });
  await a.until((x) => x.room);
  const b = await c({ t: 'join', name: 'Barış', code: a.me.code });
  await b.until((x) => x.room);
  b.send({ t: 'start' });
  a.send({ t: 'start' });
  await a.until((x) => x.room.phase === 'playing');
  await a.until((x) => x.msgs.some((m) => m.t === 's'));

  const room = game.rooms.get(a.me.code);
  room.arena.byId.get(b.me.id).x = 9999;
  await a.until((x) => x.room.phase === 'picking');
  assert.equal(a.room.pick.by, b.me.id);
  assert.equal(a.room.players[0].score, 3);

  const { who, what } = a.room.pick;
  a.send({ t: 'sel', who: who[0] }); // sırası olmayan seçemez
  b.send({ t: 'sel', who: who[1] });
  await a.until((x) => x.room.pick?.sel.who === who[1], 'seçim herkese görünür');
  b.send({ t: 'enact' }); // eksik seçim, geçersiz
  b.send({ t: 'sel', what: what[0] });
  b.send({ t: 'enact' });
  await a.until((x) => x.room.round === 2);
  assert.equal(a.room.rules.length, 1);
  assert.equal(a.room.rules[0].ownerName, 'Barış');

  b.ws.close();
  await a.until((x) => x.room.players[1].on === false);
  const again = await c({ t: 'join', code: a.me.code, token: b.me.token, name: 'Barış' });
  await again.until((x) => x.room);
  assert.equal(again.me.id, b.me.id);
  assert.equal(again.room.players.length, 2);
}));

test('botlarla 10 turluk maç Anayasa ekranına ulaşır, 7 yasa sınırı korunur', () => {
  const states = [];
  const room = new Room('TEST', { rng: Math.random });
  const host = room.addPlayer('Ayşe', { send: (d) => { if (typeof d !== 'string') return; const m = JSON.parse(d); if (m.t === 'room') states.push(m); } });
  for (let i = 0; i < 4; i++) room.addBot();
  // zamanı beklemeden akışı elle ilerlet
  room.setPhase = function (phase, ms, next) { this.phase = phase; this.next = next ?? null; };
  room.runLoop = function () {
    let falls = 0;
    while (!this.arena.over) this.arena.step();
    for (const f of this.arena.falls.slice(falls)) this.scoreFall(f);
    this.endRound();
  };
  room.start(host);
  let guard = 0;
  while (room.phase !== 'final' && guard++ < 200) { const n = room.next; room.next = null; n(); }
  assert.equal(room.phase, 'final');
  assert.equal(room.round, 10);
  assert.equal(room.history.length, 9);
  assert.equal(room.rules.length, 7);
  assert.equal(states.at(-1).history.filter((r) => r.dropped).length, 2);
  assert.ok(room.players.reduce((s, p) => s + p.wins, 0) === 10);
  room.close();
});

test('boş kart yazılır ve iki ihbar ceza getirir', () => {
  const toasts = [];
  const room = new Room('TEST', { timing: FAST });
  const [a, b, c] = ['Ayşe', 'Barış', 'Can'].map((n) => room.addPlayer(n, { send: () => {} }));
  a.send = (d) => { if (typeof d !== 'string') return; const m = JSON.parse(d); if (m.t === 'toast') toasts.push(m); };
  room.round = 1;
  c.score = 2;
  room.phase = 'picking';
  room.pick = { by: a.id, ...room.deal(), blank: true, full: false, sel: {} };
  room.enact(b, 'hile');
  assert.equal(room.rules.length, 0);
  room.enact(a, '  Kimse "abi"\n diyemez  ');
  assert.equal(room.rules[0].text, 'Kimse "abi" diyemez');
  room.report(a, c.id);
  room.report(a, c.id);
  assert.equal(c.score, 2, 'tek kişi iki kez sayılmaz');
  room.report(b, c.id);
  assert.equal(c.score, 1);
  assert.equal(toasts.at(-1).kind, 'guilty');
  room.close();
});

test('sadece public klasörü sunulur', () => withGame({}, async ({ port }) => {
  const get = async (p) => (await fetch(`http://127.0.0.1:${port}${p}`)).status;
  assert.equal(await get('/'), 200);
  assert.equal(await get('/shared.js'), 200);
  assert.equal(await get('/../package.json'), 404);
  assert.equal(await get('/%2e%2e/server/index.js'), 404);
}));

test('oda seçilen modda kurulur, davet linki kimin neye çağırdığını söyler', () => withGame({ timing: FAST }, async ({ port, client: c }) => {
  const a = await c({ t: 'create', name: 'Deniz', mode: 'ferman' });
  await a.until((x) => x.room?.mode === 'ferman');
  a.send({ t: 'bot', add: true });
  await a.until((x) => x.room.players.length === 2);
  const ask = (code) => fetch(`http://127.0.0.1:${port}/oda/${code}`), info = async () => (await ask(a.me.code.toLowerCase())).json();
  const card = await info();
  assert.equal(card.host, 'Deniz');
  assert.equal(card.mode, 'ferman');
  assert.equal(card.live, false);
  assert.deepEqual(card.players.map((p) => p.bot), [false, true]);
  assert.equal((await ask('YOK1')).status, 404);
  a.send({ t: 'start' });
  await a.until((x) => x.room.phase !== 'lobby');
  assert.equal((await info()).live, true);

  const b = await c({ t: 'create', name: 'Can', mode: 'uydurma' });
  await b.until((x) => x.room?.mode === 'klasik', 'bilinmeyen mod yok sayılır');
}));

test('bozuk mesajlar sunucuyu düşürmez', () => withGame({}, async ({ client: c }) => {
  const a = await c({ t: 'create', name: 'Ayşe' });
  await a.until((x) => x.room);
  for (const m of ['{', 'null', '[]', '5', '{"t":"in","x":"a"}', '{"t":"sel"}', '{"t":"enact","text":{}}', '{"t":"report"}', '{"t":"ghost","x":1,"y":1}', '{"t":"dash"}', '{"t":"__proto__"}']) a.ws.send(m);
  a.send({ t: 'ping', c: 7 });
  await a.until((x) => x.msgs.find((m) => m.t === 'pong' && m.c === 7));
}));

test('davet linki ancak iki kez üst üste cevap verince hazır sayılır', async () => {
  const answers = [false, true, 'hata', true, true];
  let asked = 0;
  const check = async () => { const a = answers[asked++]; if (a === 'hata') throw new Error('ağ'); return a; };
  assert.equal(await waitUntil(check, { every: 1 }), true);
  assert.equal(asked, 5);
  assert.equal(await waitUntil(async () => false, { every: 1, limit: 20 }), false);
});

test('davet linki açılması beklenmeden odaya gider, açılınca uyarısı kalkar', () => withGame({}, async ({ game, client }) => {
  game.setLink(null, true);
  const a = await client({ t: 'create', name: 'Ayşe' });
  await a.until((c) => c.room?.linkPending && c.room.link === null, 'link hazırlanıyor');
  game.setLink('https://mavi-kedi-3.trycloudflare.com', true);
  await a.until((c) => c.room.link && c.room.linkPending, 'link geldi, daha açılmıyor');
  game.setLink('https://mavi-kedi-3.trycloudflare.com');
  await a.until((c) => c.room.link && !c.room.linkPending, 'link açıldı');
}));

test('kapı doluysa oyun çökmez, sıradaki kapıda açılır', async () => {
  const other = createServer();
  await new Promise((r) => other.listen(0, '127.0.0.1', r));
  const busy = other.address().port;
  const game = createGame();
  try {
    const port = await listen(game.http, busy, '127.0.0.1');
    assert.ok(port > busy);
    assert.equal((await fetch(`http://127.0.0.1:${port}/`)).status, 200);
  } finally { game.close(); other.close(); }
});

test('yardımcılar', () => {
  assert.equal(cleanText('  a\u0000\n b\u202e ', 10), 'a b');
  assert.equal(cleanText('ğüşiöçİıĞÜŞ', 5), 'ğüşiö');
  assert.equal('INF | https://api.trycloudflare.com x https://mavi-kedi-3.trycloudflare.com |'.match(URL_PATTERN)[0], 'https://mavi-kedi-3.trycloudflare.com');
});

test('bir rengi yalnızca bir oyuncu alabilir, bot rengini bırakır', () => {
  const got = [];
  const room = new Room('TEST');
  const a = room.addPlayer('Ayşe', { send: () => {} });
  const b = room.addPlayer('Barış', { send: (d) => got.push(JSON.parse(d)), color: 9 });
  assert.equal(b.color, 9, 'geçen seferki renk hatırlanır');
  room.handle(b, { t: 'color', color: a.color });
  assert.equal(b.color, 9);
  assert.match(got.find((m) => m.t === 'toast').text, /Ayşe aldı/);

  const bot = room.addBot(), want = bot.color, mine = a.color;
  room.handle(a, { t: 'color', color: want });
  assert.deepEqual([a.color, bot.color], [want, mine]);
  for (const bad of [-1, 99, 1.5, '3', null, {}]) room.handle(a, { t: 'color', color: bad });
  assert.equal(a.color, want);

  const c = room.addPlayer('Can', { send: () => {}, color: want });
  assert.notEqual(c.color, want, 'dolu renk istenirse boş bir renk verilir');
  for (let i = 0; i < 4; i++) room.addBot();
  assert.equal(new Set(room.players.map((p) => p.color)).size, 8);
  room.phase = 'playing';
  room.handle(a, { t: 'color', color: 11 });
  assert.equal(a.color, want, 'maç sırasında değişmez');
  room.close();
});

test('çözülemeyen adres sunucuyu düşürmez', async () => {
  const game = createGame(), port = await listen(game.http, 0, '127.0.0.1');
  const raw = (path) => new Promise((ok, no) => { const r = request({ host: '127.0.0.1', port, path }, (res) => { res.resume(); ok(res.statusCode); }); r.on('error', no); r.end(); });
  try { for (const path of ['//', '///x:abc', '/\\']) assert.equal(await raw(path), 400, path); assert.equal(await raw('/'), 200); } finally { game.close(); }
});
