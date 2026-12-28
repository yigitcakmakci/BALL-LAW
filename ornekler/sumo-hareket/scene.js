// Oyunun SUMO çizimi ve üstüne üç hareketin görüntüsü: uçan rakip, yerinde kalan, tökezleyen; çalışmada zamanı gösteren halka
import { Renderer } from '../../public/render.js';
import { F_REVERSE } from '../../public/shared.js';
import { MOVE } from './ring.js';
const { sin, cos, min, max, hypot, atan2, random, PI } = Math, TAU = PI * 2, INK = '#1c2430', GOLD = '#e3b400', WORD = { asir: 'AŞIRDI', karsi: 'KARŞILADI', calim: 'SIYRILDI' };

export class Scene extends Renderer {
  arcs = []; ghosts = []; flights = new Map(); trips = new Map(); cue = null; // cue: { kind: 'halka', k } ya da { kind: 'ok', x, y }
  reset() { super.reset(); this.arcs = []; this.ghosts = []; this.flights?.clear(); this.trips?.clear(); }

  event(e, snap) {
    const [type] = e, at = (id) => { const p = snap.pm.get(id); return p && { x: p[1], y: p[2] }; }, now = snap.n / 1000;
    if (type === 'hareket') {
      const [, kind, by, to, x, y] = e, a = at(by), b = at(to), mine = by === this.meId || to === this.meId;
      if (a) this.pops.push({ id: by, ...a, text: WORD[kind], size: 20, t: 0, color: this.color(by) });
      if (kind === 'asir') { this.flights.set(to, now); this.arcs.push({ id: to, color: this.color(to), pts: [], t: 0 }); this.rings.push({ x, y, from: 20, to: 74, color: this.color(by), life: 0.3, t: 0, w: 8 }); }
      if (kind === 'karsi' && a) { this.rings.push({ x: a.x, y: a.y, from: 30, to: 120, color: this.color(by), life: 0.34, t: 0, w: 12 }, { x, y, from: 6, to: 60, color: GOLD, life: 0.24, t: 0, w: 9 }); this.burst(x, y, GOLD, 12, 520); if (mine && b) this.kick(b.x - a.x, b.y - a.y, 5); }
      if (kind === 'calim') { this.ghosts.push({ x, y, color: this.color(by), t: 0 }); this.trips.set(to, now + MOVE.calim.trip + 0.25); if (b) this.pops.push({ id: to, ...b, text: 'TÖKEZLEDİ', size: 16, t: 0, color: this.color(to) }); }
    }
    if (type === 'kon') { this.burst(e[2], e[3], '#a9b6b2', 9, 260); this.rings.push({ x: e[2], y: e[3], from: 18, to: 70, color: INK, life: 0.26, t: 0, w: 6 }); }
    super.event(e, snap);
  }

  sample(now) {
    const s = super.sample(now); if (!s) return s;
    for (const p of s.players) {
      const from = this.flights.get(p.id), k = from === undefined ? 1 : (s.clock - from) / MOVE.asir.fly;
      if (k >= 1) this.flights.delete(p.id); else if (k > 0) { const up = sin(PI * k); p.lift = 84 * up; p.r *= 1 + 0.2 * up; p.jump = true; p.air = true; }
      if (this.trips.get(p.id) > s.clock) { p.flags |= F_REVERSE; if (random() < 0.5) this.bits.push({ x: p.x + (random() - 0.5) * 24, y: p.y + 18, vx: 0, vy: -20, r: 3 + random() * 5, color: '#b9c4c0', t: 0, life: 0.35 }); }
      if (this.shaky === p.id) p.x += sin(now / 14) * 2.4;
    }
    return s;
  }
  // Havadaki, geçtiği yere şerit bırakır
  track(p, dt) { super.track(p, dt); const arc = p.air && this.arcs.find((q) => q.id === p.id && q.t < MOVE.asir.fly + 0.05); if (arc) arc.pts.push([p.x, p.y - p.lift]); }

  drawFx(dt) {
    const { ctx } = this; super.drawFx(dt);
    this.arcs = this.arcs.filter((q) => (q.t += dt) < 0.75); ctx.lineCap = 'round';
    for (const { pts, t, color } of this.arcs) for (let i = 1; i < pts.length; i++) { ctx.globalAlpha = 0.55 * min(1, (0.75 - t) / 0.4) * (i / pts.length); ctx.strokeStyle = color; ctx.lineWidth = 4 + 16 * (i / pts.length); ctx.beginPath(); ctx.moveTo(...pts[i - 1]); ctx.lineTo(...pts[i]); ctx.stroke(); }
    this.ghosts = this.ghosts.filter((q) => (q.t += dt) < 0.5);
    for (const q of this.ghosts) { ctx.globalAlpha = 0.5 * (1 - q.t / 0.5); ctx.strokeStyle = q.color; ctx.lineWidth = 4; ctx.setLineDash([8, 7]); ctx.beginPath(); ctx.arc(q.x, q.y, 27, 0, TAU); ctx.stroke(); ctx.setLineDash([]); }
    ctx.globalAlpha = 1; const me = this.trail.get(this.meId), { cue } = this; if (!me || !cue) { ctx.lineCap = 'butt'; return; }
    if (cue.kind === 'halka') { const now = cue.k >= 1; ctx.strokeStyle = now ? '#1f8a3b' : INK; ctx.lineWidth = now ? 9 : 5; ctx.beginPath(); ctx.arc(me.x, me.y, 40 + 95 * max(0, 1 - cue.k), 0, TAU); ctx.stroke(); }
    if (cue.x || cue.y) { // basılacak yön
      const d = hypot(cue.x, cue.y), a = atan2(cue.y / d, cue.x / d); ctx.save(); ctx.translate(me.x + cos(a) * 58, me.y + sin(a) * 58); ctx.rotate(a); ctx.fillStyle = '#1f8a3b'; ctx.strokeStyle = '#fff'; ctx.lineWidth = 4; ctx.lineJoin = 'round';
      ctx.beginPath(); ctx.moveTo(0, -9); ctx.lineTo(26, -9); ctx.lineTo(26, -21); ctx.lineTo(52, 0); ctx.lineTo(26, 21); ctx.lineTo(26, 9); ctx.lineTo(0, 9); ctx.closePath(); ctx.stroke(); ctx.fill(); ctx.restore();
    }
    if (cue.kind === 'ok' || cue.k >= 1) this.label('BOŞLUK', me.x, me.y + 62, 20, '#1f8a3b', 800); ctx.lineCap = 'butt';
  }
}
