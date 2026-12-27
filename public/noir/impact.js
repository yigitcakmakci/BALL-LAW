// PvP'nin vuruş hissi: namlu alevi, geri tepme, boş kovan, duvarda kıvılcım, vurulanın sarsılması, isabet işareti ve kısa ekran titremesi.
// Yalnızca görüntüdür; hasarı, isabeti ve merminin yolunu değiştirmez. Titreme yalnızca bir şey olduğunda gelir ve üçte bir saniyede biter.
import { ray } from '../maps.js';
import { glow } from '../night.js';
import { GUNS } from '../pvp.js';

const { sin, cos, min, max, hypot, random, atan2, PI } = Math, TAU = PI * 2, any = (a, b) => a + random() * (b - a);
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const CROWD = 240; // havada en çok bu kadar parça
const FLAME = 0.065, BACK = 0.13, WHITE = 0.08, JOLT = 0.13; // alevin, geri tepmenin, beyaz parlamanın ve sarsılmanın süresi (sn)
// Alevin biçimi: [açı, uzunluk]; öbür yarısı aynasıdır
const TONGUES = [[0, 1], [0.2, 0.42], [0.5, 0.66], [0.8, 0.26], [1.4, 0.42], [1.9, 0.14]];

// kick: ekranın geri tepmesi (piksel), back: silahın gövdeye kayması, fire: alevin boyu ve eni, shell: kovanın boyu ve kaç sn sonra atıldığı
export const FEEL = {
  pistol: { kick: 2.4, back: 7, fire: [36, 15], light: 260, shell: [1, 0], smoke: 0, shake: 0 },
  smg: { kick: 1.4, back: 5, fire: [31, 13], light: 240, shell: [0.9, 0], smoke: 0, shake: 0 },
  shotgun: { kick: 9, back: 14, fire: [58, 40], light: 400, shell: [1.7, 0.34], smoke: 5, shake: 0.36 },
  rifle: { kick: 2.6, back: 7, fire: [50, 16], light: 300, shell: [1.2, 0], smoke: 0, shake: 0 },
  sniper: { kick: 12, back: 17, fire: [84, 26], light: 460, shell: [1.6, 0.5], smoke: 5, shake: 0.45 },
};

export class Impact {
  guns = new Map(); // ateş edenler: kimlik -> { t, gun, big }
  hurt = new Map(); // vurulanlar: kimlik -> { t, a }
  bits = []; // havadaki parçalar
  paths = new Map(); // başkalarının mermileri: kimlik -> { x, y, a }
  mark = null; // nişangâhtaki isabet işareti: { t, kill }
  sum = null; // aynı anda giren saçmaların tek sayısı
  edge = null; // ekranın kızaran kenarı: { a, t, k }
  still = 0; // titremenin gücü, 0..1
  punch = 0; // eleme anındaki yaklaşma, 0..1
  clock = 0; sway = { x: 0, y: 0 };

  add(q) { if (this.bits.length < CROWD) this.bits.push({ t: 0, ...q }); }
  shake(n) { if (!calm.matches) this.still = min(1, max(this.still, n) + n * 0.2); }

  // --- olaylar ---

  fire(who, gun, x, y, a, r = 26) {
    const f = FEEL[gun]; if (!f) return; this.guns.set(who, { t: 0, gun, big: any(0.82, 1.15), lean: any(-0.12, 0.12) });
    const c = cos(a), s = sin(a), [size, late] = f.shell, out = a + PI / 2 + any(-0.35, 0.35), v = any(230, 430);
    this.add({ is: 'shell', t: -late, life: 0.42, x: x + c * r * 0.8, y: y + s * r * 0.8, vx: cos(out) * v - c * 60, vy: sin(out) * v - s * 60, turn: any(0, TAU), spin: any(-22, 22), size, color: gun === 'shotgun' ? '#c8453c' : '#e0b04a' });
    const tip = r + GUNS[gun].length; for (let i = 0; i < f.smoke; i++) { const v = any(60, 420); this.add({ is: 'puff', life: any(0.4, 0.8), x: x + c * tip, y: y + s * tip, vx: c * v + any(-60, 60), vy: s * v + any(-60, 60), r: any(12, 20), grow: any(40, 70), a: 0.34 }); }
  }

