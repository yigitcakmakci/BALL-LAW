// Yol Çalışması'nda bir yarış: üç tur, en çok sekiz kepçe, yolda birikmiş parçalar. Saniyede 60 adım; çizim ve ses buradan çıkan olaylara bakar.
// Sunucu (server/yol.js) ile tarayıcıdaki kopyası (mirror.js) aynı kodu çalıştırır.
import { dice } from '../durak/road.js';
import { TICK, clash, wall } from '../durak/bus.js';
import { PRIZE } from '../durak/rules.js';
import { BURST, drive, rig } from './digger.js';
import { act, dig, heaps, heave, land } from './bucket.js';
import { Loop } from './loop.js';
import { Pilot } from './pilot.js';
import { cones, pass } from './works.js';
const { sin, cos, max, abs, floor } = Math;

export const LAPS = 3, RACES = 5, COUNT = 3.6, CLOSING = 20; // tur, yarış, sayım ve birinciden sonra kalan süre (sn)
export const ROAD = new Loop();

export class Race {
  // crew: [{ id, name, color, bot, mine }] ızgara sırasıyla. works: yoldaki parçalar, yarıştan yarışa kalır
  constructor({ crew, works = [], seed = 1, clock = 0, start = COUNT, laps = LAPS }) {
    Object.assign(this, { road: ROAD, rng: dice(seed), seed, works, clock, laps, t: -start, tick: 0, serial: 0, events: [], arrived: 0, closeAt: null, over: null, props: cones(ROAD, works), wreck: new Set(), lumps: [], rubble: [], heaps: heaps(ROAD, works) }); const { road } = this;
    for (const p of works) { p.cover = 0; p.broke = {}; }
    this.rigs = crew.map((c, i) => {
      const run = -100 - floor(i / 3) * 176 - (i % 3) * 26, off = [-88, 0, 88][i % 3], p = road.at(run, off);
      return Object.assign(rig(p.x, p.y, p.a), { ...c, i, run, off, s: road.mod(run), half: p.half, zone: p.zone, ra: p.a, place: i + 1, done: null, lift: 0, flight: 0.95, from: 0, input: { gas: false, brake: false, steer: 0 }, keys: 0, hornAt: -9, free: new Map(), lately: new Map(), lost: 0, falls: 0 });
    });
    this.byId = new Map(this.rigs.map((b) => [b.id, b])); this.pilots = new Map(this.rigs.map((b) => [b, new Pilot(this, b, dice(seed * 31 + b.id * 7))])); this.hits = new Map();
  }
  say(type, more) { this.events.push({ type, ...more }); }
  // Olayın kendisinden çıkan rastgelelik (0-1): sunucu ile tarayıcı aynı sayıyı bulur, savrulan kepçe ikisinde de aynı yana döner
  luck(b, n) { const v = sin(this.seed * 0.137 + b.id * 78.233 + n * 37.719 + max(0, floor(b.run / this.road.length)) * 11.13) * 43758.5453; return v - floor(v); }
  heave(b, o) { heave(this, b, o); }
  note(what, b, p) { this.say('is', { what, id: b.id, work: p, x: b.x, y: b.y }); }
  // Molozu birini yakalayan
  count(id) { this.hits.set(id, (this.hits.get(id) ?? 0) + 1); }
  // Parçaya yakalandı; sondaki dökümde sayılır
  caught(b, p, what) { if (b.done === null) { p.caught = (p.caught ?? 0) + 1; if (p.owner?.id === b.id) p.own = (p.own ?? 0) + 1; b.falls++; } this.note(what, b, p); }
  // Parçanın ustalık isteyen yerinden geçti: turbo ateşlenir
  skill(b, p, word) { if (b.done !== null) return; b.boost = BURST; this.say('usta', { id: b.id, word, work: p }); }
  thud(b, v) { if (this.t - (b.thudAt ?? -9) < 0.25) return; b.thudAt = this.t; this.say('wall', { id: b.id, v, x: b.hx ?? b.x, y: b.hy ?? b.y }); }

  // keys: { gas, brake, steer, act, horn }
  input(id, keys) { const b = this.byId.get(id); if (!b || b.bot) return; if (keys.gas && !b.input.gas) b.gasAt = this.t; b.input = keys; }
  // Sıkışan yolun ortasına konur; parçanın içindeyse önüne
  back(id) {
    const b = this.byId.get(id); if (!b || b.done !== null || this.t < 1 || this.t - (b.backAt ?? -9) < 2) return; const near = this.works.find((p) => abs(this.road.gap(p.s, b.s)) < 170);
    if (near) b.run -= max(0, this.road.gap(near.s, b.s) + 210); const p = this.road.at(b.run); Object.assign(b, { x: p.x, y: p.y, a: p.a, vx: 0, vy: 0, w: 0, f: 0, off: 0, s: p.s, ra: p.a, backAt: this.t, lost: 0, up: null, lift: 0 }); b.fx.air = 0; b.fx.ghost = max(b.fx.ghost, 1); this.say('back', { id });
  }

