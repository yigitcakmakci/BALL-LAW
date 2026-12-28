import test from 'node:test';
import assert from 'node:assert/strict';
import { Hall } from '../server/hall.js';
import { Room } from '../server/room.js';
import { Mirror } from '../public/town/mirror.js';
import { decode, withEvents } from '../public/wire.js';
import { encodeTown } from '../public/town/frames.js';
import { BARBUT, CARD_TABLES, CASH, DOORS, DOWN, KITE, POKER, ROULETTE, SALON, SLOTS, TRACK, UP, reaches, zoneAt } from '../public/town/plan.js';
import { AID, BETTING, GRID, LIMIT, ORDER, POKER_SEAT, PURSE, SCREEN, SPINNING, SPOTS, WHEEL, atWheel, natural, seatId, spotAt, toneOf, worth } from '../public/town/luck.js';

const dice = (seed) => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
const folk = (n, bot = false) => Array.from({ length: n }, (_, i) => ({ id: i + 1, name: `P${i + 1}`, color: i, team: i % 2, bot }));
const put = (hall, id, x, y) => Object.assign(hall.byId.get(id), { x, y, vx: 0, vy: 0 });
const run = (hall, seconds, stop = () => false) => { const all = []; for (let i = 0; i < seconds * 60; i++) { hall.events.length = 0; hall.step(); all.push(...hall.events); if (stop()) break; } return all; };
const card = (name, suit = 0) => ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'].indexOf(name) + suit * 13;
const cards = (text) => text.split(' ').map((q) => card(q));
const spot = (name) => SPOTS.findIndex((q) => q.name === name);
const table = (hall, id) => put(hall, id, ROULETTE.x + 60 + id * 60, ROULETTE.y + ROULETTE.h + 40); // rulet masasının önü
const chips = (hall, id) => hall.luck.wallet(id).chips;

// n kişi aynı masada, sırasıyla oturur. deck: çekilecek kartlar (oyuncular, memur, oyuncular, memur, sonra çekilenler)
function seated(n, deck) {
  const hall = new Hall({ players: folk(n), rng: dice(11) }), t = hall.luck.tables[0], left = cards(deck);
  hall.luck.draw = () => { assert.ok(left.length, 'deste bitti'); return left.shift(); };
  for (let i = 0; i < n; i++) { const at = CARD_TABLES[0].seats[i]; put(hall, i + 1, at.x, at.y + 32); hall.act(i + 1); assert.equal(hall.byId.get(i + 1).seat, seatId(0, i)); }
  return { hall, t, left, play: (id, m) => hall.luck.play(id, m), to: (phase) => { const e = run(hall, 60, () => t.phase === phase); assert.equal(t.phase, phase); return e; } };
}

test('talih salonu hanın altındadır; merdivenden inilir, bütün masalara, makinelere ve kasaya yürünür', () => {
  const front = [60, 120, 180].map((x) => [ROULETTE.x + x, ROULETTE.y + ROULETTE.h + 40]), foot = { x: DOORS[UP].x + DOORS[UP].out[0], y: DOORS[UP].y + DOORS[UP].out[1] };
  for (const [x, y] of front) assert.ok(atWheel({ x, y }));
  assert.ok(!atWheel(CASH.at) && !atWheel({ x: 500, y: 700 }));
  const spots = [[CASH.at.x, CASH.at.y], ...front, ...SLOTS.map((q) => [q.at.x, q.at.y]), ...[...CARD_TABLES, POKER].flatMap((q) => q.seats.map((s) => [s.x, s.y + 34])), ...[BARBUT, TRACK, KITE].map((q) => [q.x + q.w / 2, q.y + q.h + 40])];
  for (const [x, y] of spots) { assert.equal(zoneAt(x, y), SALON); assert.ok(reaches(foot.x, foot.y, x, y), `${x}, ${y}`); }
  const hall = new Hall({ players: folk(1), rng: dice(3) }), p = hall.byId.get(1);
  for (const [k, to] of [[DOWN, UP], [UP, DOWN]]) { put(hall, 1, DOORS[k].x, DOORS[k].y + 20); p.passed = 0; run(hall, 0.2); assert.ok(Math.hypot(p.x - DOORS[to].x - DOORS[to].out[0], p.y - DOORS[to].y - DOORS[to].out[1]) < 30, DOORS[k].id); run(hall, 1.2); }
});

