// KALABALIK'ın görüntüsü: taş döşeli pazar, tenteler, birbirinin aynı mahalleli.
import { COLORS } from '../shared.js';
import { INK, Scene, shade } from '../parti/scene.js';
import { CART, EYE, FIELD, FOUNTAIN, JOBS, NEED, R, REACH, STALLS, TABLES, TIME } from './rules.js';
import { F } from './game.js';
const { sin, cos, PI, hypot, max, min, floor, abs, ceil } = Math;

const SKIN = '#d9b48a', CAP = '#5a6b7c', LIST = Object.keys(JOBS), hash = (i) => ((Math.sin(i * 127.1) * 43758.5) % 1 + 1) % 1;

export default class Pazar extends Scene {
  aim = null; hats = new Map(); cries = new Map();
  fresh() { this.aim = null; this.hatch = null; this.hats.clear(); this.cries.clear(); this.pigeons = Array.from({ length: 9 }, (_, i) => ({ x: 350 + hash(i) * 90, y: 640 + hash(i + 20) * 60, up: 0, a: hash(i + 40) * 6 })); }
  near(x, y) { const m = this.me; return m && hypot(m.x - x, m.y - y) < 900; }

  hear(e) {
    const { play } = this.app;
    if (e.type === 'is') { this.pop(JOBS[e.job].cry, e.x, e.y - 50, { color: '#ffe066', size: 26, life: 2 }); play('kl-is', this.near(e.x, e.y) ? 0.9 : 0.3); if (e.job === 'guvercin') for (const p of this.pigeons) p.up = 1; this.burst(e.x, e.y, 10, ['#fff3c4', '#ffb03c', '#fff']); }
    if (e.type === 'bitti') play('coin');
    if (e.type === 'miyav') { this.pop('Miyav', e.x, e.y - 24, { size: 20 }); play('kl-miyav', 0.5); }
    if (e.type === 'yakala') { this.burst(e.x, e.y, 26, ['#ffe066', '#ff7a5c', '#fff', '#7fd1c2']); this.pop(`${this.app.nameOf(e.id)} yakalandı`, e.x, e.y - 34, { color: '#ffb0a0', size: 32, life: 2.4 }); play(e.id === this.my ? 'lost' : 'kl-yakala'); this.shake = 8; }
    if (e.type === 'yanlis') { this.pop('Ben mahalleliyim!', e.x, e.y - 34, { size: 24, life: 2 }); play(e.id === this.my ? 'denied' : 'kl-yanlis', 0.7); }
    if (e.type === 'bagir') { this.cries.set(e.k, this.now + 1.6); play('hey'); }
    if (e.type === 'puan') this.pop(e.n > 0 ? '+1' : '-1', e.x, e.y - 30, { color: e.n > 0 ? '#9ff08a' : '#ff9d8a', size: 30 });
    if (e.type === 'takas') { play('swap', 0.6); this.burst(e.x, e.y, 6, ['#a98bf5']); this.burst(e.x2, e.y2, 6, ['#a98bf5']); }
    if (e.type === 'bitis') { this.outro(e); if (e.id === null) this.pops = []; }
    if (e.type === 'son') play('kl-canlar', 0.6);
  }
  // Gösterilen kişi: farenin altındaki, menzildeki
  pick(x, y, wide = 0) { let best = null, far = R + 16 + wide; for (const m of this.last ?? []) { if (m.k === this.me?.k || m.f & F.cat) continue; const d = hypot(m.x - x, m.y - y); if (d < far) { far = d; best = m; } } return best; }
  click(x, y, mouse) {
    const { me } = this; if (!me || me.kedi || this.coda || this.t < 0) return; const m = this.pick(x, y, mouse.touch ? 26 : 0); if (!m) return;
    if (me.cool > 0) return this.app.play('denied', 0.6);
    if (hypot(m.x - me.x, m.y - me.y) > EYE) { this.pop('Çok uzak', m.x, m.y - 26, { size: 20 }); return; }
    this.pointed = true; this.app.act({ k: 'goster', n: m.k });
  }
  clue() { const { me } = this, j = me && JOBS[LIST[me.job]]; return { cat: me?.kedi > 0, near: !!j && hypot(j.x - me.x, j.y - me.y) < REACH, pointed: this.pointed, done: me?.done }; }
  mood() { const left = TIME - this.t; return 0.25 + (left < 20 ? 0.4 : 0) + (this.me?.done >= NEED - 1 ? 0.25 : 0); }

