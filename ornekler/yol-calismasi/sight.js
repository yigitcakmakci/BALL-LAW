// Yarışın ve proje paftasının görüntüsü. Gündüz şantiyesi: ışık haritası yok, gölgeler yere işlenmiştir.
// Eğik bakışın hesabı, dilimlerden araç, uçuşan parçacıklar SON DURAK'ınkidir (durak/flat.js); gerisi buradadır.
import { INK, TAU, oval, panel, write } from '../../public/town/art.js';
import { C } from '../../public/durak/atlas.js';
import { Flat } from '../../public/durak/flat.js';
import { LIFT, ball, tick, tint } from '../../public/durak/flat-art.js';
import { WALK, dice } from '../../public/durak/road.js';
import { drop, onWipe, store } from '../../public/vault.js';
import { COLORS } from '../../public/shared.js';
import { HIGH, Pen, YEL, bodyOf, floorOf } from './works-art.js';
import { WORKS, label, turnOf } from './works.js';
import { COVER, HEAP, HURL, mark } from './bucket.js';
import { ART, crane, craneShade, heapArt, leaf, rubbleArt, stone } from './site-art.js';
import { bucket, driver, front, rear, worker } from './digger-art.js';
import { Ground } from './ground.js';
import { SUN } from './site.js';
const { sin, cos, min, max, abs, exp, log, hypot, atan2, floor, ceil, random, PI } = Math;
const wrap = (a) => atan2(sin(a), cos(a)), smooth = (t) => { const k = max(0, min(1, t)); return k * k * (3 - 2 * k); }, any = (a, b) => a + random() * (b - a), calm = matchMedia('(prefers-reduced-motion: reduce)');
const TILE = 512, PAD = 2, KEEP = 130, WEAR = 0.6, SKID = 260, SOFT = 'rgba(58,36,48,.3)', DUST = { kapi: [0.86, 0.8, 0.7], beton: [0.93, 0.89, 0.8], kazi: [0.84, 0.66, 0.44], kopru: [0.85, 0.8, 0.72], depo: [0.86, 0.76, 0.6] };
const CHIP = [[0.79, 0.73, 0.65, 1], [0.66, 0.6, 0.54, 1], [0.76, 0.33, 0.24, 1]], UNCLE = [0, 2, 3, 9, 11];

export class Sight extends Flat {
  constructor(canvas, road, site) {
    super(canvas, road, site); Object.assign(this, { site, eye: null, works: [], tiles: new Map(), pads: { l: 24, r: 24, t: 20, b: 176 }, clock: 0, raceT: 0, hint: null });
    const { x0, x1, y0, y1 } = road.box, m = SKID; this.wear = Object.assign(document.createElement('canvas'), { width: ceil((x1 - x0 + m * 2) * WEAR), height: ceil((y1 - y0 + m * 2) * WEAR) }); this.worn = this.wear.getContext('2d'); this.worn.setTransform(WEAR, 0, 0, WEAR, -(x0 - m) * WEAR, -(y0 - m) * WEAR); this.worn.lineCap = 'round';
    onWipe(() => { this.tiles.clear(); this.far = null; });
  }
  lay() { this.soil = new Ground(this.road, this.city); }
  // Bariyerin gerisindekiler: baretli işçiler ve inşaat izleyen amcalar
  people() { const { road } = this, r = dice(41), out = (this.crowd = []); for (let i = 0; i < 40; i++) this.fanAt(out, -360 + r() * 640, r); for (let s = 700; s < road.length - 500; s += 420 + r() * 300) for (let i = 0; i < 4; i++) this.fanAt(out, s + i * 27, r, i ? 1 : 0); this.fans = out; }
  fanAt(out, s, r, uncle = r() < 0.4 ? 1 : 0) { const p = this.road.at(s, (r() < 0.5 ? -1 : 1) * (this.road.at(s).half + WALK + 12 + r() * 14)); if (this.road.near(p.x, p.y).edge > 40) out.push({ x: p.x, y: p.y, s, skin: uncle ? UNCLE[floor(r() * 5)] : null, hat: floor(r() * 40), t: r() * 9 }); }
  setWorks(works) { this.works = works; this.fans = [...this.crowd]; for (const p of works) { const r = dice(p.id * 71 + 5); for (let i = 0; i < 7; i++) this.fanAt(this.fans, p.s + (r() - 0.5) * (WORKS[p.kind].len + 160), r); } }
  fresh() { super.fresh(); this.eye = null; }
  scrub() { this.worn.save(); this.worn.setTransform(1, 0, 0, 1, 0, 0); this.worn.clearRect(0, 0, this.wear.width, this.wear.height); this.worn.restore(); }
  tile(ix, iy) {
    const key = ix * 512 + iy; let q = this.tiles.get(key); if (q) { this.tiles.delete(key); this.tiles.set(key, q); return q; } // en son kullanılan sonda
    if (this.tiles.size >= KEEP) { const [k, old] = this.tiles.entries().next().value; drop(old); this.tiles.delete(k); }
    q = store(TILE + PAD * 2, TILE + PAD * 2); const c = q.getContext('2d'), { res } = this, Z = TILE / res; c.setTransform(res, 0, 0, res, PAD - ix * TILE, PAD - iy * TILE); this.soil.draw(c, (ix + 0.5) * Z, (iy + 0.5) * Z, Z * 0.75); this.tiles.set(key, q); return q;
  }
  // Boş anda bir kare hazırlar; yarış başlayınca takılma olmasın. Dönüş: hepsi hazır mı
  prepare() {
    if (!this.res) return false; const Z = TILE / this.res, { pts } = this.road.main; this.todo ??= (() => { const l = new Map(); for (const p of pts) for (let x = -900; x <= 900; x += Z / 2) for (let y = -620; y <= 620; y += Z / 2) { const ix = floor((p.x + x) / Z), iy = floor((p.y + y) / Z), d = hypot(x, y); if (d < 760) l.set(ix * 512 + iy, [ix, iy]); } return [...l.values()].slice(0, KEEP); })();
    const next = this.todo.find(([x, y]) => !this.tiles.has(x * 512 + y)); if (next) this.tile(...next); return !next;
  }

