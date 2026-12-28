import test from 'node:test';
import assert from 'node:assert/strict';
import { Hall } from '../server/hall.js';
import { BARBUT, KITE, POKER, SLOTS, TRACK } from '../public/town/plan.js';
import { POKER_SEAT, PURSE, staked } from '../public/town/luck.js';
import { BLINDS, DICE_PAY, FEED, HANDS, JACKPOT, PULL, RACE_PAY, RACING, REELING, SNAILS, STRIP, TURN, climb, crawl, handOf, lineOf, oddsOf, potsOf, raiseTo, snapAt, strength, verdict } from '../public/town/games.js';

const seedy = (seed) => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
const folk = (n) => Array.from({ length: n }, (_, i) => ({ id: i + 1, name: `P${i + 1}`, color: i, team: i % 2, bot: false }));
const put = (hall, id, x, y) => Object.assign(hall.byId.get(id), { x, y, vx: 0, vy: 0 });
const run = (hall, seconds, stop = () => false) => { const all = []; for (let i = 0; i < seconds * 60 && !stop(); i++) { hall.events.length = 0; hall.step(); all.push(...hall.events); } return all; };
const chips = (hall, id) => hall.luck.wallet(id).chips, front = (hall, id, q) => put(hall, id, q.x + 40 + id * 50, q.y + q.h + 38);
const card = (text) => ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'].indexOf(text.slice(0, -1)) + 'mçtl'.indexOf(text.at(-1)) * 13; // Am: mührün ası
const cards = (text) => text.split(' ').map(card), hand = (text) => strength(cards(text));
const worthAll = (hall) => { const { luck } = hall, ids = new Set([...hall.players.map((p) => p.id), ...luck.poker.seats.map((q) => q?.id ?? 1)]); return [...ids].reduce((s, id) => s + luck.wallet(id).chips + staked(luck, id), 0); };

// --- poker ----------------------------------------------------------------------------------

test('poker elleri doğru sıralanır, eşitlikte yan kartlar bakar', () => {
  const order = ['Am Kç 9t 7l 4m 3ç 2t', 'Am Aç 9t 7l 4m 3ç 2t', 'Am Aç 9t 9l 4m 3ç 2t', 'Am Aç At 7l 4m 3ç 2t', 'Am 2ç 3t 4l 5m Kç Qt', '5m 6ç 7t 8l 9m Kç Qt', 'Am Jm 9m 7m 4m 3ç 2t', 'Am Aç At 7l 7m 3ç 2t', 'Am Aç At Al 7m 3ç 2t', '5m 6m 7m 8m 9m Am Kç'];
  const worth = order.map(hand);
  assert.deepEqual(worth.map((v) => HANDS[handOf(v)]), ['Boş el', 'Çift', 'İki çift', 'Üçlü', 'Kent', 'Kent', 'Renk', 'Ful', 'Kare', 'Sıralı renk']);
  worth.reduce((a, b) => { assert.ok(b > a); return b; });
  assert.ok(hand('Am Aç Kt 7l 4m') > hand('At Al Qt Jl 9m'), 'büyük yan kart kazanır');
  assert.equal(hand('Am Aç Kt Ql Jm 3ç 2t'), hand('At Al Km Qç Jt 4ç 2l'), 'altıncı kart sayılmaz');
});

test('az fişle giren yalnızca kendi koyduğu kadarını alır; çekilenin fişi ortada kalır', () => {
  assert.deepEqual(potsOf([{ id: 1, put: 20, live: true }, { id: 2, put: 50, live: true }, { id: 3, put: 50, live: true }, { id: 4, put: 10, live: false }]), [{ sum: 70, who: [1, 2, 3] }, { sum: 60, who: [2, 3] }]);
  assert.deepEqual(potsOf([{ id: 1, put: 20, live: true }, { id: 2, put: 50, live: true }]).at(-1), { sum: 30, who: [2] }, 'karşılıksız fazla geri döner');
  assert.deepEqual([0, 1, 2, 3].map((n) => raiseTo({ level: 4, gap: 4, pot: 6 }, 0, 96, n)), [8, 9, 14, 96]);
  assert.equal(raiseTo({ level: 40, gap: 30, pot: 80 }, 4, 20, 0), 24, 'fişi yetmeyen hepsini koyar');
});

