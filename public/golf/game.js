// MİNYATÜR GOLF: herkes aynı anda nişan alır, toplar birlikte yola çıkar ve çarpışır. Sonuncu, sıradaki çukura kalıcı bir engel koyar.
import { TICK, Table, clamp } from '../parti/table.js';
import { BALL, BARE, CUP, FIELD, FRICTION, HOLES, ITEMS, LEAST, POWER, ROUNDS, SHOTS, SINK, TIMES, WORTH } from './rules.js';
const { abs, atan2, cos, hypot, max, min, round, sin, PI, floor } = Math;

export const PH = { koy: 0, nisan: 1, yol: 2, son: 3 }, SPIN = 1.5; // değirmenin hızı (radyan/sn)
export const radius = (b) => BALL * (b.mod?.buyuk ? 1.6 : b.mod?.kucuk ? 0.6 : 1);
// Çukurdaki bütün engeller: kendininkiler ve oyuncuların koydukları
export const course = (map, items = []) => { const h = HOLES[map]; return { ...h, walls: h.duvar.map(([x, y, w, h2]) => ({ x, y, w, h: h2 })), pools: (h.su ?? []).map(([x, y, w, h2]) => ({ x, y, w, h: h2 })), things: [...h.engel.map(([kind, x, y]) => ({ kind, x, y })), ...items.filter((t) => fits(map, t.x, t.y, t.kind, [], true))] }; };
// Engel buraya konabilir mi: çukura, başlangıca, duvara ve ötekilere uzak
export function fits(map, x, y, kind, others = [], old = false) {
  const h = HOLES[map], r = min(ITEMS[kind]?.r ?? 40, 72); if (!ITEMS[kind] || !(x > 34 && y > 34 && x < FIELD.w - 34 && y < FIELD.h - 34)) return false;
  if (hypot(x - h.cup[0], y - h.cup[1]) < r + 48 || hypot(x - h.tee[0], y - h.tee[1]) < r + 62) return false; if (h.duvar.some(([a, b, w, q]) => x > a - 14 && x < a + w + 14 && y > b - 14 && y < b + q + 14)) return false;
  return old || !others.some((o) => hypot(o.x - x, o.y - y) < 74);
}