  // --- kamera -----------------------------------------------------------------------------------------

  look(b, dt, { near = 0, at = null } = {}) {
    const { road } = this, v = hypot(b.vx, b.vy), p0 = road.at(b.s - 70), p1 = road.at(b.s + 440), up = this.behind ? 1 : 0, want = atan2(p1.y - p0.y, p1.x - p0.x) + (up * PI) / 2; let c = this.eye; c ??= this.eye = { a: want, fast: 0, push: 0, off: 0, near, at: at ?? 0.27, up };
    const ease = (k) => 1 - exp(-k * dt); c.a += wrap(want - c.a) * ease(3.4); c.fast += (min(1, v / 700) - c.fast) * ease(1.8); c.push += ((b.boost > 0 ? 1 : 0) - c.push) * ease(4); c.near += (near - c.near) * ease(3); c.at += ((at ?? 0.27) - c.at) * ease(3); c.up += (up - c.up) * ease(3.4); if (abs(up - c.up) < 0.002) c.up = up;
    c.off += (b.off * (1 - 0.4 * c.near) * 0.62 - c.off) * ease(7); c.fx = b.X; c.fy = b.Y; this.kick = max(0, this.kick - dt * 3.6);
  }
  // Pistin tümü ekrana sığınca: ölçek ve orta nokta
  whole() { const { x0, x1, y0, y1 } = this.road.box, { l, r, t, b } = this.pads, k = this.dpr, W = this.canvas.width, H = this.canvas.height, m = 214, w = W - (l + r) * k, h = H - (t + b) * k, S = min(w / (x1 - x0 + m * 2), h / (y1 - y0 + m * 2)); return { S, x: (x0 + x1) / 2 - ((l - r) * k) / 2 / S, y: (y0 + y1) / 2 - ((t - b) * k) / 2 / S }; }
  aim(me, wide) {
    const { canvas: { width: W, height: H }, eye: c } = this, tall = (830 + c.fast * 150 + c.push * 60 + c.up * 340) * (1 - 0.46 * c.near), S1 = min(H / tall, W / (tall * (1.68 - c.up * 0.94))), jolt = calm.matches ? 0 : sin(this.now * 58) * this.kick * 6 * S1; let ca = cos(c.a), sa = sin(c.a);
    const ox = W * (c.at + (max(0.5, c.at) - c.at) * c.up) - c.off * S1 * c.up - S1 * (me.X * ca + me.Y * sa) + jolt, oy = H * (0.5 + (max(0.5, 1.04 - c.at) - 0.5) * c.up) + c.off * S1 * (1 - c.up) - S1 * (me.Y * ca - me.X * sa) + jolt * 0.6, hx = (W / 2 - ox) / S1, hy = (H / 2 - oy) / S1; let x = hx * ca - hy * sa, y = hx * sa + hy * ca, S = S1, a = c.a;
    if (wide > 0) { const o = this.whole(); S = exp(log(S1) + (log(o.S) - log(S1)) * wide); const t = wide >= 1 ? 1 : (1 / S - 1 / S1) / (1 / o.S - 1 / S1); x += (o.x - x) * t; y += (o.y - y) * t; a = c.a - wrap(c.a) * smooth(wide * 1.6); ca = cos(a); sa = sin(a); }
    this.cam = { ...c, a }; Object.assign(this, { S, ca, sa, ox: W / 2 - S * (x * ca + y * sa), oy: H / 2 - S * (y * ca - x * sa), mx: x, my: y, R: hypot(W, H) / S / 2 });
  }
  toWorld(px, py) { const x = (px * this.dpr - this.ox) / this.S, y = (py * this.dpr - this.oy) / this.S; return [x * this.ca - y * this.sa, x * this.sa + y * this.ca]; }

  // --- kare ---------------------------------------------------------------------------------------------

