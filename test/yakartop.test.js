// YAKARTOP: bölgeler, alma, atma, vurma, tutma, kenardan dönüş, takım ve tur
import test from 'node:test';
import assert from 'node:assert/strict';
import { Yakartop, step } from '../public/yakartop/game.js';
import { FIELD, HOLD, MID, PAY, SIDE, zone } from '../public/yakartop/rules.js';
import { A, B, packKeys } from '../public/parti/table.js';
import { Room } from '../server/room.js';
import { dice } from '../public/durak/road.js';

const make = (n = 6, o = {}) => new Yakartop({ crew: Array.from({ length: n }, (_, i) => ({ id: i + 1, name: `B${i}`, color: i, bot: false, team: i % 2 })), seed: 5, ...o }), go = (s, sec) => { for (let i = 0; i < sec * 60; i++) s.step(); };
const shoot = (s, p, q, v = 900) => { const b = s.balls.find((o) => !o.own); Object.assign(b, { x: p.x + (q.x > p.x ? 60 : -60), y: q.y, vx: q.x > p.x ? v : -v, vy: 0, live: p.team + 1, by: p, far: 0, bend: 0 }); return b; };
const clear = (s) => { s.balls.forEach((b, i) => Object.assign(b, { x: MID, y: 40 + i * 340, vx: 0, vy: 0 })); };

test('herkes kendi yarısında, kenardaki karşı takımın arkasında kalır', () => { for (const team of [0, 1]) for (const out of [0, 1]) for (const x of [-1, 1]) { const z = zone(team, out), b = { x: z.x + z.w / 2, y: 300, vx: 0, vy: 0, team, out, fx: {} }; for (let i = 0; i < 400; i++) step(b, { x, y: 0, act: 0 }); assert.ok(b.x >= z.x && b.x <= z.x + z.w); } assert.deepEqual([zone(0, 1).x, zone(1, 1).x], [FIELD.w - SIDE, 0]); });
test('üstünden geçen topu alır, basılı tutup bırakınca atar, bekletenin elinden düşer', () => { const s = make(); const p = s.players[0]; p.x = MID - 40; p.y = s.balls[0].y; s.step(); assert.equal(p.ball, s.balls[0]); p.keys = packKeys({ a: 0, act: A }); go(s, 1); assert.ok(p.ball && p.dolu > 0.6); p.keys = packKeys({ a: 0 }); s.step(); assert.ok(!p.ball); assert.ok(s.balls[0].live === 1 && s.balls[0].vx > 900); assert.equal(p.tally.y_atti, 1); const q = s.players[1]; clear(s); s.balls[0].live = 0; s.take(q, s.balls[1]); go(s, HOLD + 0.2); assert.ok(!q.ball); });
test('vurulan can kaybeder, canı bitince kenara geçer; kenardan vuran döner', () => {
  const s = make(); clear(s); const [a, b, c] = s.players; assert.equal(b.lives, 2); shoot(s, a, b); go(s, 1.5); assert.equal(b.lives, 1); assert.equal(b.out, 0); assert.equal(a.score, PAY.hit); b.safe = 0; shoot(s, a, b); go(s, 1.5); assert.equal(b.out, 1); assert.ok(b.x < SIDE); c.y = 700; clear(s); a.safe = 0; a.y = 300; shoot(s, b, a); go(s, 1.5); assert.equal(b.out, 0); assert.equal(b.lives, 1); assert.ok(b.x > MID); });
test('arkadaşın topu, duvardan seken ve yavaşlayan top yakmaz', () => { const s = make(); clear(s); const [a, b, c] = s.players; c.y = a.y; c.x = a.x + 200; shoot(s, a, c); go(s, 0.5); assert.equal(c.lives, 2); const q = shoot(s, a, b, 300); s.step(); assert.equal(q.live, 0); q.vx = 1200; q.live = 1; q.x = FIELD.w - 30; q.y = 20; s.step(); s.step(); assert.equal(q.live, 0); });
test('havada tutan atanın canını alır, kenardaki arkadaşını döndürür', () => { const s = make(); clear(s); const [a, b, , d] = s.players; s.send(d); a.lives = 1; shoot(s, a, b); while (Math.abs(s.balls.find((o) => o.live)?.x - b.x) > 110) s.step(); b.keys = packKeys({ act: B }); go(s, 0.3); assert.ok(b.ball); assert.equal(b.score, PAY.catch); assert.equal(a.out, 1); assert.equal(d.out, 0); });
test('sahası boşalan takım kaybeder, ilk vurulanı yazar', () => { const s = make(4); clear(s); const [, b, , d] = s.players; s.hurt(d); for (const p of [b, d]) { p.lives = 1; if (!s.over) s.hurt(p); } assert.equal(s.over.side, 0); assert.equal(s.over.writer, d.id); assert.equal(s.over.rows[0].team, 0); });
test('eksik takımı bot tamamlar, takımlar denk oynar', () => { for (const n of [2, 3, 5]) { const room = new Room('TEST', { rng: dice(5) }); room.setPhase = function (p) { this.phase = p; }; room.runLoop = () => {}; const p = room.addPlayer('A', { send() {} }); for (let i = 1; i < n; i++) room.addPlayer(`B${i}`, { send() {} }); room.handle(p, { t: 'mode', mode: 'yakartop' }); room.handle(p, { t: 'start' }); const crew = room.match.crew; assert.equal(crew.filter((q) => q.team).length * 2, crew.length); assert.ok(crew.length >= 4); room.close(); } });
