import test from 'node:test';
import assert from 'node:assert/strict';

// Her çağrıyı kabul eden sahte tuval; sayı bekleyen çizimlere geçersiz sayı giderse hata verir
const contexts = [];
function fakeCanvas() {
  const ctx = new Proxy({ calls: 0 }, {
    get: (o, k) => (k in o ? o[k] : (...a) => {
      o.calls++;
      for (const v of a) if (typeof v === 'number') assert.ok(Number.isFinite(v), `${String(k)}(${a})`);
      return k === 'measureText' ? { width: 10 } : k === 'getTransform' ? { a: 1, b: 0 } : { addColorStop() {} };
    }),
    set: (o, k, v) => { o[k] = v; return true; },
  });
  contexts.push(ctx);
  return { width: 0, height: 0, getContext: () => ctx, addEventListener() {} };
}
Object.assign(globalThis, {
  document: { createElement: fakeCanvas }, addEventListener() {}, innerWidth: 1280, innerHeight: 760, devicePixelRatio: 1,
  ResizeObserver: class { observe() {} }, matchMedia: () => ({ matches: false }),
});
const { BattleView } = await import('../public/battle-render.js');
const { Renderer } = await import('../public/render.js');
const { MAPS } = await import('../public/maps.js');
const { SHAPES } = await import('../public/shapes.js');

for (const [name, View, count] of [['SUMO', Renderer, Object.keys(SHAPES).length * 2], ['PvP', BattleView, Object.keys(MAPS).length * 3]]) test(`${name}: lobideki prova hatasız biter, asıl görünümü değiştirmez`, () => {
  const stage = { getBoundingClientRect: () => ({ left: 280, top: 0, width: 700, height: 760 }) };
  const view = new View(fakeCanvas(), stage, { onEvent() { assert.fail('provada olay olmamalı'); } });
  const state = () => JSON.stringify(Object.entries(view).filter(([k, v]) => !['scenes', 'nextScene', 'crowd', 'ctx', 'inkCtx', 'maskCtx', 'canvas', 'ink', 'mask', 'stage'].includes(k) && typeof v !== 'function').map(([k, v]) => [k, v instanceof Map ? [...v] : v]));
  const before = state(), used = view.ctx.calls;
  view.rehearse(1000);
  const steps = view.scenes.length + 1;
  assert.equal(steps, count);
  view.rehearse(1001); // aynı anda ikinci adım atılmaz
  assert.equal(view.scenes.length, steps - 1);
  for (let i = 1; i < steps + 3; i++) view.rehearse(1000 + i * 200);
  assert.equal(view.scenes.length, 0);
  assert.equal(view.ctx.calls, used + steps); // bitince artık iş yapmaz
  assert.equal(state(), before);
  assert.ok(contexts.reduce((n, c) => n + c.calls, 0) > 1000);
});
