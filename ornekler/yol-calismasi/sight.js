// Yarışın ve kuşbakışının görüntüsü. Araçlar, binalar, ışık haritası ve kıvılcımlar SON DURAK'ındır (durak/flat.js);
// burada kapalı pist, saklanan zemin, kalıcı lastik izleri ve yola konan parçalar vardır.
import { INK, TAU, oval, panel, write } from '../../public/town/art.js';
import { C } from '../../public/durak/atlas.js';
import { Flat } from '../../public/durak/flat.js';
import { LIFT, ball, cone, face, faceKey, glow, have, roof, tick, tint, tree } from '../../public/durak/flat-art.js';
import { TONE } from '../../public/durak/city.js';
import { WALK, dice } from '../../public/durak/road.js';
import { drop, onWipe, store } from '../../public/vault.js';
import { COLORS } from '../../public/shared.js';
import { HIGH, Pen, YEL, bodyOf, floorOf } from './works-art.js';
import { WORKS, label, turnOf } from './works.js';
const { sin, cos, min, max, abs, exp, log, hypot, atan2, floor, ceil, PI } = Math;
const wrap = (a) => atan2(sin(a), cos(a)), smooth = (t) => { const k = max(0, min(1, t)); return k * k * (3 - 2 * k); }, calm = matchMedia('(prefers-reduced-motion: reduce)');
const AMB = { sanayi: [130, 106, 136], bulvar: [112, 96, 168], carsi: [138, 106, 146], istasyon: [100, 118, 158] }, FAR = [150, 130, 172], PAVE = { sanayi: '#b3a898', bulvar: '#c6bba4', carsi: '#d3bf9c', istasyon: '#b7bab0' }, ROAD = '#747889', TAR = { carsi: '#94867f' }, LAND = '#aaa089';
const TILE = 512, PAD = 2, KEEP = 130, WEAR = 0.6, SKID = 260;
const poly = (list) => { const p = new Path2D(); list.forEach((q, i) => p[i ? 'lineTo' : 'moveTo'](...q)); p.closePath(); return p; };

export class Sight extends Flat {
  constructor(canvas, road, city) {
    super(canvas, road, city); Object.assign(this, { amb: [...AMB.sanayi], eye: null, works: [], marked: null, tiles: new Map(), pads: { l: 24, r: 24, t: 20, b: 176 }, clock: 0 });
    const { x0, x1, y0, y1 } = road.box, m = SKID; this.wear = Object.assign(document.createElement('canvas'), { width: ceil((x1 - x0 + m * 2) * WEAR), height: ceil((y1 - y0 + m * 2) * WEAR) }); this.worn = this.wear.getContext('2d'); this.worn.setTransform(WEAR, 0, 0, WEAR, -(x0 - m) * WEAR, -(y0 - m) * WEAR); this.worn.lineCap = 'round';
    onWipe(() => { this.tiles.clear(); this.far = null; });
  }

  // --- pistin parçaları: bir kez kurulur ------------------------------------------------------------

