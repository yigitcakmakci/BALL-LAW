// HİSAR NÖBETİ: karelerin ağdan geçişi, yasaların işleyişi, gecenin akışı, ortak sonuç, eksik kapılar, çıkan ve sonradan gelen
import test from 'node:test';
import assert from 'node:assert/strict';
import { Room } from '../server/room.js';
import { Hold } from '../server/hisar.js';
import { EVENING } from '../public/shared.js';
import { dice } from '../public/durak/road.js';
import { TICK, TROOPS } from '../public/ferman/war.js';
import { encodeSiege } from '../public/hisar/frames.js';
import { CX, CY, spot } from '../public/hisar/keep.js';
import { Mate } from '../public/hisar/mates.js';
import { Mirror } from '../public/hisar/mirror.js';
import { HISAR_WHAT, HISAR_WHO, NIGHTS, PAY } from '../public/hisar/rules.js';
import { WATCHES } from '../public/hisar/siege.js';
import { decode, withEvents } from '../public/wire.js';

const close = (a, b, d, what) => assert.ok(Math.abs(a - b) <= d, `${what}: ${a} yerine ${b}`);
const crewOf = (n) => Array.from({ length: n }, (_, i) => ({ id: i + 1, name: `B${i}`, color: i, bot: true }));
const law = (who, what, id = 9) => ({ id, who, what, owner: 1, kills: 0 });
const make = (n = 4, rules = [], o = {}) => { const hold = Object.assign(new Hold({ crew: crewOf(n), level: 'orta', seed: 7, ...o }), { rules }); hold.begin(); return hold; };
const run = (hold, s, each) => { for (let i = 0; i < s / TICK && !hold.over; i++) { hold.step(); each?.(); } };
const own = (hold, p, type) => hold.units.find((u) => !u.side && u.owner === p && (!type || u.type === type)), foes = (hold) => hold.units.filter((u) => u.side && u.live && u.mode !== 'gone');
const breakIn = (hold, i) => { const g = hold.gates[i]; hold.batter(g, 1e5, true, g.x, g.y); };
const wipe = (hold) => { hold.plan.length = 0; for (const u of hold.units) if (u.side) { u.live = 0; for (const m of u.men) m.hp = 0; } };

test('kare gidiş dönüşte bozulmaz, karanlıktaki düşmanın yalnız meşalesi gider', () => {
  const hold = make(6), mates = hold.crew.map((_, i) => new Mate(hold, i, dice(i + 1), 0.6)); let dark = 0, top = 0;
  hold.think = (dt) => mates.forEach((m) => m.think(dt));
  for (let k = 0; k < 24; k++) {
    run(hold, 1.5); const v = hold.view(7, false), told = v.e, body = Uint8Array.from(withEvents(encodeSiege(v), told)), s = decode(body); top = Math.max(top, body.length);
    assert.deepEqual([s.siege, s.tour, s.n, s.watch, s.fight, s.units.length, s.gates.length, s.pools.length], [true, 7, v.n, 0, true, v.units.length, 6, v.pools.length]); assert.deepEqual(s.e, told);
    s.gates.forEach((g, i) => { const o = hold.gates[i]; close(g.hp, o.hp, 3, 'kapı'); assert.deepEqual([g.open, g.broken], [!!o.open, !!o.broken]); });
    s.units.forEach((u, i) => {
      const o = v.units[i]; assert.deepEqual([u.id, u.type, u.side, u.owner, u.mode, u.live, u.men.length], [o.id, o.type, o.side ? 1 : 0, o.owner, o.mode, o.live, o.men.length]);
      u.men.forEach((m, j) => { close(m.x, o.men[j].x, 0.6, 'x'); close(m.y, o.men[j].y, 0.6, 'y'); });
      if (o.hidden) { dark++; assert.equal(u.men.length, 0, 'gizli bölüğün askerleri gitmez'); assert.ok(u.lights.length); }
    });
  }
  assert.ok(dark > 5, 'karanlıkta gelen oldu'); assert.ok(top < 4000, `${top} bayt`);
});

