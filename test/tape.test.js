import test from 'node:test';
import assert from 'node:assert/strict';
import { Room } from '../server/room.js';
import { AFTER, BEFORE } from '../server/tape.js';
import { decodeTape, isTape } from '../public/wire.js';

globalThis.localStorage = { getItem: () => null, setItem() {} };
globalThis.matchMedia = () => ({ matches: false });
const { PACE, REST, lengthOf } = await import('../public/replay.js');
const { HANG } = await import('../public/panayir/carry.js');

// Odayı gerçek zamanı beklemeden yürütür: runLoop'un yaptığını adım adım yapar
function play(mode, end) {
  const clips = [], frames = [], room = new Room('BANT', { rng: () => 0.4, timing: { curtain: 0, parade: 0 } });
  room.setPhase = function (phase, ms, next) { this.phase = phase; this.lasts = ms; this.next = next; };
  const loop = globalThis.setInterval;
  let tick;
  globalThis.setInterval = (fn) => { tick = fn; return 0; };
  const now = performance.now.bind(performance);
  let clock = now();
  performance.now = () => clock;
  try {
    const a = room.addPlayer('Can', { send: (d) => { if (typeof d !== 'string') (isTape(d) ? clips : frames).push(d); } });
    for (let i = 0; i < 3; i++) room.addBot();
    room.handle(a, { t: 'mode', mode });
    room.handle(a, { t: 'start' });
    if (mode === 'pvp') room.next(); // alışveriş
    room.next(); // geri sayım
    const step = (n) => { for (let i = 0; i < n; i++) { clock += 1000 / 60; tick(); } };
    step(150);
    end(room, step);
    const { lasts } = room;
    step(60);
    return { room, clips, frames, lasts, a };
  } finally { globalThis.setInterval = loop; performance.now = now; }
}

test('SUMO: turu bitiren düşüşün öncesi ve sonrası herkese bir kez gider', () => {
  const { room, clips, lasts } = play('klasik', (r, step) => {
    const alive = r.arena.alive();
    for (const p of alive.slice(1)) { p.x = 5000; p.lastHit = { by: alive[0].id, t: r.arena.t }; }
    step(1);
    assert.equal(r.phase, 'roundEnd');
  });
  assert.equal(clips.length, 1);
  assert.equal(lasts, room.timing.roundEnd);
  const clip = decodeTape(clips[0]), fall = room.arena.falls.at(-1);
  assert.deepEqual([clip.id, clip.by, clip.at], [fall.id, fall.killer, Math.round(fall.at * 1000)]);
  assert.ok(clip.frames[0].n >= clip.at - BEFORE && clip.frames[0].n < clip.at - BEFORE + 40);
  assert.ok(clip.frames.at(-1).n >= clip.at + AFTER.klasik);
  assert.ok(clip.frames.some((f) => f.e.some((e) => e[0] === 'f' && e[1] === clip.id)));
  assert.ok(clips[0].length < 40_000, `${clips[0].length} bayt`);
});

test('tekrar, tur sonu ekranını uzatmadan sığar; SUMO asılı kalmayı ve uçuşun başını gösterir', () => {
  const { timing } = new Room('BANT');
  for (const mode of ['klasik', 'pvp']) {
    const { wait, speed } = PACE[mode], long = lengthOf(-BEFORE, AFTER[mode] + 34, speed);
    assert.ok(wait + long + REST <= timing.roundEnd, `${mode}: ${Math.round(wait + long + REST)} ms`);
    assert.ok(wait > AFTER[mode] + 150, 'kayıt, canlı görüntü kesilmeden gelmiş olur');
  }
  assert.ok(AFTER.klasik > HANG * 1000 + 300);
  assert.equal(lengthOf(-100, 340, [[0, 0.5], [Infinity, 1]]), 540);
});

test('PvP: tekrarda herkes görünür, ama tur sürerken görülmeyen düşman yine yollanmaz', () => {
  const { room, clips, frames, a } = play('pvp', (r, step) => {
    const b = r.arena, foes = b.players.filter((p) => p.team !== a0(r).team);
    for (const f of foes) b.hurt(f, 9999, { by: a0(r).id, how: 'rifle' });
    step(1);
    assert.equal(r.phase, 'roundEnd');
  });
  assert.equal(clips.length, 1);
  const clip = decodeTape(clips[0]);
  assert.deepEqual([clip.by, clip.how], [a.id, 'rifle']);
  assert.equal(clip.frames[0].p.length, 4, 'tekrarda iki takım da var');
  assert.ok(clip.frames[0].battle);
  assert.ok(clip.frames[0].p.every((p) => p[7] > 0));
  assert.ok(clip.frames.every((f) => !f.me), 'kimsenin özel durumu gitmez');
  assert.ok(frames.length > 100);
  assert.equal(room.tape.frames.length, 0);
});
const a0 = (r) => r.arena.byId.get(r.players[0].id);

test('süre dolup biten turda tekrar yoktur, ekran eski süresinde kalır', () => {
  const { room, clips, lasts } = play('pvp', (r, step) => { r.arena.over = true; r.arena.winner = 0; step(1); });
  assert.equal(room.phase, 'roundEnd');
  assert.equal(clips.length, 0);
  assert.equal(lasts, room.timing.roundEndPlain + room.timing.crime);
});
