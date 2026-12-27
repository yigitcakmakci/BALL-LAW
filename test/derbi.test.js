// Gece Derbisi: hakemin gözü, duman, VAR, kartlar, pas ve şut, kaleci, golden sonra yasa, botlu maçların sağlığı
import test from 'node:test';
import assert from 'node:assert/strict';
import { Match } from '../public/derbi/match.js';
import { BALL, DERBI_WHAT, DERBI_WHO, FX, FY, GOALS, LAWS, WAIT, lawText } from '../public/derbi/rules.js';
import { NEEDS, PIECES } from '../public/derbi/mars.js';

const crewOf = (n, bot = false) => Array.from({ length: n * 2 }, (_, i) => ({ id: i + 1, name: `T${i}`, color: i, bot, team: i % 2 }));
const calm = (x) => ({ x: 0, y: 0, a: 0, kick: false, dash: false, ...x });
const run = (m, sec) => { for (let i = 0; i < sec * 60; i++) m.step(); }, heard = (m, type) => m.events.filter((e) => e.type === type);
// Maç başlamış, herkes kenarda, hakem ortadan sağa bakıyor
function pitch(n = 2, rules = []) {
  const m = new Match({ crew: crewOf(n), rules, seed: 3 }); run(m, WAIT + 0.1); assert.equal(m.phase, 'play');
  m.players.forEach((p, i) => { p.x = -820 + i * 60; p.y = 480; p.vx = p.vy = 0; }); Object.assign(m.ball, { x: 0, y: -400, vx: 0, vy: 0 }); m.referee = () => {}; m.look = () => {}; Object.assign(m.ref, { x: -300, y: 0, a: 0 }); m.events = []; return m;
}
const give = (m, p, x, y, a = 0) => { Object.assign(p, { x, y, a, vx: 0, vy: 0, lock: 0 }); p.input = calm({ a }); Object.assign(m.ball, { x: x + Math.cos(a) * 40, y: y + Math.sin(a) * 40, z: 0, vx: 0, vy: 0, vz: 0, owner: p.id, last: p.id, by: p.side, away: 0, net: false }); };

test('her yasa kartının sözü ve açıklaması var, cümle büyük harfle başlar', () => {
  for (const set of [DERBI_WHO, DERBI_WHAT]) for (const [k, c] of Object.entries(set)) assert.ok(c.text && c.hint, k);
  for (const who of Object.keys(DERBI_WHO)) assert.match(lawText({ who, what: 'dev' }), /^[A-ZÇĞİÖŞÜ].* dev olur$/);
});

test('hakem yalnızca baktığı yeri görür; duman ve göz bağı görüşü keser', () => {
  const m = pitch(); assert.ok(m.sees(100, 0)); assert.ok(!m.sees(-700, 0), 'arkası'); assert.ok(m.sees(-350, 0), 'dibindekini duyar'); assert.ok(!m.sees(600, 0), 'çok uzak');
  m.smokes.push({ x: 0, y: 0, r: 160, left: 5, fly: 0, side: 0 }); assert.ok(!m.sees(200, 0), 'dumanın ardı'); assert.ok(m.sees(-60, -190), 'dumanın yanı'); m.smokes = []; m.ref.blind = 1; assert.ok(!m.sees(100, 0));
});

test('yasa hakem gördüyse işler, görmediyse VAR işletir', () => {
  const rules = [{ id: 7, who: 'kayan', what: 'ters' }], m = pitch(2, rules), [p, foe] = m.players;
  Object.assign(p, { x: 0, y: 0 }); m.input(p.id, calm({ dash: true })); m.step(); assert.ok(p.fx.ters > 0); assert.equal(heard(m, 'law').length, 1);
  Object.assign(foe, { x: -700, y: 0 }); m.input(foe.id, calm({ dash: true })); m.step(); assert.ok(!(foe.fx.ters > 0)); assert.equal(m.pending.rule, 7);
  assert.equal(m.claim(foe.team), null, 'kendi aleyhine istenmez'); assert.ok(m.claim(p.team)); assert.equal(m.review(foe.id), false); assert.equal(m.review(p.id), true); assert.equal(m.phase, 'video'); assert.equal(m.sides[p.team].video, 0);
  const x = foe.x; run(m, 1); assert.equal(foe.x, x, 'maç bekler'); run(m, 3); assert.equal(m.phase, 'play'); assert.ok(foe.fx.ters > 0); assert.equal(m.review(p.id), false, 'hak bir tane');
});

