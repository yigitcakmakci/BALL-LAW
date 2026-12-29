// Kovalamacanın görüntüsü: SON DURAK'ın kalemi ve ışığı (durak/flat.js), semtin tepesinden, kuzey hep yukarıda.
// Zemin kare kare saklanır; gerisi her karede çizilir. Oyun durumunu yalnızca okur.
import { INK, TAU, oval, panel, write } from '../town/art.js';
import { C } from '../durak/atlas.js';
import { Flat } from '../durak/flat.js';
import { LIFT, SEAT, ball, cone as beam, dolmus, face, faceKey, glow, have, heightOf, hoop, roof, tick, tint, tree } from '../durak/flat-art.js';
import { TONE, corners } from '../durak/city.js';
import { drop, onWipe, store } from '../vault.js';
import { COLORS } from '../shared.js';
import { BLUE, FACE, RED, bar, cap, cone, hands, jeep, plate, tower, vest } from './art.js';
import { ISLE, SHORE, TALL, WIDE } from './map.js';
import { LAST, SEATS, TAIL } from './rules.js';
import { ZONE, spotted, standing } from './chase.js';
import { Ground } from './ground.js';
import { zoneAt } from './scene.js';
const { sin, cos, min, max, abs, exp, hypot, atan2, floor, ceil, random, PI } = Math;
const any = (a, b) => a + random() * (b - a), smooth = (t) => { const k = max(0, min(1, t)); return k * k * (3 - 2 * k); };
const calm = matchMedia('(prefers-reduced-motion: reduce)'), TILE = 512, PAD = 2, KEEP = 130;
const AMB = { sanayi: [120, 98, 134], bulvar: [110, 96, 168], carsi: [132, 102, 146], istasyon: [100, 114, 158], sahil: [100, 116, 182] }, RIBBON = ['#ff3d9a', '#ffd23c', '#2de2e6', '#7be36b', '#b06bff', '#ff6a3d'];
// Ayakta gidenler: ikisi kapılardan sarkar, ikisi koridorda dikilir. Çökünce hepsi koltuk aralarına iner
const STANDS = [[-5, 27, 25], [-5, -27, 25], [12, 0, 38], [-22, 0, 38]], DOWN = [[12, 0], [-5, 0], [-22, 0], [-36, 0]];

export class Night extends Flat {
  constructor(canvas, town, scene) {
    super(canvas, town, scene); Object.assign(this, { town, tiles: new Map(), born: new Map(), says: [], hint: null, wheel: { x: 3820, y: SHORE + 204 }, boat: { x: 1880, y: SHORE + 128, a: 0 }, amb: [...AMB.carsi], guide: true }); this.shades();
    onWipe(() => this.tiles.clear());
  }
  lay() { this.soil = new Ground(this.road); }
  people() { this.fans = this.city.folk; }
  fresh() { super.fresh(); this.says.length = 0; this.born.clear(); }
  folkAt(q, k) { return this.road.on(q.seg, (q.x - q.seg.x) * q.seg.ux + (q.y - q.seg.y) * q.seg.uy - 46 + k * 24, q.side * (q.half + 14 + (k % 2) * 12)); }
  // Öndeki evler arkadakinin yanan camlarını örter: her ev için, önünde duranların ekrandaki biçimi. Bakış hiç dönmediğinden bir kez hesaplanır
  shades() {
    const { blocks, grid } = this.city, deep = (b) => b.y + (abs(cos(b.a)) * b.d + abs(sin(b.a)) * b.w) * 0.5, size = 9000;
    for (const b of blocks) { const up = heightOf(b) * (0.08 + 0.92 * smooth((cos(b.a) + 0.5) / 0.9)), c = corners(b); b.deep = deep(b); b.forms = [c.map(([x, y]) => [x, y - up]), ...c.map(([x, y], i) => { const [X, Y] = c[(i + 1) % 4]; return [[x, y], [X, Y], [X, Y - up], [x, y - up]]; })]; const all = b.forms.flat(); b.box = [min(...all.map((p) => p[0])), min(...all.map((p) => p[1])), max(...all.map((p) => p[0])), max(...all.map((p) => p[1]))]; }
    for (const b of blocks) { b.veils = []; for (const o of grid.around(b.x, b.y, 420)) { if (o.is !== 'block' || o === b || o.deep <= b.deep || o.box[0] > b.box[2] || o.box[2] < b.box[0] || o.box[1] > b.box[3] || o.box[3] < b.box[1]) continue; for (const form of o.forms) { const p = new Path2D(); p.rect(-size, -size, size * 3, size * 3); form.forEach(([x, y], i) => p[i ? 'lineTo' : 'moveTo'](x, y)); p.closePath(); b.veils.push(p); } } }
  }
  block(b) { const n = this.shine.length; super.block(b); for (let i = n; i < this.shine.length; i++) this.shine[i].push(b); }

  // --- kamera: aracın gittiği yöne açılır -----------------------------------------------------------------

  // near: 0 oyun, 1 en yakın. at: [x, y] verilirse oraya bakar
  look(b, dt, { near = 0, cut = false, at = null } = {}) {
    const v = hypot(b.vx, b.vy); let c = this.cam; if (!c || cut) c = this.cam = { a: 0, x: at?.[0] ?? b.X, y: at?.[1] ?? b.Y, lx: 0, ly: 0, fast: 0, near, up: 0, jump: 0 };
    const ease = (k) => 1 - exp(-k * dt); c.near += (near - c.near) * ease(3); c.fast += (min(1, v / 560) - c.fast) * ease(1.5); const lead = 0.42 * (1 - c.near); c.lx += (b.vx * lead - c.lx) * ease(2.6); c.ly += (b.vy * lead * 0.8 - c.ly) * ease(2.6);
    const x = at ? at[0] : b.X, y = at ? at[1] : b.Y, d = hypot(x - (c.tx ?? x), y - (c.ty ?? y)); if (d > 260) c.jump = 1; c.tx = x; c.ty = y; c.jump = max(0, c.jump - dt * 2.2); const k = at ? ease(3) : c.jump > 0 ? ease(9) : 1; c.x += (x - c.x) * k; c.y += (y - c.y) * k; // ışınlanınca kayarak yetişir
    c.fx = b.X; c.fy = b.Y; this.kick = max(0, this.kick - dt * 3.6);
  }
  // Fare ya da dokunma için: ekrandan semte
  toWorld(px, py) { return [(px * this.dpr - this.ox) / this.S, (py * this.dpr - this.oy) / this.S]; }

