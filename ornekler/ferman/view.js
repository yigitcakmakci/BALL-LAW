// Savaş alanının çizimi: komutan masasındaki arazi paftası ve üstündeki askerler.
import { FIELD, H, SEAL, TENTS, W, ZONE } from './land.js';
import { HOLD_WIN, TROOPS } from './war.js';
const { PI, cos, sin, hypot, atan2, min, max, floor, ceil, round, abs } = Math;
const TAU = PI * 2, INK = '#1c2430', FONT = '"Barlow Condensed", "Arial Narrow", sans-serif', TYPE = '"Courier Prime", monospace';
export const SIDES = [{ name: 'İktidar', body: '#7448e0', deep: '#4b2ba0', pale: '#ddd0fb' }, { name: 'Muhalefet', body: '#e2463b', deep: '#a9231a', pale: '#fbd3cf' }];
const R = 11.5; // çizilen top, çarpışma yarıçapından biraz büyüktür

// Aynı yerde hep aynı çıkan rastgelelik: ağaçlar ve eğriler her çizimde yerinde kalsın
const grain = (n) => { const x = sin(n * 127.1) * 43758.5453; return x - floor(x); };
const oval = (c, s, k, seed, wob = 0.05) => { c.beginPath(); for (let i = 0; i <= 48; i++) { const a = (i / 48) * TAU, w = 1 + sin(a * 3 + seed) * wob + sin(a * 5 + seed * 2) * wob * 0.6; c.lineTo(s.x + cos(a) * s.rx * k * w, s.y + sin(a) * s.ry * k * w); } c.closePath(); };
const trace = (c, pts) => { c.beginPath(); pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); };

export class View {
  constructor(canvas) {
    Object.assign(this, { canvas, ctx: canvas.getContext('2d'), sheets: new Map(), puffs: [], marks: [], scars: [], s: 1 });
  }

  resize(cssW) {
    const dpr = min(2, devicePixelRatio || 1), w = round(cssW * dpr), h = round((cssW * dpr * H) / W);
    if (w === this.canvas.width) return;
    Object.assign(this.canvas, { width: w, height: h });
    this.s = w / W; this.px = W / cssW; // px: ekrandaki bir pikselin dünyadaki boyu
    this.sheets.clear();
    this.ground = this.layer((c) => this.paintGround(c));
    this.stains = this.layer(() => {});
    for (const scar of this.scars) this.scar(scar);
  }
  layer(paint) { const c = Object.assign(document.createElement('canvas'), { width: this.canvas.width, height: this.canvas.height }), x = c.getContext('2d'); x.scale(this.s, this.s); paint(x); return c; }
  clear() { this.scars = []; this.puffs = []; this.marks = []; if (this.stains) { const c = this.stains.getContext('2d'); c.clearRect(0, 0, W, H); } }

  // --- zemin -------------------------------------------------------------------------

