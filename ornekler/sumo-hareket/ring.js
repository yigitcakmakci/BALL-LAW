// SUMO için üç hareket denemesi. Oyunun kendi arenası (server/arena.js) değişmeden çalışır, hareketler onun üstüne eklenir.
// Hepsi Boşluk'la yapılır. Aşırma: yapışan rakipten uzağa basıp atılan, onu üstünden arkasına atar. Karşılama: atılan rakibe son anda
// atılan yerinde kalır, öbürü uçar. Çalım: atılan rakipten yana atılıp sıyrılan, onu tökezletir.
import { Arena, TICK } from '../../server/arena.js';
import { arenaRadius } from '../../public/shared.js';
const { hypot, min, max, abs, sin, cos } = Math, clamp = (v, a, b) => max(a, min(b, v));

const BODY = 27, HIT = 140, DASH = 0.42, WAIT = 1.1, KNOCK = 650; // server/arena.js'teki sayılar; orada değişmez, burada da
// Yeni hareketlerin bütün sayıları. Süreler saniye, uzaklıklar birim (arenanın yarıçapı 500'den başlar)
export const MOVE = {
  asir: { touch: 12, late: 0.18, away: 0.35, fly: 0.36, past: 34, speed: 400, back: 190 }, // yapışık sayılan aralık, temastan sonra geçen süre, uzağa basma payı; uçuş, arkaya düştüğü yer ve hızı, atanın içeri kayması
  karsi: { fresh: 0.15, gap: 0.08, face: 0.5, blow: 1.15, keep: 0.12, slide: 0.3 }, // karşılayanın atılışı en çok bu kadar yeni, rakibinkinden en az bu kadar sonra
  calim: { from: 230, near: 16, side: 0.8, early: 0.16, time: 0.45, trip: 0.45, push: 110 }, // rakip bu kadar yakınken, çarpacak çizgideyken, yana; en çok bu kadar erken; tökezleme süresi ve öne savrulma
};
export const KINDS = { asir: 'Aşırma', karsi: 'Karşılama', calim: 'Çalım' };
const size = (b) => BODY * b.size, mass = (b) => b.size * b.size, unit = (x, y) => { const l = hypot(x, y) || 1; return { x: x / l, y: y / l }; };

export class Ring extends Arena {
  // moves: açık hareketler. skill: botların bunları deneme payı. fixed: daralmayan çalışma alanının yarıçapı. coach: çalışmada karşıdaki botun işi
  constructor({ moves = {}, skill = 0.45, fixed = null, coach = null, ...rest }) {
    super(rest); Object.assign(this, { moves, skill, coach, done: { asir: [], karsi: [], calim: [] } });
    if (fixed) Object.defineProperty(this, 'radius', { get: () => fixed, set() {} });
    for (const p of this.players) Object.assign(p, { air: null, trip: 0, dodge: null, plan: null, near: new Map() });
  }

  bodies() { return super.bodies().filter((b) => !b.air); }
  margin(b) { return b.air ? 99 : super.margin(b); } // havadaki düşmez
  step() { for (const p of this.alive()) if (p.air) this.fly(p); super.step(); if (this.moves.calim) this.slips(); }

  move(b) {
    const { moves } = this; if (b.trip > 0) b.trip -= TICK;
    if (b.bot && !this.over) this.act(b);
    if (moves.asir && b.dashBuffer > 0 && b.dashCd <= 0 && b.slide <= 0) { const o = this.held(b); if (o) this.toss(b, o); }
    const was = b.dashT; super.move(b);
    if (b.dashT > was) this.launched(b);
  }
  way(b) { const s = b.reverse > 0 ? -1 : 1; return b.ix || b.iy ? unit(b.ix * s, b.iy * s) : { x: b.fx, y: b.fy }; }

  // --- aşırma ---

  // Uzağa bastığı yönün tersinde ona yapışık duran
  held(b, w = this.way(b)) {
    let best = null, most = MOVE.asir.away;
    for (const [o, at] of b.near) { if (this.t - at > MOVE.asir.late || !o.alive || o.air) continue; const d = unit(o.x - b.x, o.y - b.y), k = -(d.x * w.x + d.y * w.y); if (k > most) { most = k; best = o; } }
    return best;
  }
  toss(b, o) {
    const { fly, past, speed, back } = MOVE.asir, w = this.way(b), k = clamp(Math.sqrt(mass(b) / mass(o)), 0.5, 1.4), far = size(b) + size(o) + past * k;
    b.dashBuffer = 0; b.dashCd = WAIT; b.fx = w.x; b.fy = w.y;
    o.air = { t: 0, x0: o.x, y0: o.y, x1: b.x + w.x * far, y1: b.y + w.y * far, vx: w.x * speed * k, vy: w.y * speed * k, for: fly }; o.dashT = o.dashBuffer = 0; o.dodge = null;
    b.vx = -w.x * back; b.vy = -w.y * back;
    this.markHit(o, b); this.fire('dash', b); this.fire('hit', b); this.fire('struck', o); this.did('asir', b, o);
  }
  fly(o) {
    const { air } = o; air.t += TICK; const k = min(1, air.t / air.for); o.x = air.x0 + (air.x1 - air.x0) * k; o.y = air.y0 + (air.y1 - air.y0) * k; if (k < 1) return;
    o.air = null; o.vx = air.vx; o.vy = air.vy; o.slide = 0.2; this.events.push(['kon', o.id, Math.round(o.x), Math.round(o.y)]);
  }

  // --- karşılama ---

  collide() {
    const list = this.alive().filter((b) => !b.air);
    for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
      const a = list[i], b = list[j], d = hypot(b.x - a.x, b.y - a.y), gap = d - size(a) - size(b); if (gap > MOVE.asir.touch) continue;
      a.near.set(b, this.t); b.near.set(a, this.t); if (gap >= 0) continue;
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
    // Kenara itiliyorsa iteni aşırır
    if (!this.moves.asir || this.coach || b.dashCd > 0 || b.slide > 0 || this.margin(b) > 115 || this.rng() > this.skill * 0.06) return;
    for (const [o, at] of b.near) { if (t - at > 0.04 || !o.alive || o.air) continue; const w = unit(b.x - o.x, b.y - o.y); if (w.x * b.x + w.y * b.y > 0) { Object.assign(b, { ix: w.x, iy: w.y, dashBuffer: 0.05, thinkAt: t + 0.12 }); return; } }
  }
  think(b) { if (this.coach) this.coach(this, b); else super.think(b); }
}
export { TICK, arenaRadius, size };
