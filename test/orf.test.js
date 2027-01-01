// Örf: masanın çoğunluğuyla kalıcı olan yasa; dosyası, yaşı, maça girişi ve mahkemeyle düşmesi
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Customs } from '../server/orf.js';
import { Ledger } from '../server/ledger.js';
import { Room } from '../server/room.js';
import { MODES, standing } from '../public/modes.js';

const DAY = 864e5;
function table(customs, options = {}) {
  const room = new Room('ORFF', { customs, rng: () => 0.4, ...options }); room.setPhase = function (phase, ms, next) { this.phase = phase; this.next = next ?? null; this.phaseEndsAt = ms ? Date.now() + ms : 0; }; room.runLoop = () => {};
  const crew = ['Ayşe', 'Barış', 'Can'].map((n) => { const p = room.addPlayer(n); p.send = (d) => { if (typeof d === 'string') { const m = JSON.parse(d); if (m.t === 'room') p.view = m; } }; return p; }); return { room, crew };
}
const write = (room, by, title) => { room.startPick([by.id]); if (title) room.handle(by, { t: 'sel', title }); room.enactRandom(); return room.rules.at(-1); };

test('çoğunluk seçerse yasa örf olur, sonraki maça yaşıyla yürürlükte başlar, kayda adı geçmez', () => {
  let now = 1e12; const ledger = new Ledger(), customs = new Customs(null, { now: () => now }), { room, crew: [a, b, c] } = table(customs, { ledger }); room.handle(a, { t: 'start' }); assert.equal(room.rules.length, 0); room.play(); const law = write(room, a, 'Çay Kanunu');
  room.handle(a, { t: 'orf', id: law.id }); assert.equal(customs.get('klasik'), null, 'yalnızca maç sonunda'); room.finish(); room.handle(a, { t: 'orf', id: law.id }); assert.deepEqual(b.view.orfVotes, { [a.id]: law.id }); room.handle(a, { t: 'orf', id: law.id }); assert.deepEqual(b.view.orfVotes, {}, 'yine basan geri alır');
  room.handle(a, { t: 'orf', id: law.id }); room.handle(b, { t: 'orf', id: 999 }); assert.equal(customs.get('klasik'), null); room.handle(c, { t: 'orf', id: law.id }); assert.equal(customs.get('klasik').title, 'Çay Kanunu'); assert.equal(b.view.history.find((r) => r.id === law.id).orf, 0);
  now += 22 * DAY; room.handle(a, { t: 'start' }); const [old] = room.rules; assert.deepEqual([room.rules.length, old.owner, old.title, old.ownerName, old.orf, old.who, old.what], [1, null, 'Çay Kanunu', 'Ayşe', 22, law.who, law.what]); assert.equal(standing(old.orf), '3 haftadır yürürlükte');
  assert.ok(room.arena.rules.some((r) => r.id === old.id), 'ilk turdan işler'); room.play(); room.finish(); assert.doesNotMatch(JSON.stringify(ledger.rows), /Çay|Ayşe/); room.close();
});
test('mahkeme iptal ederse örf düşer; kapalı kart, yasasız maç ve başka oyun örfü uyutur', () => {
  const customs = new Customs(), rule = { who: 'dash', what: 'ice', title: null, ownerName: 'Mert', ownerColor: 2 }; customs.set('klasik', rule);
  const { room, crew: [a, b, c] } = table(customs); room.decks.klasik = ['who-dash']; room.handle(a, { t: 'start' }); assert.equal(room.rules.length, 0); room.finish(); room.decks.klasik = []; room.handle(a, { t: 'start' }); assert.equal(room.rules.length, 1); room.play();
  room.appeal(a, room.rules[0].id); room.hearCases(() => {}); for (const p of [b, c]) room.vote(p, true); assert.equal(room.rules.length, 0); assert.equal(customs.get('klasik'), null); room.close();
  customs.set('klasik', rule); const bare = table(customs); bare.room.handle(bare.crew[0], { t: 'law', on: false }); bare.room.handle(bare.crew[0], { t: 'start' }); assert.equal(bare.room.rules.length, 0); bare.room.close();
});
test('dosyada durur; bozuk satır ve oyundan kalkmış kart atlanır', () => {
  const dir = mkdtempSync(join(tmpdir(), 'orf-'));
  try {
    const one = new Customs(dir); one.set('klasik', { who: 'dash', what: 'ice', title: 'Çay Kanunu', ownerName: 'Mert', ownerColor: 2 }); one.set('durak', { text: 'Gülen yanar', ownerName: 'Ece', ownerColor: 1 }); assert.deepEqual([...new Customs(dir).list.keys()], ['klasik', 'durak']);
    const file = join(dir, 'orf.json'), raw = JSON.parse(readFileSync(file, 'utf8')); raw.golf = { who: 'yok', what: 'yok', since: 1 }; raw.hayalet = raw.klasik; raw.klasik.color = 99; raw.yol = raw.klasik; writeFileSync(file, JSON.stringify(raw)); const two = new Customs(dir); assert.deepEqual([...two.list.keys()], ['klasik', 'durak']); assert.equal(two.get('klasik').color, 7);
    writeFileSync(file, '{bozuk'); let said = 0; assert.equal(new Customs(dir, { log: () => { said++; } }).list.size, 0); assert.equal(said, 1);
    const kenar = readdirSync(dir).filter((f) => f.startsWith('orf.json.bozuk-')); assert.equal(kenar.length, 1); assert.equal(readFileSync(join(dir, kenar[0]), 'utf8'), '{bozuk', 'bozuk dosyanın üstüne yazılmaz');
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
test('örf her oyunda maçı ayağa kaldırır', () => {
  for (const mode of Object.keys(MODES)) { if (!Object.keys(MODES[mode].who ?? {}).length || mode === 'taht') continue; const customs = new Customs(), { who, what } = MODES[mode]; customs.set(mode, { who: Object.keys(who)[0], what: Object.keys(what)[0], ownerName: 'Mert', ownerColor: 2 });
    const { room, crew: [a] } = table(customs); room.addBot(); room.handle(a, { t: 'mode', mode }); room.handle(a, { t: 'start' }); assert.equal(room.rules.length, 1, mode); assert.notEqual(room.phase, 'lobby', mode); room.next?.(); room.close(); }
});
test('örf defteri bütün odaların: tek kişi örf koyamaz, kaldıramaz, başka odanın yeni örfüne dokunamaz', () => {
  const customs = new Customs(), rule = { who: 'dash', what: 'ice', title: null, ownerName: 'Mert', ownerColor: 2 }, alone = new Room('TEKK', { customs, rng: () => 0.4 }); alone.setPhase = function (phase, ms, next) { this.phase = phase; this.next = next ?? null; }; alone.runLoop = () => {};
  const p = alone.addPlayer('Yabancı', { send() {} }); alone.addBot(); alone.addBot(); alone.handle(p, { t: 'start' }); alone.play(); const law = write(alone, p); alone.finish(); alone.handle(p, { t: 'orf', id: law.id }); assert.equal(customs.get('klasik'), null);
  customs.set('klasik', rule); alone.handle(p, { t: 'start' }); const sue = (room) => { room.court = { by: 1, byName: 'x', rule: room.rules[0], jury: [], votes: new Map([[1, true]]) }; room.verdict(); };
  sue(alone); assert.equal(alone.rules.length, 0, 'o maçta düşer'); assert.ok(customs.get('klasik'), 'defterde durur'); alone.close();
  const { room, crew: [a] } = table(customs); room.handle(a, { t: 'start' }); customs.set('klasik', { ...rule, what: 'bomb' }); sue(room); assert.equal(customs.get('klasik').what, 'bomb', 'bu arada konan yeni örf durur'); room.close();
});
test('oy vermeyen çıkınca örf oyları yeniden sayılır', () => {
  const customs = new Customs(), { room, crew: [a, b, c] } = table(customs), d = room.addPlayer('Derya'); d.send = () => {}; room.handle(a, { t: 'start' }); room.play(); const law = write(room, a); room.finish();
  for (const p of [a, b]) room.handle(p, { t: 'orf', id: law.id }); assert.equal(customs.get('klasik'), null, 'dörtte iki yetmez'); room.disconnect(c); assert.equal(customs.get('klasik')?.who, law.who); room.close();
});
