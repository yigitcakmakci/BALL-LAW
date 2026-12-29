// DİVAN: haritalar, emirlerin çözülmesi, sözler, yasalar, kimin neyi gördüğü, mevsimlerin akışı, çıkan, dönen ve sonradan gelen
import test from 'node:test';
import assert from 'node:assert/strict';
import { Room } from '../server/room.js';
import { dice } from '../public/durak/road.js';
import { Council } from '../public/divan/council.js';
import { realm, shapes } from '../public/divan/map.js';
import { CAP, DIVAN_MAPS, DIVAN_WHAT, DIVAN_WHO, GROW, LEAST, LETTERS, LOOT, OATH, ORDERS, SEASONS, SITTINGS, START, THINK, WALL, YIELD } from '../public/divan/rules.js';
import { sceneAt } from '../public/divan/script.js';
import { Vizier } from '../public/divan/viziers.js';

const crewOf = (n) => Array.from({ length: n }, (_, i) => ({ id: i + 1, name: `B${i}`, color: i, bot: true }));
const law = (who, what, id = 9) => ({ id, who, what, owner: 1, kills: 0 });
const make = (n = 4, rules = [], { kind = 'ova', power = 1 } = {}) => { const c = new Council({ crew: crewOf(n), kind, rng: dice(7) }); c.begin(rules, power); return c; };
const home = (i) => i, village = (n, i) => n + ((i % n) + n) % n, inner = (n, i) => 2 * n + ((i % n) + n) % n;
const men = (c, list) => list.forEach(([i, owner, m]) => Object.assign(c.lands[i], { owner, men: m }));
const go = (from, to, more = {}) => ({ from, to, all: true, help: false, ...more });
const open = (c) => { c.left = 0; c.step(); assert.equal(c.phase, 'acilis'); return c.script; };
const skip = (c) => { c.left = 0; c.step(); };

test('haritalar: her sayıda paşa için sınırlar karşılıklı, herkesin yeri eşit, hiçbir toprak kopuk değil', () => {
  for (const kind of Object.keys(DIVAN_MAPS)) for (let n = LEAST; n <= 8; n++) {
    const { lands, crown } = realm(n, kind); assert.equal(lands.length, 3 * n + 1);
    lands.forEach((l, i) => l.near.forEach((j) => assert.ok(lands[j].near.includes(i) && j !== i)));
    for (const at of [home, (i) => village(n, i), (i) => inner(n, i)]) assert.equal(new Set(Array.from({ length: n }, (_, i) => lands[at(i)].near.length)).size, 1, `${kind} ${n}`);
    const seen = new Set([0]); for (const i of seen) for (const j of lands[i].near) seen.add(j); assert.equal(seen.size, lands.length);
    assert.equal(lands[crown].near.length, n); const { polys, mids } = shapes({ n }); assert.deepEqual([polys.length, mids.length], [lands.length, lands.length]); assert.ok(polys.flat(2).every(Number.isFinite));
  }
});

test('asker payı: tek kol yarısını ya da hepsini, iki kol yarımşar götürür', () => {
  const n = 4, c = make(n), [a, b] = [village(n, 0), inner(n, 0)];
  c.write(0, [go(0, a, { all: false })]); let s = open(c); assert.equal(s.orders[0].men, Math.ceil(START.home / 2));
  const d = make(n); d.write(0, [go(0, a), go(0, b)]); s = open(d); assert.deepEqual(s.orders.map((o) => o.men), [3, 2]); assert.equal(s.mid[0].men, 0);
});

test('kalabalık olan alır, denk gelen püskürtülür, toprak hasatla büyür', () => {
  const n = 4, c = make(n), t = inner(n, 0); c.write(0, [go(0, t)]); let s = open(c);
  assert.deepEqual(s.battles.map((b) => [b.kind, b.by]), [['aldi', 0]]); assert.deepEqual([c.lands[t].owner, c.lands[t].men], [0, START.home - START.inner + GROW.land]);
  assert.equal(c.pashas[0].gold, YIELD.home + YIELD.land * 2); assert.equal(c.pashas[0].took, 1);
  const d = make(n); men(d, [[village(n, 0), 0, 2], [inner(n, 0), null, 2]]); d.write(0, [go(village(n, 0), inner(n, 0))]); s = open(d);
  assert.equal(s.battles[0].kind, 'tuttu'); assert.equal(d.lands[inner(n, 0)].owner, null); assert.equal(d.lands[inner(n, 0)].men, 0 + 0);
});

