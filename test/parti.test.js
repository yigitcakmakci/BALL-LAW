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
import { Scene } from '../public/parti/scene.js';

const crewOf = (n, humans = []) => Array.from({ length: n }, (_, i) => ({ id: i + 1, name: `B${i}`, color: i, bot: !humans.includes(i + 1), team: i % 2 })), pairs = (list, k) => list[k % list.length];
const make = (id, o = {}) => { const def = GAMES[id], maps = Object.keys(def.maps ?? {}); return new def.Game({ crew: crewOf(o.n ?? 6), seed: 3, map: maps[(o.seed ?? 0) % (maps.length || 1)] ?? null, ...o }); };
const openRaw = (def, s) => decode(new Uint8Array(encodeParti(def.shape, s.pack(1), { tour: 1, n: s.tick, t: s.t, ack: 0 }))).raw;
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

// --- turu bitiren an: sonuç donar, sahne biraz daha oynar ---

const CODA = ['yakartop', 'sonkat', 'kalabalik', 'kepenk'], toCoda = (s, seen = []) => { let k = 0; while (!s.coda && !s.over && k++ < 60 * 300) { s.step(); seen.push(...s.news()); } return seen; };

for (const id of CODA) {
  test(`${id}: her tur son andan geçer, bekleme 1,4-1,8 saniyedir`, () => {
    for (let g = 0; g < 10; g++) { const s = make(id, { n: 2 + (g % 7), seed: 70 + g, round: 1 + (g % 3) }), seen = toCoda(s); assert.ok(s.coda && !s.over, 'cetvel son andan önce açılmaz'); const t = s.t; run(s); seen.push(...s.news()); assert.ok(s.t - t > 1.38 && s.t - t < 1.84, `${(s.t - t).toFixed(2)} sn`); for (const type of ['bitis', 'son']) assert.equal(seen.filter((e) => e.type === type).length, 1, type); assert.equal(seen.find((e) => e.type === 'bitis').id, s.coda.id); assert.ok(s.coda.id === null || s.byId.has(s.coda.id)); }
  });

  test(`${id}: süre dolunca da son an oynanır`, () => { const s = make(id, { crew: crewOf(4, [1, 2, 3, 4]) }); for (const p of s.players) { p.safe = 1e9; p.away = false; } if (id === 'sonkat') s.step(); else s.t = 400; const k = s.players.length; if (id === 'sonkat') s.close(); toCoda(s); assert.equal(s.coda.id, null); assert.ok(!s.over); run(s); assert.equal(s.over.rows.length, k); });

  test(`${id}: beklerken puan, vuruş, yasa, ceza ve ikinci bitiş hiçbir şeyi değiştirmez`, () => {
    for (let g = 0; g < 4; g++) {
      const rules = Object.keys(MODES[id].who).map((w, i) => ({ id: i + 1, who: w, what: pairs(Object.keys(MODES[id].what), i + g) })), s = make(id, { n: 5, seed: 90 + g, rules }); toCoda(s); const still = () => JSON.stringify([s.coda.over, s.players.map((p) => [p.score, p.tally])]), was = still(), seen = []; let k = 0;
      while (!s.over) {
        const p = s.players[k++ % 5]; p.keys = packKeys({ x: 1, a: k, act: A | B | C }); p.score += 9; s.count(p, 'yeni'); for (const r of rules) s.fire(r.who, p, 0); s.punish(p.id); s.close(k % 2); s.last(9, p.id, () => s.finish(() => 0, p.id)); s.act(p.id, { k: 'goster', n: s.men?.[k]?.k }); if (id === 'yakartop') s.hurt(p, 0, s.balls[0]);
        s.step(); seen.push(...s.news()); assert.equal(s.over ? JSON.stringify([s.over, s.players.map((q) => [q.score, q.tally])]) : still(), was);
      }
      assert.ok(k < 112 && !s.queue.length); assert.ok(!seen.some((e) => ['law', 'bitis', 'vur', 'can', 'yakala', 'servis', 'kepenk'].includes(e.type))); assert.ok(s.players.every((p) => !(p.fx.ters > 0) || p.fx.ters < 3));
    }
  });

  test(`${id}: son anda kopan cetvelde kalır, tur bir kez kapanır`, () => {
    const room = new Room('TEST', { rng: dice(7) }); room.setPhase = function (phase, ms, next) { this.phase = phase; this.pending = next ?? null; }; room.runLoop = () => {}; const a = room.addPlayer('Ayşe', { send() {} }), b = room.addPlayer('Can', { send() {} }); room.addPlayer('Ece', { send() {} }); room.handle(a, { t: 'mode', mode: id }); room.handle(a, { t: 'start' }); room.pending(); const s = room.arena; toCoda(s); assert.equal(room.phase, 'playing');
    const was = JSON.stringify(s.coda.over), crew = room.match.crew.length; room.disconnect(b); let k = 0; while (!s.over && k++ < 200) { room.handle(a, { t: 'c', k, v: [packKeys({ x: 1, act: A })] }); s.step(); room.match.send(); } assert.equal(JSON.stringify(s.over), was); let n = 0; const end = room.endRound; room.endRound = function () { n++; return end.call(this); }; for (let i = 0; i < 5; i++) { if (s.over && room.phase === 'playing') room.endRound(); s.step(); } assert.equal(n, 1);
    assert.equal(room.phase, 'roundEnd'); const { result } = room.match; assert.equal(result.rows.length, crew); assert.ok(result.rows.some((r) => r.id === b.id)); room.close();
  });
}

