// Bir sefer: dolmuşlar, trafik, ışıklar, tren, yolcular ve yasalar. Saniyede 60 adım; çizim ve ses buradan çıkan olaylara bakar.
import { LANE, LINES, Road, dice } from './road.js';
import { BOOST, EFFECTS, SEATS, TANK, TICK, body, clash, drive, speedOf, wall } from './bus.js';
import { CLOSING, FARE, PRIZE } from './rules.js';
import { Driver } from './driver.js';

const { sin, cos, exp, min, max, abs, floor, hypot, atan2, sqrt, PI } = Math;
export const COUNT = 3.6, ZONE = 165, SLOW = 265, CREW = 5; // geri sayım (sn); durağın boyu, kapının açıldığı hız, durakta bekleyen
export const JUNCTION = 178, GATE = 150; // dur çizgisinin kavşağa ve raylara uzaklığı
const LAMP = { span: 15, yellow: 8.4, red: 9.4 }, TRAIN = { span: 18, pass: 3.2, len: 1240, v: 1250, from: -1000 };
const DENSE = { sanayi: 0.7, bulvar: 1.15, carsi: 0.75, istasyon: 0.9, kopru: 1.2, sahil: 0.85, iskele: 0.55 };
const REST = { kayar: 3, ters: 3, far: 6, lastik: 4, dev: 5, hayalet: 4, fren: 5, takilir: 5 }; // yasa etkilerinin süresi
export const phaseOf = (t, i) => (((t + 60 + i * 4.7) % LAMP.span) + LAMP.span) % LAMP.span;
export const lampOf = (t, i) => { const p = phaseOf(t, i); return p < LAMP.yellow ? 'green' : p < LAMP.red ? 'yellow' : 'red'; };
export const trainOf = (t) => { const p = (((t + 7) % TRAIN.span) + TRAIN.span) % TRAIN.span, head = TRAIN.from + (p - TRAIN.pass) * TRAIN.v, gone = TRAIN.pass + (TRAIN.len - 2 * TRAIN.from) / TRAIN.v; return { closed: p < gone, on: p >= TRAIN.pass && p < gone, head, tail: head - TRAIN.len, p }; };

export class Race {
  // crew: [{ id, name, color, bot }] ızgara sırasıyla. rules: [{ id, who, what, owner }]
  constructor({ line = 'sahil', crew, rules = [], seed = 1, power = 1, start = COUNT } = {}) {
    Object.assign(this, { road: roadOf(line), rng: dice(seed), t: -start, tick: 0, events: [], rules, power, arrived: 0, closeAt: null, over: null, broken: 0, wreck: new Set() });
    const { road } = this;
    this.buses = crew.map((c, i) => {
      const row = floor(i / 4), p = road.at(road.grid0 - row * 150 - (i % 4) * 22, [31, 93, -31, -93][i % 4]);
      return Object.assign(body('dolmus', p.x, p.y, p.a), { ...c, i, load: 0, riders: [], tank: 1, boost: 0, cash: 0, prize: 0, s: road.grid0 - row * 150, off: 0, main: true, place: i + 1, done: null, doorAt: 0, hornAt: -9, hitAt: -9, safe: 0, past: new Map(), told: new Map(), input: { gas: false, brake: false, steer: 0 }, keys: 0, fx: Object.fromEntries(EFFECTS.map((k) => [k, 0])), tally: { boarded: 0, dropped: 0, missed: 0, grabbed: 0, lost: 0, close: 0, crash: 0, red: 0 } });
    });
    this.byId = new Map(this.buses.map((b) => [b.id, b]));
    this.drivers = this.buses.filter((b) => b.bot).map((b) => new Driver(this, b, dice(seed * 31 + b.id * 7)));
    this.stops = road.stops.map((q) => ({ ...q, folk: q.last ? [] : Array.from({ length: CREW }, () => this.person(q.i)), more: 0 }));
    this.cars = []; this.traffic();
    this.props = props(road, dice(seed * 17 + 3));
    this.piles = new Map(); this.props.forEach((q) => { const k = `${floor(q.x / 300)},${floor(q.y / 300)}`; this.piles.set(k, [...(this.piles.get(k) ?? []), q]); });
  }

