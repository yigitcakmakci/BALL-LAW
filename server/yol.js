// Yol Çalışması maçının akışı: beş yarış, her yarışın sonuncusu yola kalıcı bir parça koyar. Bu modun yasası o parçadır, yasa yazılmaz.
// Yarışın kuralları public/yol/race.js'tedir; burası oyuncuların girdilerini sıraya koyar, kareleri hazırlar, parçayı denetler.
import { TICK } from '../public/durak/bus.js';
import { KEY_BITS, openKeys } from '../public/durak/frames.js';
import { POINT } from '../public/durak/rules.js';
import { encodeDig } from '../public/yol/frames.js';
import { RACES, ROAD, Race } from '../public/yol/race.js';
import { WORKS, built, fit, refuse, spare } from '../public/yol/works.js';
import { frameId } from '../public/wire.js';
import { Inbox } from './inbox.js';
const { hypot, floor, round, max } = Math;

const SEND = 2; // kaç adımda bir kare: saniyede 30
const RANGE = 2100; // bundan uzaktaki moloz ve ses yollanmaz
const IDLE = 0.4, AWAY = 4; // girdi bu kadar gelmezse ayak gazdan çekilir; bu kadar gelmezse kepçeyi operatör sürer (sn)
const TALK = 60; // gösterilen yer öbürlerine en çok bu sıklıkta gider (ms)
const ALL = new Set(['finish', 'lead', 'over']); // uzakta olsa da herkese giden olaylar
const tidy = (v) => (typeof v === 'number' && !Number.isInteger(v) ? round(v * 10) / 10 : v);
const keysOf = (k) => { const keys = openKeys(k); keys.act = keys.boost; return keys; };

export class Dig extends Race {
  falls = []; order = [];
  constructor(options) {
    super(options);
    this.inbox = new Map(this.rigs.filter((b) => !b.bot).map((b) => [b.id, new Inbox(KEY_BITS, 48)])); // atlanan girdideki korna ve kova basışı kaybolmaz
    for (const b of this.rigs) b.alive = true;
  }
  command(id, k, list) { this.inbox.get(id)?.push(k, list); } // tuşların biçimi: durak/frames.js, packKeys; gaza abanma biti burada kovadır
  setInput(id) { const b = this.byId.get(id); if (b && !b.bot) { b.input = keysOf(0); this.inbox.get(id).list = []; } } // bağlantısı kopan
  punish() {}

  step() {
    for (const [id, q] of this.inbox) {
      const k = q.next(this.t, TICK), b = this.byId.get(id); if (k !== null) b.auto = false; else if (q.idle > AWAY) b.auto = true;
      if (k !== null) this.input(id, keysOf(k)); else if (q.idle > IDLE && !b.auto) this.input(id, keysOf(0));
    }
    super.step();
  }
  // Son kareden beri olanlar, ağdan gidecek hâliyle
  told() { return this.events.splice(0).map((e) => { const o = {}; for (const k in e) if (e[k] !== undefined) o[k] = k === 'work' ? e[k].id : tidy(e[k]); return o; }); }

  // Yarışta olmayan, en öndeki kepçeyi izler
  eyeOf(id) { return this.byId.get(id) ?? (this.watched?.done === null ? this.watched : (this.watched = [...this.rigs].sort((a, b) => a.place - b.place).find((b) => b.done === null) ?? this.rigs[0])); }
  view(id, tour, still) {
    const eye = this.eyeOf(id), near = (o) => hypot(o.x - eye.x, o.y - eye.y) < RANGE;
    return { eye: this.rigs.indexOf(eye), who: eye, near, tour, still, n: this.tick, t: this.t, ack: this.inbox.get(id)?.ack ?? 0, clock: this.clock, rigs: this.rigs, works: this.works, heaps: this.heaps, wreck: this.wreck, cones: this.props.length, rubble: this.rubble.filter(near), lumps: this.lumps.filter(near) };
  }
  hears({ who, near }, e) { return ALL.has(e.type) || [e.id, e.other, e.by].includes(who.id) || (e.x !== undefined ? near(e) : e.id != null && near(this.byId.get(e.id))); }
}

