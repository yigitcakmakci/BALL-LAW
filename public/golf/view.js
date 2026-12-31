// MİNYATÜR GOLF'ün görüntüsü: çay bahçesinde ahşap kenarlı yeşil saha. Dik ekranda saha yan yatar.
import { COLORS } from '../shared.js';
import { INK, Scene, ease, shade } from '../parti/scene.js';
import { CUP, FIELD, HOLES, ITEMS, POWER, PULL } from './rules.js';
import { PH, SPIN, course, fits, roll } from './game.js';
const { sin, cos, PI, max, min, hypot, atan2 } = Math;

const hash = (i) => ((sin(i * 61.7) * 43758.5) % 1 + 1) % 1, WOOD = '#b8763f', DARK = '#8a5227';
const F = { in: 1, aim: 2, gulle: 4, roket: 8, buz: 16, sans: 32 };

export default class Bahce extends Scene {
  pull = null; pick = 0; ghost = null; tails = new Map(); drops = new Map(); shown = 0; sent = null;
  fresh() { this.pull = this.ghost = this.sent = null; this.pick = 0; this.tails.clear(); this.drops.clear(); this.shown = 0; }
  near() { return true; }
  onRoom(tur) { const key = `${tur.info.map}/${tur.info.items.length}`; if (this.hole !== key) { this.hole = key; this.course = course(tur.info.map, tur.info.items); } }
  // Dik ekranda yatık saha
  P(x, y) { return this.flip ? [FIELD.h - y, x] : [x, y]; }
  Q(x, y) { return this.flip ? [y, FIELD.h - x] : [x, y]; }
  pop(str, x, y, o) { super.pop(str, ...this.P(x, y), o); }
  burst(x, y, ...o) { super.burst(...this.P(x, y), ...o); }

  hear(e) {
    const { play } = this.app, mine = e.id === this.my, name = this.app.nameOf(e.id);
    if (e.type === 'vur') { play('gf-vur', 0.9); this.pull = null; this.sent = null; }
    if (e.type === 'kilit') play('gf-kilit', mine ? 0.7 : 0.25);
    if (e.type === 'sek') play('gf-sek', 0.12 + e.v * 0.07);
    if (e.type === 'tampon') { play('gf-tampon', 0.6); this.burst(e.x, e.y, 6, ['#ffe066', '#fff'], { speed: 160 }); }
    if (e.type === 'carp') { play('gf-carp', 0.2 + e.v * 0.08); this.burst(e.x, e.y, 5, ['#fff', '#ffe066'], { speed: 120, size: 4 }); }
    if (e.type === 'girdi') { play(mine ? 'coin' : 'gf-girdi', mine ? 1 : 0.6); this.burst(e.x, e.y, 26, ['#ffe066', '#ff7a5c', '#fff', '#7fd1c2'], { speed: 300, up: 160 }); this.pop(e.k === 1 ? `${name}: tek vuruş! +${e.n}` : `${name} +${e.n}`, e.x, e.y - 46, { size: 34, color: '#ffe066', life: 2 }); this.drops.set(e.id, this.now); }
    if (e.type === 'dudak') { play('gf-dudak', 0.6); this.pop('Dudaktan döndü', e.x, e.y - 40, { size: 26 }); }
    if (e.type === 'su') { play('gf-su', 0.8); this.burst(e.x, e.y, 18, ['#fff', '#8fd6f2', '#5db7f2'], { speed: 240, up: 160, fall: 700 }); this.pop('+1 vuruş', e.x, e.y - 30, { size: 28, color: '#bfe9ff' }); }
    if (e.type === 'koydu') { play('gf-koy'); this.burst(e.x, e.y, 22, ['#c9a26d', '#8a5227', '#fff']); this.pop(`${name}: ${ITEMS[e.kind].name}`, e.x, e.y - 60, { size: 34, color: '#ffe066', life: 2.4 }); this.ghost = null; }
    if (e.type === 'puan') { const m = this.last?.find((q) => this.crew[q.i]?.id === e.id); if (m) this.pop('+1', m.x, m.y - 34, { size: 30, color: '#9ff08a' }); }
    if (e.type === 'takas') { play('swap', 0.6); this.burst(e.x, e.y, 8, ['#a98bf5']); this.burst(e.x2, e.y2, 8, ['#a98bf5']); }
  }
  get d() { return this.now2?.durum[0]; }
  get canAim() { return this.d?.ph === PH.nisan && this.me && !this.me.in && this.t >= 0; }
  get building() { return this.d?.ph === PH.koy && this.info?.builder === this.my && !!this.info.offer; }
  clue() { return { ph: this.d?.ph ?? 0, aims: this.canAim, shot: this.shown, builds: this.building }; }
  mood() { const { d } = this; return !d ? 0.3 : d.ph === PH.yol ? 0.7 : 0.35; }

