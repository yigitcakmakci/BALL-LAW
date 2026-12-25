import test from 'node:test';
import assert from 'node:assert/strict';
import { Room } from '../server/room.js';
import { Field } from '../server/field.js';
import { MAX_CHAIN } from '../public/shared.js';
import { decode } from '../public/wire.js';
import { ADA, GECIT, H, SEAL, W, ZONE } from '../public/ferman/land.js';
import { TICK, TROOPS, dice, priceOf } from '../public/ferman/war.js';
import { decodeWar, encodeWar } from '../public/ferman/frames.js';
import { CARRY, FERMAN_WHAT, FERMAN_WHO, MAX_PATH, MAX_UNITS, SPOILS, WIN_WARS, costs, potFor, ridersFor } from '../public/ferman/rules.js';

// Süreleri elle ilerletilen oda. next() sıradaki aşamaya geçirir.
function makeRoom(names, bots = 0, { map = 'ada', seed = 5 } = {}) {
  const room = new Room('TEST', { rng: dice(seed) });
  room.setPhase = function (phase, ms, next) { this.phase = phase; this.pending = next ?? null; this.phaseEndsAt = null; };
  room.runLoop = () => {};
  const people = names.map((name) => {
    const seat = { name, frames: [], toasts: [], plans: [], view: null };
    seat.p = room.addPlayer(name, { send: (d) => {
      if (typeof d !== 'string') return seat.frames.push(decode(d));
      const m = JSON.parse(d);
      if (m.t === 'room') seat.view = m;
      if (m.t === 'toast') seat.toasts.push(m.text);
      if (m.t === 'plan') seat.plans.push(m);
    } });
    seat.say = (m) => room.handle(seat.p, m);
    return seat;
  });
  for (let i = 0; i < bots; i++) room.addBot();
  people[0].say({ t: 'mode', mode: 'ferman' });
  people[0].say({ t: 'map', map });
  return { room, people, next: () => { const f = room.pending; room.pending = null; f(); } };
}
const unit = (type, x, y, path = [], extra = {}) => ({ type, x, y, path, wait: 0, ...extra });
function battle(room) { const { arena } = room; while (!arena.over) { const was = arena.tick; arena.step(); if (arena.tick > was) room.match.send(); } room.endRound(); }
const pickLaw = ({ room, next }) => { next(); if (room.phase === 'picking') { const p = room.find(room.pick.by); room.select(p, { who: room.pick.who[0], what: room.pick.what.find((w) => !room.pick.blocked.includes(`${room.pick.who[0]}+${w}`)) }); room.handle(p, { t: 'enact' }); if (room.phase === 'picking') next(); } };

test('para takıma göre bölünür, iki takımınki eşittir; ulak hakkı kişi sayısına bağlıdır', () => {
  const g = makeRoom(['Ayşe', 'Barış', 'Can']);
  g.people[0].say({ t: 'start' });
  const { room } = g, team = (t) => room.players.filter((p) => p.team === t), sum = (t) => team(t).reduce((a, p) => a + p.money, 0);
  assert.equal(room.phase, 'plan');
  assert.equal(sum(0), potFor(2));
  assert.equal(sum(1), potFor(2));
  const alone = g.people.find((s) => team(s.p.team).length === 1);
  assert.equal(alone.view.ferman.riders, ridersFor(1));
  room.close();
});

