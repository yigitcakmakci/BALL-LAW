// Parti oyunlarının hepsinden istenen: turlar biter, sayılar bozulmaz, her kart çalışır, kare bozulmaz, kötü hatta kendi gövden sekmez, maç oynanır.
import test from 'node:test';
import assert from 'node:assert/strict';
import { FINALE } from '../public/modes.js'; // lobiden başlatılamaz, akışı taht.test.js'te
import { Room } from '../server/room.js';
import { GAMES } from '../public/parti/games.js';
import { ABOUT } from '../public/parti/about.js';
import { columns, encodeParti, openParti } from '../public/parti/frames.js';
import { Mirror } from '../public/parti/mirror.js';
import { A, B, C, TICK, openKeys, packKeys } from '../public/parti/table.js';
import { MODES } from '../public/modes.js';
import { dice } from '../public/durak/road.js';
import { decode, withEvents } from '../public/wire.js';

const crewOf = (n, humans = []) => Array.from({ length: n }, (_, i) => ({ id: i + 1, name: `B${i}`, color: i, bot: !humans.includes(i + 1), team: i % 2 })), pairs = (list, k) => list[k % list.length];
const make = (id, o = {}) => { const def = GAMES[id], maps = Object.keys(def.maps ?? {}); return new def.Game({ crew: crewOf(o.n ?? 6), seed: 3, map: maps[(o.seed ?? 0) % (maps.length || 1)] ?? null, ...o }); };
const run = (s, each = () => {}, limit = 60 * 300) => { let k = 0; while (!s.over && k++ < limit) { s.step(); each(s, k); } return s; };

test('girdinin sıkıştırılmışı aynı yönü, tuşları ve nişanı verir', () => {
  assert.deepEqual([openKeys(0).x, openKeys(0).y], [0, 0]);
  for (const [x, y] of [[1, 0], [0, 1], [-1, 0], [0, -1], [0.7, 0.7], [-0.7, 0.7]]) { const k = openKeys(packKeys({ x, y, a: -1.3, act: A | C })); assert.ok(Math.hypot(k.x - x, k.y - y) < 0.02); assert.ok(Math.abs(k.a + 1.3) < 0.01); assert.equal(k.act, A | C); }
  assert.ok(packKeys({ x: -1, y: -1, a: 3.14159, act: A | B | C }) <= 0xfffff);
});