  // --- pazar ---

  paint(g) {
    g.fillStyle = '#c9b28c'; g.fillRect(-300, -300, FIELD.w + 600, FIELD.h + 600);
    for (let y = -300, r = 0; y < FIELD.h + 300; y += 40, r++) for (let x = -320 + (r % 2) * 32; x < FIELD.w + 300; x += 64) { const q = hash(x * 3.1 + y * 7.7); g.fillStyle = q < 0.3 ? '#cdb893' : q < 0.6 ? '#c4ab83' : '#bfa67d'; g.beginPath(); g.roundRect(x + 2, y + 2, 60, 36, 5); g.fill(); }
    // Çarşının dükkânları: üst kenar
    g.fillStyle = '#7d4a36'; g.fillRect(-300, -300, FIELD.w + 600, 372); g.fillStyle = '#5f3527'; g.fillRect(-300, 60, FIELD.w + 600, 14);
    for (let x = -260, i = 0; x < FIELD.w + 260; x += 150, i++) { g.fillStyle = ['#3d5a6c', '#6c4a3d', '#3d6c55', '#6c5b3d'][i % 4]; g.strokeStyle = INK; g.lineWidth = 3; g.beginPath(); g.roundRect(x, -34, 112, 88, [40, 40, 0, 0]); g.fill(); g.stroke(); g.fillStyle = '#ffdf9a'; g.beginPath(); g.roundRect(x + 14, -14, 84, 44, [30, 30, 0, 0]); g.fill(); g.stroke(); g.beginPath(); g.moveTo(x + 56, -14); g.lineTo(x + 56, 30); g.stroke(); }
    // Kilim ve meydan halkası
    g.strokeStyle = '#a5895f'; g.lineWidth = 6; for (const r of [118, 142]) { g.beginPath(); g.ellipse(800, 474, r, r * 0.86, 0, 0, PI * 2); g.stroke(); }
    // Duvar: solda
    g.fillStyle = '#e6d6b8'; g.strokeStyle = INK; g.lineWidth = 4; g.fillRect(-300, 380, 318, 210); g.strokeRect(-300, 380, 318, 210); g.fillStyle = '#b5553c'; g.fillRect(-300, 372, 324, 16); g.strokeRect(-300, 372, 324, 16);
    g.save(); g.translate(-8, 540); g.rotate(-PI / 2); g.font = '800 34px "Barlow Condensed", sans-serif'; g.fillStyle = '#b3352a'; g.fillText('BURAYA YAZMA', -20, 6); g.restore();
    // Tahıl, simit susamı, dökülmüş domates
    for (let i = 0; i < 90; i++) { g.fillStyle = ['#e8cf9a', '#b3442f', '#7f9a4e'][i % 3]; const x = hash(i) * FIELD.w, y = 180 + hash(i + 99) * 700; g.fillRect(x, y, 3, 3); }
    for (const s of STALLS) this.stall(g, s);
    this.well(g); this.cart(g); for (const t of TABLES) this.table(g, t);
    // Kedinin yastığı
    g.fillStyle = '#a34f6c'; g.strokeStyle = INK; g.lineWidth = 3; g.beginPath(); g.ellipse(1500, 726, 34, 20, 0, 0, PI * 2); g.fill(); g.stroke(); g.fillStyle = '#c97a94'; g.beginPath(); g.ellipse(1500, 722, 24, 12, 0, 0, PI * 2); g.fill();
  }
  stall(g, { x, y, w, h, kind, cloth }) {
    g.fillStyle = 'rgba(20,24,34,.22)'; g.fillRect(x + 8, y + 14, w, h); g.strokeStyle = INK; g.lineWidth = 3.5; g.fillStyle = '#9a6a3f'; g.fillRect(x, y + 20, w, h - 20); g.strokeRect(x, y + 20, w, h - 20); g.fillStyle = '#b98352'; g.fillRect(x + 6, y + 26, w - 12, 22);
    const heap = { domates: ['#e23b2e', '#c92d22', '#f0604f'], balik: ['#9fb8c8', '#7d9bb0', '#c8dbe6'], kumas: ['#d94f70', '#4f8fd9', '#e8b93c'], peynir: ['#ffe28a', '#fff3c9', '#f2cf60'], baharat: ['#c4571f', '#8f2f1a', '#e0a020'] }[kind];
    for (let i = 0; i < 24; i++) { g.fillStyle = heap[i % 3]; g.lineWidth = 1.5; const px = x + 14 + (i % 12) * ((w - 28) / 11), py = y + 38 + floor(i / 12) * 14 + (i % 2) * 4; g.beginPath(); if (kind === 'kumas') g.rect(px - 7, py - 7, 14, 15); else if (kind === 'balik') g.ellipse(px, py, 11, 5, 0.5, 0, PI * 2); else g.arc(px, py, kind === 'peynir' ? 9 : 7.5, 0, PI * (kind === 'baharat' ? 1 : 2), kind === 'baharat'); g.fill(); g.stroke(); }
    // Çizgili tente
    const n = 8, q = w / n; g.lineWidth = 3; for (let i = 0; i < n; i++) { g.fillStyle = i % 2 ? '#fff6e6' : cloth; g.beginPath(); g.moveTo(x + i * q, y - 32); g.lineTo(x + (i + 1) * q, y - 32); g.lineTo(x + (i + 1) * q, y + 14); g.arc(x + (i + 0.5) * q, y + 14, q / 2, 0, PI); g.closePath(); g.fill(); g.stroke(); }
  }
  well(g) {
    const { x, y, w, h } = FOUNTAIN, cx = x + w / 2, cy = y + h / 2; g.strokeStyle = INK; g.lineWidth = 4; g.fillStyle = '#8f9aa6'; g.beginPath(); g.roundRect(x, y, w, h, 18); g.fill(); g.stroke(); g.fillStyle = '#4fa9d6'; g.beginPath(); g.roundRect(x + 12, y + 12, w - 24, h - 24, 12); g.fill(); g.lineWidth = 3; g.stroke();
    g.fillStyle = '#b9c3cc'; g.beginPath(); g.arc(cx, cy, 17, 0, PI * 2); g.fill(); g.stroke(); g.fillStyle = '#e6b53a'; g.beginPath(); g.arc(cx, cy, 7, 0, PI * 2); g.fill(); g.stroke();
  }
  cart(g) { const { x, y, w, h } = CART; g.strokeStyle = INK; g.lineWidth = 3.5; g.fillStyle = '#2f6f8f'; for (const q of [x + 20, x + w - 20]) { g.beginPath(); g.arc(q, y + h - 2, 13, 0, PI * 2); g.fillStyle = '#3a3f4a'; g.fill(); g.stroke(); } g.fillStyle = '#d8433a'; g.beginPath(); g.roundRect(x, y, w, h - 8, 6); g.fill(); g.stroke(); g.lineWidth = 5; for (let i = 0; i < 6; i++) { g.strokeStyle = '#8a5520'; g.beginPath(); g.arc(x + 18 + (i % 3) * 36, y + 16 + floor(i / 3) * 18, 7, 0, PI * 2); g.stroke(); g.strokeStyle = '#d99a4a'; g.lineWidth = 3; g.stroke(); g.lineWidth = 5; } }
  table(g, { x, y, w, h }) { g.strokeStyle = INK; g.lineWidth = 3; for (const [dx, dy] of [[-14, h / 2], [w + 14, h / 2]]) { g.fillStyle = '#7a4a26'; g.beginPath(); g.arc(x + dx, y + dy, 11, 0, PI * 2); g.fill(); g.stroke(); } g.fillStyle = '#3f8f7a'; g.beginPath(); g.roundRect(x, y, w, h, 8); g.fill(); g.stroke(); for (const dx of [18, 44]) { g.fillStyle = '#fff'; g.beginPath(); g.arc(x + dx, y + h / 2, 8, 0, PI * 2); g.fill(); g.stroke(); g.fillStyle = '#b3401a'; g.beginPath(); g.arc(x + dx, y + h / 2, 4.5, 0, PI * 2); g.fill(); } }

