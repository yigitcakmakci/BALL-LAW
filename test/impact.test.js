// PvP'nin vuruş hissi: her silahın karşılığı var, titreme kısa sürer, mermi yalnızca duvarda kıvılcım çıkarır
import test from 'node:test';
import assert from 'node:assert/strict';
globalThis.matchMedia = () => ({ matches: false });
const { FEEL, Impact } = await import('../public/noir/impact.js');
const { SHOTS } = await import('../public/noir/shots.js');
const { makeTools } = await import('../public/instruments.js');
const { GUNS } = await import('../public/pvp.js');
const { loadMap, ray } = await import('../public/maps.js');
const ink = new Proxy({}, { get: () => () => {}, set: () => true });

test('her silahın ateşi ve sesi var; sesler temiz biter', () => {
  assert.deepEqual(Object.keys(FEEL).sort(), Object.keys(GUNS).sort());
  for (const gun of Object.keys(GUNS)) assert.ok(SHOTS[`gun-${gun}`], gun);
  const rate = 24000; for (const [name, [seconds, fill]] of Object.entries(SHOTS)) { const d = new Float32Array(Math.floor(seconds * rate)); fill(d, makeTools(rate)); assert.ok(d.every(Number.isFinite), name); const top = Math.max(...d.map(Math.abs)); assert.ok(top > 0.1, name); assert.ok(Math.max(...d.slice(-200).map(Math.abs)) < top * 0.06, `${name} ucu kesik`); }
});

test('en sert titreme bile üçte bir saniyede biter ve ekranı az oynatır', () => {
  const f = new Impact(); let far = 0, t = 0; f.shake(1); f.shake(1); while (f.still > 0) { f.step(1 / 60, ink); t += 1 / 60; far = Math.max(far, Math.hypot(f.sway.x, f.sway.y)); }
  assert.ok(t < 0.35, `${t} sn`); assert.ok(far > 4 && far < 25, `${far} px`); f.step(1 / 60, ink); assert.equal(Math.hypot(f.sway.x, f.sway.y), 0);
});

test('parçalar birikmez, kovan yere düşünce biter', () => {
  const f = new Impact(); for (let i = 0; i < 400; i++) { f.fire(1, 'smg', 0, 0, 0); f.wall(50, 0, 0); f.spray(0, 0, 1, '#fff', 90, ink); } assert.ok(f.bits.length <= 240);
  for (let i = 0; i < 120; i++) f.step(1 / 60, ink); assert.equal(f.bits.length, 0); assert.equal(f.guns.size + f.hurt.size, 0);
});

test('kaybolan mermi duvara girdiyse kıvılcım çıkar, gövdeye girdiyse çıkmaz', () => {
  const map = loadMap('adliye'), x = -460, d = x + ray(map, x, 340, 1, 0, 3000), q = { id: 5, x: d - 60, y: 340, a: 0 }, f = new Impact(); assert.ok(ray.side);
  assert.deepEqual(f.follow([q], map, []), []); const [end] = f.follow([], map, []); assert.ok(Math.abs(end.x - d) < 1); assert.deepEqual(f.follow([], map, []), [], 'bir kez');
  f.follow([q], map, []); assert.deepEqual(f.follow([], map, [{ x: d - 30, y: 344, r: 26 }]), []);
  f.follow([{ ...q, x: d - 380 }], map, []); assert.deepEqual(f.follow([], map, []), [], 'menzili biten');
});