// n arkadaş masaya oturur, gedikliler gelmez. deck: önce eller (ikişer), sonra ortadaki kartlar
function poker(n, deck = null) {
  const hall = new Hall({ players: folk(n), rng: seedy(9) }), t = hall.luck.poker;
  t.regulars = () => {};
  for (let i = 0; i < n; i++) { const s = POKER.seats[i]; put(hall, i + 1, s.x, s.y + 24); hall.act(i + 1); assert.equal(hall.byId.get(i + 1).seat, POKER_SEAT + i); }
  if (deck) { const start = t.start.bind(t); t.start = () => { start(); const list = cards(deck); t.seats.filter(Boolean).forEach((q) => { q.cards = [list.shift(), list.shift()]; }); t.deck = list.reverse(); }; }
  const turn = () => t.seats[t.turn]?.id, act = (what, m = {}) => { run(hall, 5, () => t.turn >= 0 && hall.t >= t.pause); const id = turn(); assert.ok(hall.luck.play(id, { do: what, ...m }), `${id} ${what}`); return id; };
  run(hall, 8, () => t.phase === 'bet');
  return { hall, t, turn, act };
}

test('poker: el baştan sona oynanır, en iyi el potu alır, kapalı kart yalnızca sahibine gider', () => {
  const { hall, t, act } = poker(3, '2m 7ç Am Aç Kt Ql 9m 5ç 3t Jl 8m');
  assert.deepEqual([t.pot(), t.level], [BLINDS[0] + BLINDS[1], BLINDS[1]]);
  const seen = hall.luck.state(2).poker.seats.map((q) => q?.cards);
  assert.deepEqual([seen[0], seen[1]], [[-1, -1], cards('Am Aç')]);
  assert.ok(hall.luck.state(3).poker.seats[1].cards.every((c) => c === -1));
  for (let i = 0; i < 3; i++) act('call');
  run(hall, 3, () => t.board.length === 3);
  assert.equal(t.pot(), 12);
  while (t.phase === 'bet') { if (t.turn >= 0) act('call'); else run(hall, 0.1); }
  assert.deepEqual([t.seats.map((q) => q?.won ?? null), HANDS[t.seats[1].hand]], [[-4, 8, -4, null, null, null], 'Çift']);
  assert.deepEqual([1, 2, 3].map((id) => chips(hall, id)), [PURSE - 4, PURSE + 8, PURSE - 4]);
  assert.deepEqual(hall.luck.state(3).poker.seats[1].cards, cards('Am Aç'), 'el bitince açılır');
});

test('poker: herkes çekilirse kalan alır ve kartını göstermez; eşit eller potu bölüşür', () => {
  const a = poker(3);
  a.act('raise', { n: 2 }); a.act('fold'); a.act('fold');
  assert.deepEqual([a.t.phase, a.t.shown, worthAll(a.hall)], ['show', false, PURSE * 3]);
  assert.ok(a.hall.luck.state(a.t.seats.find((q) => q.won < 0).id).poker.seats.find((q) => q?.won > 0).cards.every((c) => c === -1), 'blöf saklı kalır');
  const b = poker(2, 'Am Kç At Kl Qm Jç 10t 2l 3m');
  b.act('raise', { n: 3 }); b.act('call');
  run(b.hall, 12, () => b.t.phase === 'show');
  assert.deepEqual([chips(b.hall, 1), chips(b.hall, 2)], [PURSE, PURSE]);
});

