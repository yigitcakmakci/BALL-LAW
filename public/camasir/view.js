// KİRLİ ÇAMAŞIR'ın görüntüsü: apartman avlusunda ipe asılı çarşaf. Altta oyuncular; oylamada topuna tıklanan mandalı yer.
import { COLORS } from '../shared.js';
import { INK, Scene, ease } from '../parti/scene.js';
import { INKPOT, PAPER, PH, STEP, TURN, VOTE, warp } from './rules.js';
const { sin, PI, max, min, floor, abs, ceil, hypot } = Math;

const hash = (i) => ((sin(i * 57.3) * 43758.5) % 1 + 1) % 1, ROW = 742, WIDE = { x: -30, y: -92, w: PAPER.w + 60, h: 940 };

export default class Avlu extends Scene {
  pen = null; sent = 0; seatAt = []; cards = []; voted = 0;
  fresh() { this.pen = null; this.sent = 0; this.lift = []; this.open = 0; }
  near() { return true; }
  get d() { return this.now2?.durum[0]; }
  get mine() { const { d } = this; return !!d && d.ph === PH.ciz && !d.wait && this.crew[d.turn - 1]?.id === this.my; }
  hear(e) {
    const { play } = this.app;
    if (e.type === 'sira') { if (e.id === this.my) { play('kc-sira'); this.pen = null; } }
    if (e.type === 'cizdi') play('kc-cizdi', e.id === this.my ? 0.8 : 0.4);
    if (e.type === 'bos') { play('denied', 0.5); this.pop('Boş geçti', PAPER.w / 2, 300, { size: 44 }); }
    if (e.type === 'oy') play('kc-mandal', e.id === this.my ? 0.9 : 0.4);
    if (e.type === 'evre') { this.pen = null; if (e.ph === PH.oy) play('kc-oy'); if (e.ph === PH.tahmin) play('kc-yakala'); }
    if (e.type === 'acik') { play(e.ok === 1 ? 'kc-yakala' : 'kc-kacti'); this.burst(500, 300, 40, ['#ffe066', '#ff7a5c', '#fff', '#7fd1c2'], { speed: 420 }); }
    if (e.type === 'puan') { const i = this.crew.findIndex((p) => p.id === e.id); this.pop(e.n > 0 ? '+1' : '-1', this.seatX(i), ROW - 50, { color: e.n > 0 ? '#9ff08a' : '#ff9d8a', size: 40 }); }
  }
  clue() { const { d } = this; return { ph: d?.ph ?? 0, liar: !!this.info?.liar, mine: this.mine, drew: this.drew, voted: this.voted }; }
  mood() { const { d } = this; return !d ? 0.3 : d.ph === PH.oy ? 0.6 : d.ph === PH.tahmin ? 0.85 : 0.25 + (d.n / (d.total || 1)) * 0.25; }

  // --- kalem ---

