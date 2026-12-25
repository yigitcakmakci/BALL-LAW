// Minyatür: dolgun düz renkler, mürekkep çizgisi, renkli kayalar, serviler, lacivert dere ve altın çerçeve.
import { H, SEAL, W } from './land.js';
import { HOLD_WIN } from './war.js';
import { SIDES, View } from './view.js';
import { bastion, curve, grain, outside, scatter, walk } from './scenery.js';
const { PI, cos, sin, hypot, min, max, floor, round, abs } = Math, TAU = PI * 2;
const INK = '#241c2b', GOLD = '#e6b53a', GILT = '#f8df86', LAPIS = '#1d4a9a', IVORY = '#fbf1d8', RED = '#cf3a2a';
const ROCKS = [['#e8927c', '#c8644f', '#f7beab'], ['#6cc0b4', '#3b8f86', '#a9e2d8'], ['#b99ad8', '#8a68b4', '#dcc8f0'], ['#e9b95a', '#c48d2c', '#f8dc98'], ['#8ab4dd', '#5684b6', '#bfdaf2'], ['#e89ab4', '#c26886', '#f8cddb']];

// Mevsimler ve iklimler. leaves: ağaçların yaprağı ve ışığı, cypress: servinin iki yeşili, vein: üstündeki çizgi
const GREENS = [['#4f9a4e', '#8fcb6c'], ['#3b8757', '#79bd74']];
const TINTS = {
  '': { ground: '#b4d27c', dabs: ['rgba(148,192,98,.55)', 'rgba(206,226,146,.6)'], tuft: '#7fb159', leaves: GREENS, cypress: ['#23694f', '#2f7d58'], vein: '#7fc490', lush: 1 },
  guz: { ground: '#e6cc80', dabs: ['rgba(216,172,90,.5)', 'rgba(244,226,160,.65)'], tuft: '#bb923f', leaves: [['#d9752b', '#f6b465'], ['#c2452d', '#ee9468'], ['#dca22c', '#f8da86']], cypress: ['#5d7a45', '#6c8a4e'], vein: '#b9cb86', lush: 0.35 },
  kis: { ground: '#e4edf4', dabs: ['rgba(190,210,228,.55)', 'rgba(255,255,255,.85)'], tuft: '#a3b8c9', leaves: [['#c3d6e4', '#ffffff'], ['#aecbdc', '#f4fbff']], cypress: ['#33686b', '#43807f'], vein: '#f4fbff', lush: 0, snow: true, rocks: [4, 4, 1, 2, 4, 1], hills: [4, 2] },
  kale: { ground: '#c8c98c', dabs: ['rgba(168,172,108,.5)', 'rgba(224,222,168,.6)'], tuft: '#8f9a55', leaves: GREENS, cypress: ['#3d6545', '#4b7650'], vein: '#9fc08c', lush: 0.5 },
  col: { ground: '#f2d597', dabs: ['rgba(226,178,104,.45)', 'rgba(253,236,190,.75)'], tuft: '#c4a24f', leaves: GREENS, cypress: ['#5b7a3c', '#6b8a46'], vein: '#a9c176', lush: 0, palm: true, rocks: [0, 3, 0, 3, 0, 3] },
  orman: { ground: '#86b071', dabs: ['rgba(78,134,80,.5)', 'rgba(150,196,120,.5)'], tuft: '#4f8a4c', leaves: [['#2f6e45', '#5fa364'], ['#3c7f49', '#7db968'], ['#275c40', '#4c8f5a']], cypress: ['#1c5240', '#256349'], vein: '#5ea57a', lush: 0.6 },
};

export class Miniature extends View {
  constructor(canvas) { super(canvas); this.tone = { shadow: false, gloss: false, line: 2.1, ink: INK }; Object.assign(this, { night: 'rgba(24,26,92,.66)', rim: 23, wash: ['206,176,255', '255,186,158', 0.72] }); }

  get tint() { return TINTS[this.land.tint]; }
  get bare() { return this.tint.ground; } // zemin hazır değilken düz renk