  say(type, more) { this.events.push({ type, ...more }); }
  // Yolcu: skin görünüşü, to ineceği durak
  person(from) { const { rng } = this, left = this.road.stops.length - 1 - from; return { skin: floor(rng() * 1e6), to: rng() < 0.62 && left > 1 ? from + 1 + floor(rng() * min(3, left - 1)) : this.road.stops.length - 1 }; }

  // --- trafik -------------------------------------------------------------------------------------

  traffic() {
    const { rng, road } = this;
    for (const dir of [1, -1]) for (let s = 1500 + rng() * 500; s < road.length - 1200;) {
      const p = road.at(s), kind = ((k) => (k < 0.42 ? 'sedan' : k < 0.74 ? 'taksi' : k < 0.91 ? 'kamyonet' : p.lanes > 1 ? 'otobus' : 'sedan'))(rng());
      this.addCar(kind, dir, s, floor(rng() * p.lanes));
      s += (470 + rng() * 620) / DENSE[p.zone];
    }
    road.lights.forEach((j, i) => { for (let k = 0; k < 4; k++) this.cars.push(Object.assign(body(k % 2 ? 'taksi' : 'sedan', 0, 0, 0), { id: this.cars.length, mode: 'gone', cross: { i, k, side: k % 2 ? 1 : -1 }, hue: floor(rng() * 8), v: 0, calm: 0, dir: 0, lane: 0, off: 0, s: j.s })); });
    this.lanes = [1, -1].map((dir) => this.cars.filter((c) => c.dir === dir));
  }
  addCar(kind, dir, s, lane) {
    const c = body(kind, 0, 0, 0); this.cars.push(Object.assign(c, { id: this.cars.length, mode: 'lane', dir, s, lane, off: dir * (LANE / 2 + LANE * lane), cruise: c.v * (0.9 + this.rng() * 0.2), v: c.v * 0.8, da: 0, aside: 0, calm: 0, hue: floor(this.rng() * 8) }));
  }
  laneOff(c) { const q = this.road.main.pts[min(this.road.main.pts.length - 1, floor((c.s / this.road.length) * this.road.main.pts.length))]; const edge = q.half - 24; return c.aside > 0 ? c.dir * min(edge, LANE / 2 + LANE * min(c.lane + 1, q.lanes - 1) + (c.lane >= q.lanes - 1 ? 26 : 0)) : c.dir * (LANE / 2 + LANE * min(c.lane, q.lanes - 1)); }

