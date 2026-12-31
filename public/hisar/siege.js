// Hisar Nöbeti'nin kuralları: FERMAN'ın askerleri, ortada hep birlikte savunulan bir kale. Ekrandan habersizdir.
import { FLAT } from '../ferman/land.js';
import { TICK, TROOPS, War, dice } from '../ferman/war.js';
import { CX, CY, DOOR, H, THICK, W, aim, castle, lateral, opening, perch, perched, probe, route, spot, way } from './keep.js';
const { hypot, atan2, cos, sin, min, max, abs, floor, round, PI } = Math;
export { TICK, TROOPS, dice };

export const WATCHES = 6; // sabaha kadar kaç nöbet
export const REST = 15; // iki nöbet arası (sn)
export const RUSH = 78; // bir nöbette düşman en çok bu kadar kalır (sn)
export const MAX_UNITS = 4; // kişi başına bölük
export const FLAG = 74; // sancağın çevresi
export const FALL = 15; // karşısı boşken sancağın inmesi (sn)
export const LAMP = 200, BLIND = 84, POT = 66, POT_LOAD = 24, SCALD = 13;
const GATE_HP = 150, SOFT = 0.6, SWING = 0.6; // kapının açılıp kapanması (sn)
const IN = -(THICK / 2 + 34), OUT = THICK / 2 + 34;

// Yalnızca kuşatanda olanlar. gate: kapıya kaç kat vurur, pour: ziftten kaç kat etkilenir
Object.assign(TROOPS, {
  ram: { name: 'Koçbaşı', price: 160, n: 1, hp: 95, speed: 31, hit: 24, every: 1.7, reach: 30, cols: 1, r: 25, arrow: 0.3, pour: 4, foe: {}, rare: true },
  bluff: { name: 'Boş meşale', price: 20, n: 2, hp: 5, speed: 52, hit: 0.5, every: 1, reach: 16, cols: 2, r: 9, foe: {}, rare: true },
}); // rare: FERMAN'da kurulamazlar
// Kalenin zorluğu bu atışlarla ölçüldü, FERMAN'ın dengesi değişince değişmez
const KEPT = { archer: { ...TROOPS.archer, shot: 4.8 }, cannon: { ...TROOPS.cannon, load: 12 } };
const GATE = { elephant: 2.6, horse: 0.6, archer: 0.4 };

// İki nöbet arasında üçünden biri seçilir
export const SUPPLY = {
  archer: { name: 'Okçu bölüğü', note: 'Surun üstünden vurur', troop: true },
  spear: { name: 'Mızraklı bölüğü', note: 'Kapı kapalıyken de dürter', troop: true },
  shield: { name: 'Kalkanlı bölüğü', note: 'Kırılan kapıyı tıkar', troop: true },
  horse: { name: 'Atlı bölüğü', note: 'Baskına çıkar, hemen döner', troop: true },
  fill: { name: 'Taze kan', note: 'Bütün bölüklerin tamamlanır' },
  gate: { name: 'Demir kapı', note: 'Kapın bir buçuk kat dayanır' },
  pot: { name: 'Büyük kazan', note: 'Daha geniş döker, çabuk kaynar' },
  lamp: { name: 'Mangal', note: 'Kapının önü daha uzağa aydınlanır' },
};
export const TROOP_CARDS = Object.keys(SUPPLY).filter((k) => SUPPLY[k].troop);

// Nöbetlerin düşmanı: kapı başına güç ve gelebilecekler
const PRICE = { spear: 1, shield: 1.25, archer: 1.15, ram: 1.5, horse: 1.5, cannon: 1.6, mad: 2.4, elephant: 2.8 };
const WAVES = [
  { force: 1.8, mix: { spear: 1 } },
  { force: 3.3, mix: { spear: 3, archer: 2 } },
  { force: 4.9, mix: { spear: 2, shield: 2, archer: 2, ram: 2 } },
  { force: 6.6, mix: { spear: 2, shield: 2, archer: 2, ram: 1, horse: 2, cannon: 1 } },
  { force: 7.3, mix: { spear: 2, shield: 2, archer: 2, ram: 2, horse: 1, cannon: 1, mad: 1 } },
  { force: 7.7, mix: { spear: 2, shield: 3, archer: 2, ram: 2, horse: 2, cannon: 1, mad: 1, elephant: 1 } },
];
const CREW = { 3: 1.17, 4: 1.07, 5: 1.02, 6: 0.96, 7: 0.94, 8: 0.9 }; // kalabalık kalede yardım geç yetişir, az kişide kolay: ölçülerek eşitlendi
export const LEVELS = { az: 0.75, orta: 1, cok: 1.25 };

// Kapıların, burçların ve dışarıdaki bölüklerin ışığı
export function lampsOf({ keep, gates, units, daylight }) {
  const wide = 1 + daylight * 2.4;
  return [...gates.map((g) => ({ x: g.x, y: g.y, r: g.lamp * wide })), ...keep.posts.map(([x, y]) => ({ x, y, r: 150 * wide })), ...units.filter((u) => !u.side && u.live && probe(keep, u.cx, u.cy).s > 0).map((u) => ({ x: u.cx, y: u.cy, r: 130 }))];
}

