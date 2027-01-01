// Nara: sesin küçültülmesi, sunucudaki gişesi, sonuncunun yerine bağırma hakkı; yasanın adı ve mührü
import test from 'node:test';
import assert from 'node:assert/strict';
import { createGame, listen } from '../server/index.js';
import { MOST } from '../server/nara.js';
import { Ledger } from '../server/ledger.js';
import { Room } from '../server/room.js';

globalThis.localStorage ??= { getItem: () => null, setItem() {} }; globalThis.addEventListener ??= () => {}; globalThis.document ??= { createElement: () => ({ getContext: () => ({}) }), addEventListener() {} };
const { LONG, RATE, grow, shrink, trim } = await import('../public/nara.js');
const { groundFor } = await import('../public/muhur.js');

function table(people = ['Ayşe', 'Barış', 'Can'], options = {}) {
  const room = new Room('NARA', options); room.setPhase = function (phase, ms, next) { this.phase = phase; this.next = next ?? null; this.phaseEndsAt = ms ? Date.now() + ms : 0; }; room.runLoop = () => {};
  return { room, crew: people.map((n) => { const p = room.addPlayer(n); p.send = (d) => { if (typeof d === 'string') { const m = JSON.parse(d); if (m.t === 'room') p.view = m; } }; return p; }) };
}
const voice = (n = 2000) => Buffer.alloc(n, 130);

test('ses bir bayta sığar: fısıltı da bağırış da yerinde kalır', () => {
  const pcm = Float32Array.from({ length: 2000 }, (_, i) => Math.sin(i / 7) * (i / 2000)), back = grow(shrink(pcm)); assert.equal(shrink(pcm).length, 2000);
  let worst = 0; for (let i = 0; i < pcm.length; i++) worst = Math.max(worst, Math.abs(pcm[i] - back[i])); assert.ok(worst < 0.03, `en çok ${worst}`); assert.ok(Math.abs(grow(shrink(new Float32Array([0])))[0]) < 1e-6);
});
test('kayıttan sessizlik atılır, uzun kayıt kesilir, boş kayıt nara sayılmaz', () => {
  const rate = 48_000, raw = new Float32Array(rate * 3); for (let i = rate; i < rate * 1.5; i++) raw[i] = 0.1 * Math.sin(i / 20);
  const cut = trim(raw, rate); assert.ok(cut.length > RATE * 0.45 && cut.length < RATE * 0.65, `${cut.length}`); assert.ok(Math.max(...cut) > 0.9, 'kısık kayıt yükseltilir');
  assert.ok(trim(raw.map((_, i) => Math.sin(i / 20)), rate).length <= RATE * LONG); assert.ok(RATE * LONG <= MOST, 'en uzun nara gişeden geçer'); assert.equal(trim(new Float32Array(rate), rate), null);
});
test('nara HTTP ile gelir, anahtarıyla dinlenir; yabancı, büyük ve aceleci kayıt geri çevrilir', async () => {
  const game = createGame(), port = await listen(game.http, 0, '127.0.0.1'), room = new Room('SESS', {}); game.rooms.set('SESS', room);
  try {
    const p = room.addPlayer('Ayşe', { send() {} }), at = `http://127.0.0.1:${port}/nara/SESS`, post = (body, token = p.token, id = p.id) => fetch(`${at}/${id}`, { method: 'POST', headers: { 'x-anahtar': token }, body });
    assert.equal((await post(voice())).status, 204); assert.equal((await post(voice())).status, 429, 'art arda yollanamaz'); const { key } = p.nara;
    const r = await fetch(`${at}/${key}`); assert.equal(r.status, 200); assert.equal((await r.arrayBuffer()).byteLength, 2000); assert.match(r.headers.get('cache-control'), /immutable/); assert.equal(r.headers.get('content-type'), 'application/octet-stream');
    p.sung = []; assert.equal((await post(voice(), 'baskasi')).status, 404); assert.equal((await post(voice(MOST + 1)).catch(() => ({ status: 413 }))).status, 413); assert.equal(p.nara.key, key);
    for (const bad of ['/nara/', '/nara/SESS', '/nara/YOKK/x', `/nara/SESS/${key}/x`, '/nara/SESS/yok']) assert.equal((await fetch(`http://127.0.0.1:${port}${bad}`)).status, 404, bad);
    p.sung = []; assert.equal((await post(Buffer.alloc(0))).status, 204); assert.equal(p.nara, null, 'boş kayıt siler');
  } finally { game.close(); }
});
test('birinci, sonuncunun gelecek maçtaki narasını kaydeder; hak bir maç sürer', () => {
  const { room, crew: [a, b, c] } = table(); room.addBot(); room.handle(a, { t: 'start' }); room.play(); for (const p of room.players) p.played = 1; a.score = 1; b.score = 7; c.score = 4; room.finish();
  assert.deepEqual(room.dare, { from: b.id, to: a.id }); assert.deepEqual(a.view.dare, room.dare);
  assert.equal(room.record(c, a.id, voice()), false, 'hakkı olmayan'); assert.equal(room.record(b, c.id, voice()), false, 'sonuncu olmayana'); assert.equal(room.record(b, a.id, voice()), true);
  const mine = a.view.players.find((p) => p.id === a.id); assert.equal(mine.taklit, 'Barış'); assert.equal(room.voice(mine.nara).length, 2000);
  room.record(a, a.id, voice(1000)); assert.equal(a.view.players.find((p) => p.id === a.id).nara, mine.nara, 'kendi kaydı onu susturamaz');
  room.handle(a, { t: 'start' }); assert.equal(a.view.dare, null); assert.ok(a.taklit); room.play(); for (const p of room.players) p.played = 1; room.finish(); assert.equal(a.taklit, null, 'sonraki maçın sonunda kalkar'); room.close();
});

