import test from 'node:test';
import assert from 'node:assert/strict';
import { WebSocket } from 'ws';
import { createGame, listen } from '../server/index.js';
import { Hall } from '../server/hall.js';
import { Room } from '../server/room.js';
import { decode, receipts, withEvents } from '../public/wire.js';
import { encodeTown } from '../public/town/frames.js';
import { Mirror } from '../public/town/mirror.js';
import { ARM, CANS, DOORS, FLOOR, PITCH, TEA, TIPS, below, roomAt } from '../public/town/plan.js';
import { BOARDING, SEALS, SIP } from '../public/town/rules.js';

// Tekrarlanabilir rastgelelik
const dice = (seed) => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
const folk = (n, bot = false) => Array.from({ length: n }, (_, i) => ({ id: i + 1, name: `P${i + 1}`, color: i, team: i % 2, bot }));
const run = (hall, seconds, each = () => {}) => { const all = []; for (let i = 0; i < seconds * 60; i++) { hall.events.length = 0; hall.step(); all.push(...hall.events); each(hall); } return all; };
const kinds = (events) => events.map((e) => e[0]);
const put = (hall, id, x, y) => Object.assign(hall.byId.get(id), { x, y, vx: 0, vy: 0 });

test('dolmuş 15 saniye bekler, kapısına gelen biner, gelmeyeni içeri çeker', () => {
  const hall = new Hall({ players: folk(4), rng: dice(5) });
  put(hall, 3, 3300, 1500); // bostanda oyalanan
  put(hall, 4, 1200, 3200); // mahzende kalan
  assert.ok(below(3200));
  hall.launch('klasik');
  hall.launch('pvp');
  assert.equal(hall.bus.mode, 'klasik', 'yoldayken ikinci dolmuş çağrılmaz');
  const come = run(hall, 60, (h) => { if (h.bus?.phase === 'wait' && h.byId.get(1).alive) { const [x, y] = h.doorway(); put(h, 1, x, y); } if (h.events.some((e) => e[0] === 'launched')) h.done ??= h.t; });
  const seq = kinds(come).filter((k) => ['launch', 'open', 'suck', 'leave', 'launched'].includes(k));
  assert.deepEqual([...new Set(seq)], ['open', 'suck', 'leave', 'launched']);
  assert.ok(hall.players.every((p) => p.aboard), 'herkes dolmuşta');
  assert.ok(hall.done > BOARDING && hall.done < BOARDING + 14, `${hall.done} saniyede kalktı`);
  assert.equal(come.filter((e) => e[0] === 'board').length, 4);

  hall.reopen();
  assert.ok(hall.bus === null && hall.players.every((p) => p.alive && !p.aboard && !p.fly && p.tool === null));
});

test('herkes binince dolmuş süreyi beklemez', () => {
  const hall = new Hall({ players: folk(2), rng: dice(8) });
  hall.launch('ferman');
  run(hall, 14, (h) => { if (h.bus?.phase === 'wait') for (const p of h.players) if (p.alive) { const [x, y] = h.doorway(); put(h, p.id, x + p.id * 3, y); } });
  assert.ok(hall.bus.done, 'on dört saniye dolmadan yola çıktı');
});

test('çay içilir, kazan renk verir, dolu ve kopuk oyuncunun rengi alınmaz', () => {
  const hall = new Hall({ rng: dice(3) });
  hall.meet(folk(3), [7]);
  put(hall, 1, TEA.x, TEA.y);
  assert.ok(kinds(run(hall, 0.6)).includes('tea'));
  assert.ok(kinds(run(hall, SIP + 0.2)).includes('drank'));
  const dip = (id, can) => { put(hall, id, 2000, 960); run(hall, 0.1); put(hall, id, CANS[can].x, CANS[can].y); return kinds(run(hall, 0.5)); };
  assert.ok(dip(2, 9).includes('color'));
  assert.equal(hall.byId.get(2).color, 9);
  assert.ok(dip(3, 9).includes('deny'), 'başkasının rengi');
  assert.ok(dip(3, 7).includes('deny'), 'bağlantısı kopanın rengi');
  assert.equal(hall.byId.get(3).color, 2);
});