  // Sapan gibi: bas, geriye çek, bırak. Engel koyarken: karttan seç, yerine bas
  click(x, y) {
    if (this.building) { const at = this.cards?.findIndex((q) => x > q.x && y > q.y && x < q.x + q.w && y < q.y + q.h) ?? -1; if (at >= 0) { this.pick = at; this.app.play('gf-kilit', 0.6); return; } const [gx, gy] = this.Q(x, y); this.ghost = { x: gx, y: gy, on: true }; return; }
    if (this.canAim) { this.pull = { x, y, x2: x, y2: y }; if (this.me.aim) this.app.act({ k: 'birak' }); this.sent = null; }
  }
  drag(x, y, mouse) { if (this.building && (mouse.down ? this.ghost?.on : !mouse.touch)) { const [gx, gy] = this.Q(x, y); this.ghost = { x: gx, y: gy, on: mouse.down }; } if (this.pull && mouse.down) { this.pull.x2 = x; this.pull.y2 = y; } }
  drop() {
    if (this.building && this.ghost?.on) { const kind = this.info.offer[this.pick]; this.ghost.on = false; if (fits(this.info.map, this.ghost.x, this.ghost.y, kind, this.course.things)) this.app.act({ k: 'koy', e: kind, x: this.ghost.x, y: this.ghost.y }); else this.app.play('denied', 0.6); }
    if (this.pull && this.canAim) { const q = this.aimOf(this.pull); if (q) { this.sent = q; this.shown++; this.app.act({ k: 'vur', a: q.a, g: q.g }); } this.pull = null; }
  }
  aimOf(p) { const [x, y] = this.Q(p.x, p.y), [x2, y2] = this.Q(p.x2, p.y2), { z } = this.cam, d = hypot(x - x2, y - y2) * z; return d < 10 ? null : { a: atan2(y - y2, x - x2), g: min(1, d / max(130, min(230, PULL * z))) }; }

  // --- saha ---