test('yasanın adını yazan koyar: seçerken ya da sonradan bir kez; kayda geçmez', () => {
  const ledger = new Ledger(), { room, crew: [a, b] } = table(undefined, { ledger, rng: () => 0.4 }); room.handle(a, { t: 'start' }); room.play(); room.startPick([a.id]); const sure = room.pick.total;
  room.handle(b, { t: 'sel', title: 'Yabancı' }); assert.equal(room.pick.sel.title, ''); room.handle(a, { t: 'sel', title: '  Kerem’i\nÜzme  Yasası ve daha uzun bir ad  ' });
  assert.ok(room.pick.sel.title.length <= 26 && !/\n/.test(room.pick.sel.title)); assert.ok(room.pick.total > sure, 'ad yazana süre eklenir'); const uzun = room.pick.total; room.handle(a, { t: 'sel', title: 'Çay Kanunu' }); assert.equal(room.pick.total, uzun, 'bir kez');
  room.handle(a, { t: 'sel', who: room.pick.who[0] }); room.handle(a, { t: 'sel', what: room.pick.what[0] }); assert.equal(room.pick.sel.title, 'Çay Kanunu', 'kart seçimi adı silmez'); room.handle(a, { t: 'enact' });
  const [rule] = room.rules; assert.equal(rule.title, 'Çay Kanunu'); assert.equal(b.view.rules[0].title, 'Çay Kanunu'); room.handle(a, { t: 'ad', id: rule.id, title: 'Başka' }); assert.equal(rule.title, 'Çay Kanunu', 'ad değişmez');
  rule.title = null; room.handle(b, { t: 'ad', id: rule.id, title: 'Çalıntı' }); assert.equal(rule.title, null); room.handle(a, { t: 'ad', id: rule.id, title: 'x' }); assert.equal(rule.title, null); room.handle(a, { t: 'ad', id: rule.id, title: 'Sonradan Yasası' }); assert.equal(rule.title, 'Sonradan Yasası');
  room.finish(); assert.doesNotMatch(JSON.stringify(ledger.rows), /Sonradan|Çay/); room.close();
});
test('mühür düşülen yerin yanına, zeminin yettiği yere iner', () => {
  const disc = (x, y) => 400 - Math.hypot(x, y), [x, y] = groundFor(300, 400, disc, 150); assert.ok(disc(x, y) >= 150 && disc(x, y) < 175); assert.ok(Math.abs(y / x - 4 / 3) < 1e-9, 'düşülen yönde');
  const donut = (x, y) => Math.min(disc(x, y), Math.hypot(x, y) - 200), [a, b] = groundFor(400, 0, donut, 150); assert.ok(donut(a, b) > 90, 'yer yetmezse en genişi');
});

