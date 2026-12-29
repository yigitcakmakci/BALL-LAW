// HASIMLAR'ın çizimi: PvP'nin sahnesi, takım renkleri olmadan. Hedefin yalnızca senin ekranında kırmızı halkalıdır,
// öbürleri birbirinden ayrılmaz. Avcın nişanını sana çevirince başının üstünde bir göz açılır.
import { BattleView } from '../../public/battle-render.js';
import { FOE, PALE } from '../../public/night.js';
import { COLORS, F_HIDE } from '../../public/shared.js';
import { chalk } from '../../public/noir/scene.js';

const { min, max, sin, cos, atan2, hypot, PI } = Math, TAU = PI * 2;
const FONT = '"Barlow Condensed", "Arial Narrow", sans-serif', INK = '#10161f', LIGHT = '#dbe3e8', SHOWN = 3.2; // SHOWN: ihbarın görünme süresi (sn)

export class Scene extends BattleView {
  reset() {
    super.reset();
    this.sir = null; // yalnızca bakana gelen bilgi: { prey, eye, back, fell }
    this.tip = null; // ihbar: { x, y, t }
    this.lid = 0; // gözün açıklığı, 0..1
    this.prizes = 0; // hedefi vurulanlar, sırasıyla numaralanır
  }
  push(snap) { super.push(snap); this.sir = snap.sir; }

  event(e, snap) {
    const [type, a, b, c, x, y] = e;
    if (type === 'av') {
      const mark = this.marks.findLast((m) => m.id === b);
      if (c && mark) { mark.prize = true; mark.n = ++this.prizes; if (mark.seen) chalk(this.inkCtx, mark.x, mark.y, mark.r, mark.n); }
      if (a === this.meId) { this.pops.push({ id: `p${snap.n}`, x, y: y - 8, text: c ? '+3' : '+1', size: c ? 34 : 22, t: 0, color: c ? '#ffc65c' : LIGHT }); if (c) this.rings.push({ x, y, from: 30, to: 170, color: '#ffc65c', life: 0.45, t: 0, w: 12 }); }
    } else if (type === 'ihbar') this.tip = { x: a, y: b, t: 0 };
    else if (type === 'hedef') this.tip = null;
    else if (type === 'dondu') this.rings.push({ x: b, y: c, from: 90, to: 26, color: PALE, life: 0.35, t: 0, w: 5 });
    super.event(e, snap);
  }

  // Takım yok: yere takım adı yazılmaz
  drawFloor(room, team) { const { map } = this, { spawns } = map; map.spawns = []; super.drawFloor(room, team); map.spawns = spawns; }

  // Herkes sürekli dönüyor: oyunda numara konmaz, tur bitince yalnızca hedefi vurulanların yeri gösterilir
  outline(m) { this.splat(m.x, m.y, this.color(m.id), 14); if (m.prize) chalk(this.inkCtx, m.x, m.y, m.r, m.n); }
  drawMarks(over) { if (!this.survey) return; const all = this.marks; this.marks = all.filter((m) => m.prize); super.drawMarks(over); this.marks = all; }