test('plan denetlenir: para, alan, sayı ve bozuk değerler', () => {
  const g = makeRoom(['Ayşe', 'Barış']), [a] = g.people, { room } = g;
  a.say({ t: 'start' });
  const mine = () => room.match.plans.get(a.p.id);
  a.say({ t: 'army', units: Array.from({ length: 30 }, () => unit('cannon', 200, 300)) });
  assert.equal(costs(mine()), 1000, 'paranın yettiği kadarı girer');
  a.say({ t: 'army', units: [unit('spear', 1500, -40, [[9999, -9999]])] });
  assert.deepEqual([mine()[0].x, mine()[0].y, mine()[0].path], [ZONE - 30, 36, [[W - 20, 24]]], 'alanın dışına kurulamaz');
  a.say({ t: 'army', units: [unit('ejderha', 100, 100), null, 7, unit('spear', 'x', 3), unit('__proto__', 5, 5), unit('spy', 90, 90, [[1, 2], 'x']), unit('spy', 90, 190, [[NaN, 3]])] });
  assert.deepEqual(mine().map((u) => [u.type, u.path.length]), [['spy', 0], ['spy', 0]]);
  a.say({ t: 'army', units: [unit('horse', 90, 90, [], { vet: 0, rank: 3 })] });
  assert.deepEqual([mine()[0].vet, mine()[0].rank], [null, 0], 'olmayan gazi çağrılamaz');
  a.say({ t: 'army', units: 'hepsi' });
  assert.equal(mine().length, 0);
  assert.ok(MAX_UNITS * (60 + MAX_PATH * 12) < 8192, 'en uzun plan tek mesaja sığar');
  room.close();
});

test('düşman planı yollanmaz, takım arkadaşınınki yollanır', () => {
  const g = makeRoom(['Ayşe', 'Barış', 'Can', 'Derya']), { room } = g;
  g.people[0].say({ t: 'start' });
  const writer = g.people[0], mate = g.people.find((s) => s !== writer && s.p.team === writer.p.team), foes = g.people.filter((s) => s.p.team !== writer.p.team);
  writer.say({ t: 'army', units: [unit('horse', 300, 200, [[800, 450]])] });
  assert.deepEqual(mate.plans.at(-1).units.map((u) => u.type), ['horse']);
  room.sync();
  for (const f of foes) {
    assert.equal(f.plans.length, 0);
    assert.ok(f.view.ferman.plans.every((q) => room.find(q.id).team === f.p.team));
    assert.ok(f.view.players.filter((p) => p.team === writer.p.team).every((p) => p.money === null));
  }
  room.close();
});

test('sağdaki takım kendini solda görür, emri de öyle çevrilir', () => {
  const g = makeRoom(['Ayşe', 'Barış']), { room } = g, right = g.people.find((s) => s.p.team === 1), left = g.people.find((s) => s.p.team === 0);
  g.people[0].say({ t: 'start' });
  right.say({ t: 'army', units: [unit('spear', 300, 200, [[700, 250]])] });
  left.say({ t: 'army', units: [unit('spear', 250, 700)] });
  right.say({ t: 'ready' }); left.say({ t: 'ready' });
  assert.equal(room.phase, 'countdown');
  const real = room.arena.units.find((u) => u.owner === right.p.id);
  assert.deepEqual([real.x, real.y], [W - 300, H - 200]);
  const own = right.frames.at(-1).units.find((u) => u.owner === right.p.id);
  assert.equal(own.side, 0);
  assert.ok(Math.abs(own.men.reduce((a, m) => a + m.x, 0) / own.men.length - 300) < 12);
  g.next();
  right.say({ t: 'order', id: real.id, path: [[500, 100]] });
  assert.deepEqual(room.arena.couriers[0].path.at(-1), [W - 500, H - 100]);
  assert.deepEqual(right.view.ferman.sent[0].path.at(-1), [500, 100]);
  assert.equal(right.view.ferman.riders, ridersFor(1) - 1);
  left.say({ t: 'order', id: real.id, path: [[500, 100]] });
  assert.equal(room.arena.couriers.length, 1, 'başkasının bölüğüne emir verilmez');
  assert.equal(left.view.ferman.sent.length, 0, 'düşman ulağı oda bilgisinde görünmez');
  for (let i = 0; i < 6; i++) right.say({ t: 'order', id: real.id, path: [[500, 100 + i]] });
  assert.equal(room.arena.couriers.length, ridersFor(1), 'hakkından çok ulak çıkmaz');
  room.close();
});

