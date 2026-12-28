// Bir yarış: üç tur, altı dolmuş, yolda birikmiş parçalar. Saniyede 60 adım; çizim ve ses buradan çıkan olaylara bakar.
// Sürüş, duvar ve çarpışma SON DURAK'ın kodudur (public/durak/bus.js).
import { dice } from '../../public/durak/road.js';
import { BOOST, EFFECTS, TICK, body, clash, drive, wall } from '../../public/durak/bus.js';
import { PRIZE } from '../../public/durak/rules.js';
import { Loop } from './loop.js';
import { Pilot } from './pilot.js';
import { cones, fuel, pass } from './works.js';
const { sin, cos, max, abs, floor } = Math;

export const LAPS = 3, RACES = 5, COUNT = 3.6, CLOSING = 20;
export const ROAD = new Loop();

export class Race {
  // crew: [{ id, name, color, bot, mine }] ızgara sırasıyla. works: yoldaki parçalar, yarıştan yarışa kalır
  constructor({ crew, works = [], seed = 1, clock = 0, start = COUNT, laps = LAPS }) {
    Object.assign(this, { road: ROAD, rng: dice(seed), works, clock, laps, t: -start, tick: 0, events: [], cars: [], arrived: 0, closeAt: null, over: null, props: cones(ROAD, works), wreck: new Set() }); const { road } = this;
    this.buses = crew.map((c, i) => {
      const run = -90 - floor(i / 3) * 140 - (i % 3) * 26, off = [-84, 0, 84][i % 3], p = road.at(run, off);
      return Object.assign(body('dolmus', p.x, p.y, p.a), { ...c, i, run, off, s: road.mod(run), half: p.half, zone: p.zone, ra: p.a, main: true, load: 0, riders: [], tank: 1, boost: 0, place: i + 1, done: null, lift: 0, flight: 0.95, from: 0, input: { gas: false, brake: false, steer: 0 }, keys: 0, hornAt: -9, free: new Map(), lately: new Map(), lost: 0, falls: 0, fx: Object.fromEntries(EFFECTS.map((k) => [k, 0])) });
    });
    this.byId = new Map(this.buses.map((b) => [b.id, b])); this.pilots = new Map(this.buses.map((b) => [b, new Pilot(this, b, dice(seed * 31 + b.id * 7))]));
  }
  say(type, more) { this.events.push({ type, ...more }); }
  note(what, b, p) { this.say('is', { what, id: b.id, work: p, x: b.x, y: b.y }); }
  // Parçaya yakalandı; sondaki dökümde sayılır
  caught(b, p, what) { if (b.done === null) { p.caught = (p.caught ?? 0) + 1; b.falls++; } this.note(what, b, p); }
  // Parçanın ustalık isteyen yerinden geçti: gazı dolar
  skill(b, k, p, word) { if (b.done !== null) return; fuel(b, k); this.say('usta', { id: b.id, word, work: p }); }
  thud(b, v) { if (this.t - (b.thudAt ?? -9) < 0.25) return; b.thudAt = this.t; this.say('wall', { id: b.id, v, x: b.hx ?? b.x, y: b.hy ?? b.y }); }

  // keys: { gas, brake, steer, boost, horn }
  input(id, keys) { const b = this.byId.get(id); if (!b || b.bot) return; if (keys.gas && !b.input.gas) b.gasAt = this.t; b.input = keys; }
  // Sıkışan yolun ortasına konur; parçanın içindeyse önüne
  back(id) {
    const b = this.byId.get(id); if (!b || b.done !== null || this.t < 1 || this.t - (b.backAt ?? -9) < 2) return; const near = this.works.find((p) => abs(this.road.gap(p.s, b.s)) < 170);
    if (near) b.run -= max(0, this.road.gap(near.s, b.s) + 210); const p = this.road.at(b.run); Object.assign(b, { x: p.x, y: p.y, a: p.a, vx: 0, vy: 0, w: 0, f: 0, off: 0, s: p.s, ra: p.a, backAt: this.t, lost: 0, up: null, lift: 0 }); b.fx.spin = b.fx.air = 0; b.fx.ghost = max(b.fx.ghost, 1); this.say('back', { id });
  }