  *paintGround(c) {
    const { box, land, tint } = this, { open, toWater, streams } = this.place;
    c.fillStyle = tint.ground; c.fillRect(box.x0, box.y0, box.x1 - box.x0, box.y1 - box.y0);
    for (const p of scatter(box, 150, 3)) { c.fillStyle = tint.dabs[p.r > 0.5 ? 0 : 1]; c.beginPath(); c.ellipse(p.x, p.y, 70 + p.q * 60, 30 + p.r * 30, 0, 0, TAU); c.fill(); }
    c.lineJoin = c.lineCap = 'round';
    this.river(c); yield;
    const things = []; // arkadan öne çizilir
    for (const p of scatter(box, 34, 5)) if (outside(p.x, p.y) < 0 ? open(p.x, p.y, 8) : toWater(p.x, p.y) > 40) things.push({ y: p.y, draw: () => (p.r < 0.09 * tint.lush ? this.tulip(c, p.x, p.y, p.q) : p.r < 0.17 * tint.lush ? this.bloom(c, p.x, p.y, p.q) : p.r < 0.6 ? this.tuft(c, p.x, p.y, p.q) : 0) });
    for (const h of land.hills) this.hill(h, c, things);
    for (const e of land.cliffs) if (e.wall) things.push({ y: e.y + e.ry * 0.6, draw: () => bastion(c, e, { stone: '#d8b98a', shade: '#a9835a', light: '#f3dfb4', floor: '#c9a86f', line: INK, dome: LAPIS }) }); else this.cliff(e, c, things);
    for (const w of land.woods) for (const p of scatter({ x0: w.x - w.rx, y0: w.y - w.ry, x1: w.x + w.rx, y1: w.y + w.ry }, 33, w.x)) if (((p.x - w.x) / w.rx) ** 2 + ((p.y - w.y) / w.ry) ** 2 < 1.02) things.push({ y: p.y, draw: () => this.tree(c, p.x, p.y + 10, p.r, p.q) });
    // Savaş alanının çevresini renkli dağlar kuşatır
    for (const p of scatter(box, 62, 9)) {
      const w = 96 + p.q * 60, h = 62 + p.r * 46, base = p.y + h * 0.4, side = max(-(p.x + w / 2), p.x - w / 2 - W), up = -base, down = base - h * 1.12 - H;
      if (max(side, up, down) < 14 || toWater(p.x, base - h * 0.3) < w / 2 + 30) continue;
      if (p.r < 0.2) things.push({ y: base, draw: () => { this.tree(c, p.x - 18, base, p.q, p.r); this.tree(c, p.x + 20, base + 5, p.r * 4, p.q); } });
      else things.push({ y: base, draw: () => this.rock(c, p.x, base, w, h, ROCKS[(tint.rocks ?? [0, 1, 2, 3, 4, 5])[floor(p.q * 5.99)]], p.r, tint.snow) });
    }
    things.sort((a, b) => a.y - b.y);
    for (const [i, t] of things.entries()) { t.draw(); if (i % 24 === 0) yield; }
    for (const b of land.bridges) if (this.broad(b)) this.bridge(b, c);
    this.medal(c);
    this.frame(c);
  }

