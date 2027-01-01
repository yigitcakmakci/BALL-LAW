// YAKARTOP'un görüntüsü: iki apartmanın arasında tebeşirle çizilmiş sokak sahası, kaldırımda seyreden mahalle.
import { COLORS } from '../shared.js';
import { INK, Scene, ease } from '../parti/scene.js';
import { BALL, CATCH, FIELD, HOLD, MID, R, SIDE } from './rules.js';
import { lift, size } from './game.js';
const { sin, cos, PI, max, min, floor, abs, hypot, atan2 } = Math;

export const TEAM = ['#ff9d2e', '#19b5a5'];
const calm = matchMedia('(prefers-reduced-motion: reduce)'), hash = (i) => ((sin(i * 73.3) * 43758.5) % 1 + 1) % 1, CHALK = 'rgba(255,255,255,.82)', SKINS = ['#e8b98a', '#c98d5c', '#f0cda6', '#a86f45'], SHIRTS = ['#e8607a', '#5a8fd8', '#f2b632', '#5fb98a', '#a98bf5'];
const F = { out: 1, ball: 2, tut: 4, safe: 8, don: 16, ters: 32, hizli: 64, yavas: 128, dev: 256, cuce: 512, mermi: 1024, kavis: 2048 };

export default class Sokak extends Scene {
  trails = new Map(); knocks = new Map(); lands = new Map(); from = new Map(); caps = []; roll = new Map(); cheer = 0; wide = 0;
  fresh() { this.trails.clear(); this.knocks.clear(); this.lands.clear(); this.caps = []; this.cheer = 0; this.aim = null; }
  near() { return true; }
  hear(e) {
    const { play } = this.app, mine = e.id === this.my || e.to === this.my, k = mine ? 1 : 0.45, name = (id) => this.app.nameOf(id);
    if (e.type === 'at') play(e.hard ? 'yk-mermi' : 'yk-at', k);
    if (e.type === 'vur') { play('yk-vur', mine ? 1 : 0.7); this.burst(e.x, e.y, 18, ['#ffe066', '#fff', '#ff7a5c'], { speed: 300 }); this.knocks.set(e.to, this.now); this.cheer = 1; if (e.to === this.my) this.shake = 12; if (e.id === this.my) this.pop('+2', e.x, e.y - 46, { size: 38, color: '#ffe066' }); }
    if (e.type === 'can') this.drop2(e);
    if (e.type === 'tuttu') { play('yk-tuttu', mine ? 1 : 0.6); this.burst(e.x, e.y, 14, ['#9ff08a', '#fff'], { speed: 220 }); this.pop(e.id === this.my ? 'Tuttun! +3' : `${name(e.id)} tuttu!`, e.x, e.y - 50, { size: 34, color: '#9ff08a' }); this.cheer = 1; if (e.from) this.knocks.set(e.from, this.now); }
    if (e.type === 'cikti') { play(e.id === this.my ? 'lost' : 'yk-cik', 0.6); this.drop2(e); }
    if (e.type === 'indi') { play('yk-duvar', mine ? 0.9 : 0.5); this.lands.set(e.id, this.now); this.burst(e.x, e.y + R * 0.8, 9, ['#c9cdd3', '#8f98a3'], { speed: 190, up: 20 }); if (!this.coda) this.pop(`${name(e.id)} kenarda`, min(FIELD.w - 130, max(130, e.x)), e.y - 44, { size: 26, color: '#ffb0a0', life: 1.8 }); }
    if (e.type === 'bonk') { play('yk-vur', 0.8); this.lands.set(e.id, this.now); this.cheer = 1; }
    if (e.type === 'bitis') this.outro(e);
    if (e.type === 'dondu') { play('yk-don', k); this.pop(`${name(e.id)} döndü`, e.x, e.y - 50, { size: 28, color: '#9ff08a' }); this.burst(e.x, e.y, 14, ['#9ff08a', '#fff']); }
    if (e.type === 'duvar') play('yk-duvar', 0.1 + e.v * 0.05);
    if (e.type === 'al' && e.id === this.my) play('yk-al', 0.6);
    if (e.type === 'tut' && e.id === this.my) play('yk-bos', 0.4);
    if (e.type === 'yeni') { play('yk-don', 0.5); this.pop('Bir top daha!', e.x, e.y - 40, { size: 30, color: '#ffe066' }); }
    if (e.type === 'puan') this.pop(e.n > 0 ? '+1' : '-1', e.x, e.y - 40, { size: 30, color: e.n > 0 ? '#9ff08a' : '#ff9d8a' });
  }
  drop2(e) { const p = this.crew.find((q) => q.id === e.id); this.caps.push({ x: e.x, y: e.y - 20, vx: e.a === undefined ? (Math.random() - 0.5) * 300 : cos(e.a / 100) * 230, vy: -260, y0: e.y + 16, a: 0, team: p?.team ?? 0, t: 0 }); }
  clue() { const { me } = this; return { ball: !!me?.ball, out: !!me?.out && !this.coda, threw: this.threw, caught: this.tried }; }
  mood() { const n = this.last?.filter((m) => !(m.f & F.out)).length ?? 9; return 0.45 + (n < 4 ? 0.3 : 0) + (this.last && this.me && !this.me.ball ? 0.1 : 0); }
  // Fare neredeyse oraya; dokunmatikte yürüdüğün yöndeki en yakın rakibe nişan alır
  read({ x, y, act, mouse }) {
    const { me } = this; if (!me) return {}; if (me.ball && act) this.threw = true; if (act & 64) this.tried = true; let a;
    if (mouse.seen && !mouse.touch) { const [wx, wy] = this.toWorld(mouse.x, mouse.y); a = atan2(wy - me.y, wx - me.x); } else { const way = x || y ? atan2(y, x) : null, foe = (this.last ?? []).filter((m) => this.crew[m.i]?.team !== me.team && !(m.f & F.out)).map((m) => { const q = atan2(m.y - me.y, m.x - me.x), off = way === null ? 0 : abs(Math.atan2(sin(q - way), cos(q - way))); return { q, s: hypot(m.x - me.x, m.y - me.y) + off * 260 }; }).sort((p, q) => p.s - q.s)[0]; a = foe?.q ?? (me.team ? PI : 0); }
    return { a: (this.aim = a), act: act & 128 && !me.ball ? act & ~128 : act };
  }

