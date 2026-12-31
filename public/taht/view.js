// Gece finalinin görüntüsü: ışıklar altında meydan, ortada kadife taht, çevrede mahalle.
import { COLORS } from '../shared.js';
import { INK, Scene, ease } from '../parti/scene.js';
import { DASH, FIELD, R, WALLS } from './rules.js';
const { sin, cos, PI, max, min, floor, abs, hypot, ceil } = Math;

const GOLD = '#ffd23f', hash = (i) => ((sin(i * 73.3) * 43758.5) % 1 + 1) % 1, SKINS = ['#e8b98a', '#c98d5c', '#f0cda6', '#a86f45'], SHIRTS = ['#e8607a', '#5a8fd8', '#f2b632', '#5fb98a', '#a98bf5'];
const F = { dash: 1, stun: 2, safe: 4, cool: 8 }, SEAT = WALLS[0];

export default class Meydan extends Scene {
  ghosts = []; cheer = 0; king = null; flight = null; hot = 0;
  fresh(info) { Object.assign(this, { ghosts: [], cheer: 0, king: info.info.king, flight: null, took: false, tossed: false, hot: 0 }); }
  near() { return true; }
  hear(e) {
    const { play } = this.app, mine = e.id === this.my, me = this.my === this.info?.king;
    if (e.type === 'atil') play('th-atil', mine ? 0.9 : 0.35);
    if (e.type === 'carp') play('th-carp', 0.5);
    if (e.type === 'savur') { play('th-savur', mine || me ? 1 : 0.55); this.burst(e.x, e.y, 14, ['#fff', '#d9c8f2'], { speed: 260 }); if (me) { this.tossed = true; this.pop('Savurdun!', e.x, e.y - 48, { size: 28 }); } if (mine) this.shake = 12; }
    if (e.type === 'tas') { play('th-tas', 1); this.hot = 1; this.cheer = 1; this.burst(e.x, e.y, 26, ['#ffd23f', '#e23b4e', '#7fe0ff', '#fff'], { speed: 340, size: 7 }); this.pop(mine ? 'Taş söktün!' : `${this.app.nameOf(e.id)} taş söktü`, e.x, e.y - 58, { size: mine ? 36 : 28, color: GOLD }); if (mine) this.took = true; if (mine || me) this.shake = 14; }
    if (e.type === 'tac') { play('th-tac', 1); this.pop(mine ? 'Taç senin!' : `Yeni birinci: ${this.app.nameOf(e.id)}`, 620, 250, { size: 44, color: GOLD, life: 1.8 }); this.flight = { from: [e.x, e.y], to: e.id, t: 0 }; this.king = null; this.cheer = 2.5; }
    if (e.type === 'kaldi') { play('th-tac', 1); this.cheer = 2.5; this.burst(e.x, e.y, 40, ['#ffd23f', '#fff', '#e23b4e'], { speed: 360, size: 7, life: 1.2 }); this.pop(mine ? 'Tacını korudun!' : 'Taç yerinde kaldı', e.x, e.y - 60, { size: 40, color: GOLD, life: 1.8 }); }
  }
  clue() { return { king: this.my === this.info?.king, took: this.took, tossed: this.tossed }; }
  mood() { const s = this.state; return s ? 0.55 + (s.t < 15 ? 0.25 : 0) + (s.tas < 3 ? 0.2 : 0) : 0.5; }

