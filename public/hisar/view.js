// Gece kuşatmasının çizimi: meşale ışığında bir kale, karanlıkta yalnızca ateşi görünen düşman. Top askerler FERMAN'ın çizimidir.
import { SIDES, View } from '../ferman/view.js';
import { TROOPS } from '../ferman/war.js';
import { grain, scatter } from '../ferman/scenery.js';
import { drop, guard } from '../vault.js';
import { CX, CY, DOOR, GAP, H, THICK, TOWER, W, probe, spot } from './keep.js';
import { FLAG } from './siege.js';
const { PI, cos, sin, hypot, atan2, min, max, floor, ceil, round, abs } = Math, TAU = PI * 2;
const INK = '#1c1522', calm = matchMedia('(prefers-reduced-motion: reduce)');
const hex = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)), shade = (c, k) => `rgb(${hex(c).map((v) => round(k < 0 ? v * (1 + k) : v + (255 - v) * k))})`;
export const hueOf = (color, name = '') => ({ name, body: color, deep: shade(color, -0.42), pale: shade(color, 0.72) });
export const FOE = { name: 'Düşman', body: '#cfc6b4', deep: '#5c2620', pale: '#d9503e' }; // kül rengi, hiçbir oyuncu rengine benzemez

// Gecenin rengi: akşam moru, gece yarısı, şafağın önü, gün. [an, renk, koyuluk]
const SKY = [[0, [58, 26, 74], 0.66], [0.22, [18, 14, 48], 0.8], [0.55, [5, 9, 30], 0.88], [0.8, [16, 34, 78], 0.78], [0.92, [96, 74, 112], 0.5], [1, [255, 176, 104], 0.1]];
export function sky(k) {
  let i = 1; while (i < SKY.length - 1 && SKY[i][0] < k) i++;
  const [a, ca, da] = SKY[i - 1], [b, cb, db] = SKY[i], f = max(0, min(1, (k - a) / (b - a)));
  return { rgb: ca.map((v, j) => round(v + (cb[j] - v) * f)), dark: da + (db - da) * f };
}

const NEAR = 0.78; // dik ekranda kale enine göre yaklaşır, iki yandaki boş ova kesilir
export class Ramparts extends View {
  constructor(canvas) { super(canvas); this.tone = { shadow: true, gloss: false, line: 2, ink: INK }; this.fires = 1; }
  get bare() { return '#2c2a26'; }

  // View'daki gibi, ama kalenin kendi dünyasında
  *stage(cssW, cssH, pad = { l: 0, r: 0, t: 0, b: 0 }) {
    const dpr = min(2, devicePixelRatio || 1), w = round(cssW * dpr), h = round(cssH * dpr), size = `${w}x${h}/${pad.l},${pad.r},${pad.t},${pad.b}/${this.keep.n}/${this.tints}`;
    if (size === this.size) return;
    const iw = cssW - pad.l - pad.r, ih = cssH - pad.t - pad.b, k = cssH > cssW ? iw / (W * NEAR) : min(iw / W, ih / H), next = Object.assign(Object.create(this), { size, w, h, sheets: new Map(), s: k * dpr, px: 1 / k, ox: (pad.l + (iw - W * k) / 2) * dpr, oy: (pad.t + (ih - H * k) / 2) * dpr });
    next.box = { x0: -next.ox / next.s, y0: -next.oy / next.s, x1: (w - next.ox) / next.s, y1: (h - next.oy) / next.s };
    next.ground = next.layer();
    yield* next.paintGround(next.ground.getContext('2d'));
    drop(this.ground); Object.assign(this, next); this.restain();
  }

  // --- zemin: kırlar, avlu, sur ---------------------------------------------------------------

