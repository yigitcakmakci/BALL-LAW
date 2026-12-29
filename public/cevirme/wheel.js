// Bot sürücüler. Dolmuş: yolcusu olan durağı seçer, zabıtayı görünce ara sokağa sapar, sıkışınca çöktürür.
// Zabıta: ayakta yolcu gördüğünün peşine düşer, ihbara gider, işlek sokağa çevirme kurar. Sürücü yalnızca ekranda görebileceğini bilir.
import { FULL, GATE, SEATS } from './rules.js';
import { ISLE, wrap } from './map.js';
import { ZONE, calmed, spotted, standing } from './chase.js';
const { sin, cos, atan2, abs, min, max, hypot, sqrt, floor, PI } = Math;
const SIGHT = 950, SAFE_WAY = 200; // ekranda görünen uzaklık; saat kulesinin çevresinden geçiş

export class Wheel {
  constructor(race, b, rng) {
    Object.assign(this, { race, b, rng, at: 0, plan: 0, path: [], out: { gas: false, brake: false, steer: 0, boost: false, horn: false }, greed: SEATS + 1 + floor(rng() * 4), nerve: 0.25 + rng() * 0.5, seen: 0, goal: null, mark: null, stuck: 0, back: 0, best: null, since: 0, side: 30 });
    b.skill = b.cop ? 0.93 + rng() * 0.05 : 0.92 + rng() * 0.08;
  }

  // --- nereye ---

  sees(o) { return abs(o.x - this.b.x) < SIGHT && abs(o.y - this.b.y) < SIGHT * 0.62; }
  go(to, cost = null) {
    const { b, race: { town } } = this, path = town.route(b, to, cost, b.a), out = []; let last = b;
    path.forEach((p, i) => { // meydandan geçen, saat kulesinin yakın yanından dolanır
      if (p.x !== ISLE.x || p.y !== ISLE.y) { out.push(p); last = p; return; } const next = path[i + 1]; if (!next) return; const a0 = atan2(last.y - ISLE.y, last.x - ISLE.x), a1 = atan2(next.y - ISLE.y, next.x - ISLE.x); let d = wrap(a1 - a0); if (abs(d) > 2.9) d = -abs(d);
      const n = max(1, Math.round(abs(d) / 0.6)); for (let k = 0; k <= n; k++) { const a = a0 + (d * k) / n; out.push({ x: ISLE.x + cos(a) * SAFE_WAY, y: ISLE.y + sin(a) * SAFE_WAY, arc: true }); }
    });
    this.path = out; this.from = { x: b.x, y: b.y }; this.goal = to;
  }
  // Dolmuşun kararı
  drivePlan() {
    const { race, b, rng } = this, { cop } = race, spot = cop && this.sees(cop) ? cop : null, d = spot ? hypot(cop.x - b.x, cop.y - b.y) : 1e9, risky = standing(b) > 0 && !calmed(b, race.t), hot = risky && d < 720; let best = null, top = -1;
    const shy = spot ? (seg) => (hypot(seg.x + seg.ux * seg.len / 2 - cop.x, seg.y + seg.uy * seg.len / 2 - cop.y) < 620 ? 1700 : 0) + this.gated(seg) : (seg) => this.gated(seg);
    for (const q of race.stops) {
      const n = b.riders.filter((r) => r.to === q.i).length, room = this.greed - b.riders.length, take = q.folk.length && room > 0 ? min(room, q.folk.length) : 0, value = n * 10 + (hot ? 0 : take * 6), far = hypot(q.x - b.x, q.y - b.y) + 420; if (!value) continue;
      const near = spot ? hypot(q.x - cop.x, q.y - cop.y) : 1e9, score = (value / far) * (risky && near < 620 ? 0.15 : 1) * (q === this.stop ? 1.35 : 1) * (0.9 + rng() * 0.2); if (score > top) { top = score; best = q; }
    }
    best ??= race.stops.filter((q) => hypot(q.x - b.x, q.y - b.y) > 500)[floor(rng() * 6)]; this.stop = best;
    if (hot) { const back = b.riders.some((r) => r.to === best.i); if (!back || hypot(best.x - cop.x, best.y - cop.y) < d) { const away = race.stops.map((q) => [q, hypot(q.x - cop.x, q.y - cop.y) - hypot(q.x - b.x, q.y - b.y) * 0.6]).sort((p, q) => q[1] - p[1])[0][0]; this.go(away, shy); this.stop = null; return; } }
    this.go(best, shy);
  }
  gated(seg) { const { race } = this; return standing(this.b) && race.gates.some((g) => g.seg === seg.id && this.sees(g)) ? 900 : 0; }
  // Zabıtanın kararı: haritada yananın, ya da gözünün önünde çökenin peşine düşer
  chasePlan() {
    const { race, b, rng } = this, { t } = race; let best = null, low = 1e9;
    for (const o of race.buses) { if (calmed(o, t) || !standing(o) || !(spotted(o) || (o === this.mark && this.sees(o)))) continue; const d = hypot(o.x - b.x, o.y - b.y) - standing(o) * 60 - (o === this.mark ? 260 : 0); if (d < low) { low = d; best = o; } }
    this.mark = best; if (best) { const d = hypot(best.x - b.x, best.y - b.y), k = min(0.9, d / 620); this.go({ x: best.x + best.vx * k, y: best.y + best.vy * k }); return; }
    if (!this.beat || hypot(this.beat.x - b.x, this.beat.y - b.y) < 260) { const list = race.stops.filter((q) => hypot(q.x - b.x, q.y - b.y) > 400).sort((p, q) => q.folk.length - p.folk.length); this.beat = list[floor(rng() * 4)]; } this.go(this.beat);
  }

