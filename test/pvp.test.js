import test from 'node:test';
import assert from 'node:assert/strict';
import { Room } from '../server/room.js';
import { MONEY, WIN_ROUNDS } from '../public/pvp.js';
import { decode } from '../public/wire.js';

// Süreleri elle ilerletilen oda. next() sıradaki aşamaya geçirir.
function makeRoom(names, bots = 0) {
  const room = new Room('TEST');
  room.setPhase = function (phase, ms, next) { this.phase = phase; this.pending = next ?? null; this.phaseEndsAt = null; };
  room.runLoop = () => {};
  const people = names.map((name) => {
    const seat = { name, frames: [], toasts: [], marks: [], view: null };
    seat.p = room.addPlayer(name, { send: (d) => {
      if (typeof d !== 'string') return seat.frames.push(decode(d));
      const m = JSON.parse(d);
      if (m.t === 'room') seat.view = m;
      if (m.t === 'toast') seat.toasts.push(m.text);
      if (m.t === 'mark') seat.marks.push(m);
    } });
    seat.say = (m) => room.handle(seat.p, m);
    return seat;
  });
  for (let i = 0; i < bots; i++) room.addBot();
  return { room, people, next: () => { const f = room.pending; room.pending = null; f(); } };
}

// team'i eler; yasa yazılana kadar götürür
function lose({ room, next }, team, killer = null) {
  for (const f of room.arena.squad(team)) room.arena.hurt(f, 999, { by: killer, how: 'rifle' });
  for (const f of room.arena.falls) room.pvp.fall(f);
  room.arena.checkOver([1, 1]);
  room.endRound();
  next();
}

test('modu, haritayı ve takımları lobide oda sahibi belirler', () => {
  const g = makeRoom(['Ayşe', 'Barış', 'Can']), [a, b] = g.people;
  assert.equal(g.room.mode, 'klasik');
  b.say({ t: 'mode', mode: 'pvp' });
  assert.equal(g.room.mode, 'klasik', 'sahip olmayan değiştiremez');
  a.say({ t: 'mode', mode: 'yok' });
  assert.equal(g.room.mode, 'klasik');
  a.say({ t: 'mode', mode: 'pvp' });
  a.say({ t: 'map', map: 'arsiv' });
  assert.deepEqual([b.view.mode, b.view.map], ['pvp', 'arsiv']);
  const team = b.p.team;
  b.say({ t: 'team' });
  assert.equal(b.p.team, 1 - team);
  b.say({ t: 'team', id: a.p.id });
  assert.equal(a.view.players.find((p) => p.id === a.p.id).team, a.p.team);
  a.say({ t: 'start' });
  assert.equal(g.room.phase, 'buy');
  assert.equal(g.room.pvp.map, 'arsiv');
  a.say({ t: 'mode', mode: 'klasik' });
  assert.equal(g.room.mode, 'pvp', 'maç sırasında değişmez');
  g.room.close();
});

test('mağaza: para yetmezse alınmaz, ikinci basış iade eder, silah yer değiştirir', () => {
  const g = makeRoom(['Ayşe', 'Barış']), [a, b] = g.people;
  a.say({ t: 'mode', mode: 'pvp' });
  a.say({ t: 'start' });
  assert.equal(a.p.money, MONEY.start);
  a.say({ t: 'buy', item: 'rifle' });
  assert.equal(a.p.money, MONEY.start);
  assert.match(a.toasts.at(-1), /yetmiyor/);
  for (const item of ['pistol', 'yok', '__proto__', 'constructor', null, {}]) a.say({ t: 'buy', item });
  assert.equal(a.p.money, MONEY.start);
  a.p.money = 5000;
  a.say({ t: 'buy', item: 'smg' });
  a.say({ t: 'buy', item: 'rifle' });
  assert.equal(a.p.money, 5000 - 2900, 'makinelinin parası geri geldi');
  assert.equal(g.room.arena.byId.get(a.p.id).guns[0], 'rifle');
  a.say({ t: 'buy', item: 'rifle' });
  assert.equal(a.p.money, 5000);
  assert.equal(g.room.arena.byId.get(a.p.id).guns[0], null);
  assert.equal(b.view.players.find((p) => p.id === a.p.id).money, null, 'düşmanın parası görünmez');
  a.say({ t: 'ready' });
  assert.equal(g.room.phase, 'buy');
  b.say({ t: 'ready' });
  assert.equal(g.room.phase, 'countdown', 'herkes hazır olunca beklenmez');
  a.say({ t: 'buy', item: 'smg' });
  assert.equal(a.p.money, 5000, 'alışveriş kapandı');
  g.room.close();
});

