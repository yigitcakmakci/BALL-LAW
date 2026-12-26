// Gece sürüşünün görüntüsü: arkadan izleyen kamera, ıslak yolda yansıma, farlar, yağmur, yolcular.
// Oyun durumunu yalnızca okur. Araçların çizilecek yeri X, Y, A alanlarındadır.
import { CITY, GROUND, MODEL, SIGN, SKY, SPRITE, lens, mesh, program, project, quads, target, texture } from './gl.js';
import { CITY_AT, GROUND_AT, MODEL_AT, SIGN_AT, SPRITE_AT, RAINBOW, scenery, sprite } from './scenery.js';
import { C, PLATES, ROUTE, SAYINGS, cell, spriteAtlas, textAtlas } from './atlas.js';
import { PROPS, SEAT, coach, dolmus, gateArm, hexed, prop, sedan, train, truck } from './models.js';
import { City, TONE } from './city.js';
import { lampOf, trainOf } from './race.js';
import { COLORS } from '../shared.js';

const { sin, cos, tan, min, max, abs, exp, hypot, atan2, random, floor, PI, sqrt } = Math, TAU = PI * 2;
const HUES = ['#b9c0d4', '#7a2f3a', '#2f4a78', '#d8d2c0', '#3a3d4c', '#6d7f5a', '#8f4a2a', '#4a7a86'].map(hexed), TAXI = hexed('#f5b81e'), wrap = (a) => atan2(sin(a), cos(a)), any = (a, b) => a + random() * (b - a);
const FOG = { sanayi: [0.105, 0.065, 0.1], bulvar: [0.115, 0.055, 0.18], carsi: [0.115, 0.07, 0.12], istasyon: [0.05, 0.085, 0.14], kopru: [0.055, 0.07, 0.2], sahil: [0.06, 0.08, 0.19], iskele: [0.08, 0.08, 0.18] };
export const PAINTS = COLORS.map((c) => hexed(c.hex));

function place(x, y, z, a, pitch = 0, roll = 0, k = 1) {
  const ca = cos(a), sa = sin(a), cp = cos(pitch), sp = sin(pitch), cr = cos(roll), sr = sin(roll), X = [ca * cp, sa * cp, sp], Y = [-sa, ca, 0], Z = [-ca * sp, -sa * sp, cp], m = new Float32Array(16);
  for (let i = 0; i < 3; i++) { m[i] = X[i] * k; m[4 + i] = (Y[i] * cr + Z[i] * sr) * k; m[8 + i] = (Z[i] * cr - Y[i] * sr) * k; }
  m[12] = x; m[13] = y; m[14] = z; m[15] = 1; return m;
}

