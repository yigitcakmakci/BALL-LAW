// Tekzip: kimin hangi habere cevap yazdırabileceği
import test from 'node:test';
import assert from 'node:assert/strict';
import { Ledger } from '../server/ledger.js';
import { Room } from '../server/room.js';

test('yalnızca hakkında haber çıkan, maç sonunda bir kez tekzip yazdırır; kayda girmez', () => {
  const ledger = new Ledger(), room = new Room('TEKZ', { rng: () => 0.4, ledger }); room.setPhase = function (phase) { this.phase = phase; }; room.runLoop = () => {};
  const [a, b] = ['Ayşe', 'Barış'].map((n) => { const p = room.addPlayer(n); p.send = (d) => { if (typeof d === 'string') { const m = JSON.parse(d); if (m.t === 'room') p.view = m; } }; return p; });
  room.handle(a, { t: 'start' }); room.play(); room.gazette = { lead: {}, items: [{ title: 'x', text: 'x', who: [a.id] }] }; room.handle(a, { t: 'tekzip', i: 0, text: 'erken' }); assert.equal(room.gazette.items[0].tekzip, undefined, 'maç sürerken olmaz');
  room.finish(); room.gazette.items = [{ title: 'Kendi yasası', text: 'x', who: [a.id] }, { title: 'Sayım', text: 'x' }];
  for (const [p, i, text] of [[b, 0, 'ben değilim'], [a, 1, 'bana ne'], [a, 5, 'yok'], [a, '0', 'yok'], [a, -1, 'yok'], [a, 0, ' '], [a, 0, 7]]) room.handle(p, { t: 'tekzip', i, text });
  assert.ok(room.gazette.items.every((n) => !n.tekzip)); room.handle(a, { t: 'tekzip', i: 0, text: `Rüzgâr vardı ${'o'.repeat(90)}` }); const { tekzip } = b.view.gazette.items[0]; assert.equal(tekzip.name, 'Ayşe'); assert.ok(tekzip.text.startsWith('Rüzgâr vardı') && tekzip.text.length <= 70);
  room.handle(a, { t: 'tekzip', i: 0, text: 'fikrim değişti' }); assert.equal(room.gazette.items[0].tekzip.text, tekzip.text, 'bir kez'); assert.doesNotMatch(JSON.stringify(ledger.rows), /Rüzgâr|tekzip/); room.close();
});
