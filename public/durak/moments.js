// Yarıştaki olayların görüntüsü: kıvılcım, savrulan eşya, binen inen yolcu. 2D ve 3D görüntü bunu paylaşır, her biri kendi eliyle çizer.
import { C } from './atlas.js';
import { hexed } from './models.js';
import { COLORS } from '../shared.js';
const { sin, cos, min, hypot, random, PI } = Math, TAU = PI * 2, any = (a, b) => a + random() * (b - a);
export const PAINTS = COLORS.map((c) => hexed(c.hex)), RAINBOW = ['#ff3d9a', '#ffd23c', '#2de2e6', '#7be36b', '#b06bff', '#ff6a3d'].map(hexed);

export class Moments {
  bits = []; hops = []; junk = []; marks = []; tags = []; feel = new Map(); kick = 0;
  // Yeni sefer: eski seferden iz kalmasın
  fresh() { this.cam = null; this.kick = 0; this.feel.clear(); this.bits.length = this.hops.length = this.junk.length = this.marks.length = 0; }
  // --- olaylar: yarışta olan bitenin görüntüsü ---
  puff(x, y, z, n, o) { for (let i = 0; i < n && this.bits.length < 420; i++) { const a = random() * TAU, v = any(0, o.v ?? 60); this.bits.push({ x, y, z, vx: cos(a) * v + (o.vx ?? 0), vy: sin(a) * v + (o.vy ?? 0), vz: any(o.lo ?? 0, o.up ?? 60), g: o.g ?? 0, t: 0, life: any(0.6, 1.1) * (o.life ?? 0.6), r: any(0.7, 1.2) * (o.r ?? 10), grow: o.grow ?? 0, col: o.col, cell: o.cell ?? C.glow, soft: !!o.soft }); } }
  hear(e, race, me) {
    const b = race.byId.get(e.id), near = b && this.cam && hypot(b.x - this.cam.fx, b.y - this.cam.fy) < 1500; if (b && !near && e.type !== 'over') return;
    const gold = [1, 0.72, 0.3, 1];
    if (e.type === 'wall') { this.puff(e.x, e.y, 14, min(16, 4 + e.v / 22), { v: 190, up: 200, g: -520, life: 0.45, r: 4.5, col: gold, vx: b.vx * 0.5, vy: b.vy * 0.5 }); if (e.id === me && e.v > 220) this.kick = min(1, e.v / 520); }
    if (e.type === 'bump' || e.type === 'crash') { if (e.v > 90) this.puff(e.x, e.y, 18, min(22, 4 + e.v / 22), { v: 240, up: 260, g: -560, life: 0.5, r: 5, col: gold }); if (e.v > 220) { this.puff(e.x, e.y, 20, 1, { v: 0, life: 0.18, r: 90, col: [1, 0.86, 0.6, 0.9], cell: C.star }); this.puff(e.x, e.y, 14, 5, { v: 70, up: 50, life: 0.9, r: 24, grow: 40, col: [0.7, 0.68, 0.8, 0.4], cell: C.puff, soft: true }); } if (e.v > 200 && (e.id === me || e.other === me)) this.kick = min(1, e.v / 520); }
    if (e.type === 'smash') { const q = race.props[e.prop]; this.junk.push({ q, x: q.x, y: q.y, z: 4, a: q.a, vx: e.vx * 0.85 + any(-60, 60), vy: e.vy * 0.85 + any(-60, 60), vz: any(150, 300), p: 0, w: any(-9, 9), wp: any(-10, 10), t: 0 }); this.puff(e.x, e.y, 14, 6, { v: 120, up: 160, g: -420, life: 0.5, r: 4, col: q.kind === 'karpuz' ? [1, 0.25, 0.3, 1] : [0.9, 0.7, 0.45, 0.8] }); }
    if (e.type === 'board') { const f = this.folkAt(race.stops[e.stop], e.n); this.hops.push({ skin: e.skin, x: f.x, y: f.y, z: 13, to: b, t: 0, life: 0.34 }); }
    if (e.type === 'drop') { const s = race.stops[e.stop], p = this.road.at(s.s + any(-50, 50), s.half + any(16, 34)); this.hops.push({ skin: e.skin, x: b.X ?? b.x, y: b.Y ?? b.y, z: 30, tx: p.x, ty: p.y, t: 0, life: 0.42, stay: 1.4 }); this.puff(b.x, b.y, 56, 3, { v: 40, lo: 120, up: 190, g: -260, life: 0.9, r: 12, col: [1, 1, 1, 1], cell: C.coin, soft: true }); }
    if (e.type === 'grab') { const from = race.byId.get(e.from); this.hops.push({ skin: e.skin, x: from.x, y: from.y, z: 34, to: b, t: 0, life: 0.5 }); }
    if (e.type === 'flee') this.hops.push({ skin: e.skin, x: b.x, y: b.y, z: 34, tx: b.x + any(-160, 160), ty: b.y + any(-160, 160), t: 0, life: 0.6, stay: 1.2 });
    if (e.type === 'train') { this.kick = e.id === me ? 1 : this.kick; this.puff(e.x, e.y, 26, 26, { v: 380, up: 360, g: -600, life: 0.7, r: 7, col: gold }); }
    if (e.type === 'gate') this.puff(e.x, e.y, 24, 12, { v: 200, up: 220, g: -520, life: 0.5, r: 5, col: [1, 0.4, 0.3, 1] });
    if (e.type === 'law' || e.type === 'swap') this.puff(b.x, b.y, 30, 1, { v: 0, life: 0.45, r: 60, grow: 260, col: [...PAINTS[b.color], 0.9], cell: C.ring });
    if (e.type === 'finish') for (let k = 0; k < 40; k++) this.puff(b.x + any(-90, 90), b.y + any(-90, 90), any(30, 120), 1, { v: 160, lo: 120, up: 380, g: -260, life: 1.5, r: 6, col: [...RAINBOW[k % 6], 1], cell: C.spark });
  }
  folkAt(stop, k) { const p = this.road.at(stop.s - 46 + k * 25, stop.half + 13 + (k % 2) * 13); return p; }
}
