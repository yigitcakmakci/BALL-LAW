// Parti oyunlarının ortak çizim takımı: tuval, kamera, gözlü toplar, yazılar, tozlar. Her oyunun görüntüsü (view.js) bunu genişletir.
import { store, onWipe } from '../vault.js';
const { min, max, PI, cos, sin, hypot, random, ceil, abs, exp } = Math;

export const INK = '#1c2430', FONT = '"Barlow Condensed", sans-serif';
export const shade = (hex, k) => { const n = parseInt(hex.slice(1), 16), f = (v) => max(0, min(255, Math.round(k < 0 ? v * (1 + k) : v + (255 - v) * k))); return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`; };
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
export const ease = (from, to, rate, dt) => from + (to - from) * (1 - exp(-rate * dt));

export class Scene {
  w = 0; h = 0; k = 1; cam = null; bits = []; pops = []; baked = new Map(); quality = 1; slow = 0; seen = 0; now = 0; shake = 0; coda = null; base = null;
  constructor(canvas, app) { Object.assign(this, { canvas, app, c: canvas.getContext('2d', { alpha: false }) }); onWipe(() => this.baked.clear()); }

  // Tuvali pencereye uydurur. box: panoların arasında kalan boş yer
  begin(dt) {
    const { canvas, c } = this, w = innerWidth, h = innerHeight, k = min(2, devicePixelRatio || 1) * this.quality;
    if (canvas.width !== Math.round(w * k) || canvas.height !== Math.round(h * k)) { canvas.width = Math.round(w * k); canvas.height = Math.round(h * k); }
    Object.assign(this, { w, h, k, now: this.now + dt }); const s = document.getElementById('stage').getBoundingClientRect(); this.box = { x: s.left, y: s.top, w: s.width, h: s.height };
    c.setTransform(k, 0, 0, k, 0, 0); c.lineJoin = c.lineCap = 'round';
    if (dt < 0.05 && !document.hidden) { this.slow = this.slow * 0.97 + dt * 0.03; if (++this.seen > 150 && this.slow > 0.0235 && this.quality > 0.55) { this.quality -= 0.15; this.seen = 0; } } // yavaş bilgisayarda çözünürlük düşer
    this.shake = max(0, this.shake - dt * 30);
    if (!this.cam) this.coda = null; else if (this.base) this.cam = this.base; this.base = null; // yeni turda kamera sıfırlanır, son an da biter
  }
  // Alanın tamamı boş yere sığar
  fit({ x = 0, y = 0, w, h }, pad = 10) { const { box } = this, z = min((box.w - pad * 2) / w, (box.h - pad * 2) / h); this.cam = { z, x: x + w / 2 - (box.x + box.w / 2 - this.w / 2) / z, y: y + h / 2 - (box.y + box.h / 2 - this.h / 2) / z }; }
  // Birini izler; alanın kenarı boş yerin kenarını geçmez
  follow(x, y, field, z, dt, rate = 7) {
    const { box } = this, cx = box.x + box.w / 2 - this.w / 2, cy = box.y + box.h / 2 - this.h / 2, lim = (v, size, span, m) => { const half = span / z / 2; return size <= half * 2 ? size / 2 : max(half - m, min(size - half + m, v)); };
    const tx = lim(x, field.w, box.w, 20) - cx / z, ty = lim(y, field.h, box.h, 20) - cy / z;
    if (!this.cam || hypot(this.cam.x - tx, this.cam.y - ty) > 900) this.cam = { x: tx, y: ty, z }; else { this.cam.x = ease(this.cam.x, tx, rate, dt); this.cam.y = ease(this.cam.y, ty, rate, dt); this.cam.z = ease(this.cam.z, z, 4, dt); }
  }
  // Turu bitiren an: 'bitis' olayıyla başlar. late: kaç saniyedir sürüyor
  outro({ id }) { this.coda = { id, t: this.now, calm: calm() }; }
  get late() { return this.coda ? this.now - this.coda.t : -1; }
  // Son anda kamera (x, y)'ye yumuşakça yaklaşır, z: varacağı büyüklük. Oyunun kendi kamerası altta sürer. Hareket istemeyende kaymaz: orası ekranda değilse ya da sığmıyorsa bir kez oraya geçer
  lens(x, y, z, len = 0.7) {
    const { coda, cam, box } = this; if (!coda) return; if (coda.calm) { if (coda.cut === undefined) { const [sx, sy] = this.toScreen(x, y); coda.cut = z > cam.z * 0.8 && sx > box.x && sx < box.x + box.w && sy > box.y && sy < box.y + box.h ? null : [x, y, z]; } if (!coda.cut) return; [x, y, z] = coda.cut; }
    const q = coda.calm ? 1 : min(1, this.late / len), k = q * q * (3 - 2 * q), to = cam.z + (z - cam.z) * k, cx = box.x + box.w / 2 - this.w / 2, cy = box.y + box.h / 2 - this.h / 2, px = cam.x + cx / cam.z, py = cam.y + cy / cam.z;
    this.base = cam; this.cam = { z: to, x: px + (x - px) * k - cx / to, y: py + (y - py) * k - cy / to };
  }
  toWorld(px, py) { const { cam } = this; return cam ? [(px - this.w / 2) / cam.z + cam.x, (py - this.h / 2) / cam.z + cam.y] : [0, 0]; }
  toScreen(x, y) { const { cam } = this; return [(x - cam.x) * cam.z + this.w / 2, (y - cam.y) * cam.z + this.h / 2]; }
  world(draw) { const { c, cam } = this, q = this.shake; c.save(); c.translate(this.w / 2 + (random() - 0.5) * q, this.h / 2 + (random() - 0.5) * q); c.scale(cam.z, cam.z); c.translate(-cam.x, -cam.y); draw(c); c.restore(); }

  // Bir kez çizilip saklanan zemin. x, y: dünyadaki köşesi, res: birim başına nokta
  ground(key, { x = 0, y = 0, w, h }, paint, res = null) {
    const at = res ?? min(2, max(0.75, ceil((this.cam?.z ?? 1) * this.k * 4) / 4)), id = `${key}/${at}`; let img = this.baked.get(id) ?? (this.coda && [...this.baked].find(([k]) => k.startsWith(`${key}/`))?.[1]); // son anda büyüyen kamera zemini her karede yeniden boyatmasın
    if (!img) { for (const k of this.baked.keys()) if (k.startsWith(`${key}/`)) this.baked.delete(k); img = store(ceil(w * at), ceil(h * at)); const g = img.getContext('2d'); g.lineJoin = g.lineCap = 'round'; g.scale(at, at); g.translate(-x, -y); paint(g); this.baked.set(id, img); }
    this.c.drawImage(img, x, y, w, h);
  }

  // --- top ---

  shadow(x, y, r, k = 0.22) { const { c } = this; c.fillStyle = `rgba(20,24,34,${k})`; c.beginPath(); c.ellipse(x, y + r * 0.72, r * 0.95, r * 0.4, 0, 0, PI * 2); c.fill(); }
  // look: baktığı açı, mood: '' | 'x' sersem | 'o' şaşkın | '-' uyuyor
  ball(x, y, r, color, { look = 0, mood = '', shadow = true, squash = 0, line = 2.4, ring = null, turn = 0 } = {}) {
    const { c } = this; if (shadow) this.shadow(x, y, r);
    c.save(); c.translate(x, y + r * squash * 0.6); c.scale(1 + squash * 0.35, 1 - squash * 0.35); if (turn) c.rotate(turn);
    if (ring) { c.strokeStyle = ring; c.lineWidth = line + 5; c.beginPath(); c.arc(0, 0, r + 1, 0, PI * 2); c.stroke(); }
    c.fillStyle = color; c.strokeStyle = INK; c.lineWidth = line; c.beginPath(); c.arc(0, 0, r, 0, PI * 2); c.fill(); c.stroke();
    c.fillStyle = 'rgba(255,255,255,.28)'; c.beginPath(); c.ellipse(-r * 0.38, -r * 0.5, r * 0.3, r * 0.17, -0.6, 0, PI * 2); c.fill();
    this.eyes(0, 0, r, look, mood); c.restore();
  }
  eyes(x, y, r, look = 0, mood = '') {
    const { c } = this, ux = cos(look), uy = sin(look), e = r * (mood === 'o' ? 0.37 : 0.31), shut = mood === '-' || (this.now * 0.31 + r * 0.7 + (x + y) * 0) % 1 < 0.02;
    for (const s of [-1, 1]) {
      const cx = x + s * r * 0.37 + ux * r * 0.24, cy = y - r * 0.1 + uy * r * 0.24;
      if (shut) { c.strokeStyle = INK; c.lineWidth = r * 0.11; c.beginPath(); c.moveTo(cx - e * 0.8, cy); c.lineTo(cx + e * 0.8, cy); c.stroke(); continue; }
      c.fillStyle = '#fff'; c.beginPath(); c.arc(cx, cy, e, 0, PI * 2); c.fill();
      if (mood === 'x') { c.strokeStyle = INK; c.lineWidth = r * 0.1; const q = e * 0.55; c.beginPath(); c.moveTo(cx - q, cy - q); c.lineTo(cx + q, cy + q); c.moveTo(cx + q, cy - q); c.lineTo(cx - q, cy + q); c.stroke(); } else { c.fillStyle = INK; c.beginPath(); c.arc(cx + ux * e * 0.42, cy + uy * e * 0.42, e * 0.54, 0, PI * 2); c.fill(); }
    }
  }
  // Buzda, dönerken, yavaşken gövdenin üstündeki işaret
  marks(b, x, y, r) {
    const { c } = this, on = (k) => b[k] > 0;
    if (on('don')) { c.fillStyle = 'rgba(160,215,255,.6)'; c.strokeStyle = '#e8f7ff'; c.lineWidth = 2; c.beginPath(); c.roundRect(x - r - 4, y - r - 4, r * 2 + 8, r * 2 + 8, 6); c.fill(); c.stroke(); }
    if (on('ters')) { c.strokeStyle = '#a98bf5'; c.lineWidth = 3; const a = this.now * 6; c.beginPath(); c.arc(x, y - r - 9, 7, a, a + 4.4); c.stroke(); }
    if (on('hizli')) { c.strokeStyle = 'rgba(255,255,255,.75)'; c.lineWidth = 2.5; for (const s of [-1, 0, 1]) { c.beginPath(); const q = Math.atan2(b.vy ?? 0, b.vx ?? 1) + PI, ox = cos(q), oy = sin(q); c.moveTo(x + ox * (r + 5) - oy * s * r * 0.7, y + oy * (r + 5) + ox * s * r * 0.7); c.lineTo(x + ox * (r + 16) - oy * s * r * 0.7, y + oy * (r + 16) + ox * s * r * 0.7); c.stroke(); } }
    if (on('yavas')) { c.fillStyle = '#8bbf6a'; c.strokeStyle = INK; c.lineWidth = 1.5; for (const s of [-1, 1]) { c.beginPath(); c.arc(x + s * r * 0.7, y + r * 0.85, r * 0.3, 0, PI * 2); c.fill(); c.stroke(); } }
  }

  // --- yazı ve göstergeler (ekran noktasıyla) ---

  text(str, x, y, size, { color = '#fff', line = INK, w = size * 0.2, align = 'center', weight = 800, alpha = 1 } = {}) {
    const { c } = this; c.save(); c.globalAlpha *= alpha; c.font = `${weight} ${size}px ${FONT}`; c.textAlign = align; c.textBaseline = 'middle';
    if (line) { c.strokeStyle = line; c.lineWidth = w; c.strokeText(str, x, y); } c.fillStyle = color; c.fillText(str, x, y); c.restore();
  }
  wide(str, size, weight = 800) { const { c } = this; c.font = `${weight} ${size}px ${FONT}`; return c.measureText(str).width; }
  plate(x, y, w, h, color, { line = INK, lw = 3, r = 8, alpha = 1 } = {}) { const { c } = this; c.save(); c.globalAlpha *= alpha; c.fillStyle = color; c.beginPath(); c.roundRect(x, y, w, h, r); c.fill(); if (line) { c.strokeStyle = line; c.lineWidth = lw; c.stroke(); } c.restore(); }
  // Dolan halka: 0-1
  dial(x, y, r, k, color, back = 'rgba(28,36,48,.55)', lw = 6) { const { c } = this; c.lineWidth = lw; c.strokeStyle = back; c.beginPath(); c.arc(x, y, r, 0, PI * 2); c.stroke(); if (k > 0) { c.strokeStyle = color; c.beginPath(); c.arc(x, y, r, -PI / 2, -PI / 2 + PI * 2 * min(1, k)); c.stroke(); } }
  bubble(str, x, y, size = 20, { color = '#fff', ink = INK, tail = true } = {}) {
    const { c } = this, w = this.wide(str, size) + size, h = size * 1.45; c.fillStyle = color; c.strokeStyle = ink; c.lineWidth = 2.4; c.beginPath(); c.roundRect(x - w / 2, y - h, w, h, 8); c.fill(); c.stroke();
    if (tail) { c.beginPath(); c.moveTo(x - 6, y - 1.5); c.lineTo(x, y + 9); c.lineTo(x + 7, y - 1.5); c.fill(); c.stroke(); c.fillRect(x - 6, y - 4, 13, 4); }
    this.text(str, x, y - h / 2 + 1, size, { color: ink, line: null });
  }
  // Ekranın kenarında, görünmeyen yeri gösteren ok
  edge(x, y, color, text = '') {
    const [sx, sy] = this.toScreen(x, y), { box, c } = this, m = 40, inside = sx > box.x + m && sx < box.x + box.w - m && sy > box.y + m && sy < box.y + box.h - m; if (inside) return false;
    const cx = box.x + box.w / 2, cy = box.y + box.h / 2, dx = sx - cx, dy = sy - cy, k = min((box.w / 2 - m) / (abs(dx) || 1), (box.h / 2 - m) / (abs(dy) || 1)), px = cx + dx * k, py = cy + dy * k;
    c.save(); c.translate(px, py); c.rotate(Math.atan2(dy, dx)); const q = 1 + sin(this.now * 6) * 0.08; c.scale(q, q); c.fillStyle = color; c.strokeStyle = INK; c.lineWidth = 3; c.beginPath(); c.moveTo(20, 0); c.lineTo(-10, 15); c.lineTo(-4, 0); c.lineTo(-10, -15); c.closePath(); c.stroke(); c.fill(); c.restore();
    if (text) this.text(text, px, py + (py > cy ? -28 : 28), 18); return true;
  }

  // --- tozlar ve uçan sözler (dünya noktasıyla) ---

  burst(x, y, n, colors, { speed = 160, size = 5, life = 0.7, up = 60, fall = 320 } = {}) { for (let i = 0; i < n && this.bits.length < 260; i++) { const a = random() * PI * 2, v = speed * (0.35 + random() * 0.75); this.bits.push({ x, y, vx: cos(a) * v, vy: sin(a) * v - up, size: size * (0.6 + random() * 0.8), life: life * (0.6 + random() * 0.6), t: 0, color: colors[i % colors.length], spin: random() * 9, fall }); } }
  pop(str, x, y, { color = '#fff', size = 26, life = 1.4, rise = 46 } = {}) { this.pops.push({ str, x, y, color, size, life, rise, t: 0 }); if (this.pops.length > 24) this.pops.shift(); }
  drift(dt) {
    const { c } = this;
    this.bits = this.bits.filter((b) => (b.t += dt) < b.life); this.pops = this.pops.filter((p) => (p.t += dt) < p.life);
    for (const b of this.bits) { b.x += b.vx * dt; b.y += b.vy * dt; b.vy += b.fall * dt; b.vx *= 1 - dt * 1.4; c.save(); c.translate(b.x, b.y); c.rotate(b.t * b.spin); c.globalAlpha = min(1, (b.life - b.t) * 4); c.fillStyle = b.color; c.fillRect(-b.size / 2, -b.size / 2, b.size, b.size); c.restore(); }
  }
  shouts() { for (const p of this.pops) { const k = p.t / p.life, s = min(1, p.t * 9); this.text(p.str, p.x, p.y - p.rise * (1 - (1 - k) ** 2), p.size * (0.5 + s * 0.5) * (this.cam.z < 0.8 ? 0.8 / this.cam.z : 1), { color: p.color, alpha: min(1, (1 - k) * 4) }); } }
}
