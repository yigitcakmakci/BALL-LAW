// Çevirme'de bir gece: dolmuşlar yolcu toplar, zabıta ayakta yolcu taşıyanı kovalar. Saniyede 60 adım; çizim ve ses buradan çıkan olaylara bakar.
// Sunucu (server/cevirme.js) ile tarayıcıdaki kopyası (mirror.js) aynı kodu çalıştırır.
import { dice } from '../durak/road.js';
import { TICK, body, clash, drive, wall } from '../durak/bus.js';
import { COUNT, DUCK, FARE, FINE, FULL, GATE, HELD, LAST, NIGHT, SAFE, SEATS, TAIL } from './rules.js';
import { ISLE, theTown, wrap } from './map.js';
import { Wheel } from './wheel.js';

const { sin, cos, exp, min, max, abs, floor, hypot, PI } = Math;
export const COP = { len: 84, wide: 40, rings: [[-24, 20], [0, 20], [24, 20]], m: 1.7, spin: 820 };
export const FX = ['slick', 'flip', 'dark', 'flat', 'giant', 'ghost', 'stuck', 'air', 'spin', 'seen', 'turbo', 'held']; // süreli etkiler; held: zabıta durdurdu ya da motor stop etti
export const ZONE = 150, SLOW = 230; // durağın boyu, kapının açıldığı hız
const PACE = { bus: 0.74, cop: 0.88, turbo: 1.18 }, HEAVY = 0.62, REST = { kayar: 3, ters: 3, far: 6, lastik: 4, belli: 8, dev: 5, hayalet: 4, turbo: 4, takilir: 5 }; // yolcunun ağırlığı; yasa etkilerinin süresi
export const CARS = 15;

// Zabıtanın haritasında yanan: ayakta yolcusu görünen ya da yasayla belli olan
export const spotted = (b) => shown(b) > 0 || b.fx.seen > 0;
// Ayakta kaç yolcu var; görünenler: çökenler sayılmaz
export const standing = (b) => max(0, (b.riders?.length ?? 0) - SEATS);
export const shown = (b) => (b.duck > 0 ? 0 : standing(b));
export const calmed = (b, t) => b.fx.ghost > 0 || b.fx.air > 0 || b.safe > t || b.fx.held > 0; // zabıta şu an dokunamaz

export class Chase {
  // crew: [{ id, name, color, bot }], cop: o gecenin zabıtası (kimlik). rules: [{ id, who, what }]
  constructor({ crew, cop, rules = [], seed = 1, power = 1, start = COUNT, night = NIGHT }) {
    Object.assign(this, { town: theTown(), rng: dice(seed), seed, t: -start, tick: 0, night, events: [], rules, power, over: null, gates: [], gateId: 0, wreck: new Set(), told: new Map() }); const { town, rng } = this;
    this.road = town; // tekerleğin baktığı yer (bus.js, wall)
    this.stops = town.stops.map((q) => ({ ...q, to: 0, folk: [], next: 0, more: 0 })); for (const q of this.stops) this.crowd(q);
    const spots = [...this.stops]; for (let i = spots.length - 1; i > 0; i--) { const k = floor(rng() * (i + 1)); [spots[i], spots[k]] = [spots[k], spots[i]]; }
    this.rides = crew.map((c, i) => {
      const chief = c.id === cop, q = chief ? null : spots[i % spots.length], side = q && (q.a === 0 ? q.side : -q.side), p = chief ? { x: ISLE.x, y: ISLE.y + 210, a: 0 } : town.on(q.seg, this.along(q), side * 38), a = chief ? 0 : side > 0 ? p.a : p.a + PI, b = body('dolmus', p.x, p.y, a);
      return Object.assign(b, chief ? COP : null, { ...c, i, cop: chief, kind: chief ? 'zabita' : 'dolmus', riders: [], load: chief ? 5 : 0, cash: 0, duck: 0, duckAt: 0, gateAt: 3, ring: 0, safe: 0, hornAt: -9, hitAt: -9, at: null, door: false, doorAt: 0, seg: null, ra: a, off: 0, half: 76, input: { gas: false, brake: false, steer: 0 }, keys: 0, f: 0, fx: Object.fromEntries(FX.map((k) => [k, 0])), tally: { taken: 0, dropped: 0, caught: 0, fined: 0, ducked: 0, fooled: 0, crash: 0 } });
    });
    this.byId = new Map(this.rides.map((b) => [b.id, b])); this.cop = this.byId.get(cop); this.buses = this.rides.filter((b) => !b.cop);
    this.wheels = this.rides.filter((b) => b.bot).map((b) => new Wheel(this, b, dice(seed * 31 + b.id * 7)));
    this.cars = []; this.traffic(); this.props = things(town, dice(77)); this.piles = new Map();
    this.props.forEach((q) => { const k = floor(q.x / 300) * 64 + floor(q.y / 300); this.piles.set(k, [...(this.piles.get(k) ?? []), q]); });
  }
  along(q) { return (q.x - q.seg.x) * q.seg.ux + (q.y - q.seg.y) * q.seg.uy; }
  say(type, more) { this.events.push({ type, ...more }); }