  moveCars() {
    const { road, t } = this, train = trainOf(t), dt = TICK;
    if (this.tick % 6 === 0) this.lanes.forEach((l, k) => l.sort((a, b) => (k ? b.s - a.s : a.s - b.s)));
    this.lanes.forEach((list, k) => { const dir = k ? -1 : 1; for (let i = 0; i < list.length; i++) {
      const c = list[i]; if (c.mode !== 'lane') continue;
      let gap = 600;
      for (let j = i + 1; j < list.length && j < i + 9; j++) { const o = list[j], d = (o.s - c.s) * dir - (o.len + c.len) / 2; if (d > gap) break; if (o.mode !== 'gone' && abs(o.off - c.off) < 40) { gap = min(gap, d); break; } }
      for (const b of this.buses) { const d = (b.s - c.s) * dir - (b.len + c.len) / 2; if (b.main && d > -30 && d < gap && abs(b.off - c.off) < 42) gap = max(0, d); }
      for (const j of road.lights) { const d = (j.s - dir * JUNCTION - c.s) * dir - c.len / 2, lamp = lampOf(t, j.i); if (d > -6 && d < gap && (lamp === 'red' || (lamp === 'yellow' && d > 90))) gap = max(0, d); }
      { const d = (road.rail.s - dir * GATE - c.s) * dir - c.len / 2; if (train.closed && d > -6 && d < gap) gap = max(0, d); }
      const want = min(c.cruise, sqrt(max(0, 2 * 330 * (gap - 14)))); c.v += max(-760 * dt, min(170 * dt, want - c.v)); c.v = max(0, c.v); c.gap = gap;
      c.s += c.v * dir * dt; if (c.aside > 0) c.aside -= dt;
      const to = this.laneOff(c), go = 95 * min(1, c.v / 110 + (c.aside > 0 ? 0.5 : 0.1)) * dt, was = c.off; c.off += max(-go, min(go, to - c.off));
      c.da -= max(-2 * dt, min(2 * dt, c.da)) * min(1, c.v / 90 + 0.15);
      const p = road.at(c.s, c.off); c.x = p.x; c.y = p.y; c.w = 0;
      c.a = p.a + (dir < 0 ? PI : 0) + c.da + (atan2(c.off - was, max(1.2, c.v * dt)) * 0.8 * dir); c.vx = cos(p.a) * c.v * dir; c.vy = sin(p.a) * c.v * dir;
      if (c.s > road.length - 780 || c.s < 760) this.move(c);
    } });
    for (const c of this.cars) {
      if (c.mode === 'loose') {
        const q = cos(c.a), z = sin(c.a), f = (c.vx * q + c.vy * z) * exp(-1.15 * dt), l = (c.vy * q - c.vx * z) * exp(-3 * dt);
        c.vx = f * q - l * z; c.vy = f * z + l * q; c.w *= exp(-2.4 * dt); c.a += c.w * dt; c.x += c.vx * dt; c.y += c.vy * dt; wall(c, road);
        c.calm = hypot(c.vx, c.vy) < 24 ? c.calm + dt : 0;
        if (c.calm > 1) { if (c.dir) this.settle(c); else { c.mode = 'wreck'; } }
      }
      if (c.cross) this.crossing(c);
    }
  }
  // Çarpılıp duran araç şeridine döner
  settle(c) {
    const q = this.road.near(c.x, c.y);
    if (!q.st?.main) { c.calm = 0.5; if (this.quiet(q.s ?? c.s)) this.move(c); return; }
    const a = q.a + (c.dir < 0 ? PI : 0); Object.assign(c, { mode: 'lane', s: q.s, off: q.off, v: 0, da: atan2(sin(c.a - a), cos(c.a - a)), lane: max(0, min(this.road.at(q.s).lanes - 1, floor(abs(q.off) / LANE))) });
  }
  quiet(s, r = 1900) { return !this.buses.some((b) => abs(b.s - s) < r); }
  // Hattın ucuna gelen, görünmeyen bir yerden yeniden başlar
  move(c) {
    for (let k = 0; k < 12; k++) { const s = 1300 + this.rng() * (this.road.length - 2600); if (this.quiet(s) && !this.cars.some((o) => o !== c && o.dir === c.dir && abs(o.s - s) < 190)) { const lanes = this.road.at(s).lanes; if (c.kind === 'otobus' && lanes < 2) continue; c.lane = floor(this.rng() * lanes); Object.assign(c, { mode: 'lane', s, off: c.dir * (LANE / 2 + LANE * c.lane), v: c.cruise * 0.8, da: 0, aside: 0, calm: 0 }); return; } }
    c.s = max(765, min(this.road.length - 785, c.s)); c.v = 0;
  }
  // Kırmızı yanarken yandan geçenler
  crossing(c) {
    const { i, k, side } = c.cross, j = this.road.lights[i], p = phaseOf(this.t, i) - LAMP.red - 0.5 - floor(k / 2) * 1.15 - (side > 0 ? 0.45 : 0), u = -1150 + p * 470;
    if (p < 0 || u > 1150) { if (c.mode !== 'gone' && (u > 1150 || p < -1) && c.mode === 'cross') c.mode = 'gone'; if (c.mode === 'wreck' && this.quiet(j.s, 1300)) c.mode = 'gone'; return; }
    if (c.mode !== 'cross' && c.mode !== 'gone') return;
    const rx = -sin(j.a), ry = cos(j.a), o = -side * 32; // yolun sağına doğru yön
    if (c.mode === 'gone' && u > -900) return;
    Object.assign(c, { mode: 'cross', x: j.x + rx * u * side + cos(j.a) * o, y: j.y + ry * u * side + sin(j.a) * o, a: j.a + (side * PI) / 2, vx: rx * side * 470, vy: ry * side * 470, w: 0, v: 470 });
  }