  tile(ix, iy) {
    const key = (ix + 64) * 512 + iy + 64; let q = this.tiles.get(key); if (q) { this.tiles.delete(key); this.tiles.set(key, q); return q; }
    if (this.tiles.size >= KEEP) { const [k, old] = this.tiles.entries().next().value; drop(old); this.tiles.delete(k); }
    q = store(TILE + PAD * 2, TILE + PAD * 2); const c = q.getContext('2d'), { res } = this, Z = TILE / res; c.setTransform(res, 0, 0, res, PAD - ix * TILE, PAD - iy * TILE); this.soil.draw(c, (ix + 0.5) * Z, (iy + 0.5) * Z, Z * 0.56); this.tiles.set(key, q); return q;
  }
  // Boş anda bir kare zemin ya da bir ev hazırlar; oyun başlayınca takılma olmasın. Dönüş: hepsi hazır mı
  prepare() {
    if (!this.res) return false; const Z = TILE / this.res; if (!this.todo) { this.todo = []; for (let x = floor(-160 / Z); x * Z < WIDE + 160; x++) for (let y = floor(-120 / Z); y * Z < TALL + 100; y++) this.todo.push([x, y]); const { x, y } = this.cam ?? ISLE; this.todo.sort((p, q) => hypot((p[0] + 0.5) * Z - x, (p[1] + 0.5) * Z - y) - hypot((q[0] + 0.5) * Z - x, (q[1] + 0.5) * Z - y)); this.todo.length = min(this.todo.length, KEEP); }
    if (this.todo.length) { this.tile(...this.todo.shift()); return false; }
    this.homes ??= this.city.blocks.slice(); const b = this.homes.pop(); if (b && !have(faceKey(b, true))) { face(b, true); roof(b); } return !this.homes.length;
  }

  // --- kare ---------------------------------------------------------------------------------------------------

  draw(race, me, dt) {
    const { canvas, ctx, cam } = this; if (!cam) return; this.now += dt; this.mine = me; this.chase = race; tick();
    const r = (this.dpr = min(devicePixelRatio, 1.5) * this.quality), W = max(2, floor(canvas.clientWidth * r)), H = max(2, floor(canvas.clientHeight * r)); if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
    const res = min(1.6, max(1, ceil((H / 900) * 5) / 5)); if (res !== this.res) { for (const q of this.tiles.values()) drop(q); this.tiles.clear(); this.todo = null; this.res = res; }
    const tall = (980 + cam.fast * 130) * (1 - 0.5 * cam.near), S = (this.S = min(H / tall, W / (tall * 1.5))), jolt = calm.matches ? 0 : sin(this.now * 58) * this.kick * 6 * S; this.ca = 1; this.sa = 0;
    // Semtin dışı pek görünmez
    const hw = W / S / 2, hh = H / S / 2, hold = (v, half, lo, hi) => (hi - lo < half * 2 ? (lo + hi) / 2 : max(lo + half, min(hi - half, v))); this.mx = hold(cam.x + cam.lx, hw, -260, WIDE + 260); this.my = hold(cam.y + cam.ly, hh, -200, TALL + 40); this.ox = W / 2 - this.mx * S + jolt; this.oy = H / 2 - this.my * S + jolt * 0.6; this.R = hypot(W, H) / S / 2;
    const to = AMB[zoneAt(me.X, me.Y)], k = min(1, dt * 0.9); for (let i = 0; i < 3; i++) this.amb[i] += (to[i] - this.amb[i]) * k;
    this.ground(race); this.traces(race, dt); this.bodies(race, me, dt); this.lights(race, me); this.bright(race, me, dt, 0); this.edge(race, me);
    this.tags = race.rides.filter((b) => b !== me).map((b) => { const [x, y] = this.at(b.X, b.Y, 62 + (b.Z ?? 0) / LIFT); return { b, x: x / r, y: y / r, on: x > 20 && x < W - 20 && y > 0 && y < H }; }); ctx.setTransform(1, 0, 0, 1, 0, 0);
  }
  ground(race) {
    const { ctx, mx, my, res, S } = this, Z = TILE / res, e = PAD / res, w = this.canvas.width / S / 2, h = this.canvas.height / S / 2; ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1; this.world();
    for (let x = floor((mx - w) / Z); x <= (mx + w) / Z; x++) for (let y = floor((my - h) / Z); y <= (my + h) / Z; y++) ctx.drawImage(this.tile(x, y), x * Z - e, y * Z - e, Z + e * 2, Z + e * 2);
    for (const g of race.gates) if (this.sees(g.x, g.y, 200)) this.stripes(g);
  }
  // Çevirmenin yola serdiği şerit
  stripes(g) { const { ctx } = this, k = this.age(g), h = g.half * smooth(k * 4); this.stand(g.x, g.y, 0, 1, g.a); ctx.save(); ctx.beginPath(); ctx.rect(-15, -h, 30, h * 2); ctx.clip(); ctx.fillStyle = '#f4f7fc'; ctx.fillRect(-15, -h, 30, h * 2); ctx.fillStyle = '#e3302f'; ctx.beginPath(); for (let y = -h - 40; y < h + 40; y += 34) { ctx.moveTo(-16, y); ctx.lineTo(16, y + 22); ctx.lineTo(16, y + 39); ctx.lineTo(-16, y + 17); } ctx.fill(); ctx.restore(); ctx.lineWidth = 3; ctx.strokeStyle = INK; ctx.strokeRect(-15, -h, 30, h * 2); }
  age(g) { let t = this.born.get(g.id); if (t === undefined) this.born.set(g.id, (t = this.now)); return this.now - t; }

