// KALABALIK: kimin oyuncu olduğu sızmaz, işler, gösterme, yakalanma, kedi
import test from 'node:test';
import assert from 'node:assert/strict';
import { Kalabalik } from '../public/kalabalik/game.js';
import { A, packKeys } from '../public/parti/table.js';
import { COOL, EYE, JOBS, NEED, PAY, WALLS } from '../public/kalabalik/rules.js';

const make = (o = {}) => new Kalabalik({ crew: [1, 2, 3, 4].map((id) => ({ id, name: `B${id}`, color: id, bot: false })), seed: 7, ...o }), go = (s, sec) => { for (let i = 0; i < sec * 60; i++) s.step(); };

test('kare kimin oyuncu olduğunu söylemez; olaylar da saklar', () => {
  const s = make({ rules: [{ id: 1, who: 'yanlis', what: 'dev' }] }); go(s, 1); const f = s.pack(1); assert.ok(f.men.every((m) => m.c === 0 && m.id === undefined && m.npc === undefined)); assert.equal(f.men.length, s.men.length); assert.equal(f.me.length, 1);
  assert.deepEqual(f.men.map((m) => m.k), f.men.map((m) => m.k).toSorted((a, b) => a - b), 'sıra da belli etmez'); s.expose(s.players[1], 2); assert.equal(s.pack(1).men.filter((m) => m.c).length, 1);
  s.say('bitti', { id: 2 }); const [e] = s.news().filter((q) => q.type === 'bitti'); assert.ok(s.hears(2, e) && !s.hears(1, e)); s.queue.push({ at: 0, rule: s.rules[0], p: s.players[0], depth: 0 }); s.settle(); assert.equal(s.news().find((q) => q.type === 'law').x, undefined, 'yasanın yeri gizli');
});
test('iş, yerinde iki saniye kıpırdamadan durunca biter; kıpırdayan baştan başlar', () => {
  const s = make(), p = s.players[0], at = () => { const j = JOBS[p.job]; Object.assign(p, { x: j.x, y: j.y, vx: 0, vy: 0 }); }; for (const j of Object.values(JOBS)) assert.ok(!WALLS.some((w) => j.x > w.x - 15 && j.x < w.x + w.w + 15 && j.y > w.y - 15 && j.y < w.y + w.h + 15), j.text);
  at(); p.keys = A; s.step(); assert.ok(p.work > 0); p.keys = packKeys({ x: 1 }); s.step(); assert.equal(p.work, 0); at(); p.keys = 0; s.step(); p.keys = A; go(s, 2.1); assert.equal(p.done, 1); assert.equal(p.score, PAY.job);
  p.done = NEED - 1; p.keys = 0; at(); s.step(); p.keys = A; go(s, 2.1); assert.ok(s.over); assert.equal(s.over.rows[0].id, 1); assert.equal(s.over.writer, null);
});
test('doğru gösteren puan alır, gösterilen kedi olur ve yasayı yazar; yanlış gösteren belli olur', () => {
  const s = make(), [p, q] = s.players, npc = s.folk[0]; go(s, 4); Object.assign(q, { x: p.x + 60, y: p.y }); Object.assign(npc, { x: p.x - 40, y: p.y });
  s.act(1, { k: 'goster', n: npc.k }); assert.ok(p.shown > 0 && p.cool === COOL); s.act(1, { k: 'goster', n: q.k }); assert.ok(q.alive, 'beklerken gösteremez'); p.cool = 0; q.x = p.x + EYE + 30; s.act(1, { k: 'goster', n: q.k }); assert.ok(q.alive, 'uzaktaki gösterilemez');
  q.x = p.x + 60; const was = p.score; s.act(1, { k: 'goster', n: q.k }); assert.ok(!q.alive && q.kedi); assert.equal(p.score, was + PAY.catch); s.act(2, { k: 'goster', n: p.k }); assert.ok(p.alive, 'kedi gösteremez'); s.close(); assert.equal(s.over.writer, 2);
});
test('yer değiştirme ve peşe takma mahalleliyi de oynatır', () => { const s = make(), p = s.players[0]; go(s, 1); const x = p.x; s.do_takas(p, 1); assert.notEqual(p.x, x); s.do_kuyruk(p, 1); assert.equal(s.folk.filter((m) => m.tail?.p === p).length, 3); });
