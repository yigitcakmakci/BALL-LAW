// Üç görsel tarzı aynı savaş üstünde gösteren karşılaştırma sayfası. İki tarafı da bilgisayar oynar.
import { HOLD_WIN, LIMIT, TICK, War, dice } from '../../public/ferman/war.js';
import { PLANS, Rival, rivalArmy } from '../../public/ferman/rival.js';
import { Miniature } from '../../public/ferman/look-miniature.js';
import { MAPS } from '../../public/ferman/land.js';
import { Diorama } from './look-diorama.js';
import { Table } from '../../public/ferman/look-table.js';
const { min, max, floor, ceil } = Math, $ = (id) => document.getElementById(id), field = $('field');

const KINDS = { minyatur: Miniature, maket: Diorama, masa: Table }, made = {}, scars = [];
const land = MAPS[new URLSearchParams(location.search).get('harita')] ?? MAPS.ada;
const BATTLES = land.id === 'ada' ? [['Köprü baskını', 'Topçu tepesi', 4], ['Topçu tepesi', 'Geniş kanat', 12], ['Mühendis işi', 'Mızrak seli', 7], ['Geniş kanat', 'Köprü baskını', 21]] : [['İki tepe', 'Topçu gediği', 4], ['Güney dolaması', 'Orta kapı', 9], ['Gece baskını', 'İki tepe', 7]];
let name = 'minyatur', look = null, war, minds, round = 0, acc = 0, paused = false, rest = 0;

const step = () => { for (const q of [war.men, war.couriers]) for (const m of q) { m.px = m.x; m.py = m.y; } war.step(TICK); minds.forEach((m) => m.think()); };
function begin(skip = 7) { // yürüyüşün boş kısmını atlar
  const [a, b, seed] = BATTLES[round++ % BATTLES.length], rng = dice(seed), plan = (n) => PLANS[land.id].find((p) => p.name === n);
  war = new War({ armies: [rivalArmy(rng, 0, { land, plan: plan(a) }).army, rivalArmy(rng, 1, { land, plan: plan(b) }).army], seed, land });
  minds = [new Rival(war, 0, rng), new Rival(war, 1, rng)]; rest = 0;
  look?.clear(); scars.length = 0;
  while (war.t < skip) step();
  war.events.length = 0;
}
function wear(next) {
  name = next; document.body.dataset.look = next;
  look = made[next] ??= Object.assign(new KINDS[next](field), { scars, land });
  fit(); look.restain(); look.air = new Set(war.shots);
  for (const b of document.querySelectorAll('#pick [data-look]')) b.setAttribute('aria-pressed', String(b.dataset.look === next));
  history.replaceState(null, '', `#${next}`);
}
function fit() { if (!look) return; const small = innerWidth < 720 ? 0.8 : 1; look.resize(innerWidth, innerHeight, { l: 24, r: 24, t: 86 * small, b: 92 * small }); }

for (const b of document.querySelectorAll('#pick [data-look]')) b.onclick = () => wear(b.dataset.look);
$('hold').onclick = () => { paused = !paused; $('hold').textContent = paused ? 'Devam et' : 'Durdur'; };
addEventListener('keydown', (e) => { const next = Object.keys(KINDS)[+e.key - 1]; if (next) wear(next); });
addEventListener('resize', fit);

function score() {
  document.querySelectorAll('.bar').forEach((bar, s) => { bar.style.setProperty('--k', min(1, war.hold[s] / HOLD_WIN)); bar.lastChild.textContent = `${s ? 'Muhalefet' : 'İktidar'} ${floor(war.hold[s])}/${HOLD_WIN}`; });
  const left = max(0, ceil(LIMIT - war.t)); $('clock').textContent = `${floor(left / 60)}:${String(left % 60).padStart(2, '0')}`;
}
let last = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  const dt = paused ? 0 : min(0.1, (now - last) / 1000); last = now;
  if (!war.over) { acc = min(0.2, acc + dt); while (acc >= TICK && !war.over) { acc -= TICK; step(); } } else if ((rest += dt) > 3) begin();
  for (const e of war.events.splice(0)) look.note(e);
  score();
  look.draw({ war, now, dt, mix: war.over ? 1 : acc / TICK, reveal: !location.search.includes('gece') });
}
document.fonts.load('800 15px "Barlow Condensed"').finally(() => { begin(); wear(KINDS[location.hash.slice(1)] ? location.hash.slice(1) : name); requestAnimationFrame(frame); });
globalThis.tarz = { get war() { return war; }, get look() { return look; }, wear, step, begin }; // denemek ve ölçmek için
