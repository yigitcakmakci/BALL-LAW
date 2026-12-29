// Hisar Nöbeti maçının akışı: herkes aynı kalede, bir gece altı nöbet. Her tur bir nöbettir; kapısı ilk düşen, sonraki nöbet için yasa yazar.
// Kuşatmanın kuralları public/hisar/siege.js'tedir; burası yasaları, oyuncuların emirlerini ve gidecek görüntüyü koyar.
import { MAX_CHAIN } from '../public/shared.js';
import { TICK, TROOPS } from '../public/ferman/war.js';
import { CX, CY, H, W, perch, probe, spot } from '../public/hisar/keep.js';
import { Mate } from '../public/hisar/mates.js';
import { FLAG, POT, Siege, WATCHES } from '../public/hisar/siege.js';
import { NIGHTS, PAY, PLAIN, POINT } from '../public/hisar/rules.js';
import { encodeSiege } from '../public/hisar/frames.js';
import { frameId } from '../public/wire.js';
const { hypot, cos, sin, min, max, floor, round, PI } = Math;

const SEND = 2; // kaç adımda bir kare: saniyede 15
const REST = 10; // aynı bölük aynı tetikleyiciyi bu kadar saniyede bir çalıştırır
const CHAIN_DELAY = 0.35;
const PEACE = 6; // bu kadar vuruşmayan bölük, yeniden vurunca "kılıç çeken" sayılır
const EXTRA = 6; // takviyeyle bir bölüğe en çok bu kadar asker katılır
const NOISE = 5; // bir karedeki en çok kılıç ve yay sesi
const LEAST = 3; // kalenin en az kapısı; eksik kapıyı kalenin nöbetçisi tutar
const KEEPER = 'Nöbetçi'; // o nöbetçinin adı
const GATEWISE = new Set(['open', 'mend', 'boil']); // bölüğü değil kapıyı ilgilendirenler: kapı başına işler

export class Hold extends Siege {
  every = TICK; beats = 0; tick = 0; falls = []; order = []; shape = null; spin = 0; queue = []; chain = 0; tolls = [];
  // crew: kapı sırasıyla { id, bot }; id null ise kapıyı kalenin nöbetçisi tutar
  constructor({ crew, level, seed, rounds = WATCHES }) {
    super({ players: crew, level, seed });
    Object.assign(this, { rounds, rules: [], power: 1, frames: 0, crew });
    this.byId = new Map(crew.filter((q) => q.id !== null).map((q) => [q.id, { id: q.id, alive: true }]));
  }
  enlist(side, order) { return Object.assign(super.enlist(side, order), { rest: {}, on: {}, bound: new Set(), struck: -99 }); }

  // --- odanın kullandıkları ------------------------------------------------------

  setInput() {}
  gateOf(id) { return this.crew.findIndex((q) => q.id === id); }
  punish(id) { const p = this.gateOf(id); if (p >= 0) for (const u of this.units) if (u.owner === p && u.live) u.ice = 4; } // ihbar cezası
  idle(dt) { this.left = max(0, this.left - dt); } // dinlenmenin süresini oda tutar

  step() {
    super.step(TICK);
    if (!this.over) { this.observe(); this.settle(); this.think?.(TICK); }
    this.frames += TICK * 1000;
    if (++this.beats % SEND === 0) this.tick++;
  }
  // Nöbet tutuldu: gece sürüyorsa yaralar, yasa yazıldıktan sonra dawn ile sarılır
  held() { this.over = { won: true, watch: this.watch, last: this.watch >= this.rounds - 1 }; this.won = this.over.last; if (this.won) super.say('over', { won: true }); }
  close_(won) { super.close_(won); this.over.last = true; }
  next(rules, power) {
    this.over = null; this.watch++; this.queue = [];
    Object.assign(this, { rules, power, frames: 0, beats: 0, tick: 0, author: null, first: null });
    for (const u of this.units) if (!u.side) Object.assign(u, { haste: 0, ice: 0, rage: 0, halved: false, rest: {}, on: {} });
    this.dawn();
  }
  get daylight() { return this.watch === this.rounds - 1 && this.phase === 'fight' ? max(0, min(1, (this.clock - 34) / 34)) : 0; }
  get hour() {
    if (this.over?.won && this.over.last) return 1;
    const part = this.over?.won ? 0.95 : this.phase === 'fight' ? min(1, this.clock / 66) * 0.9 : -0.1 * min(1, this.left / 15);
    return max(0, min(0.985, (this.watch + part) / this.rounds));
  }

