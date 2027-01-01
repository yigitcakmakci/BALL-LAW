// TEK KEPENK'in görüntüsü: gece açık bir büfe. Üstte dolaplar, ortada tost makineleri, altta tezgâh ve sokaktaki müşteriler.
import { COLORS } from '../shared.js';
import { INK, Scene, ease, shade } from '../parti/scene.js';
import { AYRAN, CAY, COOK, COUNTER, EKMEK, FIELD, GAS, KARISIK, KASAR, KASARLI, MACHINES, POT, R, SEATS, SHOVE, STATIONS, SUCUK, SUCUKLU, TIME, TUP, YANIK } from './rules.js';
import { ST, offer } from './game.js';
const { sin, cos, PI, max, min, floor, abs, ceil, hypot } = Math;

const SKINS = ['#e8b98a', '#c98d5c', '#f0cda6', '#a86f45', '#dba57a'], HATS = ['#4b6fa5', '#a5484b', '#3f7d5a', '#7a5aa0', '#c08a2e', '#5a6470'], hash = (i) => ((sin(i * 91.7) * 43758.5) % 1 + 1) % 1, SLAM = 0.95; // kepenk yere bu saniyede vurur, sesi de ona göre (kp-kepenk)

export default class Bufe extends Scene {
  walk = new Map(); swings = new Map(); lids = [1, 1, 1];
  fresh() { this.walk.clear(); this.swings.clear(); this.lids = [1, 1, 1]; this.gone = []; this.shown = 0; }
  near() { return true; }
  hear(e) {
    const { play } = this.app, mine = e.id === this.my;
    if (e.type === 'servis') { this.pop(`+${e.n}`, e.x, e.y - 14, { color: mine ? '#ffe066' : '#fff', size: mine ? 40 : 28 }); this.burst(e.x, e.y, 6 + e.n * 3, ['#ffd23f', '#fff3b0', '#e6b53a']); play('kp-bahsis', mine ? 1 : 0.4); }
    if (e.type === 'puan') this.pop(`${e.n > 0 ? '+' : ''}${e.n}`, e.x, e.y - 34, { color: e.n > 0 ? '#9ff08a' : '#ff9d8a', size: 32 });
    if (e.type === 'pisti') { play('kp-zil', 0.6); this.pop('Hazır', e.x, e.y - 52, { color: '#9ff08a', size: 26 }); }
    if (e.type === 'yandi') { play('kp-yandi', 0.8); this.pop('Yandı!', e.x, e.y - 52, { color: '#ff8f5a', size: 34, life: 2 }); this.shake = 5; }
    if (e.type === 'bas') { play('kp-bas', mine ? 0.9 : 0.4); }
    if (e.type === 'al' || e.type === 'koy') play('kp-al', mine ? 0.8 : 0.15);
    if (e.type === 'dustu') play('kp-dustu', 0.4); if (e.type === 'cop') play('kp-dustu', 0.7);
    if (e.type === 'tup') { play('kp-tup'); this.pop('Tüp takıldı', e.x + 40, e.y - 40, { color: '#9ff08a', size: 26 }); }
    if (e.type === 'tupbitti') { play('denied'); this.pop('TÜP BİTTİ', 600, 250, { color: '#ff8f5a', size: 52, life: 2.6 }); }
    if (e.type === 'geldi') play('kp-kapi', 0.35);
    if (e.type === 'kacti') { this.pop('Gitti!', e.x, e.y - 40, { color: '#ff9d8a', size: 30 }); play('kp-gitti', 0.6); }
    if (e.type === 'kasa') { this.pop('KASA DOLDU', 600, 440, { color: '#9ff08a', size: 54, life: 2.6 }); play('kp-kasa'); }
    if (e.type === 'kepenk') { this.sold = !e.full; this.shut = false; play('kp-kepenk'); } if (e.type === 'bitis') { this.outro(e); this.pops = []; }
    if (e.type === 'omuz') { this.swings.set(this.crew.findIndex((p) => p.id === e.id), this.now + 0.22); if (e.hit) { this.burst(e.x, e.y, 8, ['#fff', '#ffe066']); play('kp-omuz', 0.9); if (mine || e.hit === this.my) this.shake = 7; } }
    if (e.type === 'takas') { play('swap', 0.6); this.burst(e.x, e.y, 6, ['#a98bf5']); this.burst(e.x2, e.y2, 6, ['#a98bf5']); }
  }
  clue() { const { me, state: s } = this; return { hold: me?.hold ?? 0, can: !!this.deal?.do && !this.deal.weak, gas: s?.gas ?? 100, burnt: s?.mak.some((m) => m.st === ST.burnt), shoved: this.pushed }; }
  key(code, down) { if (down && code !== 'Space') this.pushed = true; }
  mood() { return 0.3 + min(0.3, (this.count ?? 0) * 0.06) + (TIME - this.t < 20 ? 0.3 : 0); }

