// SON DURAK maçının akışı: her tur garajdan iskeleye bir seferdir. Yarışın kuralları public/durak/race.js'tedir;
// burası oyuncuların girdilerini sıraya koyar, kareleri hazırlar, seferin parasını yazar. Yasayı sonuncu yazar.
import { TICK } from '../public/durak/bus.js';
import { Race } from '../public/durak/race.js';
import { POINT } from '../public/durak/rules.js';
import { encodeTrip, openKeys } from '../public/durak/frames.js';
import { frameId } from '../public/wire.js';
const { hypot, floor, max, round } = Math;

const TRIPS = 5; // bir maç kaç sefer
const SEND = 2; // kaç adımda bir kare: saniyede 30
const RANGE = 2100; // bundan uzaktaki araç yollanmaz; en geniş ekranda görünenden biraz fazla
const IDLE = 0.4; // bu kadar süre girdi gelmezse ayak gazdan çekilir (sn)
const STACK = 5; // sırada bundan çok girdi birikirse eskileri atlanır, yoksa direksiyon hep geriden gelir
const ALL = new Set(['law', 'finish', 'lead', 'swap', 'over', 'folk', 'riders', 'train']); // uzakta olsa da herkese giden olaylar
const packed = (r) => (r.sour ? [r.skin, r.to, 1] : [r.skin, r.to]);

export class Trip extends Race {
  falls = []; order = [];
  constructor(options) {
    super(options);
    this.inbox = new Map(this.buses.filter((b) => !b.bot).map((b) => [b.id, { list: [], queued: 0, ack: 0, idle: 0, low: Infinity, at: 0 }]));
    this.news = { folk: new Set(), riders: new Set() };
    for (const b of this.buses) b.alive = true;
  }

  // k: ilk adımın numarası, list: her adımda basılı tuşlar (frames.js, packKeys)
  command(id, k, list) {
    const q = this.inbox.get(id); if (!q || !Number.isInteger(k) || k < 0 || k > 4e9 || !Array.isArray(list)) return;
    list.slice(0, 10).forEach((c, i) => { if (k + i > q.queued && Number.isInteger(c)) { q.queued = k + i; q.list.push({ n: k + i, k: c & 63 }); } });
    if (q.list.length > 60) q.list.splice(0, q.list.length - 60);
  }
  setInput(id) { const b = this.byId.get(id); if (b && !b.bot) { b.input = openKeys(0); this.inbox.get(id).list = []; } } // bağlantısı kopan
  punish(id) { const b = this.byId.get(id); if (b?.done === null) b.fx.flip = 3; } // ihbar cezası

  step() {
    for (const [id, q] of this.inbox) {
      // Sıra uzun süre hiç boşalmıyorsa bir girdi fazladan işlenir, gecikme birikmez
      q.low = Math.min(q.low, q.list.length); if (this.t - q.at > 1.5) { if (q.low > 1 && q.low < Infinity) q.list.shift(); q.low = Infinity; q.at = this.t; }
      let held = 0; while (q.list.length > STACK) held |= q.list.shift().k & 48; // atlanan girdideki korna ve gaz basışı kaybolmasın
      const c = q.list.shift();
      if (c) { q.ack = c.n; q.idle = 0; this.input(id, openKeys(c.k | held)); } else if ((q.idle += TICK) > IDLE) this.input(id, openKeys(0));
    }
    super.step();
  }

  say(type, more = {}) {
    const { news } = this;
    if (news) { // değişen durak ve yolcu listeleri kareyle birlikte bütün olarak gider; kaybolan kareyi sonraki düzeltir
      if (type === 'board' || type === 'wait') news.folk.add(more.stop);
      if (['board', 'drop', 'grab', 'flee', 'missed'].includes(type)) for (const id of [more.id, more.from]) if (id != null) news.riders.add(id);
    }
    super.say(type, more);
  }
  // Son kareden beri olanlar, ağdan gidecek hâliyle
  told() {
    const { news } = this, out = this.events.splice(0).map((e) => { const o = {}; for (const k in e) if (e[k] !== undefined) o[k] = typeof e[k] === 'number' && !Number.isInteger(e[k]) ? round(e[k] * 10) / 10 : e[k]; return o; });
    for (const i of news.folk) out.push({ type: 'folk', stop: i, list: this.stops[i].folk.map(packed) });
    for (const id of news.riders) out.push({ type: 'riders', id, list: this.byId.get(id).riders.map(packed) });
    news.folk.clear(); news.riders.clear();
    return out;
  }

  // Yarışta olmayan, en öndeki yoldaki dolmuşu izler
  eyeOf(id) { return this.byId.get(id) ?? (this.watched?.done === null ? this.watched : (this.watched = [...this.buses].sort((a, b) => a.place - b.place).find((b) => b.done === null) ?? this.buses[0])); }
  view(id, tour, still) {
    const eye = this.eyeOf(id), near = (o) => hypot(o.x - eye.x, o.y - eye.y) < RANGE;
    return { eye, near, tour, still, n: this.tick, t: this.t, ack: this.inbox.get(id)?.ack ?? 0, buses: this.buses, cars: this.cars.filter((c) => c.mode !== 'gone' && near(c)) };
  }
  hears({ eye, near }, e) { return ALL.has(e.type) || e.id === eye.id || e.other === eye.id || e.from === eye.id || (e.x !== undefined ? near(e) : e.id != null && near(this.byId.get(e.id))); }
}

