// ÇEVİRME maçının akışı: her gece biri zabıta olur, gerisi dolmuş sürer. Kovalamacanın kuralları public/cevirme/chase.js'tedir;
// burası zabıtayı seçer, oyuncuların girdilerini sıraya koyar, kareleri hazırlar, gecenin kazancını yazar. Yasayı en az kazanan yazar.
import { TICK } from '../public/durak/bus.js';
import { Chase } from '../public/cevirme/chase.js';
import { Wheel } from '../public/cevirme/wheel.js';
import { LEAST, POINT } from '../public/cevirme/rules.js';
import { encodeNight } from '../public/cevirme/frames.js';
import { dice } from '../public/durak/road.js';
import { KEY_BITS, openKeys } from '../public/durak/frames.js';
import { MAX_PLAYERS } from '../public/shared.js';
import { frameId } from '../public/wire.js';
import { Inbox } from './inbox.js';
const { hypot, floor, max, min, round } = Math;

const SEND = 2; // kaç adımda bir kare: saniyede 30
const RANGE = 1700; // bundan uzaktaki olay yollanmaz; en geniş ekranda görünenden biraz fazla
const IDLE = 0.4, AWAY = 4; // girdi bu kadar gelmezse ayak gazdan çekilir; bu kadar gelmezse aracı bot sürer (sn)
const ALL = new Set(['son', 'over']); // uzakta olsa da herkese giden olaylar
const NOTES = { dropped: 'c_inen', caught: 'c_ceza', fined: 'c_kesti', ducked: 'c_cok', fooled: 'c_yut' }; // gazete için
const tidy = (v) => (typeof v === 'number' && !Number.isInteger(v) ? round(v * 10) / 10 : v);

export class Beat extends Chase {
  falls = []; order = [];
  constructor(options) {
    super(options);
    this.inbox = new Map(this.rides.filter((b) => !b.bot).map((b) => [b.id, new Inbox(KEY_BITS, 48)])); // atlanan girdideki korna ve boşluk basışı kaybolmaz
    // Bağlantısı kopanın ya da başka sekmeye geçenin yerine bot sürer; kovalamaca durmaz
    this.spare = new Map(this.rides.filter((b) => !b.bot).map((b) => { const wheel = new Wheel(this, b, dice(options.seed * 17 + b.id)); b.skill = 1; return [b.id, wheel]; }));
    for (const b of this.rides) b.alive = true;
  }
  command(id, k, list) { this.inbox.get(id)?.push(k, list); } // tuşların biçimi: durak/frames.js, packKeys
  setInput(id) { const b = this.byId.get(id); if (b && !b.bot) { b.input = openKeys(0); this.inbox.get(id).list = []; } } // bağlantısı kopan
  punish(id) { const b = this.byId.get(id); if (b && !this.over) b.fx.flip = 3; } // ihbar cezası

  step() {
    for (const [id, q] of this.inbox) {
      const k = q.next(this.t, TICK), b = this.byId.get(id);
      if (k !== null) this.input(id, openKeys(k)); else if (q.idle > AWAY && this.t > 0 && !this.over) b.input = this.spare.get(id).think(); else if (q.idle > IDLE) this.input(id, openKeys(0));
    }
    super.step();
  }
  // Son kareden beri olanlar, ağdan gidecek hâliyle
  news() { return this.events.splice(0).filter((e) => e.type !== 'crowd').map((e) => { const o = {}; for (const k in e) if (e[k] !== undefined) o[k] = tidy(e[k]); return o; }); }

  // Gecede olmayan, zabıtayı izler
  eyeOf(id) { return this.byId.get(id) ?? this.cop; }
  view(id, tour, still) { return { who: this.eyeOf(id), eye: this.eyeOf(id).i, tour, still, n: this.tick, t: this.t, ack: this.inbox.get(id)?.ack ?? 0, rides: this.rides, cars: this.cars, stops: this.stops, gates: this.gates, wreck: this.wreck, things: this.props.length }; }
  hears({ who }, e) {
    if (e.type === 'ihbar') return who.cop; // ihbar yalnızca zabıtaya gelir
    const near = (o) => hypot(o.x - who.x, o.y - who.y) < RANGE; return ALL.has(e.type) || [e.id, e.other, e.from, e.by].includes(who.id) || (e.x !== undefined ? near(e) : e.id != null && near(this.byId.get(e.id)));
  }
}

export class CevirmeMatch {
  penalty = 'direksiyonu ters!'; // ihbarla suçlu bulunanın cezası
  rounds = LEAST;
  ready = new Set();
  served = new Map(); // kim kaç gece zabıta oldu
  result = null; // biten gecenin defteri

  constructor(room) { Object.assign(this, { room, seed: floor(room.rng() * 1e6) }); }

  get beat() { return this.room.arena; }
  lastRound() { return this.room.round >= this.rounds; }
  purse(p) { return floor(p.score / POINT); }
  pay(p, points) { p.score = max(0, p.score + points * POINT); }
  join() {} setReady() {} checkReady() {} fall() {}
  adopt(p, bot) { p.score = bot.score; } // yerine geçtiği botun kasasını alır; zabıtalık sırası kendinindir
  marking() { return null; }

