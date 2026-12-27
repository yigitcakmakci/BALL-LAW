// Takım işareti: haritaya konan, yalnızca takımın gördüğü kısa süreli işaret. PvP, FERMAN ve GECE DERBİSİ aynısını kullanır.
import { MARK } from './shared.js';

const TAU = Math.PI * 2, { min, max, abs, sin, atan2, hypot } = Math;
const FONT = '"Barlow Condensed", "Arial Narrow", sans-serif', INK = '#10161f', FOE = '#ff5a4d';

export class Marks {
  list = []; // { id, x, y, foe, at }

  // Herkesin tek işareti olur, yenisi eskisini kaldırır
  add({ id, x, y, foe }, now = performance.now()) { this.list = [...this.list.filter((m) => m.id !== id), { id, x, y, foe, at: now }]; }
  clear() { this.list = []; }

  // Dünya koordinatı ekranda x * s + ox noktasına düşer. box: işaretin görünür kalacağı alan, dışındakiler kenarda okla gösterilir.
  // who(id): { name, color }. foe: işaretlenen karşı oyuncuya ne denir
  draw(ctx, now, { s, ox, oy, k = 1, box, life, who, foe = 'düşman' }) {
    this.list = this.list.filter((m) => now - m.at < life * 1000);
    if (!this.list.length) return;
    ctx.save();
    ctx.setTransform(k, 0, 0, k, 0, 0);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    for (const m of this.list) {
      const t = (now - m.at) / 1000, x = m.x * s + ox, y = m.y * s + oy, { name, color } = who(m.id);
      const px = max(box.left + 34, min(box.right - 34, x)), py = max(box.top + 70, min((box.floor?.(px) ?? box.bottom) - 34, y));
      ctx.globalAlpha = min(1, (life - t) / 0.6);
      if (abs(px - x) + abs(py - y) > 1) arrow(ctx, px, py, atan2(y - py, x - px), hypot(x - px, y - py) / s, m, color);
      else pin(ctx, x, y, t, m, color, m.foe ? `${name}: ${foe}` : name);
    }
    ctx.restore();
  }
}

const tint = (m, color) => (m.foe ? FOE : color);

function pin(ctx, x, y, t, m, color, text) {
  // Yerde yayılan halka
  ctx.strokeStyle = tint(m, color);
  const alpha = ctx.globalAlpha;
  for (const lag of t < 1.6 ? [0, 0.35] : []) {
    const u = (t - lag) / 0.9;
    if (u <= 0 || u >= 1) continue;
    ctx.globalAlpha = alpha * (1 - u);
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.ellipse(x, y, 10 + u * 46, (10 + u * 46) * 0.6, 0, 0, TAU); ctx.stroke();
  }
  ctx.globalAlpha = alpha;
  const drop = t < 0.16 ? (1 - t / 0.16) * 46 : t < 0.34 ? -sin(((t - 0.16) / 0.18) * Math.PI) * 6 : 0, top = y - 34 - drop;
  ctx.fillStyle = 'rgba(8,12,18,.4)';
  ctx.beginPath(); ctx.ellipse(x, y, 9, 5, 0, 0, TAU); ctx.fill();
  head(ctx, x, top, m, color);
  ctx.font = `800 15px ${FONT}`;
  ctx.lineWidth = 4; ctx.strokeStyle = INK; ctx.strokeText(text, x, top - 27);
  ctx.fillStyle = '#fff'; ctx.fillText(text, x, top - 27);
}

// İğnenin başı işareti koyanın topudur; düşman işaretinde ünlem
function head(ctx, x, y, m, color) {
  ctx.fillStyle = m.foe ? FOE : '#fff';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(x, y + 34); ctx.lineTo(x - 11, y + 12); ctx.arc(x, y, 16, Math.PI * 0.76, Math.PI * 0.24); ctx.closePath();
  ctx.stroke(); ctx.fill();
  if (m.foe) {
    ctx.fillStyle = INK; ctx.fillRect(x - 2.5, y - 9, 5, 11); ctx.beginPath(); ctx.arc(x, y + 7, 3, 0, TAU); ctx.fill();
    return;
  }
  ctx.fillStyle = color;
  ctx.beginPath(); ctx.arc(x, y, 11.5, 0, TAU); ctx.fill();
  for (const side of [-1, 1]) {
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(x + side * 4, y - 1, 3.6, 0, TAU); ctx.fill();
    ctx.fillStyle = INK; ctx.beginPath(); ctx.arc(x + side * 4, y + 0.4, 1.7, 0, TAU); ctx.fill();
  }
}

function arrow(ctx, x, y, a, far, m, color) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(a);
  ctx.fillStyle = tint(m, color); ctx.strokeStyle = INK; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(30, 0); ctx.lineTo(16, -11); ctx.lineTo(16, 11); ctx.closePath(); ctx.stroke(); ctx.fill();
  ctx.beginPath(); ctx.arc(0, 0, 14, 0, TAU); ctx.stroke(); ctx.fill();
  ctx.restore();
  ctx.font = `800 13px ${FONT}`;
  ctx.fillStyle = m.foe ? INK : '#fff';
  ctx.fillText(m.foe ? '!' : `${Math.round(far / 26)}m`, x, y + 0.5);
}