export class Siege extends War {
  // players: kapı sırasıyla oyuncular { bot }. Kapı sayısı kişi sayısıdır
  constructor({ players, level = 'orta', seed = 1 }) {
    super({ armies: [[], []], seed, land: FLAT });
    const n = players.length;
    this.keep = castle(n);
    this.level = LEVELS[level] ?? (Number(level) || 1);
    this.gates = this.keep.sides.map((q) => ({ i: q.i, x: q.x, y: q.y, max: GATE_HP, hp: GATE_HP, open: false, k: 0, broken: false, hurt: 9, low: 1, lamp: LAMP, pot: { load: 1, r: POT, rate: 1 }, bell: 0, jam: 0 }));
    this.guards = players.map((p, i) => ({ i, bot: !!p.bot, kills: 0, aid: 0, burnt: 0, fell: 0, offer: null, picked: null }));
    Object.assign(this, { pools: [], flag: 1, watch: 0, phase: 'rest', left: REST, plan: [], first: null, author: null, retreat: false, won: false });
    this.pass = (i) => opening(this.gates[i]);
    for (const g of this.gates) { this.post(g.i, 'archer', 1); this.post(g.i, 'spear', -1); }
    this.dawn();
  }

  say(type, data) { super.say(type, type === 'death' ? { ...data, by: this.last } : data); }
  fell(m, from) {
    this.last = m.u.owner;
    const g = from?.u.owner;
    if (m.side === 1 && g != null) { const q = this.guards[g]; q.kills++; if (probe(this.keep, m.x, m.y).i !== g) q.aid++; } // başkasının kapısında düşürdüğü
  }

  // Yeni bölük kendi kapısının yanına iner. k: kapının hangi yanı
  post(p, type, k = 1) {
    const q = this.keep.sides[p], mine = this.units.filter((u) => u.owner === p).length, [x, y] = spot(q, IN - 6 - (mine % 3) * 30, k * (type === 'archer' ? 0 : 26));
    const u = this.enlist(0, { type, x, y, owner: p });
    u.wall = null; u.a = atan2(q.ny, q.nx);
    if (type === 'archer') { u.wall = { i: p, l: perch(q, k * 80) }; [u.x, u.y] = spot(q, 0, u.wall.l); u.post = { x: u.x, y: u.y }; }
    u.men.forEach((m, i) => { [m.x, m.y] = this.slot(u, i, u.n); m.a = u.a; });
    return u;
  }
  slot(u, i, n) { return u.wall ? perched(this.keep.sides[u.wall.i], u.wall.l, i, n) : super.slot(u, i, n); }

  // --- oyuncunun yapabildikleri -------------------------------------------------------------

  // Emir ulaksız gider: herkes aynı surun içindedir
  send(p, id, x, y) {
    const u = this.units[id];
    if (this.over || !u?.live || u.owner !== p || u.mode === 'rout') return false;
    const { wall, at } = this.aim(u.type, x, y);
    Object.assign(u, { mode: 'march', path: [at], wall: null, goal: wall, free: 0.9, fight: false });
    return true;
  }
  aim(type, x, y) { return aim(this.keep, type, x, y); }
  trace(u, at = u.path[0]) { return route(this.keep, u.cx, u.cy, ...at, this.pass, u.owner); } // çizilecek yol
  toggle(p) { const g = this.gates[p]; if (this.over || g.broken) return false; g.open = !g.open; this.say('door', { g: p, x: g.x, y: g.y, open: g.open }); return true; }
  pour(p) {
    const g = this.gates[p], q = this.keep.sides[p];
    if (this.over || g.broken || g.pot.load < 1) return false; // kazan surla birlikte devrilir
    const [x, y] = spot(q, THICK / 2 + 40), r = g.pot.r;
    g.pot.load = 0; this.pools.push({ x, y, r, t: 0, by: p });
    let n = 0;
    for (const m of this.men) if (m.hp > 0 && m.u.mode !== 'gone' && hypot(m.x - x, m.y - y) < r + 6 && probe(this.keep, m.x, m.y).s > 0) { if (m.side) n++; this.harm(m, SCALD * (TROOPS[m.u.type].pour ?? 1), { side: 0, u: { owner: p } }); }
    this.guards[p].burnt += n;
    this.say('pour', { g: p, x, y, n });
    return true;
  }
  call(p) { const g = this.gates[p]; if (this.over || g.bell > 0) return false; g.bell = 9; this.say('call', { g: p, x: g.x, y: g.y }); return true; }
  choose(p, k) { const q = this.guards[p]; if (this.phase !== 'rest' || q.picked || !q.offer?.[k]) return false; q.picked = q.offer[k]; this.give(p, q.picked); this.say('chose', { p, what: q.picked }); return true; }
  give(p, what) {
    const g = this.gates[p];
    if (SUPPLY[what].troop) { const mine = this.units.filter((u) => u.owner === p && u.type === 'archer').length; this.post(p, what, mine % 2 ? -1 : 1); }
    if (what === 'fill') for (const u of this.units) if (u.owner === p) this.refill(u, 1);
    if (what === 'gate') { g.max = round(g.max * 1.5); g.hp = g.max; g.broken = false; }
    if (what === 'pot') { g.pot.r += 24; g.pot.rate *= 1.45; }
    if (what === 'lamp') g.lamp += 95;
  }

