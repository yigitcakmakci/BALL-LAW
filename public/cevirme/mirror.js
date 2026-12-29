// Kovalamacanın tarayıcıdaki kopyası. Sunucudaki geceyle aynı kodu ping kadar ileriden çalıştırır: kendi direksiyonumuz, çarpmalar ve
// çöken yolcular beklemeden görünür. Her kare gecenin bütün durumunu getirir, henüz işlenmemiş girdiler onun üstüne yeniden sürülür;
// aradaki fark göze çarpmadan erir. Kimin bindiğine, kimin yakalandığına ve yasalara sunucu karar verir.
import { TICK } from '../durak/bus.js';
import { openKeys, packKeys } from '../durak/frames.js';
import { Chase } from './chase.js';
const { abs, hypot, exp, max, min, sin, cos, atan2 } = Math;
const SNAP = 190, MELT = 11, wrap = (a) => atan2(sin(a), cos(a)); // bundan büyük fark ışınlanmadır (yola dönüş), yumuşatılmaz; farkın erime hızı
// Kendi başımıza gelenler hemen duyulur, sunucudan ikinci kez gelince atlanır
const OWN = new Set(['horn', 'wall', 'smash', 'crash', 'bump', 'cok', 'kalk', 'bos', 'olmaz']);

export class Mirror extends Chase {
  // info: odanın bilgisi { seed, crew, cop }, me: oyuncunun kimliği (gecede yoksa zabıtayı izler), send(k, list): girdileri yollar
  constructor(info, { rules, power, me, send }) {
    super({ crew: info.crew, cop: info.cop, seed: info.seed, rules, power }); const own = this.byId.get(me) ?? null;
    Object.assign(this, { wheels: [], events: [], own, eye: own ?? this.cop, send, n: 0, newest: -1, pending: [], batch: [], acc: 0, lately: new Map(), replaying: false, solo: 0 });
    for (const b of this.all()) Object.assign(b, { ox: b.x, oy: b.y, oa: b.a, X: b.x, Y: b.y, A: b.a, ex: 0, ey: 0, ea: 0 });
  }
  all() { return [...this.rides, ...this.cars]; }

  // --- sunucunun karesi ---

  frame(s) {
    for (const e of s.e) this.take(e);
    if (s.n <= this.newest) return; // geç kalan karenin yalnızca olayları işe yarar
    const fresh = this.newest < 0, { rides, cars, stops } = this; Object.assign(this, { newest: s.n, solo: 0, t: s.at, tick: s.n, wreck: new Set(s.wreck) }); if (!this.own) this.eye = rides[s.eye] ?? this.eye;
    s.stops.forEach((q, i) => Object.assign(stops[i], q)); this.gates = s.gates.map((g) => Object.assign(this.gates.find((o) => o.id === g.id) ?? {}, g));
    for (const b of this.all()) { b.wasX = b.x; b.wasY = b.y; b.wasA = b.a; }
    s.rides.forEach((q, i) => {
      const b = rides[i], { fx, rest, fined, ...more } = q; if (!b) return; Object.assign(b, more, { fx: Object.assign(b.fx, fx), safe: s.at + q.safe, keys: (q.input.boost ? 1 : 0) | (q.input.horn ? 2 : 0), gas: q.input.gas, brake: q.input.brake });
      b[b.cop ? 'gateAt' : 'duckAt'] = s.at + rest; b.tally[b.cop ? 'fined' : 'caught'] = fined; this.weigh(b); this.locate(b);
    });
    for (const q of s.cars) { const c = cars[q.id]; if (!c) continue; Object.assign(c, q); if (c.mode === 'lane') { c.calm = 0; this.place(c); } }
    // Sunucunun daha görmediği girdiler yeniden sürülür
    this.n = max(this.n, s.ack); this.pending = this.pending.filter((c) => c.n > s.ack); this.replaying = true; if (!s.still) for (const c of this.pending) this.advance(c.k); this.replaying = false;
    for (const b of this.all()) {
      if (fresh) { b.ex = b.ey = b.ea = 0; b.ox = b.x; b.oy = b.y; b.oa = b.a; continue; }
      b.ox += b.x - b.wasX; b.oy += b.y - b.wasY; b.oa += b.a - b.wasA; // adımın başı da birlikte kayar; yoksa iki adım arasında çizilen yer geriye sıçrar
      b.ex += b.wasX - b.x; b.ey += b.wasY - b.y; b.ea = wrap(b.ea + b.wasA - b.a); if (hypot(b.ex, b.ey) > SNAP) b.ex = b.ey = b.ea = 0;
    }
  }

  // Sunucunun olayı: kendi duyurduğumuz atlanır, kalanı ekrana gider
  take(e) { if (OWN.has(e.type) && this.own && (e.id === this.own.id || e.other === this.own.id) && !this.once(e)) return; this.events.push(e); }
  once(e) { const k = `${e.type}${e.car ?? e.prop ?? (e.other ? e.id + e.other : '')}`, last = this.lately.get(k); if (last !== undefined && abs(this.t - last) < 0.45) return false; this.lately.set(k, this.t); return true; }

  // --- kendi saatimiz ---

  // read(): basılı tuşlar
  update(dt, read) {
    if (this.newest < 0 || this.over) return; this.acc = min(this.acc + dt, 0.1);
    while (this.acc >= TICK) {
      this.acc -= TICK; for (const b of this.all()) { b.ox = b.x; b.oy = b.y; b.oa = b.a; }
      if (this.own) {
        const k = packKeys(read()); this.pending.push({ n: ++this.n, k }); if (this.pending.length > 60) this.pending.shift();
        this.batch.push(k); if (this.batch.length > 1) { this.send(this.n - this.batch.length + 1, this.batch); this.batch = []; } this.advance(k);
      } else if (++this.solo < 30) this.advance(null);
    }
    const melt = exp(-MELT * dt); for (const b of this.all()) { b.ex *= melt; b.ey *= melt; b.ea *= melt; }
  }
  // Çizilecek yerler: iki adım arası ve eriyen fark
  pose() {
    const k = this.over ? 1 : this.acc / TICK;
    for (const b of this.all()) { const dx = b.x - b.ox, dy = b.y - b.oy; if (abs(dx) + abs(dy) > 160) { b.X = b.x; b.Y = b.y; b.A = b.a; } else { b.X = b.ox + dx * k + b.ex; b.Y = b.oy + dy * k + b.ey; b.A = b.oa + wrap(b.a - b.oa) * k + b.ea; } }
  }

  advance(k) {
    this.t += TICK; this.tick++; if (k !== null) this.own.input = openKeys(k);
    this.moveCars(); if (this.t < 0) return; for (const b of this.rides) this.move(b); this.collide();
  }

  // --- kararı sunucuda olan her şey burada susar ---

  say(type, more) { const { own } = this; if (this.replaying || !own || !OWN.has(type) || (more.id !== own.id && more.other !== own.id)) return; const e = { type, ...more }; if (this.once(e)) this.events.push(e); }
  fire() {} swap() {} check() {} flee() { return false; } settle(c) { c.calm = 0.5; }
  // Çevirmeyi sunucu kurar; olmayacak yer beklemeden söylenir
  setGate(b) { if (this.t < b.gateAt || this.t < 0) return; const p = this.spot4(b); if (p.why) this.say('olmaz', { id: b.id, why: p.why }); }
}