  *paintGround(c) {
    const { box, keep } = this, out = (x, y) => probe(keep, x, y).s, shape = (d, dy = 0) => { c.beginPath(); for (const [x, y] of keep.posts) { const l = hypot(x - CX, y - CY); c.lineTo(x + ((x - CX) / l) * d, y + ((y - CY) / l) * d + dy); } c.closePath(); };
    c.lineJoin = c.lineCap = 'round';
    c.fillStyle = '#7f8658'; c.fillRect(box.x0, box.y0, box.x1 - box.x0, box.y1 - box.y0);
    for (const p of scatter(box, 130, 3)) { c.fillStyle = p.r > 0.5 ? 'rgba(98,108,66,.55)' : 'rgba(150,146,96,.5)'; c.beginPath(); c.ellipse(p.x, p.y, 60 + p.q * 56, 26 + p.r * 28, 0, 0, TAU); c.fill(); }
    yield;
    for (const q of keep.sides) { // kapılara gelen yollar
      const [x, y] = spot(q, 0), [u, v] = spot(q, 900, (grain(q.i + 3) - 0.5) * 260), [a, b] = spot(q, 240, (grain(q.i + 9) - 0.5) * 70);
      for (const [w, color] of [[74, '#8a7a4c'], [62, '#c2ad78'], [40, '#d0bd8a']]) { c.strokeStyle = color; c.lineWidth = w; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(a, b, u, v); c.stroke(); }
    }
    shape(64); c.fillStyle = 'rgba(150,126,82,.75)'; c.fill(); shape(48); c.fillStyle = 'rgba(176,152,104,.8)'; c.fill(); // surun dibi çiğnenmiş toprak
    const things = [];
    for (const p of scatter(box, 44, 5)) {
      const s = out(p.x, p.y); if (s < 74) continue;
      if (p.r < 0.34) things.push({ y: p.y, draw: () => this.tuft(c, p.x, p.y, p.q) }); else if (p.r < 0.37 && s > 110) things.push({ y: p.y, draw: () => this.stone(c, p.x, p.y, 9 + p.q * 13) }); else if (s > 190 && p.r > 0.93) things.push({ y: p.y, draw: () => this.bush(c, p.x, p.y, 14 + p.q * 10) });
    }
    for (const p of scatter(box, 74, 11)) { const o = max(-p.x, p.x - W, -p.y, p.y - H); if (o > 26 && p.r < 0.4 + o / 700) things.push({ y: p.y, draw: () => this.cypress(c, p.x, p.y, 44 + p.q * 26) }); }
    things.sort((a, b) => a.y - b.y);
    for (const [i, t] of things.entries()) { t.draw(); if (i % 40 === 0) yield; }
    // Avlu: taş döşeme
    shape(0); c.save(); c.clip(); c.fillStyle = '#cdb88e'; c.fillRect(0, 0, W, H);
    for (let r = 0; r < 12; r++) { const y0 = 92 + r * 40, n = 14 + r * 5; for (let i = 0; i < n; i++) { const g = grain(r * 31 + i * 7.7), a0 = (i / n) * TAU + r * 0.4, a1 = ((i + 1) / n) * TAU + r * 0.4; c.fillStyle = g < 0.3 ? 'rgba(168,140,98,.5)' : g > 0.75 ? 'rgba(232,214,172,.55)' : 'rgba(0,0,0,0)'; c.beginPath(); c.ellipse(CX, CY, y0 + 38, (y0 + 38) * 0.72, 0, a0, a1); c.ellipse(CX, CY, y0, y0 * 0.72, 0, a1, a0, true); c.closePath(); c.fill(); c.strokeStyle = 'rgba(92,68,44,.28)'; c.lineWidth = 1.6; c.stroke(); } }
    c.restore(); yield;
    for (const q of keep.sides) this.carpet(c, q);
    this.dais(c);
    // Sur: önce gölgesi ve yüzü, üstüne yürüyüş yolu
    const band = (dy, fill) => { c.fillStyle = fill; c.beginPath(); for (const d of [THICK / 2 + 3, -THICK / 2 - 3]) { keep.posts.forEach(([x, y], i) => { const l = hypot(x - CX, y - CY), X = x + ((x - CX) / l) * d, Y = y + ((y - CY) / l) * d + dy; i ? c.lineTo(X, Y) : c.moveTo(X, Y); }); c.closePath(); } c.fill('evenodd'); };
    band(26, 'rgba(24,14,24,.3)'); band(17, '#6d5846'); band(9, '#836b54');
    band(0, '#bda684');
    for (const q of keep.sides) { this.course(c, q); this.portal(c, q); }
    for (const [i, [x, y]] of keep.posts.entries()) { this.tower(c, x, y); if (i % 3 === 0) yield; }
  }
  tuft(c, x, y, q) { c.strokeStyle = q > 0.5 ? '#6d7d3e' : '#a5a85e'; c.lineWidth = 2; c.beginPath(); for (const k of [-4, 0, 4]) { c.moveTo(x + k * 0.5, y); c.lineTo(x + k * 1.5, y - 7 - q * 4); } c.stroke(); }
  stone(c, x, y, r) { c.fillStyle = '#8c8577'; c.strokeStyle = INK; c.lineWidth = 1.8; c.beginPath(); c.ellipse(x, y, r, r * 0.68, 0, 0, TAU); c.fill(); c.stroke(); c.fillStyle = 'rgba(230,220,200,.5)'; c.beginPath(); c.ellipse(x - r * 0.25, y - r * 0.22, r * 0.45, r * 0.24, 0, 0, TAU); c.fill(); }
  bush(c, x, y, r) { c.strokeStyle = INK; c.lineWidth = 1.8; for (const [a, b, k] of [[-0.6, 0, 0.7], [0.6, 0.05, 0.66], [0, -0.3, 0.9]]) { c.fillStyle = k > 0.8 ? '#6b8a48' : '#56743c'; c.beginPath(); c.arc(x + a * r, y + b * r, r * k, 0, TAU); c.fill(); c.stroke(); } }
  cypress(c, x, y, h) { c.fillStyle = 'rgba(24,18,26,.25)'; c.beginPath(); c.ellipse(x + 3, y + 2, h * 0.24, h * 0.09, 0, 0, TAU); c.fill(); c.fillStyle = '#3d6545'; c.strokeStyle = INK; c.lineWidth = 2; c.beginPath(); c.moveTo(x, y - h); c.bezierCurveTo(x + h * 0.24, y - h * 0.5, x + h * 0.2, y, x, y); c.bezierCurveTo(x - h * 0.2, y, x - h * 0.24, y - h * 0.5, x, y - h); c.fill(); c.stroke(); }
  carpet(c, q) { // kapının ardındaki nöbet yeri, sahibinin renginde kilim
    const hue = SIDES[2 + q.i]; if (!hue) return;
    c.save(); c.translate(...spot(q, -THICK / 2 - 42)); c.rotate(atan2(q.ty, q.tx));
    c.fillStyle = hue.deep; c.strokeStyle = INK; c.lineWidth = 2; c.beginPath(); c.roundRect(-62, -20, 124, 44, 3); c.fill(); c.stroke();
    c.fillStyle = hue.body; c.fillRect(-55, -14, 110, 32); c.strokeStyle = hue.pale; c.lineWidth = 2.4; c.strokeRect(-49, -9, 98, 22);
    c.fillStyle = hue.pale; for (const x of [-32, 0, 32]) { c.beginPath(); c.moveTo(x, -6); c.lineTo(x + 9, 2); c.lineTo(x, 10); c.lineTo(x - 9, 2); c.closePath(); c.fill(); }
    c.strokeStyle = hue.pale; c.lineWidth = 1.6; c.beginPath(); for (const s of [-1, 1]) for (let y = -17; y <= 21; y += 5) { c.moveTo(s * 62, y); c.lineTo(s * 69, y); } c.stroke();
    c.restore();
  }
  dais(c) { // sancağın yükseltisi
    c.save(); c.translate(CX, CY); c.fillStyle = 'rgba(40,24,30,.28)'; c.beginPath(); c.ellipse(0, 9, FLAG + 5, (FLAG + 5) * 0.8, 0, 0, TAU); c.fill();
    const star = (r, fill, line) => { c.beginPath(); for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU, d = i % 2 ? r * 0.83 : r; c.lineTo(cos(a) * d, sin(a) * d * 0.82); } c.closePath(); c.fillStyle = fill; c.fill(); c.strokeStyle = line; c.lineWidth = 2.4; c.stroke(); };
    star(FLAG, '#a98a5c', INK); star(FLAG * 0.86, '#e2cd9e', '#7a5b36'); star(FLAG * 0.56, '#b8552f', '#7a2c18'); star(FLAG * 0.4, '#e8bd55', '#7a5b36'); c.restore();
  }
  course(c, q) { // yürüyüş yolunun taşları ve mazgallar
    const a = atan2(q.ty, q.tx), len = q.half * 2;
    c.save(); c.translate(q.x, q.y); c.rotate(a); // x: sur boyunca, eksi y: dışarısı
    c.strokeStyle = 'rgba(88,64,46,.4)'; c.lineWidth = 1.5; c.beginPath(); for (const [y, off] of [[-7, 0], [6, 14]]) { c.moveTo(-len / 2, y); c.lineTo(len / 2, y); for (let x = -len / 2 + off; x < len / 2; x += 29) { c.moveTo(x, y); c.lineTo(x, y + 13); } } c.stroke();
    c.strokeStyle = INK; c.lineWidth = 2.4; for (const y of [-THICK / 2 - 1, THICK / 2 + 1]) { c.beginPath(); c.moveTo(-len / 2, y); c.lineTo(len / 2, y); c.stroke(); }
    const n = floor(len / 23); for (let i = 0; i <= n; i++) { const x = -len / 2 + (i + 0.5) * (len / (n + 1)); if (abs(x) < DOOR / 2 + 4) continue; c.fillStyle = grain(i * 3.3 + q.i) > 0.5 ? '#d8c4a0' : '#cbb58f'; c.strokeStyle = INK; c.lineWidth = 1.7; c.beginPath(); c.rect(x - 7, -THICK / 2 - 5, 14, 10); c.fill(); c.stroke(); }
    c.restore();
  }
  portal(c, q) { // kapının açıklığı: eşik ve iki yandaki söve
    c.save(); c.translate(q.x, q.y); c.rotate(atan2(q.ty, q.tx));
    c.fillStyle = '#6a5238'; c.fillRect(-DOOR / 2, -THICK / 2 - 5, DOOR, THICK + 28); c.strokeStyle = 'rgba(30,18,16,.5)'; c.lineWidth = 1.6; c.beginPath(); for (let y = -THICK / 2; y < THICK / 2 + 20; y += 9) { c.moveTo(-DOOR / 2, y); c.lineTo(DOOR / 2, y); } c.stroke();
    for (const s of [-1, 1]) { c.fillStyle = '#8f765a'; c.strokeStyle = INK; c.lineWidth = 2.2; c.beginPath(); c.rect(s * (DOOR / 2 + 7) - 9, -THICK / 2 - 9, 18, THICK + 18); c.fill(); c.stroke(); c.fillStyle = '#dcc9a4'; c.beginPath(); c.rect(s * (DOOR / 2 + 7) - 6, -THICK / 2 - 6, 12, THICK + 12); c.fill(); }
    c.restore();
  }
  tower(c, x, y) {
    c.fillStyle = 'rgba(24,14,24,.3)'; c.beginPath(); c.ellipse(x + 2, y + 26, TOWER + 7, TOWER + 3, 0, 0, TAU); c.fill();
    c.strokeStyle = INK; c.lineWidth = 2.6; c.fillStyle = '#6d5846'; c.beginPath(); c.arc(x, y + 15, TOWER + 5, 0, TAU); c.fill(); c.stroke();
    c.fillStyle = '#c4ae8a'; c.beginPath(); c.arc(x, y, TOWER + 5, 0, TAU); c.fill(); c.stroke();
    for (let i = 0; i < 12; i++) { c.save(); c.translate(x, y); c.rotate((i / 12) * TAU); c.fillStyle = i % 2 ? '#d8c4a0' : '#cbb58f'; c.lineWidth = 1.7; c.beginPath(); c.rect(TOWER - 6, -6, 12, 12); c.fill(); c.stroke(); c.restore(); }
    c.fillStyle = '#8f765a'; c.lineWidth = 2; c.beginPath(); c.arc(x, y, TOWER - 11, 0, TAU); c.fill(); c.stroke();
    c.fillStyle = '#3a2f33'; c.beginPath(); c.arc(x, y, 10, 0, TAU); c.fill(); c.stroke();
  }

  // --- kıpırdayanlar -----------------------------------------------------------------------------

  door(g, q, now) { // iki kanatlı kapı, üstünde kazan
    const { ctx: c } = this, shake = g.hurt < 0.18 && !calm.matches ? sin(now / 12) * 2.6 * (1 - g.hurt / 0.18) : 0, swing = g.k * 1.75, wound = 1 - g.hp / g.max;
    c.save(); c.translate(q.x + q.nx * -shake, q.y + q.ny * -shake); c.rotate(atan2(q.ty, q.tx));
    if (g.broken) { // sur kapıyla birlikte çökmüş: çiğnenmiş toprak, iki yanda moloz
      const jag = (s) => { for (let i = 0; i <= 6; i++) c.lineTo(s * (GAP / 2 + (i % 2 ? 9 : -3) + grain(g.i * 7 + i * 2.3 + s) * 7), (s > 0 ? -1 : 1) * (THICK / 2 + 9 - i * 8.4) + (s > 0 ? 0 : 14)); };
      c.fillStyle = '#b59a6c'; c.strokeStyle = INK; c.lineWidth = 2.4; c.lineJoin = 'round'; c.beginPath(); jag(1); jag(-1); c.closePath(); c.fill(); c.stroke();
      c.fillStyle = 'rgba(96,70,46,.4)'; for (let i = 0; i < 7; i++) { c.beginPath(); c.ellipse((grain(g.i * 3 + i) - 0.5) * GAP * 0.8, (grain(i * 5 + g.i) - 0.3) * 40, 13, 6, 0, 0, TAU); c.fill(); }
      for (let i = 0; i < 16; i++) { const v = grain(g.i * 11 + i * 4.1), w = grain(g.i + i * 6.7), s = i % 2 ? 1 : -1, k = 5 + v * 7; c.save(); c.translate(s * (GAP / 2 - 4 - w * w * 34), (v - 0.4) * 64); c.rotate(w * 6); c.fillStyle = v > 0.5 ? '#cbb58f' : '#a48d6b'; c.lineWidth = 1.7; c.beginPath(); c.rect(-k, -k * 0.7, k * 2, k * 1.4); c.fill(); c.stroke(); c.restore(); }
      for (let i = 0; i < 9; i++) { const v = grain(g.i * 9 + i * 3.1), w = grain(g.i * 5 + i * 7.3); c.save(); c.translate((v - 0.5) * DOOR * 1.25, (w - 0.35) * 50); c.rotate(v * 6); c.fillStyle = i % 2 ? '#7a4a24' : '#94602f'; c.strokeStyle = INK; c.lineWidth = 1.5; c.beginPath(); c.moveTo(-11 - w * 8, -4); c.lineTo(9 + v * 9, -5); c.lineTo(14 + v * 6, 1); c.lineTo(8, 5); c.lineTo(-13, 4); c.closePath(); c.fill(); c.stroke(); c.restore(); }
    }
    else for (const s of [-1, 1]) {
      c.save(); c.translate(s * DOOR / 2, -4); c.rotate(-s * swing); c.scale(-s, 1); // x: menteşeden ortaya
      c.fillStyle = 'rgba(16,8,12,.35)'; c.fillRect(0, 2, DOOR / 2, 14);
      c.fillStyle = '#8a5528'; c.strokeStyle = INK; c.lineWidth = 2; c.beginPath(); c.rect(0, -7, DOOR / 2 - 0.5, 14); c.fill(); c.stroke();
      c.strokeStyle = '#5b3416'; c.lineWidth = 1.4; c.beginPath(); for (const x of [9, 18, 27]) { c.moveTo(x, -6); c.lineTo(x, 6); } c.stroke();
      c.fillStyle = g.max > 250 ? '#c9d0d6' : '#4c4a52'; for (const x of [4, 14.5, 25]) c.fillRect(x - 1.8, -7.6, g.max > 250 ? 6 : 3.6, 15.2);
      if (wound > 0.15) { c.strokeStyle = '#1b0f0a'; c.lineWidth = 2; c.beginPath(); for (let i = 0; i < wound * 7; i++) { const v = grain(i * 5.7 + s + g.i * 3) * 30; c.moveTo(v, -7); c.lineTo(v + 4, -1); c.lineTo(v - 1, 2); c.lineTo(v + 3, 7); } c.stroke(); }
      c.restore();
    }
    c.restore();
  }
  pot(g, q, now) {
    const { ctx: c } = this, [x, y] = spot(q, THICK / 2 - 1), k = g.pot.load, r = 12.5 * (g.pot.r > 70 ? 1.2 : 1), full = k >= 1;
    c.save(); c.translate(x, y);
    c.fillStyle = '#2b2730'; c.strokeStyle = INK; c.lineWidth = 2.2; c.beginPath(); c.arc(0, 0, r, 0, TAU); c.fill(); c.stroke();
    c.fillStyle = '#17121a'; c.beginPath(); c.arc(0, 0, r * 0.76, 0, TAU); c.fill();
    c.fillStyle = full ? '#ff8a2a' : '#8c4a22'; c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, r * 0.7, -PI / 2, -PI / 2 + TAU * k); c.closePath(); c.fill();
    if (full) { c.fillStyle = '#ffd98a'; for (let i = 0; i < 3; i++) { const t = (now / 700 + i / 3) % 1; c.globalAlpha = 1 - t; c.beginPath(); c.arc(cos(i * 2.4) * r * 0.36, sin(i * 2.4) * r * 0.36, 1.2 + t * 2.6, 0, TAU); c.fill(); } }
    c.restore();
  }
  pool(p) { // dökülen zift
    const { ctx: c } = this, grow = min(1, p.t / 0.22), fade = p.t > 4 ? 1 - (p.t - 4) / 2 : 1;
    c.save(); c.translate(p.x, p.y); c.globalAlpha = 0.86 * fade;
    const blob = (r, fill, seed) => { c.fillStyle = fill; c.beginPath(); for (let i = 0; i <= 22; i++) { const a = (i / 22) * TAU, d = r * grow * (0.86 + 0.16 * sin(a * 3 + seed) + 0.07 * sin(a * 7 + seed * 2)); c.lineTo(cos(a) * d, sin(a) * d * 0.86); } c.closePath(); c.fill(); };
    blob(p.r, '#1a1013', p.x); c.globalAlpha = max(0, 0.75 - p.t / 3.4) * fade; blob(p.r * 0.8, '#d2521a', p.x + 1); blob(p.r * 0.48, '#ffb347', p.x + 2);
    c.restore();
  }
  flag(k, now, threat) { // sancak: düşman avluya girdikçe direğinden aşağı kayar
    const { ctx: c } = this, tall = 128, y = -tall + 8 + (1 - k) * (tall - 52), wave = calm.matches ? 0 : 1, shake = threat && wave ? sin(now / 60) * 1.4 : 0;
    c.save(); c.translate(CX, CY); c.fillStyle = 'rgba(20,10,18,.35)'; c.beginPath(); c.ellipse(4, 4, 18, 8, 0, 0, TAU); c.fill();
    c.strokeStyle = INK; c.lineWidth = 8.5; c.lineCap = 'round'; c.beginPath(); c.moveTo(0, 0); c.lineTo(0, -tall); c.stroke(); c.strokeStyle = '#9a6a34'; c.lineWidth = 5; c.stroke();
    c.fillStyle = '#e8bd55'; c.strokeStyle = INK; c.lineWidth = 2; c.beginPath(); c.arc(0, -tall - 5, 6.5, 0, TAU); c.fill(); c.stroke();
    c.translate(shake, y); c.lineJoin = 'round'; c.beginPath(); c.moveTo(3, 0);
    for (let i = 1; i <= 8; i++) c.lineTo(3 + i * 9.4, sin(now / 210 - i * 0.7) * i * 0.62 * wave); c.lineTo(66, 21 + sin(now / 210 - 5) * 4 * wave);
    for (let i = 8; i >= 0; i--) c.lineTo(3 + i * 9.4, 42 + sin(now / 210 - i * 0.7) * i * 0.62 * wave); c.closePath();
    c.fillStyle = '#e8b23a'; c.strokeStyle = INK; c.lineWidth = 2.6; c.fill(); c.stroke();
    c.save(); c.translate(32, 21 + sin(now / 210 - 2.4) * 1.8 * wave); c.fillStyle = '#a32b1c'; c.beginPath(); for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU, d = i % 2 ? 10.5 : 14; c.lineTo(cos(a) * d, sin(a) * d); } c.closePath(); c.fill(); c.fillStyle = '#ffe9b0'; c.beginPath(); c.arc(0, 0, 5, 0, TAU); c.fill(); c.restore();
    c.restore();
  }
  fire(x, y, k, now, seed) {
    const { ctx: c } = this, f = calm.matches ? 1 : 0.88 + sin(now / 70 + seed * 3) * 0.1 + sin(now / 31 + seed) * 0.05;
    c.save(); c.translate(x + (calm.matches ? 0 : sin(now / 110 + seed) * 1.2 * k), y);
    for (const [s, color] of [[1, '#ff7a1e'], [0.66, '#ffc04a'], [0.34, '#fff4cf']]) { c.fillStyle = color; c.beginPath(); c.moveTo(0, -27 * s * f * k); c.bezierCurveTo(9 * s * k, -11 * s * k, 7.5 * s * k, 4 * s * k, 0, 5 * s * k); c.bezierCurveTo(-7.5 * s * k, 4 * s * k, -9 * s * k, -11 * s * k, 0, -27 * s * f * k); c.fill(); }
    c.restore();
  }

  man(m, x, y, type, side, alpha) {
    if (type !== 'ram') return super.man(m, x, y, type, side, alpha);
    const { ctx: c } = this, push = m.swing < 0.3 ? sin((m.swing / 0.3) * PI) * 15 : 0; // koçbaşı: tekerlekli çatı altında demir başlı kütük
    c.save(); c.translate(x, y); if (alpha < 1) c.globalAlpha = alpha; c.rotate(m.a); c.lineJoin = 'round';
    c.fillStyle = 'rgba(16,10,18,.35)'; c.beginPath(); c.roundRect(-36, -16, 70, 44, 8); c.fill();
    c.strokeStyle = INK; c.lineWidth = 2; c.fillStyle = '#57391d'; for (const a of [-24, 16]) for (const b of [-22, 15]) { c.beginPath(); c.roundRect(a, b, 14, 7, 3); c.fill(); c.stroke(); }
    c.fillStyle = '#8a5a2c'; c.beginPath(); c.roundRect(-30 + push, -6, 66, 12, 5); c.fill(); c.stroke(); c.fillStyle = '#aab2ba'; c.beginPath(); c.moveTo(34 + push, -9); c.lineTo(48 + push, -5); c.lineTo(48 + push, 5); c.lineTo(34 + push, 9); c.closePath(); c.fill(); c.stroke();
    c.fillStyle = '#7d3a2b'; c.beginPath(); c.roundRect(-32, -18, 50, 36, 4); c.fill(); c.stroke(); c.fillStyle = '#9c4c38'; c.fillRect(-30, -16, 46, 15); c.strokeStyle = 'rgba(28,14,18,.55)'; c.lineWidth = 1.5; c.beginPath(); for (let i = -22; i < 16; i += 11) { c.moveTo(i, -17); c.lineTo(i, 17); } c.moveTo(-32, 0); c.lineTo(18, 0); c.stroke();
    if (m.hurt < 0.1) { c.globalAlpha = 0.5; c.fillStyle = '#fff'; c.beginPath(); c.roundRect(-32, -18, 50, 36, 4); c.fill(); }
    c.restore();
  }

  // --- olaylar -------------------------------------------------------------------------------------

  note(e) {
    const { x, y } = e, any = (k) => (Math.random() - 0.5) * k, add = (q) => this.puffs.push({ t: 0, z: 0, vx: 0, vy: 0, vz: 0, turn: 0, spin: 0, ...q }), was = this.jolt;
    if (e.type === 'boom') { const a = atan2(CY - y, CX - x); add({ kind: 'flash', x: x + cos(a) * 34, y: y + sin(a) * 34, r: 40, life: 0.15 }); for (let i = 0; i < 6; i++) add({ kind: 'smoke', x: x + cos(a) * (24 + i * 7), y: y + sin(a) * (24 + i * 7), vx: cos(a) * 60 + any(20), vy: sin(a) * 60 + any(20), vz: 10, r: 13 + i, life: 1.1 }); return; }
    if (e.type === 'ram') { add({ kind: 'star', x: x + any(8), y: y + any(8), r: e.big ? 22 : 8, turn: any(3), life: 0.18 }); for (let i = 0; i < (e.big ? 7 : 1); i++) add({ kind: 'clod', x, y, z: 5, vx: any(190), vy: any(150), vz: 90 + any(70), r: 2.4, life: 0.8 }); if (e.big) this.dust(x, y, 4, 13); return; }
    if (e.type === 'break') { add({ kind: 'flash', x, y, r: 70, life: 0.2 }); for (let i = 0; i < 24; i++) add({ kind: 'clod', x: x + any(50), y: y + any(20), z: 8, vx: any(360), vy: any(300), vz: 160 + any(160), r: 3 + Math.random() * 3, life: 1.4 }); this.dust(x, y, 14, 24); this.marks.push({ x, y, t: 0, life: 0.6, r: 120, color: '#ffd9a0' }); this.jolt = 6; this.cry('KAPI DÜŞTÜ', x, y, '#ff8a6b'); return; }
    if (e.type === 'pour') { for (let i = 0; i < 16; i++) add({ kind: 'smoke', x: x + any(90), y: y + any(60), vx: any(40), vy: any(26), vz: 40 + any(30), r: 15 + any(8), life: 1 + Math.random() * 0.9 }); for (let i = 0; i < 12; i++) add({ kind: 'spark', x: x + any(80), y: y + any(50), vx: any(200), vy: any(200), life: 0.4 }); if (e.n > 5) this.cry(`${e.n} DÜŞMAN YANDI`, x, y); return; }
    if (e.type === 'call') { const hue = SIDES[2 + e.g]; for (const [t, r] of [[0, 90], [-0.25, 130]]) this.marks.push({ x, y, t, life: 1.1, r, color: hue.body }); return this.cry('YARDIM', x, y, '#fff'); }
    if (e.type === 'bluff') return this.cry('BOŞ MEŞALEYMİŞ', x, y, '#ffd84d');
    if (e.type === 'jam') { if (e.g === this.me) this.cry('KAPI KAPANMIYOR', x, y, '#ffb27a'); return; }
    if (x === undefined) return;
    super.note(e.type === 'death' ? { ...e, side: e.side ? 1 : 2 + (e.by ?? 0) } : e);
    this.jolt = e.type === 'blast' ? min(3, this.jolt) : was; // kılıç kılıca yer sarsılmasın
  }

  // --- her kare --------------------------------------------------------------------------------------

  // scene: { siege, me, chosen (kimlikler), drag, now, dt, mix, night (0 akşam, 1 gün), names }
  draw({ siege, me, chosen, drag, now, dt, mix, night, names, quiet = false }) {
    const { ctx: c, keep } = this, { gates } = siege;
    this.notes = []; this.watch({ shots: siege.shots, men: siege.men }, dt);
    const q = calm.matches ? 0 : (this.jolt *= Math.exp(-dt * 8)) * this.s, sx = q > 0.4 ? sin(now * 0.09) * q : 0, sy = q > 0.4 ? cos(now * 0.13) * q : 0;
    guard(this.ground);
    c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1; c.fillStyle = this.bare; c.fillRect(0, 0, this.w, this.h); c.drawImage(this.ground, sx, sy); c.drawImage(this.stains, sx, sy);
    c.setTransform(this.s, 0, 0, this.s, this.ox + sx, this.oy + sy);
    for (const p of siege.pools) this.pool(p);
    for (const g of gates) this.door(g, keep.sides[g.i], now);
    const at = (m) => [m.px === undefined ? m.x : m.px + (m.x - m.px) * mix, m.py === undefined ? m.y : m.py + (m.y - m.py) * mix], tone = (m) => (m.side ? 1 : 2 + m.u.owner);
    const men = siege.men.filter((m) => m.hp > 0 && m.u.mode !== 'gone' && !m.u.hidden && m.u.live !== undefined).sort((a, b) => a.y - b.y);
    for (const u of siege.units) if (u.live && chosen.has(u.id)) { c.strokeStyle = '#ffe08a'; c.lineWidth = 3.4 * max(1, this.px * 0.7); c.setLineDash([9, 7]); c.lineDashOffset = -now / 40; c.beginPath(); c.ellipse(u.cx, u.cy + 4, 56, 42, 0, 0, TAU); c.stroke(); c.setLineDash([]); }
    for (const m of men) { const [x, y] = at(m); this.man(m, x, y, m.u.type, tone(m), 1); }
    this.flag(siege.flag, now, siege.near?.[1] > 0);
    for (const s of siege.shots) this.shot({ ...s, side: s.side ? 1 : 2 + (s.from.u.owner ?? 0) });
    this.fade(dt);
    for (const g of gates) if (!g.broken) this.pot(g, keep.sides[g.i], now);
    this.dark(siege, now, night);
    this.torches(siege, now, at);
    // Kendi emirlerin ve sayılar gecenin üstünde durur
    for (const u of siege.units) if (u.owner === me && u.live && u.mode === 'march' && u.path.length) this.arrow({ x: u.cx, y: u.cy }, siege.trace(u), '#ffe08a', { alpha: chosen.has(u.id) ? 0.85 : 0.4, width: 5 });
    if (drag) for (const d of drag.lines) this.arrow(d.from, d.path, d.shut ? '#ff9d7a' : '#ffe08a', { alpha: 0.95, width: 7 });
    if (!quiet) for (const g of gates) this.plate(g, keep.sides[g.i], names[g.i], g.i === me, now);
    let n = 0; if (!quiet) for (const u of siege.units) if (u.owner === me && ++n && u.live) this.chip(u, n, chosen.has(u.id), now);
    for (const p of this.cries) { p.t += dt; const k = p.t / 1.7; if (k < 1) { c.globalAlpha = min(1, (1 - k) * 3); this.text(p.text, p.x, p.y - k * 26, 21, p.color, { weight: 800, halo: 'rgba(18,10,20,.92)' }); c.globalAlpha = 1; } }
    this.cries = this.cries.filter((p) => p.t < 1.7);
  }

  // Karanlık: kapıların, burçların ve avlunun ışığı onu deler
  dark(siege, now, night) {
    const { box } = this, k = 0.16 * this.s, w = ceil((box.x1 - box.x0) * k), h = ceil((box.y1 - box.y0) * k), q = (this.veil ??= document.createElement('canvas')), { rgb, dark } = sky(night);
    if (q.width !== w || q.height !== h) Object.assign(q, { width: w, height: h });
    const c = q.getContext('2d'), wob = (i) => (calm.matches ? 1 : 1 + sin(now / 170 + i * 2.1) * 0.012 + sin(now / 67 + i) * 0.008);
    c.setTransform(1, 0, 0, 1, 0, 0); c.globalCompositeOperation = 'source-over'; c.clearRect(0, 0, w, h); c.fillStyle = `rgba(${rgb},${dark})`; c.fillRect(0, 0, w, h);
    c.setTransform(k, 0, 0, k, -box.x0 * k, -box.y0 * k); c.globalCompositeOperation = 'destination-out';
    c.lineJoin = 'round'; c.beginPath(); for (const [x, y] of this.keep.posts) c.lineTo(x, y); c.closePath(); c.fillStyle = c.strokeStyle = 'rgba(0,0,0,.9)'; c.fill(); c.lineWidth = THICK + 26; c.globalAlpha = 0.8; c.stroke(); c.globalAlpha = 1;
    const hole = (x, y, r, a = 1) => { const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, `rgba(0,0,0,${a})`); g.addColorStop(0.6, `rgba(0,0,0,${a * 0.82})`); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); };
    for (const [i, l] of (siege.lamps ?? []).entries()) hole(l.x, l.y, l.r * 1.1 * wob(i));
    for (const p of siege.pools) hole(p.x, p.y, p.r * 2.2, max(0, 1 - p.t / 4));
    for (const u of siege.units) if (u.side && u.live && u.hidden && u.mode !== 'gone') hole(u.cx, u.cy, 40, 0.22); // meşalenin aydınlattığı kadar toprak
    const o = this.ctx; o.globalAlpha = 1; o.drawImage(q, box.x0, box.y0, w / k, h / k);
    // Sıcak ışık
    o.save(); o.globalCompositeOperation = 'lighter'; const glow = this.glow('255,138,46'), warm = min(1, dark * 1.3), put = (x, y, r, a) => { o.globalAlpha = a * warm; o.drawImage(glow, x - r, y - r, r * 2, r * 2); };
    for (const [i, [x, y]] of this.keep.posts.entries()) put(x, y, 128 * wob(i * 3), 0.3); for (const g of siege.gates) put(g.x, g.y, g.lamp * 0.72 * wob(g.i + 5), 0.22); put(CX, CY, 330, 0.14);
    for (const p of siege.pools) put(p.x, p.y, p.r * 1.7, max(0, 0.8 - p.t / 3)); for (const s of siege.shots) if (s.blast) { const f = s.t / s.time; put(s.x0 + (s.x - s.x0) * f, s.y0 + (s.y - s.y0) * f - sin(f * PI) * 60, 26, 0.9); }
    o.restore();
    if (warm > 0.3) for (const [i, [x, y]] of this.keep.posts.entries()) this.fire(x, y + 3, 1, now, i);
  }
  torches(siege, now, at) {
    const { ctx: c } = this, glow = this.glow('255,150,60');
    for (const u of siege.units) {
      if (!u.side || !u.live || u.mode === 'gone' || (u.mode === 'rout' && !u.hidden)) continue;
      const men = u.men.filter((m) => m.hp > 0), n = u.lights ? u.lights.length : !men.length ? 0 : u.type === 'bluff' ? u.torch : min(u.torch, men.length), a = u.a; // lights: karanlıktakinin yalnız ateşi geldi. Askeri kalmayan takım bir kare daha listede durabilir
      for (let i = 0; i < n; i++) {
        let x, y;
        if (u.lights) [x, y] = u.lights[i]; else if (u.type === 'bluff') { const [bx, by] = at(men[i % men.length]), l = ((i % 3) - 1) * 44, d = floor(i / 3) * 26; x = u.cx + (bx - men[i % men.length].x) - sin(a) * l - cos(a) * d; y = u.cy + (by - men[i % men.length].y) + cos(a) * l - sin(a) * d; } else [x, y] = at(men[i ? men.length - 1 : 0]);
        y -= 20 + (calm.matches ? 0 : abs(sin(now / 150 + u.id + i * 1.3)) * 3);
        c.save(); c.globalCompositeOperation = 'lighter'; c.globalAlpha = u.hidden ? 0.6 : 0.3; c.drawImage(glow, x - 34, y - 34, 68, 68); c.restore();
        if (!u.hidden) { c.strokeStyle = '#3a2412'; c.lineWidth = 3; c.beginPath(); c.moveTo(x, y + 15); c.lineTo(x, y); c.stroke(); }
        this.fire(x, y, 0.5, now, u.id * 3 + i);
      }
    }
  }
  plate(g, q, name, mine, now) { // kapının sahibi ve canı
    const { ctx: c } = this, k = max(0.9, this.px), [x, y] = spot(q, -7), hue = SIDES[2 + g.i], part = g.hp / g.max, w = 62 * k, ring = g.bell > 0 && !calm.matches ? sin(now / 45) * 0.09 : 0;
    c.save(); c.translate(x, y); c.rotate(ring);
    this.text(name, 0, 0, mine ? 17 : 15, mine ? '#ffe9a8' : '#fff', { weight: 800, halo: 'rgba(20,12,22,.92)' });
    if (part < 0.995) { c.fillStyle = 'rgba(16,10,18,.9)'; c.beginPath(); c.roundRect(-w / 2 - 2 * k, 10 * k, w + 4 * k, 9 * k, 3 * k); c.fill(); c.fillStyle = g.broken ? '#6b6470' : part > 0.5 ? '#8fdc8a' : part > 0.25 ? '#ffcf4a' : '#ff6f52'; c.fillRect(-w / 2, 12 * k, w * part, 5 * k); }
    c.restore();
    if (g.bell > 0) { const t = (now / 900) % 1; c.save(); c.globalAlpha = 0.85 * (1 - t); c.strokeStyle = hue.body; c.lineWidth = 6; c.beginPath(); c.arc(g.x, g.y, 46 + t * 66, 0, TAU); c.stroke(); c.restore(); }
  }

  chip(u, n, on, now) { // bölüğün tuşu; sarsılınca kızarır
    const { ctx: c } = this, k = max(0.9, this.px), r = 10.5 * k, y = u.cy - (TROOPS[u.type].r > 15 ? 34 : 25) - r, x = u.cx + (u.shaky && !calm.matches ? sin(now / 30) * 2.5 * k : 0), out = u.mode === 'rout';
    c.fillStyle = out ? '#f3f6f5' : u.shaky ? '#ffb21f' : on ? '#ffe08a' : 'rgba(18,14,34,.88)'; c.strokeStyle = on ? '#1c1522' : 'rgba(255,255,255,.8)'; c.lineWidth = 1.8 * k; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); c.stroke();
    this.text(out ? '!' : String(n), x, y + 0.5 * k, 15, out || u.shaky || on ? INK : '#fff', { weight: 800 });
  }
  hail(g, now, left) { // baştaki birkaç saniye: hangi kapı senin
    const { ctx: c } = this, q = this.keep.sides[g.i], [x, y] = spot(q, 96 + (calm.matches ? 0 : abs(sin(now / 260)) * 14)), k = max(1, this.px * 0.8);
    c.save(); c.globalAlpha = min(1, left); c.translate(x, y); c.rotate(atan2(-q.ny, -q.nx)); c.fillStyle = '#ffe08a'; c.strokeStyle = INK; c.lineWidth = 3; c.lineJoin = 'round'; c.beginPath(); c.moveTo(30 * k, 0); c.lineTo(4 * k, -20 * k); c.lineTo(4 * k, -8 * k); c.lineTo(-22 * k, -8 * k); c.lineTo(-22 * k, 8 * k); c.lineTo(4 * k, 8 * k); c.lineTo(4 * k, 20 * k); c.closePath(); c.fill(); c.stroke(); c.restore();
    c.save(); c.globalAlpha = min(1, left); this.text('Senin kapın', ...spot(q, 178), 24, '#ffe08a', { weight: 800, halo: 'rgba(18,10,20,.92)' }); c.restore();
  }

  // Kartlardaki resimler
  picture(canvas, what) {
    if (TROOPS[what]) { SIDES[0] = this.mine; return this.portrait(canvas, what); }
    const dpr = min(2, devicePixelRatio || 1), c = canvas.getContext('2d'), keep = this.ctx; canvas.width = 76 * dpr; canvas.height = 60 * dpr; c.setTransform(dpr, 0, 0, dpr, 38 * dpr, 32 * dpr); c.lineJoin = 'round'; c.lineWidth = 2.4; c.strokeStyle = INK;
    if (what === 'gate') { c.fillStyle = '#c9b48e'; c.beginPath(); c.roundRect(-27, -25, 54, 50, [22, 22, 2, 2]); c.fill(); c.stroke(); c.fillStyle = '#8a5528'; c.beginPath(); c.roundRect(-19, -17, 38, 42, [17, 17, 0, 0]); c.fill(); c.stroke(); c.fillStyle = '#c9d0d6'; for (const y of [-6, 6, 18]) { c.beginPath(); c.rect(-19, y - 3, 38, 5); c.fill(); c.stroke(); } }
    if (what === 'pot') { c.fillStyle = '#ff8a2a'; c.beginPath(); c.ellipse(0, -9, 21, 7, 0, 0, TAU); c.fill(); c.fillStyle = '#35303b'; c.beginPath(); c.moveTo(-24, -9); c.bezierCurveTo(-28, 26, 28, 26, 24, -9); c.ellipse(0, -9, 24, 8, 0, 0, PI); c.closePath(); c.fill(); c.stroke(); c.beginPath(); c.ellipse(0, -9, 24, 8, 0, 0, TAU); c.stroke(); c.strokeStyle = '#d9d2c4'; for (const x of [-10, 2, 12]) { c.beginPath(); c.moveTo(x, -17); c.quadraticCurveTo(x + 5, -21, x, -27); c.stroke(); } }
    if (what === 'lamp') { this.ctx = c; c.fillStyle = '#4c4a52'; c.beginPath(); c.moveTo(-17, 4); c.lineTo(17, 4); c.lineTo(10, 14); c.lineTo(-10, 14); c.closePath(); c.fill(); c.stroke(); c.beginPath(); c.moveTo(-6, 14); c.lineTo(-13, 26); c.moveTo(6, 14); c.lineTo(13, 26); c.stroke(); this.fire(0, 3, 1.15, 0, 1); this.ctx = keep; }
    if (what === 'fill') { SIDES[0] = this.mine; const s = this.s, sheets = this.sheets; this.ctx = c; this.s = 2 * dpr; this.sheets = new Map(); for (const [x, y, t] of [[-20, 4, 'spear'], [20, 4, 'shield'], [0, 9, 'archer']]) { c.save(); c.translate(x, y); this.put(c, this.body(t, 0, 2), 44); c.restore(); } Object.assign(this, { ctx: keep, s, sheets }); }
  }
}