  river(c) {
    const { river: r, lakes, frozen } = this.land, STREAMS = this.place.streams, pass = (color, w, rim) => { c.strokeStyle = c.fillStyle = color; c.lineWidth = w; for (const s of STREAMS) { curve(c, s); c.stroke(); } for (const s of lakes) { c.beginPath(); c.ellipse(s.x, s.y, s.rx + rim, s.ry + rim, 0, 0, TAU); c.fill(); } };
    pass(INK, r * 2 + 13, 6.5); pass(GILT, r * 2 + 9, 4.5); pass(INK, r * 2 + 3, 1.5); pass(frozen ? '#a9d3ea' : LAPIS, r * 2, 0); pass(frozen ? '#cbe7f5' : '#2a62bd', r * 1.1, -r * 0.6);
    if (frozen) return this.cracks(c);
    c.strokeStyle = '#dcebfa'; c.lineWidth = 1.7;
    for (const s of STREAMS) for (const p of walk(s, 13)) { // gümüş suyun kıvrımları
      c.save(); c.translate(p.x, p.y); c.rotate(p.a);
      for (const lane of [-0.7, -0.24, 0.24, 0.7]) { const off = ((p.k + (lane > 0 ? 1 : 0) + (abs(lane) > 0.5 ? 1 : 0)) % 2) * 2 - 1; if ((p.k + round(lane * 4)) % 5 === 0) { c.beginPath(); c.arc(0, lane * r, 4.6, 0.4, PI * 1.9); c.arc(1, lane * r, 2, 0, PI * 1.4); c.stroke(); } else { c.beginPath(); c.arc(0, lane * r, 6.5, off > 0 ? PI * 1.12 : PI * 0.12, off > 0 ? PI * 1.88 : PI * 0.88); c.stroke(); } }
      c.restore();
    }
    for (const s of STREAMS) for (const k of s.length > 60 ? [15, 50] : [s.length - 4]) { const [x, y] = s[k], [u, v] = s[k + 1]; this.fish(c, (x + u) / 2, (y + v) / 2, Math.atan2(v - y, u - x)); }
  }
  cracks(c) { // buzun çatlakları ve kayak izleri
    c.strokeStyle = 'rgba(255,255,255,.95)'; c.lineWidth = 2;
    for (const s of this.land.lakes) for (const p of scatter({ x0: s.x - s.rx, y0: s.y - s.ry, x1: s.x + s.rx, y1: s.y + s.ry }, 66, 4)) {
      if (((p.x - s.x) / s.rx) ** 2 + ((p.y - s.y) / s.ry) ** 2 > 0.78) continue;
      const a = p.r * TAU; c.beginPath(); for (let i = 0; i < 4; i++) c.lineTo(p.x + cos(a) * i * 13 + sin(a) * (i % 2 ? 6 : -4), p.y + sin(a) * i * 9 - cos(a) * (i % 2 ? 5 : -3)); c.stroke();
      if (p.q > 0.5) { c.save(); c.strokeStyle = 'rgba(92,150,186,.7)'; c.lineWidth = 1.4; for (const k of [0, 6]) { c.beginPath(); c.arc(p.x + 14, p.y + k, 22, a, a + 1.6); c.stroke(); } c.restore(); }
    }
    for (const s of this.place.streams) for (const p of walk(s, 24)) { c.save(); c.translate(p.x, p.y); c.rotate(p.a); c.beginPath(); c.moveTo(-6, -8 + (p.k % 3) * 7); c.lineTo(5, -4 + (p.k % 3) * 6); c.stroke(); c.restore(); }
  }
  fish(c, x, y, a) { c.save(); c.translate(x, y); c.rotate(a); c.fillStyle = '#ef8a3c'; c.strokeStyle = INK; c.lineWidth = 1.4; c.beginPath(); c.moveTo(11, 0); c.quadraticCurveTo(2, -8, -8, 0); c.lineTo(-14, -5); c.lineTo(-14, 5); c.lineTo(-8, 0); c.quadraticCurveTo(2, 8, 11, 0); c.fill(); c.stroke(); c.fillStyle = INK; c.beginPath(); c.arc(6, -1.5, 1.2, 0, TAU); c.fill(); c.restore(); }