  // --- büfe ---

  paint(g) {
    const W = FIELD.w; g.fillStyle = '#1d2540'; g.fillRect(-400, -300, W + 800, 1500);
    // Zemin: kareli fayans
    for (let y = 104, r = 0; y < 560; y += 48, r++) for (let x = 0, i = 0; x < W; x += 48, i++) { g.fillStyle = (r + i) % 2 ? '#e9e2d0' : '#cfc6b1'; g.fillRect(x, y, 48, 48); }
    g.fillStyle = 'rgba(28,36,48,.16)'; g.fillRect(0, 104, W, 16);
    // Yağ lekeleri
    for (let i = 0; i < 9; i++) { g.fillStyle = 'rgba(150,110,50,.14)'; g.beginPath(); g.ellipse(100 + hash(i) * 1000, 170 + hash(i + 30) * 340, 26 + hash(i + 7) * 22, 12, hash(i) * 3, 0, PI * 2); g.fill(); }
    // Arka tezgâh
    g.strokeStyle = INK; g.lineWidth = 4; g.fillStyle = '#c7353a'; g.fillRect(-4, -300, W + 8, 330); for (let x = 0; x < W; x += 40) { g.fillStyle = (x / 40) % 2 ? '#d8434a' : '#c7353a'; g.fillRect(x, -300, 40, 330); }
    g.fillStyle = '#aeb8c2'; g.fillRect(-4, 30, W + 8, 74); g.strokeRect(-4, 30, W + 8, 74); g.fillStyle = '#d5dde4'; g.fillRect(-2, 32, W + 4, 12); g.fillStyle = '#8d98a4'; for (let x = 60; x < W; x += 120) g.fillRect(x, 52, 3, 48);
    for (const s of STATIONS) this.station(g, s);
    // Fiyat tahtası
    g.fillStyle = '#20342c'; g.beginPath(); g.roundRect(530, -20, 160, 84, 5); g.fill(); g.stroke(); g.fillStyle = '#fff'; g.font = '700 17px "Barlow Condensed", sans-serif'; g.fillText('TOST   60', 548, 6); g.fillText('ÇAY   15', 548, 28); g.fillText('VERESİYE YOK', 548, 50);
    // Ön tezgâh, sokak
    g.fillStyle = '#262f4e'; g.fillRect(-400, 616, W + 800, 500); for (let x = -400; x < W + 400; x += 70) { g.fillStyle = '#2d3759'; g.beginPath(); g.roundRect(x + 2, 632 + ((x / 70) % 2) * 6, 64, 40, 4); g.fill(); g.beginPath(); g.roundRect(x + 30, 680, 64, 40, 4); g.fill(); }
    g.fillStyle = '#9b5b2c'; g.fillRect(-6, COUNTER.y, W + 12, COUNTER.h); g.strokeRect(-6, COUNTER.y, W + 12, COUNTER.h); g.fillStyle = '#c47a3e'; g.fillRect(-4, COUNTER.y + 2, W + 8, 26); g.fillStyle = '#7f4720'; for (let x = 50; x < W; x += 100) g.fillRect(x, COUNTER.y + 30, 3, 28);
    for (const s of SEATS) { g.fillStyle = '#f3ead2'; g.lineWidth = 3; g.beginPath(); g.ellipse(s.x, COUNTER.y + 15, 34, 9, 0, 0, PI * 2); g.fill(); g.stroke(); }
    // Yan duvarlar
    g.lineWidth = 5; g.fillStyle = '#7d2a30'; g.fillRect(-26, -300, 24, 916); g.strokeRect(-26, -300, 24, 916); g.fillRect(W + 2, -300, 24, 916); g.strokeRect(W + 2, -300, 24, 916);
  }
  station(g, s) {
    const { x, y, w, h } = s.box; g.strokeStyle = INK; g.lineWidth = 3.5;
    if (s.kind === 'kasa') { g.fillStyle = '#a8713c'; g.beginPath(); g.roundRect(x + 4, 40, w - 8, 58, 5); g.fill(); g.stroke(); g.fillStyle = '#7d4f26'; g.fillRect(x + 12, 48, w - 24, 34); g.strokeRect(x + 12, 48, w - 24, 34); for (let i = 0; i < 5; i++) this.item(s.item, x + 26 + (i % 3) * 28, 60 + floor(i / 3) * 12, 0.72, g); }
    if (s.kind === 'dolap') { g.fillStyle = '#eef4f8'; g.beginPath(); g.roundRect(x + 4, -40, w - 8, 140, 8); g.fill(); g.stroke(); g.fillStyle = '#8fd0ea'; g.beginPath(); g.roundRect(x + 14, -28, w - 28, 104, 4); g.fill(); g.stroke(); for (let i = 0; i < 6; i++) this.item(AYRAN, x + 32 + (i % 3) * 28, 8 + floor(i / 3) * 42, 0.8, g); g.lineWidth = 2; g.beginPath(); g.moveTo(x + 14, 24); g.lineTo(x + w - 14, 24); g.stroke(); }
    if (s.kind === 'ocak') { g.fillStyle = '#3b434e'; g.beginPath(); g.roundRect(x + 4, 42, w - 8, 56, 5); g.fill(); g.stroke(); }
    if (s.kind === 'depo') { g.fillStyle = '#59636f'; g.beginPath(); g.roundRect(x, y, w + 6, h, 6); g.fill(); g.stroke(); for (let i = 0; i < 3; i++) this.item(TUP, x + 28, y + 26 + i * 42, 1, g); }
    if (s.kind === 'tup') { g.fillStyle = '#59636f'; g.beginPath(); g.roundRect(x - 6, y, w + 6, h, 6); g.fill(); g.stroke(); }
    if (s.kind === 'cop') { g.fillStyle = '#4c7a4a'; g.beginPath(); g.roundRect(x + 4, y + 4, w - 8, h - 8, 9); g.fill(); g.stroke(); g.fillStyle = '#26402a'; g.beginPath(); g.ellipse(x + w / 2, y + 26, 17, 11, 0, 0, PI * 2); g.fill(); g.stroke(); }
  }
  // Eldeki şeyin resmi
  item(k, x, y, q = 1, c = this.c) {
    c.save(); c.translate(x, y); c.scale(q, q); c.strokeStyle = INK; c.lineWidth = 2.4; c.lineJoin = 'round';
    const bread = (color, dy = 0) => { c.fillStyle = color; c.beginPath(); c.moveTo(-15, 9 + dy); c.lineTo(-15, -3 + dy); c.quadraticCurveTo(-17, -12 + dy, -6, -11 + dy); c.lineTo(6, -11 + dy); c.quadraticCurveTo(17, -12 + dy, 15, -3 + dy); c.lineTo(15, 9 + dy); c.closePath(); c.fill(); c.stroke(); };
    if (k === EKMEK) { bread('#e9b76a'); c.fillStyle = '#fbe3b3'; c.beginPath(); c.roundRect(-10, -6, 20, 11, 4); c.fill(); }
    if (k === KASAR) { c.fillStyle = '#ffd23f'; c.beginPath(); c.moveTo(-15, 8); c.lineTo(15, 8); c.lineTo(15, -2); c.lineTo(-8, -10); c.lineTo(-15, -2); c.closePath(); c.fill(); c.stroke(); c.fillStyle = '#e0a51f'; for (const [a, b] of [[-6, 3], [5, 2], [1, -3]]) { c.beginPath(); c.arc(a, b, 2.4, 0, PI * 2); c.fill(); } }
    if (k === SUCUK) for (const [a, b] of [[-7, 3], [7, 3], [0, -5]]) { c.fillStyle = '#b3342b'; c.beginPath(); c.arc(a, b, 7.4, 0, PI * 2); c.fill(); c.stroke(); c.fillStyle = '#f0a08a'; c.fillRect(a - 3, b - 2, 2, 2); c.fillRect(a + 1, b + 1, 2, 2); }
    if ([KASARLI, SUCUKLU, KARISIK, YANIK].includes(k)) { const burnt = k === YANIK; bread(burnt ? '#2b2422' : '#c98a3c', 3); if (k !== SUCUKLU && !burnt) { c.fillStyle = '#ffd23f'; c.beginPath(); c.moveTo(-16, 0); c.lineTo(16, 0); c.lineTo(14, 6); c.lineTo(8, 3); c.lineTo(2, 8); c.lineTo(-5, 3); c.lineTo(-12, 7); c.closePath(); c.fill(); c.stroke(); } if (k === SUCUKLU || k === KARISIK) for (const a of [-9, 0, 9]) { c.fillStyle = '#c23a2e'; c.beginPath(); c.arc(a, k === KARISIK ? -1 : 2, 4.6, 0, PI * 2); c.fill(); c.stroke(); } bread(burnt ? '#3a302c' : '#e3a552', -5); c.strokeStyle = burnt ? '#15110f' : '#a8692a'; c.lineWidth = 2; for (const a of [-7, 0, 7]) { c.beginPath(); c.moveTo(a - 3, -12); c.lineTo(a + 3, 1); c.stroke(); } }
    if (k === CAY) { c.fillStyle = '#fff'; c.beginPath(); c.ellipse(0, 11, 14, 4.5, 0, 0, PI * 2); c.fill(); c.stroke(); c.fillStyle = '#b8401c'; c.beginPath(); c.moveTo(-8, -12); c.quadraticCurveTo(-3, -1, -7, 9); c.lineTo(7, 9); c.quadraticCurveTo(3, -1, 8, -12); c.closePath(); c.fill(); c.stroke(); c.fillStyle = 'rgba(255,255,255,.6)'; c.fillRect(-4, -9, 2, 7); }
    if (k === AYRAN) { c.fillStyle = '#fff'; c.beginPath(); c.moveTo(-9, -9); c.lineTo(9, -9); c.lineTo(7, 12); c.lineTo(-7, 12); c.closePath(); c.fill(); c.stroke(); c.fillStyle = '#3b8fd4'; c.fillRect(-7, -2, 14, 6); c.fillStyle = '#d6e6f2'; c.beginPath(); c.ellipse(0, -9, 10, 3.6, 0, 0, PI * 2); c.fill(); c.stroke(); }
    if (k === TUP) { c.fillStyle = '#2f86c9'; c.beginPath(); c.roundRect(-13, -9, 26, 27, 9); c.fill(); c.stroke(); c.fillStyle = '#d5dde4'; c.beginPath(); c.roundRect(-6, -17, 12, 9, 2); c.fill(); c.stroke(); c.fillStyle = 'rgba(255,255,255,.45)'; c.fillRect(-8, -3, 4, 13); }
    c.restore();
  }

