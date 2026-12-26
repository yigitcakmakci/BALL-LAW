// Bot futbolcu. Oyuncunun tuşlarıyla oynar: koşar, basılı tutup vurur, kayar, meşale ve VAR ister. İnsan gibi geç kalır ve ıskalar.
import { BOX, FX, FY, TICK, dirOf } from './rules.js';
import { FULL, TAP, clamp, fence, wrap } from './match.js';
const { hypot, atan2, sin, cos, abs, min, max, PI, sign } = Math, far = (p, q) => hypot(p.x - q.x, p.y - q.y);

export class Bot {
  constructor(m, p) { Object.assign(this, { m, p, wait: m.rng() * 0.2, goto: { x: 0, y: 0 }, aim: 0, hold: 0, dash: false, nerve: 0.75 + m.rng() * 0.25, wander: m.rng() * 6 }); }

  step() {
    const { m, p } = this; if (p.out > 0) return; if ((this.wait -= TICK) <= 0) { this.wait = 0.1 + m.rng() * 0.09; this.think(); }
    const dx = this.goto.x - p.x, dy = this.goto.y - p.y, d = hypot(dx, dy), k = min(1, d / 40), flip = p.fx.ters > 0 && this.nerve > 0.85 ? -1 : 1, turn = wrap(this.aim - p.a);
    if (this.hold > 0) this.hold -= TICK; const kick = this.hold > 0;
    p.input = { x: d > 8 ? (dx / d) * k * flip : 0, y: d > 8 ? (dy / d) * k * flip : 0, a: wrap(p.a + clamp(turn, -11 * TICK, 11 * TICK)), kick, dash: this.dash }; this.dash = false;
  }

  think() {
    const { m, p } = this, b = m.ball, own = b.owner === null ? null : m.byId.get(b.owner), side = p.side, d = dirOf(side), mates = m.mates(side).filter((q) => q !== p && q.out <= 0), foes = m.mates(1 - side).filter((q) => q.out <= 0 && q.down <= 0); if (m.phase !== 'play') { this.goto = p; return; }
    this.extras(d, own, b);
    if (own === p) return this.carry(b, d, mates, foes);
    this.hold = 0; const spot = this.meet(b), rank = [p, ...mates].filter((q) => q.down <= 0).sort((q, r) => this.reach(q, spot) - this.reach(r, spot)), lead = rank[0] === p; this.aim = atan2(b.y - p.y, b.x - p.x);
    if (own && own.side === side) return this.support(own, d, mates, foes); // takım hücumda
    if (own?.keeper) { this.goto = { x: -d * (own.team === side ? -60 : 260) + (p.id % 2) * d * 160, y: ((p.id % 3) - 1) * 230 }; return; }
    if (lead) { // topa basan; bire bir kovalarken biraz geriden gelir
      this.goto = own ? { x: own.x + own.vx * 0.12 + cos(own.a) * 30, y: own.y + own.vy * 0.12 + sin(own.a) * 30 } : spot; const D = far(p, own ?? b);
      if (own && p.rest <= 0 && D < 135 && D > 52 && !(own.fx.yapisik > 0)) { const from = atan2(own.y - p.y, own.x - p.x), behind = cos(from - own.a) > 0.45, blind = !m.sees(own.x, own.y), near = abs(own.x - m.goalX(side)) < 420, urge = (behind ? (blind ? 0.16 : 0.012) : 0.055) + (near ? 0.045 : 0); if (m.rng() < urge * this.nerve) { this.goto = { x: own.x + own.vx * 0.16 + cos(own.a) * 26, y: own.y + own.vy * 0.16 + sin(own.a) * 26 }; this.dash = true; } }
      // Kaleye gelen sahipsiz topa vole
      if (!own && far(p, b) < 95 && d * p.x > FX - 520 && b.z < 50) { this.goal(d); this.hold = 0.24 + m.rng() * 0.12; }
      return;
    }
    // Öbürleri: biri kale yolunu kapar, kalanlar adam tutar
    const gx = m.goalX(side); if (rank[1] === p || rank.length <= 2) { const k = 0.5; this.goto = { x: b.x + (gx - b.x) * k, y: b.y * (1 - k * 0.8) }; } else { const man = foes.filter((q) => q !== own).sort((q, r) => abs(q.x - gx) - abs(r.x - gx))[0]; this.goto = man ? { x: man.x + (gx - man.x) * 0.16, y: man.y * 0.92 } : { x: gx * 0.6, y: 0 }; }
  }
  reach(q, s) { return hypot(q.x - s.x, q.y - s.y) + (q.bot ? 0 : -40); }
  // Topun gideceği yer
  meet(b) { const { p } = this; if (b.away > 0) return { x: clamp(b.x, -FX + 160, FX - 160) * 0.7, y: clamp(b.y, -FY + 130, FY - 130) * 0.7 }; let t = 0.05; for (; t < 1.5; t += 0.1) { const k = (1 - Math.exp(-0.75 * t)) / 0.75, x = b.x + b.vx * k, y = b.y + b.vy * k; if (hypot(x - p.x, y - p.y) < 320 * t + 30) return { x: clamp(x, -FX + 30, FX - 30), y: clamp(y, -FY + 30, FY - 30) }; } return { x: clamp(b.x + b.vx, -FX + 30, FX - 30), y: clamp(b.y + b.vy, -FY + 30, FY - 30) }; }

