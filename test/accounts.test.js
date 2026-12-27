import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { WebSocket } from 'ws';
import { Accounts, addMatch, card, fold } from '../server/accounts.js';
import { Brake } from '../server/desk.js';
import { createGame } from '../server/index.js';
import { Room } from '../server/room.js';
import { PURSE } from '../public/town/luck.js';

const inFolder = async (fn) => { const dir = mkdtempSync(join(tmpdir(), 'kkk-')); try { await fn(dir, join(dir, 'hesaplar.json')); } finally { rmSync(dir, { recursive: true, force: true }); } };
const PASSWORD = 'gizli-kova-7';

test('hesap açılır, giriş yapılır; benzer ad alınamaz, kötü ad ve şifre geri çevrilir', async () => {
  const book = new Accounts();
  assert.deepEqual([fold('PAYSİ'), fold('Pay Si'), fold('seliminkocası')], ['paysi', 'paysi', 'seliminkocasi']);
  const { account, token } = await book.create('Paysi', PASSWORD, { renk: '3', 'muzik-sesi': '40', uydurma: 'x', mod: '<b>' });
  assert.deepEqual([account.name, account.prefs, account.purse.chips], ['Paysi', { renk: '3', 'muzik-sesi': '40' }, PURSE]);
  assert.equal(book.bySession(token), account);
  assert.ok(!JSON.stringify(account).includes(PASSWORD) && !JSON.stringify(account).includes(token), 'şifre ve anahtar düz yazıyla durmaz');
  assert.match((await book.create('PAYSİ', PASSWORD)).error, /alınmış/);
  for (const [name, pass] of [['', PASSWORD], ['!!', PASSWORD], ['Can', '12345'], ['Can', undefined], ['Can', 'x'.repeat(65)], ['kadife', 'Kadife']]) assert.ok((await book.create(name, pass)).error, `${name} ${pass}`);
  assert.ok((await book.login('paysi', PASSWORD)).token);
  assert.ok((await book.login('paysi', 'yanlis-sifre')).wrong);
  assert.match((await book.login('Yok', PASSWORD)).error, /yok/);
  book.shut(token);
  assert.equal(book.bySession(token), null);
  const both = await Promise.all([book.create('Ece', PASSWORD), book.create('ece', PASSWORD)]);
  assert.equal(both.filter((r) => r.error).length, 1, 'aynı anda açılan aynı ad tek kişinin olur');
});

test('şifre değişince eski oturumlar kapanır; sıfırlama geçici şifre verir; oturum altı ayda biter', async () => {
  let t = 1e12;
  const book = new Accounts(null, { now: () => t }), { account, token } = await book.create('Ali', PASSWORD);
  assert.ok((await book.change(account, 'yanlis-sifre', 'yeni-sifre-1')).wrong);
  assert.match((await book.change(account, PASSWORD, 'ali')).error, /en az/);
  const next = await book.change(account, PASSWORD, 'yeni-sifre-1');
  assert.deepEqual([book.bySession(token), book.bySession(next.token)], [null, account]);
  assert.ok((await book.login('Ali', PASSWORD)).wrong);
  const { pass } = await book.reset('ALİ');
  assert.equal(book.bySession(next.token), null);
  const last = await book.login('Ali', pass);
  assert.ok(last.token);
  assert.equal(await book.reset('Yok'), null);
  t += 179 * 864e5; assert.ok(book.bySession(last.token), 'kullanılan oturum uzar');
  t += 179 * 864e5; assert.ok(book.bySession(last.token));
  t += 181 * 864e5; assert.equal(book.bySession(last.token), null);
});

test('dosya: kapanıp açılınca her şey yerindedir, bozuk dosyanın üstüne yazılmaz', () => inFolder(async (dir, file) => {
  const book = new Accounts(dir), { account, token } = await book.create('Can', PASSWORD);
  account.purse.chips = 340; addMatch(account, 'pvp', { won: true, laws: 2 });
  book.close();
  const again = new Accounts(dir), a = again.bySession(token);
  assert.deepEqual([card(a).chips, card(a).modes, card(a).laws, card(a).wins], [340, { pvp: [1, 1] }, 2, 1]);
  again.close();
  assert.ok(existsSync(`${file}.yedek`));

  writeFileSync(file, '{"hesaplar":[{"id"');
  const said = [], third = new Accounts(dir, { log: (s) => said.push(s) });
  assert.equal(third.find('can').purse.chips, 340, 'yedekten devam eder');
  assert.equal(said.length, 1);
  assert.ok(readdirSync(dir).some((f) => f.includes('bozuk')), 'bozuk dosya kenarda durur');
  third.find('can').purse.chips = 5;
  third.close();
  assert.equal(JSON.parse(readFileSync(file, 'utf8')).hesaplar[0].purse.chips, 5);
}));

