import test from 'node:test';
import assert from 'node:assert/strict';

globalThis.matchMedia = () => ({ matches: false });
const { CHAMP, FALLEN, PAIRS, ROBOT, SOLO, verses } = await import('../public/panayir/mani.js');
const { Carry } = await import('../public/panayir/carry.js');
const { Room } = await import('../server/room.js');
const { laneOf } = await import('../public/scenery.js');
const { SHAPES, margin } = await import('../public/shapes.js');

const folk = (n, bots = 0) => Array.from({ length: n }, (_, i) => ({ id: i + 1, bot: i >= n - bots }));

test('cazgır herkesi bir kez çağırır, her dizede bir ad vardır', () => {
  for (let n = 1; n <= 8; n++) for (let bots = 0; bots < n; bots++) for (let k = 0; k < 20; k++) {
    const list = verses(folk(n, bots), k % 2 ? { champ: 1, fallen: 2 } : {});
    assert.deepEqual(list.flatMap((v) => v.ids).sort(), folk(n).map((p) => p.id), `${n} kişi`);
    assert.ok(list.filter((v) => ROBOT.includes(v.lines)).length <= 1);
    assert.ok(list.slice(0, -1).every((v) => v.ids.length === 2), 'eşi olmayan en sondadır');
  }
  for (const [a, b] of [...PAIRS, ...CHAMP, ...FALLEN, ...ROBOT]) assert.ok(a.startsWith('{a} ') && /^\{b\},? /.test(b) && Math.max(a.length, b.length) < 36, a);
  for (const [a, b] of SOLO) assert.ok(a.startsWith('{a} ') && !b.includes('{'), a);
});

test('geçen maçın kazananı ve en çok düşeni kendi beytiyle anılır', () => {
  const list = verses(folk(4), { champ: 3, fallen: 1 });
  assert.equal(list.find((v) => CHAMP.includes(v.lines)).ids[0], 3);
  const down = list.find((v) => FALLEN.includes(v.lines)); // kazananın eşi olduysa ayrıca anılmaz
  assert.ok(down ? down.ids[0] === 1 : list.find((v) => CHAMP.includes(v.lines)).ids[1] === 1);
});

// Bağlı oyuncular; her birinin gördüğü son oda
function open(names, options) {
  const room = new Room('ŞENLİK', options), people = names.map((name) => { const view = {}; const p = room.addPlayer(name, { send: (d) => { const m = typeof d === 'string' ? JSON.parse(d) : null; if (m?.t === 'room') view.room = m; } }); return { p, view, say: (m) => room.handle(p, m) }; });
  return { room, people };
}
const spans = (room) => { const list = [], step = room.setPhase; room.setPhase = function (phase, ms, next) { list.push([phase, ms]); step.call(this, phase, ms, next); }; return list; };

test('ilk turda sayımdan önce tanıtım vardır, herkes geçerse kısalır', () => {
  const { room, people: [a, b] } = open(['Ayşe', 'Barış']), list = spans(room), { countdown, ride, parade } = room.timing;
  room.addBot();
  a.say({ t: 'start' });
  const intro = a.view.room.parade;
  assert.ok(intro.total > 2000 && intro.total <= parade);
  assert.deepEqual(list.at(-1), ['countdown', countdown + intro.total + ride]);
  assert.deepEqual(intro.verses.flatMap((v) => v.ids).sort(), room.players.map((p) => p.id).sort());
  a.say({ t: 'pass', of: 'parade' });
  assert.deepEqual(a.view.room.parade.passed, [], 'yoldayken tanıtım geçilmez');
  a.say({ t: 'pass', of: 'ride' });
  assert.equal(list.length, 1, 'öbür yolcu beklenir');
  b.say({ t: 'pass', of: 'ride' });
  assert.deepEqual(list.at(-1), ['countdown', countdown + intro.total]);
  a.say({ t: 'pass', of: 'parade' });
  assert.deepEqual(b.view.room.parade.passed, [a.p.id], 'geçmek isteyen herkese görünür');
  b.say({ t: 'pass', of: 'parade' });
  assert.deepEqual(list.at(-1), ['countdown', countdown]);
  b.say({ t: 'pass', of: 'parade' }); a.say({ t: 'pass', of: '__proto__' }); a.say({ t: 'pass' });
  assert.equal(list.length, 3, 'yinelenen ve bozuk istek bir şey değiştirmez');
  room.close();
});

test('kopan oyuncu tanıtımı kilitlemez, tanıtım yalnızca SUMO\'nun ilk turundadır', () => {
  const { room, people: [a, b] } = open(['Ayşe', 'Barış']), list = spans(room);
  room.addBot();
  a.say({ t: 'start' });
  a.say({ t: 'pass', of: 'ride' }); room.disconnect(b.p);
  a.say({ t: 'pass', of: 'ride' });
  assert.equal(list.at(-1)[1], room.timing.countdown + room.parade.total);
  room.play(); assert.equal(a.view.room.parade, null, 'oyun başlayınca gider');
  room.nextRound();
  assert.deepEqual([room.round, a.view.room.phase, a.view.room.parade], [2, 'countdown', null]);
  assert.ok(list.at(-1)[1] <= room.timing.countdownWithRule);
  room.close();
});

// Taşınan oyuncu
const run = (carry, lane, seconds, each = () => {}, party = false) => { for (let i = 0; i < seconds * 60; i++) { carry.update(1 / 60, lane, [], party); each(); } };
test('düşeni tribün arenanın dışında taşır, arena küçülse de', () => {
  for (const shape of Object.keys(SHAPES)) for (const R of [620, 400, 250, 90]) for (const a of [0, 1.1, 2.4, 3.2, 4.4, 5.6]) {
    const lane = laneOf(shape, R), caught = [], carry = new Carry((id) => caught.push(id));
    carry.add(7, Math.cos(a) * R, Math.sin(a) * R, Math.cos(a) * 700, Math.sin(a) * 700);
    run(carry, lane, 0.4); assert.deepEqual(caught, []);
    run(carry, lane, 9, () => { const [x, y] = lane.at(carry.list[0].at); assert.ok(margin(shape, x, y, R) < -30, `${shape} R=${R}: ${Math.round(x)}, ${Math.round(y)}`); assert.ok(carry.list[0].pose.every(Number.isFinite)); });
    assert.deepEqual(caught, [7], 'bir kez yakalanır');
  }
});

test('taşınanlar elden ele ilerler ve üst üste binmez, tur bitince yerinde havaya atılır', () => {
  for (const shape of Object.keys(SHAPES)) {
    const lane = laneOf(shape, 500), carry = new Carry();
    for (let i = 0; i < 7; i++) carry.add(i, 480, i * 26 - 80, 500, 0);
    const from = carry.list.map((q) => q.at); run(carry, lane, 20);
    assert.ok(carry.list.some((q, i) => q.at !== from[i]));
    const at = carry.list.map((q) => q.at); run(carry, lane, 3, undefined, true);
    assert.deepEqual(carry.list.map((q) => q.at), at);
  }
});

test('tekrar başlarken arenada olanlar tribünden çıkar, kayıt asıl görünümü değiştirmez', () => {
  const lane = laneOf('disc', 500), live = new Carry(), again = new Carry();
  live.add(1, 500, 0, 0, 0); live.add(2, -500, 0, 0, 0); run(live, lane, 1);
  again.join(live, [2]); const was = JSON.stringify(live.list); run(again, lane, 2);
  assert.deepEqual(again.list.map((q) => q.id), [1]); assert.equal(JSON.stringify(live.list), was);
});
