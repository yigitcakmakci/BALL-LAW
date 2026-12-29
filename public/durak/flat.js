// Yarışın görüntüsü: mahalledeki gibi hafif eğik üstten bakış. Yol ekranda hep soldan sağa akar, tabelalar düz okunur.
// Resim gündüz renkleriyle çizilir; üstüne küçük bir ışık haritası çarpılır, ışık saçan ne varsa ondan sonra gelir.
// Oyun durumunu yalnızca okur. Araçların çizilecek yeri X, Y, A alanlarındadır.
import { INK, TAU, oval, panel, write } from '../town/art.js';
import { C } from './atlas.js';
import { CREAM, LIFT, SEAT, atlas, ball, car, cone, dolmus, face, faceKey, ferry, glow, have, heightOf, hoop, rgba, roof, thing, tick, tint, tree, wallOf } from './flat-art.js';
import { Moments } from './moments.js';
import { LANE, WALK, dice } from './road.js';
import { GATE, JUNCTION, lampOf, trainOf } from './race.js';
import { TONE, inside } from './city.js';
import { COLORS } from '../shared.js';

const { sin, cos, min, max, abs, exp, hypot, atan2, random, floor, ceil, PI } = Math;
const any = (a, b) => a + random() * (b - a), wrap = (a) => atan2(sin(a), cos(a)), smooth = (t) => { const k = max(0, min(1, t)); return k * k * (3 - 2 * k); };
const calm = matchMedia('(prefers-reduced-motion: reduce)');
// Bölümün gecesi ve toprağı
const AMB = { sanayi: [122, 98, 132], bulvar: [112, 94, 166], carsi: [134, 102, 144], istasyon: [98, 116, 156], kopru: [92, 112, 184], sahil: [102, 116, 180], iskele: [116, 114, 174] };
const LAND = { sanayi: [168, 155, 136], bulvar: [184, 170, 146], carsi: [190, 170, 138], istasyon: [156, 164, 140], kopru: [150, 164, 164], sahil: [206, 190, 148], iskele: [194, 180, 148] };
const TAR = { carsi: '#94867f', ara: '#a08d80' }, ROAD = '#747889', PAVE = { sanayi: '#b3a898', carsi: '#d3bf9c', istasyon: '#b7bab0', kopru: '#a9b1c4' }, SEA = '#4a8db4', BULB = { red: '#ff3b30', yellow: '#ffc02e', green: '#3df08a' }, RIBBON = ['#ff3d9a', '#ffd23c', '#2de2e6', '#7be36b', '#b06bff', '#ff6a3d'];

export class Flat extends Moments {
  constructor(canvas, road, city) {
    super(); Object.assign(this, { canvas, road, city, quality: 1, now: 0, cam: null, ctx: canvas.getContext('2d', { alpha: false }), light: Object.assign(document.createElement('canvas'), { width: 8, height: 8 }), amb: [...AMB.sanayi], land: [...LAND.sanayi], damp: new Map(), drops: Array.from({ length: 56 }, () => ({ x: random(), y: random(), z: any(0.7, 1.3) })), list: [], shine: [], S: 1 });
    this.lay(); this.people();
  }

  // --- yol: bir kez kurulan parçalar -----------------------------------------------------------------

  lay() {
    const { road, city } = this, pt = (p, o) => [p.x - sin(p.a) * o, p.y + cos(p.a) * o], cuts = road.strips.slice(1), N = 22; this.chunks = [];
    const poly = (list) => { const p = new Path2D(); list.forEach((q, i) => p[i ? 'lineTo' : 'moveTo'](...q)); p.closePath(); return p; };
    const mouth = (x, y) => cuts.some((st) => st.pts.some((q, i) => i % 2 === 0 && (q.x - x) ** 2 + (q.y - y) ** 2 < (st.half0 ??= st.pts[0].half + 12) ** 2)), gap = (p) => road.lights.some((j) => abs(p.s - j.s) < 82) || abs(p.s - road.rail.s) < 40;
    for (const st of road.strips) for (let i = 0; i < st.pts.length - 1;) {
      let n = i; while (n < st.pts.length - 1 && n - i < N && st.pts[n].zone === st.pts[i].zone) n++;
      const l = st.pts.slice(max(0, i - 1), n + 1), mid = l[l.length >> 1], q = { st, main: st.main, zone: mid.zone, pier: st.id === 2, x: mid.x, y: mid.y };
      const band = (f) => poly([...l.map((p) => pt(p, -f(p))), ...[...l].reverse().map((p) => pt(p, f(p)))]); q.walk = band((p) => p.half + st.walk); q.road = band((p) => p.half);
      const curb = (q.curb = new Path2D()), rim = (q.rim = new Path2D()), dash = (q.dash = new Path2D()), mid2 = (q.mid = new Path2D()), rows = (q.rows = new Path2D()), sett = (q.sett = new Path2D());
      for (let k = 1; k < l.length; k++) {
        const a = l[k - 1], b = l[k], seg = (path, o, u = 0, v = 1) => { const [x, y] = pt(a, typeof o === 'function' ? o(a) : o), [X, Y] = pt(b, typeof o === 'function' ? o(b) : o); path.moveTo(x + (X - x) * u, y + (Y - y) * u); path.lineTo(x + (X - x) * v, y + (Y - y) * v); };
        for (const z of [-1, 1]) { const m = pt(b, z * (b.half + WALK * 0.5)); if (st.main ? gap(b) || mouth(...m) : road.near(...pt(b, z * b.half)).st !== st) continue; seg(curb, (p) => z * p.half); seg(rim, (p) => z * (p.half + st.walk)); if (st.main) { rows.moveTo(...pt(b, z * (b.half + 3))); rows.lineTo(...pt(b, z * (b.half + WALK - 2))); } }
        if (st.main && !gap(b)) { for (const o of [-3.5, 3.5]) seg(mid2, o); if ((i + k) % 2) for (let o = LANE; o < b.half - 20; o += LANE) for (const z of [-1, 1]) seg(dash, z * o); }
        if (st.id === 2 || mid.zone === 'carsi' || st.id === 1) for (const u of st.id === 2 ? [0, 0.25, 0.5, 0.75] : [0, 0.5]) { const h = a.half - 3, A = pt(a, -h), B = pt(a, h), C2 = pt(b, -h), D = pt(b, h); sett.moveTo(A[0] + (C2[0] - A[0]) * u, A[1] + (C2[1] - A[1]) * u); sett.lineTo(B[0] + (D[0] - B[0]) * u, B[1] + (D[1] - B[1]) * u); }
      }
      this.chunks.push(q); i = n;
    }
    this.seas = city.sea.map(poly); this.quay = new Path2D(); city.quay.forEach((q, i) => this.quay[i ? 'lineTo' : 'moveTo'](...q));
    // Kavşak, ray, durak çizgileri
    const bar = (path, p, x0, x1, y0, y1) => { const c = cos(p.a), s = sin(p.a); [[x0, y0], [x1, y0], [x1, y1], [x0, y1]].forEach(([x, y], i) => path[i ? 'lineTo' : 'moveTo'](p.x + x * c - y * s, p.y + x * s + y * c)); path.closePath(); };
    this.cross = road.lights.map((j) => { const p = road.at(j.s), tar = new Path2D(), white = new Path2D(), side = new Path2D(), stop = road.at(j.s - JUNCTION), far = road.at(j.s + JUNCTION); bar(tar, p, -74, 74, -1400, 1400); for (const k of [-1, 1]) for (const z of [-1, 1]) bar(side, p, k * 74, k * 106, z * (p.half + WALK - 2), z * 1400); for (const u of [-118, 118]) for (let o = -p.half + 12; o < p.half - 8; o += 24) bar(white, road.at(j.s + u), -17, 17, o, o + 12); bar(white, far, -4, 4, -p.half + 10, -7); for (let o = p.half + 90; o < 1400; o += 80) for (const z of [-1, 1]) bar(white, p, -2, 2, z * o, z * (o + 40)); return { ...j, x: p.x, y: p.y, a: p.a, half: p.half, tar, white, side, stop, heads: Array.from({ length: p.lanes }, (_, k) => road.at(j.s - JUNCTION + 22, LANE * (k + 0.5))), post: road.at(j.s - JUNCTION + 22, p.half + 9) }; });
    { const r = road.rail, ties = new Path2D(), rails = new Path2D(), white = new Path2D(), p = road.at(r.s); for (let u = -1700; u < 1700; u += 26) if (abs(u) > r.half + 2) bar(ties, p, -36, 36, u - 5, u + 5); for (const o of [-26, 26]) bar(rails, p, o - 2.5, o + 2.5, -1700, 1700); for (const k of [-1, 1]) bar(white, road.at(r.s - k * GATE), -4, 4, k > 0 ? 7 : -p.half + 10, k > 0 ? p.half - 10 : -7); this.rail = { ...p, ties, rails, white, gates: [1, -1].map((k) => ({ ...road.at(r.s - k * (GATE - 6), k * (p.half + 6)), dir: p.a - (k * PI) / 2 })) }; }
    this.stops = road.stops.filter((q) => !q.last).map((q) => { const line = new Path2D(); for (let u = -165; u < 165; u += 22) { const e = road.at(q.s + u + 6); bar(line, e, -6, 6, e.half - 5, e.half + 1); bar(line, e, -6, 6, e.half - 59, e.half - 55); } return { ...q, line, text: road.at(q.s + 6, q.half - 30), post: road.at(q.s - 82, q.half + 12), plate: road.at(q.s + 14, q.half + WALK + 12) }; });
    { const f = road.at(road.finish), s = road.at(road.grid0 + 90), black = new Path2D(), white = new Path2D(), n = 14, h = (f.half * 2 - 12) / n; for (let i = 0; i < 4; i++) for (let k = 0; k < n; k++) bar((i + k) % 2 ? white : black, f, i * 15 - 30, i * 15 - 15, -f.half + 6 + k * h, -f.half + 6 + (k + 1) * h); bar(white, s, -4, 4, -s.half + 10, s.half - 10); for (let i = 0; i < 8; i++) { const g = road.at(road.grid0 - floor(i / 4) * 150 - (i % 4) * 22 + 54, [31, 93, -31, -93][i % 4]); bar(white, g, -3, 1, -26, 26); } this.paint = { black, white }; }
    const L = road.length, v = road.at(L - 620), o = -(v.half + WALK + 74), end = road.at(L); this.square = new Path2D(); bar(this.square, end, -30, 640, -end.half - WALK, end.half + WALK); this.boat = { x: v.x - sin(v.a) * o, y: v.y + cos(v.a) * o, a: v.a };
    const pier = cuts[1], pm = pier.pts[floor(pier.pts.length * 0.47)]; this.wheel = { x: pm.x + sin(pm.a) * 165, y: pm.y - cos(pm.a) * 165 };
    this.towers = [23750, 26150].map((s) => { const p = road.at(s); return [-1, 1].map((k) => ({ ...road.at(s, k * (p.half + WALK + 16)), k })); });
    // Köprü halatı: iki kule arasında sarkar, uçlarda yola iner
    const [A, B] = [23750, 26150], top = 250, E = 780, hang = (s) => (s < A ? 12 + top * max(0, (s - A + E) / E) ** 1.6 : s > B ? 12 + top * max(0, (B + E - s) / E) ** 1.6 : 26 + top * ((2 * (s - A)) / (B - A) - 1) ** 2); this.cable = [-1, 1].map((k) => { const l = []; for (let s = A - E; s <= B + E; s += 60) { const p = road.at(s); l.push({ ...road.at(s, k * (p.half + WALK + 8)), z: hang(s) }); } return l; });
  }
  // Kaldırımdaki seyirciler: varışta kalabalık, yol boyunca tek tük
  people() {
    const { road } = this, r = dice(41), out = (this.fans = []), add = (s, o) => { const p = road.at(s, o); out.push({ x: p.x, y: p.y, s, skin: floor(r() * C.folk), t: r() * 9, k: r() }); };
    for (const [a, b, n] of [[road.finish - 480, road.finish + 340, 84], [road.grid0 - 260, road.grid0 + 420, 30]]) for (let i = 0; i < n; i++) { const s = a + r() * (b - a); add(s, (r() < 0.5 ? -1 : 1) * (road.at(s).half + 13 + r() * 28)); }
    for (let s = 1500; s < road.length - 1500; s += 210 + r() * 280) { const p = road.at(s); if (p.zone === 'kopru' || road.lights.some((j) => abs(j.s - s) < 200) || abs(road.rail.s - s) < 200) continue; add(s, (r() < 0.6 ? -1 : 1) * (p.half + 30 + r() * 8)); }
  }

