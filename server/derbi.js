// Gece Derbisi'nin akışı: her tur bir goldür. Golü yiyen takımdan topu en son kaptıran yasa yazar, beş gol atan kazanır.
// Maçın kuralları public/derbi/match.js'tedir; burası girdileri sıraya koyar, kareleri hazırlar, primleri ve skoru taşır.
import { Bot } from '../public/derbi/bot.js';
import { encodeDerby, openMove } from '../public/derbi/frames.js';
import { Match } from '../public/derbi/match.js';
import { FX, FY, GOALS, POINT, PRIM, TICK } from '../public/derbi/rules.js';
import { frameId } from '../public/wire.js';
import { Inbox } from './inbox.js';
const { floor, max, round } = Math;

const SEND = 2; // kaç adımda bir kare: saniyede 30
const IDLE = 0.4, AWAY = 3; // bu kadar süre girdi gelmezse oyuncu durur, uzarsa yerine bot oynar (sn)
const AGAIN = 3; // aynı oyuncuya üst üste çalma ve blok primi için geçmesi gereken süre (sn)
const COUNTS = { goals: 'gol', assists: 'asist', blocks: 'blok', steals: 'calma', shots: 'sut', falls: 'dusme', cards: 'kart' };

export class Derby extends Match {
  falls = []; order = [];
  constructor(options) {
    super(options);
    this.inbox = new Map(this.players.filter((p) => !p.bot).map((p) => [p.id, new Inbox(0x7ffff, 96)]));
    this.stand = new Map(); // bağlantısı kopanın yerine oynayan bot
    this.paid = new Map();
    for (const p of this.players) p.alive = true;
  }

  // Girdisi gelen oyuncu yerini bottan geri alır
  command(id, k, list) { if (this.inbox.get(id)?.push(k, list)) this.cover(id, false); }
  setInput(id) { if (this.inbox.has(id)) { this.inbox.get(id).list = []; this.cover(id, true); } } // bağlantısı kopan
  cover(id, on) {
    if (this.stand.has(id) === on) return;
    if (on) { const bot = new Bot(this, this.byId.get(id)); this.stand.set(id, bot); this.bots.push(bot); return; }
    this.bots = this.bots.filter((b) => b !== this.stand.get(id));
    this.stand.delete(id);
  }

  step() {
    for (const [id, q] of this.inbox) {
      const k = q.next(this.tick * TICK, TICK), p = this.byId.get(id);
      if (this.stand.has(id)) continue;
      if (k !== null) this.input(id, openMove(k));
      else if (q.idle > IDLE) { this.input(id, { a: p.a }); p.charge = 0; if (q.idle > AWAY) this.cover(id, true); } // yarım kalan şut vurulmaz
    }
    super.step();
  }

  reward(p, kind) {
    if (this.phase !== 'play') return;
    if (kind === 'calma' || kind === 'blok') { const key = `${kind}/${p.id}`; if (this.t - (this.paid.get(key) ?? -AGAIN) < AGAIN) return; this.paid.set(key, this.t); }
    this.say('prim', { id: p.id, kind });
  }
  goal(b, side) { super.goal(b, side); this.over = this.scorer; }
  // Golden sonra sahadakiler oda yasaya geçene kadar sevinir
  close() { this.left = 60; if (this.sides.some((s) => s.score >= GOALS)) this.say('end', { side: this.scorer.side }); }
  // İhbarla suçlu bulunan sarı kart görür; hakemin gördüğü faul Match'teki gibidir
  punish(s, v) { if (v) return super.punish(s, v); const p = this.byId.get(s); if (p && p.out <= 0 && this.phase === 'play') this.card(p); }

  // Son kareden beri olanlar, ağdan gidecek hâliyle
  told() { return this.events.splice(0).map((e) => { const o = {}; for (const k in e) if (e[k] !== undefined) o[k] = typeof e[k] === 'number' && !Number.isInteger(e[k]) ? round(e[k] * 100) / 100 : e[k]; return o; }); }
}

export class DerbiMatch {
  standIns = true; // çıkanın yerine bot gelir
  short(p) { return this.room.crowd(p.team) < this.room.crowd(1 - p.team); }
  penalty = 'sarı kart!'; // ihbarla suçlu bulunanın cezası
  rounds = GOALS * 2 - 1;
  ready = new Set();
  wins = [0, 0]; // atılan goller
  keep = { fire: [0, 0], first: null, at: 0 }; // sıradaki bölüme kalanlar
  sheet = new Map(); // oyuncunun maç boyunca yaptıkları
  cards = new Map();
  result = null; // son golün bilgisi

  constructor(room) { Object.assign(this, { room, seed: floor(room.rng() * 1e6) }); for (const p of room.players) p.deaths = 0; }

  get derby() { return this.room.arena; }
  lastRound() { return this.wins.every((w) => w === GOALS - 1); } // altın gol
  purse(p) { return floor(p.score / POINT); }
  pay(p, points) { p.score = max(0, p.score + points * POINT); }
  join() {} setReady() {} checkReady() {}
  // Kart görüp dışarıda bekleyen de işaret koyabilir: sahada gizli bir şey yoktur
  marking(p) { return ['countdown', 'playing'].includes(this.room.phase) && this.derby?.byId.has(p.id) ? [-FX, -FY, FX, FY] : null; }

