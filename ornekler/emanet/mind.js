// EMANET'te botların kafası. Nişan ve çatışma oyunun PvP botundan (server/battle-bots.js) gelir; burada yalnızca
// çantaya göre nereye gidecekleri ve ne zaman atacakları karara bağlanır. İnsanlarla aynı şeyi bilirler, süreyi bilmezler.
import { think, wayTo } from '../../server/battle-bots.js';
import { CELL, cellCenter, clear, isWall, ray } from '../../public/maps.js';
import { B_DASH, B_FRAG, aimOf, angleOf, radiusOf } from '../../public/pvp.js';
import { HURL, REACH, SAFE } from './bag.js';

const { hypot, cos, sin, atan2, min, max, abs, PI } = Math;
const DEEP = 260; // çanta karşı yarıda bu kadar içerideyse başında beklenir

export function plan(b, p) {
  const { bag, t, rng, map } = b, m = p.mind, dir = p.team ? -1 : 1, deep = bag.x * dir, holder = bag.by ? b.byId.get(bag.by) : null; // deep artıysa çanta karşı yarıda
  let goal = null, pull = false; // pull: çatışırken de hedefe yürür
  if (holder === p) { goal = nest(b, p, m, dir); pull = true; }
  else if (!holder) {
    const rank = b.squad(p.team).map((q) => ({ q, d: walk(map, q, bag) })).sort((x, y) => x.d - y.d).findIndex((x) => x.q === p);
    if (rank === 0 || (rank === 1 && deep < DEEP)) { if (deep < DEEP || foeNear(b, p.team, bag, 260)) { goal = bag; pull = deep < 60 || hypot(bag.x - p.x, bag.y - p.y) < 260; } else goal = beside(b, p, m, bag, 150); }
    else goal = beside(b, p, m, bag, 260);
  } else if (holder.team !== p.team) { goal = holder; pull = hypot(holder.x - p.x, holder.y - p.y) > 280 || deep < 0; }
  else goal = beside(b, p, m, { x: holder.x + dir * 260, y: holder.y }, 170);

  if (goal) { m.goal = { x: goal.x, y: goal.y }; m.goalUntil = t + 1; }
  const cmd = think(b, p), fight = m.target;
  if (pull && fight && goal) {
    const via = wayTo(map, p, goal, radiusOf(p)), d = hypot(via.x - p.x, via.y - p.y), side = angleOf(p.aim) + (PI / 2) * (m.side ?? 0);
    if (d > 14) { let x = (via.x - p.x) / d + cos(side) * 0.45, y = (via.y - p.y) / d + sin(side) * 0.45; const l = max(1, hypot(x, y)); cmd.x = x / l; cmd.y = y / l; }
  }
  // Taşıyana atılıp çantayı düşürtür
  if (holder && holder.team !== p.team && p.dashCd <= 0) {
    const dx = holder.x - p.x, dy = holder.y - p.y, d = hypot(dx, dy);
    if (d < 150 && rng() < 0.07 && b.sight(p.x, p.y, holder.x, holder.y)) { cmd.bits |= B_DASH; cmd.x = dx / d; cmd.y = dy / d; }
  }
  if (holder === p) { cmd.bits &= ~HURL; toss(b, p, cmd, dir, deep, fight); }
  return cmd;
}

const walk = (map, p, at) => hypot(at.x - p.x, at.y - p.y) * (clear(map, p.x, p.y, at.x, at.y) ? 1 : 1.35);
const foeNear = (b, team, at, r) => b.squad(1 - team).some((q) => hypot(q.x - at.x, q.y - at.y) < r);

// Taşıyanın gideceği yer: karşı yarıda, yakın ve rakipten uzak bir köşe
function nest(b, p, m, dir) {
  const { map, t, rng } = b;
  if (m.nest && t < m.nestUntil) return m.nest;
  const foes = b.squad(1 - p.team); let best = null, low = Infinity;
  for (let i = 0; i < 40; i++) {
    const c = Math.floor(rng() * map.cols), r = Math.floor(rng() * map.rows); if (isWall(map, c, r)) continue;
    const at = cellCenter(map, c, r); if (at.x * dir < 300) continue;
    const cost = hypot(at.x - p.x, at.y - p.y) + foes.filter((q) => hypot(q.x - at.x, q.y - at.y) < 380).length * 260;
    if (cost < low) { low = cost; best = at; }
  }
  m.nest = best ?? { x: dir * 340, y: p.y }; m.nestUntil = t + 3.5;
  return m.nest;
}

// Bir noktanın çevresinde, orayı gören bir yer
function beside(b, p, m, at, r) {
  const { map, t, rng } = b;
  if (m.post && t < m.postUntil && hypot(m.post.at.x - at.x, m.post.at.y - at.y) < 140) return m.post;
  for (let i = 0; i < 12; i++) {
    const a = rng() * PI * 2, x = max(-map.w / 2 + CELL * 1.5, min(map.w / 2 - CELL * 1.5, at.x + cos(a) * r * (0.5 + rng() * 0.5))), y = max(-map.h / 2 + CELL * 1.5, min(map.h / 2 - CELL * 1.5, at.y + sin(a) * r * (0.5 + rng() * 0.5)));
    const c = Math.floor((x + map.w / 2) / CELL), q = Math.floor((y + map.h / 2) / CELL);
    if (isWall(map, c, q) || (i < 8 && !clear(map, x, y, at.x, at.y))) continue;
    m.post = { x, y, at: { x: at.x, y: at.y } }; m.postUntil = t + 2 + rng() * 2;
    return m.post;
  }
  return at;
}

// Atma kararı: öndeki arkadaşa pas, sıkışınca ya da süre kızışınca çizginin öbür yanına
function toss(b, p, cmd, dir, deep, fight) {
  if (p.tossAt > b.tick) return;
  const { map, rng, t } = b, go = (a, far) => { p.aim = cmd.aim = aimOf(a); cmd.far = far; cmd.bits |= B_FRAG; };
  const mate = b.squad(p.team).find((q) => q !== p && (q.x - p.x) * dir > 130 && hypot(q.x - p.x, q.y - p.y) < REACH - 30 && clear(map, p.x, p.y, q.x, q.y) && !foeNear(b, p.team, q, 200));
  if (mate && rng() < (deep < 0 ? 0.03 : 0.008)) return go(atan2(mate.y + mate.vy * 0.25 - p.y, mate.x + mate.vx * 0.25 - p.x), hypot(mate.x - p.x, mate.y - p.y) + 30);
  let far = 0, angle = 0, gain = -Infinity;
  for (const off of [0, 0.25, -0.25, 0.5, -0.5, 0.8, -0.8, 1.1, -1.1]) {
    const a = (dir > 0 ? 0 : PI) + off, d = min(REACH, ray(map, p.x, p.y, cos(a), sin(a), REACH + 40) - 30), x = (p.x + cos(a) * d) * dir;
    if (d > 90 && x > gain) { gain = x; far = d; angle = a; }
  }
  if (gain === -Infinity) return;
  const over = deep < 0 && gain > 50;
  const eager = b.fizz ? (deep < 40 ? 0.14 : 0) : over ? (fight || p.hp < 60 || t > SAFE ? 0.06 : 0.02) : deep >= 0 && p.hp < 35 && gain > deep + 200 ? 0.03 : deep < 0 && fight && gain > deep + 260 ? 0.02 : 0;
  if (rng() < eager) go(angle, far);
}