test('birlikte saldıranların askeri toplanır; toprağı en çok yollayan tutar, eşitlerse kimse', () => {
  const n = 4, t = inner(n, 0), set = [[t, 2, 6], [inner(n, 1), 1, 5], [0, 0, 4]], c = make(n); men(c, set); c.write(0, [go(0, t)]); c.write(1, [go(inner(n, 1), t)]); let s = open(c);
  assert.deepEqual([s.battles[0].kind, s.battles[0].by, c.lands[t].owner], ['aldi', 1, 1]); assert.equal(s.mid.reduce((x, l) => x + l.men, 0), s.start.reduce((x, l) => x + l.men, 0) - 12, 'savunan kadar ölen'); assert.ok(s.backs.some((b) => b.p === 0));
  const d = make(n); men(d, set); d.lands[0].men = 5; d.write(0, [go(0, t)]); d.write(1, [go(inner(n, 1), t)]); s = open(d); assert.equal(s.battles[0].kind, 'denk'); assert.equal(d.lands[t].owner, 2);
});

test('kale alınmaz, yağmalanır; suru üç asker sayılır', () => {
  const n = 4, c = make(n), from = village(n, 0); men(c, [[from, 1, 9], [0, 0, 2]]); c.pashas[0].gold = 10; c.write(1, [go(from, 0)]); const s = open(c), b = s.battles[0];
  assert.deepEqual([b.kind, b.by, b.wall, b.loot], ['yagma', 1, WALL, LOOT]); assert.equal(c.lands[0].owner, 0); assert.equal(s.mid[from].men, 9 - 2 - WALL, 'sağ kalanlar döner'); assert.equal(c.pashas[1].looted, LOOT);
  const d = make(n); men(d, [[from, 1, 5], [0, 0, 2]]); d.write(1, [go(from, 0)]); assert.equal(open(d).battles[0].kind, 'tuttu');
});

test('yardım savunur, sahibi saldırıya uğramazsa evine döner', () => {
  const n = 4, t = village(n, 0), c = make(n); men(c, [[t, 0, 2], [1, 1, 5], [inner(n, 1), 2, 5]]); c.write(1, [go(1, t, { help: true })]); c.write(2, [go(inner(n, 1), t)]); let s = open(c);
  assert.equal(s.battles.find((b) => b.land === t).kind, 'tuttu'); assert.equal(c.lands[t].owner, 0);
  const d = make(n); d.write(1, [go(1, t, { help: true })]); s = open(d); assert.equal(s.mid[1].men, START.home, 'yardım geri döndü'); assert.equal(d.lands[t].men, START.village + GROW.land);
});

test('karşı karşıya yürüyenler yolda çarpışır', () => {
  const n = 4, t = village(n, 0), c = make(n); men(c, [[1, 1, 6], [t, 0, 4]]); c.write(0, [go(t, 1)]); c.write(1, [go(1, t)]); const s = open(c);
  assert.deepEqual(s.clashes.map((x) => x.lost), [4]); assert.deepEqual([c.lands[t].owner, s.mid[t].men], [1, 2]);
});

test('söz: tutulursa iki tarafa altın, bozulursa savunanın yarısı uyur', () => {
  const n = 4, t = village(n, 0), c = make(n); assert.equal(c.send(0, { to: 1, kind: 'soz' }), null); const kept = open(c); assert.deepEqual(kept.oaths, [{ by: 0, to: 1, kept: true }]); for (const p of [0, 1]) assert.equal(c.pashas[p].gain.oath, OATH);
  const setup = (d) => men(d, [[t, 0, 4], [1, 1, 3]]), d = make(n); setup(d); d.write(1, [go(1, t)]); assert.equal(open(d).battles[0].kind, 'tuttu');
  const e = make(n); setup(e); e.send(1, { to: 0, kind: 'soz' }); e.write(1, [go(1, t)]); const s = open(e); assert.ok(s.battles[0].caught); assert.equal(s.battles[0].kind, 'aldi'); assert.deepEqual([e.pashas[1].broke, e.pashas[0].fooled, e.pashas[1].gain.oath], [1, 1, 0]);
});