  // --- dolmuşlar -----------------------------------------------------------------------------------

  // keys: { gas, brake, steer, boost, horn }
  input(id, keys) { const b = this.byId.get(id); if (!b || b.bot) return; if (keys.gas && !b.input.gas) b.gasAt = this.t; b.input = keys; }
  // Sıkışan yolun ortasına konur
  back(id) { const b = this.byId.get(id); if (!b || b.done !== null || this.t < 1 || this.t - (b.backAt ?? -9) < 3) return; const p = this.road.at(b.s, 31); Object.assign(b, { x: p.x, y: p.y, a: p.a, vx: 0, vy: 0, w: 0, off: 31, main: true, backAt: this.t }); b.fx.spin = 0; b.fx.ghost = Math.max(b.fx.ghost, 1); this.say('back', { id }); }

  moveBus(b) {
    const { road, t } = this, { fx } = b, was = b.s, wasOff = b.off, wasMain = b.main;
    let inp = b.input;
    if (b.done !== null) inp = this.park(b);
    else {
      const press = (inp.boost ? 1 : 0) | (inp.horn ? 2 : 0), fresh = press & ~b.keys; b.keys = press;
      if (fresh & 1 && b.tank >= 1 && !(b.boost > 0)) { b.tank -= 1; b.boost = BOOST; this.say('boost', { id: b.id }); this.fire('gaz', b); }
      if ((fresh & 2 || fx.stuck > 0) && t - b.hornAt > (fx.stuck > 0 ? 0.7 : 0.9)) this.horn(b);
    }
    drive(b, inp); b.gas = inp.gas; b.brake = inp.brake;
    const hit = wall(b, road);
    if (hit > 70 && t - (b.wallAt ?? -9) > 0.25) { b.wallAt = t; this.say('wall', { id: b.id, v: hit, x: b.hx, y: b.hy }); }
    b.scrape = hit > 4;
    const q = road.near(b.x, b.y); if (!q.st) return;
    b.s = q.s; b.off = q.off; b.main = q.st.main; b.cut = q.st.id; b.zone = q.zone; b.half = q.half; b.ra = q.a;
    const walk = q.edge > 2 && !(fx.air > 0); if (walk && !b.walk && b.f > 120) { this.say('curb', { id: b.id }); this.fire('kaldirim', b); } b.walk = walk;
    if (b.done !== null) return;
    if (b.main && wasMain && wasOff >= -14 && b.off < -14) this.fire('karsi', b);
    if (b.main && wasMain) for (const j of road.lights) if (was < j.s - JUNCTION && b.s >= j.s - JUNCTION && lampOf(t, j.i) === 'red') { b.tally.red++; this.say('red', { id: b.id, i: j.i }); this.fire('kirmizi', b); }
    this.rail(b, was); this.junk(b); this.board(b);
    for (const r of b.riders) if (!r.sour && r.to < this.stops.length - 1 && b.s > this.stops[r.to].s + 420) { r.sour = true; b.tally.missed++; this.say('missed', { id: b.id, stop: r.to }); }
    if (b.main && b.s >= road.finish && t > 0) this.finish(b);
  }
  // Varan dolmuş kendi kendine yanaşır
  park(b) {
    const { road } = this, to = road.at(min(road.length - 30, b.s + 240), ((b.rank % 4) - 1.5) * 62), d = atan2(to.y - b.y, to.x - b.x) - b.a, turn = atan2(sin(d), cos(d)), left = road.length - 130 - b.rank * 42 - b.s;
    return { gas: left > 160 && b.f < 230, brake: b.f > sqrt(max(0, 2 * 500 * left)) || left < 12, steer: abs(b.f) < 20 ? 0 : max(-1, min(1, turn * 2.6)) };
  }