  seatX(i) { const n = this.crew.length, gap = min(150, 1000 / n); return PAPER.w / 2 + (i - (n - 1) / 2) * gap; }
  click(x, y) {
    const { d } = this; if (!d) return;
    if (this.mine && x > -20 && y > -20 && x < PAPER.w + 20 && y < PAPER.h + 20) { this.pen ??= { raw: [], pts: [], ink: INKPOT * (this.has('kisa') ? 0.3 : 1), out: [] }; this.pen.on = true; return this.add(x, y); }
    if (d.ph === PH.oy) { const i = this.crew.findIndex((p, k) => abs(this.seatX(k) - x) < min(70, 480 / this.crew.length) && abs(y - ROW) < 90); if (i >= 0 && this.crew[i].id !== this.my) { this.voted++; this.app.act({ k: 'oy', n: this.crew[i].id }); } else if (i >= 0) this.app.play('denied', 0.5); }
    if (d.ph === PH.tahmin && this.info.options) { const hit = this.cards.find((q) => x > q.x && y > q.y && x < q.x + q.w && y < q.y + q.h); if (hit) { this.app.act({ k: 'tahmin', w: hit.id }); this.app.play('kc-mandal'); } }
  }
  has(k) { return !!this.info?.marks.includes(k); }
  add(x, y) {
    const { pen } = this; x = max(0, min(PAPER.w, x)); y = max(0, min(PAPER.h, y)); const last = pen.raw.at(-1), far = last ? hypot(x - last[0], y - last[1]) : 0; if (last && far < STEP) return;
    if (last && far > 60) { const n = ceil(far / 40); for (let i = 1; i < n; i++) this.put(last[0] + ((x - last[0]) * i) / n, last[1] + ((y - last[1]) * i) / n); } this.put(x, y);
  }
  put(x, y) { const { pen } = this, last = pen.raw.at(-1), far = last ? hypot(x - last[0], y - last[1]) : 0; if (pen.ink <= 0 || pen.pts.length >= 220) return; pen.ink -= far; pen.raw.push([x, y]); pen.pts.push(warp(x, y, pen.pts.length, { ayna: this.has('ayna'), titrer: this.has('titrer') })); pen.out.push(Math.round(x * 10) / 10, Math.round(y * 10) / 10); }
  flush() { const { pen } = this; if (!pen?.out.length) return; this.app.act({ k: 'c', p: pen.out }); pen.out = []; this.sent = this.now; }
  drag(x, y, mouse) { if (mouse.down && this.pen?.on && this.mine) this.add(x, y); }
  drop() { if (!this.pen?.on) return; this.pen.on = false; this.flush(); if (this.pen.pts.length > 1) { this.app.act({ k: 'b' }); this.drew = true; this.pen.done = this.now; } else this.pen = null; }

  // --- avlu ---