  // Balık pulu gibi kıvrımlı kaya: içine doğru koyu ve açık çizgiler
  rock(c, x, y, w, h, [fill, dark, light], seed, snow = false) {
    const n = 4 + floor(seed * 2.9), shape = (k) => { c.beginPath(); c.moveTo(x - (w / 2) * k, y); for (let i = 1; i <= n; i++) { const a = PI + (i / n) * PI, b = PI + ((i - 0.5) / n) * PI, q = 1.2 + sin(i * 9 + seed * 40) * 0.1; c.quadraticCurveTo(x + cos(b) * (w / 2) * k * q, y + sin(b) * h * k * q, x + cos(a) * (w / 2) * k, y + sin(a) * h * k); } c.closePath(); };
    shape(1); c.fillStyle = fill; c.fill();
    for (const [k, color, lw] of [[0.88, light, 3.4], [0.74, dark, 1.8], [0.58, light, 2.6], [0.42, dark, 1.6], [0.24, light, 2]]) { shape(k); c.strokeStyle = color; c.lineWidth = lw; c.stroke(); }
    if (snow) { c.save(); shape(1); c.clip(); c.fillStyle = '#fffaf0'; c.strokeStyle = INK; c.lineWidth = 1.8; c.beginPath(); c.moveTo(x - w, y - h * 2); for (let i = 0; i <= 6; i++) c.lineTo(x - w * 0.6 + i * w * 0.2, y - h * (i % 2 ? 0.6 : 0.8)); c.lineTo(x + w, y - h * 2); c.closePath(); c.fill(); c.stroke(); c.restore(); }
    shape(1); c.strokeStyle = INK; c.lineWidth = 2.3; c.stroke();
  }
  cliff(e, c, things) { // aşılmaz dağ: sık, sivri, karlı
    for (let r = 0; r < 5; r++) { const v = -0.62 + r * 0.4, half = Math.sqrt(max(0.1, 1 - v * v * 0.8)) * e.rx, n = max(2, round(half / 27)), y = e.y + v * e.ry; for (let i = 0; i < n; i++) { const q = grain(e.x + r * 7.7 + i * 3.1), x = e.x - half + ((i + 0.5) / n) * half * 2 + (q - 0.5) * 8; things.push({ y: y + q * 3, draw: () => this.rock(c, x, y + 12, (half * 2.35) / n, [56, 66, 66, 58, 50][r] + q * 18, ROCKS[(this.tint.palm ? [0, 3, 0] : [4, 2, 1])[floor(q * 2.99)]], q, r < 3 && !this.tint.palm) }); } }
  }
  hill(h, c, things) { // üstünde asker duracak: aynı kayalar, geniş ve basık
    const hue = ROCKS[(this.tint.hills ?? [0, 3])[h.x < W / 2 ? 0 : 1]];
    for (const [k, y, w, tall] of [[0, -0.42, 0.9, 0.52], [-0.45, -0.1, 0.95, 0.5], [0.45, -0.06, 0.95, 0.52], [0, 0.22, 1.05, 0.52], [-0.52, 0.5, 0.8, 0.46], [0.52, 0.54, 0.8, 0.46], [0, 0.86, 0.95, 0.48]]) things.push({ y: h.y + (y - 0.3) * h.ry, draw: () => this.rock(c, h.x + k * h.rx, h.y + y * h.ry + 8, w * h.rx, tall * h.ry * 1.3, hue, grain(h.x + k * 9 + y)) });
    for (const k of [-1, 1]) things.push({ y: h.y + h.ry + 4, draw: () => this.tuft(c, h.x + k * h.rx * 0.8, h.y + h.ry * 0.86, 0.6) });
  }

