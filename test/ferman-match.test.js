import test from 'node:test';
import assert from 'node:assert/strict';
import { Room } from '../server/room.js';
import { Field } from '../server/field.js';
import { MAX_CHAIN } from '../public/shared.js';
import { decode } from '../public/wire.js';
import { ADA, FLAT, GECIT, H, MAPS, SEAL, W, ZONE } from '../public/ferman/land.js';
import { LOYAL, RAISE, SHOP, TICK, TROOPS, dice, priceOf } from '../public/ferman/war.js';
import { decodeWar, encodeWar } from '../public/ferman/frames.js';
import { CARRY, FERMAN_WHAT, FERMAN_WHO, MAX_MERCS, MAX_PATH, MAX_UNITS, PRIZE, RIDER_EVERY, SPOILS, WIN_WARS, costs, potFor, ridersFor } from '../public/ferman/rules.js';

// Süreleri elle ilerletilen oda. next() sıradaki aşamaya geçirir.
function makeRoom(names, bots = 0, { map = 'ada', seed = 5 } = {}) {
  const room = new Room('TEST', { rng: dice(seed) });
  room.setPhase = function (phase, ms, next) { this.phase = phase; this.pending = next ?? null; this.phaseEndsAt = null; };
  room.runLoop = () => {};
  const people = names.map((name) => {
    const seat = { name, frames: [], toasts: [], plans: [], bids: [], marks: [], view: null };
    seat.p = room.addPlayer(name, { send: (d) => {
      if (typeof d !== 'string') return seat.frames.push(decode(d));
      const m = JSON.parse(d);
      if (m.t === 'room') seat.view = m;
      if (m.t === 'toast') seat.toasts.push(m.text);
      if (m.t === 'plan') seat.plans.push(m);
      if (m.t === 'mark') seat.marks.push(m);
      if (m.t === 'bid') seat.bids.push(m.bids);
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
const toPlan = (g) => { while (g.room.phase === 'tender') g.next(); }; // ihaleyi geçer
const begin = (g) => { g.people[0].say({ t: 'start' }); toPlan(g); };
function battle(room) { const { arena } = room; while (!arena.over) { const was = arena.tick; arena.step(); if (arena.tick > was) room.match.send(); } room.endRound(); }
const pickLaw = ({ room, next }) => { next(); if (room.phase === 'picking') { const p = room.find(room.pick.by); room.select(p, { who: room.pick.who[0], what: room.pick.what.find((w) => !room.pick.blocked.includes(`${room.pick.who[0]}+${w}`)) }); room.handle(p, { t: 'enact' }); if (room.phase === 'picking') next(); } };

test('para takıma göre bölünür, iki takımınki eşittir; ulak hakkı kişi sayısına bağlıdır', () => {
  const g = makeRoom(['Ayşe', 'Barış', 'Can']);
  begin(g);
  const { room } = g, team = (t) => room.players.filter((p) => p.team === t), sum = (t) => team(t).reduce((a, p) => a + p.money, 0);
  assert.equal(room.phase, 'plan');
  assert.equal(sum(0), potFor(2));
  assert.equal(sum(1), potFor(2));
  const alone = g.people.find((s) => team(s.p.team).length === 1);
  assert.equal(alone.view.ferman.riders, ridersFor(1));
  const pair = g.people.find((s) => s.p.team !== alone.p.team);
  assert.deepEqual([alone.view.ferman.refill, pair.view.ferman.refill], [RIDER_EVERY / 2, RIDER_EVERY], 'eksik takımın ulağı daha sık gelir');
  room.close();
});

test('plan denetlenir: para, alan, sayı ve bozuk değerler', () => {
  const g = makeRoom(['Ayşe', 'Barış']), [a] = g.people, { room } = g;
  begin(g);
  const mine = () => room.match.plans.get(a.p.id);
  a.say({ t: 'army', units: Array.from({ length: 30 }, () => unit('cannon', 200, 300)) });
  assert.equal(costs(mine()), 1000, 'paranın yettiği kadarı girer');
  a.say({ t: 'army', units: [unit('spear', 1500, -40, [[9999, -9999]])] });
  assert.deepEqual([mine()[0].x, mine()[0].y, mine()[0].path], [ZONE - 30, 36, [[W - 20, 24]]], 'alanın dışına kurulamaz');
  a.say({ t: 'army', units: [unit('ejderha', 100, 100), null, 7, unit('spear', 'x', 3), unit('__proto__', 5, 5), unit('spy', 90, 90, [[1, 2], 'x']), unit('spy', 90, 190, [[NaN, 3]])] });
  assert.deepEqual(mine().map((u) => [u.type, u.path.length]), [['spy', 0], ['spy', 0]]);
  a.say({ t: 'army', units: Array.from({ length: 5 }, (_, i) => unit('merc', 90, 90 + i * 90)) });
  assert.equal(mine().length, MAX_MERCS, 'paralı asker sınırlıdır');
  a.say({ t: 'army', units: [unit('elephant', 90, 90), unit('band', 90, 90, [], { prize: true }), unit('bombard', 90, 90, [], { vet: PRIZE, prize: true })] });
  assert.equal(mine().length, 0, 'özel birlik yalnızca ihaleden alınır');
  a.say({ t: 'army', units: [unit('horse', 90, 90, [], { vet: 0, rank: 3 })] });
  assert.deepEqual([mine()[0].vet, mine()[0].rank], [null, 0], 'olmayan gazi çağrılamaz');
  a.say({ t: 'army', units: 'hepsi' });
  assert.equal(mine().length, 0);
  assert.ok(MAX_UNITS * (60 + MAX_PATH * 12) < 8192, 'en uzun plan tek mesaja sığar');
  room.close();
});

test('düşman planı yollanmaz, takım arkadaşınınki yollanır', () => {
  const g = makeRoom(['Ayşe', 'Barış', 'Can', 'Derya']), { room } = g;
  begin(g);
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
  begin(g);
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
  begin(g);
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
    for (let seed = 1; seed < 40 && seen.size < Object.keys(FERMAN_WHO).length; seed++) {
      const g = makeRoom(['Ayşe'], 3, { map: Object.keys(MAPS)[seed % 8], seed });
      begin(g);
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
  begin(g);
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
  assert.equal(room.phase, 'tender');
  toPlan(g);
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
      assert.equal(room.phase, 'tender');
      toPlan(g);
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
    assert.equal(maps.size, Math.min(room.round, Object.keys(MAPS).length), 'aynı harita, hepsi bitmeden yinelenmez');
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
  for (const m of [{ t: 'buy', item: 'rifle' }, { t: 'c', k: 1, v: 1, c: [] }, { t: 'in', x: 1, y: 0, s: 1 }, { t: 'dash' }, { t: 'ghost', x: 1, y: 1 }, { t: 'order', id: 0, path: [[1, 1]] }, { t: 'army' }, { t: 'bid' }, { t: 'bid', amount: 'x' }, { t: 'bid', amount: 1e999 }, { t: 'bribe' }, { t: 'bribe', id: '__proto__' }, { t: 'bribe', id: 0 }]) a.say(m);
  assert.equal(g.room.phase, 'tender');
  assert.ok(GECIT.sight > 0 && priceOf([]) === 0);
  g.room.close();
});

test('ihale: zarfı yalnızca takımı görür, çok koyan alır ve öder, öbürünün parası kalır', () => {
  const g = makeRoom(['Ayşe', 'Barış', 'Can', 'Derya']), { room } = g;
  g.people[0].say({ t: 'start' });
  const [a, b] = g.people.filter((s) => s.p.team === 0), [c, d] = g.people.filter((s) => s.p.team === 1), { type, floor } = room.match.tender, cash = a.p.money;
  assert.ok(!SHOP.includes(type) && a.view.ferman.tender.type === type);
  a.say({ t: 'bid', amount: 9999 });
  assert.deepEqual(a.bids.at(-1), [[a.p.id, cash / 2], [b.p.id, 0]], 'en çok parasının yarısı');
  b.say({ t: 'bid', amount: 44 }); c.say({ t: 'bid', amount: 110 }); d.say({ t: 'bid', amount: 120 }); c.say({ t: 'bid', amount: -50 }); c.say({ t: 'bid', amount: 110 });
  assert.equal(b.bids.at(-1)[1][1], 40);
  room.sync();
  for (const s of [c, d]) {
    assert.ok(s.bids.every((l) => l.every(([id]) => id === c.p.id || id === d.p.id)));
    assert.ok(s.view.ferman.tender.bids.every(([id]) => id === c.p.id || id === d.p.id));
    assert.ok(!JSON.stringify(s.view).includes(`[${a.p.id},${cash / 2}]`), 'düşmanın zarfı oda bilgisinde de yok');
  }
  a.say({ t: 'ready' });
  a.say({ t: 'bid', amount: 0 });
  assert.equal(room.match.tender.bids.get(a.p.id), cash / 2, 'kapanan zarf değişmez');
  for (const s of [b, c, d]) s.say({ t: 'ready' });
  assert.deepEqual(room.match.tender.result, { sums: [cash / 2 + 40, 230], winner: 0, holder: a.p.id }, 'herkes kapatınca beklenmez');
  assert.deepEqual([a.p.money, b.p.money, c.p.money, d.p.money], [cash / 2, cash - 40, cash, cash]);
  assert.ok(floor <= 230);
  c.say({ t: 'bid', amount: 200 });
  g.next();
  assert.equal(room.phase, 'plan');
  const [prize] = room.match.plans.get(a.p.id);
  assert.deepEqual([prize.type, prize.vet, costs([prize]), room.match.plans.get(b.p.id).length], [type, PRIZE, 0, 0]);
  // Alan onu taşıyabilir, bir taneden çoğaltamaz; almasa da başkası kullanamaz
  a.say({ t: 'army', units: [unit(type, 300, 500, [[700, 500]], { vet: PRIZE }), unit(type, 300, 700, [], { vet: PRIZE }), unit('spear', 200, 200)] });
  assert.deepEqual(room.match.plans.get(a.p.id).map((u) => [u.type, u.y]), [[type, 500], ['spear', 200]]);
  c.say({ t: 'army', units: [unit(type, 300, 500, [], { vet: PRIZE })] });
  assert.equal(room.match.plans.get(c.p.id).length, 0);
  for (const s of g.people) s.say({ t: 'ready' });
  g.next(); room.arena.over = { winner: 0, why: 'seal' }; room.endRound();
  assert.ok(room.players.every((p) => p.vets.every((v) => !TROOPS[v.type].rare)), 'özel birlik tek savaşlıktır');
  room.close();
});

test('ihale: eşitlikte geride olan alır, tabanın altında satılmaz', () => {
  const g = makeRoom(['Ayşe', 'Barış']), { room } = g, at = (team) => g.people.find((s) => s.p.team === team);
  g.people[0].say({ t: 'start' });
  const { floor } = room.match.tender, cash = at(0).p.money;
  room.match.wins = [1, 0];
  for (const s of g.people) s.say({ t: 'bid', amount: floor + 10 });
  g.next();
  assert.equal(room.match.tender.result.winner, 1);
  assert.deepEqual([at(0).p.money, at(1).p.money], [cash, cash - floor - 10]);
  room.close();
  const k = makeRoom(['Ayşe', 'Barış']);
  k.people[0].say({ t: 'start' });
  k.people[0].say({ t: 'bid', amount: k.room.match.tender.floor - 10 });
  k.next();
  assert.deepEqual([k.room.match.tender.result.winner, k.people[0].p.money, k.people[0].p.vets.length], [null, potFor(1), 0]);
  k.room.close();
});

test('eksilen ulağın yerine belli sürede bir yenisi gelir, stok aşılmaz', () => {
  const f = new Field({ armies: [[unit('spear', 300, 300, [], { owner: 1 }), unit('spear', 300, 600, [], { owner: 1 })], [unit('spear', 1500, 850, [], { owner: 2 })]], land: FLAT, seed: 2, rng: dice(4), riders: [[1, 3], [2, 3]], refill: new Map([[1, RIDER_EVERY], [2, RIDER_EVERY]]), players: [{ id: 1, team: 0 }, { id: 2, team: 1 }] });
  run(f, 20);
  assert.equal(f.rights.get(1), 3, 'dolu stok artmaz');
  f.hold = [0, 0];
  assert.ok(f.command(1, 0, [[300, 320]]) && f.command(1, 0, [[300, 340]]));
  assert.equal(f.rights.get(1), 1);
  f.events.length = 0;
  run(f, RIDER_EVERY - 0.5); assert.equal(f.rights.get(1), 1);
  run(f, 1); assert.equal(f.rights.get(1), 2);
  const view = (t) => f.view(t, { tour: 1 }).e.filter((e) => e[0] === 'rider');
  assert.deepEqual([view(0), view(1)], [[['rider', 1]], []], 'düşman, ulağın geldiğini duymaz');
  run(f, RIDER_EVERY); assert.equal(f.rights.get(1), 3);
  run(f, RIDER_EVERY); assert.equal(f.rights.get(1), 3);
  assert.equal(f.rights.get(2), 3);
});

// Karşısında bir paralı asker bölüğü duran, savaşı başlamış oda
function hired({ map = 'bozkir', mercX = 480 } = {}) {
  const g = makeRoom(['Ayşe', 'Barış'], 0, { map }), { room } = g, [left, right] = [0, 1].map((t) => g.people.find((s) => s.p.team === t));
  begin(g);
  left.say({ t: 'army', units: [unit('spear', 300, 450)] });
  right.say({ t: 'army', units: [unit('merc', mercX, 450), unit('shield', 100, 100)] });
  for (const s of [left, right]) s.say({ t: 'ready' });
  g.next();
  room.arena.hold = [0, 0];
  return { g, room, left, right, merc: room.arena.units.find((u) => u.type === 'merc'), step: (s) => { for (let i = 0; i < s / TICK; i++) { room.arena.step(); room.match.send(); } } };
}

test('paralı asker: kese varınca taraf değiştirir, düşmanın elinde kayıp sayılır', () => {
  const { room, left, right, merc, step } = hired(), price = TROOPS.merc.price + RAISE, cash = left.p.money;
  assert.equal(right.p.money, potFor(1) - TROOPS.merc.price - TROOPS.shield.price);
  right.say({ t: 'bribe', id: merc.id });
  assert.equal(room.arena.couriers.length, 0, 'kendi askerine kese yollanmaz');
  left.p.money = price - 10; left.say({ t: 'bribe', id: merc.id });
  assert.match(left.toasts.at(-1), /Kasanda/);
  left.p.money = cash;
  left.say({ t: 'bribe', id: 0 });
  assert.equal(room.arena.couriers.length, 0, 'maaşlı asker satılmaz');
  left.say({ t: 'bribe', id: merc.id });
  assert.deepEqual([left.p.money, room.arena.couriers[0].purse, room.arena.rights.get(left.p.id)], [cash - price, price, 2]);
  for (let i = 0; i < 40 && merc.owner !== left.p.id; i++) step(0.5);
  assert.deepEqual([merc.owner, merc.side, merc.home, merc.fee, merc.first], [left.p.id, 0, 0, price, right.p.id]);
  assert.ok(left.frames.concat(right.frames).some((f) => f.e.some((e) => e[0] === 'sold')));
  // Yeni patronu emir verebilir, eskisi veremez; parasını yeni alan hemen satılmaz
  right.p.money = 900; right.say({ t: 'bribe', id: merc.id });
  assert.match(right.toasts.at(-1), /yeni aldı/);
  right.say({ t: 'order', id: merc.id, path: [[400, 300]] });
  assert.ok(!room.arena.couriers.some((c) => c.side === 1));
  step(LOYAL);
  right.say({ t: 'bribe', id: merc.id });
  assert.equal(right.p.money, 900 - price - RAISE, 'her satışta fiyat artar');
  room.arena.over = { winner: 0, why: 'time' };
  room.endRound();
  assert.equal(right.p.money, 900 + SPOILS, 'yoldaki kese geri döner');
  assert.ok([left, right].every((s) => s.p.vets.every((v) => v.type !== 'merc')), 'paralı asker gazi olmaz');
  assert.equal(room.last.loser, right.p.id);
  room.close();
});

test('paralı asker: ulak vurulursa kese düşmana kalır, asker yerinde durur', () => {
  const { room, left, right, merc, step } = hired(), price = TROOPS.merc.price + RAISE, cash = [left.p.money, right.p.money];
  left.say({ t: 'bribe', id: merc.id });
  step(0.5);
  room.arena.wound(room.arena.couriers[0], 9);
  step(0.2);
  assert.deepEqual([left.p.money, right.p.money, merc.owner], [cash[0] - price, cash[1] + price, right.p.id]);
  room.close();
});

test('gece görünmeyen paralı asker, kese denemesiyle de belli olmaz', () => {
  const { room, left, merc } = hired({ map: 'gecit', mercX: 100 }), said = left.toasts.length;
  assert.ok(merc.hidden);
  left.say({ t: 'bribe', id: merc.id });
  left.p.money = 0; left.say({ t: 'bribe', id: merc.id });
  assert.deepEqual([left.toasts.length, room.arena.couriers.length], [said, 0]);
  room.close();
});

test('takım işareti planda ve savaşta takıma gider, karşı komutan görmez, ihalede konmaz', () => {
  const g = makeRoom(['Ayşe', 'Barış', 'Can', 'Ece']);
  g.people[0].say({ t: 'start' });
  assert.equal(g.room.phase, 'tender');
  g.people[0].say({ t: 'mark', x: 10, y: 10 });
  toPlan(g);
  const [a] = g.people, mates = g.people.filter((s) => s.p.team === a.p.team), foes = g.people.filter((s) => s.p.team !== a.p.team);
  a.say({ t: 'mark', x: W + 500, y: 120.6 });
  assert.ok(mates.every((s) => s.marks.length === 1 && s.marks[0].x === W && s.marks[0].y === 121 && s.marks[0].foe === false));
  assert.ok(foes.every((s) => s.marks.length === 0));
  g.room.close();
});

test('ölümüne diren emri ulakla gider, takım görür, o bölük gazi olmaz', () => {
  const g = makeRoom(['Ayşe', 'Barış']), [a, b] = g.people;
  begin(g);
  a.say({ t: 'army', units: [unit('spear', 160, 450), unit('shield', 200, 300)] });
  b.say({ t: 'army', units: [unit('spear', 160, 450)] });
  a.say({ t: 'ready' }); b.say({ t: 'ready' });
  assert.equal(g.room.phase, 'countdown');
  const f = g.room.arena, [spear, shield] = f.units.filter((u) => u.owner === a.p.id), foe = f.units.find((u) => u.owner === b.p.id);
  a.say({ t: 'stand', id: spear.id });
  assert.equal(f.couriers.length, 0, 'geri sayımda emir yok');
  g.room.phase = 'playing';
  b.say({ t: 'stand', id: spear.id });
  a.say({ t: 'stand', id: foe.id });
  a.say({ t: 'stand', id: 'x' });
  assert.equal(f.couriers.length, 0, 'yalnızca kendi bölüğüne');
  const had = a.view.ferman.riders;
  a.say({ t: 'stand', id: spear.id });
  assert.deepEqual([f.couriers.length, a.view.ferman.riders, a.view.ferman.vow, b.view.ferman.vow], [1, had - 1, true, false]);
  a.say({ t: 'stand', id: shield.id });
  assert.match(a.toasts.at(-1), /tek bölüğe/);
  for (let i = 0; i < 240 && !spear.oath; i++) f.step();
  assert.ok(spear.oath);
  const shown = decodeWar(new DataView(encodeWar(f.view(a.p.team, { tour: 1 })).buffer)).s.units.find((u) => u.id === spear.id);
  assert.deepEqual([shown.oath, shown.shaky], [true, false]);
  a.say({ t: 'order', id: spear.id, path: [[800, 450]] });
  assert.match(a.toasts.at(-1), /ölümüne direniyor/);
  f.do_panic(spear); f.do_panic(shield);
  assert.deepEqual([spear.mode, shield.mode], ['hold', 'rout'], 'korkutan yasa da kaçıramaz');
  Object.assign(shield, { mode: 'hold', morale: 100 });
  f.over = { winner: a.p.team, why: 'seal' };
  g.room.endRound();
  assert.deepEqual(a.p.vets.map((v) => v.type), ['shield']);
  g.room.close();
});

test('mahalleden gelinince yolculuk ihaleye eklenir, savaşın kaydı tutulur ve maç sonunda hepsi verilir', () => {
  const g = makeRoom(['Ayşe', 'Barış', 'Can']), { room } = g, [a] = g.people, spans = [], step = room.setPhase;
  room.setPhase = function (phase, ms, next) { spans.push([phase, ms]); step.call(this, phase, ms, next); };
  a.say({ t: 'start' });
  const { tender, ride, warEnd } = room.timing;
  assert.deepEqual(spans.at(-1), ['tender', tender + ride]);
  toPlan(g); g.next(); if (room.phase === 'countdown') g.next();
  assert.equal(room.phase, 'playing');
  battle(room);
  assert.deepEqual(spans.at(-1), ['roundEnd', warEnd]);
  const { tale } = room.last, shown = a.view.last.tale;
  assert.deepEqual([tale.n, tale.map, tale.winner, tale.why], [1, 'ada', room.last.winner, room.last.why]);
  assert.deepEqual(shown, tale, 'herkes aynı yaprağı görür');
  assert.equal(a.view.ferman.tales, null, 'kitap maç sonuna kadar kapalı');
  for (const s of [0, 1]) {
    assert.equal(tale.armies[s].reduce((n, [, , total]) => n + total, 0), room.last.fallen[s][1], 'yapraktaki ordu savaştaki kadar');
    const fled = room.arena.men.filter((m) => m.u.home === s && m.u.mode === 'gone' && m.hp > 0).length; // haritadan kaçan ayakta sayılmaz
    assert.equal(tale.armies[s].reduce((n, [, left]) => n + left, 0), room.last.fallen[s][1] - room.last.fallen[s][0] - fled);
    assert.equal(tale.chiefs[s].length, room.players.filter((p) => p.team === s).length);
  }
  assert.equal(tale.chiefs.flat().reduce((n, c) => n + c.kills, 0), room.players.reduce((n, p) => n + p.score, 0));
  pickLaw(g);
  assert.deepEqual([room.phase, spans.at(-1)[1]], ['tender', tender], 'yol yalnızca ilk savaşta');
  room.finish();
  assert.deepEqual(a.view.ferman.tales.map((t) => t.n), [1]);
  a.say({ t: 'start' }); // kitaptan tekrar oyna: herkes zaten yerinde
  assert.deepEqual(spans.at(-1), ['tender', tender]);
  assert.equal(room.match.tales.length, 0, 'yeni maçın kitabı boş başlar');
  room.close();
});

test('pes etmek: tek komutan hemen, iki komutan birlikte; düşman isteği görmez, savaş düşmanın olur', () => {
  const g = makeRoom(['Ayşe', 'Barış', 'Can']); begin(g);
  const { room } = g, alone = g.people.find((s) => room.players.filter((p) => p.team === s.p.team).length === 1), [x, y] = g.people.filter((s) => s !== alone);
  x.say({ t: 'yield' }); assert.equal(room.phase, 'plan', 'yalnızca savaşta');
  room.match.deploy(); room.phase = 'playing'; room.sync();
  assert.deepEqual([x.view.ferman.chiefs, alone.view.ferman.chiefs], [2, 1]);
  x.say({ t: 'yield' });
  assert.deepEqual([room.arena.over, y.view.ferman.white, alone.view.ferman.white], [null, [x.p.id], []]);
  assert.ok(y.toasts.some((t) => /pes etmek istiyor/.test(t)) && !alone.toasts.some((t) => /pes/.test(t)), 'yalnızca takım arkadaşı duyar');
  x.say({ t: 'yield' }); assert.deepEqual(y.view.ferman.white, [], 'vazgeçilir');
  x.say({ t: 'yield' }); y.say({ t: 'yield' });
  assert.deepEqual(room.arena.over, { winner: alone.p.team, why: 'yield' });
  room.endRound();
  assert.deepEqual([room.phase, room.match.wins[alone.p.team], room.last.why, room.last.tale.why], ['roundEnd', 1, 'yield', 'yield']);
  assert.ok([x.p.id, y.p.id].includes(room.last.loser), 'yasayı pes eden taraf yazar');
  g.next(); assert.equal(room.phase, 'picking', 'maç sürer');
  // Sonraki savaşta istekler silinir, tek komutan tek başına pes eder
  room.match.wins = [0, 0]; room.nextRound(); toPlan(g); room.match.deploy(); room.phase = 'playing'; room.sync();
  assert.deepEqual(x.view.ferman.white, []);
  alone.say({ t: 'yield' }); assert.deepEqual(room.arena.over, { winner: x.p.team, why: 'yield' });
  room.close();
});
