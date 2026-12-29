// Yarışın tuşları. Oyuncu iki düzenden birini seçer: araba (W gaz, A ve D direksiyon) ya da yön (basılan yön, ekranda gidilen yön).
// Yön düzeni basılan yönü gaza, frene ve direksiyona çevirir; fizik (bus.js) ikisinde de aynıdır.
import { TICK, speedOf } from './bus.js';
const { sin, cos, min, max, abs, atan2, PI } = Math, wrap = (a) => atan2(sin(a), cos(a));

export const wheel = (k) => ({ gas: !!k.up, brake: !!k.down, steer: (k.right ? 1 : 0) - (k.left ? 1 : 0) });
// Yol yukarı akarken ileri W'dir; yolun sağa aktığı düzene çevirir
export const turned = (k) => ({ right: k.up, left: k.down, up: k.left, down: k.right });

export class Aim {
  constructor() { this.back = this.stuck = this.hug = 0; }
  // k: { left, right, up, down }, yol sağa akarken. Dönüş: { gas, brake, steer: -1..1 }
  read(b, { left, right, up, down }, dt = TICK) {
    const flip = b.fx.flip > 0 ? -1 : 1, raw = (down ? 1 : 0) - (up ? 1 : 0), dy = raw * flip, v = speedOf(b), rel = wrap(b.a - (b.ra ?? b.a)), fast = min(1, max(0, v - 160) / 300);
    this.hug = b.scrape ? 0.3 : max(0, this.hug - dt);
    if (left && right) { this.back = 0; return { gas: true, brake: true, steer: raw }; } // yan yan kayma
    if (!left && !right && !dy) { this.back = this.stuck = 0; return { gas: false, brake: false, steer: 0 }; }
    // Burnu istenen açıya götüren direksiyon; geri giderken ve direksiyon tersken çevrilir
    const out = (gas, brake, turn) => ({ gas, brake, steer: max(-1, min(1, turn * 2.4)) * (v < -5 && !gas ? -1 : 1) * flip });
    if (left) {
      if (abs(rel) > PI / 2) return out(v < 190, false, wrap((dy ? dy * (PI - 0.7) : PI) - rel)); // zaten geriye bakıyor
      return out(false, true, (v > 8 ? dy * 0.62 : -dy * 0.7) - rel);
    }
    // İleri: yol yönünden yana açı. Kaldırıma sürterken açı kapanır, dolmuş duvar boyunca kayar
    const turn = wrap(dy * (right ? 0.95 - 0.33 * fast : 1.25 - 0.6 * fast) * (this.hug > 0 ? 0.12 : 1) - rel);
    this.stuck = abs(v) < 45 && abs(rel) > 0.35 && !(this.back > 0) ? this.stuck + dt : 0; if (this.stuck > 0.5) { this.back = 0.5; this.stuck = 0; } // burnu duvarda kaldı: geri çıkar
    this.back = max(0, this.back - dt);
    if (this.back > 0) return out(false, true, turn);
    return out(right || v < 240, false, right && !dy && fast > 0.8 && abs(rel) < 0.6 ? 0 : turn); // hızlıyken yola hizalamayı fizik yapar
  }
}

// Bakışın hiç dönmediği semtte (Çevirme) yön tuşları: basılan yön ekrandaki yöndür. Arkaya basınca boş yandan dolanır, sığmazsa bir geri bir ileri yapar
export class Compass {
  constructor() { this.back = this.stuck = this.side = 0; }
  read(b, { left, right, up, down }, dt = TICK) {
    const dx = (right ? 1 : 0) - (left ? 1 : 0), dy = (down ? 1 : 0) - (up ? 1 : 0); if (!dx && !dy) { this.back = this.stuck = this.side = 0; return { gas: false, brake: false, steer: 0 }; }
    const flip = b.fx.flip > 0 ? -1 : 1, v = speedOf(b), off = wrap(atan2(dy, dx) - b.a); if (abs(off) < 1.4) this.side = 0; else if (!this.side) this.side = abs(off) > 2.6 ? ((b.off ?? 0) > 0 ? -1 : 1) : off > 0 ? 1 : -1;
    const turn = this.side ? this.side * abs(off) : off, out = (gas, brake) => ({ gas, brake, steer: max(-1, min(1, turn * 2.4)) * (v < -5 && !gas ? -1 : 1) * flip });
    this.stuck = abs(v) < 50 && abs(off) > 0.35 && !(this.back > 0) ? this.stuck + dt : 0; if (this.stuck > 0.4) { this.back = 0.55; this.stuck = 0; } this.back = max(0, this.back - dt); if (this.back > 0) return out(false, true);
    if (abs(off) > 1.1 && v > (abs(off) > 2 ? 210 : 330)) return out(false, true); // keskin dönüşten önce yavaşlar
    return abs(off) < 0.12 && v > 300 ? { gas: true, brake: false, steer: 0 } : out(true, false);
  }
}