  // --- kamera ---------------------------------------------------------------------------------------

  // near: 0 yarış, 1 en yakın. at: dolmuşun yol boyunca ekranda durduğu yer (0 baş, 1 son)
  // behind açıkken kamera çeyrek tur döner, yol aşağıdan yukarı akar; geçiş yumuşaktır (c.up 0..1)
  look(b, dt, { cut = false, near = 0, at = null } = {}) {
    const { road, canvas } = this, q = road.near(b.X, b.Y, (this.spot ??= {})), v = hypot(b.vx, b.vy), ahead = (u) => { if (!q.st || q.st.main) return road.at(max(0, min(road.length, (q.st ? q.s : b.s) + u))); const { pts, to } = q.st, i = q.i + u / 40; return i > pts.length - 1 ? road.at(to + (i - pts.length + 1) * 40) : pts[max(0, floor(i))]; };
    const p0 = ahead(-80), p1 = ahead(560), up = this.behind ? 1 : 0, want = atan2(p1.y - p0.y, p1.x - p0.x) + (up * PI) / 2; let c = this.cam; if (!c || cut) c = this.cam = { a: want, fast: 0, push: 0, off: 0, near, at: at ?? 0.27, up };
    const ease = (k) => 1 - exp(-k * dt); c.a += wrap(want - c.a) * ease(3.4); c.fast += (min(1, v / 800) - c.fast) * ease(1.8); c.push += ((b.boost > 0 ? 1 : 0) - c.push) * ease(4); c.near += (near - c.near) * ease(3); c.at += ((at ?? 0.27) - c.at) * ease(3); c.up += (up - c.up) * ease(3.4); if (abs(up - c.up) < 0.002) c.up = up;
    c.off += ((b.main === false ? 0 : (b.off ?? 0)) * (1 - 0.4 * c.near) * 0.62 - c.off) * ease(7); c.fx = b.X; c.fy = b.Y; this.kick = max(0, this.kick - dt * 3.6);
    const tall = (820 + c.fast * 190 + c.push * 50 + c.up * 340) * (1 - 0.42 * c.near); this.S = min(canvas.height / tall, canvas.width / (tall * (1.68 - c.up * 0.94)));
  }
  at(x, y, z = 0) { const { ca, sa, S, ox, oy } = this; return [ox + S * (x * ca + y * sa), oy + S * (y * ca - x * sa - z * LIFT)]; }
  sees(x, y, r) { const { ca, sa, S, ox, oy, canvas: { width: w, height: h } } = this, X = ox + S * (x * ca + y * sa), Y = oy + S * (y * ca - x * sa); return X > -r * S && X < w + r * S && Y > -r * S && Y < h + r * S; }
  world(ctx = this.ctx, k = 1) { const { ca, sa, S, ox, oy } = this; ctx.setTransform(S * ca * k, -S * sa * k, S * sa * k, S * ca * k, ox * k, oy * k); }
  // Yerinde, ekrana dik çizim; k ölçü
  stand(x, y, z = 0, k = 1, turn = 0) { const [X, Y] = this.at(x, y, z), q = this.S * k, c = cos(turn) * q, s = sin(turn) * q; this.ctx.setTransform(c, s, -s, c, X, Y); }

  // --- kare ------------------------------------------------------------------------------------------