  traces(race, dt) {
    super.traces({ cars: race.cars, buses: race.rides }, dt); const { ctx, now, mine } = this, { cop } = race;
    // İneceği olan durak ve zabıtanın gördüğü çember
    for (const q of race.stops) { if (!this.sees(q.x, q.y, 260)) continue; const n = mine.riders?.filter((r) => r.to === q.i).length ?? 0; if (!n) continue; this.stand(q.x, q.y, 0, 1, q.a); ctx.globalAlpha = 0.5 + 0.2 * sin(now * 6); ctx.strokeStyle = q.color; ctx.lineWidth = 7; ctx.beginPath(); ctx.roundRect(-ZONE, -q.half + 7, ZONE * 2, q.half * 2 - 14, 12); ctx.stroke(); ctx.globalAlpha = 0.13; ctx.fillStyle = q.color; ctx.fill(); ctx.globalAlpha = 1; }
    if (cop && !(cop.fx.held > 0) && this.sees(cop.X, cop.Y, 320)) { const hot = race.buses.some((b) => b.close); this.stand(cop.X, cop.Y); ctx.beginPath(); ctx.arc(0, 0, TAIL.reach, 0, TAU); ctx.fillStyle = hot ? 'rgba(255,70,70,.16)' : 'rgba(120,160,255,.09)'; ctx.fill(); ctx.setLineDash([26, 18]); ctx.lineDashOffset = -now * (hot ? 90 : 30); ctx.lineWidth = hot ? 6 : 4; ctx.strokeStyle = hot ? '#ff5a5a' : 'rgba(170,196,255,.75)'; ctx.stroke(); ctx.setLineDash([]); }
    // Çevirmenin kurulacağı yer
    if (this.hint?.half) { const g = this.hint; this.stand(g.x, g.y, 0, 1, g.a); ctx.globalAlpha = 0.42; ctx.setLineDash([12, 10]); ctx.lineWidth = 4; ctx.strokeStyle = '#fff'; ctx.strokeRect(-15, -g.half, 30, g.half * 2); ctx.setLineDash([]); ctx.globalAlpha = 1; }
  }

  bodies(race, me, dt) {
    const { list, S } = this; list.length = this.shine.length = 0; this.poles = []; this.pools = []; const add = (y, kind, q) => list.push([y, kind, q]);
    for (const q of this.city.grid.around(this.mx, this.my, this.R + 160)) { if (q.is === 'block') { if (this.sees(q.x, q.y, 260)) add(q.y + (abs(cos(q.a)) * q.d + abs(sin(q.a)) * q.w) * 0.5, 'block', q); } else if (this.sees(q.x, q.y, 220)) this.poles.push(q); }
    for (const c of race.cars) if (this.sees(c.X, c.Y, 110)) add(c.Y, 'car', c); for (const q of this.city.parked) if (this.sees(q.X, q.Y, 110)) add(q.Y, 'sleeper', q);
    for (const b of race.rides) { this.feelOf(b, dt); const f = this.feel.get(b); f.down = (f.down ?? 0) + ((b.duck > 0 ? 1 : 0) - (f.down ?? 0)) * min(1, dt * 14); if (this.sees(b.X, b.Y, 260)) add(b.Y + (b.fx.air > 0 ? 60 : 0), b.cop ? 'patrol' : 'bus', b); }
    for (const q of race.props) if (!race.wreck.has(q.id) && this.sees(q.x, q.y, 60)) add(q.y, 'prop', q); for (const q of this.fans) if (this.sees(q.x, q.y, 30)) add(q.y, 'fan', q);
    for (const q of race.stops) if (this.sees(q.x, q.y, 260)) q.folk.forEach((skin, k) => { const p = this.folkAt(q, k); add(p.y, 'wait', { p, r: { skin }, k, me }); });
    for (const g of race.gates) if (this.sees(g.x, g.y, 240)) this.post(g, add); if (this.sees(ISLE.x, ISLE.y - 80, 330)) add(ISLE.y + 34, 'clock', race); if (this.sees(this.boat.x, this.boat.y, 460)) add(this.boat.y, 'ferry', this.boat);
    list.sort((a, b) => a[0] - b[0]); for (const [, kind, q] of list) this[kind](q, dt); void S;
  }
  sleeper(q) { this.pile(dolmus(q.color), q.X, q.Y, q.A); this.pile(hoop(q.color), q.X, q.Y, q.A); }
  // Oturanlar koltukta, fazlası ayakta; çökünce başlar aşağı iner
  aboard(b, f) { const d = smooth(f.down ?? 0); return [[...SEAT[0], null, 0], ...(b.riders ?? []).map((r, i) => { if (i < SEATS) return [...SEAT[i + 1], r, i + 1, 21 - d * 4]; const k = min(3, i - SEATS), [x, y, z] = STANDS[k], [X, Y] = DOWN[k]; return [x + (X - x) * d, y + (Y - y) * d, r, i + 1, z + (10 - z) * d]; })]; }
  fan(q) { const { mine, chase } = this, near = (o) => o && hypot(o.X - q.x, o.Y - q.y) < 330, hop = near(chase.cop) || near(mine) ? abs(sin(this.now * 7 + q.t)) * 7 : 0, to = near(chase.cop) ? chase.cop : mine; this.folk(q.x, q.y, q.skin, 11, hop, atan2(to.Y - q.y, to.X - q.x)); }

