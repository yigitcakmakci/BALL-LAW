import test from 'node:test';
import assert from 'node:assert/strict';
import { Evening, matchPoints, total } from '../server/evening.js';
import { writeEvening } from '../server/gazette.js';
import { Room } from '../server/room.js';
import { MODES } from '../public/modes.js';

const p = (id, score, extra = {}) => ({ id, name: `K${id}`, color: id, bot: false, connected: true, score, wins: 0, deaths: 0, played: 3, deeds: {}, ...extra });
const counted = (votes) => ({ ...Object.fromEntries(Object.keys(MODES).map((mode) => [mode, 0])), ...votes }); // oy almayan mod da sayılır
const points = (players, wins) => Object.fromEntries([...matchPoints(players, wins)].map(([id, x]) => [id, x.points]));

test('gece puanı: SUMO ilk üçe 4-2-1, takımlı modda kazanana 3 ve her takımın en iyisine 1', () => {
  assert.deepEqual(points([p(1, 9), p(2, 14), p(3, 3), p(4, 0)]), { 1: 2, 2: 4, 3: 1, 4: 0 });
  assert.deepEqual(points([p(1, 9, { wins: 2 }), p(2, 9, { wins: 3 }), p(3, 9, { wins: 2 })]), { 1: 2, 2: 4, 3: 2 }, 'eşitler aynı sırayı alır');
  const teams = [p(1, 5, { team: 0 }), p(2, 8, { team: 0 }), p(3, 11, { team: 1 }), p(4, 0, { team: 1 })];
  assert.deepEqual(points(teams, [6, 4]), { 1: 3, 2: 4, 3: 1, 4: 0 });
  assert.deepEqual(points([p(1, 0, { team: 0 }), p(2, 0, { team: 1 })], [6, 0]), { 1: 3, 2: 0 }, 'hiç eleme yoksa en iyi yoktur');
});

// Saatler elle ilerletilir, maç oynanmadan bitirilir
function night(goal, people = 3, options = {}) {
  const views = new Map(), room = new Room('GECE', { rng: () => 0.5, ...options });
  room.setPhase = function (phase, ms, next) { this.phase = phase; this.next = next; this.phaseEndsAt = ms ? Date.now() + ms : 0; };
  room.runLoop = () => {};
  const join = (name) => { let id = 0; const q = room.addPlayer(name, { send: (d) => { if (typeof d !== 'string') return; const m = JSON.parse(d); if (m.t === 'room') views.set(id, m); } }); id = q.id; room.sync(); return q; };
  const crew = Array.from({ length: people }, (_, i) => join(`K${i + 1}`)), [host] = crew;
  room.handle(host, { t: 'evening', goal });
  const play = (scores, wins) => {
    room.handle(host, { t: 'start' });
    assert.notEqual(room.phase, 'lobby', 'maç başladı');
    for (const q of room.players) { q.played = 1; q.score = scores[q.name] ?? 0; }
    if (wins) room.match.wins = wins;
    room.finish();
  };
  return { room, host, crew, join, play, view: (q = host) => views.get(q.id), on: (q, m) => room.handle(q, m) };
}