test('poker: sırası olmayan, uydurma isteyen oynayamaz; süresi dolan çekilir; kalkan pes etmiş sayılır', () => {
  const { hall, t, turn } = poker(3), other = [1, 2, 3].find((id) => id !== turn());
  run(hall, 1.2);
  assert.equal(hall.luck.play(other, { do: 'call' }), false);
  for (const bad of [{}, { do: 'bet', sum: 5 }, { do: 'state' }, { do: 'raise2' }]) assert.equal(hall.luck.play(turn(), bad), false);
  assert.equal(hall.luck.play(turn(), { do: 'rise' }), false, 'elinde kart varken kalkılmaz');
  const late = turn();
  run(hall, TURN + 1, () => turn() !== late);
  assert.equal(t.seats.find((q) => q?.id === late).state, 'fold');
  const gone = turn(), before = worthAll(hall);
  hall.remove(gone);
  assert.deepEqual([t.phase, t.seats.some((q) => q?.id === gone), t.gone.length], ['show', false, 0]);
  assert.ok(worthAll(hall) <= before && [1, 2, 3].reduce((s, id) => s + chips(hall, id), 0) === PURSE * 3, 'hiç fiş yok olmaz');
});

test('poker: tek kalan arkadaşa gedikliler katılır, altmış el boyunca fiş artmaz eksilmez', () => {
  const hall = new Hall({ players: folk(1), rng: seedy(31) }), t = hall.luck.poker, s = POKER.seats[2];
  put(hall, 1, s.x, s.y + 24); hall.act(1);
  run(hall, 12, () => t.phase === 'bet');
  assert.ok(t.seats.filter((q) => q?.id < 0).length >= 2, 'gedikliler oturur');
  assert.ok(hall.luck.state(1).poker.seats.filter((q) => q?.id < 0).every((q) => q.cards.every((c) => c === -1) && q.chips >= 0), 'botun kartı da kapalıdır');
  let hands = 0, sum = worthAll(hall);
  for (let i = 0; i < 400000 && hands < 60; i++) { // arkadaş yalnızca görür
    if (t.phase === 'bet' && t.seats[t.turn]?.id === 1) hall.luck.play(1, { do: 'call' });
    const was = t.phase; hall.t += 0.05; hall.events.length = 0; hall.luck.step();
    if (was === 'wait' && t.phase === 'bet') { hands++; sum = worthAll(hall); } else if (t.phase !== 'wait') assert.equal(worthAll(hall), sum, `${hands}. el`);
    if (chips(hall, 1) < 50) hall.luck.wallet(1).chips += 200, sum += 200;
  }
  assert.ok(hands >= 60, `${hands} el`);
});

// --- ayakta oynananlar ------------------------------------------------------------------------

test('makine: üç mühür ortak ikramiyeyi alır, boş kol ikramiyeyi büyütür; uzaktan ve fişsiz çekilmez', () => {
  const hall = new Hall({ players: folk(2), rng: seedy(5) }), { slots } = hall.luck, at = (k) => STRIP.indexOf(k), pull = (id = 1) => hall.luck.play(id, { at: 'slots', do: 'pull' });
  assert.deepEqual([lineOf([at(0), at(0), at(0)]).big, lineOf([at(2), at(2), at(2)]).times, lineOf([at(0), at(1), at(0)]).times, lineOf([at(1), at(1), at(3)]).times], [true, 20, 1, 0]);
  assert.equal(pull(), false);
  put(hall, 1, SLOTS[0].at.x, SLOTS[0].at.y);
  assert.ok(pull() && !pull(), 'dönen makinenin kolu çekilmez');
  assert.equal(chips(hall, 1), PURSE - PULL);
  slots.list[0].stops = [at(1), at(3), at(2)]; run(hall, REELING + 0.1);
  assert.deepEqual([slots.pool, chips(hall, 1)], [JACKPOT + FEED, PURSE - PULL]);
  pull(); slots.list[0].stops = [at(0), at(0), at(0)];
  const e = run(hall, REELING + 0.1);
  assert.deepEqual([e.find((q) => q[0] === 'jackpot'), chips(hall, 1), slots.pool], [['jackpot', 1, JACKPOT + FEED, 0], PURSE - PULL * 2 + JACKPOT + FEED, JACKPOT]);
  hall.luck.wallet(1).chips = PULL - 1;
  assert.equal(pull(), false);
});

