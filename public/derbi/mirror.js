// Derbinin tarayıcıdaki kopyası. Sunucudaki maçla aynı kuralları ping kadar ileriden çalıştırır: kendi koşumuz, vuruşumuz
// ve kaymamız beklemeden görünür. Her karede sunucunun kesin durumu alınır, henüz işlenmemiş girdiler üstüne yeniden
// oynanır; aradaki fark göze çarpmadan erir. Kurtarış, faul, yasa ve gol kararı yalnızca sunucudadır.
import { BALL, BAR, FX, TICK, dirOf } from './rules.js';
import { Match, clamp, wrap } from './match.js';
import { openMove, packMove } from './frames.js';
const { hypot, exp, abs, min, max } = Math;
const MELT = 11, ROLL = 17; // oyuncuların ve topun farkı ne hızla erir
const SNAP = 190, LEAP = 420; // bundan büyük fark ışınlanmadır, yumuşatılmaz
// Kendi yaptıklarımız hemen duyulur, sunucudan ikinci kez gelince atlanır
const OWN = new Set(['kick', 'slide', 'steal', 'fall', 'poke', 'start']);

export class Mirror extends Match {
  // info: odanın bilgisi (server/derbi.js, state), me: oyuncunun kimliği (sahada değilse izler), send(k, list): girdileri yollar
  constructor(info, { rules, me, send }) {
    super({ crew: info.crew, rules, score: info.score, first: info.first, at: info.at });
    Object.assign(this, { bots: [], own: this.byId.get(me) ?? null, send, n: 0, newest: -1, waiting: [], batch: [], acc: 0, lately: new Map(), replaying: false, solo: 0, all: [...this.players, ...this.keepers] });
    for (const b of this.bodies()) this.seat(b);
  }
  bodies() { return [...this.players, ...this.keepers, this.ref, ...this.balls]; }
  seat(b) { Object.assign(b, { ox: b.x, oy: b.y, oz: b.z ?? 0, X: b.x, Y: b.y, Z: b.z ?? 0, ex: 0, ey: 0, ez: 0, wasX: null }); if (b.a !== undefined) b.A = b.a; }

  // --- sunucunun karesi ---

  frame(s) {
    if (s.n > this.newest) this.load(s); // geç kalan karenin yalnızca olayları işe yarar
    for (const e of s.e) this.hear(e);
  }
  load(s) {
    const fresh = this.newest < 0, { all, ref } = this, id = (i) => all[i]?.id ?? null;
    this.newest = s.n; this.solo = 0; this.t = s.at; this.tick = s.n; this.phase = s.phase; this.left = s.left; this.live = s.live; s.sides.forEach((q, i) => Object.assign(this.sides[i], q));
    for (const b of this.bodies()) { b.wasX = b.x; b.wasY = b.y; b.wasZ = b.z ?? 0; }
    s.players.forEach((q, i) => { const p = this.players[i]; if (p) Object.assign(p, q, { fx: Object.assign(p.fx, q.fx), was: q.input, guard: s.at + q.guard }); });
    s.keepers.forEach(({ uyku, ...q }, i) => { Object.assign(this.keepers[i], q); this.keepers[i].fx.uyku = uyku; }); Object.assign(ref, s.ref, { owes: id(s.owes), gaze: null });
    this.balls = s.balls.map((q) => { let b = this.balls.find((o) => o.id === q.id); const isNew = !b; b ??= { roll: 0 }; Object.assign(b, q, { owner: id(q.owner), last: id(q.last), shot: id(q.shot), pass: q.pass && { ...q.pass, from: id(q.pass.from) } }); if (isNew) this.seat(b); return b; });
    this.smokes = s.smokes.map((q) => Object.assign(this.smokes.find((o) => o.side === q.side && hypot(o.x - q.x, o.y - q.y) < 1) ?? { r: 0, from: { x: this.goalX(q.side) * 1.12, y: clamp(q.y, -200, 200) } }, q));
    if (this.phase !== 'video') this.shoot();
    // Sunucunun daha görmediği girdiler yeniden oynanır
    this.n = max(this.n, s.ack); this.waiting = this.waiting.filter((c) => c.n > s.ack); this.replaying = true;
    if (!s.still) for (const c of this.waiting) this.advance(c.k); this.replaying = false;
    for (const b of this.bodies()) {
      if (b.wasX === null || fresh) { this.seat(b); continue; }
      const dx = b.x - b.wasX, dy = b.y - b.wasY, dz = (b.z ?? 0) - b.wasZ; b.wasX = null; b.ox += dx; b.oy += dy; b.oz += dz; b.ex -= dx; b.ey -= dy; b.ez -= dz; // adımın başı da birlikte kayar; yoksa çizilen yer geriye sıçrar
      if (hypot(b.ex, b.ey) > (b.roll === undefined ? SNAP : LEAP)) this.seat(b);
    }
  }