test('ekranda düşman kimsenin bölüğü sayılmaz', () => {
  const hold = make(4), m = new Mirror(); m.reset(); run(hold, 12);
  m.push(decode(Uint8Array.from(withEvents(encodeSiege(hold.view(1, false)), []))));
  const s = m.show(performance.now(), 0.016, hold.keep), bad = s.units.filter((u) => u.side);
  assert.ok(bad.length && bad.every((u) => u.owner === null && Number.isInteger(u.goal))); assert.ok(s.units.filter((u) => !u.side).every((u) => u.owner >= 0 && u.owner < 4)); assert.equal(s.gates.length, 4);
});

for (const what of Object.keys(HISAR_WHAT)) test(`etki: ${HISAR_WHAT[what].text}`, () => {
  const hold = make(4, [law('call', what)]), u = own(hold, 0, 'spear'), g = hold.gates[0], home = [u.cx, u.cy]; run(hold, 0.2);
  Object.assign(g.pot, { load: 0.1 }); g.hp = g.max * 0.4; const live = u.live;
  assert.ok(hold.call(0)); run(hold, 0.3); assert.ok(hold.events.some((e) => e.type === 'law' && e.what === what), 'yasa duyuldu');
  if (what === 'haste') assert.ok(u.haste > 9); if (what === 'ice') assert.ok(u.ice > 3); if (what === 'rage') assert.ok(u.rage > 9);
  if (what === 'grow') assert.equal(u.live, live + 3); if (what === 'panic') assert.equal(u.mode, 'rout'); if (what === 'home') close(Math.hypot(u.cx - home[0], u.cy - home[1]), 0, 60, 'kapısının arkasında');
  if (what === 'shell') assert.ok(hold.shots.some((s) => s.rule)); if (what === 'spill') assert.ok(hold.pools.some((p) => p.rule));
  if (what === 'open') assert.ok(g.open); if (what === 'mend') close(g.hp, g.max * 0.65, 1, 'bir kez onarılır'); if (what === 'boil') assert.ok(g.pot.load > 0.99);
  assert.ok([...hold.men].every((m) => Number.isFinite(m.x) && Number.isFinite(m.y)));
});

test('bir gecede her olay yasayı çalıştırabilir, düşmanı da bağlar', () => {
  const seen = new Set(), sides = new Set(), needs = Object.keys(HISAR_WHO);
  for (let seed = 1; seed <= 6 && seen.size < needs.length; seed++) {
    const rules = needs.map((who, i) => law(who, who === 'half' ? 'shell' : 'rage', i + 1)), hold = make(5, rules, { seed, level: 'cok' }), mates = hold.crew.map((_, i) => new Mate(hold, i, dice(seed * 10 + i), 0.6)); hold.watch = 4; hold.phase = 'rest'; hold.dawn?.(); hold.begin();
    hold.think = (dt) => mates.forEach((m) => m.think(dt)); let k = 0;
    run(hold, 90, () => {
      if (++k % 150 === 0) { const p = (k / 150) % 5, g = hold.gates[p]; if (!g.broken) hold.toggle(p); hold.pour(p); hold.call(p); const u = own(hold, p, 'spear'); if (u?.live && u.mode !== 'rout') hold.send(p, u.id, ...spot(hold.keep.sides[(p + (k % 300 ? 1 : 0)) % 5], k % 300 ? -70 : 120)); }
      for (const e of hold.events.splice(0)) if (e.type === 'law') { seen.add(rules.find((r) => r.id === e.rule).who); sides.add(hold.units[e.id].side ? 1 : 0); }
    });
  }
  assert.deepEqual(needs.filter((w) => !seen.has(w)), [], 'hiç çalışmayan olay'); assert.equal(sides.size, 2);
});

test('aynı yasa aynı düşman bölüğüne nöbette bir kez işler, zincir sonsuza gitmez', () => {
  const hold = make(3, [law('ram', 'home', 1), law('rout', 'panic', 2), law('shelled', 'shell', 3)]), hits = {}; run(hold, 100, () => { for (const e of hold.events.splice(0)) if (e.type === 'law' && hold.units[e.id].side) { const k = `${e.rule}/${e.id}`; hits[k] = (hits[k] ?? 0) + 1; } });
  assert.ok(Object.keys(hits).length); assert.ok(Object.values(hits).every((n) => n === 1), JSON.stringify(hits));
});