test('gizli düşman karelere hiç konmaz, savaş bitince herkes görünür', () => {
  const g = makeRoom(['Ayşe', 'Barış'], 0, { map: 'gecit' }), { room } = g, [a, b] = g.people;
  a.say({ t: 'start' });
  for (const s of [a, b]) { s.say({ t: 'army', units: [unit('spy', 300, 200), unit('spear', 300, 450), unit('archer', 200, 700)] }); s.say({ t: 'ready' }); }
  for (const s of [a, b]) assert.deepEqual(s.frames.at(-1).units.map((u) => u.side), [0, 0, 0], 'geri sayımda da görünmez');
  g.next();
  for (let i = 0; i < 40; i++) { room.arena.step(); room.match.send(); }
  assert.ok(a.frames.at(-1).units.every((u) => u.side === 0));
  room.arena.over = { winner: 0, why: 'time' };
  room.arena.step(); room.arena.step(); room.match.send();
  assert.equal(a.frames.at(-1).units.length, 6);
  room.close();
});

test('kare ağdan geçince aynı kalır', () => {
  const f = new Field({ armies: [[unit('cannon', 300, 300, [], { owner: 300, rank: 2 }), unit('horse', 350, 450, [[1200, 450]], { owner: 300 })], [unit('spear', 1300, 450, [[400, 450]], { owner: 9 })]], land: ADA, seed: 3, rng: dice(1), riders: [[300, 2], [9, 1]], players: [{ id: 300, team: 0 }, { id: 9, team: 1 }] });
  f.command(300, 0, [[600, 300]]);
  for (let i = 0; i < 260 && !f.over; i++) f.step();
  f.do_wall(f.units[0]); f.do_ice(f.units[0], 1);
  const s = { ...f.view(0, { tour: 7 }), e: [] }, { s: back, end } = decodeWar(new DataView(encodeWar(s).buffer));
  assert.equal(end, encodeWar(s).length);
  assert.deepEqual([back.n, back.tour, back.units.length, back.walls.length, back.shots.length, back.couriers.length], [s.n, 7, s.units.length, 1, s.shots.length, s.couriers.length]);
  for (const [i, u] of s.units.entries()) {
    const q = back.units[i];
    for (const k of ['id', 'owner', 'type', 'side', 'home', 'rank', 'mode', 'fight', 'busy', 'haste', 'ice', 'rage', 'veil', 'live', 'n', 'left']) assert.equal(q[k], u[k], k);
    assert.equal(q.men.length, u.men.length);
    u.men.forEach((m, k) => { const o = q.men[k]; assert.ok(o.i === m.i && Math.abs(o.x - m.x) < 0.5 && Math.abs(o.y - m.y) < 0.5 && Math.abs(Math.sin(o.a - m.a)) < 0.1); });
  }
});

// Tek yasalı küçük savaş alanı
function field(who, what, { power = 1, land = ADA, armies } = {}) {
  const f = new Field({ armies: armies ?? [[unit('spear', 300, 300, [], { owner: 1 }), unit('spear', 300, 600, [], { owner: 1 })], [unit('spear', 1300, 300, [], { owner: 2 }), unit('spear', 1300, 600, [], { owner: 2 })]], land, seed: 2, rng: dice(4), power, riders: [[1, 3], [2, 3]], players: [{ id: 1, team: 0 }, { id: 2, team: 1 }], rules: who ? [{ id: 1, who, what, owner: 1, kills: 0 }] : [] });
  f.events.length = 0;
  return f;
}
const run = (f, s) => { for (let i = 0; i < s / TICK && !f.over; i++) f.step(); return f; };

test('her etki uygulanır ve savaşı bozmaz', () => {
  for (const what of Object.keys(FERMAN_WHAT)) for (const power of [1, 2]) {
    const f = field('rout', what, { power }), [u] = f.units;
    f.fire('rout', u);
    f.step();
    assert.equal(f.events.find((e) => e.type === 'law')?.what, what);
    run(f, 14);
    assert.ok(f.men.every((m) => Number.isFinite(m.x + m.y + m.hp) && m.x > -60 && m.x < W + 60 && m.y > -60 && m.y < H + 60), what);
    for (const t of [0, 1]) decodeWar(new DataView(encodeWar({ ...f.view(t, { tour: 1 }), e: [] }).buffer));
  }
});