  draw(race, me, dt, { rain = 1 } = {}) {
    const { canvas, ctx, road, cam } = this; if (!cam) return; this.now += dt; this.mine = me; tick();
    const r = min(devicePixelRatio, 1.5) * this.quality, W = max(2, floor(canvas.clientWidth * r)), H = max(2, floor(canvas.clientHeight * r)); if (canvas.width !== W || canvas.height !== H) { this.S *= H / canvas.height; canvas.width = W; canvas.height = H; }
    const { S } = this, jolt = calm.matches ? 0 : sin(this.now * 58) * this.kick * 6 * S; this.ca = cos(cam.a); this.sa = sin(cam.a); this.ox = 0; this.oy = 0; const [X, Y] = this.at(me.X, me.Y); const { up } = cam, { at } = cam; this.ox = W * (at + (max(0.5, at) - at) * up) - cam.off * S * up - X + jolt; this.oy = H * (0.49 + (max(0.5, 1.04 - at) - 0.49) * up) + cam.off * S * (1 - up) - Y + jolt * 0.6;
    const zone = road.at(me.s ?? 0).zone, k = min(1, dt * 0.9); for (const [now, to] of [[this.amb, AMB[zone]], [this.land, LAND[zone]]]) for (let i = 0; i < 3; i++) now[i] += (to[i] - now[i]) * k;
    const hx = (W / 2 - this.ox) / S, hy = (H / 2 - this.oy) / S; this.mx = hx * this.ca - hy * this.sa; this.my = hx * this.sa + hy * this.ca; this.R = hypot(W, H) / S / 2; // görünen yerin ortası ve yarıçapı
    this.ground(race); this.traces(race, dt); this.bodies(race, me, dt); this.lights(race, me); this.bright(race, me, dt, rain);
    this.tags = race.buses.filter((b) => b !== me).map((b) => { const [x, y] = this.at(b.X, b.Y, 58 + (b.Z ?? 0) / LIFT); return { b, x: x / r, y: y / r, w: 560, on: x > 20 && x < W - 20 && y > 0 && y < H }; }); ctx.setTransform(1, 0, 0, 1, 0, 0);
  }

  ground(race) {
    const { ctx, canvas, S, mx, my, R, now } = this, near = this.chunks.filter((q) => (q.x - mx) ** 2 + (q.y - my) ** 2 < (R + 700) ** 2), main = near.filter((q) => q.main), side = near.filter((q) => !q.main);
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.fillStyle = `rgb(${this.land.map(floor).join()})`; ctx.fillRect(0, 0, canvas.width, canvas.height); this.world(); ctx.lineJoin = ctx.lineCap = 'round';
    // Otlar ve dalgalar: yalnızca görünen kareler
    const G = 110, tufts = new Path2D(), waves = new Path2D(); for (let gx = floor((mx - R) / G); gx <= (mx + R) / G; gx++) for (let gy = floor((my - R) / G); gy <= (my + R) / G; gy++) { const key = gx * 8192 + gy; let q = this.damp.get(key); if (q === undefined) { const r = dice(key * 7 + 3), x = (gx + r()) * G, y = (gy + r()) * G; this.damp.set(key, (q = { x, y, wet: this.city.sea.some((p) => inside(p, x, y)), t: r() * 9 })); } if (!this.sees(q.x, q.y, 20)) continue; const { ca, sa } = this, m = (p, x, y, first) => p[first ? 'moveTo' : 'lineTo'](q.x + x * ca - y * sa, q.y + x * sa + y * ca); if (q.wet) { const u = sin(now * 1.1 + q.t) * 7; m(waves, u - 15, 0, true); m(waves, u - 8, -4); m(waves, u, 0); m(waves, u + 8, -4); m(waves, u + 15, 0); } else { m(tufts, -6, -7, true); m(tufts, 0, 0); m(tufts, 6, -8); } }
    ctx.strokeStyle = 'rgba(86,104,62,.45)'; ctx.lineWidth = 3; ctx.stroke(tufts);
    ctx.fillStyle = SEA; for (const p of this.seas) ctx.fill(p); ctx.strokeStyle = 'rgba(214,238,246,.4)'; ctx.stroke(waves); ctx.strokeStyle = INK; ctx.lineWidth = 22; ctx.stroke(this.quay); ctx.strokeStyle = '#d9cbaa'; ctx.lineWidth = 16; ctx.stroke(this.quay);
    if (this.damp.size > 9000) this.damp.clear();
    // Köprünün ve iskelenin suya düşen gölgesi
    ctx.setTransform(S * this.ca, -S * this.sa, S * this.sa, S * this.ca, this.ox + 8 * S, this.oy + 34 * S); ctx.fillStyle = 'rgba(16,28,60,.38)'; for (const q of near) if (q.zone === 'kopru' || q.pier) ctx.fill(q.walk); this.world();
    ctx.fillStyle = '#c6bba4'; ctx.fill(this.square); ctx.strokeStyle = INK; ctx.lineWidth = 5; ctx.stroke(this.square); for (const q of main) { ctx.fillStyle = PAVE[q.zone] ?? '#c6bba4'; ctx.fill(q.walk); }
    for (const j of this.cross) if ((j.x - mx) ** 2 + (j.y - my) ** 2 < (R + 1400) ** 2) { ctx.fillStyle = '#b9b09c'; ctx.fill(j.side); ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.stroke(j.side); ctx.fillStyle = ROAD; ctx.fill(j.tar); }
    ctx.strokeStyle = 'rgba(60,52,60,.24)'; ctx.lineWidth = 2; for (const q of main) ctx.stroke(q.rows);
    ctx.strokeStyle = INK; ctx.lineWidth = 5; for (const q of near) ctx.stroke(q.rim); ctx.lineWidth = 9; for (const q of side) ctx.stroke(q.curb);
    for (const q of side) { ctx.fillStyle = q.pier ? '#c0925f' : TAR.ara; ctx.fill(q.pier ? q.walk : q.road); } for (const q of main) { ctx.fillStyle = TAR[q.zone] ?? ROAD; ctx.fill(q.road); }
    ctx.lineWidth = 2.2; for (const q of near) { ctx.strokeStyle = q.pier ? 'rgba(74,48,34,.5)' : 'rgba(52,44,52,.22)'; ctx.stroke(q.sett); }
    ctx.lineWidth = 9; ctx.strokeStyle = INK; for (const q of main) ctx.stroke(q.curb); ctx.lineWidth = 5; for (const q of near) { ctx.strokeStyle = q.pier ? '#8a5f3c' : '#efe6d0'; ctx.stroke(q.curb); }
    const visible = (q, r) => (q.x - mx) ** 2 + (q.y - my) ** 2 < (R + r) ** 2; ctx.strokeStyle = ctx.fillStyle = '#e9e7ea'; ctx.lineWidth = 4.5; ctx.lineCap = 'butt'; for (const q of main) ctx.stroke(q.dash); for (const j of this.cross) if (visible(j, 900)) ctx.fill(j.white);
    ctx.strokeStyle = '#f2c230'; ctx.lineWidth = 3.2; for (const q of main) ctx.stroke(q.mid);
    if (visible(this.rail, 900)) { const q = this.rail; ctx.fillStyle = '#6a4f44'; ctx.fill(q.ties); ctx.fillStyle = INK; ctx.save(); ctx.lineWidth = 3; ctx.strokeStyle = INK; ctx.stroke(q.rails); ctx.restore(); ctx.fillStyle = '#cfd6dc'; ctx.fill(q.rails); ctx.fillStyle = '#e9e7ea'; ctx.fill(q.white); }
    for (const q of this.stops) if (visible(q, 300)) { ctx.fillStyle = '#f2c230'; ctx.fill(q.line); this.stand(q.text.x, q.text.y, 0, 1, q.text.a - this.cam.a); write(ctx, 'DURAK', 0, 3, 40, 'rgba(242,194,48,.85)', { gap: 6 }); this.world(); }
    ctx.fillStyle = '#e9e7ea'; ctx.fill(this.paint.white); ctx.fillStyle = INK; ctx.fill(this.paint.black);
    for (const j of this.cross) if (visible(j, 500)) { const l = lampOf(race.t, j.i); this.stand(j.stop.x, j.stop.y, 0, 1, j.stop.a - this.cam.a); ctx.fillStyle = l === 'green' ? '#e9e7ea' : BULB[l]; ctx.fillRect(-4, 7, 8, j.half - 17); this.world(); }
  }

  // Yerdeki izler ve gölgeler
  traces(race, dt) {
    const { ctx } = this; this.world(); ctx.lineCap = 'round'; for (const m of this.marks) { m.t += dt; ctx.strokeStyle = `rgba(24,22,32,${(0.4 * max(0, 1 - m.t / 7)).toFixed(3)})`; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(m.x - cos(m.a) * m.l, m.y - sin(m.a) * m.l); ctx.lineTo(m.x + cos(m.a) * 4, m.y + sin(m.a) * 4); ctx.stroke(); } this.marks = this.marks.filter((m) => m.t < 7);
    const shade = (q, z = 0, k = 1) => { if (!this.sees(q.X, q.Y, 200)) return; const [x, y] = this.at(q.X, q.Y), S = this.S * k, a = q.A - this.cam.a, c = cos(a) * S, s = sin(a) * S; ctx.setTransform(c, s, -s, c, x + (5 + z * 0.4) * S, y + (7 + z * 0.5) * S); ctx.fillStyle = `rgba(24,20,40,${0.36 - min(0.18, z / 400)})`; ctx.beginPath(); ctx.roundRect(-q.len / 2 - 1, -q.wide / 2 - 1, q.len + 2, q.wide + 2, 10); ctx.fill(); };
    for (const c of race.cars) if (c.mode !== 'gone') shade(c); for (const b of race.buses) shade(b, b.Z ?? 0, b.fx?.giant > 0 ? 1.35 : 1);
    this.world(); ctx.fillStyle = 'rgba(24,20,40,.26)'; ctx.beginPath(); for (const q of this.city.grid.around(this.mx, this.my, this.R)) if (q.is === 'tree') { ctx.moveTo(q.x + 24, q.y); ctx.ellipse(q.x, q.y, 24, 20, 0, 0, TAU); } ctx.fill();
  }

