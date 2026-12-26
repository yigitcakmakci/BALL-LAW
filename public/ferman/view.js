// Savaş alanının çizimi: askerler, işaretler, efektler. Zemini, mührü ve köprüleri görünümler (look-*.js) çizer.
import { ADA, H, SEAL, TENTS, W, ZONE, detour } from './land.js';
import { RAISE, TROOPS } from './war.js';
import { grain, place } from './scenery.js';
import { drop, guard, store } from '../vault.js';
import { WHITE, banner, turban } from '../sefer/figures.js';
const { PI, cos, sin, hypot, atan2, min, max, floor, ceil, round, abs } = Math;
const TAU = PI * 2, INK = '#1c2430', FONT = '"Barlow Condensed", "Arial Narrow", sans-serif';
const POSTS = [[104, 424, 0], [52, 330, 1], [52, 704, 1], [58, 196, 2], [58, 842, 2]]; // sancakların yeri ve kaçıncı vuruşta kalktığı
export const HUES = [{ name: 'İktidar', body: '#7448e0', deep: '#4b2ba0', pale: '#ddd0fb' }, { name: 'Muhalefet', body: '#e2463b', deep: '#a9231a', pale: '#fbd3cf' }];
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
  broad(b) { return b.w > SEAL.r * 2; } // mührün altındaki köprü zeminle birlikte çizilir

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
    drop(this.ground);
    Object.assign(this, next);
    this.restain();
  }
  show() { const { canvas, w, h } = this; if (canvas.width !== w || canvas.height !== h) Object.assign(canvas, { width: w, height: h }); }
  resize(...a) { for (const _ of this.stage(...a)); this.show(); } // hepsini bir seferde
  layer() { const c = store(this.w, this.h); c.getContext('2d').setTransform(this.s, 0, 0, this.s, this.ox, this.oy); return c; }
  spoil() { this.size = null; this.sheets.clear(); if (this.stains) this.restain(); } // saklananlar silindi: zemin yeniden boyanana dek eskisi durur
  release() { drop(this.ground); drop(this.stains); this.sheets.forEach(drop); }
  restain() { drop(this.stains); this.stains = this.layer(); for (const scar of this.scars) this.scar(scar); }
  clear() { this.scars.length = this.puffs.length = this.marks.length = this.cries.length = 0; this.jolt = 0; if (this.stains) this.restain(); }
  stain(q) { if (this.scars.length < 700) { this.scars.push(q); this.scar(q); } }

  scar(q) { // savaşın izi: düşenler, uçan şapkalar, saplanan oklar ve gülle çukurları
    const c = this.stains.getContext('2d');
    c.save(); c.translate(q.x, q.y);
    if (q.pit) { c.scale(q.pit, q.pit); c.fillStyle = 'rgba(74,52,32,.4)'; c.beginPath(); c.ellipse(0, 0, 19, 14, 0, 0, TAU); c.fill(); c.fillStyle = 'rgba(40,28,18,.5)'; c.beginPath(); c.ellipse(1, 2, 11, 8, 0, 0, TAU); c.fill(); } else if (q.hat) { c.rotate(q.turn); c.scale(0.8, 0.8); c.translate(0, R * 0.8); this.hat(c, q.hat, q.side); } else if (q.arrow) {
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
    if (!q) { q = store(ceil(size * this.s), ceil(size * this.s)); const c = q.getContext('2d'); c.scale(q.width / size, q.height / size); c.translate(size / 2, size / 2); paint(c); this.sheets.set(key, q); }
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
      if (type === 'merc') { c.strokeStyle = '#ffcf4a'; c.lineWidth = 2.4; c.beginPath(); c.arc(0, 0, R - 2.2, 0, TAU); c.stroke(); } // paralı askerin altın kuşağı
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
    if (type === 'merc') { cap('#4a2f22', () => c.ellipse(0, -R * 0.5, R * 1.28, R * 0.32, -0.08, 0, TAU)); cap('#6b4530', () => { c.arc(0, -R * 0.62, R * 0.66, PI, TAU); c.closePath(); }); cap('#ffcf4a', () => { c.moveTo(R * 0.3, -R * 0.7); c.quadraticCurveTo(R * 0.7, -R * 1.9, -R * 0.75, -R * 1.62); c.quadraticCurveTo(R * 0.1, -R * 1.35, R * 0.3, -R * 0.7); }); }
    if (type === 'elephant') { cap('#fff7dc', () => c.ellipse(0, -R * 0.72, R * 0.9, R * 0.55, 0, 0, TAU)); cap('#d8322a', () => c.ellipse(0, -R * 0.95, 3, 4, 0, 0, TAU)); }
    if (type === 'bombard') { cap('#c3271d', () => { c.moveTo(-R * 0.72, -R * 0.4); c.lineTo(-R * 0.5, -R * 1.4); c.lineTo(R * 0.5, -R * 1.4); c.lineTo(R * 0.72, -R * 0.4); c.closePath(); }); cap('#ffcf4a', () => c.rect(-R * 0.78, -R * 0.55, R * 1.56, 3)); }
    if (type === 'band') { cap('#fdf6e6', () => { c.moveTo(-R * 0.6, -R * 0.4); c.lineTo(-R * 0.55, -R * 1.5); c.quadraticCurveTo(0, -R * 1.8, R * 0.55, -R * 1.5); c.lineTo(R * 0.6, -R * 0.4); c.closePath(); }); cap(hue.deep, () => c.rect(-R * 0.72, -R * 0.62, R * 1.44, 4)); }
    if (type === 'mad') { for (const e of [-1, 1]) cap('#f6f1e4', () => { c.moveTo(e * R * 0.75, R * 0.1); c.quadraticCurveTo(e * R * 1.2, -R * 1.5, e * R * 1.85, -R * 1.45); c.quadraticCurveTo(e * R * 1.7, -R * 0.4, e * R * 0.75, R * 0.1); }); cap('#e0a043', () => { c.arc(0, -R * 0.4, R * 0.82, PI, TAU); c.closePath(); }); c.fillStyle = '#4a2a12'; for (const [a, b] of [[-5, -7], [0, -10], [5, -7.5], [1, -6]]) { c.beginPath(); c.arc(a, b, 1.3, 0, TAU); c.fill(); } }
    if (type === 'builder') { cap('#ffc53d', () => { c.arc(0, -R * 0.36, R * 0.82, PI, TAU); c.closePath(); }); cap('#ffc53d', () => c.rect(-R * 1.05, -R * 0.45, R * 2.1, 3)); }
  }

  gear(type, side, v = 0) { // elde tutulan; sağa bakacak şekilde. v: mehterin çalgısı
    return this.sheet(`g${type}${side}${v}`, 76, (c) => {
      c.lineCap = 'round';
      const rod = (x0, y0, x1, y1, w, color) => { c.strokeStyle = color; c.lineWidth = w; c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.stroke(); };
      if (type === 'spear') { rod(-14, 9, 29, 9, 2.6, '#7a5230'); c.fillStyle = '#eef2f5'; c.strokeStyle = INK; c.lineWidth = 1; c.beginPath(); c.moveTo(36, 9); c.lineTo(27, 5); c.lineTo(27, 13); c.closePath(); c.fill(); c.stroke(); }
      if (type === 'shield') { c.fillStyle = SIDES[side].pale; c.strokeStyle = SIDES[side].deep; c.lineWidth = 2; c.beginPath(); c.roundRect(9, -12, 6, 24, 3); c.fill(); c.stroke(); c.fillStyle = SIDES[side].deep; c.beginPath(); c.arc(12, 0, 2.6, 0, TAU); c.fill(); }
      if (type === 'archer') { c.strokeStyle = '#7a5230'; c.lineWidth = 2.6; c.beginPath(); c.arc(4, 0, 14, -1.1, 1.1); c.stroke(); rod(10.4, -12.4, 10.4, 12.4, 1, '#f3f6f5'); }
      if (type === 'horse') rod(-8, 10, 27, 10, 3, '#c9d1d8');
      if (type === 'spy') { rod(9, 7, 17, 7, 2.4, '#dfe6ea'); }
      const blade = (y, tip) => { c.fillStyle = '#eef2f5'; c.strokeStyle = INK; c.lineWidth = 1.1; c.beginPath(); c.moveTo(12, y); c.quadraticCurveTo(tip - 6, y + 1, tip, y - 7); c.quadraticCurveTo(tip - 3, y + 8, 12, y + 4); c.closePath(); c.fill(); c.stroke(); rod(7, y + 2, 12, y + 2, 3.4, '#7a5230'); };
      if (type === 'merc') blade(8, 32);
      if (type === 'mad') { blade(9, 29); c.scale(1, -1); blade(9, 29); }
      if (type === 'band' && v === 0) { c.fillStyle = SIDES[side].body; c.strokeStyle = INK; c.lineWidth = 1.5; c.beginPath(); c.ellipse(17, 0, 6, 12, 0, 0, TAU); c.fill(); c.stroke(); c.fillStyle = '#fff2d0'; c.beginPath(); c.ellipse(20, 0, 4, 10, 0, 0, TAU); c.fill(); c.stroke(); rod(10, 12, 19, 5, 2, '#7a5230'); }
      if (type === 'band' && v === 1) { rod(9, 5, 24, 5, 3, '#c98f2f'); c.fillStyle = '#ffcf4a'; c.strokeStyle = INK; c.lineWidth = 1; c.beginPath(); c.moveTo(23, 3.4); c.lineTo(31, 0); c.lineTo(31, 10); c.lineTo(23, 6.6); c.closePath(); c.fill(); c.stroke(); }
      if (type === 'band' && v === 2) for (const y of [-8, 8]) { c.fillStyle = '#ffcf4a'; c.strokeStyle = INK; c.lineWidth = 1.2; c.beginPath(); c.ellipse(16, y, 3, 7, 0, 0, TAU); c.fill(); c.stroke(); }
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
  beast(side) { // fil, kuşbakışı: kulaklar, hortum, dişler ve sırtındaki tahtırevan
    return this.sheet(`beast${side}`, 130, (c) => {
      const hue = SIDES[side], skin = '#9aa0ab', part = (fill, draw, line = '#33363f') => { c.fillStyle = fill; c.strokeStyle = line; c.lineWidth = 1.8; c.beginPath(); draw(); c.fill(); c.stroke(); };
      c.fillStyle = 'rgba(20,24,34,.28)'; c.beginPath(); c.ellipse(4, 7, 42, 24, 0, 0, TAU); c.fill();
      for (const [x, y] of [[-20, -17], [-20, 17], [16, -17], [16, 17]]) part('#7f8590', () => c.ellipse(x, y, 8, 7, 0, 0, TAU));
      c.strokeStyle = '#33363f'; c.lineWidth = 3; c.lineCap = 'round'; c.beginPath(); c.moveTo(-32, 0); c.lineTo(-41, 5); c.stroke();
      part(skin, () => c.ellipse(-4, 0, 31, 21, 0, 0, TAU));
      for (const e of [-1, 1]) part('#b9a3a6', () => { c.moveTo(25, e * 8); c.quadraticCurveTo(14, e * 33, 29, e * 29); c.quadraticCurveTo(38, e * 20, 33, e * 7); });
      for (const e of [-1, 1]) part('#fff6dc', () => { c.moveTo(42, e * 7); c.quadraticCurveTo(55, e * 13, 60, e * 5); c.quadraticCurveTo(53, e * 7, 44, e * 3); });
      c.strokeStyle = '#33363f'; c.lineWidth = 9; c.beginPath(); c.moveTo(43, 0); c.quadraticCurveTo(54, -1, 60, 0); c.stroke(); c.strokeStyle = skin; c.lineWidth = 6; c.stroke();
      part(skin, () => c.ellipse(33, 0, 14, 12, 0, 0, TAU));
      part(hue.body, () => c.roundRect(-24, -19, 36, 38, 5)); part(hue.pale, () => c.roundRect(-19, -14, 26, 28, 4)); c.fillStyle = '#ffcf4a'; for (const y of [-19, 19]) for (let x = -20; x < 12; x += 7) { c.beginPath(); c.arc(x, y, 2.4, 0, TAU); c.fill(); }
    });
  }
  mortar(side) { // şahi top: kalın bronz namlu, kızak
    return this.sheet(`mortar${side}`, 130, (c) => {
      const part = (fill, draw) => { c.fillStyle = fill; c.strokeStyle = '#2c1a0c'; c.lineWidth = 1.8; c.beginPath(); draw(); c.fill(); c.stroke(); };
      c.fillStyle = 'rgba(20,24,34,.28)'; c.fillRect(-26, -16, 78, 42);
      for (const y of [-19, 11]) part('#7d5228', () => c.roundRect(-22, y, 58, 8, 3)); for (const x of [-14, 6, 26]) part('#8f6236', () => c.rect(x, -17, 7, 34));
      const g = c.createLinearGradient(0, -14, 0, 14); g.addColorStop(0, '#f1c876'); g.addColorStop(0.5, '#b97f33'); g.addColorStop(1, '#6b421a');
      part(g, () => c.roundRect(-16, -11, 34, 22, 6)); part(g, () => c.roundRect(14, -14, 38, 28, 4)); for (const x of [14, 32, 47]) part('#ffdf95', () => c.rect(x, -15, 5, 30)); part(SIDES[side].body, () => c.rect(22, -14, 7, 28));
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
    const under = ['horse', 'cannon', 'elephant', 'bombard'].includes(type), turned = (q, push = 0, size = 76) => { c.save(); c.rotate(m.a); c.translate(push, 0); this.put(c, q, size); c.restore(); }, tool = under && type !== 'horse' ? null : this.gear(type, side, type === 'band' ? m.id % 3 : 0);
    if (type === 'elephant') turned(this.beast(side), thrust * 1.2, 130);
    if (type === 'bombard') turned(this.mortar(side), m.swing < 0.4 ? -13 * (1 - m.swing / 0.4) : 0, 130);
    if (type === 'horse') turned(this.mount());
    if (type === 'cannon') turned(this.barrel(side), m.swing < 0.25 ? -9 * (1 - m.swing / 0.25) : 0);
    if (!under && sin(m.a) < 0) turned(tool, thrust); // yukarı bakarken silah gövdenin arkasında kalır
    const hop = min(1, hypot(m.vx, m.vy) / 40) * abs(sin(performance.now() / 85 + m.id)) * 2.4;
    if (type === 'cannon') c.translate(-cos(m.a) * 15, -sin(m.a) * 15);
    if (type === 'bombard') c.translate(-cos(m.a) * 30, -sin(m.a) * 30);
    if (m.u?.haste) { c.strokeStyle = 'rgba(255,255,255,.75)'; c.lineWidth = 2; c.beginPath(); for (const k of [-6, 1, 8]) { c.moveTo(-sin(m.a) * k - cos(m.a) * 15, cos(m.a) * k - sin(m.a) * 15); c.lineTo(-sin(m.a) * k - cos(m.a) * 25, cos(m.a) * k - sin(m.a) * 25); } c.stroke(); }
    if (m.u?.rage) { c.fillStyle = 'rgba(255,92,40,.55)'; c.beginPath(); for (let i = 0; i < 14; i++) { const a = (i / 14) * TAU + performance.now() / 500, d = i % 2 ? R * 1.15 : R * 1.75; c.lineTo(cos(a) * d, sin(a) * d); } c.closePath(); c.fill(); }
    c.translate(0, type === 'horse' ? -6 - hop : type === 'elephant' ? -9 - hop : -hop);
    this.put(c, this.body(type, side, dir), 44);
    if (m.u?.ice) { c.globalAlpha = 0.72 * alpha; c.fillStyle = '#bfe8ff'; c.strokeStyle = '#5aa9d6'; c.lineWidth = 2; c.beginPath(); c.roundRect(-R - 3, -R - 5, R * 2 + 6, R * 2 + 8, 4); c.fill(); c.stroke(); c.globalAlpha = alpha; }
    if (m.hurt < 0.1) { c.globalAlpha = 0.6 * alpha; c.fillStyle = '#fff'; c.beginPath(); c.arc(0, 0, R, 0, TAU); c.fill(); c.globalAlpha = alpha; }
    if (type === 'horse') turned(tool, thrust);
    if (!under && sin(m.a) >= 0) turned(tool, thrust);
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

  price(u, x, y, sale) { // paralı askerin altın etiketi: parasını veren alır
    const { ctx: c } = this, k = max(0.85, this.px), label = sale ? `${u.fee + RAISE}₺ ile al` : `${u.fee}₺`, by = y - 38 - 35 * k;
    c.font = `800 13px ${FONT}`; const z = (c.measureText(label).width + 13) * k;
    c.fillStyle = sale ? '#ffcf4a' : 'rgba(255,240,196,.92)'; c.strokeStyle = '#241c2b'; c.lineWidth = 1.4 * k; c.beginPath(); c.roundRect(x - z / 2, by, z, 15 * k, 7 * k); c.fill(); c.stroke();
    this.text(label, x, by + 8 * k, 13, '#241c2b', { weight: 800 });
  }
  // Ölümüne direnen bölüğün diktiği altın sancak
  pennon(x, y, k, now) {
    const { ctx: c } = this, wave = calm.matches ? 0 : sin(now / 190) * 2.4 * k;
    c.save(); c.lineJoin = 'round'; c.strokeStyle = INK; c.lineWidth = 3.4 * k; c.beginPath(); c.moveTo(x, y); c.lineTo(x, y - 38 * k); c.stroke();
    c.fillStyle = '#ffcf4a'; c.lineWidth = 1.6 * k; c.beginPath(); c.moveTo(x, y - 38 * k); c.quadraticCurveTo(x + 11 * k, y - 38 * k + wave, x + 23 * k, y - 35 * k - wave); c.lineTo(x + 16 * k, y - 29 * k); c.lineTo(x + 23 * k, y - 22 * k - wave); c.quadraticCurveTo(x + 11 * k, y - 19 * k + wave, x, y - 21 * k); c.closePath(); c.fill(); c.stroke();
    c.fillStyle = '#c9281e'; c.beginPath(); c.arc(x + 8 * k, y - 29.5 * k, 3.6 * k, 0, TAU); c.fill();
    c.restore();
  }
  // Emirsiz bölüğün başındaki soru: planda ve savaşın başında. at: sıçrattığı an (Hazırım'a basılınca)
  plea(x, y, now, at = -9e9) {
    const { ctx: c } = this, k = max(0.9, this.px), w = 56 * k, h = 23 * k, jump = (now - at) / 700, hop = calm.matches ? 0 : jump < 1 ? abs(sin(jump * PI * 2)) * 12 * (1 - jump) * k : (sin(now / 260 + x) * 0.5 + 0.5) * 3 * k;
    c.save(); c.translate(x, y - hop); c.lineJoin = 'round';
    c.beginPath(); c.roundRect(-w / 2, -h, w, h, 5 * k); c.moveTo(-7 * k, -1); c.lineTo(0, 8 * k); c.lineTo(7 * k, -1);
    c.strokeStyle = INK; c.lineWidth = 4 * k; c.stroke(); c.fillStyle = '#ffcf4a'; c.fill();
    this.text('Emir?', 0, -h * 0.47, 17, INK, { weight: 800 });
    c.restore();
  }

  badge(u, x, y, chosen, now = 0) { // bölüğün sayısı ve morali
    const { ctx: c } = this, k = max(0.85, this.px), T = TROOPS[u.type], shaky = !!u.shaky, w = (shaky ? 46 : 34) * k, h = 17 * k, top = y - (T.r > 15 ? 52 : 38) - h, hue = SIDES[u.side], routed = u.mode === 'rout';
    c.save();
    if (shaky && !calm.matches) { c.translate(x, top + h); c.rotate(sin(now / 32 + u.id) * 0.12); c.translate(-x, -top - h); } // sarsılan bölüğün sancağı titrer
    if (u.oath) this.pennon(x + w / 2 + 3 * k, top + h + 6 * k, k, now);
    c.fillStyle = routed ? '#f3f6f5' : shaky ? '#ffb21f' : hue.deep; c.strokeStyle = shaky ? hue.deep : chosen || u.oath ? '#ffd84d' : 'rgba(243,246,245,.85)'; c.lineWidth = chosen || shaky ? 3.5 * k : (u.oath ? 2.5 : 1.5) * k;
    c.beginPath(); c.roundRect(x - w / 2, top, w, h + 6 * k, 4 * k); c.stroke(); c.fill();
    this.text(routed ? 'kaçıyor' : shaky ? 'sarsıldı' : `${u.live}`, x, top + h * 0.55, routed ? 11 : shaky ? 13 : 15, routed ? hue.deep : shaky ? INK : '#fff', { weight: 800 });
    c.fillStyle = 'rgba(255,255,255,.28)'; c.fillRect(x - w / 2 + 4 * k, top + h, w - 8 * k, 3 * k);
    c.fillStyle = u.oath ? '#ffd84d' : shaky ? '#a9231a' : u.morale > 80 ? '#7fe08f' : u.morale > 67 ? '#ffd84d' : '#ff8a6b'; c.fillRect(x - w / 2 + 4 * k, top + h, (w - 8 * k) * (u.oath ? 1 : max(0, min(1, u.morale / 100))), 3 * k);
    c.restore();
    if (u.mark) { c.fillStyle = u.mark; c.strokeStyle = '#fff'; c.lineWidth = 1.5 * k; c.beginPath(); c.arc(x - w / 2, top + 1, 5 * k, 0, TAU); c.fill(); c.stroke(); } // bölüğün komutanı
    if (u.rank) this.text('★'.repeat(u.rank), x, top - 5 * k, 14, '#ffd84d', { weight: 800, halo: 'rgba(28,20,34,.9)' });
    if (u.drum) this.text('♪', x + (u.oath ? -1 : 1) * (w / 2 + 7 * k), top + h * 0.5, 17, '#ffd84d', { weight: 800, halo: 'rgba(28,20,34,.9)' }); // mehteri duyuyor
    if (chosen) this.text(T.name, x, top - (u.fee || u.oath ? 28 : u.rank ? 20 : 11) * k, 16, INK, { weight: 800, halo: 'rgba(235,241,222,.92)' });
  }

  // Ordunun arkasındaki sancaklar: her kös vuruşunda bir sıra kalkar, savaşı kaybedeninkiler devrilir. Yerleri hep aynıdır, düşmanın nereye kurulduğunu ele vermez.
  // flags: { up: üç sıranın kalktığı anlar, down: kaybeden taraf, at: devrildiği an, white: pes etti, çadırında beyaz bayrak }
  banners({ up, down, at, white }, now) {
    const { ctx: c } = this, ease = (v) => { const k = max(0, min(1, v)) - 1; return 1 + 2.4 * k * k * k + 1.4 * k * k; };
    for (const s of [0, 1]) POSTS.forEach(([x, y, beat], i) => {
      const k = up[beat] === undefined ? 0 : calm.matches ? 1 : ease((now - up[beat]) / 420), fall = s === down ? ease((now - at - 250 - i * 130) / 620) : 0;
      if (k <= 0) return;
      c.save(); c.translate(s ? W - x : x, y);
      c.fillStyle = 'rgba(12,16,24,.28)'; c.beginPath(); c.ellipse(0, 1, 11, 4, 0, 0, TAU); c.fill();
      c.rotate((s ? 1 : -1) * fall * 1.42); c.scale(1, k);
      banner(c, 0, 0, 84, SIDES[s], { flip: s ? -1 : 1, k: 0.86, now: calm.matches || fall ? 0 : now + i * 700 });
      c.restore();
    });
    if (!white || down === null) return;
    const { x, y } = TENTS[down], k = calm.matches ? 1 : ease((now - at - 500) / 520);
    if (k > 0) { c.save(); c.translate(x + (down ? -44 : 44), y + 26); c.scale(1, k); banner(c, 0, 0, 112, WHITE, { flip: down ? -1 : 1, k: 1.15, now: calm.matches ? 0 : now }); c.restore(); }
  }

  // Çadırının yanında savaşı izleyen komutanlar: oyuncuların kendi topları
  general(g, i, n, now) {
    const { ctx: c } = this, { x: tx, y: ty } = TENTS[g.side], y = ty + 62 + i * 38 - (n > 3 ? 20 : 0), x = tx + (g.side ? 6 : -6), hop = g.sad ? 0 : abs(sin(now / 210 + i * 1.7)) * (g.glad ? 9 : 1.6), r = 13, d = g.side ? -1 : 1;
    c.save(); c.translate(x, y); c.fillStyle = 'rgba(12,16,24,.3)'; c.beginPath(); c.ellipse(0, r * 0.8, r, r * 0.45, 0, 0, TAU); c.fill(); c.translate(0, -hop);
    c.fillStyle = g.color; c.strokeStyle = this.tone.ink ?? 'rgba(20,24,32,.7)'; c.lineWidth = 2; c.beginPath(); c.arc(0, 0, r, 0, TAU); c.fill(); c.stroke();
    for (const e of [-1, 1]) { const ex = e * r * 0.36 + d * r * 0.22; c.fillStyle = '#fff'; c.beginPath(); c.arc(ex, -1, r * 0.3, 0, TAU); c.fill(); c.fillStyle = INK; c.beginPath(); c.arc(ex + d * r * 0.12, g.sad ? 1 : -1, r * 0.16, 0, TAU); c.fill(); }
    turban(c, r, SIDES[g.side].body);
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
      const z = e.big ? 1.6 : 1;
      this.stain({ x, y, pit: z });
      add({ kind: 'flash', x, y, r: 78 * z, life: 0.17 });
      for (let i = 0; i < 16; i++) add({ kind: 'clod', x, y, z: 4, vx: any(300), vy: any(200), vz: 150 + any(150), r: 2.5 + Math.random() * 3, life: 1.4 });
      for (let i = 0; i < 9; i++) add({ kind: 'smoke', x: x + any(30 * z), y: y + any(20 * z), vx: any(70 * z), vy: any(40 * z), vz: 26 + any(20), r: (20 + any(12)) * z, dark: i % 2, life: 1 + Math.random() * 0.6 });
      this.marks.push({ x, y, t: 0, life: 0.4, r: 74 * z, color: '#ffe2a8' }); this.jolt = max(this.jolt, 6 * z);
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
  draw({ war, planning, drawing, chosen, ghost, now, dt, mix = 1, reveal = false, offers = null, quiet = false, ranges = [], eta, pleas = null, tags: tagged = true, generals = [], flags = null }) {
    const { ctx: c } = this;
    this.notes = [];
    if (this.seat !== SIDES[0]) { if (this.seat) { this.sheets.clear(); this.restain(); } this.seat = SIDES[0]; } // takım değişti, topların rengi de
    this.watch(war, dt);
    const q = calm.matches ? 0 : (this.jolt *= Math.exp(-dt * 9)) * this.s, sx = q > 0.4 ? sin(now * 0.09) * q : 0, sy = q > 0.4 ? cos(now * 0.13) * q : 0; // gülle düşünce yer sarsılır
    guard(this.ground);
    c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1; c.fillStyle = this.bare; c.fillRect(0, 0, this.w, this.h); c.drawImage(this.ground, 0, 0); // zemin silinmişse önceki kare altta kalmasın
    if (sx || sy) c.drawImage(this.ground, sx, sy);
    c.drawImage(this.stains, sx, sy);
    c.setTransform(this.s, 0, 0, this.s, this.ox + sx, this.oy + sy);
    this.stir(c, now);
    for (const b of war.bridges) if (!this.broad(b)) this.bridge(b);
    this.seal(planning ? null : war, now);
    for (const w of war.walls) this.fence(w);
    if (flags) this.banners(flags, now);
    TENTS.forEach((p, s) => this.tent(p, s, now));
    for (const s of [0, 1]) generals.filter((g) => g.side === s).forEach((g, i, all) => this.general(g, i, all.length, now));
    const dark = this.land.sight && !reveal && !planning ? 1 : 0; // plan yaparken arazi görünür, savaş başlayınca karanlık çöker
    this.dim += (dark - this.dim) * min(1, dt * 2.6);
    if (this.dim > 0.01) this.dusk(war);
    if (planning) this.zones(quiet);

    const at = (m) => [m.px === undefined ? m.x : m.px + (m.x - m.px) * mix, m.py === undefined ? m.y : m.py + (m.y - m.py) * mix], shown = (u) => u.live && u.mode !== 'gone' && (!u.side || !u.hidden || reveal);
    for (const r of ranges) { c.save(); c.strokeStyle = SIDES[0].deep; c.globalAlpha = 0.5; c.lineWidth = 2 * max(1, this.px); c.setLineDash([12, 9]); c.beginPath(); c.arc(r.x, r.y, r.r, 0, TAU); c.stroke(); c.restore(); }
    for (const u of war.units) if (shown(u) && u.path.length && (planning || (u.side === 0 && u.mode !== 'rout'))) this.arrow(planning ? u : { x: u.cx, y: u.cy }, u.path, SIDES[u.side].deep, { alpha: planning ? (u.tag ? 0.34 : 0.78) : chosen === u.id ? 0.78 : u.tag ? 0.14 : 0.3, width: planning ? 7 : 5, note: planning && eta && !u.tag ? eta(u) : '' });
    if (chosen != null && war.units[chosen] && shown(war.units[chosen])) { const u = war.units[chosen]; c.strokeStyle = '#ffd84d'; c.lineWidth = 4; c.beginPath(); c.ellipse(u.cx, u.cy + 4, 58, 46, 0, 0, TAU); c.stroke(); }

    if (!planning) for (const u of war.units) if (TROOPS[u.type].aura && shown(u) && u.mode !== 'rout') { const r = TROOPS[u.type].aura; c.save(); c.strokeStyle = '#ffd84d'; c.lineWidth = 2; for (const k of [0, 0.5]) { const z = (now / 2600 + k) % 1; c.globalAlpha = 0.4 * (1 - z); c.beginPath(); c.arc(u.cx, u.cy, r * z, 0, TAU); c.stroke(); } c.restore(); } // davulun ulaştığı yer
    const men = war.men.filter((m) => m.hp > 0 && shown(m.u)).sort((a, b) => a.y - b.y);
    for (const m of men) { const [x, y] = at(m); c.save(); c.translate(x, y); this.foot(c, x, y, m.u.type, m.side); c.restore(); } // gölgeler hiçbir askerin üstüne düşmesin
    for (const m of men) { const [x, y] = at(m); this.man(m, x, y, m.u.type, m.side, m.u.hidden && !m.side ? 0.5 : 1); }
    for (const r of war.couriers) if (!r.side || !r.hidden || reveal) this.courier(r, war, now, mix);
    for (const s of war.shots) this.shot(s);
    this.fade(dt);
    if (!calm.matches) this.weather(c, now);
    this.shine(c, now);
    if (!planning && tagged) { // iç içe giren bölüklerin sayıları yana kayar
      const k = max(0.85, this.px), tags = war.units.filter(shown).map((u) => ({ u, x: u.cx, y: u.cy }));
      for (let n = 0; n < 3; n++) for (const a of tags) for (const b of tags) { const over = 38 * k - abs(a.x - b.x); if (a.u.id < b.u.id && over > 0 && abs(a.y - b.y) < 24 * k) { const s = (a.x - b.x || a.u.id - b.u.id) < 0 ? -1 : 1; a.x += (s * over) / 2; b.x -= (s * over) / 2; } }
      for (const q of tags) this.badge(q.u, q.x, q.y, chosen === q.u.id, now);
      for (const q of tags) if (q.u.fee && q.u.mode !== 'rout') this.price(q.u, q.x, q.y, !!offers?.(q.u));
      for (const q of tags) if (pleas?.ids.has(q.u.id)) this.plea(q.x, q.y - (TROOPS[q.u.type].r > 15 ? 52 : 38) - (17 + 12 + (q.u.rank ? 16 : 0) + (q.u.fee ? 18 : 0) + (chosen === q.u.id ? 20 : 0)) * k, now);
    }
    if (planning) for (const u of war.units) { if (u.mark) { c.fillStyle = u.mark; c.strokeStyle = '#fff'; c.lineWidth = 2; c.beginPath(); c.arc(u.x, u.y - 40, 8 * max(0.9, this.px * 0.8), 0, TAU); c.fill(); c.stroke(); } if (u.rank) this.text('★'.repeat(u.rank), u.x, u.y + 40, 16, '#ffd84d', { weight: 800, halo: 'rgba(28,20,34,.9)' }); }
    for (const q of this.cries) { q.t += dt; const k = q.t / 1.7; if (k < 1) { c.globalAlpha = min(1, (1 - k) * 3); this.text(q.text, q.x, q.y - k * 26, 21, q.color, { weight: 800, halo: 'rgba(28,20,34,.92)' }); c.globalAlpha = 1; } }
    this.cries = this.cries.filter((q) => q.t < 1.7);
    if (planning && pleas) for (const u of war.units) {
      if (pleas.stays.has(u.id)) this.text('yerinde duracak', u.x, u.y + (u.rank ? 60 : 44) * max(1, this.px * 0.8), 15, SIDES[0].deep, { weight: 800, halo: 'rgba(235,241,222,.92)' });
      if (pleas.ids.has(u.id)) this.plea(u.x, u.y - 44 - (chosen === u.id ? 20 * max(1, this.px) : 0), now, pleas.at);
    }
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

  zones(quiet) { // plan: kendi kurulma alanın ve düşmanınki
    const { ctx: c, box } = this, rim = this.rim * this.px, [x0, y0, x1, h] = [box.x0 + rim, box.y0 + rim, box.x1 - rim, box.y1 - box.y0 - rim * 2], tint = (x, to, rgb, a, b) => { const g = c.createLinearGradient(x, 0, to, 0); g.addColorStop(0, `rgba(${rgb},${a})`); g.addColorStop(1, `rgba(${rgb},${b})`); c.fillStyle = g; c.fillRect(min(x, to), y0, abs(to - x), h); }, [left, right, deep] = this.wash, first = SIDES[0] === HUES[0], [own, foe] = first ? [left, right] : [right, left], rims = first ? ['#efe6ff', '#ffd9d3'] : ['#ffd9d3', '#efe6ff'];
    tint(ZONE, x0, own, deep, deep * 0.35); tint(W - ZONE, x1, foe, deep * 0.8, deep * 0.2);
    c.save(); c.lineWidth = 3.5 * max(1, this.px * 0.8); c.setLineDash([20, 13]);
    for (const [x, color] of [[ZONE, rims[0]], [W - ZONE, rims[1]]]) { c.strokeStyle = color; c.beginPath(); c.moveTo(x, y0); c.lineTo(x, y0 + h); c.stroke(); }
    c.restore();
    if (!quiet) this.text('Düşman burada kuruluyor', W - ZONE / 2, H / 2 - 122, min(20, 37 / this.px), SIDES[1].deep, { weight: 800, halo: 'rgba(255,246,236,.94)' });
  }

  fence(w) {
    const { ctx: c } = this;
    c.save(); c.translate(w.x, w.y); c.rotate(w.a);
    for (let y = -w.len / 2; y <= w.len / 2; y += 15) { c.strokeStyle = '#4a2d12'; c.lineWidth = 5; c.lineCap = 'round'; c.beginPath(); c.moveTo(-8, y - 6); c.lineTo(9, y + 6); c.moveTo(-8, y + 6); c.lineTo(9, y - 6); c.stroke(); c.strokeStyle = '#b98a58'; c.lineWidth = 2.4; c.stroke(); }
    c.restore();
  }

  courier(r, war, now, mix) {
    const { ctx: c } = this, u = war.units[r.id], x = r.px === undefined ? r.x : r.px + (r.x - r.px) * mix, y = r.py === undefined ? r.y : r.py + (r.y - r.py) * mix, hue = SIDES[r.side];
    if (!r.side && u?.live) { c.save(); c.globalAlpha = 0.6; c.strokeStyle = '#e8a400'; c.lineWidth = 3; c.setLineDash([4, 10]); c.lineDashOffset = -now / 25; c.beginPath(); c.moveTo(x, y); for (const p of detour(this.land, [x, y], [[u.cx, u.cy]])) c.lineTo(...p); c.stroke(); c.restore(); this.arrow({ x: u.cx, y: u.cy }, r.path, '#e8a400', { alpha: 0.55, width: 5, dash: [14, 12] }); }
    c.save(); c.strokeStyle = r.side ? hue.body : '#ffd84d'; c.lineWidth = 3; c.globalAlpha = 0.6 + sin(now / 110) * 0.3; c.beginPath(); c.arc(x, y - 3, 27, 0, TAU); c.stroke(); c.restore();
    this.man({ a: atan2(r.vy, r.vx), vx: r.vx, vy: r.vy, swing: 9, hurt: 9, id: r.id }, x, y, 'horse', r.side, 1);
    if (r.purse) { // para kesesi
      c.save(); c.translate(x, y - 32); c.fillStyle = '#ffcf4a'; c.strokeStyle = INK; c.lineWidth = 1.6; c.beginPath(); c.moveTo(-3, -5); c.quadraticCurveTo(-13, 7, 0, 8); c.quadraticCurveTo(13, 7, 3, -5); c.lineTo(6, -10); c.lineTo(-6, -10); c.closePath(); c.fill(); c.stroke(); c.restore(); this.text('₺', x, y - 30, 11, INK, { weight: 800 }); return;
    }
    if (r.oath) return this.pennon(x, y - 14, 0.95, now); // ölümüne diren emri sancakla gider
    c.save(); c.translate(x, y - 31); c.fillStyle = '#fff7dc'; c.strokeStyle = INK; c.lineWidth = 1.4; c.beginPath(); c.roundRect(-9, -6, 18, 12, 2); c.fill(); c.stroke(); c.fillStyle = hue.body; c.beginPath(); c.arc(4, 2, 3, 0, TAU); c.fill(); c.restore();
  }

  shot(s) {
    const { ctx: c } = this, k = s.t / s.time, x = s.x0 + (s.x - s.x0) * k, y = s.y0 + (s.y - s.y0) * k, lift = sin(k * PI) * min(90, hypot(s.x - s.x0, s.y - s.y0) * 0.22);
    if (s.blast) { c.fillStyle = 'rgba(20,34,24,.3)'; c.beginPath(); c.ellipse(x, y, 7, 4, 0, 0, TAU); c.fill(); c.fillStyle = '#1a2029'; c.beginPath(); c.arc(x, y - lift, 6.5, 0, TAU); c.fill(); return; }
    const rise = cos(k * PI) * PI * 0.22 * min(90, 200) / 100, a = atan2(s.y - s.y0 - rise * 60, s.x - s.x0);
    c.strokeStyle = '#33200e'; c.lineWidth = 2; c.beginPath(); c.moveTo(x - cos(a) * 9, y - lift - sin(a) * 9); c.lineTo(x + cos(a) * 9, y - lift + sin(a) * 9); c.stroke();
    c.strokeStyle = SIDES[s.side].body; c.lineWidth = 3; c.beginPath(); c.moveTo(x - cos(a) * 10, y - lift - sin(a) * 10); c.lineTo(x - cos(a) * 6, y - lift - sin(a) * 6); c.stroke();
  }

  stir(c, now) { // zeminin üstünde kıpırdayan: Boğaz'ın kayıkları
    if (this.land.id !== 'bogaz') return;
    for (const [i, lo, hi] of [[0, 205, 312], [1, 588, 695], [2, 15, 62]]) {
      const t = now / 14000 + i * 1.7, y = lo + (hi - lo) * (0.5 + 0.5 * sin(t)), d = cos(t) < 0 ? -1 : 1, x = 800 + 1.3 * 34 * sin(((y - H / 2) / (H / 2)) * PI) + (i - 0.5) * 34, roll = sin(now / 620 + i) * 0.07;
      c.save(); c.translate(x, y); c.rotate(roll); c.strokeStyle = INK; c.lineWidth = 1.8; c.lineJoin = 'round';
      c.strokeStyle = 'rgba(226,240,252,.7)'; c.beginPath(); c.moveTo(-9, -d * 24); c.lineTo(0, -d * 15); c.lineTo(9, -d * 24); c.stroke();
      c.strokeStyle = INK; c.fillStyle = '#9a5b2c'; c.beginPath(); c.moveTo(0, d * 21); c.quadraticCurveTo(12, 0, 7, -d * 15); c.lineTo(-7, -d * 15); c.quadraticCurveTo(-12, 0, 0, d * 21); c.fill(); c.stroke();
      c.fillStyle = '#fff7e2'; c.beginPath(); c.moveTo(0, -20); c.quadraticCurveTo(20, -8, 15, 6); c.lineTo(0, 5); c.closePath(); c.fill(); c.stroke(); c.beginPath(); c.moveTo(0, -25); c.lineTo(0, 9); c.stroke();
      c.restore();
    }
  }
  // Havanın hali: kar, uçuşan yaprak ve kum, ateş böcekleri. Hepsi savaşı örtmeyecek kadar seyrek
  weather(c, now) {
    const { tint } = this.land, { x0, y0, x1, y1 } = this.box, w = x1 - x0, h = y1 - y0, t = now / 1000, wrap = (v, n) => ((v % n) + n) % n;
    if (!['kis', 'guz', 'col', 'orman'].includes(tint)) return;
    c.save();
    if (tint === 'kis') { c.fillStyle = 'rgba(255,255,255,.9)'; c.beginPath(); for (let i = 0; i < 120; i++) { const z = 0.5 + grain(i + 0.3) * 0.9, x = x0 + wrap(grain(i) * w + t * 16 * z + sin(t * 0.8 + i) * 14, w), y = y0 + wrap(grain(i + 40.7) * h + t * 46 * z, h), r = 2.4 * z; c.moveTo(x + r, y); c.arc(x, y, r, 0, TAU); } c.fill(); }
    if (tint === 'guz') for (let i = 0; i < 26; i++) { const z = 0.6 + grain(i + 0.3) * 0.8, x = x0 + wrap(grain(i) * w + t * 62 * z, w), y = y0 + wrap(grain(i + 40.7) * h + t * 17 * z + sin(t * 1.4 + i) * 22, h); c.save(); c.translate(x, y); c.rotate(t * 2 * z + i); c.fillStyle = ['#d9652b', '#e8a32e', '#b8442c'][i % 3]; c.beginPath(); c.ellipse(0, 0, 6, 2.8 * abs(sin(t * 2.2 + i)) + 0.7, 0, 0, TAU); c.fill(); c.restore(); }
    if (tint === 'col') { c.strokeStyle = 'rgba(255,238,196,.5)'; c.lineWidth = 2; c.lineCap = 'round'; c.beginPath(); for (let i = 0; i < 34; i++) { const z = 0.6 + grain(i + 0.3), x = x0 + wrap(grain(i) * w + t * 150 * z, w), y = y0 + grain(i + 40.7) * h + sin(t * 0.7 + i) * 16; c.moveTo(x, y); c.quadraticCurveTo(x + 20 * z, y - 4, x + 42 * z, y); } c.stroke(); }
    if (tint === 'orman') { c.globalCompositeOperation = 'lighter'; const spark = this.glow('214,255,120'); for (let i = 0; i < 30; i++) { const x = x0 + grain(i) * w + sin(t * 0.5 + i * 2) * 40, y = y0 + grain(i + 40.7) * h + cos(t * 0.4 + i) * 26; c.globalAlpha = max(0, sin(t * 1.3 + i * 1.9)) * 0.8; c.save(); c.translate(x, y); this.put(c, spark, 15); c.restore(); } }
    c.restore();
  }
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
  portrait(canvas, type, zoom = 1) {
    const keep = [this.ctx, this.s, this.sheets], dpr = min(2, devicePixelRatio || 1);
    canvas.width = 76 * dpr * zoom; canvas.height = 60 * dpr * zoom;
    this.ctx = canvas.getContext('2d'); this.s = 1.35 * dpr * zoom * ({ elephant: 0.5, bombard: 0.54 }[type] ?? 1); this.sheets = new Map();
    this.ctx.setTransform(this.s, 0, 0, this.s, ({ cannon: 33, bombard: 34 }[type] ?? 31) * dpr * zoom, (type === 'bombard' || type === 'elephant' ? 32 : 36) * dpr * zoom);
    this.man({ a: 0.15, vx: 0, vy: 0, swing: 9, hurt: 9, id: 0 }, 0, 0, type, 0, 1);
    [this.ctx, this.s, this.sheets] = keep;
  }
}