test('örtüdeki her yer doğru sayıları tutar, hiçbiri kasaya ayrıca kazandırmaz', () => {
  assert.equal(new Set(ORDER).size, 37);
  for (const q of SPOTS) {
    const n = ORDER.filter((k) => q.has(k)).length;
    assert.equal(n * (q.pays + 1), 36, q.name);
    assert.equal(spotAt(q.x + q.w / 2, q.y + q.h / 2), SPOTS.indexOf(q), `${q.name} yerinde`);
    assert.ok(q.x > WHEEL.x + WHEEL.r && q.x + q.w < SCREEN[0] && q.y + q.h < SCREEN[1], `${q.name} ekrana sığar`);
  }
  assert.deepEqual([toneOf(0), toneOf(32), toneOf(15)], ['yeşil', 'kırmızı', 'siyah']);
  assert.equal(spotAt(GRID.x - 5, GRID.y), -1);
  const at = (name) => ORDER.filter((k) => SPOTS[spot(name)].has(k)).sort((a, b) => a - b);
  assert.deepEqual(at('Üst sıra'), [3, 6, 9, 12, 15, 18, 21, 24, 27, 30, 33, 36]);
  assert.deepEqual(at('Alt sıra').slice(0, 3), [1, 4, 7]);
  assert.deepEqual([at('Orta 12')[0], at('Orta 12').at(-1), at('19-36')[0]], [13, 24, 19]);
});

test('rulet: masanın başındaki fiş koyar, geri alır, topu attırır; top dönünce ödenir', () => {
  const hall = new Hall({ players: folk(2), rng: dice(4) }), { luck } = hall, n = spot('17');
  put(hall, 1, 500, 700);
  assert.equal(luck.play(1, { do: 'bet', n, sum: 5 }), false, 'uzaktan fiş konmaz');
  table(hall, 1); table(hall, 2);
  assert.equal(luck.play(1, { do: 'spin' }), false, 'fişi olmayan topu attıramaz');
  assert.ok(luck.play(1, { do: 'bet', n, sum: 10 }) && luck.play(1, { do: 'bet', n, sum: 5 }));
  assert.deepEqual([chips(hall, 1), luck.wheel.bets], [PURSE - 15, [{ id: 1, spot: n, sum: 15 }]]);
  for (const bad of ['length', -1, 99, null, 1.5, {}]) assert.equal(luck.play(1, { do: 'bet', n: bad, sum: 5 }), false);
  assert.ok(luck.play(1, { do: 'back' }));
  assert.deepEqual([chips(hall, 1), luck.wheel.until], [PURSE, 0]);

  luck.play(1, { do: 'bet', n, sum: 10 });
  assert.ok(luck.play(2, { do: 'bet', n: spot('Kırmızı'), sum: 1e9 }), 'uydurma tutar en küçük ikinci fişe iner');
  assert.equal(chips(hall, 2), PURSE - 10);
  assert.equal(luck.state().wheel.n, null, 'bahis açıkken sonuç yok');
  assert.ok(luck.play(1, { do: 'spin' }));
  assert.ok(luck.wheel.until - hall.t <= 5 && luck.wheel.until > hall.t, 'öbürüne beş saniye kalır');
  run(hall, BETTING, () => luck.wheel.phase === 'spin');
  assert.equal(luck.play(2, { do: 'back' }), false, 'dönerken fiş geri alınmaz');
  luck.wheel.n = 17;
  const got = run(hall, SPINNING + 1, () => luck.wheel.phase === 'pay');
  assert.deepEqual(got.filter((e) => ['drop', 'win', 'lose'].includes(e[0])), [['drop', 17], ['win', 1, 350, 1], ['lose', 2, 10, 0]]);
  assert.deepEqual([chips(hall, 1), chips(hall, 2), luck.wheel.last], [PURSE + 350, PURSE - 10, [17]]);
  run(hall, 5);
  assert.deepEqual([luck.wheel.phase, luck.wheel.bets], ['open', []]);
});

