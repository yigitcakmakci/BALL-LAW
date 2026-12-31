// Parti oyunlarının ortak maç akışı: KALABALIK ve sonrakiler. Oyunun kuralları public/<oyun>/game.js'tedir; burası turları kurar,
// girdileri sıraya koyar, herkese kendi göreceği kareyi yollar ve puanı yazar. Yasayı, oyunun seçtiği kişi ya da turun sonuncusu yazar.
import { GAMES } from '../public/parti/games.js';
import { KEYS, PRESS, TICK } from '../public/parti/table.js';
import { encodeParti } from '../public/parti/frames.js';
import { MODES } from '../public/modes.js';
import { MAX_PLAYERS } from '../public/shared.js';
import { frameId } from '../public/wire.js';
import { Inbox } from './inbox.js';
const { floor, max, min } = Math;

const SEND = 3, IDLE = 0.4, AWAY = 5; // kaç adımda bir kare; girdi bu kadar gelmezse durur, bu kadar gelmezse yerine bot oynar (sn)

export class PartiMatch {
  penalty = 'kontrolleri ters!';
  ready = new Set();
  result = null; // biten turun cetveli
  keep = {}; // turdan tura taşınan

  constructor(room) {
    this.room = room; this.def = GAMES[room.mode]; this.seed = floor(room.rng() * 1e6);
    this.keep = this.def.open?.(room) ?? {};
    this.rounds = min(room.rounds, room.law ? this.def.rounds : this.def.bare);
    this.map = this.def.maps ? (Object.hasOwn(this.def.maps, room.map ?? '') ? room.map : null) : null;
    if (MODES[room.mode].teams) this.wins = [0, 0];
  }
  get game() { return this.room.arena; }
  get point() { return MODES[this.room.mode].point ?? 1; }
  lastRound() { return this.room.round >= this.rounds; }
  purse(p) { return floor(p.score / this.point); }
  pay(p, points) { p.score = max(0, p.score + points * this.point); }
  join() {} setReady() {} checkReady() {} fall() {}
  adopt(p, bot) { p.score = bot.score; p.team = bot.team; }
  marking() { return null; }

  prepare() {
    const { room, def } = this, { timing } = room, first = room.round === 1;
    if (room.players.filter((p) => p.connected && !p.sub).length < 2) return room.backToLobby('Yeterli oyuncu kalmadı, maç durdu.');
    const here = () => room.players.filter((p) => p.connected);
    while (here().length < def.least && room.players.length < MAX_PLAYERS) room.addBot().sub = true;
    if (this.wins) { room.evenTeams({ held: true }); const side = (t) => here().filter((p) => p.team === t).length; while (side(0) !== side(1) && room.players.length < MAX_PLAYERS) room.addBot(Number(side(1) < side(0))).sub = true; } // takımlar denk
    const crew = this.crew = here().map((p) => ({ id: p.id, name: p.name, color: p.color, bot: p.bot, team: p.team }));
    const wait = (room.newRule ? timing.nightWithRule : def.wait ?? timing.night) + (first ? (room.rode ? timing.ride : timing.curtain) : 0);
    Object.assign(this, { result: null, passed: new Set() }); this.seed++;
    room.tour = (room.tour + 1) % 256;
    const maps = Object.keys(def.maps ?? {}), map = this.map ?? maps[(this.seed + room.round) % (maps.length || 1)] ?? null;
    room.arena = new def.Game({ crew, rules: room.rules.filter((r) => r.who), seed: this.seed, power: this.lastRound() ? 2 : 1, start: wait / 1000, round: room.round, final: this.lastRound(), keep: this.keep, map });
    this.inbox = new Map(crew.filter((p) => !p.bot).map((p) => [p.id, new Inbox(KEYS, PRESS)]));
    room.setPhase('countdown', wait, () => this.green());
    room.sync();
    this.send(true);
    room.runLoop();
    const { arena } = room, step = arena.step.bind(arena);
    arena.step = () => { this.drive(arena); step(); };
  }
  // Yolu bitiren; bağlı herkes varınca sayım beklemeden başlar
  pass(p, of) {
    const { room, game, def } = this, left = def.wait ?? room.timing.night;
    if (of !== 'ride' || room.phase !== 'countdown' || room.round !== 1 || !room.rode || !game.byId.has(p.id)) return;
    this.passed.add(p.id);
    if (room.phaseEndsAt - Date.now() <= left || !room.humans().every((q) => !q.connected || !game.byId.has(q.id) || this.passed.has(q.id))) return;
    game.t = max(game.t, -left / 1000);
    room.setPhase('countdown', left, () => this.green());
    room.sync();
  }
  green() {
    const { room } = this;
    room.newRule = null; this.game.t = max(this.game.t, 0);
    for (const p of room.players) if (this.game.byId.has(p.id)) p.played++;
    room.setPhase('playing');
    room.sync();
  }