test('gece akışı: mod oylanır, haritayı sonuncu seçer, son maç iki kat, sonunda gece gazetesi', () => {
  const { room, host, crew: [a, b, c], play, view, on } = night(3);
  assert.deepEqual([view().evening.no, view().evening.goal, view().evening.picker], [1, 3, host.id], 'ilk modu oda sahibi seçer');
  play({ K1: 9, K2: 5, K3: 1 });
  assert.equal(room.phase, 'final');
  on(a, { t: 'start' });
  assert.equal(room.phase, 'final', 'gecede maç gazeteden değil tablodan başlar');
  on(a, { t: 'lobby' });
  let e = view().evening;
  assert.deepEqual([room.phase, e.waiting, e.picker, e.votes], ['lobby', true, c.id, []]);
  assert.deepEqual(e.rows.map((r) => [r.name, r.total]), [['K1', 4], ['K2', 2], ['K3', 1]]);
  on(a, { t: 'start' });
  assert.equal(room.phase, 'lobby', 'oylama bitmeden başlamaz');
  on(a, { t: 'mode', mode: 'ferman' });
  on(b, { t: 'mode', mode: 'pvp' });
  on(b, { t: 'mode', mode: 'yok' });
  on(c, { t: 'map', map: 'arsiv' });
  assert.deepEqual([room.map, room.mode, view().evening.votes], [null, 'klasik', [[a.id, 'ferman'], [b.id, 'pvp']]], 'oylama sürerken mod ve harita değişmez');
  assert.ok(view().left > 5000, 'oy vermeyen varken süre kısalmaz');
  on(c, { t: 'mode', mode: 'pvp' });
  assert.ok(view().left <= 2500, 'herkes oy verince beklenmez');
  room.next();
  assert.deepEqual([room.mode, room.evening.waiting, view().evening.poll], ['pvp', false, { mode: 'pvp', count: counted({ pvp: 2, ferman: 1 }), drawn: false }]);
  for (const q of [a, b, c]) on(q, { t: 'mode', mode: 'ferman' });
  assert.equal(room.mode, 'pvp', 'oylamadan sonra modu kimse değiştiremez');
  on(a, { t: 'map', map: 'adliye' });
  assert.equal(room.map, null, 'harita oda sahibinde değil');
  on(c, { t: 'map', map: 'arsiv' });
  assert.equal(room.map, 'arsiv', 'haritayı sonuncu seçer');
  a.team = 0; b.team = 1; c.team = 1;
  play({ K1: 6, K2: 2, K3: 7 }, [2, 6]);
  assert.equal(view().evening.matches[1].winner, 'Muhalefet');
  on(a, { t: 'lobby' });
  e = view().evening;
  assert.deepEqual(Object.fromEntries(e.rows.map((r) => [r.name, r.points])), { K1: [4, 1], K2: [2, 3], K3: [1, 4] });
  assert.equal(e.final, true);
  for (const q of [a, b, c]) on(q, { t: 'mode', mode: 'klasik' });
  room.next();
  play({ K1: 1, K2: 8, K3: 5 });
  assert.equal(room.evening.over, true);
  on(a, { t: 'lobby' });
  assert.deepEqual([room.mode, room.arena.king.id], ['taht', b.id], 'gazeteden önce final: taç önde olanda');
  room.arena.close(room.arena.king); room.arena.seal(); room.match.endRound(); room.next(); // tacını korur
  assert.deepEqual([room.phase, view().evening.closed, view().gazette.lead.name], ['final', true, 'K2']);
  assert.deepEqual(view().evening.rows.map((r) => r.total), [13, 9, 7], 'son maçın puanı iki kat');
  on(a, { t: 'lobby' });
  assert.deepEqual([room.phase, room.evening], ['lobby', null]);
  room.close();
});

test('kimse oy vermezse kura çekilir; ayrılan aynı adla dönünce puanını geri alır', () => {
  const { room, crew: [a, b, c], play, join, view, on } = night(5);
  play({ K1: 9, K2: 5, K3: 1 });
  on(a, { t: 'lobby' });
  room.remove(c);
  assert.equal(view().evening.picker, b.id, 'sonuncu çıktıysa ondan önceki seçer');
  assert.deepEqual(view().evening.rows.map((r) => [r.name, r.here]), [['K1', true], ['K2', true], ['K3', false]]);
  room.next();
  assert.deepEqual([room.evening.waiting, room.evening.poll.mode, room.evening.poll.drawn], [false, room.mode, true]);
  const again = join('K3');
  assert.equal(view().evening.rows.find((r) => r.id === again.id).total, 1);
  assert.equal(view().evening.rows.length, 3);
  assert.equal(view().evening.picker, again.id);
  join('Yeni');
  assert.equal(view().evening.rows.at(-1).total, 0);
  room.close();
});