  prepare() {
    const { room } = this, { timing } = room, first = room.round === 1;
    room.evenTeams({ held: true });
    const active = [...room.players]; // kopan da sahadadır, yerine bot oynar
    if (room.lonely || ![0, 1].every((t) => active.some((p) => p.team === t))) return room.backToLobby('Yeterli oyuncu kalmadı, maç durdu.');
    // Diziliş her golde değişir: ilk sıradaki ortada başlar
    const at = new Map(active.map((p) => [p.id, room.rng()])), crew = active.sort((a, b) => a.team - b.team || at.get(a.id) - at.get(b.id)).map((p) => ({ id: p.id, name: p.name, color: p.color, bot: p.bot, team: p.team, cards: this.cards.get(p.id) ?? 0 }));
    const wait = (room.newRule ? timing.whistleWithRule : timing.whistle) + (first ? (room.rode ? timing.ride : timing.curtain) : 0);
    Object.assign(this, { crew, result: null, passed: new Set(), sent: 0, start: this.keep });
    this.seed++;
    room.tour = (room.tour + 1) % 256;
    room.arena = new Derby({ crew, rules: room.rules.filter((r) => r.who), seed: this.seed, score: [...this.wins], ...this.keep, wait: wait / 1000 });
    for (const p of active) if (!p.connected) room.arena.setInput(p.id);
    room.setPhase('countdown', wait, () => this.green());
    room.sync();
    this.send(true);
    room.runLoop();
  }
  // Tünelden çıkan; bağlı herkes çıkınca başlama vuruşu beklemeden yapılır
  pass(p, of) {
    const { room, derby } = this, { whistle } = room.timing;
    if (of !== 'ride' || room.phase !== 'countdown' || room.round !== 1 || !room.rode || !derby.byId.has(p.id)) return;
    this.passed.add(p.id);
    if (room.phaseEndsAt - Date.now() <= whistle || !room.humans().every((q) => !q.connected || !derby.byId.has(q.id) || this.passed.has(q.id))) return;
    derby.left = Math.min(derby.left, whistle / 1000);
    room.setPhase('countdown', whistle, () => this.green());
    room.sync();
  }
  green() {
    const { room } = this;
    room.newRule = null;
    for (const p of room.players) if (this.derby.byId.has(p.id)) p.played++;
    room.setPhase('playing');
    room.sync();
  }

  send(still = false) {
    const { room, derby } = this;
    if (!still && derby.tick - this.sent < SEND) return;
    this.sent = derby.tick;
    const news = derby.told(), body = encodeDerby(derby, room.tour, still), id = frameId({ tour: room.tour, n: derby.tick });
    for (const e of news) this.hear(e);
    for (const p of room.players) if (p.send) { const own = body.slice(); new DataView(own.buffer).setUint32(10, derby.inbox.get(p.id)?.ack ?? 0); room.deliver(p, own, id, news, still); }
  }
  // Primler, yasaların yakaladıkları ve kimin kimi devirdiği
  hear(e) {
    const { room } = this;
    if (e.type === 'prim') { const p = room.find(e.id); if (p) p.score += PRIM[e.kind]; }
    if (e.type === 'law') { const rule = room.rules.find((r) => r.id === e.rule), owner = rule && room.find(rule.owner); if (rule) rule.kills++; if (owner?.id === e.id) owner.ownGoals++; }
    if (e.type === 'fall' && e.by !== null) { const p = room.find(e.by); room.note(e.by, 'pushed'); if (p && p.team !== room.find(e.id)?.team) room.grudge(p, e.id); }
    if (e.type === 'video') room.note(e.by, 'd_var');
    if (e.type === 'refdown') room.note(e.id, 'd_hakem');
    if (e.type === 'card' && e.kind === 'red') room.note(e.id, 'd_kirmizi');
    if (e.type === 'post') room.note(e.id, 'd_direk');
    if (e.type === 'goal' && e.own && e.id !== null) room.note(e.id, 'd_kendi');
  }
  fall() {}

  endRound() {
    const { room, derby } = this, { side } = derby.over, lost = 1 - side;
    this.send(true); // son kare atlanmaz
    this.wins = derby.sides.map((s) => s.score);
    this.keep = { fire: derby.sides.map((s) => s.fire), first: lost, at: derby.t };
    for (const p of derby.players) {
      const q = room.find(p.id), got = derby.stats.get(p.id), sum = this.sheet.get(p.id) ?? {};
      this.cards.set(p.id, p.cards);
      for (const [k, key] of Object.entries(COUNTS)) { sum[k] = (sum[k] ?? 0) + got[k]; if (got[k]) room.note(p.id, `d_${key}`, got[k]); }
      this.sheet.set(p.id, sum);
      if (!q) continue;
      q.deaths += got.falls;
      if (got.falls) room.note(p.id, 'fell', got.falls);
      if (q.team === side) q.wins++;
    }
    // Yasayı golde topu kaptıran yazar; o yoksa takım arkadaşları, sonra öbür takım
    const rank = (p) => (p.id === derby.loser ? 0 : p.team === lost ? 1 : 2), order = [...derby.players].sort((a, b) => rank(a) - rank(b)).map((p) => p.id);
    room.note(order[0], 'first');
    room.last = { winner: side, loser: order[0] };
    const over = this.wins.some((w) => w >= GOALS);
    this.result = { ...derby.scorer, loser: order[0], over };
    room.setPhase('roundEnd', over ? room.timing.fulltime : room.timing.goal, () => {
      clearInterval(room.loop);
      if (over) room.finish();
      else room.hearCases(() => room.startPick(order));
    });
    room.sync();
  }

  // Maça sonradan bakan da aynı sahayı kurabilsin
  state() {
    const { derby, room, result, wins } = this, sheet = result?.over ? this.crew.map(({ id }) => ({ id, ...this.sheet.get(id), prim: room.find(id)?.score ?? 0 })) : null;
    return { wins, point: POINT, final: this.lastRound(), result, sheet, ...(derby && { tour: room.tour, crew: this.crew, score: derby.sides.map((s) => s.score), at: this.start.at, first: this.start.first }) };
  }
}