  // wide: 0 yarış, 1 proje paftası. ghost: konmak üzere olan parça { p, bad }
  draw(race, me, dt, { wide = 0, ghost = null, crew = true, names = true } = {}) {
    const { canvas, ctx } = this; if (!this.eye) return; this.now += dt; this.mine = me; this.clock = race.clock; this.raceT = race.t; tick(); const r = (this.dpr = min(devicePixelRatio, 1.5) * this.quality), W = max(2, floor(canvas.clientWidth * r)), H = max(2, floor(canvas.clientHeight * r)); if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
    const res = min(1.6, max(1, ceil((H / 840) * 5) / 5)); if (res !== this.res) { for (const q of this.tiles.values()) drop(q); this.tiles.clear(); this.todo = null; this.res = res; }
    this.aim(me, wide); const near = wide < 0.62; ctx.imageSmoothingEnabled = true; ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    if (near) { this.ground(race); this.shades(race, dt); this.bodies(race, dt); this.high(race, me); this.air(dt); }
    if (wide > 0.34) { const far = this.picture(), k = this.S / far.S, { ca, sa } = this; ctx.globalAlpha = near ? smooth((wide - 0.34) / 0.26) : 1; if (!near) { ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.fillStyle = '#1f55a0'; ctx.fillRect(0, 0, W, H); } ctx.setTransform(k * ca, -k * sa, k * sa, k * ca, this.ox - k * (far.ox * ca + far.oy * sa), this.oy - k * (far.oy * ca - far.ox * sa)); ctx.drawImage(far.canvas, 0, 0); this.above(race, dt, crew); ctx.globalAlpha = 1; if (names && wide > 0.9) this.names(); if (ghost) this.ghost(ghost); }
    this.tags = race.rigs.filter((b) => b !== me).map((b) => { const [x, y] = this.at(b.X, b.Y, 74 + (b.Z ?? 0) / LIFT); return { b, x: x / r, y: y / r, on: wide < 0.1 && x > 20 && x < W - 20 && y > 0 && y < H }; }); ctx.setTransform(1, 0, 0, 1, 0, 0);
  }
  ground(race) {
    const { ctx, mx, my, R, res } = this, Z = TILE / res, e = PAD / res; this.world(); for (let x = floor((mx - R) / Z); x <= (mx + R) / Z; x++) for (let y = floor((my - R) / Z); y <= (my + R) / Z; y++) if (this.sees((x + 0.5) * Z, (y + 0.5) * Z, Z * 0.72)) ctx.drawImage(this.tile(x, y), x * Z - e, y * Z - e, Z + e * 2, Z + e * 2);
    const { x0, x1, y0, y1 } = this.road.box; ctx.drawImage(this.wear, x0 - SKID, y0 - SKID, x1 - x0 + SKID * 2, y1 - y0 + SKID * 2); for (const p of this.works) if (this.shown(p)) { floorOf(this.pen(p), p, this.time(p)); if (p.cover > race.clock) this.buried(p, race.clock); }
    for (const q of race.rubble) if (this.sees(q.x, q.y, 70)) { this.stand(q.x, q.y); const old = max(0, race.t - q.until + 2) / 2, k = min(1, 0.5 + (race.t - q.born) * 4) * (1 - old * 0.6); ctx.globalAlpha = 1 - old; ctx.scale(k, k); ctx.drawImage(rubbleArt(q.id), -62, -56, 124, 112); ctx.globalAlpha = 1; }
  }
  // Molozla örtülen çukur ya da yağ
  buried(p, clock) { const { ctx } = this, left = p.cover - clock, q = this.road.at(p.s, p.off), k = min(1, 0.5 + (COVER - left) * 3) * (p.kind === 'yag' ? 2 : 1.6); this.stand(q.x, q.y, 0, k, p.kind === 'yag' ? q.a - this.cam.a : 0); ctx.globalAlpha = min(1, left / 1.5); ctx.drawImage(rubbleArt(p.id), -62, -56, 124, 112); ctx.globalAlpha = 1; }
  shown(p) { const q = this.road.at(p.s); return this.sees(q.x, q.y, WORKS[p.kind].len / 2 + 200); }
  time(p) { return { t: this.clock, a: turnOf(p, this.clock) - this.road.at(p.s).a }; }
  pen(p, S = this.S) { const { road } = this, k = new Pen(this.ctx, (u, v, z = 0) => { const q = road.at(p.s + u, v); return this.at(q.x, q.y, z); }, S, road.at(p.s).half); k.turn = wrap(road.at(p.s).a - this.cam.a); this.ctx.setTransform(1, 0, 0, 1, 0, 0); return k; }

  // Hareketlilerin gölgesi, nişan halkaları
  shades(race, dt) {
    const { ctx, S } = this, [sx, sy] = SUN; for (const m of this.marks) m.t += dt; this.marks = this.marks.filter((m) => m.t < 1);
    this.world(); ctx.fillStyle = ctx.strokeStyle = SOFT; ctx.lineCap = 'round'; for (const q of this.site.cranes) { const l = craneShade(this, q, SUN); ctx.lineWidth = 15; ctx.beginPath(); ctx.moveTo(l.mast[0], l.mast[1]); ctx.lineTo(l.mast[2], l.mast[3]); ctx.stroke(); ctx.lineWidth = 11; ctx.beginPath(); ctx.moveTo(l.jib[0], l.jib[1]); ctx.lineTo(l.jib[2], l.jib[3]); ctx.stroke(); if (l.load) ctx.fillRect(l.load[0] - 26, l.load[1] - 7, 52, 14); }
    for (const b of race.rigs) { if (!this.sees(b.X, b.Y, 220)) continue; const h = 11 + (b.Z ?? 0) / LIFT, [x, y] = this.at(b.X + sx * h, b.Y + sy * h), a = b.A - this.cam.a, c = cos(a) * S, s = sin(a) * S; ctx.setTransform(c, s, -s, c, x, y); ctx.fillStyle = `rgba(58,36,48,${b.done !== null ? 0.14 : 0.32 - min(0.14, h / 700)})`; ctx.beginPath(); ctx.roundRect(-60, -28, 116, 56, 9); ctx.fill(); }
    for (const q of race.lumps) { const u = (race.t - q.t0) / (q.t1 - q.t0); if (!this.sees(q.x, q.y, 90)) continue; this.stand(q.x, q.y); ctx.scale(1, 0.92); ctx.beginPath(); ctx.arc(0, 0, HURL.r * (1.35 - 0.35 * u), 0, TAU); ctx.lineWidth = 4; ctx.strokeStyle = `rgba(217,64,47,${0.35 + 0.6 * u})`; ctx.stroke(); oval(ctx, 0, 0, HURL.r * u, HURL.r * u, 'rgba(58,36,48,.3)'); }
    // Dolu kovanın nereye savuracağı
    const { mine } = this; if (mine.load && mine.done === null && race.t > 0 && !(mine.fx.air > 0)) { const rel = max(-0.9, min(0.9, wrap(mine.a - mine.ra))), far = HURL.far + max(0, mine.f) * HURL.time, q = this.road.at(mine.s + far, max(-mine.half + 26, min(mine.half - 26, mine.off + max(-0.6, min(0.6, Math.tan(rel))) * far))); this.stand(q.x, q.y); ctx.scale(1, 0.92); ctx.beginPath(); for (let i = 0; i < 4; i++) { const a = (i / 4) * TAU + 0.35; ctx.moveTo(cos(a) * 40, sin(a) * 40); ctx.arc(0, 0, 40, a, a + 0.87); } ctx.lineCap = 'round'; for (const [w, tone] of [[8, 'rgba(28,36,48,.55)'], [4.5, '#fff6df']]) { ctx.lineWidth = w; ctx.strokeStyle = tone; ctx.stroke(); } }
  }