  paint(g) {
    const { x: X, y: Y } = { x: -700, y: -420 }, W = 2400, H = 1700; const sky = g.createLinearGradient(0, Y, 0, 700); sky.addColorStop(0, '#7cc4e8'); sky.addColorStop(1, '#d8f0f2'); g.fillStyle = sky; g.fillRect(X, Y, W, H); g.strokeStyle = INK;
    for (const [x, w, c, dark] of [[-700, 560, '#e79b7a', '#d98a69'], [-140, 400, '#f0cf8e', '#e3bf7a'], [260, 500, '#9fc7b4', '#8db7a3'], [760, 420, '#eab0a8', '#dd9f96'], [1180, 540, '#f0cf8e', '#e3bf7a']]) {
      const top = -330 + hash(x) * 90; g.fillStyle = c; g.lineWidth = 5; g.fillRect(x, top, w, 1300); g.strokeRect(x, top, w, 1300); g.fillStyle = dark; g.fillRect(x + 3, top + 3, w - 6, 16);
      for (let r = 0; r < 6; r++) for (let q = 0; q * 120 + 40 < w - 80; q++) { const a = x + 36 + q * 120, b = top + 46 + r * 170, open = hash(a + b) > 0.5; g.lineWidth = 4; g.fillStyle = '#fff'; g.fillRect(a - 6, b - 6, 82, 102); g.strokeRect(a - 6, b - 6, 82, 102); g.fillStyle = open ? '#4a6272' : '#a9d3e4'; g.fillRect(a, b, 70, 90); g.strokeRect(a, b, 70, 90); if (open) { g.fillStyle = ['#e8607a', '#f2b632', '#5a8fd8'][floor(hash(a) * 3)]; g.beginPath(); g.moveTo(a, b); g.lineTo(a + 24, b); g.quadraticCurveTo(a + 22, b + 50, a, b + 90); g.fill(); g.stroke(); } else { g.beginPath(); g.moveTo(a + 35, b); g.lineTo(a + 35, b + 90); g.stroke(); } if (hash(a * 3 + b) > 0.62) { g.fillStyle = '#8a5a34'; g.fillRect(a, b + 96, 70, 16); g.strokeRect(a, b + 96, 70, 16); for (let i = 0; i < 4; i++) { g.fillStyle = ['#e23b4e', '#ff9ec0', '#ffd23f'][i % 3]; g.beginPath(); g.arc(a + 10 + i * 17, b + 92, 9, 0, PI * 2); g.fill(); g.stroke(); } } }
    }
    // Avlunun duvarı ve zemini
    g.lineWidth = 5; g.fillStyle = '#c9bda5'; g.fillRect(X, 690, W, 1000); g.strokeRect(X, 690, W, 1000); g.strokeStyle = '#b3a68c'; g.lineWidth = 3; for (let r = 0; r < 8; r++) for (let q = 0; q < 30; q++) { g.beginPath(); g.roundRect(X + q * 84 + (r % 2) * 42 + 3, 700 + r * 44, 78, 38, 5); g.stroke(); }
    // İp ve komşunun çamaşırları
    g.strokeStyle = INK; g.lineWidth = 9; const rope = (dy) => { g.beginPath(); g.moveTo(X, -80 + dy); g.quadraticCurveTo(-300, -10 + dy, 40, -26 + dy); g.lineTo(960, -26 + dy); g.quadraticCurveTo(1300, -10 + dy, X + W, -80 + dy); g.stroke(); }; rope(0); g.strokeStyle = '#f3ead2'; g.lineWidth = 4; rope(0); g.strokeStyle = INK;
    const shirt = (x, y, c) => { g.fillStyle = c; g.lineWidth = 5; g.beginPath(); g.moveTo(x - 50, y); g.lineTo(x - 104, y + 40); g.lineTo(x - 78, y + 82); g.lineTo(x - 52, y + 66); g.lineTo(x - 54, y + 190); g.lineTo(x + 54, y + 190); g.lineTo(x + 52, y + 66); g.lineTo(x + 78, y + 82); g.lineTo(x + 104, y + 40); g.lineTo(x + 50, y); g.quadraticCurveTo(x, y + 34, x - 50, y); g.fill(); g.stroke(); };
    const sock = (x, y, c) => { g.fillStyle = c; g.lineWidth = 5; g.beginPath(); g.moveTo(x - 20, y); g.lineTo(x + 20, y); g.lineTo(x + 20, y + 74); g.quadraticCurveTo(x + 24, y + 112, x - 26, y + 108); g.quadraticCurveTo(x - 48, y + 96, x - 20, y + 68); g.closePath(); g.fill(); g.stroke(); g.fillStyle = '#fff'; g.fillRect(x - 18, y + 12, 36, 11); };
    shirt(-190, -14, '#e8607a'); sock(-350, -26, '#5a8fd8'); sock(-420, -36, '#5a8fd8'); shirt(1200, -14, '#5fb98a'); sock(1355, -28, '#f2b632'); sock(1425, -36, '#f2b632');
  }
  // Kendi ağırlığıyla sallanan çarşaf
  sheet(c) {
    const w = PAPER.w, h = PAPER.h, q = sin(this.now * 0.9) * 5; c.fillStyle = 'rgba(28,36,48,.22)'; c.beginPath(); c.roundRect(12, 8, w + 14, h + 24, 8); c.fill(); c.fillStyle = '#fffdf6'; c.strokeStyle = INK; c.lineWidth = 5; c.beginPath(); c.moveTo(-14, -24); c.lineTo(w + 14, -24); c.lineTo(w + 14 + q * 0.4, h + 8); for (let i = 5; i > 0; i--) { const x = ((i - 0.5) * w) / 5, y = h + 14 + (i % 2 ? 7 : -3) + q * 0.5; c.quadraticCurveTo(x + w / 10, y, x, h + 12); } c.quadraticCurveTo(0, h + 16, -14 + q * 0.4, h + 8); c.closePath(); c.fill(); c.stroke();
    c.strokeStyle = 'rgba(90,143,216,.16)'; c.lineWidth = 12; for (const x of [24, w - 24]) { c.beginPath(); c.moveTo(x, -20); c.lineTo(x, h + 6); c.stroke(); }
    for (const x of [30, 340, 660, 970]) { c.fillStyle = '#e0a860'; c.strokeStyle = INK; c.lineWidth = 3.5; c.beginPath(); c.roundRect(x - 9, -52, 18, 48, 5); c.fill(); c.stroke(); c.fillStyle = '#8d98a4'; c.fillRect(x - 11, -34, 22, 7); }
  }
  line(c, pts, color, { k = 1, s = 0 } = {}) {
    if (!pts.length) return; c.save(); c.globalAlpha = s ? 0.2 : 1; c.strokeStyle = color; c.lineWidth = k > 1 ? 34 : 10; c.lineCap = c.lineJoin = 'round'; c.beginPath(); c.moveTo(...pts[0]); if (pts.length === 1) c.lineTo(pts[0][0] + 0.1, pts[0][1]); for (let i = 1; i < pts.length - 1; i++) c.quadraticCurveTo(...pts[i], (pts[i][0] + pts[i + 1][0]) / 2, (pts[i][1] + pts[i + 1][1]) / 2); if (pts.length > 1) c.lineTo(...pts.at(-1)); c.stroke(); c.restore();
  }