  // Duvara giren mermi: geri sıçrayan kıvılcım ve sıva tozu
  wall(x, y, a, k = 1) {
    for (let i = 0; i < 5 * k; i++) { const b = a + PI + any(-1.15, 1.15), v = any(160, 560); this.add({ is: 'spark', life: any(0.08, 0.22), x, y, vx: cos(b) * v, vy: sin(b) * v }); }
    this.add({ is: 'puff', life: any(0.25, 0.45), x, y, vx: -cos(a) * 70, vy: -sin(a) * 70, r: 14, grow: 44, a: 0.5 });
  }

  // Vurulan: gövdenin ardından, merminin gittiği yöne saçılan mürekkep; birazı girdiği yerden geri sıçrar. ink: yerde kalan leke
  spray(x, y, a, color, damage, ink) {
    const n = min(12, 4 + damage / 8); for (let i = 0; i < n; i++) { const back = i % 4 === 3, b = a + (back ? PI + any(-0.9, 0.9) : any(-0.55, 0.55) * any(0.3, 1)), v = back ? any(120, 280) : any(200, 480 + damage * 5); this.add({ is: 'drop', life: any(0.18, 0.4), x: x + (back ? 0 : cos(a) * 46), y: y + (back ? 0 : sin(a) * 46), vx: cos(b) * v, vy: sin(b) * v, r: back ? any(2, 3.5) : any(2.5, 6.5), color }); }
    ink.fillStyle = color; ink.globalAlpha = 0.34;
    for (let i = 0; i < n; i++) { const b = a + any(-0.4, 0.4), d = 18 + random() ** 1.5 * (60 + damage * 1.4), r = any(1.5, 6) * (1 - d / 320); ink.beginPath(); ink.ellipse(x + cos(b) * d, y + sin(b) * d, max(1, r * 1.7), max(0.8, r), b, 0, TAU); ink.fill(); }
    ink.globalAlpha = 1;
  }
  strike(id, a) { this.hurt.set(id, { t: 0, a }); }
  // Benim isabetim
  confirm(kill = false) { if (kill || !this.mark?.kill || this.mark.t > 0.2) this.mark = { t: 0, kill }; if (kill) this.punch = calm.matches ? 0 : 1; }

  // --- her kare ---

  step(dt, ink) {
    this.clock += dt; this.still = max(0, this.still - dt * 3.3); this.punch = max(0, this.punch - dt * 5.5);
    const k = this.still ** 2 * 14, t = this.clock; this.sway = { x: k * (sin(t * 67) + sin(t * 113 + 1)) * 0.6, y: k * (sin(t * 79 + 2) + sin(t * 127)) * 0.6 };
    for (const [map, life] of [[this.guns, BACK], [this.hurt, JOLT]]) for (const [id, q] of map) if ((q.t += dt) > life) map.delete(id);
    if (this.mark && (this.mark.t += dt) > (this.mark.kill ? 0.5 : 0.24)) this.mark = null;
    if (this.edge && (this.edge.t += dt) > 0.38) this.edge = null;
    this.bits = this.bits.filter((q) => {
      if ((q.t += dt) < 0) return true; q.x += q.vx * dt; q.y += q.vy * dt;
      if (q.is === 'shell') { const f = Math.exp(-5 * dt); q.vx *= f; q.vy *= f; q.turn += q.spin * dt; } else if (q.is !== 'spark') { const f = Math.exp(-6 * dt); q.vx *= f; q.vy *= f; }
      if (q.t < q.life) return true;
      if (q.is === 'shell') { ink.save(); this.shell(ink, q); ink.restore(); } // yerde kalır
      return false;
    });
  }

  // Başkasının mermisi son görüldüğü yerin hemen önünde duvar varsa ona girmiştir; arada gövde varsa ona
  follow(bullets, map, bodies) {
    const seen = new Set(), ends = [];
    for (const q of bullets) if (q.id !== undefined) { seen.add(q.id); this.paths.set(q.id, q); }
    for (const [id, q] of this.paths) {
      if (seen.has(id)) continue; this.paths.delete(id); const dx = cos(q.a), dy = sin(q.a), d = ray(map, q.x, q.y, dx, dy, 170); if (!ray.side) continue;
      if (!bodies.some((b) => { const u = max(0, min(d, (b.x - q.x) * dx + (b.y - q.y) * dy)); return hypot(q.x + dx * u - b.x, q.y + dy * u - b.y) < b.r + 12; })) ends.push({ x: q.x + dx * d, y: q.y + dy * d, a: q.a });
    }
    return ends;
  }