  // --- ayakta duranlar: arkadakiler önce ---------------------------------------------------------------

  bodies(race, me, dt) {
    const { ctx, list, road, S } = this; list.length = this.shine.length = 0; this.poles = []; this.pools = []; const add = (y, kind, q) => list.push([y, kind, q]), line = (x, y) => this.oy + S * (y * this.ca - x * this.sa);
    for (const q of this.city.grid.around(this.mx, this.my, this.R + 160)) { if (q.is === 'block') { if (this.sees(q.x, q.y, 260)) add(line(q.x, q.y) + (abs(cos(q.a - this.cam.a)) * q.d + abs(sin(q.a - this.cam.a)) * q.w) * 0.5 * S, 'block', q); } else if (this.sees(q.x, q.y, 220)) this.poles.push(q); }
    for (const c of race.cars) if (c.mode !== 'gone' && this.sees(c.X, c.Y, 110)) add(line(c.X, c.Y), 'car', c); for (const b of race.buses) { this.feelOf(b, dt); if (this.sees(b.X, b.Y, 260)) add(line(b.X, b.Y), 'bus', b); }
    for (const q of race.props) if (!race.wreck.has(q.id) && this.sees(q.x, q.y, 60)) add(line(q.x, q.y), 'prop', q);
    for (const q of this.fans) if (this.sees(q.x, q.y, 30)) add(line(q.x, q.y), 'fan', q);
    for (const q of race.stops) if (!q.last && this.sees(q.x, q.y, 260)) q.folk.forEach((r, k) => { const p = this.folkAt(q, k); add(line(p.x, p.y), 'wait', { p, r, k, me }); });
    if (this.sees(this.boat.x, this.boat.y, 460)) add(line(this.boat.x, this.boat.y), 'ferry', this.boat); for (const t of this.towers) for (const q of t) if (this.sees(q.x, q.y, 320)) add(line(q.x, q.y), 'tower', q);
    const tr = trainOf(race.t); if (tr.on && this.sees(this.rail.x, this.rail.y, 1500)) add(line(this.rail.x, this.rail.y) + 40 * S, 'train', tr);
    list.sort((a, b) => a[0] - b[0]); for (const [, kind, q] of list) this[kind](q, dt);
    // Yaklaşan binaları önceden hazırlar: karede bir tane
    const p = road.at((me.s ?? 0) + 1500); for (const b of this.city.grid.around(p.x, p.y, 700)) if (b.is === 'block' && !have(faceKey(b, true))) { face(b, true); roof(b); face(b, false); break; }
  }

  block(b) {
    const { ctx, S } = this, a = b.a - this.cam.a, c = cos(a), s = sin(a), tall = heightOf(b), f = 0.08 + 0.92 * smooth((c + 0.5) / 0.9), up = tall * f * S, [X, Y] = this.at(b.x, b.y), w = (b.w / 2) * S, d = (b.d / 2) * S, P = (x, y) => [X + x * c - y * s, Y + x * s + y * c];
    for (const [on, x0, y0, x1, y1, front, len] of [[s > 0.02, w, d, w, -d, false, b.d], [s < -0.02, -w, -d, -w, d, false, b.d], [c < -0.02, w, -d, -w, -d, null, b.w], [c > 0.02, -w, d, w, d, true, b.w]]) {
      if (!on) continue; const [px, py] = P(x0, y0), [qx, qy] = P(x1, y1);
      if (front === null || f < 0.4) { ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(qx, qy); ctx.lineTo(qx, qy - up); ctx.lineTo(px, py - up); ctx.closePath(); ctx.fillStyle = tint(wallOf(b), -0.3); ctx.fill(); ctx.lineWidth = 3 * S; ctx.strokeStyle = INK; ctx.stroke(); continue; }
      const img = face(b, front), m = [(qx - px) / len, (qy - py) / len, 0, up / tall, px, py - up]; ctx.setTransform(...m); ctx.drawImage(img, 0, 0, img.width, img.height / 2, 0, 0, len, tall); this.shine.push([m, img, len, tall]);
    }
    ctx.setTransform(c * S, s * S, -s * S, c * S, X, Y - up); ctx.drawImage(roof(b), -b.w / 2, -b.d / 2, b.w, b.d); if (b.sign && c > 0) this.pools.push(b);
  }

  // Üst üste dilimlerden araç. halo: kendi dolmuşunun ışıltısı
  pile(m, x, y, a, { k = 1, z = 0, halo = false } = {}) {
    const { ctx, S } = this, [X, Y] = this.at(x, y), q = S * k, c = cos(a - this.cam.a) * q, s = sin(a - this.cam.a) * q, { canvas, w, h, parts, rh } = m, STEP = 1.5 / q + 0.6;
    const row = (i, r, up) => { ctx.setTransform(c, s, -s, c, X, Y - (up * LIFT * k + z) * S); ctx.drawImage(canvas, 0, (i * 4 + r) * rh, canvas.width, rh, -w / 2, -h / 2, w, h); };
    if (halo) parts.forEach(([z0, z1], i) => { row(i, 0, z0); row(i, 0, z1); });
    parts.forEach(([z0, z1], i) => { for (let u = z0; u < z1; u += STEP * 2) row(i, 1, u); row(i, 1, z1); for (let u = z0; u < z1; u += STEP) row(i, 2, u); row(i, 3, z1); });
  }
  car(c) { this.pile(car(c.kind, c.hue), c.X, c.Y, c.A); }
  // Baş: yolcu ya da şoför; k gözün baktığı yön
  head(img, cellAt, r, dir, shut = false) {
    const { ctx } = this, a = atlas(), put = (i) => ctx.drawImage(a, (i % 8) * 128, floor(i / 8) * 128, 128, 128, -r * 1.23, -r * 1.23, r * 2.46, r * 2.46); if (img) ctx.drawImage(img, -r * 1.23, -r * 1.23, r * 2.46, r * 2.46); else put(cellAt); put(shut ? C.shut : C.eyes + (floor((((dir % TAU) + TAU + PI / 8) % TAU) / (TAU / 8)) % 8));
  }