  // Zabıtanın cipi
  patrol(b) {
    const { ctx, now } = this, f = this.feel.get(b), v = hypot(b.vx, b.vy), c = cos(b.A), s = sin(b.A), k = f.k, z = b.Z + (v < 20 ? sin(now * 38) * 0.3 : sin(now * 27) * min(1, v / 500) * 0.8), spin = b.fx.spin > 0; ctx.globalAlpha = b.fx.ghost > 0 ? 0.4 : 1;
    this.pile(jeep(b.color), b.X, b.Y, b.A, { k, z, halo: b === this.mine }); const x = (-5 + f.lx) * k, y = (-8 + f.ly) * k; this.stand(b.X + x * c - y * s, b.Y + x * s + y * c, 24 * k + (z + abs(sin(now * 9)) * min(1.8, v / 330)) / LIFT, k); this.head(ball(b.color), 0, 12, spin ? now * 12 : b.A + (b.st ?? 0) * 0.9, spin || (now * 0.37) % 1 < 0.03); ctx.drawImage(cap(), -14.8, -14.8, 29.6, 29.6);
    for (const y0 of [-17, 17]) { const px = b.X + (-16.5 * c - y0 * s) * k, py = b.Y + (-16.5 * s + y0 * c) * k, p = this.at(px, py, 16 * k + z / LIFT), q = this.at(px, py, 32 * k + z / LIFT); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.beginPath(); ctx.moveTo(...p); ctx.lineTo(...q); ctx.lineCap = 'butt'; ctx.lineWidth = 5 * this.S * k; ctx.strokeStyle = INK; ctx.stroke(); ctx.lineWidth = 2.2 * this.S * k; ctx.strokeStyle = '#dfe6f5'; ctx.stroke(); }
    this.pile(bar(), b.X, b.Y, b.A, { k, z }); ctx.globalAlpha = 1;
  }
  // Çevirmede duran memur, dubalar ve levha
  post(g, add) {
    const c = cos(g.a), s = sin(g.a), P = (u, v) => ({ x: g.x + c * u - s * v, y: g.y + s * u + c * v }), h = g.half, k = min(1, this.age(g) * 5); for (const [u, v] of [[-30, h - 8], [30, h - 8], [-30, 8 - h], [30, 8 - h], [-24, h - 40], [24, h - 40], [-24, 40 - h], [24, 40 - h]]) { const p = P(u, v); add(p.y, 'duba', { ...p, k }); }
    const flat = abs(c) > 0.5, thin = h < 60, a = P(flat ? -56 : -s * (thin ? 46 : 0), (flat ? -1 : 1) * (h + (thin ? -24 : 2))), b = P(flat ? 40 : 0, (flat ? -1 : 1) * (h - 18)); add(a.y, 'levha', { ...a, k: k * (thin ? 0.6 : 1) }); add(b.y + 1, 'guard', { ...b, g, k });
  }
  duba({ x, y, k }) { this.stand(x, y, 0, k); this.ctx.drawImage(cone(), -20, -42, 40, 48); }
  levha({ x, y, k }) { this.stand(x, y, 0, k); this.ctx.drawImage(plate(), -54, -78, 108, 84); }
  guard({ x, y, g, k }) {
    const { ctx, now, chase, mine } = this; let to = mine, low = 1e9; for (const b of chase.buses) { const d = hypot(b.X - x, b.Y - y); if (d < low) { low = d; to = b; } } const dir = atan2(to.Y - y, to.X - x), hop = low < 340 ? abs(sin(now * 9)) * 5 : 0;
    this.stand(x, y, 0, k); oval(ctx, 3, 3, 13, 8, 'rgba(24,20,40,.32)'); this.stand(x, y, (9 + hop) / LIFT, k); this.head(null, 2, 13.5, dir); ctx.drawImage(vest(), -16.6, -16.6, 33.2, 33.2); ctx.drawImage(cap(), -16.6, -16.6, 33.2, 33.2); const w = sin(now * 5 + g.id) * 0.7; ctx.rotate(w); ctx.lineCap = 'round'; ctx.lineWidth = 7; ctx.strokeStyle = INK; ctx.beginPath(); ctx.moveTo(15, -4); ctx.lineTo(20, -24); ctx.stroke(); ctx.lineWidth = 4; ctx.strokeStyle = '#ff5a4a'; ctx.stroke();
  }
  // Saat kulesi: yelkovan gecenin ne kadarının geçtiğini gösterir. Arkasından geçen görünsün diye saydamlaşır
  clock(race) {
    const { ctx } = this, x = ISLE.x, y = ISLE.y + 34, late = race.t > race.night - LAST, hid = race.rides.some((b) => abs(b.X - x) < 74 && b.Y < y - 60 && b.Y > y - 250); this.veil = (this.veil ?? 1) + ((hid ? 0.5 : 1) - (this.veil ?? 1)) * 0.15; this.stand(x, y); ctx.globalAlpha = this.veil; oval(ctx, 8, 4, 52, 20, 'rgba(24,20,40,.34)'); ctx.drawImage(tower(), -60, -282, 120, 290); hands(ctx, race.t / race.night, late); ctx.globalAlpha = 1;
  }

  // --- ışıklar -------------------------------------------------------------------------------------------------

