import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { WebSocket } from 'ws';
import { createGame, listen } from '../server/index.js';
import { Hall } from '../server/hall.js';
import { Room } from '../server/room.js';
import { decode, receipts, withEvents } from '../public/wire.js';
import { encodeTown } from '../public/town/frames.js';
import { Mirror } from '../public/town/mirror.js';
import { ARM, CANS, DOORS, FLOOR, FOUNTAIN, HAN, LAMPS, PITCH, STANDS, TEA, TIPS, TREES, below, near, roomAt, settle, standAt } from '../public/town/plan.js';
import { BOARDING, LATE, MINUTES, SEALS, SIP, SURE } from '../public/town/rules.js';
import { MODES } from '../public/modes.js';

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
  assert.ok(hall.done < BOARDING + 14, `${hall.done} saniyede kalktı`);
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

// --- oyun gecesinde sıradaki oyun meydanda seçilir -------------------------------------------

test('halkalar havuza eşit uzaklıkta, önleri açık, hiçbir şeyle çakışmaz; her oyunun süresi yazılı', () => {
  const gap = STANDS.map((q) => Math.hypot(q.x - FOUNTAIN.x, q.y - FOUNTAIN.y));
  assert.ok(Math.max(...gap) - Math.min(...gap) < 4, `uzaklıklar ${gap.map(Math.round)}`);
  for (const q of STANDS) for (let a = 0; a < 6.28; a += 0.2) for (const d of [0, 60, q.r - 8]) {
    const b = { x: q.x + Math.cos(a) * d, y: q.y + Math.sin(a) * d, vx: 0, vy: 0 }, { x, y } = b;
    settle(b, 20);
    assert.ok(Math.hypot(b.x - x, b.y - y) < 1, `${q.x}, ${q.y} halkasında engel var`);
    assert.equal(standAt(x, y), STANDS.indexOf(q));
  }
  for (const { x, y } of [...TREES, ...LAMPS]) assert.equal(standAt(x, y), -1);
  for (const q of STANDS) for (const o of STANDS) assert.ok(q === o || Math.hypot(q.x - o.x, q.y - o.y) > q.r + o.r + 40, 'aralarında itişecek yer var');
  assert.deepEqual(Object.keys(MINUTES).sort(), Object.keys(MODES).sort());
});

// Geceden bir maç oynanmış oda. step: odanın döngüsü yerine burada adımlanır
function field(people = 3, { bots = 0, seed = 50 } = {}) {
  const room = new Room('GECE', { town: true, rng: dice(seed) }), got = new Map();
  const join = (name) => { const inbox = [], p = room.addPlayer(name, { send: (d) => { if (typeof d === 'string') inbox.push(JSON.parse(d)); } }); got.set(p.id, inbox); return p; };
  const crew = ['Ayşe', 'Barış', 'Can', 'Derya', 'Ece'].slice(0, people).map(join);
  for (let i = 0; i < bots; i++) room.addBot();
  room.handle(crew[0], { t: 'evening', goal: 5 });
  const again = (mode = room.mode) => { room.evening.matches.push({ mode, winner: 'Ayşe', score: '1' }); room.mode = mode; room.backToLobby(); clearInterval(room.loop); };
  again('klasik');
  const step = (seconds, stop = () => false) => { for (let i = 0; i < seconds * 60 && !stop(); i++) { room.hall.events.length = 0; room.hall.step(); room.stream(room.hall.snapshot()); } };
  const at = (p, n, dx = 0) => put(room.hall, p.id, STANDS[n].x + dx, STANDS[n].y), voted = () => !room.evening.waiting;
  return { room, crew, join, got, step, again, at, voted, stands: () => room.evening.stands.map((s) => s.mode) };
}