  bodies(race, dt) {
    const { list, S } = this; list.length = 0; const add = (y, kind, q) => list.push([y, kind, q]), line = (x, y) => this.oy + S * (y * this.ca - x * this.sa);
    for (const q of this.site.grid.around(this.mx, this.my, this.R + 200)) { const r = q.kind === 'agac' ? 90 : q.w / 2 + q.h + 40; if (this.sees(q.x, q.y, r)) add(line(q.x, q.y) + (q.kind === 'agac' ? 0 : (abs(cos(q.a - this.cam.a)) * q.d + abs(sin(q.a - this.cam.a)) * q.w) * 0.42 * S), q.kind === 'agac' ? 'wood' : 'block', q); }
    for (const q of this.fans) if (this.sees(q.x, q.y, 30)) add(line(q.x, q.y), 'fan', q); for (const q of race.heaps) if (this.sees(q.x, q.y, 80)) add(line(q.x, q.y) + 14 * S, 'heap', q);
    for (const b of race.rigs) { this.feelOf(b, dt); if (this.sees(b.X, b.Y, 260)) add(line(b.X, b.Y) + (b.fx.air > 0 ? 50 * S : 0), 'rig', b); } for (const q of race.props) if (!race.wreck.has(q.id) && this.sees(q.x, q.y, 60)) add(line(q.x, q.y), 'prop', q); this.stands(add);
    list.sort((a, b) => a[0] - b[0]); for (const [, kind, q] of list) this[kind](q);
  }
  stands(add) { for (const p of this.works) if (bodyOf[p.kind] && this.shown(p)) for (const [v, fn] of bodyOf[p.kind]) { const q = this.road.at(p.s, v); add(this.at(q.x, q.y)[1] + 4 * this.S, 'part', [p, fn]); } }
  part([p, fn]) { fn(this.pen(p), p, this.time(p)); }
  block(q) { const c = cos(q.a), s = sin(q.a), k = new Pen(this.ctx, (u, v, z = 0) => this.at(q.x + c * u - s * v, q.y + s * u + c * v, z), this.S, 0); k.turn = q.a - this.cam.a; k.now = this.now; this.ctx.setTransform(1, 0, 0, 1, 0, 0); ART[q.kind](k, q); }
  wood(q) { this.stand(q.x, q.y); this.ctx.drawImage(leaf(floor(q.r * 7) % 4), -55, -100, 110, 110); }
  heap(q) { const { ctx } = this, k = 0.3 + 0.7 * smooth(1 - (q.ready - this.raceT) / HEAP.back); this.stand(q.x, q.y, 0, k); ctx.drawImage(heapArt(q.id), -62, -74, 130, 120); if (k >= 1 && !this.mine.load && this.mine.done === null && this.raceT > 0 && hypot(q.x - this.mine.X, q.y - this.mine.Y) < 900) { this.stand(q.x, q.y, 74 + sin(this.now * 6) * 5); this.arrow(YEL); } }
  arrow(tone) { const { ctx } = this; ctx.beginPath(); ctx.moveTo(-15, -20); ctx.lineTo(15, -20); ctx.lineTo(0, 2); ctx.closePath(); ctx.lineJoin = 'round'; ctx.lineWidth = 7; ctx.strokeStyle = INK; ctx.stroke(); ctx.fillStyle = tone; ctx.fill(); }
  fan(q) { const { mine, ctx } = this, d = hypot(mine.X - q.x, mine.Y - q.y), hop = d < 380 && mine.f > 120 ? abs(sin(this.now * 8 + q.t)) * 9 : 0, dir = atan2(mine.Y - q.y, mine.X - q.x) - this.cam.a; this.stand(q.x + SUN[0] * 9, q.y + SUN[1] * 9); oval(ctx, 0, 0, 12, 8, SOFT); this.stand(q.x, q.y, (8 + hop) / LIFT); if (q.skin === null) this.head(worker(q.hat), null, 12, dir); else this.head(null, q.skin, 12, dir); }

  // --- kepçe --------------------------------------------------------------------------------------------