test('mektup kuralları: üç hak, tek söz, sınırı olmayana söz yok, bozuk mektup gitmez', () => {
  const c = make(6); assert.match(c.send(0, { to: 3, kind: 'soz' }), /Sınırın/); assert.equal(c.send(0, { to: 1, kind: 'soz' }), null); assert.match(c.send(0, { to: 5, kind: 'soz' }), /tek söz/);
  for (const m of [{ to: 0, kind: 'soz' }, { to: 9, kind: 'yazi', text: 'a' }, { to: 'x', kind: 'yazi' }, { to: 2, kind: 'yazi', text: null }, { to: 2, kind: 'hedef', land: 99 }, { to: 2, kind: '__proto__' }]) assert.equal(c.send(0, m), 'olmaz');
  c.send(0, { to: 2, kind: 'hedef', land: 18 }); c.send(0, { to: 3, kind: 'yazi', text: 'Selam' }); assert.equal(c.pashas[0].sent, LETTERS); assert.match(c.send(0, { to: 1, kind: 'yazi', text: 'x' }), /üç mektubunu/); assert.equal(c.letters.length, LETTERS);
});

test('zarf: bozuk ve fazla emir düşer, mühürlü zarf değişmez, herkes mühürleyince beklenmez', () => {
  const n = 4, c = make(n), a = village(n, 0), b = inner(n, 0);
  assert.equal(c.write(0, 'x'), false); c.write(0, [null, go(0, 1), go(1, a), go(0, a), go(0, a), go(0, b), go(0, village(n, 3)), go(a, 0)]); assert.deepEqual(c.pashas[0].orders.map((o) => [o.from, o.to]), [[0, a], [0, b], [a, 0]]); assert.equal(c.pashas[0].orders.length, ORDERS);
  c.seal(0); assert.equal(c.write(0, []), false); assert.equal(c.pashas[0].orders.length, ORDERS); c.seal(0, false); assert.ok(c.write(0, [])); for (let i = 0; i < n; i++) { assert.ok(c.left > THINK.hush); c.seal(i); } assert.equal(c.left, THINK.hush);
});

test('kimse kimsenin zarfını ve mektubunu görmez; tutulan söz iki kişinin arasında kalır', () => {
  const n = 4, c = make(n), t = village(n, 0); c.write(0, [go(0, t)]); c.send(0, { to: 1, kind: 'yazi', text: 'gizli' }); c.send(2, { to: 3, kind: 'soz' });
  const [a, b, d, out] = [c.view(0), c.view(1), c.view(2), c.view(-1)]; assert.equal(a.orders.length, 1); for (const v of [b, d, out]) { assert.equal(v.orders.length, 0); assert.ok(!JSON.stringify(v).includes('"from"')); } assert.equal(b.letters[0].text, 'gizli');
  for (const v of [d, out]) { assert.ok(!JSON.stringify(v).includes('gizli')); assert.deepEqual(v.letters[0], { id: 1, by: 0, to: 1, kind: null }); } assert.equal(out.promise, null); assert.equal(a.letters[1].kind, null);
  open(c); assert.equal(c.view(0).script.oaths.length, 0); assert.equal(c.view(3).script.oaths.length, 1); assert.equal(c.view(-1).script.oaths.length, 0);
});

const EFFECT = {
  muster: (c, s) => s.decrees[0].set[0][2] === s.mid[0].men + 2, desert: (c, s) => s.decrees[0].set[0][2] === s.mid[s.decrees[0].land].men - 2, coin: (c) => c.pashas[0].gain.law === 2, alms: (c) => c.pashas[0].gain.law === -2 && c.pashas.some((q) => q.gain.law === 2),
  revolt: (c) => c.lands[4].owner === null && c.pashas[0].lost === 1, swap: (c) => c.holds(0).length === 2 && c.lands[4].owner !== 0, open: (c) => c.pashas[0].state.open, read: (c) => c.pashas[0].state.read, gate: (c) => c.pashas[0].state.gate,
  lame: (c) => c.allowance(0) === 1, swift: (c) => c.allowance(0) === ORDERS + 1, stray: (c) => c.pashas[0].state.stray, spy: (c) => c.pashas[0].state.spy,
};
for (const what of Object.keys(DIVAN_WHAT)) test(`etki: ${DIVAN_WHAT[what].text}`, () => {
  const c = make(4, [law('kept', what)]); c.pashas.forEach((q, i) => { q.gold = i ? 5 : 9; }); if (what === 'alms') c.pashas[2].gold = 0; if (what === 'swap') men(c, [[inner(4, 1), 1, 2]]); // köyünün komşusu sahipli
  c.send(0, { to: 1, kind: 'soz' }); const s = open(c); assert.deepEqual(c.script.decrees.map((d) => [d.p, d.what]), [[0, what]]); skip(c); assert.equal(c.phase, 'emir'); assert.ok(EFFECT[what](c, s), what);
  assert.equal(Object.keys(EFFECT).length, Object.keys(DIVAN_WHAT).length);
});

