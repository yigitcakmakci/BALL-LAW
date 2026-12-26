import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { WebSocket } from 'ws';
import { createGame } from '../server/index.js';
import { Direct, cleanupDirect } from '../server/direct.js';
import { directLink } from '../public/direct.js';
import { decode, frameId } from '../public/wire.js';

// Tarayıcının WebRTC'si yerine aynı arayüzü veren kütüphane
const rtc = await import('node-datachannel/polyfill').catch(() => null);
if (rtc) globalThis.RTCPeerConnection = rtc.RTCPeerConnection;
const skip = !rtc && 'node-datachannel kurulu değil';
after(cleanupDirect);

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function until(check, label, ms = 8000) {
  for (const end = Date.now() + ms; Date.now() < end; await sleep(15)) { const v = check(); if (v) return v; }
  throw new Error(`zaman aşımı: ${label}`);
}

// Tünel (WebSocket) + istenirse doğrudan bağlantı kuran oyuncu
async function player(port, first, { mute = false } = {}) {
  const ws = new WebSocket(`ws://127.0.0.1:${port}`);
  const c = { ws, room: null, me: null, frames: { ws: 0, rtc: 0 }, rooms: { ws: 0, rtc: 0 }, events: [], paths: [], link: null };
  const take = (via) => (data) => {
    if (typeof data !== 'string') {
      const f = decode(data);
      c.frames[via]++;
      c.events.push(...f.e);
      if (!mute) c.send({ t: 'a', k: frameId(f), w: 0 });
      return;
    }
    const m = JSON.parse(data);
    if (m.t === 'joined') c.me = m;
    if (m.t === 'room') { c.room = m; c.rooms[via]++; }
    if (m.t === 'rtc') c.link?.receive(m);
    if (m.t === 'yol') { c.paths.push(m.dogrudan); c.link?.path(m.dogrudan); }
  };
  c.tunnel = (m) => ws.send(JSON.stringify(m));
  c.send = (m) => { if (!c.link?.send(JSON.stringify(m))) c.tunnel(m); };
  c.direct = () => { c.link = directLink({ signal: (s) => c.tunnel({ t: 'rtc', ...s }), message: take('rtc') }); c.link.start(); };
  ws.on('message', (d, binary) => take('ws')(binary ? d : String(d)));
  await new Promise((r) => ws.on('open', r));
  c.tunnel(first);
  await until(() => c.room && c.me, 'odaya giriş');
  return c;
}

async function withGame(fn) {
  const game = createGame({ roomOptions: { town: false, timing: { countdown: 200, parade: 0 } } });
  await new Promise((r) => game.http.listen(0, '127.0.0.1', r));
  const all = [];
  const join = async (...a) => { const p = await player(game.http.address().port, ...a); all.push(p); return p; };
  try { await fn(game, join); } finally { for (const p of all) { p.link?.close(); p.ws.close(); } game.close(); }
}

test('oyun doğrudan yola geçer, yol kapanınca tünelden sürer', { skip }, () => withGame(async (game, join) => {
  const a = await join({ t: 'create', name: 'Ayşe' });
  const b = await join({ t: 'join', name: 'Barış', code: a.me.code });
  assert.deepEqual(a.room.players.map((p) => p.path), ['yerel', 'yerel']);
  b.direct();
  await until(() => a.room.players[1].path === 'dogrudan', 'doğrudan yol');
  await until(() => b.rooms.rtc > 0, 'oda bilgisi yeni yoldan');
  const room = game.rooms.get(a.me.code);
  for (let i = 0; i < 3; i++) room.addBot();
  const before = b.frames.ws;
  a.send({ t: 'start' });
  await until(() => b.frames.rtc > 60, 'kareler yeni yoldan');
  assert.equal(b.frames.ws, before, 'aynı kare iki yoldan gitmez');
  assert.ok(room.players[1].pace.ping < 60, `ping ${room.players[1].pace.ping}`);

  // Girdiler de bu yoldan gider; geç kalan eski yön yenisini ezmez
  b.send({ t: 'in', x: 1, y: 0, s: 5 });
  await until(() => room.arena.byId.get(b.me.id).ix === 1, 'yön');
  b.tunnel({ t: 'in', x: -1, y: 0, s: 4 });
  await sleep(80);
  assert.equal(room.arena.byId.get(b.me.id).ix, 1);
  await until(() => b.events.length > 0, 'olaylar');

  b.link.close();
  await until(() => b.paths.at(-1) === false, 'tünele dönüş');
  const at = b.frames.ws;
  await until(() => b.frames.ws > at + 30, 'kareler tünelden');
  assert.equal(a.room.players[1].path, 'yerel');
  assert.equal(a.room.players[1].on, true, 'oyuncu oyundan düşmez');
}));

test('sessizce ölen doğrudan yol fark edilir', { skip }, () => withGame(async (game, join) => {
  const a = await join({ t: 'create', name: 'Ayşe' });
  a.direct();
  await until(() => a.paths.at(-1) === true, 'doğrudan yol');
  a.link.receive = a.link.path = () => {};
  // Nabza cevap vermeyi kes: karşıya hiçbir şey ulaşmıyormuş gibi
  const { prototype } = rtc.RTCDataChannel ?? {};
  const real = prototype?.send;
  assert.ok(real);
  prototype.send = () => {};
  try { await until(() => a.paths.at(-1) === false, 'sessizlik fark edilsin', 4000); } finally { prototype.send = real; }
}));

test('bozuk bağlantı bilgisi sunucuyu etkilemez', { skip }, async () => {
  const sent = [];
  const d = new Direct({ signal: (m) => sent.push(m), message() {}, open() {}, close() {} });
  for (const m of [{}, { type: 'offer' }, { type: 'offer', sdp: 'saçma' }, { cand: 'x' }, { cand: 'x', mid: '0' }, { son: true }, { type: 'answer', sdp: 'x' }]) await d.receive(m);
  assert.equal(d.ready, false);
  d.end();
  await d.receive({ type: 'offer', sdp: 'v=0' });
  assert.equal(d.pc, null);
});

test('bağlantı kurulamazsa oyun hiç etkilenmez', () => withGame(async (game, join) => {
  const a = await join({ t: 'create', name: 'Ayşe' });
  const real = globalThis.RTCPeerConnection;
  delete globalThis.RTCPeerConnection; // desteklemeyen tarayıcı
  try { a.direct(); } finally { if (real) globalThis.RTCPeerConnection = real; }
  game.rooms.get(a.me.code).addBot();
  a.send({ t: 'start' });
  await until(() => a.frames.ws > 30, 'kareler');
}));