  feelOf(b, dt) {
    let f = this.feel.get(b); if (!f) this.feel.set(b, (f = { bend: 0, lift: 3, emit: 0, bob: random() * 9 })); const v = hypot(b.vx, b.vy), t = this.raceT, air = b.fx.air > 0; f.bend += ((air ? 0 : b.st) * 0.42 - f.bend) * min(1, dt * 11);
    const u = b.act ? (t - b.act.t) / (b.act.kind === 'bos' ? 0.3 : 0.5) : 2, want = u < 1 ? 6 + sin(max(0, u) * PI) * (b.act.kind === 'bos' ? 26 : 50) : b.load ? 13 : 2; f.lift += (want - f.lift) * min(1, dt * (u < 1 ? 26 : 9)); f.reach = u < 1 ? sin(max(0, u) * PI) * 13 : 0;
    const k = air ? 1 - b.fx.air / b.flight : 0, dip = t - (b.dip ?? -9), jolt = t - (b.jolt ?? -9); b.Z = (air ? b.from * LIFT * (1 - k) + 290 * b.flight * b.flight * k * (1 - k) : b.lift * LIFT) - (dip < 0.28 ? sin((dip / 0.28) * PI) * 11 : 0) + (jolt < 0.2 ? sin((jolt / 0.2) * PI) * 7 : 0);
    f.emit += dt; if (f.emit < 0.04 || this.bits.length > 360 || !this.sees(b.X, b.Y, 90)) return; f.emit = 0; const c = cos(b.A), s = sin(b.A), P = (x, y) => [b.X + x * c - y * s, b.Y + x * s + y * c], dirt = DUST[b.zone] ?? DUST.kapi, loose = b.zone === 'kazi' || b.walk || b.slide || b.slip > 110;
    if (!air && v > 150 && (loose || random() < 0.25)) for (const y of [-22, 22]) { const [x, z] = P(-44, y); this.bits.push({ x, y: z, z: 3, vx: b.vx * 0.2 + any(-24, 24), vy: b.vy * 0.2 + any(-24, 24), vz: any(12, 44), g: 0, t: 0, life: any(0.4, 0.8), r: 7, grow: loose ? 34 : 20, col: [...dirt, loose ? 0.6 : 0.34], cell: C.puff, soft: true }); if (b.slip > 110 || b.slide) this.skid(b, x, z, v); }
    { const [x, y] = P(-29, 10); if (b.gas && random() < 0.5) this.bits.push({ x, y, z: 38 + b.Z / LIFT, vx: b.vx * 0.55, vy: b.vy * 0.55, vz: any(40, 80), g: 0, t: 0, life: any(0.35, 0.6), r: 4, grow: 18, col: [0.24, 0.23, 0.28, b.boost > 0 ? 0.6 : 0.34], cell: C.puff, soft: true }); }
    if (b.boost > 0) for (const y of [-11, 11]) { const [x, z] = P(-62, y); this.bits.push({ x, y: z, z: 12 + b.Z / LIFT, vx: b.vx * 0.5, vy: b.vy * 0.5, vz: 0, g: 0, t: 0, life: any(0.16, 0.3), r: any(12, 16), grow: -34, col: y > 0 ? [1, 0.5, 0.12, 1] : [1, 0.8, 0.2, 1], cell: C.spark }); }
    if (b.scrape && v > 160) this.puff(b.hx ?? b.x, b.hy ?? b.y, 10, 2, { v: 90, up: 130, g: -420, life: 0.35, r: 3.6, col: [1, 0.75, 0.35, 1], vx: b.vx * 0.6, vy: b.vy * 0.6 });
  }
  // İz yolda kalır, sonraki yarışta da durur
  skid(b, x, y, v) { const c = this.worn, a = atan2(b.vy, b.vx), l = v * 0.045; c.strokeStyle = b.oiled > this.raceT - 1.6 ? 'rgba(22,16,36,.34)' : b.zone === 'kazi' ? 'rgba(92,54,28,.22)' : 'rgba(30,26,34,.2)'; c.lineWidth = 11; c.beginPath(); c.moveTo(x - cos(a) * l, y - sin(a) * l); c.lineTo(x + cos(a) * 5, y + sin(a) * 5); c.stroke(); }
  rig(b) {
    const { ctx, now } = this, f = this.feel.get(b), v = abs(b.f), mine = b === this.mine, off = b.fx.ghost > 0 && !(b.fx.air > 0), bump = v < 20 ? sin(now * 38 + b.id) * 0.35 : sin(now * 27 + b.id * 3) * min(1, v / 500) * 0.8, z = b.Z + bump, F = b.A + f.bend * 0.55, B = b.A - f.bend * 0.45, H = z / LIFT, down = sin(b.A - this.cam.a) > 0; ctx.globalAlpha = b.done !== null ? 0.36 : off ? 0.55 : 1;
    const c = cos(F), s = sin(F), P = (x, y, h) => this.at(b.X + x * c - y * s, b.Y + x * s + y * c, h + H), out = 53 + f.reach, model = bucket(!!b.load), arm = () => { ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.lineCap = 'round'; for (const y of [-17, 17]) { ctx.beginPath(); ctx.moveTo(...P(14, y, 20)); ctx.lineTo(...P(out - 9, y, f.lift + 8)); ctx.lineWidth = 9.5 * this.S; ctx.strokeStyle = INK; ctx.stroke(); ctx.lineWidth = 5.4 * this.S; ctx.strokeStyle = tint(COLORS[b.color].hex, 0.2); ctx.stroke(); } };
    const scoop = () => { const back = () => this.pile(model, b.X + c * out, b.Y + s * out, F, { z: z + f.lift * LIFT, halo: mine }); if (down) { arm(); back(); } else { back(); arm(); } }, nose = () => this.pile(front(b.color), b.X, b.Y, F, { z, halo: mine }), tail = () => { this.pile(rear(b.color), b.X, b.Y, B, { z, halo: mine }); this.stand(b.X - 6 * cos(B), b.Y - 6 * sin(B), 25 + H + abs(sin(now * 9 + f.bob)) * min(2, v / 300)); this.head(driver(b.color), null, 15, b.fx.air > 0 && b.w ? now * 14 : F - this.cam.a + b.st * 0.7, b.fx.air > 0 && abs(b.w) > 3 || (now * 0.37 + f.bob) % 1 < 0.03); };
    for (const fn of down ? [tail, nose, scoop] : [scoop, nose, tail]) fn(); const on = (now * 1.7 + f.bob) % 1 < 0.5, [x, y] = this.at(b.X - 23 * cos(B) + 12 * sin(B), b.Y - 23 * sin(B) - 12 * cos(B), 30 + H); ctx.setTransform(this.S, 0, 0, this.S, x, y); oval(ctx, 0, 0, 5.4, 5.4, INK); oval(ctx, 0, 0, 3.6, 3.6, on ? '#ffb52e' : '#a8641a'); ctx.globalAlpha = 1;
    if (b.jolt > this.raceT - 1 || b.buried > this.raceT - 1) { for (let i = 0; i < 3; i++) { const a = now * 7 + (i * TAU) / 3; this.stand(b.X, b.Y, 66 + H); oval(ctx, cos(a) * 20, sin(a) * 7, 5, 5, INK); oval(ctx, cos(a) * 20, sin(a) * 7, 3.2, 3.2, '#ffd23c'); } }
  }