  // --- yasalar ---------------------------------------------------------------------

  say(type, data) {
    super.say(type, data);
    if (!this.lawful || this.phase !== 'fight') return;
    const u = this.units[data?.id];
    if (type === 'door' && data.open) this.summon('door', data.g);
    if (type === 'pour') this.summon('pour', data.g);
    if (type === 'call') this.summon('call', data.g);
    if (type === 'break') this.summon('broken', data.g);
    if (type === 'rout') this.fire('rout', u);
    if (type === 'clash') { if (this.t - data.by.struck > PEACE) this.fire('fight', data.by); data.by.struck = this.t; }
  }
  get lawful() { return this.rules?.length; }
  summon(who, p) { for (const u of this.units) if (u.owner === p) this.fire(who, u); } // nöbetçinin bütün bölükleri
  shaken(u) { this.fire('shelled', u); }
  fell(m, from, shot) {
    super.fell(m, from);
    const rule = shot?.rule ?? (m.u.under?.until > this.t ? m.u.under.rule : null);
    if (rule) this.tolls.push({ rule, owner: m.side ? null : m.u.owner });
  }

  observe() {
    if (!this.lawful || this.phase !== 'fight') return;
    const { keep } = this;
    for (const u of this.units) {
      if (!u.live || u.mode === 'gone' || u.mode === 'muster') continue;
      const at = probe(keep, u.cx, u.cy), was = u.on.z, foot = !TROOPS[u.type].range, far = hypot(u.cx - CX, u.cy - CY);
      if (was && was !== u.z) this.fire(u.z < 0 ? 'yard' : 'out', u);
      u.on.z = u.z;
      const now = {
        ram: !!u.side && foot && u.ram !== null, flag: far < FLAG + 8,
        light: !!u.side && !u.hidden && u.z > 0 && (this.lamps ?? []).some((l) => hypot(l.x - u.cx, l.y - u.cy) < l.r),
        help: !u.side && u.mode === 'hold' && far > 150 && (u.wall ? u.wall.i !== u.owner : at.i !== u.owner && at.s < 0),
        tar: this.pools.some((p) => p.t < 4 && u.men.some((m) => m.hp > 0 && !m.up && hypot(m.x - p.x, m.y - p.y) < p.r)),
      };
      for (const k in now) { if (now[k] && !u.on[k]) this.fire(k, u); u.on[k] = now[k]; }
      if (!u.halved && u.live <= u.n / 2) { u.halved = true; this.fire('half', u); }
    }
  }

  fire(who, u) {
    const depth = this.chain;
    if (!u?.rest || this.over || !u.live || u.mode === 'gone' || u.type === 'bluff' || depth >= MAX_CHAIN || (u.rest[who] ?? 0) > this.t) return;
    const found = this.rules.filter((r) => r.who === who && !(u.side && u.bound.has(r.id)));
    if (!found.length) return;
    u.rest[who] = this.t + REST;
    for (const rule of found) { if (u.side) u.bound.add(rule.id); this.queue.push({ at: this.t + (depth ? CHAIN_DELAY : 0), rule, u, depth }); }
  }
  settle() {
    const due = this.queue.filter((q) => q.at <= this.t);
    if (!due.length) return;
    this.queue = this.queue.filter((q) => q.at > this.t);
    const done = new Set(); // aynı anda dört bölüğün tetiklediği yasa bir kapıya bir kez işler
    for (const { rule, u, depth } of due) if (u.live && u.mode !== 'gone' && !this.over) {
      if (GATEWISE.has(rule.what)) { const k = `${rule.id}/${this.nearGate(u).i}`; if (done.has(k)) continue; done.add(k); }
      this.chain = depth + 1; // etkinin tetikledikleri zincirin sonraki halkasıdır
      super.say('law', { rule: rule.id, id: u.id, what: rule.what, depth: depth + 1, x: u.cx, y: u.cy });
      u.under = { rule, until: this.t + 8 };
      this[`do_${rule.what}`](u, this.power, rule);
      this.chain = 0;
    }
  }
  nearGate(u) { return this.gates.reduce((a, g) => (hypot(g.x - u.cx, g.y - u.cy) < hypot(a.x - u.cx, a.y - u.cy) ? g : a)); } // en yakın kapı

