import test from 'node:test';
import assert from 'node:assert/strict';
import { Room } from '../server/room.js';

// Gerçek saatlerle ama hiçbir evre kendiliğinden geçmeden: süreler çok uzun
function table(names, { mode = 'klasik', bots = 0 } = {}) {
  const room = new Room('BOZ', { rng: () => 0.4 }), views = new Map(), toasts = new Map();
  const crew = names.map((name) => { let id = 0; const p = room.addPlayer(name, { send: (d) => { if (typeof d !== 'string') return; const m = JSON.parse(d); if (m.t === 'room') views.set(id, m); if (m.t === 'toast') toasts.set(id, [...(toasts.get(id) ?? []), m.text]); } }); id = p.id; return p; });
  for (let i = 0; i < bots; i++) room.addBot();
  room.handle(crew[0], { t: 'mode', mode });
  const on = (p, t, more) => room.handle(p, { t, ...more });
  return { room, crew, on, view: (p) => views.get(p.id), told: (p) => toasts.get(p.id) ?? [] };
}

test('oda sahibi her modda, her evrede maçı bozar; yeni maç temiz başlar', () => {
  for (const mode of ['klasik', 'pvp', 'ferman']) {
    const { room, crew: [a], on, view } = table(['Ayşe', 'Barış'], { mode, bots: 2 });
    on(a, 'halt'); assert.equal(room.phase, 'lobby', 'lobide etkisiz');
    const stop = (when) => { assert.ok(!['lobby', 'final'].includes(room.phase), when); on(a, 'halt'); assert.deepEqual([room.phase, room.arena, room.match, room.rules.length, room.phaseEndsAt, room.loop?._destroyed ?? true, view(a).notice], ['lobby', null, null, 0, 0, true, 'Ayşe maçı bozdu.'], `${mode}, ${when}`); };
    on(a, 'start'); stop('başlarken');
    on(a, 'start');
    if (mode === 'pvp') room.match.deploy?.(); if (mode === 'ferman') { room.match.openPlan?.(); room.match.deploy(); }
    if (room.phase !== 'countdown') room.setPhase('countdown', 0);
    if (room.arena) { room.play(); stop('oynarken'); } else stop('hazırlıkta');
    on(a, 'start'); room.startPick(room.players.map((p) => p.id)); stop('yasa yazılırken');
    on(a, 'start'); assert.deepEqual([room.round, room.history.length, room.quits.size], [1, 0, 0]);
    room.close();
  }
});

test('öbürleri ister: bağlı insanların yarısından çoğu isteyince bozulur, vazgeçilebilir', () => {
  const { room, crew: [a, b, c, d], on, view, told } = table(['Ayşe', 'Barış', 'Can', 'Derya'], { bots: 2 });
  on(a, 'start');
  on(b, 'halt'); on(c, 'halt');
  assert.deepEqual([room.phase, view(d).quits], ['countdown', [b.id, c.id]], 'yarısı yetmez');
  assert.ok(told(a).some((t) => /Barış maçı bozmak istiyor.*bozabilirsin/.test(t)) && told(d).some((t) => /Barış maçı bozmak istiyor/.test(t)));
  assert.ok(!told(b).some((t) => /Barış/.test(t)), 'isteyene kendi isteği söylenmez');
  on(c, 'halt'); assert.deepEqual(view(d).quits, [b.id]);
  on(c, 'halt'); on(d, 'halt');
  assert.deepEqual([room.phase, view(b).notice, view(b).quits], ['lobby', 'Çoğunluk istedi, maç bozuldu.', []]);
  // Biri kopunca kalanlar çoğunluk olabilir
  on(a, 'start'); on(b, 'halt'); on(c, 'halt'); assert.equal(room.phase, 'countdown');
  room.disconnect(d); assert.equal(room.phase, 'lobby');
  room.close();
});

test('oyun gecesinde bozulan maç yazılmaz, sıradaki mod yeniden oylanır', () => {
  const { room, crew: [a], on } = table(['Ayşe', 'Barış']);
  on(a, 'evening', { goal: 3 }); on(a, 'start'); on(a, 'halt');
  assert.deepEqual([room.evening.matches.length, room.evening.waiting], [0, false], 'ilk modu oda sahibi seçer');
  on(a, 'start'); for (const p of room.players) p.played = 1; room.finish(); on(a, 'lobby'); room.closePoll(); on(a, 'start');
  assert.ok(room.running); on(a, 'halt');
  assert.deepEqual([room.phase, room.evening.matches.length, room.evening.waiting], ['lobby', 1, true]);
  room.close();
});
