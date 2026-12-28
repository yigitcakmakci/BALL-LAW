// EMANET'in çizimi: PvP'nin sahnesine (public/battle-render.js) çantayı, orta çizgiyi ve iki yarının rengini ekler.
// Karede çanta yoksa PvP Arena oynanıyordur; hiçbir şey eklemez.
import { BattleView } from '../battle-render.js';
import { BRASS, FOE, FRIEND, PALE } from '../night.js';
import { ray } from '../maps.js';
import { BLAST_R, GRIP, REACH, SAFE } from './rules.js';

const { min, max, sin, cos, atan2, hypot, abs, random, exp, PI } = Math, TAU = PI * 2, any = (a, b) => a + random() * (b - a);
const FONT = '"Barlow Condensed", "Arial Narrow", sans-serif', INK = '#10161f';

export class Scene extends BattleView {
  reset() {
    super.reset();
    this.bag = null; // { x, y, by, fizz, vx, vy }
    this.beatAt = -1e9; // son tik
    this.ticks = 0; // saatin ibresi
    this.gripUntil = 0; // çantayı alan, bu ana kadar atamaz
    this.sheets = []; // patlamada savrulan evrak
    this.burnt = null; // çantanın patladığı yarı
    this.core = null; // patlama yeri: olay yerinde tek numara
  }

  get hot() { return !!this.bag && this.time >= SAFE; } // artık her an patlayabilir

  sample(now) {
    const s = super.sample(now), q = this.snaps; if (!s) return s;
    if (!q.at(-1).bag) { this.bag = null; return s; }
    let i = q.length - 1; while (i > 0 && (q[i].n > this.shown || !q[i].bag)) i--;
    const a = q[i].bag ?? q.at(-1).bag, next = q[i + 1], b = next?.bag ?? a, f = next ? max(0, min(1, (this.shown - q[i].n) / (next.n - q[i].n))) : 0, far = hypot(b[0] - a[0], b[1] - a[1]) > 160 ? 0 : f;
    this.bag = { x: a[0] + (b[0] - a[0]) * far, y: a[1] + (b[1] - a[1]) * far, by: a[2] || null, fizz: !!a[3], gone: this.burnt !== null };
    const p = this.bag.by && s.players.find((o) => o.id === this.bag.by); if (p) { this.bag.x = p.x; this.bag.y = p.y; }
    return s;
  }

  event(e, snap) {
    const { bag } = this, now = performance.now();
    if (e[0] === 'tik') { this.beatAt = now; this.ticks = e[1]; if (bag) this.rings.push({ x: bag.x, y: bag.y, from: 22, to: bag.by ? 58 : 84, color: this.hot ? FOE : BRASS, life: 0.4, t: 0, w: bag.by ? 4 : 6 }); }
    else if (e[0] === 'al') { if (e[1] === this.meId) this.gripUntil = now + GRIP * 1000; this.rings.push({ x: e[2], y: e[3], from: 52, to: 20, color: BRASS, life: 0.22, t: 0, w: 6 }); }
    else if (e[0] === 'dondu') this.rings.push({ x: e[2], y: e[3], from: 90, to: 26, color: PALE, life: 0.35, t: 0, w: 5 });
    else if (e[0] === 'patladi') this.explode(e[1], e[2], e[3]);
    super.event(e, snap);
  }

  explode(x, y, loser) {
    this.core = { n: 1, x, y, r: 24, seen: true };
    this.burnt = loser ?? -1;
    this.flash(x, y, 900, 1, 0.7); this.scorch(x, y, BLAST_R * 0.75);
    this.rings.push({ x, y, from: 40, to: BLAST_R * 1.7, color: PALE, life: 0.5, t: 0, w: 20 }, { x, y, from: 20, to: BLAST_R, color: FOE, life: 0.38, t: 0, w: 30 });
    this.burst(x, y, FOE, 26, 900);
    for (let i = 0; i < 54; i++) { const a = random() * TAU, v = any(260, 1250); this.sheets.push({ x, y, vx: cos(a) * v, vy: sin(a) * v, a: random() * TAU, va: any(-14, 14), flip: random() * TAU, k: any(0.8, 1.25), t: 0 }); }
  }