test('şarkıyı istek kutusunun başındaki ister, çalgı handan çıkmaz', () => {
  const hall = new Hall({ players: folk(2), rng: dice(4) });
  assert.equal(hall.request(1, 'fici'), null, 'uzaktan istenmez');
  put(hall, 1, TIPS.x, TIPS.y + 40);
  assert.equal(hall.offer(hall.byId.get(1)).kind, 'tips');
  assert.equal(hall.request(1, 'yok'), null);
  assert.equal(hall.request(1, 'fici'), true);
  assert.equal(hall.request(1, 'koz'), false, 'art arda istenmez');
  assert.ok(kinds(run(hall, 8)).includes('song'));
  assert.deepEqual([hall.song.id, hall.news().song.by], ['fici', 'P1']);
  hall.byId.get(2).tool = 0;
  put(hall, 2, 1900, 960);
  run(hall, 0.1);
  assert.equal(hall.byId.get(2).tool, null);
});

test('halay kurulur, bilek güreşini art arda basan alır', () => {
  const hall = new Hall({ players: folk(4), rng: dice(6) });
  const mid = [FLOOR.x + FLOOR.w / 2, FLOOR.y + FLOOR.h / 2];
  put(hall, 1, ...mid); put(hall, 2, mid[0] + 60, mid[1]);
  assert.equal(hall.act(1), 'link'); assert.equal(hall.act(2), 'link');
  assert.deepEqual(hall.chain, [1, 2]);
  hall.pressDash(2);
  assert.deepEqual(hall.chain, [1], 'atılan halaydan çıkar');
  for (const [n, id] of [[0, 3], [1, 4]]) { put(hall, id, ARM.seats[n].x, ARM.seats[n].y); assert.equal(hall.act(id), 'arm'); }
  let i = 0;
  const seen = run(hall, 12, (h) => { if (h.arm.phase === 'go' && i++ % 8 === 0) h.pressDash(3); });
  assert.deepEqual(seen.find((e) => e[0] === 'armwin'), ['armwin', 3, 4]);
  assert.ok(hall.players.every((p) => p.seat === null), 'güreş bitince kalkarlar');
});

test('beş mühür bulununca yenileri saklanır; botlar mühür toplamaz', () => {
  const hall = new Hall({ players: [...folk(1), { id: 9, name: 'Bot', color: 5, bot: true }], rng: dice(12) });
  assert.equal(hall.seals.length, SEALS);
  assert.ok(hall.seals.some((s) => below(s.y)), 'biri mutlaka mahzende');
  hall.seek({ ...hall.byId.get(9), ...hall.seals[0] });
  assert.equal(hall.found.length, 0);
  for (const s of [...hall.seals]) { put(hall, 1, s.x, s.y); hall.seek(hall.byId.get(1)); }
  assert.equal(hall.news().seals.filter((s) => s.by !== null).length, SEALS);
  assert.ok(kinds(run(hall, 42)).includes('hidden'));
  assert.ok(hall.seals.every((s) => s.by === null));
});

test('ayrılıp dönen kaldığı yerde belirir', () => {
  const hall = new Hall({ rng: dice(2) }), list = folk(2);
  hall.meet(list);
  put(hall, 2, 3300, 1500);
  hall.meet(list.slice(0, 1));
  assert.equal(hall.players.length, 1);
  hall.meet(list);
  assert.deepEqual([hall.byId.get(2).x, hall.byId.get(2).y], [3300, 1500]);
});

test('sekiz bot uzun süre gezer: kimse duvara gömülmez, sayılar bozulmaz', () => {
  const hall = new Hall({ players: folk(8, true), rng: dice(77) }), rooms = new Set();
  run(hall, 150, (h) => { for (const p of h.players) { assert.ok(Number.isFinite(p.x + p.y + p.vx + p.vy)); if (h.tick % 60 === 0) rooms.add(roomAt(p.x, p.y)?.id ?? 'dışarı'); } });
  assert.ok(rooms.size > 1, 'binalara da girerler');
});

