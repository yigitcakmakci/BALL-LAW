// HASIMLAR: gizli hedefler, puanlar, yasalarla birlikte çalışması, maçın akışı ve sırların ağdan sızmaması.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Room } from '../server/room.js';
import { RivalBattle } from '../server/hasim-battle.js';
import { matchPoints } from '../server/evening.js';
import { BACK, GUARD, LAWS, LEAST, PLAIN, PRIZE, RIVAL_WHO, ROUND, STARE, TIP, TOURS } from '../public/hasim/rules.js';
import { decodeBattle, encodeBattle } from '../public/battle-wire.js';
import { MAPS } from '../public/maps.js';
import { STEP, aimOf } from '../public/pvp.js';

const make = (count = 4, o = {}) => new RivalBattle({ map: 'arsiv', players: Array.from({ length: count }, (_, i) => ({ id: i + 1, team: 0, score: 0, kit: { gun: 'rifle' } })), ...o });
const run = (b, s) => { const n = b.tick + Math.round(s / STEP); while (b.tick < n && !b.over) b.step(); };
const put = (b, id, x, y, a = 0) => Object.assign(b.byId.get(id), { x, y, vx: 0, vy: 0, past: [], aim: aimOf(a) });
const apart = (b) => [[-900, -560], [900, -560], [-900, 560], [900, 560], [0, -560], [0, 560], [-900, 0], [900, 0]].forEach(([x, y], i) => { if (b.byId.has(i + 1)) put(b, i + 1, x, y); });
const law = (who, what, owner = 2, id = 9) => ({ id, who, what, owner, kills: 0 });
const target = (b, id) => b.byId.get(b.byId.get(id).prey);

test('tur başında herkesin bir hedefi ve bir avcısı vardır, kimse kendini almaz', () => {
  for (const map of Object.keys(MAPS)) for (const n of [4, 5, 6, 7, 8]) {
    const b = make(n, { map });
    assert.equal(new Set(b.players.map((p) => p.prey)).size, n); assert.ok(b.players.every((p) => p.prey !== p.id && p.sought.length === 1));
    for (const p of b.players) for (const q of b.players) if (p !== q) assert.ok(Math.hypot(p.x - q.x, p.y - q.y) > 200, `${map}: ${n} kişi üst üste başlamaz`);
  }
});
test('hedefi vuran 3 puan alır ve yeni hedefi olur, başkasını vuran 1 puan alır ve hedefi değişmez', () => {
  const b = make(5), a = b.byId.get(1), prey = target(b, 1), other = b.players.find((p) => p !== a && p !== prey);
  b.hurt(other, 999, { how: 'rifle', by: 1 }); assert.deepEqual([a.score, a.prey, b.falls.at(-1).prize], [PLAIN, prey.id, false]);
  b.hurt(prey, 999, { how: 'rifle', by: 1 }); assert.deepEqual([a.score, a.hitlist, a.others, b.falls.at(-1).prize], [PLAIN + PRIZE, 1, 1, true]);
  assert.notEqual(a.prey, prey.id); assert.notEqual(a.prey, 1);
});
test('iki kişi kalsa da yeni hedef bulunur', () => { const b = make(2); b.hurt(b.byId.get(2), 999, { how: 'rifle', by: 1 }); assert.equal(b.byId.get(1).prey, 2); });
test('düşen 3 saniyede uzakta, silahıyla ve kısa bir korumayla döner; turu süre bitirir', () => {
  const b = make(); apart(b); const p = b.byId.get(2); b.hurt(p, 999, { how: 'rifle', by: 1 });
  run(b, BACK - 0.1); assert.ok(!p.alive); assert.equal(b.risen, 0);
  run(b, 0.2); assert.ok(p.alive && p.hp === 100 && p.guns[0] === 'rifle'); assert.equal(b.risen, 1);
  b.hurt(p, 50, { how: 'frag', by: 1 }); assert.equal(p.hp, 100, 'dönen korunur');
  run(b, GUARD + 0.1); b.hurt(p, 50, { how: 'frag', by: 1 }); assert.equal(p.hp, 50);
  run(b, ROUND); assert.ok(b.over && Math.abs(b.t - ROUND) < 0.1);
});
test('avcısı nişan alınca göz açılır; başkasının nişanı ya da başka yöne bakan avcı açmaz', () => {
  const b = make(); apart(b); const hunter = b.byId.get(1), prey = target(b, 1), third = b.players.find((p) => p !== hunter && p !== prey && p.prey !== prey.id), eye = () => prey.eyeUntil > b.t;
  // Avcı görür ama başka yana bakar
  put(b, prey.id, hunter.x + 300, hunter.y); hunter.aim = aimOf(Math.PI); run(b, STARE.hold + 0.3); assert.ok(!eye());
  put(b, prey.id, hunter.x + 300, hunter.y); hunter.aim = aimOf(0); run(b, STARE.hold / 2); assert.ok(!eye(), 'hemen açılmaz'); run(b, STARE.hold); assert.ok(eye());
  hunter.aim = aimOf(Math.PI); run(b, STARE.stay + 0.2); assert.ok(!eye());
  put(b, hunter.id, 900, 560); put(b, third.id, prey.x + 300, prey.y, Math.PI); run(b, STARE.hold + 0.3); assert.ok(!eye(), 'avcısı olmayan sezilmez');
});
test('ihbar hedefin yerini belli aralıkla ve yalnızca avcısına söyler', () => {
  const b = make(); apart(b); const got = []; b.views([{ id: 1 }]);
  while (b.t < TIP * 2 + 3) { b.step(); const [one, two] = b.views([{ id: 1 }, { id: 2 }]); for (const e of one.e) if (e[0] === 'ihbar') got.push([b.t, e]); for (const e of two.e) if (e[0] === 'ihbar') assert.ok(Math.hypot(e[1] - target(b, 2).x, e[2] - target(b, 2).y) < 5); }
  assert.ok(got.length >= 2 && got.every(([, e]) => Math.hypot(e[1] - target(b, 1).x, e[2] - target(b, 1).y) < 5)); assert.ok(got[1][0] - got[0][0] >= TIP - 0.1);
});

