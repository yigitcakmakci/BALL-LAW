import test from 'node:test';
import assert from 'node:assert/strict';

globalThis.matchMedia = () => ({ matches: false });
const { CATCH, Carry, HANG } = await import('../public/panayir/carry.js');
const { HARD, brink, dazed, dent, fear, squash } = await import('../public/panayir/face.js');
const { Renderer } = await import('../public/render.js');
const { laneOf } = await import('../public/scenery.js');
const { SLIPPER_TIME } = await import('../public/shared.js');
const { SHAPES, margin } = await import('../public/shapes.js');
const { Room } = await import('../server/room.js');
const { writeGazette } = await import('../server/gazette.js');

const run = (carry, lane, seconds, each = () => {}) => { for (let i = 0; i < seconds * 60; i++) { carry.update(1 / 60, lane, [], false); each(); } };

test('düşen önce boşlukta durur, sonra gider; yakalanma sesi uçuşun sonundadır', () => {
  const log = [], lane = laneOf('disc', 500), carry = new Carry((id) => log.push(['yakalandı', id]), (q) => log.push(['gitti', q.id]));
  carry.add(4, 501, 0, 700, 0, { r: 40, out: [535, 0], by: 2 });
  run(carry, lane, HANG - 0.1);
  assert.deepEqual(log, []);
  assert.ok(carry.hanging(4) && Math.hypot(carry.where(4)[0] - 535, carry.where(4)[1]) < 2, `${carry.where(4)}`);
  assert.equal(carry.where(4)[2], 40, 'boyu düştüğü andaki gibidir');
  run(carry, lane, 0.15);
  assert.deepEqual(log, [['gitti', 4]]);
  run(carry, lane, CATCH - HANG);
  assert.deepEqual(log, [['gitti', 4], ['yakalandı', 4]]);
});

test('aynı yerden birlikte düşenler yan yana asılı kalır, ayrı ellere iner', () => {
  for (const shape of Object.keys(SHAPES)) for (const n of [2, 3, 4]) {
    const lane = laneOf(shape, 500), carry = new Carry();
    for (let i = 0; i < n; i++) carry.add(i, 500, i * 4, 600, 0, { out: [530, i * 4] });
    const apart = (least, what) => { for (const a of carry.list) for (const b of carry.list) if (a !== b) { const d = Math.hypot(a.pose[0] - b.pose[0], a.pose[1] - b.pose[1]); assert.ok(d > least, `${shape}, ${n} kişi, ${what}: ${Math.round(d)}`); } };
    run(carry, lane, HANG - 0.1); apart(53, 'boşlukta');
    run(carry, lane, CATCH - HANG + 0.2); apart(44, 'tribünde');
  }
});

test('boşluğun yönü dışarıyı, delikte ortayı gösterir; korku kıyıda başlar', () => {
  for (const shape of Object.keys(SHAPES)) for (let a = 0.1; a < 6.2; a += 0.37) for (const d of [150, 300, 420]) {
    const x = Math.cos(a) * d, y = Math.sin(a) * d, [room, ox, oy] = brink(shape, x, y, 500);
    assert.equal(room, margin(shape, x, y, 500));
    assert.ok(margin(shape, x + ox * 9, y + oy * 9, 500) < room - 4, `${shape} ${Math.round(x)}, ${Math.round(y)}`);
  }
  assert.ok(brink('ring', 150, 0, 500)[1] < 0);
  assert.equal(fear(200, 27), 0); assert.equal(fear(20, 27), 1); assert.ok(fear(60, 27) > 0 && fear(60, 27) < 1);
});

test('darbe önce ezer, sonra bir kez geri taşar ve biter; gözler yalnızca yiyende çarpılır', () => {
  const q = dent(2, 0, 1600, true), at = (t) => squash(q, 2 + t);
  assert.ok(at(0) > 0.3 && at(0) < 0.45 && at(-0.1) === 0 && at(0.4) === 0);
  const all = Array.from({ length: 30 }, (_, i) => at(i / 100));
  assert.ok(Math.min(...all) < -0.03 && Math.min(...all) > -0.2);
  assert.ok(squash(dent(2, 0, HARD + 1, true), 2) < at(0), 'hafif darbe az ezer');
  assert.ok(dazed(q, 2.2) && !dazed(q, 2.9) && !dazed(dent(2, 0, 1600, false), 2.1));
});

// Tuvalsiz görünüm: olaylar ve kareler gerçek, çizim yok
function view() {
  const r = Object.create(Renderer.prototype), ink = new Proxy({}, { get: () => () => ({ addColorStop() {} }), set: () => true }), heard = [];
  Object.assign(r, { tour: null, stands: true, shape: 'disc', inkCtx: ink, colors: new Map(), crowd: { clear() {}, hit() {}, fall: (id, x, y, by) => heard.push(['tribün', id, by]) }, onEvent: (e) => heard.push(e) });
  r.reset();
  return { r, heard };
}
const snap = (n, p, e = [], d = []) => ({ t: 's', tour: 1, n, R: 500, p, d, b: [], i: [], e });

test('düşen, düştüğü kareye varılana kadar ekrandan kaybolmaz', () => {
  const { r } = view(), me = [1, 490, 0, 27, 0, 0], other = [2, 0, 0, 27, 0, 0];
  for (const s of [snap(1000, [me, other]), snap(1017, [other], [['f', 1, 504, 0, null, null, 700, 0, null]])]) { r.index(s); r.snaps.push(s); }
  r.playhead = 1008;
  const p = r.sample(0).players.find((q) => q.id === 1);
  assert.ok(p && p.x > 490 && p.x < 504, `${p?.x}`);
  r.playhead = 1017;
  assert.ok(!r.sample(0).players.some((q) => q.id === 1) && r.carry.hanging(1), 'artık boşlukta asılıdır');
  const [q] = r.carry.list;
  assert.ok(margin('disc', q.fx, q.fy, 500) < -20, 'bütünüyle boşluktadır');
});