  feelOf(b, dt) {
    let f = this.feel.get(b); if (!f) this.feel.set(b, (f = { bob: random() * 9, lx: 0, ly: 0, vf: 0, k: 1, emit: 0 })); const v = hypot(b.vx, b.vy), acc = ((b.f ?? 0) - f.vf) / max(dt, 0.004); f.vf = b.f ?? 0;
    f.k += ((b.fx?.giant > 0 ? 1.35 : 1) - f.k) * min(1, dt * 8); f.lx += (max(-3, min(3, -acc * 0.003)) - f.lx) * min(1, dt * 8); f.ly += (max(-3.5, min(3.5, -(b.w ?? 0) * v * 0.0022)) - f.ly) * min(1, dt * 8); b.Z = b.fx?.air > 0 ? sin((1 - b.fx.air / 0.95) * PI) * 72 : 0;
    // Egzoz, lastik dumanı, turbo alevi
    f.emit += dt; if (f.emit < 0.035 || !this.sees(b.X, b.Y, 80) || this.bits.length > 380) return; f.emit = 0; const c = cos(b.A), s = sin(b.A), P = (x, y) => [b.X + x * c - y * s, b.Y + x * s + y * c];
    if (!b.Z) for (const y of [-16, 16]) { const [x, z] = P(-32, y); if ((b.slip > 120 && v > 200) || b.drift) { this.bits.push({ x, y: z, z: 3, vx: b.vx * 0.2 + any(-20, 20), vy: b.vy * 0.2 + any(-20, 20), vz: any(10, 40), g: 0, t: 0, life: any(0.4, 0.75), r: 8, grow: 34, col: [0.92, 0.9, 0.98, 0.5], cell: C.puff, soft: true }); this.marks.push({ x, y: z, a: atan2(b.vy, b.vx), t: 0, l: v * 0.038 }); if (this.marks.length > 200) this.marks.shift(); } else if (v > 260 && random() < 0.5) this.bits.push({ x, y: z, z: 2, vx: b.vx * 0.4 + any(-26, 26), vy: b.vy * 0.4 + any(-26, 26), vz: any(20, 50), g: -140, t: 0, life: any(0.18, 0.36), r: 4, grow: 22, col: [0.78, 0.86, 1, 0.3], cell: C.puff, soft: true }); }
    if (b.boost > 0) for (let i = 0; i < 2; i++) { const [x, y] = P(-50, i ? -10 : 10); this.bits.push({ x, y, z: 9, vx: b.vx * 0.5, vy: b.vy * 0.5, vz: 0, g: 0, t: 0, life: any(0.16, 0.3), r: any(11, 15), grow: -34, col: i ? [1, 0.55, 0.15, 1] : [0.45, 0.82, 1, 1], cell: C.spark }); }
    if (b.scrape && v > 160) this.puff(b.hx ?? b.x, b.hy ?? b.y, 10, 2, { v: 90, up: 130, g: -420, life: 0.35, r: 3.6, col: [1, 0.75, 0.35, 1], vx: b.vx * 0.6, vy: b.vy * 0.6 });
  }
  // Şoför ve yolcular: [ileri, yana, yolcu, sıra, yükseklik]
  aboard(b) { return [[...SEAT[0], null, 0], ...(b.riders ?? []).map((r, i) => [...SEAT[i + 1], r, i + 1])]; }
  bus(b) {
    const { ctx, now } = this, f = this.feel.get(b), v = hypot(b.vx, b.vy), mine = b === this.mine, a = b.A - this.cam.a, c = cos(b.A), s = sin(b.A), ghost = b.fx?.ghost > 0, bump = (v < 20 ? sin(now * 38 + b.id) * 0.3 : sin(now * 29 + b.id * 3) * min(1, v / 500) * 0.7) + (b.walk ? sin(now * 60) * 1.2 : 0), z = b.Z + bump, k = f.k; ctx.globalAlpha = ghost ? 0.4 : 1;
    this.pile(dolmus(b.color), b.X, b.Y, b.A, { k, z, halo: mine });
    const seats = this.aboard(b, f).map(([x, y, r, i, up = 21]) => { const lx = (x - 1 + f.lx) * k, ly = (y + f.ly) * k; return { r, i, up, x: b.X + lx * c - ly * s, y: b.Y + lx * s + ly * c }; }); const low = (q) => q.y * this.ca - q.x * this.sa; seats.sort((p, q) => low(p) - low(q)); // arkadaki önce
    for (const { r, i, up, x, y } of seats) { this.stand(x, y, up * k + (z + abs(sin(now * 9 + i * 1.7 + f.bob)) * min(1.8, v / 330)) / LIFT, k); this.head(r ? null : ball(b.color), r ? r.skin % C.folk : 0, r ? 10 : 11, b.fx?.spin > 0 ? now * 12 + i : r ? a + sin(now * 0.7 + r.skin) * 0.9 : a + (b.st ?? 0) * 0.9, b.fx?.spin > 0 || (now * 0.37 + i * 0.31 + f.bob) % 1 < 0.03); }
    if (b.crown) { this.stand(b.X + 20 * c + 9.5 * s, b.Y + 20 * s - 9.5 * c, 36 * k + z / LIFT, k); const i = C.crown; ctx.drawImage(atlas(), (i % 8) * 128, floor(i / 8) * 128, 128, 128, -9, -9, 18, 18); }
    for (const x of [-43, 27.5]) for (const y of [-18, 18]) { const px = b.X + (x * c - y * s) * k, py = b.Y + (x * s + y * c) * k, p = this.at(px, py, 18 * k + z / LIFT), q = this.at(px, py, 33 * k + z / LIFT); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.beginPath(); ctx.moveTo(...p); ctx.lineTo(...q); ctx.lineCap = 'butt'; ctx.lineWidth = 5 * this.S * k; ctx.strokeStyle = INK; ctx.stroke(); ctx.lineWidth = 2.2 * this.S * k; ctx.strokeStyle = CREAM; ctx.stroke(); }
    this.pile(hoop(b.color), b.X, b.Y, b.A, { k, z }); ctx.globalAlpha = 1;
  }
  prop(q) { this.stand(q.x, q.y); this.ctx.drawImage(thing(q.kind, q.tone), -36, -66, 72, 72); }
  fan(q) { const { mine } = this, d = hypot(mine.X - q.x, mine.Y - q.y), hop = d < 420 || q.s > this.road.finish - 520 ? abs(sin(this.now * 8 + q.t)) * 9 : 0; this.folk(q.x, q.y, q.skin, 11, hop, atan2(mine.Y - q.y, mine.X - q.x)); }
  folk(x, y, skin, r, hop, dir) { const { ctx } = this; this.stand(x, y); oval(ctx, 3, 3, r, r * 0.6, 'rgba(24,20,40,.32)'); this.stand(x, y, (8 + hop) / LIFT); this.head(null, skin % C.folk, r, dir - this.cam.a); }
  wait({ p, r, k, me }) { const d = hypot(me.X - p.x, me.Y - p.y), wave = d < 900 ? abs(sin(this.now * 7 + k * 1.3)) : 0; this.folk(p.x, p.y, r.skin, 12, wave * 7, atan2(me.Y - p.y, me.X - p.x)); if (wave) { const { ctx } = this, i = C.hand; ctx.rotate(-0.5 + wave * 0.6); ctx.drawImage(atlas(), (i % 8) * 128, floor(i / 8) * 128, 128, 128, 6, -22, 15, 15); } }

  // Köşeli kutu: vapur, tren, kule
  prism(o, x0, x1, y0, y1, z0, z1, side, top, f = 1) {
    const { ctx, S } = this, a = o.a - this.cam.a, c = cos(a), s = sin(a), [X, Y] = this.at(o.x, o.y), P = (x, y, z) => [X + (x * c - y * s) * S, Y + (x * s + y * c - z * LIFT * f) * S], quad = (l, fill) => { ctx.beginPath(); l.forEach((p, i) => ctx[i ? 'lineTo' : 'moveTo'](...p)); ctx.closePath(); ctx.fillStyle = fill; ctx.fill(); ctx.stroke(); }; ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.lineWidth = 3 * S; ctx.strokeStyle = INK; ctx.lineJoin = 'round';
    for (const [on, ax, ay, bx, by, t] of [[s > 0.02, x1, y1, x1, y0, -0.18], [s < -0.02, x0, y0, x0, y1, -0.18], [c < -0.02, x1, y0, x0, y0, 0], [c > 0.02, x0, y1, x1, y1, 0]]) if (on) quad([P(ax, ay, z0), P(bx, by, z0), P(bx, by, z1), P(ax, ay, z1)], t ? tint(side, t) : side); quad([P(x0, y0, z1), P(x1, y0, z1), P(x1, y1, z1), P(x0, y1, z1)], top);
  }
  ferry(o) {
    if (this.cam.up > 0.5) return this.deck(o); const { ctx } = this, img = ferry(), bob = sin(this.now * 0.9) * 2.5; this.stand(o.x, o.y, bob, 1, o.a - this.cam.a); oval(ctx, 0, 2, 292, 9, 'rgba(12,24,60,.45)'); const m = ctx.getTransform(); ctx.drawImage(img, 0, 0, img.width, img.height / 2, -310, -163, 620, 165); this.shine.push([[m.a, m.b, m.c, m.d, m.e - 310 * m.a - 163 * m.c, m.f - 310 * m.b - 163 * m.d], img, 620, 165]);
  }
  // Yol yukarı akarken vapur boyuna durur: üstten görünüşü
  deck(o) {
    const { ctx } = this, hull = (k, w) => { ctx.beginPath(); ctx.moveTo(-300 * k, 0); ctx.quadraticCurveTo(-270 * k, -w, -190, -w); ctx.lineTo(190, -w); ctx.quadraticCurveTo(270 * k, -w, 300 * k, 0); ctx.quadraticCurveTo(270 * k, w, 190, w); ctx.lineTo(-190, w); ctx.quadraticCurveTo(-270 * k, w, -300 * k, 0); ctx.closePath(); };
    this.stand(o.x, o.y, sin(this.now * 0.9) * 2, 1, o.a - this.cam.a); ctx.lineJoin = 'round'; ctx.strokeStyle = INK; ctx.lineWidth = 5; hull(1, 62); ctx.fillStyle = '#1f3f7a'; ctx.fill(); ctx.stroke(); hull(0.95, 53); ctx.fillStyle = '#c9382f'; ctx.fill(); hull(0.93, 48); ctx.fillStyle = '#c0925f'; ctx.fill();
    panel(ctx, -200, -40, 400, 80, '#f3ead6', { r: 14, line: 4 }); panel(ctx, -150, -26, 300, 52, '#fffaf0', { r: 10, line: 3 }); for (const x of [-172, 172]) panel(ctx, x - 13, -20, 26, 40, '#7d80b4', { r: 7, line: 3 }); for (let x = -120; x <= 120; x += 40) for (const y of [-34, 29]) { ctx.fillStyle = '#ffcf7a'; ctx.fillRect(x - 12, y, 24, 5); }
    oval(ctx, 0, 0, 24, 19, INK); oval(ctx, 0, 0, 20, 15, '#ffb52e'); oval(ctx, 0, 0, 12, 9, '#2b2138'); // baca
  }
  tower(q) { const f = q.k < 0 ? 1 : 0.35; this.prism(q, -17, 17, -13, 13, 0, 330, '#7d80b4', '#a3a6d2', f); }
  train(t) { const o = { x: this.rail.x, y: this.rail.y, a: this.rail.a + PI / 2 }; for (let i = 4; i >= 0; i--) { const x1 = t.head - i * 250; this.prism(o, x1 - 240, x1, -25, 25, 4, 42, i ? '#d9d2c0' : '#c9382f', '#c23c3f'); this.prism(o, x1 - 200, x1 - 150, -12, 12, 42, 48, '#8f2b30', '#a5a9b4'); this.prism(o, x1 - 90, x1 - 40, -12, 12, 42, 48, '#8f2b30', '#a5a9b4'); } }