  // --- yolcular --------------------------------------------------------------------------------------

  // Durağa yeni bir kalabalık gelir; hepsi aynı yere gider
  crowd(q) {
    const { rng } = this, far = this.stops.length ? this.stops.filter((o) => o !== q && hypot(o.x - q.x, o.y - q.y) > 1300) : [];
    q.to = far.length ? far[floor(rng() * far.length)].i : (q.i + 3) % this.town.stops.length; q.folk = Array.from({ length: 3 + floor(rng() * 3) }, () => floor(rng() * 32)); q.next = 0; this.say('crowd', { stop: q.i });
  }
  refill() { const pace = this.buses.length > 4 ? 3.2 : 5; for (const q of this.stops) if (!q.folk.length && (q.next += TICK) > pace) this.crowd(q); }
  // Durağa yavaş yanaşanın kapısı açılır: önce ineceği yer burası olanlar iner, sonra bekleyenler biner
  board(b) {
    const { t } = this, q = this.stops.find((s) => abs(b.x - s.x) < ZONE + 60 && abs(b.y - s.y) < ZONE + 60 && this.town.near(b.x, b.y, (this.spot ??= {}), s.a).seg === s.seg && abs((b.x - s.x) * cos(s.a) + (b.y - s.y) * sin(s.a)) < ZONE); b.at = q?.i ?? null; b.door = false;
    if (!q || abs(b.f) > SLOW || b.fx.spin > 0 || b.fx.held > 0 || b.fx.air > 0 || b.duck > 0) return;
    const out = b.riders.findIndex((r) => r.to === q.i), room = b.riders.length < FULL && q.folk.length; b.door = out >= 0 || !!room; if (!b.door || t < b.doorAt) return;
    b.doorAt = t + 0.2; this.swap(b, q, out);
  }
  // Kapı açık: sıradaki iner ya da biner
  swap(b, q, out) {
    if (out >= 0) { const [r] = b.riders.splice(out, 1); b.cash += FARE; b.tally.dropped++; this.say('drop', { id: b.id, stop: q.i, skin: r.skin, pay: FARE }); this.fire('indiren', b); }
    else {
      const skin = q.folk.shift(), before = standing(b); b.riders.push({ skin, to: q.to }); b.tally.taken++; this.say('board', { id: b.id, stop: q.i, skin, n: q.folk.length }); const now = standing(b);
      if (now > before) { this.fire('ayakta', b); if (!before) this.tip(b, q); } if (b.riders.length === FULL) this.fire('tiklim', b);
    }
    this.weigh(b);
  }
  weigh(b) { if (!b.cop) b.load = b.riders.length * HEAVY; }
  // İhbar: ayakta yolcu alan, o andan sonra zabıtanın haritasında yanar (spotted)
  tip(b, q) { this.say('ihbar', { id: b.id, x: q.x, y: q.y, stop: q.i }); }
  // Yolcu kaçar ya da vurana geçer
  flee(b, to = null) {
    const r = b.riders.pop(); if (!r) return false; this.weigh(b);
    if (to && !to.cop && to.riders.length < FULL) { to.riders.push(r); this.weigh(to); this.say('grab', { from: b.id, id: to.id, skin: r.skin }); } else this.say('flee', { id: b.id, skin: r.skin }); return true;
  }

  // --- zabıta ----------------------------------------------------------------------------------------

