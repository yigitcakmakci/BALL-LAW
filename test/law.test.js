import test from 'node:test';
import assert from 'node:assert/strict';
import { Room } from '../server/room.js';
import { MODES, lawless } from '../public/modes.js';
import { verses } from '../public/panayir/mani.js';

// Saatler elle ilerletilir
function table(options = {}, people = ['Ayşe', 'Barış', 'Can', 'Derya']) {
  const room = new Room('LAWS', options);
  room.setPhase = function (phase, ms, next) { this.phase = phase; this.next = next ?? null; this.phaseEndsAt = ms ? Date.now() + ms : 0; };
  room.runLoop = () => {};
  const crew = people.map((name) => { const p = room.addPlayer(name); p.send = (d) => { if (typeof d !== 'string') return; const m = JSON.parse(d); if (m.t === 'room') p.view = m; }; return p; });
  return { room, crew, on: (p, m) => room.handle(p, m) };
}

test('LAW açık başlar, yalnızca oda sahibi ve yalnızca lobide değiştirir', () => {
  const { room, crew: [a, b], on } = table();
  room.sync();
  assert.deepEqual([room.law, a.view.law, room.rounds], [true, true, 10]);
  on(b, { t: 'law', on: false });
  assert.equal(room.law, true, 'misafir kapatamaz');
  for (const bad of [undefined, null, 0, 'kapali', {}]) on(a, { t: 'law', on: bad });
  assert.equal(room.law, true);
  on(a, { t: 'law', on: false });
  assert.deepEqual([room.law, b.view.law, b.view.rounds], [false, false, 6]);
  on(a, { t: 'start' });
  on(a, { t: 'law', on: true });
  assert.equal(room.law, false, 'maç başlayınca kilitlenir');
  room.finish();
  on(a, { t: 'law', on: true });
  assert.equal(room.law, false, 'gazetede de değişmez');
  on(a, { t: 'lobby' });
  assert.equal(room.law, false, 'seçim sonraki maçta da durur');
  on(a, { t: 'law', on: true });
  assert.deepEqual([room.law, room.rounds], [true, 10]);
  room.close();
});

test('oyun gecesinde ilk maçtan sonra LAW değişmez', () => {
  const { room, crew: [a], on } = table();
  on(a, { t: 'evening', goal: 3 });
  on(a, { t: 'law', on: false });
  on(a, { t: 'start' });
  for (const p of room.players) p.played = 1;
  room.finish(); on(a, { t: 'lobby' });
  assert.ok(room.phase === 'lobby' && room.evening.matches.length === 1);
  on(a, { t: 'law', on: true });
  room.closePoll();
  on(a, { t: 'law', on: true });
  assert.equal(room.law, false);
  room.close();
});

test('SUMO yasasız altı tur sürer, araya yasa yazımı girmez', () => {
  const { room, crew: [a], on } = table();
  on(a, { t: 'law', on: false }); on(a, { t: 'start' });
  assert.equal(room.shapes.length, 6);
  for (let n = 1; n <= 6; n++) {
    assert.deepEqual([room.phase, room.round], ['countdown', n]);
    room.play();
    room.arena.order.push(...room.players.map((p) => p.id));
    room.endRound();
    assert.equal(room.phase, 'roundEnd');
    room.next();
  }
  assert.deepEqual([room.phase, room.history.length, room.gazette.items.some((q) => /yasa(?!k)/i.test(q.text))], ['final', 0, false]);
  room.close();
});

test('hiçbir modda yasa yazılmaz, SON DURAK üç sefere iner', () => {
  for (const mode of Object.keys(MODES)) {
    const { room, crew: [a], on } = table();
    on(a, { t: 'mode', mode }); on(a, { t: 'law', on: false }); on(a, { t: 'start' });
    if (mode === 'durak') assert.equal(a.view.rounds, 3);
    if (mode === 'hisar') assert.equal(room.match.rounds, 6);
    const { round } = room;
    room.hearCases(() => room.startPick(room.players.map((p) => p.id))); // turun bitişi her modda buradan geçer
    assert.ok(!['picking', 'court', 'lobby'].includes(room.phase), `${mode}: ${room.phase}`);
    assert.deepEqual([room.round, room.pick, room.rules], [round + 1, null, []], mode);
    room.close();
  }
  const { room, crew: [a], on } = table();
  on(a, { t: 'mode', mode: 'durak' }); on(a, { t: 'start' });
  assert.equal(a.view.rounds, 5, 'yasalı sefer sayısı değişmez');
  room.close();
});

test('yasasız anlatımda yasa cümlesi kalmaz, yasak kalır', () => {
  assert.equal(lawless('İki takım, bir top, bir hakem. Golü yiyen takım yasa yazar.'), 'İki takım, bir top, bir hakem.');
  assert.equal(lawless('Fazlası ayakta gider ve yasaktır.'), 'Fazlası ayakta gider ve yasaktır.');
  assert.equal(lawless('İlk düşen, oyuna yasa yazar'), '');
  for (const m of Object.values(MODES)) assert.ok(lawless(m.hint), m.name);
  const folk = Array.from({ length: 8 }, (_, i) => ({ id: i + 1, bot: false }));
  for (let k = 0; k < 60; k++) assert.ok(!JSON.stringify(verses(folk, {}, Math.random, false)).includes('yasa'));
});
