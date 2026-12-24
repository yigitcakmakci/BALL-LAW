// Bir oda: oyuncular, turlar, kural seçimi ve puanlar.
import { randomUUID } from 'node:crypto';
import { COLORS, MAX_PLAYERS, MAX_RULES, WHAT, WHO, ruleText } from '../public/shared.js';
import { Arena, TICK } from './arena.js';

const BOT_NAMES = ['Bot Nuri', 'Bot Şükran', 'Bot Cemal', 'Bot Perihan', 'Bot Rıza', 'Bot Müjgan', 'Bot Hilmi'];

export const TIMING = {
  countdown: 3000,
  countdownWithRule: 5500,
  roundEnd: 3800,
  pick: 15000,
  pickBlank: 30000, // boş kart yazı yazmayı gerektiriyor
  botPick: 3500,
  lobbyGrace: 60_000, // bağlantısı kopan oyuncunun yeri ne kadar tutulur
  matchGrace: 300_000,
};

const ROUNDS = 10;
const BLANK_CHANCE = 0.2;
const REPORT_WINDOW = 8000;

export class Room {
  constructor(code, { timing = {}, rounds = ROUNDS, rng = Math.random, getLink = () => ({ url: null, pending: false }), onEmpty = () => {} } = {}) {
    this.code = code;
    this.timing = { ...TIMING, ...timing };
    this.rounds = rounds;
    this.rng = rng;
    this.getLink = getLink;
    this.onEmpty = onEmpty;
    this.players = [];
    this.nextPlayerId = 1;
    this.phase = 'lobby'; // lobby | countdown | playing | roundEnd | picking | final
    this.round = 0;
    this.rules = []; // yürürlükteki yasalar
    this.history = []; // kaldırılanlar dahil hepsi
    this.nextRuleId = 1;
    this.pick = null;
    this.newRule = null;
    this.last = null;
    this.reports = new Map();
    this.reportedAt = new Map();
    this.notice = null;
    this.arena = null;
    this.timer = null;
    this.loop = null;
    this.phaseEndsAt = 0;
  }

  // --- oyuncular ---------------------------------------------------------

  humans() { return this.players.filter((p) => !p.bot); }
  host() { return this.humans().find((p) => p.connected) ?? null; }
  find(id) { return this.players.find((p) => p.id === id); }

  addPlayer(name, { bot = false, send = null, color = null } = {}) {
    if (this.players.length >= MAX_PLAYERS) return null;
    let unique = name;
    for (let i = 2; this.players.some((p) => p.name === unique); i++) unique = `${name} ${i}`;
    const player = {
      id: this.nextPlayerId++,
      token: randomUUID(),
      name: unique,
      color: this.freeColor(),
      bot,
      send,
      connected: true,
      score: 0,
      wins: 0,
      ownGoals: 0,
      dropTimer: null,
    };
    this.players.push(player);
    if (color !== null) this.takeColor(player, color); // geçen seferki rengi boşsa onu ver
    this.sync();
    return player;
  }

  freeColor() { return COLORS.findIndex((_, i) => !this.players.some((p) => p.color === i)); }

  // Bir renk tek kişinindir. Botlar rengini insana bırakır.
  takeColor(p, color) {
    if (!Number.isInteger(color) || !COLORS[color] || p.color === color) return null;
    const owner = this.players.find((q) => q !== p && q.color === color);
    if (owner && (!owner.bot || this.phase !== 'lobby')) return owner;
    if (owner) owner.color = p.color;
    p.color = color;
    return null;
  }

  chooseColor(p, color) {
    if (this.phase !== 'lobby') return; // maçta renk değişirse kimin kim olduğu karışır
    const owner = this.takeColor(p, color);
    if (owner) p.send?.(JSON.stringify({ t: 'toast', kind: 'report', text: `Bu rengi ${owner.name} aldı, başka bir renk seç.` }));
    this.sync();
  }

  addBot() {
    const name = BOT_NAMES.find((n) => !this.players.some((p) => p.name === n)) ?? 'Bot';
    return this.addPlayer(name, { bot: true });
  }

  removeBot() {
    const bot = this.players.findLast((p) => p.bot);
    if (bot) this.remove(bot);
  }

