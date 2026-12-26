// Bot şoför: şeridini trafiğe göre seçer, ara sıra durağa yanaşır, bazen kestirmeye girer, fırsatını bulunca gaza abanır.
import { LANE } from './road.js';
import { SEATS } from './bus.js';
const { sin, cos, atan2, abs, min, max, sqrt, floor } = Math;

export class Driver {
  constructor(race, b, rng) {
    Object.assign(this, { race, b, rng, off: 31, at: 0, out: { gas: true, brake: false, steer: 0 }, skill: 0.83 + rng() * 0.15, greed: 1 + floor(rng() * 5), cuts: race.road.strips.slice(1).map(() => rng() < 0.42), stuck: 0, back: 0, used: 0, best: 0, since: 0, lost: 0 });
  }
  // Önündeki noktanın yeri: kestirmeye girecekse onun üstünde
  aim(s) {
    const { b, race: { road } } = this, cut = road.strips.find((q, i) => i && s > q.from && s < q.to && (b.cut === q.id || (this.cuts[i - 1] && b.main && b.s < q.from + 90)));
    if (cut) { const k = ((s - cut.from) / (cut.to - cut.from)) * (cut.pts.length - 1), p = cut.pts[floor(k)], q = cut.pts[min(cut.pts.length - 1, floor(k) + 1)], t = k % 1; return { x: p.x + (q.x - p.x) * t, y: p.y + (q.y - p.y) * t, cut: true }; }
    return road.at(s, this.off);
  }
  think() {
    const { b, race } = this, { road, t } = race;
    if (t < this.at) return this.out;
    this.at = t + 0.09 + this.rng() * 0.09;
    const stop = race.stops.find((q) => !q.last && q.s > b.s - 120 && q.s - b.s < 1100), wants = b.main && stop && (b.riders.some((r) => r.to === stop.i && !r.sour) || (b.riders.length < min(SEATS, this.greed) && stop.folk.length > 0));
    if (b.main) this.off = this.lane(wants ? stop : null);
    const f = max(0, b.f ?? 0), look = 130 + f * 0.42, to = this.aim(b.s + look), d = atan2(to.y - b.y, to.x - b.x) - b.a, turn = atan2(sin(d), cos(d)), far = this.aim(b.s + look * 2.1), bend = abs(atan2(sin(atan2(far.y - to.y, far.x - to.x) - b.a), cos(atan2(far.y - to.y, far.x - to.x) - b.a)));
    const human = race.buses.filter((q) => !q.bot && q.done === null), lead = human.length ? b.s - max(...human.map((q) => q.s)) : 0;
    b.pace = this.skill * (lead > 0 ? 1 - 0.22 * min(1, max(0, lead - 150) / 2600) : 1 + 0.05 * min(1, max(0, -lead - 400) / 1200)); // insanları kollar
    let limit = to.cut ? 560 : 900; if (bend > 0.75) limit = min(limit, 470);
    if (wants) limit = min(limit, sqrt(235 ** 2 + 2 * 640 * max(0, stop.s - 90 - b.s)));
    const out = { gas: f < limit, brake: f > limit + 40, steer: max(-1, min(1, turn * 2.9)), boost: false, horn: false };
    if (b.tank >= 1 && !wants && bend < 0.25 && abs(turn) < 0.15 && this.clear > 420 && this.rng() < 0.05 + b.tank * 0.02) out.boost = true;
    if (this.clear < 330 && f > 300 && this.rng() < 0.05) out.horn = true;
    // Sıkışınca geri çıkar
    this.stuck = f < 40 && !wants ? this.stuck + 0.1 : 0; if (this.stuck > 1) { this.back = t + 0.8; this.stuck = 0; }
    if (b.s > this.best + 90 || b.s < this.best - 400) { this.best = b.s; this.since = t; } if (t - this.since > 3.2 && !wants) { if (this.lost++ > 0) race.back(b.id); else this.back = t + 0.9; this.since = t; } else if (t - this.since < 0.2 && b.f > 250) this.lost = 0; // ilerleyemiyorsa önce geri çıkar, olmazsa yola konur
    if (t < this.back) { out.gas = false; out.brake = true; out.steer = -out.steer; }
    this.used = b.fx.flip > 0 ? this.used + 0.1 : 0; if (this.used > 0.7) out.steer = -out.steer; // ters direksiyona alışır
    return (this.out = out);
  }
  lane(stop) {
    const { b, race } = this, p = race.road.at(b.s + 200), n = p.lanes; let best = this.off, low = 1e9;
    const list = [...race.cars.filter((c) => c.mode !== 'gone' && c.dir && c.s - b.s > -70 && c.s - b.s < 760), ...race.buses.filter((q) => q !== b && q.main && q.s - b.s > 30 && q.s - b.s < 330)];
    for (let k = -n; k < n; k++) {
      const off = LANE / 2 + LANE * k; let cost = abs(off - b.off) * 0.55 + abs(off - this.off) * 0.35 + (k < 0 ? 95 + 40 * -k : 0) + (stop ? abs(off - stop.off) * 1.6 : 0), clear = 760;
      for (const c of list) { const ds = c.s - b.s; if (abs(c.off - off) > 50) continue; const meet = c.dir < 0; if (!(c.kind === 'dolmus' && c.f > b.f)) cost += (meet ? 900 : 420) * (1 - max(0, ds) / 780); if (ds > 0) clear = min(clear, ds); }
      if (cost < low) { low = cost; best = off; this.clear = clear; }
    }
    return best;
  }
}
