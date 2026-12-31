// Parti oyunlarının tarayıcıdaki kopyası. Öbürleri iki kare arasında kaydırılarak, ağ dalgası kadar geriden çizilir;
// kendi gövdemiz ise aynı adımla (glide) önceden yürür, sunucunun kesin yeri gelince arada kalan girdiler yeniden oynanır.
import { columns, openParti } from './frames.js';
import { TICK, openKeys, packKeys } from './table.js';
const { hypot, exp, min, max } = Math;
const BACK = 0.1, SNAP = 160, MELT = 12, KEEP = 12; // geriden izleme (sn), bundan büyük fark ışınlanmadır, farkın erimesi, saklanan kare

export class Mirror {
  // shape: tablolar, step(b, input): kendi gövdemizin adımı (yoksa önceden yürünmez), send(k, list): girdiler
  constructor({ shape, step = null, send }) { Object.assign(this, { shape, step, send, list: [], events: [], newest: -1, n: 0, waiting: [], batch: [], acc: 0, own: null, clock: null, now: null, ex: 0, ey: 0 }); }

  frame(s) {
    for (const e of s.e) this.events.push(e);
    if (s.n <= this.newest) return;
    this.newest = s.n;
    const body = openParti(this.shape, s.raw), snap = { at: s.at, ...body };
    this.list.push(snap); if (this.list.length > KEEP) this.list.shift();
    this.clock = this.clock === null || Math.abs(this.clock - s.at) > 0.5 ? s.at : this.clock + (s.at - this.clock) * 0.08;
    const me = body.me?.[0];
    if (!me) { this.own = null; return; }
    this.n = max(this.n, s.ack); this.waiting = this.waiting.filter((c) => c.n > s.ack);
    if (!this.step) { this.own = me; return; }
    const was = this.own, b = { ...me, fx: { ...me } };
    if (!s.still) for (const c of this.waiting) this.step(b, openKeys(c.k));
    if (was) { this.ex += was.x - b.x; this.ey += was.y - b.y; if (hypot(this.ex, this.ey) > SNAP) this.ex = this.ey = 0; }
    Object.assign(b, { ox: b.x, oy: b.y }); this.own = b;
  }

  // read(): { x, y, a, act }. live: tur oynanıyor mu
  update(dt, read, live) {
    if (this.clock !== null) this.clock += dt;
    this.acc = min(this.acc + dt, 0.1);
    while (this.acc >= TICK) {
      this.acc -= TICK; if (!this.own) continue;
      const k = packKeys(read()); this.batch.push(k); this.n++;
      this.waiting.push({ n: this.n, k }); if (this.waiting.length > 90) this.waiting.shift();
      if (this.batch.length > 1) { this.send(this.n - this.batch.length + 1, this.batch); this.batch = []; }
      if (this.step) { this.own.ox = this.own.x; this.own.oy = this.own.y; if (live) this.step(this.own, openKeys(k)); }
    }
    const k = exp(-MELT * dt); this.ex *= k; this.ey *= k;
    this.now = this.blend();
  }
  // Kendi gövdemizin çizileceği yer
  mine() { const b = this.own; if (!b) return null; if (!this.step) return b; const k = this.acc / TICK; return { ...b, x: b.ox + (b.x - b.ox) * k + this.ex, y: b.oy + (b.y - b.oy) * k + this.ey }; }

  blend() {
    const { list } = this; if (!list.length) return null;
    const at = this.clock - BACK; let i = list.length - 1; while (i > 0 && list[i - 1].at > at) i--;
    const b = list[i], a = list[i - 1]; if (!a) return b;
    const k = max(0, min(1, (at - a.at) / (b.at - a.at || 1))), out = { at: a.at + (b.at - a.at) * k };
    for (const name in this.shape) {
      const cols = columns(this.shape[name]).filter((c) => c.move), key = columns(this.shape[name])[0].name;
      if (!cols.length || name === 'me') { out[name] = b[name]; continue; }
      const was = new Map(a[name].map((r) => [r[key], r]));
      out[name] = b[name].map((r) => { const o = was.get(r[key]); if (!o || (r.x !== undefined && hypot(r.x - o.x, r.y - o.y) > SNAP)) return r; const m = { ...r }; for (const c of cols) m[c.name] = o[c.name] + (r[c.name] - o[c.name]) * k; return m; });
    }
    return out;
  }
}
