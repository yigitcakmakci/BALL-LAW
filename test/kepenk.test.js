// TEK KEPENK: tostun yolu, tüp, omuz, kasa ve bahşiş
import test from 'node:test';
import assert from 'node:assert/strict';
import { Kepenk, ST, made, offer } from '../public/kepenk/game.js';
import { A, B } from '../public/parti/table.js';
import { CAY, COOK, BURN, EKMEK, GAS, KARISIK, KASAR, MACHINES, PAY, SEATS, STATIONS, SUCUK, TUP, YANIK } from '../public/kepenk/rules.js';

const make = (o = {}) => { const s = new Kepenk({ crew: [1, 2, 3].map((id) => ({ id, name: `B${id}`, color: id, bot: false })), seed: 4, ...o }); s.due = 999; s.seats.fill(null); s.call = () => {}; return s; };
const go = (s, sec) => { for (let i = 0; i < sec * 60; i++) s.step(); }, press = (s, p, key = A) => { p.keys = 0; s.step(); p.keys = key; s.step(); p.keys = 0; };
const at = (p, o, dy = 0) => Object.assign(p, { x: o.x, y: o.y + dy, vx: 0, vy: 0 }), station = (kind, item) => STATIONS.find((q) => q.kind === kind && (!item || q.item === item));

test('ekmek, kaşar, sucuk; bas, bekle, al, ver: bahşiş götürenin', () => {
  const s = make(), [p, q] = s.players, m = s.mak[1]; at(q, { x: 1000, y: 200 });
  for (const item of [EKMEK, KASAR, SUCUK]) { at(p, station('kasa', item)); press(s, p); assert.equal(p.hold, item); at(p, MACHINES[1], 62); assert.equal(offer(s, p).do, 'doldur'); press(s, p); assert.equal(p.hold, 0); }
  assert.equal(made(m), KARISIK); press(s, p); assert.equal(m.st, ST.cook); go(s, COOK + 0.1); assert.equal(m.st, ST.ready);
  at(p, { x: 300, y: 200 }); at(q, MACHINES[1], 62); press(s, q); assert.equal(q.hold, KARISIK); s.seats[2] = { w1: KARISIK, w2: CAY, left: 40, full: 40, who: 1 }; at(q, SEATS[2]); press(s, q);
  assert.equal(q.score, PAY.tip[2]); assert.equal(p.score, 0); assert.equal(s.seats[2].w1, CAY); assert.equal(s.served, 1); q.hold = CAY; s.seats[2].left = 5; press(s, q); assert.equal(q.score, PAY.tip[2] + PAY.tip[0]); assert.equal(s.seats[2], null);
});
test('beklenen tost yanar; çöpe atan bahşiş alır', () => { const s = make({ rules: [{ id: 1, who: 'yakan', what: 'dev' }] }), [p] = s.players; Object.assign(s.mak[0], { b: 1, k: 1 }); at(p, MACHINES[0], 62); press(s, p); go(s, COOK + BURN + 0.2); assert.equal(s.mak[0].st, ST.burnt); assert.ok(s.news().some((e) => e.type === 'law')); press(s, p); assert.equal(p.hold, YANIK); at(p, station('cop')); press(s, p); assert.equal(p.score, PAY.bin); assert.equal(p.hold, 0); });
test('tüp bitince hiçbir şey pişmez, takan ödülünü alır; tüp taşıyan ağırdır', () => { const s = make(), [p] = s.players; s.gas = 0; Object.assign(s.mak[0], { b: 1, k: 1, st: ST.cook }); go(s, 3); assert.equal(s.mak[0].p, 0); at(p, station('depo')); press(s, p); assert.equal(p.hold, TUP); at(p, station('tup')); press(s, p); assert.ok(s.gas > GAS - 2); assert.equal(p.score, PAY.gas); go(s, 1); assert.ok(s.mak[0].p > 0.9); });
test('omuz yiyen savrulur ve elindekini düşürür, yerdekini herkes alır', () => { const s = make(), [p, q, r] = s.players; at(p, { x: 500, y: 440 }); at(q, { x: 545, y: 440 }); at(r, { x: 100, y: 200 }); p.a = 0; q.hold = KARISIK; press(s, p, B); assert.equal(q.hold, 0); assert.equal(s.floor.length, 1); go(s, 0.6); assert.ok(q.x > 640); const f = s.floor[0]; at(r, f); press(s, r); assert.equal(r.hold, KARISIK); assert.equal(r.tally.t_kapma, 1); });
test('kasa dolarsa herkese ek, dolmazsa bahşişler yarıya iner; en az alan yazar', () => { for (const full of [true, false]) { const s = make(), [p, q, r] = s.players; Object.assign(p, { score: 9 }); Object.assign(q, { score: 5 }); r.score = 7; s.served = full ? s.goal : s.goal - 1; s.close(); assert.deepEqual(s.news().filter((e) => e.type === 'kepenk').map((e) => e.full), [full ? 1 : 0]); go(s, 1.7); assert.deepEqual(s.over.rows.map((x) => x.points), full ? [9, 7, 5].map((n) => n + PAY.goal) : [4, 3, 2]); assert.equal(s.over.rows.at(-1).id, 2); assert.equal(s.over.full, full); } });
test('kepenk inerken servis, tost ve sabır durur', () => { const s = make(), [p] = s.players; s.seats[2] = { w1: CAY, w2: 0, left: 0.5, full: 40, who: 1 }; Object.assign(s.mak[0], { b: 1, k: 1, st: ST.cook, p: 1 }); p.hold = CAY; at(p, SEATS[2]); p.keys = 0; s.step(); s.close(); p.keys = A; go(s, 1.5); assert.ok(!s.over); assert.equal(p.hold, CAY); assert.equal(s.served, 0); assert.ok(s.seats[2].left > 0.4 && s.mak[0].p < 1.1); go(s, 0.2); assert.ok(s.over); });