  // --- kare ---

  draw(now, dt) {
    const { me, box } = this; if (!me) this.follow(800, 450, FIELD, min(box.w / FIELD.w, box.h / FIELD.h), dt); else this.follow(me.x, me.y, FIELD, max(0.74, min(1.35, this.w / 1450)), dt);
    const last = this.coda && now.men.find((m) => (m.k === me?.k ? this.my : this.crew[m.c - 1]?.id) === this.coda.id); if (last) this.lens(last.x * 0.86 + FIELD.w * 0.07, last.y * 0.9 + FIELD.h * 0.05, this.cam.z * 1.6); else if (this.coda?.id === null) { // süre bittiyse ekibin tamamı görünür: kim neredeymiş
      const men = now.men.filter((m) => m.c), xs = men.map((m) => m.x), ys = men.map((m) => m.y), x0 = min(...xs), x1 = max(...xs), y0 = min(...ys), y1 = max(...ys); if (men.length === this.crew.length) this.lens((x0 + x1) / 2, (y0 + y1) / 2, min(this.cam.z * 1.35, box.w / (x1 - x0 + 260), box.h / (y1 - y0 + 240)), 0.9);
    }
    const mouse = this.toWorld(this.mouse.x, this.mouse.y); this.last = now.men; const aim = me && !me.kedi && !this.coda && !this.mouse.touch && this.mouse.seen ? this.pick(...mouse) : null, reach = aim && hypot(aim.x - me.x, aim.y - me.y) < EYE, job = me && !me.kedi && !this.coda ? JOBS[LIST[me.job]] : null;
    this.world((c) => {
      c.fillStyle = '#c9b28c'; c.fillRect(-1500, 60, FIELD.w + 3000, 2400); c.fillStyle = '#7d4a36'; c.fillRect(-1500, -1200, FIELD.w + 3000, 1272); // tuvalin dışı
      this.ground('pazar', { x: -300, y: -300, w: FIELD.w + 600, h: FIELD.h + 600 }, (g) => this.paint(g), min(1.5, max(0.75, this.cam.z * this.k)));
      this.water(c); this.birds(c, dt); this.cat(c);
      if (job && this.live) this.target(c, job, me);
      if (me && !me.kedi && this.mouse.seen && this.live && !this.coda && this.t > 0) { c.strokeStyle = 'rgba(255,255,255,.3)'; c.lineWidth = 2; c.setLineDash([4, 12]); c.beginPath(); c.arc(me.x, me.y, EYE, 0, PI * 2); c.stroke(); c.setLineDash([]); }
      const men = now.men.map((m) => (m.k === me?.k ? { ...m, x: me.x, y: me.y, own: true, a: hypot(me.vx, me.vy) > 20 ? Math.atan2(me.vy, me.vx) : m.a } : m)).sort((a, b) => (this.coda ? (a.c > 0) - (b.c > 0) : 0) || a.y - b.y); // açılan kimlik mahallelinin arkasında kalmasın
      for (const m of men) this.man(c, m, m === aim || m.k === aim?.k, reach, dt);
      if (me && this.live && !(this.coda && men.some((m) => m.own && m.c))) { const y = me.y - R - 26 - abs(sin(this.now * 4)) * 6; c.fillStyle = COLORS[this.crew.find((p) => p.id === this.my)?.color ?? 7].hex; c.strokeStyle = INK; c.lineWidth = 3; c.beginPath(); c.moveTo(me.x - 10, y - 8); c.lineTo(me.x + 10, y - 8); c.lineTo(me.x, y + 6); c.closePath(); c.fill(); c.stroke(); if (me.work > 0) this.dial(me.x, me.y, R + 11, me.work / 2, '#ffe066'); }
      this.drift(dt); this.shouts();
    });
    if (this.live && me && !this.coda) this.hud(me, job);
  }
  water(c) { const cx = FOUNTAIN.x + FOUNTAIN.w / 2, cy = FOUNTAIN.y + FOUNTAIN.h / 2; c.strokeStyle = 'rgba(255,255,255,.7)'; c.lineWidth = 3; for (let i = 0; i < 4; i++) { const q = (this.now * 0.9 + i / 4) % 1, a = i * PI / 2 + 0.6; c.globalAlpha = 1 - q; c.beginPath(); c.arc(cx + cos(a) * (18 + q * 22), cy + sin(a) * (14 + q * 14), 3 + q * 4, 0, PI * 2); c.stroke(); } c.globalAlpha = 1; }
  birds(c, dt) { for (const p of this.pigeons ?? []) { if (p.up > 0) p.up = max(0, p.up - dt * 0.35); const f = sin(p.up * PI) * 130, x = p.x + sin(p.a + p.up * 9) * f * 0.5, y = p.y - f; c.fillStyle = '#7f8b99'; c.strokeStyle = INK; c.lineWidth = 1.6; c.beginPath(); c.ellipse(x, y, 8, 5.5, 0, 0, PI * 2); c.fill(); c.stroke(); if (p.up > 0) { c.beginPath(); c.moveTo(x - 12, y - sin(this.now * 40) * 7); c.lineTo(x, y); c.lineTo(x + 12, y - sin(this.now * 40) * 7); c.stroke(); } c.beginPath(); c.arc(x + 7, y - 5 + (p.up ? 0 : max(0, sin(this.now * 5 + p.a * 9)) * 5), 3.5, 0, PI * 2); c.fill(); c.stroke(); } }
  cat(c) { c.fillStyle = '#e89a4a'; c.strokeStyle = INK; c.lineWidth = 2.4; const q = sin(this.now * 2) * 0.8; c.beginPath(); c.ellipse(1500, 714, 20, 12 + q, 0, 0, PI * 2); c.fill(); c.stroke(); c.beginPath(); c.arc(1484, 710, 8, 0, PI * 2); c.fill(); c.stroke(); this.text('z', 1484 + sin(this.now) * 3, 690 - (this.now * 8) % 14, 15, { line: null, color: INK }); }
  target(c, job, me) { const q = 1 + sin(this.now * 5) * 0.07, near = hypot(job.x - me.x, job.y - me.y) < REACH; c.save(); c.translate(job.x, job.y); c.scale(q, q * 0.72); c.strokeStyle = INK; c.lineWidth = 9; c.setLineDash([20, 12]); c.lineDashOffset = -this.now * 30; c.beginPath(); c.arc(0, 0, REACH, 0, PI * 2); c.stroke(); c.strokeStyle = near ? '#9ff08a' : '#ffe066'; c.lineWidth = 5; c.stroke(); c.restore(); }

