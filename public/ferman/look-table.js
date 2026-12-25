// Gece savaş masası: mum ışığında kabartma harita. Askerler kaideli figürlerdir, gölgeleri mumdan uzağa düşer.
import { H, SEAL, W } from './land.js';
import { HOLD_WIN } from './war.js';
import { SIDES, View } from './view.js';
import { bastion, ease, grain, mixer, outside, raise, scatter } from './scenery.js';
const { PI, cos, sin, hypot, atan2, min, max, floor, abs, sqrt } = Math, TAU = PI * 2;
const LIT = [112, 142, 76], DARK = [46, 66, 44]; // çamın aydınlık ve karanlık yanı
const paint = (q) => Object.fromEntries(Object.entries(q).map(([k, v]) => [k, typeof v === 'string' ? mixer(v) : v]));
const BASE = { field: '#a88f58', pale: '#c2a96c', moss: '#77793f', hill: '#c48a48', wood: '#4c5a30', road: '#e0c88f', water: '#2a7c98', deep: '#0f3f5e', ink: '#2c1a0e', stone: '#7d6a58', snow: '#e9dcc4', pine: [LIT, DARK] };
const TINTS = Object.fromEntries(Object.entries({
  '': {},
  guz: { field: '#b98f4a', pale: '#d8b56c', moss: '#93702f', hill: '#c97f3c', wood: '#7a4a22', pine: [[198, 112, 48], [112, 52, 30]] },
  kis: { field: '#aebfe0', pale: '#e2ecff', moss: '#8fa0c4', hill: '#cfdcf6', wood: '#67788a', road: '#c0ad8e', water: '#9cc9de', deep: '#6ba4c4', ink: '#2f3a4c', stone: '#7f8796', pine: [[168, 190, 190], [52, 82, 90]] },
  kale: { field: '#98916f', pale: '#b7b08c', moss: '#6d7350', hill: '#b08a56', wood: '#4b5a35' },
  col: { field: '#d2a562', pale: '#eecb8c', moss: '#b98a4a', hill: '#e0a158', wood: '#94803f', road: '#f3deae', ink: '#6b3f1c', stone: '#a8744a' },
  orman: { field: '#66713f', pale: '#808b4e', moss: '#43552f', hill: '#9a7f45', wood: '#24381f', road: '#cbb27a', pine: [[84, 124, 66], [28, 50, 34]] },
}).map(([k, v]) => [k, paint({ ...BASE, ...v })]));
const BRASS = '#d9a948';

export class Table extends View {
  constructor(canvas) { super(canvas); this.tone = { shadow: false, gloss: true, line: 1.6, ink: '#1a1020' }; }

  get bare() { return `rgb(${TINTS[this.land.tint].field.map((v) => floor(v * 0.45))})`; } // zemin hazır değilken düz renk