test('sıradaki divana kalan etkiler işler ve orada biter', () => {
  const n = 4, t = village(n, 0), next = (key) => { const c = make(n); c.pashas[0].next[key] = true; open(c); skip(c); return c; };
  let c = next('open'); c.write(0, [go(0, t)]); assert.equal(c.view(2).seen[0].p, 0); c = next('read'); c.send(0, { to: 1, kind: 'yazi', text: 'duyuldu' }); assert.equal(c.view(2).letters[0].text, 'duyuldu');
  c = next('spy'); c.write(n - 1, [go(n - 1, village(n, n - 1))]); assert.deepEqual(c.view(0).seen.map((q) => q.p), [n - 1]); assert.deepEqual(c.view(1).seen, []);
  c = next('gate'); men(c, [[t, 1, 5], [0, 0, 3]]); c.write(1, [go(t, 0)]); assert.equal(open(c).battles[0].kind, 'yagma');
  c = next('stray'); c.write(0, [go(0, t)]); const [o] = open(c).orders; assert.equal(o.stray, t); assert.notEqual(o.to, t); assert.deepEqual(c.pashas[0].state, { stray: true }); c.begin([]); assert.deepEqual(c.pashas[0].state, {});
});

test('son mevsimde etki iki kat, aynı yasa aynı paşaya divanda bir kez işler', () => {
  const c = make(4, [law('kept', 'coin')], { power: 2 }); c.send(0, { to: 1, kind: 'soz' }); open(c); assert.equal(c.pashas[0].gain.law, 4);
  const d = make(4, [law('meek', 'revolt', 1), law('lost', 'revolt', 2)]); open(d); const keys = d.script.decrees.map((x) => `${x.rule}/${x.p}`); assert.equal(new Set(keys).size, keys.length); assert.ok(d.script.decrees.every((x) => x.depth <= 3));
});

test('botlarla uzun oyunda bütün olaylar ve bütün etkiler görülür, ekrandaki sahne sonuca varır', () => {
  const who = new Set(), what = new Set();
  for (let g = 0; g < 14; g++) {
    const n = LEAST + (g % 5), kind = Object.keys(DIVAN_MAPS)[g % 3], rng = dice(g + 1), c = new Council({ crew: crewOf(n), kind, rng }), W = Object.keys(DIVAN_WHO), H = Object.keys(DIVAN_WHAT), viziers = c.crew.map((_, i) => new Vizier(c, i, rng)); c.think = (dt) => viziers.forEach((v, i) => { if (i || g % 2) v.think(dt); else if (!c.pashas[0].orders.length) c.write(0, [go(0, c.map.lands[0].near[1], { help: true, all: false })]); }); // tek sayılı olmayan oyunlarda ilk paşa yalnız yardıma koşar
    for (let season = 1; season <= SEASONS; season++) {
      const rules = Array.from({ length: 6 }, (_, i) => law(W[(g * 5 + season * 3 + i) % W.length], H[(g * 7 + season + i * 2) % H.length], i + 1)); c.begin(rules, season === SEASONS ? 2 : 1); let seen = 0;
      for (let k = 0; k < 4000 && !c.over; k++) {
        c.step(); if (!c.script || c.script.id === seen) continue;
        const s = c.script; seen = s.id; for (const d of s.decrees) { who.add(rules.find((r) => r.id === d.rule).who); what.add(d.what); }
        assert.ok(c.lands.every((l) => Number.isInteger(l.men) && l.men >= 0 && l.men <= CAP && (l.owner === null || l.owner < n))); assert.ok(c.pashas.every((q) => Number.isInteger(q.gold) && q.gold >= 0)); assert.ok(c.lands.slice(0, n).every((l, i) => l.owner === i), 'kale el değiştirmez');
        const last = sceneAt(s, s.beats.total); assert.deepEqual(last.gold, s.gold); assert.deepEqual(last.lands, s.end.map((l) => [l.owner, l.men]));
      }
      assert.ok(c.over); assert.equal(c.sitting, SITTINGS); c.rest();
    }
  }
  assert.deepEqual(Object.keys(DIVAN_WHO).filter((w) => !who.has(w)), [], 'hiç çalışmayan olay'); assert.deepEqual(Object.keys(DIVAN_WHAT).filter((w) => !what.has(w)), []);
});