  paint(g) {
    const X = -520, Y = -420, W = FIELD.w + 1040, H = FIELD.h + 840; g.fillStyle = '#5b6470'; g.fillRect(X, Y, W, H); for (let i = 0; i < 900; i++) { g.fillStyle = i % 2 ? 'rgba(255,255,255,.05)' : 'rgba(20,26,36,.12)'; g.fillRect(X + hash(i) * W, Y + hash(i + 999) * H, 5 + hash(i + 5) * 9, 4); }
    // Yamalar, rögar, çatlaklar
    g.fillStyle = '#525b66'; for (const [x, y, w, h] of [[260, 90, 170, 120], [1010, 520, 210, 130], [640, 610, 120, 90]]) { g.beginPath(); g.roundRect(x, y, w, h, 9); g.fill(); } g.strokeStyle = '#464e59'; g.lineWidth = 3; for (const [x, y] of [[480, 300], [1190, 180], [900, 700]]) { g.beginPath(); g.moveTo(x, y); g.lineTo(x + 34, y + 22); g.lineTo(x + 52, y + 70); g.lineTo(x + 92, y + 84); g.stroke(); } g.fillStyle = '#454d58'; g.beginPath(); g.arc(1120, 400, 34, 0, PI * 2); g.fill(); g.stroke(); for (let i = -2; i < 3; i++) { g.beginPath(); g.moveTo(1098, 400 + i * 9); g.lineTo(1142, 400 + i * 9); g.stroke(); }
    // Tebeşir: yamuk yumuk çizgiler, üst üste iki kez
    const chalk = (x, y, x2, y2, n = 2) => { for (let q = 0; q < n; q++) { g.strokeStyle = CHALK; g.lineWidth = 7 - q * 3; g.beginPath(); const k = Math.ceil(hypot(x2 - x, y2 - y) / 60); for (let i = 0; i <= k; i++) { const j = (hash(x + y * 3 + i * 7 + q * 31) - 0.5) * 5; g[i ? 'lineTo' : 'moveTo'](x + ((x2 - x) * i) / k + j, y + ((y2 - y) * i) / k + j); } g.stroke(); } };
    const { w, h } = FIELD; chalk(0, 0, w, 0); chalk(0, h, w, h); chalk(0, 0, 0, h); chalk(w, 0, w, h); chalk(SIDE, 0, SIDE, h); chalk(w - SIDE, 0, w - SIDE, h); chalk(MID, 0, MID, h, 3);
    g.save(); g.globalAlpha = 0.17; g.fillStyle = TEAM[0]; g.fillRect(SIDE, 0, MID - SIDE, h); g.fillRect(w - SIDE, 0, SIDE, h); g.fillStyle = TEAM[1]; g.fillRect(MID, 0, MID - SIDE, h); g.fillRect(0, 0, SIDE, h); g.restore();
    g.save(); g.fillStyle = 'rgba(255,255,255,.3)'; g.font = '800 92px "Barlow Condensed", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('ÜST SOKAK', (SIDE + MID) / 2, h / 2); g.fillText('ALT SOKAK', (MID + w - SIDE) / 2, h / 2); g.font = '800 60px "Barlow Condensed", sans-serif'; for (const [x, a] of [[SIDE / 2, -PI / 2], [w - SIDE / 2, PI / 2]]) { g.save(); g.translate(x, h / 2); g.rotate(a); g.fillText('KENAR', 0, 0); g.restore(); } g.restore();
    // Seksek ve çocuk resimleri sahanın dışında
    g.strokeStyle = 'rgba(255,255,255,.4)'; g.lineWidth = 4; for (let i = 0; i < 5; i++) g.strokeRect(-420 + i * 56, 300 + (i % 2) * 14, 52, 52); g.beginPath(); g.arc(FIELD.w + 260, 240, 40, 0, PI * 2); g.moveTo(FIELD.w + 260, 280); g.lineTo(FIELD.w + 260, 370); g.moveTo(FIELD.w + 210, 310); g.lineTo(FIELD.w + 310, 310); g.stroke();
    // Kaldırımlar, apartman eşikleri, park etmiş arabalar
    for (const s of [0, 1]) {
      const y = s ? h + 46 : -46; g.fillStyle = '#b9b2a3'; g.strokeStyle = INK; g.lineWidth = 5; g.fillRect(X, s ? y : Y, W, 400); g.beginPath(); g.moveTo(X, y); g.lineTo(X + W, y); g.stroke(); g.fillStyle = '#d6cfbf'; g.fillRect(X, s ? y : y - 14, W, 14); g.strokeStyle = '#a39c8c'; g.lineWidth = 3; for (let x = X; x < X + W; x += 80) { g.beginPath(); g.moveTo(x, s ? y + 14 : y - 14); g.lineTo(x, s ? y + 130 : y - 130); g.stroke(); }
      const wall = s ? y + 130 : Y; for (let i = 0; i < 6; i++) { const x = X + i * 440; g.fillStyle = ['#e79b7a', '#9fc7b4', '#f0cf8e', '#eab0a8', '#a9bcd9', '#dcb48a'][(i + s * 2) % 6]; g.strokeStyle = INK; g.lineWidth = 5; const top = s ? wall : y - 130 - 300, hh = 300; g.fillRect(x, top, 440, hh); g.strokeRect(x, top, 440, hh); for (let q = 0; q < 3; q++) { const wx = x + 40 + q * 135, wy = s ? top + 24 : top + hh - 118; if (q === 1) { g.fillStyle = '#7a4a2c'; g.fillRect(wx, s ? top : top + hh - 100, 84, 100); g.strokeRect(wx, s ? top : top + hh - 100, 84, 100); g.fillStyle = '#ffd23f'; g.beginPath(); g.arc(wx + 68, s ? top + 48 : top + hh - 50, 6, 0, PI * 2); g.fill(); } else { g.fillStyle = '#9ed0e2'; g.fillRect(wx, wy, 90, 74); g.strokeRect(wx, wy, 90, 74); g.beginPath(); g.moveTo(wx + 45, wy); g.lineTo(wx + 45, wy + 74); g.stroke(); } } }
    }
    for (const [x, y, c] of [[-300, 40, '#c9364e'], [-300, 560, '#3f7fc4'], [FIELD.w + 170, 480, '#e6b53a']]) { g.save(); g.translate(x, y); g.strokeStyle = INK; g.lineWidth = 5; g.fillStyle = 'rgba(20,26,36,.25)'; g.beginPath(); g.roundRect(8, 10, 130, 230, 34); g.fill(); g.fillStyle = c; g.beginPath(); g.roundRect(0, 0, 130, 230, 34); g.fill(); g.stroke(); g.fillStyle = '#26323f'; g.beginPath(); g.roundRect(16, 52, 98, 34, 9); g.roundRect(16, 168, 98, 26, 9); g.fill(); g.fillStyle = '#ffe9a8'; for (const q of [14, 94]) g.fillRect(q, 6, 22, 11); g.restore(); }
  }
  // Kaldırımdaki mahalle: gol gibi her vuruşta zıplar
  crowd(c) {
    for (let i = 0; i < 34; i++) { const top = i % 2, x = -60 + (i / 34) * (FIELD.w + 160) + hash(i) * 22, base = top ? -92 - hash(i + 4) * 30 : FIELD.h + 104 + hash(i + 4) * 26, up = abs(sin(this.now * (3 + hash(i) * 2) + i)) * (4 + this.cheer * 26); c.fillStyle = 'rgba(20,26,36,.2)'; c.beginPath(); c.ellipse(x, base + 22, 18, 7, 0, 0, PI * 2); c.fill(); c.strokeStyle = INK; c.lineWidth = 3.5; c.fillStyle = SHIRTS[i % 5]; c.beginPath(); c.roundRect(x - 15, base - up, 30, 24, 9); c.fill(); c.stroke(); this.ball(x, base - 14 - up, 16, SKINS[i % 4], { look: top ? PI / 2 : -PI / 2, shadow: false, mood: this.cheer > 0.4 ? 'o' : '', line: 3.5 }); }
  }
  cap(c, x, y, r, team, turn = 0) { c.save(); c.translate(x, y); c.rotate(turn); c.scale(r / 25, r / 25); c.fillStyle = TEAM[team]; c.strokeStyle = INK; c.lineWidth = 3; c.beginPath(); c.arc(0, 0, 19, PI, 0); c.closePath(); c.fill(); c.stroke(); c.beginPath(); c.roundRect(-4, -4, 32, 8, 4); c.fill(); c.stroke(); c.fillStyle = '#fff'; c.beginPath(); c.arc(0, -19, 3.4, 0, PI * 2); c.fill(); c.restore(); }