export class View {
  constructor(canvas, road, { words = [] } = {}) {
    Object.assign(this, { canvas, road, city: new City(road), words, quality: 1, slow: 0, now: 0, cam: null, fog: [...FOG.sanayi], bits: [], hops: [], junk: [], marks: [], drops: [], feel: new Map(), tags: [], mirrorOn: true, kick: 0, frame: 0 });
    for (let i = 0; i < 130; i++) this.drops.push({ x: any(-1, 1), y: any(0, 1), z: any(0, 1) });
    const gl = (this.gl = canvas.getContext('webgl2', { alpha: false, antialias: true, powerPreference: 'high-performance' })); if (!gl) throw new Error('WebGL2 yok');
    canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); this.lost = true; }); canvas.addEventListener('webglcontextrestored', () => { this.build(); this.lost = false; });
    this.build();
  }

  build() {
    const { gl, road, city } = this, all = [...SAYINGS, ...PLATES, ROUTE, ...road.stops.map((q) => q.name.toLocaleUpperCase('tr')), ...city.blocks.flatMap((b) => (b.sign ? [b.sign.text] : [])), ...this.words], text = textAtlas(all);
    this.text = text; const set = scenery(road, city, text.at); this.set = set; this.index = quads(gl, 16000);
    this.P = Object.fromEntries(Object.entries({ ground: GROUND, city: CITY, model: MODEL, sprite: SPRITE, sign: SIGN, sky: SKY }).map(([k, v]) => [k, program(gl, v)]));
    this.T = { text: texture(gl, text.canvas), parts: texture(gl, spriteAtlas()) }; this.mirror = target(gl); this.rear = target(gl);
    const still = (d) => { const m = mesh(gl, d, SPRITE_AT, { index: this.index }); m.quads = m.n / 4; return m; }, live = (n) => { const m = mesh(gl, null, SPRITE_AT, { live: n * 4, index: this.index }); return Object.assign(m, { list: [], room: new Float32Array(n * 52), max: n }); };
    this.M = { ground: mesh(gl, set.ground, GROUND_AT), solid: mesh(gl, set.solid, CITY_AT), signs: mesh(gl, set.signs, SIGN_AT), glows: still(set.glows), pools: still(set.pools), cut: still(set.cut), sky: mesh(gl, [-1, -1, 3, -1, -1, 3], [2]), floor: live(700), heads: live(700), lights: live(900), soft: live(700) };
    const at = text.at, model = (d) => mesh(gl, d, MODEL_AT); this.K = { sedan: model(sedan(at)), taksi: model(sedan(at, true)), kamyonet: model(truck(at)), otobus: model(coach(at)), train: model(train(1240)), gate: model(gateArm()) };
    this.vans = SAYINGS.map((w) => { const d = dolmus(at, w); return { body: model(d.body), glass: model(d.glass) }; }); this.props = {}; for (const k of Object.keys(PROPS)) this.props[k] = [0, 1, 2, 3, 4].map((t) => model(prop(k, t)));
    for (const k of ['ground', 'solid', 'signs', 'glows', 'pools', 'cut']) set[k] = null;
  }

  // --- olaylar: yarışta olan bitenin görüntüsü ---
  puff(x, y, z, n, o) { for (let i = 0; i < n && this.bits.length < 420; i++) { const a = random() * TAU, v = any(0, o.v ?? 60); this.bits.push({ x, y, z, vx: cos(a) * v + (o.vx ?? 0), vy: sin(a) * v + (o.vy ?? 0), vz: any(o.lo ?? 0, o.up ?? 60), g: o.g ?? 0, t: 0, life: any(0.6, 1.1) * (o.life ?? 0.6), r: any(0.7, 1.2) * (o.r ?? 10), grow: o.grow ?? 0, col: o.col, cell: o.cell ?? C.glow, soft: !!o.soft }); } }
  hear(e, race, me) {
    const b = race.byId.get(e.id), near = b && this.cam && hypot(b.x - this.cam.fx, b.y - this.cam.fy) < 1500; if (b && !near && e.type !== 'over') return;
    const gold = [1, 0.72, 0.3, 1];
    if (e.type === 'wall') { this.puff(e.x, e.y, 14, min(16, 4 + e.v / 22), { v: 190, up: 200, g: -520, life: 0.45, r: 4.5, col: gold, vx: b.vx * 0.5, vy: b.vy * 0.5 }); if (e.id === me && e.v > 220) this.kick = min(1, e.v / 520); }
    if (e.type === 'bump' || e.type === 'crash') { if (e.v > 90) this.puff(e.x, e.y, 18, min(22, 4 + e.v / 22), { v: 240, up: 260, g: -560, life: 0.5, r: 5, col: gold }); if (e.v > 220) { this.puff(e.x, e.y, 20, 1, { v: 0, life: 0.18, r: 90, col: [1, 0.86, 0.6, 0.9], cell: C.star }); this.puff(e.x, e.y, 14, 5, { v: 70, up: 50, life: 0.9, r: 24, grow: 40, col: [0.7, 0.68, 0.8, 0.4], cell: C.puff, soft: true }); } if (e.v > 200 && (e.id === me || e.other === me)) this.kick = min(1, e.v / 520); }
    if (e.type === 'smash') { const q = race.props[e.prop]; this.junk.push({ q, x: q.x, y: q.y, z: 4, a: q.a, vx: e.vx * 0.85 + any(-60, 60), vy: e.vy * 0.85 + any(-60, 60), vz: any(150, 300), p: 0, w: any(-9, 9), wp: any(-10, 10), t: 0 }); this.puff(e.x, e.y, 14, 6, { v: 120, up: 160, g: -420, life: 0.5, r: 4, col: q.kind === 'karpuz' ? [1, 0.25, 0.3, 1] : [0.9, 0.7, 0.45, 0.8] }); }
    if (e.type === 'board') { const f = this.folkAt(race.stops[e.stop], e.n); this.hops.push({ skin: e.skin, x: f.x, y: f.y, z: 13, to: b, t: 0, life: 0.34 }); }
    if (e.type === 'drop') { const s = race.stops[e.stop], p = this.road.at(s.s + any(-50, 50), s.half + any(16, 34)); this.hops.push({ skin: e.skin, x: b.X ?? b.x, y: b.Y ?? b.y, z: 30, tx: p.x, ty: p.y, t: 0, life: 0.42, stay: 1.4 }); this.puff(b.x, b.y, 56, 3, { v: 40, lo: 120, up: 190, g: -260, life: 0.9, r: 12, col: [1, 1, 1, 1], cell: C.coin, soft: true }); }
    if (e.type === 'grab') { const from = race.byId.get(e.from); this.hops.push({ skin: e.skin, x: from.x, y: from.y, z: 34, to: b, t: 0, life: 0.5 }); }
    if (e.type === 'flee') this.hops.push({ skin: e.skin, x: b.x, y: b.y, z: 34, tx: b.x + any(-160, 160), ty: b.y + any(-160, 160), t: 0, life: 0.6, stay: 1.2 });
    if (e.type === 'train') { this.kick = e.id === me ? 1 : this.kick; this.puff(e.x, e.y, 26, 26, { v: 380, up: 360, g: -600, life: 0.7, r: 7, col: gold }); }
    if (e.type === 'gate') this.puff(e.x, e.y, 24, 12, { v: 200, up: 220, g: -520, life: 0.5, r: 5, col: [1, 0.4, 0.3, 1] });
    if (e.type === 'law' || e.type === 'swap') this.puff(b.x, b.y, 30, 1, { v: 0, life: 0.45, r: 60, grow: 260, col: [...PAINTS[b.color], 0.9], cell: C.ring });
    if (e.type === 'finish') for (let k = 0; k < 40; k++) this.puff(b.x + any(-90, 90), b.y + any(-90, 90), any(30, 120), 1, { v: 160, lo: 120, up: 380, g: -260, life: 1.5, r: 6, col: [...RAINBOW[k % 6], 1], cell: C.spark });
  }

  // --- kamera ---
  look(b, dt, { cut = false, orbit = null } = {}) {
    const v = hypot(b.vx, b.vy), move = v > 90 ? wrap(atan2(b.vy, b.vx) - b.A) : 0, want = b.A + max(-0.35, min(0.35, abs(move) < 1.7 ? move * 0.35 : 0)), fast = min(1, v / 900), push = b.boost > 0 ? 1 : 0;
    let c = this.cam; if (!c || cut) c = this.cam = { a: b.A, fast: 0, push: 0, x: 0, y: 0, z: 0, fx: b.X, fy: b.Y, lift: 0 };
    c.a += wrap(want - c.a) * (1 - exp(-(b.fx?.spin > 0 ? 1.2 : 5.2) * dt)); c.fast += (fast - c.fast) * (1 - exp(-2.2 * dt)); c.push += (push - c.push) * (1 - exp(-4 * dt));
    c.fx = b.X; c.fy = b.Y; const d = 330 + c.fast * 62 + c.push * 34, h = 292 - c.push * 18, ahead = 215 + c.fast * 105, a = c.a + (orbit?.a ?? 0), D = orbit?.d ?? d, H = orbit?.h ?? h, sway = this.kick > 0 ? sin(this.now * 62) * this.kick * 7 : 0;
    this.kick = max(0, this.kick - dt * 3.4);
    c.x = b.X - cos(a) * D - sin(a) * sway; c.y = b.Y - sin(a) * D + cos(a) * sway; c.z = H + sway * 0.5;
    const aspect = this.canvas.width / this.canvas.height, tall = aspect < 1 ? 0.2 : 0;
    this.eye = lens({ x: c.x, y: c.y, z: c.z, a, p: atan2(H - 20, D + (orbit?.ahead ?? ahead)), fov: 0.88 + c.fast * 0.08 + c.push * 0.14 + tall, aspect }); this.eye.a = a; this.eye.tan = tan((0.88 + c.fast * 0.08 + c.push * 0.14 + tall) / 2); this.eye.aspect = aspect;
  }
  lampAt(x, y) { let r = 0.05, g = 0.045, b = 0.08; const l = this.near ?? (this.near = []); l.length = 0; this.city.grid.around(x, y, 230, l); for (const q of l) { if (q.is !== 'lamp' || q.dead) continue; const d = ((q.x - x) ** 2 + (q.y - y) ** 2) / 26000, k = exp(-d) * 0.85, c = (q.rgb ??= hexed(TONE[q.zone].lamp)); r += c[0] * k; g += c[1] * k; b += c[2] * k; } return [r, g, b]; }

  folkAt(stop, k) { const p = this.road.at(stop.s - 46 + k * 25, stop.half + 13 + (k % 2) * 13); return p; }

  // --- kare ---
  draw(race, me, dt, { rain = 1, rear = true } = {}) {
    const { gl, canvas, M, road } = this; if (this.lost || !this.eye) return; this.now += dt; this.frame++;
    const W = max(2, floor(canvas.clientWidth * min(devicePixelRatio, 1.5) * this.quality)), H = max(2, floor(canvas.clientHeight * min(devicePixelRatio, 1.5) * this.quality)); if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
    const zone = road.at(me.s ?? 0).zone; this.fog = this.fog.map((v, i) => v + (FOG[zone][i] - v) * min(1, dt * 0.8));
    this.gather(race, me, dt, rain);
    this.mirror.fit(max(2, floor(W / 3)), max(2, floor(H / 3))); this.pass(race, this.eye, this.mirror, -1);
    const rearNow = rear && this.mirrorOn; if (rearNow && this.frame % 2) { this.rear.fit(384, 96); const a = me.A + PI; this.pass(race, Object.assign(lens({ x: me.X + cos(me.A) * 6, y: me.Y + sin(me.A) * 6, z: 74, a, p: 0.12, fov: 0.34, aspect: 4 }), { a, tan: tan(0.17), aspect: 4 }), this.rear, 1, me); }
    this.pass(race, this.eye, null, 1);
    if (rearNow) this.glass();
    this.tags = race.buses.filter((b) => b !== me).map((b) => { const p = project(this.eye, b.X, b.Y, 84 + (b.Z ?? 0)); return { b, x: (p.x * 0.5 + 0.5) * canvas.clientWidth, y: (0.5 - p.y * 0.5) * canvas.clientHeight, w: p.w, on: p.w > 60 && p.w < 2300 && abs(p.x) < 1.05 && abs(p.y) < 1.1 }; });
    void M;
  }
  // Dikiz aynası: küçük resim, ters çevrilip üst ortaya basılır (çerçevesi ve boncuğu sayfada)
  glass() {
    const { gl, canvas: { width: W, height: H, clientWidth: cw } } = this, k = W / cw, box = this.glassBox; if (!box) return;
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, this.rear.fbo); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, null);
    if (!this.P.plate) { this.P.plate = program(gl, [`layout(location=0) in vec2 aP; uniform vec4 uBox; out vec2 v; void main() { v = aP; gl_Position = vec4(uBox.xy + uBox.zw * aP, 0, 1); }`, `in vec2 v; out vec4 o; uniform sampler2D uTex; uniform float uAsp; void main() { vec2 q = abs(v - .5) * vec2(uAsp, 1.); vec2 c = q - vec2(uAsp * .5 - .34, .5 - .34); if (length(max(c, 0.)) > .34) discard; vec3 t = texture(uTex, vec2(1. - v.x, v.y)).rgb; o = vec4(t * 1.25 + vec3(.02, .03, .06) + .05 * smoothstep(.02, 0., abs(v.x + v.y * .3 - .8)), 1); }`]); this.M.plate = mesh(gl, [0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1], [2]); }
    const { p, u } = this.P.plate; gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, W, H); gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.useProgram(p); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.rear.tex); gl.uniform1i(u.uTex, 0); gl.uniform1f(u.uAsp, box.w / box.h);
    const x = (box.x * k) / W, y = 1 - ((box.y + box.h) * k) / H; gl.uniform4f(u.uBox, x * 2 - 1, y * 2 - 1, ((box.w * k) / W) * 2, ((box.h * k) / H) * 2); gl.bindVertexArray(this.M.plate.vao); gl.drawArrays(gl.TRIANGLES, 0, 6);
  }

  // Karedeki hareketli ışıkları, kafaları, dumanı ve araç dizilişini toplar
  gather(race, me, dt, rain) {
    const { M, now, eye, road } = this, { floor: under, heads, lights, soft } = M, cx = me.X + cos(eye.a) * 500, cy = me.Y + sin(eye.a) * 500, seen = (x, y, r = 1900) => (x - cx) ** 2 + (y - cy) ** 2 < r * r; for (const m of [under, heads, lights, soft]) m.list.length = 0;
    const glow = (x, y, z, c, r, uv = C.glow) => sprite(lights.list, x, y, z, cell(uv), c, r), head = (skin, x, y, z, r, dir, { tint = [1, 1, 1, 1], shut = false, mode = 0 } = {}) => { sprite(heads.list, x, y, z, cell(skin), tint, r, r, mode); const k = floor(((dir - eye.a - PI / 2 + PI * 4 + PI / 8) % TAU) / (TAU / 8)) % 8; sprite(heads.list, x - eye.f[0] * 1.5, y - eye.f[1] * 1.5, z - eye.f[2] * 1.5, cell(shut ? C.shut : C.eyes + k), [1, 1, 1, 1], r, r, mode); };
    this.cast = []; const beams = [], put = (m, W, paint, lamp, state, x, y, extra) => this.cast.push({ m, W, paint, lamp, state, d: (x - eye.eye[0]) ** 2 + (y - eye.eye[1]) ** 2, ...extra });
    // Trafik
    for (const c of race.cars) {
      if (c.mode === 'gone' || !seen(c.X, c.Y)) continue;
      const lamp = this.lampAt(c.X, c.Y), ca = cos(c.A), sa = sin(c.A), h = c.len / 2, brake = c.mode === 'lane' && (c.gap < 120 || c.v < 40), off = c.mode === 'loose' && c.calm > 0.3; let f = this.feel.get(c); if (!f) this.feel.set(c, (f = { r: 0, a: c.A })); f.r += (max(-0.16, min(0.16, wrap(c.A - f.a) / max(dt, 0.004) * -0.05)) - f.r) * min(1, dt * 7); f.a = c.A;
      put(this.K[c.kind], place(c.X, c.Y, 0, c.A, 0, f.r), c.kind === 'taksi' ? TAXI : c.kind === 'otobus' ? [0.75, 0.2, 0.22] : c.kind === 'kamyonet' ? HUES[(c.hue + 2) % 8] : HUES[c.hue], lamp, [brake || off ? 1 : 0, 1, 0, 0], c.X, c.Y);
      sprite(under.list, c.X, c.Y, 0.6, cell(C.shade), [0, 0, 0, 0.62], h * 1.24, c.wide * 0.76, 1, c.A);
      for (const k of [-1, 1]) { const y = k * (c.wide / 2 - 6); glow(c.X + ca * h - sa * y, c.Y + sa * h + ca * y, 16, [1, 0.92, 0.72, 0.8], 24); glow(c.X - ca * h - sa * y, c.Y - sa * h + ca * y, 16, [1, 0.12, 0.1, brake ? 1 : 0.55], brake ? 26 : 16); if (c.aside > 0 && c.mode === 'lane' && now % 0.6 < 0.3 && k > 0) for (const e of [-1, 1]) glow(c.X + ca * h * e - sa * y, c.Y + sa * h * e + ca * y, 16, [1, 0.6, 0.1, 1], 22); if (off && now % 0.8 < 0.4) for (const e of [-1, 1]) glow(c.X + ca * h * e - sa * y, c.Y + sa * h * e + ca * y, 16, [1, 0.6, 0.1, 1], 24); }
      if (c.kind === 'taksi') glow(c.X - ca * 6, c.Y - sa * 6, 38, [1, 0.76, 0.2, 0.5], 22);
      beams.push([c.X + ca * h * 0.6, c.Y + sa * h * 0.6, ca, sa, 360, 0.55, 0.74, (c.X - me.X) ** 2 + (c.Y - me.Y) ** 2]);
    }
    // Dolmuşlar
    for (const b of race.buses) {
      const v = hypot(b.vx, b.vy); let f = this.feel.get(b); if (!f) this.feel.set(b, (f = { r: 0, p: 0, vf: 0, w: 0, bob: random() * 9, lx: 0, ly: 0, emit: 0, z: 0 }));
      const air = b.fx?.air > 0 ? sin((1 - b.fx.air / 0.95) * PI) : 0, acc = ((b.f ?? 0) - f.vf) / max(dt, 0.004); f.vf = b.f ?? 0; const big = b.fx?.giant > 0 ? 1.35 : 1; f.k = (f.k ?? 1) + (big - (f.k ?? 1)) * min(1, dt * 8);
      f.r += (max(-0.2, min(0.2, (b.w ?? 0) * v * 0.00013)) - f.r) * min(1, dt * 8); f.p += (max(-0.09, min(0.09, acc * 0.00008)) - f.p) * min(1, dt * 7); f.lx += (-f.p * 40 - f.lx) * min(1, dt * 9); f.ly += (-f.r * 34 - f.ly) * min(1, dt * 9); b.Z = air * 150;
      if (!seen(b.X, b.Y)) continue;
      const lamp = this.lampAt(b.X, b.Y).map((k) => k + (b === me ? 0.2 : 0.1)), rgb = PAINTS[b.color], ca = cos(b.A), sa = sin(b.A), K = f.k, idle = v < 20 ? sin(now * 40 + b.id) * 0.004 : 0, jig = min(1, v / 500) * sin(now * 31 + b.id * 3) * 0.6, W = place(b.X, b.Y, b.Z + (b.walk ? 3 : 0) + jig, b.A, f.p + idle + (air ? 0.1 : 0), f.r + (b.fx?.flat > 0 ? 0.07 : 0), K), ghost = b.fx?.ghost > 0, dark = b.fx?.dark > 0, L = (x, y, z) => [W[0] * x + W[4] * y + W[8] * z + W[12], W[1] * x + W[5] * y + W[9] * z + W[13], W[2] * x + W[6] * y + W[10] * z + W[14]], van = this.vans[(b.id * 3 + b.color) % this.vans.length], brake = b.brake && !b.gas;
      put(van.body, W, rgb, lamp, [brake ? 1 : 0, dark ? 0.35 : 1, 0, 0], b.X, b.Y, { glass: van.glass, ghost });
      sprite(under.list, b.X, b.Y, 0.6, cell(C.shade), [0, 0, 0, 0.66 * (1 - air * 0.5)], 60 * K, 35 * K, 1, b.A); sprite(lights.list, b.X, b.Y, 1.2, cell(C.glow), [...rgb, 0.85 - air * 0.5], 104 * K, 74 * K, 1, b.A);
      // İçeridekiler: şoför ve yolcular, savruldukça yana yatar
      const seat = (i, skin, tint, r, dir) => { const [x, y] = SEAT[i], p = L(x + f.lx, y + f.ly, 27 + abs(sin(now * 9 + i * 1.7 + f.bob)) * min(2.4, v / 260)); if (!ghost) head(skin, ...p, r * K, dir, { tint, mode: 2, shut: b.fx?.spin > 0 || (now * 0.37 + i * 0.31 + f.bob) % 1 < 0.03 }); };
      seat(0, C.ball, [...rgb, 1], 11.5, b.A + (b.st ?? 0) * 0.9); (b.riders ?? []).forEach((r, i) => seat(i + 1, r.skin % C.folk, [1, 1, 1, 1], 10.5, b.fx?.spin > 0 ? now * 9 : b.A + sin(now * 0.7 + r.skin) * 0.9));
      if (b.crown && !ghost) sprite(heads.list, ...L(20, -9.5, 42), cell(C.crown), [1, 1, 1, 1], 8);
      if (!dark) for (const y of [-14, 14]) glow(...L(47, y, 17), [1, 0.93, 0.74, 0.95], 34); for (const y of [-17, 17]) glow(...L(-46.5, y, 19), [1, 0.1, 0.08, brake ? 1 : 0.6], brake ? 34 : 20);
      const drum = 0.55 + 0.45 * sin(now * 7 + b.id); glow(...L(-12, 0, 40), [...rgb, 0.16 + 0.1 * drum], 58);
      if (!dark) beams.push([b.X + ca * 30, b.Y + sa * 30, ca, sa, b === me ? 780 : 560, b === me ? 1.25 : 0.85, b === me ? 0.72 : 0.76, b === me ? -1 : (b.X - me.X) ** 2 + (b.Y - me.Y) ** 2]);
      // Egzoz, sıçrayan su, lastik dumanı
      f.emit += dt; if (f.emit > 0.03 && this.bits.length < 420) {
        f.emit = 0; const [ex, ey] = L(-44, -10, 8), wet = min(1, max(0, v - 220) / 480);
        if (!air) for (const y of [-16, 16]) { const p = L(-32, y, 4); if (random() < wet) this.bits.push({ x: p[0], y: p[1], z: 6, vx: b.vx * 0.42 + any(-30, 30), vy: b.vy * 0.42 + any(-30, 30), vz: any(30, 80), g: -120, t: 0, life: any(0.25, 0.5), r: 9, grow: 58, col: [0.72, 0.76, 0.95, 0.17], cell: C.puff, soft: true }); if ((b.slip > 120 && v > 200) || b.drift) { this.bits.push({ x: p[0], y: p[1], z: 6, vx: b.vx * 0.25 + any(-20, 20), vy: b.vy * 0.25 + any(-20, 20), vz: any(20, 55), g: 0, t: 0, life: any(0.5, 0.9), r: 14, grow: 60, col: [0.86, 0.84, 0.98, 0.34], cell: C.puff, soft: true }); this.marks.push({ x: p[0], y: p[1], a: atan2(b.vy, b.vx), t: 0, l: v * 0.022 }); if (this.marks.length > 160) this.marks.shift(); } }
        if (b.boost > 0) for (let i = 0; i < 2; i++) this.bits.push({ x: ex, y: ey, z: 12, vx: b.vx * 0.55 + any(-24, 24), vy: b.vy * 0.55 + any(-24, 24), vz: any(0, 40), g: 0, t: 0, life: any(0.18, 0.34), r: 22, grow: -30, col: i ? [1, 0.55, 0.15, 1] : [0.35, 0.7, 1, 0.9], cell: C.glow });
        if (b.scrape && v > 160) this.puff(b.hx ?? b.x, b.hy ?? b.y, 12, 2, { v: 90, up: 130, g: -420, life: 0.35, r: 3.6, col: [1, 0.75, 0.35, 1], vx: b.vx * 0.6, vy: b.vy * 0.6 });
      }
      if (b.boost > 0) glow(...L(-50, -10, 12), [0.5, 0.75, 1, 1], 30 + random() * 16, C.star);
    }
    // Bekleyenler; önüne gelen dolmuşa el sallar
    for (const q of race.stops) {
      if (q.last || !seen(q.x, q.y, 2100)) continue; const p0 = me.riders?.some((r) => r.to === q.i && !r.sour);
      q.folk.forEach((r, k) => { const p = this.folkAt(q, k), d = hypot(me.X - p.x, me.Y - p.y), wave = d < 900 ? abs(sin(now * 7 + k * 1.3)) : 0, hop = 13 + wave * 7, dir = atan2(me.Y - p.y, me.X - p.x); head(r.skin % C.folk, p.x, p.y, hop, 13, dir); if (wave) sprite(heads.list, p.x - sin(p.a) * -12, p.y + cos(p.a) * -12, hop + 9, cell(C.hand), [1, 1, 1, 1], 7, 7, 0, 0, 4 + wave * 4); });
      const o = road.at(q.s, q.off), beat = 0.6 + 0.4 * sin(now * 6); if (p0) { for (let i = 0; i < 3; i++) sprite(lights.list, o.x, o.y, 40 + i * 70 + sin(now * 5 + i) * 8, cell(C.up), [1, 0.8, 0.2, 0.75 * beat], 24, -24); sprite(lights.list, o.x, o.y, 1, cell(C.glow), [1, 0.76, 0.2, 0.9 * beat], 230, 90, 1, o.a); }
    }
    for (const h of this.hops) { // binen, inen, atlayan
      h.t += dt; const u = min(1, h.t / h.life), tx = h.to ? h.to.X : h.tx, ty = h.to ? h.to.Y : h.ty; head(h.skin % C.folk, h.x + (tx - h.x) * u, h.y + (ty - h.y) * u, 13 + (h.z - 13) * (1 - u) + (h.to ? 18 * u : 0) + sin(u * PI) * 46 + (u >= 1 ? abs(sin(h.t * 9)) * 7 : 0), 12, atan2(ty - h.y, tx - h.x));
    }
    this.hops = this.hops.filter((h) => h.t < h.life + (h.stay ?? 0));
    // Eşya
    for (const q of race.props) if (!race.wreck.has(q.id) && seen(q.x, q.y, 1500)) put(this.props[q.kind][q.tone], (q.W ??= place(q.x, q.y, 0, q.a)), [1, 1, 1], (q.lamp ??= this.lampAt(q.x, q.y)), [0, 1, 0, 0], q.x, q.y);
    for (const j of this.junk) { j.t += dt; if (j.z > 0 || j.vz > 0) { j.vz -= 760 * dt; j.x += j.vx * dt; j.y += j.vy * dt; j.z += j.vz * dt; j.a += j.w * dt; j.p += j.wp * dt; if (j.z < 0) { j.z = 0; j.vz = j.vz < -160 ? -j.vz * 0.35 : 0; j.vx *= 0.5; j.vy *= 0.5; j.w *= 0.5; j.wp *= 0.4; } } put(this.props[j.q.kind][j.q.tone], place(j.x, j.y, j.z, j.a, j.p, j.p * 0.6), [1, 1, 1], this.lampAt(j.x, j.y), [0, 1, 0, 0], j.x, j.y); } this.junk = this.junk.filter((j) => j.t < 6);
    // Işıklar, tren
    this.set.heads.forEach((list, i) => { const l = lampOf(race.t, i), [z, c] = { red: [122, [1, 0.12, 0.1, 1]], yellow: [109, [1, 0.72, 0.1, 1]], green: [96, [0.15, 1, 0.45, 1]] }[l]; for (const p of list) if (seen(p.x, p.y, 2600)) { glow(p.x, p.y, z, c, 30); glow(p.x, p.y, z, [1, 1, 1, 0.8], 9); } });
    const tr = trainOf(race.t), rail = road.rail; if (seen(rail.x, rail.y, 2600)) {
      this.arm = (this.arm ?? 0) + ((tr.closed ? 0 : 1.35) - (this.arm ?? 0)) * min(1, dt * 3); if (race.broken < race.t) for (const g of this.set.gates) put(this.K.gate, place(g.x, g.y, 34, g.a, this.arm), [1, 1, 1], [0.6, 0.6, 0.6], [0, 1, 0, 0], g.x, g.y);
      if (tr.closed) for (const g of this.set.gates) g.lamp.forEach((p, k) => { if (now % 0.9 < 0.45 === !!k) glow(p.x, p.y, 68, [1, 0.12, 0.1, 1], 30); });
      if (tr.on) { const a = rail.a + PI / 2, x = rail.x + cos(a) * tr.head, y = rail.y + sin(a) * tr.head; put(this.K.train, place(x, y, 0, a), [1, 1, 1], [0.5, 0.55, 0.6], [0, 1, 0, 0], x, y); for (const y0 of [-20, 20]) glow(x - sin(a) * y0, y + cos(a) * y0, 29, [1, 0.97, 0.85, 1], 90, C.star); beams.push([x - cos(a) * 20, y - sin(a) * 20, cos(a), sin(a), 900, 1.4, 0.8, 0]); }
    }
    if (race.t < 0.6 && seen(this.set.start.x, this.set.start.y, 2600)) { const { x, y, a, z } = this.set.start, n = race.t >= 0 ? 0 : Math.ceil(-race.t); for (let k = 0; k < 3; k++) { const u = (k - 1) * 46, on = race.t >= 0 ? [0.2, 1, 0.4, 1] : k < 4 - n ? [1, 0.15, 0.1, 1] : null; glow(x - sin(a) * u - cos(a) * 4, y + cos(a) * u - sin(a) * 4, z - 22, on ?? [0.3, 0.1, 0.12, 0.6], on ? 44 : 14); if (on) glow(x - sin(a) * u - cos(a) * 5, y + cos(a) * u - sin(a) * 5, z - 22, [1, 1, 1, 0.9], 14); } }
    const w = this.set.wheel; if (seen(w.x, w.y, 4200)) for (let i = 0; i < w.n; i++) { const t = (i / w.n) * TAU + now * 0.16, x = w.x - sin(w.a) * cos(t) * w.r, y = w.y + cos(w.a) * cos(t) * w.r, z = w.z + sin(t) * w.r; head(i % C.folk, x, y, z - 6, 15, t); glow(x, y, z + 14, [...RAINBOW[i % 6], 0.9], 34); }
    // Parçacıklar
    for (const m of this.marks) { m.t += dt; const k = max(0, 1 - m.t / 7); sprite(under.list, m.x, m.y, 0.5, cell(C.shade), [0, 0, 0, 0.5 * k], m.l * 0.7 + 5, 4.5, 1, m.a); }
    for (const p of this.bits) { p.t += dt; p.vz += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; if (p.z < 1) { p.z = 1; p.vz *= -0.3; p.vx *= 0.6; p.vy *= 0.6; } const u = p.t / p.life, r = max(0.5, p.r + p.grow * p.t); if (u < 1) sprite((p.soft ? soft : lights).list, p.x, p.y, p.z, cell(p.cell), [p.col[0], p.col[1], p.col[2], p.col[3] * (p.cell === C.coin ? min(1, (1 - u) * 3) : 1 - u)], r); }
    this.bits = this.bits.filter((p) => p.t < p.life);
    // Yağmur kameranın çevresinde döner, hep aynı damlalar kullanılır
    if (rain > 0) { const c = this.cam, fx = cos(eye.a), fy = sin(eye.a), n = floor(this.drops.length * rain); for (let i = 0; i < n; i++) { const p = this.drops[i]; p.z -= dt * 2.6; if (p.z < 0) { p.z += 1; p.x = any(-1, 1); p.y = any(0, 1); if (i % 3 === 0) { const X = c.x + fx * (180 + p.y * 700) - fy * p.x * 420, Y = c.y + fy * (180 + p.y * 700) + fx * p.x * 420; sprite(lights.list, X, Y, 1.4, cell(C.ring), [0.6, 0.66, 0.9, 0.3], 7, 7, 1, 0); } } const d = 120 + p.y * 700, X = c.x + fx * d - fy * p.x * (120 + d * 0.62), Y = c.y + fy * d + fx * p.x * (120 + d * 0.62); sprite(lights.list, X, Y, p.z * 330, cell(C.streak), [0.62, 0.7, 1, 0.2], 1, 21, 2); } }
    beams.sort((a, b) => a[7] - b[7]); const n = min(8, beams.length); this.beams = { n, A: new Float32Array(32), B: new Float32Array(32) }; for (let i = 0; i < n; i++) { const b = beams[i]; this.beams.A.set(b.slice(0, 4), i * 4); this.beams.B.set([b[4], b[5] * (i > 5 ? 0.6 : 1), b[6], 0], i * 4); }
    this.cast.sort((a, b) => b.d - a.d);
    const { gl } = this; for (const m of [under, heads, lights, soft]) { const k = min(m.max, m.list.length / 52); m.quads = k; m.room.set(k * 52 === m.list.length ? m.list : m.list.slice(0, k * 52)); gl.bindBuffer(gl.ARRAY_BUFFER, m.buf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, m.room.subarray(0, k * 52)); }
  }

  // Bir gözden çizim. flip -1: yere yansıyan dünya
  pass(race, eye, into, flip, skip = null) {
    const { gl, P, M, T, fog, now, beams } = this, W = into ? into.w : this.canvas.width, H = into ? into.h : this.canvas.height; let u;
    gl.bindFramebuffer(gl.FRAMEBUFFER, into?.fbo ?? null); gl.viewport(0, 0, W, H); gl.depthMask(true); gl.clearColor(...fog, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.disable(gl.CULL_FACE); gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST);
    const use = (name) => { u = P[name].u; gl.useProgram(P[name].p); if (u.uM) gl.uniformMatrix4fv(u.uM, false, eye.m); if (u.uEye) gl.uniform3fv(u.uEye, eye.eye); if (u.uFog) gl.uniform3fv(u.uFog, fog); if (u.uHaze) gl.uniform2f(u.uHaze, 900, 3900); if (u.uFlip) gl.uniform1f(u.uFlip, flip); if (u.uT) gl.uniform1f(u.uT, now); if (u.uR) gl.uniform3fv(u.uR, eye.r); if (u.uU) gl.uniform3fv(u.uU, eye.u); if (u.uBeams) { gl.uniform1i(u.uBeams, beams.n); gl.uniform4fv(u.uBeamA, beams.A); gl.uniform4fv(u.uBeamB, beams.B); } }, tex = (loc, t) => { gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform1i(loc, 0); }, tris = (m) => { gl.bindVertexArray(m.vao); gl.drawArrays(gl.TRIANGLES, 0, m.n); }, group = (m) => { if (!m.quads) return; gl.bindVertexArray(m.vao); gl.drawElements(gl.TRIANGLES, m.quads * 6, gl.UNSIGNED_SHORT, 0); };
    use('sky'); gl.uniform3fv(u.uDir, eye.f); gl.uniform2f(u.uTan, eye.tan * eye.aspect, eye.tan); tris(M.sky);
    if (flip > 0) {
      use('ground'); gl.uniform2f(u.uRes, W, H); gl.uniform1f(u.uWet, into ? 0 : 1); tex(u.uMirror, into ? T.parts : this.mirror.tex); tris(M.ground);
      gl.enable(gl.BLEND); use('sprite'); tex(u.uTex, T.parts); gl.uniform1f(u.uMode, 1); gl.uniform1f(u.uDim, 1); gl.blendFunc(gl.DST_COLOR, gl.ONE); group(M.pools); group(M.pools); gl.uniform1f(u.uDim, 0.05); gl.blendFunc(gl.ONE, gl.ONE); group(M.pools);
      gl.uniform1f(u.uMode, 2); gl.uniform1f(u.uDim, 1); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); group(M.floor); gl.disable(gl.BLEND);
    }
    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); use('city'); tris(M.solid);
    use('model'); tex(u.uText, T.text); const list = skip ? this.cast.filter((c) => c.van !== skip && !(abs(c.W[12] - skip.X) < 1 && abs(c.W[13] - skip.Y) < 1)) : this.cast;
    gl.uniform1f(u.uAlpha, 1); for (const c of list) { if (c.ghost) continue; gl.uniformMatrix4fv(u.uW, false, c.W); gl.uniform3fv(u.uPaint, c.paint); gl.uniform3fv(u.uLamp, c.lamp); gl.uniform4fv(u.uState, c.state); tris(c.m); }
    use('sprite'); tex(u.uTex, T.parts); gl.uniform1f(u.uMode, 0); gl.uniform1f(u.uDim, 0.86); group(M.cut); gl.uniform1f(u.uDim, 1); if (!skip) group(M.heads);
    gl.depthMask(false); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); use('sign'); tex(u.uText, T.text); tris(M.signs);
    if (flip > 0) { use('model'); tex(u.uText, T.text); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); for (const c of list) { if (!c.glass && !c.ghost) continue; gl.uniformMatrix4fv(u.uW, false, c.W); gl.uniform3fv(u.uPaint, c.paint); gl.uniform3fv(u.uLamp, c.lamp); gl.uniform4fv(u.uState, c.state); if (c.ghost) { gl.blendColor(0, 0, 0, 0.3); gl.blendFunc(gl.CONSTANT_ALPHA, gl.ONE_MINUS_CONSTANT_ALPHA); gl.uniform1f(u.uAlpha, 1); tris(c.m); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); } gl.uniform1f(u.uAlpha, 1); if (c.glass) tris(c.glass); } }
    use('sprite'); tex(u.uTex, T.parts); gl.uniform1f(u.uDim, 1); if (flip > 0 && !skip) { gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.uniform1f(u.uMode, 2); group(M.soft); } gl.blendFunc(gl.ONE, gl.ONE); gl.uniform1f(u.uMode, 1); group(M.glows); group(M.lights);
    gl.depthMask(true); gl.disable(gl.BLEND);
  }
}