  do_haste(u, k) { u.haste = 10 * k; }
  do_ice(u, k) { u.ice = 4 * k; }
  do_rage(u, k) { u.rage = 10 * k; }
  do_grow(u, k) {
    const cap = TROOPS[u.type].n + EXTRA;
    for (let i = 0; i < 3 * k && u.live < cap && u.men.length < 31; i++, u.live++) { const m = this.recruit(u, u.cx + cos(i * 2.1) * 14, u.cy + sin(i * 2.1) * 14); m.z = u.z; }
    u.n = max(u.n, u.live);
  }
  do_panic(u, k) {
    if (u.mode === 'rout' || (TROOPS[u.type].mad && !u.side)) return;
    Object.assign(u, { mode: 'rout', path: [], wall: null, morale: 10, calm: 0, shaky: 0, fight: false, back: u.side ? this.t + 5 * k : 0 });
    this.say('rout', { side: u.side, id: u.id });
  }
  flee(u) { if (u.back && this.t > u.back) Object.assign(u, { back: 0, mode: 'march', morale: 80, calm: 9, x: u.cx, y: u.cy }); else super.flee(u); }
  // Bölüğü bütünüyle başka yere taşır
  shiftTo(u, x, y) {
    const dx = x - u.cx, dy = y - u.cy;
    Object.assign(u, { x, y, cx: x, cy: y, fight: false, ram: null, z: probe(this.keep, x, y).s < 0 ? -1 : 1 });
    for (const m of u.men) { m.x = max(14, min(W - 14, m.x + dx)); m.y = max(14, min(H - 14, m.y + dy)); m.z = u.z; m.goal = null; m.vx = m.vy = m.rush = 0; }
    u.on.z = u.z;
  }
  do_home(u) {
    const q = this.keep.sides[u.side ? u.goal : u.owner];
    if (u.side) {
      let s = 90; while (s < 330) { const [x, y] = spot(q, s + 10); if (x < 40 || y < 40 || x > W - 40 || y > H - 40) break; s += 10; }
      this.shiftTo(u, ...spot(q, s, (u.jit ?? 0) * 80)); if (u.mode !== 'rout') u.mode = 'march'; u.on.light = u.on.ram = false; return;
    }
    if (u.mode === 'rout') { u.morale = 70; u.shaky = 0; }
    if (u.type === 'archer') { const wall = { i: u.owner, l: perch(q, 80) }, [x, y] = spot(q, 0, wall.l); Object.assign(u, { wall, mode: 'hold', path: [], goal: null }); this.shiftTo(u, x, y); u.z = -1; for (const m of u.men) m.z = -1; u.post = { x, y }; return; }
    const [x, y] = spot(q, -72); this.shiftTo(u, x, y); Object.assign(u, { mode: 'hold', path: [], wall: null, goal: null, post: { x, y } });
  }
  do_shell(u, k, rule) {
    for (let i = 0; i < 3 * k; i++) { const a = this.rng() * PI * 2, r = this.rng() * 40; this.shots.push({ side: u.side, x0: CX, y0: -80, x: u.cx + cos(a) * r, y: u.cy + sin(a) * r, t: 0, time: 1.1 + i * 0.3, dmg: TROOPS.cannon.shot, blast: TROOPS.cannon.blast, from: null, rule }); }
  }
  do_spill(u, k, rule) { if (this.pools.length < 24) this.pools.push({ x: u.cx, y: u.cy, r: (POT - 16) * (k > 1 ? 1.35 : 1), t: 0, by: null, rule }); }
  do_open(u) { const g = this.nearGate(u); if (!g.broken && !g.open) this.toggle(g.i); }
  do_mend(u, k) { const g = this.nearGate(u); if (!g.broken) g.hp = min(g.max, g.hp + g.max * 0.25 * k); }
  do_boil(u) { const g = this.nearGate(u); if (!g.broken) g.pot.load = 1; }

  // --- giden görüntü ------------------------------------------------------------------