  lay() {
    const { road } = this, { pts } = road.main, n = pts.length - 1, N = 14, pt = (p, o) => [p.x - sin(p.a) * o, p.y + cos(p.a) * o], { cross } = road, hub = {}; this.chunks = [];
    const free = (s, r) => cross.s.every((q) => abs(road.gap(q, s)) > r) && abs(road.gap(0, s)) > 60, open = ([x, y], walk) => { const q = road.near(x, y, hub); return walk ? q.edge - WALK > -6 : q.edge > -6; };
    for (let i = 0; i < n; i += N) {
      const l = [pts[i ? i - 1 : n - 1], ...pts.slice(i, min(n, i + N) + 1)], mid = l[l.length >> 1], band = (f) => poly([...l.map((p) => pt(p, -f(p))), ...[...l].reverse().map((p) => pt(p, f(p)))]), q = { zone: mid.zone, x: mid.x, y: mid.y, walk: band((p) => p.half + WALK), road: band((p) => p.half) };
      for (const k of ['curb', 'rim', 'rows', 'dash', 'kerb', 'kerb2', 'sett']) q[k] = new Path2D();
      for (let k = 1; k < l.length; k++) {
        const a = l[k - 1], b = l[k], seg = (path, f) => { path.moveTo(...pt(a, f(a))); path.lineTo(...pt(b, f(b))); };
        for (const z of [-1, 1]) {
          if (open(pt(b, z * b.half)) && open(pt(a, z * a.half))) { seg(q.curb, (p) => z * p.half); if (b.k && z === Math.sign(b.k)) seg((i + k) % 2 ? q.kerb : q.kerb2, (p) => z * (p.half - 1)); }
          if (open(pt(b, z * (b.half + WALK)), true) && open(pt(a, z * (a.half + WALK)), true)) { seg(q.rim, (p) => z * (p.half + WALK)); q.rows.moveTo(...pt(b, z * (b.half + 3))); q.rows.lineTo(...pt(b, z * (b.half + WALK - 2))); }
          if ((i + k) % 4 < 2 && free(b.s, 210)) seg(q.dash, (p) => (z * p.half) / 3);
        }
        if (mid.zone === 'carsi') for (const u of [0, 0.5]) { const A = pt(a, -a.half + 3), B = pt(a, a.half - 3), D = pt(b, -b.half + 3), E = pt(b, b.half - 3); q.sett.moveTo(A[0] + (D[0] - A[0]) * u, A[1] + (D[1] - A[1]) * u); q.sett.lineTo(B[0] + (E[0] - B[0]) * u, B[1] + (E[1] - B[1]) * u); }
      }
      this.chunks.push(q);
    }
    // Çizgi, ızgara, dörtyolun yaya geçitleri ve sarı taraması, yöndeki oklar
    const bar = (path, p, x0, x1, y0, y1) => { const c = cos(p.a), s = sin(p.a); [[x0, y0], [x1, y0], [x1, y1], [x0, y1]].forEach(([x, y], i) => path[i ? 'lineTo' : 'moveTo'](p.x + x * c - y * s, p.y + x * s + y * c)); path.closePath(); };
    const white = new Path2D(), black = new Path2D(), yellow = new Path2D(), f = road.at(0), m = 14, h = (f.half * 2 - 12) / m; for (let i = 0; i < 4; i++) for (let k = 0; k < m; k++) bar((i + k) % 2 ? white : black, f, i * 15 - 30, i * 15 - 15, -f.half + 6 + k * h, -f.half + 6 + (k + 1) * h);
    for (let i = 0; i < 6; i++) { const g = road.at(-90 - floor(i / 3) * 140 - (i % 3) * 26 + 54, [-84, 0, 84][i % 3]); bar(white, g, -3, 1, -27, 27); }
    cross.s.forEach((s, i) => { const other = road.at(cross.s[1 - i]).half; for (const z of [-1, 1]) { const p = road.at(s + z * (other + WALK / 2 + 8)); for (let o = -p.half + 12; o < p.half - 8; o += 26) bar(white, p, -15, 15, o, o + 13); } });
    { const p = road.at(cross.s[0]), a = road.at(cross.s[1]).half - 16, b = p.half - 16, c = cos(p.a), s = sin(p.a), P = (x, y) => [p.x + x * c - y * s, p.y + x * s + y * c]; for (let k = -a - b + 40; k < a + b; k += 56) for (const z of [-1, 1]) { const x0 = max(-a, k - b), x1 = min(a, k + b); if (x1 <= x0) continue; yellow.moveTo(...P(x0, z * (x0 - k))); yellow.lineTo(...P(x1, z * (x1 - k))); } }
    for (let s = 520; s < road.length - 700; s += 760) { const p = road.at(s); if (p.zone === 'carsi' || road.bend(s) || !free(s, 420)) continue; const c = cos(p.a), q = sin(p.a); [[-34, -4], [8, -4], [8, -15], [38, 0], [8, 15], [8, 4], [-34, 4]].forEach(([x, y], i) => white[i ? 'lineTo' : 'moveTo'](p.x + x * c - y * q, p.y + x * q + y * c)); white.closePath(); }
    this.paint = { white, black, yellow };
  }
  people() { const { road } = this, r = dice(41), out = (this.crowd = []); for (let i = 0; i < 46; i++) this.fanAt(out, -330 + r() * 620, r); for (const s of road.cross.s) for (const z of [-1, 1]) for (let i = 0; i < 5; i++) this.fanAt(out, s + z * (200 + r() * 110), r); this.fans = out; }
  fanAt(out, s, r) { const p = this.road.at(s, (r() < 0.5 ? -1 : 1) * (this.road.at(s).half + 14 + r() * 26)); if (this.road.near(p.x, p.y).edge > 6) out.push({ x: p.x, y: p.y, s, skin: floor(r() * C.folk), t: r() * 9, k: r() }); }
  // Yola konan parçalar ve başına toplanan meraklılar
  setWorks(works) { this.works = works; this.fans = [...this.crowd]; for (const p of works) { const r = dice(p.id * 71 + 5); for (let i = 0; i < 7; i++) this.fanAt(this.fans, p.s + (r() - 0.5) * (WORKS[p.kind].len + 160), r); } }
  fresh() { super.fresh(); this.eye = null; }
  scrub() { this.worn.save(); this.worn.setTransform(1, 0, 0, 1, 0, 0); this.worn.clearRect(0, 0, this.wear.width, this.wear.height); this.worn.restore(); }

