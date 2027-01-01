// SON KAT: su basan apartmanda yukarı kaçış. Kafaya basıp sekilir, ayaktan çekilir. Islanan sudan ötekilere su sıkar, en son kuru kalan kazanır.
import { A, B, TICK, Table, clamp, openKeys, packKeys } from '../parti/table.js';
import { BARE, GRAVITY, HOP, JUMP, LEAST, LONG, PAY, PULL, R, RISE, ROOF, ROUNDS, ROW, ROWS, SPEED, SPLASH, SPRING, W, build } from './rules.js';
const { abs, hypot, max, min, round, sign } = Math;

const maps = new Map(); // yer planı tohumdan çıkar, tarayıcı da aynısını kurar
export const plan = (seed) => { if (!maps.has(seed)) { if (maps.size > 8) maps.clear(); maps.set(seed, build(seed)); } return maps.get(seed); };

// Bir adım. env.info.seed: apartman, env.heads: basılabilecek kafalar. Ne olduğunu döndürür: { land, spring, head, jump }
export function step(b, input, dt = TICK, env = {}) {
  const { fx } = b, turn = fx.ters > 0 ? -1 : 1, want = (fx.don > 0 ? 0 : input.x * turn) * SPEED * (fx.hizli > 0 ? 1.45 : 1) * (fx.yavas > 0 ? 0.6 : 1), out = {};
  b.vx += (want - b.vx) * min(1, dt * (fx.kay > 0 ? 1.8 : b.on ? 13 : 7)); b.x += b.vx * dt; if (b.x < R) { b.x = R; b.vx = max(0, b.vx); } if (b.x > W - R) { b.x = W - R; b.vx = min(0, b.vx); }
  if (b.wet) return out; // yüzen yalnızca yana gider
  const down = input.act & A || input.y < -0.6 ? 1 : 0, press = down && !b.held; b.held = down ? 1 : 0; b.dus = max(0, b.dus - dt); b.coy = b.on ? 0.09 : max(0, b.coy - dt); b.buf = press ? 0.11 : max(0, b.buf - dt);
  if (fx.don > 0) { b.vy = 0; b.vx = 0; return out; }
  if (input.y > 0.6 && b.on) b.dus = 0.16; // aşağı basan pervazdan iner
  if ((b.buf > 0 || (fx.sekme > 0 && b.on)) && b.coy > 0 && !(fx.agir > 0)) { b.vy = -JUMP; b.on = 0; b.coy = b.buf = 0; out.jump = true; }
  b.vy = min(fx.balon > 0 ? 110 : 900, b.vy + GRAVITY * dt * (b.vy < 0 && !down && !(b.fly > 0) ? 1.7 : 1)); b.fly = max(0, b.fly - dt); // tuşu erken bırakan alçak zıplar
  const was = b.y + R, y = b.y + b.vy * dt, foot = y + R; b.on = 0;
  if (b.vy >= 0) {
    if (b.dus <= 0) for (const p of plan(env.info?.seed ?? 1)) if (was <= p.y + 3 && foot >= p.y && b.x > p.x - 9 && b.x < p.x + p.w + 9) { b.y = p.y - R; if (p.spring) { b.vy = -SPRING; b.fly = 0.7; out.spring = p; } else { b.vy = 0; b.on = 1; } out.land = p; return out; }
    for (const h of env.heads ?? []) if (abs(h.x - b.x) < R * 1.5 && was <= h.y - R * 0.3 && foot >= h.y - R * 0.9 && b.vy > 60) { b.y = h.y - R * 1.9; b.vy = -HOP; b.fly = 0.5; out.head = h; return out; }
  }
  b.y = y; return out;
}

export class SonKat extends Table {
  constructor(options) {
    super(options); this.seed = (options.seed * 7 + this.no * 131) % 30000; this.plats = plan(this.seed); this.water = 230; this.order = []; this.roofed = false;
    const n = this.players.length; this.players.forEach((p, i) => Object.assign(p, { x: ((i + 0.7) * W) / (n + 0.4), y: -R, vx: 0, vy: 0, on: 1, held: 0, dus: 0, coy: 0, buf: 0, fly: 0, wet: 0, cool: 0, still: 0, peak: 0, a: 0, mind: { wait: this.rng() * 0.5, slow: 0.02 + this.rng() * 0.32 } }));
  }
  get dry() { return this.players.filter((p) => p.alive); }