  // Zeminin üstüne: iki yarının rengi ve aradaki çizgi. Çantanın olduğu yarı her tikte koyulaşır
  drawFloor(room, myTeam) {
    super.drawFloor(room, myTeam);
    if (!this.bag) return;
    const { ctx, map, bag } = this, w = map.w / 2, h = map.h / 2, beat = exp(-(performance.now() - this.beatAt) / 260), half = this.burnt ?? (bag ? (bag.x < 0 ? 0 : 1) : null);
    for (const t of [0, 1]) {
      ctx.globalAlpha = 0.07 + (half === t ? (this.burnt === null ? 0.07 + 0.09 * beat : 0.3) : 0);
      ctx.fillStyle = t === myTeam ? FRIEND : FOE; ctx.fillRect(t ? 0 : -w, -h, w, h * 2);
    }
    ctx.globalAlpha = 0.85; ctx.lineCap = 'butt';
    for (const [color, x] of [[myTeam ? FOE : FRIEND, -6], [myTeam ? FRIEND : FOE, 6]]) { ctx.strokeStyle = color; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(x, -h); ctx.lineTo(x, h); ctx.stroke(); }
    ctx.strokeStyle = PALE; ctx.lineWidth = 6; ctx.setLineDash([26, 22]); ctx.beginPath(); ctx.moveTo(0, -h); ctx.lineTo(0, h); ctx.stroke(); ctx.setLineDash([]);
    ctx.globalAlpha = 1;
  }

  // Düşen geri döndüğü için ölenlere numara konmaz; sonunda yalnızca patlama yeri çevrilir
  drawMarks(over) {
    if (!this.bag) return super.drawMarks(over);
    if (!this.survey || !this.core) return;
    const all = this.marks; this.marks = [this.core]; super.drawMarks(over); this.marks = all;
  }

  // Yerdeki çanta ve evrak topların altında kalır
  drawFallers(dt) {
    super.drawFallers(dt);
    this.drawSheets(dt);
    const { bag } = this; if (!bag || bag.gone || bag.by) return;
    this.drawBag(bag.x, bag.y, 0, 1.35);
  }
  drawFighter(p, now, dt, mine, friend) {
    super.drawFighter(p, now, dt, mine, friend);
    const { bag } = this; if (!bag || bag.gone || bag.by !== p.id || p.decoy) return;
    bag.x = p.x; bag.y = p.y;
    this.drawBag(p.x - cos(p.a) * (p.r + 5), p.y - sin(p.a) * (p.r + 5) + 3, p.a + PI / 2, 1);
  }