// Süreleri elle ilerletilen oda
function makeRoom(names, bots, options = {}) {
  const room = new Room('TEST', { rng: dice(5), ...options });
  room.setPhase = function (phase, ms, next) { this.phase = phase; this.pending = next ?? null; this.ms = ms; this.phaseEndsAt = ms ? Date.now() + ms : null; }; room.runLoop = () => {};
  const join = (name) => { const seat = { view: null, frames: [], told: [] }; seat.p = room.addPlayer(name, { send: (d) => { if (typeof d !== 'string') return seat.frames.push(decode(new Uint8Array(d))); const m = JSON.parse(d); if (m.t === 'room') seat.view = m; if (m.t === 'toast') seat.told.push(m.text); } }); seat.say = (m) => room.handle(seat.p, m); return seat; };
  const people = names.map(join); for (let i = 0; i < bots; i++) room.addBot(); people[0].say({ t: 'mode', mode: 'hisar' });
  const next = () => { const f = room.pending; room.pending = null; f(); }, hold = () => room.match.hold, gate = (seat) => hold().gateOf(seat.p.id);
  // Nöbeti gerçek bitiş yolundan bitirir; first: kapısı ilk düşen
  const watch = (first = null) => { assert.equal(room.phase, 'countdown'); next(); assert.equal(room.phase, 'playing'); if (first !== null) breakIn(hold(), first); wipe(hold()); for (let i = 0; i < 300 && !hold().over; i++) hold().step(); assert.ok(hold().over, 'nöbet bitti'); room.endRound(); };
  return { room, people, join, next, hold, gate, watch };
}
const write = (room, seat) => seat.say({ t: 'enact', who: room.pick.who[0], what: room.pick.what[0] });

test('altı nöbet: kapısı ilk düşen yazar, son nöbette etki iki kat, gün doğarsa herkes kazanır', () => {
  const g = makeRoom(['Ayşe', 'Can'], 2), { room, people: [a, b] } = g; a.say({ t: 'start' });
  assert.equal(room.phase, 'countdown'); assert.equal(a.view.hisar.crew.length, 4); assert.equal(a.view.hisar.rounds, WATCHES); assert.equal(a.view.hisar.crew[g.gate(a)].offer.length, 3);
  for (let n = 1; n <= WATCHES; n++) {
    assert.equal(room.round, n); assert.equal(g.hold().watch, n - 1); assert.equal(g.hold().power, n === WATCHES ? 2 : 1); assert.equal(g.hold().rules.length, n - 1);
    g.watch(g.gate(b)); const { result } = a.view.hisar; assert.deepEqual([room.phase, result.won, result.fallen, result.author, result.last], ['roundEnd', true, true, b.p.id, n === WATCHES]);
    assert.equal(result.rows.find((r) => r.i === g.gate(b)).pay, 0); assert.ok(result.rows.find((r) => r.i === g.gate(a)).pay >= PAY.gate); g.next();
    if (n < WATCHES) { assert.equal(room.phase, 'picking'); assert.equal(room.pick.by, b.p.id); room.enactRandom(); assert.equal(room.history.length, n); assert.equal(room.phase, 'countdown'); }
  }
  assert.equal(room.phase, 'final'); assert.equal(room.gazette.lead.name, 'Kale düşmedi'); assert.ok(room.players.every((p) => p.wins === 1)); assert.equal(a.view.hisar.won, true); room.close();
});

test('kimsenin kapısı düşmediyse en çok hasar alan yazar', () => {
  const g = makeRoom(['Ayşe', 'Can', 'Ece'], 0), { room, people: [a, , c] } = g; a.say({ t: 'start' }); g.next();
  const door = g.hold().gates[g.gate(c)]; g.hold().batter(door, door.max * 0.5, false, door.x, door.y); wipe(g.hold()); for (let i = 0; i < 300 && !g.hold().over; i++) g.hold().step(); room.endRound();
  assert.deepEqual([a.view.hisar.result.author, a.view.hisar.result.fallen], [c.p.id, false]); g.next(); assert.equal(room.pick.by, c.p.id); room.close();
});