  // Her adımın girdileri. Bağlantısı kopanın yerine bot oynar
  drive(game) {
    for (const p of game.players) {
      const q = this.inbox.get(p.id), k = q?.next(game.t, TICK);
      if (q && k !== null) { p.away = false; p.keys = k; } else if (q && q.idle <= AWAY) { if (q.idle > IDLE) p.keys = 0; } else p.away = true;
    }
  }
  command(id, k, list) { this.inbox?.get(id)?.push(k, list); }
  handle(p, m) { if (this.room.phase === 'playing' && this.game?.byId.has(p.id) && !this.game.over) this.game.act(p.id, m); }

  send(still = false) {
    const { room, game, def } = this;
    if (!game || (!still && game.tick % SEND)) return;
    if (game.dirty) { game.dirty = false; room.sync(); } // oyunun odayla giden bilgisi değişti
    const news = game.news();
    for (const e of news) if (e.type === 'law') this.hit(e);
    for (const p of room.players) if (p.send) {
      const head = { tour: room.tour, n: game.tick, t: game.t, ack: this.inbox.get(p.id)?.ack ?? 0, still };
      room.deliver(p, encodeParti(def.shape, game.pack(p.id), head), frameId(head), news.filter((e) => game.hears(p.id, e)), still);
    }
  }
  hit({ rule: id, id: who }) { const { room } = this, rule = room.rules.find((r) => r.id === id), owner = rule && room.find(rule.owner); if (!rule) return; rule.kills++; if (owner?.id === who) owner.ownGoals++; }

  endRound() {
    const { room, game } = this, { rows, writer, side } = game.over;
    game.tick += (SEND - (game.tick % SEND)) % SEND; this.send();
    for (const p of game.players) for (const [k, n] of Object.entries(p.tally)) room.note(p.id, k, n);
    for (const r of rows) { const p = room.find(r.id); if (p) p.score = max(0, p.score + r.points); }
    if (this.wins && side !== undefined) this.wins[side]++;
    const best = room.find(rows[0].id), order = [...new Set([writer, ...rows.map((r) => r.id).reverse()])].filter((id) => id !== null && room.find(id)); if (best && !this.wins) best.wins++;
    if (order.length) room.note(order[0], 'first');
    room.last = { winner: side ?? rows[0].id, loser: order[0] ?? null };
    this.result = { ...game.over, rows: rows.map((r) => ({ ...r, total: room.find(r.id)?.score ?? r.points })), writer: order[0] ?? null, last: this.done() };
    game.closed?.(this); // tur kapanırken oyunun son sözü
    room.setPhase('roundEnd', this.def.end ?? room.timing.receipt, () => {
      clearInterval(room.loop);
      if (this.done()) room.finish(); else room.hearCases(() => room.startPick(order));
    });
    room.sync();
  }
  done() { return this.lastRound() || (this.wins && max(...this.wins) > this.rounds / 2); }

  state(viewer) {
    const { room, game } = this; if (!game?.players) return null;
    return { tour: room.tour, final: this.lastRound(), crew: this.crew, map: game.map, power: game.power, rounds: this.rounds, wins: this.wins ?? null, result: this.result, info: game.info(viewer.id) };
  }
}