test('görülmeyen an dört saniye sonra unutulur', () => { const m = pitch(2, [{ id: 1, who: 'kayan', what: 'kart' }]), foe = m.players[1]; Object.assign(foe, { x: -700, y: 0 }); m.input(foe.id, calm({ dash: true })); run(m, 3.8); assert.ok(m.claim(0)); run(m, 0.4); assert.equal(m.claim(0), null); });

test('topsuz kayarak devirmek faul: görülürse sarı kart, ikincisi kırmızı', () => {
  const m = pitch(), [p, foe] = m.players;
  for (const [n, kind] of [[1, 'yellow'], [2, 'red']]) {
    Object.assign(foe, { x: 0, y: 0, down: 0, vx: 0, vy: 0 }); Object.assign(p, { x: -90, y: 0, rest: 0, frozen: 0, slide: 0, down: 0, slid: 0 }); m.input(p.id, calm()); m.step(); m.input(p.id, calm({ dash: true })); run(m, 0.3);
    const cards = heard(m, 'card'); assert.equal(cards.length, n); assert.equal(cards.at(-1).kind, kind); if (n === 1) { assert.ok(p.frozen > 0); run(m, 1.5); }
  }
  assert.ok(p.out > 0); assert.ok(p.y > FY, 'ceza köşesinde'); run(m, 7.1); assert.equal(p.out, 0); assert.ok(p.y < FY);
});

test('topa kayan faul yapmaz, topu söker', () => { const m = pitch(), [p, foe] = m.players; give(m, foe, 0, 0, Math.PI); Object.assign(p, { x: -140, y: 0, rest: 0 }); m.input(p.id, calm({ dash: true })); run(m, 0.35); assert.equal(heard(m, 'steal').length, 1); assert.equal(heard(m, 'foul').length, 0); });

test('oyuncu koştuğu yöne değil fareye doğru kayar, bot koştuğu yöne', () => {
  for (const bot of [false, true]) { const m = pitch(), p = m.players[0]; Object.assign(p, { x: 0, y: 0, vx: 0, vy: 0, rest: 0, bot }); p.was = calm(); p.input = calm({ x: 1, a: -Math.PI / 2, dash: true }); m.move(p); const to = Math.atan2(p.vy, p.vx); assert.ok(p.slide > 0); assert.ok(Math.abs(to - (bot ? 0 : -Math.PI / 2)) < 1e-6, `${bot}: ${to}`); }
});

test('hakemi deviren kırmızı görür', () => { const m = pitch(), p = m.players[0]; delete m.referee; Object.assign(p, { x: -380, y: 0, rest: 0 }); m.input(p.id, calm({ dash: true })); run(m, 0.3); assert.equal(heard(m, 'refdown').length, 1); assert.ok(m.ref.down > 0); run(m, 3.2); assert.equal(heard(m, 'card').at(-1).kind, 'red'); });

test('kısa dokunuş arkadaşa pas, basılı tutmak şuttur; fazla tutan tribüne yollar', () => {
  const m = pitch(), [p, , mate] = m.players; give(m, p, -300, 0); Object.assign(mate, { x: 60, y: 90 }); m.input(p.id, calm({ kick: true })); run(m, 0.06); m.input(p.id, calm()); run(m, 0.9);
  assert.equal(heard(m, 'kick')[0].pass, true); assert.equal(m.ball.owner, mate.id, 'pas yerini buldu');
  const shoot = (sec) => { m.events = []; m.phase = 'play'; give(m, p, 300, 0); m.input(p.id, calm({ kick: true })); run(m, sec); m.input(p.id, calm()); m.step(); return heard(m, 'kick')[0]; }; Object.assign(mate, { x: -800, y: -400 });
  const weak = shoot(0.3), full = shoot(0.7), wild = shoot(1.3); assert.ok(full.shot && full.v > weak.v + 200); assert.ok(wild.vz > full.vz + 400); run(m, 0.9); assert.equal(heard(m, 'out').length, 1);
});

