// KAÇAK KAT'ın görüntüsü: gün batarken yarım kalmış mahalle, kule vinç ve her katı ayrı elden çıkan bina.
import { COLORS } from '../shared.js';
import { INK, Scene, ease } from '../parti/scene.js';
import { H, STUFF, SWING, TOP } from './rules.js';
import { PH } from './game.js';
const { sin, PI, max, min, floor, abs, random } = Math;

const hash = (i) => ((sin(i * 47.3) * 43758.5) % 1 + 1) % 1, WALLS = ['#d9d2c4', '#e79b7a', '#9fc7b4', '#f0cf8e', '#eab0a8', '#a9bcd9'], MIX = ['#8d98a4', '#c9b98f', '#ecd08a'];

export default class Arsa extends Scene {
  buttons = []; wreck = null; bump = 0; tilt = 0; eye = null; lost = []; shut = -9;
  fresh() { this.wreck = null; this.lost = []; this.tilt = 0; this.eye = null; this.used = this.called = false; }
  near() { return true; }
  y(i) { return -i * H; }
  pop(str, x, y, o) { super.pop(str, x, y > 0 && y < 60 ? this.y(y) - 60 : y, o); } // oyundan gelen yer kat numarasıdır
  hear(e) {
    const { play } = this.app, mine = e.id === this.my, name = this.app.nameOf(e.id), top = this.y((this.kat?.length ?? 1) + 0.4);
    if (e.type === 'sira' && mine) play('kk-sira');
    if (e.type === 'birak') play('kk-birak', mine ? 0.8 : 0.4);
    if (e.type === 'kondu') { play('kk-kondu', 0.9); this.bump = 1; this.shake = max(this.shake, 5); this.burst(e.x - 70, this.y(e.y - 1) - 2, 7, ['#e8dcc4', '#c9bda5'], { speed: 150, up: 20 }); this.burst(e.x + 70, this.y(e.y - 1) - 2, 7, ['#e8dcc4', '#c9bda5'], { speed: 150, up: 20 }); this.pops.push({ str: `+${e.n}`, x: e.x + 150, y: this.y(e.y) + 20, color: mine ? '#ffe066' : '#fff', size: 40, life: 1.4, rise: 46, t: 0 }); }
    if (e.type === 'tam') { play('kk-tam', 0.8); super.pop('Tam oturdu', e.x, this.y(e.y) - 34, { size: 36, color: '#9ff08a' }); }
    if (e.type === 'kacti') { play('kk-kacti', 0.8); this.lost.push({ x: e.x, y: this.y(e.y - 1), vy: 60, a: 0, va: e.x > 0 ? 2 : -2, vx: e.x > 0 ? 90 : -90, w: this.last?.w ?? 180, kind: this.last?.kind ?? 1 }); super.pop('Aşağı gitti!', e.x, this.y(e.y) - 30, { size: 36, color: '#ffb0a0' }); }
    if (e.type === 'gicir') play('kk-gicir', 0.2 + e.v * 0.06);
    if (e.type === 'payanda') { play('kk-payanda', 0.8); super.pop(`${name} payanda vurdu`, 0, top, { size: 34, color: '#9ff08a' }); }
    if (e.type === 'zabita') { play(e.ok ? 'kk-yakala' : 'denied'); this.stamp = { t: this.now, ok: e.ok, by: name, to: this.app.nameOf(e.to), n: e.n }; }
    if (e.type === 'ruzgar') { play('kk-ruzgar', 0.8); this.wind = { t: this.now, side: e.side }; } if (e.type === 'sarsinti') { play('kk-kondu'); this.shake = 14; }
    if (e.type === 'atladi') super.pop(`${name} sırasını savdı`, 0, top - 60, { size: 30 });
    if (e.type === 'yikildi') this.fall(e); if (e.type === 'ruhsat') { play('kk-ruhsat'); super.pop('Ruhsat çıktı! Herkese +2', 0, top - 30, { size: 46, color: '#ffe066', life: 3 }); this.burst(0, top, 60, ['#ffe066', '#ff7a5c', '#fff', '#7fd1c2'], { speed: 460, up: 260 }); }
    if (e.type === 'puan') super.pop(`${name} ${e.n > 0 ? '+1' : '-1'}`, -180 + (e.n > 0 ? 0 : 360), top - 20, { size: 28, color: e.n > 0 ? '#9ff08a' : '#ff9d8a' });
  }
  fall(e) { const list = this.app.latest?.()?.kat ?? this.kat ?? []; this.wreck = { t: this.now, at: e.at, id: e.id, list: list.slice(e.at + 1).map((f, k) => ({ ...f, y: this.y(f.n), a: 0, vx: e.side * (50 + k * 34) + (random() - 0.5) * 60, vy: -40 - random() * 60, va: e.side * (0.3 + random() * 1.2), wait: k * 0.05 })) }; this.app.play('kk-yikildi'); this.shake = 26; }
  get d() { return this.now2?.durum[0]; }
  get mine() { return !!this.d && this.d.ph === PH.sira && this.crew[this.d.turn]?.id === this.my && this.t > 0; }
  clue() { return { mine: this.mine, used: this.used, can: !!this.me?.can, called: this.called, n: this.kat?.length ?? 1, stress: abs(this.d?.stress ?? 0) }; }
  mood() { return this.d ? (this.d.ph === PH.yikim ? 1 : 0.3 + abs(this.d.stress) * 0.6) : 0.3; }