const pen = (room, by) => { room.round++; room.startPick([by.id]); };
test('ağız yasası: masa kalabalıksa hazır sözlerle gelir, bir maçta mutlaka çıkar, aynı anda tek olur', () => {
  const { room, crew: [a, b] } = table(['Ayşe', 'Barış', 'Can'], { rng: () => 0.5 }); room.handle(a, { t: 'start' }); room.play(); pen(room, a); assert.equal(room.pick.blank, false); room.enactRandom(); pen(room, a);
  assert.ok(room.pick.blank, 'ikinci yasada şans beklenmez'); assert.equal(new Set(room.pick.spoken).size, 3); assert.deepEqual(a.view.pick.spoken, room.pick.spoken); const söz = room.pick.spoken[1]; room.handle(a, { t: 'enact', text: söz }); assert.equal(room.rules.at(-1).text, söz);
  room.rng = () => 0; pen(room, b); assert.equal(room.pick.blank, false, 'yürürlükte zaten var'); room.close();
  const iki = table(['Ayşe', 'Barış'], { rng: () => 0.1 }); iki.room.handle(iki.crew[0], { t: 'start' }); iki.room.play(); pen(iki.room, iki.crew[0]); assert.ok(iki.room.pick.blank); assert.equal(iki.room.pick.spoken, null, 'iki kişiye söz gelmez'); iki.room.close();
  const sessiz = table(undefined, { rng: () => 0 }); sessiz.room.handle(sessiz.crew[1], { t: 'soz', on: false }); assert.ok(sessiz.room.spoken, 'misafir kapatamaz'); sessiz.room.handle(sessiz.crew[0], { t: 'soz', on: false }); sessiz.room.handle(sessiz.crew[0], { t: 'start' }); sessiz.room.play(); pen(sessiz.room, sessiz.crew[0]); assert.equal(sessiz.room.pick.blank, false); sessiz.room.close();
});
test('tutanak: çoğunluğun gösterdiği bir puan verir, yasanın sahibi alır; kararsız masa kimseyi yakmaz', () => {
  const start = () => { const t = table(['Ayşe', 'Barış', 'Can', 'Derya'], { rng: () => 0.1 }), [a] = t.crew; t.room.handle(a, { t: 'start' }); t.room.play(); pen(t.room, a); assert.equal(t.room.pick.tutanak, null); t.room.handle(a, { t: 'enact', text: 'Gülen yanar' }); for (const p of t.crew) p.score = 3; pen(t.room, t.crew[1]); return t; };
  const { room, crew: [a, b, c, d] } = start(), law = room.rules[0], say = (p, id) => room.handle(p, { t: 'tutanak', id }); assert.deepEqual(room.pick.tutanak.jury, [a.id, c.id, d.id], 'yazan meşgul');
  say(b, c.id); say(a, 99); say(a, undefined); assert.deepEqual(room.pick.tutanak.votes, {}); say(a, b.id); say(a, c.id); say(d, c.id); assert.equal(room.pick.tutanak.done, null); say(c, d.id); assert.deepEqual(room.pick.tutanak.done, { id: c.id });
  assert.deepEqual([a.score, c.score, d.score, law.kills, c.deeds.tutanak], [4, 2, 3, 1, 1]); say(d, a.id); assert.equal(a.score, 4, 'kapanan tutanak açılmaz'); room.enactRandom(); assert.equal(c.score, 2, 'bir kez'); room.close();
  const k = start(), [e, , g, f] = k.crew; k.room.handle(e, { t: 'tutanak', id: g.id }); k.room.handle(g, { t: 'tutanak', id: f.id }); k.room.handle(f, { t: 'tutanak', id: 0 }); assert.deepEqual(k.room.pick.tutanak.done, { id: 0 }); assert.deepEqual(k.crew.map((p) => p.score), [3, 3, 3, 3]); k.room.close();
  const y = start(), [u, , v] = y.crew; y.room.handle(u, { t: 'tutanak', id: u.id }); y.room.handle(v, { t: 'tutanak', id: u.id }); y.room.enactRandom(); assert.deepEqual([u.score, u.ownGoals], [2, 1], 'süre dolunca sayılır; kendi yasası, kendi cebinden'); y.room.close();
});
test('tutanak: suçlanan yazar damgayı basıp kaçamaz, oylar bitince ya da süre dolunca yasa çıkar; üç tutanak yiyene yenisi yazılmaz', () => {
  const open = () => { const t = table(['Ayşe', 'Barış', 'Can', 'Derya'], { rng: () => 0.1 }), [a, b] = t.crew; t.room.handle(a, { t: 'start' }); t.room.play(); pen(t.room, a); t.room.handle(a, { t: 'enact', text: 'Kimse abi diyemez' }); pen(t.room, b); return t; };
  const stamp = (room, p) => { const { who, what, blocked } = room.pick; for (const w of who) for (const x of what) if (!blocked.includes(`${w}+${x}`)) { room.handle(p, { t: 'sel', who: w, what: x }); return room.handle(p, { t: 'enact' }); } };
  const { room, crew: [a, b, c, d] } = open(), n = room.rules.length; stamp(room, b); assert.equal(room.phase, 'picking'); assert.equal(room.rules.length, n); assert.equal(a.view.pick.sealed, true); assert.ok(!('def' in a.view.pick));
  const sel = { ...room.pick.sel }; room.handle(b, { t: 'sel', who: room.pick.who.find((w) => w !== sel.who) }); room.handle(b, { t: 'enact' }); assert.deepEqual(room.pick.sel, sel, 'damgadan dönülmez');
  for (const p of [a, c, d]) room.handle(p, { t: 'tutanak', id: b.id }); assert.equal(b.deeds.tutanak, 1); assert.equal(room.rules.length, n + 1); assert.deepEqual([room.rules.at(-1).who, room.rules.at(-1).what], [sel.who, sel.what]); room.close();
  const k = open(); stamp(k.room, k.crew[1]); k.room.next(); assert.equal(k.room.rules.length, 2, 'oy çıkmazsa süre bekletir'); k.room.close();
  const g = open(); g.room.pick.since -= 60_000; stamp(g.room, g.crew[1]); assert.equal(g.room.rules.length, 2, 'süresi dolan tutanak bekletmez'); g.room.close();
  const z = open(), notes = [], [e, , f] = z.crew, was = e.send; e.send = (m) => { was(m); if (typeof m === 'string' && m.includes('tutanak yedi')) notes.push(m); }; f.told = 3; z.room.handle(e, { t: 'tutanak', id: f.id }); assert.equal(notes.length, 1); assert.deepEqual(z.room.pick.tutanak.votes, {}); z.room.close();
});
test('bir kişi dakikada en çok on kayıt yollar', async () => {
  const game = createGame(), port = await listen(game.http, 0, '127.0.0.1'), room = new Room('DOLU', {}); game.rooms.set('DOLU', room);
  try {
    const p = room.addPlayer('Ayşe', { send() {} }), post = () => fetch(`http://127.0.0.1:${port}/nara/DOLU/${p.id}`, { method: 'POST', headers: { 'x-anahtar': p.token }, body: voice() }).then((r) => r.status);
    p.sung = Array.from({ length: 9 }, () => Date.now() - 5000); assert.equal(await post(), 204); p.sung = p.sung.map((t) => t - 2000); assert.equal(await post(), 429); p.sung = p.sung.map((t) => t - 60_000); assert.equal(await post(), 204);
  } finally { game.close(); }
});
test('kullanılmayan nara tarayıcının belleğinde kalmaz', async () => {
  const { learn, recorded } = await import('../public/nara.js'), was = globalThis.fetch, asked = []; let late;
  globalThis.fetch = (url) => { asked.push(url); const ok = { ok: true, arrayBuffer: async () => new Uint8Array(20).buffer }; return url.endsWith('/gec') ? new Promise((done) => { late = () => done(ok); }) : Promise.resolve(ok); };
  const room = (nara) => ({ code: 'ABCD', players: [{ id: 1, nara }] }), tick = () => new Promise((r) => setTimeout(r, 5));
  try {
    learn(room('ilk')); await tick(); assert.ok(recorded(1)); learn(room('gec')); learn(room('son')); late(); await tick(); assert.ok(recorded(1));
    learn(room('ilk')); await tick(); learn(room('gec')); assert.equal(recorded(1), false, 'geç inen kayıt geri konmaz'); assert.deepEqual(asked.map((u) => u.split('/').at(-1)), ['ilk', 'gec', 'son', 'ilk', 'gec']);
  } finally { globalThis.fetch = was; }
});