test('sancak dibe inerse kale düşer: gece biter, kimse kazanmaz', () => {
  const g = makeRoom(['Ayşe', 'Can'], 1), { room, people: [a] } = g; a.say({ t: 'evening', goal: 3 }); a.say({ t: 'mode', mode: 'hisar' }); a.say({ t: 'start' }); g.next(); const hold = g.hold();
  for (const u of hold.units) if (!u.side) { u.live = 0; for (const m of u.men) m.hp = 0; } // avluda savunan kalmasın
  run(hold, 25); assert.ok(!hold.over); const u = foes(hold).find((q) => !TROOPS[q.type].range && q.type !== 'bluff'); hold.flag = 0.15; for (let k = 0; k < 200 && !hold.over; k++) { u.hidden = false; for (const m of u.men) Object.assign(m, { x: CX + (m.i ?? 0) % 5, y: CY, z: -1 }); hold.step(); }
  assert.ok(hold.over && !hold.over.won, 'sancak indi'); room.endRound(); assert.deepEqual([a.view.hisar.result.won, a.view.hisar.result.last, a.view.hisar.fallen], [false, true, true]); g.next();
  assert.equal(room.phase, 'final'); assert.equal(room.gazette.lead.name, 'Kale düştü'); assert.ok(room.players.every((p) => p.wins === 0));
  const [m] = a.view.evening.matches; assert.deepEqual([m.winner, m.score], ['Düşman', '1. nöbet']); assert.ok(a.view.evening.rows.every((r) => r.total <= EVENING.star)); room.close();
});

test('gece puanı: gün doğarsa herkes galibiyet alır, en çok ulufe yıldızı', () => {
  const g = makeRoom(['Ayşe', 'Can'], 1, { rounds: 1 }), { room, people: [a, b] } = g; a.say({ t: 'evening', goal: 3 }); a.say({ t: 'mode', mode: 'hisar' }); a.say({ t: 'start' }); g.watch(g.gate(b)); g.next();
  const { rows, matches: [m] } = a.view.evening, of = (seat) => rows.find((r) => r.id === seat.p.id).total; assert.equal(m.winner, 'Kale'); assert.equal(of(b), EVENING.win); assert.ok(of(a) >= EVENING.win); room.close();
});

test('iki kişide üçüncü kapıyı nöbetçi tutar, o yasa yazmaz', () => {
  const g = makeRoom(['Ayşe', 'Can'], 0), { room, people: [a] } = g; a.say({ t: 'start' }); const crew = a.view.hisar.crew, k = crew.findIndex((q) => q.id === null);
  assert.equal(crew.length, 3); assert.ok(k >= 0 && crew[k].bot); assert.equal(new Set(crew.map((q) => q.color)).size, 3);
  g.watch(k); const { author, fallen } = a.view.hisar.result; assert.ok(author !== null && room.find(author)); assert.equal(fallen, false, 'ilk düşen onun kapısı değildi'); g.next(); assert.equal(room.pick.by, author); room.close();
});

test('çıkanın kapısını bot tutar, sonradan gelen o kapıyı alır, boş kapı yoksa izler', () => {
  const g = makeRoom(['Ayşe', 'Can', 'Ece'], 0), { room, people: [a, b] } = g; a.say({ t: 'start' }); g.next(); const i = g.gate(b);
  assert.ok(room.match.manned(i)); room.remove(b.p); assert.ok(!room.match.manned(i)); assert.equal(room.phase, 'playing', 'maç sürer');
  const late = g.join('Deniz'); assert.equal(g.gate(late), -1); late.say({ t: 'h', k: 'kapi' }); run(g.hold(), 2); wipe(g.hold()); for (let k = 0; k < 300 && !g.hold().over; k++) g.hold().step(); room.endRound(); g.next(); room.enactRandom();
  assert.equal(g.gate(late), i, 'boşalan kapı yeni gelenin'); assert.equal(late.view.hisar.crew[i].name, 'Deniz'); assert.ok(late.frames.length);
  const extra = g.join('Fırat'); g.watch(0); g.next(); if (room.phase === 'picking') room.enactRandom(); assert.equal(g.gate(extra), -1); assert.equal(extra.view.hisar.crew.length, 3); room.close();
});

