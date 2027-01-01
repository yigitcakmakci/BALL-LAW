// Düşen önce boşlukta asılı kalır, sonra tribün onu yakalar, tur bitene kadar elden ele taşır. Her sıçrayış bir seyirciden ötekine geçiştir.
import { eyes } from './face.js';

const { abs, atan2, exp, hypot, max, min, sin, PI } = Math, TAU = PI * 2;
const FLY = 0.5, HOP = 0.46, STEP = 54, R = 25; // uçuş ve bir geçiş (sn), geçişin boyu
const DOWN = 0.13; // asılıyken bu ana kadar aşağı, sonra ekrana bakar
export const HANG = 0.34, CATCH = HANG + FLY; // düşüşten sonra gidene ve yakalanana kadar geçen süre (sn)
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const ease = (v) => { const k = max(0, min(1, v)); return k * k * (3 - 2 * k); };
// Üst tribün topu göğsünün önünde, ötekiler başının üstünde tutar: yukarıda ekrandan taşmasın
const high = (y, d) => 10 + 46 * ease((y / (d || 1) + 1) / 1.15);

export class Carry {
  constructor(onCatch = () => {}, onLeave = () => {}) { this.list = []; this.onCatch = onCatch; this.onLeave = onLeave; }

  // Tekrar başlarken: önceden düşenler tribünde kalır, o an arenada olanlar (inside) hariç
  join(other, inside) { this.list = other.list.filter((q) => !inside.includes(q.id)).map((q) => ({ ...q })); }

  // r: düştüğü andaki boyu, out: boşlukta asılı kalacağı yer, by: iten
  add(id, x, y, vx, vy, { r = 27, out = [x, y], by = null } = {}) {
    this.list = this.list.filter((q) => q.id !== id);
    let [fx, fy] = out; const tx = y - fy, ty = fx - x, l = hypot(tx, ty) || 1; // kenar boyunca yön
    for (const o of this.list) { // yan yana asılı kalırlar, biri ötekini örtmez
      const near = o.t < HANG && r + o.r + 6 - hypot(fx - o.fx, fy - o.fy); if (!(near > 0)) continue;
      const way = (fx - o.fx) * tx + (fy - o.fy) * ty < 0 ? -1 : 1, along = abs((fx - o.fx) * tx + (fy - o.fy) * ty) / l, gap = (r + o.r + 6 - along) * way;
      fx += (tx / l) * gap; fy += (ty / l) * gap;
    }
    this.list.push({ id, x, y, fx, fy, vx, vy, r, by, t: 0, at: null, hop: 0, roll: 0, way: 1, pose: [x, y, r] });
  }
  hanging(id) { return this.list.some((q) => (id === undefined || q.id === id) && q.t < HANG); } // id verilmezse herhangi biri
  where(id) { return this.list.find((q) => q.id === id)?.pose; }

  // lane: taşınılan yol (scenery.js). fans: tutanlar, party: tur bitti, havaya atarlar
  update(dt, lane, fans, party) {
    for (const q of this.list) {
      const was = q.t; q.t += dt;
      if (q.t < HANG) { const k = 1 - exp(-q.t / 0.05), sink = ease((q.t - HANG + 0.07) / 0.07); q.pose = [q.x + (q.fx - q.x) * k, q.y + (q.fy - q.y) * k + sink * 9, q.r]; continue; }
      if (was < HANG) this.onLeave(q);
      q.at ??= this.spot(lane.near(q.fx + q.vx * 0.1, q.fy + q.vy * 0.1), lane);
      if (was < CATCH && q.t >= CATCH) this.onCatch(q.id);
      if (q.t >= CATCH) {
        q.hop += dt / (party ? 0.62 : HOP);
        while (q.hop >= 1) { q.hop -= 1; q.go = !party && !calm.matches && !this.blocked(q, lane); if (q.go) [q.from, q.at, q.way] = [q.at, ...lane.step(q.at, STEP * q.way, q.way)]; else q.from = q.at; }
      }
      const [x, y] = lane.at(q.at), d = hypot(x, y), k = ease(q.hop), [ax, ay] = q.from === undefined ? [x, y] : lane.at(q.from), px = ax + (x - ax) * k, py = ay + (y - ay) * k, up = high(py, d);
      if (q.t < CATCH) { const u = (q.t - HANG) / FLY; q.pose = [q.fx + (x - q.fx) * u, q.fy + 9 + (y - up - q.fy - 9) * u - 4 * 90 * u * (1 - u), (q.r + (R - q.r) * u) * (1 + 0.22 * sin(u * PI))]; if (!calm.matches) q.roll += dt * 13; } else {
        const jump = calm.matches ? 0 : sin(q.hop * PI) * (party ? 54 : 15);
        q.pose = [px, py - up - jump, R]; if (q.go) q.roll += dt * 2.6 * q.way; else q.roll += (TAU * Math.round(q.roll / TAU) - q.roll) * min(1, dt * 6);
        if (jump < 26) for (const f of fans) if (hypot(f.x - px, f.y - py) < 40) { f.hold = 1; f.reach = up + jump * 0.6; }
      }
    }
  }
  blocked(q, lane) { return this.list.some((o) => o !== q && o.t >= CATCH && lane.ahead(q.at, o.at, q.way) < STEP * 1.7); }
  // Birlikte düşenler aynı ele inmesin
  spot(at, lane) {
    const taken = this.list.filter((o) => o.at !== null).map((o) => lane.at(o.at));
    for (let i = 0; i < 8; i++) { const [x, y] = lane.at(at); if (!taken.some(([a, b]) => hypot(a - x, b - y) < STEP)) break; [at] = lane.step(at, STEP, 1); }
    return at;
  }

  // color(id): rengi, label(id, x, y): adı yazar
  draw(ctx, color, label) {
    for (const q of this.list) {
      const [x, y, r] = q.pose, still = q.t < HANG, held = q.t >= CATCH;
      ctx.save(); ctx.translate(x, y); ctx.rotate(q.roll);
      if (held) { ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(0, 0, r + 4, 0, TAU); ctx.fill(); } // kalabalıkta seçilsin
      if (still) { const k = ease((q.t - HANG + 0.07) / 0.07) * 0.14; ctx.scale(1 - k, 1 + k); }
      ctx.fillStyle = color(q.id); ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.fill();
      if (q.t < DOWN) eyes(ctx, r, [0, 1]); else if (!held) eyes(ctx, r, [0, 0], { front: true, wide: ease((q.t - DOWN) / 0.07) }); else eyes(ctx, r, [0, -0.8]);
      ctx.restore();
      if (held || still) label(q.id, x, y - r);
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