test('mahalle karesi ikili biçime çevrilip geri okunur', () => {
  const hall = new Hall({ players: [...folk(5, true), ...folk(8).slice(5)], rng: dice(9) });
  hall.launch('pvp');
  let bytes = 0, frames = 0, fly = 0;
  run(hall, 34, (h) => {
    if (h.tick % 2) return;
    const s = { ...h.snapshot(), tour: 7 }, body = withEvents(encodeTown(s), s.e), back = decode(body);
    bytes += body.length; frames++;
    assert.ok(back.town && back.n === s.n && back.tour === 7);
    assert.deepEqual(back.e, JSON.parse(JSON.stringify(s.e)));
    assert.deepEqual(back.chain, s.chain);
    assert.equal(back.bus?.phase, h.bus?.phase);
    assert.deepEqual(back.p.map((p) => p.id), h.players.map((p) => p.id));
    h.players.forEach((p, i) => {
      const q = back.p[i];
      assert.ok(q.alive === p.alive && q.aboard === p.aboard && q.tool === p.tool && q.seat === p.seat);
      if (p.alive && !p.fly) assert.ok(Math.hypot(q.x - p.x, q.y - p.y) < 1.5, `${q.x},${q.y} ${p.x},${p.y}`);
      if (q.fly) fly++;
    });
  });
  assert.ok(fly > 0, 'dolmuşa uçanlar da taşınır');
  assert.ok(bytes / frames < 260, `kare başına ${Math.round(bytes / frames)} bayt`);
});

test('ekrandaki hareket gecikme oynasa da akıcı kalır, geçitten geçen kayarak gitmez', () => {
  const hall = new Hall({ players: folk(2), rng: dice(21) }), mirror = new Mirror(), people = folk(2), rng = dice(33);
  put(hall, 1, 1300, 1080); put(hall, 2, 2900, 1080); // yol boştur
  hall.setInput(1, 1, 0);
  const wire = [], seen = [], flown = [];
  for (let ms = 0, k = 0; ms < 6000; ms += 1000 / 60, k++) {
    hall.events.length = 0;
    hall.step();
    if (k === 200) { put(hall, 2, DOORS[1].x, DOORS[1].y); }
    if (k % 2 === 0) { const s = { ...hall.snapshot(), tour: 1 }; wire.push([ms + 60 + rng() * 40, decode(withEvents(encodeTown(s), s.e))]); }
    for (let i = 0; i < wire.length; i++) if (wire[i][0] <= ms) { mirror.push(wire[i][1], ms); wire.splice(i--, 1); }
    mirror.show(ms, 1 / 60, people, 'klasik');
    const a = mirror.byId.get(1), b = mirror.byId.get(2);
    if (ms > 1200 && ms < 3200) seen.push([a.x, a.y, a.vx, a.vy]);
    if (b) flown.push([b.x, b.y]);
  }
  const steps = seen.slice(1).map((v, i) => Math.hypot(v[0] - seen[i][0], v[1] - seen[i][1])), top = 330 / 60;
  assert.ok(Math.max(...steps) < top * 1.9, `en büyük adım ${Math.max(...steps).toFixed(1)}`);
  assert.ok(steps.filter((v) => v < top * 0.4).length < steps.length * 0.06, 'duraksamaz');
  const hops = flown.slice(1).map((v, i) => Math.hypot(v[0] - flown[i][0], v[1] - flown[i][1])).filter((d) => d > 40);
  assert.ok(hops.length >= 1 && hops.length <= 2, `${hops.length} sıçrama`);
  assert.deepEqual([mirror.goals, mirror.players[0].name], [[0, 0], 'P1']);
});

// --- oda ve sunucu ------------------------------------------------------------------------