  paint(g) {
    const { w, h } = FIELD, hole = HOLES[this.info.map]; g.fillStyle = '#4d8f4a'; g.fillRect(-700, -700, w + 1400, h + 1400); for (let i = 0; i < 420; i++) { const x = -700 + hash(i) * (w + 1400), y = -700 + hash(i + 500) * (h + 1400); g.strokeStyle = i % 2 ? '#5da058' : '#427f40'; g.lineWidth = 3; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 4, y - 9); g.moveTo(x + 6, y); g.lineTo(x + 12, y - 7); g.stroke(); }
    for (let i = 0; i < 46; i++) { const x = -640 + hash(i + 9) * (w + 1280), y = -640 + hash(i + 77) * (h + 1280); if (x > -70 && x < w + 70 && y > -70 && y < h + 70) continue; g.fillStyle = ['#ff9ec0', '#ffe066', '#fff', '#a98bf5'][i % 4]; for (let q = 0; q < 5; q++) { g.beginPath(); g.arc(x + cos((q * PI * 2) / 5) * 7, y + sin((q * PI * 2) / 5) * 7, 5, 0, PI * 2); g.fill(); } g.fillStyle = '#f2b632'; g.beginPath(); g.arc(x, y, 4.5, 0, PI * 2); g.fill(); }
    // Çay bahçesi masaları
    for (const [x, y] of [[-240, 120], [-260, 520], [w + 250, 160], [w + 240, 560], [260, -230], [840, -240], [300, h + 240], [880, h + 230]]) { g.strokeStyle = INK; g.lineWidth = 5; for (const a of [0.6, 2.2, 3.8, 5.4]) { g.fillStyle = '#c9364e'; g.beginPath(); g.arc(x + cos(a) * 78, y + sin(a) * 78, 24, 0, PI * 2); g.fill(); g.stroke(); } g.fillStyle = '#f6e6cd'; g.beginPath(); g.arc(x, y, 58, 0, PI * 2); g.fill(); g.stroke(); g.strokeStyle = '#e0705f'; g.lineWidth = 4; for (let q = -40; q < 50; q += 20) { const l = Math.sqrt(54 * 54 - q * q); g.beginPath(); g.moveTo(x + q, y - l); g.lineTo(x + q, y + l); g.moveTo(x - l, y + q); g.lineTo(x + l, y + q); g.stroke(); } for (const [a, b] of [[-20, -12], [18, 16]]) { g.fillStyle = '#fff'; g.strokeStyle = INK; g.lineWidth = 3; g.beginPath(); g.arc(x + a, y + b, 14, 0, PI * 2); g.fill(); g.stroke(); g.fillStyle = '#b5401f'; g.beginPath(); g.arc(x + a, y + b, 8, 0, PI * 2); g.fill(); } }
    g.fillStyle = 'rgba(20,40,20,.3)'; g.beginPath(); g.roundRect(-26, -14, w + 64, h + 62, 22); g.fill(); g.fillStyle = WOOD; g.strokeStyle = INK; g.lineWidth = 5; g.beginPath(); g.roundRect(-32, -32, w + 64, h + 64, 20); g.fill(); g.stroke(); g.strokeStyle = DARK; g.lineWidth = 3; for (let x = 60; x < w; x += 170) for (const y of [-31, h]) { g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + 31); g.stroke(); } for (let y = 60; y < h; y += 170) for (const x of [-31, w]) { g.beginPath(); g.moveTo(x, y); g.lineTo(x + 31, y); g.stroke(); }
    g.fillStyle = '#5fc06a'; g.strokeStyle = INK; g.lineWidth = 5; g.fillRect(0, 0, w, h); g.save(); g.beginPath(); g.rect(0, 0, w, h); g.clip(); for (let i = 0; i < 12; i++) if (i % 2) { g.fillStyle = '#6acb75'; g.fillRect(i * 100, 0, 100, h); } g.restore(); g.strokeRect(0, 0, w, h);
    for (const [x, y, a, b] of hole.su ?? []) { g.fillStyle = '#8a9aa3'; g.beginPath(); g.roundRect(x - 9, y - 9, a + 18, b + 18, 12); g.fill(); g.stroke(); g.fillStyle = '#3f9fd6'; g.beginPath(); g.roundRect(x, y, a, b, 8); g.fill(); g.stroke(); }
    const [tx, ty] = hole.tee; g.fillStyle = 'rgba(28,60,34,.28)'; g.beginPath(); g.arc(tx, ty, 62, 0, PI * 2); g.fill(); g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = 4; g.setLineDash([12, 10]); g.stroke(); g.setLineDash([]);
    for (const [x, y, a, b] of hole.duvar) { g.fillStyle = 'rgba(20,50,24,.3)'; g.fillRect(x + 7, y + 10, a, b); g.fillStyle = WOOD; g.strokeStyle = INK; g.lineWidth = 5; g.beginPath(); g.roundRect(x, y, a, b, 5); g.fill(); g.stroke(); g.fillStyle = '#d2935a'; g.beginPath(); g.roundRect(x + 5, y + 5, a - 10, b - 14, 4); g.fill(); }
    const [cx, cy] = hole.cup; g.fillStyle = '#4faf5b'; g.beginPath(); g.arc(cx, cy, 58, 0, PI * 2); g.fill(); g.fillStyle = '#16221a'; g.strokeStyle = '#eef6ee'; g.lineWidth = 5; g.beginPath(); g.arc(cx, cy, CUP, 0, PI * 2); g.fill(); g.stroke();
  }
  thing(c, o, x, y, t, ghost = false) {
    const R = ITEMS[o.kind].r; c.save(); c.translate(x, y); c.strokeStyle = INK; c.lineWidth = 4; if (ghost) c.globalAlpha = 0.75;
    if (o.kind === 'kum') { c.fillStyle = '#e8cf94'; c.beginPath(); for (let i = 0; i <= 16; i++) { const a = (i / 16) * PI * 2, r = R * (1 + sin(i * 2.4 + o.x) * 0.05); c[i ? 'lineTo' : 'moveTo'](cos(a) * r, sin(a) * r); } c.closePath(); c.fill(); c.stroke(); c.fillStyle = '#cfb274'; for (let i = 0; i < 16; i++) { c.beginPath(); c.arc((hash(i + o.x) - 0.5) * R * 1.3, (hash(i + 40) - 0.5) * R * 1.3, 2.6, 0, PI * 2); c.fill(); } }
    if (o.kind === 'su') { c.fillStyle = '#8a9aa3'; c.beginPath(); c.arc(0, 0, R + 5, 0, PI * 2); c.fill(); c.stroke(); c.fillStyle = '#3f9fd6'; c.beginPath(); c.arc(0, 0, R - 5, 0, PI * 2); c.fill(); c.stroke(); c.strokeStyle = 'rgba(255,255,255,.7)'; c.lineWidth = 3; const k = (this.now * 0.6) % 1; c.globalAlpha *= 1 - k; c.beginPath(); c.arc(0, 0, 6 + k * 30, 0, PI * 2); c.stroke(); }
    if (o.kind === 'tampon') { c.fillStyle = 'rgba(20,50,24,.3)'; c.beginPath(); c.arc(4, 7, R, 0, PI * 2); c.fill(); c.fillStyle = '#e23b4e'; c.beginPath(); c.arc(0, 0, R, 0, PI * 2); c.fill(); c.stroke(); c.fillStyle = '#fff'; c.beginPath(); c.arc(0, 0, R * 0.62, 0, PI * 2); c.fill(); c.stroke(); c.fillStyle = '#ffe066'; c.beginPath(); c.arc(0, 0, R * 0.3, 0, PI * 2); c.fill(); }
    if (o.kind === 'degirmen') { c.rotate(t * SPIN + (this.flip ? PI / 2 : 0)); c.fillStyle = 'rgba(20,50,24,.25)'; c.fillRect(-R, 2, R * 2, 14); for (const s of [-1, 1]) { c.fillStyle = s > 0 ? '#e23b4e' : '#fff'; c.beginPath(); c.roundRect(s > 0 ? 0 : -R, -7, R, 14, 5); c.fill(); c.stroke(); } c.fillStyle = '#ffd23f'; c.beginPath(); c.arc(0, 0, 13, 0, PI * 2); c.fill(); c.stroke(); }
    if (o.kind === 'fan' || o.kind === 'miknatis') { const fan = o.kind === 'fan'; c.fillStyle = fan ? 'rgba(255,255,255,.16)' : 'rgba(226,59,78,.13)'; c.beginPath(); c.arc(0, 0, R, 0, PI * 2); c.fill(); c.strokeStyle = fan ? 'rgba(255,255,255,.7)' : 'rgba(226,59,78,.6)'; c.lineWidth = 3; for (let i = 0; i < 3; i++) { const k = (this.now * 0.5 + i / 3) % 1, q = fan ? k : 1 - k; c.globalAlpha = (ghost ? 0.7 : 1) * (1 - k) * 0.9; c.beginPath(); c.arc(0, 0, 22 + q * (R - 22), 0, PI * 2); c.stroke(); } c.globalAlpha = ghost ? 0.75 : 1; c.strokeStyle = INK; c.lineWidth = 4; c.fillStyle = fan ? '#dfe8ee' : '#e23b4e'; c.beginPath(); c.arc(0, 0, 20, 0, PI * 2); c.fill(); c.stroke(); if (fan) { c.save(); c.rotate(this.now * 14); c.fillStyle = '#5a8fd8'; for (let i = 0; i < 3; i++) { c.rotate((PI * 2) / 3); c.beginPath(); c.ellipse(9, 0, 9, 5, 0, 0, PI * 2); c.fill(); } c.restore(); } else { c.strokeStyle = '#fff'; c.lineWidth = 6; c.beginPath(); c.arc(0, -1, 8, PI, 0); c.moveTo(-8, -1); c.lineTo(-8, 8); c.moveTo(8, -1); c.lineTo(8, 8); c.stroke(); } }
    c.restore();
  }
  flag(c, x, y) { const near = (this.last ?? []).some((m) => !(m.f & F.in) && hypot(m.x - this.course.cup[0], m.y - this.course.cup[1]) < 80), up = this.lift = ease(this.lift ?? 0, near ? 1 : 0, 6, 1 / 60); c.save(); c.globalAlpha = 1 - up * 0.65; c.strokeStyle = INK; c.lineWidth = 8; c.beginPath(); c.moveTo(x, y); c.lineTo(x, y - 96 - up * 30); c.stroke(); c.strokeStyle = '#fff'; c.lineWidth = 4; c.stroke(); c.fillStyle = '#e23b4e'; c.strokeStyle = INK; c.lineWidth = 4; const w = sin(this.now * 5) * 5, t = y - 96 - up * 30; c.beginPath(); c.moveTo(x, t); c.quadraticCurveTo(x + 28, t + 4 + w, x + 58, t + 17); c.quadraticCurveTo(x + 28, t + 26 + w, x, t + 34); c.closePath(); c.fill(); c.stroke(); c.restore(); }

  draw(now, dt) {
    this.now2 = this.app.latest?.() ?? now; this.last = now.men; const d = now.durum[0], { box, info } = this; if (!this.course) return; this.flip = box.h > box.w * 1.05; const w = this.flip ? FIELD.h : FIELD.w, h = this.flip ? FIELD.w : FIELD.h;
    this.fit({ x: -36, y: this.flip ? -64 : -74, w: w + 72, h: h + (this.flip ? 110 : 116) + (this.building ? (this.flip ? 130 : 190) : 0) }, 4); const color = (i) => COLORS[this.crew[i]?.color ?? 7].hex, [cx, cy] = this.P(...this.course.cup);
    this.world((c) => {
      c.fillStyle = '#4d8f4a'; c.fillRect(-4000, -4000, 9000, 9000); c.save(); if (this.flip) c.transform(0, 1, -1, 0, FIELD.h, 0); this.ground(`saha-${info.map}`, { x: -700, y: -700, w: FIELD.w + 1400, h: FIELD.h + 1400 }, (g) => this.paint(g), min(1.25, max(0.6, this.cam.z * this.k))); c.restore();
      for (const o of this.course.things) this.thing(c, o, ...this.P(o.x, o.y), now.at); if (this.course.things.length) for (const o of info.items) if (o.by !== undefined) { const [x, y] = this.P(o.x, o.y); c.fillStyle = COLORS[o.by]?.hex ?? '#fff'; c.strokeStyle = INK; c.lineWidth = 2.5; if (this.course.things.some((q) => q.x === o.x && q.y === o.y)) { c.beginPath(); c.arc(x + 15, y + 15, 6, 0, PI * 2); c.fill(); c.stroke(); } }
      this.aiming(c, now, d); const order = [...now.men].sort((a, b) => Number(this.crew[a.i]?.id === this.my) - Number(this.crew[b.i]?.id === this.my)); for (const m of order) this.golfer(c, m, color(m.i), d, dt); this.flag(c, cx, cy); if (this.building) this.placing(c); this.drift(dt); this.shouts();
    }); this.hud(d, now);
  }
  golfer(c, m, color, d, dt) {
    const p = this.crew[m.i]; if (!p) return; const [x, y] = this.P(m.x, m.y), mine = p.id === this.my, gone = this.drops.get(p.id); if (m.f & F.in) { const k = gone ? (this.now - gone) * 3 : 1; if (k < 1) this.ball(x, y + k * 6, m.r * (1 - k * 0.7), color, { shadow: false, line: 3 }); return; }
    const list = this.tails.get(m.i) ?? []; list.push([x, y]); if (list.length > (m.f & F.roket ? 24 : 14)) list.shift(); this.tails.set(m.i, list); if (m.v > 0.12) for (let i = 1; i < list.length; i++) { c.globalAlpha = (i / list.length) * 0.5; c.strokeStyle = m.f & F.roket ? '#ff7a3c' : m.f & F.buz ? '#d8f3ff' : color; c.lineWidth = m.r * 1.7 * (i / list.length); c.beginPath(); c.moveTo(...list[i - 1]); c.lineTo(...list[i]); c.stroke(); } c.globalAlpha = 1;
    const seen = list[max(0, list.length - 4)], look = m.v > 0.05 && seen ? atan2(y - seen[1], x - seen[0]) : (() => { const [cx, cy] = this.P(...this.course.cup); return atan2(cy - y, cx - x); })(), turn = (this.spins ??= new Map()); turn.set(m.i, (turn.get(m.i) ?? 0) + m.v * dt * 9); if (mine && d.ph !== PH.yol) { c.strokeStyle = '#fff'; c.lineWidth = 4; c.setLineDash([9, 7]); c.lineDashOffset = -this.now * 22; c.beginPath(); c.arc(x, y, m.r + 11, 0, PI * 2); c.stroke(); c.setLineDash([]); }
    this.ball(x, y, m.r, m.f & F.gulle ? shade(color, -0.45) : color, { look, line: 3, ring: mine ? '#fff' : null, turn: m.v > 0.05 ? sin(turn.get(m.i)) * 0.5 : 0 }); if (m.f & F.sans && mine) { const [cx, cy] = this.P(...this.course.cup); c.strokeStyle = '#ffe066'; c.lineWidth = 5; c.beginPath(); c.arc(cx, cy, CUP * 2.1, 0, PI * 2); c.stroke(); }
    const s = max(20, 11 / this.cam.z), ready = d.ph === PH.nisan && m.f & F.aim; if (d.ph !== PH.yol || m.v < 0.02) { const crowd = this.last.some((q) => q !== m && !(q.f & F.in) && q.i < m.i && hypot(q.x - m.x, q.y - m.y) < 40); if (!crowd || mine) this.text(`${p.name}${ready ? ' hazır' : ''}`, x, y + (mine ? -m.r - s : m.r + s * 0.95), s, { w: 5, color: ready ? '#9ff08a' : mine ? '#ffe066' : '#fff' }); }
  }
  // Nişan: ok, güç ve topun ilk gideceği yol
  aiming(c, now, d) {
    if (d.ph !== PH.nisan || !this.me || this.me.in) return; const m = now.men[this.me.i], q = this.pull ? this.aimOf(this.pull) : this.me.aim || this.sent ? this.sent : null; if (!q || !m) return; const [x, y] = this.P(m.x, m.y), blind = this.info.next.includes('kor'), next = (k) => this.info.next.includes(k), a = q.a + (this.flip ? PI / 2 : 0), l = 40 + q.g * 150, hot = `hsl(${54 - q.g * 50} 95% 60%)`;
    if (this.pull) { const [px, py] = [x - cos(a) * q.g * 120, y - sin(a) * q.g * 120]; c.strokeStyle = 'rgba(255,255,255,.55)'; c.lineWidth = 5; c.beginPath(); c.moveTo(x, y); c.lineTo(px, py); c.stroke(); } if (blind) { this.text('?', x + cos(a) * 60, y + sin(a) * 60, 54); return; }
    const b = { x: m.x, y: m.y, mod: { gulle: next('gulle'), buyuk: next('buyuk'), kucuk: next('kucuk'), buz: next('buz') } }, v = (POWER[0] + (POWER[1] - POWER[0]) * q.g) * (next('roket') ? 1.55 : next('gulle') ? 0.8 : 1); b.vx = cos(q.a) * v; b.vy = sin(q.a) * v; c.fillStyle = '#fff'; for (let i = 1; i < 60; i++) { const e = roll(b, this.course, 1 / 60, now.at); if (e.wet || e.in) break; if (i % 5 === 0) { c.globalAlpha = 0.85 * (1 - i / 66); c.beginPath(); c.arc(...this.P(b.x, b.y), 4.5, 0, PI * 2); c.fill(); } } c.globalAlpha = 1;
    c.save(); c.translate(x, y); c.rotate(a); c.fillStyle = hot; c.strokeStyle = INK; c.lineWidth = 4; c.beginPath(); c.moveTo(24, -8); c.lineTo(l, -11); c.lineTo(l, -23); c.lineTo(l + 32, 0); c.lineTo(l, 23); c.lineTo(l, 11); c.lineTo(24, 8); c.closePath(); c.fill(); c.stroke(); c.restore(); this.text(`%${Math.round(q.g * 100)}`, max(44, min((this.flip ? FIELD.h : FIELD.w) - 44, x + cos(a) * (l + 62))), max(40, min((this.flip ? FIELD.w : FIELD.h) - 30, y + sin(a) * (l + 62))), 32, { color: hot });
  }
  placing(c) {
    const { offer } = this.info, s = 1 / this.cam.z, [bx, by] = this.toWorld(this.box.x + this.box.w / 2, this.box.y + this.box.h - 12), w = min(150, this.box.w / 3 - 10) * s, h = 74 * s; this.cards = offer.map((kind, i) => ({ kind, x: bx + (i - 1.5) * (w + 8 * s) + 4 * s, y: by - h, w, h })); const kind = offer[this.pick], q = this.ghost;
    if (q) { const [x, y] = this.P(q.x, q.y), ok = fits(this.info.map, q.x, q.y, kind, this.course.things); this.thing(c, { kind, x: q.x, y: q.y }, x, y, this.now, true); c.strokeStyle = ok ? '#9ff08a' : '#ff7a5c'; c.lineWidth = 6; c.beginPath(); c.arc(x, y, ITEMS[kind].r + 9, 0, PI * 2); c.stroke(); if (!ok) this.text('Buraya olmaz', x, y - ITEMS[kind].r - 26, 28, { color: '#ffb0a0' }); }
    this.cards.forEach((k, i) => { this.plate(k.x, k.y, k.w, k.h, i === this.pick ? '#ffe066' : '#fff', { r: 8 * s, lw: 3 * s }); this.text(ITEMS[k.kind].name, k.x + k.w / 2, k.y + 26 * s, 23 * s, { color: INK, line: null }); const say = ITEMS[k.kind].say.split(', '); say.forEach((t, q2) => this.text(t, k.x + k.w / 2, k.y + (say.length > 1 ? 47 + q2 * 14 : 52) * s, 13.5 * s, { color: '#4a5563', line: null, weight: 600 })); });
  }
  hud(d, now) {
    if (!this.live || this.t < 0) return; const { box, info, c } = this, k = min(1, box.w / 620), x = box.x + box.w / 2, builder = this.crew.find((p) => p.id === info.builder)?.name ?? '', wait = now.men.filter((m) => !(m.f & (F.in | F.aim))).length;
    const str = d.ph === PH.koy ? (this.building ? 'Bir engel seç, sahaya koy' : `${builder} sahaya engel koyuyor`) : d.ph === PH.nisan ? (this.me?.in ? 'Topun çukurda, ötekiler vuruyor' : this.me?.aim ? wait ? `Hazırsın, ${wait} kişi bekleniyor` : 'Hazırsın' : 'Bas, geriye çek, bırak') : d.ph === PH.yol ? '' : 'Çukur kapandı', head = `${HOLES[info.map].name}, ${d.shot || 1}. vuruş`, y = box.y + 6;
    const w = max(this.wide(head, 22 * k), str ? this.wide(str, 27 * k) : 0) + 34 * k, h = (str ? 62 : 32) * k; this.plate(x - w / 2, y, w, h, d.ph === PH.nisan && !this.me?.aim && !this.me?.in ? '#ffe066' : '#fff', { r: 6 }); this.text(head, x, y + 16 * k, 20 * k, { color: '#4a5563', line: null, weight: 600 }); if (str) this.text(str, x, y + 39 * k, 27 * k, { color: INK, line: null }); if (d.ph === PH.nisan || d.ph === PH.koy) { c.fillStyle = d.left < 3 ? '#e0402c' : '#2f8f4a'; c.fillRect(x - w / 2 + 5, y + h - 7 * k, (w - 10) * min(1, d.left / d.full), 4 * k); }
    if (d.ph === PH.nisan && info.next.length && !this.me?.in) { const names = { gulle: 'gülle', roket: 'roket', falso: 'falso', buyuk: 'kocaman', kucuk: 'misket', buz: 'buz', sans: 'geniş çukur', kor: 'görmeden' }; this.text(`Bu vuruşta: ${info.next.map((q) => names[q]).join(', ')}`, x, y + h + 20 * k, 24 * k, { color: '#ffe066' }); }
  }
}