test('meydandaki oylama: torbadan üç yeni oyun ve rövanş; süre bitince kalabalık halka kazanır, dolmuş kendiliğinden gelir', () => {
  const { room, crew: [a, b, c], step, at, voted, stands, got } = field();
  try {
    assert.equal(room.evening.stands.length, 4);
    assert.equal(new Set(stands()).size, 4);
    assert.equal(room.evening.stands.find((s) => s.again).mode, 'klasik');
    const far = room.hall.players.map((p) => Math.hypot(p.x - FOUNTAIN.x, p.y - FOUNTAIN.y));
    assert.ok(Math.max(...far) - Math.min(...far) < 1, 'herkes havuzun çevresinden başlar');
    at(a, 1); at(b, 1, 60); at(c, 3);
    step(20);
    assert.ok(!voted(), 'süre bitmeden sonuç çıkmaz');
    put(room.hall, a.id, 1900, 960); // halkadan çıkanın oyu sayılmaz
    at(c, 3);
    step(1);
    at(a, 1);
    const won = stands()[1];
    step(6, voted);
    assert.ok(voted());
    assert.deepEqual([room.mode, room.evening.poll.won, room.evening.poll.count[won]], [won, 1, 2]);
    assert.equal(room.hall.bus?.mode, won, 'oda sahibi beklenmez');
    const s = got.get(a.id).filter((m) => m.t === 'room').at(-1);
    assert.ok(s.coming && !s.leaving);
    step(60, () => room.phase !== 'lobby');
    assert.notEqual(room.phase, 'lobby', 'maç başladı');
    clearInterval(room.loop);
  } finally { room.close(); }
});

test('dolmuş kalkana kadar harita ve takım değişir, kalkınca kapanır', () => {
  const { room, crew: [a, b, c], step, voted, got } = field();
  try {
    for (const s of room.evening.stands) s.mode = 'pvp';
    step(30, voted);
    const sides = room.players.map((p) => p.team), last = room.chooser(), [other] = [b, c].filter((p) => p !== last), maps = Object.keys(MODES.pvp.maps);
    room.handle(other, { t: 'map', map: maps[2] });
    assert.notEqual(room.map, maps[2], 'sonuncu ya da oda sahibi olmayan seçemez');
    room.handle(last, { t: 'map', map: maps[1] });
    assert.equal(room.map, maps[1]);
    room.handle(a, { t: 'map', map: maps[2] });
    assert.equal(room.map, maps[2], 'oda sahibi de seçebilir');
    room.handle(a, { t: 'team', id: b.id });
    assert.notDeepEqual(room.players.map((p) => p.team), sides);
    step(30, () => room.hall.bus.phase === 'suck');
    step(0.05);
    assert.ok(got.get(a.id).filter((m) => m.t === 'room').at(-1).leaving, 'açık paneller kapanır');
    room.handle(a, { t: 'map', map: maps[0] });
    assert.equal(room.map, maps[2]);
  } finally { room.close(); }
});

test('eşitlikte gecenin sonuncusunun halkası kazanır, o önde olanlarda değilse kura; botun oyu yoktur', () => {
  for (const seed of [51, 52, 53, 54]) {
    const { room, crew: [a, b, c, d], step, at, voted } = field(4, { bots: 3, seed });
    try {
      const last = room.chooser(), rest = [a, b, c, d].filter((p) => p !== last), hold = (f) => { while (!voted()) { f(); step(0.05, voted); } };
      hold(() => { at(rest[0], 0); at(rest[1], 0, 60); at(last, 2); at(rest[2], 2, 60); room.hall.players.filter((p) => p.bot).forEach((p, i) => at(p, 3, i * 50 - 50)); });
      assert.deepEqual([room.evening.poll.won, room.evening.poll.last, room.evening.poll.drawn], [2, last.id, false]);
      assert.equal(Object.values(room.evening.poll.count).reduce((x, y) => x + y), 4);
    } finally { room.close(); }
  }
  const { room, crew: [a, b, c, d], step, at, voted } = field(4);
  try {
    const last = room.chooser(), [x, y, z] = [a, b, c, d].filter((p) => p !== last);
    while (!voted()) { at(x, 0); at(y, 1); put(room.hall, z.id, 1900, 960); put(room.hall, last.id, 1900, 500); step(0.05, voted); }
    assert.ok(room.evening.poll.drawn && room.evening.poll.won < 2, 'kura yalnızca önde olanlar arasında');
  } finally { room.close(); }
});

test('herkes aynı halkada durursa erken biter; biri çıkarsa sayaç baştan', () => {
  const { room, crew, step, at, voted } = field(3);
  try {
    crew.forEach((p, i) => at(p, 0, i * 60 - 60));
    step(SURE - 1);
    at(crew[2], 1);
    step(1.5);
    assert.ok(!voted());
    at(crew[2], 0, 60);
    step(SURE - 0.5);
    assert.ok(!voted());
    step(1, voted);
    assert.equal(room.evening.poll.won, 0);
    assert.ok(room.hall.t < 12);
  } finally { room.close(); }
});

