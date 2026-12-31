// Torba: lobide "Ne çıkarsa", bir tür ya da tek oyun
import test from 'node:test';
import assert from 'node:assert/strict';
import { Room } from '../server/room.js';
import { Hall } from '../server/hall.js';
import { KINDS, MODES, gamesOf, scopeOf } from '../public/modes.js';
import { BOARDING } from '../public/town/rules.js';

const TICK = 1 / 60, dice = (seed) => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
const open = (seed = 3) => {
  const room = new Room('TEST', { rng: dice(seed) }), seat = {}; room.setPhase = function (phase) { this.phase = phase; }; room.runLoop = () => {};
  const p = room.addPlayer('Ayşe', { send: (d) => { if (typeof d === 'string') { const m = JSON.parse(d); if (m.t === 'room') seat.view = m; } } }); room.addPlayer('Can', { send: () => {} });
  return { room, p, seat, can: room.players[1] };
};

test('torba: hepsi, bir tür; saçma seçim kabul edilmez', () => {
  assert.deepEqual(scopeOf('hepsi'), Object.keys(MODES)); assert.deepEqual(scopeOf('spor'), gamesOf('spor'));
  for (const bad of ['tek', 'toString', undefined, null, 5]) assert.deepEqual(scopeOf(bad), []);
  const { room, p, can, seat } = open();
  room.handle(can, { t: 'scope', scope: 'hepsi' }); assert.equal(room.scope, 'tek', 'yalnızca oda sahibi seçer');
  room.handle(p, { t: 'scope', scope: 'taht' }); assert.equal(room.scope, 'tek');
  room.handle(p, { t: 'scope', scope: 'spor' }); assert.equal(seat.view.scope, 'spor');
  room.handle(p, { t: 'mode', mode: room.mode }); assert.equal(seat.view.scope, 'tek', 'aynı oyunun kartına basmak da onu seçer');
});

test('hepsi oynanmadan aynı oyun çıkmaz, tur değişirken de üst üste gelmez', () => {
  for (const scope of ['hepsi', ...Object.keys(KINDS)]) {
    const { room, p } = open(11), all = scopeOf(scope), out = []; room.handle(p, { t: 'scope', scope });
    for (let i = 0; i < all.length * 3; i++) { room.draw(); out.push(room.mode); }
    assert.deepEqual(out.slice(0, all.length).sort(), [...all].sort(), scope);
    for (let i = 1; i < out.length; i++) assert.notEqual(out[i], out[i - 1], scope);
  }
});

test('Oyna torbadan çeker, "aynısı" çekmez, gecede sonrakiler oylanır', () => {
  const { room, p, seat } = open(5); room.handle(p, { t: 'scope', scope: 'spor' }); room.handle(p, { t: 'start' });
  const first = room.mode; assert.ok(gamesOf('spor').includes(first)); assert.notEqual(room.phase, 'lobby');
  room.match = null; room.phase = 'final'; room.handle(p, { t: 'start', same: true }); assert.equal(room.mode, first);
  room.match = null; room.phase = 'final'; room.handle(p, { t: 'start' }); assert.notEqual(room.mode, first); assert.ok(gamesOf('spor').includes(room.mode));
  const night = open(5); night.room.handle(night.p, { t: 'evening', goal: 3 }); night.room.handle(night.p, { t: 'scope', scope: 'spor' }); assert.equal(night.seat.view.scope, 'spor');
  night.room.evening.matches.push({ mode: 'klasik' }); night.room.sync(); assert.equal(night.seat.view.scope, 'tek'); assert.equal(night.room.lucky, false);
  assert.ok(seat.view);
});

test('E ile olduğu yerden binilir; insanlar binince botlar beklenmez', () => {
  const ride = (eager) => {
    const hall = new Hall({ rng: dice(7) }); hall.meet([{ id: 1, name: 'A', color: 0, team: 0, bot: false }, { id: 2, name: 'B', color: 1, team: 1, bot: false }, { id: 3, name: 'Bot', color: 2, team: 0, bot: true }], []);
    hall.launch('klasik'); if (eager) { hall.act(1); hall.act(2); }
    for (let t = 0; t < 60; t += TICK) { hall.step(); const gone = hall.events.some((e) => e[0] === 'launched'); if (gone) return t; hall.events.length = 0; }
    return Infinity;
  };
  const quick = ride(true), slow = ride(false);
  assert.ok(quick < 12, `${quick.toFixed(1)} sn`); assert.ok(slow < BOARDING + 14 && slow > quick + 5, `${slow.toFixed(1)} sn`);
});

test('her oyundan her oyuna gazeteden geçilir, iki kişiyle de', () => {
  for (const from of Object.keys(MODES)) for (const to of Object.keys(MODES)) {
    const { room, p } = open(9); room.handle(p, { t: 'mode', mode: from }); room.handle(p, { t: 'start' });
    room.phase = 'final'; room.mode = to; assert.doesNotThrow(() => room.start(p), `${from} -> ${to}`); assert.equal(room.mode, to); room.close();
  }
});