test('sıradan gelen kare sırları sızdırmaz: hedef yalnızca kendine, görmediği oyuncu hiç gitmez', () => {
  const b = make(6), views = b.views(b.players.map((p) => ({ id: p.id })));
  views.forEach((s, i) => {
    const p = b.players[i]; assert.equal(s.sir.prey, p.prey); assert.deepEqual(s.e.filter((e) => e[0] === 'hedef'), [['hedef', p.prey]], 'başkasının hedefi yok');
    for (const [id, , , , , , , hp] of s.p) { assert.ok(id === p.id || b.seen[p.team].has(b.byId.get(id))); if (id !== p.id) assert.equal(hp, 0, 'rakibin canı gitmez'); }
  });
});
test('kare ağdan aynı çıkar: hedef, göz, dönüş, kimin düşürdüğü, puanlar ve süre', () => {
  const b = make(5); apart(b); const hunter = b.players.find((p) => p.prey === 3); b.hurt(b.byId.get(3), 999, { how: 'rifle', by: hunter.id }); run(b, 1);
  for (const s of b.views([{ id: 3 }, { id: hunter.id }])) {
    const full = encodeBattle({ ...s, tour: 3 }), { s: got, end } = decodeBattle(new DataView(full.buffer)); assert.equal(end, full.length);
    assert.equal(got.sir.prey, s.sir.prey); assert.deepEqual(got.score, s.score); assert.ok(Math.abs(got.left - s.left) < 0.06 && Math.abs(got.sir.back - s.sir.back) < 0.06); assert.deepEqual(got.sir.fell, s.sir.fell); assert.equal(got.bag, undefined);
  }
  assert.deepEqual(b.views([{ id: 3 }])[0].sir.fell, { by: hunter.id, prize: true });
});
test('bu tur oynamayan öndekinin gözünden izler, hiçbir hedefi öğrenmez', () => {
  const b = make(5); apart(b); b.hurt(target(b, 2), 999, { how: 'rifle', by: 2 });
  const [s] = b.views([{ id: 77 }]); assert.equal(s.me, null); assert.deepEqual(s.sir, { prey: 0, eye: 0, back: 0, fell: null }); assert.deepEqual(s.p.filter((p) => p[7] > 0).map((p) => p[0]), [2]);
  assert.ok(!s.e.some((e) => ['hedef', 'ihbar', 'ense', 'yasa'].includes(e[0])));
});