  move(b) {
    const { road, t } = this, { fx } = b, inp = b.input, flew = fx.air > 0;
    const press = (inp.boost ? 1 : 0) | (inp.horn ? 2 : 0), fresh = press & ~b.keys; b.keys = press;
    if (fresh & 1 && b.tank >= 1 && !(b.boost > 0) && b.done === null) { b.tank -= 1; b.boost = BOOST; this.say('boost', { id: b.id }); } if (fresh & 2 && t - b.hornAt > 0.9) { b.hornAt = t; this.say('horn', { id: b.id }); }
    drive(b, inp); b.gas = inp.gas; b.brake = inp.brake;
    if (flew && !(fx.air > 0)) { this.say('kondu', { id: b.id, x: b.x, y: b.y }); if (b.jump && abs(sin(b.a - b.ra)) < 0.14) this.skill(b, 0.34, b.jump, 'Temiz iniş'); b.jump = null; b.landAt = t; }
    const hit = wall(b, road); if (hit > 70 && t - (b.wallAt ?? -9) > 0.25) { b.wallAt = t; this.say('wall', { id: b.id, v: hit, x: b.hx, y: b.hy }); } b.scrape = hit > 4;
    const q = road.locate(b.x, b.y, b.s, (b.spot ??= {})); b.run += road.gap(b.s, q.s); b.s = q.s; b.off = q.off; b.half = q.half; b.ra = q.a; b.zone = q.zone;
    const walk = q.d > -44 + 2 && road.near(b.x, b.y, (b.edge ??= {})).edge > 2 && !(fx.air > 0); if (walk && !b.walk && b.f > 120) this.say('curb', { id: b.id }); b.walk = walk;
    // Dörtyolda öbür yola sapan geri konur
    b.lost = q.d > 50 ? b.lost + TICK : 0; if (b.lost > 0.9) this.back(b.id);
    if (!flew) { if (b.drift && b.slip > 70) fuel(b, 0.42 * TICK); if (fx.slick > 0 && b.slip > 90) fuel(b, 0.55 * TICK); }
    this.junk(b); if (b.done === null || !b.bot) for (const p of this.works) pass(this, b, p, b.lately.get(p)); if (b.done !== null) return;
    if (t > 0 && b.run >= this.laps * road.length) this.finish(b);
    else { const lap = max(0, floor(b.run / road.length)); if (lap > (b.lap ?? 0)) { b.lap = lap; b.laps = [...(b.laps ?? []), t]; this.say('tur', { id: b.id, lap }); } }
  }
  // Koniler devrilir, biraz yavaşlatır
  junk(b) { if (b.fx.air > 0 || b.fx.ghost > 0) return; const c = cos(b.a), s = sin(b.a); for (const q of this.props) { const dx = q.x - b.x, dy = q.y - b.y; if (abs(dx) > 80 || abs(dy) > 80 || this.wreck.has(q.id) || abs(dx * c + dy * s) > 46 + q.r || abs(dy * c - dx * s) > 22 + q.r) continue; this.wreck.add(q.id); b.vx *= 0.98; b.vy *= 0.98; this.say('smash', { id: b.id, prop: q.id, kind: q.kind, x: q.x, y: q.y, vx: b.vx, vy: b.vy }); } }
  collide() {
    const { t, buses } = this, soft = (b) => b.fx.ghost > 0 || b.fx.air > 0;
    for (let i = 0; i < buses.length; i++) for (let j = i + 1; j < buses.length; j++) { const a = buses[i], b = buses[j]; if (soft(a) || soft(b)) continue; const hit = clash(a, b); if (hit && hit.v > 60 && (t - (a.bumpAt ?? -9) > 0.15 || hit.v > 200)) { a.bumpAt = t; this.say('bump', { id: a.id, other: b.id, v: hit.v, x: hit.x, y: hit.y }); } }
    for (const b of buses) { const c = cos(b.a), s = sin(b.a); b.draft = b.done === null && b.f > 280 && buses.some((o) => { const dx = o.x - b.x, dy = o.y - b.y, ahead = dx * c + dy * s; return o !== b && ahead > 60 && ahead < 320 && abs(dy * c - dx * s) < 30; }); if (b.draft) fuel(b, 0.16 * TICK); }
  }
  rank() { const list = [...this.buses].sort((a, b) => (a.done !== null || b.done !== null ? (a.rank ?? 99) - (b.rank ?? 99) : b.run - a.run)), old = this.first; list.forEach((b, i) => { b.place = i + 1; }); this.first = list[0]; if (old && old !== this.first && this.t > 5 && this.first.done === null) this.say('lead', { id: this.first.id }); return list; }
  // Varan dolmuş turunu gölge gibi atar, kimsenin yoluna çıkmaz
  finish(b) { b.done = this.t; b.rank = ++this.arrived; b.boost = 0; b.fx.ghost = 1e9; this.closeAt ??= this.t + CLOSING; this.say('finish', { id: b.id, rank: b.rank }); }
  result() { return this.rank().map((b, i) => ({ id: b.id, name: b.name, color: b.color, bot: b.bot, mine: b.mine, place: i + 1, time: b.done, prize: PRIZE[i] ?? 0, falls: b.falls })); }

  // Yarış yokken de parçalar işler
  idle() { this.clock += TICK; }
  step() {
    this.t += TICK; this.tick++; this.clock += TICK; if (this.over || this.t < 0) return;
    if (!this.off) { this.off = true; for (const b of this.buses) if (b.bot ? this.rng() < 0.3 : b.input.gas && b.gasAt > -0.45) { b.boost = 0.7; this.say('boost', { id: b.id, launch: true }); } } // yeşille birlikte basan fırlar
    for (const b of this.buses) { if (b.bot || b.done !== null) b.input = this.pilots.get(b).think(); this.move(b); }
    this.collide(); this.rank();
    if (this.arrived === this.buses.length || (this.closeAt !== null && this.t >= this.closeAt)) { this.over = this.result(); this.say('over', {}); }
  }
}