test('tur sonu: para, eşya, yasayı yazan ve eski moda ait mesajlar', () => {
  const g = makeRoom(['Ayşe', 'Barış', 'Can', 'Derya']), [a] = g.people;
  a.say({ t: 'mode', mode: 'pvp' });
  g.people.forEach((s, i) => { s.p.team = i % 2; });
  a.say({ t: 'start' });
  a.p.money = 4000;
  a.say({ t: 'buy', item: 'rifle' });
  g.next(); g.next();
  assert.equal(g.room.phase, 'playing');
  for (const m of [{ t: 'dash' }, { t: 'ghost', x: 1, y: 0 }, { t: 'in', x: 1, y: 0 }, { t: 'bet', on: 2 }]) for (const s of g.people) s.say(m);
  const firstOut = g.room.arena.squad(1)[0].id, money = a.p.money;
  lose(g, 1, a.p.id);
  assert.equal(g.room.pvp.wins[0], 1);
  assert.equal(a.p.money, money + 2 * MONEY.kill + MONEY.win);
  assert.equal(a.p.kit.gun, 'rifle', 'hayatta kalanın silahı durur');
  assert.deepEqual(g.room.find(firstOut).kit, {});
  assert.equal(g.room.phase, 'picking');
  assert.equal(g.room.pick.by, firstOut, 'kaybeden takımdan ilk düşen yazar');
  g.room.close();
});

test('botlarla bütün maç gazeteye kadar gider, sonra klasik mod eskisi gibi başlar', () => {
  const g = makeRoom(['Ayşe'], 5), [a] = g.people;
  a.say({ t: 'mode', mode: 'pvp' });
  a.say({ t: 'start' });
  let laws = 0;
  for (let i = 0; i < 400 && g.room.phase !== 'final'; i++) {
    if (g.room.phase === 'playing') {
      const { arena } = g.room;
      arena.byId.get(a.p.id).bot = true;
      let seen = 0;
      while (!arena.over) { arena.step(); if (arena.tick % 6 === 0) g.room.pvp.send(); for (const f of arena.falls.slice(seen)) g.room.pvp.fall(f); seen = arena.falls.length; }
      g.room.endRound();
    }
    laws = Math.max(laws, g.room.rules.length);
    g.next();
  }
  assert.equal(g.room.phase, 'final');
  assert.ok(Math.max(...g.room.pvp.wins) === WIN_ROUNDS && laws > 0);
  assert.ok(a.view.gazette && a.frames.length > 100 && a.frames.every((f) => f.battle));
  a.say({ t: 'lobby' });
  a.say({ t: 'mode', mode: 'klasik' });
  a.say({ t: 'start' });
  assert.deepEqual([g.room.phase, g.room.pvp, g.room.rules.length], ['countdown', null, 0]);
  assert.ok(g.room.arena.pressDash, 'klasik arena kuruldu');
  g.room.close();
});

test('takımı boşalan yere bot geçer, tek insan kalınca lobiye döner', () => {
  const g = makeRoom(['Ayşe', 'Barış', 'Can']), [a, b, c] = g.people;
  a.say({ t: 'mode', mode: 'pvp' });
  a.p.team = 0; b.p.team = 1; c.p.team = 0;
  a.say({ t: 'start' });
  g.next(); g.next();
  g.room.remove(b.p);
  if (g.room.phase === 'playing') lose(g, 1);
  if (g.room.phase === 'picking') g.room.enactRandom();
  for (let i = 0; i < 5 && g.room.phase !== 'buy'; i++) g.next();
  assert.equal(g.room.phase, 'buy');
  assert.deepEqual(g.room.players.map((p) => [p.team, p.bot]), [[0, false], [0, false], [1, true]]);
  g.room.remove(c.p);
  g.next(); g.next();
  if (g.room.phase === 'playing') lose(g, 1 - a.p.team);
  for (let i = 0; i < 6 && g.room.phase !== 'lobby'; i++) { if (g.room.phase === 'picking') g.room.enactRandom(); else g.next(); }
  assert.equal(g.room.phase, 'lobby');
  g.room.close();
});