  draw(now, dt) {
    const { box, me } = this, z = min(box.w / (FIELD.w + 60), box.h / (FIELD.h + 150)); this.last = now.men; this.cheer = max(0, this.cheer - dt * 0.8);
    if (z > 0.42 || !me) this.fit({ x: -30, y: -90, w: FIELD.w + 60, h: FIELD.h + 180 }, 0); else this.follow(me.x + (me.out ? 0 : me.team ? -190 : 190), me.y, FIELD, max(0.5, min(0.66, box.h / 900)), dt, me.uc > 0 ? 12 : 5);
    const last = this.coda && now.men.find((m) => this.crew[m.i]?.id === this.coda.id); if (last) this.lens(last.x * 0.72 + MID * 0.28, (last.y - last.h * 0.5) * 0.8 + FIELD.h * 0.1, this.cam.z * 1.45);
    this.world((c) => {
      c.fillStyle = '#5b6470'; c.fillRect(-4000, -4000, 9600, 9000); this.ground('sokak', { x: -520, y: -420, w: FIELD.w + 1040, h: FIELD.h + 840 }, (g) => this.paint(g), min(1.25, max(0.6, this.cam.z * this.k))); this.crowd(c);
      for (const b of now.top) if (!b.own) this.trail(c, b); for (const b of now.top) if (!b.own) this.shadow(b.x, b.y + (b.live ? 16 : 2), BALL, b.h > 30 ? 0.16 : 0.3);
      if (me) this.under(c, me); const list = now.men.map((m) => (this.crew[m.i]?.id === this.my && me ? { ...m, x: me.x, y: me.y, a: this.aim ?? m.a, h: lift(me.uc), mine: true } : m)).sort((a, b) => (a.h > 2) - (b.h > 2) || a.y - b.y); for (const m of list) this.man(c, m, now, dt); for (const b of now.top) if (!b.own) this.drawBall(c, b.x, b.y - (b.live ? 8 : b.h), b, dt);
      this.caps = this.caps.filter((q) => (q.t += dt) < 2.4); for (const q of this.caps) { q.x += q.vx * dt; q.y += q.vy * dt; q.vy += 900 * dt; if (q.y > q.y0) { q.y = q.y0; q.vy *= -0.35; q.vx *= 0.6; } else q.a += dt * 9; c.globalAlpha = min(1, (2.4 - q.t) * 2); this.cap(c, q.x, q.y, 25, q.team, q.a); c.globalAlpha = 1; }
      this.drift(dt); this.shouts();
    }); this.hud(now);
  }
  trail(c, b) { const list = this.trails.get(b.n) ?? []; list.push([b.x, b.y - 8, this.now]); while (list.length && (list.length > 14 || this.now - list[0][2] > 0.18 || hypot(list[0][0] - b.x, list[0][1] - b.y) > 500)) list.shift(); this.trails.set(b.n, list); if (!b.live || list.length < 2) return; c.strokeStyle = TEAM[b.live - 1]; for (let i = 1; i < list.length; i++) { c.globalAlpha = (i / list.length) * 0.7; c.lineWidth = BALL * 2 * (i / list.length); c.beginPath(); c.moveTo(list[i - 1][0], list[i - 1][1]); c.lineTo(list[i][0], list[i][1]); c.stroke(); } c.globalAlpha = 1; }
  // Dikişli plastik top
  drawBall(c, x, y, b, dt = 0) { const a = (this.roll.get(b.n) ?? 0) + (b.v ?? 0) * dt * 40; this.roll.set(b.n, a); c.save(); c.translate(x, y); if (b.live) { c.fillStyle = 'rgba(255,240,180,.55)'; c.beginPath(); c.arc(0, 0, BALL + 7, 0, PI * 2); c.fill(); } c.rotate(a); c.fillStyle = '#e23b4e'; c.strokeStyle = INK; c.lineWidth = 3; c.beginPath(); c.arc(0, 0, BALL, 0, PI * 2); c.fill(); c.stroke(); c.strokeStyle = '#fff'; c.lineWidth = 3; c.beginPath(); c.arc(-BALL * 1.1, 0, BALL * 1.1, -0.85, 0.85); c.moveTo(BALL * 0.37, -BALL * 0.82); c.arc(BALL * 1.1, 0, BALL * 1.1, PI + 0.85, PI - 0.85, true); c.stroke(); c.restore(); }
  under(c, me) {
    c.strokeStyle = '#fff'; c.lineWidth = 4; c.setLineDash([12, 9]); c.lineDashOffset = -this.now * 26; c.beginPath(); c.ellipse(me.x, me.y + R * 0.6, R * 1.6, R * 0.95, 0, 0, PI * 2); c.stroke(); c.setLineDash([]); if (!me.ball || this.aim === null || this.coda) return;
    const k = min(1, (me.dolu ?? 0) / 0.7), l = 130 + k * 260, x = cos(this.aim), y = sin(this.aim); c.strokeStyle = k >= 1 ? '#ff7a5c' : '#ffe066'; c.lineWidth = 6; c.setLineDash([16, 14]); c.beginPath(); c.moveTo(me.x + x * 46, me.y + y * 46); c.lineTo(me.x + x * l, me.y + y * l); c.stroke(); c.setLineDash([]); c.fillStyle = c.strokeStyle; c.save(); c.translate(me.x + x * (l + 12), me.y + y * (l + 12)); c.rotate(this.aim); c.beginPath(); c.moveTo(16, 0); c.lineTo(-10, 14); c.lineTo(-10, -14); c.fill(); c.restore();
  }
  man(c, m, now, dt) {
    const p = this.crew[m.i]; if (!p) return; const r = size({ dev: m.f & F.dev, cuce: m.f & F.cuce }), up = m.h > 2, { x } = m, y = m.y - m.h, since = (map) => this.now - (map.get(p.id) ?? -9), hit = up ? 0 : max(0, 1 - since(this.knocks) * 1.6), land = max(0, 1 - since(this.lands) * 3.2), v = this.pace(m, dt), blink = m.f & F.safe && floor(this.now * 10) % 2, last = this.coda && this.crew.find((q) => q.id === this.coda.id);
    const hop = last && last.team !== p.team && !(m.f & F.out) && this.late > 0.4 ? abs(sin(this.now * 8 + m.i * 1.3)) * 18 : v > 40 && !up ? abs(sin(this.now * 13 + m.i)) * 5 : 0; if (!up) this.from.delete(m.i); else if (!this.from.has(m.i)) this.from.set(m.i, x); // kazanan takım zıplar
    c.globalAlpha = blink ? 0.5 : 1; this.shadow(x, m.y, r * (1 - m.h / 400)); c.save(); if (up && !calm.matches) { const x0 = this.from.get(m.i), x1 = p.team ? SIDE / 2 : FIELD.w - SIDE / 2; c.translate(x, y); c.rotate((x1 > x0 ? 1 : -1) * PI * 2 * min(1, (x - x0) / (x1 - x0 || 1))); c.translate(-x, -y); } // havada bir takla
    c.fillStyle = TEAM[p.team]; c.strokeStyle = INK; c.lineWidth = 3; c.beginPath(); c.roundRect(x - r * 0.72, y + r * 0.3 - hop, r * 1.44, r * 0.85, r * 0.3); c.fill(); c.stroke();
    this.ball(x, y - hop - 3, r, COLORS[p.color].hex, { look: m.a, shadow: false, mood: hit > 0.05 || up || p === last ? 'x' : m.f & F.don ? 'o' : '', squash: max(hit * 0.9, land), turn: hit * sin(this.now * 30) * 0.3, line: 3 }); if (m.can > 1) this.cap(c, x, y - hop - 3 - r * 0.62, r, p.team); if (m.can > 2) this.cap(c, x, y - hop - 3 - r * 1.25, r, p.team);
    for (const s of [-1, 1]) { const wide = m.f & F.tut ? 0.35 : up ? 1.25 + sin(this.now * 34) * 0.5 : 1.25, a = m.a + s * (m.f & F.ball ? 0.55 : wide), l = r + (m.f & F.tut ? 15 : up ? 9 : 3); c.fillStyle = COLORS[p.color].hex; c.beginPath(); c.arc(x + cos(a) * l, y - hop + sin(a) * l * 0.9 + 3, r * 0.3, 0, PI * 2); c.fill(); c.stroke(); } c.restore();
    if (m.f & F.ball) { const l = r + 8 - m.k * 24; this.drawBall(c, x + cos(m.a) * l, y - hop + sin(m.a) * l, { n: `e${m.i}`, live: m.f & (F.mermi | F.kavis) }); if (m.k > 0.02) this.dial(x, y - hop, r + 15, m.k, m.k > 0.97 ? '#ff7a5c' : '#ffe066', 'rgba(28,36,48,.3)', 5); }
    this.marks({ don: m.f & F.don, ters: m.f & F.ters, hizli: m.f & F.hizli, yavas: m.f & F.yavas, vx: cos(m.a), vy: sin(m.a) }, x, y - hop, r); if (m.f & F.tut) { c.strokeStyle = '#9ff08a'; c.lineWidth = 5; c.beginPath(); c.arc(x, y, r + 24, m.a - 0.9, m.a + 0.9); c.stroke(); } c.globalAlpha = 1; this.text(p.name, x, y + r * 1.1 + 20, max(20, 11 / this.cam.z), { w: 5, color: m.mine ? '#ffe066' : '#fff' });
  }
  pace(m, dt) { const at = (this.steps ??= new Map()), o = at.get(m.i) ?? { x: m.x, y: m.y, v: 0 }, v = min(400, hypot(m.x - o.x, m.y - o.y) / max(dt, 0.004)); o.v = ease(o.v, v, 10, dt); o.x = m.x; o.y = m.y; at.set(m.i, o); return o.v; }
  // Üstte takımların kaç kişi kaldığı, altta elindeki topun süresi
  hud(now) {
    if (!this.live) return; const { box, me, c } = this, k = min(1, box.w / 700), x = box.x + box.w / 2, y = box.y + 6, left = [0, 1].map((t) => now.men.filter((m) => this.crew[m.i]?.team === t && !(m.f & F.out)).length), wins = this.tur?.wins ?? [0, 0];
    for (const t of [0, 1]) { const w = 150 * k, px = t ? x + 5 * k : x - w - 5 * k; this.plate(px, y, w, 44 * k, TEAM[t], { r: 6 }); this.text(['Üst', 'Alt'][t], t ? px + w - 32 * k : px + 32 * k, y + 23 * k, 25 * k, { color: INK, line: null }); this.text(String(left[t]), t ? px + 26 * k : px + w - 26 * k, y + 23 * k, 36 * k, { color: '#fff' }); for (let i = 0; i < 3; i++) { c.fillStyle = i < wins[t] ? '#fff' : 'rgba(28,36,48,.35)'; c.beginPath(); c.arc(t ? px + 58 * k + i * 14 * k : px + w - 58 * k - i * 14 * k, y + 23 * k, 5 * k, 0, PI * 2); c.fill(); } }
    if (!me || this.coda) return; const say = me.out ? (me.ball ? 'Birini vur, sahaya dön' : 'Kenardasın: topu bekle') : me.ball && me.held > HOLD - 2.5 ? 'At, yoksa düşecek!' : ''; if (say) this.text(say, x, box.y + box.h - 26 * k, 30 * k, { color: '#ffe066' }); if (me.cool > 0 && !me.ball) { const [sx, sy] = this.toScreen(me.x, me.y); this.dial(sx, sy, (R + 12) * this.cam.z, 1 - me.cool / CATCH.cool, 'rgba(159,240,138,.9)', 'rgba(28,36,48,.25)', 4); }
  }
}
