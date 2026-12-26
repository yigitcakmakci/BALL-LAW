// Düşeni tribün yakalar, tur bitene kadar elden ele taşır. Her sıçrayış bir seyirciden ötekine geçiştir.
import { ball } from './figures.js';

const { abs, atan2, hypot, max, min, sin, PI } = Math, TAU = PI * 2;
const FLY = 0.5, HOP = 0.46, STEP = 54, R = 25; // uçuş ve bir geçiş (sn), geçişin boyu
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const ease = (v) => { const k = max(0, min(1, v)); return k * k * (3 - 2 * k); };
// Üst tribün topu göğsünün önünde, ötekiler başının üstünde tutar: yukarıda ekrandan taşmasın
const high = (y, d) => 10 + 46 * ease((y / (d || 1) + 1) / 1.15);

export class Carry {
  constructor(onCatch = () => {}) { this.list = []; this.onCatch = onCatch; }

  // Tekrar başlarken: önceden düşenler tribünde kalır, o an arenada olanlar (inside) hariç
  join(other, inside) { this.list = other.list.filter((q) => !inside.includes(q.id)).map((q) => ({ ...q })); }

  add(id, x, y, vx, vy) {
    this.list = this.list.filter((q) => q.id !== id);
    this.list.push({ id, x, y, fx: x, fy: y, vx, vy, t: 0, at: null, hop: 0, roll: 0, way: 1, pose: [0, 0, 0] });
  }

  // lane: taşınılan yol (scenery.js). fans: tutanlar, party: tur bitti, havaya atarlar
  update(dt, lane, fans, party) {
    for (const q of this.list) {
      const was = q.t; q.t += dt;
      q.at ??= lane.near(q.fx + q.vx * 0.1, q.fy + q.vy * 0.1);
      if (was < FLY && q.t >= FLY) this.onCatch(q.id);
      if (q.t >= FLY) {
        q.hop += dt / (party ? 0.62 : HOP);
        while (q.hop >= 1) { q.hop -= 1; q.go = !party && !calm.matches && !this.blocked(q, lane); if (q.go) [q.from, q.at, q.way] = [q.at, ...lane.step(q.at, STEP * q.way, q.way)]; else q.from = q.at; }
      }
      const [x, y] = lane.at(q.at), d = hypot(x, y), k = ease(q.hop), [ax, ay] = q.from === undefined ? [x, y] : lane.at(q.from), px = ax + (x - ax) * k, py = ay + (y - ay) * k, up = high(py, d);
      if (q.t < FLY) { const u = q.t / FLY; q.pose = [q.fx + (x - q.fx) * u, q.fy + (y - up - q.fy) * u - 4 * 90 * u * (1 - u), 1 + 0.22 * sin(u * PI)]; q.roll += dt * 13; } else {
        const jump = calm.matches ? 0 : sin(q.hop * PI) * (party ? 54 : 15);
        q.pose = [px, py - up - jump, 1]; if (q.go) q.roll += dt * 2.6 * q.way; else q.roll += (TAU * Math.round(q.roll / TAU) - q.roll) * min(1, dt * 6);
        if (jump < 26) for (const f of fans) if (hypot(f.x - px, f.y - py) < 40) { f.hold = 1; f.reach = up + jump * 0.6; }
      }
    }
  }
  blocked(q, lane) { return this.list.some((o) => o !== q && o.t >= FLY && lane.ahead(q.at, o.at, q.way) < STEP * 1.7); }

  // color(id): rengi, label(id, x, y): adı yazar
  draw(ctx, color, label) {
    for (const q of this.list) {
      const [x, y, k] = q.pose, fly = q.t < FLY;
      const r = (fly ? 27 : R) * k;
      ctx.save(); ctx.translate(x, y); ctx.rotate(q.roll);
      if (!fly) { ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(0, 0, r + 4, 0, TAU); ctx.fill(); } // kalabalıkta seçilsin
      ball(ctx, 0, 0, r, color(q.id), { look: [0, fly ? 0 : -0.8] });
      ctx.restore();
      if (!fly) label(q.id, x, y - R);
    }
  }
}

// Taşıma yolu, ön sıranın üstünden geçer. Konum bir sayıdır: düz arenada açı, iki adada [ada, açı] birlikte tutulur
export function round(r, off) {
  const spot = (a) => { const d = r + off(a); return [Math.cos(a) * d, sin(a) * d]; }, turn = (a) => ((a % TAU) + TAU) % TAU;
  return { at: spot, near: (x, y) => atan2(y, x), step: (a, px, way) => [a + px / (r + off(a)), way], ahead: (a, b, way) => turn((b - a) * way) * r };
}
export function isles(x, r, off) {
  const END = PI * 0.72, code = (side, a) => side * 100 + a, open = (q) => [q > 0 ? 1 : -1, q - (q > 0 ? 100 : -100)];
  return {
    at: (q) => { const [side, a] = open(q), d = r + off(a); return [side * (x + Math.cos(a) * d), sin(a) * d]; },
    near: (px, py) => { const side = px > 0 ? 1 : -1; return code(side, max(-END, min(END, atan2(py, side * px - x)))); },
    step: (q, px, way) => { const [side, a] = open(q), b = a + px / (r + off(a)); return abs(b) > END ? [q, -way] : [code(side, b), way]; }, // uçta geri döner
    ahead: (p, q, way) => { const [s, a] = open(p), [z, b] = open(q), d = (b - a) * way * r; return s !== z || d < 0 ? Infinity : d; },
  };
}