export class YolMatch {
  rounds = RACES;
  ready = new Set();
  result = null; // biten yarışın hakedişi
  works = []; // yoldaki parçalar; maç bitene kadar kalkmaz
  lay = null; // parça konurken: { by, kinds, total, spot, done }
  places = new Map(); // son yarıştaki sıra
  clock = 0; // dönen tabelanın ve bariyerlerin saati

  constructor(room) { Object.assign(this, { room, seed: floor(room.rng() * 1e6) }); }

  get dig() { return this.room.arena; }
  lastRound() { return this.room.round >= this.rounds; }
  purse(p) { return floor(p.score / POINT); }
  pay(p, points) { p.score = max(0, p.score + points * POINT); }
  join() {} setReady() {} checkReady() {} fall() {}
  marking() { return null; }

  prepare() {
    const { room } = this, { timing } = room, first = room.round === 1, active = room.players.filter((p) => p.connected);
    if (active.length < 2) return room.backToLobby('Yeterli oyuncu kalmadı, maç durdu.');
    // İlk yarışta ızgara kurayla, sonrakilerde geçen yarışın sonuncusu önde; yeni gelen arkada
    const crew = active.map((p) => ({ p, at: first ? 0 : -(this.places.get(p.id) ?? 0), by: room.rng() })).sort((a, b) => a.at - b.at || a.by - b.by).map(({ p }) => ({ id: p.id, name: p.name, color: p.color, bot: p.bot }));
    const wait = timing.grid + (first ? (room.rode ? timing.ride : timing.curtain) : 0);
    Object.assign(this, { result: null, lay: null, passed: new Set(), crew }); this.seed++;
    room.tour = (room.tour + 1) % 256;
    room.arena = new Dig({ crew, works: this.works, seed: this.seed, clock: this.clock, start: wait / 1000 });
    room.setPhase('countdown', wait, () => this.green());
    room.sync();
    this.send(true);
    room.runLoop();
  }
  // Yolu bitiren; bağlı herkes varınca sayım beklemeden başlar
  pass(p, of) {
    const { room, dig } = this, { grid } = room.timing;
    if (of !== 'ride' || room.phase !== 'countdown' || room.round !== 1 || !room.rode || !dig.byId.has(p.id)) return;
    this.passed.add(p.id);
    if (room.phaseEndsAt - Date.now() <= grid || !room.humans().every((q) => !q.connected || !dig.byId.has(q.id) || this.passed.has(q.id))) return;
    dig.t = max(dig.t, -grid / 1000);
    room.setPhase('countdown', grid, () => this.green());
    room.sync();
  }
  green() {
    const { room } = this;
    for (const p of room.players) if (this.dig.byId.has(p.id)) p.played++;
    room.setPhase('playing');
    room.sync();
  }

  send(still = false) {
    const { room, dig } = this;
    if (!still && dig.tick % SEND) return;
    const news = dig.told();
    for (const p of room.players) if (p.send) { const v = dig.view(p.id, room.tour, still); room.deliver(p, encodeDig(v), frameId(v), news.filter((e) => dig.hears(v, e)), still); }
  }

  endRound() {
    const { room, dig } = this, rows = dig.over;
    this.send(true); // son kare atlanmaz
    this.clock = dig.clock; this.places = new Map(rows.map((r) => [r.id, r.place]));
    for (const r of rows) {
      const p = room.find(r.id); if (!p) continue;
      p.score += r.prize; if (r.place === 1) p.wins++;
      room.note(p.id, 'y_moloz', dig.hits.get(r.id) ?? 0); room.note(p.id, 'y_devir', dig.byId.get(r.id).tossed ?? 0); room.note(p.id, 'y_yakalandi', r.falls); if (r.time === null) room.note(p.id, 'y_yolda');
    }
    const order = rows.map((r) => r.id).reverse(); room.note(order[0], 'first');
    room.last = { winner: rows[0].id, loser: order[0] };
    this.result = rows.map(({ id, place, time, prize, hits }) => ({ id, place, time, prize, hits, kasa: room.find(id)?.score ?? prize }));
    room.setPhase('roundEnd', room.timing.receipt, () => {
      clearInterval(room.loop);
      if (room.round >= this.rounds) room.finish(); else this.startLay(order);
    });
    room.sync();
  }