  hear(e) {
    if (e.type === 'miss') this.pending = { ...e, type: undefined, until: e.at + 4 }; else if (e.type === 'goal') this.pending = null;
    if (e.type === 'video') { this.tape = { e, by: e.by, side: e.side, frames: this.cut(e) }; this.pending = null; }
    if (this.mine(e) && !this.once(e)) return;
    this.events.push(e);
  }
  mine(e) { const { own } = this; return !!own && OWN.has(e.type) && (e.type === 'start' || e.id === own.id || e.by === own.id || e.from === own.id); }
  once(e) { const k = `${e.type}${e.id ?? ''}`, last = this.lately.get(k); if (last !== undefined && abs(this.t - last) < 0.45) return false; this.lately.set(k, this.t); return true; }

  // --- kendi saatimiz ---

  // read(): basılı tuşlar ve nişan
  update(dt, read) {
    if (this.newest < 0) return; this.acc = min(this.acc + dt, 0.1);
    while (this.acc >= TICK) {
      this.acc -= TICK; for (const b of this.bodies()) { b.ox = b.x; b.oy = b.y; b.oz = b.z ?? 0; }
      if (this.own) {
        const k = packMove(read()); this.waiting.push({ n: ++this.n, k }); if (this.waiting.length > 60) this.waiting.shift();
        this.batch.push(k); if (this.batch.length > 1) { this.send(this.n - this.batch.length + 1, this.batch); this.batch = []; } if (++this.solo < 45) this.advance(k); // kare gelmiyorsa bir süre sonra beklenir
      } else if (++this.solo < 30) this.advance(null);
    }
    const slow = exp(-MELT * dt), fast = exp(-ROLL * dt), turn = 1 - exp(-22 * dt);
    for (const b of this.bodies()) { const k = b.roll === undefined ? slow : fast; b.ex *= k; b.ey *= k; b.ez *= k; if (b.a !== undefined) b.A = b === this.own ? b.a : wrap((b.A ?? b.a) + wrap(b.a - (b.A ?? b.a)) * turn); }
  }
  // Çizilecek yerler: iki adım arası ve eriyen fark
  pose() {
    const k = this.acc / TICK;
    for (const b of this.bodies()) { if (b.ox === undefined) this.seat(b); const dx = b.x - b.ox, dy = b.y - b.oy, far = hypot(dx, dy) > 90; b.X = (far ? b.x : b.ox + dx * k) + b.ex; b.Y = (far ? b.y : b.oy + dy * k) + b.ey; if (b.roll !== undefined) b.Z = max(0, (far ? b.z : b.oz + (b.z - b.oz) * k) + b.ez); }
  }
  advance(k) { if (k !== null) this.own.input = openMove(k); super.step(); }

  // --- kararı sunucuda olan her şey burada susar ---

  say(type, more = {}) { const e = { type, ...more }; if (!this.replaying && this.mine(e) && this.once(e)) this.events.push(e); }
  fire() {} foul() {} punish() {} card() {} red() {} apply() {} miss() {} verdict() {} close() {} goal() {} record() {}
  shoot() { super.record(); } // VAR'ın filmi sunucunun karelerinden çekilir
  // Kaleci son bilinen hâliyle sürer. Topa değdiyse sonucu sunucu söyler; o ana kadar top eldivende bekler
  guard(k) {
    const d = dirOf(k.team), half = this.mouth(k.team) / 2, asleep = k.fx.uyku > 0; if (asleep) k.fx.uyku -= TICK; k.lock = max(0, k.lock - TICK);
    if (k.hold > 0) { const b = this.balls.find((q) => q.owner === k.id); if (b) { b.x = k.x + d * 34; b.y = k.y; b.z = 12; } k.hold = max(TICK, k.hold - TICK); return; }
    if (k.dive > 0) { k.dive -= TICK; k.y += k.dvy * TICK; k.dvy *= 0.965; } else if (k.down > 0) k.down -= TICK; else if (!asleep) k.y += k.vy * TICK; k.y = clamp(k.y, -half - 10, half + 10); if (asleep || k.lock > 0) return;
    for (const q of this.balls) if (q.owner === null && !q.net && q.away <= 0 && q.z <= BAR + 4 && q.vx * -d > 0 && hypot(q.x - k.x, q.y - k.y) < k.r + BALL + (k.dive > 0 ? 15 : 4)) { q.vx = q.vy = q.vz = q.spin = 0; }
  }
}
void FX;