// Topun bir adımı; ne olduğunu döndürür. t: değirmenin saati
export function roll(b, c, dt, t) {
  const out = {}, v = hypot(b.vx, b.vy), r = radius(b); let drag = FRICTION[0] * (b.mod?.buz ? 0.25 : 1) + v * FRICTION[1] * (b.mod?.buz ? 0.5 : 1) * (b.mod?.gulle ? 1.9 : 1); b.sand = false;
  for (const o of c.things) {
    const dx = b.x - o.x, dy = b.y - o.y, d = hypot(dx, dy) || 1, R = ITEMS[o.kind].r;
    if (o.kind === 'kum') { if (d < R) { drag += 900 + v * 2.4; b.sand = true; } } else if (o.kind === 'su') { if (d < R - 4) out.wet = true; } else if (o.kind === 'tampon') { if (d < R + r) { const n = (b.vx * dx + b.vy * dy) / d; b.x = o.x + (dx / d) * (R + r); b.y = o.y + (dy / d) * (R + r); if (n < 0) { const push = max(330, -n * 1.25); b.vx += (dx / d) * (push - n); b.vy += (dy / d) * (push - n); out.bump = o; } } } else if (o.kind === 'fan' || o.kind === 'miknatis') { if (d < R + 30 && v > 6) { const k = ((o.kind === 'fan' ? 1 : -1) * 620 * (1 - d / (R + 30)) + (o.kind === 'fan' ? 60 : -60)) * dt; b.vx += (dx / d) * k; b.vy += (dy / d) * k; } if (d < 20 + r) { b.x = o.x + (dx / d) * (20 + r); b.y = o.y + (dy / d) * (20 + r); const n = (b.vx * dx + b.vy * dy) / d; if (n < 0) { b.vx -= (dx / d) * n * 1.6; b.vy -= (dy / d) * n * 1.6; out.wall = -n; } } } else if (o.kind === 'degirmen' && d < R + r) for (const s of [0, PI]) { // iki kol
      const a = t * SPIN + s, ux = cos(a), uy = sin(a), along = clamp(dx * ux + dy * uy, 0, R), px = dx - ux * along, py = dy - uy * along, q = hypot(px, py) || 1; if (q < r + 7) { const nx = px / q, ny = py / q, wx = -uy * along * SPIN, wy = ux * along * SPIN, n = (b.vx - wx) * nx + (b.vy - wy) * ny; b.x = o.x + ux * along + nx * (r + 7); b.y = o.y + uy * along + ny * (r + 7); if (n < 0) { b.vx -= nx * n * 1.8; b.vy -= ny * n * 1.8; out.wall = max(80, -n); } } }
  }
  if (b.mod?.falso && v > 60) { const a = b.mod.falso * 1.5 * dt, x = b.vx; b.vx = x * cos(a) - b.vy * sin(a); b.vy = x * sin(a) + b.vy * cos(a); }
  const w = hypot(b.vx, b.vy), k = w > 0 ? max(0, w - drag * dt) / w : 0; b.vx *= k; b.vy *= k; if (w * k < 5) b.vx = b.vy = 0; b.x += b.vx * dt; b.y += b.vy * dt;
  for (const [ax, vx, size] of [['x', 'vx', FIELD.w], ['y', 'vy', FIELD.h]]) if (b[ax] < r || b[ax] > size - r) { b[ax] = clamp(b[ax], r, size - r); out.wall = abs(b[vx]); b[vx] *= -0.74; }
  for (const q of c.walls) { const x = clamp(b.x, q.x, q.x + q.w), y = clamp(b.y, q.y, q.y + q.h), dx = b.x - x, dy = b.y - y, d = hypot(dx, dy); if (d >= r) continue; if (d < 0.01) { const l = b.x - q.x, rr = q.x + q.w - b.x, u = b.y - q.y, dn = q.y + q.h - b.y, m = min(l, rr, u, dn); if (m === l) b.x = q.x - r; else if (m === rr) b.x = q.x + q.w + r; else if (m === u) b.y = q.y - r; else b.y = q.y + q.h + r; continue; } const nx = dx / d, ny = dy / d, n = b.vx * nx + b.vy * ny; b.x = x + nx * r; b.y = y + ny * r; if (n < 0) { b.vx -= nx * n * 1.74; b.vy -= ny * n * 1.74; out.wall = -n; } }
  for (const q of c.pools) if (b.x > q.x + 5 && b.x < q.x + q.w - 5 && b.y > q.y && b.y < q.y + q.h) out.wet = true;
  const dx = c.cup[0] - b.x, dy = c.cup[1] - b.y, d = hypot(dx, dy), C = CUP * (b.mod?.sans ? 2.1 : b.mod?.buyuk ? 0.8 : 1), now = hypot(b.vx, b.vy); if (d < C) { if (now < SINK * (b.mod?.sans ? 1.5 : 1)) out.in = true; else { b.vx += (dx / (d || 1)) * now * 2.4 * dt; b.vy += (dy / (d || 1)) * now * 2.4 * dt; b.lip = true; } } else if (b.lip) { b.lip = false; out.lip = true; }
  return out;
}