  // Herkes aynı kaleyi görür. Karanlıktaki düşmanın yalnız meşaleleri gider
  view(tour, still) {
    const torches = (u) => {
      const men = u.men.filter((m) => m.hp > 0); // son adımda düşen, bölüğün sayısından henüz inmemiş olabilir
      if (u.type !== 'bluff' || !men.length) return (men.length > 1 ? [men[0], men.at(-1)] : men).map((m) => [m.x, m.y]);
      return Array.from({ length: u.torch }, (_, i) => { const l = ((i % 3) - 1) * 44, d = floor(i / 3) * 26, m = men[i % men.length]; return [m.x - sin(u.a) * l - cos(u.a) * d, m.y + cos(u.a) * l - sin(u.a) * d]; });
    };
    return {
      siege: true, still, tour, n: round(this.frames), watch: this.watch, fight: this.phase === 'fight', retreat: this.retreat, over: this.over && { won: this.over.won, last: this.over.last }, clock: this.clock ?? 0,
      hour: this.hour, day: this.daylight, flag: this.flag, near: this.near ?? [0, 0], gates: this.gates, pools: this.pools,
      units: this.units.filter((u) => u.owner !== null || (u.live && u.mode !== 'gone')).map((u) => ({
        id: u.id, type: u.type, side: u.side, owner: u.side ? u.goal : u.owner, mode: u.live ? u.mode : 'gone', fight: u.fight, hidden: !!u.hidden, shaky: u.shaky > 0, haste: u.haste > 0, ice: u.ice > 0, rage: u.rage > 0, wall: !!u.wall, busy: u.ram != null,
        n: u.n, live: u.live, a: u.a, to: u.path?.[0] ?? null, lights: u.side && u.hidden && u.live ? torches(u) : [],
        men: u.hidden ? [] : u.men.flatMap((m, i) => (m.hp > 0 && i < 32 ? [{ i, x: m.x, y: m.y, a: m.a, swing: m.swing < SEND * TICK, hurt: m.hurt < SEND * TICK }] : [])),
      })),
      shots: this.shots.slice(-250).map((s) => ({ key: (s.key ??= this.shotKey = ((this.shotKey ?? 0) + 1) % 65536), side: s.side, owner: s.from?.u.owner ?? 0, blast: s.blast > 0, x0: s.x0, y0: s.y0, x: s.x, y: s.y, t: s.t, time: s.time })),
      e: this.told(),
    };
  }
  // Bu karedeki olaylar, kısa diziler halinde: [ad, ...]
  told() {
    const out = [], count = {}, at = (e) => [round(e.x), round(e.y)];
    for (const e of this.events.splice(0)) {
      const { type } = e;
      if (['clash', 'brace', 'charge', 'bow', 'boom', 'blast', 'ram'].includes(type)) { if ((count[type + (e.big ? 1 : 0)] = (count[type + (e.big ? 1 : 0)] ?? 0) + 1) <= NOISE) out.push([type, ...at(e), ...(type === 'ram' ? [e.g, e.big ? 1 : 0] : e.big ? [1] : [])]); }
      else if (type === 'death') out.push(['death', ...at(e), e.side, e.kind, e.by ?? 0]);
      else if (type === 'door') out.push(['door', ...at(e), e.g, e.open ? 1 : 0]);
      else if (type === 'pour') out.push(['pour', ...at(e), e.g, e.n]);
      else if (['shut', 'jam', 'break', 'call'].includes(type)) out.push([type, ...at(e), e.g]);
      else if (type === 'bluff') out.push(['bluff', ...at(e)]);
      else if (type === 'rout') { const u = this.units[e.id]; if (!u.hidden) out.push(['rout', round(u.cx), round(u.cy), e.id, u.side ? null : u.owner, u.type]); }
      else if (type === 'horn' || type === 'retreat') out.push([type, 0, 0]);
      else if (type === 'chose') out.push(['chose', 0, 0, e.p]);
      else if (type === 'held') out.push(['held', 0, 0, e.author, e.first]);
      else if (type === 'over') out.push(['over', 0, 0, e.won ? 1 : 0]);
      else if (type === 'law') out.push(['law', ...at(e), e.rule, e.what, e.depth]);
    }
    return out;
  }
}

export class HisarMatch {
  ready = new Set();
  result = null; // biten nöbetin cetveli
  penalty = 'bölükleri donup kaldı!';
  crew = null; // kapı sırasıyla: { id, name, color, bot }

  constructor(room) { Object.assign(this, { room, rounds: min(WATCHES, room.rounds), night: Object.hasOwn(NIGHTS, room.map ?? '') ? room.map : PLAIN }); this.map = this.night; }

  get siege() { return this.hold; }
  get coop() { return { won: !!this.hold?.won }; } // herkes birlikte kazanır, birlikte kaybeder
  lastRound() { return this.room.round >= this.rounds; }
  purse(p) { return floor(p.score / POINT); }
  pay(p, points) { p.score = max(0, p.score + points * POINT); }
  join() {} setReady() {} fall() {}
  marking() { return null; }