  // --- nöbetler -----------------------------------------------------------------------------

  dawn() { // nöbet bitti: yaralar sarılır, sıradaki düşman ufukta toplanır
    this.phase = 'rest'; this.left = REST; this.retreat = false; this.pools = [];
    this.units.filter((u) => u.side).forEach((u) => { u.mode = 'gone'; }); // sahada kalan olmaz
    this.men = this.men.filter((m) => m.hp > 0 && m.u.mode !== 'gone');
    for (const g of this.gates) { if (this.watch) { g.hp = g.broken ? g.max * 0.5 : min(g.max, g.hp + g.max * 0.3); g.broken = false; } g.low = g.hp / g.max; g.open = false; g.pot.load = 1; g.bell = 0; }
    if (this.watch) for (const u of this.units) if (!u.side) this.refill(u, 0.25);
    for (const q of this.guards) {
      q.picked = null;
      const troops = this.units.filter((u) => u.owner === q.i).length < MAX_UNITS ? [...TROOP_CARDS] : [], rest = Object.keys(SUPPLY).filter((k) => !SUPPLY[k].troop && !(k === 'fill' && !this.watch) && !(k === 'lamp' && this.gates[q.i].lamp > LAMP * 1.8)), take = (l) => l.splice(floor(this.rng() * l.length), 1)[0];
      q.offer = (this.watch ? [take(troops.length ? troops : rest), take(rest), take(troops.length > 1 && this.rng() < 0.5 ? troops : rest)] : [take(troops), take(troops), take(troops)]).filter(Boolean);
    }
    this.muster();
  }
  refill(u, part) { // eksik askerler avludan gelir
    const need = Math.ceil((u.n - u.live) * part);
    for (const m of u.men) if (m.hp > 0) m.hp = TROOPS[u.type].hp;
    for (let i = 0; i < need; i++) { const m = this.recruit(u, CX + (this.rng() - 0.5) * 90, CY + 60 + (this.rng() - 0.5) * 40); m.a = u.a; }
    u.men = u.men.filter((m) => m.hp > 0);
    const q = this.keep.sides[u.owner];
    if (!u.live) { u.cx = CX; u.cy = CY + 60; }
    if (!u.live || u.mode === 'rout') { const [x, y] = spot(q, IN - 10); Object.assign(u, { mode: 'hold', wall: null, x: u.cx, y: u.cy, post: { x, y } }); if (u.type === 'archer') { u.wall = null; this.sendHome(u); } }
    u.live = u.men.length; u.morale = 100; u.shaky = 0;
  }
  sendHome(u) { const q = this.keep.sides[u.owner]; const wall = { i: u.owner, l: perch(q, 80) }; Object.assign(u, { mode: 'march', path: [spot(q, 0, wall.l)], goal: wall }); }

  // Kimin kapısına ne gelecek: asıl kuvvet bir iki kapıya yüklenir, öbürlerini oyalar. İkinci kol sonradan, başka yerden
  muster() {
    const { n } = this.keep, { rng } = this, wave = WAVES[this.watch], any = (l) => l[floor(rng() * l.length)], roll = () => { const all = Object.entries(wave.mix), sum = all.reduce((a, [, v]) => a + v, 0); let k = rng() * sum; for (const [t, v] of all) if ((k -= v) < 0) return t; return 'spear'; };
    const fill = (power, first) => { const out = first ? [first] : []; let left = power - (first ? PRICE[first] : 0); while (left > 0.5) { const t = roll(); out.push(t); left -= PRICE[t]; } return out; };
    const power = wave.force * n * this.level * (CREW[n] ?? 1), main = floor(rng() * n), wide = n > 5 && this.watch > 1, second = (main + floor(n / 2) + (rng() < 0.5 ? 0 : 1)) % n, rest = [...Array(n).keys()].filter((i) => i !== main && i !== second), plan = [];
    const come = (list, gate, t) => list.forEach((type, k) => plan.push({ type, gate, t: t + floor(k / 3) * 7 + (type === 'horse' ? 8 : 0), l: ((k % 3) - 1) * 92 + (rng() - 0.5) * 30 }));
    const share = this.watch ? 0.38 : 0.5, heavy = this.watch > 1 ? (rng() < 0.7 ? 'ram' : null) : null, force = fill(power * share, heavy);
    if (wide) { const near = (main + (rng() < 0.5 ? 1 : n - 1)) % n, cut = Math.ceil(force.length * 0.6); come(force.slice(0, cut), main, 0); come(force.slice(cut), near, 3); } else come(force, main, 0);
    come(fill(power * 0.27), second, 12);
    for (let left = power * (1 - share - 0.27); left > 0.5;) { const part = min(left, 2 + rng() * 1.5); left -= part; come(fill(part), any(rest), 4 + rng() * 34); } // öbür kapılara küçük kollar
    if (this.watch) for (let i = 0; i < 1 + floor(rng() * 1.6 + n / 6); i++) come(['bluff'], any(rest), rng() < 0.7 ? 0 : 20);
    this.plan = plan.sort((a, b) => a.t - b.t);
    this.main = main;
    this.arrive(0);
  }
  arrive(t) { while (this.plan.length && this.plan[0].t <= t) { const { type, gate, l } = this.plan.shift(); this.foe(type, gate, l); } }
  foe(type, gate, l) { // ufukta, kapının karşısında belirir
    const q = this.keep.sides[gate];
    let s = 60; while (s < 400) { const [x, y] = spot(q, s + 10, l); if (x < 26 || y < 26 || x > W - 26 || y > H - 26) break; s += 10; }
    const crowd = this.units.filter((u) => u.side && u.mode === 'muster' && u.goal === gate).length, [x, y] = spot(q, s + floor(crowd / 3) * 46, l), u = this.enlist(1, { type, x, y });
    Object.assign(u, { goal: gate, mode: 'muster', wait: this.phase === 'rest' ? 1.5 + this.rng() * 1.5 : 5 + this.rng() * 2, idle: 0, look: 1 + this.rng(), jit: (this.rng() - 0.5) * 2, a: atan2(-q.ny, -q.nx), torch: type === 'bluff' ? 6 : 2, lit: 0 });
    u.men.forEach((m, i) => { [m.x, m.y] = this.slot(u, i, u.n); m.a = u.a; });
  }