for (const id of Object.keys(GAMES)) {
  const def = GAMES[id], who = Object.keys(MODES[id].who), what = Object.keys(MODES[id].what);

  test(`${id}: 2-8 botla turlar biter, puanlar sayıdır, sıralama düzgündür`, () => {
    for (let g = 0; g < 8; g++) {
      const s = run(make(id, { n: Math.max(def.least, 2 + (g % 7)), seed: 40 + g, round: 1 + (g % def.rounds), final: g === 7 }), (q, k) => { if (k % 60 === 0) for (const p of q.players) assert.ok(Number.isFinite((p.x ?? 0) + (p.y ?? 0) + p.score), 'yer bozuldu'); if (k % 3 === 0) q.news(); });
      assert.ok(s.over, `tur bitmedi: ${s.t.toFixed(0)} sn`); assert.equal(s.over.rows.length, s.players.length); assert.ok(s.over.rows.every((r) => Number.isInteger(r.points)), JSON.stringify(s.over.rows));
      for (const [k] of ABOUT[id].sheet.cols) assert.notEqual(s.over.rows[0][k], undefined, `cetvelde ${k} yok`);
    }
  });

  test(`${id}: her "kim" kartı maçlarda birini yakalar, her "ne olur" kartı bir şey yapar`, () => {
    const seen = new Set(), keep = {}; let g = 0;
    for (; g < 60 && seen.size < who.length; g++) { const rules = who.map((w, i) => ({ id: i + 1, who: w, what: pairs(what, i + g) })); run(make(id, { rules, keep, n: 4 + (g % 5), seed: 100 + g, round: 1 + (g % def.rounds) }), (q, k) => { if (k % 3 === 0) for (const e of q.news()) if (e.type === 'law') seen.add(who[e.rule - 1]); }); }
    assert.deepEqual(who.filter((w) => !seen.has(w)), [], 'hiç yakalamayan kart');
    const probe = make(id); for (const w of what) assert.equal(typeof probe[`do_${w}`], 'function', `${w} etkisi yok`);
  });

  test(`${id}: kare gidiş dönüşte bozulmaz ve küçüktür`, () => {
    const s = make(id, { crew: crewOf(8, [2]), rules: [{ id: 1, who: who[0], what: what[0] }] }); let most = 0;
    run(s, (q, k) => {
      if (k % 101) return; const body = q.pack(2), raw = withEvents(encodeParti(def.shape, body, { tour: 9, n: q.tick, t: q.t, ack: 77 }), [{ type: 'x', id: 3 }]), f = decode(new Uint8Array(raw)), got = openParti(def.shape, f.raw); most = Math.max(most, raw.length);
      assert.deepEqual([f.parti, f.tour, f.n, f.ack, f.still, f.e], [true, 9, q.tick, 77, false, [{ type: 'x', id: 3 }]]);
      for (const name in def.shape) { assert.equal(got[name].length, (body[name] ?? []).length, name); got[name].forEach((row, i) => { for (const c of columns(def.shape[name])) assert.ok(Math.abs(row[c.name] - Number(body[name][i][c.name] ?? 0)) <= 0.51 / c.k + 1e-6, `${name}.${c.name}: ${body[name][i][c.name]} yerine ${row[c.name]}`); }); }
    }, 60 * 60);
    assert.ok(most < 1400, `${most} bayt`);
  });

  if (def.step) test(`${id}: kötü hatta kendi gövden yerinden sekmez`, () => {
    const rng = dice(9), s = make(id, { crew: crewOf(6, [4]), start: 0 }), up = [], down = [], fix = []; let t = 0, n = 0, way = 0, dir = [1, 0];
    const m = new Mirror({ shape: def.shape, step: (b, i) => def.step(b, i, undefined, { info: s.info(4), map: s.map }), send: (k, list) => up.push({ at: t + 0.05 + rng() * 0.03, k, list: [...list] }) }); let last = 0; const queue = [];
    while (t < 25 && !s.over) {
      t += TICK; n++;
      for (const q of up.filter((q) => q.at <= t)) { up.splice(up.indexOf(q), 1); q.list.forEach((k, i) => queue.push({ n: q.k + i, k })); }
      const c = queue.shift(); if (c) { s.byId.get(4).keys = c.k; last = c.n; }
      s.step(); if (n % 3 === 0) { s.news(); down.push({ at: t + 0.05 + rng() * 0.03, body: encodeParti(def.shape, s.pack(4), { tour: 1, n: s.tick, t: s.t, ack: last }) }); }
      for (const q of down.filter((q) => q.at <= t)) { down.splice(down.indexOf(q), 1); const o = m.own && { x: m.own.x, y: m.own.y }; m.frame(decode(q.body)); if (o && m.own) fix.push(Math.hypot(m.own.x - o.x, m.own.y - o.y)); }
      if (n % 45 === 0) { const a = Math.floor(rng() * 8) * Math.PI / 4; dir = [Math.cos(a), Math.sin(a)]; }
      const o = m.mine(); m.update(TICK, () => ({ x: dir[0], y: dir[1], act: 0 }), true); const p = m.mine(); if (o && p) way += Math.hypot(p.x - o.x, p.y - o.y);
    }
    fix.sort((a, b) => a - b); const p95 = fix[Math.floor(fix.length * 0.95)]; assert.ok(way > 300, `yalnızca ${way.toFixed(0)} gidildi`); assert.ok(p95 < 14, `düzeltmelerin %95'i ${p95.toFixed(1)} altında`);
  });

  if (id !== FINALE) for (const law of [true, false]) test(`${id}: ${law ? 'yasalı' : 'yasasız'} maç baştan sona oynanır, gazete çıkar`, () => {
    const room = new Room('TEST', { rng: dice(5) }); room.setPhase = function (phase, ms, next) { this.phase = phase; this.pending = next ?? null; this.phaseEndsAt = null; }; room.runLoop = () => {};
    const seat = { frames: [], view: null }, p = room.addPlayer('Ayşe', { send: (d) => { if (typeof d !== 'string') return seat.frames.push(decode(new Uint8Array(d))); const m = JSON.parse(d); if (m.t === 'room') seat.view = m; } }); room.addPlayer('Can', { send() {} }); room.addBot();
    const next = () => { const f = room.pending; room.pending = null; f(); }; room.handle(p, { t: 'mode', mode: id }); if (!law) room.handle(p, { t: 'law', on: false }); room.handle(p, { t: 'start' });
    assert.equal(room.phase, 'countdown'); assert.ok(room.match.crew.length >= def.least); assert.equal(seat.view.rounds, law ? def.rounds : def.bare); let guard = 0;
    while (room.phase !== 'final' && guard++ < 200) {
      if (room.phase === 'playing') { let k = 0; while (!room.arena.over && k++ < 60 * 300) { if (k % 2 === 0) room.handle(p, { t: 'c', k: k - 1, v: [0, 0] }); room.arena.step(); room.match.send(); } assert.ok(room.arena.over, 'tur bitti'); room.endRound(); const { result } = seat.view.parti; assert.equal(result.rows.length, room.match.crew.length); assert.ok(result.rows.every((r) => Number.isInteger(r.total))); if (law) assert.equal(result.writer, room.last.loser); } else next();
    }
    assert.equal(room.phase, 'final'); assert.deepEqual(seat.view.skor, MODES[id].teams ? room.match.wins : null); assert.ok(law ? room.history.length >= def.rounds - 1 - (MODES[id].teams ? 3 : 0) : !room.history.length); assert.ok(seat.frames.some((f) => f.parti && f.ack > 0)); const paper = JSON.stringify(seat.view.gazette); assert.doesNotMatch(paper, /undefined|NaN|null puan|\[object/); assert.ok(seat.view.gazette.items.length >= 2, paper); if (!law) assert.doesNotMatch(paper, /yasa(?!k)/i); room.close();
  });
}

test('kopanın yerine bot oynar, dönen yeniden alır; bozuk girdi oyunu bozmaz', () => {
  const room = new Room('TEST', { rng: dice(5) }); room.setPhase = function (phase, ms, next) { this.phase = phase; this.pending = next ?? null; }; room.runLoop = () => {}; const a = room.addPlayer('Ayşe', { send() {} }); room.addPlayer('Can', { send() {} }); room.handle(a, { t: 'mode', mode: 'kalabalik' }); room.handle(a, { t: 'start' }); room.pending();
  const me = room.arena.byId.get(a.id); for (const m of [{ k: 1, v: 'x' }, { k: -1, v: [1] }, { k: 1e12, v: [1] }, {}]) room.handle(a, { t: 'c', ...m }); for (const m of [{ k: 'goster' }, { k: 'goster', n: 1e9 }, { k: '__proto__' }, {}]) room.handle(a, { t: 'o', ...m });
  const go = (s, keys) => { for (let i = 0; i < s * 60; i++) { if (keys) room.handle(a, { t: 'c', k: (go.n = (go.n ?? 0) + 1), v: [keys] }); room.arena.step(); } }; go(1, packKeys({ x: 1 })); assert.ok(me.vx > 50); go(1); assert.ok(Math.abs(me.vx) < 5, 'girdi kesilince durur'); go(8); assert.ok(me.away); go(1, packKeys({ x: -1 })); assert.ok(!me.away); room.close();
});