  // Zabıtanın yanında görünür ayakta yolcuyla duranın halkası dolar
  tail() {
    const { cop, t } = this; if (!cop) return;
    for (const b of this.buses) {
      const close = hypot(b.x - cop.x, b.y - cop.y) < TAIL.reach && cop.fx.held <= 0 && shown(b) > 0 && !calmed(b, t), was = b.ring;
      b.ring = max(0, min(1, b.ring + (close ? TICK / TAIL.full : -TICK / TAIL.drain))); b.close = close; if (close && !was) this.say('takip', { id: b.id });
      if (b.ring >= 1) this.fine(b);
    }
  }
  // Ceza: ayaktakiler iner, para zabıtaya geçer. gate: yolda kurulu çevirmeye yakalandıysa
  fine(b, gate = null) {
    const { cop, t } = this, n = standing(b), pay = FINE.base + FINE.head * n; b.ring = 0; b.cash = max(0, b.cash - pay); b.tally.caught++; if (cop) { cop.cash += pay; cop.tally.fined++; }
    const out = b.riders.splice(SEATS).map((r) => r.skin); this.weigh(b); b.fx.held = HELD; b.safe = t + HELD + SAFE; b.duck = 0;
    this.say('ceza', { id: b.id, by: cop?.id, n, pay, gate: gate?.id, x: b.x, y: b.y, skins: out }); this.fire('yakalanan', b); if (cop) this.fire('kesen', cop);
  }
  // Çevirme kurulur: bulunduğu sokağı baştan başa keser
  spot4(b) {
    const q = this.town.near(b.x, b.y, {}, b.a); if (!q.seg || q.d > -10) return { why: 'Burada kurulmaz' }; if (hypot(b.x - ISLE.x, b.y - ISLE.y) < 330) return { why: 'Meydana çevirme kurulmaz' };
    const p = this.town.on(q.seg, q.u); if (this.stops.some((s) => hypot(s.x - p.x, s.y - p.y) < GATE.stop)) return { why: 'Durağın dibine kurulmaz' }; if (this.gates.some((g) => hypot(g.x - p.x, g.y - p.y) < GATE.apart)) return { why: 'Öteki çevirmeye çok yakın' };
    if (this.town.segs.some((g) => g.st !== q.seg.st && this.reach(g, p) < g.st.half + g.st.walk + GATE.deep)) return { why: 'Köşe başına kurulmaz' };
    return { x: p.x, y: p.y, a: q.seg.a, half: q.seg.st.half + q.seg.st.walk, seg: q.seg.id };
  }
  reach(g, p) { const u = max(0, min(g.len, (p.x - g.x) * g.ux + (p.y - g.y) * g.uy)); return hypot(p.x - g.x - g.ux * u, p.y - g.y - g.uy * u); }
  setGate(b) {
    if (this.t < b.gateAt || this.t < 0) return; const p = this.spot4(b); if (p.why) { this.say('olmaz', { id: b.id, why: p.why }); return; }
    b.gateAt = this.t + GATE.rest; const g = { id: ++this.gateId, ...p, until: this.t + GATE.life, by: b.id }; this.gates.push(g); if (this.gates.length > GATE.most) this.lift(this.gates[0]); this.say('cevirme', { id: b.id, gate: g.id, x: g.x, y: g.y }); this.fire('kuran', b);
  }
  lift(g) { this.gates = this.gates.filter((o) => o !== g); this.say('kalkti', { gate: g.id, x: g.x, y: g.y }); }
  // Dolmuş çevirmenin içinden geçiyor mu
  check(b) {
    for (const g of this.gates) {
      const dx = b.x - g.x, dy = b.y - g.y, on = abs(dx * cos(g.a) + dy * sin(g.a)) < GATE.deep + 20 && abs(dy * cos(g.a) - dx * sin(g.a)) < g.half + 20, key = `${g.id}/${b.id}`, last = this.told.get(key) ?? -9; if (!on) continue;
      if (calmed(b, this.t)) continue; if (shown(b)) { this.told.set(key, this.t); this.fine(b, g); } else if (this.t - last > 2) { this.told.set(key, this.t); if (standing(b)) { b.tally.fooled++; this.say('yuttu', { id: b.id, gate: g.id, x: b.x, y: b.y }); } } else this.told.set(key, this.t);
    }
  }

  // --- araçlar ----------------------------------------------------------------------------------------

