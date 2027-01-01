import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Accounts, card } from '../server/accounts.js';
import { createGame } from '../server/index.js';
import { Room } from '../server/room.js';
import { award, countOf, honorNews } from '../server/titles.js';
import { TITLES } from '../public/titles.js';
import { AID } from '../public/town/luck.js';

const PASSWORD = 'gizli-kova-7';

test('her unvanın adı adın altına sığar, nedeni yazılıdır', () => {
  assert.equal(Object.keys(TITLES).length, 20); assert.equal(new Set(Object.values(TITLES).map((t) => t.name)).size, 20);
  for (const [id, t] of Object.entries(TITLES)) assert.ok(t.name.length <= 18 && t.need > 0 && t.why.length > 10 && !t.why.includes('#'), id);
});

test('sayılanlar birikir, unvan yeterince olunca bir kez verilir', async () => {
  const { account: a } = await new Accounts().create('Ayla', PASSWORD);
  assert.deepEqual(award(a, { direk: TITLES.direk.need - 1, pim: 0 }), []);
  assert.deepEqual(a.tally, { direk: TITLES.direk.need - 1 });
  assert.deepEqual(award(a, { direk: 1 }), ['direk']);
  assert.deepEqual([award(a, { direk: 9 }), a.titles, card(a).title], [[], ['direk'], null]);
  a.purse.broke = TITLES.veresiye.need;
  assert.deepEqual(award(a), ['veresiye']);
});

test('maçtan sayılanlar doğru yerden gelir', () => {
  const law = (more) => ({ owner: 1, wasSecret: true, solvedBy: null, dropped: false, cancelled: false, ...more });
  const history = [law(), law({ solvedBy: 'Bora' }), law({ dropped: true }), law({ cancelled: true }), law({ wasSecret: false }), law({ owner: 2 })];
  const p = { id: 1, deeds: { bribes: 2, bribeIn: 9, first: 4, betWon: 3, own: 1, clutch: 2, friendly: 7, d_missed: 3, d_direk: 1, y_vuruldu: 6, terlik: 2 } };
  assert.deepEqual(countOf(p, { mode: 'klasik', history }), { rusvet: 2, sir: 1, kurdele: 4, fal: 1, pim: 1, mesai: 2, bizimkiler: 7, inecek: 3, direk: 1, kedi: 0, tupcu: 0, temiz: 0, zemin: 0, kumcu: 0, elma: 6, dalgic: 0, terlik: 2, kizarik: 0, gevsek: 0 });
  assert.deepEqual([countOf(p, { mode: 'pvp', history }).kurdele, countOf({ id: 1, deeds: { betWon: 2 } }, { mode: 'klasik', history: [] }).fal], [0, 0], 'ilk düşen SUMO dışında, iki bahis hiç sayılmaz');
});

test('maç sonu: yeni unvan gazetenin ilk satırıdır, sahibine söylenir; misafir ve tek insan sayılmaz', async () => {
  const book = new Accounts(), { account } = await book.create('Ayla', PASSWORD), said = [];
  const room = new Room('TEST');
  const ayla = room.addPlayer('Ayla', { account, send: (m) => typeof m === 'string' && said.push(JSON.parse(m)) }), guest = room.addPlayer('Bora', { send() {} });
  room.addBot();
  const play = () => { room.begin(); for (const p of room.players) p.played = true; ayla.deeds = { first: TITLES.kurdele.need }; guest.deeds = { first: 99 }; room.finish(); };
  play();
  assert.deepEqual([account.titles, room.gazette.items[0].text], [['kurdele'], 'Ayla: Açılış Kurdelesi.']); assert.equal(typeof room.gazette.items[0].who, 'number');
  assert.ok(room.gazette.items.length <= 5);
  assert.equal(said.filter((m) => m.t === 'toast' && /Açılış Kurdelesi/.test(m.text)).length, 1);
  play();
  assert.doesNotMatch(room.gazette.items[0]?.text ?? '', /Açılış Kurdelesi/, 'aynı unvan yeniden duyurulmaz');
  guest.played = false; const before = account.tally.kurdele;
  room.begin(); guest.played = false; ayla.played = true; ayla.deeds = { first: 5 }; room.finish();
  assert.equal(account.tally.kurdele, before);
  room.close();
  assert.equal(honorNews([{ name: 'A', ids: ['sir', 'fal'] }, { name: 'B', ids: ['pim'] }]).text, 'A: Sır Küpü, Kahve Falı. B: Pim Bende Kaldı.');
});

test('veresiye unvanı handa, hancıdan fiş alınca verilir', async () => {
  const { account } = await new Accounts().create('Ayla', PASSWORD), room = new Room('TEST', { town: true }), said = [];
  const p = room.addPlayer('Ayla', { account, send: (m) => typeof m === 'string' && said.push(JSON.parse(m)) });
  Object.assign(account.purse, { chips: 0, broke: TITLES.veresiye.need - 1 });
  room.hall.offer = () => ({ kind: 'aid' });
  room.handle(p, { t: 'act' });
  assert.deepEqual([account.purse.chips, account.titles], [AID, ['veresiye']]);
  assert.ok(said.some((m) => m.t === 'toast' && /Veresiye/.test(m.text)));
  room.close();
});

test('unvandan önce açılmış hesap bozulmaz', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'kkk-')), file = join(dir, 'hesaplar.json');
  try {
    const book = new Accounts(dir); await book.create('Can', PASSWORD); book.close();
    const saved = JSON.parse(readFileSync(file, 'utf8'));
    for (const a of saved.hesaplar) { delete a.tally; delete a.titles; delete a.title; }
    writeFileSync(file, JSON.stringify(saved));
    const again = new Accounts(dir), a = again.find('Can');
    assert.deepEqual([card(a).title, card(a).titles], [null, []]);
    award(a, { pim: TITLES.pim.need }); a.title = 'pim'; again.close();
    const last = new Accounts(dir); assert.deepEqual([last.find('Can').title, last.find('Can').tally.pim], ['pim', TITLES.pim.need]); last.close();
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('sunucu: yalnızca kazanılan unvan takılır, null çıkarır, oturumsuz olmaz', async () => {
  const accounts = new Accounts(), { account, token } = await accounts.create('Ayla', PASSWORD), game = createGame({ accounts });
  await new Promise((r) => game.http.listen(0, '127.0.0.1', r));
  const post = (id, cookie) => fetch(`http://127.0.0.1:${game.http.address().port}/hesap/unvan`, { method: 'POST', headers: { 'content-type': 'application/json', cookie }, body: JSON.stringify({ id }) }).then(async (r) => [r.status, await r.json()]);
  try {
    const mine = `kkk=${token}`; account.titles.push('sir');
    assert.equal((await post('sir', ''))[0], 401);
    for (const bad of ['pim', undefined, ['sir'], '__proto__', 5]) assert.equal((await post(bad, mine))[0], 400, String(bad));
    const [status, got] = await post('sir', mine);
    assert.deepEqual([status, got.me.title, account.title], [200, 'sir', 'sir']);
    assert.equal((await post(null, mine))[1].me.title, null);
  } finally { await game.close(); }
});
