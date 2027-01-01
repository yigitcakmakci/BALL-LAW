// El Kızartmaca: kim elini koyabilir, kim vurabilir, tokat yiyen el ne kadar çekilir
import test from 'node:test';
import assert from 'node:assert/strict';
import { Room } from '../server/room.js';

test('bekleyen elini koyar, yazan vurur; gizli "kim" kartı sızmaz, tokat puan değiştirmez', (t) => {
  t.mock.timers.enable({ apis: ['Date'], now: 1e12 });
  const room = new Room('ELLE', { rng: () => 0.4 }); room.setPhase = function (phase, ms, next) { this.phase = phase; this.next = next ?? null; this.phaseEndsAt = ms ? Date.now() + ms : 0; }; room.runLoop = () => {};
  const box = new Map(), [a, b, c] = ['Ayşe', 'Barış', 'Can'].map((n) => { const p = room.addPlayer(n); box.set(p.id, []); p.send = (d) => { if (typeof d === 'string') { const m = JSON.parse(d); if (m.t === 'el' || m.t === 'tokat') box.get(p.id).push(m); } }; return p; });
  const got = (p) => box.get(p.id).splice(0), pass = (ms) => t.mock.timers.tick(ms);
  room.handle(a, { t: 'start' }); room.play(); room.startPick([a.id]); room.pick.secret = false; const who = `who-${room.pick.who[0]}`, what = `what-${room.pick.what[0]}`;
  room.handle(b, { t: 'el', k: who, x: 0.512, y: 7 }); assert.deepEqual(got(a), [{ t: 'el', id: b.id, k: who, x: 0.51, y: 1 }]); assert.deepEqual(got(b), [], 'kendine dönmez'); assert.equal(got(c).length, 1);
  room.handle(b, { t: 'el', k: what, x: 0, y: 0 }); assert.equal(got(a).length, 0, 'sıklık sınırı'); pass(100);
  for (const bad of [{ k: 'who-yok', x: 0, y: 0 }, { k: 'drop-1', x: 0, y: 0 }, { k: who, x: 'a', y: 0 }, { k: {}, x: 0, y: 0 }, { k: '__proto__', x: 0, y: 0 }, {}]) room.handle(b, { t: 'el', ...bad });
  room.handle(a, { t: 'el', k: who, x: 0, y: 0 }); assert.equal(got(c).length, 0, 'yazan el koyamaz');
  const score = [a.score, b.score]; room.handle(c, { t: 'tokat', id: b.id }); assert.equal(got(b).length, 0, 'yalnızca yazan vurur'); room.handle(a, { t: 'tokat', id: b.id }); assert.deepEqual(got(b), [{ t: 'tokat', id: b.id }]); assert.deepEqual([b.deeds.tokat, a.deeds.samar], [1, 1]); assert.deepEqual([a.score, b.score], score); got(a); got(c);
  room.handle(a, { t: 'tokat', id: b.id }); pass(1000); room.handle(b, { t: 'el', k: who, x: 0, y: 0 }); assert.equal(got(a).length, 0, 'kızaran el bekler'); pass(2100); room.handle(b, { t: 'el', k: who, x: 0, y: 0 }); assert.equal(got(a).length, 1);
  room.handle(b, { t: 'el', k: null }); pass(200); room.handle(a, { t: 'tokat', id: b.id }); assert.equal(b.deeds.tokat, 2, 'yazanın ekranında hâlâ duran el'); pass(4000); room.handle(a, { t: 'tokat', id: c.id }); assert.equal(c.deeds.tokat, undefined, 'el koymayana vurulmaz');
  room.pick.secret = true; got(a); room.handle(c, { t: 'el', k: who, x: 0, y: 0 }); assert.equal(got(a).length, 0, 'gizli maddede "kim" kartı denenemez'); room.handle(c, { t: 'el', k: what, x: 0, y: 0 }); assert.equal(got(a).length, 1);
  room.phaseEndsAt = Date.now() + 4000; pass(100); room.handle(c, { t: 'el', k: what, x: 1, y: 1 }); assert.equal(got(a)[0].k, null, 'süre biterken eller çekilir');
  room.enactRandom(); room.handle(b, { t: 'el', k: what, x: 0, y: 0 }); assert.equal(got(a).length, 0, 'yazım bitince el yok'); room.close();
});