test('kaleci ortaya gelen zayıf şutu tutar ve topu oyuna sokar', () => { const m = pitch(), p = m.players[0]; give(m, p, 420, 0); m.free(m.ball, p, 640, 0, 0.3); run(m, 1.1); assert.equal(m.sides[0].score, 0); assert.ok(m.ball.owner === -2 || heard(m, 'throwout').length); run(m, 1.2); assert.equal(heard(m, 'throwout').length, 1); assert.ok(m.ball.x < FX - 60); });

test('golden sonra golü yiyenlerden biri yasa yazar, yazana kadar maç durur', () => {
  const m = pitch(); Object.assign(m.keepers[1], { fx: { uyku: 9 }, y: -120 }); m.blame[1] = 4; Object.assign(m.ball, { x: 700, y: 60, vx: 900, vy: 0, last: 1, by: 0, owner: null }); run(m, 0.5); assert.deepEqual([m.phase, m.sides[0].score, m.scorer.id, m.scorer.own], ['goal', 1, 1, false]); run(m, 3.5); assert.equal(m.phase, 'law'); assert.equal(heard(m, 'law?')[0].id, 4);
  const t = m.t; run(m, 2); assert.equal(m.t, t); for (let i = 0; i < LAWS + 2; i++) m.resume({ id: 10 + i, who: 'sut', what: 'dev' }); assert.equal(m.rules.length, LAWS); assert.equal(m.phase, 'kickoff'); const first = m.mates(1)[0]; assert.ok(Math.hypot(first.x, first.y) < 60, 'golü yiyen başlar'); run(m, WAIT + 0.1); assert.equal(m.phase, 'play');
  assert.equal(m.sides[0].video, 1); m.sides[0].score = GOALS - 1; Object.assign(m.keepers[1], { y: -120 }); m.keepers[1].fx.uyku = 9; Object.assign(m.ball, { x: 700, y: 60, vx: 900, vy: 0, last: 1, by: 0, owner: null }); run(m, 4.2); assert.equal(m.phase, 'end'); assert.equal(m.over.side, 0);
});

test('meşale ancak tribün coşunca atılır, dumanı kaleciyi de kör eder', () => { const m = pitch(); assert.equal(m.flare(1, 700, 0), false); m.sides[0].fire = 1; assert.equal(m.flare(1, 700, 0), true); assert.equal(m.sides[0].fire, 0); run(m, 1.6); const k = m.keepers[1]; assert.ok(m.foggy(k.x, k.y, 300, 0)); run(m, 7); assert.equal(m.smokes.length, 0); });

test('gol gecikince kale büyür, golden sonra eski hâline döner', () => { const m = pitch(4), was = m.mouth(0); m.live = m.late + 45; assert.ok(m.mouth(0) > was + 80); m.resume(); assert.equal(m.mouth(0), was); });

test('altın golde yasalar iki kat sürer', () => { const m = pitch(2, [{ id: 1, who: 'kayan', what: 'dev' }]), p = m.players[0]; for (const s of m.sides) s.score = GOALS - 1; Object.assign(p, { x: 0, y: 0 }); m.input(p.id, calm({ dash: true })); m.step(); assert.ok(p.fx.dev > 11); });

