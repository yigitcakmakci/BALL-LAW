import test from 'node:test';
import assert from 'node:assert/strict';
import { writeGazette } from '../server/gazette.js';
import { Room } from '../server/room.js';

const person = (id, name, score, wins, deeds = {}, extra = {}) => ({ id, name, score, wins, ownGoals: 0, bot: false, deeds, ...extra });
const law = (extra) => ({ who: 'dash', what: 'bomb', kills: 0, owner: 1, ownerName: 'Ayşe', ...extra });
const titles = (g) => g.items.map((i) => i.title);
const write = (players, history = []) => writeGazette({ players, history, rng: () => 0 });

test('haberler sayılarla tutar, bir kişi en çok iki haberde geçer', () => {
  const a = person(1, 'Ayşe', 20, 5, { bribeIn: 3, first: 4, pushed: 9, solved: 2, betWon: 3, victims: { 2: 5 }, fell: 5 }, { ownGoals: 3 });
  const b = person(2, 'Barış', 11, 2, { bribeOut: 3, betLost: 4, fell: 8 });
  const g = write([b, a], [law({ kills: 6 }), law({ cancelled: true, dropped: true, suedBy: 'Barış', owner: 2, ownerName: 'Barış' })]);
  assert.deepEqual(g.lead, { name: 'Ayşe', title: 'Ezici çoğunluk', text: '20 puan. En yakın rakibi 9 puan geride.' });
  assert.equal(g.items.length, 5);
  assert.equal(g.items.filter((i) => i.text.startsWith('Ayşe')).length, 2);
  const deadly = g.items.find((i) => i.title === 'En ölümcül yasa');
  assert.equal(deadly.text, '"Atılan bomba bırakır" 6 kurban aldı. Yazan: Ayşe.');
  assert.equal(g.items.find((i) => i.title === 'Kan davası').text, 'Ayşe 5 kez aynı kişiyi düşürdü: Barış.');
});

test('manşet maçın gidişine göre değişir', () => {
  const lead = (a, b) => write([a, b]).lead.title;
  assert.equal(lead(person(1, 'A', 9, 3), person(2, 'B', 8, 3)), 'Kıl payı');
  assert.equal(lead(person(1, 'A', 9, 3), person(2, 'B', 9, 2)), 'Eşit puan, tek kazanan');
  assert.equal(lead(person(1, 'A', 9, 0), person(2, 'B', 5, 2)), 'Tek tur kazanmadan');
  assert.equal(lead(person(1, 'A', 9, 3, { bribeIn: 5 }), person(2, 'B', 5, 2)), 'Rüşvetle gelen iktidar');
  assert.ok(titles(write([person(1, 'A', 9, 1), person(2, 'B', 5, 4)])).includes('Kupasız şampiyon'));
  assert.ok(write([person(1, 'Tek', 0, 0)]).items.length >= 1, 'olaysız maç da boş çıkmaz');
});

test('gazete yalnızca maç bitince yollanır, ayrılan oyuncu yazıyı bozmaz', () => {
  let view;
  const room = new Room('T', { rounds: 1 });
  room.setPhase = function (phase, ms, next) { this.phase = phase; this.next = next; };
  room.runLoop = () => {};
  const p = room.addPlayer('Ayşe', { send: (d) => { if (typeof d === 'string') view = JSON.parse(d); } });
  room.addBot(); room.addBot();
  room.start(p);
  room.next();
  assert.equal(view.gazette, null);
  const [a, b, c] = room.arena.players.map((q) => q.id);
  room.scoreFall({ id: b, killer: a, rule: null });
  room.scoreFall({ id: c, killer: a, rule: null });
  room.arena.order = [b, c, a];
  room.remove(room.find(b));
  room.endRound();
  room.next();
  assert.equal(view.phase, 'final');
  assert.equal(view.gazette.lead.name, 'Ayşe');
  assert.ok(view.gazette.items.some((i) => i.text === 'Ayşe, 2 kez birini aşağı itti.'));
  room.close();
});