test('gece erken bitirilebilir, yarıda kalan maç tabloya yazılmaz, tek maçta değişen bir şey yok', () => {
  const { room, crew: [a, b, c], play, view, on } = night(5);
  play({ K1: 9, K2: 5, K3: 1 });
  on(a, { t: 'lobby' });
  for (const q of [a, b, c]) on(q, { t: 'mode', mode: 'ferman' });
  room.next();
  on(a, { t: 'start' });
  room.backToLobby('Yeterli oyuncu kalmadı, maç durdu.');
  assert.deepEqual([room.mode, room.evening.waiting, room.evening.matches.length], ['ferman', false, 1]);
  on(b, { t: 'dawn' });
  assert.equal(room.phase, 'lobby', 'geceyi yalnızca oda sahibi bitirir');
  on(a, { t: 'evening', goal: 0 });
  assert.ok(room.evening, 'başlamış gece kapatılamaz, bitirilir');
  on(a, { t: 'dawn' });
  assert.deepEqual([view().phase, view().evening.closed, view().gazette.lead.name], ['final', true, 'K1']);
  room.close();
  const plain = night(4);
  assert.equal(plain.room.evening, null, 'geçersiz uzunluk');
  plain.play({ K1: 3 });
  plain.on(plain.host, { t: 'start' });
  assert.equal(plain.room.phase, 'countdown', 'gece yoksa tekrar oynanır');
  assert.equal(plain.view().evening, null);
  plain.room.close();
});

test('takımlar puana göre dengelenir, maç sürerken tablo yollanmaz', () => {
  const { room, crew, crew: [a], play, view, on } = night(3, 6);
  play({ K1: 9, K2: 8, K3: 7, K4: 6, K5: 5, K6: 4 });
  on(a, { t: 'lobby' });
  const sums = [0, 1].map((t) => room.players.filter((q) => q.team === t).reduce((s, q) => s + total(room.evening.rows.find((r) => r.id === q.id)), 0));
  assert.deepEqual([...sums].sort(), [3, 4]);
  assert.equal(room.players.filter((q) => q.team === 0).length, 3);
  for (const q of crew) on(q, { t: 'mode', mode: 'pvp' });
  room.next();
  on(a, { t: 'start' });
  assert.deepEqual(view().evening, { goal: 3, no: 2, final: false });
  room.close();
});

test('gece gazetesi yalnızca olanı yazar', () => {
  const e = new Evening(3, () => 0), crew = [p(1, 9), p(2, 5), p(3, 1)];
  const room = (scores, extra = {}) => { crew.forEach((q, i) => { q.score = scores[i]; q.deeds = extra.deeds?.[i] ?? {}; }); return { players: crew, history: extra.history ?? [], mode: extra.mode ?? 'klasik', map: null, match: extra.match ?? null, find: (id) => crew.find((q) => q.id === id) }; };
  e.record(room([9, 5, 1], { deeds: [{ victims: { 2: 3 } }], history: [{ owner: 3, who: 'dash', what: 'bomb', kills: 6, ownerName: 'K3' }] }));
  e.record(room([5, 1, 9], { deeds: [{ victims: { 2: 2 } }] }));
  e.record(room([1, 5, 9]));
  const g = writeEvening(e, [], () => 0), text = g.items.map((i) => i.text).join(' ');
  assert.deepEqual(e.standing().map((r) => [r.name, total(r)]), [['K3', 13], ['K1', 8], ['K2', 7]]);
  assert.deepEqual([g.lead.name, g.lead.title], ['K3', 'Uyuyor sanmıştık']);
  assert.match(text, /K1 bütün gece 5 kez aynı kişiyi düşürdü: K2\./);
  assert.match(text, /K1 son maça lider girdi/);
  assert.match(text, /"Atılan bomba bırakır" 6 kurban aldı\. Yazan: K3\./);
  assert.ok(g.items.length <= 6 && !/maç oynandı/.test(text));
  assert.ok([1, 2].every((id) => g.items.some((i) => i.who === id)), 'manşetteki dışında herkese bir haber');
  const printed = [], seen = [1, 2].flatMap(() => { const n = writeEvening(e, printed, () => 0); return [n.lead, ...n.items].map((i) => i.title); });
  assert.equal(new Set(seen).size, seen.length, 'ikinci baskı başlık yinelemez');
  e.matches[0].deadly.title = 'Selam Yasası';
  assert.ok(writeEvening(e, [], () => 0).items.some((i) => i.title === 'Selam Yasası' && i.who === 3), 'adı olan yasada başlık o ad');
});