  lights(race, me) {
    const { ctx, light, canvas, now } = this, D = 8, w = ceil(canvas.width / D), h = ceil(canvas.height / D), c = light.getContext('2d'), { cop } = race; if (light.width !== w || light.height !== h) { light.width = w; light.height = h; }
    c.setTransform(1, 0, 0, 1, 0, 0); c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1; c.fillStyle = `rgb(${this.amb.map(floor).join()})`; c.fillRect(0, 0, w, h); c.globalCompositeOperation = 'lighter'; this.world(c, 1 / D);
    const pool = (x, y, r, color, a = 1) => { if (!this.sees(x, y, r)) return; c.globalAlpha = min(1, a); c.drawImage(glow(color), x - r, y - r, r * 2, r * 2); };
    for (const q of this.poles) { if (q.is === 'lamp' && !q.dead) { const r = q.zone === 'ara' ? 165 : 250; pool(q.x + cos(q.a) * 46, q.y + sin(q.a) * 46, r, TONE[q.zone].lamp, 0.74); } else if (q.is === 'string') pool(q.x, q.y, 180, '#ffcf8a', 0.42); }
    for (const b of this.pools) { const o = b.d / 2 + 34; for (const [color, a] of [[b.sign.color, 0.3], ['#ffcf96', 0.28]]) pool(b.x - sin(b.a) * o, b.y + cos(b.a) * o, b.w * 0.6 + 34, color, a); }
    for (const q of race.stops) { pool(q.px, q.py, 190, '#bcd8ff', 0.7); pool(q.x, q.y, 170, q.color, 0.3); } pool(ISLE.x, ISLE.y, 330, '#ffd9a0', 0.5); pool(3840, 1885, 420, '#e6f2ff', 0.5); pool(800, 2440, 330, '#ffd9a0', 0.3);
    const shaft = (q, len, wide, a, from) => { if (!this.sees(q.X, q.Y, len)) return; c.save(); c.translate(q.X, q.Y); c.rotate(q.A); c.globalAlpha = a; c.drawImage(beam(), from, -wide / 2, len, wide); c.restore(); };
    for (const q of race.cars) { shaft(q, 280, 160, 0.65, q.len / 2 - 8); pool(q.X, q.Y, 75, '#ffe9c4', 0.3); }
    for (const b of race.rides) { const own = b === me; if (!(b.fx.dark > 0)) shaft(b, own ? 560 : 400, own ? 300 : 220, own ? 1 : 0.7, 38); pool(b.X, b.Y, own ? 170 : 120, '#ffffff', own ? 0.5 : 0.36); pool(b.X, b.Y, 130, COLORS[b.color].hex, 0.4); }
    if (cop) { const on = floor(now * 5) % 2, s = sin(cop.A), k = cos(cop.A); for (const z of [-1, 1]) { const hot = (z > 0) === !!on; pool(cop.X - s * z * 70, cop.Y + k * z * 70, hot ? 330 : 150, z > 0 ? BLUE : RED, hot ? 0.95 : 0.3); } }
    for (const g of race.gates) { const on = floor(now * 4 + g.id) % 2; for (const z of [-1, 1]) pool(g.x - sin(g.a) * z * g.half, g.y + cos(g.a) * z * g.half, 230, (z > 0) === !!on ? RED : BLUE, 0.8); pool(g.x, g.y, 210, '#ffffff', 0.34); }
    RIBBON.forEach((q, i) => pool(this.wheel.x + cos(i + now * 0.16) * 130, this.wheel.y - 70 + sin(i + now * 0.16) * 70, 190, q, 0.5)); if (this.sees(this.boat.x, this.boat.y, 600)) for (const x of [-240, -80, 80, 240]) pool(this.boat.x + x, this.boat.y - 50, 190, '#ffd99a', 0.7);
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalCompositeOperation = 'multiply'; ctx.drawImage(light, 0, 0, w * D, h * D); ctx.globalCompositeOperation = 'source-over';
  }
  bright(race, me, dt) {
    const { ctx, now, S, canvas: { width: W, height: H } } = this, { cop } = race; ctx.globalCompositeOperation = 'lighter';
    for (const [m, img, len, tall, b] of this.shine) { const veils = b?.veils ?? []; if (veils.length) { ctx.save(); this.world(); for (const p of veils) ctx.clip(p, 'evenodd'); } ctx.setTransform(...m); ctx.drawImage(img, 0, img.height / 2, img.width, img.height / 2, 0, 0, len, tall); if (veils.length) ctx.restore(); }
    const spark = (x, y, z, color, r, a = 1) => { const [X, Y] = this.at(x, y, z), q = r * S; if (X < -q || X > W + q || Y < -q || Y > H + q) return; ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = a; ctx.drawImage(glow(color), X - q, Y - q, q * 2, q * 2); ctx.globalAlpha = 1; };
    const lamps = (q, x, y, z, dark, brake, Z = 0) => { const c = cos(q.A), s = sin(q.A); for (const k of [-1, 1]) { const X = q.X - k * y * s, Y = q.Y + k * y * c; if (!dark) spark(X + c * x, Y + s * x, z + Z, '#ffe2a0', 12, 0.8); spark(X - c * x, Y - s * x, z + Z, '#ff2a22', brake ? 17 : 11, brake ? 1 : 0.8); } };
    for (const q of race.cars) if (this.sees(q.X, q.Y, 160)) { lamps(q, q.len / 2 - 3, q.wide / 2 - 6, 9, false, q.mode === 'lane' && q.v < 40); if ((q.mode === 'loose' && now % 0.8 < 0.4) || (q.aside > 0 && now % 0.6 < 0.3)) for (const e of [-1, 1]) spark(q.X + cos(q.A) * e * q.len * 0.45, q.Y + sin(q.A) * e * q.len * 0.45, 10, '#ff9a1e', 18); if (q.kind === 'taksi') spark(q.X - cos(q.A) * 3, q.Y - sin(q.A) * 3, 20, '#ffcf4a', 15, 0.8); }
    for (const b of race.rides) if (this.sees(b.X, b.Y, 160)) {
      const Z = (b.Z ?? 0) / LIFT, c = cos(b.A), s = sin(b.A); if (!(b.fx.dark > 0)) { const [X, Y] = this.at(b.X, b.Y), k = S * (b === me ? 0.86 : 0.62); ctx.setTransform(c * k, s * k, -s * k, c * k, X, Y); ctx.globalAlpha = 0.12; ctx.drawImage(beam(), 46, -130, 520, 260); ctx.globalAlpha = 1; } lamps(b, 45, 14, 12, b.fx.dark > 0, b.brake && !b.gas, Z);
      if (!b.cop) for (const o of [-9, 0, 9]) spark(b.X + c * 27.5 - s * o, b.Y + s * 27.5 + c * o, 34 + Z, '#ffb52e', 9, 0.4);
    }
    if (cop && this.sees(cop.X, cop.Y, 260)) { const on = floor(now * 5) % 2, c = cos(cop.A), s = sin(cop.A), Z = (cop.Z ?? 0) / LIFT; for (const z of [-1, 1]) { const hot = (z > 0) === !!on; spark(cop.X - c * 16.5 - s * z * 9.5, cop.Y - s * 16.5 + c * z * 9.5, 35 + Z, z > 0 ? BLUE : RED, hot ? 42 : 12, hot ? 1 : 0.5); if (hot) spark(cop.X - c * 16.5 - s * z * 9.5, cop.Y - s * 16.5 + c * z * 9.5, 35 + Z, '#ffffff', 13); } }
    for (const g of race.gates) if (this.sees(g.x, g.y, 260)) { const on = floor(now * 4 + g.id) % 2; for (const z of [-1, 1]) for (const u of [-30, 30]) spark(g.x + cos(g.a) * u - sin(g.a) * z * (g.half - 8), g.y + sin(g.a) * u + cos(g.a) * z * (g.half - 8), 46, (z > 0) === !!on ? RED : BLUE, 24, 0.9); }
    { const x = ISLE.x + FACE.x, y = ISLE.y + 34; spark(x, y, -FACE.y / LIFT, '#ffe2a0', 46, 0.55 * (this.veil ?? 1)); }
    ctx.globalCompositeOperation = 'source-over'; this.high(race, me, spark); this.air(dt); this.words(race, dt);
  }