test('makine uzun vadede konanın çoğunu geri verir, hepsini değil', () => {
  let back = 0, big = 0, none = 0; const n = STRIP.length ** 3;
  for (let a = 0; a < STRIP.length; a++) for (let b = 0; b < STRIP.length; b++) for (let c = 0; c < STRIP.length; c++) { const q = lineOf([a, b, c]); back += q.times; big += q.big ? 1 : 0; none += q.big || q.times ? 0 : 1; }
  const share = big / n, pool = JACKPOT + (FEED * none) / big; // ikramiye ortalama bu kadar büyür
  const all = back / n + (share * pool) / PULL;
  assert.ok(all > 0.92 && all < 1, all.toFixed(3));
});

test('barbut: atan kazanırsa ona koyan, kaybederse karşısına koyan iki katını alır; zarı sırası gelen atar', () => {
  let win = 0, lose = 0;
  for (let a = 1; a < 7; a++) for (let b = 1; b < 7; b++) { const v = verdict(a, b); if (v > 0) win++; if (v < 0) lose++; }
  assert.deepEqual([win, lose], [5, 5], 'iki yanın şansı eşittir');
  const hall = new Hall({ players: folk(3), rng: seedy(8) }), { dice } = hall.luck, play = (id, m) => hall.luck.play(id, { at: 'dice', ...m });
  assert.equal(play(1, { do: 'bet', n: 0, sum: 10 }), false, 'uzaktan konmaz');
  for (const id of [1, 2, 3]) front(hall, id, BARBUT);
  for (const bad of [-1, 2, 1.5, 'length', null]) assert.equal(play(1, { do: 'bet', n: bad, sum: 10 }), false);
  play(1, { do: 'bet', n: 0, sum: 10 }); play(2, { do: 'bet', n: 1, sum: 25 }); play(3, { do: 'bet', n: 1, sum: 5 }); play(3, { do: 'back' });
  assert.equal(chips(hall, 3), PURSE);
  run(hall, 20, () => dice.phase === 'hold');
  assert.deepEqual([dice.by, play(2, { do: 'go' }), play(1, { do: 'back' })], [1, false, false]);
  assert.ok(play(1, { do: 'go' }));
  dice.dice = [3, 4]; run(hall, 3, () => dice.phase !== 'roll');
  assert.equal(dice.phase, 'hold', 'sonuç çıkmazsa yeniden atılır');
  play(1, { do: 'go' }); dice.dice = [2, 1];
  const e = run(hall, 3, () => dice.phase === 'pay');
  assert.deepEqual(e.filter((q) => ['dice', 'win', 'lose'].includes(q[0])), [['dice', 2, 1, -1], ['lose', 1, 10, 0], ['win', 2, 25, 0]]);
  assert.deepEqual([chips(hall, 1), chips(hall, 2)], [PURSE - 10, PURSE + 25]);
  run(hall, DICE_PAY + 0.1);
  assert.deepEqual([dice.phase, dice.bets], ['bet', []]);
});

test('salyangozlar geri gitmez, birinci ilk bitirir; doğru bilen yazan katı alır', () => {
  for (let k = 0; k < 400; k++) for (let i = 0; i < SNAILS.length; i++) {
    let was = -1;
    for (let t = 0; t <= RACING; t += 0.1) { const x = crawl(k * 2.37, i, RACING, t); assert.ok(x >= was - 1e-9 && x >= 0 && x <= 1, `${k} ${i} ${t.toFixed(1)}`); was = x; }
    assert.ok(Math.abs(crawl(k * 2.37, i, RACING, RACING) - 1) < 1e-6);
  }
  assert.ok([0.05, 0.2, 0.6].every((p) => oddsOf(p) * p <= 0.94));
  const hall = new Hall({ players: folk(2), rng: seedy(12) }), { race } = hall.luck, play = (id, m) => hall.luck.play(id, { at: 'race', ...m });
  front(hall, 1, TRACK); front(hall, 2, TRACK);
  play(1, { do: 'bet', n: 0, sum: 10 }); play(2, { do: 'bet', n: 1, sum: 10 });
  play(1, { do: 'go' });
  assert.ok(race.until - hall.t > 4.9, 'öbürüne beş saniye kalır');
  assert.equal(hall.luck.state(1).race.ends, null);
  run(hall, 8, () => race.phase === 'run');
  race.order = [1, 0, 2, 3, 4, 5]; const odds = race.odds[1];
  run(hall, RACING + 1, () => race.phase === 'pay');
  assert.deepEqual([chips(hall, 1), chips(hall, 2), race.last], [PURSE - 10, PURSE - 10 + Math.floor(10 * odds), [1]]);
  run(hall, RACE_PAY + 0.1);
  assert.equal(race.phase, 'bet');
});