  after(dt) { // gece bitti: kazanıldıysa kalan düşman kırlara kaçar
    if (this.over.won) for (const u of this.units) if (u.side && u.live && u.mode !== 'gone') u.mode = 'rout';
    this.feel(); for (const m of this.men) if (m.hp > 0 && m.u.mode !== 'gone') this.act(m, dt);
    this.fly(dt);
  }
  feel() { for (const m of this.men) { const q = probe(this.keep, m.x, m.y, m.at ??= {}); m.z = q.s < 0 || m.up ? -1 : 1; m.gap = abs(q.s) < THICK / 2 + 10 && abs(lateral(this.keep.sides[q.i], m.x, m.y)) < this.pass(q.i); } }
  step(dt = TICK) {
    if (this.over) return this.after(dt);
    this.t += dt;
    if (this.phase === 'rest') {
      this.idle(dt);
    } else { this.clock += dt; this.arrive(this.clock); }
    for (const g of this.gates) this.hinge(g, dt);
    for (const p of this.pools) { p.t += dt; if (p.t < 3) for (const m of this.men) if (m.hp > 0 && m.u.mode !== 'gone' && hypot(m.x - p.x, m.y - p.y) < p.r && !m.up) this.harm(m, 2.4 * dt, { side: 0, u: { owner: p.by } }, 1, p); }
    this.pools = this.pools.filter((p) => p.t < 6);
    this.feel();
    for (const u of this.units) if (u.live && u.mode !== 'gone') this.lead(u, dt);
    if ((this.beat = (this.beat + 1) % 6) === 0) this.scout();
    this.crowd();
    for (const m of this.men) if (m.hp > 0 && m.u.mode !== 'gone') this.act(m, dt);
    this.fly(dt);
    this.judge(dt);
  }

  idle(dt) { // herkes seçince ya da süre dolunca nöbet başlar
    this.left -= dt;
    if (this.left < 4 || this.guards.every((q) => q.bot || q.picked)) this.left = min(this.left, 4);
    if (this.left <= 0) this.begin();
  }
  begin() { for (const q of this.guards) if (!q.picked) this.choose(q.i, 0); this.phase = 'fight'; this.clock = 0; this.first = null; this.say('horn', { watch: this.watch }); }

  get daylight() { return this.watch === WATCHES - 1 && this.phase === 'fight' ? max(0, min(1, (this.clock - 34) / 34)) : 0; } // son nöbette gün ağarır
  get hour() { return this.over?.won ? 1 : max(0, min(0.985, (this.watch + (this.phase === 'fight' ? min(1, this.clock / 66) * 0.9 : -0.1 * (this.left / REST))) / WATCHES)); } // gecenin neresindeyiz: 0 akşam, 1 gün