  // Mumlar savaş alanının dışında durur; yer yoksa yalnız ışığı görünür
  lamps() {
    const { x0, y0, x1, y1 } = this.box;
    if (-x0 > 90) return [{ x: x0 * 0.52, y: 90, on: true }, { x: W + (x1 - W) * 0.52, y: H - 60, on: true }];
    if (-y0 > 110 || y1 - H > 110) return [{ x: 210, y: y0 + max(70, -y0 * 0.62), on: -y0 > 110 }, { x: W - 210, y: H + (y1 - H) * 0.5, on: y1 - H > 110 }];
    return [{ x: -30, y: -20 }, { x: W + 30, y: H + 20 }];
  }
  *paintGround(c) {
    const lamps = (this.lit = this.lamps()), { land } = this, C = TINTS[land.tint], { open, toWater, toRoad } = this.place, river = land.river || 1;
    const img = yield* raise(this, (o) => {
      const { n, m } = o, slope = sqrt(1 + o.nx * o.nx + o.ny * o.ny);
      let R = C.field[0], G = C.field[1], B = C.field[2], gloss = 0;
      const lay = (q, k) => { R += (q[0] - R) * k; G += (q[1] - G) * k; B += (q[2] - B) * k; };
      lay(C.pale, ease((n - 0.5) * 3)); lay(C.moss, ease((0.46 - n) * 4) * 0.7); lay(C.hill, ease(o.hill * 1.6) * 0.85); lay(C.wood, ease(o.wood * 2) * 0.85); lay(C.wood, ease(o.out / 150) * 0.45);
      lay(C.road, ease((9 - o.r) / 3) * 0.75);
      if (o.rock > 0) { lay(C.stone, ease(o.rock * 5)); }
      const t = o.h / 4.6, f = abs(t - Math.round(t)) * 4.6, steep = max(0.035, hypot(o.nx, o.ny)); // eşyükselti çizgileri
      if (o.d > river + 4 && o.rock <= 0) lay(C.ink, ease(1.25 - f / steep / (Math.round(t) % 5 ? 1.1 : 1.9)) * (Math.round(t) % 5 ? 0.42 : 0.66));
      if (o.d < river) { R = C.water[0]; G = C.water[1]; B = C.water[2]; lay(C.deep, ease((river - o.d) / river)); gloss = 1; } else if (o.d < river + 3.4) { R = 214; G = 168; B = 78; }
      let r = 0.2, g = 0.2, b = 0.29;
      for (const p of lamps) { const dx = p.x - o.x, dy = p.y - o.y, dz = 330, d = sqrt(dx * dx + dy * dy + dz * dz), nx = gloss ? (n - 0.5) * 0.5 : o.nx * 1.5, ny = gloss ? (m - 0.5) * 0.5 : o.ny * 1.5, dot = max(0, (nx * dx + ny * dy + dz) / d / (gloss ? 1 : slope)), fall = 1 / (1 + (d / 780) ** 2), k = (0.35 + dot) * fall * 1.32; r += k * 1.14; g += k * 0.86; b += k * 0.52; if (gloss) { const s = max(0, dot - 0.55) ** 3 * fall * 520 * m; R += s; G += s * 0.75; B += s * 0.4; } }
      const grit = 0.92 + m * 0.16; o.R = R * r * grit; o.G = G * g * grit; o.B = B * b * grit;
    }, { rough: 15, tall: 38, swell: (q) => 0.5 * ease(q * 2.4) + 0.5 * ease(q * 1.1) });
    const { box } = this; c.imageSmoothingQuality = 'high'; c.drawImage(img, box.x0, box.y0, box.x1 - box.x0, box.y1 - box.y0);
    // Pirinç kareli pafta
    c.strokeStyle = 'rgba(233,190,104,.2)'; c.lineWidth = 1.3; for (let x = floor(box.x0 / 200) * 200; x < box.x1; x += 200) { c.beginPath(); c.moveTo(x, box.y0); c.lineTo(x, box.y1); c.stroke(); } for (let y = floor(box.y0 / 180) * 180; y < box.y1; y += 180) { c.beginPath(); c.moveTo(box.x0, y); c.lineTo(box.x1, y); c.stroke(); }
    const things = [], clear = (p) => lamps.every((l) => !l.on || hypot(l.x - p.x, l.y - p.y) > 74);
    for (const e of land.cliffs) if (e.wall) things.push({ y: e.y + e.ry * 0.6, draw: () => bastion(c, e, { stone: '#8f7452', shade: '#4d3a2c', light: '#c4a273', floor: '#5b452f', line: '#1c110c', dome: '#7c2f22' }) }); else this.cliff(e, c, things);
    for (const w of land.woods) for (const p of scatter({ x0: w.x - w.rx, y0: w.y - w.ry, x1: w.x + w.rx, y1: w.y + w.ry }, 28, w.x)) if (((p.x - w.x) / w.rx) ** 2 + ((p.y - w.y) / w.ry) ** 2 < 0.98) things.push({ y: p.y, draw: () => this.pine(c, p.x, p.y + 8, 24 + p.q * 12) });
    for (const p of scatter(box, 42, 21)) { const out = outside(p.x, p.y); if (out > 34 && toWater(p.x, p.y) > 52 && toRoad(p.x, p.y) > 30 && clear(p) && p.r < 0.12 + out / 420) things.push({ y: p.y, draw: () => this.pine(c, p.x, p.y, 28 + p.q * 14) }); }
    for (const p of scatter(box, 96, 8)) if (outside(p.x, p.y) < 0 && open(p.x, p.y, 10) && p.r < 0.3) things.push({ y: p.y, draw: () => this.pine(c, p.x, p.y, 15 + p.q * 6) });
    things.sort((a, b) => a.y - b.y); yield;
    for (const [i, t] of things.entries()) { t.draw(); if (i % 24 === 0) yield; }
    for (const b of land.bridges) if (this.broad(b)) this.bridge(b, c);
    this.inlay(c);
    const g = c.createRadialGradient(W / 2, H / 2, 420, W / 2, H / 2, hypot(box.x1 - box.x0, box.y1 - box.y0) * 0.56); g.addColorStop(0, 'rgba(8,5,16,0)'); g.addColorStop(1, 'rgba(8,5,16,.74)'); c.fillStyle = g; c.fillRect(box.x0, box.y0, box.x1 - box.x0, box.y1 - box.y0);
    if (-box.x0 > 170) { this.compass(c, box.x0 * 0.52, 640); this.coins(c, W + (box.x1 - W) * 0.5, 250); }
    for (const l of lamps) if (l.on) this.candle(c, l);
  }