test('bu modun kartları işler: hedefini vuran, ensesi karıncalanan, puanı en yüksek olan; takım ve para kartı yoktur', () => {
  assert.ok(!('alone' in RIVAL_WHO) && !('rich' in RIVAL_WHO));
  const b = make(5, { rules: [law('prized', 'shield')] }), a = b.byId.get(1), prey = target(b, 1), other = b.players.find((p) => p !== a && p !== prey);
  b.hurt(other, 999, { how: 'rifle', by: 1 }); run(b, 0.1); assert.equal(a.shield, 0, 'başkasını vurmak saymaz');
  b.hurt(prey, 999, { how: 'rifle', by: 1 }); run(b, 0.1); assert.ok(a.shield > 0);

  const w = make(4, { rules: [law('watched', 'smoke')] }); apart(w); const h = w.byId.get(1), p = target(w, 1); put(w, p.id, h.x + 300, h.y); h.aim = aimOf(0); run(w, STARE.hold + 0.2); assert.equal(w.smokes.length, 1);

  const l = make(4, { rules: [law('leader', 'grow')], players: [1, 2, 3, 4].map((id) => ({ id, score: id === 3 ? 7 : 2, kit: {} })) }); apart(l); run(l, 5.1); assert.deepEqual(l.players.filter((q) => q.size > 1).map((q) => q.id), [3]);
  const zero = make(4, { rules: [law('leader', 'grow')] }); apart(zero); run(zero, 5.1); assert.ok(zero.players.every((q) => q.size === 1), 'kimsede puan yokken önde olan da yoktur');
});
test('yasası başkasını düşürene puan yazılır ama turda en çok üç kez; kendi yasasına düşene yazılmaz', () => {
  const rule = law('dash', 'bomb', 2), b = make(5, { rules: [rule] }), owner = b.byId.get(2), drop = (id) => { const p = b.byId.get(id); Object.assign(p, { alive: true, hp: 10, fresh: 0, lastHit: null }); b.hurt(p, 99, { how: 'law', rule }); };
  drop(2); assert.equal(owner.score, 0);
  for (let i = 0; i < LAWS + 2; i++) { drop(3); assert.equal(owner.score, Math.min(LAWS, i + 1)); }
  assert.equal(b.falls.filter((f) => f.paid === 2).length, LAWS);
});

// Süreleri elle ilerletilen oda
function makeRoom(names, bots = 0) {
  const room = new Room('TEST');
  room.setPhase = function (phase, ms, next) { this.phase = phase; this.pending = next ?? null; this.phaseEndsAt = null; };
  room.runLoop = () => {};
  const people = names.map((name) => { const seat = { view: null }; seat.p = room.addPlayer(name, { send: (d) => { if (typeof d === 'string') { const m = JSON.parse(d); if (m.t === 'room') seat.view = m; } } }); seat.say = (m) => room.handle(seat.p, m); return seat; });
  for (let i = 0; i < bots; i++) room.addBot();
  people[0].say({ t: 'mode', mode: 'hasimlar' });
  return { room, people, next: () => { const f = room.pending; room.pending = null; f(); } };
}
const write = ({ room }, by, who, what) => { Object.assign(room.pick.sel, { who, what }); room.enact(room.find(by), null); };
const go = (g) => { for (const s of g.people) s.say({ t: 'ready' }); g.next(); };
// Turu, verilen kişiye hedeflerini vurdurup süreyi bitirerek kapatır
function settle({ room, next }, id, hits, low = null) {
  const b = room.arena; for (let i = 0; i < hits; i++) { const p = target(b, id); Object.assign(p, { alive: true, fresh: 0 }); b.hurt(p, 999, { how: 'rifle', by: id }); }
  if (low) for (let i = 0; i < 9; i++) { const p = b.byId.get(low); Object.assign(p, { alive: true, fresh: 0, lastHit: null }); b.hurt(p, 999, { how: 'zone' }); }
  for (const f of b.falls) room.match.fall(f);
  b.t = b.tick = 0; b.tick = Math.ceil(ROUND / STEP); b.step(); room.endRound();
  return () => next();
}