  // Direkler, ağaçlar, ampuller, durak levhaları: gece boyasıyla
  high(race, me, spark) {
    const { ctx, S, now } = this, thin = (pts, w, color) => { ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.beginPath(); pts.forEach((p, i) => ctx[i ? 'lineTo' : 'moveTo'](...p)); ctx.lineCap = ctx.lineJoin = 'round'; ctx.lineWidth = (w + 2.6) * S; ctx.strokeStyle = INK; ctx.stroke(); ctx.lineWidth = w * S; ctx.strokeStyle = color; ctx.stroke(); }, lit = (fn) => { ctx.globalCompositeOperation = 'lighter'; fn(); ctx.globalCompositeOperation = 'source-over'; };
    if (this.sees(this.wheel.x, this.wheel.y - 120, 260)) this.spinner(); this.poles.sort((a, b) => a.y - b.y);
    for (const q of this.poles) {
      if (q.is === 'tree') { this.stand(q.x, q.y); ctx.drawImage(tree(q.palm, floor(q.r * 7) % 4), -55, -100, 110, 110); }
      else if (q.is === 'lamp') { const arm = q.zone === 'ara' ? 14 : 26, z = q.tall * (sin(q.a) > -0.2 ? 0.78 : 0.34), x = q.x + cos(q.a) * arm, y = q.y + sin(q.a) * arm; thin([this.at(q.x, q.y), this.at(q.x, q.y, z), this.at(x, y, z + 3)], 2.6, '#59617e'); if (!q.dead) lit(() => { spark(x, y, z + 1, TONE[q.zone].lamp, 32, 0.75); spark(x, y, z + 1, '#ffffff', 11); }); }
      else { const pts = Array.from({ length: q.n + 1 }, (_, i) => { const t = i / q.n; return [q.ax + (q.bx - q.ax) * t, q.ay + (q.by - q.ay) * t, 58 - 34 * t * (1 - t)]; }); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.strokeStyle = 'rgba(24,20,36,.8)'; ctx.lineWidth = 1.6 * S; ctx.beginPath(); pts.forEach((p, i) => ctx[i ? 'lineTo' : 'moveTo'](...this.at(...p))); ctx.stroke(); pts.slice(1, -1).forEach((p, i) => { const color = q.tone === 1 ? RIBBON[i % 6] : '#ffcf7a'; this.stand(p[0], p[1], p[2] - 3); oval(ctx, 0, 0, 4, 4.6, INK); oval(ctx, 0, 0, 2.8, 3.4, tint(color, 0.45)); lit(() => spark(p[0], p[1], p[2] - 3, color, 13, 0.6)); }); }
    }
    for (const q of race.stops) if (this.sees(q.x, q.y, 380)) this.sign(q, race, me);
    // Yakalanmaya ne kadar kaldı: dolmuşun üstünde dolan halka
    for (const b of race.buses) if (b.ring > 0.02 && this.sees(b.X, b.Y, 120)) { this.stand(b.X, b.Y, 40); const r = 74; ctx.lineCap = 'round'; ctx.lineWidth = 13; ctx.strokeStyle = 'rgba(20,16,30,.55)'; ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.stroke(); ctx.lineWidth = 8; ctx.strokeStyle = b.ring > 0.66 ? '#ff3b30' : '#ffb52e'; ctx.beginPath(); ctx.arc(0, 0, r, -PI / 2, -PI / 2 + b.ring * TAU); ctx.stroke(); }
    for (const b of race.rides) if (b.fx.held > 0 && this.sees(b.X, b.Y, 120)) for (let i = 0; i < 3; i++) { const a = now * 6 + (i * TAU) / 3; this.stand(b.X, b.Y, 66); oval(ctx, cos(a) * 20, sin(a) * 7, 5, 5, INK); oval(ctx, cos(a) * 20, sin(a) * 7, 3.2, 3.2, '#ffd23c'); }
  }
  // Durağın levhası: adı, bekleyenlerin nereye gideceği
  sign(q, race, me) {
    const { ctx, now } = this, name = q.name.toLocaleUpperCase('tr'), up = q.a === 0 && q.side < 0, x = q.px + (q.a ? 0 : -104), y = q.py + (q.a ? -76 : up ? -14 : 26); ctx.lineJoin = 'round'; const wide = name.length * 11.5 + 44; this.stand(x, y); for (const k of [-1, 1]) { ctx.fillStyle = INK; ctx.fillRect(k * (wide / 2 - 10) - 2.5, -22, 5, 24); }
    panel(ctx, -wide / 2, -50, wide, 30, '#14306e', { r: 5, line: 3.5 }); panel(ctx, -wide / 2 + 4, -46, 22, 22, q.color, { r: 4, line: 2.4 }); write(ctx, 'D', -wide / 2 + 15, -34.5, 18, INK); write(ctx, name, 13, -34, 22, '#fff', { gap: 1 });
    if (q.folk.length) { const to = race.stops[q.to], mid = this.folkAt(q, (q.folk.length - 1) / 2), text = to.name.toLocaleUpperCase('tr'), w = text.length * 10.5 + 62, bob = sin(now * 3 + q.i) * 2; this.stand(mid.x, mid.y, (up || q.a ? 52 : 46) + bob); panel(ctx, -w / 2, -15, w, 27, '#fffaf0', { r: 13, line: 3 }); ctx.fillStyle = '#fffaf0'; ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(-7, 11); ctx.lineTo(0, 21); ctx.lineTo(7, 11); ctx.stroke(); ctx.fill(); oval(ctx, -w / 2 + 16, -1.5, 8.5, 8.5, INK); oval(ctx, -w / 2 + 16, -1.5, 6.4, 6.4, to.color); write(ctx, text, 1, 0, 19, INK, { gap: 0.5 }); write(ctx, String(q.folk.length), w / 2 - 14, 0, 19, '#c2503a'); }
    if (me.riders?.some((r) => r.to === q.i)) { this.stand(q.x, q.y, 60 + sin(now * 6) * 8); ctx.beginPath(); ctx.moveTo(-19, -24); ctx.lineTo(19, -24); ctx.lineTo(0, 6); ctx.closePath(); ctx.lineWidth = 8; ctx.strokeStyle = INK; ctx.stroke(); ctx.fillStyle = q.color; ctx.fill(); }
  }
  // Araçların üstündeki kısa sözler
  tell(o, text, tone = '#fffaf0', ink = INK, life = 1.1) { this.says = this.says.filter((q) => q.o !== o || q.o.gate); this.says.push({ o, text, tone, ink, life, t: 0 }); }
  words(race, dt) { const { ctx } = this; for (const q of this.says) { q.t += dt; const x = q.o.X ?? q.o.x, y = q.o.Y ?? q.o.y; if (!this.sees(x, y, 100)) continue; const pop = min(1, q.t * 9), k = pop * (1 + 0.25 * sin(pop * PI)), out = min(1, (q.life - q.t) * 5); this.stand(x, y, 84 + q.t * 14, k); ctx.globalAlpha = max(0, out); ctx.font = '800 27px "Barlow Condensed", sans-serif'; const w = ctx.measureText(q.text).width + 26; panel(ctx, -w / 2, -18, w, 34, q.tone, { r: 9, line: 3.5 }); write(ctx, q.text, 0, 0.5, 27, q.ink, { gap: 0.5 }); ctx.globalAlpha = 1; } this.says = this.says.filter((q) => q.t < q.life); void race; }

