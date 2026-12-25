// Sunucudan gelen karelerden, çizilebilecek savaşı kurar. Kareler saniyede 15 gelir; arası yumuşatılır.
import { newer } from '../wire.js';
import { onHill } from './land.js';
import { War } from './war.js';
const { min, max, hypot, PI } = Math;

const JUMP = 90; // iki karede bundan uzağa giden ışınlanmıştır, arası çizilmez
const blend = (a, b, k) => a + (b - a) * k;
const veer = (a, b, k) => { const d = ((((b - a + PI) % (PI * 2)) + PI * 2) % (PI * 2)) - PI; return a + d * k; };
const nobody = (id) => ({ id, side: 1, home: 1, type: 'spear', live: 0, n: 1, mode: 'gone', men: [], path: [], morale: 0, calm: 9, cx: 0, cy: 0, x: 0, y: 0 });

export class Front {
  constructor() { this.delay = 110; this.tour = null; this.reset(); }

  reset() {
    Object.assign(this, { snaps: [], late: [], offset: Infinity, shifted: 0, bodies: new Map(), riders: new Map(), flying: new Map(), time: 0 });
    this.war = { units: [], men: [], couriers: [], shots: [], walls: [], bridges: [], hold: [0, 0], holder: -1, t: 0, open: false, land: null, eyes: War.prototype.eyes };
  }
  resync() { this.late = []; this.shifted = 0; } // bağlantı yolu değişti

  push(snap, now = performance.now()) {
    if (this.tour !== null && snap.tour !== this.tour) { if (!newer(snap, this)) return; this.reset(); }
    this.tour = snap.tour;
    snap.byId = new Map(snap.units.map((u) => [u.id, Object.assign(u, { at: new Map(u.men.map((m) => [m.i, m])) })]));
    let i = this.snaps.length;
    while (i > 0 && this.snaps[i - 1].n > snap.n) i--;
    this.snaps.splice(i, 0, snap);
    if (this.snaps.length > 30) this.snaps.shift();
    if (snap.still) return; // geri sayımda duran kare saat hesabına katılmaz
    const late = now - snap.n;
    this.shifted = late - this.offset > 400 ? this.shifted + 1 : 0;
    if (this.shifted >= 3) this.resync();
    this.late.push(late);
    if (this.late.length > 60) this.late.shift();
    this.offset = min(...this.late);
    const spread = this.late.map((v) => v - this.offset).sort((a, b) => a - b)[Math.floor(this.late.length * 0.9)], back = min(8, this.snaps.length - 1);
    const gap = back > 0 ? (this.snaps.at(-1).n - this.snaps.at(-1 - back).n) / back : 67;
    this.delay += (max(75, min(420, spread + gap + 8)) - this.delay) * 0.15;
  }

  // Şu an görünecek savaş. heard(e): zamanı gelen olaylar. paths, sent: kendi takımının yolları (oda bilgisinden)
  show(now, dt, land, { paths = {}, sent = [] } = {}, heard = () => {}) {
    const { snaps: s, war } = this;
    war.land = land;
    if (!s.length) { war.bridges = land.bridges; return war; }
    const t = this.late.length ? min(now - this.offset - this.delay, s.at(-1).n + 80) : s.at(-1).n;
    let i = s.length - 1;
    while (i > 0 && s[i].n > t) i--;
    const next = s[i + 1] ?? s[i], prev = s[i + 1] ? s[i] : s[i - 1] ?? s[i], span = next.n - prev.n, f = span > 0 ? max(0, (t - prev.n) / span) : 1;
    const due = s.filter((q) => !q.done && q.n <= t);
    this.time = max(0, t);

    war.units = []; war.men = [];
    for (const q of next.units) {
      let b = this.bodies.get(q.id);
      if (!b) this.bodies.set(q.id, (b = { men: new Map() }));
      const old = prev.byId.get(q.id), { men, at, left, hot, ...rest } = q;
      const u = Object.assign((b.u ??= {}), rest, { calm: hot ? 0 : 9, men: [], path: q.home === 0 && q.side === 0 && left ? (paths[q.id] ?? []).slice(-left) : [], cx: 0, cy: 0 });
      for (const m of men) {
        let o = b.men.get(m.i);
        if (!o) b.men.set(m.i, (o = { id: q.id * 32 + m.i, i: m.i, hp: 1, swing: 9, hurt: 9 }));
        const p = old?.at.get(m.i), near = p && hypot(m.x - p.x, m.y - p.y) < JUMP;
        Object.assign(o, near ? { x: blend(p.x, m.x, f), y: blend(p.y, m.y, f), a: veer(p.a, m.a, min(1, f)), vx: span && !next.open ? ((m.x - p.x) / span) * 1000 : 0, vy: span && !next.open ? ((m.y - p.y) / span) * 1000 : 0 } : { x: m.x, y: m.y, a: m.a, vx: 0, vy: 0 });
        o.u = u; o.side = u.side; o.swing += dt; o.hurt += dt; o.high = onHill(land, o.x, o.y);
        u.men.push(o); war.men.push(o);
        u.cx += o.x; u.cy += o.y;
      }
      if (men.length) { u.cx /= men.length; u.cy /= men.length; b.cx = u.cx; b.cy = u.cy; } else { u.cx = b.cx ?? 0; u.cy = b.cy ?? 0; }
      u.x = u.cx; u.y = u.cy;
      war.units[q.id] = u;
    }
    for (let k = 0; k < war.units.length; k++) war.units[k] ??= nobody(k); // görmediğimiz bölükler

    war.couriers = next.couriers.map((c) => {
      const o = this.riders.get(c.key) ?? { key: c.key }, p = prev.couriers.find((q) => q.key === c.key), near = p && hypot(c.x - p.x, c.y - p.y) < JUMP;
      this.riders.set(c.key, o);
      return Object.assign(o, { id: c.id, side: c.side, purse: c.purse, oath: c.oath, hidden: false, path: sent.find((q) => q.key === c.key)?.path ?? [], x: near ? blend(p.x, c.x, f) : c.x, y: near ? blend(p.y, c.y, f) : c.y }, near && span && { vx: ((c.x - p.x) / span) * 1000, vy: ((c.y - p.y) / span) * 1000 }, o.vx === undefined && !near && { vx: 100, vy: 0 });
    });
    const shots = new Map([...prev.shots.map((q) => [q.key, [q, prev]]), ...next.shots.map((q) => [q.key, [q, next]])]);
    war.shots = [...shots].flatMap(([key, [q, from]]) => { const at = (t - from.n) / 1000 + q.t; if (at < 0 || at >= q.time) return []; const o = this.flying.get(key) ?? { ...q }; this.flying.set(key, o); o.t = at; return [o]; });
    for (const key of this.flying.keys()) if (!shots.has(key)) this.flying.delete(key);
    Object.assign(war, { walls: next.walls, bridges: [...land.bridges, ...next.bridges], hold: next.hold, holder: next.holder, t: this.time / 1000, open: next.open });

    for (const q of due) {
      q.done = true;
      for (const u of q.units) { const b = this.bodies.get(u.id); if (b) for (const m of u.men) { const o = b.men.get(m.i); if (o && m.swing) o.swing = 0; if (o && m.hurt) o.hurt = 0; } }
      for (const e of q.e) heard(e);
    }
    return war;
  }
}