  // En yakın mumdan uzağa düşen gölgenin yönü ve boyu
  cast(x, y) { const [a, b] = this.lit, da = hypot(a.x - x, a.y - y), db = hypot(b.x - x, b.y - y), l = da < db ? a : b; return { a: atan2(y - l.y, x - l.x), k: min(2.4, 0.9 + min(da, db) / 520) }; }
  pine(c, x, y, h) { // oyma ahşap çam, çölde hurma
    const { pine: [bright, dull] } = TINTS[this.land.tint], palm = this.land.tint === 'col';
    const { a, k } = this.cast(x, y); c.save(); c.translate(x, y); c.save(); c.rotate(a); const g = c.createLinearGradient(0, 0, h * k, 0); g.addColorStop(0, 'rgba(6,3,10,.62)'); g.addColorStop(1, 'rgba(6,3,10,0)'); c.fillStyle = g; c.beginPath(); c.moveTo(0, -h * 0.3); c.lineTo(h * k, 0); c.lineTo(0, h * 0.3); c.closePath(); c.fill(); c.restore();
    const lit = 1 / (1 + (min(...this.lit.map((l) => hypot(l.x - x, l.y - y))) / 620) ** 2), warm = (r, g2, b) => `rgb(${floor(r * (0.42 + lit))},${floor(g2 * (0.42 + lit * 0.9))},${floor(b * (0.5 + lit * 0.5))})`, left = cos(a) > 0;
    c.fillStyle = warm(92, 58, 30); c.fillRect(-2.5, -5, 5, 7);
    if (palm) { c.strokeStyle = warm(120, 82, 44); c.lineWidth = 3.4; c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(h * 0.12, -h * 0.5, 0, -h); c.stroke(); for (let i = 0; i < 7; i++) { const t = PI + (i / 6) * PI, s = cos(t); c.fillStyle = (s < 0) === left ? warm(150, 168, 82) : warm(66, 84, 46); c.beginPath(); c.moveTo(0, -h); c.quadraticCurveTo(s * h * 0.34, -h * 1.2 + sin(t) * 4, s * h * 0.58, -h * 0.78 + sin(t) * h * 0.2); c.quadraticCurveTo(s * h * 0.26, -h * 0.98, 0, -h); c.fill(); } } else for (let i = 0; i < 3; i++) { const w = h * (0.4 - i * 0.09), y0 = -4 - i * h * 0.24, y1 = y0 - h * 0.46; for (const s of [-1, 1]) { c.fillStyle = (s < 0) === left ? warm(...bright) : warm(...dull); c.beginPath(); c.moveTo(0, y1); c.lineTo(s * w, y0); c.quadraticCurveTo(s * w * 0.5, y0 + 3, 0, y0 + 3); c.closePath(); c.fill(); } }
    c.restore();
  }
  cliff(e, c, things) { // aşılmaz dağ: sıra sıra oyma doruklar, ortası en yüksek
    for (let r = 0; r < 5; r++) { const v = -0.6 + r * 0.36, half = sqrt(1 - v * v * 0.85) * e.rx, n = max(2, Math.round(half / 27)), y = e.y + v * e.ry; for (let i = 0; i < n; i++) { const q = grain(e.x + r * 7.7 + i * 3.1), u = ((i + 0.5) / n) * 2 - 1, x = e.x + u * half * 0.8 + (q - 0.5) * 8, h = [52, 70, 80, 64, 50][r] * (1 - u * u * 0.4) + q * 16; things.push({ y: y + q * 3, draw: () => this.peak(c, x, y + 14, (half * 2.6) / n, h, q) }); } }
  }
  peak(c, x, y, w, h, q) { // mumdan yana aydınlık, öbür yana karanlık, doruğu karlı
    const { a, k } = this.cast(x, y), left = cos(a) > 0, tip = x + (q - 0.5) * w * 0.34, lit = 1 / (1 + (min(...this.lit.map((l) => hypot(l.x - x, l.y - y))) / 640) ** 2), warm = (r, g, b) => `rgb(${floor(r * (0.4 + lit))},${floor(g * (0.4 + lit * 0.9))},${floor(b * (0.5 + lit * 0.55))})`;
    c.save(); c.translate(x, y - 6); c.rotate(a); const g = c.createLinearGradient(0, 0, h * k * 0.8, 0); g.addColorStop(0, 'rgba(6,3,10,.55)'); g.addColorStop(1, 'rgba(6,3,10,0)'); c.fillStyle = g; c.beginPath(); c.moveTo(0, -w * 0.42); c.lineTo(h * k * 0.8, 0); c.lineTo(0, w * 0.42); c.closePath(); c.fill(); c.restore();
    const N = 6, line = (to, seed, rough) => Array.from({ length: N + 1 }, (_, i) => { const t = i / N; return [tip + (to - tip) * t ** 0.92 + (i && i < N ? (grain(seed + i * 4.7 + x) - 0.5) * w * rough : 0), y - h * (1 - t) + (i === N ? 3 : 0)]; });
    const L = line(x - w / 2, 1, 0.12), M = line(x + (q - 0.5) * w * 0.3, 2, 0.24), E = line(x + w / 2, 3, 0.12), face = (p, o, fill, cut) => { const n = cut ?? N, edge = (l) => l.slice(0, n + 1); c.fillStyle = fill; c.beginPath(); for (const [u, v] of edge(p)) c.lineTo(u, v); if (cut) { const [[ax, ay], [bx, by]] = [p[n], o[n]]; c.lineTo(ax + (bx - ax) * 0.33, ay - h * 0.09); c.lineTo(ax + (bx - ax) * 0.66, ay + h * 0.05); } for (const [u, v] of edge(o).reverse()) c.lineTo(u, v); c.closePath(); c.fill(); };
    const [bright, dull] = [warm(168, 130, 94), warm(70, 54, 54)], [ice, frost] = this.land.tint === 'col' ? [warm(196, 158, 112), warm(92, 68, 60)] : [warm(236, 214, 178), warm(116, 104, 124)];
    face(L, M, left ? bright : dull); face(M, E, left ? dull : bright);
    face(L, M, left ? ice : frost, 2); face(M, E, left ? frost : ice, 2);
    c.strokeStyle = 'rgba(20,10,14,.55)'; c.lineWidth = 1.2; c.beginPath(); for (const p of [...L].reverse()) c.lineTo(...p); for (const p of E) c.lineTo(...p); c.stroke();
  }
  inlay(c) { // pirinç kakma mühür
    const r = SEAL.r; c.save(); c.translate(SEAL.x, SEAL.y); c.fillStyle = 'rgba(30,17,10,.62)'; c.beginPath(); c.arc(0, 0, r, 0, TAU); c.fill();
    const g = c.createLinearGradient(-r, -r, r, r); g.addColorStop(0, '#ffe3a0'); g.addColorStop(0.45, '#c08a33'); g.addColorStop(0.6, '#8b5f1f'); g.addColorStop(1, '#f1c469'); c.strokeStyle = g; c.fillStyle = g;
    for (const [d, w] of [[r - 2, 5], [r - 27, 2.4]]) { c.lineWidth = w; c.beginPath(); c.arc(0, 0, d, 0, TAU); c.stroke(); }
    c.font = '800 15px "Barlow Condensed", sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; [...'MÜHRÜ TUTAN KAZANIR ★ '].forEach((ch, i, all) => { c.save(); c.rotate((i / all.length) * TAU); c.fillText(ch, 0, -r + 15); c.restore(); });
    c.lineWidth = 2; for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU, d = i % 2 ? 34 : 56; c.beginPath(); c.moveTo(cos(a) * d, sin(a) * d); c.lineTo(cos(a + 0.2) * 14, sin(a + 0.2) * 14); c.lineTo(cos(a - 0.2) * 14, sin(a - 0.2) * 14); c.closePath(); c.globalAlpha = i % 2 ? 0.55 : 0.9; c.fill(); } c.globalAlpha = 1;
    c.restore();
  }
  seal(war, now) {
    const { ctx: c } = this, held = war?.holder ?? -1; if (!war) return;
    c.save(); c.translate(SEAL.x, SEAL.y);
    if (held >= 0) { c.globalAlpha = 0.42 + sin(now / 240) * 0.09; c.fillStyle = SIDES[held].body; c.beginPath(); c.arc(0, 0, SEAL.r - 4, 0, TAU); c.fill(); }
    c.globalAlpha = 1; for (const s of [0, 1]) if (war.hold[s] > 0) { c.strokeStyle = SIDES[s].body; c.lineWidth = 7; c.lineCap = 'round'; c.beginPath(); c.arc(0, 0, SEAL.r + 8 + s * 11, -PI / 2, -PI / 2 + TAU * min(1, war.hold[s] / HOLD_WIN)); c.stroke(); }
    c.restore();
  }
  compass(c, x, y) { c.save(); c.translate(x, y); const { a } = this.cast(x, y); c.fillStyle = 'rgba(6,3,10,.5)'; c.beginPath(); c.ellipse(cos(a) * 16, sin(a) * 16, 58, 58, 0, 0, TAU); c.fill(); const g = c.createLinearGradient(-50, -50, 50, 50); g.addColorStop(0, '#f6d489'); g.addColorStop(0.5, '#a8752a'); g.addColorStop(1, '#5f3e14'); c.fillStyle = g; c.beginPath(); c.arc(0, 0, 54, 0, TAU); c.fill(); c.fillStyle = '#efe2be'; c.beginPath(); c.arc(0, 0, 43, 0, TAU); c.fill(); c.strokeStyle = '#4b2f12'; for (let i = 0; i < 32; i++) { const q = (i / 32) * TAU; c.lineWidth = i % 8 ? 1 : 2.6; c.beginPath(); c.moveTo(cos(q) * 41, sin(q) * 41); c.lineTo(cos(q) * (i % 8 ? 36 : 30), sin(q) * (i % 8 ? 36 : 30)); c.stroke(); } c.rotate(0.5); for (const [s, color] of [[-1, '#a9231a'], [1, '#26313d']]) { c.fillStyle = color; c.beginPath(); c.moveTo(0, s * 33); c.lineTo(6, 0); c.lineTo(-6, 0); c.closePath(); c.fill(); } c.fillStyle = BRASS; c.beginPath(); c.arc(0, 0, 4, 0, TAU); c.fill(); c.restore(); }
  coins(c, x, y) { for (const [a, b] of [[0, 0], [34, 13], [9, 33], [-26, 26], [39, 47]]) { c.fillStyle = 'rgba(6,3,10,.5)'; c.beginPath(); c.arc(x + a - 5, y + b - 6, 17, 0, TAU); c.fill(); const g = c.createLinearGradient(x + a - 12, y + b - 12, x + a + 12, y + b + 14); g.addColorStop(0, '#a87324'); g.addColorStop(1, '#ffdf95'); c.fillStyle = g; c.beginPath(); c.arc(x + a, y + b, 16, 0, TAU); c.fill(); c.strokeStyle = '#6b4515'; c.lineWidth = 1.6; c.stroke(); c.beginPath(); c.arc(x + a, y + b, 11, 0, TAU); c.stroke(); } }
  candle(c, { x, y }) { c.save(); c.translate(x, y); c.fillStyle = 'rgba(6,3,10,.6)'; c.beginPath(); c.arc(4, 9, 62, 0, TAU); c.fill(); let g = c.createRadialGradient(-8, -12, 4, 0, 0, 58); g.addColorStop(0, '#ffe7a8'); g.addColorStop(0.55, '#b27c2c'); g.addColorStop(1, '#5a3a12'); c.fillStyle = g; c.beginPath(); c.arc(0, 0, 56, 0, TAU); c.fill(); c.strokeStyle = '#f3cd7f'; c.lineWidth = 2; c.beginPath(); c.arc(0, 0, 47, 0, TAU); c.stroke(); g = c.createRadialGradient(0, 0, 2, 0, 0, 26); g.addColorStop(0, '#fffbe6'); g.addColorStop(0.5, '#f8dfa0'); g.addColorStop(1, '#c99650'); c.fillStyle = g; c.beginPath(); for (let i = 0; i <= 24; i++) { const a = (i / 24) * TAU, d = 24 + sin(a * 5) * 2 + sin(a * 3 + 1) * 2; c.lineTo(cos(a) * d, sin(a) * d); } c.fill(); c.restore(); }

  shine(c, now) { // titrek alev ve sıcak ışık
    c.save(); c.globalCompositeOperation = 'lighter';
    for (const [i, l] of this.lit.entries()) {
      const f = 0.86 + sin(now / 90 + i * 2) * 0.05 + sin(now / 233 + i) * 0.06 + sin(now / 41 + i * 5) * 0.03;
      c.globalAlpha = 0.24 * f; c.save(); c.translate(l.x, l.y); this.put(c, this.glow('255,150,58'), 1150 * f); c.globalAlpha = l.on ? 0.75 * f : 0; this.put(c, this.glow('255,196,104'), 250 * f); c.restore();
      if (l.on) { c.save(); c.globalCompositeOperation = 'source-over'; c.translate(l.x + sin(now / 120 + i) * 1.4, l.y - 3); for (const [s, color] of [[1, '#ff9b2e'], [0.66, '#ffd55c'], [0.34, '#fffbe2']]) { c.globalAlpha = 0.95; c.fillStyle = color; c.beginPath(); c.moveTo(0, -34 * s * f); c.bezierCurveTo(11 * s, -13 * s, 9 * s, 5 * s, 0, 6 * s); c.bezierCurveTo(-9 * s, 5 * s, -11 * s, -13 * s, 0, -34 * s * f); c.fill(); } c.restore(); }
    }
    c.restore();
  }
  bridge(b, c = this.ctx) { c.save(); c.translate(b.x, b.y); c.rotate(b.a); c.fillStyle = 'rgba(4,2,8,.55)'; c.fillRect(-b.len / 2, -b.w / 2 + 8, b.len, b.w); for (let x = -b.len / 2, i = 0; x < b.len / 2; x += 9.2, i++) { c.fillStyle = ['#8a5a2f', '#9c6a3a', '#7a4d27'][i % 3]; c.fillRect(x, -b.w / 2, 8.4, b.w); } for (const y of [-b.w / 2, b.w / 2]) { c.strokeStyle = '#2f1a0a'; c.lineWidth = 6; c.beginPath(); c.moveTo(-b.len / 2 - 3, y); c.lineTo(b.len / 2 + 3, y); c.stroke(); c.strokeStyle = BRASS; c.lineWidth = 2; c.stroke(); } c.restore(); }
  tent(p, side, now) { const { ctx: c } = this, { a, k } = this.cast(p.x, p.y); c.save(); c.translate(p.x, p.y + 18); c.rotate(a); c.fillStyle = 'rgba(6,3,10,.42)'; c.beginPath(); c.moveTo(0, -30); c.lineTo(58 * k, 0); c.lineTo(0, 30); c.closePath(); c.fill(); c.restore(); super.tent(p, side, now); }
  foot(c, x, y, type, side) { // uzun gölge ve ahşap kaide
    const big = { horse: 1.6, cannon: 1.7, elephant: 2.5, bombard: 2.2 }[type] ?? 1, { a, k } = this.cast(x, y);
    c.save(); c.translate(0, 6); c.rotate(a); this.put2(c, 34 * k * big, 20 * big); c.restore();
    c.fillStyle = '#2b1a0d'; c.beginPath(); c.ellipse(0, 9, 13 * big, 7.5 * big, 0, 0, TAU); c.fill(); c.fillStyle = '#7d5228'; c.beginPath(); c.ellipse(0, 7, 13 * big, 7.5 * big, 0, 0, TAU); c.fill(); c.strokeStyle = SIDES[side].body; c.lineWidth = 2; c.stroke();
  }
  put2(c, l, w) { const q = this.sheet('cast', 64, (x) => { const g = x.createLinearGradient(-32, 0, 32, 0); g.addColorStop(0, 'rgba(5,2,10,.7)'); g.addColorStop(1, 'rgba(5,2,10,0)'); x.fillStyle = g; x.beginPath(); x.ellipse(0, 0, 32, 30, 0, 0, TAU); x.fill(); }); c.drawImage(q, 0, -w / 2, l, w); }
}
