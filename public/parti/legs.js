// Botların yürüyüşü
import { packKeys } from './table.js';
const { hypot, PI, cos, sin } = Math;

// Bir gövdeyi yere götürür: klavyeyle yürüyen gibi sekiz yöne gider, arada durup yön düzeltir
export class Legs {
  constructor(rng, speed) { Object.assign(this, { rng, speed, dir: 0, until: 0, stuck: 0, x: 0, y: 0 }); }
  toward(b, x, y, t, near = 20) {
    const dx = x - b.x, dy = y - b.y; if (hypot(dx, dy) < near) { this.dir = null; return 0; }
    if (t > this.until || this.dir === null) {
      const moved = hypot(b.x - this.x, b.y - this.y), slow = this.dir !== null && t - this.since > 0.2 && moved < (t - this.since) * this.speed * 0.3; this.x = b.x; this.y = b.y; this.since = t;
      const want = Math.atan2(dy, dx); this.dir = (Math.round(want / (PI / 4) + (this.rng() - 0.5) * 0.35) * PI) / 4;
      if (slow) this.dir += (this.rng() < 0.5 ? 1 : -1) * PI / 2;
      this.until = t + (slow ? 0.55 : 0.18 + this.rng() * 0.45);
    }
    return packKeys({ x: cos(this.dir), y: sin(this.dir) });
  }
}