  // keys: { gas, brake, steer, boost (boşluk), horn }
  input(id, keys) { const b = this.byId.get(id); if (b && !b.bot) b.input = keys; }
  // Sıkışan sokağın ortasına konur
  back(id) { const b = this.byId.get(id); if (!b || this.t < 0 || this.t - (b.backAt ?? -9) < 3 || b.fx.held > 0) return; const q = this.town.near(b.x, b.y, {}, b.a); if (!q.seg) return; const p = this.town.on(q.seg, q.u); Object.assign(b, { x: p.x, y: p.y, a: q.a, vx: 0, vy: 0, w: 0, f: 0, backAt: this.t }); if (hypot(p.x - ISLE.x, p.y - ISLE.y) < ISLE.r + 60) b.y = ISLE.y + 200; b.fx.spin = 0; this.say('back', { id }); }
  act(b) {
    if (b.cop) return this.setGate(b);
    if (this.t < b.duckAt || b.duck > 0 || b.fx.held > 0) return; if (!standing(b)) { this.say('bos', { id: b.id }); return; }
    b.duck = DUCK.hold; b.duckAt = this.t + DUCK.hold + DUCK.rest; b.tally.ducked++; this.say('cok', { id: b.id, n: standing(b) }); this.fire('coken', b);
  }
  move(b) {
    const { town, t } = this, { fx } = b, was = b.seg; let inp = b.input; const press = (inp.boost ? 1 : 0) | (inp.horn ? 2 : 0), fresh = press & ~b.keys; b.keys = press;
    if (fresh & 1) this.act(b); if ((fresh & 2 || fx.stuck > 0) && t - b.hornAt > (fx.stuck > 0 ? 0.7 : 0.9)) this.horn(b);
    for (const k of FX) if (k === 'seen' || k === 'turbo' || k === 'held') fx[k] = max(0, fx[k] - TICK); // gerisini drive azaltır
    if (b.duck > 0) { b.duck = max(0, b.duck - TICK); if (!b.duck) this.say('kalk', { id: b.id }); }
    if (fx.held > 0) inp = { gas: false, brake: b.f > 6, steer: 0 }; b.pace = (b.cop ? PACE.cop : PACE.bus) * (b.skill ?? 1) * (fx.turbo > 0 ? PACE.turbo / PACE.bus : 1);
    drive(b, inp); b.gas = inp.gas; b.brake = inp.brake; if (fx.held > 0 && abs(b.f) < 8) b.vx = b.vy = 0;
    const hit = wall(b, town); if (hit > 70 && t - (b.wallAt ?? -9) > 0.25) { b.wallAt = t; this.say('wall', { id: b.id, v: hit, x: b.hx, y: b.hy }); } b.scrape = hit > 4;
    const q = this.locate(b), plaza = hypot(b.x - ISLE.x, b.y - ISLE.y) < 290;
    if (q.seg && q.seg.st.alley && was && !was.st.alley && b.f > 60 && q.d < -20) this.fire('sokak', b); if (plaza && !b.plaza) this.fire('meydan', b); b.plaza = plaza;
    if (t < 0) return; this.junk(b); if (!b.cop) { this.board(b); this.check(b); }
  }
  // Hangi sokakta, ortasından ne kadar yanda; meydanda yol yönü yoktur
  locate(b) { const q = this.town.near(b.x, b.y, (b.spot ??= {}), b.a); b.seg = q.seg; b.off = q.off ?? 0; b.half = q.seg?.st.half ?? 76; b.ra = hypot(b.x - ISLE.x, b.y - ISLE.y) < 290 ? undefined : q.a; b.walk = q.edge > 2 && !(b.fx.air > 0); return q; }
  horn(b) {
    b.hornAt = this.t; this.say('horn', { id: b.id }); const c = cos(b.a), s = sin(b.a);
    for (const o of this.cars) { if (o.mode !== 'lane') continue; const dx = o.x - b.x, dy = o.y - b.y, ahead = dx * c + dy * s; if (ahead > 20 && ahead < 560 && abs(dy * c - dx * s) < 64) o.aside = 2.6; } this.fire('korna', b);
  }
  // Kaldırımdaki eşya: devrilir, biraz yavaşlatır
  junk(b) {
    if (b.fx.air > 0 || b.fx.ghost > 0) return; const gx = floor(b.x / 300), gy = floor(b.y / 300), c = cos(b.a), s = sin(b.a);
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const q of this.piles.get((gx + i) * 64 + gy + j) ?? []) {
      if (this.gone(q)) continue; const dx = q.x - b.x, dy = q.y - b.y; if (abs(dx * c + dy * s) > 44 + q.r || abs(dy * c - dx * s) > 21 + q.r) continue;
      this.topple(b, q); b.vx *= 1 - q.drag; b.vy *= 1 - q.drag; this.say('smash', { id: b.id, prop: q.id, x: q.x, y: q.y, vx: b.vx, vy: b.vy }); this.fire('deviren', b);
    }
  }
  gone(q) { return this.wreck.has(q.id); }
  topple(b, q) { this.wreck.add(q.id); }

  // --- trafik -----------------------------------------------------------------------------------------

  traffic() {
    const { rng } = this, { loops } = this.town, all = loops.reduce((a, l) => a + l.len, 0); let id = 0;
    loops.forEach((l, k) => { const n = max(1, Math.round((CARS * l.len) / all)); for (let i = 0; i < n; i++) { const kind = ['sedan', 'taksi', 'taksi', 'sedan', 'kamyonet'][floor(rng() * 5)], c = body(kind, 0, 0, 0); this.cars.push(Object.assign(c, { id: id++, ring: k, s: ((i + rng() * 0.6) * l.len) / n, mode: 'lane', off: 0, aside: 0, cruise: 150 + rng() * 60, v: 150, calm: 0, wait: 0, bold: 0, hue: floor(rng() * 8), da: 0 })); this.place(c); for (let k = 0; k < 9 && this.rides.some((b) => hypot(b.x - c.x, b.y - c.y) < 300); k++) { c.s = (c.s + 110) % l.len; this.place(c); } } });
  }
  place(c) { const p = this.town.loops[c.ring].at(c.s, c.off); c.x = p.x; c.y = p.y; c.a = p.a + c.da; c.vx = cos(p.a) * c.v; c.vy = sin(p.a) * c.v; c.w = 0; }
  moveCars() {
    const dt = TICK, { town } = this;
    for (const c of this.cars) {
      if (c.mode === 'lane') {
        // Önünde duran ya da yoluna giren varsa yavaşlar; uzun beklerse yavaşça geçer
        const look = town.loops[c.ring].at(c.s + 46 + c.v * 0.35, c.off), cc = cos(c.a), ss = sin(c.a); let gap = 400;
        if ((this.tick + c.id) % 4 === 0 || c.gap === undefined) {
          for (const list of [this.rides, this.cars]) for (const o of list) { if (o === c || (o.fx?.ghost > 0)) continue; const dx = o.x - c.x, dy = o.y - c.y; if (abs(dx) > 260 || abs(dy) > 260) continue; const ahead = dx * cc + dy * ss, side = abs(dy * cc - dx * ss); if (ahead > 0 && side < 40 && ahead < 240) gap = min(gap, ahead - (c.len + o.len) / 2); else if (hypot(o.x - look.x, o.y - look.y) < 46 && ahead > -10) gap = min(gap, 24); }
          c.gap = gap;
        }
        const want = c.bold > 0 ? 70 : min(c.cruise, max(0, c.gap - 26) * 2.2); if (c.bold > 0) c.bold -= dt; c.v += max(-620 * dt, min(150 * dt, want - c.v)); c.wait = c.v < 6 ? c.wait + dt : 0; if (c.wait > 2.2 + (c.id % 5) * 0.4) { c.bold = 1.2; c.wait = 0; }
        if (c.aside > 0) c.aside -= dt; const to = c.aside > 0 ? 30 : 0, go = 80 * min(1, c.v / 100 + 0.3) * dt; c.off += max(-go, min(go, to - c.off)); c.da -= max(-2 * dt, min(2 * dt, c.da)); c.s = (c.s + c.v * dt) % town.loops[c.ring].len; this.place(c);
      } else {
        const q = cos(c.a), z = sin(c.a), f = (c.vx * q + c.vy * z) * exp(-1.3 * dt), l = (c.vy * q - c.vx * z) * exp(-3 * dt); c.vx = f * q - l * z; c.vy = f * z + l * q; c.w *= exp(-2.4 * dt); c.a += c.w * dt; c.x += c.vx * dt; c.y += c.vy * dt; wall(c, town); c.calm = hypot(c.vx, c.vy) < 24 ? c.calm + dt : 0;
        if (c.calm > 1) this.settle(c);
      }
    }
  }
  // Çarpılıp duran araç şeridine döner; uzağa savrulduysa görünmeyen bir yerden yeniden başlar
  settle(c) {
    const l = this.town.loops[c.ring], q = l.find(c.x, c.y);
    if (q.d < 52) { const p = l.at(q.s), off = (c.y - p.y) * cos(p.a) - (c.x - p.x) * sin(p.a), da = wrap(c.a - p.a); if (abs(da) < 1.3) { Object.assign(c, { mode: 'lane', s: q.s, off, da, v: 0, calm: 0, wait: 0 }); return; } }
    if (this.rides.some((b) => hypot(b.x - c.x, b.y - c.y) < 1150)) { c.calm = 0.5; return; }
    for (let k = 0; k < 12; k++) { const s = this.rng() * l.len, p = l.at(s); if (this.rides.some((b) => hypot(b.x - p.x, b.y - p.y) < 1150) || this.cars.some((o) => o !== c && hypot(o.x - p.x, o.y - p.y) < 180)) continue; Object.assign(c, { mode: 'lane', s, off: 0, da: 0, v: c.cruise, calm: 0, wait: 0 }); this.place(c); return; } c.calm = 0.5;
  }

  // --- çarpışmalar -------------------------------------------------------------------------------------

  collide() {
    const { t, rides } = this, soft = (b) => b.fx.ghost > 0 || b.fx.air > 0;
    for (let i = 0; i < rides.length; i++) for (let j = i + 1; j < rides.length; j++) {
      const a = rides[i], b = rides[j]; if (soft(a) || soft(b)) continue; const va = a.vx, wa = a.vy, vb = b.vx, wb = b.vy, hit = clash(a, b); if (!hit || hit.v < 60) continue;
      if (t - (a.bumpAt ?? -9) > 0.15 || hit.v > 200) { a.bumpAt = t; this.say('bump', { id: a.id, other: b.id, v: hit.v, x: hit.x, y: hit.y }); } if (hit.v < 200) continue;
      const push = va * hit.nx + wa * hit.ny, pull = -(vb * hit.nx + wb * hit.ny), [who, whom] = push > pull ? [a, b] : [b, a]; if (t < (whom.bruise ?? -9)) continue;
      whom.bruise = t + 1.5; who.bruise = max(who.bruise ?? -9, t + 0.5); this.fire('carpan', who); this.fire('carpilan', whom); if (!who.cop && !whom.cop) this.flee(whom, who); // zabıta yolcu kapmaz
    }
    for (const b of rides) for (const o of this.cars) {
      if (abs(o.x - b.x) > 140 || abs(o.y - b.y) > 140 || soft(b)) continue; const hit = clash(b, o); if (!hit) continue;
      if (hit.v > 55) { if (o.mode === 'lane') { o.mode = 'loose'; o.calm = 0; } if (t - b.hitAt > 0.3 || hit.v > 260) this.say('crash', { id: b.id, car: o.id, v: hit.v, x: hit.x, y: hit.y }); if (t - b.hitAt > 0.8 && hit.v > 120) { b.tally.crash++; this.fire('kaza', b); } b.hitAt = t; } else if (o.mode === 'lane') o.v *= 0.92;
    }
    for (const a of this.cars) if (a.mode === 'loose') for (const o of this.cars) { if (o === a || (o.mode === 'loose' && o.id < a.id) || abs(o.x - a.x) > 150 || abs(o.y - a.y) > 150) continue; const hit = clash(a, o); if (hit && hit.v > 70 && o.mode === 'lane') { o.mode = 'loose'; o.calm = 0; } }
  }

  // --- yasalar -----------------------------------------------------------------------------------------

  fire(who, b) {
    if (this.t < 0 || this.over) return;
    for (const r of this.rules) { const key = `${r.id}~${b.id}`; if (r.who !== who || (this.told.get(key) ?? -9) > this.t) continue; this.told.set(key, this.t + 4 + (REST[r.what] ?? 0)); this.say('law', { rule: r.id, id: b.id, what: r.what, x: b.x, y: b.y }); this.apply(r.what, b); } // etki bitince bir süre rahat
  }
  apply(what, b) {
    const { fx } = b, k = this.power > 1 ? 1.6 : 1, sec = (name, s) => { fx[name] = max(fx[name], s * k); };
    if (what === 'kayar') sec('slick', 3); else if (what === 'ters') sec('flip', 3); else if (what === 'far') sec('dark', 6); else if (what === 'lastik') sec('flat', 4); else if (what === 'belli') { sec('seen', 8); this.say('belli', { id: b.id }); }
    else if (what === 'firlar') fx.air = 0.95; else if (what === 'dev') sec('giant', 5); else if (what === 'hayalet') sec('ghost', 4); else if (what === 'turbo') sec('turbo', 4); else if (what === 'takilir') sec('stuck', 5); else if (what === 'donar') sec('held', 1);
    else if (what === 'iner') { if (b.cop) { const n = min(b.cash, 20); b.cash -= n; this.say('dustu', { id: b.id, pay: n }); } else for (let i = 0; i < 2 * k; i++) this.flee(b); }
    else if (what === 'isinlanir') { const free = this.stops.filter((q) => hypot(q.x - b.x, q.y - b.y) > 700 && !this.rides.some((o) => o !== b && hypot(o.x - q.x, o.y - q.y) < 260)), q = free[floor(this.rng() * free.length)]; if (!q) return; const p = this.town.on(q.seg, this.along(q), 38); this.say('isin', { id: b.id, x: b.x, y: b.y, X: p.x, Y: p.y }); Object.assign(b, { x: p.x, y: p.y, a: p.a, vx: 0, vy: 0, w: 0, f: 0, ring: 0 }); }
  }

  // --- gece ----------------------------------------------------------------------------------------------

  // Kasası dolu olan önde; eşitlikte zabıta geride sayılmaz, sıra korunur
  result() { return [...this.rides].sort((a, b) => b.cash - a.cash || a.i - b.i).map((b, i) => ({ id: b.id, name: b.name, color: b.color, bot: b.bot, cop: b.cop, place: i + 1, cash: b.cash, left: b.riders.length, tally: b.tally })); }
  step() {
    this.t += TICK; this.tick++; if (this.over) return; if (this.t < 0) { this.moveCars(); return; }
    for (const d of this.wheels) d.b.input = d.think();
    this.moveCars(); for (const b of this.rides) this.move(b); this.collide(); this.tail(); this.refill(); for (const g of this.gates) if (this.t > g.until) this.lift(g);
    if (!this.late && this.t > this.night - LAST) { this.late = true; this.say('son', {}); }
    if (this.t >= this.night) { this.over = this.result(); this.say('over', {}); }
  }
}