  // Zemin: bir çizim, iki kullanım (yarışta kare kare saklanır, kuşbakışında bütün)
  floor(c, x, y, r) {
    const near = this.chunks.filter((q) => hypot(q.x - x, q.y - y) < r + 420), all = (fn) => { for (const q of near) fn(q); }; c.lineJoin = c.lineCap = 'round';
    const G = 110, tufts = new Path2D(); for (let gx = floor((x - r) / G); gx <= (x + r) / G; gx++) for (let gy = floor((y - r) / G); gy <= (y + r) / G; gy++) { const d = dice((gx * 8192 + gy) * 7 + 3), X = (gx + d()) * G, Y = (gy + d()) * G; tufts.moveTo(X - 6, Y - 7); tufts.lineTo(X, Y); tufts.lineTo(X + 6, Y - 8); } c.strokeStyle = 'rgba(86,104,62,.45)'; c.lineWidth = 3; c.stroke(tufts);
    all((q) => { c.fillStyle = PAVE[q.zone]; c.fill(q.walk); }); c.strokeStyle = 'rgba(60,52,60,.24)'; c.lineWidth = 2; all((q) => c.stroke(q.rows)); c.strokeStyle = INK; c.lineWidth = 5; all((q) => c.stroke(q.rim));
    all((q) => { c.fillStyle = TAR[q.zone] ?? ROAD; c.fill(q.road); }); c.lineWidth = 2.2; c.strokeStyle = 'rgba(52,44,52,.22)'; all((q) => c.stroke(q.sett));
    c.lineWidth = 9; c.strokeStyle = INK; all((q) => c.stroke(q.curb)); c.lineWidth = 5; c.strokeStyle = '#efe6d0'; all((q) => c.stroke(q.curb)); c.lineCap = 'butt'; c.lineWidth = 9; c.strokeStyle = INK; all((q) => c.stroke(q.kerb)); c.lineWidth = 8; c.strokeStyle = YEL; all((q) => c.stroke(q.kerb2));
    c.lineWidth = 4.5; c.strokeStyle = c.fillStyle = '#e9e7ea'; all((q) => c.stroke(q.dash)); c.strokeStyle = 'rgba(242,194,48,.75)'; c.lineWidth = 4; c.stroke(this.paint.yellow); c.fill(this.paint.white); c.fillStyle = INK; c.fill(this.paint.black);
  }
  tile(ix, iy) {
    const key = ix * 512 + iy; let q = this.tiles.get(key); if (q) { this.tiles.delete(key); this.tiles.set(key, q); return q; } // en son kullanılan sonda
    if (this.tiles.size >= KEEP) { const [k, old] = this.tiles.entries().next().value; drop(old); this.tiles.delete(k); }
    q = store(TILE + PAD * 2, TILE + PAD * 2); const c = q.getContext('2d'), { res } = this, Z = TILE / res; c.fillStyle = LAND; c.fillRect(0, 0, q.width, q.height); c.setTransform(res, 0, 0, res, PAD - ix * TILE, PAD - iy * TILE); this.floor(c, (ix + 0.5) * Z, (iy + 0.5) * Z, Z * 0.75); this.tiles.set(key, q); return q;
  }
  // Boş anda bir kare hazırlar; yarış başlayınca takılma olmasın. Dönüş: hepsi hazır mı
  prepare() {
    if (!this.res) return false; const Z = TILE / this.res, { pts } = this.road.main; this.todo ??= (() => { const l = new Map(); for (const p of pts) for (let x = -900; x <= 900; x += Z / 2) for (let y = -620; y <= 620; y += Z / 2) { const ix = floor((p.x + x) / Z), iy = floor((p.y + y) / Z), d = hypot(x, y); if (d < 760) l.set(ix * 512 + iy, [ix, iy]); } return [...l.values()].slice(0, KEEP); })();
    const next = this.todo.find(([x, y]) => !this.tiles.has(x * 512 + y)); if (next) this.tile(...next); return !next;
  }

  // --- kamera -----------------------------------------------------------------------------------------

  look(b, dt, { near = 0, at = null } = {}) {
    const { road } = this, v = hypot(b.vx, b.vy), p0 = road.at(b.s - 70), p1 = road.at(b.s + 440), up = this.behind ? 1 : 0, want = atan2(p1.y - p0.y, p1.x - p0.x) + (up * PI) / 2; let c = this.eye; c ??= this.eye = { a: want, fast: 0, push: 0, off: 0, near, at: at ?? 0.27, up };
    const ease = (k) => 1 - exp(-k * dt); c.a += wrap(want - c.a) * ease(3.4); c.fast += (min(1, v / 800) - c.fast) * ease(1.8); c.push += ((b.boost > 0 ? 1 : 0) - c.push) * ease(4); c.near += (near - c.near) * ease(3); c.at += ((at ?? 0.27) - c.at) * ease(3); c.up += (up - c.up) * ease(3.4); if (abs(up - c.up) < 0.002) c.up = up;
    c.off += (b.off * (1 - 0.4 * c.near) * 0.62 - c.off) * ease(7); c.fx = b.X; c.fy = b.Y; this.kick = max(0, this.kick - dt * 3.6);
  }
  // Pistin tümü ekrana sığınca: ölçek ve orta nokta
  whole() { const { x0, x1, y0, y1 } = this.road.box, { l, r, t, b } = this.pads, k = this.dpr, W = this.canvas.width, H = this.canvas.height, m = 214, w = W - (l + r) * k, h = H - (t + b) * k, S = min(w / (x1 - x0 + m * 2), h / (y1 - y0 + m * 2)); return { S, x: (x0 + x1) / 2 - ((l - r) * k) / 2 / S, y: (y0 + y1) / 2 - ((t - b) * k) / 2 / S }; }
  aim(me, wide) {
    const { canvas: { width: W, height: H }, eye: c } = this, tall = (820 + c.fast * 190 + c.push * 50 + c.up * 340) * (1 - 0.42 * c.near), S1 = min(H / tall, W / (tall * (1.68 - c.up * 0.94))), jolt = calm.matches ? 0 : sin(this.now * 58) * this.kick * 6 * S1; let ca = cos(c.a), sa = sin(c.a);
    const ox = W * (c.at + (max(0.5, c.at) - c.at) * c.up) - c.off * S1 * c.up - S1 * (me.X * ca + me.Y * sa) + jolt, oy = H * (0.49 + (max(0.5, 1.04 - c.at) - 0.49) * c.up) + c.off * S1 * (1 - c.up) - S1 * (me.Y * ca - me.X * sa) + jolt * 0.6, hx = (W / 2 - ox) / S1, hy = (H / 2 - oy) / S1; let x = hx * ca - hy * sa, y = hx * sa + hy * ca, S = S1, a = c.a;
    if (wide > 0) { const o = this.whole(); S = exp(log(S1) + (log(o.S) - log(S1)) * wide); const t = wide >= 1 ? 1 : (1 / S - 1 / S1) / (1 / o.S - 1 / S1); x += (o.x - x) * t; y += (o.y - y) * t; a = c.a - wrap(c.a) * smooth(wide * 1.6); ca = cos(a); sa = sin(a); }
    this.cam = { ...c, a }; Object.assign(this, { S, ca, sa, ox: W / 2 - S * (x * ca + y * sa), oy: H / 2 - S * (y * ca - x * sa), mx: x, my: y, R: hypot(W, H) / S / 2 });
  }
  toWorld(px, py) { const x = (px * this.dpr - this.ox) / this.S, y = (py * this.dpr - this.oy) / this.S; return [x * this.ca - y * this.sa, x * this.sa + y * this.ca]; }