  tree(c, x, y, r, q) {
    const { tint } = this;
    if (tint.palm) return this.palm(c, x, y, q);
    c.save(); c.translate(x, y); c.strokeStyle = INK; c.lineWidth = 1.9;
    if (r < (tint.snow ? 0.66 : 0.42)) { // servi
      const h = 52 + q * 20, w = 10 + q * 3;
      c.fillStyle = '#7c4a2a'; c.fillRect(-2, -5, 4, 7); c.strokeRect(-2, -5, 4, 7);
      c.beginPath(); c.moveTo(0, -h); c.bezierCurveTo(w * 0.7, -h * 0.72, w * 1.25, -h * 0.2, 0, -4); c.bezierCurveTo(-w * 1.25, -h * 0.2, -w * 0.7, -h * 0.72, 0, -h); c.fillStyle = tint.cypress[q > 0.5 ? 0 : 1]; c.fill(); c.stroke();
      if (tint.snow) { c.fillStyle = '#fff'; c.beginPath(); c.moveTo(0, -h); c.quadraticCurveTo(w * 0.8, -h * 0.72, w * 0.8, -h * 0.56); c.quadraticCurveTo(w * 0.3, -h * 0.68, 0, -h * 0.56); c.quadraticCurveTo(-w * 0.3, -h * 0.68, -w * 0.8, -h * 0.56); c.quadraticCurveTo(-w * 0.8, -h * 0.72, 0, -h); c.fill(); c.stroke(); }
      c.strokeStyle = tint.vein; c.lineWidth = 1.3; for (let i = 0; i < 6; i++) { const v = -h * (0.18 + i * 0.12), s = w * 0.55 * sin(((i + 1.2) / 7) * PI); c.beginPath(); c.moveTo(-s, v); c.quadraticCurveTo(0, v + 7, s, v); c.stroke(); }
    } else { // çınar ya da çiçek açmış badem
      const pink = r > 0.8 && tint.lush === 1, h = 34 + q * 10, leaf = pink ? ['#f2a7bd', '#fbd3dd'] : tint.leaves[floor(r * 17) % tint.leaves.length], puffs = [[-11, -h * 0.72, 9.5], [11, -h * 0.74, 9.5], [-6, -h * 1.05, 10], [7, -h * 1.08, 10], [0, -h * 0.82, 11], [0, -h * 1.3, 9]];
      c.lineWidth = 5; c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(-3, -h * 0.3, 0, -h * 0.6); c.stroke(); c.strokeStyle = '#8a5630'; c.lineWidth = 2.4; c.stroke();
      c.fillStyle = INK; for (const [px, py, s] of puffs) { c.beginPath(); c.arc(px, py, s + 1.9, 0, TAU); c.fill(); }
      c.fillStyle = leaf[0]; for (const [px, py, s] of puffs) { c.beginPath(); c.arc(px, py, s, 0, TAU); c.fill(); }
      c.fillStyle = leaf[1]; for (const [px, py, s] of puffs) for (let i = 0; i < 5; i++) { const a = i * 1.26 + q * 9; c.beginPath(); c.arc(px + cos(a) * s * 0.55, py + sin(a) * s * 0.55, pink ? 2.3 : 1.9, 0, TAU); c.fill(); }
      if (pink || (q > 0.7 && !tint.snow)) { c.fillStyle = pink ? '#fff' : RED; for (const [px, py, s] of puffs) { c.beginPath(); c.arc(px + 2, py - 1, pink ? 1.8 : 2.4, 0, TAU); c.fill(); } }
    }
    c.restore();
  }
  palm(c, x, y, q) { // hurma
    const h = 46 + q * 16, lean = (q - 0.5) * 14, tx = x + lean, ty = y - h;
    c.save(); c.lineCap = 'round'; c.strokeStyle = INK; c.lineWidth = 7.5; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x - lean * 0.5, y - h * 0.5, tx, ty); c.stroke(); c.strokeStyle = '#a8733c'; c.lineWidth = 4.4; c.stroke();
    for (const a of [-2.9, -2.35, -1.75, -1.2, -0.65, -0.15]) { const ex = tx + cos(a) * 28, ey = ty + sin(a) * 15 + 13, mx = tx + cos(a) * 16, my = ty + sin(a) * 20 - 5; c.fillStyle = '#5f9443'; c.lineWidth = 1.7; c.strokeStyle = INK; c.beginPath(); c.moveTo(tx, ty); c.quadraticCurveTo(mx, my - 5, ex, ey); c.quadraticCurveTo(mx, my + 6, tx, ty); c.fill(); c.stroke(); }
    c.fillStyle = '#c4581f'; for (const k of [-5, 0, 5]) { c.beginPath(); c.arc(tx + k, ty + 6 + (k ? 0 : 2), 3, 0, TAU); c.fill(); c.stroke(); }
    c.restore();
  }
  tuft(c, x, y, q) { c.strokeStyle = this.tint.tuft; c.lineWidth = 2; for (const k of [-2, -1, 0, 1, 2]) { c.beginPath(); c.moveTo(x + k, y); c.quadraticCurveTo(x + k * 1.6, y - 7, x + k * 4, y - 9 - (2 - abs(k)) * 2.6 - q * 2); c.stroke(); } }
  tulip(c, x, y, q) { this.tuft(c, x, y, 0); for (const k of q > 0.5 ? [-5, 4] : [0]) { c.strokeStyle = '#4e8f45'; c.lineWidth = 1.8; c.beginPath(); c.moveTo(x, y); c.lineTo(x + k, y - 15); c.stroke(); c.fillStyle = q > 0.3 ? RED : '#fff'; c.strokeStyle = INK; c.lineWidth = 1.2; c.beginPath(); c.moveTo(x + k - 4, y - 23); c.quadraticCurveTo(x + k - 5, y - 14, x + k, y - 14); c.quadraticCurveTo(x + k + 5, y - 14, x + k + 4, y - 23); c.lineTo(x + k + 1.6, y - 19); c.lineTo(x + k, y - 24.5); c.lineTo(x + k - 1.6, y - 19); c.closePath(); c.fill(); c.stroke(); } }
  bloom(c, x, y, q) { this.tuft(c, x, y, 0); for (const [k, v] of [[-5, -13], [4, -16], [9, -9]]) { c.fillStyle = q < 0.35 ? '#3f6fd0' : q < 0.7 ? '#fff' : '#f3b13c'; for (let i = 0; i < 5; i++) { c.beginPath(); c.arc(x + k + cos(i * 1.257) * 2.5, y + v + sin(i * 1.257) * 2.5, 2, 0, TAU); c.fill(); } c.fillStyle = RED; c.beginPath(); c.arc(x + k, y + v, 1.5, 0, TAU); c.fill(); } }

  // Ortadaki mühür: tezhipli şemse
  medal(c) {
    const r = SEAL.r; c.save(); c.translate(SEAL.x, SEAL.y);
    c.strokeStyle = LAPIS; c.lineWidth = 1.8; for (let i = 0; i < 48; i++) { const a = (i / 48) * TAU, l = i % 2 ? 9 : 17; c.beginPath(); c.moveTo(cos(a) * r, sin(a) * r); c.lineTo(cos(a) * (r + l), sin(a) * (r + l)); c.stroke(); if (!(i % 2)) { c.fillStyle = i % 4 ? RED : LAPIS; c.beginPath(); c.arc(cos(a) * (r + l), sin(a) * (r + l), 2.6, 0, TAU); c.fill(); } }
    const petals = (n, d, s, fill) => { c.beginPath(); for (let i = 0; i < n; i++) { const a = (i / n) * TAU, b = ((i + 0.5) / n) * TAU, e = ((i + 1) / n) * TAU; if (!i) c.moveTo(cos(a) * d, sin(a) * d); c.quadraticCurveTo(cos(b) * s, sin(b) * s, cos(e) * d, sin(e) * d); } c.closePath(); c.fillStyle = fill; c.fill(); c.strokeStyle = INK; c.lineWidth = 2; c.stroke(); };
    petals(24, r - 3, r + 6, GOLD); petals(24, r - 9, r - 1, LAPIS);
    for (let i = 0; i < 24; i++) { const a = ((i + 0.5) / 24) * TAU; c.fillStyle = i % 2 ? GILT : '#f3a9b8'; c.beginPath(); c.arc(cos(a) * (r - 11), sin(a) * (r - 11), 2.6, 0, TAU); c.fill(); }
    c.fillStyle = IVORY; c.strokeStyle = INK; c.lineWidth = 2; c.beginPath(); c.arc(0, 0, r - 19, 0, TAU); c.fill(); c.stroke(); c.strokeStyle = GOLD; c.lineWidth = 3; c.beginPath(); c.arc(0, 0, r - 24, 0, TAU); c.stroke();
    c.strokeStyle = GOLD; c.lineWidth = 2.6; for (const t of [0, PI / 4]) { c.save(); c.rotate(t); c.strokeRect(-26, -26, 52, 52); c.restore(); }
    c.fillStyle = LAPIS; c.font = '800 13px "Barlow Condensed", sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; [...'MÜHRÜ TUTAN KAZANIR ✦ '].forEach((ch, i, all) => { c.save(); c.rotate((i / all.length) * TAU); c.fillText(ch, 0, -r + 35); c.restore(); });
    c.restore();
  }
  seal(war, now) {
    const { ctx: c } = this, held = war?.holder ?? -1; if (!war) return;
    c.save(); c.translate(SEAL.x, SEAL.y);
    if (held >= 0) { c.globalAlpha = 0.3 + sin(now / 240) * 0.07; c.fillStyle = SIDES[held].body; c.beginPath(); c.arc(0, 0, SEAL.r - 20, 0, TAU); c.fill(); c.globalAlpha = 1; }
    for (const s of [0, 1]) if (war.hold[s] > 0) for (const [color, w] of [[INK, 11], [SIDES[s].body, 7]]) { c.strokeStyle = color; c.lineWidth = w; c.beginPath(); c.arc(0, 0, SEAL.r + 24 + s * 11, -PI / 2, -PI / 2 + TAU * min(1, war.hold[s] / HOLD_WIN)); c.stroke(); }
    c.restore();
  }

  frame(c) { // tezhip çerçeve, ekranın kenarında
    const { x0, y0, x1, y1 } = this.box, k = this.px, t = 20 * k, band = (d, color, w) => { c.strokeStyle = color; c.lineWidth = w; c.lineJoin = 'miter'; c.strokeRect(x0 + d, y0 + d, x1 - x0 - d * 2, y1 - y0 - d * 2); };
    band(t / 2, LAPIS, t); band(t, INK, 5 * k); band(t, GOLD, 3 * k); band(1.5 * k, GOLD, 3 * k);
    const motif = (x, y, a, i) => { c.save(); c.translate(x, y); c.rotate(a); c.scale(k, k); c.strokeStyle = GILT; c.lineWidth = 1.5; c.beginPath(); c.moveTo(-14, 0); c.bezierCurveTo(-7, -9, 7, 9, 14, 0); c.stroke(); c.fillStyle = i % 2 ? RED : GOLD; for (let q = 0; q < 5; q++) { c.beginPath(); c.arc(cos(q * 1.257) * 3, sin(q * 1.257) * 3, 2.3, 0, TAU); c.fill(); } c.fillStyle = i % 2 ? GILT : IVORY; c.beginPath(); c.arc(0, 0, 1.7, 0, TAU); c.fill(); c.restore(); };
    const step = 28 * k, nx = round((x1 - x0) / step), ny = round((y1 - y0) / step);
    for (let i = 0; i <= nx; i++) for (const y of [y0 + t / 2, y1 - t / 2]) motif(x0 + ((x1 - x0) * i) / nx, y, 0, i);
    for (let i = 1; i < ny; i++) for (const x of [x0 + t / 2, x1 - t / 2]) motif(x, y0 + ((y1 - y0) * i) / ny, PI / 2, i);
  }

  bridge(b, c = this.ctx) { // kemerli taş köprü
    const w = b.w, l = b.len, wide = l > 150, rows = max(4, round(w / 18)), slab = wide ? 26 : 16;
    c.save(); c.translate(b.x, b.y); c.rotate(b.a); c.strokeStyle = INK; c.lineWidth = 2; c.lineJoin = 'round';
    c.fillStyle = '#c9a36a'; c.beginPath(); c.rect(-l / 2, w / 2 - 2, l, 15); c.fill(); c.stroke();
    c.fillStyle = '#17346e'; for (const k of wide ? [-0.36, -0.18, 0, 0.18, 0.36] : [-0.28, 0, 0.28]) { c.beginPath(); c.arc(k * l, w / 2 + 14, l * (wide ? 0.068 : 0.105), PI, TAU); c.closePath(); c.fill(); c.stroke(); }
    c.fillStyle = b.made === undefined ? '#f0dcae' : '#d9a066'; c.beginPath(); c.rect(-l / 2, -w / 2, l, w); c.fill(); c.stroke();
    c.strokeStyle = 'rgba(120,82,40,.6)'; c.lineWidth = 1.3; for (let j = 0; j < rows; j++) { const y = -w / 2 + (j * w) / rows; c.beginPath(); c.moveTo(-l / 2, y); c.lineTo(l / 2, y); for (let x = -l / 2 + (j % 2 ? slab / 2 : slab); x < l / 2; x += slab) { c.moveTo(x, y); c.lineTo(x, y + w / rows); } c.stroke(); }
    for (const y of [-w / 2 - 3, w / 2 - 3]) { c.fillStyle = GOLD; c.strokeStyle = INK; c.lineWidth = 1.8; c.beginPath(); c.rect(-l / 2 - 3, y, l + 6, 6); c.fill(); c.stroke(); }
    c.restore();
  }

  tent({ x, y }, side, now) { // otağ
    const { ctx: c } = this, hue = SIDES[side];
    c.save(); c.translate(x + (side ? -4 : 4), y + 16); c.scale(side ? -1.25 : 1.25, 1.25); c.strokeStyle = INK; c.lineWidth = 2; c.lineJoin = 'round';
    c.fillStyle = hue.body; c.beginPath(); c.rect(-27, -26, 54, 28); c.fill(); c.stroke();
    c.fillStyle = hue.pale; for (const k of [-21, -9, 9, 21]) c.fillRect(k - 3, -25, 6, 26);
    c.fillStyle = INK; c.beginPath(); c.moveTo(-6, 2); c.lineTo(-6, -12); c.quadraticCurveTo(0, -21, 6, -12); c.lineTo(6, 2); c.closePath(); c.fill();
    c.fillStyle = hue.deep; c.beginPath(); c.moveTo(-32, -25); c.quadraticCurveTo(-11, -36, 0, -60); c.quadraticCurveTo(11, -36, 32, -25); c.closePath(); c.fill(); c.stroke();
    c.strokeStyle = GILT; c.lineWidth = 1.6; for (const k of [-0.55, 0, 0.55]) { c.beginPath(); c.moveTo(0, -56); c.quadraticCurveTo(k * 13, -40, k * 32, -27); c.stroke(); }
    c.fillStyle = GOLD; c.strokeStyle = INK; c.lineWidth = 1.5; for (let i = 0; i < 8; i++) { c.beginPath(); c.arc(-28 + i * 8, -24, 4, 0, PI); c.fill(); c.stroke(); }
    c.beginPath(); c.arc(0, -62, 4, 0, TAU); c.fill(); c.stroke(); c.beginPath(); c.moveTo(0, -66); c.lineTo(0, -80); c.stroke();
    c.fillStyle = hue.body; c.beginPath(); c.moveTo(0, -80); c.quadraticCurveTo(11, -84 + sin(now / 260) * 3, 22, -77 + sin(now / 260) * 3); c.lineTo(0, -69); c.closePath(); c.fill(); c.stroke();
    c.restore();
  }

  // Duman, minyatürdeki kıvrımlı bulut gibi
  puff(c, p, k) {
    const r = p.r * (0.55 + k * 0.6); if (p.dusty && r < 6) return;
    c.globalAlpha = k < 0.7 ? 1 : (1 - k) / 0.3;
    this.put(c, this.sheet(`cloud${p.dusty ? 1 : p.dark ? 2 : 0}`, 64, (x) => { const [fill, line] = p.dusty ? ['#ecd9a0', '#b48a45'] : p.dark ? ['#c9b7c9', '#6d5670'] : [IVORY, '#7a86b0'], lobes = [[-13, 5, 11], [13, 5, 11], [-6, -7, 12], [8, -6, 11], [0, 5, 13]]; x.fillStyle = INK; for (const [a, b, s] of lobes) { x.beginPath(); x.arc(a, b, s + 2.4, 0, TAU); x.fill(); } x.fillStyle = fill; for (const [a, b, s] of lobes) { x.beginPath(); x.arc(a, b, s, 0, TAU); x.fill(); } x.strokeStyle = line; x.lineWidth = 2; for (const [a, b, s] of lobes.slice(0, 4)) { x.beginPath(); x.arc(a, b, s * 0.55, PI * 0.9, PI * 2.3); x.stroke(); } }), r * 2.5);
  }
  flash(c, p, k) { // altın alev
    const r = p.r * (0.6 + k * 0.5); c.globalAlpha = 1 - k * 0.7;
    for (const [q, color] of [[1, RED], [0.72, '#f08a2c'], [0.42, GILT]]) { c.fillStyle = color; c.strokeStyle = INK; c.lineWidth = 2; c.beginPath(); for (let i = 0; i < 20; i++) { const a = (i / 20) * TAU, d = r * q * (i % 2 ? 0.62 : 1); c.lineTo(cos(a) * d, sin(a) * d); } c.closePath(); c.fill(); if (q === 1) c.stroke(); }
  }
}