  let_() { if (!this.mine) return; this.used = true; this.app.act({ k: 'birak', x: this.seen ?? 0 }); }
  key(code) { if (code === 'Space') this.let_(); }
  click(x, y) { const hit = this.buttons.find((b) => x > b.x && y > b.y && x < b.x + b.w && y < b.y + b.h); if (hit) { this.app.play('kk-dugme', 0.7); if (hit.act.k === 'zabita') this.called = true; if (hit.act.k === 'malzeme') this.pick = hit.act.n; return this.app.act(hit.act); } this.let_(); }

  // --- mahalle ---

  back(c, x0, y0, x1, y1) {
    const sky = c.createLinearGradient(0, this.y(TOP + 8), 0, 60); sky.addColorStop(0, '#2c2f63'); sky.addColorStop(0.45, '#a0527e'); sky.addColorStop(0.8, '#f08a5d'); sky.addColorStop(1, '#ffc773'); c.fillStyle = sky; c.fillRect(x0, y0, x1 - x0, y1 - y0); c.fillStyle = '#ffe6a3'; c.beginPath(); c.arc(-430, -330, 74, 0, PI * 2); c.fill();
    for (let i = 0; i < 40; i++) { const x = -1500 + hash(i) * 3000, y = this.y(TOP + 8) + hash(i + 60) * 700; c.fillStyle = 'rgba(255,255,255,.7)'; c.fillRect(x, y, 4, 4); } for (let i = 0; i < 8; i++) { const x = ((hash(i + 3) * 3200 + this.now * (6 + i)) % 3200) - 1600, y = -300 - hash(i + 30) * 1300; c.fillStyle = 'rgba(255,214,190,.4)'; for (const [a, b, r] of [[0, 0, 38], [44, 8, 30], [-42, 10, 28], [10, -18, 28]]) { c.beginPath(); c.arc(x + a, y + b, r, 0, PI * 2); c.fill(); } }
    for (const [layer, col, k] of [[0, '#8a4a72', 1.35], [1, '#5f3a64', 1]]) for (let i = 0; i < 17; i++) { const x = -1560 + i * 190 + layer * 70, w = 120 + hash(i + layer * 40) * 70, h = (170 + hash(i + 7 + layer * 20) * 330) * k; if (abs(x + w / 2) < (layer ? 250 : 0)) continue; c.fillStyle = col; c.fillRect(x, -h + 30, w, h); if (hash(i * 3 + layer) > 0.55) { c.fillRect(x + 14, -h + 6, 5, 26); c.fillRect(x + w - 20, -h + 2, 5, 30); } c.fillStyle = 'rgba(255,214,120,.55)'; for (let a = 0; a < 3; a++) for (let b = 0; b < h / 46 - 1; b++) if (hash(i * 13 + a * 5 + b * 3 + layer) > 0.56) c.fillRect(x + 16 + a * 36, -h + 50 + b * 44, 15, 19); }
    // Arsa: toprak, tahta perde, tabela
    c.fillStyle = '#7a4e38'; c.fillRect(x0, H * 0.55, x1 - x0, 2000); c.fillStyle = '#92614a'; c.fillRect(x0, H * 0.55, x1 - x0, 13); c.strokeStyle = INK; c.lineWidth = 4; for (let i = -16; i < 16; i++) { const x = i * 74; if (abs(x + 37) < 250) continue; c.fillStyle = i % 2 ? '#e0a83a' : '#d8973a'; c.fillRect(x, -36, 70, 72); c.strokeRect(x, -36, 70, 72); } c.fillStyle = '#fff'; c.save(); c.translate(-420, -78); c.rotate(-0.04); c.beginPath(); c.roundRect(-112, -38, 224, 76, 5); c.fill(); c.stroke(); this.text('SATILIK DAİRE', 0, -12, 33, { color: '#c9364e', line: null }); this.text('ruhsat yolda', 0, 18, 24, { color: INK, line: null, weight: 600 }); c.restore();
    for (const [x, r] of [[390, 34], [440, 24], [330, 20]]) { c.fillStyle = '#e8cf94'; c.beginPath(); c.moveTo(x - r * 2, H * 0.57); c.quadraticCurveTo(x, H * 0.57 - r * 2.6, x + r * 2, H * 0.57); c.fill(); c.stroke(); }
  }
  // Bir kat: rengi türünden, tabelası sahibinden
  story(c, f, dx = 0) {
    const { w, n } = f, own = COLORS[this.crew[f.by - 1]?.color ?? 7]?.hex ?? '#888'; c.save(); c.translate(f.x + dx, 0); c.strokeStyle = INK; c.lineWidth = 4.5; if (!f.by) { c.fillStyle = '#8d98a4'; c.fillRect(-w / 2, -H, w, H * 1.6); c.strokeRect(-w / 2, -H, w, H * 1.6); c.fillStyle = '#6f7a86'; c.fillRect(-32, -H + 14, 64, H - 14 + 34); c.strokeRect(-32, -H + 14, 64, H + 20); c.restore(); return; }
    c.fillStyle = WALLS[f.kind] ?? WALLS[0]; c.fillRect(-w / 2, -H, w, H); c.fillStyle = 'rgba(28,36,48,.12)'; c.fillRect(w / 2 - 14, -H, 14, H); c.strokeRect(-w / 2, -H, w, H); c.fillStyle = '#b9b2a6'; c.fillRect(-w / 2 - 6, -H, w + 12, 11); c.strokeRect(-w / 2 - 6, -H, w + 12, 11);
    const count = max(1, floor((w - 34) / 58)), gap = (w - 34) / count; for (let i = 0; i < count; i++) { const x = -w / 2 + 34 + gap * (i + 0.5) - 17, lit = hash(n * 7 + i * 3 + f.kind) > 0.45; c.fillStyle = lit ? '#ffd97a' : '#4a6272'; c.lineWidth = 3.5; c.fillRect(x, -H + 21, 32, 27); c.strokeRect(x, -H + 21, 32, 27); c.beginPath(); c.moveTo(x + 16, -H + 21); c.lineTo(x + 16, -H + 48); c.stroke(); if (f.kind % 2 && i % 2 === 0) { c.fillStyle = '#fff'; c.fillRect(x - 5, -H + 48, 42, 8); c.strokeRect(x - 5, -H + 48, 42, 8); } }
    c.fillStyle = own; c.lineWidth = 3.5; c.beginPath(); c.arc(-w / 2 + 19, -H / 2 + 5, 12, 0, PI * 2); c.fill(); c.stroke(); this.eyes(-w / 2 + 19, -H / 2 + 5, 12, 0);
    if (f.crack) { c.strokeStyle = '#3a2a22'; c.lineWidth = 3; for (let q = 0; q < f.crack * 2; q++) { const x = -w / 2 + 40 + hash(n + q * 9) * (w - 64); c.beginPath(); c.moveTo(x, -H + 11); c.lineTo(x + 7, -H + 26); c.lineTo(x - 3, -H + 38); c.lineTo(x + 6, -H + (f.crack > 1 ? H - 3 : 48)); c.stroke(); } } if (f.own) { c.fillStyle = MIX[f.own]; c.strokeStyle = INK; c.lineWidth = 2.5; for (let q = 0; q < f.own; q++) { c.beginPath(); c.arc(w / 2 - 12 - q * 14, -10, 5.5, 0, PI * 2); c.fill(); c.stroke(); } }
    c.restore();
  }