test('aday gösterme: gecede bir kez, en boş tabelanın yerine, son saniyelerde değil', () => {
  const { room, crew: [a, b, c], step, at, voted, stands, again, got } = field();
  try {
    const free = Object.keys(MODES).filter((id) => !stands().includes(id)), toasts = (p) => got.get(p.id).filter((m) => m.t === 'toast').map((m) => m.text), hold = () => { at(a, 0); at(b, 1); at(c, 2); };
    hold();
    room.handle(a, { t: 'mode', mode: stands()[0] });
    assert.match(toasts(a).at(-1), /zaten meydanda/);
    const before = stands();
    room.handle(a, { t: 'mode', mode: free[0] });
    assert.deepEqual(stands(), [...before.slice(0, 3), free[0]]);
    assert.equal(toasts(b).at(-1), `Aday: ${MODES[free[0]].name} (Ayşe)`);
    room.handle(a, { t: 'mode', mode: free[1] });
    assert.match(toasts(a).at(-1), /bir kez/);
    assert.ok(!stands().includes(free[1]));
    hold(); step(0.2);
    while (room.hall.poll.left > LATE - 0.5) { hold(); step(0.1); }
    room.handle(b, { t: 'mode', mode: free[1] });
    assert.match(toasts(b).at(-1), /Son 5 saniyede/);
    assert.ok(!room.state(b).evening.rows.find((r) => r.id === b.id).named, 'geç kalanın hakkı yanmaz');
    step(10, voted);
    again();
    room.handle(a, { t: 'mode', mode: Object.keys(MODES).find((id) => !stands().includes(id)) });
    assert.match(toasts(a).at(-1), /bir kez/, 'sonraki oylamada da hakkı yok');
  } finally { room.close(); }
});

test('torba gecede oynanmamışları, onların da tabelaya çıkmamışlarını öne alır', () => {
  const { room, stands, again } = field();
  try {
    const fresh = () => stands().filter((_, i) => !room.evening.stands[i].again), seen = new Set(['klasik', ...fresh()]);
    for (const mode of ['pvp', 'golf', 'yol']) { again(mode); for (const id of fresh()) { assert.ok(!seen.has(id) || seen.size > 14, `${id} yeniden çıktı`); seen.add(id); } assert.ok(stands().includes(mode)); }
    for (const id of Object.keys(MODES).slice(0, -1)) room.evening.matches.push({ mode: id, winner: 'Ayşe', score: '1' });
    again('pvp');
    assert.ok(stands().includes(Object.keys(MODES).at(-1)), 'oynanmamış tek oyun kesin çıkar');
  } finally { room.close(); }
});

test('oylamada binalar kapalı; sonradan gelen ve kopan doğru sayılır', () => {
  const { room, crew: [a, b, c], join, step, at, voted } = field();
  try {
    const { hall } = room;
    put(hall, a.id, HAN.x + HAN.w + 60, 790);
    hall.setInput(a.id, -1, 0);
    step(2);
    assert.equal(roomAt(hall.byId.get(a.id).x, hall.byId.get(a.id).y) ?? null, null, 'hana girilmez');
    hall.setInput(a.id, 0, 0);
    const e = join('Ece');
    clearInterval(room.loop);
    assert.ok(hall.byId.get(e.id) && standAt(hall.byId.get(e.id).x, hall.byId.get(e.id).y) === -1);
    at(c, 1);
    room.disconnect(c);
    clearInterval(room.loop);
    assert.ok(!hall.byId.get(c.id));
    while (!voted()) { at(a, 2); at(b, 0); at(e, 2, 60); step(0.05, voted); }
    assert.deepEqual([room.evening.poll.won, Object.values(room.evening.poll.count).reduce((x, y) => x + y)], [2, 3]);
    assert.ok(hall.poll === null);
  } finally { room.close(); }
});

test('iki kişiyken eski panel oylaması sürer, dolmuşu oda sahibi çağırır', () => {
  const { room, crew: [a, b] } = field(2);
  try {
    assert.ok(room.evening.waiting && !room.evening.stands && !room.hall.poll);
    for (const p of [a, b]) room.handle(p, { t: 'mode', mode: 'golf' });
    assert.ok(room.evening.waiting, 'fikir değiştirmeye süre kalır');
    room.closePoll();
    assert.deepEqual([room.mode, room.hall.bus], ['golf', null]);
  } finally { room.close(); }
});