  // Deri evrak çantası: kapağında saat, her tikte yanan ışık
  drawBag(x, y, a, k) {
    const { ctx } = this, now = performance.now(), beat = exp(-(now - this.beatAt) / 150), { fizz } = this.bag, s = k * (1 + 0.1 * beat + (fizz ? 0.12 * sin(now / 18) : 0));
    ctx.save(); ctx.translate(x, y);
    ctx.globalCompositeOperation = 'lighter';
    const r = (this.hot ? 92 : 70) * k * (0.75 + 0.5 * beat), g = ctx.createRadialGradient(0, 0, 4, 0, 0, r), tint = this.hot || fizz ? '255,90,77' : '255,198,92';
    g.addColorStop(0, `rgba(${tint},${0.32 + 0.4 * beat})`); g.addColorStop(1, `rgba(${tint},0)`); ctx.fillStyle = g; ctx.fillRect(-r, -r, r * 2, r * 2);
    ctx.globalCompositeOperation = 'source-over';
    ctx.rotate(a > PI / 2 && a < PI * 1.5 ? a - PI : a); ctx.scale(s, s);
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#ffe2a8'; ctx.lineWidth = 9; ctx.strokeRect(-19, -11, 38, 25); // karanlıkta seçilsin diye açık kenar
    ctx.strokeStyle = INK; ctx.lineWidth = 7; ctx.beginPath(); ctx.arc(0, -12, 8, PI, 0); ctx.stroke();
    ctx.strokeStyle = '#b98652'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, -12, 8, PI, 0); ctx.stroke();
    ctx.strokeStyle = INK; ctx.lineWidth = 5; ctx.strokeRect(-19, -11, 38, 25);
    ctx.fillStyle = '#7a4a26'; ctx.fillRect(-19, -11, 38, 25);
    ctx.fillStyle = '#95602f'; ctx.fillRect(-19, -11, 38, 10);
    ctx.fillStyle = BRASS; ctx.fillRect(-14, -3, 5, 5); ctx.fillRect(9, -3, 5, 5);
    ctx.fillStyle = '#f3ecd9'; ctx.beginPath(); ctx.arc(0, 2, 8, 0, TAU); ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.stroke();
    const turn = this.ticks * (TAU / 12) - PI / 2; ctx.strokeStyle = FOE; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.moveTo(0, 2); ctx.lineTo(cos(turn) * 6, 2 + sin(turn) * 6); ctx.stroke();
    ctx.fillStyle = beat > 0.25 || fizz ? '#ff5a4d' : '#5a1712'; ctx.beginPath(); ctx.arc(14, 9, 2.8, 0, TAU); ctx.fill();
    ctx.restore();
    if (fizz && random() < 0.8) this.bits.push({ x, y: y - 10, vx: any(-220, 220), vy: any(-320, -60), r: any(2, 4), color: random() < 0.5 ? BRASS : '#fff3cf', t: 0, life: any(0.15, 0.35) });
  }

  drawSheets(dt) {
    const { ctx, inkCtx } = this;
    this.sheets = this.sheets.filter((q) => {
      const k = exp(-2.4 * dt); q.t += dt; q.x += q.vx * dt; q.y += q.vy * dt; q.vx *= k; q.vy *= k; q.va *= k; q.a += q.va * dt;
      const done = q.t > 1.9, c = done ? inkCtx : ctx, open = done ? 1 : max(0.25, abs(cos(q.flip + q.t * 9 * exp(-q.t))));
      c.save(); c.translate(q.x, q.y); c.rotate(q.a); c.scale(q.k, q.k * open);
      c.fillStyle = 'rgba(8,12,18,.35)'; c.fillRect(-10, -12, 24, 30); c.fillStyle = '#ece6d6'; c.fillRect(-12, -15, 24, 30);
      c.fillStyle = '#8b8779'; for (const [y, w] of [[-9, 16], [-3, 13], [3, 16], [9, 8]]) c.fillRect(-8, y, w, 2);
      c.restore();
      return !done;
    });
  }

  draw(now, dt, o) {
    super.draw(now, dt, o);
    const { ctx, bag } = this; if (o.survey || !bag || bag.gone || o.room.phase === 'buy') return;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    const own = o.pilot.pose();
    if (own && bag.by === o.meId && o.room.phase === 'playing') this.drawThrow(own, o.pointer);
    this.drawWay(o.floor);
  }

  // Taşırken: atarsan nereye varır
  drawThrow(own, pointer) {
    const { ctx, view } = this, far = pointer ? max(90, min(REACH, hypot(...this.toWorld(pointer.x, pointer.y).map((v, i) => v - [own.x, own.y][i])))) : 380, c = cos(own.a), s = sin(own.a), wall = ray(this.map, own.x, own.y, c, s, far + 15), d = min(far, wall - 15);
    if (d < 60) return;
    ctx.save(); ctx.translate(view.x + this.cam.x, view.y + this.cam.y); ctx.scale(view.s, view.s);
    ctx.strokeStyle = BRASS; ctx.globalAlpha = performance.now() < this.gripUntil ? 0.25 : 0.8; ctx.lineWidth = 4; ctx.setLineDash([4, 14]); // tutma süresi dolana kadar soluk
    ctx.beginPath(); ctx.moveTo(own.x + c * 44, own.y + s * 44); ctx.lineTo(own.x + c * d, own.y + s * d); ctx.stroke(); ctx.setLineDash([]);
    ctx.lineWidth = 3.5; ctx.beginPath(); ctx.ellipse(own.x + c * d, own.y + s * d, 26, 20, 0, 0, TAU); ctx.stroke();
    ctx.restore();
  }

  // Çanta ekranın dışındaysa kenarda yönü ve uzaklığı
  drawWay(floor) {
    const { ctx, view, bag, box } = this, x = view.x + this.cam.x + bag.x * view.s, y = view.y + this.cam.y + bag.y * view.s, L = box.left + 46, R = box.left + box.width - 46, T = box.top + 118, px = max(L, min(R, x)), B = min(box.top + box.height, floor?.(px) ?? 1e9) - 46;
    if (x > box.left + 10 && x < box.left + box.width - 10 && y > box.top + 60 && y < box.top + box.height - 10) return;
    const py = max(T, min(B, y)), a = atan2(y - py, x - px), beat = exp(-(performance.now() - this.beatAt) / 180);
    ctx.save(); ctx.translate(px, py); ctx.scale(1 + 0.12 * beat, 1 + 0.12 * beat);
    ctx.save(); ctx.rotate(a); ctx.fillStyle = this.hot ? FOE : BRASS; ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.lineJoin = 'round';
    ctx.beginPath(); ctx.moveTo(38, 0); ctx.lineTo(20, -13); ctx.lineTo(20, 13); ctx.closePath(); ctx.stroke(); ctx.fill(); ctx.beginPath(); ctx.arc(0, 0, 22, 0, TAU); ctx.stroke(); ctx.fill(); ctx.restore();
    ctx.fillStyle = INK; ctx.fillRect(-11, -5, 22, 14); ctx.strokeStyle = INK; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(0, -5, 5, PI, 0); ctx.stroke();
    ctx.fillStyle = '#f3ecd9'; ctx.beginPath(); ctx.arc(0, 2, 4.2, 0, TAU); ctx.fill();
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.font = `800 16px ${FONT}`; ctx.lineWidth = 4; ctx.strokeStyle = INK;
    const text = `${Math.round(hypot(x - px, y - py) / view.s / 26)}m`; ctx.strokeText(text, 0, 35); ctx.fillStyle = '#fff'; ctx.fillText(text, 0, 35);
    ctx.restore();
  }
}