  man(c, m, aimed, reach, dt) {
    const crew = this.crew[m.c - 1], r = R * (m.f & F.dev ? 1.5 : 1) * (crew && this.coda ? max(1, 0.6 / this.cam.z) : 1), // telefonda uzaklaşan kamerada açılan seçilsin
       y = m.y, moving = m.own ? this.me.vx || this.me.vy : m.f & F.run, bob = m.f & F.busy ? abs(sin(this.now * 9 + m.k)) * 4 : 0;
    if (m.f & F.cat) return this.kitty(c, m, COLORS[crew?.color ?? 7].hex, crew && crew.id === this.coda?.id);
    if (aimed) { c.strokeStyle = reach && !(this.me.cool > 0) ? '#ff5a3c' : '#9aa6b4'; c.lineWidth = 4; c.beginPath(); c.arc(m.x, y, r + 9, 0, PI * 2); c.stroke(); for (let i = 0; i < 4; i++) { const a = i * PI / 2; c.beginPath(); c.moveTo(m.x + cos(a) * (r + 4), y + sin(a) * (r + 4)); c.lineTo(m.x + cos(a) * (r + 15), y + sin(a) * (r + 15)); c.stroke(); } }
    this.ball(m.x, y - bob, r, crew ? COLORS[crew.color].hex : SKIN, { look: m.a, mood: m.f & F.cry ? 'o' : '', squash: moving ? 0 : 0 });
    if (!(m.f & F.hat)) { c.fillStyle = CAP; c.strokeStyle = INK; c.lineWidth = 2; const by = y - bob - r * 0.62, d = cos(m.a) >= 0 ? 1 : -1; c.beginPath(); c.ellipse(m.x, by, r * 0.86, r * 0.42, 0, PI, 0); c.closePath(); c.fill(); c.stroke(); c.beginPath(); c.ellipse(m.x + d * r * 0.7, by + 1, r * 0.5, r * 0.15, 0, 0, PI * 2); c.fill(); c.stroke(); this.hats.delete(m.k); } else { // uçan şapka
      const at = this.hats.get(m.k) ?? 0; this.hats.set(m.k, at + dt); if (at < 1.2 || (this.coda && at < this.late)) { const q = min(at, 1.5); c.save(); c.translate(m.x + q * 60 * (r / R), y - (30 + sin(q * 2.6) * 60) * (r / R)); c.rotate((q * PI * 2) / 0.75); c.fillStyle = CAP; c.strokeStyle = INK; c.lineWidth = 2; c.beginPath(); c.ellipse(0, 0, r * 0.86, r * 0.42, 0, PI, 0); c.closePath(); c.fill(); c.stroke(); c.restore(); } c.strokeStyle = INK; c.lineWidth = 1.6; for (const s of [-3, 0, 3]) { c.beginPath(); c.moveTo(m.x + s, y - r); c.lineTo(m.x + s * 2, y - r - 6); c.stroke(); } }
    if (m.f & F.don) this.marks({ don: 1 }, m.x, y, r); if (m.own) this.marks({ ...this.me, don: 0 }, m.x, y, r);
    const last = crew && crew.id === this.coda?.id; if (crew && (!m.own || this.coda)) { const size = last ? 26 : this.coda ? max(17, 13 / this.cam.z) : 17; this.text(crew.name, m.x, y + r + size * 0.8, size); } if (this.cries.get(m.k) > this.now) this.bubble('BENİM! BENİM!', m.x, y - r - 16, 22);
  }
  cap(c, x, y, turn = 0) { c.save(); c.translate(x, y); c.rotate(turn); c.fillStyle = CAP; c.strokeStyle = INK; c.lineWidth = 2; c.beginPath(); c.ellipse(0, 0, 17, 13, 0, PI, 0); c.closePath(); c.fill(); c.stroke(); c.beginPath(); c.ellipse(13, 1, 9, 3, 0, 0, PI * 2); c.fill(); c.stroke(); c.restore(); }
  kitty(c, m, color, last = false) {
    if (last) { // son yakalanandan önce yalnızca kasketi kalır, altından kedi çıkar
      const t = this.now - (this.hatch ??= this.now), q = t - 0.55; if (q < 0) { this.shadow(m.x, m.y, 13); return this.cap(c, m.x, m.y + 8, t > 0.25 ? sin(t * 60) * 0.16 : 0); }
      const u = min(1, q / 0.4); this.cap(c, m.x - 46 * u, m.y + 8 - sin(u * PI) * 46, -u * PI * 2); m = { ...m, y: m.y - sin(min(1, q / 0.3) * PI) * 26 };
    }
    this.shadow(m.x, m.y, 13); c.fillStyle = shade(color, -0.1); c.strokeStyle = INK; c.lineWidth = 2.2; const w = sin(this.now * 14) * 4, d = cos(m.a) >= 0 ? 1 : -1; c.beginPath(); c.moveTo(m.x - d * 12, m.y); c.quadraticCurveTo(m.x - d * 26, m.y - 10 + w, m.x - d * 20, m.y - 20 + w); c.stroke(); c.beginPath(); c.ellipse(m.x, m.y, 15, 10, 0, 0, PI * 2); c.fill(); c.stroke(); for (const s of [-1, 1]) { c.beginPath(); c.moveTo(m.x + d * 11 + s * 9, m.y - 9); c.lineTo(m.x + d * 11 + s * 8, m.y - 21); c.lineTo(m.x + d * 11 + s, m.y - 14); c.closePath(); c.fill(); c.stroke(); } c.beginPath(); c.arc(m.x + d * 11, m.y - 6, 10, 0, PI * 2); c.fill(); c.stroke(); this.eyes(m.x + d * 11, m.y - 5, 9, m.a); }

