// Kart resimleri: her kartın bir sahnesi var, çizimlerde bozuk sayı yok.
import test from 'node:test';
import assert from 'node:assert/strict';
import { SCENES } from '../public/art/cards.js';
import { GOODS, POSTERS, RINGS } from '../public/art/lobby.js';
import { MODES } from '../public/modes.js';
import { GEAR, GUNS } from '../public/pvp.js';
import { SHAPES } from '../public/shapes.js';

const sound = (name, text) => {
  assert.ok(!/NaN|undefined|null|\[object/.test(text), `${name}: bozuk değer`);
  assert.equal((text.match(/<g[ >]/g) ?? []).length, (text.match(/<\/g>/g) ?? []).length, `${name}: kapanmamış grup`);
};

test('her yasa kartının resmi var', () => {
  for (const [mode, { who, what }] of Object.entries(MODES)) {
    assert.deepEqual(Object.keys(SCENES[mode]).sort(), [...Object.keys(who), ...Object.keys(what)].sort(), mode);
    for (const [id, text] of Object.entries(SCENES[mode])) sound(`${mode}/${id}`, text);
  }
});

test('her modun afişi, her silahın ve arenanın çizimi var', () => {
  assert.deepEqual(Object.keys(POSTERS), Object.keys(MODES));
  assert.deepEqual(Object.keys(GOODS).sort(), [...Object.keys(GUNS), ...Object.keys(GEAR)].sort());
  assert.deepEqual(Object.keys(RINGS), Object.keys(SHAPES));
  for (const [id, text] of Object.entries({ ...POSTERS, ...GOODS })) sound(id, text);
});