test('uçurtma: ip kopmadan çeken o anki katı alır, kopacağı yer önceden söylenmez', () => {
  const hall = new Hall({ players: folk(2), rng: seedy(77) }), { kite } = hall.luck, play = (id, m) => hall.luck.play(id, { at: 'kite', ...m });
  put(hall, 1, KITE.x + 100, KITE.y + KITE.h + 40); put(hall, 2, KITE.x + 200, KITE.y + KITE.h + 40);
  play(1, { do: 'bet', n: 0, sum: 10 }); play(2, { do: 'bet', n: 0, sum: 10 });
  assert.equal(play(1, { do: 'pull' }), false);
  run(hall, 12, () => kite.phase === 'fly');
  kite.snap = 3; kite.until = hall.t + 7.85;
  run(hall, 5);
  const sent = hall.luck.state(1).kite;
  assert.deepEqual([sent.snap, sent.until, sent.phase], [0, 0, 'fly'], 'ipucu yok');
  assert.ok(play(1, { do: 'pull' }) && !play(1, { do: 'pull' }), 'bir kez çekilir');
  assert.equal(chips(hall, 1), PURSE - 10 + Math.floor(10 * kite.bets[0].out));
  assert.ok(Math.abs(kite.bets[0].out - climb(5)) < 0.05);
  run(hall, 5, () => kite.phase === 'pay');
  assert.deepEqual([chips(hall, 2), hall.luck.state(1).kite.snap, play(2, { do: 'pull' })], [PURSE - 10, 3, false]);
  // Hangi katta çekilirse çekilsin beklenen dönüş aynıdır
  for (const m of [1.5, 3, 10]) { let sum = 0; for (let i = 0; i < 100000; i++) if (snapAt(i / 100000) >= m) sum += m; assert.ok(Math.abs(sum / 100000 - 0.96) < 0.02, `${m}: ${sum / 100000}`); }
});

test('maç başlayınca ve odadan çıkınca ortada duran fişler sahibine döner', () => {
  const { hall, act } = poker(2), { luck } = hall;
  run(hall, 1.2); act('raise', { n: 2 });
  hall.reopen();
  assert.deepEqual([chips(hall, 1), chips(hall, 2), luck.poker.phase], [PURSE, PURSE, 'wait']);
  const two = new Hall({ players: folk(1), rng: seedy(3) });
  for (const [at, q, n] of [['dice', BARBUT, 1], ['race', TRACK, 3], ['kite', { ...KITE, h: KITE.h + 2 }, 0]]) { front(two, 1, q); assert.ok(two.luck.play(1, { at, do: 'bet', n, sum: 25 }), at); }
  put(two, 1, SLOTS[2].at.x, SLOTS[2].at.y); two.luck.play(1, { at: 'slots', do: 'pull' });
  assert.equal(chips(two, 1), PURSE - 75 - PULL);
  two.luck.close();
  assert.equal(chips(two, 1), PURSE);
  front(two, 1, TRACK); two.luck.play(1, { at: 'race', do: 'bet', n: 3, sum: 25 });
  two.remove(1);
  assert.equal(chips(two, 1), PURSE);
});