  hinge(g, dt) {
    g.hurt += dt; g.bell = max(0, g.bell - dt); g.jam = max(0, g.jam - dt);
    if (g.pot.load < 1) g.pot.load = min(1, g.pot.load + (dt / POT_LOAD) * g.pot.rate);
    if (g.broken) { g.k = 1; return; }
    if (g.open) { g.k = min(1, g.k + dt / SWING); return; }
    if (!g.k) return;
    const q = this.keep.sides[g.i]; // aralığında asker varken kapanmaz
    if (this.men.some((m) => m.hp > 0 && m.u.mode !== 'gone' && !m.up && hypot(m.x - g.x, m.y - g.y) < 60 && abs((m.x - q.x) * q.nx + (m.y - q.y) * q.ny) < THICK / 2 + 6 && abs(lateral(q, m.x, m.y)) < DOOR / 2)) { if (!g.jam) this.say('jam', { g: g.i, x: g.x, y: g.y }); g.jam = 1.2; return; }
    g.k = max(0, g.k - dt / SWING);
    if (!g.k) this.say('shut', { g: g.i, x: g.x, y: g.y });
  }
  batter(g, dmg, big, x, y) {
    if (g.broken) return;
    g.hp -= dmg; g.hurt = 0; g.low = min(g.low, max(0, g.hp / g.max));
    this.say('ram', { g: g.i, x, y, big });
    if (g.hp > 0) return;
    g.hp = 0; g.broken = true; g.open = false; this.guards[g.i].fell++;
    this.first ??= g.i;
    for (const u of this.units) if (u.side && u.live && u.mode !== 'gone' && hypot(u.cx - g.x, u.cy - g.y) < 260) { u.morale = 100; u.shaky = 0; } // gediği gören cesaretlenir
    this.say('break', { g: g.i, x: g.x, y: g.y });
  }

  // Karanlıktaki düşmanın yalnız meşalesi görünür
  scout() {
    const lamps = this.lamps = lampsOf(this);
    for (const u of this.units) if (u.side && u.live && u.mode !== 'gone') { u.hidden = u.lit <= 0 && probe(this.keep, u.cx, u.cy).s > 0 && !lamps.some((l) => hypot(l.x - u.cx, l.y - u.cy) < l.r); if (!u.hidden) u.seen = true; }
  }

  // m, o birbirine yetişir mi: arada kapalı kapı ya da sur olmasın
  meets(m, o) {
    if (m.z === o.z || m.gap || o.gap) return !(m.up && o.z > 0) && !(o.up && m.z > 0);
    const poke = m.u.type === 'spear' && m.side === 0 && m.at?.i === o.at?.i && abs(m.at.s) < 52 && abs(o.at.s) < 58, q = this.keep.sides[m.at?.i ?? 0];
    return poke && abs(lateral(q, m.x, m.y)) < DOOR / 2 + 6 && abs(lateral(q, o.x, o.y)) < DOOR / 2 + 6;
  }

  // --- bölüklerin kararı ----------------------------------------------------------------------

  lead(u, dt) {
    const T = TROOPS[u.type], men = u.men.filter((m) => m.hp > 0);
    u.live = men.length;
    if (!u.live) return;
    u.cx = men.reduce((a, m) => a + m.x, 0) / u.live; u.cy = men.reduce((a, m) => a + m.y, 0) / u.live;
    u.free = max(0, u.free - dt); u.lit = max(0, u.lit - dt); u.calm += dt; u.aim = null; u.ram = null;
    for (const k of ['haste', 'ice', 'rage']) if (u[k] > 0) u[k] -= dt; // yasaların bıraktığı
    const here = probe(this.keep, u.cx, u.cy); u.z = here.s < 0 || u.wall ? -1 : 1;
    if (u.ice > 0) { u.fight = false; return; }
    if (u.mode === 'rout') return u.side ? this.flee(u) : this.gather(u, dt);
    if (u.calm > 3) u.morale = min(100, u.morale + 5 * dt);
    if (!(T.mad || (u.side && u.z < 0) || u.type === 'ram')) { // kaleye giren düşman artık kaçmaz
      const edge = (u.n < 5 ? 30 : 56) - (u.side ? 0 : 14); // savunanlar daha inatçıdır
      if (u.shaky > 0) { if (u.morale > edge + 10 || u.calm > 1.5) { u.shaky = 0; u.morale = max(u.morale, 66); } else if ((u.shaky -= dt) <= 0) { u.mode = 'rout'; u.path = []; u.wall = null; u.morale = 10; u.calm = 0; this.say('rout', { side: u.side, id: u.id }); return; } } else if (u.morale < edge) { u.shaky = 2.4; }
    }
    return u.side ? this.raid(u, T, dt) : this.guard(u, T, dt);
  }
  flee(u) { if (!u.back && (u.cx < -40 || u.cy < -40 || u.cx > W + 40 || u.cy > H + 40)) u.mode = 'gone'; }
  gather(u) { // dağılan bölük sancağın dibinde toparlanır
    if (hypot(u.cx - CX, u.cy - CY) < 120 && u.calm > 2.2) { u.morale = 78; Object.assign(u, { mode: 'hold', x: u.cx, y: u.cy, post: { x: CX, y: CY + 40 } }); this.say('rally', { side: 0, id: u.id }); }
  }

  // Surdaki okçu kendi surunun dibini göremez: orayı zift temizler, komşunun okçusu yandan vurur
  pickTarget(u, reach, T) {
    if (!u.wall) return super.pickTarget(u, reach, T);
    const all = this.units;
    this.units = all.filter((e) => { if (!e.side || !e.live || e.hidden || e.mode === 'gone') return false; const q = probe(this.keep, e.cx, e.cy); return !(q.i === u.wall.i && q.s > 0 && q.s < BLIND); });
    const best = super.pickTarget(u, reach, T); this.units = all;
    return best;
  }
  close(u, reach) { const me = { u, side: u.side, x: u.cx, y: u.cy, z: u.z, at: probe(this.keep, u.cx, u.cy), up: !!u.wall, gap: false }; return this.nearest(u.cx, u.cy, u.side, reach, (o) => this.meets(me, o)); }

