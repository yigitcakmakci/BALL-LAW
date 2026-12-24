// PvP botları. İnsanlarla aynı girdiyi üretirler: yön, nişan ve tuşlar. Yalnızca takımlarının gördüğünü bilirler.
import { CELL, cellCenter, cellOf, clear, isWall } from '../public/maps.js';
import { B_DASH, B_FIRE, B_FLASH, B_FRAG, B_RELOAD, B_SMOKE, GUNS, LAW_BOMB_R, angleOf, aimOf, radiusOf, ticks } from '../public/pvp.js';

const { hypot, cos, sin, atan2, PI } = Math;
const turn = (a) => { const t = (a + PI) % (PI * 2); return (t < 0 ? t + PI * 2 : t) - PI; };
const RANGE = { pistol: 330, smg: 260, shotgun: 150, rifle: 480, sniper: 640 };

// --- yol bulma: hedef hücreden her yere uzaklık, harita başına bir kez hesaplanıp saklanır ---

const fields = new WeakMap();
const NEAR = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
const open = (map, c, r, dc, dr) => !isWall(map, c + dc, r + dr) && (!dc || !dr || (!isWall(map, c + dc, r) && !isWall(map, c, r + dr)));

function field(map, c, r) {
  if (!fields.has(map)) fields.set(map, new Map());
  const known = fields.get(map), key = r * map.cols + c;
  if (known.has(key)) return known.get(key);
  const dist = new Float32Array(map.cols * map.rows).fill(Infinity), queue = [[c, r]];
  dist[key] = 0;
  while (queue.length) {
    const [a, b] = queue.shift(), d = dist[b * map.cols + a];
    for (const [dc, dr] of NEAR) {
      const i = (b + dr) * map.cols + a + dc, n = d + (dc && dr ? 1.42 : 1);
      if (open(map, a, b, dc, dr) && n < dist[i] - 1e-3) { dist[i] = n; queue.push([a + dc, b + dr]); }
    }
  }
  known.set(key, dist);
  return dist;
}

// Hedefe giden yolda, gövdesiyle düz gidebileceği en uzak nokta
export function wayTo(map, p, goal, r) {
  if (roomy(map, p, goal, r)) return goal;
  const [gc, gr] = cellOf(map, goal.x, goal.y);
  let [c, q] = cellOf(map, p.x, p.y), best = null;
  if (isWall(map, gc, gr)) return p;
  const dist = field(map, gc, gr);
  for (let i = 0; i < 8; i++) {
    let next = null, low = dist[q * map.cols + c];
    for (const [dc, dr] of NEAR) {
      const d = dist[(q + dr) * map.cols + c + dc];
      if (d < low && open(map, c, q, dc, dr)) { low = d; next = [c + dc, q + dr]; }
    }
    if (!next) break;
    [c, q] = next;
    const at = cellCenter(map, c, q);
    if (best && !roomy(map, p, at, r)) break;
    best = at;
  }
  return best ?? goal;
}

function roomy(map, a, b, r) {
  const d = hypot(b.x - a.x, b.y - a.y) || 1, ox = (-(b.y - a.y) / d) * r, oy = ((b.x - a.x) / d) * r;
  return clear(map, a.x + ox, a.y + oy, b.x + ox, b.y + oy) && clear(map, a.x - ox, a.y - oy, b.x - ox, b.y - oy);
}

export function freeSpot(map, rng, zone = Infinity) {
  for (let i = 0; i < 60; i++) {
    const c = Math.floor(rng() * map.cols), r = Math.floor(rng() * map.rows);
    const at = cellCenter(map, c, r);
    if (!isWall(map, c, r) && hypot(at.x, at.y) < zone) return at;
  }
  const mid = [[0, 0], ...NEAR, [2, 0], [-2, 0], [0, 2], [0, -2], [3, 0], [-3, 0]].map(([a, b]) => [a + (map.cols >> 1), b + (map.rows >> 1)]).find(([c, r]) => !isWall(map, c, r));
  return cellCenter(map, ...mid);
}

// --- karar -------------------------------------------------------------------------