// Kaldırımdaki eşya: ara sokaklarda tezgâh ve kasa, caddelerde masa, sandalye, saksı
const KINDS = { kutu: [13, 0.03], sandalye: [10, 0.02], masa: [18, 0.05], kasa: [15, 0.04], tezgah: [28, 0.12], karpuz: [22, 0.08], koni: [9, 0.02], saksi: [13, 0.03] };
export function things(town, rng) {
  const out = [], add = (kind, x, y, a) => out.push({ id: out.length, kind, x, y, a, r: KINDS[kind][0], drag: KINDS[kind][1], tone: floor(rng() * 5) });
  for (const g of town.segs) {
    const { half, alley } = g.st, set = alley ? ['tezgah', 'kasa', 'kasa', 'karpuz', 'masa'] : g.st.name === 'Sahil Yolu' ? ['sandalye', 'saksi', 'masa', 'sandalye'] : ['kutu', 'saksi', 'masa', 'sandalye', 'kasa'];
    for (let u = 230 + rng() * 120; u < g.len - 230; u += (alley ? 150 : 190) + rng() * 170) {
      const side = rng() < 0.5 ? 1 : -1, p = town.on(g, u, side * (alley ? half - 17 - rng() * 5 : half + 15 + rng() * 8)); if (town.stops.some((q) => hypot(q.x - p.x, q.y - p.y) < 240) || hypot(p.x - ISLE.x, p.y - ISLE.y) < 330) continue;
      add(set[floor(rng() * set.length)], p.x, p.y, g.a); if (!alley && rng() < 0.5) { const q = town.on(g, u + 34, side * (half + 18)); add('sandalye', q.x, q.y, g.a); }
    }
  }
  return out;
}