  // --- üstte duranlar: parçaların tepesi, vinçler, giriş takı, uçan moloz ----------------------------------

  high(race, me) {
    for (const p of this.works) if (this.shown(p)) this.tops(p); this.gantry(44, race);
    for (const q of race.lumps) this.lump(q, race.t); const o = race.t > 0 && me.done === null ? mark(race, me) : null; if (o) { this.stand(o.X, o.Y, 96 + sin(this.now * 9) * 6); this.arrow('#ff6a45'); }
    for (const q of this.site.cranes) crane(this, q); for (const p of this.works) if (this.shown(p)) this.plate(p);
  }
  lump(q, t) { const u = max(0, min(1, (t - q.t0) / (q.t1 - q.t0))), x = q.x0 + (q.x - q.x0) * u, y = q.y0 + (q.y - q.y0) * u, z = 40 * (1 - u) + 340 * u * (1 - u), r = dice(q.id); if (!this.sees(x, y, 160)) return; for (let i = 0; i < 9; i++) { const a = r() * TAU + this.now * (3 + r() * 5), d = 8 + r() * 20 * (0.5 + u); this.stand(x, y, z + (r() - 0.5) * 34); stone(this.ctx, cos(a) * d, sin(a) * d * 0.8, 7 + r() * 6, ['#c9bba6', '#a99a89', '#c2553d'][i % 3], q.id * 9 + i); } }
  tops(p) {
    const k = this.pen(p), now = this.time(p), L = WORKS[p.kind].len / 2 + 30; HIGH[p.kind]?.(k, p, now, () => {}); const on = (this.now + p.id * 0.3) % 0.9 < 0.45; for (const s of [-1, 1]) for (const e of [-1, 1]) { k.line([[e * L, s * (k.half + 6), 0], [e * L, s * (k.half + 6), 20]], 4, '#59617e', 2.6); k.dot(e * L, s * (k.half + 6), 23, on ? 6 : 5, on ? '#ffb52e' : '#a8641a', 2.4); }
  }
  // Parçanın adı: solda, bariyerin gerisindeki sarı levha
  plate(p) {
    const { ctx, road } = this, L = WORKS[p.kind].len / 2, q = road.at(p.s - L * 0.6, -(road.at(p.s).half + WALK + 6)), text = label(p).toLocaleUpperCase('tr'); this.stand(q.x, q.y); ctx.font = '800 25px "Barlow Condensed", sans-serif'; const w = ctx.measureText(text).width + 58; if (this.cam.up > 0.5) ctx.translate(-w / 2 - 6, 0);
    ctx.fillStyle = INK; for (const x of [-w / 2 + 16, w / 2 - 20]) ctx.fillRect(x, -30, 5, 32); panel(ctx, -w / 2, -64, w, 38, YEL, { r: 5, line: 3.5 }); ctx.lineWidth = 1.6; ctx.strokeStyle = INK; ctx.beginPath(); ctx.roundRect(-w / 2 + 4, -60, w - 8, 30, 3); ctx.stroke(); write(ctx, text, 17, -43.5, 25, INK, { gap: 0.5 }); ctx.translate(-w / 2 + 23, -45); this.head(ball(p.owner.color), null, 11.5, 0.6);
  }
  // Çizginin üstündeki kafes tak ve başlangıç lambaları
  gantry(s, race) {
    const p = this.road.at(s); if (!this.sees(p.x, p.y, 420)) return; const { ctx, S } = this, h = p.half + WALK - 6, a = p.a - this.cam.a, Z = 34; for (const k of [-1, 1]) { const q = this.road.at(s, k * h); ctx.setTransform(1, 0, 0, 1, 0, 0); for (const [w, tone] of [[15, INK], [10, YEL]]) { ctx.beginPath(); ctx.moveTo(...this.at(q.x, q.y)); ctx.lineTo(...this.at(q.x, q.y, Z)); ctx.lineCap = 'butt'; ctx.lineWidth = w * S; ctx.strokeStyle = tone; ctx.stroke(); } }
    this.stand(p.x, p.y, Z, 1, a); ctx.lineCap = ctx.lineJoin = 'round'; for (const [w, tone] of [[9, INK], [4.6, YEL]]) { ctx.lineWidth = w; ctx.strokeStyle = tone; ctx.beginPath(); for (const x of [-20, 20]) { ctx.moveTo(x, -h); ctx.lineTo(x, h); } for (let y = -h, i = 0; y < h - 4; y += 26, i++) { ctx.moveTo(i % 2 ? 20 : -20, y); ctx.lineTo(i % 2 ? -20 : 20, min(h, y + 26)); } ctx.stroke(); }
    ctx.rotate(this.cam.up > 0.5 ? PI / 2 : -PI / 2); panel(ctx, -128, -23, 256, 46, YEL, { r: 4, line: 4 }); ctx.lineWidth = 1.8; ctx.strokeStyle = INK; ctx.strokeRect(-123, -18, 246, 36); write(ctx, 'BİTİŞ: ÇOK YAKINDA', 0, 2, 31, INK, { gap: 0.5 });
    if (race.t < 0.8) { const n = race.t >= 0 ? 0 : ceil(-race.t), go = race.t >= 0; panel(ctx, -56, -64, 112, 38, INK, { r: 8, line: 0 }); for (let k = 0; k < 3; k++) oval(ctx, (k - 1) * 34, -45, 13, 13, go ? '#3df08a' : k < 4 - n ? '#ff3b30' : '#4a4358'); }
  }

