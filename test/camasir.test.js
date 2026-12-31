// KİRLİ ÇAMAŞIR: kelime sızmaz, tek çizgi, oylama, son şans, yasanın bozduğu el
import test from 'node:test';
import assert from 'node:assert/strict';
import { Camasir } from '../public/camasir/game.js';
import { INKPOT, PAPER, PAY, PH, READ, TURN, warp } from '../public/camasir/rules.js';
import { CATS, SPELL, WORDS, strokes } from '../public/camasir/words.js';

const make = (o = {}) => new Camasir({ crew: [1, 2, 3, 4].map((id) => ({ id, name: `B${id}`, color: id, bot: false })), seed: 3, ...o }), go = (s, sec) => { for (let i = 0; i < sec * 60; i++) s.step(); };
const draw = (s, p, pts) => { s.act(p.id, { k: 'c', p: pts.flat() }); s.act(p.id, { k: 'b' }); }, line = (x, y, x2, y2, n = 20) => Array.from({ length: n + 1 }, (_, i) => [x + ((x2 - x) * i) / n, y + ((y2 - y) * i) / n]);
const vote = (s, who) => { while (s.ph < PH.oy) s.step(); for (const p of s.players) s.act(p.id, { k: 'oy', n: who(p) }); go(s, 2.2); };

test('kelimeler tamam: hepsinin adı ve kâğıda sığan çizgileri var', () => { const all = CATS.flatMap((c) => Object.keys(WORDS[c].list).map((w) => [c, w])); assert.equal(all.length, 36); assert.deepEqual(all.map(([, w]) => w).toSorted(), Object.keys(SPELL).toSorted()); for (const [c, w] of all) { const list = strokes(c, w); assert.ok(list.length >= 5, w); for (const s of list) for (const [x, y] of s) assert.ok(x >= -20 && y >= -20 && x <= PAPER.w + 20 && y <= PAPER.h + 20, `${w}: ${x},${y}`); } for (const c of CATS) assert.equal(Object.keys(WORDS[c].list).length, 6); });
test('kelime yalancıya ve izleyene gitmez, kimin yalancı olduğunu kendisinden başkası bilmez', () => { const s = make(); go(s, READ + 0.1); for (const p of s.players) { const i = s.info(p.id); assert.equal(i.liar, p === s.liar); assert.equal(i.word, p === s.liar ? null : SPELL[s.word]); assert.ok(!('who' in i) && !('votes' in i)); if (p === s.liar) assert.ok(!JSON.stringify({ i, k: s.pack(p.id) }).includes(SPELL[s.word])); } assert.equal(s.info(99).word, null); });
test('sıra kimdeyse o çizer, kalkınca geçer; mürekkep sınırlıdır; çizmeyenin sırası geçer', () => {
  const s = make(); go(s, READ + 0.1); const p = s.turn, q = s.players.find((o) => o !== p); draw(s, q, line(100, 100, 400, 100)); assert.equal(s.lines.length, 0); draw(s, p, line(100, 100, 400, 100)); assert.equal(s.lines.length, 1); go(s, 0.9); const r = s.turn; assert.notEqual(r, p);
  s.act(r.id, { k: 'c', p: Array.from({ length: 200 }, (_, i) => [i % 2 ? 0 : 1000, 300]).flat().slice(0, 160) }); assert.ok(s.now.ink <= 0 && s.now.pts.length <= INKPOT / 1000 + 2); s.act(r.id, { k: 'c', p: ['x', null, NaN, {}] }); s.act(r.id, { k: 'b' }); go(s, 0.9); const t = s.turn; go(s, TURN + 1); assert.notEqual(s.turn, t); assert.equal(t.tally.m_bos, 1);
});
test('yakalanan yalancı kelimeyi bilemezse masumlar, bilirse kendisi kazanır; kaçan üç puan alır', () => {
  const run = (who, guess) => { const s = make({ seed: 8 }); vote(s, (p) => who(s, p)); if (guess) { assert.equal(s.ph, PH.tahmin); assert.ok(s.info(s.liar.id).options.length === 6 && !s.info(s.players.find((p) => p !== s.liar).id).options); s.act(s.liar.id, { k: 'tahmin', w: guess(s) }); } go(s, 7); assert.ok(s.over); return s; }, other = (s, p) => s.players.find((q) => q !== p && q !== s.liar).id, at = (s, p) => (p === s.liar ? other(s, p) : s.liar.id);
  let s = run(at, (g) => g.options.find((w) => w !== g.word)); assert.equal(s.liar.score, 0); assert.ok(s.players.every((p) => p === s.liar || p.score === PAY.right + PAY.caught)); assert.equal(s.over.writer, s.liar.id);
  s = run(at, (g) => g.word); assert.equal(s.liar.score, PAY.guess); assert.ok(s.over.knew);
  s = run((g, p) => { const [a, b] = g.players.filter((q) => q !== g.liar); return p === a ? b.id : a.id; }); assert.equal(s.liar.score, PAY.escape); assert.notEqual(s.over.writer, s.liar.id);
});
test('yasa sıradaki çizgiyi bozar, son elden kalan sonraki tura taşınır', () => {
  assert.deepEqual(warp(100, 200, 0, { ayna: 1 }), [PAPER.w - 100, 200]); const keep = {}, s = make({ keep, rules: [{ id: 1, who: 'duz', what: 'ayna' }] }); go(s, READ + 0.1); const p = s.turn, order = s.turns; draw(s, p, line(100, 100, 500, 100)); s.step(); assert.ok(p.marks.ayna); while (s.ph === PH.ciz && s.turn !== p || s.at_ === 0) s.step(); assert.ok(p.live.ayna); draw(s, p, line(100, 100, 300, 180)); assert.equal(s.lines.at(-1).pts[0][0], PAPER.w - 100); s.step(); assert.ok(p.marks.ayna, 'yine dümdüz çizdi'); assert.ok(order.length === 8);
  while (!s.over) s.step(); const n = make({ keep, seed: 5 }); assert.ok(n.byId.get(p.id).marks.ayna);
});