  jolt(id) { const q = this.hurt.get(id); if (!q) return null; const k = (1 - q.t / JOLT) ** 2 * 9; return { x: cos(q.a) * k, y: sin(q.a) * k, white: max(0, 1 - q.t / WHITE) }; }
  back(id) { const q = this.guns.get(id); return q ? (1 - q.t / BACK) ** 2 * FEEL[q.gun].back : 0; }

  // --- çizim ---

  shell(c, { x, y, turn, size, color }) { c.translate(x, y); c.rotate(turn); c.fillStyle = '#14100a'; c.fillRect(-5 * size, -2.6 * size, 10 * size, 5.2 * size); c.fillStyle = color; c.fillRect(-4 * size, -1.7 * size, 8 * size, 3.4 * size); }
  floor(c) { for (const q of this.bits) if (q.is === 'shell' && q.t > 0) { c.save(); this.shell(c, q); c.restore(); } }

  // Silahın ucunda, topun kendi yönünde çizilir. at: namlunun ucu
  flame(c, id, at) {
    const q = this.guns.get(id); if (!q || q.t > FLAME) return; const [long, wide] = FEEL[q.gun].fire, k = (1 - (q.t / FLAME) * 0.55) * q.big;
    c.save(); c.translate(at, 0); c.rotate(q.lean); c.globalCompositeOperation = 'lighter';
    for (const [size, color] of [[1, 'rgba(255,138,40,.9)'], [0.62, 'rgba(255,226,150,.95)'], [0.34, '#ffffff']]) { c.fillStyle = color; c.beginPath(); for (const m of [1, -1]) for (const [a, l] of m > 0 ? TONGUES : [...TONGUES].reverse()) c.lineTo(cos(a) * l * long * k * size, m * sin(a) * l * wide * 1.6 * k * size); c.fill(); }
    c.restore();
  }

  air(c) {
    c.lineCap = 'round'; c.strokeStyle = '#ffdf9a'; c.lineWidth = 3; c.beginPath(); for (const q of this.bits) if (q.is === 'spark') { c.moveTo(q.x, q.y); c.lineTo(q.x - q.vx * 0.028, q.y - q.vy * 0.028); } c.stroke(); c.lineCap = 'butt';
    for (const q of this.bits) {
      const u = q.t / q.life;
      if (q.is === 'puff') glow(c, q.x, q.y, q.r + q.grow * u, '178,188,197', q.a * (1 - u));
      else if (q.is === 'drop') { c.globalAlpha = 1 - u * u; c.fillStyle = q.color; c.beginPath(); c.ellipse(q.x, q.y, q.r * (1 + hypot(q.vx, q.vy) / 420), q.r, atan2(q.vy, q.vx), 0, TAU); c.fill(); }
    }
    c.globalAlpha = 1;
  }

  // Nişangâhın çevresindeki çarpı: isabet beyaz, eleme kırmızı
  cross(c, x, y) {
    const { mark } = this; if (!mark) return; const u = mark.t / (mark.kill ? 0.5 : 0.24), from = (mark.kill ? 11 : 8) + (1 - min(1, mark.t / 0.07)) * 7, long = mark.kill ? 15 : 9;
    c.globalAlpha = 1 - u ** 3; c.lineCap = 'round';
    for (const [color, w] of [['#0a0e14', mark.kill ? 9 : 7], [mark.kill ? '#ff5a4d' : '#ffffff', mark.kill ? 5 : 3.5]]) { c.strokeStyle = color; c.lineWidth = w; c.beginPath(); for (const [i, j] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) { c.moveTo(x + i * from, y + j * from); c.lineTo(x + i * (from + long), y + j * (from + long)); } c.stroke(); }
    c.globalAlpha = 1; c.lineCap = 'butt';
  }

  // Merminin geldiği yandaki kenar kızarır
  blush(c, w, h) {
    const q = this.edge; if (!q) return; const dx = -cos(q.a), dy = -sin(q.a), far = Math.abs(dx) * w * 0.5 + Math.abs(dy) * h * 0.5, g = c.createLinearGradient(w / 2 + dx * far, h / 2 + dy * far, w / 2 + dx * far * 0.52, h / 2 + dy * far * 0.52);
    g.addColorStop(0, `rgba(224,32,32,${(q.k * (1 - q.t / 0.38)).toFixed(3)})`); g.addColorStop(1, 'rgba(224,32,32,0)'); c.fillStyle = g; c.fillRect(0, 0, w, h);
  }
}