test('son anda tarayıcı tuş yollamaz, kendi gövdesini ötekilerle aynı saatte gösterir', () => {
  const def = GAMES.yakartop, s = make('yakartop', { crew: crewOf(4, [1]) }), sent = [], m = new Mirror({ shape: def.shape, step: def.step, send: (k, list) => sent.push(...list) }), me = s.players[0], look = []; let n = 0, o = null; me.out = 0;
  const tick = () => { s.step(); if (++n % 3 === 0) m.frame({ n: s.tick, at: s.t, ack: 0, e: s.news(), raw: openRaw(def, s) }); m.update(TICK, () => ({ x: 1, y: 0, act: 0 }), true); const p = m.mine(); if (o && p) look.push(Math.hypot(p.x - o.x, p.y - o.y)); o = p; };
  for (let i = 0; i < 60; i++) tick(); assert.ok(sent.some((k) => k > 0)); for (const p of s.players) if (p.team === 0) { p.lives = 1; p.safe = 0; } for (const p of s.players.filter((q) => q.team === 0)) s.hurt(p, 0, s.balls[0]); assert.ok(s.coda); for (let i = 0; i < 6; i++) tick(); sent.length = look.length = 0; for (let i = 0; i < 100; i++) tick();
  assert.ok(m.cut && sent.length && sent.every((k) => k === 0)); assert.ok(Math.max(...look) < 45, `gövde bir karede ${Math.max(...look).toFixed(0)} sıçradı`); assert.ok(m.clock < s.t && m.clock > s.t - 0.6);
});
test('yasa olayı zincirin kaçıncı halkası olduğunu söyler', () => {
  const s = make('kepenk', { rules: [{ id: 1, who: 'servis', what: 'puan' }, { id: 2, who: 'omuz', what: 'puan' }] }); s.do_puan = (p) => s.fire('omuz', p, 0); for (let i = 0; i < 30; i++) s.step(); s.news(); s.fire('servis', s.players[0], 0); const got = []; for (let i = 0; i < 300 && !got.some((e) => e.depth > 1); i++) { s.step(); got.push(...s.news().filter((e) => e.type === 'law')); }
  assert.equal(got[0].depth, 1); assert.equal(got.find((e) => e.rule === 2).depth, 2);
});
test('geç gelen savrulma kendi gövdeni ışınlatmaz, sunucudaki yer değiştirme ışınlar', () => {
  const def = GAMES.yakartop, play = (act) => { const lag = 0.15, s = make('yakartop', { crew: crewOf(6, [1, 2, 3, 4, 5, 6]) }), p = s.players[0], up = [], down = [], keys = [], look = []; let t = 0, last = 0, o = null; for (const b of s.balls) b.y = 20;
    const m = new Mirror({ shape: def.shape, step: def.step, send: (k, v) => up.push({ at: t + lag, k, v: [...v] }) });
    for (let n = 1; n < 150; n++) { t += TICK; while (up[0]?.at <= t) { const c = up.shift(); c.v.forEach((k, i) => keys.push([c.k + i, k])); } const c = keys.shift(); if (c) [last, p.keys] = c; if (n === 60) act(s, p); s.step(); if (n % 3 === 0) { s.news(); down.push({ at: t + lag, body: encodeParti(def.shape, s.pack(1), { tour: 1, n: s.tick, t: s.t, ack: last }) }); } while (down[0]?.at <= t) m.frame(decode(new Uint8Array(down.shift().body))); m.update(TICK, () => ({ x: 0, y: 1, act: 0 }), true); const q = m.mine(); if (o && q) look.push(Math.hypot(q.x - o.x, q.y - o.y)); o = q; } return Math.max(...look.slice(20)); };
  assert.ok(play((s, p) => s.send(p, Math.PI)) < 150); assert.ok(play((s, p) => { p.x = p.x > 400 ? 100 : 600; }) > 250);
});
test('son anda kamera o kişiye kayar; hareket istemeyende kaymaz, kişi ekranda değilse bir kez oraya geçer', () => {
  const was = globalThis.matchMedia, play = (calm, x) => { globalThis.matchMedia = () => ({ matches: calm }); const v = new Scene({ getContext: () => ({}) }, {}), seen = []; Object.assign(v, { w: 1000, h: 600, box: { x: 200, y: 0, w: 800, h: 600 } }); v.outro({ id: 1 }); for (let i = 0; i <= 60; i++) { v.now = i * TICK; v.cam = { x: 500, y: 300, z: 1 }; v.lens(x, 300, 2); seen.push(v.toScreen(x, 300)[0]); } return { seen, z: v.cam.z, steps: new Set(seen.map(Math.round)).size }; };
  const slide = play(false, 1800); assert.ok(slide.seen[0] === 1800 && slide.steps > 20); assert.ok(Math.abs(slide.seen.at(-1) - 600) < 1, 'boş yerin ortasında durur'); assert.equal(slide.z, 2);
  const cut = play(true, 1800); assert.equal(cut.steps, 1); assert.ok(Math.abs(cut.seen[0] - 600) < 1); const still = play(true, 700); assert.deepEqual([still.steps, still.seen[0], still.z], [1, 700, 1]); globalThis.matchMedia = was;
});

test('gazeteden bot tamamlayan oyuna geçilirken yarım kurulmuş oda yayınlanmaz', () => {
  const seen = [], room = new Room('YARIM', { rng: () => 0.4 });
  for (const n of ['Ali', 'Can', 'Veli']) room.addPlayer(n, { send: (m) => typeof m === 'string' && seen.push(JSON.parse(m)) });
  try {
    for (const mode of ['klasik', 'kalabalik', 'camasir', 'hasimlar', 'divan', 'cevirme', 'yakartop']) {
      room.mode = mode; seen.length = 0; room.begin(); assert.ok(room.players.length >= 3 && !room.leavingPhase, mode);
      for (const m of seen) if (m.t === 'room') assert.ok(m.phase !== 'final' || m.gazette, mode);
      for (const p of room.players) p.played = true; room.finish(); assert.equal(room.phase, 'final');
    }
  } finally { room.close(); } // açık kalan oda testi bitirmez
});
