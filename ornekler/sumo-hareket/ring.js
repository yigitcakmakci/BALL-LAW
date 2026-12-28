// SUMO için üç hareket denemesi. Aşırma seçildi, artık oyunun kendi arenasında (server/arena.js); öbür ikisi burada onun üstüne eklenir.
// Hepsi Boşluk'la yapılır. Aşırma: yapışan rakipten uzağa basıp atılan, onu üstünden arkasına atar. Karşılama: atılan rakibe son anda
// atılan yerinde kalır, öbürü uçar. Çalım: atılan rakipten yana atılıp sıyrılan, onu tökezletir.
import { Arena, TICK } from '../../server/arena.js';
import { arenaRadius } from '../../public/shared.js';
const { hypot, min, max, abs, sin, cos } = Math, clamp = (v, a, b) => max(a, min(b, v));

const BODY = 27, HIT = 140, DASH = 0.42, KNOCK = 650; // server/arena.js'teki sayılar; orada değişmez, burada da
// Yeni hareketlerin bütün sayıları. Süreler saniye, uzaklıklar birim (arenanın yarıçapı 500'den başlar)
export const MOVE = {
  karsi: { fresh: 0.15, gap: 0.08, face: 0.5, blow: 1.15, keep: 0.12, slide: 0.3 }, // karşılayanın atılışı en çok bu kadar yeni, rakibinkinden en az bu kadar sonra
  calim: { from: 230, near: 16, side: 0.8, early: 0.16, time: 0.45, trip: 0.45, push: 110 }, // rakip bu kadar yakınken, çarpacak çizgideyken, yana; en çok bu kadar erken; tökezleme süresi ve öne savrulma
};
export const KINDS = { asir: 'Aşırma', karsi: 'Karşılama', calim: 'Çalım' };
const size = (b) => BODY * b.size, mass = (b) => b.size * b.size, unit = (x, y) => { const l = hypot(x, y) || 1; return { x: x / l, y: y / l }; };

export class Ring extends Arena {
  // moves: açık hareketler. skill: botların bunları deneme payı. fixed: daralmayan çalışma alanının yarıçapı. coach: çalışmada karşıdaki botun işi
  constructor({ moves = {}, skill = 0.45, fixed = null, coach = null, ...rest }) {
    super({ ...rest, tossing: !!moves.asir }); Object.assign(this, { moves, skill, coach, done: { asir: [], karsi: [], calim: [] } });
    if (fixed) Object.defineProperty(this, 'radius', { get: () => fixed, set() {} });
    for (const p of this.players) Object.assign(p, { trip: 0, dodge: null, plan: null });
  }

  step() { this.tossing = !!this.moves.asir; super.step(); if (this.moves.calim) this.slips(); }

  move(b) {
    if (b.trip > 0) b.trip -= TICK;
    if (b.bot && !this.over) this.act(b);
    const was = b.dashT; super.move(b);
    if (b.dashT > was) this.launched(b);
  }
  resist(b) { if (!this.coach) super.resist(b); }
  toss(b, o) { super.toss(b, o); o.dodge = null; this.did('asir', b, o); }

  // --- karşılama ---