  // --- nasıl ---

  think() {
    const { b, race } = this, { t } = race; if (t < this.at) return this.out; this.at = t + 0.08 + this.rng() * 0.06;
    if (t > this.plan) { this.plan = t + (b.cop ? 0.35 : 0.5) + this.rng() * 0.25; if (b.cop) this.chasePlan(); else this.drivePlan(); }
    const { town } = race, f = b.f ?? 0, v = max(0, f), look = 80 + v * 0.3; let prev = this.from;
    while (this.path.length > 1 && (hypot(this.path[0].x - b.x, this.path[0].y - b.y) < (this.path[0].arc ? 90 : 60 + v * 0.17) || this.passed(this.path[0], this.path[1]))) { prev = this.from = this.path[0]; this.path.shift(); }
    const p = this.path[0]; if (!p) return this.out; const next = this.path[1], len = hypot(p.x - prev.x, p.y - prev.y) || 1, ux = (p.x - prev.x) / len, uy = (p.y - prev.y) / len, on = (b.x - prev.x) * ux + (b.y - prev.y) * uy, left = hypot(p.x - b.x, p.y - b.y), seg = b.seg, alley = seg?.st.alley, calm = p.arc || (this.mark && left < 380);
    this.side = calm ? 0 : this.lane(ux, uy, alley);
    let tx, ty; if (on + look < len || !next) { const k = min(len, on + look); tx = prev.x + ux * k - uy * this.side; ty = prev.y + uy * k + ux * this.side; } else { const over = on + look - len, m = hypot(next.x - p.x, next.y - p.y) || 1, vx = (next.x - p.x) / m, vy = (next.y - p.y) / m; tx = p.x + vx * min(over, m) - vy * this.side * 0.7; ty = p.y + vy * min(over, m) + vx * this.side * 0.7; }
    const turn = wrap(atan2(ty - b.y, tx - b.x) - b.a); let limit = 900;
    if (next) { const bend = abs(wrap(atan2(next.y - p.y, next.x - p.x) - atan2(uy, ux))), slow = max(200, 520 - bend * (alley || next.alley ? 190 : 150)); limit = min(limit, sqrt(slow ** 2 + 2 * 520 * max(0, left - 70))); } if (abs(turn) > 0.9) limit = min(limit, 260);
    const { stop } = this; if (!b.cop && stop && this.wants(stop)) { const d = hypot(stop.x - b.x, stop.y - b.y); limit = min(limit, sqrt(150 ** 2 + 2 * 520 * max(0, d - 60))); if (d < ZONE * 0.7) limit = b.door || t - (this.wait ??= t) < 0.5 ? 0 : 120; else this.wait = null; }
    const out = { gas: f < limit, brake: f > limit + 30, steer: max(-1, min(1, turn * 2.6)), boost: false, horn: false };
    if (abs(turn) > 2.2 && v < 200 && !alley) { out.gas = false; out.brake = true; out.steer = -out.steer; } // geri manevra
    if (limit === 0) { out.gas = false; out.brake = f > 4; }
    this.tricks(out, v); this.unstick(out, f, limit, t, town); if (b.fx.flip > 0 && this.rng() < 0.75) out.steer = -out.steer; return (this.out = out);
  }
  passed(p, q) { const { b } = this, a = atan2(q.y - p.y, q.x - p.x); return (b.x - p.x) * cos(a) + (b.y - p.y) * sin(a) > 20 && hypot(b.x - p.x, b.y - p.y) < 170; }
  wants(q) { const { b } = this; return b.riders.some((r) => r.to === q.i) || (q.folk.length > 0 && b.riders.length < this.greed && b.riders.length < FULL); }
  // Çöktürmek, çevirme kurmak, korna
  tricks(out, v) {
    const { b, race, rng } = this, { t, cop } = race;
    if (b.cop) { if (t > b.gateAt && t > 6 && !this.mark && rng() < 0.05 && race.stops.some((q) => q.folk.length && hypot(q.x - b.x, q.y - b.y) < 760) && !race.spot4(b).why) out.boost = true; if (rng() < 0.03 && this.clear < 200) out.horn = true; if (this.mark && standing(this.mark) && rng() < 0.012 && t > b.gateAt && !race.spot4(b).why) out.boost = true; return; }
    if (!standing(b) || calmed(b, t) || b.duck > 0 || t < b.duckAt) { this.seen = 0; } else {
      const c = cos(b.a), s = sin(b.a), gate = race.gates.some((g) => { const dx = g.x - b.x, dy = g.y - b.y, ahead = dx * c + dy * s; return ahead > 0 && ahead < 60 + v * 0.7 && abs(dy * c - dx * s) < 90; }), near = b.close || (cop && hypot(cop.x - b.x, cop.y - b.y) < 250);
      this.seen = near || gate ? this.seen + 0.11 : 0; if (this.seen > this.nerve * (gate ? 0.5 : 1)) { out.boost = true; this.seen = 0; }
    }
    if (this.clear < 230 && v > 200 && rng() < 0.05) out.horn = true;
  }
  // Önü doluysa yanından geçilecek şerit
  lane(ux, uy, alley) {
    const { b, race } = this, list = []; for (const l of [race.cars, race.rides]) for (const o of l) { if (o === b || o === this.mark) continue; const dx = o.x - b.x, dy = o.y - b.y, ahead = dx * ux + dy * uy; if (ahead < -40 || ahead > 420) continue; const side = dy * ux - dx * uy; if (abs(side) < 170) list.push([ahead, side, o.vx * ux + o.vy * uy]); }
    const now = b.off ?? 0; let best = this.side, low = 1e9; for (const k of alley ? [-14, 14] : [-52, 0, 34, 62]) { let cost = abs(k - 34) * 0.5 + abs(k - this.side) * 0.5, clear = 420; for (const [ahead, side, v] of list) { if (abs(side + now - k) > 50) continue; cost += (v < 0 ? 520 : 300) * (1 - max(0, ahead) / 430); clear = min(clear, max(0, ahead)); } if (cost < low) { low = cost; best = k; this.clear = clear; } } return best;
  }
  // İlerleyemiyorsa önce geri çıkar, olmazsa yola konur
  unstick(out, f, limit, t, town) {
    const { b, race } = this, idle = limit < 60 || b.fx.held > 0; this.best ??= { x: b.x, y: b.y }; if (idle || hypot(b.x - this.best.x, b.y - this.best.y) > 80) { this.best = { x: b.x, y: b.y }; this.since = t; this.lost = idle ? 0 : this.lost ?? 0; if (!idle && f > 200) this.lost = 0; }
    if (t - this.since > 1.5) { this.lost = (this.lost ?? 0) + 1; this.since = t; if (this.lost > 2) { race.back(b.id); this.lost = 0; } else this.back = t + 0.85; } if (t < this.back) { out.gas = false; out.brake = true; out.steer = -out.steer; } void town;
  }
}
void GATE; void PI;