  // --- proje paftası ------------------------------------------------------------------------------------------

  picture() {
    const { canvas } = this, W = canvas.width, H = canvas.height, key = `${W}|${H}|${Object.values(this.pads)}`; if (this.far?.key === key) return this.far; drop(this.far?.canvas); const pic = store(W, H), o = this.whole(), c = pic.getContext('2d'); this.far = { key, canvas: pic, S: o.S, ox: W / 2 - o.S * o.x, oy: H / 2 - o.S * o.y };
    c.setTransform(o.S, 0, 0, o.S, this.far.ox, this.far.oy); this.soil.sheet(c, this.dpr / o.S, [-this.far.ox / o.S, -this.far.oy / o.S, W / o.S, H / o.S]); return this.far;
  }
  above(race, dt, crew) {
    const { ctx } = this, list = [], add = (y, kind, q) => list.push([y, kind, q]); for (const p of this.works) floorOf(this.pen(p), p, this.time(p)); if (crew) for (const b of race.rigs) { if (b.done !== null) continue; if (!this.feel.get(b)) this.feelOf(b, dt); add(this.at(b.X, b.Y)[1], 'rig', b); }
    this.stands(add); list.sort((a, b) => a[0] - b[0]); const a = ctx.globalAlpha; for (const [, kind, q] of list) { this[kind](q); ctx.globalAlpha = a; } for (const p of this.works) this.tops(p);
  }
  // Adlar yolun dışına yazılır; üst üste gelen öbür yana geçer
  names() { const k = this.dpr, taken = [{ x: 0, y: 0, w: 460 * k, h: 78 * k }]; for (const p of this.works) this.name(p, k, taken); }
  name(p, k, taken) {
    const { ctx, road } = this, q = road.at(p.s), out = q.half + WALK + 34, flat = abs(cos(q.a)) > 0.6, first = flat ? (cos(q.a) > 0 ? -1 : 1) : sin(q.a) > 0 ? -1 : 1, text = label(p); ctx.font = '800 17px "Barlow Condensed", sans-serif'; ctx.setTransform(1, 0, 0, 1, 0, 0); const w = ctx.measureText(text).width + 34, put = (side) => { const e = road.at(p.s, side * out), [x, y] = this.at(e.x, e.y); return { x: x - (flat ? w / 2 : side === first ? 0 : w) * k, y: y + (flat ? (side === first ? -23 : -3) : -13) * k, w: w * k, h: 26 * k }; }, free = (r) => r.y > 2 && !taken.some((o) => r.x < o.x + o.w && o.x < r.x + r.w && r.y < o.y + o.h && o.y < r.y + r.h), box = [put(first), put(-first)].find(free) ?? put(first); taken.push(box); ctx.setTransform(k, 0, 0, k, box.x, box.y + 13 * k); panel(ctx, 0, -13, w, 26, YEL, { r: 5, line: 2.5 }); write(ctx, text, 27, 1.5, 17, INK, { align: 'left' }); ctx.translate(14, 0); this.head(ball(p.owner.color), null, 8, 0.6);
  }
  ghost({ p, bad, hold }) {
    const { ctx } = this, k = this.pen(p), L = WORKS[p.kind].len / 2; k.shape(k.strip(-L - 24, L + 24, -k.half + 3, k.half - 3), bad ? 'rgba(235,52,40,.5)' : 'rgba(255,255,255,.2)', 4, bad ? '#ff5a45' : '#fff6df'); const list = [], keep = this.works; this.works = [p]; floorOf(k, p, this.time(p)); this.stands((y, kind, q) => list.push([kind, q])); for (const [kind, q] of list) this[kind](q); this.tops(p); this.works = keep;
    if (bad) { this.pen(p); k.shape(k.strip(-L - 24, L + 24, -k.half + 3, k.half - 3), 'rgba(235,40,30,.45)', 0); }
    if (hold) { const q = this.road.at(p.s, p.off), S = max(this.S, 0.62 * this.dpr); const [x, y] = this.at(q.x, q.y); ctx.setTransform(S, 0, 0, S, x + 26 * S, y - (34 + sin(this.now * 5) * 3) * S); this.head(driver(hold.color), null, 20, atan2(34, -26)); }
  }
  // Sondaki küçük resim: paftanın o anki hâli
  photo(w, h, works = this.works) {
    const pic = this.picture(), out = Object.assign(document.createElement('canvas'), { width: w, height: h }), ctx = out.getContext('2d'), { x0, x1, y0, y1 } = this.road.box, m = 236, X = pic.ox + (x0 - m) * pic.S, Y = pic.oy + (y0 - m) * pic.S, bw = (x1 - x0 + m * 2) * pic.S, bh = (y1 - y0 + m * 2) * pic.S, k = min(w / bw, h / bh), keep = Object.fromEntries(['ctx', 'cam', 'S', 'ca', 'sa', 'ox', 'oy', 'works'].map((q) => [q, this[q]]));
    const dx = (w - bw * k) / 2 - X * k, dy = (h - bh * k) / 2 - Y * k; ctx.fillStyle = '#1f55a0'; ctx.fillRect(0, 0, w, h); ctx.imageSmoothingQuality = 'high'; ctx.setTransform(k, 0, 0, k, dx, dy); ctx.drawImage(pic.canvas, 0, 0); if (works) { Object.assign(this, { ctx, cam: { a: 0, up: 0, fast: 0 }, S: pic.S * k, ca: 1, sa: 0, ox: pic.ox * k + dx, oy: pic.oy * k + dy, works }); this.world(); const o = this.road.box; ctx.globalAlpha = 0.9; ctx.drawImage(this.wear, o.x0 - SKID, o.y0 - SKID, o.x1 - o.x0 + SKID * 2, o.y1 - o.y0 + SKID * 2); ctx.globalAlpha = 1; this.above({ rigs: [] }, 0, false); for (const p of works) this.pin(p); Object.assign(this, keep); } return out;
  }
  // Küçük resimde parçanın sahibi: numarası, kendi renginde
  pin(p) { const { ctx, road } = this, { x0, x1, y0, y1 } = road.box, q = road.at(p.s), [a, b] = [-1, 1].map((side) => road.at(p.s, side * (q.half + WALK + 70))), far = (o) => hypot(o.x - (x0 + x1) / 2, (o.y - (y0 + y1) / 2) * 2), e = far(a) < far(b) ? a : b, [x, y] = this.at(e.x, e.y); ctx.setTransform(1, 0, 0, 1, x, y); oval(ctx, 0, 0, 14, 14, INK); oval(ctx, 0, 0, 12, 12, COLORS[p.owner.color].hex); write(ctx, String(p.id), 0, 1.5, 19, '#fff'); }