test('etkiler söylediğini yapar', () => {
  const hit = (what, set) => { const f = field('rout', what); set?.(f); f.fire('rout', f.units[0]); f.step(); return [f, f.units[0]]; };
  let [f, u] = hit('defect');
  assert.deepEqual([u.side, u.home, u.men[0].side], [1, 0, 1]);
  run(f, 11); assert.equal(u.side, 0, 'on saniye sonra döner');
  [f, u] = hit('grow'); assert.equal(u.live, 13);
  [f, u] = hit('jump'); assert.ok(Math.hypot(u.cx - SEAL.x, u.cy - SEAL.y) < SEAL.r + 20);
  [f, u] = hit('swap'); assert.ok(u.cx > 1200 && f.units[2].cx < 400);
  [f, u] = hit('panic'); assert.equal(u.mode, 'rout');
  [f, u] = hit('wall'); assert.equal(f.walls.length, 1);
  [f, u] = hit('ice'); const { cx } = u; f.order(0, 0, [[900, 300]]); u.path = [[900, 300]]; u.mode = 'march'; run(f, 2); assert.ok(Math.abs(u.cx - cx) < 3, 'donan yürümez');
  const pace = (what) => { const g = field('rout', what); g.units[0].path = [[1100, 300]]; g.units[0].mode = 'march'; if (what) g.fire('rout', g.units[0]); run(g, 4); return g.units[0].cx - 300; };
  assert.ok(pace('haste') > pace(null) * 1.3);
  [f, u] = hit('shell'); run(f, 3); assert.ok(u.live < 10 || u.men.some((m) => m.hp < TROOPS.spear.hp));
});

test('her tetikleyici savaşta gerçekten çalışır', () => {
  const seen = new Set(), fire = Field.prototype.fire;
  Field.prototype.fire = function (who, u) { if (u) seen.add(who); return fire.call(this, who, u); };
  try {
    for (let seed = 1; seed < 9 && seen.size < Object.keys(FERMAN_WHO).length; seed++) {
      const g = makeRoom(['Ayşe'], 3, { map: seed % 2 ? 'ada' : 'gecit', seed });
      g.people[0].say({ t: 'start' });
      g.room.rules = ['swap', 'shell'].map((what, i) => ({ id: 50 + i, who: 'arrive', what, owner: 1, kills: 0 }));
      g.next(); g.next(); battle(g.room); g.room.close();
    }
  } finally { Field.prototype.fire = fire; }
  assert.deepEqual(Object.keys(FERMAN_WHO).filter((k) => !seen.has(k)), []);
});

test('zincir sınırda durur, aynı bölük aynı tetikleyiciyi hemen yinelemez', () => {
  const f = field('swapped', 'swap');
  f.fire('swapped', f.units[0]); run(f, 6);
  const laws = f.events.filter((e) => e.type === 'law');
  assert.ok(laws.length > 1 && Math.max(...laws.map((e) => e.depth)) <= MAX_CHAIN, JSON.stringify(laws.map((e) => e.depth)));
  const g = field('hill', 'haste');
  g.fire('hill', g.units[0]); g.fire('hill', g.units[0]); g.settle();
  assert.equal(g.events.filter((e) => e.type === 'law').length, 1);
});