  // Ekranın kenarı: nereye gidilecek, kim kovalanacak; yaklaşan zabıtanın ışığı
  edge(race, me) {
    const { ctx, now, canvas: { width: W, height: H } } = this, { cop } = race, k = this.dpr, avoid = this.avoid ?? []; ctx.setTransform(1, 0, 0, 1, 0, 0);
    if (cop && me !== cop) { const d = hypot(cop.X - me.X, cop.Y - me.Y), [x, y] = this.at(cop.X, cop.Y), out = x < 0 || x > W || y < 0 || y > H; this.dread = d < 1500 ? smooth((1500 - d) / 1000) : 0; if (out && this.dread > 0.02) { const X = max(0, min(W, x)), Y = max(0, min(H, y)), on = floor(now * 5) % 2, R = (240 + 240 * this.dread) * k; ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.25 + 0.6 * this.dread; ctx.drawImage(glow(on ? RED : BLUE), X - R, Y - R, R * 2, R * 2); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; } } else this.dread = 0;
    if (!this.guide || race.t < 0 || race.over) return; const l = 46 * k, r = W - 46 * k, t = 52 * k, b = H - 56 * k, cx = W / 2, cy = H / 2;
    const pin = (x, y, color, text, hot) => { const [px, py] = this.at(x, y); if (px > 24 * k && px < W - 24 * k && py > 30 * k && py < H - 14 * k) return; const dx = px - cx, dy = py - cy, q = min((r - cx) / max(1, abs(dx)), (b - cy) / max(1, abs(dy)), 1), [X, Y] = this.clear(cx + dx * q, cy + dy * q, avoid, k, l, r, t, b), a = atan2(dy, dx), z = k * (hot ? 1.1 + 0.08 * sin(now * 9) : 1); ctx.setTransform(z, 0, 0, z, X, Y); ctx.save(); ctx.rotate(a); ctx.beginPath(); ctx.moveTo(33, 0); ctx.lineTo(17, -13); ctx.lineTo(17, 13); ctx.closePath(); ctx.lineJoin = 'round'; ctx.lineWidth = 6; ctx.strokeStyle = INK; ctx.stroke(); ctx.fillStyle = color; ctx.fill(); ctx.restore(); oval(ctx, 0, 0, 21, 21, INK); oval(ctx, 0, 0, 17.5, 17.5, color); write(ctx, text, 0, 1, 21, INK); const far = `${Math.round(hypot(x - me.X, y - me.Y) / 14)} m`; ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(20,16,30,.8)'; ctx.font = '700 14px "Barlow Condensed", sans-serif'; ctx.strokeText(far, 0, 34); write(ctx, far, 0, 34, 14, '#fff', { weight: 700 }); };
    if (me.cop) { for (const o of race.buses) if (spotted(o) && standing(o)) pin(o.X, o.Y, COLORS[o.color].hex, `${standing(o)}`, o.close); } else { const n = new Map(); for (const q of me.riders ?? []) n.set(q.to, (n.get(q.to) ?? 0) + 1); for (const [i, c] of n) { const q = race.stops[i]; pin(q.x, q.y, q.color, String(c), false); } }
  }

  // Göstergelerin üstüne düşen işaret kenar boyunca yanına kayar
  clear(x, y, boxes, k, l, r, t, b) {
    const m = 44 * k; for (const q of boxes) { const [x0, y0, x1, y1] = [q[0] * k - m, q[1] * k - m, q[2] * k + m, q[3] * k + m]; if (x <= x0 || x >= x1 || y <= y0 || y >= y1) continue; const ways = [[x0, y], [x1, y], [x, y0], [x, y1]].filter(([X, Y]) => X >= l - 1 && X <= r + 1 && Y >= t - 1 && Y <= b + 1); if (ways.length) [x, y] = ways.reduce((p, w) => (hypot(w[0] - x, w[1] - y) < hypot(p[0] - x, p[1] - y) ? w : p)); }
    return [x, y];
  }

  // --- olaylar -----------------------------------------------------------------------------------------------------

  hear(e, race, me) {
    const b = race.byId.get(e.id), near = (x, y) => this.cam && hypot(x - this.cam.fx, y - this.cam.fy) < 1500, white = [1, 1, 1, 1];
    if (e.type === 'board') { if (near(b.x, b.y)) { const f = this.folkAt(race.stops[e.stop], e.n); this.hops.push({ skin: e.skin, x: f.x, y: f.y, z: 13, to: b, t: 0, life: 0.3 }); } return; }
    if (e.type === 'drop') { if (near(b.x, b.y)) { const q = race.stops[e.stop], p = this.folkAt(q, any(-3, 6)); this.hops.push({ skin: e.skin, x: b.x, y: b.y, z: 30, tx: p.x + any(-14, 14), ty: p.y + any(-4, 14), t: 0, life: 0.4, stay: 1.2 }); this.puff(b.x, b.y, 56, 2, { v: 40, lo: 120, up: 190, g: -260, life: 0.9, r: 11, col: white, cell: C.coin, soft: true }); } return; }
    if (e.type === 'ceza') { if (!near(e.x, e.y)) return; e.skins.forEach((skin, i) => { const a = any(0, TAU); this.hops.push({ skin, x: e.x, y: e.y, z: 34, tx: e.x + cos(a) * any(80, 130), ty: e.y + sin(a) * any(70, 110), t: -i * 0.09, life: 0.6, stay: 2 }); }); this.puff(e.x, e.y, 60, 7, { v: 120, lo: 160, up: 280, g: -420, life: 1, r: 12, col: white, cell: C.coin, soft: true }); this.puff(e.x, e.y, 30, 1, { v: 0, life: 0.5, r: 60, grow: 320, col: [1, 0.25, 0.22, 0.9], cell: C.ring }); this.tell(b, `CEZA ${e.pay} ₺`, '#d3302b', '#fff', 1.7); if (e.id === me) this.kick = 0.7; return; }
    if (e.type === 'cok') { if (near(b.x, b.y)) this.tell(b, 'ÇÖKÜN!', '#ffd23c', INK, 0.9); return; }
    if (e.type === 'yuttu') { const g = race.gates.find((q) => q.id === e.gate); if (g && near(g.x, g.y)) this.tell({ x: g.x, y: g.y - 30, gate: true }, 'Geç, geç', '#d9f04a', INK, 1.2); return; }
    if (e.type === 'cevirme') { if (near(e.x, e.y)) this.puff(e.x, e.y, 10, 12, { v: 130, up: 60, life: 0.7, r: 9, grow: 30, col: [0.9, 0.88, 0.95, 0.5], cell: C.puff, soft: true }); return; }
    if (e.type === 'kalkti') { if (near(e.x, e.y)) this.puff(e.x, e.y, 10, 8, { v: 90, up: 60, life: 0.6, r: 8, grow: 26, col: [0.9, 0.88, 0.95, 0.4], cell: C.puff, soft: true }); return; }
    if (e.type === 'isin') { for (const [x, y] of [[e.x, e.y], [e.X, e.Y]]) if (near(x, y)) this.puff(x, y, 20, 14, { v: 170, up: 170, life: 0.7, r: 9, grow: 20, col: [0.7, 0.55, 1, 0.7], cell: C.puff, soft: true }); return; }
    if (['bump', 'crash', 'wall', 'smash', 'grab', 'flee', 'law'].includes(e.type)) super.hear(e, race, me);
  }
}