test('emirler: yalnız kendi bölüğüne işler, bozuk emir yutulur, herkes seçince beklenmez', () => {
  const g = makeRoom(['Ayşe', 'Can', 'Ece'], 0), { room, people: [a, b, c] } = g; a.say({ t: 'start' }); const hold = g.hold(), i = g.gate(a), mine = own(hold, i, 'spear'), his = own(hold, g.gate(b), 'spear'), to = spot(hold.keep.sides[g.gate(b)], -70);
  a.say({ t: 'h', k: 'yolla', ids: [mine.id, his.id], x: to[0], y: to[1] }); assert.equal(mine.mode, 'march'); assert.notEqual(his.mode, 'march');
  for (const m of [{}, { k: 'yolla' }, { k: 'yolla', ids: 'x', x: 1, y: 1 }, { k: 'yolla', ids: [mine.id, -4, 9999, null], x: 1e9, y: -1e9 }, { k: 'yolla', ids: [mine.id], x: null, y: 2 }, { k: 'sec', i: 7 }, { k: 'sec', i: 'a' }, { k: '__proto__' }]) a.say({ t: 'h', ...m });
  run(hold, 1); assert.ok(hold.men.every((m) => Number.isFinite(m.x) && Number.isFinite(m.y)));
  const open = hold.gates[i].open; a.say({ t: 'h', k: 'kapi' }); assert.equal(hold.gates[i].open, !open); a.say({ t: 'h', k: 'cagri' }); assert.ok(hold.gates[i].bell > 0);
  const left = () => room.phaseEndsAt - Date.now(); for (const p of [a, b]) p.say({ t: 'h', k: 'sec', i: 1 }); assert.ok(left() > room.timing.watchSoon + 500); c.say({ t: 'h', k: 'sec', i: 0 }); assert.ok(left() <= room.timing.watchSoon + 50); room.close();
});

test('gece seçimi düşmanı çoğaltır, bilinmeyen gece düz geceye döner', () => {
  const size = (map) => { const g = makeRoom(['Ayşe'], 3), { room, people: [a] } = g; if (map) a.say({ t: 'map', map }); a.say({ t: 'start' }); g.next(); const n = g.hold().plan.length + foes(g.hold()).length, { night } = a.view.hisar; room.close(); return [night, n]; };
  const [az, orta, cok] = Object.keys(NIGHTS).map(size); assert.deepEqual([az[0], orta[0], cok[0]], ['az', 'orta', 'cok']); assert.ok(az[1] <= orta[1] && orta[1] <= cok[1] && az[1] < cok[1], `${az[1]} ${orta[1]} ${cok[1]}`); assert.equal(size('uydurma')[0], 'orta');
});

test('askeri kalmayan boş meşaleci takım bir kare daha listede dursa da çizim durmaz', async () => {
  globalThis.matchMedia ??= () => ({ matches: false }); const { Ramparts } = await import('../public/hisar/view.js');
  const quiet = new Proxy({}, { get: () => () => {}, set: () => true }), fires = [], stage = { ctx: quiet, glow() {}, fire: (...a) => fires.push(a) }, at = (m) => [m.x, m.y];
  const unit = (men) => ({ id: 3, side: 1, live: 1, mode: 'march', type: 'bluff', torch: 4, a: 0, cx: 10, cy: 10, men }), draw = (men) => Ramparts.prototype.torches.call(stage, { units: [unit(men)] }, 0, at);
  draw([{ hp: 0, x: 0, y: 0 }]); assert.equal(fires.length, 0); draw([{ hp: 5, x: 0, y: 0 }]); assert.equal(fires.length, 4);
});