  // Gecenin zabıtası: bu işi en az yapan, eşitlikte insan. İlk gece varsa bir bottur, herkes önce dolmuşu tanır
  chief(crew) {
    const first = !this.served.size, key = (p) => (this.served.get(p.id) ?? 0) * 2 + (p.bot === first ? 0 : 1);
    const best = min(...crew.map(key)), list = crew.filter((p) => key(p) === best), p = list[floor(this.room.rng() * list.length)];
    this.served.set(p.id, (this.served.get(p.id) ?? 0) + 1);
    return p.id;
  }

  prepare() {
    const { room } = this, { timing } = room, first = room.round === 1;
    if (room.players.filter((p) => p.connected && !p.sub).length < 2) return room.backToLobby('Yeterli oyuncu kalmadı, maç durdu.');
    const here = () => room.players.filter((p) => p.connected);
    while (here().length < LEAST && room.players.length < MAX_PLAYERS) room.addBot().sub = true; // dört kişiden azsa kalanı bot tamamlar
    const crew = here().map((p) => ({ id: p.id, name: p.name, color: p.color, bot: p.bot }));
    // Herkes bir gece zabıta olur; sonradan gelen için gece eklenir
    this.rounds = min(MAX_PLAYERS, max(this.rounds, crew.length, room.round - 1 + crew.filter((p) => !this.served.has(p.id)).length));
    const wait = (room.newRule ? timing.nightWithRule : timing.night) + (first ? (room.rode ? timing.ride : timing.curtain) : 0);
    Object.assign(this, { result: null, passed: new Set(), crew, cop: this.chief(crew) }); this.seed++;
    room.tour = (room.tour + 1) % 256;
    room.arena = new Beat({ crew, cop: this.cop, rules: room.rules.filter((r) => r.who), seed: this.seed, power: this.lastRound() ? 2 : 1, start: wait / 1000 });
    room.setPhase('countdown', wait, () => this.green());
    room.sync();
    this.send(true);
    room.runLoop();
  }
  // Yolu bitiren; bağlı herkes varınca sayım beklemeden başlar
  pass(p, of) {
    const { room, beat } = this, { night } = room.timing;
    if (of !== 'ride' || room.phase !== 'countdown' || room.round !== 1 || !room.rode || !beat.byId.has(p.id)) return;
    this.passed.add(p.id);
    if (room.phaseEndsAt - Date.now() <= night || !room.humans().every((q) => !q.connected || !beat.byId.has(q.id) || this.passed.has(q.id))) return;
    beat.t = max(beat.t, -night / 1000);
    room.setPhase('countdown', night, () => this.green());
    room.sync();
  }
  green() {
    const { room } = this;
    room.newRule = null;
    for (const p of room.players) if (this.beat.byId.has(p.id)) p.played++;
    room.setPhase('playing');
    room.sync();
  }

  send(still = false) {
    const { room, beat } = this;
    if (!still && beat.tick % SEND) return;
    const news = beat.news();
    for (const e of news) if (e.type === 'law') this.hit(e);
    for (const p of room.players) if (p.send) { const v = beat.view(p.id, room.tour, still); room.deliver(p, encodeNight(v), frameId(v), news.filter((e) => beat.hears(v, e)), still); }
  }
  // Yasa birini yakaladı
  hit({ rule: id, id: who }) { const { room } = this, rule = room.rules.find((r) => r.id === id), owner = rule && room.find(rule.owner); if (!rule) return; rule.kills++; if (owner?.id === who) owner.ownGoals++; }

  endRound() {
    const { room, beat } = this, rows = beat.over;
    this.send(true); // son kare atlanmaz
    for (const r of rows) {
      const p = room.find(r.id); if (!p) continue;
      p.score += r.cash; if (r.place === 1) p.wins++;
      for (const [k, name] of Object.entries(NOTES)) if (r.tally[k]) room.note(p.id, name, r.tally[k]);
      if (r.left) room.note(p.id, 'c_kaldi', r.left);
    }
    const order = rows.map((r) => r.id).reverse(); room.note(order[0], 'first');
    room.last = { winner: rows[0].id, loser: order[0] };
    this.result = rows.map(({ id, place, cop, cash, tally }) => ({ id, place, cop, cash, dropped: tally.dropped, fines: cop ? tally.fined : tally.caught, kasa: room.find(id)?.score ?? cash }));
    room.setPhase('roundEnd', room.timing.receipt, () => {
      clearInterval(room.loop);
      if (room.round >= this.rounds) room.finish();
      else room.hearCases(() => room.startPick(order));
    });
    room.sync();
  }

  // Geceye sonradan bakan da aynı semti kurabilsin: tohum, sıra, zabıta. Gerisi karelerdedir
  state() { return this.beat && this.crew && { tour: this.room.tour, seed: this.seed, power: this.beat.power, final: this.lastRound(), crew: this.crew, cop: this.cop, result: this.result }; }
}