  play() {
    const { dry } = this, top = min(...dry.map((p) => p.y), 0), gap = this.water - top; this.water -= (RISE[0] + RISE[1] * this.t + max(0, gap - 950) * 0.12) * TICK;
    for (const p of this.players) {
      if (p.bot || p.away) p.input = this.think(p);
      p.cool = max(0, p.cool - TICK); if (abs(p.vx) > 15) p.a = p.vx > 0 ? 0 : Math.PI;
      if (!p.alive) { step(p, p.input); p.y = this.water + 4; if (p.hit & (A | B) && !p.cool) this.splash(p); continue; }
      const from = p.y, r = step(p, p.input, TICK, { info: this, heads: dry.filter((q) => q !== p && q.alive) });
      if (r.jump) { this.say('zip', { id: p.id }); this.fire('ziplayan', p, 3); }
      if (r.head) { const q = r.head; q.vy = max(q.vy, 240); q.on = 0; this.count(p, 's_basti'); this.say('kafa', { id: p.id, by: q.id, ...this.at(p) }); this.fire('basan', p, 0.6); this.fire('basilan', q, 0.6); }
      if (r.spring) { this.say('ip', { id: p.id, ...this.at(p) }); this.fire('ipte', p, 0.8); }
      if (p.vy < 0) p.peak = min(p.peak, p.y); if (r.land) { if (p.y - p.peak > ROW * 1.9) this.fire('dusen', p, 1); p.peak = p.y; } else if (from < p.peak) p.peak = from;
      if (p.hit & B && !p.cool && !(p.fx.don > 0)) this.pull(p);
      p.still = p.on && abs(p.vx) < 12 ? p.still + TICK : 0; if (p.still > 3) { p.still = 0; this.fire('duran', p); }
      if (this.water - p.y - R < 46) this.fire('kiyida', p, 4); if (!p.half && p.y < ROOF / 2) { p.half = true; this.fire('yarida', p, 0.5); }
      if (!this.roofed && p.on && p.y <= ROOF) { this.roofed = true; p.score += PAY.roof; this.count(p, 's_cati'); this.say('cati', { id: p.id, ...this.at(p) }); }
      if (p.y + R * 0.4 > this.water) this.soak(p); if (this.ended) return;
    }
    if (this.tick % 420 === 0 && this.dry.length > 1) { const by = [...this.dry].sort((p, q) => p.y - q.y); this.fire('tepede', by[0]); this.fire('altta', by.at(-1)); }
    if (this.t > LONG) this.close();
  }
  soak(p) {
    p.alive = false; p.wet = 1; p.fx = {}; p.vy = 0; this.order.push(p); p.score += this.order.length - 1; this.say('islandi', { id: p.id, ...this.at(p) }); if (this.order.length === 1) this.count(p, 's_ilk');
    if (this.dry.length < 2) this.close(p.id);
  }
  close(id) { this.last(1.8, id, () => this.score()); }
  score() { for (const p of this.dry) { p.score += this.order.length; this.count(p, 's_kuru'); } this.finish((p) => (p.alive ? 1e6 - p.y : this.order.indexOf(p)), this.order[0]?.id ?? null, (p) => ({ kat: clamp(round(-(p.alive ? p.y : p.peak) / ROW), 0, ROWS + 1), basti: p.tally.s_basti ?? 0, cekti: p.tally.s_cekti ?? 0, kuru: p.alive ? 1 : 0 })); }

  // Son an: su durur, havada kalan iner; kazanan da suya düşebilir, sonucu değişmez
  after() { for (const p of this.players) { step(p, p.input, TICK, { info: this }); if (!p.wet && p.y + R * 0.4 > this.water) { Object.assign(p, { wet: 1, vy: 0, fx: {} }); this.say('cup', { id: p.id, ...this.at(p) }); } if (p.wet) p.y = this.water + 4; } }

  // Ayağından çek: üstündeki aşağı iner, çeken yukarı sıçrar
  pull(p) {
    p.cool = PULL.cool; const q = this.dry.filter((o) => o !== p && abs(o.x - p.x) < PULL.side && o.y < p.y + 12 && p.y - o.y < PULL.up).sort((a, b) => hypot(a.x - p.x, a.y - p.y) - hypot(b.x - p.x, b.y - p.y))[0];
    this.say('cek', { id: p.id, hit: q?.id, ...this.at(p) }); if (!q) return;
    q.vy = PULL.down; q.dus = 0.3; q.on = 0; q.vx = sign(q.x - p.x || 1) * 160; q.fx.agir = max(q.fx.agir ?? 0, 0.45); p.vy = -PULL.lift; p.on = 0; p.fly = 0.3; this.count(p, 's_cekti'); this.count(q, 's_cekildi'); this.fire('ceken', p, 0.6); this.fire('cekilen', q, 0.6);
  }
  splash(p) {
    p.cool = SPLASH.cool; const hit = this.dry.filter((o) => abs(o.x - p.x) < SPLASH.side && this.water - o.y < SPLASH.up); this.say('sik', { id: p.id, x: round(p.x), y: round(this.water) });
    for (const q of hit) { q.vx = sign(q.x - p.x || 1) * 330; q.fx.kay = max(q.fx.kay ?? 0, 1.2); q.fx.yavas = max(q.fx.yavas ?? 0, 1); this.count(p, 's_sikti'); this.say('islak', this.at(q)); }
  }