  reconnect(token, send) {
    const p = this.players.find((q) => q.token === token);
    if (!p) return null;
    clearTimeout(p.dropTimer);
    p.send = send;
    p.connected = true;
    this.sync();
    return p;
  }

  disconnect(p) {
    p.connected = false;
    p.send = null;
    this.arena?.setInput(p.id, 0, 0);
    const wait = this.phase === 'lobby' ? this.timing.lobbyGrace : this.timing.matchGrace;
    clearTimeout(p.dropTimer);
    p.dropTimer = setTimeout(() => this.remove(p), wait);
    p.dropTimer.unref?.();
    // Yasayı yazacak kişi koptuysa herkesi bekletme
    if (this.phase === 'picking' && this.pick.by === p.id) this.setPhase('picking', this.timing.botPick, () => this.enactRandom());
    this.sync();
  }

  remove(p) {
    clearTimeout(p.dropTimer);
    this.players = this.players.filter((q) => q !== p);
    if (!this.humans().length) return this.close();
    this.sync();
  }

  close() {
    clearTimeout(this.timer);
    clearInterval(this.loop);
    for (const p of this.players) clearTimeout(p.dropTimer);
    this.onEmpty(this);
  }

  // --- tur akışı ----------------------------------------------------------

  setPhase(phase, ms, next) {
    clearTimeout(this.timer);
    this.phase = phase;
    this.phaseEndsAt = ms ? Date.now() + ms : 0;
    if (ms) this.timer = setTimeout(next, ms);
  }

  start(p) {
    if (p !== this.host() || (this.phase !== 'lobby' && this.phase !== 'final')) return;
    if (this.players.filter((q) => q.connected).length < 2) return;
    this.round = 0;
    this.rules = [];
    this.history = [];
    this.newRule = null;
    this.last = null;
    for (const q of this.players) { q.score = 0; q.wins = 0; q.ownGoals = 0; }
    this.nextRound();
  }

  backToLobby(notice = null) {
    this.setPhase('lobby');
    this.arena = null;
    this.round = 0;
    this.rules = [];
    this.pick = null;
    this.newRule = null;
    this.notice = notice;
    this.sync();
    this.notice = null;
  }

  nextRound() {
    const active = this.players.filter((p) => p.connected);
    if (active.length < 2) return this.backToLobby('Yeterli oyuncu kalmadı, maç durdu.');
    this.round++;
    this.pick = null;
    const top = Math.max(...active.map((p) => p.score));
    this.arena = new Arena({
      players: active.map((p) => ({ id: p.id, bot: p.bot, leader: top > 0 && p.score === top })),
      rules: this.rules.filter((r) => r.who),
      power: this.round === this.rounds ? 2 : 1,
      rng: this.rng,
    });
    this.setPhase('countdown', this.newRule ? this.timing.countdownWithRule : this.timing.countdown, () => this.play());
    this.sync();
    this.broadcast({ ...this.arena.snapshot(), still: true });
  }

  play() {
    this.newRule = null;
    this.setPhase('playing');
    this.sync();
    this.runLoop();
  }

  runLoop() {
    clearInterval(this.loop);
    const arena = this.arena;
    let prev = performance.now(), acc = 0, sent = arena.tick, falls = 0;
    this.loop = setInterval(() => {
      const now = performance.now();
      acc = Math.min(acc + (now - prev) / 1000, 0.25);
      prev = now;
      while (acc >= TICK) { acc -= TICK; arena.step(); }
      if (arena.tick > sent) { sent = arena.tick; this.broadcast(arena.snapshot(), true); }
      if (arena.falls.length > falls) {
        for (const f of arena.falls.slice(falls)) this.scoreFall(f);
        falls = arena.falls.length;
        this.sync();
      }
      if (arena.over && this.phase === 'playing') this.endRound();
    }, 8); // Windows zamanlayıcısı 16 ms'yi 31'e yuvarlar; kısa aralık her adımda bir kare demek
  }

  scoreFall({ id, rule }) {
    if (!rule) return;
    rule.kills++;
    const owner = this.find(rule.owner);
    if (rule.owner === id) { if (owner) owner.ownGoals++; } else if (owner) owner.score++;
  }