export class Golf extends Table {
  constructor(options) {
    super(options); this.map ??= Object.keys(HOLES)[0]; this.items = this.keep.items ??= []; this.course = course(this.map, this.items); this.shot = 0; this.order = [];
    const [tx, ty] = this.course.tee, n = this.players.length; this.players.forEach((p, i) => { const a = (i / n) * 2 * PI, r = n > 1 ? max(18, n * 5.7) : 0; Object.assign(p, { x: tx + cos(a) * r, y: ty + sin(a) * r, vx: 0, vy: 0, in: 0, used: 0, aim: null, mod: {}, next: {}, from: [tx, ty], bounce: 0, skill: 0.4 + this.rng() * 0.6, plan: null }); });
    this.builder = this.byId.get(this.keep.last) ?? null; this.offer = this.builder ? this.shuffle(Object.keys(ITEMS)).slice(0, 3) : []; this.stage(this.builder ? PH.koy : PH.nisan); this.field = this.map_();
  }
  shuffle(list) { const a = [...list]; for (let i = a.length - 1; i > 0; i--) { const j = floor(this.rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
  stage(ph) { this.ph = ph; this.left = this.full = [TIMES.koy, TIMES.nisan, TIMES.roll, TIMES.son][ph]; if (ph === PH.nisan) { this.shot++; for (const p of this.players) { p.aim = null; p.plan = null; } this.think = this.t + 0.8; } this.dirty = true; }
  get live() { return this.players.filter((p) => !p.in); }

  play() {
    this.left -= TICK;
    if (this.ph === PH.koy) { const p = this.builder; if ((p.bot || p.away) && this.left < this.full - 2.5) this.botBuild(p); if (this.ph === PH.koy && this.left <= 0) { this.say('koymadi', { id: p.id }); this.keep.last = null; this.stage(PH.nisan); } return; }
    if (this.ph === PH.nisan) { for (const p of this.live) if ((p.bot || p.away) && !p.aim) this.botAim(p); if (this.left <= 0 || (this.live.every((p) => p.aim) && this.full - this.left > 1)) this.launch(); return; }
    if (this.ph === PH.son) { if (this.left <= 0) this.close(); return; }
    for (let k = 0; k < 2 && !this.over; k++) this.sub(TICK / 2);
    if (this.left <= 0 || this.live.every((p) => !p.vx && !p.vy)) this.rest();
  }
  act(id, m) {
    const p = this.byId.get(id); if (!p || !m) return;
    if (m.k === 'vur' && this.ph === PH.nisan && !p.in && Number.isFinite(m.a) && Number.isFinite(m.g)) this.lock(p, m.a, m.g);
    if (m.k === 'birak' && this.ph === PH.nisan && p.aim) { p.aim = null; this.dirty = true; }
    if (m.k === 'koy' && this.ph === PH.koy && p === this.builder && this.offer.includes(m.e)) this.build(p, m.e, Number(m.x), Number(m.y));
  }
  lock(p, a, g) { p.aim = { a, g: clamp(g, 0, 1) }; this.say('kilit', { id: p.id }); }
  build(p, kind, x, y) { if (!fits(this.map, x, y, kind, this.course.things)) return false; this.items.push({ kind, x: round(x), y: round(y), by: p.color }); this.course = course(this.map, this.items); this.count(p, 'g_koydu'); this.say('koydu', { id: p.id, kind, x: round(x), y: round(y) }); this.keep.last = null; this.field = this.map_(); this.stage(PH.nisan); return true; }

  launch() {
    for (const p of this.live) {
      p.used++; p.from = [p.x, p.y]; p.bounce = 0; p.mod = {}; p.met = false; for (const k in p.next) if (p.next[k] > 0) { p.mod[k] = k === 'falso' ? (this.rng() < 0.5 ? -1 : 1) : 1; p.next[k]--; }
      if (!p.aim) { this.count(p, 'g_bos'); continue; } const { a, g } = p.aim, v = (POWER[0] + (POWER[1] - POWER[0]) * g) * (p.mod.roket ? 1.55 : p.mod.gulle ? 0.8 : 1); p.vx = cos(a) * v; p.vy = sin(a) * v; this.count(p, 'g_vurus'); if (g > 0.97) this.fire('sert', p); if (g < 0.25) this.fire('hafif', p);
    }
    this.say('vur'); this.stage(PH.yol);
  }
  sub(dt) {
    const { live } = this;
    for (const p of live) {
      if (!p.vx && !p.vy && !this.course.things.some((o) => o.kind === 'degirmen' && hypot(o.x - p.x, o.y - p.y) < 100)) continue; const e = roll(p, this.course, dt, this.t);
      if (e.wall > 60 || e.bump) { this.say(e.bump ? 'tampon' : 'sek', { ...this.at(p), v: round(min(9, (e.wall ?? 600) / 100)) }); if (++p.bounce === 3) this.fire('seken', p); if (e.bump) this.count(p, 'g_tampon'); }
      if (e.lip) { this.say('dudak', this.at(p)); this.count(p, 'g_dudak'); this.fire('dudak', p); }
      if (e.wet) { this.say('su', { id: p.id, ...this.at(p) }); [p.x, p.y] = p.from; p.vx = p.vy = 0; p.used++; this.count(p, 'g_su'); this.fire('suya', p); } else if (e.in) this.sink(p);
    }
    live.forEach((p, i) => { for (const q of live.slice(i + 1)) { if (p.in || q.in) continue; const r = radius(p) + radius(q), dx = q.x - p.x, dy = q.y - p.y, d = hypot(dx, dy) || 1; if (d >= r) continue; const nx = dx / d, ny = dy / d, k = (r - d) / 2; p.x -= nx * k; p.y -= ny * k; q.x += nx * k; q.y += ny * k; const n = (p.vx - q.vx) * nx + (p.vy - q.vy) * ny; if (n <= 0) continue; const m = [p, q].map((b) => (b.mod.gulle ? 3 : b.mod.buyuk ? 2 : b.mod.kucuk ? 0.5 : 1)), j = (1.92 * n) / (1 / m[0] + 1 / m[1]), hard = n > 90; const [a, b] = hypot(p.vx, p.vy) > hypot(q.vx, q.vy) ? [p, q] : [q, p]; p.vx -= (nx * j) / m[0]; p.vy -= (ny * j) / m[0]; q.vx += (nx * j) / m[1]; q.vy += (ny * j) / m[1]; if (hard) { b.met = a; this.say('carp', { ...this.at(a), v: round(min(9, n / 110)) }); this.count(a, 'g_carpti'); this.fire('carpan', a); this.fire('carpilan', b); } } });
  }
  sink(p) { p.in = 1; p.vx = p.vy = 0; [p.x, p.y] = this.course.cup; this.order.push(p); const n = WORTH[p.used - 1] ?? 0; p.score += n; this.count(p, 'g_girdi'); if (p.used === 1) this.count(p, 'g_tek'); if (p.met && !p.aim) this.count(p, 'g_ittirildi'); this.say('girdi', { id: p.id, n, k: p.used, ...this.at(p) }); this.fire('giren', p); }
  rest() {
    for (const p of this.live) { p.vx = p.vy = 0; p.mod = {}; } const { live } = this, far = (p) => hypot(p.x - this.course.cup[0], p.y - this.course.cup[1]);
    for (const p of live) { if (p.sand) this.fire('kumda', p, 1); if (far(p) < 75) this.fire('yakin', p, 1); if (p.met && hypot(p.x - p.from[0], p.y - p.from[1]) > 120 && !p.aim?.g) this.fire('itilen', p, 1); else if (p.met && this.rng() < 0.35) this.fire('itilen', p, 1); } if (live.length > 1) this.fire('uzak', [...live].sort((a, b) => far(b) - far(a))[0], 1);
    this.say('durdu'); if (live.length < 2 || this.shot >= SHOTS) this.stage(PH.son); else this.stage(PH.nisan);
  }
  close() {
    const cup = this.course.cup, rank = (p) => (p.in ? 1e6 - p.used * 1e3 - this.order.indexOf(p) : -hypot(p.x - cup[0], p.y - cup[1])); this.keep.last = [...this.players].sort((a, b) => rank(a) - rank(b))[0].id;
    this.finish(rank, null, (p) => ({ vurus: p.used, girdi: p.in, uzak: p.in ? 0 : max(1, round(hypot(p.x - cup[0], p.y - cup[1]) / 20)) }));
  }

  // Etkiler sıradaki vuruşa yazılır
  soon(p, k, n) { p.next[k] = max(p.next[k] ?? 0, n); this.dirty = true; }
  do_gulle(p, k) { this.soon(p, 'gulle', k); } do_roket(p, k) { this.soon(p, 'roket', k); } do_falso(p, k) { this.soon(p, 'falso', k); } do_buyuk(p, k) { this.soon(p, 'buyuk', k); } do_kucuk(p, k) { this.soon(p, 'kucuk', k); } do_buz(p, k) { this.soon(p, 'buz', k); } do_sans(p, k) { this.soon(p, 'sans', k); } do_kor(p, k) { this.soon(p, 'kor', k); }
  do_ceza(p) { if (!p.in) p.used++; }
  do_takas(p) { if (p.in) return; const q = this.live.filter((o) => o !== p).sort((a, b) => hypot(a.x - p.x, a.y - p.y) - hypot(b.x - p.x, b.y - p.y))[0]; if (!q) return; [p.x, q.x] = [q.x, p.x]; [p.y, q.y] = [q.y, p.y]; this.say('takas', { ...this.at(p), x2: round(q.x), y2: round(q.y) }); }
  do_geri(p) { if (p.in) return; [p.x, p.y] = p.from; p.vx = p.vy = 0; }

  // --- bot: çukura kalan yolu ızgarada ölçer, birkaç vuruşu kafasında dener ---

  map_() {
    const S = 40, w = FIELD.w / S, h = FIELD.h / S + 1 | 0, out = new Array(w * h).fill(1e9), c = this.course, bad = (i, j) => { const x = i * S + 20, y = j * S + 20; return c.walls.some((q) => x > q.x - 14 && x < q.x + q.w + 14 && y > q.y - 14 && y < q.y + q.h + 14) || c.pools.some((q) => x > q.x - 8 && x < q.x + q.w + 8 && y > q.y - 8 && y < q.y + q.h + 8) || c.things.some((o) => o.kind === 'su' && hypot(o.x - x, o.y - y) < 60); }, queue = [[floor(c.cup[0] / S), floor(c.cup[1] / S)]]; out[queue[0][0] + queue[0][1] * w] = 0;
    while (queue.length) { const [i, j] = queue.shift(), d = out[i + j * w]; for (const [a, b, k] of [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.42], [1, -1, 1.42], [-1, 1, 1.42], [-1, -1, 1.42]]) { const x = i + a, y = j + b; if (x < 0 || y < 0 || x >= w || y >= h || bad(x, y) || out[x + y * w] <= d + k * S) continue; out[x + y * w] = d + k * S; queue.push([x, y]); } } return { out, w, S };
  }
  way(x, y) { const { cup } = this.course, d = hypot(x - cup[0], y - cup[1]); if (d < 60) return d; const { out, w, S } = this.field; return min(3000, out[min(w - 1, floor(x / S)) + floor(y / S) * w]) + d * 0.01; }
  botAim(p) {
    if (this.t < this.think + p.i * 0.35) return; p.plan ??= { n: 0, best: null, all: 14 + round(p.skill * 26) }; const { plan } = p, base = atan2(this.course.cup[1] - p.y, this.course.cup[0] - p.x);
    for (let q = 0; q < 2 && plan.n < plan.all; q++, plan.n++) { const a = plan.n ? base + (this.rng() - 0.5) * (plan.n < 10 ? 0.5 : 2 * PI) : base, near = hypot(this.course.cup[0] - p.x, this.course.cup[1] - p.y), g = plan.n < 10 && near < 420 ? clamp(near / 900 + (this.rng() - 0.4) * 0.15, 0.04, 1) : 0.12 + this.rng() * 0.88, b = { x: p.x, y: p.y, vx: cos(a) * (POWER[0] + (POWER[1] - POWER[0]) * g), vy: sin(a) * (POWER[0] + (POWER[1] - POWER[0]) * g), mod: {} }; let cost = null; for (let k = 0; k < 240 && (b.vx || b.vy); k++) { const e = roll(b, this.course, 1 / 45, this.t + k / 45); if (e.in) { cost = k / 200; break; } if (e.wet) { cost = 4000; break; } } cost ??= this.way(b.x, b.y) + (b.sand ? 90 : 0); if (!plan.best || cost < plan.best.cost) plan.best = { a, g, cost }; }
    if (plan.n >= plan.all) this.lock(p, plan.best.a + (this.rng() + this.rng() - 1) * 0.17 * (1.25 - p.skill), clamp(plan.best.g * (1 + (this.rng() + this.rng() - 1) * 0.24 * (1.25 - p.skill)) * (this.rng() < 0.06 ? 1.6 : 1), 0.02, 1));
  }
  botBuild(p) { const { cup, tee } = this.course; for (let i = 0; i < 12; i++) { const k = 0.25 + this.rng() * 0.6, x = tee[0] + (cup[0] - tee[0]) * k + (this.rng() - 0.5) * 260, y = tee[1] + (cup[1] - tee[1]) * k + (this.rng() - 0.5) * 260; if (this.build(p, this.any(this.offer), x, y)) return; } }

  pack(id) {
    const me = this.byId.get(id); return { me: me ? [{ i: me.i, aim: me.aim ? 1 : 0, in: me.in ? 1 : 0, used: me.used }] : [], durum: [{ ph: this.ph, left: max(0, this.left), full: this.full, shot: this.shot }], men: this.players.map((p) => ({ i: p.i, x: p.x, y: p.y, r: radius(p), v: min(1.6, hypot(p.vx, p.vy) / 1000), f: (p.in ? 1 : 0) | (p.aim ? 2 : 0) | (p.mod.gulle ? 4 : 0) | (p.mod.roket ? 8 : 0) | (p.mod.buz ? 16 : 0) | (p.mod.sans ? 32 : 0) })), pano: this.players.map((p) => ({ i: p.i, score: p.score, vurus: p.used, girdi: p.in ? 1 : 0 })) };
  }
  info(id) { const me = this.byId.get(id); return { map: this.map, items: this.items, builder: this.builder && this.ph === PH.koy ? this.builder.id : null, offer: me && me === this.builder && this.ph === PH.koy ? this.offer : null, next: me ? Object.keys(me.next).filter((k) => me.next[k] > 0) : [] }; }
}

export const golf = {
  Game: Golf, least: LEAST, rounds: ROUNDS, bare: BARE, maps: HOLES,
  shape: { me: 'i aim in used', durum: 'ph left*100 full*10 shot', men: 'i x~8 y~8 r*8 v*1000 f', pano: 'i score vurus girdi' },
};