  // --- kare ---------------------------------------------------------------------------------------------

  // wide: 0 yarış, 1 kuşbakışı. ghost: konmak üzere olan parça { p, bad }
  draw(race, me, dt, { wide = 0, ghost = null, crew = true, names = true } = {}) {
    const { canvas, ctx } = this; if (!this.eye) return; this.now += dt; this.mine = me; this.clock = race.clock; this.raceT = race.t; tick(); const r = (this.dpr = min(devicePixelRatio, 1.5) * this.quality), W = max(2, floor(canvas.clientWidth * r)), H = max(2, floor(canvas.clientHeight * r)); if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
    const res = min(1.6, max(1, ceil((H / 840) * 5) / 5)); if (res !== this.res) { for (const q of this.tiles.values()) drop(q); this.tiles.clear(); this.todo = null; this.res = res; }
    this.aim(me, wide); const near = wide < 0.62; ctx.imageSmoothingEnabled = true; ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    if (near) { const zone = this.road.at(me.s).zone, k = min(1, dt * 0.9); for (let i = 0; i < 3; i++) this.amb[i] += (AMB[zone][i] - this.amb[i]) * k; this.ground(); this.traces(race, dt); this.bodies(race, me, dt); this.lights(race, me); this.bright(race, me, dt); }
    if (wide > 0.34) { const far = this.picture(), k = this.S / far.S, { ca, sa } = this; ctx.globalAlpha = near ? smooth((wide - 0.34) / 0.26) : 1; if (!near) { ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.fillStyle = '#4b4250'; ctx.fillRect(0, 0, W, H); } ctx.setTransform(k * ca, -k * sa, k * sa, k * ca, this.ox - k * (far.ox * ca + far.oy * sa), this.oy - k * (far.oy * ca - far.ox * sa)); ctx.drawImage(far.canvas, 0, 0); this.world(); this.skids(0.8); this.above(race, dt, crew); ctx.globalAlpha = 1; if (names && wide > 0.9) this.names(); if (ghost) this.ghost(ghost); }
    this.tags = race.buses.filter((b) => b !== me).map((b) => { const [x, y] = this.at(b.X, b.Y, 58 + (b.Z ?? 0) / LIFT); return { b, x: x / r, y: y / r, w: 560, on: wide < 0.1 && x > 20 && x < W - 20 && y > 0 && y < H }; }); ctx.setTransform(1, 0, 0, 1, 0, 0);
  }
  skids(a = 1) { const { x0, x1, y0, y1 } = this.road.box, { ctx } = this, was = ctx.globalAlpha; ctx.globalAlpha = was * a; ctx.drawImage(this.wear, x0 - SKID, y0 - SKID, x1 - x0 + SKID * 2, y1 - y0 + SKID * 2); ctx.globalAlpha = was; }
  ground() {
    const { ctx, mx, my, R, res } = this, Z = TILE / res, e = PAD / res; this.world(); for (let x = floor((mx - R) / Z); x <= (mx + R) / Z; x++) for (let y = floor((my - R) / Z); y <= (my + R) / Z; y++) if (this.sees((x + 0.5) * Z, (y + 0.5) * Z, Z * 0.72)) ctx.drawImage(this.tile(x, y), x * Z - e, y * Z - e, Z + e * 2, Z + e * 2);
    this.skids(); for (const p of this.works) if (this.shown(p)) floorOf(this.pen(p), p, this.time(p));
  }
  shown(p) { const q = this.road.at(p.s); return this.sees(q.x, q.y, WORKS[p.kind].len / 2 + 200); }
  time(p) { return { t: this.clock, a: turnOf(p, this.clock) - this.road.at(p.s).a }; }
  pen(p, S = this.S) { const { road } = this, k = new Pen(this.ctx, (u, v, z = 0) => { const q = road.at(p.s + u, v); return this.at(q.x, q.y, z); }, S, road.at(p.s).half); k.turn = wrap(road.at(p.s).a - this.cam.a); this.ctx.setTransform(1, 0, 0, 1, 0, 0); return k; }

  traces(race, dt) {
    const { ctx } = this; this.world(); ctx.lineCap = 'round'; for (const m of this.marks) { m.t += dt; ctx.strokeStyle = `rgba(24,22,32,${(0.32 * max(0, 1 - m.t / 7)).toFixed(3)})`; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(m.x - cos(m.a) * m.l, m.y - sin(m.a) * m.l); ctx.lineTo(m.x + cos(m.a) * 4, m.y + sin(m.a) * 4); ctx.stroke(); } this.marks = this.marks.filter((m) => m.t < 7);
    for (const b of race.buses) { if (!this.sees(b.X, b.Y, 200)) continue; const z = b.Z ?? 0, [x, y] = this.at(b.X, b.Y), S = this.S, a = b.A - this.cam.a, c = cos(a) * S, s = sin(a) * S; ctx.setTransform(c, s, -s, c, x + (5 + z * 0.4) * S, y + (7 + z * 0.6) * S); ctx.fillStyle = `rgba(24,20,40,${(b.done !== null ? 0.15 : 0.36) - min(0.18, z / 400)})`; ctx.beginPath(); ctx.roundRect(-b.len / 2 - 1, -b.wide / 2 - 1, b.len + 2, b.wide + 2, 10); ctx.fill(); }
    this.world(); ctx.fillStyle = 'rgba(24,20,40,.26)'; ctx.beginPath(); for (const q of this.city.grid.around(this.mx, this.my, this.R)) if (q.is === 'tree') { ctx.moveTo(q.x + 24, q.y); ctx.ellipse(q.x, q.y, 24, 20, 0, 0, TAU); } ctx.fill();
  }