  goal(d) { const { m, p } = this, side = p.side, k = m.keepers[1 - side], half = m.mouth(1 - side) / 2 - 24, y = (k.y > p.y * 0.25 ? -1 : 1) * half * (0.5 + 0.5 * m.rng()), miss = (m.rng() + m.rng() - 1) * 0.13 * (1.6 - this.nerve); this.aim = atan2(y - p.y, d * FX - p.x) + miss; }
  carry(b, d, mates, foes) {
    const { m, p } = this, gx = d * FX, D = hypot(gx - p.x, p.y), press = foes.reduce((n, q) => min(n, far(p, q)), 999); if (this.hold > 0) return; // vuruşu sürüyor
    const lane = (x, y, wide = 46) => { const dx = x - p.x, dy = y - p.y, L = dx * dx + dy * dy || 1; return !foes.some((q) => { const t = ((q.x - p.x) * dx + (q.y - p.y) * dy) / L; return t > 0.02 && t < 1 && hypot(p.x + dx * t - q.x, p.y + dy * t - q.y) < (far(p, q) < 130 ? 48 : wide); }); };
    const asleep = m.keepers[1 - p.side].fx.uyku > 0 || m.foggy(gx - d * 40, 0, p.x, p.y), open = lane(gx, 0, D > 330 ? 27 : 36);
    if (d * p.x > 80 && D < (asleep ? 900 : 760) && abs(p.y) < 470 && open && m.rng() < (D < 460 ? 0.7 : 0.32) + (asleep ? 0.3 : 0) + (press < 90 ? 0.15 : 0)) { this.goal(d); this.hold = TAP + 0.05 + (FULL - TAP) * clamp((D - 120) / 620 + m.rng() * 0.3, 0.15, 1); this.goto = { x: p.x + d * 60, y: p.y }; return; }
    // Pas: sıkışınca ya da önde boş arkadaş varsa
    let best = null, top = press < 105 ? 0.1 : 0.55; for (const q of mates) { if (q.down > 0 || q.lock > 0.1) continue; const L = far(p, q); if (L < 130 || L > 900 || !lane(q.x + q.vx * 0.3, q.y + q.vy * 0.3)) continue; const space = foes.reduce((n, f) => min(n, far(q, f)), 400), s = (d * (q.x - p.x)) / 700 + space / 520 - L / 1900 + (q.bot ? 0 : 0.12); if (s > top) { top = s; best = q; } }
    if (best && p.held > 0.25 && m.rng() < 0.55) { this.aim = atan2(best.y + best.vy * 0.3 - p.y, best.x + best.vx * 0.3 - p.x); if (abs(wrap(this.aim - p.a)) < 0.4) this.hold = 0.07; return; }
    // Topla ilerler, rakipten kaçan yönü seçer
    let way = 0, good = -9; const to = atan2(clamp(-p.y * 0.5, -160, 160), gx - p.x); for (let i = -4; i <= 4; i++) { const a = to + i * 0.42, x = p.x + cos(a) * 130, y = p.y + sin(a) * 130; let s = cos(i * 0.42) * 0.9 - (fence(x, y, 40) ? 1.2 : 0); for (const q of foes) { const L = hypot(q.x + q.vx * 0.2 - x, q.y + q.vy * 0.2 - y); s -= max(0, 1 - L / 190) * 1.5; } if (s > good) { good = s; way = a; } }
    this.goto = { x: p.x + cos(way) * 150, y: p.y + sin(way) * 150 }; const f = foes.sort((q, r) => far(p, q) - far(p, r))[0]; this.aim = f && far(p, f) < 95 ? wrap(way + clamp(wrap(way - atan2(f.y - p.y, f.x - p.x)), -0.7, 0.7) * 0.8) : way; // topu rakibin öbür yanında tutar
  }
  support(own, d, mates, foes) {
    const { m, p } = this, line = mates.filter((q) => q !== own).filter((q) => q.id < p.id).length, base = [{ f: 250, y: own.y > 0 ? -230 : 230 }, { f: 90, y: own.y > 0 ? 250 : -250 }, { f: -230, y: -own.y * 0.3 }][line % 3], t = m.t * 0.6 + this.wander; let x = clamp(own.x + d * base.f, -FX + 160, FX - 130), y = clamp(base.y + sin(t) * 90 + own.y * 0.2, -FY + 70, FY - 70);
    for (const q of foes) { const L = hypot(q.x - x, q.y - y); if (L < 130) { y += sign(y - q.y || 1) * (130 - L); } } this.goto = { x, y }; this.aim = atan2(own.y - p.y, own.x - p.x);
  }
  // Meşale ve VAR
  extras(d, own, b) {
    const { m, p } = this, s = m.sides[p.team], humans = m.players.some((q) => !q.bot && q.team === p.team); if (p.side !== p.team) return; const attack = own?.side === p.side && d * own.x > FX - 640;
    if (s.fire >= 1 && !(humans && m.rng() < 0.985) && (attack || m.rng() < 0.01)) { const k = m.keepers[1 - p.side]; m.flare(p.id, k.x - d * 110, k.y + (own ? own.y * 0.15 : 0)); }
    const e = m.claim(p.team); if (e && !(humans && m.rng() < 0.98) && m.t - e.at > 0.7 && m.rng() < 0.08) m.review(p.id); void b;
  }
}
void BOX; void PI;
