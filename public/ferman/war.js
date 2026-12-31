// FERMAN'ın savaş kuralları. Ekrandan habersizdir ve aynı başlangıçla hep aynı savaşı oynatır.
import { ADA, H, SEAL, TENTS, W, around, blocked, clear, inWater, inWood, onHill } from './land.js';
const { hypot, atan2, cos, sin, min, max, abs, floor, sqrt, PI } = Math;

export const TICK = 1 / 30;
export const LIMIT = 90; // savaş en çok bu kadar sürer (sn)
export const HOLD_WIN = 35; // mührü toplam bu kadar tutan hemen kazanır (sn)
export const ORDERS = 3; // savaşta gönderilebilecek ulak
export const BUDGET = 1000;
export const BUILD_TIME = 4;
export const RAISE = 40; // paralı askeri almak için son verilen paranın bu kadar üstü gerekir
export const LOYAL = 8; // yeni parasını alan paralı asker bu kadar saniye satılmaz
export const WAVER = 3; // cesareti kırılan bölük kaçmadan önce bu kadar saniye sarsılır
const RELIEF = 1.5; // sarsılırken bu kadar saniye kimse vurmazsa kendiliğinden toparlanır
const EDGE = 56, EDGE_FEW = 30, STEADY = 66, FLOOR = 59; // cesaretin kırıldığı yer (az kişilik bölükte daha düşük) ve toparlananın cesareti
const SOFT = 0.6; // bütün vuruşların çarpanı: çatışma, ulağın yetişebileceği kadar sürsün

// n: asker sayısı, hit/every: vuruş gücü ve arası, reach: vuruş uzaklığı, cols: ön sıradaki asker, foe: kime kaç kat vurur, arrow: oktan kaç kat etkilenir
export const TROOPS = {
  spear: { name: 'Mızraklı', price: 90, n: 10, hp: 10, speed: 46, hit: 1.9, every: 0.9, reach: 25, cols: 5, r: 9, arrow: 1.35, foe: { horse: 3.4, elephant: 1.7 }, good: 'Ucuz. Atlıyı durdurur', bad: 'Okçuya karşı erir' },
  shield: { name: 'Kalkanlı', price: 120, n: 8, hp: 18, speed: 38, hit: 2.7, every: 1, reach: 20, cols: 4, r: 10, foe: {}, good: 'Önden gelen oku keser', bad: 'Yavaş, arkası açık' },
  archer: { name: 'Okçu', price: 120, n: 8, hp: 7, speed: 48, hit: 1.1, every: 1.1, reach: 18, cols: 8, r: 9, range: 265, shot: 3.4, load: 1.8, foe: {}, good: 'Uzaktan vurur', bad: 'Yakında savunmasız' },
  horse: { name: 'Atlı', price: 150, n: 6, hp: 20, speed: 118, hit: 4, every: 0.9, reach: 24, cols: 3, r: 12, rush: 4.6, foe: { archer: 1.5, cannon: 1.6 }, good: 'Hızlı. Okçuyu ezer', bad: 'Mızrağa çarparsa biter' },
  cannon: { name: 'Topçu', price: 200, n: 3, hp: 11, speed: 26, hit: 1, every: 1.2, reach: 18, cols: 3, r: 10, range: 425, near: 120, shot: 4.2, load: 6, blast: 42, foe: {}, good: 'Kalabalığı dağıtır', bad: 'Kendi askerini de vurur' },
  spy: { name: 'Casus', price: 70, n: 2, hp: 7, speed: 112, hit: 1.4, every: 0.8, reach: 20, cols: 2, r: 8, foe: { cannon: 5 }, good: 'Görünmez. Ulak avlar, topu susturur', bad: 'Dövüşemez' },
  builder: { name: 'Müteahhit', price: 80, n: 4, hp: 9, speed: 46, hit: 1.2, every: 1, reach: 18, cols: 2, r: 9, foe: {}, good: 'Dereye köprü, durduğu yere barikat kurar', bad: 'Korunmaya muhtaç' },
  // hired: parayla taraf değiştirir
  merc: { name: 'Paralı asker', price: 100, n: 10, hp: 14, speed: 48, hit: 2.6, every: 0.95, reach: 22, cols: 5, r: 9.5, foe: {}, hired: true, good: 'Ucuz ve güçlü', bad: 'Düşman daha çok verirse ona geçer' },
  // rare: yalnızca ihaleyle alınır, floor: ihalenin taban fiyatı, price: savaş sonu hesabındaki değeri
  elephant: { name: 'Fil', price: 300, floor: 220, n: 2, hp: 88, speed: 42, hit: 9, every: 1.2, reach: 30, cols: 2, r: 20, gap: 48, sweep: 38, skittish: 0.3, foe: {}, rare: true, good: 'Önüne geleni savurur, atları ürkütür', bad: 'Ürkerse kendi ordunu ezer' },
  bombard: { name: 'Şahi top', price: 280, floor: 80, n: 1, hp: 34, speed: 15, hit: 1, every: 1.2, reach: 18, cols: 1, r: 13, range: 820, near: 190, shot: 12, load: 13, blast: 78, foe: {}, rare: true, good: 'Haritanın öbür ucunu döver', bad: 'Yerinden zor kımıldar' },
  band: { name: 'Mehter', price: 220, floor: 80, n: 6, hp: 12, speed: 44, hit: 1, every: 1.2, reach: 18, cols: 3, r: 9, aura: 250, foe: {}, rare: true, good: 'Yakınındaki dostlar kaçmaz, daha sert vurur', bad: 'Dövüşemez' },
  mad: { name: 'Deliler', price: 260, floor: 90, n: 9, hp: 16, speed: 64, hit: 3, every: 0.85, reach: 22, cols: 3, r: 9.5, sees: 480, foe: {}, rare: true, good: 'Asla kaçmaz, gördüğü düşmana koşar', bad: 'Emir dinlemez' },
};
export const SHOP = Object.keys(TROOPS).filter((k) => !TROOPS[k].rare), RARE = Object.keys(TROOPS).filter((k) => TROOPS[k].rare);
// Ölümüne direnme emri verilebilenler: dükkândan alınan, parayla taraf değiştirmeyen askerler
export const swears = (type) => !TROOPS[type].rare && !TROOPS[type].hired;
export const priceOf = (army) => army.reduce((a, u) => a + TROOPS[u.type].price, 0);

