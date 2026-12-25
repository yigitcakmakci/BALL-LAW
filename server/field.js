// Yasalı savaş alanı: public/ferman/war.js'teki savaşın üstüne yasaları, oyuncuların ulak haklarını ve
// her takıma gidecek görüntüyü koyar. Oda, arenalarla aynı arayüzden kullanır (step, tick, over, byId...).
import { MAX_CHAIN } from '../public/shared.js';
import { H, SEAL, TENTS, W, clear, detour, inWater, inWood, onHill } from '../public/ferman/land.js';
import { TICK, TROOPS, War } from '../public/ferman/war.js';
import { Rival } from '../public/ferman/rival.js';
const { hypot, cos, sin, PI } = Math;

const SEND = 2; // kaç adımda bir kare: saniyede 15
const REST = 4; // aynı bölük aynı tetikleyiciyi bu kadar saniyede bir çalıştırır
const CHAIN_DELAY = 0.35;
const PEACE = 6; // bu kadar vuruşmayan bölük, yeniden vurunca "kılıç çeken" sayılır
const MAX_MEN = 24; // takviyeyle bir bölükte en çok
const NOISE = 5; // bir karedeki en çok kılıç ve yay sesi
const WATCH = { water: (f, u) => inWater(f.land, f.bridges, u.cx, u.cy), wood: (f, u) => inWood(f.land, u.cx, u.cy), hill: (f, u) => onHill(f.land, u.cx, u.cy), seal: (f, u) => hypot(u.cx - SEAL.x, u.cy - SEAL.y) < SEAL.r };

export class Field extends War {
  // players: [{ id, team, bot }], riders: Map(oyuncu -> en çok ulağı), refill: Map(oyuncu -> kaç saniyede bir yenisi gelir)
  // rules: yürürlükteki yasalar, botBribe(takım, bölük): bir bota paralı askeri aldırır
  constructor({ armies, land, seed, rng, players, riders, refill = new Map(), rules = [], power = 1, botBribe = () => false }) {
    super({ armies, land, seed });
    Object.assign(this, { rules, power, riders: 0, rights: new Map(riders), every: TICK, clock: 0, tick: 0, queue: [], chain: 0, falls: [], kills: [], shape: null, spin: 0, dirty: false });
    Object.assign(this, { left: [Infinity, Infinity], stock: new Map(riders), refill, due: new Map(), teams: new Map(players.map((p) => [p.id, p.team])) }); // ulak hakkı takımda değil oyuncudadır
    for (const u of this.units) Object.assign(u, { rest: {}, struck: -99, on: {}, was: u.mode, tally: { fell: 0 } });
    const mine = (id) => this.units.filter((u) => u.owner === id);
    this.byId = new Map(players.filter((p) => mine(p.id).length).map((p) => [p.id, { id: p.id, get alive() { return mine(p.id).some((u) => u.live && u.mode !== 'gone'); } }]));
    this.scout(); // ilk karede de casus ve karanlıktaki bölük görünmesin
    // Botların bölüklerini takım başına tek komutan yönetir
    const bots = new Set(players.filter((p) => p.bot).map((p) => p.id)), has = (id) => bots.has(id) && this.rights.get(id) > 0;
    this.minds = [0, 1].filter((s) => players.some((p) => p.bot && p.team === s)).map((s) => new Rival(this, s, rng, { owns: (u) => has(u.owner), left: () => players.some((p) => p.team === s && has(p.id)), bribe: (u) => botBribe(s, u) }));
  }

  // --- odanın kullandıkları ------------------------------------------------------

  setInput() {}
  alive() { return [...this.byId.values()].filter((p) => p.alive); }
  punish(id) { for (const u of this.units) if (u.owner === id && u.live) u.ice = 4; } // ihbar cezası

  step() {
    if (!this.over) {
      super.step(TICK);
      this.observe();
      this.settle();
      for (const m of this.minds) m.think();
      for (const [id, at] of this.due) if (this.t >= at) this.remount(id);
    }
    if (++this.clock % SEND === 0) this.tick++;
  }

