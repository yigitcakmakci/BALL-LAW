// Yarışın tarayıcıdaki kopyası. Sunucudaki yarışla aynı kodu ping kadar ileriden çalıştırır: kendi direksiyonumuz, kovamız ve
// yoldaki parçalar beklemeden işler. Her kare yarışın bütün durumunu getirir, henüz işlenmemiş girdiler onun üstüne yeniden sürülür;
// aradaki fark göze çarpmadan erir. Kimin vardığına ve kimin havaya kalktığına sunucu karar verir.
import { TICK } from '../durak/bus.js';
import { openKeys, packKeys } from '../durak/frames.js';
import { land } from './bucket.js';
import { CLOSING, Race } from './race.js';
const { abs, hypot, exp, max, min, sin, cos, atan2, floor } = Math;
const SNAP = 190, MELT = 11, wrap = (a) => atan2(sin(a), cos(a)); // bundan büyük fark ışınlanmadır (yola dönüş), yumuşatılmaz; farkın erime hızı
// Kendi başımıza gelenler hemen duyulur, sunucudan ikinci kez gelince atlanır
const OWN = new Set(['horn', 'wall', 'smash', 'bump', 'usta', 'kondu', 'savur', 'bos', 'doldu', 'moloz', 'is', 'tur', 'turbo']);

export class Mirror extends Race {
  // info: odanın bilgisi { seed, clock, crew, works }, me: oyuncunun kimliği (yarışta değilse öndekini izler), send(k, list): girdileri yollar
  constructor(info, { me, send }) {
    super({ crew: info.crew, works: info.works, seed: info.seed, clock: info.clock }); const own = this.byId.get(me) ?? null;
    Object.assign(this, { own, eye: own ?? this.rigs[0], send, n: 0, newest: -1, pending: [], batch: [], acc: 0, heard: new Map(), replaying: false, solo: 0 });
    for (const b of this.rigs) Object.assign(b, { ox: b.x, oy: b.y, oa: b.a, X: b.x, Y: b.y, A: b.a, ex: 0, ey: 0, ea: 0 });
  }

  // --- sunucunun karesi ---

  frame(s) {
    for (const e of s.e) this.take(e);
    if (s.n <= this.newest) return; // geç kalan karenin yalnızca olayları işe yarar
    const fresh = this.newest < 0, { works, road, rigs } = this, who = (i) => rigs[i]?.id; Object.assign(this, { newest: s.n, solo: 0, t: s.at, tick: s.n, clock: s.clock }); if (!this.own) this.eye = rigs[s.eye] ?? this.eye;
    works.forEach((p, i) => { const q = s.works[i]; if (!q) return; p.cover = q.cover ? s.clock + q.cover : 0; p.broke = { [-1]: q.broke[0] ? s.clock + q.broke[0] : 0, 1: q.broke[1] ? s.clock + q.broke[1] : 0 }; });
    this.heaps.forEach((q, i) => { q.ready = s.at + (s.heaps[i] || -9); }); this.wreck = new Set(s.wreck); this.rubble = s.rubble.map((q) => ({ ...q, by: who(q.by) })); this.lumps = s.lumps.map((q) => ({ ...q, by: who(q.by) }));
    s.rigs.forEach((q, i) => {
      const b = rigs[i], { fx } = b, { hold, free, ramp, ...rest } = q; if (!b) return; Object.assign(b, { wasX: b.x, wasY: b.y, wasA: b.a }, rest, { fx: Object.assign(fx, q.fx), cool: s.at + q.cool, safe: s.at + q.safe, from: ramp ? max(1, b.from) : 0, s: road.mod(q.run), keys: (q.input.act ? 1 : 0) | (q.input.horn ? 2 : 0), gas: q.input.gas, brake: q.input.brake });
      for (const [k, j] of hold) b[k] = works[j] ?? null; if (!b.up) b.lift = 0; works.forEach((p, j) => { b.lately.set(p, road.gap(p.s, b.s)); b.free.set(p, free[j] ? s.at + free[j] : -9); });
      const at = road.locate(b.x, b.y, b.s, (b.spot ??= {})); Object.assign(b, { off: at.off, half: at.half, ra: at.a, zone: at.zone }); if (q.rank === 1) this.closeAt = q.done + CLOSING;
    });
    // Sunucunun daha görmediği girdiler yeniden sürülür
    this.n = max(this.n, s.ack); this.pending = this.pending.filter((c) => c.n > s.ack); this.replaying = true; if (!s.still) for (const c of this.pending) this.advance(c.k); this.replaying = false;
    for (const b of rigs) {
      if (fresh || b.wasX == null) { b.ex = b.ey = b.ea = 0; b.ox = b.x; b.oy = b.y; b.oa = b.a; b.wasX = null; continue; }
      b.ox += b.x - b.wasX; b.oy += b.y - b.wasY; b.oa += b.a - b.wasA; // adımın başı da birlikte kayar; yoksa iki adım arasında çizilen yer geriye sıçrar
      b.ex += b.wasX - b.x; b.ey += b.wasY - b.y; b.ea = wrap(b.ea + b.wasA - b.a); b.wasX = null; if (hypot(b.ex, b.ey) > SNAP) b.ex = b.ey = b.ea = 0;
    }
  }