  horn(b) {
    b.hornAt = this.t; this.say('horn', { id: b.id });
    const c = cos(b.a), s = sin(b.a);
    for (const o of this.lanes[0]) { if (o.mode !== 'lane') continue; const dx = o.x - b.x, dy = o.y - b.y, ahead = dx * c + dy * s; if (ahead > 20 && ahead < 640 && abs(dy * c - dx * s) < 58) o.aside = 2.6; }
    this.fire('korna', b);
  }

  // Tren ve bariyer. Bariyer yalnızca gidiş yönünü kapatır; soldan dolanılır, ama tren beklemez
  rail(b, was) {
    const { rail } = this.road, train = trainOf(this.t), line = rail.s - GATE;
    if (b.main && train.closed && was < line && b.s >= line && b.off > -4 && !(b.fx.air > 0) && this.broken < this.t) { this.broken = this.t + 6; b.vx *= 0.55; b.vy *= 0.55; this.say('gate', { id: b.id, x: b.x, y: b.y }); }
    if (!train.on || b.fx.air > 0 || b.fx.ghost > 0) return;
    const c = cos(rail.a), s = sin(rail.a), dx = b.x - rail.x, dy = b.y - rail.y, along = dx * c + dy * s, side = dy * c - dx * s;
    if (abs(along) > 84 || side > train.head + 40 || side < train.tail - 40) return;
    const way = along + speedOf(b) * 0.02 >= 0 ? 1 : -1, push = way * 86 - along;
    b.x += c * push; b.y += s * push; b.vx = -s * 380 + c * way * 330; b.vy = c * 380 + s * way * 330; b.fx.spin = 1.25; b.whirl = way; b.hitAt = this.t;
    for (let n = Math.ceil(b.riders.length / 2); n > 0; n--) this.flee(b);
    this.say('train', { id: b.id, x: b.x, y: b.y });
  }