export function dice(seed) { // tohumlu zar
  let s = seed >>> 0;
  return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const turn = (a) => { const t = (a + PI) % (PI * 2); return (t < 0 ? t + PI * 2 : t) - PI; };
const GAP = 21;

export class War {
  // armies: [sol, sağ], her biri [{ type, x, y, path: [[x, y]], wait }]
  constructor({ armies, seed = 1, land = ADA }) {
    Object.assign(this, { land, rng: dice(seed), t: 0, units: [], men: [], shots: [], couriers: [], walls: [], hold: [0, 0], holder: -1, left: [ORDERS, ORDERS], over: null, events: [], beat: 0 });
    this.bridges = land.bridges.map((b) => ({ ...b }));
    this.tally = [0, 1].map(() => ({ sent: 0, delivered: 0, shotDown: 0, routs: 0, rallied: 0, flanked: 0 }));
    for (const side of [0, 1]) for (const order of armies[side]) this.enlist(side, order);
  }

  // owner: bölüğü yöneten oyuncu, rank: önceki savaşlardan kalan yıldızı
  enlist(side, { type, x, y, path = [], wait = 0, owner = null, rank = 0 }) {
    const T = TROOPS[type], a = side ? PI : 0;
    const u = { id: this.units.length, side, home: side, owner, rank, haste: 0, ice: 0, rage: 0, veil: 0, drum: 0, shaky: 0, oath: false, fee: T.hired ? T.price : 0, loyal: 0, first: owner, type, x, y, a, path: path.map((p) => [...p]), wait, post: { x, y }, mode: path.length ? 'wait' : 'hold', morale: 100, n: T.n, free: 0, busy: 0, kit: 2, calm: 9, lit: 0, hidden: false, fight: false, men: [], cx: x, cy: y, live: T.n };
    for (let i = 0; i < T.n; i++) this.recruit(u, ...this.slot(u, i, T.n));
    this.units.push(u);
    return u;
  }
  recruit(u, x, y) {
    const m = { id: this.men.length, u, side: u.side, x, y, vx: 0, vy: 0, a: u.a, hp: TROOPS[u.type].hp, cool: this.rng() * 0.6, load: this.rng() * 1.2 + 0.4, look: this.rng() * 0.3, goal: null, rush: 0, hurt: 9, swing: 9 };
    u.men.push(m);
    this.men.push(m);
    return m;
  }

  // Yasalar (server/field.js) bunlara tutunur
  fell() {} // (m, from, shot): asker düştü
  shaken() {} // (u, shot): bölüğün içine gülle düştü
  stabbed() {} // (u): arkadan vuruldu

  slot(u, i, n) {
    const { cols, gap = GAP } = TROOPS[u.type], row = floor(i / cols), wide = min(cols, n - row * cols), rows = Math.ceil(n / cols);
    const side = (i % cols - (wide - 1) / 2) * gap, back = (row - (rows - 1) / 2) * gap;
    return [u.x - cos(u.a) * back - sin(u.a) * side, u.y - sin(u.a) * back + cos(u.a) * side];
  }

  say(type, data) { this.events.push({ type, t: this.t, ...data }); }

  // Emir ulakla gider; bölük ancak ulak yanına varınca duyar
  order(side, id, path) {
    const u = this.units[id];
    if (this.over || !this.left[side] || !u || u.side !== side || !u.live || u.mode === 'gone' || !path.length || TROOPS[u.type].mad || u.oath) return false;
    return this.saddle({ side, id, path, by: u.owner });
  }
  // Ölümüne diren: bölük son emrini uygular, son askerine kadar kaçmaz, bir daha emir almaz. Komutan başına bir savaşta tek bölük
  swear(side, id) {
    const u = this.units[id];
    if (this.over || !this.left[side] || !u || u.side !== side || !u.live || u.mode === 'gone' || !swears(u.type) || this.sworn(side, u.owner)) return false;
    return this.saddle({ side, id, path: [], by: u.owner, oath: true });
  }
  sworn(side, by) { return this.units.some((u) => u.oath && u.home === side && u.owner === by) || this.couriers.some((c) => c.oath && !c.done && c.side === side && c.by === by); }
  // Düşmanın paralı askerine kese yollar. Ulak vurulmadan varırsa bölük taraf değiştirir
  bribe(side, id, purse, by = null) {
    const u = this.units[id];
    if (this.over || !this.left[side] || !u?.fee || !u.live || u.mode === 'gone' || u.home === side || purse < u.fee + RAISE || this.t < u.loyal) return false;
    return this.saddle({ side, id, path: [], purse, by });
  }
  saddle(c) {
    this.left[c.side]--;
    this.tally[c.side].sent++;
    this.couriers.push({ key: (this.riders = (this.riders ?? 0) + 1), purse: 0, oath: false, x: TENTS[c.side].x, y: TENTS[c.side].y, vx: 0, vy: 0, hp: 1, ...c });
    this.say('sent', { side: c.side, id: c.id, by: c.by });
    return true;
  }
  sell(u, c) {
    const from = u.owner;
    Object.assign(u, { side: c.side, home: c.side, owner: c.by, fee: c.purse, loyal: this.t + LOYAL, mode: 'hold', path: [], wait: 0, fight: false, aim: null, x: u.cx, y: u.cy, post: { x: u.cx, y: u.cy }, a: c.side ? PI : 0, shaky: 0, morale: max(u.morale, 70) });
    for (const m of u.men) { m.side = c.side; m.goal = null; }
    this.say('sold', { side: c.side, id: u.id, from, by: c.by, purse: c.purse });
  }

  step(dt = TICK) {
    if (this.over) return;
    this.t += dt;
    this.back = !this.back; // askerler bir baştan bir sondan işlenir: hep aynı taraf önce vurursa savaş ona yatar
    this.sweep(this.units, (u) => { if (u.live && u.mode !== 'gone') this.lead(u, dt); });
    if ((this.beat = (this.beat + 1) % 6) === 0) this.scout();
    this.crowd();
    this.sweep(this.men, (m) => { if (m.hp > 0 && m.u.mode !== 'gone') this.act(m, dt); });
    this.fly(dt);
    for (const c of this.couriers) this.ride(c, dt);
    this.couriers = this.couriers.filter((c) => !c.done);
    this.judge(dt);
  }

  sweep(list, use) { if (this.back) for (let i = list.length - 1; i >= 0; i--) use(list[i]); else for (let i = 0, n = list.length; i < n; i++) use(list[i]); }

  // Ormandaki bölük ve casus, yanına yaklaşılmadıkça görünmez. Gece haritasında uzaktaki hiçbir bölük görünmez
  scout() {
    const { sight } = this.land, watch = this.men.filter((m) => m.hp > 0 && m.u.mode !== 'gone' && m.u.mode !== 'rout');
    const seen = (side, x, y, reach) => watch.some((m) => { const d = hypot(m.x - x, m.y - y), far = reach(m); return m.side !== side && d < far && (!sight || d < this.eyes(m)) && !blocked(this.land, m.x, m.y, x, y); });
    for (const u of this.units) {
      if (!u.live || u.mode === 'gone') continue;
      const spy = u.type === 'spy' || u.veil > 0, wood = inWood(this.land, u.cx, u.cy);
      u.hidden = (spy || wood || sight > 0) && u.lit <= 0 && !seen(u.side, u.cx, u.cy, (m) => (spy ? (m.u.type === 'spy' ? 170 : 62) : wood ? 125 : Infinity));
    }
    for (const c of this.couriers) c.hidden = sight > 0 && !seen(c.side, c.x, c.y, () => Infinity);
  }
  eyes(m) { return this.land.sight * (m.high ? 1.4 : m.u.type === 'spy' ? 1.2 : 1); } // gece görüşü

  nearest(x, y, side, reach, ok, all = false) { // all: görünmeyenler de
    let best = null, d0 = reach;
    for (const m of this.men) {
      if (m.hp <= 0 || m.side === side || (m.u.hidden && !all) || m.u.mode === 'gone') continue;
      const d = hypot(m.x - x, m.y - y);
      if (d < d0 && (!ok || ok(m))) { d0 = d; best = m; }
    }
    return best && { m: best, d: d0 };
  }

  pace(m) { // zeminin yavaşlatması
    const { land } = this, horse = m.u.type === 'horse';
    let k = 1;
    m.wet = land.wet && inWater(land, this.bridges, m.x, m.y);
    if (m.wet && !land.frozen) k = 0.45;
    m.wood = inWood(land, m.x, m.y);
    if (m.wood) k *= horse ? 0.5 : 0.8;
    m.high = onHill(land, m.x, m.y);
    if (m.high) k *= 0.85;
    m.behind = false;
    for (const w of this.walls) {
      const dx = m.x - w.x, dy = m.y - w.y, along = abs(dy * cos(w.a) - dx * sin(w.a)), off = abs(dx * cos(w.a) + dy * sin(w.a));
      if (along > w.len / 2) continue;
      if (off < 13 && m.side !== w.side) { k *= horse ? 0.12 : 0.25; m.rush = 0; }
      if (off < 60 && m.side === w.side) m.behind = true;
    }
    return k;
  }

  // Bölüğün kararı: yürü, dur, dövüş ya da kaç
  lead(u, dt) {
    const T = TROOPS[u.type], men = u.men.filter((m) => m.hp > 0);
    u.live = men.length;
    if (!u.live) return;
    u.cx = men.reduce((a, m) => a + m.x, 0) / u.live;
    u.cy = men.reduce((a, m) => a + m.y, 0) / u.live;
    u.free = max(0, u.free - dt); u.lit = max(0, u.lit - dt); u.calm += dt;
    for (const k of ['haste', 'ice', 'rage', 'veil', 'drum']) if (u[k] > 0) u[k] -= dt;
    if (T.aura && u.mode !== 'rout') for (const e of this.units) if (e.side === u.side && e !== u && hypot(e.cx - u.cx, e.cy - u.cy) < T.aura) e.drum = 0.4;
    if (u.drum > 0) u.morale += (u.mode === 'rout' ? 16 : 7) * dt;
    if (u.ice > 0) { u.fight = false; u.aim = null; return; }
    const top = FLOOR + (100 - FLOOR) * (u.live / u.n); // azalan bölüğün cesareti tam dolmaz

    if (u.mode === 'rout') {
      const chased = this.nearest(u.cx, u.cy, u.side, 170, (m) => m.u.mode !== 'rout');
      if (!chased && u.calm > 3) u.morale = min(top, u.morale + 7 * dt);
      if (u.side ? u.cx > W - 14 : u.cx < 14) { u.mode = 'gone'; this.say('fled', { side: u.side, id: u.id }); return; }
      if (u.morale > EDGE + 3) { Object.assign(u, { mode: 'hold', x: u.cx, y: u.cy, post: { x: u.cx, y: u.cy }, path: [], a: u.side ? PI : 0 }); this.tally[u.side].rallied++; this.say('rally', { side: u.side, id: u.id }); }
      return;
    }
    if (u.calm > 4) u.morale = min(top, u.morale + 2.5 * dt); else u.morale = min(top, u.morale);
    if (T.mad) u.morale = 100;
    if (!u.oath) { // kaçmadan önce sarsılır; o arada cesareti yerine gelirse kalır
      const edge = u.n < 5 ? EDGE_FEW : EDGE;
      if (u.shaky > 0) { if (u.morale > edge + 10 || u.calm > RELIEF) this.steady(u); else if ((u.shaky -= dt) <= 0) return this.rout(u); }
      else if (u.morale < edge) { u.shaky = WAVER; this.say('waver', { side: u.side, id: u.id }); }
    }
    if (u.mode === 'wait' && (u.wait -= dt) <= 0) u.mode = 'march';

    const foe = this.nearest(u.cx, u.cy, u.side, T.sees ?? (T.range ? T.range * 1.35 : 230), (m) => !blocked(this.land, u.cx, u.cy, m.x, m.y)), ranged = !!T.range, spy = u.type === 'spy';
    // Dövüşe girme uzaklığı: yürürken yalnızca yoluna çıkana, dururken yakınına gelene
    const pull = u.free > 0 || spy || u.type === 'builder' ? 0 : ranged ? 34 : u.mode === 'march' ? (u.type === 'horse' ? 70 : 84) : T.sees ?? 150;
    const leash = hypot(u.post.x - u.cx, u.post.y - u.cy);
    u.fight = !!foe && foe.d < pull && (u.mode === 'march' || T.mad || leash < 200);
    if (u.type === 'horse') u.scared = !!this.nearest(u.cx, u.cy, u.side, 150, (m) => m.u.type === 'elephant'); // fil gören at hücum edemez
    u.aim = null;
    if (u.fight) { this.face(u, atan2(foe.m.y - u.cy, foe.m.x - u.cx), dt * 3); this.shift(u, foe.m.x, foe.m.y, T, dt, 26); return; }

    if (ranged && u.free <= 0) {
      const reach = T.range * (men[0].high ? 1.3 : 1), stop = u.mode === 'march' ? min(reach, T.blast ? 0 : 150) : reach;
      u.aim = this.pickTarget(u, reach, T);
      if (u.aim && (u.mode !== 'march' || hypot(u.aim.cx - u.cx, u.aim.cy - u.cy) < stop)) { this.face(u, atan2(u.aim.cy - u.cy, u.aim.cx - u.cx), dt * 2); return; }
      if (u.mode === 'march') u.aim = null;
    }
    if (spy) {
      const prey = this.couriers.filter((c) => c.side !== u.side && !c.done && hypot(c.x - u.cx, c.y - u.cy) < 330).sort((a, b) => hypot(a.x - u.cx, a.y - u.cy) - hypot(b.x - u.cx, b.y - u.cy))[0];
      u.dash = prey ? 1.5 : 1; // avını görünce koşar
      if (prey) { const lead = min(1.4, hypot(prey.x - u.cx, prey.y - u.cy) / 170); this.shift(u, prey.x + prey.vx * lead, prey.y + prey.vy * lead, T, dt, 0); return; }
      const gun = u.mode === 'hold' && this.nearest(u.cx, u.cy, u.side, 210, (m) => m.u.type === 'cannon');
      if (gun) { u.fight = gun.d < 60; this.shift(u, gun.m.x, gun.m.y, T, dt, 10); return; }
      // Bölüklerin çevresinden dolaşır; durağı düşmanın içinde kaldıysa onu atlar
      const risk = this.nearest(u.cx, u.cy, u.side, 135, (m) => m.u.mode !== 'rout' && m.u.type !== 'cannon');
      if (risk) {
        const [gx, gy] = u.path[0] ?? [u.post.x, u.post.y], dx = u.cx - risk.m.x, dy = u.cy - risk.m.y, d = risk.d || 1, g = hypot(gx - u.cx, gy - u.cy) || 1;
        if (u.mode === 'march' && u.path.length > 1 && hypot(gx - risk.m.x, gy - risk.m.y) < 110) u.path.shift();
        const turnTo = dx * (gy - u.cy) - dy * (gx - u.cx) > 0 ? 1 : -1, push = 1.6 - d / 135; // yana kayarak uzaklaşır
        this.shift(u, u.x + (dx / d) * 60 * push - (dy / d) * 50 * turnTo + ((gx - u.cx) / g) * 20, u.y + (dy / d) * 60 * push + (dx / d) * 50 * turnTo + ((gy - u.cy) / g) * 20, T, dt, 0);
        if (u.mode === 'march' && u.path.length === 1 && g < 60) { u.mode = 'hold'; u.path = []; u.post = { x: u.x, y: u.y }; }
        return;
      }
    }

    if (u.mode === 'march') {
      if (u.type === 'builder' && this.build(u, dt)) return;
      const [gx, gy] = u.path[0], d = hypot(gx - u.x, gy - u.y);
      if (d < 10) { u.path.shift(); if (!u.path.length) { u.mode = 'hold'; u.post = { x: u.x, y: u.y }; } return; }
      this.face(u, atan2(gy - u.y, gx - u.x), dt * 2.6);
      this.shift(u, gx, gy, T, dt, 0);
    } else if (u.mode === 'hold') {
      if (u.type === 'builder' && this.wall(u, dt)) return;
      if (T.mad) return this.shift(u, SEAL.x, SEAL.y, T, dt, 30); // görünürde düşman yoksa mührün yolunu tutar
      this.shift(u, u.post.x, u.post.y, T, dt, 3);
    }
  }

  gait(u) { return (u.dash ?? 1) * (u.haste > 0 ? 1.7 : 1); }
  force(u) { return (1 + u.rank * 0.12) * (u.rage > 0 ? 2 : 1) * (u.drum > 0 ? 1.15 : 1); } // rütbe, coşku ve mehter

  face(u, a, k) { const d = turn(a - u.a); u.a = turn(u.a + max(-k, min(k, d))); }

  // Bölüğün merkezi hedefe kayar ama askerlerini geride bırakmaz
  shift(u, x, y, T, dt, stop) {
    if (this.land.cliffs.length && hypot(x - u.x, y - u.y) > stop) [x, y] = around(this.land, u.x, u.y, x, y);
    const dx = x - u.x, dy = y - u.y, d = hypot(dx, dy), lag = hypot(u.x - u.cx, u.y - u.cy);
    if (d <= stop || lag > 46) return;
    const s = min(d - stop, T.speed * this.gait(u) * this.pace({ u, side: u.side, x: u.cx, y: u.cy }) * dt);
    u.x += (dx / d) * s; u.y += (dy / d) * s;
    clear(this.land, u, 13);
  }

  // Okçu en yakına, topçu en kalabalığa nişan alır
  pickTarget(u, reach, T) {
    let best = null, score = -Infinity;
    for (const e of this.units) {
      if (e.side === u.side || !e.live || e.hidden || e.mode === 'gone') continue;
      const d = hypot(e.cx - u.cx, e.cy - u.cy);
      if (d > reach || d < (T.near ?? 0)) continue;
      let s = T.blast ? e.live * 30 - d * 0.1 : -d;
      if (e.mode === 'rout') s -= 400;
      if (T.blast) s -= this.men.filter((m) => m.hp > 0 && m.side === u.side && hypot(m.x - e.cx, m.y - e.cy) < T.blast * 1.2).length * 45;
      if (s > score) { score = s; best = e; }
    }
    return T.blast && score < -60 ? null : best;
  }

  build(u, dt) { // önü su ise köprü
    if (!u.kit || this.land.frozen) return false;
    const [gx, gy] = u.path[0], a = atan2(gy - u.y, gx - u.x), x = u.x + cos(a) * 18, y = u.y + sin(a) * 18;
    if (!inWater(this.land, this.bridges, x, y)) return false;
    u.busy += dt;
    if (u.busy < BUILD_TIME) return true;
    u.busy = 0; u.kit--;
    let k = 0;
    while (k < 216 && inWater(this.land, this.bridges, x + cos(a) * k, y + sin(a) * k)) k += 4;
    this.bridges.push({ x: x + (cos(a) * k) / 2, y: y + (sin(a) * k) / 2, a, len: k + 34, w: 58, made: this.t });
    this.say('bridge', { side: u.side, id: u.id });
    return true;
  }

  wall(u, dt) { // durduğu yerde önüne barikat
    if (!u.kit || hypot(u.x - u.post.x, u.y - u.post.y) > 8 || this.walls.some((w) => w.side === u.side && hypot(w.x - u.x, w.y - u.y) < 90)) return false;
    u.busy += dt;
    if (u.busy < BUILD_TIME) return true;
    u.busy = 0; u.kit--;
    this.walls.push({ side: u.side, x: u.x + cos(u.a) * 42, y: u.y + sin(u.a) * 42, a: u.a, len: 150, made: this.t });
    this.say('wall', { side: u.side, id: u.id });
    return true;
  }

  steady(u) { u.shaky = 0; u.morale = max(u.morale, STEADY); this.say('steady', { side: u.side, id: u.id }); }

  rout(u) {
    if (TROOPS[u.type].mad || u.oath) return;
    u.mode = 'rout'; u.shaky = 0; u.fight = false; u.path = []; u.calm = 0; u.morale = 10;
    this.tally[u.side].routs++;
    this.say('rout', { side: u.side, id: u.id });
    for (const e of this.units) if (e !== u && e.live && e.mode !== 'gone' && hypot(e.cx - u.cx, e.cy - u.cy) < 220) e.morale += e.side === u.side ? -5 : 8;
  }

  // Askerler birbirinin içine girmesin
  crowd() {
    const cells = new Map(), S = 42;
    this.sweep(this.men, (m) => { // sıra burada da döner, yoksa itişmeyi hep sol kazanır
      if (m.hp <= 0 || m.u.mode === 'gone') return;
      const cx = floor(m.x / S), cy = floor(m.y / S);
      for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const o of cells.get((cx + i) * 1000 + cy + j) ?? []) {
        const dx = m.x - o.x, dy = m.y - o.y, d = hypot(dx, dy) || 0.01, gap = TROOPS[m.u.type].r + TROOPS[o.u.type].r - (m.side === o.side ? 1 : -1);
        if (d >= gap) continue;
        const p = ((gap - d) / d) * (m.side === o.side ? 0.22 : 0.4);
        m.x += dx * p; m.y += dy * p; o.x -= dx * p; o.y -= dy * p;
      }
      const key = cx * 1000 + cy;
      if (!cells.has(key)) cells.set(key, []);
      cells.get(key).push(m);
    });
  }

  act(m, dt) {
    const { u } = m, T = TROOPS[u.type], pace = this.pace(m);
    m.cool -= dt; m.load -= dt; m.look -= dt; m.hurt += dt; m.swing += dt;
    if (u.ice > 0) { m.vx = m.vy = m.rush = 0; return; }
    let tx, ty, speed = T.speed * this.gait(u) * pace, close = false;

    if (u.mode === 'rout') {
      tx = u.side ? W + 60 : -60; ty = m.y + sin(m.id * 7) * 60; speed *= 1.2; m.goal = null;
      if (T.skittish && m.cool <= 0) { m.cool = 0.4; for (const o of this.men) if (o.hp > 0 && o.u !== u && o.u.mode !== 'gone' && hypot(o.x - m.x, o.y - m.y) < 34) { this.harm(o, 5, m); this.say('clash', { x: o.x, y: o.y, by: u }); } } // ürken fil dost düşman ezer
    }
    else {
      if (m.look <= 0) { m.look = 0.25 + this.rng() * 0.1; m.goal = u.free > 0 || (!u.fight && !(u.calm < 1.5)) ? null : this.nearest(m.x, m.y, m.side, u.fight ? 120 : 40)?.m ?? null; }
      if (m.goal && (m.goal.hp <= 0 || m.goal.u.hidden)) m.goal = null;
      if (m.goal) {
        const d = hypot(m.goal.x - m.x, m.goal.y - m.y);
        [tx, ty] = [m.goal.x, m.goal.y];
        if (d < T.reach + TROOPS[m.goal.u.type].r - 6) { close = true; if (m.cool <= 0) this.strike(m, m.goal, T); }
      } else {
        const i = u.men.filter((o) => o.hp > 0).indexOf(m);
        [tx, ty] = this.slot(u, i, u.live);
        if (u.aim && m.load <= 0) this.shoot(m, u.aim, T);
      }
    }
    if (!close && this.land.cliffs.length) [tx, ty] = around(this.land, m.x, m.y, tx, ty, 11);
    const dx = tx - m.x, dy = ty - m.y, d = hypot(dx, dy), want = close || d < 2 ? 0 : min(speed * (m.goal || u.mode === 'rout' ? 1 : min(1.3, 0.4 + d / 22)), d / dt);
    const k = min(1, dt * (m.wet && this.land.frozen ? 1.9 : 7)); // buzda kayar
    m.vx += ((dx / (d || 1)) * want - m.vx) * k; m.vy += ((dy / (d || 1)) * want - m.vy) * k;
    m.x = u.mode === 'rout' ? m.x + m.vx * dt : max(8, min(W - 8, m.x + m.vx * dt));
    m.y = max(10, min(H - 10, m.y + m.vy * dt));
    clear(this.land, m, 9);
    const v = hypot(m.vx, m.vy);
    m.rush = v > T.speed * 0.72 ? min(200, m.rush + v * dt) : max(0, m.rush - 160 * dt);
    const look = m.goal ? atan2(dy, dx) : v > 14 ? atan2(m.vy, m.vx) : u.a;
    m.a = turn(m.a + turn(look - m.a) * min(1, dt * 9));
  }

  // Vuruşun geldiği yön: arkadan 1.5, yandan 1.2 kat
  angle(victim, x, y) { const d = abs(turn(atan2(y - victim.y, x - victim.x) - victim.u.a)); return d > 2.1 ? 1.5 : d > 1.15 ? 1.2 : 1; }

  strike(m, foe, T) {
    m.cool = T.every * (0.85 + this.rng() * 0.3); m.swing = 0;
    const side = this.angle(foe, m.x, m.y);
    let dmg = SOFT * T.hit * this.force(m.u) * (T.foe[foe.u.type] ?? 1) * side * (foe.wet ? 1.35 : 1) * (m.wet ? 0.75 : 1) * (m.high && !foe.high ? 1.15 : 1);
    if (m.u.mode === 'rout') return;
    if (T.sweep) { // fil hortumuyla önündekileri savurur
      for (const o of this.men) { const d = hypot(o.x - foe.x, o.y - foe.y); if (o === foe || o.hp <= 0 || o.side === m.side || o.u.mode === 'gone' || d > T.sweep) continue; const l = hypot(o.x - m.x, o.y - m.y) || 1; o.vx += ((o.x - m.x) / l) * 170; o.vy += ((o.y - m.y) / l) * 170; this.harm(o, dmg * 0.4, m, side); }
      this.say('charge', { x: foe.x, y: foe.y });
    }
    if (T.rush && m.rush > 75 && !m.u.scared) {
      m.rush = 0;
      if (foe.u.type === 'spear' && side === 1) { this.harm(m, 9, foe, 1); this.say('brace', { x: m.x, y: m.y }); }
      else { dmg *= T.rush; foe.u.morale -= side > 1.3 ? 10 : side > 1 ? 5 : 2; const d = hypot(foe.x - m.x, foe.y - m.y) || 1; foe.vx += ((foe.x - m.x) / d) * 190; foe.vy += ((foe.y - m.y) / d) * 190; this.say('charge', { x: foe.x, y: foe.y }); }
    }
    this.say('clash', { x: (m.x + foe.x) / 2, y: (m.y + foe.y) / 2, by: m.u });
    this.harm(foe, dmg, m, side);
  }

  harm(m, dmg, from, side = 1, shot = null) {
    if (m.hp <= 0) return;
    const { u } = m;
    m.hp -= dmg; m.hurt = 0; u.calm = 0; u.lit = 2; u.morale -= dmg * (TROOPS[u.type].skittish ?? 0);
    if (side > 1) { u.morale -= (dmg / TROOPS[u.type].hp) * (side > 1.3 ? 45 : 14) * (10 / u.n); if (from && side > 1.3) { this.tally[from.side].flanked++; this.stabbed(u); } }
    if (m.hp > 0) return;
    this.fell(m, from, shot);
    u.morale -= (125 / u.n) * (u.type === 'shield' ? 0.85 : 1) * (1 - u.rank * 0.12);
    this.say('death', { x: m.x, y: m.y, side: m.side, kind: u.type });
  }

  shoot(m, unit, T) {
    const men = unit.men.filter((o) => o.hp > 0);
    if (!men.length) return;
    m.load = T.load * (0.85 + this.rng() * 0.3); m.swing = 0;
    // Yakından geçen ulağa da ok atılır
    const rider = !T.blast && this.rng() < 0.4 && this.couriers.find((c) => c.side !== m.side && !c.done && !c.hidden && hypot(c.x - m.x, c.y - m.y) < T.range);
    const o = rider || men[floor(this.rng() * men.length)], d = hypot(o.x - m.x, o.y - m.y), time = d / (T.blast ? 330 : 430), off = (T.blast ? 16 : 5) + d * 0.045, a = this.rng() * PI * 2, r = sqrt(this.rng()) * off;
    this.shots.push({ side: m.side, x0: m.x, y0: m.y, x: o.x + o.vx * time * 0.9 + cos(a) * r, y: o.y + o.vy * time * 0.9 + sin(a) * r, t: 0, time, dmg: (T.blast ? 1 : SOFT) * T.shot * this.force(m.u) * (m.high ? 1.2 : 1), blast: T.blast ?? 0, from: m });
    m.u.lit = 1.5;
    this.say(T.blast ? 'boom' : 'bow', { x: m.x, y: m.y });
  }

  fly(dt) {
    for (const s of this.shots) {
      if ((s.t += dt) < s.time) continue;
      s.done = true;
      if (s.blast) {
        this.say('blast', { x: s.x, y: s.y, big: s.blast > 60 ? 1 : 0 });
        const shaken = new Set();
        for (const m of this.men) {
          const d = hypot(m.x - s.x, m.y - s.y);
          if (m.hp <= 0 || d > s.blast) continue;
          const k = 1 - (d / s.blast) * 0.65;
          m.vx += ((m.x - s.x) / (d || 1)) * 200 * k; m.vy += ((m.y - s.y) / (d || 1)) * 200 * k;
          this.harm(m, s.dmg * k * (m.wood ? 0.7 : 1), s.from, 1, s);
          shaken.add(m.u);
        }
        for (const u of shaken) { u.morale -= 3; this.shaken(u, s); }
        for (const c of this.couriers) if (hypot(c.x - s.x, c.y - s.y) < s.blast) this.wound(c, 2);
        continue;
      }
      let best = null, d0 = 15;
      for (const m of this.men) { if (m.hp <= 0 || m.side === s.side) continue; const d = hypot(m.x - s.x, m.y - s.y); if (d < d0) { d0 = d; best = m; } }
      const rider = this.couriers.find((c) => c.side !== s.side && !c.done && hypot(c.x - s.x, c.y - s.y) < 17);
      if (rider) this.wound(rider, 1);
      else if (best) {
        const front = abs(turn(atan2(s.y0 - best.y, s.x0 - best.x) - best.u.a)) < 1.05, held = best.u.type === 'shield' && best.u.mode !== 'rout' && front;
        this.harm(best, s.dmg * (held ? 0.2 : TROOPS[best.u.type].arrow ?? 1) * (best.wood ? 0.5 : 1) * (best.behind ? 0.5 : 1), s.from, held ? 1 : this.angle(best, s.x0, s.y0) > 1.3 ? 1.2 : 1, s);
      }
    }
    this.shots = this.shots.filter((s) => !s.done);
  }

  wound(c, k) { if ((c.hp -= k) <= 0 && !c.done) { c.done = true; this.tally[1 - c.side].shotDown++; this.say('courierDown', { side: c.side, id: c.id, x: c.x, y: c.y, by: c.by, purse: c.purse }); } }

  ride(c, dt) {
    const u = this.units[c.id];
    // Emri alacak bölük, keseyi alacak paralı asker kalmadıysa geri döner
    if (!u.live || u.mode === 'gone' || (c.purse ? u.home === c.side || u.fee >= c.purse || this.t < u.loyal : u.side !== c.side || u.owner !== c.by)) { c.done = true; this.say('noone', { side: c.side, id: c.id, by: c.by, purse: c.purse }); return; }
    const [gx, gy] = around(this.land, c.x, c.y, u.cx, u.cy), dx = gx - c.x, dy = gy - c.y, d = hypot(dx, dy), v = 175 * (this.land.wet && !this.land.frozen && inWater(this.land, this.bridges, c.x, c.y) ? 0.55 : 1);
    c.vx = (dx / (d || 1)) * v; c.vy = (dy / (d || 1)) * v;
    c.x += c.vx * dt; c.y += c.vy * dt;
    const foe = this.nearest(c.x, c.y, c.side, 36, (m) => m.u !== u && m.u.mode !== 'rout' && (m.u.type === 'spy' || hypot(m.x - c.x, m.y - c.y) < 24), true);
    if (foe && foe.m.cool <= 0) { foe.m.cool = 0.7; foe.m.swing = 0; this.wound(c, 1); foe.m.u.lit = 3; }
    if (c.done || hypot(u.cx - c.x, u.cy - c.y) > (c.purse ? 50 : 24)) return;
    c.done = true;
    this.tally[c.side].delivered++;
    if (c.purse) return this.sell(u, c);
    const fled = u.mode === 'rout';
    if (fled) u.morale = max(u.morale, STEADY); // emir gelince toparlanır
    if (u.shaky > 0) this.steady(u);
    if (c.oath) {
      u.oath = true;
      if (fled) Object.assign(u, { mode: 'hold', path: [], x: u.cx, y: u.cy, post: { x: u.cx, y: u.cy } });
      return this.say('delivered', { side: c.side, id: c.id, oath: true });
    }
    Object.assign(u, { path: c.path.map((p) => [...p]), mode: 'march', wait: 0, free: 1.8, fight: false, busy: 0, x: u.cx, y: u.cy });
    this.say('delivered', { side: c.side, id: c.id });
  }

  yield(side) { if (!this.over) { this.over = { winner: 1 - side, why: 'yield' }; this.say('over', this.over); } } // pes eden taraf

  judge(dt) {
    const near = [0, 0];
    for (const m of this.men) if (m.hp > 0 && m.u.mode !== 'rout' && m.u.mode !== 'gone' && m.u.type !== 'spy' && hypot(m.x - SEAL.x, m.y - SEAL.y) < SEAL.r) near[m.side]++;
    this.near = near;
    const holder = abs(near[0] - near[1]) < 2 ? -1 : near[0] > near[1] ? 0 : 1;
    if (holder !== this.holder) { this.holder = holder; if (holder >= 0) this.say('seal', { side: holder }); }
    if (holder >= 0) this.hold[holder] += dt;
    const standing = [0, 1].map((s) => this.units.some((u) => u.home === s && u.live && u.mode !== 'gone' && u.mode !== 'rout'));
    const end = (winner, why) => { this.over = { winner, why }; this.say('over', this.over); };
    if (!standing[0] || !standing[1]) { if ((this.broken = (this.broken ?? 0) + dt) > 1.5) end(standing[0] === standing[1] ? (this.worth(0) >= this.worth(1) ? 0 : 1) : standing[0] ? 0 : 1, 'rout'); }
    else this.broken = 0;
    if (this.over) return;
    for (const s of [0, 1]) if (this.hold[s] >= HOLD_WIN) return end(s, 'seal');
    if (this.t >= LIMIT) { const d = this.hold[0] - this.hold[1]; abs(d) > 0.5 ? end(d > 0 ? 0 : 1, 'time') : end(this.worth(0) >= this.worth(1) ? 0 : 1, 'worth'); }
  }

  // Ayakta kalanların para karşılığı
  worth(side) { return this.units.reduce((a, u) => a + (u.home === side && u.live && u.mode !== 'gone' ? (TROOPS[u.type].price * u.live) / u.n : 0), 0); }
}