  // --- gece --------------------------------------------------------------------------------------------

  lights(race, me) {
    const { ctx, light, canvas, now, road } = this, D = 8, w = ceil(canvas.width / D), h = ceil(canvas.height / D), c = light.getContext('2d'); if (light.width !== w || light.height !== h) { light.width = w; light.height = h; }
    c.setTransform(1, 0, 0, 1, 0, 0); c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1; c.fillStyle = `rgb(${this.amb.map(floor).join()})`; c.fillRect(0, 0, w, h); c.globalCompositeOperation = 'lighter'; this.world(c, 1 / D);
    const pool = (x, y, r, color, a = 1) => { if (!this.sees(x, y, r)) return; c.globalAlpha = min(1, a); c.drawImage(glow(color), x - r, y - r, r * 2, r * 2); };
    for (const q of this.poles) { if (q.is === 'lamp' && !q.dead) { const r = q.zone === 'ara' ? 150 : 250; pool(q.x + cos(q.a) * 56, q.y + sin(q.a) * 56, r, TONE[q.zone].lamp, 0.8); } else if (q.is === 'string') pool(q.x, q.y, 190, '#ffcf8a', 0.42); }
    for (const b of this.pools) { const o = b.d / 2 + 34; pool(b.x - sin(b.a) * o, b.y + cos(b.a) * o, b.w * 0.6 + 34, b.sign.color, 0.3); pool(b.x - sin(b.a) * o, b.y + cos(b.a) * o, b.w * 0.6 + 34, '#ffcf96', 0.3); }
    for (const q of this.stops) pool(q.x - sin(q.a) * 34, q.y + cos(q.a) * 34, 210, '#bcd8ff', 0.75);
    for (const [s, color] of [[road.grid0 + 200, '#ffb545'], [road.finish, '#ff5a78']]) for (const o of [-90, 90]) { const p = road.at(s, o); pool(p.x, p.y, 300, color, 0.7); }
    const beam = (q, len, wide, a, from) => { if (!this.sees(q.X, q.Y, len)) return; c.save(); c.translate(q.X, q.Y); c.rotate(q.A); c.globalAlpha = a; c.drawImage(cone(), from, -wide / 2, len, wide); c.restore(); };
    for (const q of race.cars) if (q.mode !== 'gone') { beam(q, 300, 170, 0.7, q.len / 2 - 8); pool(q.X, q.Y, 75, '#ffe9c4', 0.3); }
    for (const b of race.buses) { if (!(b.fx?.dark > 0)) beam(b, b === me ? 660 : 430, b === me ? 330 : 230, b === me ? 1 : 0.7, 38); pool(b.X, b.Y, b === me ? 170 : 120, '#ffffff', b === me ? 0.5 : 0.34); pool(b.X, b.Y, 130, COLORS[b.color].hex, 0.4); if (b.boost > 0) pool(b.X - cos(b.A) * 70, b.Y - sin(b.A) * 70, 130, '#7fd4ff', 0.9); }
    const tr = trainOf(race.t); if (tr.on) { const a = this.rail.a + PI / 2; for (let u = tr.head - 1180; u < tr.head; u += 120) pool(this.rail.x + cos(a) * u, this.rail.y + sin(a) * u, 130, '#ffe2a6', 0.7); }
    if (this.sees(this.wheel.x, this.wheel.y, 500)) RIBBON.forEach((q, i) => pool(this.wheel.x + cos(i + now * 0.16) * 130, this.wheel.y + sin(i + now * 0.16) * 60 - 40, 190, q, 0.5)); if (this.sees(this.boat.x, this.boat.y, 600)) for (const x of [-240, -80, 80, 240]) pool(this.boat.x + cos(this.boat.a) * x + sin(this.boat.a) * 50, this.boat.y + sin(this.boat.a) * x - cos(this.boat.a) * 50, 190, '#ffd99a', 0.7);
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalCompositeOperation = 'multiply'; ctx.drawImage(light, 0, 0, w * D, h * D); ctx.globalCompositeOperation = 'source-over';
  }

  // Işık haritasından sonra gelenler: yanan camlar, neonlar, farlar, direkler, kıvılcımlar
  bright(race, me, dt, rain) {
    const { ctx, now, S, road, canvas } = this, W = canvas.width, H = canvas.height; ctx.globalCompositeOperation = 'lighter';
    for (const [m, img, len, tall] of this.shine) { ctx.setTransform(...m); ctx.drawImage(img, 0, img.height / 2, img.width, img.height / 2, 0, 0, len, tall); }
    const spark = (x, y, z, color, r, a = 1) => { const [X, Y] = this.at(x, y, z), q = r * S; if (X < -q || X > W + q || Y < -q || Y > H + q) return; ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = a; ctx.drawImage(glow(color), X - q, Y - q, q * 2, q * 2); ctx.globalAlpha = 1; };
    const lamps = (q, x, y, z, dark, brake, Z = 0) => { const c = cos(q.A), s = sin(q.A); for (const k of [-1, 1]) { const X = q.X - k * y * s, Y = q.Y + k * y * c; if (!dark) spark(X + c * x, Y + s * x, z + Z, '#ffe2a0', 12, 0.8); spark(X - c * x, Y - s * x, z + Z, '#ff2a22', brake ? 17 : 11, brake ? 1 : 0.8); } };
    for (const q of race.cars) if (q.mode !== 'gone' && this.sees(q.X, q.Y, 160)) { lamps(q, q.len / 2 - 3, q.wide / 2 - 6, 9, false, q.mode === 'lane' && (q.gap < 120 || q.v < 40)); if ((q.mode === 'loose' && q.calm > 0.3 && now % 0.8 < 0.4) || (q.aside > 0 && now % 0.6 < 0.3)) for (const e of [-1, 1]) spark(q.X + cos(q.A) * e * q.len * 0.45, q.Y + sin(q.A) * e * q.len * 0.45, 10, '#ff9a1e', 18); if (q.kind === 'taksi') spark(q.X - cos(q.A) * 3, q.Y - sin(q.A) * 3, 20, '#ffcf4a', 15, 0.8); }
    for (const b of race.buses) if (this.sees(b.X, b.Y, 160)) { const Z = (b.Z ?? 0) / LIFT; if (!(b.fx?.dark > 0)) { const [X, Y] = this.at(b.X, b.Y), a = b.A - this.cam.a, k = S * (b === me ? 1 : 0.7); ctx.setTransform(cos(a) * k, sin(a) * k, -sin(a) * k, cos(a) * k, X, Y); ctx.globalAlpha = 0.13; ctx.drawImage(cone(), 42, -130, 520, 260); ctx.globalAlpha = 1; } lamps(b, 45, 14, 12, b.fx?.dark > 0, b.brake && !b.gas, Z); const c = cos(b.A), s = sin(b.A); for (const o of [-9, 0, 9]) spark(b.X + c * 27.5 - s * o, b.Y + s * 27.5 + c * o, 34 + Z, '#ffb52e', 9, 0.4); }
    ctx.globalCompositeOperation = 'source-over'; this.high(race, me, spark); this.air(dt);
    if (rain > 0) { ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.strokeStyle = 'rgba(196,214,255,.2)'; ctx.lineWidth = 1.5 * S; ctx.lineCap = 'round'; ctx.beginPath(); const { fast, up } = this.cam, slant = fast * (1 - up), fall = fast * up, lean = 7 + slant * 26; for (const p of this.drops) { p.y += dt * (1.5 + fall * 0.9) * p.z; p.x -= dt * (0.08 + slant * 0.9) * p.z; if (p.y > 1) { p.y -= 1; p.x = random() * 1.2; } if (p.x < -0.05) p.x += 1.1; const x = p.x * W, y = p.y * H; ctx.moveTo(x, y); ctx.lineTo(x - lean * p.z * S, y + (24 + fall * 22) * p.z * S); } ctx.stroke(); }
  }

