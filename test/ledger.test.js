// Maç kaydı: ne yazılır, ne yazılmaz; yarıda kalan maç; dosya ve özet
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Ledger, digest, readLedger } from '../server/ledger.js';
import { Room } from '../server/room.js';

function match(ledger = new Ledger()) {
  const room = new Room('GIZL', { rng: () => 0.4, ledger });
  room.setPhase = function (phase, ms, next) { this.entry?.phase(phase); this.phase = phase; this.next = next; this.phaseEndsAt = 0; }; room.runLoop = () => {};
  const [ayla, bora, cem] = ['Ayla', 'Bora', 'Cem'].map((n) => room.addPlayer(n, { send() {} })); room.addBot(); room.handle(ayla, { t: 'start' }); return { room, ledger, ayla, bora, cem };
}

test('biten maç: süre, oyuncular, yasalar ve kazanan sırayla yazılır, ad hiç geçmez', () => {
  const { room, ledger, bora } = match(); room.play(); room.history.push({ who: 'dash', what: 'bomb', owner: bora.id, ownerName: 'Bora', round: 1, kills: 2, bribe: { name: 'Ayla', points: 2 } }, { text: 'Ayla konuşamaz', owner: 77, ownerName: 'Bora', round: 2, kills: 0 }); bora.score = 9; bora.deeds = { pushed: 3, victims: { 1: 2 } }; room.finish();
  const [row] = ledger.rows; assert.equal(ledger.rows.length, 1); assert.equal(row.son, 'bitti'); assert.deepEqual([row.mod, row.insan, row.bot, row.law, row.turlar.length], ['klasik', 3, 1, true, 1]); assert.deepEqual(row.kazanan, [2]); assert.equal(row.oyuncular[1].puan, 9); assert.deepEqual(row.oyuncular[1].sayilar, { pushed: 3 });
  assert.deepEqual(row.yasalar.map((y) => [y.kim, y.ne, y.elle, y.yazan, y.tuttu, y.rusvet]), [['dash', 'bomb', 0, 2, 2, 2], [null, null, 1, null, 0, 0]]); assert.doesNotMatch(JSON.stringify(row), /Ayla|Bora|Cem|Bot|GIZL|konuşamaz/);
});
test('çıkan ve yarıda kalan maç da yazılır, başlamayan maç yazılmaz', () => {
  const { room, ledger, ayla, cem } = match(); room.play(); room.remove(cem); room.handle(ayla, { t: 'halt' }); assert.equal(ledger.rows.length, 1); assert.equal(ledger.rows[0].son, 'bozuldu'); assert.deepEqual(ledger.rows[0].cikanlar, [{ oyuncu: 3, tur: 1 }]); assert.deepEqual(ledger.rows[0].kazanan, []); room.backToLobby(); room.close(); assert.equal(ledger.rows.length, 1);
  const b = match(); b.room.close(); assert.equal(b.ledger.rows[0].son, 'kapandi');
});
test('dosyaya eklenir, bozuk satır atlanır, özet mod mod çıkar; yazılamazsa oyun sürer', () => {
  const dir = mkdtempSync(join(tmpdir(), 'kayit-'));
  try { for (let i = 0; i < 2; i++) { const { room } = match(new Ledger(dir)); room.play(); room.finish(); } const rows = readLedger(dir); assert.equal(rows.length, 2); const text = digest(rows); assert.match(text, /SUMO: 2 maç bitti/); writeFileSync(join(dir, 'maclar.jsonl'), '{bozuk\n'); assert.deepEqual(readLedger(dir), []); assert.match(digest([]), /yok/);
    let said = 0; const sick = match(new Ledger(join(dir, 'maclar.jsonl'), { log: () => { said++; } })); sick.room.play(); sick.room.finish(); assert.equal(sick.room.phase, 'final'); assert.equal(said, 1); } finally { rmSync(dir, { recursive: true, force: true }); }
});