  endRound() {
    const { order } = this.arena;
    const winner = this.find(order.at(-1));
    const second = this.find(order.at(-2));
    if (winner) { winner.score += 3; winner.wins++; }
    if (second && order.length > 2) second.score += 1;
    this.last = { winner: order.at(-1), second: order.length > 2 ? order.at(-2) : null, loser: order[0] };
    // kazanan bu sırada arenada zafer turu atar
    this.setPhase('roundEnd', this.timing.roundEnd, () => {
      clearInterval(this.loop);
      if (this.round >= this.rounds) this.finish();
      else this.startPick(order);
    });
    this.sync();
  }

  finish() {
    this.arena = null;
    this.setPhase('final');
    this.sync();
  }

  // --- kural koyma ----------------------------------------------------------

  startPick(order) {
    // ilk düşen yazar; oyundan çıktıysa sıradaki
    const by = order.map((id) => this.find(id)).find(Boolean);
    if (!by) return this.nextRound();
    this.pick = {
      by: by.id,
      ...this.deal(),
      blank: !by.bot && this.rng() < BLANK_CHANCE,
      full: this.rules.length >= MAX_RULES,
      sel: { who: null, what: null, drop: null },
    };
    const auto = by.bot || !by.connected;
    const ms = auto ? this.timing.botPick : this.pick.blank ? this.timing.pickBlank : this.timing.pick;
    this.setPhase('picking', ms, () => this.enactRandom());
    this.sync();
  }

  deal() {
    const active = new Set(this.rules.map((r) => r.what));
    const taken = (who, what) => this.rules.some((r) => r.who === who && r.what === what);
    const whoPool = Object.keys(WHO).filter((k) => !WHO[k].needs || active.has(WHO[k].needs));
    const draw = (pool) => {
      const rest = [...pool], out = [];
      while (out.length < 3) out.push(rest.splice(Math.floor(this.rng() * rest.length), 1)[0]);
      return out;
    };
    const who = draw(whoPool);
    // zincir kurmayı mümkün kılan kart varsa çoğu zaman eldekilere girsin
    const linking = whoPool.filter((k) => WHO[k].needs && !who.includes(k));
    if (linking.length && this.rng() < 0.5) who[2] = linking[Math.floor(this.rng() * linking.length)];
    const what = draw(Object.keys(WHAT));
    const blocked = who.flatMap((a) => what.filter((b) => taken(a, b)).map((b) => `${a}+${b}`));
    return { who, what, blocked };
  }

  select(p, { who, what, drop }) {
    const { pick } = this;
    if (this.phase !== 'picking' || pick.by !== p.id) return;
    if (pick.who.includes(who)) pick.sel.who = who;
    if (pick.what.includes(what)) pick.sel.what = what;
    if (pick.full && this.rules.some((r) => r.id === drop)) pick.sel.drop = drop;
    this.sync();
  }

  enact(p, text) {
    const { pick } = this;
    if (this.phase !== 'picking' || pick.by !== p.id) return;
    if (typeof text === 'string' && pick.blank) {
      const clean = cleanText(text, 60);
      if (clean.length >= 3) this.addRule({ text: clean });
      return;
    }
    const { who, what } = pick.sel;
    if (who && what && !pick.blocked.includes(`${who}+${what}`)) this.addRule({ who, what });
  }

  enactRandom() {
    const { pick } = this;
    const options = pick.who.flatMap((who) => pick.what.map((what) => ({ who, what })))
      .filter((o) => !pick.blocked.includes(`${o.who}+${o.what}`));
    // seçilmiş olan yarım kaldıysa ona uy
    const fits = options.filter((o) => (!pick.sel.who || o.who === pick.sel.who) && (!pick.sel.what || o.what === pick.sel.what));
    const pool = fits.length ? fits : options;
    this.addRule(pool[Math.floor(this.rng() * pool.length)]);
  }

  addRule(def) {
    const owner = this.find(this.pick.by);
    const rule = {
      id: this.nextRuleId++,
      owner: owner?.id ?? null,
      ownerName: owner?.name ?? 'Meçhul',
      ownerColor: owner?.color ?? 7,
      round: this.round,
      kills: 0,
      dropped: false,
      ...def,
    };
    if (this.pick.full) {
      const drop = this.rules.find((r) => r.id === this.pick.sel.drop) ?? this.rules[0];
      drop.dropped = true;
      this.rules = this.rules.filter((r) => r !== drop);
    }
    this.rules.push(rule);
    this.history.push(rule);
    this.newRule = rule;
    this.nextRound();
  }