  guard(u, T, dt) {
    const ranged = !!T.range, pull = u.free > 0 ? 0 : ranged ? 30 : u.mode === 'march' ? 52 : 135, foe = pull && this.close(u, pull);
    u.fight = !!foe && (u.mode === 'march' || hypot(u.post.x - u.cx, u.post.y - u.cy) < 190);
    if (u.fight) { this.face(u, atan2(foe.m.y - u.cy, foe.m.x - u.cx), dt * 4); if (!u.wall) this.glide(u, foe.m.x, foe.m.y, T, dt, 24); return; }
    if (u.mode === 'march') {
      const [gx, gy] = u.path[0], d = hypot(gx - u.x, gy - u.y);
      if (d < 12) { u.mode = 'hold'; u.path = []; u.post = { x: gx, y: gy }; if (u.goal) { u.wall = u.goal; u.goal = null; } const q = this.keep.sides[u.wall?.i ?? probe(this.keep, gx, gy).i]; u.a = atan2(q.ny, q.nx); return; }
      const [ax, ay] = way(this.keep, u.x, u.y, gx, gy, this.pass, u.owner);
      this.face(u, atan2(ay - u.y, ax - u.x), dt * 4); this.glide(u, gx, gy, T, dt, 0);
      return;
    }
    if (ranged) { u.aim = this.pickTarget(u, T.range * (u.wall ? 1.12 : 1), T); if (u.aim) { this.face(u, atan2(u.aim.cy - u.cy, u.aim.cx - u.cx), dt * 3); return; } }
    if (!u.wall) this.glide(u, u.post.x, u.post.y, T, dt, 3);
  }

  raid(u, T, dt) {
    const q = this.keep.sides[u.goal], open = this.pass(u.goal);
    if (u.mode === 'muster') { if (this.phase === 'fight' && (u.wait -= dt) <= 0) u.mode = 'march'; return; }
    if (this.retreat && u.z > 0) { u.mode = 'rout'; return; }
    if (u.z < 0) { // içeride: herkes sancağa
      const foe = this.close(u, 105);
      u.fight = !!foe && hypot(u.cx - CX, u.cy - CY) > 40;
      if (foe && u.fight) { this.face(u, atan2(foe.m.y - u.cy, foe.m.x - u.cx), dt * 3); return this.glide(u, foe.m.x, foe.m.y, T, dt, 22); }
      this.face(u, atan2(CY - u.cy, CX - u.cx), dt * 3);
      return this.glide(u, CX, CY, T, dt, 12);
    }
    const foe = this.close(u, u.type === 'horse' ? 180 : T.range ? 34 : u.type === 'ram' ? 0 : 88);
    u.fight = !!foe;
    if (foe) { this.face(u, atan2(foe.m.y - u.cy, foe.m.x - u.cx), dt * 3); return this.glide(u, foe.m.x, foe.m.y, T, dt, 22); }
    if ((u.look -= dt) <= 0) { // yandaki kapı kırıldıysa oraya döner
      u.look = 1.6;
      if (!open && !T.range) { const n = this.keep.n, near = [(u.goal + 1) % n, (u.goal + n - 1) % n].find((i) => this.gates[i].broken); if (near !== undefined && this.rng() < 0.5) u.goal = near; }
    }
    const [fx, fy] = spot(q, OUT + 4), stand = (s, l) => { const [x, y] = spot(q, s, l); this.face(u, atan2(q.y - u.cy, q.x - u.cx), dt * 3); this.glide(u, max(14, min(W - 14, x)), max(14, min(H - 14, y)), T, dt, 6); };
    if (u.type === 'bluff') { if (!u.hidden) { u.morale = 0; u.mode = 'rout'; u.calm = 0; this.say('bluff', { id: u.id, x: u.cx, y: u.cy }); return; } return stand(LAMP + 26 + u.jit * 10, u.jit * 60); }
    if (T.range) {
      const far = u.type === 'cannon' ? 300 : 222;
      u.aim = u.type === 'cannon' ? null : this.pickTarget(u, T.range, T);
      if (u.type === 'cannon' && hypot(q.x - u.cx, q.y - u.cy) < T.range) u.ram = u.goal;
      if (!u.aim || (q.x - u.cx) ** 2 + (q.y - u.cy) ** 2 > (far + 40) ** 2) return stand(far, u.jit * 90);
      return this.face(u, atan2(u.aim.cy - u.cy, u.aim.cx - u.cx), dt * 2);
    }
    if (u.type === 'horse' && !open && (u.idle += dt) < 20) return stand(238, u.jit * 60); // atlı kapının kırılmasını bekler
    if (open) { this.face(u, atan2(CY - u.cy, CX - u.cx), dt * 3); return this.glide(u, CX, CY, T, dt, 0); }
    if (hypot(fx - u.cx, fy - u.cy) < 84) { u.ram = u.goal; u.x = u.cx; u.y = u.cy; return this.face(u, atan2(-q.ny, -q.nx), dt * 4); }
    this.face(u, atan2(fy - u.cy, fx - u.cx), dt * 3);
    this.glide(u, fx, fy, T, dt, 0);
  }