  draw(now, dt) {
    this.now2 = this.app.latest?.() ?? now; const d = now.durum[0], { info } = this, color = (i) => COLORS[this.crew[i]?.color ?? 7].hex, turn = this.crew[d.turn - 1], done = d.ph === PH.son || this.over;
    this.fit(WIDE, 6); if (this.pen?.out.length && this.now - this.sent > 0.05) this.flush();
    if (this.pen && !this.pen.on && (!this.mine || this.now - (this.pen.done ?? 0) > 0.6)) this.pen = null; if (this.pen && !this.mine) this.pen = null;
    this.open = ease(this.open, done ? 1 : 0, 5, dt); const blind = this.mine && this.has('kor');
    this.world((c) => {
      c.fillStyle = '#c9bda5'; c.fillRect(-4000, 690, 9000, 4000); c.fillStyle = '#7cc4e8'; c.fillRect(-4000, -4000, 9000, 4690); this.ground('avlu', { x: -700, y: -420, w: 2400, h: 1700 }, (g) => this.paint(g), min(1.3, max(0.7, this.cam.z * this.k))); this.sheet(c);
      c.save(); c.beginPath(); c.rect(-12, -20, PAPER.w + 24, PAPER.h + 30); c.clip();
      if (!blind) { for (const l of info.lines) { const pts = []; for (let i = 0; i < l.p.length; i += 2) pts.push([l.p[i], l.p[i + 1]]); if (done && l.by === info.who) this.line(c, pts, '#ffe066', { k: 2 }); this.line(c, pts, color(l.i), l); } }
      const own = this.pen && this.mine, look = { k: info.marks.includes('kalin') ? 2 : 1, s: info.marks.includes('solar') ? 1 : 0 }; if (own && !blind) this.line(c, this.pen.pts, color(this.crew.findIndex((p) => p.id === this.my)), look); else if (!blind && now.uc.length && turn?.id !== this.my) this.line(c, now.uc.map((q) => [q.x, q.y]), color(d.turn - 1), look);
      if (blind) { c.fillStyle = '#26304a'; c.fillRect(-12, -20, PAPER.w + 24, PAPER.h + 30); this.text('Gözlerin kapalı, yine de çiz', PAPER.w / 2, PAPER.h / 2, 58, { line: null, color: '#cdd8f0' }); }
      c.restore();
      const tip = this.mine && this.pen?.on ? this.pen.pts.at(-1) : turn && turn.id !== this.my && now.uc.length ? [now.uc.at(-1).x, now.uc.at(-1).y] : null; if (tip && !blind) this.pencil(c, ...tip, color(d.turn - 1));
      if (d.ph === PH.tahmin) this.guessing(c, d); if (this.open > 0.02) this.reveal(c, info); this.seats(c, now, d, color); this.drift(dt); this.shouts();
    });
    this.hud(d, turn);
  }
  pencil(c, x, y, color) { c.save(); c.translate(x, y); c.rotate(-0.7); c.strokeStyle = INK; c.lineWidth = 4; c.fillStyle = '#f3d3a0'; c.beginPath(); c.moveTo(0, 0); c.lineTo(26, -11); c.lineTo(26, 11); c.closePath(); c.fill(); c.stroke(); c.fillStyle = color; c.fillRect(26, -11, 92, 22); c.strokeRect(26, -11, 92, 22); c.fillStyle = '#ff9ec0'; c.fillRect(118, -11, 16, 22); c.strokeRect(118, -11, 16, 22); c.restore(); }
  seats(c, now, d, color) {
    const n = this.crew.length, me = now.me[0], r = min(38, 330 / n + 8), votes = this.open > 0.3 ? new Map(this.info.votes) : null;
    this.crew.forEach((p, i) => {
      const x = this.seatX(i), on = d.ph === PH.ciz && d.turn === i + 1, liar = this.open > 0.3 && this.info.who === p.id, y = ROW - (on ? abs(sin(this.now * 5)) * 12 : 0), voting = d.ph === PH.oy, picked = me?.oy === i + 1 && d.ph >= PH.oy, can = voting && p.id !== this.my;
      if (on || picked) { c.fillStyle = on ? '#ffe066' : '#ff8f7a'; c.strokeStyle = INK; c.lineWidth = 4; c.beginPath(); c.arc(x, ROW, r + 13, 0, PI * 2); c.fill(); c.stroke(); } else if (can) { c.strokeStyle = '#fff'; c.lineWidth = 4; c.setLineDash([10, 9]); c.lineDashOffset = -this.now * 20; c.beginPath(); c.arc(x, ROW, r + 11, 0, PI * 2); c.stroke(); c.setLineDash([]); }
      this.ball(x, y, r, color(i), { look: on ? -PI / 2 : liar ? PI / 2 : -PI / 2 + (i - (n - 1) / 2) * -0.25, mood: liar && this.info.caught ? 'x' : '', line: 3.6 }); this.text(p.name, x, ROW + r + 24, max(min(27, 190 / n + 6), 9.5 / this.cam.z), { w: 6 });
      if (voting && now.pano.find((q) => q.i === i)?.done) this.peg(c, x + r * 0.8, ROW - r * 0.9, 1); if (liar) this.bubble('Yalancı', x, ROW - r - 14, 30, { color: '#ffe066' });
      if (votes) [...votes].filter(([, to]) => to === p.id).forEach(([from], k, all) => { const q = this.crew.findIndex((o) => o.id === from); this.peg(c, x + (k - (all.length - 1) / 2) * 20, ROW + r + 62, 1, color(q)); });
    });
  }
  peg(c, x, y, k, color = '#e0a860') { c.save(); c.translate(x, y); c.scale(k, k); c.fillStyle = color; c.strokeStyle = INK; c.lineWidth = 3; c.beginPath(); c.roundRect(-7, -18, 14, 36, 4); c.fill(); c.stroke(); c.fillStyle = '#d5dde4'; c.fillRect(-9, -4, 18, 6); c.restore(); }
  guessing(c, d) {
    const { info } = this; c.fillStyle = 'rgba(28,36,48,.6)'; c.fillRect(-12, -20, PAPER.w + 24, PAPER.h + 30); const name = this.crew.find((p) => p.id === info.blamed)?.name; this.cards = [];
    this.text(info.options ? 'Yakalandın! Ne çizildi?' : `${name} yakalandı`, PAPER.w / 2, 96, 70); this.text(info.options ? 'Bilirsen yırtarsın' : 'Şimdi kelimeyi bilmeye çalışıyor', PAPER.w / 2, 160, 38, { color: '#ffe066' }); if (!info.options) { this.dial(PAPER.w / 2, 340, 66, d.left / 12, '#ffe066', 'rgba(255,255,255,.25)', 14); return; }
    info.options.forEach(([id, text], i) => { const w = 290, h = 128, x = 40 + (i % 3) * 315, y = 220 + floor(i / 3) * 160; this.cards.push({ id, x, y, w, h }); this.plate(x, y, w, h, '#fff', { r: 10, lw: 5 }); this.text(text, x + w / 2, y + h / 2, text.length > 13 ? 34 : 46, { color: INK, line: null }); });
  }
  reveal(c, info) {
    if (!info.word) return; const k = this.open, y = 40 - (1 - k) * 220, who = this.crew.find((p) => p.id === info.who)?.name ?? '?'; c.save(); c.globalAlpha = k; this.plate(150, y, 700, 150, info.caught && !info.knew ? '#2f9a5c' : '#c9364e', { r: 14, lw: 5 });
    this.text(`Kelime: ${info.word}`, 500, y + 50, 58); this.text(!info.caught ? `${who} kimseye yakalanmadı` : info.knew ? `${who} yakalandı ama kelimeyi bildi` : `${who} yakalandı${info.guess ? `, "${info.guess}" sandı` : ''}`, 500, y + 110, 36, { color: '#fff6d8' }); c.restore();
  }