test('gecede üç kişiyken gazete süre dolunca kendiliğinden kapanır, meydan açılır; iki kişiyken oda sahibini bekler', async () => {
  for (const [people, goal, next] of [[3, 3, 'lobby'], [2, 3, 'final'], [3, 1, 'over']]) {
    const room = new Room('GECE', { town: true, timing: { paper: 40 } }), crew = ['Ayşe', 'Barış', 'Can'].slice(0, people).map((name) => room.addPlayer(name, { send() {} }));
    try {
      room.handle(crew[0], { t: 'evening', goal: 3 });
      if (goal === 1) for (const mode of ['golf', 'yol']) room.evening.matches.push({ mode, winner: 'Ayşe', score: '1' });
      room.begin();
      for (const p of room.players) Object.assign(p, { played: 1, score: p.id });
      room.finish();
      assert.deepEqual([room.phase, room.state(crew[1]).left !== null], ['final', people > 2]);
      await new Promise((r) => setTimeout(r, 90));
      if (next === 'over') assert.ok(room.evening.crown, 'son maçtan sonra finale geçilir'); else assert.deepEqual([room.phase, !!room.hall.poll], [next, next === 'lobby']);
    } finally { room.close(); }
  }
});

test('meydanda oda sahibi kopar, herkes gider, geri dönen kaldığı halkada bulur kendini', () => {
  const { room, crew: [a, b, c], step, at, voted } = field();
  try {
    at(b, 1);
    room.disconnect(b); room.disconnect(a);
    clearInterval(room.loop);
    assert.equal(room.host(), c);
    room.reconnect(b.token, { send() {} });
    clearInterval(room.loop);
    const q = room.hall.byId.get(b.id);
    assert.equal(standAt(q.x, q.y), 1);
    room.disconnect(b);
    clearInterval(room.loop);
    while (!voted()) { at(c, 3); step(0.05, voted); }
    assert.deepEqual([room.mode, room.hall.bus, room.evening.poll.won], [room.evening.stands[3].mode, null, 3], 'tek kişi kalınca dolmuş gelmez');
    assert.ok(room.open && !room.evening.waiting);
  } finally { room.close(); }
});

test('bot, halkasında kımıldamadan durana omuz atmaz ve son saniyelerde yerinden oynamaz', () => {
  const { room, crew, step } = field(3, { bots: 5, seed: 91 });
  try {
    const { hall } = room, bots = hall.players.filter((p) => p.bot), dashed = [], press = hall.pressDash;
    hall.pressDash = function (id) { dashed.push(id); return press.call(this, id); };
    crew.forEach((p, i) => put(hall, p.id, 1900 + i * 70, 200)); // uzakta, kımıldamıyorlar
    bots.slice(1).forEach((p) => hall.remove(p.id));
    for (let i = 0; i < 180; i++) { put(hall, crew[0].id, bots[0].x + 60, bots[0].y); step(0.1); }
    assert.equal(dashed.length, 0);
    while (hall.poll.left > LATE - 0.5) step(0.1);
    crew.forEach((p, i) => put(hall, p.id, 1900 + i * 70, 200));
    step(0.5);
    const { x, y } = bots[0];
    step(3);
    assert.ok(Math.hypot(bots[0].x - x, bots[0].y - y) < 6);
  } finally { room.close(); }
});

test('telefonda mahallenin çubuğu her oyundan sonra görünür: az önceki oyunun kılığı onu kapatamaz', () => {
  const css = readFileSync(new URL('../public/town.css', import.meta.url), 'utf8');
  assert.match(css, /\.stroll #hud #touch \{ display: flex;/); // golf, hisar, divan, çamaşır ve kaçak kat maçta çubuğu gizler
});

test('botlar halkalara yürür, binalara girmez', () => {
  const { room, step } = field(3, { bots: 5, seed: 77 });
  try {
    const on = new Set(), bots = room.hall.players.filter((p) => p.bot);
    for (let i = 0; i < 20; i++) { step(1); for (const p of bots) { if (standAt(p.x, p.y) >= 0) on.add(p.id); assert.equal(roomAt(p.x, p.y) ?? null, null); } }
    assert.equal(on.size, 5);
    assert.equal(room.hall.stood().size, 0);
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
