// HASIMLAR'da botların kafası. Nişan ve çatışma PvP botundan gelir; burada yalnızca kime ateş edecekleri ve nereye gidecekleri vardır.
// İnsanlarla aynı şeyi bilirler: kendi hedefleri, kendi gördükleri, ihbar ve enselerindeki göz. Kimin avcı olduğunu bilmezler.
import { freeSpot, think } from '../../server/battle-bots.js';
import { angleOf } from '../../public/pvp.js';

const { hypot, atan2, abs, PI } = Math;
const turn = (a) => { const t = (a + PI) % (PI * 2); return (t < 0 ? t + PI * 2 : t) - PI; };
const off = (p, q) => hypot(q.x - p.x, q.y - p.y);
const faces = (q, p) => abs(turn(atan2(p.y - q.y, p.x - q.x) - angleOf(q.aim))) < 0.35;

export function plan(b, p) {
  const { t, rng } = b, m = p.mind, seen = b.seen[p.team], prey = b.byId.get(p.prey), spotted = seen.has(prey);
  m.calm ??= rng(); // mizacı: 0 önüne gelene sıkar, 1 hedefini bekler
  if (p.lastHit && t - p.lastHit.t < 0.1 && p.lastHit.by !== p.prey) m.foe = { id: p.lastHit.by, until: t + 2.5 }; // vuranla hesaplaşır
  if (!(m.foe?.until > t)) {
    m.foe = null;
    const near = [...seen].filter((q) => q !== prey && !q.decoy && !(q.fresh > t)).sort((x, y) => off(p, x) - off(p, y));
    const shady = p.eyeUntil > t && !spotted && near.find((q) => faces(q, p)); // ensesi karıncalanınca kendisine dönük olandan kuşkulanır
    if (shady && rng() < 0.02) m.foe = { id: shady.id, until: t + 3 };
    else if (near[0] && !spotted && off(p, near[0]) < 460 && rng() < (1 - m.calm) * 0.0035) m.foe = { id: near[0].id, until: t + 3 };
  }
  // Sabırlı olan, hedefini görünce hemen ateş etmez; biraz sokulur
  if (!spotted) m.met = null; else m.met ??= t + (m.calm > 0.45 && off(p, prey) > 260 && !faces(prey, p) ? 0.6 + rng() * 1.4 : 0);
  const strike = spotted && t >= m.met && !(prey.fresh > t);

  const goal = where(b, p, m, prey, spotted);
  m.goal = { x: goal.x, y: goal.y }; m.goalUntil = t + 1; m.waitUntil = 0;
  b.seen[p.team] = new Set([...seen].filter((q) => (q === prey && strike) || (q.id === m.foe?.id && !(strike && off(p, prey) < off(p, q) * 1.4))));
  const cmd = think(b, p);
  b.seen[p.team] = seen;
  return cmd;
}

// Hedefin göründüğü yer, sonra ihbar, sonra yakındaki silah sesi; hiçbiri yoksa dolaşır
function where(b, p, m, prey, spotted) {
  const { t, rng, map } = b, last = b.rumors[p.team].get(p.prey), sound = b.rumors[p.team].get('ses');
  const far = (q) => q && off(p, q) > 60;
  if (spotted && far(prey)) return prey;
  if (last && t - last.at < 5 && far(last)) return last;
  if (p.tip && t - p.tip.at < 9 && m.tipped !== p.tip) { if (far(p.tip)) return p.tip; m.tipped = p.tip; }
  if (!m.roam || t > m.roamUntil || !far(m.roam)) {
    m.roam = sound && t - sound.at < 4 && rng() < 0.4 * (1 - m.calm * 0.6) && far(sound) ? inside(b, sound) : freeSpot(map, rng);
    for (let i = 0; i < 8 && !far(m.roam); i++) m.roam = freeSpot(map, rng);
    m.roamUntil = t + 5 + rng() * 3;
  }
  return m.roam;
}
// Sesin kabaca yeri duvarın içine denk gelebilir: en yakın açık hücre
const inside = (b, at) => b.sites.reduce((best, s) => (off(at, s) < off(at, best) ? s : best));