  paint(g) {
    const X = -600, Y = -520, W = FIELD.w + 1200, H = FIELD.h + 1040; g.fillStyle = '#4a3a63'; g.fillRect(X, Y, W, H); g.lineWidth = 3; g.strokeStyle = '#41335a'; for (let y = Y, i = 0; y < Y + H; y += 46, i++) for (let x = X + (i % 2) * 40; x < X + W; x += 80) { g.fillStyle = ['#524070', '#4e3d6a', '#574576'][floor(hash(x * 0.7 + y) * 3)]; g.fillRect(x, y, 80, 46); g.strokeRect(x, y, 80, 46); }
    // Yaldızlı kadife halı
    const { w, h } = FIELD; g.fillStyle = 'rgba(20,10,32,.35)'; g.beginPath(); g.roundRect(-8, 2, w + 16, h + 16, 60); g.fill(); g.fillStyle = '#8f2440'; g.strokeStyle = INK; g.lineWidth = 6; g.beginPath(); g.roundRect(-14, -14, w + 28, h + 28, 56); g.fill(); g.stroke(); g.strokeStyle = '#e8b93c'; g.lineWidth = 8; g.beginPath(); g.roundRect(8, 8, w - 16, h - 16, 42); g.stroke(); g.lineWidth = 3; g.beginPath(); g.roundRect(26, 26, w - 52, h - 52, 32); g.stroke();
    for (let x = 70; x < w - 40; x += 58) for (const y of [48, h - 48]) { g.fillStyle = '#c4473f'; g.beginPath(); g.moveTo(x, y - 12); g.lineTo(x + 14, y); g.lineTo(x, y + 12); g.lineTo(x - 14, y); g.fill(); }
    g.fillStyle = '#a3304d'; g.beginPath(); g.arc(620, 390, 250, 0, PI * 2); g.fill(); g.strokeStyle = '#e8b93c'; g.lineWidth = 7; g.stroke(); g.lineWidth = 3; g.beginPath(); g.arc(620, 390, 228, 0, PI * 2); g.stroke(); g.fillStyle = '#bb4058'; for (let i = 0; i < 16; i++) { g.save(); g.translate(620, 390); g.rotate((i * PI) / 8); g.beginPath(); g.moveTo(0, -214); g.quadraticCurveTo(24, -180, 0, -140); g.quadraticCurveTo(-24, -180, 0, -214); g.fill(); g.restore(); }
    // Saksılar
    for (const q of WALLS.slice(1)) { const cx = q.x + 30, cy = q.y + 30; g.fillStyle = 'rgba(20,10,32,.35)'; g.beginPath(); g.ellipse(cx + 5, cy + 26, 44, 20, 0, 0, PI * 2); g.fill(); g.fillStyle = '#c9793e'; g.strokeStyle = INK; g.lineWidth = 4; g.beginPath(); g.roundRect(q.x, q.y, 60, 60, 10); g.fill(); g.stroke(); g.fillStyle = '#e39a57'; g.fillRect(q.x + 5, q.y + 5, 50, 10); for (const [dx, dy, r, c] of [[-13, 2, 20, '#2f7d4a'], [14, 0, 21, '#358a52'], [0, -16, 22, '#46a162'], [-3, -20, 9, '#66bd7c']]) { g.fillStyle = c; g.beginPath(); g.arc(cx + dx, cy + dy, r, 0, PI * 2); g.fill(); if (r > 10) g.stroke(); } }
    // Taht
    const { x, y } = SEAT; g.fillStyle = 'rgba(20,10,32,.4)'; g.beginPath(); g.ellipse(620, 446, 84, 22, 0, 0, PI * 2); g.fill(); g.strokeStyle = INK; g.lineWidth = 5; g.fillStyle = '#e8b93c'; g.beginPath(); g.moveTo(x + 6, y + 70); g.lineTo(x + 6, y - 22); g.quadraticCurveTo(620, y - 78, x + 114, y - 22); g.lineTo(x + 114, y + 70); g.closePath(); g.fill(); g.stroke(); g.fillStyle = '#a3203f'; g.beginPath(); g.moveTo(x + 22, y + 60); g.lineTo(x + 22, y - 12); g.quadraticCurveTo(620, y - 54, x + 98, y - 12); g.lineTo(x + 98, y + 60); g.closePath(); g.fill(); g.stroke(); g.fillStyle = '#7d1530'; for (const [a, b] of [[44, 4], [76, 4], [60, -14], [60, 24]]) { g.beginPath(); g.arc(x + a, y + b, 4, 0, PI * 2); g.fill(); } g.fillStyle = '#c4304f'; g.beginPath(); g.roundRect(x + 14, y + 44, 92, 44, 12); g.fill(); g.stroke(); g.fillStyle = '#e8b93c'; for (const s of [0, 1]) { g.beginPath(); g.roundRect(x + s * 98, y + 32, 22, 78, 9); g.fill(); g.stroke(); } g.beginPath(); g.roundRect(x + 14, y + 84, 92, 24, 6); g.fill(); g.stroke();
  }
  // Çevrede mahalleli, üstte ampul dizisi
  crowd(c) {
    for (let i = 0; i < 44; i++) { const s = i % 2, x = -30 + (floor(i / 2) / 22) * (FIELD.w + 90) + hash(i) * 20, y = (s ? FIELD.h + 66 : -58) + (hash(i + 3) - 0.5) * 24, up = abs(sin(this.now * (3 + hash(i) * 2) + i)) * (3 + min(1, this.cheer) * 24); c.fillStyle = 'rgba(20,10,32,.35)'; c.beginPath(); c.ellipse(x, y + 30, 18, 7, 0, 0, PI * 2); c.fill(); c.fillStyle = SHIRTS[i % 5]; c.strokeStyle = INK; c.lineWidth = 3.5; c.beginPath(); c.roundRect(x - 15, y + 8 - up, 30, 22, 8); c.fill(); c.stroke(); this.ball(x, y - 4 - up, 16, SKINS[i % 4], { look: s ? -PI / 2 : PI / 2, shadow: false, mood: this.cheer > 0.3 ? 'o' : '', line: 3.5 }); }
  }
  lights(c) { for (const y of [-6, FIELD.h + 6]) for (let i = 0; i <= 26; i++) { const x = (i / 26) * FIELD.w, on = 0.55 + 0.45 * sin(this.now * 3 + i * 1.7), col = ['#ffe39a', '#ff9d7a', '#9fe8c8'][i % 3]; c.fillStyle = col; c.globalAlpha = 0.18 * on; c.beginPath(); c.arc(x, y, 20, 0, PI * 2); c.fill(); c.globalAlpha = 0.5 + on * 0.5; c.beginPath(); c.arc(x, y, 6, 0, PI * 2); c.fill(); c.globalAlpha = 1; } }
  // Taç; taşlar söküldükçe yuvaları boş kalır
  crown(c, x, y, r, k = 1, turn = 0) {
    c.save(); c.translate(x, y); c.rotate(turn); c.scale(r / 26, r / 26); c.fillStyle = GOLD; c.strokeStyle = INK; c.lineWidth = 3; c.beginPath(); c.moveTo(-22, 8); c.lineTo(-27, -17); c.lineTo(-12, -6); c.lineTo(0, -26); c.lineTo(12, -6); c.lineTo(27, -17); c.lineTo(22, 8); c.closePath(); c.fill(); c.stroke(); for (const [i, q] of [[0, -13], [1, 0], [2, 13]]) { c.fillStyle = k * 3 > i ? ['#e23b4e', '#38b6e8', '#e23b4e'][i] : '#8a6a1e'; c.beginPath(); c.arc(q, 0, 4.2, 0, PI * 2); c.fill(); c.lineWidth = 1.6; c.stroke(); } c.restore();
  }

