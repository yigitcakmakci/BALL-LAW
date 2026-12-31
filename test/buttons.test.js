import test from 'node:test';
import assert from 'node:assert/strict';
import { pressOf, soundOf } from '../public/buttons.js';
import { CUES } from '../public/cues.js';
import { makeTools } from '../public/instruments.js';
import { MODES, skin } from '../public/modes.js';
import { GEAR, GUNS } from '../public/pvp.js';
import { KINDS, gamesOf } from '../public/modes.js';
import { SHOP } from '../public/ferman/war.js';

// Sayfadaki düğmenin yerine geçen en küçük şey
const button = (cls, key, { disabled = false, on = false, mode, inside = [] } = {}) => ({
  getAttribute: (k) => (k === 'aria-pressed' ? String(on) : null),
  classList: { contains: (c) => cls.split(' ').includes(c) }, dataset: { key, mode }, disabled, closest: (q) => (inside.includes(q) ? {} : null),
});

test('her silahın, eşyanın, askerin ve modun üzerine gelme sesi var', () => {
  const wares = [...Object.keys(GUNS).filter((id) => id !== 'pistol'), ...Object.keys(GEAR)];
  const all = [
    ...wares.map((id) => [button('ware', `al-${id}`), 'pvp']), ...SHOP.map((id) => [button('troop', `asker-${id}`), 'ferman']),
    ...Object.keys(MODES).flatMap((id) => [[button('play', `mod-${id}`, { mode: id }), skin(id)], [button('act', 'cik'), skin(id)]]),
    [button('kind', 'tur-hepsi'), 'klasik'],
    ...Object.keys(KINDS).map((k) => [button('kind', `tur-${gamesOf(k)[0]}`), 'klasik']),
    [button('', undefined), ''], [button('card who', 'who-idle'), 'klasik'], [button('chart-pick', 'harita-null'), 'pvp'], [button('seat mine', 'renk'), 'klasik'],
    ...Array.from({ length: 12 }, (_, i) => [button('', `renk-${i}`, { inside: ['#paint'] }), 'klasik']),
  ];
  for (const [el, mode] of all) {
    const [name, vol = 1, rate = 1] = soundOf(el, { mode, phase: 'lobby' });
    assert.ok(CUES[name], `${el.dataset.key}: ${name} yok`);
    assert.ok(vol > 0 && vol < 2 && rate > 0.5 && rate < 4, `${name} ${vol} ${rate}`);
  }
  assert.equal(new Set(wares.map((id) => soundOf(button('ware', `al-${id}`), { mode: 'pvp', phase: 'buy' })[0])).size, wares.length, 'her eşya ayrı duyulur');
});

test('her oyun lobide bir türün altındadır, boş tür yoktur', () => {
  assert.deepEqual(Object.keys(KINDS).flatMap(gamesOf).sort(), Object.keys(MODES).sort());
  for (const k of Object.keys(KINDS)) assert.ok(gamesOf(k).length, k);
});

test('basılamayan düğme susar, parası yetmeyen silah kısık duyulur, çatışmada panolar ses vermez', () => {
  assert.equal(soundOf(button('act', 'bot-', { disabled: true }), { mode: 'klasik', phase: 'lobby' }), null);
  assert.ok(soundOf(button('ware', 'al-smg', { disabled: true }), { mode: 'pvp', phase: 'buy' })[1] < 1);
  const law = button('', 'yasa-3', { inside: ['#hud'] });
  assert.equal(soundOf(law, { mode: 'pvp', phase: 'playing' }), null);
  assert.ok(soundOf(law, { mode: 'klasik', phase: 'playing' }));
});

test('basınca düğmenin işine göre ses gelir', () => {
  const press = (el, mode = 'pvp') => pressOf(el, { mode, phase: 'buy' }).map(([, name]) => name);
  assert.deepEqual(press(button('ware', 'al-smg')), ['buy', 'over-smg']);
  assert.deepEqual(press(button('ware', 'al-smg', { on: true })), ['sell']);
  assert.deepEqual(press(button('ware', 'sec-smg')), ['over-smg'], "EMANET'te silah bedava");
  assert.deepEqual(press(button('ware', 'al-smg', { disabled: true })), ['denied']);
  assert.deepEqual(press(button('ware', 'al-armor', { disabled: true, on: true })), [], 'zaten sende olan eşya');
  assert.deepEqual(press(button('primary', 'hazir')), ['ready']);
  assert.deepEqual(press(button('primary', 'hazir', { on: true })), ['press-pvp'], 'vazgeçmek onay değildir');
  assert.deepEqual(press(button('go', undefined, { inside: ['#war'] }), 'ferman'), ['ready']);
  assert.deepEqual(press(button('go', undefined, { inside: ['#war', '#squad'] }), 'ferman'), ['offer']);
  assert.deepEqual(press(button('ballot', 'oy-true')), ['vote']);
  assert.deepEqual(press(button('primary', 'enact')), [], 'sesi damga verir');
  assert.deepEqual(press(button('act', 'cik'), ''), ['press-klasik']);
  for (const name of ['buy', 'sell', 'denied', 'ready', 'offer', 'vote', 'pick', ...Object.keys(MODES).map((m) => `press-${skin(m)}`)]) assert.ok(CUES[name], name);
});

test('sesler kısa, geçerli ve hesaplaması anlık', () => {
  for (const [name, [seconds, fill, kinds]] of Object.entries(CUES)) {
    const tools = makeTools(48000);
    for (let k = 0; k < kinds; k++) {
      const d = new Float32Array(Math.floor(seconds * 48000));
      fill(d, tools);
      const top = d.reduce((a, v) => Math.max(a, Math.abs(v)), 0), tail = d.slice(-480).reduce((a, v) => Math.max(a, Math.abs(v)), 0);
      assert.ok(d.every(Number.isFinite) && top > 0.1, name);
      assert.ok(tail < top * 0.05, `${name} birden kesiliyor: ${(tail / top).toFixed(3)}`);
      if (/^(over|tile|press)-/.test(name)) assert.ok(seconds <= 0.5, `${name} uzun`);
    }
  }
});