  // Alt orta: iş kâğıdı. Üst orta: süre
  hud(me, job) {
    const { c, box } = this, x = box.x + box.w / 2, k = min(1, box.w / 480), left = max(0, ceil(TIME - max(0, this.t)));
    this.text(String(left), x, box.y + 24, left <= 10 ? 46 + sin(this.now * 12) * 4 : 40, { color: left <= 10 ? '#ff8f7a' : '#fff' });
    if (me.shown > 0 && !me.kedi) this.text('Rengin görünüyor!', x, box.y + 62, 26 * k, { color: '#ffb0a0' });
    const w = 330 * k, y = box.y + box.h - 66 * k - 8; c.save(); c.translate(x, y); c.rotate(-0.012); c.fillStyle = '#fff6dc'; c.strokeStyle = INK; c.lineWidth = 3; c.beginPath(); c.rect(-w / 2, 0, w, 62 * k); c.fill(); c.stroke();
    if (me.kedi) this.text('Kedisin artık: miyavla, ortalığı karıştır', 0, 32 * k, 21 * k, { color: INK, line: null });
    else {
      const near = hypot(job.x - me.x, job.y - me.y) < REACH, key = matchMedia('(pointer: coarse)').matches ? 'Yap tuşu' : 'Boşluk';
      this.text(near ? `${key}: ${job.text}` : job.text, -w / 2 + 14 * k, 22 * k, 26 * k, { color: near ? '#1f7a36' : INK, line: null, align: 'left' });
      for (let i = 0; i < NEED; i++) { c.strokeStyle = INK; c.lineWidth = 2.4; c.fillStyle = i < me.done ? '#2f9a4c' : '#fff'; const q = -w / 2 + (22 + i * 24) * k; c.beginPath(); c.rect(q - 7 * k, 40 * k, 14 * k, 14 * k); c.fill(); c.stroke(); if (i < me.done) { c.strokeStyle = '#fff'; c.beginPath(); c.moveTo(q - 4 * k, 47 * k); c.lineTo(q - k, 51 * k); c.lineTo(q + 5 * k, 43 * k); c.stroke(); } }
      this.text(me.cool > 0 ? `Göstermeye ${ceil(me.cool)} sn` : matchMedia('(pointer: coarse)').matches ? 'Birine dokun: göster' : 'Birine tıkla: göster', w / 2 - 12 * k, 48 * k, 18 * k, { color: me.cool > 0 ? '#9a5b4a' : '#5a5147', line: null, align: 'right', weight: 600 });
    }
    c.restore(); if (job) this.edge(job.x, job.y, '#ffe066');
  }
}
