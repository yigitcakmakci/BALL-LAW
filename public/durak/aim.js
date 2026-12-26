// 2D'nin tuşları: basılan yön gidilen yöndür. Yön tuşlarını dolmuşun gaz, fren ve direksiyonuna çevirir.
// Ters dönen ya da duvara dayanan dolmuş geri çıkarak basılan yöne döner. Fizik (bus.js) değişmez.
import { TICK, speedOf } from './bus.js';
const { sin, cos, min, max, abs, atan2, PI } = Math, wrap = (a) => atan2(sin(a), cos(a));

export class Aim {
  constructor() { this.back = 0; this.stuck = 0; this.hug = 0; }
  // keys: { left, right, up, down }. Dönüş: { gas, brake, steer: -1..1 }
  read(b, { left, right, up, down }, dt = TICK) {
    const flip = b.fx.flip > 0 ? -1 : 1, raw = (down ? 1 : 0) - (up ? 1 : 0), dy = raw * flip, v = speedOf(b), rel = wrap(b.a - (b.ra ?? b.a)), fast = min(1, max(0, v - 160) / 300);
    this.hug = b.scrape ? 0.3 : max(0, this.hug - dt);
    if (left && right) { this.back = 0; return { gas: true, brake: true, steer: raw }; } // yan yan kayma
    if (!left && !right && !dy) { this.back = this.stuck = 0; return { gas: false, brake: false, steer: 0 }; }
    // Burnu istenen açıya götüren direksiyon; geri giderken ve direksiyon tersken yönü çevrilir
    const out = (gas, brake, turn) => ({ gas, brake, steer: max(-1, min(1, turn * 2.4)) * (v < -5 ? -1 : 1) * flip });
    if (left) {
      if (abs(rel) > PI / 2) return out(v < 190, false, wrap((dy ? dy * (PI - 0.7) : PI) - rel)); // zaten sola bakıyor
      return out(false, true, (v > 8 ? dy * 0.62 : -dy * 0.7) - rel);
    }
    // Sağa: yol yönünden yana açı. Kaldırıma sürterken açı kapanır, dolmuş duvar boyunca kayar
    const turn = wrap(dy * (right ? 0.95 - 0.33 * fast : 1.25 - 0.6 * fast) * (this.hug > 0 ? 0.12 : 1) - rel);
    this.stuck = abs(v) < 45 && abs(rel) > 0.35 && !(this.back > 0) ? this.stuck + dt : 0; if (this.stuck > 0.3) { this.back = 0.5; this.stuck = 0; }
    this.back = abs(turn) > 1.5 ? 0.12 : max(0, this.back - dt);
    if (this.back > 0) return out(false, true, turn);
    return out(right || v < 240, false, right && !dy && fast > 0.8 && abs(rel) < 0.6 ? 0 : turn); // hızlıyken yola hizalamayı fizik yapar
  }
}
