import test from 'node:test';
import assert from 'node:assert/strict';

globalThis.matchMedia = () => ({ matches: false });
const { Crowd } = await import('../public/crowd.js');
const { SLOGANS, seatOf } = await import('../public/scenery.js');
const { SHAPES, margin } = await import('../public/shapes.js');

const seat = seatOf('disc', 500);
const run = (c, seconds, each = () => {}, left = undefined, fps = 60) => { for (let i = 0; i < seconds * fps; i++) { each(i); c.update(1 / fps, seat, [1, 2, 3], left); } };
const lift = (c, who = () => true) => { const l = c.fans.filter(who); return l.reduce((s, f) => s + f.up, 0) / l.length; };

test('seyirciler her arenada düşme sınırının dışında durur, arena küçülse de', () => {
  for (const shape of Object.keys(SHAPES)) {
    assert.ok(SLOGANS[shape].length);
    for (const R of [620, 500, 300, 90, 1]) {
      const at = seatOf(shape, R);
      for (const f of new Crowd(52, 26).fans) {
        const [x, y] = at(f);
        assert.ok(margin(shape, x, y, R) < -35, `${shape} R=${R}: ${Math.round(x)}, ${Math.round(y)}`);
      }
    }
  }
});

test('çarpışmalar sürdükçe tribün ısınır, durunca sakinleşir', () => {
  const c = new Crowd(52, 26);
  run(c, 1);
  const rest = lift(c), seen = [];
  for (let k = 0; k < 4; k++) { run(c, 3, (i) => { if (i % 18 === 0) c.hit(0, 0, 900, 1); }); seen.push(c.heat); }
  assert.ok(seen.every((h, i) => !i || h > seen[i - 1]), `ısı: ${seen.map((h) => h.toFixed(2))}`);
  assert.ok(seen[0] < 0.5 && seen.at(-1) > 0.6 && seen.at(-1) <= 1, `ısı: ${seen.map((h) => h.toFixed(2))}`);
  assert.ok(lift(c) > rest + 0.4, 'kollar kalktı');
  run(c, 6);
  assert.ok(c.heat < 0.45);
});

test('tepki çarpışmaya yakın olandan başlar', () => {
  const c = new Crowd(52, 26);
  run(c, 0.5);
  const near = (f) => f.x > 400, far = (f) => f.x < -400, rest = lift(c, far);
  c.hit(480, 0, 1500, null);
  run(c, 0.3);
  assert.ok(lift(c, near) > rest * 2, `yakın ${lift(c, near)}, önce ${rest}`);
  assert.ok(lift(c, far) < rest * 1.05, 'karşı tribün henüz duymadı');
  run(c, 0.5);
  assert.ok(lift(c, far) > rest * 1.15, `dalga karşıya vardı: ${lift(c, far)}`);
});

test('düşenin taraftarı üzülür, iteninki sevinir', () => {
  const c = new Crowd(52, 26);
  run(c, 1);
  c.fall(1, 520, 0, 2);
  run(c, 0.6);
  assert.ok(c.fans.filter((f) => f.fan === 1).every((f) => f.sad > 0));
  assert.ok(lift(c, (f) => f.fan === 2) > lift(c, (f) => f.fan === 1) + 0.4);
  run(c, 4, undefined, [2, 3]);
  assert.ok(c.fans.every((f) => f.sad <= 0), 'üzüntü geçer');
  assert.ok(c.fans.every((f) => f.fan === 2 || f.fan === 3), 'sahada kalan birini tutmaya başlar');
  c.clear();
  run(c, 0.1);
  assert.ok(c.fans.some((f) => f.fan === 1), 'yeni turda eski oyuncusuna döner');
});

test('düşme haberi durumdan sonra gelse de taraftarı üzülür', () => {
  const c = new Crowd(52, 26);
  run(c, 0.5);
  const fans = c.fans.filter((f) => f.fan === 1);
  run(c, 0.2, undefined, [2, 3]);
  c.fall(1, 520, 0, 2);
  run(c, 0.2, undefined, [2, 3]);
  assert.ok(fans.length > 10 && fans.every((f) => f.sad > 0 && f.fan === 1));
});

test('yavaş bilgisayarda sonraki tur arka sıra kalkar, hızlıda kalır', () => {
  const thin = (fps) => { const c = new Crowd(52, 26); run(c, 10, undefined, undefined, fps); assert.equal(c.thin, false); c.clear(); return c.thin; };
  assert.deepEqual([144, 60, 40].map(thin), [false, false, true]);
});

test('uzun süren kutlama kâğıtla ekranı doldurmaz, tezahürat üst üste binmez', () => {
  let cheers = 0;
  const c = new Crowd(52, 26, { onCheer: () => cheers++ });
  run(c, 10, (i) => { if (i % 60 === 0) c.party(); c.hit(0, 0, 1700, 1); });
  assert.ok(c.scraps.length <= 150 && c.pulses.length <= 24);
  assert.ok(cheers <= 22, `${cheers} tezahürat`);
});
