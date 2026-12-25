// Canlı maket: güneş altında çimen, gölgeli tepeler, kumsallı dere, ağaçlar ve patikalar.
import { SEAL } from '../../public/ferman/land.js';
import { HOLD_WIN } from '../../public/ferman/war.js';
import { SIDES, View } from '../../public/ferman/view.js';
import { curve, ease, mixer, outside, raise, scatter } from '../../public/ferman/scenery.js';
const { PI, cos, sin, hypot, min, max, floor, abs, sqrt } = Math, TAU = PI * 2;
const C = Object.fromEntries(Object.entries({ grass: '#6fae3f', lush: '#4f9138', dry: '#a7bf4d', top: '#c3bd5c', rock: '#9b8660', sand: '#e3cb8d', road: '#cfa870', under: '#3f7a34', shoal: '#7fdbe0', deep: '#1f7fbd' }).map(([k, v]) => [k, mixer(v)]));

export class Diorama extends View {
  constructor(canvas) { super(canvas); this.tone = { shadow: false, gloss: true, line: 1.5, ink: null }; }

  *paintGround(c) {
    const { land } = this, { open, toWater, toRoad } = this.place, river = land.river || 1, L = [-0.52, -0.6, 0.61];
    const img = yield* raise(this, (o) => {
      const { n, m } = o, slope = hypot(o.nx, o.ny), l = 1 / sqrt(1 + slope * slope), light = (o.nx * L[0] + o.ny * L[1] + L[2]) * l;
      let a = n * 1.5 - 0.25, R, G, B;
      const lay = (q, k) => { R += (q[0] - R) * k; G += (q[1] - G) * k; B += (q[2] - B) * k; };
      R = C.grass[0]; G = C.grass[1]; B = C.grass[2];
      lay(C.lush, ease((0.5 - a) * 2.2)); lay(C.dry, ease((a - 0.55) * 2.4) * 0.8);
      lay(C.top, ease(o.hill * 1.5 - 0.12) * 0.75); lay(C.under, ease(o.wood * 2.2) * 0.85); lay(C.under, ease(o.out / 120) * 0.6);
      lay(C.rock, ease((slope - 0.62 + (n - 0.5) * 0.7) * 2.2) * 0.8);
      if (o.rock > 0) lay(C.rock, ease(o.rock * 5));
      lay(C.road, ease((15 + (n - 0.5) * 16 - o.r) / 5) * (o.hill > 0.05 ? 0 : 0.92));
      const shore = river + 9 + (n - 0.5) * 9;
      lay(C.sand, ease((shore - o.d) / 6));
      let k = max(0.56, 0.44 + light * 0.93) + (m - 0.5) * 0.22;
      if (o.d < river) { const deep = ease((river - o.d) / (river * 0.85)); R = C.shoal[0]; G = C.shoal[1]; B = C.shoal[2]; lay(C.deep, 0.15 + deep * 0.85); k = 0.98 + (m - 0.5) * 0.12 + (o.n - 0.5) * 0.18; if (river - o.d < 3.2) { R = 236; G = 248; B = 244; k = 1; } } else if (o.d < river + 3) k *= 0.8;
      o.R = R * k; o.G = G * k; o.B = B * k;
    }, { tall: 34, swell: (q) => 0.55 * ease(q * 2.6) + 0.45 * ease(q * 1.05) }); // iki basamaklı, yumuşak omuzlu tepe
    c.imageSmoothingQuality = 'high'; c.drawImage(img, this.box.x0, this.box.y0, this.box.x1 - this.box.x0, this.box.y1 - this.box.y0);
    const { box } = this, things = [];
    for (const p of scatter(box, 21, 5)) { // çimen kümeleri, çiçekler, çakıllar
      if (outside(p.x, p.y) < 0 ? !open(p.x, p.y, 4) : toWater(p.x, p.y) < 36 || toRoad(p.x, p.y) < 18) continue;
      if (p.r < 0.4) { c.lineWidth = 1.5; for (let i = -2; i <= 2; i++) { c.strokeStyle = i < 0 ? '#8fcb56' : '#3f7f30'; c.beginPath(); c.moveTo(p.x + i, p.y); c.lineTo(p.x + i * 2.4 + (p.q - 0.5) * 3, p.y - 6 - (2 - abs(i)) * 2); c.stroke(); } }
      else if (p.r < 0.52) for (let i = 0; i < 4; i++) { const x = p.x + cos(i * 2 + p.q * 9) * 6, y = p.y + sin(i * 2 + p.q * 9) * 4; c.fillStyle = 'rgba(20,50,20,.3)'; c.beginPath(); c.arc(x + 1, y + 2, 2, 0, TAU); c.fill(); c.fillStyle = p.q < 0.35 ? '#fff' : p.q < 0.7 ? '#ffd84d' : '#ff8fa3'; c.beginPath(); c.arc(x, y, 2, 0, TAU); c.fill(); }
    }
    for (const p of scatter(box, 74, 8)) if ((outside(p.x, p.y) < 0 ? open(p.x, p.y, 10) : toWater(p.x, p.y) > 40) && p.r < 0.34) things.push({ y: p.y, draw: () => (p.r < 0.15 ? this.stone(c, p.x, p.y, 6 + p.q * 8) : this.bush(c, p.x, p.y, 7 + p.q * 4)) });
    for (const h of land.hills) for (let i = 0; i < 9; i++) { const a = i * 0.7 + h.x, k = 0.98 + (i % 3) * 0.05; if (i % 4 !== 3) things.push({ y: h.y + sin(a) * h.ry * k, draw: () => (i % 2 ? this.bush(c, h.x + cos(a) * h.rx * k, h.y + sin(a) * h.ry * k, 7) : this.stone(c, h.x + cos(a) * h.rx * k, h.y + sin(a) * h.ry * k, 7 + (i % 3) * 3)) }); }
    for (const w of land.woods) for (const p of scatter({ x0: w.x - w.rx, y0: w.y - w.ry, x1: w.x + w.rx, y1: w.y + w.ry }, 27, w.x)) if (((p.x - w.x) / w.rx) ** 2 + ((p.y - w.y) / w.ry) ** 2 < 0.98) things.push({ y: p.y, draw: () => this.tree(c, p.x, p.y, 13 + p.q * 5, p.r) });
    for (const p of scatter(box, 34, 21)) { const out = outside(p.x, p.y); if (out > 30 && toWater(p.x, p.y) > 52 && toRoad(p.x, p.y) > 34 && p.r < 0.35 + out / 260) things.push({ y: p.y, draw: () => this.tree(c, p.x, p.y, 15 + p.q * 8, p.r > 0.5 ? p.q : p.r) }); }
    things.sort((a, b) => a.y - b.y).forEach((t) => t.draw());
    this.plaza(c);
  }