  paintGround(c) {
    c.fillStyle = '#dde6c8'; c.fillRect(0, 0, W, H);
    // Eşyükselti eğrileri: ovada seyrek, tepede sık
    c.strokeStyle = 'rgba(176,122,74,.22)'; c.lineWidth = 1.3;
    for (let k = 0; k < 9; k++) { c.beginPath(); for (let x = -10; x <= W + 10; x += 20) c.lineTo(x, k * 118 - 20 + sin(x / 170 + k * 1.7) * 26 + sin(x / 67 + k) * 7); c.stroke(); }
    for (const h of FIELD.hills) {
      [['#d6d6a4', 1.06], ['#d3c890', 0.8], ['#cdb67c', 0.52], ['#c6a56b', 0.26]].forEach(([fill, k], i) => { oval(c, h, k, h.x / 90 + i * 0.35); c.fillStyle = fill; c.fill(); c.strokeStyle = '#a86f3f'; c.lineWidth = i ? 1.6 : 2.2; c.stroke(); });
    }
    for (const w of FIELD.woods) {
      oval(c, w, 1.05, w.x / 50, 0.07); c.fillStyle = '#b3d3a0'; c.fill();
      for (let i = 0; i < 90; i++) {
        const a = grain(i + w.x) * TAU, d = Math.sqrt(grain(i * 3 + w.y)) * 0.96, x = w.x + cos(a) * w.rx * d, y = w.y + sin(a) * w.ry * d, r = 8 + grain(i * 7) * 6;
        c.fillStyle = 'rgba(28,60,40,.2)'; c.beginPath(); c.arc(x + 2.5, y + 3.5, r, 0, TAU); c.fill();
        c.fillStyle = ['#5f9d62', '#6fab6b', '#538f5a'][i % 3]; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill();
        c.fillStyle = 'rgba(255,255,255,.18)'; c.beginPath(); c.arc(x - r * 0.3, y - r * 0.3, r * 0.45, 0, TAU); c.fill();
      }
    }
    c.lineJoin = c.lineCap = 'round';
    for (const [color, width] of [['#3f86a8', FIELD.river * 2 + 5], ['#8ec7de', FIELD.river * 2], ['#a8d6e7', FIELD.river * 0.9]]) { c.strokeStyle = color; c.lineWidth = width; for (const p of FIELD.courses) { trace(c, p); c.stroke(); } }
    c.strokeStyle = 'rgba(255,255,255,.65)'; c.lineWidth = 2; c.setLineDash([16, 30]);
    for (const p of FIELD.courses) { trace(c, p); c.stroke(); }
    c.setLineDash([]);
    // Pafta karelajı
    c.strokeStyle = 'rgba(28,36,48,.13)'; c.lineWidth = 1;
    for (let x = 200; x < W; x += 200) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, H); c.stroke(); }
    for (let y = 180; y < H; y += 180) { c.beginPath(); c.moveTo(0, y); c.lineTo(W, y); c.stroke(); }
    c.fillStyle = 'rgba(28,36,48,.42)'; c.font = `700 17px ${TYPE}`; c.textBaseline = 'top';
    for (let i = 0; i < 8; i++) for (let j = 0; j < 5; j++) c.fillText('ABCDEFGH'[i] + (j + 1), i * 200 + 6, j * 180 + 6);
  }

  scar(q) { // savaşın izi: düşenler ve gülle çukurları
    const c = this.stains.getContext('2d');
    c.save(); c.translate(q.x, q.y);
    if (q.pit) { c.fillStyle = 'rgba(74,52,32,.4)'; c.beginPath(); c.ellipse(0, 0, 17, 13, 0, 0, TAU); c.fill(); c.fillStyle = 'rgba(40,28,18,.45)'; c.beginPath(); c.ellipse(1, 2, 9, 7, 0, 0, TAU); c.fill(); } else {
      c.rotate(q.turn); c.globalAlpha = 0.5; c.fillStyle = SIDES[q.side].body; c.beginPath(); c.ellipse(0, 0, 11, 7.5, 0, 0, TAU); c.fill();
      c.globalAlpha = 0.75; c.strokeStyle = INK; c.lineWidth = 1.5; for (const e of [-4, 4]) { c.beginPath(); c.moveTo(e - 2, -2); c.lineTo(e + 2, 2); c.moveTo(e + 2, -2); c.lineTo(e - 2, 2); c.stroke(); }
    }
    c.restore();
  }

  // --- askerler ----------------------------------------------------------------------

  sheet(key, size, paint) {
    let q = this.sheets.get(key);
    if (!q) { q = document.createElement('canvas'); q.width = q.height = ceil(size * this.s); const c = q.getContext('2d'); c.scale(q.width / size, q.height / size); c.translate(size / 2, size / 2); paint(c); this.sheets.set(key, q); }
    return q;
  }
  put(c, q, size) { c.drawImage(q, -size / 2, -size / 2, size, size); }

  body(type, side, dir) { // gövde, gözler ve başlık; dir: baktığı yön (sekizde bir)
    return this.sheet(`b${type}${side}${dir}`, 44, (c) => {
      const a = (dir / 8) * TAU, fx = cos(a), fy = sin(a), hue = SIDES[side];
      c.fillStyle = 'rgba(20,34,24,.28)'; c.beginPath(); c.ellipse(1, 4, R, R * 0.9, 0, 0, TAU); c.fill();
      c.fillStyle = type === 'spy' ? '#39414e' : hue.body; c.beginPath(); c.arc(0, 0, R, 0, TAU); c.fill();
      c.strokeStyle = hue.deep; c.lineWidth = 1.6; c.stroke();
      for (const e of [-1, 1]) {
        const x = e * R * 0.37 + fx * R * 0.24, y = R * 0.06 + fy * R * 0.22;
        c.fillStyle = '#fff'; c.beginPath(); c.arc(x, y, R * 0.31, 0, TAU); c.fill();
        c.fillStyle = INK; c.beginPath(); c.arc(x + fx * R * 0.13, y + fy * R * 0.13, R * 0.16, 0, TAU); c.fill();
      }
      const cap = (fill, draw) => { c.fillStyle = fill; c.strokeStyle = 'rgba(20,24,32,.55)'; c.lineWidth = 1.2; c.beginPath(); draw(); c.fill(); c.stroke(); };
      if (type === 'spear') cap('#c9d1d8', () => { c.arc(0, -R * 0.42, R * 0.74, PI, TAU); c.lineTo(R * 0.95, -R * 0.36); c.lineTo(-R * 0.95, -R * 0.36); c.closePath(); });
      if (type === 'shield') { cap('#8d99a5', () => { c.arc(0, -R * 0.36, R * 0.84, PI, TAU); c.closePath(); }); cap(hue.pale, () => c.rect(-1.6, -R * 1.5, 3.2, R * 0.9)); }
      if (type === 'archer') { cap('#4f7d46', () => { c.moveTo(-R, -R * 0.36); c.lineTo(R * 1.25, -R * 0.5); c.lineTo(-R * 0.1, -R * 1.5); c.closePath(); }); cap('#f8dc6b', () => c.ellipse(-R * 0.55, -R * 1.15, 2, 6.5, -0.7, 0, TAU)); }
      if (type === 'horse') cap('#f3f6f5', () => { c.arc(0, -R * 0.4, R * 0.7, PI, TAU); c.closePath(); });
      if (type === 'horse') cap(hue.deep, () => c.ellipse(-R * 0.25, -R * 1.35, 7, 3, -0.4, 0, TAU));
      if (type === 'cannon') cap('#2f3b4a', () => { c.rect(-R * 0.72, -R * 1.25, R * 1.44, R * 0.85); });
      if (type === 'spy') { cap('#1a2029', () => c.ellipse(0, -R * 0.42, R * 1.2, R * 0.28, 0, 0, TAU)); cap('#1a2029', () => c.rect(-R * 0.6, -R * 1.2, R * 1.2, R * 0.75)); }
      if (type === 'builder') { cap('#ffc53d', () => { c.arc(0, -R * 0.36, R * 0.82, PI, TAU); c.closePath(); }); cap('#ffc53d', () => c.rect(-R * 1.05, -R * 0.45, R * 2.1, 3)); }
    });
  }

  gear(type, side) { // elde tutulan; sağa bakacak şekilde
    return this.sheet(`g${type}${side}`, 76, (c) => {
      c.lineCap = 'round';
      const rod = (x0, y0, x1, y1, w, color) => { c.strokeStyle = color; c.lineWidth = w; c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.stroke(); };
      if (type === 'spear') { rod(-14, 9, 29, 9, 2.6, '#7a5230'); c.fillStyle = '#eef2f5'; c.strokeStyle = INK; c.lineWidth = 1; c.beginPath(); c.moveTo(36, 9); c.lineTo(27, 5); c.lineTo(27, 13); c.closePath(); c.fill(); c.stroke(); }
      if (type === 'shield') { c.fillStyle = SIDES[side].pale; c.strokeStyle = SIDES[side].deep; c.lineWidth = 2; c.beginPath(); c.roundRect(9, -12, 6, 24, 3); c.fill(); c.stroke(); c.fillStyle = SIDES[side].deep; c.beginPath(); c.arc(12, 0, 2.6, 0, TAU); c.fill(); }
      if (type === 'archer') { c.strokeStyle = '#7a5230'; c.lineWidth = 2.6; c.beginPath(); c.arc(4, 0, 14, -1.1, 1.1); c.stroke(); rod(10.4, -12.4, 10.4, 12.4, 1, '#f3f6f5'); }
      if (type === 'horse') rod(-8, 10, 27, 10, 3, '#c9d1d8');
      if (type === 'spy') { rod(9, 7, 17, 7, 2.4, '#dfe6ea'); }
      if (type === 'builder') { rod(4, 10, 20, 10, 3, '#7a5230'); c.fillStyle = '#8d99a5'; c.fillRect(17, 4, 7, 12); }
    });
  }
  mount() { // atın gövdesi, kuşbakışı
    return this.sheet('mount', 76, (c) => {
      c.fillStyle = 'rgba(20,34,24,.25)'; c.beginPath(); c.ellipse(1, 4, 24, 10, 0, 0, TAU); c.fill();
      c.strokeStyle = '#43290f'; c.lineWidth = 1.4; c.fillStyle = '#8a5a33';
      c.beginPath(); c.ellipse(0, 0, 21, 9.5, 0, 0, TAU); c.fill(); c.stroke();
      c.beginPath(); c.ellipse(23, 0, 9, 5.2, 0, 0, TAU); c.fill(); c.stroke();
      c.strokeStyle = '#43290f'; c.lineWidth = 4; c.lineCap = 'round'; c.beginPath(); c.moveTo(8, 0); c.lineTo(19, 0); c.moveTo(-21, 0); c.lineTo(-29, 3); c.stroke();
    });
  }
  barrel(side) {
    return this.sheet(`barrel${side}`, 76, (c) => {
      c.fillStyle = 'rgba(20,34,24,.25)'; c.fillRect(-10, -12, 40, 28);
      c.fillStyle = '#6e4a2a'; c.strokeStyle = '#33200e'; c.lineWidth = 1.5;
      for (const y of [-13, 9]) { c.beginPath(); c.roundRect(-3, y, 22, 5, 2); c.fill(); c.stroke(); }
      c.fillRect(-14, -3, 20, 6);
      c.fillStyle = '#2f3b4a'; c.strokeStyle = '#10161e'; c.beginPath(); c.roundRect(0, -6.5, 34, 13, 3); c.fill(); c.stroke();
      c.fillStyle = SIDES[side].body; c.fillRect(24, -6.5, 4, 13);
    });
  }

  man(m, x, y, type, side, alpha) {
    const { ctx: c } = this, dir = (round((m.a / TAU) * 8) + 8) % 8, thrust = m.swing < 0.22 ? sin((m.swing / 0.22) * PI) * 8 : 0;
    c.save(); c.translate(x, y); if (alpha < 1) c.globalAlpha = alpha;
    const under = type === 'horse' || type === 'cannon', turned = (q, push = 0) => { c.save(); c.rotate(m.a); c.translate(push, 0); this.put(c, q, 76); c.restore(); };
    if (type === 'horse') turned(this.mount());
    if (type === 'cannon') turned(this.barrel(side), m.swing < 0.25 ? -9 * (1 - m.swing / 0.25) : 0);
    if (!under && sin(m.a) < 0) turned(this.gear(type, side), thrust); // yukarı bakarken silah gövdenin arkasında kalır
    const hop = min(1, hypot(m.vx, m.vy) / 40) * abs(sin(performance.now() / 85 + m.id)) * 2.4;
    if (type === 'cannon') c.translate(-cos(m.a) * 15, -sin(m.a) * 15);
    c.translate(0, type === 'horse' ? -6 - hop : -hop);
    this.put(c, this.body(type, side, dir), 44);
    if (m.hurt < 0.1) { c.globalAlpha = 0.6 * alpha; c.fillStyle = '#fff'; c.beginPath(); c.arc(0, 0, R, 0, TAU); c.fill(); c.globalAlpha = alpha; }
    if (type === 'horse') turned(this.gear(type, side), thrust);
    if (!under && sin(m.a) >= 0) turned(this.gear(type, side), thrust);
    c.restore();
  }

  // --- işaretler ----------------------------------------------------------------------

  // Yağlı kalemle çizilmiş yürüyüş oku
  arrow(from, path, color, { alpha = 0.8, width = 7, dash = null, note = '' } = {}) {
    if (!path.length) return;
    const { ctx: c } = this, pts = [[from.x, from.y], ...path], [x, y] = pts.at(-1);
    let k = pts.length - 2;
    while (k > 0 && hypot(x - pts[k][0], y - pts[k][1]) < 12) k--;
    const a = atan2(y - pts[k][1], x - pts[k][0]), w = width * max(1, this.px * 0.75);
    c.save(); c.globalAlpha = alpha; c.strokeStyle = c.fillStyle = color; c.lineWidth = w; c.lineCap = c.lineJoin = 'round';
    if (dash) c.setLineDash(dash);
    c.beginPath(); c.moveTo(...pts[0]);
    for (let i = 1; i < pts.length - 1; i++) c.quadraticCurveTo(...pts[i], (pts[i][0] + pts[i + 1][0]) / 2, (pts[i][1] + pts[i + 1][1]) / 2);
    c.lineTo(x - cos(a) * w, y - sin(a) * w); c.stroke(); c.setLineDash([]);
    c.translate(x, y); c.rotate(a); c.beginPath(); c.moveTo(w * 1.7, 0); c.lineTo(-w * 1.7, -w * 1.9); c.lineTo(-w * 1.1, 0); c.lineTo(-w * 1.7, w * 1.9); c.closePath(); c.fill();
    c.restore();
    if (note) { // aynı yere varan yolların saatleri alt alta dizilsin
      const k = max(0.8, this.px), nx = x + cos(a) * 30; let ny = y + sin(a) * 30 + 4;
      while (this.notes.some(([p, q]) => abs(p - nx) < 44 * k && abs(q - ny) < 17 * k)) ny += 17 * k;
      this.notes.push([nx, ny]);
      this.text(note, nx, ny, 17, color, { weight: 800, halo: 'rgba(235,241,222,.92)' });
    }
  }

  // size: ekrandaki boyu; dünya küçülse de okunur kalır
  text(str, x, y, size, fill, { align = 'center', font = FONT, weight = 700, halo = null } = {}) {
    const { ctx: c } = this, h = size * max(0.8, this.px);
    c.font = `${weight} ${round(h * 2) / 2}px ${font}`; c.textAlign = align; c.textBaseline = 'middle';
    if (halo) { c.strokeStyle = halo; c.lineWidth = h * 0.28; c.lineJoin = 'round'; c.strokeText(str, x, y); }
    c.fillStyle = fill; c.fillText(str, x, y);
  }

  tent({ x, y }, side, now) {
    const { ctx: c } = this, d = side ? -1 : 1, hue = SIDES[side];
    c.save(); c.translate(x, y); c.scale(d * 1.15, 1.15);
    c.fillStyle = 'rgba(20,34,24,.25)'; c.beginPath(); c.ellipse(2, 20, 34, 9, 0, 0, TAU); c.fill();
    c.fillStyle = '#f3f6f5'; c.strokeStyle = INK; c.lineWidth = 1.8; c.beginPath(); c.moveTo(0, -26); c.lineTo(32, 20); c.lineTo(-32, 20); c.closePath(); c.fill(); c.stroke();
    c.fillStyle = hue.body; for (const k of [-1, 1]) { c.beginPath(); c.moveTo(0, -26); c.lineTo(k * 21, 20); c.lineTo(k * 11, 20); c.closePath(); c.fill(); }
    c.fillStyle = '#39414e'; c.beginPath(); c.moveTo(0, -6); c.lineTo(8, 20); c.lineTo(-8, 20); c.closePath(); c.fill();
    c.strokeStyle = INK; c.beginPath(); c.moveTo(0, -26); c.lineTo(0, -46); c.stroke();
    c.fillStyle = hue.deep; c.beginPath(); c.moveTo(0, -46); c.lineTo(20, -40 + sin(now / 260) * 2.5); c.lineTo(0, -33); c.closePath(); c.fill();
    c.restore();
  }

  seal(war, now) { // haritanın ortasındaki mühür: tutanın rengine boyanır, süre halkada dolar
    const { ctx: c } = this, held = war?.holder ?? -1, hue = held < 0 ? '#5b6672' : SIDES[held].deep;
    c.save(); c.translate(SEAL.x, SEAL.y);
    c.globalAlpha = held < 0 ? 0.1 : 0.2 + sin(now / 240) * 0.05; c.fillStyle = hue; c.beginPath(); c.arc(0, 0, SEAL.r, 0, TAU); c.fill();
    c.globalAlpha = 0.75; c.strokeStyle = hue; c.lineWidth = 4; c.beginPath(); c.arc(0, 0, SEAL.r, 0, TAU); c.stroke();
    c.lineWidth = 1.5; c.beginPath(); c.arc(0, 0, SEAL.r - 26, 0, TAU); c.stroke();
    c.fillStyle = hue; c.font = `800 17px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle';
    [...'MÜHRÜ TUTAN KAZANIR ★ '].forEach((ch, i, all) => { c.save(); c.rotate((i / all.length) * TAU); c.fillText(ch, 0, -SEAL.r + 14); c.restore(); });
    c.globalAlpha = 1;
    if (war) for (const s of [0, 1]) if (war.hold[s] > 0) { c.strokeStyle = SIDES[s].body; c.lineWidth = 8; c.beginPath(); c.arc(0, 0, SEAL.r + 9 + s * 10, -PI / 2, -PI / 2 + TAU * min(1, war.hold[s] / HOLD_WIN)); c.stroke(); }
    c.restore();
  }

  badge(u, x, y, chosen) { // bölüğün sayısı ve morali
    const { ctx: c } = this, k = max(0.85, this.px), T = TROOPS[u.type], w = 34 * k, h = 17 * k, top = y - 38 - h, hue = SIDES[u.side], routed = u.mode === 'rout';
    c.fillStyle = routed ? '#f3f6f5' : hue.deep; c.strokeStyle = chosen ? '#ffd84d' : 'rgba(243,246,245,.85)'; c.lineWidth = chosen ? 3.5 * k : 1.5 * k;
    c.beginPath(); c.roundRect(x - w / 2, top, w, h + 6 * k, 4 * k); c.stroke(); c.fill();
    this.text(routed ? 'kaçıyor' : `${u.live}`, x, top + h * 0.55, routed ? 11 : 15, routed ? hue.deep : '#fff', { weight: 800 });
    c.fillStyle = 'rgba(255,255,255,.28)'; c.fillRect(x - w / 2 + 4 * k, top + h, w - 8 * k, 3 * k);
    c.fillStyle = u.morale > 60 ? '#7fe08f' : u.morale > 38 ? '#ffd84d' : '#ff8a6b'; c.fillRect(x - w / 2 + 4 * k, top + h, (w - 8 * k) * max(0, min(1, u.morale / 100)), 3 * k);
    if (chosen) this.text(T.name, x, top - 11 * k, 16, INK, { weight: 800, halo: 'rgba(235,241,222,.92)' });
  }

  // --- olaylar --------------------------------------------------------------------------

  note(e) {
    if (e.type === 'death') { const q = { x: e.x, y: e.y, side: e.side, turn: grain(e.x + e.y) * 2 - 1 }; this.scars.push(q); this.scar(q); this.puffs.push({ x: e.x, y: e.y, t: 0, life: 0.45, r: 15, color: 'rgba(243,246,245,.75)' }); }
    if (e.type === 'blast') { const q = { x: e.x, y: e.y, pit: true }; this.scars.push(q); this.scar(q); for (let i = 0; i < 9; i++) this.puffs.push({ x: e.x, y: e.y, vx: cos(i * 0.7) * (40 + grain(i + e.x) * 70), vy: sin(i * 0.7) * (40 + grain(i + e.y) * 70) - 30, t: 0, life: 0.7, r: 12, color: i % 2 ? 'rgba(110,84,58,.8)' : 'rgba(90,96,100,.6)' }); this.marks.push({ x: e.x, y: e.y, t: 0, life: 0.35, r: 46, color: '#ffb347' }); }
    if (e.type === 'boom') for (let i = 0; i < 4; i++) this.puffs.push({ x: e.x, y: e.y, vx: (grain(i + e.x) - 0.5) * 50, vy: -20 - i * 8, t: 0, life: 0.8, r: 11, color: 'rgba(225,230,230,.7)' });
    if (e.type === 'charge') this.marks.push({ x: e.x, y: e.y, t: 0, life: 0.28, r: 24, color: '#fff' });
    if (e.type === 'brace') this.marks.push({ x: e.x, y: e.y, t: 0, life: 0.3, r: 20, color: '#ffd84d' });
    if (e.type === 'courierDown') this.marks.push({ x: e.x, y: e.y, t: 0, life: 1.4, r: 60, color: SIDES[e.side].body });
  }

  // scene: { war, plan, drawing, chosen, ghost, now, dt, mix, reveal }
  draw({ war, planning, drawing, chosen, ghost, now, dt, mix = 1, reveal = false, ranges = [], eta }) {
    const { ctx: c } = this;
    this.notes = [];
    c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(this.ground, 0, 0); c.drawImage(this.stains, 0, 0);
    c.setTransform(this.s, 0, 0, this.s, 0, 0);
    for (const b of war.bridges) this.bridge(b);
    this.seal(planning ? null : war, now);
    for (const w of war.walls) this.fence(w);
    TENTS.forEach((p, s) => this.tent(p, s, now));
    if (planning) this.zones();

    const at = (m) => [m.px === undefined ? m.x : m.px + (m.x - m.px) * mix, m.py === undefined ? m.y : m.py + (m.y - m.py) * mix], shown = (u) => u.live && u.mode !== 'gone' && (!u.side || !u.hidden || reveal);
    for (const r of ranges) { c.save(); c.strokeStyle = SIDES[0].deep; c.globalAlpha = 0.5; c.lineWidth = 2 * max(1, this.px); c.setLineDash([12, 9]); c.beginPath(); c.arc(r.x, r.y, r.r, 0, TAU); c.stroke(); c.restore(); }
    for (const u of war.units) if (shown(u) && u.path.length && (planning || (u.side === 0 && u.mode !== 'rout'))) this.arrow(planning ? u : { x: u.cx, y: u.cy }, u.path, SIDES[u.side].deep, { alpha: planning || chosen === u.id ? 0.78 : 0.3, width: planning ? 7 : 5, note: planning && eta ? eta(u) : '' });
    if (chosen != null && war.units[chosen] && shown(war.units[chosen])) { const u = war.units[chosen]; c.strokeStyle = '#ffd84d'; c.lineWidth = 4; c.beginPath(); c.ellipse(u.cx, u.cy + 4, 58, 46, 0, 0, TAU); c.stroke(); }

    const men = war.men.filter((m) => m.hp > 0 && shown(m.u)).sort((a, b) => a.y - b.y);
    for (const m of men) { const [x, y] = at(m); this.man(m, x, y, m.u.type, m.side, m.u.hidden && !m.side ? 0.5 : 1); }
    for (const r of war.couriers) this.courier(r, war, now, mix);
    for (const s of war.shots) this.shot(s);
    this.fade(dt);
    if (!planning) { // iç içe giren bölüklerin sayıları yana kayar
      const k = max(0.85, this.px), tags = war.units.filter(shown).map((u) => ({ u, x: u.cx, y: u.cy }));
      for (let n = 0; n < 3; n++) for (const a of tags) for (const b of tags) { const over = 38 * k - abs(a.x - b.x); if (a.u.id < b.u.id && over > 0 && abs(a.y - b.y) < 24 * k) { const s = (a.x - b.x || a.u.id - b.u.id) < 0 ? -1 : 1; a.x += (s * over) / 2; b.x -= (s * over) / 2; } }
      for (const q of tags) this.badge(q.u, q.x, q.y, chosen === q.u.id);
    }
    if (planning && chosen != null && war.units[chosen]) this.text(TROOPS[war.units[chosen].type].name, war.units[chosen].x, war.units[chosen].y - 48, 17, INK, { weight: 800, halo: 'rgba(235,241,222,.92)' });
    if (drawing) this.arrow(drawing.from, drawing.points, '#e8a400', { alpha: 0.95, width: 8 });
    if (ghost) { c.globalAlpha = ghost.ok ? 0.75 : 0.35; for (const m of ghost.men) this.man(m, m.x, m.y, ghost.type, 0, ghost.ok ? 0.75 : 0.35); c.globalAlpha = 1; }
  }

  zones() {
    const { ctx: c } = this;
    c.save(); c.globalAlpha = 0.34; c.fillStyle = '#a585f5'; c.fillRect(0, 0, ZONE, H);
    c.globalAlpha = 0.7; c.strokeStyle = SIDES[0].deep; c.lineWidth = 3; c.setLineDash([18, 12]); c.beginPath(); c.moveTo(ZONE, 0); c.lineTo(ZONE, H); c.stroke();
    c.setLineDash([]); c.globalAlpha = 0.16; c.strokeStyle = SIDES[1].deep; c.lineWidth = 7; c.beginPath(); c.rect(W - ZONE, 0, ZONE, H); c.clip();
    for (let k = -H; k < ZONE; k += 34) { c.beginPath(); c.moveTo(W - ZONE + k, H); c.lineTo(W - ZONE + k + H, 0); c.stroke(); }
    c.restore();
    this.text('Düşman burada kuruluyor', W - ZONE / 2, H / 2 - 90, min(20, 37 / this.px), SIDES[1].deep, { weight: 800, halo: 'rgba(235,241,222,.92)' });
  }

  bridge(b) {
    const { ctx: c } = this;
    c.save(); c.translate(b.x, b.y); c.rotate(b.a);
    c.fillStyle = 'rgba(20,34,24,.3)'; c.fillRect(-b.len / 2, -b.w / 2 + 5, b.len, b.w);
    c.fillStyle = b.made === undefined ? '#b98a58' : '#d7a76a'; c.fillRect(-b.len / 2, -b.w / 2, b.len, b.w);
    c.strokeStyle = 'rgba(74,45,18,.5)'; c.lineWidth = 1.4; for (let x = -b.len / 2 + 9; x < b.len / 2; x += 9) { c.beginPath(); c.moveTo(x, -b.w / 2); c.lineTo(x, b.w / 2); c.stroke(); }
    c.strokeStyle = '#5a3a1a'; c.lineWidth = 4; for (const y of [-b.w / 2, b.w / 2]) { c.beginPath(); c.moveTo(-b.len / 2, y); c.lineTo(b.len / 2, y); c.stroke(); }
    c.restore();
  }
  fence(w) {
    const { ctx: c } = this;
    c.save(); c.translate(w.x, w.y); c.rotate(w.a);
    for (let y = -w.len / 2; y <= w.len / 2; y += 15) { c.strokeStyle = '#4a2d12'; c.lineWidth = 5; c.lineCap = 'round'; c.beginPath(); c.moveTo(-8, y - 6); c.lineTo(9, y + 6); c.moveTo(-8, y + 6); c.lineTo(9, y - 6); c.stroke(); c.strokeStyle = '#b98a58'; c.lineWidth = 2.4; c.stroke(); }
    c.restore();
  }

  courier(r, war, now, mix) {
    const { ctx: c } = this, u = war.units[r.id], x = r.px === undefined ? r.x : r.px + (r.x - r.px) * mix, y = r.py === undefined ? r.y : r.py + (r.y - r.py) * mix, hue = SIDES[r.side];
    if (!r.side) { c.save(); c.globalAlpha = 0.6; c.strokeStyle = '#e8a400'; c.lineWidth = 3; c.setLineDash([4, 10]); c.lineDashOffset = -now / 25; c.beginPath(); c.moveTo(x, y); c.lineTo(u.cx, u.cy); c.stroke(); c.restore(); this.arrow({ x: u.cx, y: u.cy }, r.path, '#e8a400', { alpha: 0.55, width: 5, dash: [14, 12] }); }
    c.save(); c.strokeStyle = r.side ? hue.body : '#ffd84d'; c.lineWidth = 3; c.globalAlpha = 0.6 + sin(now / 110) * 0.3; c.beginPath(); c.arc(x, y - 3, 27, 0, TAU); c.stroke(); c.restore();
    this.man({ a: atan2(r.vy, r.vx), vx: r.vx, vy: r.vy, swing: 9, hurt: 9, id: r.id }, x, y, 'horse', r.side, 1);
    c.save(); c.translate(x, y - 31); c.fillStyle = '#fff7dc'; c.strokeStyle = INK; c.lineWidth = 1.4; c.beginPath(); c.roundRect(-9, -6, 18, 12, 2); c.fill(); c.stroke(); c.fillStyle = hue.body; c.beginPath(); c.arc(4, 2, 3, 0, TAU); c.fill(); c.restore();
  }

  shot(s) {
    const { ctx: c } = this, k = s.t / s.time, x = s.x0 + (s.x - s.x0) * k, y = s.y0 + (s.y - s.y0) * k, lift = sin(k * PI) * min(90, hypot(s.x - s.x0, s.y - s.y0) * 0.22);
    if (s.blast) { c.fillStyle = 'rgba(20,34,24,.3)'; c.beginPath(); c.ellipse(x, y, 7, 4, 0, 0, TAU); c.fill(); c.fillStyle = '#1a2029'; c.beginPath(); c.arc(x, y - lift, 6.5, 0, TAU); c.fill(); return; }
    const rise = cos(k * PI) * PI * 0.22 * min(90, 200) / 100, a = atan2(s.y - s.y0 - rise * 60, s.x - s.x0);
    c.strokeStyle = '#33200e'; c.lineWidth = 2; c.beginPath(); c.moveTo(x - cos(a) * 9, y - lift - sin(a) * 9); c.lineTo(x + cos(a) * 9, y - lift + sin(a) * 9); c.stroke();
    c.strokeStyle = SIDES[s.side].body; c.lineWidth = 3; c.beginPath(); c.moveTo(x - cos(a) * 10, y - lift - sin(a) * 10); c.lineTo(x - cos(a) * 6, y - lift - sin(a) * 6); c.stroke();
  }

  fade(dt) {
    const { ctx: c } = this;
    for (const p of this.puffs) { p.t += dt; const k = p.t / p.life; if (k >= 1) continue; p.x += (p.vx ?? 0) * dt; p.y += (p.vy ?? 0) * dt; c.globalAlpha = 1 - k; c.fillStyle = p.color; c.beginPath(); c.arc(p.x, p.y, p.r * (0.6 + k * 0.8), 0, TAU); c.fill(); }
    for (const p of this.marks) { p.t += dt; const k = p.t / p.life; if (k >= 1) continue; c.globalAlpha = 1 - k; c.strokeStyle = p.color; c.lineWidth = 5 * (1 - k) + 1; c.beginPath(); c.arc(p.x, p.y, p.r * (0.35 + k * 0.65), 0, TAU); c.stroke(); }
    c.globalAlpha = 1;
    this.puffs = this.puffs.filter((p) => p.t < p.life); this.marks = this.marks.filter((p) => p.t < p.life);
  }

  // Kartlardaki asker resmi
  portrait(canvas, type) {
    const keep = [this.ctx, this.s, this.sheets], dpr = min(2, devicePixelRatio || 1);
    canvas.width = 76 * dpr; canvas.height = 60 * dpr;
    this.ctx = canvas.getContext('2d'); this.s = 1.35 * dpr; this.sheets = new Map();
    this.ctx.setTransform(this.s, 0, 0, this.s, (type === 'cannon' ? 33 : 31) * dpr, 36 * dpr);
    this.man({ a: 0.15, vx: 0, vy: 0, swing: 9, hurt: 9, id: 0 }, 0, 0, type, 0, 1);
    [this.ctx, this.s, this.sheets] = keep;
  }
}