  // Direkler, ağaçlar, teller, ışıklar: gece boyasıyla
  high(race, me, spark) {
    const { ctx, S, now, road } = this, rel = this.cam.a, thin = (pts, w, color) => { ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.beginPath(); pts.forEach((p, i) => ctx[i ? 'lineTo' : 'moveTo'](...p)); ctx.lineCap = ctx.lineJoin = 'round'; ctx.lineWidth = (w + 2.6) * S; ctx.strokeStyle = INK; ctx.stroke(); ctx.lineWidth = w * S; ctx.strokeStyle = color; ctx.stroke(); }, lit = (fn) => { ctx.globalCompositeOperation = 'lighter'; fn(); ctx.globalCompositeOperation = 'source-over'; };
    if (this.sees(this.wheel.x, this.wheel.y, 420)) this.spinner();
    this.poles.sort((a, b) => (a.y - b.y) * this.ca - (a.x - b.x) * this.sa);
    for (const q of this.poles) {
      if (q.is === 'tree') { const far = sin(this.sideOf(q) - rel) < 0; this.stand(q.x, q.y, far ? 0 : -16, far ? 1 : 0.86); ctx.drawImage(tree(q.palm, floor(q.r * 7) % 4), -55, -100, 110, 110); }
      else if (q.is === 'lamp') { const arm = q.zone === 'ara' ? 14 : 30, z = q.tall * (sin(q.a - rel) > -0.2 ? 0.78 : 0.34), p = this.at(q.x, q.y), t = this.at(q.x, q.y, z), e = this.at(q.x + cos(q.a) * arm, q.y + sin(q.a) * arm, z + 3); thin([p, t, e], 2.6, '#59617e'); if (!q.dead) lit(() => { spark(q.x + cos(q.a) * arm, q.y + sin(q.a) * arm, z + 1, TONE[q.zone].lamp, 34, 0.75); spark(q.x + cos(q.a) * arm, q.y + sin(q.a) * arm, z + 1, '#ffffff', 11); }); }
      else { const pts = Array.from({ length: q.n + 1 }, (_, i) => { const t = i / q.n; return [q.ax + (q.bx - q.ax) * t, q.ay + (q.by - q.ay) * t, 58 - 34 * t * (1 - t)]; }); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.strokeStyle = 'rgba(24,20,36,.8)'; ctx.lineWidth = 1.6 * S; ctx.beginPath(); pts.forEach((p, i) => ctx[i ? 'lineTo' : 'moveTo'](...this.at(...p))); ctx.stroke(); pts.slice(1, -1).forEach((p, i) => { const color = q.tone === 1 ? RIBBON[i % 6] : '#ffcf7a', [X, Y] = this.at(p[0], p[1], p[2] - 3); ctx.setTransform(S, 0, 0, S, X, Y); oval(ctx, 0, 0, 4, 4.6, INK); oval(ctx, 0, 0, 2.8, 3.4, tint(color, 0.45)); lit(() => spark(p[0], p[1], p[2] - 3, color, 13, 0.6)); }); }
    }
    // Trafik ışıkları: her şeridin üstünde
    for (const j of this.cross) { if (!this.sees(j.post.x, j.post.y, 400)) continue; const l = lampOf(race.t, j.i), Z = 30, tip = j.heads.at(0); thin([this.at(j.post.x, j.post.y), this.at(j.post.x, j.post.y, Z), this.at(tip.x, tip.y, Z)], 3, '#59617e'); for (const h of j.heads) { this.stand(h.x, h.y, Z); panel(ctx, -21, -8, 42, 16, '#14161d', { r: 7, line: 2.5 }); ['green', 'yellow', 'red'].forEach((k, i) => oval(ctx, -13 + i * 13, 0, 4.8, 4.8, k === l ? BULB[k] : '#33364a')); const i = ['green', 'yellow', 'red'].indexOf(l), c = cos(rel), s = sin(rel); lit(() => spark(h.x + c * (i - 1) * 13, h.y + s * (i - 1) * 13, Z, BULB[l], 26, 0.8)); } }
    // Hemzemin geçit
    const q = this.rail, tr = trainOf(race.t); if (this.sees(q.x, q.y, 500)) { this.arm = (this.arm ?? 0) + ((tr.closed ? 0 : 1.3) - (this.arm ?? 0)) * 0.05; if (race.broken < race.t) for (const g of q.gates) { const n = 7, P = (u) => this.at(g.x + cos(g.dir) * u * cos(this.arm), g.y + sin(g.dir) * u * cos(this.arm), 24 + u * sin(this.arm) * 0.6); thin([P(0), P(140)], 5, CREAM); for (let i = 0; i < n; i += 2) { ctx.beginPath(); ctx.moveTo(...P(i * 20)); ctx.lineTo(...P(i * 20 + 20)); ctx.lineCap = 'butt'; ctx.lineWidth = 5 * S; ctx.strokeStyle = '#e3302f'; ctx.stroke(); } this.stand(g.x, g.y); panel(ctx, -7, -20, 14, 22, '#c9cede', { r: 2 }); } if (tr.closed) lit(() => { for (const g of q.gates) spark(g.x, g.y, 44, '#ff3b30', now % 0.9 < 0.45 ? 34 : 12); }); }
    // Köprü halatları
    for (const l of this.cable) { const k = l === this.cable[0] ? 1 : 0.3, in1 = l.filter((p) => this.sees(p.x, p.y, 300)); if (in1.length < 2) continue; for (let i = 0; i < in1.length; i += 2) { const p = in1[i]; if (p.z * k < 16) continue; ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.beginPath(); ctx.moveTo(...this.at(p.x, p.y)); ctx.lineTo(...this.at(p.x, p.y, p.z * k)); ctx.lineWidth = 1.6 * S; ctx.strokeStyle = 'rgba(150,154,214,.5)'; ctx.stroke(); } thin(in1.map((p) => this.at(p.x, p.y, p.z * k)), 3.4, '#8f93d6'); lit(() => { for (const p of in1) spark(p.x, p.y, p.z * k, sin(p.x / 260) > 0 ? '#b06bff' : '#2de2e6', 15, 0.7); }); }
    for (const t of this.towers) for (const p of t) if (p.k < 0 && this.sees(p.x, p.y, 340)) lit(() => spark(p.x, p.y, 336, '#ff3b30', 30, 0.6 + 0.4 * sin(now * 3)));
    // Durak levhaları ve inilecek durağın oku
    for (const o of this.stops) { if (!this.sees(o.x, o.y, 320)) continue; const mine = me.riders?.some((r) => r.to === o.i && !r.sour), wide = o.name.length * 11 + 30; thin([this.at(o.post.x, o.post.y), this.at(o.post.x, o.post.y, 34)], 3, '#8a93b8'); this.stand(o.post.x, o.post.y, 46); panel(ctx, -13, -13, 26, 26, '#2f7bff', { r: 5, line: 3 }); write(ctx, 'D', 0, 1.5, 22, '#fff'); this.stand(o.plate.x, o.plate.y); panel(ctx, -wide / 2, -12, wide, 24, '#14306e', { r: 4, line: 3 }); write(ctx, o.name.toLocaleUpperCase('tr'), 0, 1.5, 20, '#fff', { gap: 1 }); if (mine) { const b = sin(now * 6), p = road.at(o.s, o.off); ctx.globalAlpha = 0.5 + 0.2 * b; this.stand(p.x, p.y, 0, 1, p.a - rel); ctx.strokeStyle = '#ffd23c'; ctx.lineWidth = 6; ctx.strokeRect(-160, -29, 320, 58); ctx.globalAlpha = 1; this.stand(p.x, p.y, 34 + b * 6); ctx.beginPath(); ctx.moveTo(-17, -22); ctx.lineTo(17, -22); ctx.lineTo(0, 4); ctx.closePath(); ctx.fillStyle = '#ffd23c'; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = INK; ctx.stroke(); } }
    for (const [s, word, color] of [[road.grid0 + 270, 'GARAJ', '#ffb02e'], [road.finish + 74, 'SON DURAK', '#ff4d68']]) this.arch(s, word, color, race, lit);
  }
  sideOf(q) { return (q.toRoad ??= (() => { const p = this.road.near(q.x, q.y, {}); return atan2(p.ny ?? 0, p.nx ?? 1); })()); } // yola bakan yön