// Süreleri elle ilerletilen oda
function makeRoom(names, bots, options = {}) {
  const room = new Room('TEST', { rng: dice(5), ...options });
  room.setPhase = function (phase, ms, next) { this.phase = phase; this.pending = next ?? null; this.ms = ms; this.phaseEndsAt = ms ? Date.now() + ms : null; }; room.runLoop = () => {};
  const join = (name) => { const seat = { view: null, table: null, told: [], seen: [] }; seat.p = room.addPlayer(name, { send: (d) => { const m = JSON.parse(d); if (m.t === 'room') { seat.view = m; seat.seen.push([m.phase, !!m.pick]); } if (m.t === 'divan') seat.table = m; if (m.t === 'toast') seat.told.push(m.text); } }); seat.say = (m) => room.handle(seat.p, m); return seat; };
  const people = names.map(join); for (let i = 0; i < bots; i++) room.addBot(); people[0].say({ t: 'mode', mode: 'divan' });
  const next = () => { const f = room.pending; room.pending = null; f(); }, council = () => room.match.council, at = (seat) => council().seatOf(seat.p.id);
  // Mevsimi gerçek yolundan bitirir; poor: en az kazanan koltuk
  const season = (poor = null) => {
    assert.equal(room.phase, 'countdown'); next(); assert.equal(room.phase, 'playing'); const c = council();
    if (poor !== null) c.pashas.forEach((q, i) => { if (i !== poor) c.earn(i, 9, 'loot'); });
    for (let i = 0; i < 6 && !c.over; i++) { c.left = 0; c.step(); room.match.send(); } assert.ok(c.over, 'mevsim bitti'); room.endRound();
  };
  return { room, people, join, next, council, at, season };
}

test('beş mevsim: en az kazanan yazar, hazine puan tablosudur, son mevsimde etki iki kat, en zengin kazanır', () => {
  const g = makeRoom(['Ayşe', 'Can'], 2), { room, people: [a, b] } = g; a.say({ t: 'start' }); assert.equal(room.phase, 'countdown'); assert.equal(a.view.divan.crew.length, LEAST); assert.equal(a.table.phase, 'bekle'); assert.ok(a.table.lands.length);
  for (let n = 1; n <= SEASONS; n++) {
    assert.equal(room.round, n); g.season(g.at(b)); const { result } = a.view.divan, c = g.council(); assert.equal(c.power, n === SEASONS ? 2 : 1); assert.deepEqual([room.phase, result.author, result.last], ['roundEnd', b.p.id, n === SEASONS]);
    for (const r of result.rows) { assert.equal(r.land + r.oath + r.loot + r.law, r.gain); assert.equal(room.find(a.view.divan.crew[r.i].id).score, r.gold); } assert.ok(result.rows.every((r, i, all) => !i || all[i - 1].gain >= r.gain));
    g.next(); if (n < SEASONS) { assert.equal(room.phase, 'picking'); assert.equal(room.pick.by, b.p.id); room.enactRandom(); assert.equal(c.phase, 'bekle'); }
  }
  assert.equal(room.phase, 'final'); const top = [...room.players].sort((x, y) => y.score - x.score || y.wins - x.wins)[0]; assert.equal(room.gazette.lead.name, top.name); assert.ok(a.view.divan.crew.every((q) => Number.isInteger(q.kept) && Number.isInteger(q.broke))); assert.ok(room.gazette.items.length); assert.equal(room.history.length, SEASONS - 1); room.close();
});

test('emirler ağdan: sahibi yazar, izleyen ve öbür evreler yazamaz, bozuk mesaj yutulur', () => {
  const g = makeRoom(['Ayşe', 'Can', 'Ece'], 1), { room, people: [a, b] } = g; a.say({ t: 'start' }); const i = g.at(a), c = g.council(), to = c.map.lands[i].near[0]; a.say({ t: 'd', k: 'emir', list: [go(i, to)] }); assert.equal(c.pashas[i].orders.length, 0, 'mevsim başlamadan olmaz'); g.next();
  a.say({ t: 'd', k: 'emir', list: [go(i, to)] }); assert.equal(a.table.orders.length, 1); assert.equal(b.table.orders.length, 0); for (const m of [{}, { k: 'emir' }, { k: 'emir', list: [null, 5, { from: '0', to: {} }] }, { k: 'mektup' }, { k: 'mektup', to: -1, kind: 'yazi', text: {} }, { k: 'muhur' }, { k: '__proto__' }]) a.say({ t: 'd', ...m });
  const late = g.join('Deniz'); assert.equal(late.view.divan.crew.length, 4); room.match.show(late.p); assert.equal(late.table.me, -1); late.say({ t: 'd', k: 'muhur', on: true }); assert.ok(c.pashas.every((q) => q.sealed === null));
  a.say({ t: 'd', k: 'mektup', to: g.at(b), kind: 'yazi', text: '  merhaba\n\u0007 dost  ' }); assert.equal(b.table.letters[0].text, 'merhaba dost'); a.say({ t: 'd', k: 'muhur', on: true }); assert.ok(b.table.pashas[i].sealed); room.close();
});