  // Oyuncunun emri. Kendi bölüğüne, kendi ulağıyla
  command(owner, id, path) {
    const u = this.units[id];
    if (!u || u.owner !== owner || !(this.rights.get(owner) > 0) || u.side !== u.home || !super.order(u.home, id, path)) return false;
    this.spend(owner);
    return true;
  }
  // Ölümüne diren emri; o da ulakla gider
  vow(owner, id) {
    const u = this.units[id];
    if (!u || u.owner !== owner || !(this.rights.get(owner) > 0) || u.side !== u.home || !super.swear(u.home, id)) return false;
    this.spend(owner);
    return true;
  }
  spend(owner) {
    this.rights.set(owner, this.rights.get(owner) - 1);
    if (!this.due.has(owner) && this.refill.has(owner)) this.due.set(owner, this.t + this.refill.get(owner));
    this.dirty = true;
  }
  remount(id) { // eksik ulağın yerine yenisi geldi
    this.rights.set(id, this.rights.get(id) + 1);
    if (this.rights.get(id) < this.stock.get(id)) this.due.set(id, this.t + this.refill.get(id)); else this.due.delete(id);
    this.dirty = this.urgent = true;
    super.say('rider', { side: this.teams.get(id), by: id });
  }
  // Oyuncunun kesesi: parayı oda tutar, burada yalnızca ulağı harcanır
  pay(owner, id, purse) {
    const u = this.units[id], team = this.teams.get(owner);
    if (!(this.rights.get(owner) > 0) || !u || (u.hidden && u.side !== team) || !super.bribe(team, id, purse, owner)) return false;
    this.spend(owner);
    return true;
  }
  order(side, id, path) { return this.command(this.units[id]?.owner, id, path); }
  swear(side, id) { return this.vow(this.units[id]?.owner, id); }

  // --- yasalar ---------------------------------------------------------------------

  say(type, data) {
    super.say(type, data);
    const u = this.units[data?.id];
    if (type === 'courierDown') { this.dirty = true; for (const e of this.units) if (e.owner === data.by) this.fire('courier', e); }
    if (type === 'delivered') { this.dirty = this.urgent = true; this.fire('order', u); }
    if (type === 'sold' || type === 'noone') this.dirty = this.urgent = true;
    if (type === 'rout') { this.fire('rout', u); }
    if (type === 'rally') this.fire('rally', u);
    if (type === 'clash') { if (this.t - data.by.struck > PEACE) this.fire('fight', data.by); data.by.struck = this.t; }
  }
  stabbed(u) { this.fire('flank', u); }
  shaken(u) { this.fire('shelled', u); }
  fell(m, from, shot) {
    const rule = shot?.rule ?? (m.u.under?.until > this.t ? m.u.under.rule : null);
    this.kills.push({ by: from?.u.owner ?? null, of: m.u.owner, rule });
  }

  // Araziye giriş çıkışlar, biten yollar, yarıya inen bölükler
  observe() {
    for (const u of this.units) {
      if (!u.live || u.mode === 'gone') continue;
      for (const k in WATCH) { const now = WATCH[k](this, u); if (now && !u.on[k]) this.fire(k, u); u.on[k] = now; }
      if (u.was === 'march' && u.mode === 'hold' && !u.path.length) this.fire('arrive', u);
      u.was = u.mode;
      if (!u.halved && u.live <= u.n / 2) { u.halved = true; this.fire('half', u); }
      if (u.side !== u.home && this.t > u.back) this.turnCoat(u);
    }
  }

  fire(who, u) {
    const depth = this.chain;
    if (!u?.rest || this.over || !u.live || u.mode === 'gone' || depth >= MAX_CHAIN || (u.rest[who] ?? 0) > this.t) return;
    const found = this.rules.filter((r) => r.who === who);
    if (!found.length) return;
    u.rest[who] = this.t + REST;
    for (const rule of found) this.queue.push({ at: this.t + (depth ? CHAIN_DELAY : 0), rule, u, depth });
  }
  settle() {
    const due = this.queue.filter((q) => q.at <= this.t);
    if (!due.length) return;
    this.queue = this.queue.filter((q) => q.at > this.t);
    for (const { rule, u, depth } of due) if (u.live && u.mode !== 'gone' && !this.over) {
      this.chain = depth + 1; // etkinin tetikledikleri zincirin sonraki halkasıdır
      super.say('law', { rule: rule.id, id: u.id, what: rule.what, depth: depth + 1, x: u.cx, y: u.cy });
      u.under = { rule, until: this.t + 8 };
      this[`do_${rule.what}`](u, this.power, rule);
      this.chain = 0;
    }
  }

