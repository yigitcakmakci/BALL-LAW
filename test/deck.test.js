// Yasa destesi: hazır desteler, kart çıkarma, en az kart, yazarken yalnızca açık kartlar
import test from 'node:test';
import assert from 'node:assert/strict';
import { DECKS, LEAST, cardsOf, hasDeck, nameOf, setOf, spare } from '../public/deck.js';
import { MODES } from '../public/modes.js';
import { Room } from '../server/room.js';

const make = () => { const room = new Room('DEST', { rng: Math.random }); room.setPhase = function (phase) { this.phase = phase; }; room.runLoop = () => {}; const [a, b] = ['A', 'B'].map((n) => room.addPlayer(n, { send() {} })); return { room, a, b }; };

test('hazır desteler her modda gerçek kartlardan kurulur, yeterince kart kalır ve birbirinden ayrıdır', () => {
  for (const mode of Object.keys(MODES)) { if (!Object.keys(MODES[mode].who).length) { assert.ok(!hasDeck(mode)); continue; } assert.ok(hasDeck(mode), mode); assert.deepEqual(setOf(mode, 'hepsi'), []);
    for (const name of ['sakin', 'kaos']) { const off = setOf(mode, name), all = Object.keys(MODES[mode].what); assert.ok(off.every((c) => cardsOf(mode).includes(c))); assert.ok(all.length - off.length >= LEAST && off.length >= 4, `${mode} ${name}`); assert.equal(nameOf(mode, off), name); } assert.equal(nameOf(mode, ['what-yok']), null); } assert.equal(Object.keys(DECKS).length, 3); });
test('yazarken yalnızca açık kartlar çıkar, her modda en dar desteyle de el dolar', () => {
  for (const mode of Object.keys(MODES).filter(hasDeck)) { const { room, a } = make(); room.setUp({ t: 'mode', mode }); for (const card of cardsOf(mode)) room.handle(a, { t: 'deste', card, on: false }); const off = room.decks[mode];
    for (const kind of ['who', 'what']) { const open = Object.keys(MODES[mode][kind]).filter((k) => !off.includes(`${kind}-${k}`)); assert.equal(open.length, LEAST, `${mode} ${kind}`); assert.ok(!spare(mode, off, `${kind}-${open[0]}`)); }
    for (let i = 0; i < 20; i++) { const d = room.deal(a.id); assert.equal(new Set(d.who).size, 3); assert.equal(new Set(d.what).size, 3); assert.ok([...d.who.map((k) => `who-${k}`), ...d.what.map((k) => `what-${k}`)].every((c) => !off.includes(c) && !c.includes('undefined'))); } } });
test('desteyi yalnızca oda sahibi, maç başlamadan değiştirir; yasa kapalıyken görünmez, mod değişince kendi destesi durur', () => {
  const { room, a, b } = make(); room.handle(b, { t: 'deste', set: 'kaos' }); assert.deepEqual(room.state(a).deck, []); room.handle(a, { t: 'deste', set: 'kaos' }); assert.equal(nameOf('klasik', room.state(b).deck), 'kaos'); room.handle(a, { t: 'deste', card: '__proto__', on: false }); room.handle(a, { t: 'deste', set: 'toString' }); assert.equal(nameOf('klasik', room.state(b).deck), 'kaos');
  room.handle(a, { t: 'mode', mode: 'golf' }); assert.deepEqual(room.state(a).deck, []); room.handle(a, { t: 'mode', mode: 'klasik' }); assert.equal(nameOf('klasik', room.state(a).deck), 'kaos'); room.handle(a, { t: 'law', on: false }); assert.equal(room.state(a).deck, null); room.handle(a, { t: 'law', on: true });
  room.handle(a, { t: 'start' }); room.handle(a, { t: 'deste', set: 'hepsi' }); assert.equal(room.decks.klasik.length > 0, true); assert.equal(room.state(a).deck, null); });