test('21 sayımı: as 1 ya da 11, resimli kartlar 10 sayılır', () => {
  const sum = (text) => worth(cards(text)).sum;
  assert.deepEqual([sum('A K'), sum('A A 9'), sum('A 9 5'), sum('K Q 5')], [21, 21, 15, 25]);
  assert.ok(natural(cards('A Q')) && !natural(cards('7 7 7')));
  assert.equal(sum('A Q'), LIMIT);
  assert.equal(worth([card('10'), -1]).sum, 10, 'kapalı kart sayılmaz');
});

test('21: kartlar dağıtılır, kalan ve batan ödenir, kapalı kart kimseye gitmez', () => {
  // P1 10+9 kalır; P2 10+6 çeker, 10 gelir; memur 10+8 durur
  const { hall, t, play, to } = seated(2, '10 J K 9 6 8 10');
  assert.ok(play(1, { do: 'bet', sum: 25 }) && play(2, { do: 'bet', sum: 50 }));
  assert.equal(play(2, { do: 'hit' }), false, 'kart dağıtılmadan çekilmez');
  to('play');
  assert.deepEqual(hall.luck.state().tables[0].house, [card('K'), -1]);
  assert.ok(!JSON.stringify(hall.luck.state()).includes('shoe'), 'deste gönderilmez');
  Object.assign(hall.byId.get(1), { ix: 0, iy: 1 });
  run(hall, 0.5);
  assert.equal(hall.byId.get(1).seat, seatId(0, 0), 'elinde kart varken kalkılmaz');
  Object.assign(hall.byId.get(1), { ix: 0, iy: 0 });
  hall.pressDash(1);
  assert.equal(t.seats[0].state, 'stand', 'boşluk durdurur');
  assert.ok(play(2, { do: 'hit' }));
  assert.equal(t.seats[1].state, 'bust');
  assert.equal(play(2, { do: 'hit' }), false);
  const e = to('pay');
  assert.deepEqual(e.filter((q) => ['win', 'lose'].includes(q[0])), [['win', 1, 25, 0], ['lose', 2, 50, 0]]);
  assert.deepEqual([chips(hall, 1), chips(hall, 2)], [PURSE + 25, PURSE - 50]);
  assert.deepEqual(hall.luck.state().tables[0].house, [card('K'), card('8')], 'el bitince açılır');
  to('bet');
  assert.deepEqual([t.house, t.seats[0].cards, t.seats[1].stake], [[], [], 0], 'yeni el boş masayla başlar');
  assert.ok(play(1, { do: 'bet', sum: 5 }) && !play(2, { do: 'law', law: 'sinir' }), 'masada yasa yoktur');
});

test('21: çift kartla tam sınır bir buçuk katını, ikiye katlama iki katını öder; berabere fişi geri verir', () => {
  // P1 A+K; P2 5+6 katlar, 10 gelir; P3 10+8; memur 10+8
  const { hall, t, play, to } = seated(3, 'A 5 10 10 K 6 8 8 10');
  play(1, { do: 'bet', sum: 5 }); play(2, { do: 'bet', sum: 50 }); play(3, { do: 'bet', sum: 10 });
  to('play');
  assert.equal(t.seats[0].state, 'stand', 'elinde 21 olan beklemez');
  assert.ok(play(2, { do: 'double' }));
  assert.deepEqual([t.seats[1].stake, chips(hall, 2), play(2, { do: 'double' })], [100, 0, false]);
  hall.pressDash(3);
  to('pay');
  assert.deepEqual(t.seats.map((q) => q?.won), [8, 100, 0, undefined]);
  assert.deepEqual([1, 2, 3].map((id) => chips(hall, id)), [PURSE + 8, PURSE + 100, PURSE]);
});