  draw(now, dt) {
    const { box, me } = this, z = min(box.w / (FIELD.w + 70), box.h / (FIELD.h + 150)); this.state = now.hal[0]; this.cheer = max(0, this.cheer - dt * 0.7); this.hot = max(0, this.hot - dt * 2);
    if (z > 0.44 || !me) this.fit({ x: -35, y: -95, w: FIELD.w + 70, h: FIELD.h + 175 }, 0); else this.follow(me.x, me.y, FIELD, max(0.5, min(0.66, box.h / 900)), dt, 5);
    this.world((c) => {
      c.fillStyle = '#4a3a63'; c.fillRect(-4000, -4000, 9600, 9000); this.ground('meydan', { x: -600, y: -520, w: FIELD.w + 1200, h: FIELD.h + 1040 }, (g) => this.paint(g), min(1.25, max(0.6, this.cam.z * this.k))); this.crowd(c); this.lights(c);
      this.ghosts = this.ghosts.filter((q) => (q.t += dt) < 0.25); for (const q of this.ghosts) { c.globalAlpha = 0.35 * (1 - q.t / 0.25); c.fillStyle = q.color; c.beginPath(); c.arc(q.x, q.y, R, 0, PI * 2); c.fill(); } c.globalAlpha = 1;
      if (me) { c.strokeStyle = '#fff'; c.lineWidth = 4; c.setLineDash([12, 9]); c.lineDashOffset = -this.now * 26; c.beginPath(); c.ellipse(me.x, me.y + R * 0.6, R * 1.6, R * 0.95, 0, 0, PI * 2); c.stroke(); c.setLineDash([]); if (!me.cool && !me.stun) { c.save(); c.translate(me.x + cos(me.yon) * 58, me.y + sin(me.yon) * 58); c.rotate(me.yon); c.fillStyle = GOLD; c.beginPath(); c.moveTo(12, 0); c.lineTo(-7, 10); c.lineTo(-7, -10); c.fill(); c.restore(); } }
      const list = now.men.map((m) => (this.crew[m.i]?.id === this.my && me ? { ...m, x: me.x, y: me.y, a: me.yon, mine: true, f: (me.dash > 0 ? 1 : 0) | (m.f & 14) } : m)).sort((a, b) => a.y - b.y); for (const m of list) this.man(c, m); if (this.flight) this.fly(c, list, dt); this.drift(dt); this.shouts();
    }); if (!me || this.my !== this.king) { const k = now.men.find((m) => this.crew[m.i]?.id === this.king); if (k) this.edge(k.x, k.y, GOLD, 'Taç'); } this.hud(now);
  }
  man(c, m) {
    const p = this.crew[m.i]; if (!p) return; const king = p.id === this.king, hex = COLORS[p.color].hex, wob = m.f & F.stun ? sin(this.now * 26) * 0.25 : 0; if (m.f & F.dash) this.ghosts.push({ x: m.x, y: m.y, t: 0, color: hex }); this.shadow(m.x, m.y, R, 0.35); c.globalAlpha = m.f & F.safe && floor(this.now * 10) % 2 ? 0.55 : 1;
    if (king) { const g = 0.35 + 0.15 * sin(this.now * 4); c.fillStyle = `rgba(255,210,63,${g})`; c.beginPath(); c.arc(m.x, m.y, R + 14, 0, PI * 2); c.fill(); c.fillStyle = '#c4304f'; c.strokeStyle = INK; c.lineWidth = 3; c.save(); c.translate(m.x, m.y); c.rotate(m.a + PI); c.beginPath(); c.moveTo(6, -R * 0.8); c.quadraticCurveTo(R + 24, -R * 0.9 + sin(this.now * 9) * 4, R + 26, sin(this.now * 9) * 5); c.quadraticCurveTo(R + 24, R * 0.9 + sin(this.now * 9) * 4, 6, R * 0.8); c.closePath(); c.fill(); c.stroke(); c.restore(); }
    this.ball(m.x, m.y, R, hex, { look: m.a, shadow: false, mood: m.f & F.stun ? 'x' : '', turn: wob, line: 3 }); if (king) this.crown(c, m.x, m.y - R * 0.98, R * 0.95, this.state.tas / (this.info?.max || 1), wob);
    if (m.f & F.stun) for (let i = 0; i < 3; i++) { const a = this.now * 5 + (i * PI * 2) / 3; c.fillStyle = GOLD; c.beginPath(); c.arc(m.x + cos(a) * R, m.y - R - 6 + sin(a) * 7, 4.5, 0, PI * 2); c.fill(); c.lineWidth = 1.5; c.stroke(); }
    c.globalAlpha = 1; if (m.mine && this.me.cool > 0) this.dial(m.x, m.y, R + 9, 1 - this.me.cool / [DASH.cool, DASH.king, DASH.duel][this.me.lider], 'rgba(255,210,63,.9)', 'rgba(28,20,40,.35)', 4);
    this.text(p.name, m.x, m.y + R + 20, max(20, 11 / this.cam.z), { w: 5, color: m.mine ? '#ffe066' : '#fff' });
  }
  // Taç yeni sahibine uçar
  fly(c, list, dt) { const f = this.flight, to = list.find((m) => this.crew[m.i]?.id === f.to); f.t = min(1, f.t + dt * 0.9); if (!to) return; const k = f.t * f.t * (3 - 2 * f.t), x = f.from[0] + (to.x - f.from[0]) * k, y = f.from[1] - R + (to.y - f.from[1]) * k; this.crown(c, x, y - sin(k * PI) * 170, R * (1 + sin(k * PI) * 0.8), 1, k * PI * 4); if (f.t >= 1) { this.king = f.to; this.flight = null; this.burst(to.x, to.y - 20, 40, ['#ffd23f', '#fff', '#e23b4e'], { speed: 360, size: 7, life: 1.2 }); } }