test('takım işaretini yalnızca takım görür; düşen koyamaz, art arda basılamaz, harita dışına çıkmaz', () => {
  const g = makeRoom(['Ayşe', 'Barış', 'Can', 'Ece']), [a, b, c, d] = g.people;
  a.say({ t: 'mode', mode: 'pvp' });
  g.people.forEach((s, i) => { s.p.team = i % 2; });
  a.say({ t: 'mark', x: 0, y: 0 });
  a.say({ t: 'start' });
  a.say({ t: 'mark', x: 0, y: 0 });
  assert.equal(a.marks.length, 0, 'lobide ve alışverişte işaret yok');
  g.next(); g.next();
  assert.equal(g.room.phase, 'playing');
  a.say({ t: 'mark', x: 99999, y: -40.4, foe: true });
  assert.deepEqual(c.marks, [{ t: 'mark', id: a.p.id, x: g.room.arena.map.w / 2, y: -40, foe: true }]);
  assert.deepEqual([a.marks.length, b.marks.length, d.marks.length], [1, 0, 0]);
  a.say({ t: 'mark', x: 1, y: 1 });
  assert.equal(c.marks.length, 1, 'hemen ardından bir daha konmaz');
  for (const m of [{ x: 'a', y: 1 }, { x: null, y: 2 }, {}]) b.say({ t: 'mark', ...m });
  assert.equal(d.marks.length, 0);
  g.room.arena.hurt(g.room.arena.byId.get(b.p.id), 9999, { how: 'zone' });
  b.say({ t: 'mark', x: 1, y: 1 });
  assert.equal(d.marks.length, 0, 'düşen işaret koyamaz');
  g.room.close();
});

test('mahalleden gelinince yolculuk alışverişe eklenir, tur sonunda olay yerine süre kalır', () => {
  const game = makeRoom(['Ayşe', 'Barış', 'Can', 'Derya']), { room } = game, spans = [], step = room.setPhase;
  room.setPhase = function (phase, ms, next) { spans.push([phase, ms]); step.call(this, phase, ms, next); };
  room.handle(room.players[0], { t: 'mode', mode: 'pvp' });
  room.begin();
  const { buy, buyFirst, ride, crime, roundEndPlain } = room.timing;
  assert.deepEqual(spans.at(-1), ['buy', buyFirst + ride]);
  room.match.countdown();
  game.next();
  lose(game, 0);
  assert.ok(spans.find(([phase]) => phase === 'roundEnd')[1] >= roundEndPlain + crime);
  const later = spans.filter(([phase]) => phase === 'buy').at(-1);
  if (room.round > 1) assert.equal(later[1], buy, 'yol yalnızca ilk turda');
  room.finish();
  room.begin(); // gazeteden tekrar oyna: herkes zaten yerinde
  assert.deepEqual(spans.at(-1), ['buy', buyFirst]);
});

test('ilk turun alışverişi kısadır, sonrakiler tam sürer', () => {
  const g = makeRoom(['Ali', 'Veli']), { room } = g, spans = [], set = room.setPhase;
  room.setPhase = function (phase, ms, next) { if (phase === 'buy') spans.push(ms); set.call(this, phase, ms, next); };
  room.handle(g.people[0].p, { t: 'mode', mode: 'pvp' }); room.begin(); assert.deepEqual(spans, [room.timing.buyFirst + room.timing.ride]);
  room.round = 2; assert.equal(room.pvp.armTime, room.timing.buy);
  room.timing.buy = 5; room.round = 1; assert.equal(room.pvp.armTime, 5);
});