  draw(now, dt) {
    this.now2 = this.app.latest?.() ?? now; const d = now.durum[0], kat = this.kat = this.now2.kat, { box } = this, n = kat.length, v = now.vinc[0]; if (v) this.last = v; this.seen = v?.x; const col = d.ph >= PH.yikim, z0 = min(box.w / 800, box.h / 800), full = (n + 3) * H, z = col ? max(z0 * 0.42, min(z0, box.h / (full + 200))) : z0, tall = box.h / z, top = this.y(n - 1) - H, want = col ? min(70 - tall / 2 + 40, top + tall * 0.42) : min(top + tall / 2 - max(tall * 0.34, 74 * min(1, box.w / 620) / z + 232), 190 - tall / 2);
    this.eye = this.eye === null ? want : ease(this.eye, want, col ? 2.4 : 4, dt); const zz = ease(this.cam?.z ?? z, z, 3, dt); this.cam = { z: zz, x: -(box.x + box.w / 2 - this.w / 2) / zz, y: this.eye - (box.y + box.h / 2 - this.h / 2) / zz };
    this.bump = max(0, this.bump - dt * 4); this.tilt = ease(this.tilt, d.stress * 0.05 * min(1, max(0, (n - 6) / 5)), 3, dt); const lean = this.tilt * (1 + sin(this.now * 2.1) * 0.3), [x0, y0] = this.toWorld(0, 0), [x1, y1] = this.toWorld(this.w, this.h), off = (i) => (this.wreck ? 0 : -(n - 1 - i) * H * lean);
    this.world((c) => {
      this.back(c, x0 - 30, y0 - 30, x1 + 30, y1 + 30); this.crane(c, now, d, v, top, y0);
      kat.forEach((f, i) => { if (this.wreck && i > this.wreck.at) return; const y = this.y(i); if (y < y0 - 20 || y - H > y1 + 40) return; c.save(); c.translate(0, y); if (i === n - 1 && this.bump > 0) c.scale(1, 1 - this.bump * 0.07); this.story(c, f, off(i)); c.restore(); });
      if (v && !this.wreck) this.block(c, v, d, top); if (v?.sis && d.ph === PH.sira) this.fog(c, top); this.falling(c, dt); if (this.wind && this.now - this.wind.t < 1.2) { const k = (this.now - this.wind.t) / 1.2; c.strokeStyle = `rgba(255,255,255,${0.8 * (1 - k)})`; c.lineWidth = 7; for (let i = 0; i < 6; i++) { const y = top + i * 62 - 60, x = this.wind.side * (-600 + k * 1100 + hash(i) * 200); c.beginPath(); c.moveTo(x, y); c.bezierCurveTo(x + 60, y - 26, x + 110, y + 26, x + 180, y); c.stroke(); } }
      this.drift(dt); this.shouts();
    }); this.hud(d, now, v);
  }
  crane(c, now, d, v, top, y0) {
    const y = this.arm = ease(this.arm ?? top - 250, top - 250, 4, 1 / 60), mast = 470; c.strokeStyle = INK; c.lineWidth = 5; c.fillStyle = '#f2b632'; c.fillRect(mast - 17, y, 34, 5000); c.strokeRect(mast - 17, y - 60, 34, 5000); c.lineWidth = 4; for (let q = floor(y / 44) * 44; q < y + 1400; q += 44) { c.beginPath(); c.moveTo(mast - 17, q); c.lineTo(mast + 17, q + 44); c.moveTo(mast + 17, q); c.lineTo(mast - 17, q + 44); c.stroke(); }
    c.fillStyle = '#f2b632'; c.lineWidth = 5; c.fillRect(-SWING - 170, y - 14, mast + SWING + 290, 24); c.strokeRect(-SWING - 170, y - 14, mast + SWING + 290, 24); c.lineWidth = 3; for (let q = -SWING - 170; q < mast + 110; q += 34) { c.beginPath(); c.moveTo(q, y + 10); c.lineTo(q + 17, y - 14); c.lineTo(q + 34, y + 10); c.stroke(); } c.fillStyle = '#6b7683'; c.lineWidth = 5; c.fillRect(mast + 58, y - 22, 62, 64); c.strokeRect(mast + 58, y - 22, 62, 64); c.beginPath(); c.moveTo(mast, y - 60); c.lineTo(-SWING, y - 14); c.moveTo(mast, y - 60); c.lineTo(mast + 90, y - 20); c.stroke();
    const p = this.crew[d.turn]; c.fillStyle = '#cfe6f0'; c.beginPath(); c.roundRect(mast - 48, y + 14, 66, 62, 8); c.fill(); c.stroke(); if (p) this.ball(mast - 15, y + 47, 21, COLORS[p.color].hex, { look: PI * 0.8, shadow: false, line: 3.5 });
  }
  block(c, v, d, top) {
    const y0 = top - 118, k = d.ph === PH.iner || (d.ph === PH.zabita && v.fall > 0) ? v.fall : 0, y = y0 + (118) * k * k, x = v.x, own = this.mine; if (!k) { c.strokeStyle = INK; c.lineWidth = 6; c.beginPath(); c.moveTo(x, this.arm); c.lineTo(x, y - H - 34); c.moveTo(x, y - H - 34); c.lineTo(x - v.w / 2 + 12, y - H); c.moveTo(x, y - H - 34); c.lineTo(x + v.w / 2 - 12, y - H); c.stroke(); c.fillStyle = '#e23b4e'; c.lineWidth = 4; c.beginPath(); c.roundRect(x - 15, this.arm + 4, 30, 18, 5); c.fill(); c.stroke(); c.beginPath(); c.arc(x, y - H - 36, 8, 0, PI * 2); c.fill(); c.stroke(); }
    if (own && !k && !v.sis) { c.strokeStyle = 'rgba(255,255,255,.55)'; c.lineWidth = 4; c.setLineDash([10, 10]); c.beginPath(); for (const s of [-1, 1]) { c.moveTo(x + (s * v.w) / 2, y + 6); c.lineTo(x + (s * v.w) / 2, top); } c.stroke(); c.setLineDash([]); }
    c.save(); c.translate(0, y); this.story(c, { x, w: v.w, kind: v.kind, by: d.turn + 1, n: v.k, crack: 0, own: 0 }); if (v.heavy) { c.fillStyle = '#4b5563'; c.strokeStyle = INK; c.lineWidth = 4; c.beginPath(); c.roundRect(x - 40, -H - 20, 80, 22, 4); c.fill(); c.stroke(); this.text('AĞIR', x, -H - 9, 19, {}); } c.restore();
  }
  fog(c, top) { for (let i = 0; i < 12; i++) { const x = -420 + i * 76 + sin(this.now * 0.7 + i) * 24, y = top + 10 + (i % 3) * 58; c.fillStyle = 'rgba(232,226,238,.93)'; c.beginPath(); c.arc(x, y, 72, 0, PI * 2); c.fill(); } }
  falling(c, dt) {
    this.lost = this.lost.filter((f) => f.y < 2600); for (const f of this.lost) { f.vy += 1100 * dt; f.x += f.vx * dt; f.y += f.vy * dt; f.a += f.va * dt; c.save(); c.translate(f.x, f.y); c.rotate(f.a); c.translate(0, H / 2); this.story(c, { x: 0, w: f.w, kind: f.kind, by: 1, n: 1, crack: 2, own: 0 }); c.restore(); }
    if (!this.wreck) return; for (const f of this.wreck.list) { if ((f.wait -= dt) < 0) { f.vy += 760 * dt; f.x += f.vx * dt; f.y += f.vy * dt; f.a += f.va * dt; if (f.y > H * 0.5) { if (f.vy > 60) this.burst(f.x, H * 0.5, 9, ['#e8dcc4', '#c9bda5', '#a89a80'], { speed: 260, up: 90, size: 16, life: 1.3 }); f.y = H * 0.5; f.vy *= -0.2; f.vx *= 0.5; f.va *= 0.3; } } c.save(); c.translate(f.x, f.y - H / 2); c.rotate(f.a); c.translate(-f.x, H / 2); this.story(c, { ...f, crack: 3 }); c.restore(); }
    const k = min(1, (this.now - this.wreck.t) / 2.6); c.fillStyle = `rgba(222,208,184,${0.55 * sin(k * PI)})`; for (let i = 0; i < 14; i++) { c.beginPath(); c.arc((hash(i) - 0.5) * 900 * (0.4 + k), 20 - hash(i + 5) * 190 * k, 60 + 80 * k * hash(i + 9), 0, PI * 2); c.fill(); }
  }