  // Üstte kelime kartı, altta ne olduğu
  hud(d, turn) {
    if (!this.live) return; const { box, info, c } = this, x = box.x + box.w / 2, k = min(1, box.w / 560), [, y0] = this.toScreen(0, -60), y = max(box.y + 4, min(y0 - 44 * k, box.y + box.h * 0.2)), t = d.ph === PH.oku || d.ph === PH.ciz || d.ph === PH.oy;
    if (t) { const head = info.liar ? 'YALANCI SENSİN' : info.word?.toLocaleUpperCase('tr') ?? 'İzliyorsun', sub = info.liar ? `Kelime gizli. Konu: ${info.cat}` : `Konu: ${info.cat}`, w = max(this.wide(head, 36 * k), this.wide(sub, 20 * k, 600)) + 44 * k; this.plate(x - w / 2, y, w, 66 * k, info.liar ? '#c9364e' : '#ffe066', { r: 6 }); this.text(head, x, y + 24 * k, 36 * k, { color: info.liar ? '#fff' : INK, line: null }); this.text(sub, x, y + 51 * k, 20 * k, { color: info.liar ? '#ffe0dc' : '#4a4030', line: null, weight: 600 }); if (info.hint) this.text([...info.hint].join(' '), x, y + 92 * k, 34 * k, { color: '#ffe066' }); }
    const own = this.mine, str = d.ph === PH.oku ? (info.liar ? 'Belli etme, ötekilere uy' : 'Bildiğini çok belli etme, yalancı da bakıyor') : d.ph === PH.oy ? (this.voted ? 'Oyunu değiştirebilirsin' : 'Yalancı kim? Topuna bas') : d.ph === PH.ciz ? (own ? (d.ink >= 0 && this.pen?.ink <= 0 ? 'Mürekkebin bitti, kalemi kaldır' : this.has('ayna') ? 'Tek çizgi çiz: sağ ile sol ters' : 'Sıra sende: tek çizgi çiz') : `${turn?.name ?? ''} çiziyor`) : '';
    if (!str) return; const [, sy] = this.toScreen(0, PAPER.h - 2), w = this.wide(str, 25 * k) + 30 * k, h = 42 * k, py = sy - h / 2, full = d.ph === PH.oy ? VOTE : d.ph === PH.ciz ? (this.has('acele') ? 3 : TURN) : 5; this.plate(x - w / 2, py, w, h, own ? '#ffe066' : '#fff', { r: 6 }); this.text(str, x, py + 18 * k, 25 * k, { color: INK, line: null }); c.fillStyle = d.left < 3 ? '#e0402c' : '#4b6fa5'; c.fillRect(x - w / 2 + 5, py + h - 8 * k, (w - 10) * min(1, d.left / full), 4 * k);
  }
}