test('savaş biter: yasayı en çok kayıp veren yazar, sağlam bölük gazi olur, para bölüşülür', () => {
  const g = makeRoom(['Ayşe', 'Barış', 'Can', 'Derya']), { room } = g;
  g.people[0].say({ t: 'start' });
  for (const s of g.people) { s.say({ t: 'army', units: [unit('spear', 200, 150 + 160 * g.people.indexOf(s)), unit('shield', 300, 150 + 160 * g.people.indexOf(s), [[380, 400]], { wait: 10 })] }); s.say({ t: 'ready' }); }
  g.next();
  const { arena } = room, losers = room.players.filter((p) => p.team === 1), [victim, other] = losers;
  const killer = arena.units.find((u) => u.home === 0);
  for (const m of arena.units.find((u) => u.owner === victim.id).men) arena.harm(m, 99, killer.men[0]);
  room.match.send();
  arena.over = { winner: 0, why: 'seal' };
  const cash = victim.money;
  room.endRound();
  assert.deepEqual([room.last.loser, room.match.wins, victim.deaths, room.find(killer.owner).score], [victim.id, [1, 0], 10, 10]);
  assert.equal(victim.money, cash + SPOILS / 2);
  assert.deepEqual(victim.vets.map((v) => [v.type, v.rank]), [['shield', 1]]);
  assert.equal(other.vets.length, 2);
  g.next();
  assert.deepEqual([room.phase, room.pick.by], ['picking', victim.id]);
  room.select(victim, { who: room.pick.who[0], what: room.pick.what[0] }); room.handle(victim, { t: 'enact' });
  if (room.phase === 'picking') g.next();
  assert.equal(room.phase, 'plan');
  const seat = g.people.find((s) => s.p === victim), plan = room.match.plans.get(victim.id);
  assert.deepEqual([plan.length, plan[0].type, plan[0].rank, plan[0].wait, plan[0].path], [1, 'shield', 1, 10, [[380, 400]]], 'gazi yolunu bilir');
  assert.equal(costs(plan), TROOPS.shield.price / 2);
  assert.equal(victim.money, Math.min(CARRY, cash + SPOILS / 2) + potFor(2) / 2);
  assert.equal(seat.view.newRule.owner, victim.id);
  room.close();
});

test('botlar maçı sonuna kadar oynar, boş ordu bırakan da hazır orduyla girer', () => {
  for (const [seed, bots] of [[3, 1], [8, 4]]) {
    const g = makeRoom(['Ayşe'], bots, { seed, map: null }), { room } = g, maps = new Set();
    g.people[0].say({ t: 'start' });
    for (let i = 0; i < 9 && room.phase !== 'final'; i++) {
      assert.equal(room.phase, 'plan');
      maps.add(room.match.map);
      for (const p of room.players) assert.ok(costs(room.match.plans.get(p.id)) <= p.money, `${p.name} bütçeyi aşmadı`);
      g.people[0].say({ t: 'army', units: [] });
      g.next();
      assert.ok(room.arena.units.some((u) => u.owner === g.people[0].p.id));
      assert.ok(room.players.every((p) => p.money >= 0));
      g.next(); battle(room); pickLaw(g);
      while (room.phase === 'court') g.next();
    }
    assert.equal(room.phase, 'final');
    assert.ok(room.match.wins.includes(WIN_WARS));
    assert.equal(maps.size, 2, 'haritalar sırayla');
    assert.ok(room.gazette.items.length > 1 && !/undefined|NaN/.test(JSON.stringify(room.gazette)));
    assert.ok(room.history.length > 0);
    room.close();
  }
});

test('yasa savaşa yalnızca kendi modunda girer, mod değişince harita sıfırlanır', () => {
  const g = makeRoom(['Ayşe', 'Barış']), [a] = g.people;
  assert.equal(g.room.map, 'ada');
  a.say({ t: 'map', map: 'arsiv' });
  assert.equal(g.room.map, null, 'PvP haritası FERMAN için geçersiz');
  a.say({ t: 'map', map: 'gecit' });
  a.say({ t: 'mode', mode: 'pvp' });
  assert.equal(g.room.map, null);
  a.say({ t: 'mode', mode: 'ferman' });
  a.say({ t: 'start' });
  for (const m of [{ t: 'buy', item: 'rifle' }, { t: 'c', k: 1, v: 1, c: [] }, { t: 'in', x: 1, y: 0, s: 1 }, { t: 'dash' }, { t: 'ghost', x: 1, y: 1 }, { t: 'order', id: 0, path: [[1, 1]] }, { t: 'army' }]) a.say(m);
  assert.equal(g.room.phase, 'plan');
  assert.ok(GECIT.sight > 0 && priceOf([]) === 0);
  g.room.close();
});