  do_firla(p) { p.vy = -1130; p.on = 0; p.fly = 0.9; }
  do_agir(p, k) { p.fx.agir = 2 * k; }
  do_sekme(p, k) { p.fx.sekme = 4 * k; }
  do_balon(p, k) { p.fx.balon = 4 * k; }
  do_don(p, k) { p.fx.don = 1.5 * min(1.5, k); }
  do_su(p, k) { this.water -= 62 * k; this.say('dalga'); }
  do_takas(p) { const by = [...this.dry].sort((a, b) => a.y - b.y), q = by[0] === p ? by.at(-1) : by[0]; if (!q || q === p) return; for (const k of ['x', 'y', 'vx', 'vy', 'on']) [p[k], q[k]] = [q[k], p[k]]; p.peak = p.y; q.peak = q.y; this.say('takas', { ...this.at(p), x2: round(q.x), y2: round(q.y) }); }

  // --- bot: üst kattaki en yakın yere bakar, altına varınca zıplar ---

  think(p) {
    const { mind } = p;
    if (!p.alive) { const q = this.dry.sort((a, b) => b.y - a.y)[0]; if (q && abs(q.x - p.x) < 50 && this.water - q.y < SPLASH.up - 40 && !p.cool && this.rng() < 0.02) p.hit |= A; return openKeys(packKeys({ x: q ? sign(q.x - p.x) * (abs(q.x - p.x) > 24) : 0 })); }
    if (!p.cool && this.rng() < 0.05 && this.dry.some((q) => q !== p && abs(q.x - p.x) < 44 && q.y < p.y - 24 && p.y - q.y < PULL.up - 8)) p.hit |= B;
    if (p.on) {
      if (mind.y !== p.y) { mind.y = p.y; mind.wait = this.rng() * (mind.slow + 0.12) * (this.water - p.y < 220 ? 0.5 : 1.3); mind.goal = null; if (this.water - p.y > 620 && this.rng() < 0.05) mind.wait = 3.2; }
      if ((mind.wait -= TICK) > 0) return openKeys(0);
      if (!mind.goal || this.t > mind.until) { const list = this.plats.filter((q) => q.y < p.y - 40 && q.y > p.y - ROW * 1.35 - R).map((q) => ({ q, d: abs(p.x - clamp(p.x, q.x + 14, q.x + q.w - 14)) - (q.spring ? 50 : 0) + this.rng() * 60 })).sort((a, b) => a.d - b.d); mind.goal = list[0]?.q ?? null; mind.until = this.t + 1.6; mind.lean = this.rng(); }
    }
    const g = mind.goal; if (!g) { const around = 180 + sin2(this.t * 0.7 + p.i) * 640; return openKeys(packKeys({ x: abs(around - p.x) > 30 ? sign(around - p.x) : 0, act: this.rng() < 0.03 ? A : 0 })); }
    const x = g.x + 14 + (g.w - 28) * (0.25 + mind.lean * 0.5), near = clamp(p.x, g.x + 10, g.x + g.w - 10), d = near - p.x, reach = abs(d) < 120, dx = abs(d) > 3 ? d : x - p.x;
    return openKeys(packKeys({ x: abs(dx) > 14 ? sign(dx) : 0, act: (p.on && reach && !p.held) || (!p.on && p.vy < 0) ? A : 0 }));
  }

  pack(id) {
    const me = this.byId.get(id);
    return { me: me ? [{ ...me, ...me.fx }] : [], su: [{ y: this.water }], men: this.players.map((p) => ({ i: p.i, x: p.x, y: p.y, a: p.a, vy: p.vy, f: (p.on ? 1 : 0) | (p.wet ? 2 : 0) | (p.fx.don > 0 ? 4 : 0) | (p.fx.ters > 0 ? 8 : 0) | (p.fx.hizli > 0 ? 16 : 0) | (p.fx.yavas > 0 ? 32 : 0) | (p.fx.balon > 0 ? 64 : 0) | (p.fx.agir > 0 ? 128 : 0) | (abs(p.vx) > 30 ? 256 : 0) })), pano: this.players.map((p) => ({ i: p.i, out: p.alive ? 0 : 1, score: p.score, kat: clamp(round(-p.y / ROW), 0, ROWS + 1) })) };
  }
  info() { return { seed: this.seed }; }
}
const sin2 = (v) => (Math.sin(v) + 1) / 2;

export const sonkat = {
  Game: SonKat, least: LEAST, rounds: ROUNDS, bare: BARE,
  step: (b, input, dt, { info, others = [] } = {}) => { step(b, input, dt, { info, heads: others.filter((o) => !(o.f & 2)) }); },
  shape: { me: 'x~8 y~8 vx*8 vy*8 on held dus*100 coy*100 buf*100 fly*100 wet cool*100 don*100 ters*100 hizli*100 yavas*100 kay*100 agir*100 sekme*100 balon*100', su: 'y~8', men: 'i x~8 y~8 a*1000 vy*8 f', pano: 'i out score kat' },
};