  // Kaldırımdaki ve kestirmedeki eşya: devrilir, biraz yavaşlatır
  junk(b) {
    const gx = floor(b.x / 300), gy = floor(b.y / 300), c = cos(b.a), s = sin(b.a);
    if (b.fx.air > 0 || b.fx.ghost > 0) return;
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const q of this.piles.get(`${gx + i},${gy + j}`) ?? []) {
      if (this.gone(q)) continue;
      const dx = q.x - b.x, dy = q.y - b.y, ahead = dx * c + dy * s, side = dy * c - dx * s; if (abs(ahead) > 46 + q.r || abs(side) > 22 + q.r) continue;
      this.topple(b, q); b.vx *= 1 - q.drag; b.vy *= 1 - q.drag; this.say('smash', { id: b.id, prop: q.id, kind: q.kind, x: q.x, y: q.y, vx: b.vx, vy: b.vy });
    }
  }

  gone(q) { return this.wreck.has(q.id); }
  topple(b, q) { this.wreck.add(q.id); }

  // --- yolcular ------------------------------------------------------------------------------------

  // Durağa yavaş yanaşanın kapısı açılır: önce ineceği yer burası olanlar iner, sonra bekleyenler biner
  board(b) {
    const { t } = this, stop = this.stops.find((q) => abs(b.s - q.s) < ZONE + 40 && !q.last); b.at = null; b.door = false;
    if (!stop || !b.main || b.off < 0 || abs(b.s - stop.s) > ZONE) return;
    b.at = stop.i;
    if (abs(b.f) > SLOW || b.fx.spin > 0) return;
    const out = b.riders.findIndex((r) => r.to === stop.i && !r.sour), room = b.riders.length < SEATS && stop.folk.length;
    b.door = out >= 0 || !!room; if (!b.door || t < b.doorAt) return;
    b.doorAt = t + 0.2;
    if (out >= 0) { const [r] = b.riders.splice(out, 1); b.cash += FARE.stop; b.tally.dropped++; this.say('drop', { id: b.id, stop: stop.i, skin: r.skin, pay: FARE.stop }); this.fire('indiren', b); }
    else { const r = stop.folk.shift(); b.riders.push(r); b.tally.boarded++; this.say('board', { id: b.id, stop: stop.i, skin: r.skin, n: stop.folk.length }); this.fire('yolcu', b); }
    b.load = b.riders.length;
  }
  refill() { for (const q of this.stops) if (!q.last && q.folk.length < CREW && (q.more += TICK) > 3.2) { q.more = 0; q.folk.push(this.person(q.i)); this.say('wait', { stop: q.i }); } }
  // Yolcu kaçar ya da vurana geçer
  flee(b, to = null) {
    const r = b.riders.pop(); if (!r) return false;
    b.load = b.riders.length; b.tally.lost++;
    if (to && to.riders.length < SEATS) { to.riders.push(r); to.load = to.riders.length; to.tally.grabbed++; this.say('grab', { from: b.id, id: to.id, skin: r.skin }); this.fire('yolcu', to); } else this.say('flee', { id: b.id, skin: r.skin });
    return true;
  }

  // --- çarpışmalar -----------------------------------------------------------------------------------

  collide() {
    const { t } = this, soft = (b) => b.fx.ghost > 0 || b.fx.air > 0;
    for (let i = 0; i < this.buses.length; i++) for (let j = i + 1; j < this.buses.length; j++) {
      const a = this.buses[i], b = this.buses[j]; if (soft(a) || soft(b) || (a.done !== null && b.done !== null)) continue;
      const va = a.vx, wa = a.vy, vb = b.vx, wb = b.vy, hit = clash(a, b); if (!hit || hit.v < 60) continue;
      if (t - (a.bumpAt ?? -9) > 0.15 || hit.v > 200) { a.bumpAt = t; this.say('bump', { id: a.id, other: b.id, v: hit.v, x: hit.x, y: hit.y }); }
      if (hit.v < 210) continue;
      const push = va * hit.nx + wa * hit.ny, pull = -(vb * hit.nx + wb * hit.ny), [who, whom] = push > pull ? [a, b] : [b, a];
      if (t < whom.safe) continue;
      whom.safe = t + 1.3; who.safe = max(who.safe, t + 0.5); whom.hitAt = t;
      this.fire('carpan', who, whom); this.fire('carpilan', whom, who); this.flee(whom, who);
    }
    for (const b of this.buses) {
      const c = cos(b.a), s = sin(b.a), free = b.done === null; b.draft = false;
      for (const o of this.cars) {
        if (o.mode === 'gone') continue;
        const dx = o.x - b.x, dy = o.y - b.y; if (abs(dx) > 330 || abs(dy) > 330) { continue; }
        const ahead = dx * c + dy * s, side = dy * c - dx * s;
        if (free && ahead > 60 && ahead < 300 && abs(side) < 30 && o.wide > 40 && o.mode === 'lane' && o.dir > 0 && b.f > 280) b.draft = true;
        const last = b.past.get(o.id); b.past.set(o.id, ahead);
        const hit = soft(b) ? null : clash(b, o);
        if (hit && hit.v > 55) {
          if (o.mode !== 'loose') { o.mode = 'loose'; o.calm = 0; }
          if (t - b.hitAt > 0.3 || hit.v > 260) this.say('crash', { id: b.id, car: o.id, v: hit.v, x: hit.x, y: hit.y });
          if (t - b.hitAt > 0.8 && hit.v > 130) { b.tally.crash++; this.fire('kaza', b); }
          b.hitAt = t;
        } else if (hit && o.mode === 'lane') { o.v *= 0.92; b.hitAt = t; }
        // Sıyrılmak: dibinden hızla geçmek gaz doldurur, karşıdan gelen daha çok
        else if (free && last > 0 && ahead <= 0 && abs(side) < 30 + (b.wide + o.wide) / 2 && b.f > 260 && t - b.hitAt > 0.5) {
          const rel = b.f - (o.vx * c + o.vy * s); if (rel < 110) continue;
          const k = rel > b.f ? 0.5 : 0.34; b.tank = min(TANK, b.tank + k); b.tally.close++; this.say('close', { id: b.id, x: o.x, y: o.y, side: side > 0 ? 1 : -1, k }); this.fire('siyrilan', b);
        }
      }
      if (free) for (const o of this.buses) { if (o === b) continue; const dx = o.x - b.x, dy = o.y - b.y, ahead = dx * c + dy * s; if (ahead > 60 && ahead < 320 && abs(dy * c - dx * s) < 30 && b.f > 280) b.draft = true; }
      if (b.draft) b.tank = min(TANK, b.tank + 0.14 * TICK);
    }
    // Savrulan araç önündekilere de çarpar
    for (const a of this.cars) if (a.mode === 'loose') for (const o of this.cars) {
      if (o === a || o.mode === 'gone' || (o.mode === 'loose' && o.id < a.id) || abs(o.x - a.x) > 170 || abs(o.y - a.y) > 170) continue;
      const hit = clash(a, o); if (hit && hit.v > 70 && o.mode !== 'loose') { o.mode = 'loose'; o.calm = 0; this.say('crash', { id: null, car: o.id, v: hit.v, x: hit.x, y: hit.y }); }
    }
  }

  // --- yasalar -------------------------------------------------------------------------------------

  fire(who, b, other = null) {
    if (this.t < 0 || b.done !== null) return;
    for (const r of this.rules) {
      if (r.who !== who || (b.told.get(r) ?? -9) > this.t) continue;
      b.told.set(r, this.t + 4 + (REST[r.what] ?? 0)); // etki bitince bir süre rahat
      this.say('law', { rule: r.id, id: b.id, what: r.what, x: b.x, y: b.y }); this.apply(r.what, b, other);
    }
  }
  apply(what, b) {
    const { fx } = b, k = this.power > 1 ? 1.6 : 1, sec = (name, s) => { fx[name] = max(fx[name], s * k); };
    if (what === 'kayar') sec('slick', 3); else if (what === 'ters') sec('flip', 3); else if (what === 'far') sec('dark', 6); else if (what === 'lastik') sec('flat', 4);
    else if (what === 'gazdolar') b.tank = TANK; else if (what === 'iner') this.flee(b); else if (what === 'firlar') fx.air = 0.95; else if (what === 'dev') sec('giant', 5);
    else if (what === 'hayalet') sec('ghost', 4); else if (what === 'fren') sec('loose', 5); else if (what === 'takilir') sec('stuck', 5);
    else if (what === 'yerdeg') { const o = this.buses.find((q) => q.place === b.place - 1 && q.done === null); if (!o) return; for (const f of ['x', 'y', 'a', 'vx', 'vy', 'w', 's', 'off', 'main']) [b[f], o[f]] = [o[f], b[f]]; b.past.clear(); o.past.clear(); this.say('swap', { id: b.id, other: o.id }); }
  }

  // --- sıra ve bitiş --------------------------------------------------------------------------------

  rank() {
    const list = [...this.buses].sort((a, b) => (a.done !== null || b.done !== null ? (a.rank ?? 99) - (b.rank ?? 99) : b.s - a.s)), old = this.first;
    list.forEach((b, i) => { b.place = i + 1; }); this.first = list[0];
    if (old && old !== this.first && this.t > 5 && this.first.done === null) { this.say('lead', { id: this.first.id }); this.fire('lider', this.first); }
    return list;
  }
  finish(b) {
    b.done = this.t; b.rank = ++this.arrived; b.boost = 0; for (const k of EFFECTS) b.fx[k] = 0;
    b.prize = PRIZE[b.rank - 1] ?? 0; b.home = b.riders.reduce((a, r) => a + (r.sour ? FARE.sour : FARE.end), 0); b.cash += b.home;
    this.closeAt ??= this.t + CLOSING; this.say('finish', { id: b.id, rank: b.rank });
  }
  result() {
    return this.rank().map((b, i) => ({ id: b.id, name: b.name, color: b.color, bot: b.bot, place: i + 1, time: b.done, prize: PRIZE[i] ?? 0, fares: b.cash, total: (PRIZE[i] ?? 0) + b.cash, tally: b.tally }));
  }

  step() {
    this.t += TICK; this.tick++;
    if (this.over) return;
    if (this.t < 0) { this.moveCars(); return; }
    if (!this.off) { this.off = true; for (const b of this.buses) if (b.bot ? this.rng() < 0.3 : b.input.gas && b.gasAt > -0.45) { b.boost = 0.7; this.say('boost', { id: b.id, launch: true }); } } // yeşille birlikte basan fırlar
    for (const d of this.drivers) if (d.b.done === null) d.b.input = d.think();
    this.moveCars();
    for (const b of this.buses) this.moveBus(b);
    this.collide(); this.refill(); this.rank();
    if (this.arrived === this.buses.length || (this.closeAt !== null && this.t >= this.closeAt)) { this.over = this.result(); this.say('over', {}); }
  }
}