  bodies(race, me, dt) {
    const { list, road, S } = this; list.length = this.shine.length = 0; this.poles = []; this.pools = []; const add = (y, kind, q) => list.push([y, kind, q]), line = (x, y) => this.oy + S * (y * this.ca - x * this.sa);
    for (const q of this.city.grid.around(this.mx, this.my, this.R + 160)) { if (q.is === 'block') { if (this.sees(q.x, q.y, 260)) add(line(q.x, q.y) + (abs(cos(q.a - this.cam.a)) * q.d + abs(sin(q.a - this.cam.a)) * q.w) * 0.5 * S, 'block', q); } else if (this.sees(q.x, q.y, 220)) this.poles.push(q); }
    for (const q of this.fans) if (race && this.sees(q.x, q.y, 30)) add(line(q.x, q.y), 'fan', q);
    if (race) { for (const b of race.buses) { this.feelOf(b, dt); if (this.sees(b.X, b.Y, 260)) add(line(b.X, b.Y), 'bus', b); } for (const q of race.props) if (!race.wreck.has(q.id) && this.sees(q.x, q.y, 60)) add(line(q.x, q.y), 'prop', q); this.stands(add); }
    list.sort((a, b) => a[0] - b[0]); for (const [, kind, q] of list) this[kind](q, dt); if (!race) return;
    // Yaklaşan binaları önceden hazırlar: karede bir tane
    const p = road.at(me.s + 1300); for (const b of this.city.grid.around(p.x, p.y, 700)) if (b.is === 'block' && !have(faceKey(b, true))) { face(b, true); roof(b); face(b, false); break; }
  }
  stands(add) { for (const p of this.works) if (bodyOf[p.kind] && this.shown(p)) for (const [v, fn] of bodyOf[p.kind]) { const q = this.road.at(p.s, v); add(this.at(q.x, q.y)[1] + 4 * this.S, 'part', [p, fn]); } }
  part([p, fn]) { fn(this.pen(p), p, this.time(p)); }
  block(b) { super.block(b); if (!this.panes) return; for (const [m, img, len, tall] of this.shine) { this.panes.setTransform(...m); this.panes.drawImage(img, 0, img.height / 2, img.width, img.height / 2, 0, 0, len, tall); } this.shine.length = 0; }
  feelOf(b, dt) {
    const was = this.marks.at(-1); super.feelOf(b, dt); const now = this.marks.at(-1); if (now !== was) for (const m of this.marks.slice(-2)) if (m.t === 0) { const c = this.worn; c.strokeStyle = b.oiled > this.raceT - 1.6 ? 'rgba(22,16,36,.3)' : 'rgba(24,22,32,.17)'; c.lineWidth = 6; c.beginPath(); c.moveTo(m.x - cos(m.a) * m.l, m.y - sin(m.a) * m.l); c.lineTo(m.x + cos(m.a) * 4, m.y + sin(m.a) * 4); c.stroke(); } // iz yolda kalır, sonraki yarışta da durur
    const f = this.feel.get(b), t = this.raceT, k = b.fx.air > 0 ? 1 - b.fx.air / b.flight : 0, want = b.fx.air > 0 ? b.from * LIFT * (1 - k) + 290 * b.flight * b.flight * k * (1 - k) : b.lift * LIFT, dip = t - (b.dip ?? -9), jolt = t - (b.jolt ?? -9); b.Z = want - (dip < 0.28 ? sin((dip / 0.28) * PI) * 11 : 0) + (jolt < 0.2 ? sin((jolt / 0.2) * PI) * 7 : 0); f.k = 1 + max(0, b.Z) / 420;
  }

  // --- gece ---------------------------------------------------------------------------------------------