  // Altta malzeme kartları ya da zabıta düğmesi, üstte kimin sırası ve binanın zoru
  hud(d, now, v) {
    this.buttons = []; if (!this.live || this.t < 0) return; const { box, me, c } = this, k = min(1, box.w / 620), x = box.x + box.w / 2, y = box.y + 6, who = this.crew[d.turn]?.name ?? '', own = this.mine, told = this.info?.told;
    const str = d.ph === PH.yikim ? `Bina ${this.app.nameOf(this.wreck?.id) || who} çıkarken yıkıldı` : d.ph === PH.cati ? `${TOP} kat, ruhsat tamam` : d.ph === PH.zabita ? 'Zabıta geldi' : own ? 'Sıra sende: malzemeni seç, katı bırak' : `${who} kat çıkıyor`, w = max(this.wide(str, 27 * k) + 34 * k, 250 * k), h = 60 * k; this.plate(x - w / 2, y, w, h, own ? '#ffe066' : '#fff', { r: 5 }); this.text(str, x, y + 20 * k, 27 * k, { color: INK, line: null });
    const s = min(1, abs(d.stress)), bw = w - 96 * k; this.text('Bina', x - w / 2 + 26 * k, y + 44 * k, 17 * k, { color: '#4a5563', line: null, weight: 600 }); c.fillStyle = '#d5dbe1'; c.fillRect(x - w / 2 + 50 * k, y + 39 * k, bw, 9 * k); c.fillStyle = s > 0.62 ? '#e0402c' : s > 0.35 ? '#f2a032' : '#3fa35c'; c.fillRect(x - w / 2 + 50 * k, y + 39 * k, bw * max(0.03, s), 9 * k); this.text(`${this.kat.length - 1}. kat`, x + w / 2 - 24 * k, y + 44 * k, 17 * k, { color: '#4a5563', line: null, weight: 600 });
    if (d.ph === PH.sira) { c.fillStyle = d.left < 3 ? '#e0402c' : '#4b6fa5'; c.fillRect(x - w / 2 + 4, y + h - 5 * k, (w - 8) * min(1, d.left / d.full), 3.5 * k); }
    const kk = max(k, 0.85), wz = 1 / this.cam.z, add = (px, py, pw, ph, act) => { const [ax, ay] = this.toWorld(px, py); this.buttons.push({ x: ax, y: ay, w: pw * wz, h: ph * wz, act }); }, bh = 68 * kk, by = box.y + box.h - bh - 8 * kk;
    if (own && me) { const four = me.payanda && this.kat.length > 3, bw2 = min(150 * kk, (box.w - 40) / 4), total = (bw2 + 8 * kk) * (four ? 4 : 3), sx = x - total / 2 + 4 * kk; STUFF.forEach((q, i) => { const px = sx + i * (bw2 + 8 * kk), on = me.stuff === i; this.plate(px, by, bw2, bh, on ? '#ffe066' : '#fff', { r: 6 }); c.fillStyle = MIX[i]; c.strokeStyle = INK; c.lineWidth = 2.5; c.beginPath(); c.arc(px + 19 * kk, by + 21 * kk, 10 * kk, 0, PI * 2); c.fill(); c.stroke(); this.text(`+${q.pay}`, px + bw2 - 18 * kk, by + 21 * kk, 25 * kk, { color: '#c9364e', line: null }); this.text(q.name, px + bw2 / 2, by + 41 * kk, min(19 * kk, bw2 / 6.4), { color: INK, line: null }); this.text(q.say, px + bw2 / 2, by + 58 * kk, min(12.5 * kk, bw2 / 9.6), { color: '#4a5563', line: null, weight: 600 }); add(px, by, bw2, bh, { k: 'malzeme', n: i }); });
      if (four) { const px = sx + 3 * (bw2 + 8 * kk); this.plate(px, by, bw2, bh, '#cdebd3', { r: 6 }); this.text('Payanda', px + bw2 / 2, by + 24 * kk, min(23 * kk, bw2 / 5.4), { color: INK, line: null }); this.text('kat yerine binayı', px + bw2 / 2, by + 43 * kk, min(13 * kk, bw2 / 9), { color: '#33553c', line: null, weight: 600 }); this.text('doğrult, tek hak', px + bw2 / 2, by + 56 * kk, min(13 * kk, bw2 / 9), { color: '#33553c', line: null, weight: 600 }); add(px, by, bw2, bh, { k: 'payanda' }); } }
    else if (me?.can && me.zabita) { const last = this.kat.at(-1), bw2 = 300 * kk; this.plate(x - bw2 / 2, by, bw2, bh, '#4b6fa5', { r: 6 }); this.text('Zabıta çağır', x, by + 23 * kk, 28 * kk, { w: 5 }); this.text(`${this.crew[last.by - 1]?.name ?? ''} çaldıysa payı senin, değilse 1 puan öde`, x, by + 47 * kk, 14.5 * kk, { line: null, weight: 600 }); add(x - bw2 / 2, by, bw2, bh, { k: 'zabita' }); }
    if (told && d.ph === PH.zabita) { const a = min(1, (this.now - (this.stamp?.t ?? 0)) * 6), sy = box.y + box.h * 0.4, big = 1 + (1 - a) * 1.4, to = this.crew[told.to]?.name, by2 = this.crew[told.by]?.name; c.save(); c.translate(x, sy); c.rotate(-0.06); c.scale(big, big); c.globalAlpha = a; const lines = told.ok ? ['KAÇAK', `${to} çalmış, ${told.n} puanı ${by2} aldı`] : ['TEMİZ', `${by2} boşuna çağırdı, ${told.n} puan ödedi`], pw = max(260 * k, this.wide(lines[1], 25 * k) + 40 * k); this.plate(-pw / 2, -62 * k, pw, 124 * k, '#fff', { line: told.ok ? '#c9364e' : '#2f8f4a', lw: 8, r: 8 }); this.text(lines[0], 0, -16 * k, 66 * k, { color: told.ok ? '#c9364e' : '#2f8f4a', line: null }); this.text(lines[1], 0, 36 * k, 25 * k, { color: INK, line: null }); c.restore(); }
  }
}
