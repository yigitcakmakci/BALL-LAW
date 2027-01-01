// SON KAT'ın görüntüsü: su basan apartmanın ön cephesi. Kamera oyuncuyla yükselir, su altta köpürür.
import { COLORS } from '../shared.js';
import { INK, Scene, ease, shade } from '../parti/scene.js';
import { PULL, R, ROOF, ROW, ROWS, SPLASH, W } from './rules.js';
import { plan } from './game.js';
const { sin, cos, PI, max, min, floor, abs, hypot } = Math;

const hash = (i) => ((sin(i * 91.7) * 43758.5) % 1 + 1) % 1, LAUNDRY = ['#e8607a', '#fff', '#5a8fd8', '#f2b632', '#5fb98a'];

export default class Apartman extends Scene {
  flat = new Map(); dips = new Map(); arms = [];
  fresh(tur) { this.flat.clear(); this.dips.clear(); this.arms = []; this.plats = plan(tur.info.seed); }
  near(x, y) { const m = this.me; return !m || hypot(m.x - x, m.y - y) < 700; }
  hear(e) {
    const { play } = this.app, mine = e.id === this.my, k = mine ? 0.8 : 0.22;
    if (e.type === 'zip') play('sk-zip', k);
    if (e.type === 'kafa') { play('sk-kafa', mine || e.by === this.my ? 0.9 : 0.3); this.flat.set(e.by, this.now); this.burst(e.x, e.y + 20, 6, ['#fff', '#ffe066'], { speed: 120 }); }
    if (e.type === 'ip') { play('sk-ip', k); this.dips.set(floor(-(e.y - 40) / ROW), this.now); }
    if (e.type === 'cek') { play(e.hit ? 'sk-cek' : 'sk-bos', mine || e.hit === this.my ? 0.9 : 0.25); this.arms.push({ id: e.id, hit: e.hit, t: this.now }); if (e.hit === this.my) this.pop('Ayağını çekti!', e.x, e.y - 90, { size: 26, color: '#ffb0a0' }); }
    if (e.type === 'islandi') { play(mine ? 'lost' : 'sk-cup', this.near(e.x, e.y) ? 0.8 : 0.4); this.burst(e.x, e.y, 24, ['#fff', '#a9e0f5', '#5db7f2'], { speed: 300, up: 200, fall: 700 }); this.pop(`${this.app.nameOf(e.id)} ıslandı`, e.x, e.y - 40, { size: 30, color: '#d4f1ff', life: 2 }); if (mine) this.shake = 10; }
    if (e.type === 'bitis') { this.outro(e); this.up = false; this.pops = []; }
    if (e.type === 'cup') { play('sk-cup', 0.6); this.burst(e.x, e.y, 20, ['#fff', '#a9e0f5', '#5db7f2'], { speed: 280, up: 200, fall: 700 }); }
    if (e.type === 'sik') { play('sk-cup', mine ? 0.6 : 0.2); for (let i = 0; i < 12; i++) this.bits.push({ x: e.x + (i % 5) * 9 - 18, y: e.y - 6, vx: (i % 5) * 22 - 44, vy: -420 - i * 26, size: 9, life: 0.9, t: 0, color: i % 2 ? '#fff' : '#8fd6f2', spin: 3, fall: 900 }); }
    if (e.type === 'islak') this.burst(e.x, e.y, 9, ['#fff', '#8fd6f2'], { speed: 200 });
    if (e.type === 'cati') { play('sk-cati'); this.burst(e.x, e.y, 40, ['#ffe066', '#ff7a5c', '#fff', '#7fd1c2'], { speed: 360, up: 240 }); this.pop(`${this.app.nameOf(e.id)} çatıda! +2`, e.x, e.y - 50, { size: 38, color: '#ffe066', life: 2.4 }); }
    if (e.type === 'dalga') { play('sk-cup'); this.shake = max(this.shake, 6); }
    if (e.type === 'puan') this.pop(e.n > 0 ? '+1' : '-1', e.x, e.y - 36, { size: 32, color: e.n > 0 ? '#9ff08a' : '#ff9d8a' });
    if (e.type === 'takas') { play('swap', 0.6); this.burst(e.x, e.y, 8, ['#a98bf5']); this.burst(e.x2, e.y2, 8, ['#a98bf5']); }
  }
  clue() { return { ip: this.used, wet: !!this.me?.wet, up: -(this.me?.y ?? 0), cekti: this.pulled }; }
  mood() { const { me } = this; return me && !me.wet ? max(0.3, min(1, 1 - (this.water - me.y) / 620)) : 0.45; }