test('21: memur 17\'nin altında çeker, 17 ve üstünde durur', () => {
  const hand = (deck) => { const { hall, t, play, to } = seated(1, deck); play(1, { do: 'bet', sum: 10 }); to('play'); hall.pressDash(1); to('pay'); return [chips(hall, 1) - PURSE, t.house.length]; };
  assert.deepEqual(hand('10 10 8 7'), [10, 2]);
  assert.deepEqual(hand('10 10 8 6 3'), [-10, 3]);
});

test('fişi biten kasadan veresiye alır; fişi olan ve ortada fişi duran alamaz', () => {
  const hall = new Hall({ players: folk(1), rng: dice(2) }), { luck } = hall, w = luck.wallet(1);
  put(hall, 1, CASH.at.x, CASH.at.y);
  hall.act(1);
  assert.equal(w.chips, PURSE);
  w.chips = 0; luck.wheel.bets = [{ id: 1, spot: 3, sum: 20 }];
  hall.act(1);
  assert.equal(w.chips, 0);
  luck.wheel.bets = [];
  hall.act(1);
  assert.deepEqual([w.chips, w.broke], [AID, 1]);
});

test('dolmuş gelince, maç başlayınca ve odadan çıkınca fişler sahibine döner, koltuk boşalır', () => {
  const { hall, t, play, to } = seated(3, '10 10 10 10 9 9 9 9'), { luck } = hall;
  for (const id of [1, 2, 3]) play(id, { do: 'bet', sum: 50 });
  to('play');
  hall.remove(1);
  assert.deepEqual([t.seats[0], chips(hall, 1)], [null, PURSE]);
  hall.launch('klasik');
  run(hall, 60, () => hall.bus?.done);
  assert.ok(hall.players.every((p) => p.aboard && p.seat === null) && t.seats.every((q) => !q), 'dolmuş masadakini de alır');
  luck.wheel.bets = [{ id: 2, spot: 5, sum: 10 }]; luck.wallet(2).chips -= 10;
  const before = chips(hall, 2);
  hall.reopen();
  assert.deepEqual([chips(hall, 2) - before, luck.wheel.bets, luck.tables[0].phase], [10, [], 'bet']);
});

test('yürüyen ya da Kalk diyen tabureden kalkar, ortadaki fişini geri alır', () => {
  const { hall, t, play } = seated(1, '10'), p = hall.byId.get(1);
  play(1, { do: 'bet', sum: 25 });
  run(hall, 0.1);
  p.iy = 1;
  run(hall, 0.4);
  assert.deepEqual([p.seat, t.seats[0], chips(hall, 1), t.until], [null, null, PURSE, 0]);
  assert.ok(p.y > CARD_TABLES[0].seats[0].y + 30, 'masanın dışında');

  const two = seated(1, '10 10 5 5');
  two.play(1, { do: 'bet', sum: 25 });
  assert.ok(two.play(1, { do: 'rise' }));
  assert.deepEqual([two.hall.byId.get(1).seat, chips(two.hall, 1)], [null, PURSE]);
  two.hall.act(1); two.play(1, { do: 'bet', sum: 25 }); two.to('play');
  assert.equal(two.play(1, { do: 'rise' }), false, 'elinde kart varken kalkılmaz');
});

test('yedi bot salonda oyalanır: her oyun oynanır, fişler eksiye düşmez, haber seyrek gider', () => {
  const hall = new Hall({ players: [...folk(1), ...folk(8, true).slice(1)], rng: dice(21) }), { luck } = hall, seen = new Set(), me = POKER.seats[1];
  put(hall, 1, me.x, me.y + 24); hall.act(1); // tek insan pokerde oturur, sesi çıkmaz
  assert.equal(hall.byId.get(1).seat, POKER_SEAT + 1);
  let news = 0, size = 0;
  for (let i = 0; i < 150 * 60; i++) {
    hall.events.length = 0;
    for (const b of hall.players) if (b.bot && b.job?.kind !== 'luck' && b.seat === null) b.job = { kind: 'luck', until: hall.t + 40 };
    hall.step();
    for (const e of hall.events) seen.add(e[0]);
    for (const [id, m] of i % 2 ? [] : luck.fresh()) { assert.equal(id, 1); news++; size += JSON.stringify(m).length; }
    for (const w of luck.purse.values()) assert.ok(Number.isInteger(w.chips) && w.chips >= 0);
    for (const p of hall.players) assert.ok(Number.isFinite(p.x) && Number.isFinite(p.y));
  }
  for (const kind of ['stake', 'spin', 'drop', 'chair', 'ante', 'card', 'flip', 'win', 'lose', 'hole', 'fold', 'lever', 'throw', 'dice', 'race', 'finish', 'lift', 'snap']) assert.ok(seen.has(kind), kind);
  assert.ok(news / 150 < 8, `saniyede ${(news / 150).toFixed(1)} haber`);
  assert.ok(size / 150 < 2500, `saniyede ${(size / 150).toFixed(0)} bayt`);
});