  do_haste(u, k) { u.haste = 10 * k; }
  do_ice(u, k) { u.ice = 4 * k; }
  do_rage(u, k) { u.rage = 10 * k; }
  do_veil(u, k) { u.veil = 8 * k; u.lit = 0; }
  do_panic(u) { if (u.mode !== 'rout') this.rout(u); }
  do_defect(u, k) { this.turnCoat(u); u.back = this.t + 10 * k; }
  turnCoat(u) {
    u.side = 1 - u.side;
    for (const m of u.men) { m.side = u.side; m.goal = null; }
    if (u.mode !== 'rout') this.halt(u);
  }
  halt(u) { Object.assign(u, { mode: 'hold', path: [], wait: 0, x: u.cx, y: u.cy, post: { x: u.cx, y: u.cy }, fight: false }); }
  // Bölüğü bütünüyle başka yere taşır
  move(u, x, y) {
    const p = clear(this.land, { x, y }, 24), dx = p.x - u.cx, dy = p.y - u.cy;
    for (const m of u.men) { m.x += dx; m.y += dy; m.goal = null; }
    Object.assign(u, { x: p.x, y: p.y, cx: p.x, cy: p.y, post: { x: p.x, y: p.y } });
  }
  do_swap(u) {
    const foe = this.units.filter((e) => e.side !== u.side && e.live && e.mode !== 'gone').sort((a, b) => hypot(a.cx - u.cx, a.cy - u.cy) - hypot(b.cx - u.cx, b.cy - u.cy))[0];
    if (!foe) return;
    const [a, b] = [[u.cx, u.cy], [foe.cx, foe.cy]];
    this.move(u, ...b); this.move(foe, ...a);
    this.fire('swapped', u); this.fire('swapped', foe);
  }
  do_jump(u) { const a = this.rng() * PI * 2; this.move(u, SEAL.x + cos(a) * 62, SEAL.y + sin(a) * 62); if (u.mode !== 'rout') this.halt(u); }
  do_shell(u, k, rule) {
    const from = TENTS[1 - u.side];
    for (let i = 0; i < 3 * k; i++) { const a = this.rng() * PI * 2, r = this.rng() * 46; this.shots.push({ side: 1 - u.side, x0: from.x, y0: from.y - 60, x: u.cx + cos(a) * r, y: u.cy + sin(a) * r, t: 0, time: 1.1 + i * 0.3, dmg: TROOPS.cannon.shot, blast: TROOPS.cannon.blast, from: null, rule }); }
  }
  do_grow(u, k) {
    for (let i = 0; i < 3 * k && u.men.length < 31 && u.live < MAX_MEN; i++, u.live++) this.recruit(u, u.cx + cos(i * 2.1) * 16, u.cy + sin(i * 2.1) * 16);
    u.n = Math.max(u.n, u.live);
  }
  do_retreat(u) {
    if (u.mode === 'rout') return;
    const tent = TENTS[u.side];
    Object.assign(u, { path: detour(this.land, [u.cx, u.cy], [[tent.x + (u.side ? -70 : 70), tent.y]]), mode: 'march', wait: 0, free: 2, fight: false, x: u.cx, y: u.cy });
  }
  do_wall(u) {
    if (this.walls.length < 24) this.walls.push({ side: u.side, x: u.cx + cos(u.a) * 46, y: u.cy + sin(u.a) * 46, a: u.a, len: 150, made: this.t });
  }

  // --- takımlara giden görüntü --------------------------------------------------------

