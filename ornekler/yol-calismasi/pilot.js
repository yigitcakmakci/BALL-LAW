// Bot operatör: viraja göre yavaşlar, önündekini sollar, her parçaya gelmeden önce nereden geçeceğine karar verir.
// Kovası boşken moloza yanaşır, doluyken molozdan kaçar ve öndekine savurur.
import { HEAP, HURL, mark } from './bucket.js';
import { WORKS, around, gate, master, turnOf } from './works.js';
const { sin, cos, atan2, abs, min, max, sqrt, sign, floor } = Math, wrap = (a) => atan2(sin(a), cos(a)), clamp = (v, a, b) => max(a, min(b, v));
const BRAVE = { rampa: 0.7, cukur: 0.4, kasis: 0.8, iskele: 0.85, bant: 0.75, yag: 0 }, AIM = { iskele: 0.45, cukur: 0.5, kasis: 0.5 }; // ustanın çizgisini deneme isteği; dar yerde ne kadar dikkatli

const half = (b) => b.half - 30;

export class Pilot {
  constructor(race, b, rng) { Object.assign(this, { race, b, rng, off: b.off, own: (rng() - 0.5) * 90, at: 0, out: { gas: true, brake: false, steer: 0 }, skill: 0.86 + rng() * 0.12, plans: new Map(), temper: 0.35 + rng() * 0.65, calm: 4 + rng() * 5, press: false, stuck: 0, back: 0, best: -1e9, since: 0, tries: 0 }); }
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
    const f = max(0, b.f ?? 0), half = b.half, out = { gas: true, brake: false, steer: 0, act: false, horn: false }; let limit = 1e4;
    // Virajın kaldıracağı hız ve oraya kadarki fren yolu
    for (let d = 0; d < 720; d += 40) { const k = abs(road.bend(b.s + d)); if (k > 0) limit = min(limit, sqrt((3 / (k + 0.0019)) ** 2 * this.skill ** 2 + 2 * 620 * max(0, d - 30))); }
    const turn = road.bend(b.s + 150 + f * 0.25), inside = sign(turn) * half * 0.5; let want = turn ? inside : clamp(this.own + this.off * 0.35, -half + 40, half - 40);
    // Önündeki yavaşsa boş yanından geçer
    for (const o of race.rigs) { const d = o.run - b.run; if (o === b || d < 20 || d > 300 || o.fx.ghost > 0 || o.f > f + 60 || abs(o.off - want) > 62) continue; want = o.off + (o.off > 0 ? -74 : 74); break; }
    const next = race.works.map((p) => ({ p, d: road.gap(b.s, p.s) })).filter((q) => q.d > -WORKS[q.p.kind].len / 2 - 20 && q.d < 240 + f * 1.35).sort((x, y) => x.d - y.d)[0]; let near = false;
    if (next && !(b.fx.air > 0)) { const q = this.plan(next.p, next.d); want = q.off + q.miss; near = next.d < 330; if (q.wait && near) limit = min(limit, 330); this.last = q; this.lastAt = next.p; }
    else if (t > 1) want = this.dig(want, f);
    this.off += clamp(want - this.off, -60, 60);
    const look = near ? 92 + f * 0.2 : 118 + f * 0.33, to = road.at(b.s + look, this.off), d = wrap(atan2(to.y - b.y, to.x - b.x) - b.a), lead = max(...race.rigs.filter((q) => !q.bot && q.done === null).map((q) => q.run), -1e9);
    b.pace = b.done !== null ? 0.62 : this.skill * (lead > -1e8 ? (b.run > lead ? 1 - 0.16 * min(1, max(0, b.run - lead - 200) / 1800) : 1 + 0.06 * min(1, max(0, lead - b.run - 300) / 1200)) : 1); // insanları kollar
    Object.assign(out, { gas: f < limit, brake: f > limit + 45, steer: clamp(d * 2.9, -1, 1) }); this.hit(out, d);
    // Sıkışınca geri çıkar; ilerleyemezse yola konur
    this.stuck = f < 40 && t > 1 ? this.stuck + 0.09 : 0; if (this.stuck > 0.9) { this.back = t + 0.75; this.stuck = 0; if (this.last) { this.last.off = around(this.lastAt, half); this.last.miss = 0; } } // takıldığı parçayı ikinci seferde dolanır
    if (b.run > this.best + 70) { this.best = b.run; this.since = t; this.tries = 0; } else if (b.run < this.best - 300) this.best = b.run; if (t - this.since > 2.8) { if (this.tries++ > 0) { race.back(b.id); this.best = b.run; } else this.back = t + 0.8; this.since = t; }
    if (t < this.back) { out.gas = false; out.brake = true; out.steer = -out.steer; out.act = false; }
    return (this.out = out);
  }
  // Yolun kenarındaki yığın ve ortasındaki moloz: kova boşsa oraya, doluysa yanından
  dig(want, f) {
    const { race, b } = this, { road, t } = race; let best = want, near = 260 + f * 0.7;
    for (const q of race.rubble) { const d = road.gap(b.s, q.s); if (d < 30 || d > near || q.by === b.id && d < 60) continue; if (!b.load) { if (abs(q.off - b.off) < 90) { best = q.off; near = d; } } else if (abs(q.off - want) < HURL.r + 34) { best = q.off + (q.off > b.off ? -1 : 1) * (HURL.r + 46); near = d; } }
    if (!b.load && best === want) for (const q of race.heaps) { const d = road.gap(b.s, q.s), key = `y${q.id}|${floor((b.run + d) / road.length)}`; if (d < 60 || d > near || q.ready > t + d / max(200, f)) continue; if (!this.plans.has(key)) this.plans.set(key, this.rng() < 0.35 + this.temper * 0.45); if (this.plans.get(key)) { best = q.off - Math.sign(q.off) * (HEAP.r - 22); near = d; } }
    return clamp(best, -half(b), half(b));
  }
  // Savurma ve kaldırma: öndeki uygun yerdeyse, ara vererek
  hit(out, turn) {
    const { race, b } = this, { t } = race; if (b.done !== null || t < this.calm || this.press) { this.press = false; return; } const wait = () => { this.calm = t + 2.2 + (1.4 - this.temper) * 5 * this.rng(); this.press = out.act = true; };
    if (!b.load) { if (mark(race, b) && this.rng() < 0.12 + this.temper * 0.2) wait(); return; }
    for (const o of race.rigs) { if (o === b || o.done !== null || o.fx.ghost > 0) continue; const d = o.run - b.run + (o.f - b.f) * HURL.time; if (d > HURL.far - 90 && d < HURL.far + 70 && abs(o.off - b.off) < 70 && abs(turn) < 0.2) { if (this.rng() < 0.2 + this.temper * 0.25) wait(); return; } if (o.run < b.run - 210 && o.run > b.run - 620 && abs(o.off - b.off) < 60 && this.rng() < 0.03 + this.temper * 0.05) { wait(); out.gas = false; out.brake = true; return; } }
  }
}