test('ekran masayı karelerle aynı anda görür; maçtan dönünce eski masa kalmaz', () => {
  const hall = new Hall({ players: folk(1), rng: dice(6) }), mirror = new Mirror(), people = [{ id: 1, name: 'P1', color: 0, team: 0 }];
  const feed = (ms, tour) => { const s = { ...hall.snapshot(), tour }; mirror.push(decode(withEvents(encodeTown(s), s.e)), ms); for (const [, m] of hall.luck.fresh()) mirror.casino(JSON.parse(JSON.stringify(m))); };
  const at = CARD_TABLES[1].seats[2];
  put(hall, 1, at.x, at.y + 32);
  let ms = 0;
  const go = (n, tour = 1) => { for (let i = 0; i < n; i++) { ms += 1000 / 60; hall.step(); if (i % 2) { feed(ms, tour); hall.events.length = 0; } mirror.show(ms, 1 / 60, people, 'klasik'); } };
  go(60); hall.act(1); hall.luck.play(1, { do: 'bet', sum: 10 }); go(60);
  assert.equal(mirror.byId.get(1).seat, seatId(1, 2));
  assert.deepEqual([mirror.luck.tables[1].seats[2].stake, mirror.luck.purse.get(1).chips], [10, PURSE - 10]);
  hall.reopen(); go(60, 2);
  assert.equal(mirror.luck.tables[1].seats[2], null);
  put(hall, 1, at.x, at.y + 32); go(60, 2);
  assert.equal(mirror.luck.purse.get(1).chips, PURSE, 'salona yeniden inen her şeyi alır');
});

test('odada talih mesajı yalnızca mahallede işler, sonradan gelene durum yollanır', () => {
  const room = new Room('TEST', { town: true, rng: dice(40) }), got = [];
  try {
    const a = room.addPlayer('Ayşe', { send: (d) => { if (typeof d === 'string') got.push(JSON.parse(d)); } });
    clearInterval(room.loop);
    const beat = () => { room.hall.step(); room.stream(room.hall.snapshot()); return got.findLast((m) => m.t === 'luck'); }, n = spot('Tek');
    beat();
    assert.equal(beat(), undefined, 'yukarıdakine salonun durumu gitmez');
    table(room.hall, a.id);
    assert.deepEqual(beat().purse, [[a.id, PURSE, 0]]);
    got.length = 0;
    room.recall(a);
    assert.deepEqual(beat().purse, [[a.id, PURSE, 0]], 'bağlantısı kopup dönen her şeyi yeniden alır');
    room.handle(a, { t: 'luck', do: 'bet', n, sum: 25 });
    assert.deepEqual(beat().wheel.bets, [{ id: a.id, spot: n, sum: 25 }]);
    for (const bad of [{}, { do: 'law' }, { do: 'bet', n: 'length' }, { do: 'hit', n: 3 }, { do: 'rise' }, { do: 'spin' }, { at: 'slots', do: 'pull' }, { at: 'kite', do: 'pull' }, { at: 'purse', do: 'bet' }, { at: '__proto__', do: 'go' }, { at: 'dice', do: 'bet', n: 'x' }]) room.handle(a, { t: 'luck', ...bad });
  } finally { room.close(); }
});
