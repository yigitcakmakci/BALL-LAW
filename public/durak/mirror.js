// Yarışın tarayıcıdaki kopyası. Sunucudaki yarışla aynı kodu ping kadar ileriden çalıştırır: kendi direksiyonumuz,
// çarptığımız araç ve karşıdan gelen trafik aynı anda, beklemeden görünür. Her karede sunucunun kesin durumu alınır,
// henüz işlenmemiş girdiler onun üstüne yeniden sürülür; aradaki fark göze çarpmadan erir.
import { TICK } from './bus.js';
import { CLOSING } from './rules.js';
import { Race, ZONE, SLOW } from './race.js';
import { openKeys, packKeys } from './frames.js';
const { abs, hypot, exp, max, min, sin, cos, atan2 } = Math;
const SNAP = 190, MELT = 11, wrap = (a) => atan2(sin(a), cos(a)); // bundan büyük fark ışınlanmadır (yer değiştirme), yumuşatılmaz; farkın erime hızı
// Kendi başımıza gelenler hemen duyulur, sunucudan ikinci kez gelince atlanır
const OWN = new Set(['horn', 'boost', 'curb', 'smash', 'wall', 'crash', 'bump']);

export class Mirror extends Race {
  // info: odanın bilgisi { seed, crew, wreck, folk, riders }, me: oyuncunun kimliği (yarışta değilse öndekini izler), send(k, list): girdileri yollar
  constructor(info, { rules, power, me, send }) {
    super({ crew: info.crew, rules, seed: info.seed, power });
    Object.assign(this, { drivers: [], own: this.byId.get(me) ?? null, eye: this.byId.get(me) ?? this.buses[0], send, n: 0, newest: -1, pending: [], batch: [], acc: 0, sure: new Set(info.wreck), run: new Set(), lately: new Map(), replaying: false, solo: 0 });
    this.wreck = new Set(info.wreck); info.folk.forEach((l, i) => { this.stops[i].folk = l.map(rider); }); info.riders.forEach((l, i) => this.carry(this.buses[i], l));
    for (const c of this.cars) c.mode = 'gone'; for (const b of this.all()) Object.assign(b, { ox: b.x, oy: b.y, oa: b.a, X: b.x, Y: b.y, A: b.a, ex: 0, ey: 0, ea: 0 });
  }
  all() { return [...this.buses, ...this.cars]; }
  carry(b, list) { b.riders = list.map((q) => Object.assign(b.riders.find((r) => r.skin === q[0]) ?? {}, rider(q))); b.load = b.riders.length; }

  // --- sunucunun karesi ---

  frame(s) {
    for (const e of s.e) this.take(e);
    if (s.n <= this.newest) return; // geç kalan karenin yalnızca olayları işe yarar
    const fresh = this.newest < 0; this.newest = s.n; this.solo = 0; this.t = s.at; this.tick = s.n; this.eye = this.own ?? this.buses[s.eye] ?? this.eye;
    s.buses.forEach((q, i) => { const b = this.buses[i], { fx } = b; Object.assign(b, q, { fx: Object.assign(fx, q.fx), keys: (q.input.boost ? 1 : 0) | (q.input.horn ? 2 : 0), gas: q.input.gas, brake: q.input.brake, wasX: b.x, wasY: b.y, wasA: b.a }); if (q.rank === 1) this.closeAt = q.done + CLOSING; });
    const seen = new Set();
    for (const q of s.cars) {
      const c = this.cars[q.id]; if (!c) continue; seen.add(c); c.wasX = c.mode === 'gone' ? null : c.x; c.wasY = c.y; c.wasA = c.a; Object.assign(c, q);
      if (c.mode === 'lane') { const p = this.road.at(c.s, c.off); c.x = p.x; c.y = p.y; c.a = p.a + (c.dir < 0 ? Math.PI : 0) + c.da; c.w = 0; c.calm = 0; c.vx = cos(p.a) * c.v * c.dir; c.vy = sin(p.a) * c.v * c.dir; }
    }
    for (const c of this.cars) if (!seen.has(c)) c.mode = 'gone';
    this.lanes = [1, -1].map((dir) => this.cars.filter((c) => c.dir === dir && c.mode !== 'gone').sort((a, b) => (a.s - b.s) * dir));
    // Sunucunun daha görmediği girdiler yeniden sürülür
    this.n = max(this.n, s.ack); this.pending = this.pending.filter((c) => c.n > s.ack); this.replaying = true; this.run = new Set(this.sure);
    if (!s.still) for (const c of this.pending) this.advance(c.k); this.replaying = false;
    for (const b of this.all()) {
      if (b.wasX == null || b.mode === 'gone' || fresh) { b.ex = b.ey = b.ea = 0; b.ox = b.x; b.oy = b.y; b.oa = b.a; b.wasX = null; continue; }
      b.ox += b.x - b.wasX; b.oy += b.y - b.wasY; b.oa += b.a - b.wasA; // adımın başı da birlikte kayar; yoksa iki adım arasında çizilen yer geriye sıçrar
      b.ex += b.wasX - b.x; b.ey += b.wasY - b.y; b.ea = wrap(b.ea + b.wasA - b.a); b.wasX = null; if (hypot(b.ex, b.ey) > SNAP) b.ex = b.ey = b.ea = 0;
    }
  }

