// Savaş alanının çizimi: askerler, işaretler, efektler. Zemini, mührü ve köprüleri görünümler (look-*.js) çizer.
import { ADA, H, TENTS, W, ZONE, detour } from './land.js';
import { TROOPS } from './war.js';
import { grain, place } from './scenery.js';
const { PI, cos, sin, hypot, atan2, min, max, floor, ceil, round, abs } = Math;
const TAU = PI * 2, INK = '#1c2430', FONT = '"Barlow Condensed", "Arial Narrow", sans-serif';
const HUES = [{ name: 'İktidar', body: '#7448e0', deep: '#4b2ba0', pale: '#ddd0fb' }, { name: 'Muhalefet', body: '#e2463b', deep: '#a9231a', pale: '#fbd3cf' }];
export const SIDES = [...HUES]; // solda hep biz varız
export function sitAt(team) { SIDES[0] = HUES[team]; SIDES[1] = HUES[1 - team]; } // hangi takımın gözünden
const calm = matchMedia('(prefers-reduced-motion: reduce)');
export const R = 11.5; // çizilen top, çarpışma yarıçapından biraz büyüktür

export class View {
  constructor(canvas) {
    Object.assign(this, { canvas, ctx: canvas.getContext('2d'), sheets: new Map(), puffs: [], marks: [], cries: [], scars: [], air: new Set(), jolt: 0, dim: 0, s: 1, ox: 0, oy: 0, land: ADA, night: 'rgba(5,4,18,.68)', wash: ['132,84,240', '214,52,40', 0.36], rim: 0 }); // rim: çerçevenin kalınlığı (ekran pikseli)
    this.tone = { shadow: true, gloss: false, line: 1.6, ink: null }; // topların boyanışı
  }

  get place() { return place(this.land); }

  // Zemini parça parça hazırlar, her adımı kısadır. Bitene kadar eski zemin ve eski ölçüler geçerlidir.
  // Savaş alanı pad boşluklarının arasına sığar, zemin yine bütün tuvali kaplar
  *stage(cssW, cssH = (cssW * H) / W, pad = { l: 0, r: 0, t: 0, b: 0 }) {
    const dpr = min(2, devicePixelRatio || 1), w = round(cssW * dpr), h = round(cssH * dpr), size = `${w}x${h}/${pad.l},${pad.r},${pad.t},${pad.b}`;
    if (size === this.size) return;
    const [iw, ih] = [cssW - pad.l - pad.r, cssH - pad.t - pad.b], k = min(iw / W, ih / H);
    const next = Object.assign(Object.create(this), { size, w, h, sheets: new Map(), s: k * dpr, px: 1 / k, ox: (pad.l + (iw - W * k) / 2) * dpr, oy: (pad.t + (ih - H * k) / 2) * dpr }); // px: ekrandaki bir pikselin dünyadaki boyu
    next.box = { x0: -next.ox / next.s, y0: -next.oy / next.s, x1: (w - next.ox) / next.s, y1: (h - next.oy) / next.s }; // görünen dünya
    next.ground = next.layer();
    yield* next.paintGround(next.ground.getContext('2d'));
    Object.assign(this, next);
    this.restain();
  }
  show() { const { canvas, w, h } = this; if (canvas.width !== w || canvas.height !== h) Object.assign(canvas, { width: w, height: h }); }
  resize(...a) { for (const _ of this.stage(...a)); this.show(); } // hepsini bir seferde
  layer() { const c = Object.assign(document.createElement('canvas'), { width: this.w, height: this.h }); c.getContext('2d').setTransform(this.s, 0, 0, this.s, this.ox, this.oy); return c; }
  restain() { this.stains = this.layer(); for (const scar of this.scars) this.scar(scar); }
  clear() { this.scars.length = this.puffs.length = this.marks.length = this.cries.length = 0; this.jolt = 0; if (this.stains) this.restain(); }
  stain(q) { if (this.scars.length < 700) { this.scars.push(q); this.scar(q); } }