test('oyun iki kez açıldıysa ikisinin kaydı da kalır', () => inFolder(async (dir, file) => {
  let t = 1e12;
  const now = () => t++, one = new Accounts(dir, { now }), two = new Accounts(dir, { now });
  await one.create('Bir', PASSWORD);
  await two.create('İki', PASSWORD);
  one.find('bir').purse.chips = 77; one.flush();
  two.find('iki').purse.chips = 88; two.flush();
  assert.ok((await two.login('bir', PASSWORD)).token, 'öbüründe açılan hesapla girilir');
  const purse = two.find('bir').purse;
  one.find('bir').purse.chips = 60; one.flush(); two.flush();
  assert.equal(purse.chips, 60, 'cüzdan nesnesi aynı kalır, içi güncellenir');
  one.close(); two.close();
  const { hesaplar } = JSON.parse(readFileSync(file, 'utf8'));
  assert.deepEqual(hesaplar.map((a) => [a.name, a.purse.chips]).sort(), [['Bir', 60], ['İki', 88]]);
}));

test('çok deneyen bekletilir, süre geçince yeniden dener', () => {
  let t = 0;
  const brake = new Brake(3, 1000, () => t);
  for (let i = 0; i < 3; i++) { assert.ok(!brake.full('a')); brake.hit('a'); }
  assert.ok(brake.full('a') && !brake.full('b'));
  t = 1001;
  assert.ok(!brake.full('a'));
});

// Oda: hesaplı ve misafir oyuncular bir maçı bitirir
async function room(names, humans = names.length) {
  const book = new Accounts(), r = new Room('TEST', { town: true }), people = [];
  clearInterval(r.loop);
  for (const [i, name] of names.entries()) { const got = name[0] === '*' ? null : await book.create(name, PASSWORD); people.push(r.addPlayer(got ? name : name.slice(1), { account: got?.account ?? null, bot: i >= humans, send: () => {} })); }
  return { book, r, people };
}

test('sicil: biten maç hesaplara yazılır, tek insanın maçı yazılmaz', async () => {
  const { r, people: [a, b, c] } = await room(['Ayşe', 'Berk', '*Misafir']);
  Object.assign(r, { mode: 'klasik', phase: 'roundEnd', history: [{ owner: b.id, who: null, what: null, kills: 0 }, { owner: b.id, who: null, what: null, kills: 0 }] });
  Object.assign(a, { score: 9, wins: 3, played: 10 }); Object.assign(b, { score: 4, played: 10 }); Object.assign(c, { score: 1, played: 10 });
  r.register();
  assert.deepEqual([card(a.account).modes, card(b.account).modes, b.account.laws], [{ klasik: [1, 1] }, { klasik: [1, 0] }, 2]);
  r.mode = 'pvp'; r.match = { wins: [2, 6] }; a.team = 0; b.team = 1;
  r.register();
  assert.deepEqual([a.account.record.pvp, b.account.record.pvp], [[1, 0], [1, 1]]);
  r.match = null; b.played = c.played = 0;
  r.register();
  assert.equal(card(a.account).matches, 2, 'tek başına oynanan sayılmaz');
  r.phase = 'lobby';
  assert.deepEqual([r.state(b).players[0].card.name, r.state(b).players[2].card], ['Ayşe', undefined]);
  assert.ok(!JSON.stringify(r.state(b)).includes('hash'), 'başkasına yalnızca sicil gider');
  r.close();
});

test('fişler hesapta durur; masadaki fiş oda kapanınca döner; misafir hesap açınca fişi onun olur', async () => {
  const { book, r, people: [a, , guest] } = await room(['Ayşe', 'Berk', '*Can']), { luck } = r.hall;
  r.hall.meet?.(r.players);
  luck.wallet(a.id).chips -= 30; luck.wheel.bets.push({ id: a.id, spot: 5, sum: 30 });
  assert.equal(a.account.purse.chips, PURSE - 30);
  luck.wallet(guest.id).chips = 260;
  const { account } = await book.create('Can', PASSWORD);
  r.bind(guest, account);
  assert.deepEqual([account.purse.chips, luck.wallet(guest.id) === account.purse, guest.account], [260, true, account]);
  r.close();
  assert.equal(a.account.purse.chips, PURSE);

  const other = new Room('TES2', { town: true });
  clearInterval(other.loop);
  const back = other.addPlayer('Can', { account, send: () => {} });
  assert.equal(other.hall.luck.wallet(back.id).chips, 260, 'yeni odada da durur');
  other.close();
});