  collide() {
    const list = this.alive().filter((b) => !b.air);
    for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
      const a = list[i], b = list[j], d = hypot(b.x - a.x, b.y - a.y), gap = d - size(a) - size(b); if (gap >= 0) continue;
      if (a.dodge?.of === b) a.dodge = null; if (b.dodge?.of === a) b.dodge = null; // sıyrılamadı
      if (this.moves.karsi && a.dashT > 0 && b.dashT > 0) this.meet(...(a.dashT > b.dashT ? [a, b] : [b, a]), -gap);
    }
    super.collide();
  }
  // h: sonradan atılan, o: önce atılan
  meet(h, o, over) {
    const { fresh, gap, face, blow, keep, slide } = MOVE.karsi, n = unit(o.x - h.x, o.y - h.y), close = h.vx * n.x + h.vy * n.y - o.vx * n.x - o.vy * n.y;
    if (close < HIT || DASH - h.dashT > fresh || h.dashT - o.dashT < gap || h.fx * n.x + h.fy * n.y < face) return;
    const v = KNOCK * blow * clamp(Math.sqrt(mass(h) / mass(o)), 0.45, 1.5); o.x += n.x * over; o.y += n.y * over; o.vx = n.x * v; o.vy = n.y * v; o.slide = slide; o.dashT = h.dashT = 0; h.vx *= keep; h.vy *= keep;
    const x = Math.round(h.x + n.x * size(h)), y = Math.round(h.y + n.y * size(h));
    this.markHit(o, h); this.events.push(['h', x, y, 1500, h.id, o.id]); this.fire('hit', h); this.fire('struck', o); this.did('karsi', h, o, x, y);
  }

  // --- çalım ---

  // a'nın çizgisine göre p: ne kadar önünde, ne kadar yanında
  line(a, p) { const v = hypot(a.vx, a.vy), u = unit(a.vx, a.vy), x = p.x - a.x, y = p.y - a.y; return { v, u, along: x * u.x + y * u.y, side: u.x * y - u.y * x }; }
  launched(b) {
    b.from = { x: b.x, y: b.y };
    if (this.moves.calim) for (const o of this.alive()) if (o !== b && !o.air && o.dashT > 0) { this.dodge(o, b); if (o.dashT > DASH - MOVE.calim.early) this.dodge(b, o); } // rakibin atılacağını sezip az önce kaçan da sayılır
    if (!this.over) for (const o of this.alive()) if (o !== b && o.bot && !o.air) this.expect(o, b);
  }
  dodge(a, p) {
    const { from, near, side, time } = MOVE.calim, q = this.line(a, p.from); // kaçmasa çarpılacağı yerdeydi
    if (q.v > 300 && q.along > 0 && q.along < from && abs(q.side) < size(a) + size(p) + near && abs(p.fx * q.u.x + p.fy * q.u.y) < side) p.dodge = { of: a, u: q.u, until: this.t + time, ...p.from };
  }
  slips() {
    for (const p of this.alive()) {
      const { dodge } = p; if (!dodge) continue; const { of: a, u } = dodge; if (!a.alive || a.air || this.t > dodge.until) { p.dodge = null; continue; }
      if ((p.x - a.x) * u.x + (p.y - a.y) * u.y > 0) continue; // daha geçmedi
      p.dodge = null; a.trip = a.slide = MOVE.calim.trip; a.dashT = 0; a.vx += u.x * MOVE.calim.push; a.vy += u.y * MOVE.calim.push; this.markHit(a, p); this.did('calim', p, a, Math.round(dodge.x), Math.round(dodge.y));
    }
  }

  did(kind, by, to, x = Math.round(by.x), y = Math.round(by.y)) { this.done[kind].push({ by: by.id, to: to.id, t: this.t }); this.events.push(['hareket', kind, by.id, to.id, x, y]); }

  // --- botlar ---

  // Üstüne atılan birini gören bot, payı kadar cevap verir; insan gibi geç kalabilir
  expect(o, a) {
    const { moves, skill, rng } = this, q = this.line(a, o); if (this.coach || q.along < 60 || q.along > 340 || abs(q.side) > size(a) + size(o) || o.dashCd > 0.1) return;
    const hit = (q.along - size(a) - size(o)) / max(q.v, 300), ways = ['karsi', 'calim'].filter((k) => moves[k]); if (!ways.length || rng() > skill) return;
    const kind = ways[Math.floor(rng() * ways.length)], at = hit - (kind === 'karsi' ? 0.11 : 0.17) + (rng() - 0.5) * 0.12; if (at < 0.1) return; o.plan = { kind, a, at: this.t + at, turn: q.side || rng() - 0.5 };
  }
  act(b) {
    const { plan, t } = this.moves && b.plan ? { plan: b.plan, t: this.t } : { t: this.t };
    if (plan && t >= plan.at) {
      b.plan = null; if (!plan.a.alive || plan.a.air) return; const q = this.line(plan.a, b), s = q.side >= 0 ? 1 : -1;
      const w = plan.kind === 'karsi' ? unit(plan.a.x - b.x, plan.a.y - b.y) : { x: -q.u.y * s, y: q.u.x * s }; Object.assign(b, { ix: w.x, iy: w.y, dashBuffer: 0.05, thinkAt: t + 0.12 }); return;
    }
  }
  think(b) { if (this.coach) this.coach(this, b); else super.think(b); }
}
export { TICK, arenaRadius, size };