  // Bölüğün merkezi kapılardan geçerek hedefe kayar, askerlerini geride bırakmaz
  glide(u, x, y, T, dt, stop) {
    const d = hypot(x - u.x, y - u.y), lag = hypot(u.x - u.cx, u.y - u.cy);
    if (d <= stop || lag > 52) { if (lag > 90) { u.x += (u.cx - u.x) * dt; u.y += (u.cy - u.y) * dt; } return; }
    const [ax, ay] = way(this.keep, u.x, u.y, x, y, this.pass, u.side ? u.goal : u.owner), l = hypot(ax - u.x, ay - u.y) || 1, s = min(l, ax === x && ay === y ? d - stop : l, T.speed * this.gait(u) * dt);
    u.x += ((ax - u.x) / l) * s; u.y += ((ay - u.y) / l) * s;
  }
  gait(u) { return (u.side ? 1 : u.mode === 'march' ? 1.4 : 1.2) * (u.haste > 0 ? 1.7 : 1); } // savunan koşar

  // --- askerler ---------------------------------------------------------------------------------

  act(m, dt) {
    const { u } = m, T = TROOPS[u.type], { keep } = this;
    m.cool -= dt; m.load -= dt; m.look -= dt; m.hurt += dt; m.swing += dt;
    m.up = !!u.wall && abs(m.at.s) < THICK / 2 + 8; m.behind = m.up; // mazgalın arkası
    if (u.ice > 0) { m.vx = m.vy = m.rush = 0; return; }
    let tx, ty, speed = T.speed * this.gait(u), close = false, still = false;
    for (const p of this.pools) if (p.t < 4 && !m.up && hypot(m.x - p.x, m.y - p.y) < p.r) speed *= 0.5;
    if (u.mode === 'rout') {
      m.goal = null; speed = T.speed * (u.side ? 1.35 : 1.7);
      if (u.side) { const a = atan2(m.y - CY, m.x - CX); [tx, ty] = [CX + cos(a) * 1500, CY + sin(a) * 1100]; } else [tx, ty] = [CX + cos(m.id * 2.4) * 46, CY + sin(m.id * 2.4) * 46];
    } else {
      if (m.look <= 0) { m.look = 0.25 + this.rng() * 0.1; const poke = u.type === 'spear' && !u.side && u.mode === 'hold' && abs(m.at.s) < 90; m.goal = u.free > 0 || u.mode === 'muster' || (u.ram !== null && u.calm > 0.8) || !(u.fight || u.calm < 1.5 || poke) ? null : this.nearest(m.x, m.y, m.side, u.fight ? 120 : poke ? 74 : 44, (o) => this.meets(m, o))?.m ?? null; }
      if (m.goal && (m.goal.hp <= 0 || m.goal.u.hidden || m.goal.u.mode === 'gone' || !this.meets(m, m.goal))) m.goal = null;
      if (m.goal) {
        [tx, ty] = [m.goal.x, m.goal.y];
        const poke = m.z !== m.goal.z && !m.gap && !m.goal.gap;
        if (hypot(tx - m.x, ty - m.y) < (poke ? 74 : T.reach + TROOPS[m.goal.u.type].r - 6 + (m.goal.up ? 26 : 0))) { close = true; if (m.cool <= 0) this.strike(m, m.goal, T); } // merdivenden surdakine de yetişir
        if (m.up) still = true;
      } else if (u.ram !== null && !T.range) { // kapıya yüklenir
        const q = keep.sides[u.ram], i = u.men.filter((o) => o.hp > 0).indexOf(m), cols = T.r > 15 ? 2 : 4, lane = ((i % cols) - (min(cols, u.live) - 1) / 2) * T.r * 1.85;
        [tx, ty] = spot(q, THICK / 2 + T.r + 1 + floor(i / cols) * 17, lane);
        if (m.at.s < THICK / 2 + T.r + 20 && m.at.i === u.ram && abs(lateral(q, m.x, m.y)) < DOOR / 2 + 10) { if (m.cool <= 0) { m.cool = T.every * (0.85 + this.rng() * 0.3); m.swing = 0; const [x, y] = spot(q, THICK / 2, lateral(q, m.x, m.y)); this.batter(this.gates[u.ram], SOFT * T.hit * this.force(u) * (GATE[u.type] ?? 1), T.r > 15, x, y); } }
      } else {
        [tx, ty] = this.slot(u, u.men.filter((o) => o.hp > 0).indexOf(m), u.live);
        if (u.aim && m.load <= 0) this.shoot(m, u.aim, T);
        else if (u.ram !== null && m.load <= 0) this.shell(m, u.ram, T);
      }
    }
    if (!close && !still && !(u.wall && m.z < 0)) [tx, ty] = way(keep, m.x, m.y, tx, ty, this.pass, u.side ? u.goal : u.owner);
    const dx = tx - m.x, dy = ty - m.y, d = hypot(dx, dy), want = close || still || d < 2 ? 0 : min(speed * (m.goal || u.mode === 'rout' ? 1 : min(1.3, 0.4 + d / 22)), d / dt), k = min(1, dt * 7);
    m.vx += ((dx / (d || 1)) * want - m.vx) * k; m.vy += ((dy / (d || 1)) * want - m.vy) * k;
    this.move(m, m.x + m.vx * dt, m.y + m.vy * dt, T.r);
    const v = hypot(m.vx, m.vy);
    m.rush = v > T.speed * 0.72 ? min(200, m.rush + v * dt) : max(0, m.rush - 160 * dt);
    const look = m.goal || u.ram !== null ? atan2(m.goal ? dy : -keep.sides[u.ram].ny, m.goal ? dx : -keep.sides[u.ram].nx) : v > 14 ? atan2(m.vy, m.vx) : u.a, turn = ((((look - m.a + PI) % (PI * 2)) + PI * 2) % (PI * 2)) - PI;
    m.a += turn * min(1, dt * 9);
  }
  // Sur katıdır: kapı açık değilse kimse öbür yana geçemez
  move(m, x, y, r) {
    const { s, i } = probe(this.keep, x, y), q = this.keep.sides[i], edge = THICK / 2 + min(r, 12);
    if (m.u.wall) { if (s > 9) [x, y] = spot(q, 9, lateral(q, x, y)); m.x = x; m.y = y; return; } // surun üstünde ya da merdivende
    if (abs(s) < edge) {
      const l = lateral(q, x, y), wide = this.pass(i), room = wide - min(r, 20) * 0.6;
      if (wide && abs(l) < wide + 4) { if (abs(l) > room) [x, y] = spot(q, s, room * Math.sign(l)); } else [x, y] = spot(q, m.z * edge, l);
    }
    m.x = x; m.y = y;
  }
  crowd() { super.crowd(); for (const m of this.men) if (m.hp > 0 && m.u.mode !== 'gone') this.move(m, m.x, m.y, TROOPS[m.u.type].r); }