for (const n of [1, 3, 4]) test(`${n}'e ${n} botlu maç: sayılar sağlam, kimse sahadan çıkmaz, aynı tohum aynı maç`, () => {
  const play = () => {
    const whos = Object.keys(DERBI_WHO), whats = Object.keys(DERBI_WHAT), m = new Match({ crew: crewOf(n, true), seed: 11 + n }); let k = 0;
    for (let i = 0; i < 60 * 200 && m.phase !== 'end'; i++) {
      m.step(); if (m.phase === 'law') m.resume({ id: ++k, who: whos[(k * 5) % whos.length], what: whats[(k * 3) % whats.length] });
      if (i % 20) continue; for (const q of [...m.players, ...m.keepers, m.ref, ...m.balls]) assert.ok(Number.isFinite(q.x + q.y + q.vx + q.vy) && Math.abs(q.x) < FX + 700 && Math.abs(q.y) < FY + 700, `${m.tick}. adım`); for (const p of m.players) if (p.out <= 0) assert.ok(Math.abs(p.x) <= FX && Math.abs(p.y) <= FY);
    }
    return [m.tick, ...m.sides.map((s) => s.score), m.ball.x, m.ball.y, m.events.length];
  };
  const a = play(); assert.ok(a[1] + a[2] > 0, 'gol oldu'); if (n !== 3) assert.deepEqual(play(), a);
});

test('marşın her ölçüsü sekiz sekizliktir ve müzik hiç ses açmadan yürür', () => {
  const none = () => {}, strip = () => ({ vol: 1, level: { gain: { setTargetAtTime: none } } }), sung = [], kit = { desk: () => ({ strip, level: none, pump: none }), hit: none, pluck: none, reed: (s, name, t, notes) => sung.push(notes.reduce((a, x) => a + x.d, 0)), saws: none, swell: none }, piece = PIECES.derbi(kit, null); piece.p.heat = 0.8; let t = 1;
  for (let i = 0; i < 64; i++) { sung.length = 0; const len = piece.step(t); assert.ok(sung.length, 'boru ya da tuba çalar'); for (const d of sung) assert.ok(Math.abs(d - len) < 0.02 || d < len, `${i}. ölçü`); const was = piece.beat(t + len / 2); assert.ok(Math.abs(was - (i * 4 + 2)) < 0.1); t += len; } assert.ok(NEEDS.derbi.hits.length);
});

test('bot VAR istediği anda çizgiyi geçen top ağda takılı kalmaz', () => {
  const m = new Match({ crew: [{ id: 1, team: 0, bot: false }, { id: 2, team: 1, bot: false }], rules: [], seed: 3, wait: 0 }); m.phase = 'play'; m.left = 0;
  const b = m.ball; Object.assign(b, { x: FX + BALL * 0.55, y: 0, z: 0, vx: 900, vy: 0, vz: 0, owner: null, last: 1 }); for (const k of m.keepers) k.y = 400;
  m.bots = [{ step() { if (m.phase !== 'play' || m.asked) return; m.asked = true; m.phase = 'video'; m.left = 0.1; m.tape = { e: { id: 1, kind: 'foul', on: 2 } }; m.punish = () => {}; } }];
  m.step(); assert.equal(m.phase, 'video'); assert.ok(!b.net, 'oyun o adımda durur');
  for (let i = 0; i < 60 && m.phase !== 'goal'; i++) m.step(); assert.equal(m.phase, 'goal'); assert.deepEqual(m.sides.map((s) => s.score), [1, 0]);
});

test('sahada iki top varken kaleci elindeki topu bırakır, öbürünü değil', () => {
  const m = new Match({ crew: [{ id: 1, team: 0, bot: false }, { id: 2, team: 1, bot: false }], rules: [], seed: 3, wait: 0 }); m.phase = 'play'; m.left = 0;
  const k = m.keepers[0], held = m.ball, other = m.fresh(-FX + 30, 300); other.life = 0.5; m.balls.push(other);
  Object.assign(held, { owner: k.id, x: k.x + 34, y: k.y, vx: 0, vy: 0 }); k.hold = 0.75;
  for (let i = 0; i < 60; i++) m.step();
  assert.equal(held.owner, null); assert.ok(held.x > k.x + 100, 'sahaya atıldı'); assert.equal(m.balls.length, 1);
});