  // Yolun üstündeki neon tak: garaj kapısı ve son durak
  arch(s, word, color, race, lit) {
    const p = this.road.at(s); if (!this.sees(p.x, p.y, 420)) return; const { ctx } = this, h = p.half + 14, a = p.a - this.cam.a; this.stand(p.x, p.y, 30, 1, a); ctx.fillStyle = 'rgba(16,14,30,.3)'; ctx.fillRect(-18, -h + 24, 44, h * 2);
    panel(ctx, -22, -h, 44, h * 2, '#1d1b2a', { r: 6, line: 4 }); for (const k of [-1, 1]) panel(ctx, -27, k * h - 13, 54, 26, '#59506e', { r: 5, line: 3.5 }); ctx.rotate(this.cam.up > 0.5 ? PI / 2 : -PI / 2); const size = min(40, (h * 3.4) / word.length); write(ctx, word, 0, 2, size, tint(color, 0.5), { gap: 3 }); ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.shadowColor = color; ctx.shadowBlur = 18 * this.S; write(ctx, word, 0, 2, size, rgba(color, 0.8), { gap: 3 }); ctx.restore();
    if (word === 'GARAJ' && race.t < 0.6) { const n = race.t >= 0 ? 0 : ceil(-race.t), go = race.t >= 0; for (let k = 0; k < 3; k++) { const on = go || k < 4 - n, tone = go ? BULB.green : BULB.red; oval(ctx, (k - 1) * 30, -36, 12, 12, INK); oval(ctx, (k - 1) * 30, -36, 9, 9, on ? tone : '#3a3040'); if (on) lit(() => { ctx.drawImage(glow(tone), (k - 1) * 30 - 34, -70, 68, 68); }); } }
  }
  spinner() { // dönme dolap
    const { ctx, now } = this, { x, y } = this.wheel, r = 122; this.stand(x, y, 0); ctx.strokeStyle = INK; ctx.lineCap = 'round'; for (const [w, k] of [[13, INK], [8, '#d23c5a']]) { ctx.lineWidth = w; ctx.strokeStyle = k; ctx.beginPath(); ctx.moveTo(-72, 0); ctx.lineTo(0, -r - 26); ctx.lineTo(72, 0); ctx.stroke(); } ctx.translate(0, -r - 26);
    for (let i = 0; i < 6; i++) { ctx.strokeStyle = RIBBON[i]; ctx.lineWidth = 5; for (const q of [r, r * 0.84]) { ctx.beginPath(); ctx.arc(0, 0, q, (i / 6) * TAU + now * 0.16, ((i + 1) / 6) * TAU + now * 0.16); ctx.stroke(); } } ctx.strokeStyle = 'rgba(222,226,244,.6)'; ctx.lineWidth = 2; ctx.beginPath(); for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU + now * 0.16; ctx.moveTo(0, 0); ctx.lineTo(cos(a) * r, sin(a) * r); } ctx.stroke();
    for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU + now * 0.16, X = cos(a) * r, Y = sin(a) * r; ctx.save(); ctx.translate(X, Y + 14); panel(ctx, -15, -2, 30, 15, RIBBON[i % 6], { r: 5, line: 3 }); ctx.translate(0, -8); this.head(null, i % C.folk, 11, a); ctx.restore(); } oval(ctx, 0, 0, 13, 13, INK); oval(ctx, 0, 0, 9, 9, '#ffd23c'); this.stand(x, y, 0); panel(ctx, -76, -14, 152, 32, '#2a1430', { r: 5, line: 3.5 }); write(ctx, 'LUNAPARK', 0, 4, 28, '#ffc1de', { gap: 2 });
  }

  // Uçuşanlar: binen inen yolcu, savrulan eşya, kıvılcım
  air(dt) {
    const { ctx, S } = this;
    for (const j of this.junk) { j.t += dt; if (j.z > 0 || j.vz > 0) { j.vz -= 760 * dt; j.x += j.vx * dt; j.y += j.vy * dt; j.z += j.vz * dt; j.p += j.wp * dt; if (j.z < 0) { j.z = 0; j.vz = j.vz < -160 ? -j.vz * 0.35 : 0; j.vx *= 0.5; j.vy *= 0.5; j.wp *= 0.4; } } if (!this.sees(j.x, j.y, 60)) continue; this.stand(j.x, j.y, j.z, 1, j.p); ctx.globalAlpha = min(1, (6 - j.t) * 2) * 0.92; ctx.drawImage(thing(j.q.kind, j.q.tone), -36, -50, 72, 72); ctx.globalAlpha = 1; } this.junk = this.junk.filter((j) => j.t < 6);
    for (const h of this.hops) { h.t += dt; const u = min(1, h.t / h.life), tx = h.to ? h.to.X : h.tx, ty = h.to ? h.to.Y : h.ty, x = h.x + (tx - h.x) * u, y = h.y + (ty - h.y) * u; this.stand(x, y, 16 + sin(u * PI) * 46 + (u >= 1 ? abs(sin(h.t * 9)) * 9 : 0)); this.head(null, h.skin % C.folk, 12, atan2(ty - h.y, tx - h.x) - this.cam.a); } this.hops = this.hops.filter((h) => h.t < h.life + (h.stay ?? 0));
    for (const p of this.bits) {
      p.t += dt; p.vz += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; if (p.z < 1) { p.z = 1; p.vz *= -0.3; p.vx *= 0.6; p.vy *= 0.6; } const u = p.t / p.life, r = max(0.5, p.r + p.grow * p.t); if (u >= 1 || !this.sees(p.x, p.y, r + 20)) continue;
      const [X, Y] = this.at(p.x, p.y, p.z), tone = `rgb(${p.col.slice(0, 3).map((v) => floor(v * 255)).join()})`; ctx.setTransform(S, 0, 0, S, X, Y);
      if (p.cell === C.coin) { ctx.globalAlpha = min(1, (1 - u) * 3); const i = C.coin; ctx.drawImage(atlas(), (i % 8) * 128, floor(i / 8) * 128, 128, 128, -r, -r, r * 2, r * 2); } else if (p.cell === C.ring) { ctx.globalAlpha = p.col[3] * (1 - u); ctx.strokeStyle = tone; ctx.lineWidth = 7 * (1 - u) + 1; ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.stroke(); }
      else if (p.cell === C.puff) { ctx.globalAlpha = p.col[3] * (1 - u); ctx.fillStyle = tone; ctx.beginPath(); ctx.arc(0, 0, min(r, 21) * (1 - u * 0.35), 0, TAU); ctx.fill(); } else if (p.cell === C.star) { ctx.globalAlpha = 1 - u; ctx.fillStyle = '#fff6df'; ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.beginPath(); for (let i = 0; i < 16; i++) { const q = (i / 16) * TAU, z = r * 0.42 * (i % 2 ? 0.5 : 1); ctx.lineTo(cos(q) * z, sin(q) * z); } ctx.closePath(); ctx.fill(); ctx.stroke(); }
      else { ctx.globalAlpha = p.col[3] * min(1, (1 - u) * 1.6); oval(ctx, 0, 0, r * 0.8, r * 0.8, tone); ctx.globalAlpha *= 0.8; oval(ctx, 0, 0, r * 0.4, r * 0.4, '#fff8e4'); }
      ctx.globalAlpha = 1;
    }
    this.bits = this.bits.filter((p) => p.t < p.life);
  }
}
