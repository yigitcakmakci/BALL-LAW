// Bot şoför: viraja göre yavaşlar, önündekini sollar, her parçaya gelmeden önce nereden geçeceğine karar verir.
import { WORKS, around, gate, master, turnOf } from './works.js';
const { sin, cos, atan2, abs, min, max, sqrt, sign, floor } = Math, wrap = (a) => atan2(sin(a), cos(a)), clamp = (v, a, b) => max(a, min(b, v));
const BRAVE = { rampa: 0.7, cukur: 0.4, kasis: 0.8, iskele: 0.85, bant: 0.75, yag: 0 }, AIM = { iskele: 0.45, cukur: 0.5, kasis: 0.5 }; // ustanın çizgisini deneme isteği; dar yerde ne kadar dikkatli

export class Pilot {
  constructor(race, b, rng) { Object.assign(this, { race, b, rng, off: b.off, own: (rng() - 0.5) * 90, at: 0, out: { gas: true, brake: false, steer: 0 }, skill: 0.86 + rng() * 0.12, plans: new Map(), stuck: 0, back: 0, best: -1e9, since: 0, tries: 0 }); }
  // Bu geçişin kararı: { off, sure } — sure: parçanın üstünde çizgiyi bırakmaz
  plan(p, d) {
    const { race, b, rng } = this, key = `${p.id}|${floor((b.run + d) / race.road.length)}`; let q = this.plans.get(key); const half = race.road.at(p.s).half;
    if (!q) {
      const best = master(p, half), miss = (rng() + rng() - 1) * (1 - this.skill) * 170 * (AIM[p.kind] ?? 1); q = { off: around(p, half), miss, blind: rng() < 0.2 };
      if (best !== null && rng() < BRAVE[p.kind]) q.off = best; else if (p.kind === 'kasis') q.off = clamp(this.own, -60, 60);
      if (p.kind === 'rampa' && q.off === best) { const a = race.road.at(p.s).a, z = race.road.at(p.s + 640).a; if (abs(wrap(z - a)) > 0.55 || abs(race.road.bend(p.s)) > 0) if (rng() > 0.35) q.off = around(p, half); } // inişi viraja denk gelen rampaya çoğu girmez
      if (p.kind === 'yag' && abs(race.road.bend(p.s)) < 1e-6 && rng() < 0.35) q.off = b.off;
      this.plans.set(key, q); if (this.plans.size > 40) this.plans.clear();
    }
    if (p.kind === 'gise' && q.blind) q.off = (q.off < 0 ? -1 : 1) * (half / 2 + 10);
    else if (p.kind === 'gise' && d > 60) { // vardığında açık olacak kapı
      const eta = max(0.05, (d - 60) / max(160, b.f)), at = race.clock + eta, open = [-1, 1].filter((k) => { const g = gate(p, k, at); return !g.shut && g.soon > 0.12; }); this.lane = open.length === 1 ? open[0] : open.includes(this.lane) ? this.lane : b.off < 0 ? -1 : 1; q.off = this.lane * (half / 2 + 10); q.wait = !open.length; if (d < 190 && (this.lane > 0) !== b.off > 0) this.lane = b.off < 0 ? -1 : 1;
    }
    if (p.kind === 'tabela' && q.miss > -4 && d > 90) { const a = turnOf(p, race.clock + (d - 40) / max(160, b.f)) - race.road.at(p.s).a; q.off = p.off + (sin(a) > 0 ? -54 : 54); } // kolun olmadığı yandan
    return q;
  }
  think() {
    const { b, race } = this, { road, t } = race; if (t < this.at) return this.out; this.at = t + 0.05 + this.rng() * 0.07;
    const f = max(0, b.f ?? 0), half = b.half; let limit = 1e4;
    // Virajın kaldıracağı hız ve oraya kadarki fren yolu
    for (let d = 0; d < 720; d += 40) { const k = abs(road.bend(b.s + d)); if (k > 0) limit = min(limit, sqrt((3.15 / (k + 0.0019)) ** 2 * this.skill ** 2 + 2 * 620 * max(0, d - 30))); }
    const turn = road.bend(b.s + 150 + f * 0.25), inside = sign(turn) * half * 0.5; let want = turn ? inside : clamp(this.own + this.off * 0.35, -half + 40, half - 40);
    // Önündeki yavaşsa boş yanından geçer
    for (const o of race.buses) { const d = o.run - b.run; if (o === b || d < 20 || d > 300 || o.fx.ghost > 0 || o.f > f + 60 || abs(o.off - want) > 54) continue; want = o.off + (o.off > 0 ? -66 : 66); break; }
    const next = race.works.map((p) => ({ p, d: road.gap(b.s, p.s) })).filter((q) => q.d > -WORKS[q.p.kind].len / 2 - 20 && q.d < 240 + f * 1.35).sort((x, y) => x.d - y.d)[0]; let near = false;
    if (next && !(b.fx.air > 0)) { const q = this.plan(next.p, next.d); want = q.off + q.miss; near = next.d < 330; if (q.wait && near) limit = min(limit, 330); this.last = q; this.lastAt = next.p; }
    this.off += clamp(want - this.off, -60, 60);
    const look = near ? 92 + f * 0.2 : 118 + f * 0.33, to = road.at(b.s + look, this.off), d = wrap(atan2(to.y - b.y, to.x - b.x) - b.a), lead = max(...race.buses.filter((q) => !q.bot && q.done === null).map((q) => q.run), -1e9);
    b.pace = b.done !== null ? 0.62 : this.skill * (lead > -1e8 ? (b.run > lead ? 1 - 0.16 * min(1, max(0, b.run - lead - 200) / 1800) : 1 + 0.06 * min(1, max(0, lead - b.run - 300) / 1200)) : 1); // insanları kollar
    const out = { gas: f < limit, brake: f > limit + 45, steer: clamp(d * 2.9, -1, 1), boost: false, horn: false };
    if (b.tank >= 1 && b.done === null && limit > 2000 && abs(d) < 0.12 && !(next && next.d < 420 && next.p.kind !== 'rampa') && this.rng() < 0.05 + b.tank * 0.03) out.boost = true;
    // Sıkışınca geri çıkar; ilerleyemezse yola konur
    this.stuck = f < 40 && t > 1 ? this.stuck + 0.09 : 0; if (this.stuck > 0.9) { this.back = t + 0.75; this.stuck = 0; if (this.last) { this.last.off = around(this.lastAt, half); this.last.miss = 0; } } // takıldığı parçayı ikinci seferde dolanır
    if (b.run > this.best + 70) { this.best = b.run; this.since = t; this.tries = 0; } else if (b.run < this.best - 300) this.best = b.run; if (t - this.since > 2.8) { if (this.tries++ > 0) { race.back(b.id); this.best = b.run; } else this.back = t + 0.8; this.since = t; }
    if (t < this.back) { out.gas = false; out.brake = true; out.steer = -out.steer; out.boost = false; }
    return (this.out = out);
  }
}