  // Cephe: iki katlık parça üst üste döşenir
  wall(g) {
    g.fillStyle = '#e9b48c'; g.fillRect(0, 0, W, ROW * 2); g.strokeStyle = '#dca27a'; g.lineWidth = 2.5; for (let y = 0; y < ROW * 2; y += 18) for (let x = (y / 18) % 2 ? -20 : 0; x < W; x += 40) if (hash(x * 3 + y) > 0.72) g.strokeRect(x + 3, y + 3, 34, 12);
    for (let r = 0; r < 2; r++) for (let q = 0; q < 5; q++) {
      const x = q * 200 + 66, y = r * ROW + 26, n = hash(r * 5 + q + 3); g.fillStyle = '#c98f69'; g.fillRect(x - 9, y - 9, 86, 88); g.fillStyle = n > 0.55 ? '#4e6072' : '#8fb9cc'; g.fillRect(x, y, 68, 70); g.fillStyle = 'rgba(255,255,255,.2)'; g.beginPath(); g.moveTo(x + 8, y + 70); g.lineTo(x + 38, y); g.lineTo(x + 54, y); g.lineTo(x + 24, y + 70); g.fill();
      if (n > 0.55) { g.fillStyle = ['#d98a94', '#d9bd74', '#8ba8cf'][floor(n * 30) % 3]; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 26, y); g.quadraticCurveTo(x + 22, y + 40, x, y + 70); g.fill(); } g.strokeStyle = '#a87350'; g.lineWidth = 4; g.strokeRect(x, y, 68, 70); g.beginPath(); g.moveTo(x + 34, y); g.lineTo(x + 34, y + 70); g.stroke();
    }
  }
  back(c, top, low) {
    const sky = c.createLinearGradient(0, ROOF - 700, 0, 300); sky.addColorStop(0, '#26406e'); sky.addColorStop(0.35, '#6f8fc0'); sky.addColorStop(1, '#c4d9e4'); c.fillStyle = sky; c.fillRect(-3000, top, 7000, low - top);
    for (let i = 0; i < 9; i++) { const side = i % 2 ? 1 : -1, x = side < 0 ? -230 - hash(i) * 900 : W + 40 + hash(i) * 900, w = 190 + hash(i + 9) * 130, y = -500 - hash(i + 20) * 1500; if (y > low) continue; c.fillStyle = shade('#7d93b4', -0.08 * (i % 4)); c.fillRect(side < 0 ? x - w + 200 : x, y, w, low - y); c.fillStyle = 'rgba(255,235,170,.5)'; for (let yy = y + 26; yy < low; yy += 62) if (yy > top - 40) for (let q = 0; q < 4; q++) if (hash(i * 31 + yy + q * 7) > 0.5) c.fillRect((side < 0 ? x - w + 200 : x) + 18 + q * 44, yy, 20, 26); }
    c.fillStyle = 'rgba(28,36,48,.2)'; c.fillRect(W, max(top, ROOF), 26, low); const T = ROW * 2, first = max(floor(top / T) * T, ROOF);
    c.save(); c.beginPath(); c.rect(0, ROOF, W, 5000); c.clip(); for (let y = first; y < low; y += T) { c.save(); c.translate(0, y); this.ground('cephe', { w: W, h: T }, (g) => this.wall(g)); c.restore(); } c.restore();
    c.strokeStyle = INK; c.lineWidth = 6; c.beginPath(); c.moveTo(0, low + 20); c.lineTo(0, ROOF); c.moveTo(W, ROOF); c.lineTo(W, low + 20); c.stroke();
    for (let r = 1; r <= ROWS + 1; r += 1) { const y = -r * ROW + 74; if (y < top - 40 || y > low + 40) continue; this.text(r > ROWS ? '' : `${r}`, 26, y, 30, { color: 'rgba(120,70,40,.55)', line: null }); }
  }
  plat(c, p, i) {
    const { x, y, w, kind } = p; c.strokeStyle = INK; c.lineWidth = 4; const box = (a, b, ww, hh, col, r = 3) => { c.fillStyle = col; c.beginPath(); c.roundRect(a, b, ww, hh, r); c.fill(); c.stroke(); };
    if (kind === 'zemin') { box(x, y, w, 260, '#8d98a4', 0); c.fillStyle = '#c3ccd3'; c.fillRect(x, y + 2, w, 14); return; }
    if (kind === 'kat') { box(x, y, w, 18, '#f6e6cd'); c.fillStyle = '#d8c09c'; c.fillRect(x + 3, y + 11, w - 6, 5); return; }
    if (kind === 'pervaz') { c.fillStyle = '#d8c09c'; for (const s of [0.18, 0.82]) { c.beginPath(); c.moveTo(x + w * s - 8, y + 12); c.lineTo(x + w * s + 8, y + 12); c.lineTo(x + w * s, y + 32); c.closePath(); c.fill(); c.stroke(); } box(x, y, w, 15, '#f6e6cd'); return; }
    if (kind === 'balkon') { box(x, y, w, 15, '#f6e6cd'); c.lineWidth = 3; box(x + 5, y + 15, w - 10, 34, ['#5a8fd8', '#5fb98a', '#c9665a'][i % 3], 2); c.strokeStyle = 'rgba(28,36,48,.55)'; for (let q = x + 20; q < x + w - 8; q += 17) { c.beginPath(); c.moveTo(q, y + 17); c.lineTo(q, y + 47); c.stroke(); } return; }
    if (kind === 'klima') { box(x, y, w, 50, '#eef2f4', 6); c.lineWidth = 3; c.fillStyle = '#b9c4cc'; c.beginPath(); c.arc(x + w - 30, y + 26, 17, 0, PI * 2); c.fill(); c.stroke(); c.save(); c.translate(x + w - 30, y + 26); c.rotate(this.now * 5 + i); for (let q = 0; q < 3; q++) { c.rotate(PI * 2 / 3); c.beginPath(); c.moveTo(0, 0); c.lineTo(12, 5); c.stroke(); } c.restore(); c.beginPath(); c.moveTo(x + 10, y + 16); c.lineTo(x + 38, y + 16); c.moveTo(x + 10, y + 25); c.lineTo(x + 38, y + 25); c.stroke(); return; }
    if (kind === 'ip') { const dip = max(0, 1 - (this.now - (this.dips.get(p.row) ?? -9)) * 3), sag = 9 + sin(dip * PI * 3) * dip * 26; c.lineWidth = 4; for (const q of [x, x + w]) { c.fillStyle = '#8a5a34'; c.beginPath(); c.roundRect(q - 5, y - 10, 10, 30, 3); c.fill(); c.stroke(); } const line = () => { c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + w / 2, y + sag * 2, x + w, y); c.stroke(); }; c.lineWidth = 9; line(); c.strokeStyle = '#ffe066'; c.lineWidth = 4; line(); c.strokeStyle = INK; c.lineWidth = 3; for (let q = 0; q < 4; q++) { const a = (q + 0.7) / 4.4, px = x + w * a, py = y + 4 * a * (1 - a) * sag; c.fillStyle = LAUNDRY[(q + i) % 5]; c.beginPath(); c.moveTo(px - 13, py); c.lineTo(px + 13, py); c.lineTo(px + 11 + sin(this.now * 2 + q) * 2, py + 28 + (q % 2) * 9); c.lineTo(px - 12, py + 30); c.closePath(); c.fill(); c.stroke(); } return; }
    if (kind === 'cati') { box(x, y, w, 26, '#b5533f', 2); c.fillStyle = '#8f3d2e'; for (let q = x + 10; q < x + w; q += 40) c.fillRect(q, y + 14, 28, 8); return; }
    if (kind === 'depo') { for (const q of [x + 24, x + w - 34]) box(q, y + 60, 12, ROW - 60, '#6b7683'); box(x, y, w, 74, '#9fb0bd', 10); c.fillStyle = '#7f91a0'; c.fillRect(x + 4, y + 34, w - 8, 7); this.text('SU', x + w / 2, y + 40, 34, { color: '#e9f2f7' }); return; }
    if (kind === 'canak' || kind === 'anten') { c.lineWidth = 7; c.beginPath(); c.moveTo(x + w / 2, y + 6); c.lineTo(x + w / 2, y + ROW); c.stroke(); c.lineWidth = 4; if (kind === 'canak') { c.fillStyle = '#eef2f4'; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + w / 2, y + 74, x + w, y); c.closePath(); c.fill(); c.stroke(); } else { box(x, y, w, 9, '#c9d3da', 3); for (let q = 0; q < 5; q++) { c.beginPath(); c.moveTo(x + 10 + q * 20, y + 8); c.lineTo(x + 10 + q * 20, y + 30); c.stroke(); } } return; }
    box(x, y, w, 12, '#e23b4e'); c.lineWidth = 6; c.beginPath(); c.moveTo(x + w / 2, y + 12); c.lineTo(x + w / 2, y + ROW); c.stroke();
  }

  draw(now, dt) {
    const { box } = this, me = this.me, water = now.su[0]?.y ?? 230; this.water = water; const dry = now.men.filter((m) => !(m.f & 2)), top = min(...dry.map((m) => m.y), water - 200);
    const z = min(box.w / (W + 24), max(box.h / 860, box.w / (W + 24) * 0.8)), tall = box.h / z, want = min(me && !me.wet ? max(me.y - tall * 0.1, top - 400) : water - tall * 0.3, 210 - tall / 2);
    const cy = want - (box.y + box.h / 2 - this.h / 2) / z, cx = W / 2 - (box.x + box.w / 2 - this.w / 2) / z; if (!this.cam || abs(this.cam.y - cy) > 1500) this.cam = { x: cx, y: cy, z }; else { this.cam.x = cx; this.cam.z = ease(this.cam.z, z, 5, dt); this.cam.y = ease(this.cam.y, cy, 7, dt); }
    const last = this.coda && now.men.find((m) => this.crew[m.i]?.id === this.coda.id); if (last) { const z = this.cam.z * 1.7; this.lens(last.x * 0.8 + W * 0.1, water - (box.h / z) * 0.16, z); }
    const [, y0] = this.toWorld(0, 0), [, y1] = this.toWorld(0, this.h), color = (i) => COLORS[this.crew[i]?.color ?? 7].hex;
    this.world((c) => {
      this.back(c, y0 - 20, y1 + 20); this.plats.forEach((p, i) => { if (p.y > y0 - 60 && p.y < y1 + 140 && p.y < water + 60) this.plat(c, p, i); });
      this.arms = this.arms.filter((a) => this.now - a.t < 0.3);
      for (const m of now.men) if (!(m.f & 2) && this.crew[m.i]?.id !== this.my) this.man(c, m, color(m.i), now); const mine = now.men.find((m) => this.crew[m.i]?.id === this.my); if (mine && !(mine.f & 2)) this.man(c, { ...mine, x: me.x, y: me.y, vy: me.vy ?? mine.vy }, color(mine.i), now, true);
      this.sea(c, water, y1 + 40, now, color); this.drift(dt); this.shouts();
    });
    this.marksUp(now, dry, water, color);
  }
  man(c, m, color, now, mine = false) {
    const id = this.crew[m.i]?.id, hit = max(0, 1 - (this.now - (this.flat.get(id) ?? -9)) * 4), air = !(m.f & 1), sq = hit * 1.1 + (air ? -min(0.35, abs(m.vy) / 2400) : 0), walk = m.f & 256 && !air ? abs(sin(this.now * 14 + m.i)) * 3 : 0, look = air ? (m.vy < 0 ? -PI / 2 : PI / 2) : m.a;
    for (const a of this.arms) if (a.id === id) { const to = now.men.find((q) => this.crew[q.i]?.id === a.hit), tx = to ? to.x : m.x, ty = to ? to.y + R : m.y - PULL.up * 0.6; for (const [w, col] of [[13, INK], [7, color]]) { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); c.moveTo(m.x, m.y - 8); c.lineTo(tx, ty); c.stroke(); } c.fillStyle = '#fff'; c.strokeStyle = INK; c.lineWidth = 3; c.beginPath(); c.arc(tx, ty, 9, 0, PI * 2); c.fill(); c.stroke(); }
    c.strokeStyle = INK; c.lineWidth = 6; for (const s of [-1, 1]) { const st = m.f & 256 && !air ? sin(this.now * 18 + s * PI / 2) * 7 : air ? s * 3 : 0; c.beginPath(); c.moveTo(m.x + s * 7, m.y + R - 7); c.lineTo(m.x + s * 7 + st, m.y + R - (air ? -4 : 1)); c.stroke(); }
    if (m.f & 64) { c.fillStyle = color; c.lineWidth = 3; c.beginPath(); c.moveTo(m.x, m.y - 14); c.lineTo(m.x, m.y - 66); c.stroke(); c.beginPath(); c.arc(m.x, m.y - 52, 38, PI, 0); for (let i = 0; i < 4; i++) c.arc(m.x + 28.5 - i * 19, m.y - 52, 9.5, 0, PI, true); c.fill(); c.stroke(); }
    this.ball(m.x, m.y - walk - 3, R, color, { look, squash: sq, shadow: false, ring: mine ? '#fff' : null, mood: hit > 0.2 ? 'x' : m.f & 4 ? 'o' : '' }); this.marks({ don: m.f & 4, ters: m.f & 8, hizli: m.f & 16, yavas: m.f & 32, vx: cos(m.a), vy: 0 }, m.x, m.y - 3, R); if (m.f & 128) { c.fillStyle = '#6b7683'; c.lineWidth = 3; c.beginPath(); c.roundRect(m.x - 17, m.y + R - 7, 34, 15, 4); c.fill(); c.stroke(); }
    if (!mine) this.text(this.crew[m.i]?.name ?? '', m.x, m.y - R - 18, 21, { w: 5, alpha: 0.92 });
  }
  // Son ıslanan simidinin içinden dibe iner, mantar gibi fırlar ve yuttuğunu püskürtür. Dönen: suyun ne kadar altında
  dive(x, y) {
    const t = this.late, k = min(1, t / 0.28), deep = this.coda.calm ? 0 : 92 * k * (2 - k), q = min(1, (t - 0.95) / 0.5); if (q < 0) return deep;
    if (!this.up) { this.up = true; this.app.play('sk-cup', 0.8); this.burst(x, y, 16, ['#fff', '#a9e0f5'], { speed: 260, up: 190, fall: 800 }); }
    if (t > 1.1 && t < 1.7) for (let i = 0; i < 2; i++) this.bits.push({ x, y: y - 10, vx: 210 + Math.random() * 40, vy: -430 - Math.random() * 40, size: 9, life: 0.75, t: 0, color: i ? '#fff' : '#8fd6f2', spin: 3, fall: 1250 });
    return deep * max(0, 1 - q * 5) - (this.coda.calm ? 0 : sin(min(1, max(0, q - 0.1) / 0.9) * PI) * 44);
  }
  sea(c, y, low, now, color) {
    const wave = (off, h, sp) => { c.beginPath(); c.moveTo(-3000, low); for (let x = -3000; x <= 4000; x += 50) c.lineTo(x, y + off + sin(x / 90 + this.now * sp) * h + sin(x / 37 - this.now * 1.7) * h * 0.35); c.lineTo(4000, low); c.closePath(); }; let under = null;
    wave(-10, 8, -1.3); c.fillStyle = 'rgba(120,200,232,.55)'; c.fill();
    const end = (m) => !!this.coda && this.crew[m.i]?.id === this.coda.id;
    for (const m of [...now.men].sort((a, b) => end(a) - end(b))) if (m.f & 2) { // son ıslanan ötekilerin önünde
      const last = end(m), sunk = last ? this.dive(m.x, y) : 0, bob = sin(this.now * 3 + m.i * 2) * 5, mine = this.crew[m.i]?.id === this.my, ring = (from) => { c.strokeStyle = INK; c.lineWidth = 15; c.beginPath(); c.ellipse(m.x, y + 8 + bob, 27, 9, 0, from, from + PI); c.stroke(); c.lineWidth = 10; for (let i = 0; i < 6; i++) { c.strokeStyle = i % 2 ? '#fff' : '#ff7a5c'; c.beginPath(); c.ellipse(m.x, y + 8 + bob, 27, 9, 0, from + (i * PI) / 6, from + ((i + 1) * PI) / 6); c.stroke(); } };
      const body = () => this.ball(m.x, y - 2 + bob + sunk, R, color(m.i), { look: last ? -PI / 2 : m.a, mood: last ? 'o' : '', turn: sunk > 9 ? sin(this.now * 16) * 0.5 : 0, squash: sunk < 0 ? sunk / 60 : 0, shadow: false, ring: mine ? '#fff' : null }); if (sunk) ring(PI); if (sunk > 24) under = [m.x, body]; else body(); ring(0);
      if (last || !this.coda) this.text(this.crew[m.i]?.name ?? '', m.x, y - 38 + bob + min(0, sunk), last ? 28 : 19, { w: 5, alpha: last ? 1 : 0.8 }); if (mine && !this.coda && !(this.me?.cool > 0)) { c.save(); c.strokeStyle = 'rgba(255,255,255,.5)'; c.lineWidth = 3; c.setLineDash([8, 10]); c.strokeRect(m.x - SPLASH.side, y - SPLASH.up, SPLASH.side * 2, SPLASH.up - 26); c.restore(); }
    }
    wave(4, 6, 1.5); c.fillStyle = 'rgba(38,128,186,.82)'; c.fill(); c.strokeStyle = '#f2fbff'; c.lineWidth = 6; c.stroke();
    if (under) { const [x, body] = under; c.globalAlpha = 0.7; body(); c.strokeStyle = '#f2fbff'; c.lineWidth = 3; for (let i = 0; i < 6; i++) { const q = (this.late - 0.12 - i * 0.1) / 0.45; if (q < 0 || q > 1) continue; c.beginPath(); c.arc(x + sin(i * 2.3 + q * 7) * 15, y + 74 - q * 68, 3 + (i % 3) * 2.4, 0, PI * 2); c.stroke(); } c.globalAlpha = 1; } // dipteki suyun altından görünür, kabarcık çıkarır
    for (let i = 0; i < 5; i++) { const x = ((hash(i) * 1000 + this.now * (12 + i * 5)) % 1200) - 100, yy = y + 34 + hash(i + 7) * 60 + sin(this.now * 1.4 + i) * 4; c.fillStyle = ['#f2b632', '#e8607a', '#c9a26d', '#5fb98a', '#fff'][i]; c.strokeStyle = INK; c.lineWidth = 3; c.globalAlpha = 0.6; c.beginPath(); c.roundRect(x, yy, 26 + i * 3, 18, 5); c.fill(); c.stroke(); c.globalAlpha = 1; }
  }
  // Kenarda yükseklik cetveli: kim nerede, su nerede
  marksUp(now, dry, water, color) {
    if (!this.live) return; const { box, c, me } = this, k = min(1, box.h / 620), x = box.x + box.w - 20 * k, y0 = box.y + 46 * k, y1 = box.y + box.h - 60 * k, at = (y) => y1 - (y1 - y0) * max(0, min(1, y / (ROOF - ROW * 2)));
    this.plate(x - 7 * k, y0 - 4, 14 * k, y1 - y0 + 8, '#fff', { r: 7 }); c.fillStyle = '#2680ba'; c.fillRect(x - 5 * k, at(water), 10 * k, max(0, y1 - at(water) + 2)); c.fillStyle = '#b5533f'; c.fillRect(x - 10 * k, at(ROOF) - 2, 20 * k, 5); for (const m of dry) { c.fillStyle = color(m.i); c.strokeStyle = this.crew[m.i]?.id === this.my ? '#fff' : INK; c.lineWidth = 2.5; c.beginPath(); c.arc(x, at(m.y), (this.crew[m.i]?.id === this.my ? 9 : 7) * k, 0, PI * 2); c.fill(); c.stroke(); }
    if (this.coda) return; if (me && !me.wet && water - me.y < 170 && this.t > 1) this.text('Su geliyor!', box.x + box.w / 2, box.y + box.h - 44 * k, (34 + sin(this.now * 12) * 3) * k, { color: '#ffe066' }); if (me && me.cool > 0) { const [sx, sy] = this.toScreen(me.x, me.y); this.dial(sx, sy, (R + 9) * this.cam.z, 1 - me.cool / (me.wet ? SPLASH.cool : PULL.cool), 'rgba(255,255,255,.85)', 'rgba(28,36,48,.3)', 4); }
  }
}
