// Parti oyunlarının tarayıcıdaki kopyası. Öbürleri iki kare arasında kaydırılarak, ağ dalgası kadar geriden çizilir;
// kendi gövdemiz ise aynı adımla (glide) önceden yürür, sunucunun kesin yeri gelince arada kalan girdiler yeniden oynanır.
// Tur bitince ('bitis' olayı) sunucu tuş dinlemez: kendi gövdemiz de ötekilerle aynı ağırlaşan saate geçer, olaylar o saati bekler.
import { columns, openParti } from './frames.js';
import { TICK, openKeys, packKeys } from './table.js';
const { hypot, exp, min, max } = Math;
const BACK = 0.1, SNAP = 160, MELT = 12, KEEP = 12, SLOW = 0.6; // geriden izleme (sn), bundan büyük fark ışınlanmadır, farkın erimesi, saklanan kare, son anda saatin hızı

export class Mirror {
  // shape: tablolar, step(b, input): kendi gövdemizin adımı (yoksa önceden yürünmez), send(k, list): girdiler
  constructor({ shape, step = null, send }) { Object.assign(this, { shape, step, send, list: [], events: [], newest: -1, n: 0, waiting: [], batch: [], acc: 0, cut: null, held: [], own: null, clock: null, now: null, ex: 0, ey: 0 }); }

  frame(s) {
    for (const e of s.e) { if (this.cut) this.held.push({ at: s.at, e }); else this.events.push(e); if (e.type === 'bitis') this.cut = { from: this.mine() }; }
    if (s.n <= this.newest) return;
    this.newest = s.n;
    const body = openParti(this.shape, s.raw), snap = { at: s.at, ...body };
    this.list.push(snap); if (this.list.length > KEEP) this.list.shift();
    this.clock = this.clock === null || Math.abs(this.clock - s.at) > (this.cut ? 1 : 0.5) ? s.at : this.cut ? this.clock : this.clock + (s.at - this.clock) * 0.08;
    const me = body.me?.[0];
    if (!me) { this.own = null; return; }
    this.n = max(this.n, s.ack); this.waiting = this.waiting.filter((c) => c.n > s.ack);
    if (!this.step || this.cut) { this.own = this.step ? { ...me, fx: me, ox: me.x, oy: me.y } : me; return; }
    const was = this.own, b = { ...me, fx: { ...me } };
    if (!s.still) for (const c of this.waiting) this.step(b, openKeys(c.k));
    const old = this.list.at(-2)?.me?.[0], far = old && hypot(me.x - old.x, me.y - old.y) < SNAP ? SNAP * 5 : SNAP; // sunucuda sıçramadıysa ışınlanma değil, geç gelen savrulmadır: erir
    if (was) { this.ex += was.x - b.x; this.ey += was.y - b.y; if (hypot(this.ex, this.ey) > far) this.ex = this.ey = 0; }
    Object.assign(b, { ox: b.x, oy: b.y }); this.own = b;
  }

  // read(): { x, y, a, act }. live: tur oynanıyor mu
  update(dt, read, live) {
    if (this.clock !== null) this.clock += dt * (this.cut ? max(0, min(1, SLOW + (this.list.at(-1).at - this.clock) * 1.6)) : 1); // ağır saat çeyrek saniyeden çok geri kalmaz
    this.acc = min(this.acc + dt, 0.1);
    while (this.acc >= TICK) {
      this.acc -= TICK; if (!this.own) continue;
      const k = this.cut ? 0 : packKeys(read()); this.batch.push(k); this.n++;
      this.waiting.push({ n: this.n, k }); if (this.waiting.length > 90) this.waiting.shift();
      if (this.batch.length > 1) { this.send(this.n - this.batch.length + 1, this.batch); this.batch = []; }
      if (this.step && !this.cut) { this.own.ox = this.own.x; this.own.oy = this.own.y; if (live) this.step(this.own, openKeys(k)); }
    }
    const k = exp(-MELT * dt); this.ex *= k; this.ey *= k;
    this.now = this.blend(); if (!this.cut) return;
    while (this.held.length && this.held[0].at <= this.clock - BACK) this.events.push(this.held.shift().e);
    const { from } = this.cut, m = this.now?.me?.[0]; if (!from || !m || !this.step) return; this.cut.from = null; this.ex = from.x - m.x; this.ey = from.y - m.y; if (hypot(this.ex, this.ey) > SNAP) this.ex = this.ey = 0;
  }
  // Kendi gövdemizin çizileceği yer
  mine() { const b = this.own; if (!b) return null; if (!this.step) return b; if (this.cut && !this.cut.from && this.now?.me?.[0]) { const [m] = this.now.me; return { ...m, fx: m, x: m.x + this.ex, y: m.y + this.ey }; } const k = this.acc / TICK; return { ...b, x: b.ox + (b.x - b.ox) * k + this.ex, y: b.oy + (b.y - b.oy) * k + this.ey }; }

  blend() {
    const { list } = this; if (!list.length) return null;
    const at = this.clock - BACK; let i = list.length - 1; while (i > 0 && list[i - 1].at > at) i--;
    const b = list[i], a = list[i - 1]; if (!a) return b;
    const k = max(0, min(1, (at - a.at) / (b.at - a.at || 1))), out = { at: a.at + (b.at - a.at) * k };
    for (const name in this.shape) {
      if (name === 'me' && this.cut && a.me[0] && b.me[0]) { const o = a.me[0], m = { ...b.me[0] }; if (hypot(m.x - o.x, m.y - o.y) < SNAP) for (const c of columns(this.shape.me)) if (c.move) m[c.name] = o[c.name] + (m[c.name] - o[c.name]) * k; out.me = [m]; continue; }
      const cols = columns(this.shape[name]).filter((c) => c.move), key = columns(this.shape[name])[0].name;
      if (!cols.length || name === 'me') { out[name] = b[name]; continue; }
      const was = new Map(a[name].map((r) => [r[key], r]));
      out[name] = b[name].map((r) => { const o = was.get(r[key]); if (!o || (r.x !== undefined && hypot(r.x - o.x, r.y - o.y) > SNAP)) return r; const m = { ...r }; for (const c of cols) m[c.name] = o[c.name] + (r[c.name] - o[c.name]) * k; return m; });
    }
    return out;
  }
}