  // Sunucunun olayı: listeler yerine konur, kendi duyurduğumuz atlanır, kalanı ekrana gider
  take(e) {
    if (e.type === 'folk') { this.stops[e.stop].folk = e.list.map(rider); return; }
    if (e.type === 'riders') { this.carry(this.byId.get(e.id), e.list); return; }
    if (e.type === 'smash') { this.sure.add(e.prop); this.wreck.add(e.prop); }
    if (e.type === 'gate') this.broken = max(this.broken, this.t + 6);
    if (e.type === 'lead') this.first = this.byId.get(e.id);
    if (OWN.has(e.type) && this.own && (e.id === this.own.id || e.other === this.own.id) && !this.once(e)) return;
    this.events.push(e);
  }
  once(e) { const k = `${e.type}${e.car ?? e.prop ?? (e.other ? e.id + e.other : '')}`, last = this.lately.get(k); if (last !== undefined && abs(this.t - last) < 0.45) return false; this.lately.set(k, this.t); return true; }

  // --- kendi saatimiz ---

  // read(): basılı tuşlar
  update(dt, read) {
    if (this.newest < 0 || this.over) return; this.acc = min(this.acc + dt, 0.1);
    while (this.acc >= TICK) {
      this.acc -= TICK; for (const b of this.all()) { b.ox = b.x; b.oy = b.y; b.oa = b.a; }
      if (this.own) {
        const k = this.own.done === null ? packKeys(read()) : 0; this.pending.push({ n: ++this.n, k }); if (this.pending.length > 60) this.pending.shift();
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
    const was = this.t; this.t += TICK; this.tick++; if (k !== null) { const b = this.own, keys = openKeys(k); if (keys.gas && !b.input.gas) b.gasAt = this.t; b.input = keys; }
    this.moveCars(); if (this.t < 0) return;
    if (was < 0 && this.own?.input.gas && this.own.gasAt > -0.45) { this.own.boost = 0.7; this.say('boost', { id: this.own.id, launch: true }); }
    for (const b of this.buses) this.moveBus(b); this.collide();
  }

  // --- kararı sunucuda olan her şey burada susar ---

  say(type, more) { const { own } = this; if (this.replaying || !own || !OWN.has(type) || (more.id !== own.id && more.other !== own.id)) return; const e = { type, ...more }; if (this.once(e)) this.events.push(e); }
  fire() {} finish() {} flee() { return false; } move(c) { c.mode = 'gone'; }
  gone(q) { return this.replaying ? this.run.has(q.id) : this.wreck.has(q.id); }
  topple(b, q) { this.run.add(q.id); this.wreck.add(q.id); }
  board(b) { const q = this.stops.find((s) => !s.last && abs(b.s - s.s) <= ZONE); b.at = q && b.main && b.off >= 0 ? q.i : null; if (b.at === null || abs(b.f) > SLOW) b.door = false; }
}
const rider = ([skin, to, sour]) => ({ skin, to, sour: !!sour });