export class DurakMatch {
  penalty = 'direksiyonu ters!'; // ihbarla suçlu bulunanın cezası
  rounds = TRIPS;
  ready = new Set();
  result = null; // biten seferin fişi

  constructor(room) { Object.assign(this, { room, seed: floor(room.rng() * 1e6) }); }

  get trip() { return this.room.arena; }
  lastRound() { return this.room.round >= this.rounds; }
  purse(p) { return floor(p.score / POINT); }
  pay(p, points) { p.score = max(0, p.score + points * POINT); }
  join() {} setReady() {} checkReady() {}
  marking() { return null; }

  prepare() {
    const { room } = this, { timing } = room, first = room.round === 1, active = room.players.filter((p) => p.connected);
    if (active.length < 2) return room.backToLobby('Yeterli oyuncu kalmadı, maç durdu.');
    // İlk seferde ızgara kurayla, sonrakilerde kasası dolu olan arkada
    const crew = active.map((p) => ({ p, at: room.rng() })).sort((a, b) => a.p.score - b.p.score || a.at - b.at).map(({ p }) => ({ id: p.id, name: p.name, color: p.color, bot: p.bot }));
    const wait = (room.newRule ? timing.gridWithRule : timing.grid) + (first ? (room.rode ? timing.ride : timing.curtain) : 0);
    this.result = null; this.passed = new Set(); this.crew = crew; this.seed++;
    room.tour = (room.tour + 1) % 256;
    room.arena = new Trip({ crew, rules: room.rules.filter((r) => r.who), seed: this.seed, power: this.lastRound() ? 2 : 1, start: wait / 1000 });
    room.setPhase('countdown', wait, () => this.green());
    room.sync();
    this.send(true);
    room.runLoop();
  }
  // Yolu bitiren; bağlı herkes varınca sayım beklemeden başlar
  pass(p, of) {
    const { room, trip } = this, { grid } = room.timing;
    if (of !== 'ride' || room.phase !== 'countdown' || room.round !== 1 || !room.rode || !trip.byId.has(p.id)) return;
    this.passed.add(p.id);
    if (room.phaseEndsAt - Date.now() <= grid || !room.humans().every((q) => !q.connected || !trip.byId.has(q.id) || this.passed.has(q.id))) return;
    trip.t = Math.max(trip.t, -grid / 1000);
    room.setPhase('countdown', grid, () => this.green());
    room.sync();
  }
  green() {
    const { room } = this;
    room.newRule = null;
    for (const p of room.players) if (this.trip.byId.has(p.id)) p.played++;
    room.setPhase('playing');
    room.sync();
  }

  send(still = false) {
    const { room, trip } = this;
    if (!still && trip.tick % SEND) return;
    const news = trip.told();
    for (const e of news) if (e.type === 'law') this.hit(e);
    for (const p of room.players) if (p.send) { const v = trip.view(p.id, room.tour, still); room.deliver(p, encodeTrip({ ...v, eye: trip.buses.indexOf(v.eye) }), frameId(v), news.filter((e) => trip.hears(v, e)), still); }
  }
  // Yasa birini yakaladı
  hit({ rule: id, id: who }) { const { room } = this, rule = room.rules.find((r) => r.id === id), owner = rule && room.find(rule.owner); if (!rule) return; rule.kills++; if (owner?.id === who) owner.ownGoals++; }
  fall() {}

  endRound() {
    const { room, trip } = this, rows = trip.over;
    this.send(true); // son kare atlanmaz
    for (const r of rows) {
      const p = room.find(r.id); if (!p) continue;
      p.score += r.total; if (r.place === 1) p.wins++;
      for (const [k, n] of Object.entries(r.tally)) if (n) room.note(p.id, `d_${k}`, n);
      if (r.time === null) room.note(p.id, 'd_yolda'); room.note(p.id, 'd_yol', r.fares);
    }
    const order = rows.map((r) => r.id).reverse(); room.note(order[0], 'first');
    room.last = { winner: rows[0].id, loser: order[0] };
    this.result = rows.map(({ id, place, time, prize, fares, total }) => ({ id, place, time, prize, fares, total, kasa: room.find(id)?.score ?? total }));
    room.setPhase('roundEnd', room.timing.receipt, () => {
      clearInterval(room.loop);
      if (room.round >= this.rounds) room.finish();
      else room.hearCases(() => room.startPick(order));
    });
    room.sync();
  }

  // Yarışa sonradan bakan da aynı yolu kurabilsin: tohum, sıra, devrilenler, yolcular
  state() {
    const { trip } = this;
    return trip && { tour: this.room.tour, seed: this.seed, power: trip.power, final: this.lastRound(), point: POINT, crew: this.crew, wreck: [...trip.wreck], folk: trip.stops.map((q) => q.folk.map(packed)), riders: trip.buses.map((b) => b.riders.map(packed)), result: this.result };
  }
}