export function think(battle, p) {
  const { map, rng, t } = battle, m = p.mind;
  m.skill ??= 0.35 + rng() * 0.5;
  const cmd = { n: battle.tick, x: 0, y: 0, aim: p.aim, bits: 0, seen: null };
  if (battle.over) { const a = t * 5 + p.id; return { ...cmd, x: cos(a), y: sin(a), aim: aimOf(a) }; }

  const blind = p.flash > 25;
  const target = blind ? null : pick(battle, p, m);
  if (target !== m.target) {
    m.target = target;
    m.ready = t + 0.25 + rng() * 0.3 + (1 - m.skill) * 0.4; // tepki süresi
    m.miss = (rng() - 0.5) * 0.6 * (1.4 - m.skill);
  }
  const gunId = p.guns[p.slot], gun = GUNS[gunId], ammo = p.ammo[p.slot];
  let look = angleOf(p.aim), goal = null, strafe = 0;

  if (target) {
    const dx = target.x - p.x, dy = target.y - p.y, d = hypot(dx, dy), lead = (d / gun.speed) * m.skill;
    m.miss = m.miss * 0.97 + (rng() - 0.5) * 0.24 * (1.3 - m.skill); // eli titrer, yavaşça düzeltir
    look = atan2(dy + target.vy * lead, dx + target.vx * lead) + m.miss;
    const off = Math.abs(turn(angleOf(p.aim) - look));
    m.burst ??= 0;
    if (t > m.ready && off < 0.12 + 14 / d && d < gun.range * 0.95 && battle.sight(p.x, p.y, target.x, target.y)) {
      if (m.burst > 0 || t > (m.restAt ?? 0)) {
        if (m.burst <= 0) m.burst = ticks(0.35 + rng() * 0.5);
        cmd.bits |= B_FIRE;
        if (--m.burst <= 0) m.restAt = t + 0.12 + rng() * 0.3;
      }
    }
    if (t > (m.strafeAt ?? 0)) { m.strafeAt = t + 0.3 + rng() * 0.7; m.side = rng() < 0.15 ? 0 : rng() < 0.5 ? -1 : 1; }
    strafe = m.side ?? 0;
    const want = RANGE[gunId];
    if (p.reload > 0 && p.reload > 25) goal = { x: p.x - dx, y: p.y - dy, away: true };
    else if (d > want * 1.15) goal = target;
    else if (d < want * 0.55) goal = { x: p.x - dx, y: p.y - dy, away: true };
    if (d < 130 && p.dashCd <= 0 && rng() < 0.05) { cmd.bits |= B_DASH; goal = target; strafe = 0; }
  } else {
    goal = hunt(battle, p, m);
    const far = goal && hypot(goal.x - p.x, goal.y - p.y);
    if (goal && far > 30) {
      const via = wayTo(map, p, goal, radiusOf(p));
      look = atan2(via.y - p.y, via.x - p.x) + sin(t * 1.7 + p.id) * 0.35;
    } else look += sin(t * 0.9 + p.id) * 0.03;
    if (ammo < gun.mag * 0.5 && p.reload <= 0) cmd.bits |= B_RELOAD;
    grenade(battle, p, m, cmd);
    if (blind) { look += (rng() - 0.5); if (rng() < 0.05) cmd.bits |= B_FIRE; }
  }

  // Yasadan ya da el bombasından kalan tehlikeden kaç
  for (const b of [...battle.bombs, ...battle.nades.filter((g) => g.kind === 0 && (g.team !== p.team || g.by === p.id))]) {
    if (hypot(b.x - p.x, b.y - p.y) < LAW_BOMB_R + 40 && clear(map, b.x, b.y, p.x, p.y)) goal = { x: 2 * p.x - b.x, y: 2 * p.y - b.y, away: true };
  }
  if (battle.t > 44 && hypot(p.x, p.y) > battle.zone * 0.8 - 60) { m.goal = null; goal = freeCenter(battle, m); }

  let x = 0, y = 0;
  if (goal) {
    const via = goal.away ? retreat(map, p, goal) : wayTo(map, p, goal, radiusOf(p));
    const d = hypot(via.x - p.x, via.y - p.y);
    if (d > 14) { x = (via.x - p.x) / d; y = (via.y - p.y) / d; }
  }
  if (strafe) { const a = look + (PI / 2) * strafe; x += cos(a) * 0.9; y += sin(a) * 0.9; }
  const l = hypot(x, y);
  // Köşeye takıldıysa kısa süre başka yöne sapar
  if (l > 0.1 && hypot(p.vx, p.vy) < 25) m.stuck = (m.stuck ?? 0) + 1; else m.stuck = 0;
  if (m.stuck > 20) { m.stuck = 0; m.dodge = { until: t + 0.35, a: rng() * PI * 2 }; m.goal = null; }
  if (m.dodge?.until > t) { x = cos(m.dodge.a); y = sin(m.dodge.a); } else if (l > 1) { x /= l; y /= l; }
  if (p.reverse <= 0) m.adaptAt = t + 0.5 + rng() * 0.5; // ters kontrole insan gibi geç uyum sağlar
  else if (t > m.adaptAt) { x = -x; y = -y; }

  const now = angleOf(p.aim), step = 0.1 + m.skill * 0.12;
  cmd.aim = aimOf(now + Math.max(-step, Math.min(step, turn(look - now))));
  cmd.x = x; cmd.y = y;
  return cmd;
}