test('sunucu: çerezle girilir, hesaplı ad misafire verilmez, aynı hesap yerine döner, ayar saklanır', async () => {
  const game = createGame();
  await new Promise((ok) => game.http.listen(0, '127.0.0.1', ok));
  const { port } = game.http.address(), base = `http://127.0.0.1:${port}`, open = [];
  const post = (path, body, cookie = '', more = {}) => fetch(`${base}/hesap/${path}`, { method: 'POST', headers: { 'content-type': 'application/json', cookie, ...more }, body: JSON.stringify(body) });
  const enter = (first, cookie) => new Promise((ok, no) => {
    const ws = new WebSocket(`ws://127.0.0.1:${port}`, { headers: cookie ? { cookie } : {} }), c = { ws };
    open.push(ws);
    ws.on('open', () => ws.send(JSON.stringify(first)));
    ws.on('close', (code) => { c.closed = code; });
    ws.on('message', (d, binary) => { if (binary) return; const m = JSON.parse(d); if (m.t === 'joined') c.me = m; if (m.t === 'room') c.room = m; if (m.t === 'error' || m.t === 'home') ok({ ...c, error: m }); if (c.me && c.room) ok(c); });
    ws.on('error', no);
  });
  try {
    const made = await post('ac', { name: 'Paysi', pass: PASSWORD, prefs: { renk: '4' } }), set = made.headers.get('set-cookie'), cookie = set.split(';')[0];
    assert.equal(made.status, 200);
    assert.match(set, /HttpOnly; SameSite=Strict/);
    assert.ok(!/Secure/.test(set));
    assert.match((await post('gir', { name: 'paysi', pass: PASSWORD }, '', { 'x-forwarded-proto': 'https' })).headers.get('set-cookie'), /Secure/);
    assert.equal((await post('ac', { name: 'paysi', pass: PASSWORD })).status, 400);
    assert.equal((await fetch(`${base}/hesap/ac`, { method: 'POST', body: '{"name":"Zed","pass":"123456"}' })).status, 404, 'başka siteden form gönderilemez');
    assert.equal((await post('ac', { name: 'Uzun', pass: 'x'.repeat(5000) }).catch(() => ({ status: 400 }))).status, 400);

    assert.equal((await post('ayar', { prefs: { 'muzik-seti': 'voltaj', renk: 'mor' } }, cookie)).status, 200);
    assert.equal((await post('ayar', { prefs: { renk: '1' } })).status, 401);
    const mine = await (await fetch(`${base}/hesap/ben`, { headers: { cookie } })).json();
    assert.deepEqual([mine.me.name, mine.prefs], ['Paysi', { renk: '4', 'muzik-seti': 'voltaj' }]);
    assert.equal((await (await fetch(`${base}/hesap/ben`)).json()).me, null);

    const refused = await enter({ t: 'create', name: 'PAYSİ' });
    assert.ok(refused.error.taken);
    assert.equal((await enter({ t: 'create', name: '' })).error.t, 'error');
    assert.equal(game.rooms.size, 0, 'geri çevrilen kimse boş oda bırakmaz');

    const a = await enter({ t: 'create', name: 'başka' }, cookie), code = a.me.code;
    assert.equal(a.room.players[0].name, 'Paysi', 'ad hesaptan gelir');
    assert.equal(a.room.players[0].card.chips, PURSE);
    assert.ok((await enter({ t: 'join', code, name: 'paysi' })).error.taken);
    const guest = await enter({ t: 'join', code, name: 'Ece' });
    assert.equal(guest.room.players.length, 2);

    const again = await enter({ t: 'join', code, name: '' }, cookie); // başka cihazdan aynı hesap
    assert.deepEqual([again.me.id, again.room.players.length], [a.me.id, 2]);

    // Odadaki misafir hesap açıp yeniden bağlanınca yerinde kalır
    const hers = (await post('ac', { name: 'Ece Hanım', pass: PASSWORD })).headers.get('set-cookie').split(';')[0];
    const grown = await enter({ t: 'join', code, name: 'Ece', token: guest.me.token }, hers);
    assert.deepEqual([grown.me.id, grown.room.players.map((p) => p.name)], [guest.me.id, ['Paysi', 'Ece Hanım']]);

    let last;
    for (let i = 0; i < 9; i++) last = (await post('gir', { name: 'Paysi', pass: `yanlis-${i}` })).status;
    assert.equal(last, 429, 'şifre denemesi yavaşlatılır');
    assert.equal((await post('cik', {}, cookie)).status, 200);
    assert.equal((await (await fetch(`${base}/hesap/ben`, { headers: { cookie } })).json()).me, null);
  } finally { for (const ws of open) ws.terminate(); game.close(); }
});