  // Sunucunun olayı: kendi duyurduğumuz atlanır, kalanı ekrana gider
  take(e) {
    const b = this.byId.get(e.id), { own } = this; if (e.work !== undefined) e.work = this.works.find((p) => p.id === e.work) ?? null; if (e.work === null) return;
    if (e.type === 'lead') this.first = b; if (e.type === 'back' && b) b.up = null;
    if (OWN.has(e.type) && own && (e.id === own.id || e.other === own.id) && !this.once(e)) return;
    if (b && (b !== own || e.type === 'devir') && ['savur', 'devir', 'bos'].includes(e.type)) b.act = { kind: e.type === 'savur' && e.back ? 'dok' : e.type, t: this.t }; // kolunun hareketi
    this.events.push(e);
  }
  once(e) { const k = `${e.type}${e.prop ?? e.what ?? e.word ?? e.lap ?? (e.other ? e.id + e.other : '')}${e.work?.id ?? ''}`, last = this.heard.get(k); if (last !== undefined && abs(this.t - last) < 0.45) return false; this.heard.set(k, this.t); return true; }

  // --- kendi saatimiz ---

  // read(): basılı tuşlar
  update(dt, read) {
    if (this.newest < 0 || this.over) return; this.acc = min(this.acc + dt, 0.1);
    while (this.acc >= TICK) {
      this.acc -= TICK; for (const b of this.rigs) { b.ox = b.x; b.oy = b.y; b.oa = b.a; }
      if (this.own) {
        const k = this.own.done === null ? packKeys(read()) : 0; this.pending.push({ n: ++this.n, k }); if (this.pending.length > 60) this.pending.shift();
        this.batch.push(k); if (this.batch.length > 1) { this.send(this.n - this.batch.length + 1, this.batch); this.batch = []; } this.advance(k);
      } else if (++this.solo < 30) this.advance(null);
    }
    const melt = exp(-MELT * dt); for (const b of this.rigs) { b.ex *= melt; b.ey *= melt; b.ea *= melt; }
  }
  // Çizilecek yerler: iki adım arası ve eriyen fark
  pose() {
    const k = this.over ? 1 : this.acc / TICK;
    for (const b of this.rigs) { const dx = b.x - b.ox, dy = b.y - b.oy; if (abs(dx) + abs(dy) > 160) { b.X = b.x; b.Y = b.y; b.A = b.a; } else { b.X = b.ox + dx * k + b.ex; b.Y = b.oy + dy * k + b.ey; b.A = b.oa + wrap(b.a - b.oa) * k + b.ea; } }
  }

  advance(k) {
    const was = this.t, { own } = this; this.t += TICK; this.tick++; this.clock += TICK;
    if (k !== null && own.done === null) { const keys = openKeys(k); keys.act = keys.boost; if (keys.gas && !own.input.gas) own.gasAt = this.t; own.input = keys; } // varan kepçeyi sunucudaki operatör sürer
    if (this.t < 0) return; if (was < 0 && own?.input.gas && own.gasAt > -0.45) { own.boost = 0.6; this.say('turbo', { id: own.id }); }
    for (const b of this.rigs) this.move(b); land(this); this.collide();
  }

  // --- kararı sunucuda olan her şey burada susar ---

  say(type, more) { const { own } = this; if (this.replaying || !own || !OWN.has(type) || (more.id !== own.id && more.other !== own.id)) return; const e = { type, ...more }; if (this.once(e)) this.events.push(e); }
  caught(b, p, what) { this.note(what, b, p); }
  count() {} finish() {} back() {} heave() {}
}