test('maç: silah bedava, puanlar toplanır, turun sonuncusu yazar, beşinci turdan sonra puanı çok olan kazanır', () => {
  const g = makeRoom(['Ayşe', 'Barış', 'Can', 'Deniz']), [a, b] = g.people, { room } = g;
  a.say({ t: 'start' });
  assert.deepEqual([room.phase, a.view.pvp.solo, a.view.pvp.wins, a.view.pvp.kit.gun, a.view.rounds], ['buy', true, null, 'rifle', TOURS]);
  assert.equal(new Set(a.view.players.map((p) => p.team)).size, 4, 'herkes kendi takımı');
  a.say({ t: 'buy', item: 'sniper' }); assert.equal(room.arena.byId.get(a.p.id).guns[0], 'sniper');
  a.say({ t: 'mark', x: 0, y: 0 }); // takım işareti yok
  for (let round = 1; round <= TOURS; round++) {
    assert.equal(room.phase, 'buy'); go(g); assert.equal(room.phase, 'playing');
    assert.equal(room.arena.power, round === TOURS ? 2 : 1);
    const after = settle(g, a.p.id, 2, b.p.id);
    assert.equal(room.phase, 'roundEnd'); assert.deepEqual([a.view.last.winner, a.view.last.loser, a.p.score], [a.p.id, b.p.id, round * 2 * PRIZE]);
    const { table } = a.view.last; assert.equal(table.length, 4); assert.deepEqual([table[0].id, table[0].prizes, table.at(-1).id], [a.p.id, 2, b.p.id]); assert.ok(table[0].sought.length >= 1);
    after();
    if (round < TOURS) { assert.deepEqual([room.phase, room.pick.by], ['picking', b.p.id]); write(g, b.p.id, ['prized', 'watched', 'leader', 'dash'][round - 1], ['shield', 'smoke', 'grow', 'jam'][round - 1]); }
  }
  assert.equal(room.phase, 'final'); assert.equal(a.p.wins, TOURS); assert.equal(a.view.gazette.lead.name, 'Ayşe'); assert.ok(!/undefined|NaN|null/.test(JSON.stringify(a.view.gazette, (k, v) => (k === 'who' ? undefined : v))));
  const points = matchPoints(room.players, room.match.wins, room.match.coop); assert.ok(points.get(a.p.id).won && !points.get(b.p.id).won);
  room.close();
});
test('dört kişiden azsa eksiği botlar doldurur, maç bitince giderler', () => {
  const g = makeRoom(['Ayşe', 'Barış']), [a] = g.people, { room } = g;
  a.say({ t: 'start' }); assert.equal(room.players.length, LEAST); assert.equal(room.arena.players.length, LEAST); assert.equal(room.players.filter((p) => p.sub).length, 2);
  const late = room.addPlayer('Can', { send() {} }); assert.ok(late); assert.equal(room.players.length, LEAST, 'gelen insan botun yerine geçer'); assert.equal(late.score, 0);
  room.backToLobby(); assert.equal(room.players.length, 3);
  room.close();
});
test('çıkanın yerine bot yalnızca dört kişinin altına inilince gelir; topu tur bitene kadar sahada kalır', () => {
  const g = makeRoom(['Ayşe', 'Barış', 'Can', 'Deniz', 'Ece']), { room } = g, [a, , , d, e] = g.people;
  a.say({ t: 'start' }); go(g);
  room.remove(e.p); assert.equal(room.players.length, 4); assert.equal(room.arena.players.length, 5);
  room.remove(d.p); assert.equal(room.players.length, 4); assert.ok(room.players.at(-1).sub);
  for (let i = 0; i < 600; i++) { room.arena.step(); room.match.send(); }
  room.close();
});
test('rüşvet ve tahmin puanla ödenir', () => {
  const g = makeRoom(['Ayşe', 'Barış', 'Can', 'Deniz']), { room } = g, [a, b] = g.people;
  a.say({ t: 'start' }); go(g); settle(g, a.p.id, 2, b.p.id)();
  assert.equal(room.pick.by, b.p.id); room.pick.secret = false; const card = room.pick.who[0], before = a.p.score;
  a.say({ t: 'offer', kind: 'who', card, want: true, points: 2 }); const [offer] = room.pick.offers.filter((o) => o.by === a.p.id); assert.ok(offer);
  b.say({ t: 'accept', id: offer.id }); assert.deepEqual([a.p.score, b.p.score], [before - 2, 2]);
  room.close();
});
test('düşen dönünce herkesin tablosunda yeniden sahadadır', () => {
  const g = makeRoom(['Ayşe', 'Barış', 'Can', 'Deniz']), [a, b] = g.people, { room } = g, alive = () => a.view.players.find((p) => p.id === b.p.id).alive;
  a.say({ t: 'start' }); go(g); const { arena } = room; arena.hurt(arena.byId.get(b.p.id), 999, { how: 'rifle', by: a.p.id }); room.sync(); assert.equal(alive(), false);
  for (let i = 0; i < (BACK + 0.2) / STEP; i++) arena.step(); room.match.send(); assert.equal(alive(), true);
  room.close();
});