  move(b) {
    const { road, t } = this, { fx } = b, inp = b.input, flew = fx.air > 0, press = (inp.act ? 1 : 0) | (inp.horn ? 2 : 0), fresh = press & ~b.keys; b.keys = press;
    if (fresh & 1 && b.done === null && !flew) act(this, b, inp.brake && !inp.gas); if (fresh & 2 && t - b.hornAt > 0.9) { b.hornAt = t; this.say('horn', { id: b.id }); }
    drive(b, inp); b.gas = inp.gas; b.brake = inp.brake;
    if (flew && !(fx.air > 0)) { this.say('kondu', { id: b.id, x: b.x, y: b.y }); if (b.jump && abs(sin(b.a - b.ra)) < 0.14) this.skill(b, b.jump, 'Temiz iniş'); b.jump = null; b.landAt = t; }
    const hit = wall(b, road); if (hit > 70 && t - (b.wallAt ?? -9) > 0.25) { b.wallAt = t; this.say('wall', { id: b.id, v: hit, x: b.hx, y: b.hy }); } b.scrape = hit > 4;
    const q = road.locate(b.x, b.y, b.s, (b.spot ??= {})); b.run += road.gap(b.s, q.s); b.s = q.s; b.off = q.off; b.half = q.half; b.ra = q.a; b.zone = q.zone; b.walk = q.d > -42 && road.near(b.x, b.y, (b.edge ??= {})).edge > 2 && !(fx.air > 0);
    b.lost = q.d > 50 ? b.lost + TICK : 0; if (b.lost > 0.9) this.back(b.id); // dörtyolda öbür yola sapan geri konur
    this.junk(b); dig(this, b); if (b.done === null || !b.bot) for (const p of this.works) pass(this, b, p, b.lately.get(p)); if (b.done !== null) return;
    if (t > 0 && b.run >= this.laps * road.length) this.finish(b);
    else { const lap = max(0, floor(b.run / road.length)); if (lap > (b.lap ?? 0)) { b.lap = lap; b.laps = [...(b.laps ?? []), t]; this.say('tur', { id: b.id, lap }); } }
  }
  // Koniler devrilir, biraz yavaşlatır
  junk(b) { if (b.fx.air > 0 || b.fx.ghost > 0) return; const c = cos(b.a), s = sin(b.a); for (const q of this.props) { const dx = q.x - b.x, dy = q.y - b.y; if (abs(dx) > 90 || abs(dy) > 90 || this.wreck.has(q.id) || abs(dx * c + dy * s) > 60 + q.r || abs(dy * c - dx * s) > 28 + q.r) continue; this.wreck.add(q.id); b.vx *= 0.98; b.vy *= 0.98; this.say('smash', { id: b.id, prop: q.id, x: q.x, y: q.y, vx: b.vx, vy: b.vy }); } }
  collide() {
    const { t, rigs } = this, soft = (b) => b.fx.ghost > 0 || b.fx.air > 0;
    for (let i = 0; i < rigs.length; i++) for (let j = i + 1; j < rigs.length; j++) { const a = rigs[i], b = rigs[j]; if (soft(a) || soft(b)) continue; const hit = clash(a, b); if (hit && hit.v > 60 && (t - (a.bumpAt ?? -9) > 0.15 || hit.v > 200)) { a.bumpAt = t; this.say('bump', { id: a.id, other: b.id, v: hit.v, x: hit.x, y: hit.y }); } }
  }
  rank() { const list = [...this.rigs].sort((a, b) => (a.done !== null || b.done !== null ? (a.rank ?? 99) - (b.rank ?? 99) : b.run - a.run)), old = this.first; list.forEach((b, i) => { b.place = i + 1; }); this.first = list[0]; if (old && old !== this.first && this.t > 5 && this.first.done === null) this.say('lead', { id: this.first.id }); return list; }
  // Varan turunu gölge gibi atar, kimsenin yoluna çıkmaz
  finish(b) { b.done = this.t; b.rank = ++this.arrived; b.boost = 0; b.fx.ghost = 1e9; this.closeAt ??= this.t + CLOSING; this.say('finish', { id: b.id, rank: b.rank }); }
  result() { return this.rank().map((b, i) => ({ id: b.id, name: b.name, color: b.color, bot: b.bot, mine: b.mine, place: i + 1, time: b.done, prize: PRIZE[i] ?? 0, falls: b.falls, hits: (this.hits.get(b.id) ?? 0) + (b.tossed ?? 0) })); }

  // Yarış yokken de parçalar işler
  idle() { this.clock += TICK; }
  step() {
    this.t += TICK; this.tick++; this.clock += TICK; if (this.over || this.t < 0) return;
    if (!this.off) { this.off = true; for (const b of this.rigs) if (b.bot ? this.rng() < 0.3 : b.input.gas && b.gasAt > -0.45) { b.boost = 0.6; this.say('turbo', { id: b.id }); } } // yeşille birlikte basan fırlar
    for (const b of this.rigs) { if (b.bot || b.auto || b.done !== null) b.input = this.pilots.get(b).think(); this.move(b); }
    land(this); this.collide(); this.rank();
    if (this.arrived === this.rigs.length || (this.closeAt !== null && this.t >= this.closeAt)) { this.over = this.result(); this.say('over', {}); }
  }
}