function pick(battle, p, m) {
  let best = null, near = Infinity;
  for (const b of battle.seen[p.team]) {
    const d = hypot(b.x - p.x, b.y - p.y) * (b === m.target ? 0.75 : 1);
    if (b.hide > 0 && d > 170) continue;
    if (d < near && battle.sight(p.x, p.y, b.x, b.y)) { near = d; best = b; }
  }
  return best;
}

// Görünürde kimse yoksa son bilinen yere, o da yoksa haritada dolaşmaya gider
function hunt(battle, p, m) {
  const { t, rng, map } = battle;
  if (m.goal && t < m.goalUntil && hypot(m.goal.x - p.x, m.goal.y - p.y) > 50) return m.goal;
  if (m.goal) { m.goal = null; m.waitUntil = t + rng() * 2.2; } // varınca biraz etrafı kollar
  if (t < (m.waitUntil ?? 0) && t < 30) return null;
  const fresh = [...battle.rumors[p.team].entries()].filter(([id, r]) => t - r.at < 6 && battle.byId.get(id)?.alive !== false)
    .map(([, r]) => r).sort((a, b) => hypot(a.x - p.x, a.y - p.y) - hypot(b.x - p.x, b.y - p.y));
  let goal = fresh.length && rng() < 0.75 ? fresh[0] : null;
  if (!goal) {
    const foes = map.spawns[1 - p.team];
    goal = t > 25 || rng() < 0.25 ? foes[Math.floor(rng() * foes.length)] : freeSpot(map, rng, battle.zone);
  }
  const [c, r] = cellOf(map, goal.x, goal.y);
  m.goal = isWall(map, c, r) ? freeSpot(map, rng, battle.zone) : { x: goal.x, y: goal.y };
  m.goalUntil = t + 4 + rng() * 4;
  return m.goal;
}

const freeCenter = (battle, m) => (m.mid ??= freeSpot(battle.map, battle.rng, 170));

// Geri çekilirken duvara dayanırsa açık olan yana kayar
function retreat(map, p, goal) {
  const a = atan2(goal.y - p.y, goal.x - p.x);
  for (const off of [0, 0.7, -0.7, 1.4, -1.4]) {
    const at = { x: p.x + cos(a + off) * CELL, y: p.y + sin(a + off) * CELL };
    if (roomy(map, p, at, radiusOf(p))) return at;
  }
  return p;
}

function grenade(battle, p, m, cmd) {
  const { t, rng } = battle;
  if (!p.nades || t < (m.nadeAt ?? 3)) return;
  m.nadeAt = t + 0.5;
  const spot = [...battle.rumors[p.team].values()].find((r) => t - r.at < 2.5 && t - r.at > 0.3 && hypot(r.x - p.x, r.y - p.y) > 280 && hypot(r.x - p.x, r.y - p.y) < 700);
  if (!spot || rng() > 0.4) return;
  const kinds = [B_FRAG, B_SMOKE, B_FLASH].filter((_, i) => p.nades & (1 << i));
  const via = wayTo(battle.map, p, spot, 10);
  cmd.bits |= kinds[Math.floor(rng() * kinds.length)];
  cmd.far = Math.min(740, hypot(via.x - p.x, via.y - p.y) + 60);
  p.aim = aimOf(atan2(via.y - p.y, via.x - p.x));
  cmd.aim = p.aim;
}

// Sahte kopya: duvara gelince yön değiştirerek yürür
export function wander(battle, d) {
  const at = { x: d.x + cos(d.heading) * 70, y: d.y + sin(d.heading) * 70 };
  if (!clear(battle.map, d.x, d.y, at.x, at.y) || battle.rng() < 0.008) d.heading += (battle.rng() - 0.5) * 3;
  return { x: cos(d.heading), y: sin(d.heading), aim: aimOf(d.heading), bits: 0 };
}