  // Üstte süre ve taşlar, altında tacın varisi
  hud(now) {
    if (!this.live) return; const { box, c } = this, s = this.state, most = this.info?.max ?? s.tas, k = min(1, box.w / 620), x = box.x + box.w / 2, y = box.y + 6, w = (96 + most * 25) * k, left = x - w / 2, end = s.t < 10.5 && s.t > 0;
    this.plate(left, y, w, 46 * k, '#3a2358', { r: 10 }); this.text(String(ceil(s.t)), left + 42 * k, y + 24 * k, (end ? 38 + 4 * sin(this.now * 12) : 34) * k, { color: end ? '#ff8a7a' : '#fff' });
    for (let i = 0; i < most; i++) { const gx = left + (92 + i * 25) * k, gy = y + 23 * k, on = i < s.tas, r = (i === s.tas && this.hot ? 10 + this.hot * 8 : 10) * k; c.fillStyle = on ? (i % 2 ? '#38b6e8' : '#e23b4e') : 'rgba(255,255,255,.14)'; c.strokeStyle = on ? '#fff' : 'rgba(255,255,255,.3)'; c.lineWidth = 2; c.beginPath(); c.moveTo(gx, gy - r); c.lineTo(gx + r * 0.85, gy); c.lineTo(gx, gy + r); c.lineTo(gx - r * 0.85, gy); c.closePath(); c.fill(); c.stroke(); }
    const heir = this.crew[s.varis - 1], mine = this.my === this.info?.king, text = heir ? heir.id === this.my ? 'Taşlar biterse taç senin' : `En çok taş söken: ${heir.name}` : mine ? 'Tacını koru' : 'Atıl, taş sök'; this.text(text, x, y + 68 * k, 22 * k, { color: heir?.id === this.my ? '#ffe066' : '#fff' });
  }
}