  shade(c, x, y, r) { const g = c.createRadialGradient(x, y, r * 0.2, x, y, r); g.addColorStop(0, 'rgba(14,38,20,.5)'); g.addColorStop(0.7, 'rgba(14,38,20,.36)'); g.addColorStop(1, 'rgba(14,38,20,0)'); c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); }
  tree(c, x, y, r, q) {
    this.shade(c, x + r * 0.62, y + r * 0.62, r * 1.35);
    if (q < 0.3) { // çam: kat kat iğne
      for (let i = 0; i < 5; i++) { const s = r * (1.15 - i * 0.22), n = 11; c.fillStyle = ['#1f5a35', '#28703f', '#33844a', '#459a58', '#62b26e'][i]; c.beginPath(); for (let k = 0; k < n * 2; k++) { const a = (k / (n * 2)) * TAU + i * 0.5, d = k % 2 ? s * 0.74 : s; c.lineTo(x - i * 1.4 + cos(a) * d, y - i * 2.2 + sin(a) * d); } c.closePath(); c.fill(); }
      return;
    }
    const [dark, mid, light] = q > 0.86 ? ['#a4632a', '#d28f38', '#f3c164'] : q > 0.6 ? ['#3f7d2e', '#63a63f', '#a2d25f'] : ['#2c6b34', '#4a9444', '#86c25c'];
    for (const [color, k, off, s] of [[dark, 1, 0, 0.55], [mid, 0.72, -0.16, 0.45], [light, 0.42, -0.36, 0.3]]) { c.fillStyle = color; for (let i = 0; i < 8; i++) { const a = i * 0.785 + q * 20, d = r * 0.6 * k; c.beginPath(); c.arc(x + r * off + cos(a) * d, y + r * off + sin(a) * d, r * s, 0, TAU); c.fill(); } }
  }
  bush(c, x, y, r) { this.shade(c, x + 3, y + 4, r * 1.3); for (const [color, k, o] of [['#3b7f37', 1, 0], ['#5ba248', 0.7, -2], ['#93cc62', 0.36, -4]]) { c.fillStyle = color; for (const [a, b] of [[-0.6, 0.1], [0.6, 0.1], [0, -0.35], [0, 0.3]]) { c.beginPath(); c.arc(x + a * r + o, y + b * r + o, r * 0.62 * k, 0, TAU); c.fill(); } } }
  stone(c, x, y, r) { this.shade(c, x + 3, y + 4, r * 1.3); for (const [color, k, o] of [['#77736a', 1, 0], ['#a5a094', 0.74, -1.6], ['#d3cec0', 0.38, -3]]) { c.fillStyle = color; c.beginPath(); for (let i = 0; i < 7; i++) { const a = (i / 7) * TAU + r, d = r * k * (0.85 + ((i * 7 + floor(r)) % 3) * 0.12); c.lineTo(x + o + cos(a) * d, y + o + sin(a) * d * 0.8); } c.closePath(); c.fill(); } }

  plaza(c) { // mührün taş meydanı
    const r = SEAL.r; c.save(); c.translate(SEAL.x, SEAL.y); this.shade(c, 5, 7, r * 1.12);
    c.fillStyle = '#6f6859'; c.beginPath(); c.arc(0, 0, r, 0, TAU); c.fill();
    for (const [a0, a1, n] of [[r - 21, r - 3, 26], [r - 42, r - 24, 20], [r - 64, r - 45, 13]]) for (let i = 0; i < n; i++) { const a = (i / n) * TAU + a0, w = TAU / n - 2.2 / a1, t = 196 + ((i * 37 + floor(a0)) % 5) * 9; c.fillStyle = `rgb(${t},${t - 9},${t - 30})`; c.beginPath(); c.arc(0, 0, a1, a, a + w); c.arc(0, 0, a0, a + w, a, true); c.closePath(); c.fill(); c.strokeStyle = 'rgba(255,255,255,.35)'; c.lineWidth = 1.2; c.beginPath(); c.arc(0, 0, a1 - 1, a, a + w); c.stroke(); }
    const g = c.createRadialGradient(-8, -9, 2, 0, 0, 27); g.addColorStop(0, '#fff0bd'); g.addColorStop(0.55, '#e2b64a'); g.addColorStop(1, '#94661c'); c.fillStyle = g; c.beginPath(); c.arc(0, 0, 25, 0, TAU); c.fill(); c.strokeStyle = '#6b4713'; c.lineWidth = 2; c.stroke();
    c.fillStyle = '#7d5417'; c.beginPath(); for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU, d = i % 2 ? 10 : 19; c.lineTo(cos(a) * d, sin(a) * d); } c.closePath(); c.fill();
    c.restore();
  }
  seal(war, now) {
    const { ctx: c } = this, held = war?.holder ?? -1; if (!war) return;
    c.save(); c.translate(SEAL.x, SEAL.y);
    if (held >= 0) { c.globalAlpha = 0.36 + sin(now / 240) * 0.08; c.fillStyle = SIDES[held].body; c.beginPath(); c.arc(0, 0, SEAL.r - 2, 0, TAU); c.fill(); c.globalAlpha = 1; }
    for (const s of [0, 1]) if (war.hold[s] > 0) for (const [color, w] of [['rgba(20,30,20,.55)', 12], [SIDES[s].body, 8]]) { c.strokeStyle = color; c.lineWidth = w; c.lineCap = 'round'; c.beginPath(); c.arc(0, 0, SEAL.r + 10 + s * 12, -PI / 2, -PI / 2 + TAU * min(1, war.hold[s] / HOLD_WIN)); c.stroke(); }
    c.restore();
  }

  stir(c, now) { // akan suyun parıltısı
    c.save(); c.lineCap = 'round';
    for (const [alpha, w, dash, speed, off] of [[0.5, 2.2, [13, 46], 26, 0], [0.32, 1.6, [7, 31], 38, 20]]) { c.globalAlpha = alpha; c.strokeStyle = '#fff'; c.lineWidth = w; c.setLineDash(dash); for (const s of this.place.streams) for (const lane of [-9, 8]) { const loop = s.length === 73; c.lineDashOffset = -now / speed + off + lane * 3; c.save(); c.translate(loop ? 0 : lane, 0); if (loop) { c.beginPath(); c.ellipse(SEAL.x, SEAL.y, 172 + lane, 214 + lane, 0, 0, TAU); } else curve(c, s); c.stroke(); c.restore(); } }
    c.restore();
  }
  bridge(b) { const { ctx: c } = this; c.save(); c.translate(b.x, b.y); c.rotate(b.a); c.fillStyle = 'rgba(10,30,40,.38)'; c.fillRect(-b.len / 2 + 6, -b.w / 2 + 9, b.len, b.w); for (let x = -b.len / 2, i = 0; x < b.len / 2; x += 9.2, i++) { c.fillStyle = ['#b9824a', '#c99257', '#a87440'][i % 3]; c.fillRect(x, -b.w / 2, 8.4, b.w); c.fillStyle = 'rgba(255,236,190,.35)'; c.fillRect(x, -b.w / 2, 1.8, b.w); } for (const y of [-b.w / 2, b.w / 2]) { c.strokeStyle = '#5b3617'; c.lineWidth = 6; c.beginPath(); c.moveTo(-b.len / 2 - 4, y); c.lineTo(b.len / 2 + 4, y); c.stroke(); c.strokeStyle = '#d9a566'; c.lineWidth = 2.4; c.beginPath(); c.moveTo(-b.len / 2 - 4, y - 1.4); c.lineTo(b.len / 2 + 4, y - 1.4); c.stroke(); for (const x of [-b.len / 2, 0, b.len / 2]) { c.fillStyle = '#7a4b22'; c.beginPath(); c.arc(x, y, 5, 0, TAU); c.fill(); c.fillStyle = '#e2b67a'; c.beginPath(); c.arc(x - 1, y - 1.4, 2.6, 0, TAU); c.fill(); } } c.restore(); }
  tent({ x, y }, side, now) { // kuşbakışı külahlı çadır
    const { ctx: c } = this, hue = SIDES[side], r = 40, n = 12;
    c.save(); c.translate(x, y); this.shade(c, 16, 20, r * 1.35);
    for (let i = 0; i < n; i++) { const a = (i / n) * TAU, b = ((i + 1) / n) * TAU, mid = (a + b) / 2, lit = 0.5 - 0.5 * cos(mid - (-2.3 + PI)); c.fillStyle = i % 2 ? hue.body : '#fbf6e8'; c.beginPath(); c.moveTo(0, -6); c.lineTo(cos(a) * r, sin(a) * r); c.lineTo(cos(b) * r, sin(b) * r); c.closePath(); c.fill(); c.fillStyle = `rgba(20,14,40,${0.42 * (1 - lit)})`; c.fill(); }
    c.strokeStyle = '#4b3a1f'; c.lineWidth = 3; c.beginPath(); c.moveTo(0, -6); c.lineTo(3, -44); c.stroke(); c.fillStyle = hue.body; c.beginPath(); c.moveTo(3, -44); c.quadraticCurveTo(17, -49 + sin(now / 230) * 4, 32, -40 + sin(now / 230) * 3); c.lineTo(3, -29); c.closePath(); c.fill(); c.strokeStyle = hue.deep; c.lineWidth = 1.6; c.stroke();
    c.restore();
  }
  foot(c, x, y, type) { c.save(); c.globalAlpha *= 0.42; c.fillStyle = '#0c2412'; c.beginPath(); c.ellipse(type === 'horse' ? 8 : 6, 8, type === 'horse' ? 20 : 13, 8, 0.5, 0, TAU); c.fill(); c.restore(); }
}