  drawFighter(p, now, dt, mine) {
    if (mine) return super.drawFighter(p, now, dt, true, true);
    const { ctx } = this, hidden = p.flags & F_HIDE, prey = p.who === this.sir?.prey;
    if (!hidden) {
      ctx.lineWidth = prey ? 5 : 3; ctx.strokeStyle = prey ? FOE : 'rgba(219,227,232,.55)';
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r + (prey ? 8 : 6), 0, TAU); ctx.stroke();
      if (prey) { ctx.beginPath(); for (let k = 0; k < 4; k++) { const a = k * PI / 2 + PI / 4, c = cos(a), s = sin(a); ctx.moveTo(p.x + c * (p.r + 8), p.y + s * (p.r + 8)); ctx.lineTo(p.x + c * (p.r + 19), p.y + s * (p.r + 19)); } ctx.stroke(); }
    }
    super.drawFighter(p, now, dt, !hidden, false); // kendi halkasını biz çizdik
  }
  drawBody(p, now) { super.drawBody(p, now, p.id === this.meId); }

  // Adlar da takım renginde değil: yalnızca hedefin kırmızı
  label(text, x, y, px, fill, weight) {
    if (fill !== '#ff9087') return super.label(text, x, y, px, fill, weight);
    const who = this.bodies.find((b) => b.x === x && b.y - b.r - 16 === y)?.who, prey = who === this.sir?.prey;
    super.label(text, x, prey ? y - 6 : y, prey ? 18 : px, prey ? '#ff9087' : LIGHT, prey ? 800 : weight);
  }

  draw(now, dt, o) {
    super.draw(now, dt, o);
    const { ctx, sir, view } = this, own = o.pilot.pose(), live = o.room.phase === 'playing' && !o.survey;
    if (!sir) return;
    this.lid += ((live && own && sir.eye ? 1 : 0) - this.lid) * min(1, dt * (sir.eye ? 18 : 7));
    if (this.tip && (this.tip.t += dt) > SHOWN) this.tip = null;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    const at = (q) => [view.x + this.cam.x + q.x * view.s, view.y + this.cam.y + q.y * view.s];
    if (live && this.tip) this.drawTip(...at(this.tip), o.floor);
    if (own && this.lid > 0.03) this.drawEye(...at({ x: own.x, y: own.y - own.r - 44 }), now);
  }

  // Ensedeki göz: yukarıdan kapak gibi açılır
  drawEye(x, y, now) {
    const { ctx, lid } = this, w = 23, h = 13 * lid;
    ctx.save(); ctx.translate(x, y - 6); ctx.scale(1 + 0.05 * sin(now / 70), 1);
    const almond = (g) => { ctx.beginPath(); ctx.moveTo(-w - g, 0); ctx.quadraticCurveTo(0, -(h + g) * 2, w + g, 0); ctx.quadraticCurveTo(0, (h + g) * 2, -w - g, 0); };
    almond(5); ctx.fillStyle = INK; ctx.fill(); almond(0); ctx.fillStyle = '#fff'; ctx.fill();
    ctx.clip(); ctx.fillStyle = '#e02020'; ctx.beginPath(); ctx.arc(0, 0, 9, 0, TAU); ctx.fill(); ctx.fillStyle = INK; ctx.beginPath(); ctx.arc(0, 0, 4.2, 0, TAU); ctx.fill();
    ctx.restore();
  }

  // İhbar: hedefin o anki yeri, görmesen de. Ekran dışındaysa kenarda ok
  drawTip(x, y, floor) {
    const { ctx, box, tip } = this, hex = COLORS[this.colors.get(this.sir.prey) ?? 7].hex, L = box.left + 52, R = box.left + box.width - 52, px = max(L, min(R, x)), T = box.top + (px < box.left + 270 ? 196 : 118), B = floor(px) - 52, py = max(T, min(B, y));
    const inside = x > box.left + 10 && x < box.left + box.width - 10 && y > box.top + 60 && y < box.top + box.height - 10, fade = min(1, tip.t * 8, (SHOWN - tip.t) * 2);
    ctx.save(); ctx.globalAlpha = fade; ctx.translate(inside ? x : px, inside ? y : py);
    if (inside) for (const k of [0, 0.5]) { const f = (tip.t * 0.9 + k) % 1; ctx.globalAlpha = fade * (1 - f); ctx.strokeStyle = FOE; ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(0, 0, 22 + f * 48, 0, TAU); ctx.stroke(); }
    else { ctx.save(); ctx.rotate(atan2(y - py, x - px)); ctx.fillStyle = FOE; ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.lineJoin = 'round'; ctx.beginPath(); ctx.moveTo(42, 0); ctx.lineTo(22, -14); ctx.lineTo(22, 14); ctx.closePath(); ctx.stroke(); ctx.fill(); ctx.restore(); }
    ctx.globalAlpha = fade; ctx.fillStyle = INK; ctx.beginPath(); ctx.arc(0, 0, 23, 0, TAU); ctx.fill(); ctx.strokeStyle = FOE; ctx.lineWidth = 4; ctx.stroke();
    ctx.fillStyle = hex; ctx.beginPath(); ctx.arc(0, 0, 16, 0, TAU); ctx.fill();
    ctx.fillStyle = '#fff'; for (const s of [-1, 1]) { ctx.beginPath(); ctx.arc(s * 6, -2, 5, 0, TAU); ctx.fill(); } ctx.fillStyle = INK; for (const s of [-1, 1]) { ctx.beginPath(); ctx.arc(s * 6 + 1.5, -2, 2.4, 0, TAU); ctx.fill(); }
    if (!inside) { ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.font = `800 16px ${FONT}`; ctx.lineWidth = 4; ctx.strokeStyle = INK; const text = `${Math.round(hypot(x - px, y - py) / this.view.s / 26)}m`; ctx.strokeText(text, 0, 37); ctx.fillStyle = '#fff'; ctx.fillText(text, 0, 37); }
    ctx.restore();
  }
}
