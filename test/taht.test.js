// Gece finali: taş sökme, savurma, tacın kime geçtiği, gece akışı
import test from 'node:test';
import assert from 'node:assert/strict';
import { Taht } from '../public/taht/game.js';
import { TIME, jewels } from '../public/taht/rules.js';
import { FINALE, MODES } from '../public/modes.js';
import { A, packKeys } from '../public/parti/table.js';
import { Ledger, digest } from '../server/ledger.js';
import { Room } from '../server/room.js';

const make = (n = 4, keep = {}) => { const s = new Taht({ crew: Array.from({ length: n }, (_, i) => ({ id: i + 1, name: `B${i}`, color: i, bot: false })), seed: 3, keep: { leader: 2, order: [2, 3, 1, 4], ...keep } }); s.players.forEach((p, i) => { p.x = 100 + i * 200; p.y = 80; }); return s; }, go = (s, sec) => { for (let i = 0; i < sec * 60; i++) s.step(); };
const strike = (s, p) => { const k = s.king; s.players.forEach((q, i) => { q.x = 100 + i * 200; q.y = 80; }); Object.assign(k, { x: 620, y: 650, vx: 0, vy: 0, safe: 0, stun: 0, dash: 0 }); Object.assign(p, { x: 480, y: 650, vx: 0, vy: 0, stun: 0, cool: 0, dash: 0 }); p.keys = packKeys({ x: 1, act: A }); go(s, 0.3); p.keys = 0; go(s, 0.1); };

test('atılıp çarpan taş söker, taç bir süre korunur; tacı takan atılırsa çarptığı savrulur', () => {
  const s = make(), [a] = s.players, k = s.king; assert.equal(k.id, 2); const n = s.jewels; strike(s, a); assert.equal(s.jewels, n - 1); assert.equal(a.score, 1); assert.ok(k.safe > 1); Object.assign(a, { x: k.x - 90, y: k.y, cool: 0, stun: 0 }); a.keys = packKeys({ x: 1, act: A }); go(s, 0.2); assert.equal(s.jewels, n - 1, 'korunurken sökülmez');
  a.keys = 0; Object.assign(a, { x: 480, y: 650, vx: 0, vy: 0, stun: 0, dash: 0 }); Object.assign(k, { x: 620, y: 650, stun: 0, cool: 0, dash: 0, vx: 0, vy: 0 }); k.keys = packKeys({ x: -1, act: A }); go(s, 0.25); assert.ok(a.stun > 1); assert.equal(k.tally.t_savurdu, 1);
});
test('taşlar bitince taç en çok sökene, eşitlikte tabloda önde olana geçer', () => { const s = make(4), [a, , c] = s.players; s.jewels = 2; strike(s, a); assert.equal(s.heir(), a); strike(s, c); go(s, 2); assert.ok(s.over); assert.equal(s.over.king, 3, 'eşitlikte üçüncü oyuncu tabloda önde'); assert.equal(s.over.held, false); assert.equal(s.over.rows[0].id, 3); });
test('süre dolunca taç yerinde kalır; taş sayısı rakibe ve farka göre artar', () => { const s = make(3); go(s, TIME + 2); assert.ok(s.over.held); assert.equal(s.over.king, 2); assert.equal(s.over.rows[0].id, 2); for (let n = 1; n < 7; n++) assert.ok(jewels(n + 1) >= jewels(n)); assert.ok(jewels(4, 9) > jewels(4, 5) && jewels(4, 5) > jewels(4)); });
test('bot maçı her kalabalıkta biter', () => { for (let n = 2; n <= 8; n++) { const s = new Taht({ crew: Array.from({ length: n }, (_, i) => ({ id: i + 1, name: '', color: i, bot: true })), seed: n, keep: { leader: n } }); go(s, TIME + 2); assert.ok(s.over); assert.ok(s.pack(1).men.every((m) => Number.isFinite(m.x + m.y))); } });

function night() {
  const ledger = new Ledger(), room = new Room('GECE', { rng: () => 0.4, ledger }); room.setPhase = function (phase, ms, next) { this.phase = phase; this.next = next; }; room.runLoop = () => {};
  const crew = ['Ayla', 'Bora', 'Cem'].map((n) => room.addPlayer(n, { send() {} })), [host] = crew; room.handle(host, { t: 'evening', goal: 3 });
  for (let i = 0; i < 3; i++) { if (i) { room.closePoll(); room.mode = 'klasik'; } room.handle(host, { t: 'start' }); crew.forEach((p, k) => { p.played = 1; p.score = 9 - k; }); room.finish(); if (i < 2) room.handle(host, { t: 'lobby' }); }
  return { room, crew, host, ledger };
}
test('gecenin son maçından sonra final oynanır, tacı alan birinci olur', () => {
  const { room, crew: [a, b], host, ledger } = night(); assert.equal(room.state(a).evening.finale, true); room.handle(host, { t: 'lobby' }); assert.equal(room.mode, FINALE); assert.equal(room.phase, 'countdown'); assert.equal(room.arena.king.id, a.id); assert.equal(room.state(b).evening.crown.leader, a.id);
  room.parti.green(); const s = room.arena; s.byId.get(b.id).score = 2; assert.equal(room.law, false); s.close(s.byId.get(b.id)); s.seal(); room.match.endRound(); assert.equal(room.phase, 'roundEnd'); room.next(); assert.equal(room.phase, 'final'); assert.ok(room.evening.closed); assert.deepEqual([room.mode, room.law], ['klasik', true]); assert.equal(room.state(a).evening.rows[0].id, b.id); assert.match(room.gazette.lead.text, /öndeydi|kaptı/); assert.equal(room.gazette.lead.name, 'Bora'); assert.ok(room.gazette.items.some((i) => /Tacı emaneten|Fotoğraf/.test(i.title)));
  assert.match(digest(ledger.rows), /GECE FİNALİ: 1 kez oynandı, önde olan 0/); room.handle(host, { t: 'lobby' }); assert.equal(room.evening, null); assert.equal(room.phase, 'lobby');
});
test('önde olan yoksa final oynanmaz, bozulan final tabloyu değiştirmez', () => {
  const x = night(); x.room.remove(x.crew[0]); const h = x.room.host(); assert.equal(x.room.state(h).evening.finale, false); x.room.handle(h, { t: 'lobby' }); assert.ok(x.room.evening.closed); assert.equal(x.room.mode, 'klasik');
  const y = night(); y.room.handle(y.host, { t: 'lobby' }); y.room.handle(y.host, { t: 'halt' }); assert.equal(y.room.phase, 'final'); assert.ok(y.room.evening.closed); assert.equal(y.room.state(y.host).evening.rows[0].id, y.crew[0].id); assert.equal(y.ledger.rows.at(-1).son, 'bozuldu');
});
test('final lobide ve oylamada seçilemez', () => { assert.ok(!Object.keys(MODES).includes(FINALE)); assert.equal(MODES[FINALE].name, 'GECE FİNALİ'); const room = new Room('A', { rng: Math.random }), p = room.addPlayer('A', { send() {} }); room.handle(p, { t: 'mode', mode: FINALE }); assert.equal(room.mode, 'klasik'); room.close(); });
