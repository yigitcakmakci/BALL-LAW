// Sunucudan gelen karelerden, çizilebilecek kuşatmayı kurar. Kareler saniyede 15 gelir; arası yumuşatılır (ferman/front.js).
import { Front } from '../ferman/front.js';
import { CX, CY, aim, opening, route } from './keep.js';
import { lampsOf } from './siege.js';
const { min, max, hypot, PI } = Math;

const JUMP = 90; // iki karede bundan uzağa giden ışınlanmıştır, arası çizilmez
const blend = (a, b, k) => a + (b - a) * k;
const veer = (a, b, k) => { const d = ((((b - a + PI) % (PI * 2)) + PI * 2) % (PI * 2)) - PI; return a + d * k; };

export class Mirror extends Front {
  reset() {
    super.reset();
    const pass = (i) => opening(this.siege.gates[i]);
    this.siege = {
      units: [], men: [], shots: [], gates: [], pools: [], lamps: [], flag: 1, near: [0, 0], watch: 0, phase: 'rest', clock: 0, hour: 0, daylight: 0, retreat: false, over: null, keep: null, pass,
      aim: (type, x, y) => aim(this.siege.keep, type, x, y),
      trace: (u, at = u.path[0]) => route(this.siege.keep, u.cx, u.cy, ...at, pass, u.owner),
    };
  }

  // Şu an görünecek kuşatma. heard(e): zamanı gelen olaylar
  show(now, dt, keep, heard = () => {}) {
    const { snaps: s, siege } = this;
    siege.keep = keep;
    if (!s.length) return siege;
    const t = this.late.length ? min(now - this.offset - this.delay, s.at(-1).n + 80) : s.at(-1).n;
    let i = s.length - 1;
    while (i > 0 && s[i].n > t) i--;
    const next = s[i + 1] ?? s[i], prev = s[i + 1] ? s[i] : s[i - 1] ?? s[i], span = next.n - prev.n, f = span > 0 ? max(0, (t - prev.n) / span) : 1, k = min(1, f);
    const due = s.filter((q) => !q.done && q.n <= t);
    this.time = max(0, t);

    siege.units = []; siege.men = [];
    for (const q of next.units) {
      let b = this.bodies.get(q.id);
      if (!b) this.bodies.set(q.id, (b = { men: new Map() }));
      const old = prev.byId.get(q.id), { men, at, lights, to, owner, ...rest } = q, u = Object.assign((b.u ??= { x: 0, y: 0 }), rest, { owner: q.side ? null : owner, goal: q.side ? owner : null, men: [], path: to ? [to] : [], torch: q.type === 'bluff' ? 6 : 2, lights: null, cx: 0, cy: 0 });
      for (const m of men) {
        let o = b.men.get(m.i);
        if (!o) b.men.set(m.i, (o = { id: q.id * 32 + m.i, i: m.i, hp: 1, swing: 9, hurt: 9 }));
        const p = old?.at.get(m.i), near = p && hypot(m.x - p.x, m.y - p.y) < JUMP;
        Object.assign(o, near ? { x: blend(p.x, m.x, f), y: blend(p.y, m.y, f), a: veer(p.a, m.a, k), vx: span ? ((m.x - p.x) / span) * 1000 : 0, vy: span ? ((m.y - p.y) / span) * 1000 : 0 } : { x: m.x, y: m.y, a: m.a, vx: 0, vy: 0 });
        o.u = u; o.side = u.side; o.swing += dt; o.hurt += dt; o.up = o.high = u.wall;
        u.men.push(o); siege.men.push(o);
        u.cx += o.x; u.cy += o.y;
      }
      if (lights.length) u.lights = lights.map(([x, y], j) => { const p = old?.lights[j]; return p && old.lights.length === lights.length && hypot(x - p[0], y - p[1]) < JUMP ? [blend(p[0], x, f), blend(p[1], y, f)] : [x, y]; });
      const n = u.lights ? u.lights.length : men.length;
      if (u.lights) for (const [x, y] of u.lights) { u.cx += x; u.cy += y; }
      if (n) { u.cx /= n; u.cy /= n; b.cx = u.cx; b.cy = u.cy; } else { u.cx = b.cx ?? CX; u.cy = b.cy ?? CY; }
      siege.units[q.id] = u;
    }
    siege.units = siege.units.filter(Boolean);

    const shots = new Map([...prev.shots.map((q) => [q.key, [q, prev]]), ...next.shots.map((q) => [q.key, [q, next]])]);
    siege.shots = [...shots].flatMap(([key, [q, from]]) => { const at = (t - from.n) / 1000 + q.t; if (at < 0 || at >= q.time) return []; const o = this.flying.get(key) ?? { ...q, from: { u: { owner: q.owner } } }; this.flying.set(key, o); o.t = at; return [o]; });
    for (const key of this.flying.keys()) if (!shots.has(key)) this.flying.delete(key);
    siege.gates = next.gates.map((g, j) => { const q = prev.gates[j] ?? g, p = keep.sides[j]; return { ...g, x: p.x, y: p.y, k: blend(q.k, g.k, k), pot: { ...g.pot, load: g.pot.load < q.pot.load ? g.pot.load : blend(q.pot.load, g.pot.load, k) } }; });
    siege.pools = next.pools.map((p) => ({ ...p, t: max(0, p.t + (t - next.n) / 1000) }));
    Object.assign(siege, { watch: next.watch, phase: next.fight ? 'fight' : 'rest', retreat: next.retreat, over: next.over, clock: next.clock, near: next.near, flag: blend(prev.flag, next.flag, k), hour: blend(prev.hour, next.hour, k), daylight: next.day });
    siege.lamps = lampsOf(siege);

    for (const q of due) {
      q.done = true;
      for (const u of q.units) { const b = this.bodies.get(u.id); if (b) for (const m of u.men) { const o = b.men.get(m.i); if (o && m.swing) o.swing = 0; if (o && m.hurt) o.hurt = 0; } }
      for (const e of q.e) heard(e);
    }
    return siege;
  }
}