  lights(race, me) {
    const { ctx, light, canvas, road } = this, D = 8, w = ceil(canvas.width / D), h = ceil(canvas.height / D), c = light.getContext('2d'); if (light.width !== w || light.height !== h) { light.width = w; light.height = h; }
    c.setTransform(1, 0, 0, 1, 0, 0); c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1; c.fillStyle = `rgb(${(race ? this.amb : FAR).map(floor).join()})`; c.fillRect(0, 0, w, h); c.globalCompositeOperation = 'lighter'; this.world(c, 1 / D);
    const pool = (x, y, r, color, a = 1) => { if (!this.sees(x, y, r)) return; c.globalAlpha = min(1, a); c.drawImage(glow(color), x - r, y - r, r * 2, r * 2); };
    for (const q of this.poles) { if (q.is === 'lamp') pool(q.x + cos(q.a) * 56, q.y + sin(q.a) * 56, 250, TONE[q.zone].lamp, 0.8); else if (q.is === 'string') pool(q.x, q.y, 190, '#ffcf8a', 0.42); }
    for (const b of this.pools) { const o = b.d / 2 + 34, x = b.x - sin(b.a) * o, y = b.y + cos(b.a) * o; pool(x, y, b.w * 0.6 + 34, b.sign.color, 0.2); pool(x, y, b.w * 0.6 + 34, '#ffcf96', 0.3); }
    for (const o of [-80, 80]) { const p = road.at(30, o); pool(p.x, p.y, 300, '#ffb545', 0.7); }
    if (race) {
      for (const p of this.works) for (const k of [-0.3, 0.3]) { const q = road.at(p.s + k * WORKS[p.kind].len); pool(q.x, q.y, 250, '#ffe3b0', 0.62); }
      for (const b of race.buses) { if (b.done !== null && b !== me) continue; const mine = b === me; if (this.sees(b.X, b.Y, 660)) { c.save(); c.translate(b.X, b.Y); c.rotate(b.A); c.globalAlpha = mine ? 1 : 0.7; const len = mine ? 660 : 430, wide = mine ? 330 : 230; c.drawImage(cone(), 38, -wide / 2, len, wide); c.restore(); } pool(b.X, b.Y, mine ? 170 : 120, '#ffffff', mine ? 0.5 : 0.34); pool(b.X, b.Y, 130, COLORS[b.color].hex, 0.4); if (b.boost > 0) pool(b.X - cos(b.A) * 70, b.Y - sin(b.A) * 70, 130, '#7fd4ff', 0.9); }
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalCompositeOperation = 'multiply'; ctx.drawImage(light, 0, 0, w * D, h * D); ctx.globalCompositeOperation = 'source-over';
  }
  bright(race, me, dt) {
    const { ctx, S, canvas } = this, W = canvas.width, H = canvas.height; ctx.globalCompositeOperation = 'lighter'; if (this.panes) { ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(this.panes.canvas, 0, 0); }
    for (const [m, img, len, tall] of this.shine) { ctx.setTransform(...m); ctx.drawImage(img, 0, img.height / 2, img.width, img.height / 2, 0, 0, len, tall); }
    const dotAt = (X, Y, color, q, a = 1) => { if (X < -q || X > W + q || Y < -q || Y > H + q) return; ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = a; ctx.drawImage(glow(color), X - q, Y - q, q * 2, q * 2); ctx.globalAlpha = 1; }, spark = (x, y, z, color, r, a = 1) => { const [X, Y] = this.at(x, y, z); dotAt(X, Y, color, r * S, a); };
    if (race) for (const b of race.buses) if (this.sees(b.X, b.Y, 160) && (b.done === null || b === me)) {
      const Z = (b.Z ?? 0) / LIFT, c = cos(b.A), s = sin(b.A), [X, Y] = this.at(b.X, b.Y), a = b.A - this.cam.a, k = S * (b === me ? 1 : 0.7); ctx.setTransform(cos(a) * k, sin(a) * k, -sin(a) * k, cos(a) * k, X, Y); ctx.globalAlpha = 0.13; ctx.drawImage(cone(), 42, -130, 520, 260); ctx.globalAlpha = 1; const brake = b.brake && !b.gas;
      for (const q of [-14, 14]) { spark(b.X - q * s + c * 45, b.Y + q * c + s * 45, 12 + Z, '#ffe2a0', 12, 0.8); spark(b.X - q * s - c * 45, b.Y + q * c - s * 45, 12 + Z, '#ff2a22', brake ? 17 : 11, brake ? 1 : 0.8); } for (const o of [-9, 0, 9]) spark(b.X + c * 27.5 - s * o, b.Y + s * 27.5 + c * o, 34 + Z, '#ffb52e', 9, 0.4);
    }
    ctx.globalCompositeOperation = 'source-over'; this.high(race, me, spark, dotAt); if (race) this.air(dt);
  }
  // Direkler, ağaçlar, ampuller; parçaların tepesi ve adları
  high(race, me, spark, dotAt) {
    const { ctx, S } = this, rel = this.cam.a, thin = (pts, w, color) => { ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.beginPath(); pts.forEach((p, i) => ctx[i ? 'lineTo' : 'moveTo'](...p)); ctx.lineCap = ctx.lineJoin = 'round'; ctx.lineWidth = (w + 2.6) * S; ctx.strokeStyle = INK; ctx.stroke(); ctx.lineWidth = w * S; ctx.strokeStyle = color; ctx.stroke(); }, lit = (fn) => { ctx.globalCompositeOperation = 'lighter'; fn(); ctx.globalCompositeOperation = 'source-over'; };
    if (race) for (const p of this.works) if (this.shown(p)) this.tops(p, (X, Y, color, r) => lit(() => dotAt(X, Y, color, r * S, 0.85)));
    this.poles.sort((a, b) => (a.y - b.y) * this.ca - (a.x - b.x) * this.sa);
    for (const q of this.poles) {
      if (q.is === 'tree') { this.stand(q.x, q.y); ctx.drawImage(tree(false, floor(q.r * 7) % 4), -55, -100, 110, 110); }
      else if (q.is === 'lamp') { const z = q.tall * (sin(q.a - rel) > -0.2 ? 0.78 : 0.34), e = [q.x + cos(q.a) * 30, q.y + sin(q.a) * 30]; thin([this.at(q.x, q.y), this.at(q.x, q.y, z), this.at(...e, z + 3)], 2.6, '#59617e'); lit(() => { spark(...e, z + 1, TONE[q.zone].lamp, 34, 0.75); spark(...e, z + 1, '#ffffff', 11); }); }
      else { const l = Array.from({ length: q.n + 1 }, (_, i) => { const t = i / q.n; return [q.ax + (q.bx - q.ax) * t, q.ay + (q.by - q.ay) * t, 58 - 34 * t * (1 - t)]; }); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.strokeStyle = 'rgba(24,20,36,.8)'; ctx.lineWidth = 1.6 * S; ctx.beginPath(); l.forEach((p, i) => ctx[i ? 'lineTo' : 'moveTo'](...this.at(...p))); ctx.stroke(); l.slice(1, -1).forEach((p) => { const [X, Y] = this.at(p[0], p[1], p[2] - 3); ctx.setTransform(S, 0, 0, S, X, Y); oval(ctx, 0, 0, 4, 4.6, INK); oval(ctx, 0, 0, 2.8, 3.4, tint('#ffcf7a', 0.45)); lit(() => spark(p[0], p[1], p[2] - 3, '#ffcf7a', 13, 0.6)); }); }
    }
    this.arch(44, 'GARAJ', '#ffb02e', race ?? { t: 9 }, lit); if (race) for (const p of this.works) if (this.shown(p)) this.plate(p);
  }
  tops(p, lamp) {
    const k = this.pen(p), now = this.time(p), L = WORKS[p.kind].len / 2 + 30; HIGH[p.kind]?.(k, p, now, (u, v, z, color, r) => lamp(...k.P(u, v, z), color, r));
    const on = (this.now + p.id * 0.3) % 0.9 < 0.45; for (const s of [-1, 1]) for (const e of [-1, 1]) { k.line([[e * L, s * (k.half + 6), 0], [e * L, s * (k.half + 6), 20]], 4, '#59617e', 2.6); k.dot(e * L, s * (k.half + 6), 23, 5, on ? '#ffd27a' : '#8a5a1c', 2.4); if (on) lamp(...k.P(e * L, s * (k.half + 6), 23), '#ffb52e', 40); }
  }
  // Parçanın adı: solda, kaldırımın gerisindeki sarı levha
  plate(p) {
    const { ctx, road } = this, L = WORKS[p.kind].len / 2, q = road.at(p.s - L * 0.6, -(road.at(p.s).half + WALK - 4)), text = label(p).toLocaleUpperCase('tr'); this.stand(q.x, q.y); ctx.font = '800 25px "Barlow Condensed", sans-serif'; const w = ctx.measureText(text).width + 58; if (this.cam.up > 0.5) ctx.translate(-w / 2 - 6, 0);
    ctx.fillStyle = INK; for (const x of [-w / 2 + 16, w / 2 - 20]) ctx.fillRect(x, -30, 5, 32); panel(ctx, -w / 2, -64, w, 38, YEL, { r: 5, line: 3.5 }); ctx.lineWidth = 1.6; ctx.strokeStyle = INK; ctx.beginPath(); ctx.roundRect(-w / 2 + 4, -60, w - 8, 30, 3); ctx.stroke(); write(ctx, text, 17, -43.5, 25, INK, { gap: 0.5 }); ctx.translate(-w / 2 + 23, -45); this.head(ball(p.owner.color), null, 11.5, 0.6);
  }

  // --- kuşbakışı ------------------------------------------------------------------------------------------

  // Değişmeyen gece resmi: yol, binalar, ışıklar. Bir kez çizilir
  picture() {
    const { canvas } = this, W = canvas.width, H = canvas.height, key = `${W}|${H}|${Object.values(this.pads)}`; if (this.far?.key === key) return this.far; drop(this.far?.canvas); const pic = store(W, H), win = store(W, H), o = this.whole(), keep = Object.fromEntries(['ctx', 'cam', 'S', 'ca', 'sa', 'ox', 'oy', 'mx', 'my', 'R'].map((k) => [k, this[k]])), ctx = pic.getContext('2d');
    Object.assign(this, { ctx, cam: { a: 0, up: 0, fast: 0 }, S: o.S, ca: 1, sa: 0, ox: W / 2 - o.S * o.x, oy: H / 2 - o.S * o.y, mx: o.x, my: o.y, R: hypot(W, H) / o.S / 2, panes: win.getContext('2d') }); this.far = { key, canvas: pic, S: this.S, ox: this.ox, oy: this.oy };
    ctx.fillStyle = LAND; ctx.fillRect(0, 0, W, H); this.world(); this.floor(ctx, o.x, o.y, this.R); this.bodies(null, null, 0); this.lights(null, null); this.bright(null, null, 0); this.panes = null; drop(win); ctx.globalCompositeOperation = 'source-over'; Object.assign(this, keep); return this.far;
  }
  above(race, dt, crew) {
    const { ctx } = this, list = [], add = (y, kind, q) => list.push([y, kind, q]); for (const p of this.works) floorOf(this.pen(p), p, this.time(p)); if (crew && this.S > 0) for (const b of race.buses) { if (b.done !== null) continue; const f = this.feel.get(b); if (!f) this.feelOf(b, dt); add(this.at(b.X, b.Y)[1], 'bus', b); }
    this.stands(add); list.sort((a, b) => a[0] - b[0]); const a = ctx.globalAlpha; for (const [, kind, q] of list) { this[kind](q, dt); ctx.globalAlpha = a; } for (const p of this.works) this.tops(p, (X, Y, color, r) => { ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalCompositeOperation = 'lighter'; ctx.drawImage(glow(color), X - r * this.S, Y - r * this.S, r * 2 * this.S, r * 2 * this.S); ctx.globalCompositeOperation = 'source-over'; });
  }
  // Adlar yolun dışına yazılır; üst üste gelen öbür yana geçer
  names() { const k = this.dpr, taken = [{ x: 0, y: 0, w: 460 * k, h: 78 * k }]; for (const p of this.works) this.name(p, k, taken); }
  name(p, k, taken) {
    const { ctx, road } = this, q = road.at(p.s), out = q.half + WALK + 34, flat = abs(cos(q.a)) > 0.6, first = flat ? (cos(q.a) > 0 ? -1 : 1) : sin(q.a) > 0 ? -1 : 1, text = label(p); ctx.font = '800 17px "Barlow Condensed", sans-serif'; ctx.setTransform(1, 0, 0, 1, 0, 0); const w = ctx.measureText(text).width + 34, put = (side) => { const e = road.at(p.s, side * out), [x, y] = this.at(e.x, e.y); return { x: x - (flat ? w / 2 : side === first ? 0 : w) * k, y: y + (flat ? (side === first ? -23 : -3) : -13) * k, w: w * k, h: 26 * k }; }, free = (r) => r.y > 2 && !taken.some((o) => r.x < o.x + o.w && o.x < r.x + r.w && r.y < o.y + o.h && o.y < r.y + r.h), box = [put(first), put(-first)].find(free) ?? put(first); taken.push(box); ctx.setTransform(k, 0, 0, k, box.x, box.y + 13 * k); panel(ctx, 0, -13, w, 26, YEL, { r: 5, line: 2.5 }); write(ctx, text, 27, 1.5, 17, INK, { align: 'left' }); ctx.translate(14, 0); this.head(ball(p.owner.color), null, 8, 0.6);
  }
  ghost({ p, bad, hold }) {
    const { ctx } = this, k = this.pen(p), L = WORKS[p.kind].len / 2; k.shape(k.strip(-L - 24, L + 24, -k.half + 3, k.half - 3), bad ? 'rgba(235,52,40,.5)' : 'rgba(255,255,255,.16)', 4, bad ? '#ff5a45' : '#fff6df'); const list = [], keep = this.works; this.works = [p]; floorOf(k, p, this.time(p)); this.stands((y, kind, q) => list.push([kind, q])); for (const [kind, q] of list) this[kind](q); this.tops(p, () => {}); this.works = keep;
    if (bad) { this.pen(p); k.shape(k.strip(-L - 24, L + 24, -k.half + 3, k.half - 3), 'rgba(235,40,30,.45)', 0); }
    if (hold) { const q = this.road.at(p.s, p.off), S = max(this.S, 0.62 * this.dpr); const [x, y] = this.at(q.x, q.y); ctx.setTransform(S, 0, 0, S, x + 26 * S, y - (34 + sin(this.now * 5) * 3) * S); this.head(ball(hold.color), null, 20, atan2(34, -26)); }
  }
  // Sondaki küçük resim: pistin o anki hâli
  photo(w, h, works = this.works) {
    const pic = this.picture(), out = Object.assign(document.createElement('canvas'), { width: w, height: h }), ctx = out.getContext('2d'), { x0, x1, y0, y1 } = this.road.box, m = 236, X = pic.ox + (x0 - m) * pic.S, Y = pic.oy + (y0 - m) * pic.S, bw = (x1 - x0 + m * 2) * pic.S, bh = (y1 - y0 + m * 2) * pic.S, k = min(w / bw, h / bh), keep = Object.fromEntries(['ctx', 'cam', 'S', 'ca', 'sa', 'ox', 'oy', 'works'].map((q) => [q, this[q]]));
    const dx = (w - bw * k) / 2 - X * k, dy = (h - bh * k) / 2 - Y * k; ctx.imageSmoothingQuality = 'high'; ctx.setTransform(k, 0, 0, k, dx, dy); ctx.drawImage(pic.canvas, 0, 0); if (works) { Object.assign(this, { ctx, cam: { a: 0, up: 0, fast: 0 }, S: pic.S * k, ca: 1, sa: 0, ox: pic.ox * k + dx, oy: pic.oy * k + dy, works }); this.world(); this.skids(0.9); this.above({ buses: [] }, 0, false); for (const p of works) this.pin(p); Object.assign(this, keep); } return out;
  }
  // Küçük resimde parçanın sahibi: numarası, kendi renginde
  pin(p) { const { ctx, road } = this, { x0, x1, y0, y1 } = road.box, q = road.at(p.s), [a, b] = [-1, 1].map((side) => road.at(p.s, side * (q.half + WALK + 70))), far = (o) => hypot(o.x - (x0 + x1) / 2, (o.y - (y0 + y1) / 2) * 2), e = far(a) < far(b) ? a : b, [x, y] = this.at(e.x, e.y); ctx.setTransform(1, 0, 0, 1, x, y); oval(ctx, 0, 0, 14, 14, INK); oval(ctx, 0, 0, 12, 12, COLORS[p.owner.color].hex); write(ctx, String(p.id), 0, 1.5, 19, '#fff'); }

  // --- olaylar --------------------------------------------------------------------------------------------

  hear(e, race, me) {
    super.hear(e, race, me); const b = race.byId.get(e.id); if (!b || !this.cam || hypot(b.x - this.cam.fx, b.y - this.cam.fy) > 1500) return; const dust = (n, col, o = {}) => this.puff(b.x, b.y, 6, n, { v: 130, up: 60, life: 0.7, r: 12, grow: 34, col, cell: C.puff, soft: true, vx: b.vx * 0.25, vy: b.vy * 0.25, ...o });
    if (e.type === 'is') {
      if (e.what === 'dustu') { dust(8, [0.45, 0.33, 0.28, 0.6]); this.puff(b.x, b.y, 10, 9, { v: 200, up: 240, g: -620, life: 0.6, r: 5, col: [0.36, 0.28, 0.27, 1] }); if (e.id === me) this.kick = 0.8; }
      if (e.what === 'gate') { this.puff(b.x, b.y, 24, 14, { v: 240, up: 240, g: -520, life: 0.5, r: 5, col: [1, 0.4, 0.3, 1], vx: b.vx * 0.5, vy: b.vy * 0.5 }); if (e.id === me) this.kick = 0.7; }
      if (e.what === 'savruldu') { this.puff(b.x, b.y, 20, 1, { v: 0, life: 0.18, r: 90, col: [1, 0.86, 0.6, 0.9], cell: C.star }); if (e.id === me) this.kick = 0.7; } if (e.what === 'kum') dust(9, [0.85, 0.7, 0.45, 0.6]); if (e.what === 'sarsildi' && e.id === me) this.kick = 0.35;
    }
    if (e.type === 'kondu') { dust(7, [0.85, 0.83, 0.9, 0.4]); if (e.id === me) this.kick = max(this.kick, 0.4); } if (e.type === 'usta') this.puff(b.x, b.y, 30, 1, { v: 0, life: 0.45, r: 46, grow: 210, col: [0.31, 0.89, 1, 0.9], cell: C.ring });
  }
}