  // Herkes kendini solda görür: sağdaki takıma alan yarım tur dönmüş gider, side 0 hep "biz"dir.
  // Görünmeyen düşman hiç yollanmaz
  view(team, { tour, still = false } = {}) {
    const back = team === 1, X = (x) => (back ? W - x : x), Y = (y) => (back ? H - y : y), A = (a) => (back ? a + PI : a), S = (s) => (back ? 1 - s : s);
    const open = !!this.over, seen = (u) => u.live > 0 && u.mode !== 'gone' && (open || u.side === team || u.home === team || !u.hidden);
    const xy = (o) => [X(o.x), Y(o.y)];
    return {
      war: true, still, open, tour, n: Math.round(this.clock * TICK * 1000), holder: this.holder < 0 ? -1 : S(this.holder), hold: back ? [this.hold[1], this.hold[0]] : [...this.hold],
      units: this.units.filter((u) => u.home === team || seen(u)).map((u) => ({
        id: u.id, owner: u.owner ?? 0, type: u.type, side: S(u.side), home: S(u.home), rank: u.rank, mode: u.live ? u.mode : 'gone', fight: u.fight, hidden: u.hidden, hot: u.calm < 1.5, busy: u.busy > 0,
        haste: u.haste > 0, ice: u.ice > 0, rage: u.rage > 0, veil: u.veil > 0, drum: u.drum > 0, shaky: u.shaky > 0, oath: u.oath, fee: u.fee, live: u.live, n: u.n, morale: u.morale, wait: u.mode === 'wait' ? u.wait : 0, left: u.path.length,
        men: seen(u) ? u.men.flatMap((m, i) => (m.hp > 0 ? [{ i, x: X(m.x), y: Y(m.y), a: A(m.a), swing: m.swing < SEND * TICK, hurt: m.hurt < SEND * TICK }] : [])) : [],
      })),
      couriers: this.couriers.filter((c) => open || c.side === team || !c.hidden).map((c) => ({ key: c.key % 256, id: c.id, side: S(c.side), purse: c.purse > 0, oath: c.oath, x: X(c.x), y: Y(c.y) })),
      shots: this.shots.slice(-250).map((s) => ({ key: (s.key ??= this.shotKey = ((this.shotKey ?? 0) + 1) % 65536), side: S(s.side), blast: s.blast > 0, x0: X(s.x0), y0: Y(s.y0), x: X(s.x), y: Y(s.y), t: s.t, time: s.time })),
      walls: this.walls.map((w) => ({ side: S(w.side), x: X(w.x), y: Y(w.y), a: A(w.a) })),
      bridges: this.bridges.slice(this.land.bridges.length).map((b) => ({ x: X(b.x), y: Y(b.y), a: A(b.a), len: b.len })),
      e: this.told(team, { S, xy, seen }),
    };
  }

  // Bu karedeki olaylardan takımın bilebileceği kadarı. Kısa diziler halinde: [ad, ...]
  told(team, { S, xy, seen }) {
    const out = [], count = {};
    for (const e of this.events) {
      const own = e.side === team, u = this.units[e.id], at = () => (seen(u) ? Math.round(xy({ x: u.cx, y: u.cy })[0]) : null);
      if (['clash', 'brace', 'charge', 'bow', 'boom', 'blast'].includes(e.type)) { if ((count[e.type] = (count[e.type] ?? 0) + 1) <= NOISE) out.push([e.type, ...xy(e).map(Math.round), ...(e.big ? [1] : [])]); }
      else if (e.type === 'death') out.push(['death', ...xy(e).map(Math.round), S(e.side), e.kind]);
      else if (e.type === 'courierDown') out.push(['courierDown', ...xy(e).map(Math.round), S(e.side), own ? e.id : null, own ? e.by : null, e.purse || 0]);
      else if (e.type === 'rider') { if (own) out.push(['rider', e.by]); }
      else if (e.type === 'noone') { if (own) out.push(['noone', e.id, e.by, e.purse]); }
      else if (e.type === 'sold') out.push(['sold', e.id, S(e.side), e.purse, e.by ?? null]);
      else if (['sent', 'delivered', 'rally', 'wall', 'waver', 'steady'].includes(e.type)) { if (own) out.push([e.type, e.id, ...(e.type === 'sent' ? [e.by] : e.oath ? [1] : [])]); }
      else if (e.type === 'rout') out.push(['rout', e.id, S(e.side), u.type, at()]);
      else if (e.type === 'bridge') { if (own || seen(u)) out.push(['bridge', S(e.side)]); }
      else if (e.type === 'seal') out.push(['seal', S(e.side)]);
      else if (e.type === 'law') out.push(seen(u) ? ['law', e.rule, e.what, e.depth, ...xy(e).map(Math.round)] : ['law', e.rule, e.what, e.depth]);
    }
    return out;
  }
}