test('tur biterken tribün, son düşen boşluktan gitmeden kutlamaz', () => {
  const { r, heard } = view(), noop = () => {}, room = { phase: 'roundEnd', last: { winner: 2 }, players: [{ id: 1, in: true }, { id: 2, in: true, alive: true }] };
  Object.assign(r, { ctx: new Proxy({}, { get: () => noop, set: () => true }), view: { x: 0, y: 0, s: 1 }, w: 1, h: 1, mood: 'playing' });
  Object.assign(r.crowd, { heat: 0, fans: [], update: noop, draw: noop, drawScraps: noop, party: (id) => heard.push(['kutlama', id]) });
  const last = snap(1017, [[2, 0, 0, 27, 0, 0]], [['f', 1, 504, 0, 2, null, 700, 0, null]]), feast = () => { r.drawAround(0, 0, 500, room, new Map(), false); return heard.some((e) => e[0] === 'kutlama'); };
  r.index(last); r.snaps.push(last);
  assert.ok(!feast(), 'düşüş daha ekrana gelmedi');
  last.done = true; r.event(last.e[0], last);
  assert.ok(!feast(), 'boşlukta asılı');
  run(r.carry, laneOf('disc', 500), HANG + 0.02);
  assert.ok(feast() && feast());
  assert.deepEqual(heard.filter((e) => e[0] === 'kutlama'), [['kutlama', 2]], 'bir kez');
});

test('sahne küçülünce tuval silinmez, ekran boyu değişince yenilenir', () => {
  const sizes = [], canvas = { get width() { return sizes.at(-1) ?? 0; }, set width(v) { sizes.push(v); } }, r = { canvas, stage: { getBoundingClientRect: () => ({}) } };
  Object.assign(globalThis, { innerWidth: 390, innerHeight: 844, devicePixelRatio: 2.6 });
  for (let i = 0; i < 3; i++) Renderer.prototype.resize.call(r);
  assert.deepEqual(sizes, [780]);
  globalThis.innerWidth = 844; Renderer.prototype.resize.call(r);
  assert.deepEqual(sizes, [780, 1688]);
});

test('sert çarpışma iki topu da ezer; kopyanın vuruşu uzaktaki sahibini ele vermez', () => {
  const { r } = view(), p = [[1, -300, 0, 27, 0, 0], [2, 27, 0, 27, 0, 0]], d = [['k5', 1, -27, 0, 27]];
  const hit = (power, decoys = d, e = ['h', 0, 0, power, 1, 2]) => { r.dents.clear(); const s = snap(1000, p, [], decoys); r.index(s); r.event(e, s); return [...r.dents].map(([id, q]) => [id, q.hurt]); };
  assert.deepEqual(hit(1200), [['k5', false], [2, true]]);
  assert.deepEqual(hit(1200, []), [[2, true]]);
  assert.deepEqual(hit(300), [], 'itişmek yüze vurmaz');
  hit(1200); r.event(['k', 2, 0, 0], snap(1000, p));
  assert.ok(!r.dents.get(2).hurt, 'kalkanlı sersemlemez');
});

test('terlik atanın tribündeki yerinden kalkar, inince bir kez şaklar, altındakini sersemletir', () => {
  const { r, heard } = view(), lane = laneOf('disc', 500);
  r.carry.add(1, 505, 0, 600, 0); run(r.carry, lane, 2);
  const s = snap(3000, [[2, 10, 0, 27, 0, 0]], [['g', 1, 0, 0]]); r.index(s); r.event(s.e[0], s);
  const [q] = r.slippers;
  assert.deepEqual(q.from, r.carry.where(1).slice(0, 2));
  assert.equal(q.at, 3);
  r.slap(q, [{ id: 2, x: 10, y: 0, r: 27 }, { id: 3, x: 90, y: 0, r: 27 }], 3 + SLIPPER_TIME);
  assert.deepEqual([...r.dents.keys()], [2]);
  assert.deepEqual(heard.filter((e) => e[0] === 'slap'), [['slap', 1]]);
  r.event(['g', 9, 0, 300], s); // sonradan bağlananın tribünde yeri bilinmez
  assert.ok(r.slippers[1].from.every(Number.isFinite) && margin('disc', ...r.slippers[1].from, 500) < 0);
});

test('terliğin düşürdüğü maç boyunca sayılır, puan vermez, gazeteye çıkar', () => {
  const room = new Room('TERLİK', { rng: () => 0.4 }), [a, b, c] = ['Ali', 'Can', 'Veli'].map((n) => room.addPlayer(n, { send() {} }));
  room.scoreFall({ id: a.id, killer: b.id, rule: null, slipper: c.id });
  assert.deepEqual([c.deeds.terlik, c.score, b.deeds.pushed, c.deeds.pushed], [1, 0, 1, undefined]);
  c.deeds.terlik = 3;
  const { items } = writeGazette({ players: room.players, history: [], rng: () => 0 });
  assert.ok(items.some((i) => i.text === 'Veli, tribünden attığı terlikle 3 kişiyi düşürdü.'), JSON.stringify(items));
  room.close();
});