  // --- olaylar --------------------------------------------------------------------------------------------

  // Dökülen, saçılan taşlar
  chips(x, y, z, n, o = {}) { for (let i = 0; i < n; i++) this.puff(x, y, z, 1, { v: 210, lo: 60, up: 300, g: -720, life: 0.7, r: 5, col: CHIP[i % 3], cell: C.spark, ...o }); }
  hear(e, race, me) {
    if (['wall', 'bump', 'smash', 'finish'].includes(e.type)) super.hear(e, race, me); const b = race.byId.get(e.id); if (!b || !this.cam || hypot(b.x - this.cam.fx, b.y - this.cam.fy) > 1500) return; const mine = e.id === me, col = DUST[b.zone] ?? DUST.kapi, x = e.x ?? b.x, y = e.y ?? b.y, dust = (n, o = {}) => this.puff(x, y, 6, n, { v: 130, up: 60, life: 0.7, r: 12, grow: 34, col: [...col, 0.6], cell: C.puff, soft: true, vx: b.vx * 0.25, vy: b.vy * 0.25, ...o }), star = () => this.puff(b.x, b.y, 26, 1, { v: 0, life: 0.18, r: 96, col: [1, 0.86, 0.6, 0.9], cell: C.star }), shake = (k) => { this.kick = max(this.kick, k); };
    if (e.type === 'is') { if (e.what === 'dustu') { dust(8); this.chips(x, y, 10, 9); if (mine) shake(0.7); } if (e.what === 'gate') { this.puff(x, y, 24, 14, { v: 240, up: 240, g: -520, life: 0.5, r: 5, col: [1, 0.4, 0.3, 1], vx: b.vx * 0.5, vy: b.vy * 0.5 }); if (mine) shake(0.6); } if (e.what === 'savruldu') { star(); if (mine) shake(0.6); } if (e.what === 'kum') dust(9, { col: [0.9, 0.76, 0.5, 0.6] }); if (e.what === 'sarsildi' && mine) shake(0.3); }
    if (e.type === 'kondu') { dust(9); if (mine) shake(0.35); } if (e.type === 'usta' || e.type === 'turbo') this.puff(b.x, b.y, 30, 1, { v: 0, life: 0.45, r: 46, grow: 210, col: [1, 0.77, 0.16, 0.9], cell: C.ring });
    if (e.type === 'doldu') { this.chips(x, y, 12, 6, { v: 130, up: 200 }); dust(4); } if (e.type === 'indi') { this.chips(x, y, 8, 9, { v: 170, up: 200, vx: 0 }); dust(6, { vx: 0, vy: 0 }); } if (e.type === 'orttu') { this.chips(x, y, 8, 14); dust(9, { vx: 0, vy: 0 }); }
    if (e.type === 'gomdu') { this.chips(x, y, 40, 18, { v: 260 }); dust(9); star(); if (mine) shake(0.6); } if (e.type === 'moloz') { this.chips(x, y, 10, 13, { vx: b.vx * 0.6, vy: b.vy * 0.6 }); dust(6); if (mine) shake(0.45); }
    if (e.type === 'devir') { const o = race.byId.get(e.other); this.puff(o.x, o.y, 26, 1, { v: 0, life: 0.2, r: 110, col: [1, 0.86, 0.6, 0.9], cell: C.star }); dust(6); if (mine || e.other === me) shake(0.5); } if (e.type === 'back') dust(8);
  }
}