  // --- kare ---

  draw(now, dt) {
    const { me, box } = this, z0 = min((box.w - 16) / FIELD.w, (box.h - 16) / (FIELD.h + 30)); this.state = { mak: now.mak, floor: now.yer, seats: SEATS.map((_, i) => now.mus.find((m) => m.i === i) ?? null), gas: now.ocak[0].gas, tea: now.ocak[0].tea };
    if (z0 > 0.55 || !me) this.fit({ x: 0, y: -10, w: FIELD.w, h: FIELD.h + 40 }, 8); else this.follow(me.x, me.y - 0, { w: FIELD.w, h: FIELD.h + 40 }, 0.62, dt);
    this.count = now.mus.length; const deal = this.deal = me && this.live && !this.coda && !(me.don > 0) ? offer(this.state, me) : null;
    if (this.coda) this.lens(FIELD.w / 2, FIELD.h / 2 + 10, z0);
    this.world((c) => {
      c.fillStyle = '#1d2540'; c.fillRect(-3000, -2000, 7000, 5000); this.ground('bufe', { x: -30, y: -300, w: FIELD.w + 60, h: 1100 }, (g) => this.paint(g), min(1.6, max(0.8, this.cam.z * this.k)));
      this.burner(c, now); now.mak.forEach((m, i) => this.machine(c, m, i, dt));
      for (const q of now.yer) { this.shadow(q.x, q.y, 14); this.item(q.item, q.x, q.y + sin(this.now * 5 + q.id) * 1.5, 1.05); }
      if (deal?.do && !deal.weak) this.ring(c, deal, me);
      const men = now.men.map((m) => (this.crew[m.i]?.id === this.my && me ? { ...m, x: me.x, y: me.y, a: hypot(me.vx, me.vy) > 30 ? Math.atan2(me.vy, me.vx) : m.a, hold: me.hold, own: true } : m)).sort((a, b) => a.y - b.y); for (const m of men) this.cook(c, m, dt); if (this.coda) this.shutter(c);
      for (const g of now.mus) this.guest(c, g); this.drift(dt); this.shouts();
    });
    if (this.live) this.hud(now, deal);
  }
  ring(c, deal, me) {
    const at = deal.do === 'servis' ? { x: SEATS[deal.i].x, y: COUNTER.y + 12, w: 88, h: 34 } : deal.i !== undefined ? { x: MACHINES[deal.i].x, y: 318, w: 116, h: 80 } : null; if (at) { c.strokeStyle = '#ffe066'; c.lineWidth = 4; c.setLineDash([12, 8]); c.lineDashOffset = -this.now * 24; c.beginPath(); c.roundRect(at.x - at.w / 2, at.y - at.h / 2, at.w, at.h, 12); c.stroke(); c.setLineDash([]); return; }
    const st = STATIONS.filter((s) => hypot(s.x - me.x, s.y - me.y) < 90).sort((p, q) => hypot(p.x - me.x, p.y - me.y) - hypot(q.x - me.x, q.y - me.y))[0]; if (st && deal.do !== 'al') { const b = st.box, y = max(36, b.y); c.strokeStyle = '#ffe066'; c.lineWidth = 4; c.setLineDash([12, 8]); c.lineDashOffset = -this.now * 24; c.beginPath(); c.roundRect(max(2, b.x - 2), y, b.w + 4, b.y + b.h - y + 2, 8); c.stroke(); c.setLineDash([]); }
  }
  burner(c, now) {
    const { gas, tea } = now.ocak[0], s = STATIONS[4].box, x = s.x + s.w / 2, on = gas > 0; c.strokeStyle = INK; c.lineWidth = 3;
    if (on) for (const d of [-22, -8, 6]) { c.fillStyle = '#5ab8ff'; c.beginPath(); c.moveTo(x + d - 6, 66); c.lineTo(x + d, 54 + sin(this.now * 20 + d) * 3); c.lineTo(x + d + 6, 66); c.fill(); }
    c.fillStyle = '#c9d2da'; c.beginPath(); c.ellipse(x - 8, 38, 28, 21, 0, 0, PI * 2); c.fill(); c.stroke(); c.beginPath(); c.moveTo(x + 18, 32); c.lineTo(x + 36, 20); c.lineTo(x + 38, 27); c.lineTo(x + 20, 42); c.fill(); c.stroke(); c.fillStyle = '#e8eef3'; c.beginPath(); c.ellipse(x - 8, 12, 18, 14, 0, 0, PI * 2); c.fill(); c.stroke(); c.fillStyle = INK; c.beginPath(); c.arc(x - 8, -3, 4, 0, PI * 2); c.fill();
    for (let i = 0; i < POT; i++) { c.globalAlpha = i < tea ? 1 : 0.25; this.item(CAY, s.x + 22 + i * 28, 84, 0.72); } c.globalAlpha = 1; if (on) this.steam(c, x + 38, 14, 0.7);
    // Takılı tüp ve göstergesi
    const low = gas < 25; this.item(TUP, 26, 318, 1.5); c.fillStyle = '#1c2430'; c.beginPath(); c.roundRect(8, 356, 42, 13, 4); c.fill(); c.fillStyle = gas <= 0 ? '#ff5a3c' : low ? '#ffb03c' : '#6fdc6a'; c.fillRect(11, 359, 36 * max(0, gas / GAS), 7); if (low && this.now % 0.7 < 0.42) this.text(gas <= 0 ? 'TÜP BİTTİ' : 'TÜP AZ', 58, 254, 24, { color: '#ff8f5a' });
  }
  steam(c, x, y, k = 1, color = '255,255,255') { for (let i = 0; i < 3; i++) { const q = (this.now * 0.7 + i / 3) % 1; c.fillStyle = `rgba(${color},${0.45 * (1 - q) * k})`; c.beginPath(); c.arc(x + sin(q * 6 + i * 2) * 7, y - q * 42, 5 + q * 10, 0, PI * 2); c.fill(); } }
  machine(c, m, i, dt) {
    const { x } = MACHINES[i], y = 318, shut = m.st === ST.open ? 1 : 0; this.lids[i] = ease(this.lids[i], shut, 14, dt); const up = this.lids[i];
    c.fillStyle = 'rgba(20,24,34,.25)'; c.beginPath(); c.roundRect(x - 50, 296, 104, 66, 8); c.fill(); c.strokeStyle = INK; c.lineWidth = 3.5; c.fillStyle = '#7a4d2a'; c.beginPath(); c.roundRect(x - 52, 282, 104, 70, 6); c.fill(); c.stroke();
    c.fillStyle = '#5a636e'; c.beginPath(); c.roundRect(x - 40, y - 26, 80, 50, 7); c.fill(); c.stroke(); c.strokeStyle = '#3b424b'; c.lineWidth = 3; for (let q = -30; q <= 30; q += 12) { c.beginPath(); c.moveTo(x + q, y - 20); c.lineTo(x + q, y + 18); c.stroke(); }
    if (m.st === ST.open) { if (m.b) this.item(EKMEK, x, y + 2, 1.35); if (m.k) this.item(KASAR, x - (m.s ? 11 : 0), y - 3, 0.95); if (m.s) this.item(SUCUK, x + (m.k ? 12 : 0), y - 1, 0.9); }
    // Kapak: açıkken geride durur
    c.save(); c.translate(x, y - 26); c.scale(1, 1 - up * 1.55); c.strokeStyle = INK; c.lineWidth = 3.5; c.fillStyle = m.st === ST.burnt ? '#3a3230' : '#c7353a'; c.beginPath(); c.roundRect(-40, 0, 80, 48, 7); c.fill(); c.stroke(); if (up < 0.5) { c.fillStyle = '#1c2430'; c.beginPath(); c.roundRect(-14, 40, 28, 12, 4); c.fill(); } c.restore();
    if (m.st === ST.cook) { const stop = this.state.gas <= 0; this.dial(x, y - 2, 17, m.p / COOK, stop ? '#9aa6b4' : '#ffb03c'); if (!stop) this.steam(c, x + 30, y - 24, 0.8); }
    if (m.st === ST.ready) { const q = 1 + abs(sin(this.now * 7)) * 0.12, hot = m.p > 4; this.item(m.k && m.s ? KARISIK : m.k ? KASARLI : SUCUKLU, x, y - 4, 1.25 * q); this.dial(x, y - 2, 27, 1 - m.p / 7, hot ? '#ff5a3c' : '#6fdc6a', 'rgba(28,36,48,.4)', 5); if (hot) this.steam(c, x, y - 24, 1, '90,80,80'); }
    if (m.st === ST.burnt) { this.item(YANIK, x, y - 4, 1.2); this.steam(c, x - 14, y - 20, 1.3, '50,46,48'); this.steam(c, x + 16, y - 26, 1.3, '50,46,48'); }
  }
  cook(c, m, dt) {
    const p = this.crew[m.i]; if (!p) return; const color = COLORS[p.color].hex, on = (k) => (m.f & k ? 1 : 0), swing = (this.swings.get(m.i) ?? 0) > this.now ? 11 : 0, was = this.walk.get(m.i) ?? { x: m.x, y: m.y, s: 0 }; was.s += hypot(m.x - was.x, m.y - was.y) * 0.05; was.x = m.x; was.y = m.y; this.walk.set(m.i, was); void dt;
    const x = m.x + cos(m.a) * swing, y = m.y + sin(m.a) * swing - abs(sin(was.s)) * 4, back = sin(m.a) < -0.4; if (m.hold && back) this.carried(m, x, y);
    this.ball(x, y, R, color, { look: this.coda ? PI / 2 : m.a, mood: on(16) ? 'x' : this.coda ? 'o' : '', squash: swing ? 0.2 : 0 });
    // Kâğıt şapka
    c.fillStyle = '#fff'; c.strokeStyle = INK; c.lineWidth = 2; c.beginPath(); c.moveTo(x - 14, y - R * 0.72); c.lineTo(x - 11, y - R - 9); c.lineTo(x + 11, y - R - 9); c.lineTo(x + 14, y - R * 0.72); c.quadraticCurveTo(x, y - R * 0.95, x - 14, y - R * 0.72); c.fill(); c.stroke(); c.fillStyle = color; c.fillRect(x - 11.5, y - R - 3, 23, 3.5);
    this.marks({ don: on(1), ters: on(2), hizli: on(4), yavas: on(8), vx: cos(m.a), vy: sin(m.a) }, x, y, R); if (m.hold && !back) this.carried(m, x, y);
    if (m.own && this.live) { c.fillStyle = color; c.strokeStyle = INK; c.lineWidth = 2.6; const q = y - R - 24 - abs(sin(this.now * 4)) * 4; c.beginPath(); c.moveTo(x - 9, q - 8); c.lineTo(x + 9, q - 8); c.lineTo(x, q + 4); c.closePath(); c.fill(); c.stroke(); if (this.me.cool > 0) this.dial(x, y, R + 9, 1 - this.me.cool / SHOVE.cool, 'rgba(255,255,255,.7)', 'rgba(0,0,0,0)', 3); } else this.text(p.name, x, y + R + 13, 16);
  }
  carried(m, x, y) { const ox = x + cos(m.a) * 19, oy = y + sin(m.a) * 12 + 5, { c } = this; if (m.hold >= KASARLI && m.hold <= KARISIK) { c.fillStyle = '#fff'; c.strokeStyle = INK; c.lineWidth = 2; c.beginPath(); c.ellipse(ox, oy + 9, 20, 7, 0, 0, PI * 2); c.fill(); c.stroke(); } this.item(m.hold, ox, oy, m.hold === TUP ? 1.25 : 1.05); }
  // Kepenk iner, yarıda takılır, sonra gürültüyle kapanır. Kasa dolmadıysa üstünde ilan asılı
  shutter(c) {
    const t = this.late, slow = this.coda.calm, k = slow ? min(1, t) : t < 0.42 ? 0.6 * (max(0, t - 0.08) / 0.34) ** 1.4 : t < SLAM - 0.1 ? 0.6 : min(1, 0.6 + 0.4 * ((t - SLAM + 0.1) / 0.1) ** 2), hop = !slow && t > SLAM && t < SLAM + 0.16 ? sin(((t - SLAM) / 0.16) * PI) * 15 : 0;
    const jam = !slow && t > 0.42 && t < SLAM - 0.1 ? sin(t * 90) * 2.5 : 0, y = -70 + 686 * k - hop + jam, W = FIELD.w; if (t >= SLAM && !slow && !this.shut) { this.shut = true; this.shake = 8; this.burst(W * 0.25, 616, 14, ['#cfc6b1', '#aeb8c2'], { speed: 220, up: 60 }); this.burst(W * 0.75, 616, 14, ['#cfc6b1', '#aeb8c2'], { speed: 220, up: 60 }); }
    c.save(); c.beginPath(); c.rect(-2, -300, W + 4, y + 300); c.clip(); c.fillStyle = '#98a4b0'; c.fillRect(-2, -300, W + 4, y + 300); for (let q = y - 24; q > -330; q -= 26) { c.fillStyle = '#b9c3cc'; c.fillRect(-2, q - 15, W + 4, 7); c.fillStyle = '#6d7884'; c.fillRect(-2, q, W + 4, 4); }
    this.text('TEK KEPENK', W / 2, y - 262, 150, { color: '#c7353a', line: null }); if (this.sold) { c.translate(W / 2 + 290, y - 116); c.rotate(-0.07); c.fillStyle = '#fff6dc'; c.strokeStyle = INK; c.lineWidth = 3; c.fillRect(-140, -52, 280, 104); c.strokeRect(-140, -52, 280, 104); this.text('DEVREN SATILIK', 0, 2, 44, { color: INK, line: null }); c.fillStyle = 'rgba(232,214,150,.9)'; c.fillRect(-152, -62, 44, 18); c.fillRect(110, -62, 44, 18); }
    c.restore(); c.fillStyle = '#4b545f'; c.strokeStyle = INK; c.lineWidth = 4; c.fillRect(-2, y - 20, W + 4, 20); c.strokeRect(-2, y - 20, W + 4, 20); c.fillStyle = INK; c.beginPath(); c.roundRect(W / 2 - 34, y - 14, 68, 8, 4); c.fill();
  }
  guest(c, g) {
    const { x } = SEATS[g.i], late = g.left < 0.32, jump = this.coda && !this.coda.calm ? max(0, sin(min(1, max(0, this.late - SLAM) / 0.34) * PI)) * 22 : 0, y = 652 - jump + sin(this.now * (late ? 14 : 2.4) + g.i) * (late ? 2.5 : 1.5), skin = SKINS[g.who % 5], hat = HATS[g.who % 6];
    this.ball(x, y, 27, skin, { look: -PI / 2 + sin(this.now * 0.8 + g.i * 2) * 0.5, mood: late ? 'o' : '' }); c.strokeStyle = INK; c.lineWidth = 2.6; c.fillStyle = hat; c.beginPath(); if (g.who % 3) { c.ellipse(x, y - 17, 24, 13, 0, PI, 0); c.closePath(); } else c.roundRect(x - 20, y - 38, 40, 21, 6); c.fill(); c.stroke(); if (g.who % 2) { c.strokeStyle = '#3a2a22'; c.lineWidth = 5; c.beginPath(); c.moveTo(x - 9, y + 12); c.quadraticCurveTo(x, y + 6, x + 9, y + 12); c.stroke(); }
    if (this.coda) return; // Sipariş balonu tezgâhın üstünde
    const list = [g.w1, g.w2].filter(Boolean), w = 20 + list.length * 40, by = 496, warn = late && this.now % 0.5 < 0.25; c.fillStyle = warn ? '#ffc9b8' : '#fff'; c.strokeStyle = INK; c.lineWidth = 3; c.beginPath(); c.roundRect(x - w / 2, by, w, 50, 10); c.fill(); c.stroke(); c.beginPath(); c.moveTo(x - 8, by + 48.5); c.lineTo(x, by + 60); c.lineTo(x + 8, by + 48.5); c.fill(); c.stroke();
    list.forEach((k, i) => this.item(k, x + (i - (list.length - 1) / 2) * 40, by + 21, 1.05)); c.fillStyle = '#d9d2c2'; c.fillRect(x - w / 2 + 7, by + 38, w - 14, 6); c.fillStyle = g.left > 0.62 ? '#3fae4a' : g.left > 0.32 ? '#f0a42c' : '#e0402c'; c.fillRect(x - w / 2 + 7, by + 38, (w - 14) * g.left, 6);
  }