  // --- parça koyma ----------------------------------------------------------

  startLay(order) {
    const { room } = this, { timing } = room, by = order.map((id) => room.find(id)).find(Boolean); // sonuncu; oyundan çıktıysa sıradaki
    if (!by) return room.nextRound();
    const pool = Object.keys(WORKS).filter((k) => !this.works.some((p) => p.kind === k)), kinds = Array.from({ length: 3 }, () => pool.splice(floor(room.rng() * pool.length), 1)[0]), alone = by.bot || !by.connected;
    this.lay = { by: by.id, kinds, total: alone ? timing.botLay : timing.lay, spot: null, done: null }; this.heardAt = 0;
    room.setPhase('koy', this.lay.total, () => this.force());
    room.sync();
    if (alone) this.browse();
  }
  // Bot üç yer gösterir, sonuncusuna koyar
  browse() {
    const { room, lay } = this, near = (n) => { if (n > 2 || room.closed || this.lay !== lay || lay.done || room.phase !== 'koy') return; const i = floor(room.rng() * 3), q = spare(ROAD, this.works, lay.kinds[i], room.rng); if (q) this.point({ i, s: q.s, off: q.off }); setTimeout(() => near(n + 1), lay.total * 0.26).unref?.(); };
    setTimeout(() => near(0), lay.total * 0.05).unref?.();
  }
  point(spot) { this.lay.spot = spot; const data = JSON.stringify({ t: 'koy', ...spot, s: round(spot.s) }); for (const p of this.room.players) if (p.id !== this.lay.by) p.send?.(data); }
  // Koyanın gösterdiği ya da bıraktığı yer
  handle(p, { i, s, off, put }) {
    const { room, lay } = this; if (room.phase !== 'koy' || !lay || lay.done || lay.by !== p.id || ![0, 1, 2].includes(i) || !Number.isFinite(s) || !Number.isFinite(off)) return;
    if (put === true) { const q = fit(ROAD, lay.kinds[i], s, off); if (!refuse(ROAD, this.works, q)) this.put(q); return; }
    const now = Date.now(); if (now - this.heardAt < TALK) { lay.spot = { i, s, off }; return; } this.heardAt = now; this.point({ i, s, off });
  }
  // Süre bitti: gösterdiği yer uygunsa oraya, değilse uygun bir yere
  force() {
    const { spot, kinds } = this.lay, i = spot?.i ?? 0, q = spot && fit(ROAD, kinds[i], spot.s, spot.off);
    this.put(q && !refuse(ROAD, this.works, q) ? q : spare(ROAD, this.works, kinds[i], this.room.rng));
  }
  put(q) {
    const { room, lay } = this, by = room.find(lay.by) ?? room.gone.find((p) => p.id === lay.by) ?? { id: lay.by, name: '?', color: 0 };
    if (q) { const p = built({ ...q, s: round(q.s * 10) / 10, off: round(q.off * 10) / 10 }, this.works.length + 1, { id: by.id, name: by.name, color: by.color }); this.works.push(p); lay.done = p.id; }
    room.setPhase('koy', room.timing.laid, () => room.nextRound());
    room.sync();
  }
  // Koyacak kişi gittiyse herkesi bekletme
  hurry(p) {
    const { room, lay } = this; if (room.phase !== 'koy' || !lay || lay.by !== p.id || lay.done) return;
    room.setPhase('koy', room.timing.botLay / 2, () => this.force());
  }

  // Yarışa sonradan bakan da aynı yolu kurabilsin
  state() {
    const { room, dig, works } = this;
    return this.crew ? { tour: room.tour, seed: this.seed, clock: dig?.clock ?? this.clock, final: this.lastRound(), crew: this.crew, works: works.map((p) => ({ kind: p.kind, s: p.s, off: p.off, side: p.side, id: p.id, seed: p.seed, owner: p.owner, caught: p.caught ?? 0 })), result: this.result, lay: this.lay } : null;
  }
}