test('oylama: az önceki mod yeniden kazanabilir, oy değişebilir, eşitlikte yalnızca önde olanlar kuraya girer', () => {
  let roll = 0.5;
  const { room, crew: [a, b, c, d], play, view, on } = night(5, 4, { rng: () => roll });
  room.addBot();
  play({ K1: 9, K2: 5, K3: 1 });
  on(a, { t: 'lobby' });
  on(room.players.at(-1), { t: 'mode', mode: 'ferman' });
  assert.deepEqual(view().evening.votes, [], 'bot oy kullanmaz');
  for (const q of [a, b, c, d]) on(q, { t: 'mode', mode: 'pvp' });
  for (const q of [a, b, c]) on(q, { t: 'mode', mode: 'klasik' });
  room.next();
  assert.deepEqual([room.mode, view().evening.poll.count], ['klasik', counted({ klasik: 3, pvp: 1 })], 'art arda aynı mod');
  play({ K1: 9, K2: 5, K3: 1 });
  on(a, { t: 'lobby' });
  for (const [q, mode] of [[a, 'ferman'], [b, 'pvp'], [c, 'pvp'], [d, 'ferman']]) on(q, { t: 'mode', mode });
  roll = 0.99;
  room.next();
  assert.deepEqual([room.mode, view().evening.poll.drawn], ['ferman', true]);
  play({ K1: 1 }, [6, 2]);
  on(a, { t: 'lobby' });
  on(a, { t: 'mode', mode: 'klasik' });
  on(b, { t: 'mode', mode: 'pvp' });
  on(c, { t: 'mode', mode: 'pvp' });
  room.disconnect(b);
  room.disconnect(d);
  assert.deepEqual([view().evening.votes.length, view().left <= 2500], [2, true], 'kopanın oyu sayılmaz, kalan herkes oy verdiyse beklenmez');
  assert.deepEqual(room.evening.rows.slice(0, 4).map((r) => [r.votes, r.heard]), [[2, 2], [2, 1], [2, 1], [2, 1]]);
  room.close();
});

test('sıradaki oyun belli olduktan sonra gece bitirilirse önceki oyunun yasaları yeni oyunun kartlarıyla okunmaz', () => {
  const { room, crew: [a, b, c], on, view } = night(3); on(a, { t: 'start' }); room.play(); room.startPick([a.id]); room.enactRandom(); assert.equal(room.history.length, 1);
  for (const q of room.players) { q.played = 1; q.score = q.id; } room.finish(); on(a, { t: 'lobby' }); for (const q of [a, b, c]) on(q, { t: 'mode', mode: 'golf' }); room.next?.();
  assert.equal(room.mode, 'golf'); on(a, { t: 'dawn' }); assert.equal(view().phase, 'final'); assert.deepEqual(view().history ?? [], []); room.close();
});
test('dolmuş kalkarken eksilen takım dengelenir', () => {
  const room = new Room('DENGE', { town: true, rng: () => 0.5 }), crew = ['A', 'B', 'C', 'D'].map((n) => room.addPlayer(n, { send() {} })); room.mode = 'pvp'; crew.forEach((q, i) => { q.team = i < 3 ? 0 : 1; });
  try { room.hall.launch('pvp'); Object.assign(room.hall.bus, { phase: 'leave', open: true }); room.stream(room.hall.snapshot()); assert.equal(crew.filter((q) => q.team === 0).length, 2); } finally { room.close(); }
});
test('geceye sonradan gelip kazanan için "ilk maçtan beri önde" denmez', () => {
  const e = new Evening(3, () => 0), crew = [p(1, 9), p(2, 5), p(3, 1)], late = p(4, 0);
  const room = (who, scores) => { who.forEach((q, i) => { q.score = scores[i]; q.deeds = {}; }); return { players: who, history: [], mode: 'klasik', map: null, match: null, find: (id) => who.find((q) => q.id === id) }; };
  e.record(room(crew, [5, 9, 1])); e.record(room([...crew, late], [5, 1, 2, 20])); e.record(room([...crew, late], [5, 1, 2, 20]));
  const g = writeEvening(e, [], () => 0); assert.equal(g.lead.name, 'K4'); assert.doesNotMatch(g.lead.title + g.lead.text, /İlk maçtan|Koltuktan hiç|Tabelayı hiç/);
});