test('odada başlat dolmuşu çağırır; yoldayken ayar değişmez, varınca maç başlar', () => {
  const room = new Room('TEST', { town: true, rng: dice(40) }), got = [];
  try {
    const a = room.addPlayer('Ayşe', { send: (d) => { if (typeof d === 'string') got.push(JSON.parse(d)); } }), b = room.addPlayer('Barış', { send() {} });
    assert.deepEqual(room.hall.players.map((p) => p.name), ['Ayşe', 'Barış']);
    room.handle(b, { t: 'start' });
    assert.equal(room.hall.bus, null, 'yalnızca oda sahibi başlatır');
    room.handle(a, { t: 'start' });
    assert.equal(room.phase, 'lobby');
    assert.ok(got.at(-1).leaving);
    for (const m of [{ t: 'mode', mode: 'pvp' }, { t: 'bot', add: true }, { t: 'evening', goal: 3 }]) room.handle(a, m);
    assert.deepEqual([room.mode, room.players.length, room.evening], ['klasik', 2, null]);
    room.handle(a, { t: 'in', x: 1, y: 0 });
    assert.equal(room.hall.byId.get(a.id).ix, 1);
    // Zamanı hızlandırır: odanın döngüsü yerine burada adımlanır
    clearInterval(room.loop);
    for (let i = 0; i < 60 * 60 && room.phase === 'lobby'; i++) { room.hall.events.length = 0; room.hall.step(); room.stream(room.hall.snapshot()); }
    assert.equal(room.phase, 'countdown');
    assert.equal(room.arena.byId.size, 2);
    room.backToLobby();
    assert.ok(!room.state(a).leaving && room.hall.players.every((p) => p.alive));
  } finally { room.close(); }
});

test('yolda tek kişi kalırsa maç başlamaz, kazandaki renk odaya geçer', () => {
  const room = new Room('TEST', { town: true, rng: dice(41) }), got = [];
  try {
    const a = room.addPlayer('Ayşe', { send: (d) => { if (typeof d === 'string') got.push(JSON.parse(d)); } }), b = room.addPlayer('Barış', { send() {} });
    clearInterval(room.loop);
    const go = (n, stop = () => false) => { for (let i = 0; i < n && !stop(); i++) { room.hall.events.length = 0; room.hall.step(); room.stream(room.hall.snapshot()); } };
    put(room.hall, a.id, CANS[10].x, CANS[10].y);
    go(30);
    assert.equal(a.color, 10);
    assert.equal(got.at(-1).players[0].color, 10);
    put(room.hall, a.id, 1900, 960);
    room.handle(a, { t: 'start' });
    room.leave ? room.leave(b) : room.disconnect(b);
    go(60 * 60, () => got.some((m) => m.notice));
    clearInterval(room.loop);
    assert.equal(room.phase, 'lobby');
    assert.equal(room.hall.bus, null);
    assert.match(got.find((m) => m.notice).notice, /dolmuş geri döndü/);
  } finally { room.close(); }
});

test('gerçek bağlantıyla: mahalleye girilir, yürünür, sonradan gelen haritayı öğrenir', async () => {
  const game = createGame(), port = await listen(game.http, 0, '127.0.0.1'), open = [];
  const join = async (first) => {
    const ws = new WebSocket(`ws://127.0.0.1:${port}`), c = { ws, room: null, me: null, last: null, news: null, send: (m) => ws.send(JSON.stringify(m)) };
    const acks = receipts((k, w) => c.send({ t: 'a', k, w }));
    open.push(ws);
    ws.on('message', (d, binary) => { const m = binary ? decode(d) : JSON.parse(d); if (binary) { c.last = m; acks.got(m); } else if (m.t === 'room') c.room = m; else if (m.t === 'joined') c.me = m; else if (m.t === 'town') c.news = m; });
    await new Promise((r) => ws.on('open', r));
    c.send(first);
    return c;
  };
  const until = async (check, what) => { const end = Date.now() + 8000; for (;;) { const v = check(); if (v) return v; assert.ok(Date.now() < end, `zaman aşımı: ${what}`); await new Promise((r) => setTimeout(r, 10)); } };
  try {
    const a = await join({ t: 'create', name: 'Ayşe' });
    await until(() => a.last?.town && a.news, 'ilk kare');
    const b = await join({ t: 'join', name: 'Barış', code: a.me.code });
    const where = () => a.last.p.find((p) => p.id === b.me.id);
    await until(() => b.me && where() && b.news?.seals.length === SEALS, 'katılma');
    Object.assign([...game.rooms.values()][0].hall.byId.get(b.me.id), { x: 1900, y: 930 }); // doğduğu yer rastgele, önünde bank olabilir; açıklığa alınır
    await until(() => Math.abs(where().y - 930) < 20, 'açıklık');
    b.send({ t: 'in', x: 0, y: 1, s: 1 });
    await until(() => where().y > 990, 'yürüme');
    b.ws.close();
    await until(() => !where(), 'ayrılan görünmez');
  } finally { for (const ws of open) ws.close(); game.close(); }
});