  // Kapılar gecenin başında kurayla dağıtılır; üç kişiden azsa kalanını kalenin nöbetçileri tutar
  gather(active) {
    const { room } = this, crew = active.map((p) => ({ p, at: room.rng() })).sort((a, b) => a.at - b.at).map(({ p }) => ({ id: p.id, name: p.name, color: p.color, bot: p.bot }));
    for (let k = 1; crew.length < LEAST; k++) crew.push({ id: null, name: active.length + 1 < LEAST ? `${k}. ${KEEPER}` : KEEPER, color: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].find((c) => !room.players.some((p) => p.color === c) && !crew.some((q) => q.color === c)), bot: true });
    return crew;
  }
  // Kapıyı şu an elinde tutan bağlı insan yoksa onu bot tutar
  manned(p) { const { id } = this.crew[p], q = id === null ? null : this.room.find(id); return !!q && !q.bot && q.connected; }

  prepare() {
    const { room } = this, { timing } = room, first = !this.hold, active = room.players.filter((p) => p.connected);
    if (active.length < 2) return room.backToLobby('Yeterli oyuncu kalmadı, maç durdu.');
    const rules = room.rules.filter((r) => r.who), power = this.lastRound() && this.rounds > 1 ? 2 : 1;
    if (first) {
      this.crew = this.gather(active);
      this.hold = new Hold({ crew: this.crew, level: this.night, seed: floor(room.rng() * 1e9), rounds: this.rounds });
      this.mates = this.crew.map((q, i) => new Mate(this.hold, i, room.rng, 0.45 + room.rng() * 0.35));
      this.hold.think = (dt) => { this.mates.forEach((m, i) => { if (!this.manned(i)) m.think(dt); }); };
      Object.assign(this.hold, { rules, power });
    } else {
      this.hold.rounds = this.rounds;
      this.seatLate(active);
      this.hold.next(rules, power);
    }
    const wait = timing.watchRest + (first ? (room.rode ? timing.ride : timing.curtain) : 0);
    this.passed = new Set(); this.result = null; this.before = this.hold.guards.map((q) => ({ ...q }));
    room.tour = (room.tour + 1) % 256;
    room.arena = this.hold;
    room.setPhase('countdown', wait, () => this.sound());
    this.hold.left = wait / 1000;
    room.sync();
    this.send(true);
    room.runLoop();
  }
  // Sonradan gelen, sahibi çıkmış ya da nöbetçinin tuttuğu bir kapıyı alır
  seatLate(active) {
    for (const p of active) {
      if (p.bot || this.hold.gateOf(p.id) >= 0) continue;
      const i = this.crew.findIndex((q) => q.id === null || !this.room.find(q.id));
      if (i >= 0) this.seat(i, p);
    }
  }
  seat(i, p) { Object.assign(this.crew[i], { id: p.id, name: p.name, color: p.color, bot: p.bot }); this.hold.byId = new Map(this.crew.filter((q) => q.id !== null).map((q) => [q.id, { id: q.id, alive: true }])); this.hold.guards[i].bot = p.bot; }
  adopt(player, bot) { const i = this.crew?.findIndex((q) => q.id === bot.id) ?? -1; if (i >= 0) this.seat(i, player); } // dolu odaya gelen botun kapısını alır

  // Yolu bitiren; bağlı herkes varınca dinlenme uzamaz
  pass(p, of) {
    const { room } = this, { watchRest } = room.timing;
    if (of !== 'ride' || room.phase !== 'countdown' || room.round !== 1 || !room.rode || this.hold.gateOf(p.id) < 0) return;
    this.passed.add(p.id);
    if (room.phaseEndsAt - Date.now() <= watchRest || !room.humans().every((q) => !q.connected || this.hold.gateOf(q.id) < 0 || this.passed.has(q.id))) return;
    this.shorten(watchRest);
  }
  shorten(ms) { const { room } = this; room.setPhase('countdown', ms, () => this.sound()); this.hold.left = ms / 1000; room.sync(); }
  // Herkes takviyesini seçtiyse beklenmez; yeni yasa okunacak kadar süre yine kalır
  checkReady() {
    const { room } = this, { watchSoon, watchLaw } = room.timing, soon = room.newRule ? watchLaw : watchSoon;
    if (room.phase !== 'countdown' || this.hold.over || room.phaseEndsAt - Date.now() <= soon) return;
    const since = room.timing.watchRest - (room.phaseEndsAt - Date.now());
    if (this.crew.every((q, i) => !this.manned(i) || this.hold.guards[i].picked)) this.shorten(max(watchSoon, soon - max(0, since)));
  }
  sound() { // düşman geliyor
    const { room } = this;
    for (const p of room.players) if (this.hold.gateOf(p.id) >= 0) p.played++;
    room.newRule = null;
    this.hold.begin();
    room.setPhase('playing');
    room.sync();
  }

  // Oyuncunun emirleri: { k: yolla | kapi | zift | cagri | sec }
  handle(p, m) {
    const { room, hold } = this, i = hold?.gateOf(p.id) ?? -1;
    if (i < 0 || p.bot || !['countdown', 'playing'].includes(room.phase) || hold.over) return;
    if (m.k === 'sec') { if (room.phase === 'countdown' && Number.isInteger(m.i) && hold.choose(i, m.i)) { room.sync(); this.checkReady(); } return; }
    if (m.k === 'kapi') { hold.toggle(i); return; }
    if (m.k === 'zift') { hold.pour(i); return; }
    if (m.k === 'cagri') { hold.call(i); return; }
    if (m.k !== 'yolla' || !Array.isArray(m.ids) || !Number.isFinite(m.x) || !Number.isFinite(m.y)) return;
    const ids = [...new Set(m.ids)].filter((id) => Number.isInteger(id) && hold.units[id]?.owner === i).slice(0, 8);
    ids.forEach((id, k) => hold.send(i, id, m.x + (k - (ids.length - 1) / 2) * 44, m.y));
  }

  send(still = false) {
    const { room, hold } = this;
    for (const { rule, owner } of hold.tolls.splice(0)) { rule.kills++; if (owner !== null && this.crew[owner].id === rule.owner) { const o = room.find(rule.owner); if (o) o.ownGoals++; } }
    const v = hold.view(room.tour, still), body = encodeSiege(v), id = frameId(v);
    for (const p of room.players) if (p.send) room.deliver(p, body, id, v.e, still);
  }

  endRound() {
    const { room, hold } = this, { over } = hold;
    this.send(true); // son kare atlanmaz
    const rows = this.crew.map((q, i) => {
      const g = hold.guards[i], b = this.before[i], kills = g.kills - b.kills, aid = g.aid - b.aid, burnt = g.burnt - b.burnt, fell = g.fell > b.fell;
      return { i, kills, aid, burnt, fell, low: hold.gates[i].low, pay: kills * PAY.kill + aid * PAY.aid + burnt * PAY.burnt + (over.won && !fell ? PAY.gate : 0) };
    });
    for (const r of rows) {
      const p = this.crew[r.i].id === null ? null : room.find(this.crew[r.i].id); if (!p) continue;
      p.score += r.pay;
      room.note(p.id, 'h_oldurdu', r.kills); room.note(p.id, 'h_yardim', r.aid); room.note(p.id, 'h_zift', r.burnt);
      if (r.fell) room.note(p.id, 'h_dustu');
    }
    const lead = hold.author ?? hold.worst().i, order = [lead, ...rows.filter((r) => r.i !== lead).sort((a, b) => a.low - b.low).map((r) => r.i)].map((i) => this.crew[i].id).filter((id) => id !== null);
    if (order.length) room.note(order[0], 'first');
    if (over.last && over.won) for (const q of this.crew) { const p = q.id === null ? null : room.find(q.id); if (p?.played) p.wins++; }
    room.last = { winner: null, loser: order[0] ?? null };
    this.result = { won: over.won, last: over.last, watch: hold.watch, author: order[0] ?? null, fallen: hold.first !== null && this.crew[hold.first].id === order[0], rows }; // nöbetçi yasa yazmaz, sıradaki yazar
    room.setPhase('roundEnd', over.last ? room.timing.nightEnd : room.timing.watchEnd, () => {
      clearInterval(room.loop);
      if (over.last) room.finish(); else room.hearCases(() => room.startPick(order));
    });
    room.sync();
  }

  state() {
    const { room, hold } = this;
    if (!hold) return null;
    return {
      tour: room.tour, night: this.night, rounds: this.rounds, point: POINT, final: this.lastRound(), watch: hold.watch, won: hold.won, fallen: !!hold.over && !hold.over.won,
      crew: this.crew.map((q, i) => { const { kills, aid, burnt, fell, offer, picked } = hold.guards[i]; return { ...q, kills, aid, burnt, fell, offer: room.phase === 'countdown' ? offer : null, picked }; }), result: this.result,
    };
  }
}