test('rüşvet hazineden ödenir, masadaki altın da azalır', () => {
  const g = makeRoom(['Ayşe', 'Can', 'Ece'], 1), { room, people: [a, b] } = g; a.say({ t: 'start' }); g.season(g.at(b)); const gold = a.p.score, i = g.at(a); room.match.pay(a.p, -2); assert.equal(a.p.score, gold - 4); assert.equal(g.council().pashas[i].gold, gold - 4); room.match.pay(a.p, -999); assert.equal(a.p.score, 0); room.close();
});

test('çıkanın paşasını bot oynar; dönen koltuğunu, sonradan gelen boş koltuğu ya da bir botunkini alır', () => {
  const g = makeRoom(['Ayşe', 'Can', 'Ece'], 0), { room, people: [a, b, c] } = g; a.say({ t: 'start' }); assert.equal(g.council().n, LEAST, 'dördüncü koltuğa bot oturdu'); g.next(); const i = g.at(b), k = g.at(c);
  c.p.connected = false; assert.equal(room.match.manned(k), false); assert.equal(room.match.state().crew[k].held, true); c.p.connected = true; assert.ok(room.match.manned(k)); c.table = null; room.match.show(c.p); assert.equal(c.table.me, k, 'dönen masayı görür');
  room.remove(b.p); assert.equal(room.phase, 'playing'); const late = g.join('Deniz'), more = g.join('Fırat'), hold = g.council(); hold.pashas[i].gold = 30; assert.ok(g.at(late) >= 0 && g.at(late) !== i, 'ilk gelen, eksiği kapatan botun koltuğuna hemen oturur'); assert.equal(g.at(more), -1);
  for (let q = 0; q < 6 && !hold.over; q++) { hold.left = 0; hold.step(); room.match.send(); } room.endRound(); g.next(); if (room.phase === 'picking') room.enactRandom();
  assert.equal(g.at(more), i, 'çıkanın koltuğu sıradaki mevsimde öbürünün'); assert.ok(more.p.score >= 30, 'hazinesiyle birlikte'); assert.equal(room.players.filter((p) => p.bot).length, 0); assert.equal(more.table.me, g.at(more));
  for (const s of [a, c, late, more]) assert.ok(s.seen.every(([phase, pick]) => phase !== 'picking' || pick), 'yasa yazılırken yazan hep bellidir'); room.close();
});

test('oyun gecesinde ilk üç puan alır, tabloda altın yazar', () => {
  const g = makeRoom(['Ayşe', 'Can'], 2, { rounds: 1 }), { room, people: [a, b] } = g; a.say({ t: 'evening', goal: 3 }); a.say({ t: 'mode', mode: 'divan' }); a.say({ t: 'start' }); g.season(g.at(b)); g.next();
  const { rows, matches: [m] } = a.view.evening; assert.match(m.score, /^\d+ altın$/); assert.equal(Math.max(...rows.map((r) => r.total)), 4); assert.equal(rows.find((r) => r.id === b.p.id).total, 0); room.close();
});

test('harita seçilir ya da kurayla gelir; oda dörtten azsa bot oturur, iki kişinin altında başlamaz', () => {
  for (const map of Object.keys(DIVAN_MAPS)) { const g = makeRoom(['Ayşe'], 1), { room, people: [a] } = g; a.say({ t: 'map', map }); a.say({ t: 'start' }); assert.deepEqual([a.view.divan.map, a.table.kind, a.table.n], [map, map, LEAST]); room.close(); }
  const g = makeRoom(['Ayşe', 'Can'], 6), { room, people: [a] } = g; a.say({ t: 'start' }); assert.equal(a.table.n, 8); assert.ok(Object.hasOwn(DIVAN_MAPS, a.view.divan.map)); room.close();
});