  // --- boş kart kuralları için ihbar -------------------------------------------

  report(p, targetId) {
    const target = this.find(targetId);
    const inMatch = this.phase !== 'lobby' && this.phase !== 'final';
    if (!inMatch || !target || target.bot || target === p || !this.rules.some((r) => r.text)) return;
    const now = Date.now();
    if (now - (this.reportedAt.get(p.id) ?? 0) < 1500 || (target.immuneUntil ?? 0) > now) return;
    this.reportedAt.set(p.id, now);

    const votes = (this.reports.get(targetId) ?? []).filter((v) => now - v.at < REPORT_WINDOW && v.by !== p.id);
    votes.push({ by: p.id, at: now });
    const others = this.humans().filter((q) => q.connected && q !== target).length;
    const need = Math.min(2, others);
    if (votes.length >= need) {
      this.reports.delete(targetId);
      target.immuneUntil = now + 6000;
      target.score = Math.max(0, target.score - 1);
      this.arena?.punish(targetId);
      this.broadcast({ t: 'toast', kind: 'guilty', text: `${target.name} suçlu bulundu: 1 puan gitti, kontroller ters!` });
      this.sync();
    } else {
      this.reports.set(targetId, votes);
      this.broadcast({ t: 'toast', kind: 'report', text: `${p.name}, ${target.name} için ihbarda bulundu (${votes.length}/${need})` });
    }
  }

  // --- gelen mesajlar ------------------------------------------------------------

  handle(p, m) {
    switch (m.t) {
      case 'in':
        if (Number.isFinite(m.x) && Number.isFinite(m.y)) this.arena?.setInput(p.id, m.x, m.y);
        break;
      case 'dash': if (this.phase === 'playing') this.arena.pressDash(p.id); break;
      case 'ghost':
        if (this.phase === 'playing' && Number.isFinite(m.x) && Number.isFinite(m.y)) this.arena.ghostPush(p.id, m.x, m.y);
        break;
      case 'start': this.start(p); break;
      case 'lobby': if (p === this.host() && this.phase === 'final') this.backToLobby(); break;
      case 'bot':
        if (p !== this.host() || this.phase !== 'lobby') break;
        if (m.add) this.addBot(); else this.removeBot();
        break;
      case 'color': this.chooseColor(p, m.color); break;
      case 'sel': this.select(p, m); break;
      case 'enact': this.enact(p, m.text); break;
      case 'report': this.report(p, m.id); break;
    }
  }

  // --- giden mesajlar --------------------------------------------------------------

  state() {
    const rule = (r) => ({
      id: r.id, owner: r.owner, ownerName: r.ownerName, ownerColor: r.ownerColor,
      who: r.who ?? null, round: r.round, kills: r.kills, dropped: r.dropped, custom: !!r.text, text: ruleText(r),
    });
    return {
      t: 'room',
      code: this.code,
      link: this.getLink().url,
      linkPending: this.getLink().pending,
      phase: this.phase,
      left: this.phaseEndsAt ? Math.max(0, this.phaseEndsAt - Date.now()) : null,
      round: this.round,
      rounds: this.rounds,
      host: this.host()?.id ?? null,
      players: this.players.map((p) => ({
        id: p.id, name: p.name, color: p.color, bot: p.bot, on: p.connected,
        score: p.score, wins: p.wins, ownGoals: p.ownGoals,
        in: !!this.arena?.byId.has(p.id), alive: !!this.arena?.byId.get(p.id)?.alive,
      })),
      rules: this.rules.map(rule),
      newRule: this.newRule && rule(this.newRule),
      history: this.phase === 'final' ? this.history.map(rule) : null,
      pick: this.pick,
      last: this.last,
      notice: this.notice,
    };
  }

  sync() { this.broadcast(this.state()); }

  broadcast(msg, droppable = false) {
    const data = JSON.stringify(msg);
    for (const p of this.players) p.send?.(data, droppable);
  }
}

export function cleanText(s, max) {
  return [...String(s).replace(/[\p{C}\s]+/gu, ' ').trim()].slice(0, max).join('').trim();
}