  scar(q) { // savaşın izi: düşenler, uçan şapkalar, saplanan oklar ve gülle çukurları
    const c = this.stains.getContext('2d');
    c.save(); c.translate(q.x, q.y);
    if (q.pit) { c.fillStyle = 'rgba(74,52,32,.4)'; c.beginPath(); c.ellipse(0, 0, 19, 14, 0, 0, TAU); c.fill(); c.fillStyle = 'rgba(40,28,18,.5)'; c.beginPath(); c.ellipse(1, 2, 11, 8, 0, 0, TAU); c.fill(); } else if (q.hat) { c.rotate(q.turn); c.scale(0.8, 0.8); c.translate(0, R * 0.8); this.hat(c, q.hat, q.side); } else if (q.arrow) {
      c.strokeStyle = '#33200e'; c.lineWidth = 1.8; c.beginPath(); c.moveTo(0, 0); c.lineTo(q.lean, -13); c.stroke(); c.strokeStyle = SIDES[q.side].pale; c.lineWidth = 3; c.beginPath(); c.moveTo(q.lean * 0.75, -10); c.lineTo(q.lean, -13); c.stroke();
    } else {
      c.rotate(q.turn); c.globalAlpha = 0.42; c.fillStyle = SIDES[q.side].body; c.beginPath(); c.ellipse(0, 0, 11, 7.5, 0, 0, TAU); c.fill();
      c.globalAlpha = 0.6; c.strokeStyle = INK; c.lineWidth = 1.5; for (const e of [-4, 4]) { c.beginPath(); c.moveTo(e - 2, -2); c.lineTo(e + 2, 2); c.moveTo(e + 2, -2); c.lineTo(e - 2, 2); c.stroke(); }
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
      const a = (dir / 8) * TAU, fx = cos(a), fy = sin(a), hue = SIDES[side], { shadow, gloss, line, ink } = this.tone;
      if (shadow) { c.fillStyle = 'rgba(20,34,24,.28)'; c.beginPath(); c.ellipse(1, 4, R, R * 0.9, 0, 0, TAU); c.fill(); }
      c.fillStyle = type === 'spy' ? '#39414e' : hue.body; c.beginPath(); c.arc(0, 0, R, 0, TAU); c.fill();
      if (gloss) { const g = c.createRadialGradient(-R * 0.4, -R * 0.45, R * 0.1, 0, 0, R * 1.05); g.addColorStop(0, 'rgba(255,255,255,.42)'); g.addColorStop(0.45, 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(12,8,30,.42)'); c.fillStyle = g; c.fill(); }
      c.strokeStyle = ink ?? hue.deep; c.lineWidth = line; c.stroke();
      for (const e of [-1, 1]) {
        const x = e * R * 0.37 + fx * R * 0.24, y = R * 0.06 + fy * R * 0.22;
        c.fillStyle = '#fff'; c.beginPath(); c.arc(x, y, R * 0.31, 0, TAU); c.fill();
        c.fillStyle = INK; c.beginPath(); c.arc(x + fx * R * 0.13, y + fy * R * 0.13, R * 0.16, 0, TAU); c.fill();
      }
      this.hat(c, type, side);
    });
  }
  hat(c, type, side) {
    const hue = SIDES[side];
    const cap = (fill, draw) => { c.fillStyle = fill; c.strokeStyle = this.tone.ink ?? 'rgba(20,24,32,.55)'; c.lineWidth = 1.2; c.beginPath(); draw(); c.fill(); c.stroke(); };
    if (type === 'spear') cap('#c9d1d8', () => { c.arc(0, -R * 0.42, R * 0.74, PI, TAU); c.lineTo(R * 0.95, -R * 0.36); c.lineTo(-R * 0.95, -R * 0.36); c.closePath(); });
    if (type === 'shield') { cap('#8d99a5', () => { c.arc(0, -R * 0.36, R * 0.84, PI, TAU); c.closePath(); }); cap(hue.pale, () => c.rect(-1.6, -R * 1.5, 3.2, R * 0.9)); }
    if (type === 'archer') { cap('#4f7d46', () => { c.moveTo(-R, -R * 0.36); c.lineTo(R * 1.25, -R * 0.5); c.lineTo(-R * 0.1, -R * 1.5); c.closePath(); }); cap('#f8dc6b', () => c.ellipse(-R * 0.55, -R * 1.15, 2, 6.5, -0.7, 0, TAU)); }
    if (type === 'horse') cap('#f3f6f5', () => { c.arc(0, -R * 0.4, R * 0.7, PI, TAU); c.closePath(); });
    if (type === 'horse') cap(hue.deep, () => c.ellipse(-R * 0.25, -R * 1.35, 7, 3, -0.4, 0, TAU));
    if (type === 'cannon') cap('#2f3b4a', () => { c.rect(-R * 0.72, -R * 1.25, R * 1.44, R * 0.85); });
    if (type === 'spy') { cap('#1a2029', () => c.ellipse(0, -R * 0.42, R * 1.2, R * 0.28, 0, 0, TAU)); cap('#1a2029', () => c.rect(-R * 0.6, -R * 1.2, R * 1.2, R * 0.75)); }
    if (type === 'builder') { cap('#ffc53d', () => { c.arc(0, -R * 0.36, R * 0.82, PI, TAU); c.closePath(); }); cap('#ffc53d', () => c.rect(-R * 1.05, -R * 0.45, R * 2.1, 3)); }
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
    if (m.u?.haste) { c.strokeStyle = 'rgba(255,255,255,.75)'; c.lineWidth = 2; c.beginPath(); for (const k of [-6, 1, 8]) { c.moveTo(-sin(m.a) * k - cos(m.a) * 15, cos(m.a) * k - sin(m.a) * 15); c.lineTo(-sin(m.a) * k - cos(m.a) * 25, cos(m.a) * k - sin(m.a) * 25); } c.stroke(); }
    if (m.u?.rage) { c.fillStyle = 'rgba(255,92,40,.55)'; c.beginPath(); for (let i = 0; i < 14; i++) { const a = (i / 14) * TAU + performance.now() / 500, d = i % 2 ? R * 1.15 : R * 1.75; c.lineTo(cos(a) * d, sin(a) * d); } c.closePath(); c.fill(); }
    c.translate(0, type === 'horse' ? -6 - hop : -hop);
    this.put(c, this.body(type, side, dir), 44);
    if (m.u?.ice) { c.globalAlpha = 0.72 * alpha; c.fillStyle = '#bfe8ff'; c.strokeStyle = '#5aa9d6'; c.lineWidth = 2; c.beginPath(); c.roundRect(-R - 3, -R - 5, R * 2 + 6, R * 2 + 8, 4); c.fill(); c.stroke(); c.globalAlpha = alpha; }
    if (m.hurt < 0.1) { c.globalAlpha = 0.6 * alpha; c.fillStyle = '#fff'; c.beginPath(); c.arc(0, 0, R, 0, TAU); c.fill(); c.globalAlpha = alpha; }
    if (type === 'horse') turned(this.gear(type, side), thrust);
    if (!under && sin(m.a) >= 0) turned(this.gear(type, side), thrust);
    c.restore();
  }

  foot() {} // tarzların topun altına çizdiği: kaide, uzun gölge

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
    const near = ([px, py], [qx, qy]) => { const l = hypot(qx - px, qy - py) || 1, d = min(38, l / 2) / l; return [px + (qx - px) * d, py + (qy - py) * d]; }; // köşeler yuvarlanır, yol dağa girmez
    for (let i = 1; i < pts.length - 1; i++) { c.lineTo(...near(pts[i], pts[i - 1])); c.quadraticCurveTo(...pts[i], ...near(pts[i], pts[i + 1])); }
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

  badge(u, x, y, chosen) { // bölüğün sayısı ve morali
    const { ctx: c } = this, k = max(0.85, this.px), T = TROOPS[u.type], w = 34 * k, h = 17 * k, top = y - 38 - h, hue = SIDES[u.side], routed = u.mode === 'rout';
    c.fillStyle = routed ? '#f3f6f5' : hue.deep; c.strokeStyle = chosen ? '#ffd84d' : 'rgba(243,246,245,.85)'; c.lineWidth = chosen ? 3.5 * k : 1.5 * k;
    c.beginPath(); c.roundRect(x - w / 2, top, w, h + 6 * k, 4 * k); c.stroke(); c.fill();
    this.text(routed ? 'kaçıyor' : `${u.live}`, x, top + h * 0.55, routed ? 11 : 15, routed ? hue.deep : '#fff', { weight: 800 });
    c.fillStyle = 'rgba(255,255,255,.28)'; c.fillRect(x - w / 2 + 4 * k, top + h, w - 8 * k, 3 * k);
    c.fillStyle = u.morale > 60 ? '#7fe08f' : u.morale > 38 ? '#ffd84d' : '#ff8a6b'; c.fillRect(x - w / 2 + 4 * k, top + h, (w - 8 * k) * max(0, min(1, u.morale / 100)), 3 * k);
    if (u.mark) { c.fillStyle = u.mark; c.strokeStyle = '#fff'; c.lineWidth = 1.5 * k; c.beginPath(); c.arc(x - w / 2, top + 1, 5 * k, 0, TAU); c.fill(); c.stroke(); } // bölüğün komutanı
    if (u.rank) this.text('★'.repeat(u.rank), x, top - 5 * k, 14, '#ffd84d', { weight: 800, halo: 'rgba(28,20,34,.9)' });
    if (chosen) this.text(T.name, x, top - (u.rank ? 20 : 11) * k, 16, INK, { weight: 800, halo: 'rgba(235,241,222,.92)' });
  }

  // Çadırının yanında savaşı izleyen komutanlar: oyuncuların kendi topları
  general(g, i, n, now) {
    const { ctx: c } = this, { x: tx, y: ty } = TENTS[g.side], y = ty + 62 + i * 38 - (n > 3 ? 20 : 0), x = tx + (g.side ? 6 : -6), hop = g.sad ? 0 : abs(sin(now / 210 + i * 1.7)) * (g.glad ? 9 : 1.6), r = 13, d = g.side ? -1 : 1;
    c.save(); c.translate(x, y); c.fillStyle = 'rgba(12,16,24,.3)'; c.beginPath(); c.ellipse(0, r * 0.8, r, r * 0.45, 0, 0, TAU); c.fill(); c.translate(0, -hop);
    c.fillStyle = g.color; c.strokeStyle = this.tone.ink ?? 'rgba(20,24,32,.7)'; c.lineWidth = 2; c.beginPath(); c.arc(0, 0, r, 0, TAU); c.fill(); c.stroke();
    for (const e of [-1, 1]) { const ex = e * r * 0.36 + d * r * 0.22; c.fillStyle = '#fff'; c.beginPath(); c.arc(ex, -1, r * 0.3, 0, TAU); c.fill(); c.fillStyle = INK; c.beginPath(); c.arc(ex + d * r * 0.12, g.sad ? 1 : -1, r * 0.16, 0, TAU); c.fill(); }
    c.restore();
    this.text(g.name, x + d * 19, y, 15, '#fff', { align: g.side ? 'right' : 'left', weight: 800, halo: 'rgba(24,18,30,.85)' });
  }

  // Yasanın bölüğe yaptığı, başının üstünde yazar
  cry(text, x, y, color = '#ffd84d') {
    y -= 46;
    for (let i = 0; i < 6 && this.cries.some((q) => q.t < 1.2 && abs(q.x - x) < 130 && abs(q.y - q.t * 15 - y) < 22); i++) y -= 23; // üst üste binmesin
    this.cries.push({ text, x, y, color, t: 0 }); if (this.cries.length > 14) this.cries.shift();
  }

  // --- olaylar --------------------------------------------------------------------------

  note(e) {
    const { x, y } = e, any = (k) => (Math.random() - 0.5) * k, add = (q) => this.puffs.push({ t: 0, z: 0, vx: 0, vy: 0, vz: 0, turn: 0, spin: 0, ...q });
    if (e.type === 'clash') { add({ kind: 'star', x: x + any(6), y: y - 4 + any(6), r: 9 + any(5), turn: any(3), life: 0.17 }); for (let i = 0; i < 3; i++) add({ kind: 'spark', x, y: y - 4, vx: any(260), vy: any(220), life: 0.2 }); }
    if (e.type === 'charge') { add({ kind: 'star', x, y: y - 4, r: 25, turn: any(3), life: 0.24 }); this.dust(x, y, 5, 16); for (let i = 0; i < 6; i++) add({ kind: 'clod', x, y, z: 3, vx: any(190), vy: any(120), vz: 90 + any(70), r: 2.4, life: 0.8 }); this.marks.push({ x, y, t: 0, life: 0.3, r: 34, color: '#fff' }); this.jolt = max(this.jolt, 2.5); }
    if (e.type === 'brace') { this.marks.push({ x, y, t: 0, life: 0.3, r: 26, color: '#ffd84d' }); add({ kind: 'star', x, y: y - 4, r: 20, turn: any(3), life: 0.24, gold: true }); }
    if (e.type === 'death') { // top yana devrilir, şapkası havaya uçup yere düşer
      this.stain({ x, y, side: e.side, turn: any(2) });
      add({ kind: 'ball', type: e.kind, side: e.side, x, y, z: 2, vx: any(110), vy: any(60), vz: 105, spin: any(22), life: 0.42 });
      if (e.kind !== 'horse' || Math.random() < 0.7) add({ kind: 'hat', type: e.kind, side: e.side, x, y, z: 10, vx: any(170), vy: any(90), vz: 170 + any(70), spin: any(24), life: 3 });
      this.dust(x, y, 2, 12);
    }
    if (e.type === 'boom') { const d = Math.sign(W / 2 - x) || 1; add({ kind: 'flash', x: x + d * 34, y, r: 34, life: 0.13 }); for (let i = 0; i < 7; i++) add({ kind: 'smoke', x: x + d * (24 + i * 7), y: y + any(12), vx: d * (70 - i * 8) + any(20), vy: any(20), vz: 12, r: 13 + i, life: 1.1 + i * 0.09 }); this.jolt = max(this.jolt, 2); }
    if (e.type === 'blast') {
      this.stain({ x, y, pit: true });
      add({ kind: 'flash', x, y, r: 78, life: 0.17 });
      for (let i = 0; i < 16; i++) add({ kind: 'clod', x, y, z: 4, vx: any(300), vy: any(200), vz: 150 + any(150), r: 2.5 + Math.random() * 3, life: 1.4 });
      for (let i = 0; i < 9; i++) add({ kind: 'smoke', x: x + any(30), y: y + any(20), vx: any(70), vy: any(40), vz: 26 + any(20), r: 20 + any(12), dark: i % 2, life: 1 + Math.random() * 0.6 });
      this.marks.push({ x, y, t: 0, life: 0.4, r: 74, color: '#ffe2a8' }); this.jolt = max(this.jolt, 6);
    }
    if (e.type === 'courierDown') this.marks.push({ x, y, t: 0, life: 1.4, r: 70, color: SIDES[e.side].body });
  }
  dust(x, y, n, r) { for (let i = 0; i < n; i++) this.puffs.push({ kind: 'smoke', dusty: true, x: x + (Math.random() - 0.5) * 18, y: y + 5 + (Math.random() - 0.5) * 8, z: 0, vx: (Math.random() - 0.5) * 46, vy: (Math.random() - 0.5) * 20, vz: 9, turn: 0, spin: 0, r: r * (0.7 + Math.random() * 0.6), t: 0, life: 0.5 + Math.random() * 0.4 }); }

  // Havadaki oklardan bir kısmı düştüğü yere saplanır, dörtnala giden at toz kaldırır
  watch(war, dt) {
    const air = new Set(war.shots);
    for (const s of this.air) if (!air.has(s) && !s.blast && Math.random() < 0.35) this.stain({ arrow: true, x: s.x, y: s.y, side: s.side, lean: s.x0 < s.x ? -7 : 7 });
    this.air = air;
    if (dt) for (const m of war.men) if (m.hp > 0 && m.u.type === 'horse' && !(m.side && m.u.hidden) && hypot(m.vx, m.vy) > 70 && Math.random() < dt * 5) this.dust(m.x - m.vx * 0.12, m.y - m.vy * 0.12, 1, 11);
  }

  // scene: { war, plan, drawing, chosen, ghost, now, dt, mix, reveal }
  draw({ war, planning, drawing, chosen, ghost, now, dt, mix = 1, reveal = false, ranges = [], eta, tags: tagged = true, generals = [] }) {
    const { ctx: c } = this;
    this.notes = [];
    if (this.seat !== SIDES[0]) { if (this.seat) { this.sheets.clear(); this.restain(); } this.seat = SIDES[0]; } // takım değişti, topların rengi de
    this.watch(war, dt);
    const q = calm.matches ? 0 : (this.jolt *= Math.exp(-dt * 9)) * this.s, sx = q > 0.4 ? sin(now * 0.09) * q : 0, sy = q > 0.4 ? cos(now * 0.13) * q : 0; // gülle düşünce yer sarsılır
    c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1; c.drawImage(this.ground, 0, 0);
    if (sx || sy) c.drawImage(this.ground, sx, sy);
    c.drawImage(this.stains, sx, sy);
    c.setTransform(this.s, 0, 0, this.s, this.ox + sx, this.oy + sy);
    this.stir(c, now);
    for (const b of war.bridges) this.bridge(b);
    this.seal(planning ? null : war, now);
    for (const w of war.walls) this.fence(w);
    TENTS.forEach((p, s) => this.tent(p, s, now));
    for (const s of [0, 1]) generals.filter((g) => g.side === s).forEach((g, i, all) => this.general(g, i, all.length, now));
    const dark = this.land.sight && !reveal && !planning ? 1 : 0; // plan yaparken arazi görünür, savaş başlayınca karanlık çöker
    this.dim += (dark - this.dim) * min(1, dt * 2.6);
    if (this.dim > 0.01) this.dusk(war);
    if (planning) this.zones();

    const at = (m) => [m.px === undefined ? m.x : m.px + (m.x - m.px) * mix, m.py === undefined ? m.y : m.py + (m.y - m.py) * mix], shown = (u) => u.live && u.mode !== 'gone' && (!u.side || !u.hidden || reveal);
    for (const r of ranges) { c.save(); c.strokeStyle = SIDES[0].deep; c.globalAlpha = 0.5; c.lineWidth = 2 * max(1, this.px); c.setLineDash([12, 9]); c.beginPath(); c.arc(r.x, r.y, r.r, 0, TAU); c.stroke(); c.restore(); }
    for (const u of war.units) if (shown(u) && u.path.length && (planning || (u.side === 0 && u.mode !== 'rout'))) this.arrow(planning ? u : { x: u.cx, y: u.cy }, u.path, SIDES[u.side].deep, { alpha: planning ? (u.tag ? 0.34 : 0.78) : chosen === u.id ? 0.78 : u.tag ? 0.14 : 0.3, width: planning ? 7 : 5, note: planning && eta && !u.tag ? eta(u) : '' });
    if (chosen != null && war.units[chosen] && shown(war.units[chosen])) { const u = war.units[chosen]; c.strokeStyle = '#ffd84d'; c.lineWidth = 4; c.beginPath(); c.ellipse(u.cx, u.cy + 4, 58, 46, 0, 0, TAU); c.stroke(); }

    const men = war.men.filter((m) => m.hp > 0 && shown(m.u)).sort((a, b) => a.y - b.y);
    for (const m of men) { const [x, y] = at(m); c.save(); c.translate(x, y); this.foot(c, x, y, m.u.type, m.side); c.restore(); } // gölgeler hiçbir askerin üstüne düşmesin
    for (const m of men) { const [x, y] = at(m); this.man(m, x, y, m.u.type, m.side, m.u.hidden && !m.side ? 0.5 : 1); }
    for (const r of war.couriers) if (!r.side || !r.hidden || reveal) this.courier(r, war, now, mix);
    for (const s of war.shots) this.shot(s);
    this.fade(dt);
    this.shine(c, now);
    if (!planning && tagged) { // iç içe giren bölüklerin sayıları yana kayar
      const k = max(0.85, this.px), tags = war.units.filter(shown).map((u) => ({ u, x: u.cx, y: u.cy }));
      for (let n = 0; n < 3; n++) for (const a of tags) for (const b of tags) { const over = 38 * k - abs(a.x - b.x); if (a.u.id < b.u.id && over > 0 && abs(a.y - b.y) < 24 * k) { const s = (a.x - b.x || a.u.id - b.u.id) < 0 ? -1 : 1; a.x += (s * over) / 2; b.x -= (s * over) / 2; } }
      for (const q of tags) this.badge(q.u, q.x, q.y, chosen === q.u.id);
    }
    if (planning) for (const u of war.units) { if (u.mark) { c.fillStyle = u.mark; c.strokeStyle = '#fff'; c.lineWidth = 2; c.beginPath(); c.arc(u.x, u.y - 40, 8 * max(0.9, this.px * 0.8), 0, TAU); c.fill(); c.stroke(); } if (u.rank) this.text('★'.repeat(u.rank), u.x, u.y + 40, 16, '#ffd84d', { weight: 800, halo: 'rgba(28,20,34,.9)' }); }
    for (const q of this.cries) { q.t += dt; const k = q.t / 1.7; if (k < 1) { c.globalAlpha = min(1, (1 - k) * 3); this.text(q.text, q.x, q.y - k * 26, 21, q.color, { weight: 800, halo: 'rgba(28,20,34,.92)' }); c.globalAlpha = 1; } }
    this.cries = this.cries.filter((q) => q.t < 1.7);
    if (planning && chosen != null && war.units[chosen]) this.text(TROOPS[war.units[chosen].type].name, war.units[chosen].x, war.units[chosen].y - 48, 17, INK, { weight: 800, halo: 'rgba(235,241,222,.92)' });
    if (drawing) this.arrow(drawing.from, drawing.points, '#e8a400', { alpha: 0.95, width: 8 });
    if (ghost) { c.globalAlpha = ghost.ok ? 0.75 : 0.35; for (const m of ghost.men) this.man(m, m.x, m.y, ghost.type, 0, ghost.ok ? 0.75 : 0.35); c.globalAlpha = 1; }
  }

  // Gece: askerlerinin görmediği yer karanlıktır. Işık dağın arkasına geçmez
  dusk(war) {
    const { box } = this, k = 0.16 * this.s, w = ceil((box.x1 - box.x0) * k), h = ceil((box.y1 - box.y0) * k), q = (this.veil ??= document.createElement('canvas'));
    if (q.width !== w || q.height !== h) Object.assign(q, { width: w, height: h });
    const c = q.getContext('2d');
    c.setTransform(1, 0, 0, 1, 0, 0); c.globalCompositeOperation = 'source-over'; c.clearRect(0, 0, w, h); c.fillStyle = this.night; c.fillRect(0, 0, w, h);
    c.setTransform(k, 0, 0, k, -box.x0 * k, -box.y0 * k); c.globalCompositeOperation = 'destination-out';
    const lamps = war.units.flatMap((u) => { const m = !u.side && u.mode !== 'gone' && u.men.find((q) => q.hp > 0); return m ? [{ x: u.cx, y: u.cy, r: war.eyes(m) * 1.12 }] : []; });
    for (const l of [{ ...TENTS[0], r: 190 }, ...lamps]) {
      const g = c.createRadialGradient(l.x, l.y, 0, l.x, l.y, l.r); g.addColorStop(0, '#000'); g.addColorStop(0.72, 'rgba(0,0,0,.86)'); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.beginPath();
      for (let i = 0; i < 56; i++) {
        const a = (i / 56) * TAU, dx = cos(a), dy = sin(a); let d = l.r;
        for (const e of this.land.cliffs) { const px = (l.x - e.x) / e.rx, py = (l.y - e.y) / e.ry, vx = dx / e.rx, vy = dy / e.ry, A = vx * vx + vy * vy, B = px * vx + py * vy, C = px * px + py * py - 1, D = B * B - A * C; if (C > 0 && D > 0 && B < 0) d = min(d, (-B - Math.sqrt(D)) / A + 46); }
        c.lineTo(l.x + dx * d, l.y + dy * d);
      }
      c.fill();
    }
    this.ctx.globalAlpha = min(1, this.dim); this.ctx.drawImage(q, box.x0, box.y0, w / k, h / k); this.ctx.globalAlpha = 1;
  }

  zones() { // plan: kendi kurulma alanın ve düşmanınki
    const { ctx: c, box } = this, rim = this.rim * this.px, [x0, y0, x1, h] = [box.x0 + rim, box.y0 + rim, box.x1 - rim, box.y1 - box.y0 - rim * 2], tint = (x, to, rgb, a, b) => { const g = c.createLinearGradient(x, 0, to, 0); g.addColorStop(0, `rgba(${rgb},${a})`); g.addColorStop(1, `rgba(${rgb},${b})`); c.fillStyle = g; c.fillRect(min(x, to), y0, abs(to - x), h); }, [left, right, deep] = this.wash, first = SIDES[0] === HUES[0], [own, foe] = first ? [left, right] : [right, left], rims = first ? ['#efe6ff', '#ffd9d3'] : ['#ffd9d3', '#efe6ff'];
    tint(ZONE, x0, own, deep, deep * 0.35); tint(W - ZONE, x1, foe, deep * 0.8, deep * 0.2);
    c.save(); c.lineWidth = 3.5 * max(1, this.px * 0.8); c.setLineDash([20, 13]);
    for (const [x, color] of [[ZONE, rims[0]], [W - ZONE, rims[1]]]) { c.strokeStyle = color; c.beginPath(); c.moveTo(x, y0); c.lineTo(x, y0 + h); c.stroke(); }
    c.restore();
    this.text('Düşman burada kuruluyor', W - ZONE / 2, H / 2 - 122, min(20, 37 / this.px), SIDES[1].deep, { weight: 800, halo: 'rgba(255,246,236,.94)' });
  }

  fence(w) {
    const { ctx: c } = this;
    c.save(); c.translate(w.x, w.y); c.rotate(w.a);
    for (let y = -w.len / 2; y <= w.len / 2; y += 15) { c.strokeStyle = '#4a2d12'; c.lineWidth = 5; c.lineCap = 'round'; c.beginPath(); c.moveTo(-8, y - 6); c.lineTo(9, y + 6); c.moveTo(-8, y + 6); c.lineTo(9, y - 6); c.stroke(); c.strokeStyle = '#b98a58'; c.lineWidth = 2.4; c.stroke(); }
    c.restore();
  }

  courier(r, war, now, mix) {
    const { ctx: c } = this, u = war.units[r.id], x = r.px === undefined ? r.x : r.px + (r.x - r.px) * mix, y = r.py === undefined ? r.y : r.py + (r.y - r.py) * mix, hue = SIDES[r.side];
    if (!r.side && u) { c.save(); c.globalAlpha = 0.6; c.strokeStyle = '#e8a400'; c.lineWidth = 3; c.setLineDash([4, 10]); c.lineDashOffset = -now / 25; c.beginPath(); c.moveTo(x, y); for (const p of detour(this.land, [x, y], [[u.cx, u.cy]])) c.lineTo(...p); c.stroke(); c.restore(); this.arrow({ x: u.cx, y: u.cy }, r.path, '#e8a400', { alpha: 0.55, width: 5, dash: [14, 12] }); }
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

  stir() {} // zeminin üstünde kıpırdayan: su
  shine() {} // her şeyin üstüne düşen ışık

  fade(dt) {
    const { ctx: c } = this;
    for (const p of this.puffs) {
      p.t += dt;
      const k = p.t / p.life;
      if (k >= 1) { if (p.kind === 'hat') this.stain({ hat: p.type, side: p.side, x: p.x, y: p.y, turn: p.turn }); continue; }
      const heavy = p.kind === 'hat' || p.kind === 'ball' || p.kind === 'clod';
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.turn += p.spin * dt;
      if (heavy) p.vz -= 460 * dt; else { p.vx *= 1 - dt * 2; p.vy *= 1 - dt * 2; }
      if (heavy && p.z < 0) { p.z = 0; if (p.kind === 'hat') p.t = p.life; p.vx = p.vy = p.vz = p.spin = 0; }
      c.save(); c.translate(p.x, p.y - p.z);
      if (p.kind === 'smoke') this.puff(c, p, k);
      else if (p.kind === 'flash') this.flash(c, p, k);
      else if (p.kind === 'star') { const r = p.r * (0.5 + k * 0.9); c.globalAlpha = 1 - k * k; c.rotate(p.turn); c.fillStyle = p.gold ? '#ffd84d' : '#fff'; c.strokeStyle = 'rgba(28,24,40,.75)'; c.lineWidth = 1.4; c.beginPath(); for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU, d = i % 2 ? r * 0.42 : r; c.lineTo(cos(a) * d, sin(a) * d); } c.closePath(); c.fill(); c.stroke(); }
      else if (p.kind === 'spark') { c.globalAlpha = 1 - k; c.strokeStyle = '#ffe9a0'; c.lineWidth = 2; c.beginPath(); c.moveTo(0, 0); c.lineTo(-p.vx * 0.045, -p.vy * 0.045); c.stroke(); }
      else if (p.kind === 'clod') { c.globalAlpha = min(1, (1 - k) * 3); c.fillStyle = '#5d4023'; c.beginPath(); c.arc(0, 0, p.r, 0, TAU); c.fill(); }
      else { c.rotate(p.turn); if (p.kind === 'ball') { c.globalAlpha = 1 - k * 0.6; this.put(c, this.body(p.type, p.side, 2), 44); } else this.put(c, this.sheet(`h${p.type}${p.side}`, 44, (x) => { x.translate(0, R * 0.8); this.hat(x, p.type, p.side); }), 44); }
      c.restore();
    }
    for (const p of this.marks) { p.t += dt; const k = p.t / p.life; if (k >= 1) continue; c.globalAlpha = 1 - k; c.strokeStyle = p.color; c.lineWidth = 6 * (1 - k) + 1; c.beginPath(); c.ellipse(p.x, p.y, p.r * (0.3 + k * 0.7), p.r * (0.3 + k * 0.7) * 0.8, 0, 0, TAU); c.stroke(); }
    c.globalAlpha = 1;
    this.puffs = this.puffs.filter((p) => p.t < p.life); this.marks = this.marks.filter((p) => p.t < p.life);
  }
  // Yumuşak duman ve parıltı; tarzlar kendininkini çizebilir
  puff(c, p, k) { const r = p.r * (0.7 + k * 1.1); c.globalAlpha = (p.dusty ? 0.55 : 0.8) * (1 - k); this.put(c, this.glow(p.dusty ? '206,184,140' : p.dark ? '84,76,72' : '238,236,228'), r * 2.6); }
  flash(c, p, k) { c.globalAlpha = 1 - k; c.globalCompositeOperation = 'lighter'; this.put(c, this.glow('255,196,92'), p.r * (1.2 + k) * 2); }
  glow(rgb) { return this.sheet(`glow${rgb}`, 64, (c) => { const g = c.createRadialGradient(0, 0, 2, 0, 0, 32); g.addColorStop(0, `rgba(${rgb},.95)`); g.addColorStop(0.45, `rgba(${rgb},.6)`); g.addColorStop(1, `rgba(${rgb},0)`); c.fillStyle = g; c.fillRect(-32, -32, 64, 64); }); }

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