  // Üstte süre ve kasa, altta ne yapabileceğin
  hud(now, deal) {
    const { box, c } = this, x = box.x + box.w / 2, k = min(1, box.w / 520), { served, goal } = now.ocak[0], left = max(0, ceil(TIME - max(0, this.t))), full = served >= goal, w = 250 * k, y = box.y + 8;
    this.plate(x - w / 2, y, w, 44 * k, full ? '#2f9a4c' : '#fff6dc', { r: 6 }); this.text(String(left), x - w / 2 + 34 * k, y + 23 * k, 32 * k, { color: left <= 10 ? '#d8302a' : full ? '#fff' : INK, line: null });
    c.fillStyle = 'rgba(28,36,48,.22)'; c.fillRect(x - w / 2 + 68 * k, y + 25 * k, w - 82 * k, 10 * k); c.fillStyle = full ? '#d8ffd0' : '#e0a51f'; c.fillRect(x - w / 2 + 68 * k, y + 25 * k, (w - 82 * k) * min(1, served / goal), 10 * k); this.text(full ? 'Kasa doldu' : `Kasa: ${served}/${goal} servis`, x - w / 2 + 68 * k, y + 14 * k, 18 * k, { color: full ? '#fff' : INK, line: null, align: 'left', weight: 700 });
    if (deal) { const key = matchMedia('(pointer: coarse)').matches ? 'Yap tuşu' : 'Boşluk', str = deal.do ? `${key}: ${deal.text}` : deal.text, q = this.wide(str, 24 * k) + 28, py = box.y + box.h - 50 * k; this.plate(x - q / 2, py, q, 40 * k, deal.do ? (deal.weak ? '#e6e0d2' : '#ffe066') : '#c9c3b8', { r: 6 }); this.text(str, x, py + 21 * k, 24 * k, { color: INK, line: null }); }
    void shade;
  }
}