  shell(m, i, T) { // top kapıyı döver
    const g = this.gates[i], d = hypot(g.x - m.x, g.y - m.y), a = this.rng() * PI * 2, r = this.rng() * 22;
    m.load = T.load * 0.62 * (0.85 + this.rng() * 0.3); m.swing = 0; m.u.lit = 1.6;
    this.shots.push({ side: 1, x0: m.x, y0: m.y, x: g.x + cos(a) * r, y: g.y + sin(a) * r, t: 0, time: d / 330, dmg: T.shot, blast: T.blast, from: m, gate: i });
    this.say('boom', { x: m.x, y: m.y });
  }
  shoot(m, unit, T) { super.shoot(m, unit, KEPT[m.u.type] ?? T); }
  fly(dt) {
    for (const s of this.shots) if (s.gate !== undefined && s.t + dt >= s.time) this.batter(this.gates[s.gate], 15, true, s.x, s.y);
    super.fly(dt);
  }

  judge(dt) {
    let foes = 0, ours = 0;
    for (const m of this.men) if (m.hp > 0 && m.u.mode !== 'rout' && m.u.mode !== 'gone' && !m.up && hypot(m.x - CX, m.y - CY) < FLAG) m.side ? foes++ : ours++;
    this.near = [ours, foes];
    if (foes > ours) this.flag -= (dt / FALL) * min(1.6, 0.5 + (foes - ours) / 7); else if (!foes) this.flag = min(1, this.flag + dt / 26);
    if (this.flag <= 0) { this.flag = 0; this.close_(false); return; }
    if (this.phase !== 'fight') return;
    const alive = this.units.filter((u) => u.side && u.live && u.mode !== 'gone' && (u.mode !== 'rout' || u.back)); // back: korkutan yasadan sonra dönecek
    if (this.clock > RUSH && !this.retreat) { this.retreat = true; this.say('retreat', {}); }
    if (this.clock > RUSH + 45) for (const u of alive) u.mode = 'gone'; // içeride kalan üç beş kişi teslim olur
    if (this.plan.length || alive.some((u) => u.type !== 'bluff')) return;
    this.calmed = (this.calmed ?? 0) + dt;
    if (this.calmed < 1.6) return;
    this.calmed = 0;
    this.author = this.first ?? this.worst().i; // yasayı, kapısı ilk düşen yazar; kimseninki düşmediyse en çok yara alan
    this.say('held', { watch: this.watch, author: this.author, first: this.first });
    this.held();
  }
  worst() { return this.gates.reduce((a, g) => (g.low < a.low ? g : a)); }
  held() { if (++this.watch >= WATCHES) this.close_(true); else this.dawn(); } // nöbet tutuldu
  close_(won) { this.won = won; this.author ??= this.first ?? 0; this.over = { won, watch: this.watch }; this.say('over', this.over); }
}