const roads = new Map();
export function roadOf(line) { if (!roads.has(line)) roads.set(line, new Road(LINES[line])); return roads.get(line); }

// Devrilen eşya: kaldırımda çöp kutusu, sandalye, masa; kestirmelerde tezgâh ve kasa
const KINDS = { kutu: [13, 0.03], sandalye: [10, 0.02], masa: [18, 0.06], kasa: [15, 0.05], tezgah: [30, 0.16], karpuz: [22, 0.1], koni: [9, 0.02], saksi: [13, 0.04] };
export function props(road, rng) {
  const out = [], add = (kind, x, y, a) => out.push({ id: out.length, kind, x, y, a, r: KINDS[kind][0], drag: KINDS[kind][1], tone: floor(rng() * 5) });
  const near = (s) => road.stops.some((q) => abs(q.s - s) < 260) || road.lights.some((q) => abs(q.s - s) < 260) || abs(road.rail.s - s) < 220;
  for (let s = 900; s < road.length - 900; s += 190 + rng() * 260) {
    const p = road.at(s); if (p.zone === 'kopru' || near(s)) continue;
    for (const side of [-1, 1]) {
      if (rng() < (p.zone === 'carsi' ? 0.15 : 0.45)) continue;
      const set = p.zone === 'carsi' ? ['masa', 'sandalye', 'sandalye', 'kasa', 'saksi'] : p.zone === 'sahil' ? ['sandalye', 'saksi', 'masa'] : p.zone === 'sanayi' ? ['kasa', 'koni', 'kutu'] : ['kutu', 'saksi', 'masa', 'sandalye'];
      for (let k = 0, n = 1 + floor(rng() * 3); k < n; k++) { const q = road.at(s + k * 34, side * (p.half + 20 + rng() * 12)); add(set[floor(rng() * set.length)], q.x, q.y, rng() * 6); }
    }
  }
  for (const st of road.strips.slice(1)) for (let i = 9; i < st.pts.length - 8; i += 4 + floor(rng() * 4)) {
    const p = st.pts[i], side = rng() < 0.5 ? 1 : -1, off = side * (p.half - 18 - rng() * 14), kind = ['tezgah', 'karpuz', 'kasa', 'kasa', 'masa'][floor(rng() * 5)];
    if (abs(p.s - st.from) < 420 || abs(st.to - p.s) < 420) continue;
    add(kind, p.x - sin(p.a) * off, p.y + cos(p.a) * off, p.a);
  }
  return out;
}
