import test from 'node:test';
import assert from 'node:assert/strict';
import { HOVER, soundOf } from '../public/hover.js';
import { makeTools } from '../public/instruments.js';
import { MODES } from '../public/modes.js';
import { GEAR, GUNS } from '../public/pvp.js';
import { SHOP } from '../public/ferman/war.js';

// Sayfadaki düğmenin yerine geçen en küçük şey
const button = (cls, key, { disabled = false, mode, inside = [] } = {}) => ({
  classList: { contains: (c) => cls.split(' ').includes(c) }, dataset: { key, mode }, disabled, closest: (q) => (inside.includes(q) ? {} : null),
});

test('her silahın, eşyanın, askerin ve modun üzerine gelme sesi var', () => {
  const wares = [...Object.keys(GUNS).filter((id) => id !== 'pistol'), ...Object.keys(GEAR)];
  const all = [
    ...wares.map((id) => [button('ware', `al-${id}`), 'pvp']), ...SHOP.map((id) => [button('troop', `asker-${id}`), 'ferman']),
    ...Object.keys(MODES).flatMap((id) => [[button('play', `mod-${id}`, { mode: id }), id], [button('act', 'cik'), id]]),
    [button('', undefined), ''], [button('card who', 'who-idle'), 'klasik'], [button('chart-pick', 'harita-null'), 'pvp'], [button('seat mine', 'renk'), 'klasik'],
    ...Array.from({ length: 12 }, (_, i) => [button('', `renk-${i}`, { inside: ['#paint'] }), 'klasik']),
  ];
  for (const [el, mode] of all) {
    const [name, vol = 1, rate = 1] = soundOf(el, { mode, phase: 'lobby' });
    assert.ok(HOVER[name], `${el.dataset.key}: ${name} yok`);
    assert.ok(vol > 0 && vol < 2 && rate > 0.5 && rate < 4, `${name} ${vol} ${rate}`);
  }
  assert.equal(new Set(wares.map((id) => soundOf(button('ware', `al-${id}`), { mode: 'pvp', phase: 'buy' })[0])).size, wares.length, 'her eşya ayrı duyulur');
});

test('basılamayan düğme susar, parası yetmeyen silah kısık duyulur, çatışmada panolar ses vermez', () => {
  assert.equal(soundOf(button('act', 'bot-', { disabled: true }), { mode: 'klasik', phase: 'lobby' }), null);
  assert.ok(soundOf(button('ware', 'al-smg', { disabled: true }), { mode: 'pvp', phase: 'buy' })[1] < 1);
  const law = button('', 'yasa-3', { inside: ['#hud'] });
  assert.equal(soundOf(law, { mode: 'pvp', phase: 'playing' }), null);
  assert.ok(soundOf(law, { mode: 'klasik', phase: 'playing' }));
});

test('sesler kısa, geçerli ve hesaplaması anlık', () => {
  for (const [name, [seconds, fill, kinds]] of Object.entries(HOVER)) {
    const tools = makeTools(48000);
    for (let k = 0; k < kinds; k++) {
      const d = new Float32Array(Math.floor(seconds * 48000));
      fill(d, tools);
      const top = d.reduce((a, v) => Math.max(a, Math.abs(v)), 0), tail = d.slice(-480).reduce((a, v) => Math.max(a, Math.abs(v)), 0);
      assert.ok(d.every(Number.isFinite) && top > 0.1, name);
      assert.ok(tail < top * 0.05, `${name} birden kesiliyor: ${(tail / top).toFixed(3)}`);
      assert.ok(seconds <= 0.5, `${name} uzun`);
    }
  }
});
