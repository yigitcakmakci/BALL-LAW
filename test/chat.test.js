import test from 'node:test';
import assert from 'node:assert/strict';
import { WebSocket } from 'ws';
import { Room } from '../server/room.js';
import { createGame, listen } from '../server/index.js';
import { LENGTH, WORDS, isMotto } from '../public/filozof/soz.js';

function seat(room, name) {
  const got = [];
  return { got, p: room.addPlayer(name, { send: (d) => { if (typeof d === 'string') { const m = JSON.parse(d); if (m.t.startsWith('chat')) got.push(m); } } }) };
}

test('mesaj odadaki herkese temizlenip gider, boş mesaj gitmez', () => {
  const room = new Room('TEST'), a = seat(room, 'Ayşe'), b = seat(room, 'Barış');
  room.handle(a.p, { t: 'say', text: '  <b>selam</b>\n\u0007  millet ' });
  for (const text of ['   ', '', null, undefined]) room.handle(a.p, { t: 'say', text });
  assert.deepEqual(b.got, [{ t: 'chat', id: a.p.id, name: 'Ayşe', color: a.p.color, text: '<b>selam</b> millet' }]);
  assert.deepEqual(a.got, b.got);
  room.handle(b.p, { t: 'say', text: 'ç'.repeat(500) });
  assert.equal(a.got.at(-1).text.length, 160);
  room.close();
});

test('art arda yazan bekletilir, uyarıyı yalnızca kendisi görür', () => {
  const room = new Room('TEST'), a = seat(room, 'Ayşe'), b = seat(room, 'Barış');
  for (let i = 0; i < 20; i++) room.handle(a.p, { t: 'say', text: `${i}` });
  assert.equal(b.got.length, 6);
  assert.ok(a.got.at(-1).note && !b.got.some((m) => m.note));
  room.handle(b.p, { t: 'say', text: 'ben yazabilirim' });
  assert.equal(a.got.at(-1).text, 'ben yazabilirim');
  a.p.said = a.p.said.map((t) => t - 7000);
  room.handle(a.p, { t: 'say', text: 'yine geldim' });
  assert.equal(b.got.at(-1).text, 'yine geldim');
  room.close();
});

test('sonradan gelen son mesajları görür, tünelden gelen bu bilgisayarda sayılmaz', async () => {
  const game = createGame(), port = await listen(game.http, 0, '127.0.0.1'), open = [];
  const join = async (msg, headers = {}) => {
    const ws = new WebSocket(`ws://127.0.0.1:${port}`, { headers }), all = [];
    open.push(ws);
    ws.on('message', (d, bin) => { if (!bin) all.push(JSON.parse(d)); });
    await new Promise((ok) => ws.on('open', ok));
    ws.send(JSON.stringify(msg));
    const wait = async (t) => { for (let i = 0; i < 100; i++) { const m = all.find((q) => q.t === t); if (m) return m; await new Promise((r) => setTimeout(r, 20)); } throw new Error(`${t} gelmedi`); };
    return { ws, all, wait, me: await wait('joined') };
  };
  const a = await join({ t: 'create', name: 'Ayşe' });
  a.ws.send(JSON.stringify({ t: 'say', text: 'kimse var mı' }));
  await a.wait('chat');
  const b = await join({ t: 'join', code: a.me.code, name: 'Barış' }, { host: 'bir-sey.trycloudflare.com', 'cf-ray': '8f' });
  assert.deepEqual((await b.wait('chats')).list.map((m) => m.text), ['kimse var mı']);
  assert.ok(b.all.findIndex((m) => m.t === 'joined') < b.all.findIndex((m) => m.t === 'chats'));
  const c = await join({ t: 'join', code: a.me.code, name: 'Can' }, { host: 'baska.example.com' });
  const near = [a, b, c].map((s) => game.rooms.get(a.me.code).find(s.me.id).near);
  assert.deepEqual(near, [true, false, false]);
  assert.ok(!JSON.stringify(b.all).includes('"near"'), 'kimin hangi bilgisayarda olduğu yollanmaz');
  for (const ws of open) ws.terminate();
  game.close();
});

test('filozof yalnızca kendi sözüyle çıkar, kelimeleri kayıttaki sırayla boyanır', async () => {
  const motto = WORDS.map(([w]) => w).join(' ');
  for (const text of [motto, `${motto}!`, motto.toLocaleUpperCase('tr'), motto.replaceAll(' ', '  ')]) assert.ok(isMotto(text), text);
  for (const text of ['', '31', '31le başlayan', `bence ${motto}`, motto.slice(0, -1)]) assert.ok(!isMotto(text), text);
  assert.ok(motto.length < 160, 'sohbete sığar');
  let t = 0;
  for (const [w, from, to, beats] of WORDS) { assert.ok(from >= t && to > from && beats > 0, w); t = to; }
  assert.ok(t < LENGTH);
  const game = createGame(), port = await listen(game.http, 0, '127.0.0.1'), r = await fetch(`http://127.0.0.1:${port}/filozof/ses.mp3`);
  assert.equal(r.headers.get('content-type'), 'audio/mpeg');
  assert.ok((await r.arrayBuffer()).byteLength > 50000);
  game.close();
});
