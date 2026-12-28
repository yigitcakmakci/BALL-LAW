// Salonda ayakta oynanan oyunlar: tek kollu makineler, barbut, salyangoz yarışı, uçurtma. Zarı, makarayı ve ipin
// kopacağı yeri sunucu seçer. Fişler server/casino.js'tedir, ortak kurallar public/town/games.js'te.
import { BARBUT, KITE, SLOTS, TRACK } from '../public/town/plan.js';
import { DICE_BET, DICE_PAY, DICE_SPOTS, FEED, HOLD, JACKPOT, KITE_BET, LATE, PULL, RACE_BET, RACE_PAY, RACING, REELING, ROLLING, SNAILS, SNAPPED, STRIP, climb, kiteTime, lineOf, oddsOf, snapAt, verdict } from '../public/town/games.js';
import { atSlot, beside } from '../public/town/luck.js';

const { floor, exp, min, round } = Math;
const LAST = 8;
const at = (t) => round(t * 1000) / 1000;

// Ortak yan: fiş konur, geri alınır, yarıda kalırsa sahibine döner
class Stand {
  constructor(casino, name, place, betting) { Object.assign(this, { c: casino, name, place, betting, last: [] }); this.reset(); }
  reset() { for (const b of this.phase === 'pay' ? [] : this.bets ?? []) this.c.give(b.id, this.owed(b)); this.phase = 'bet'; this.until = 0; this.bets = []; this.mark(); }
  owed(b) { return b.sum; }
  get hall() { return this.c.hall; }
  mark() { this.c.mark(this.name); }
  go(phase, secs) { this.phase = phase; this.until = this.hall.t + secs; this.mark(); }
  near(p) { return beside(this.place, p); }
  staked(id) { return this.phase === 'pay' ? 0 : this.bets.reduce((s, b) => s + (b.id === id ? this.owed(b) : 0), 0); }
  has(id) { return this.bets.some((b) => b.id === id); }

  play(p, m) {
    if (m.do === 'back') return this.back(p.id);
    if (!this.near(p)) return false;
    if (m.do === 'bet') return this.lay(p, m.n, m.sum);
    return m.do === 'go' && this.hurry(p.id);
  }
  lay(p, n, want) {
    if (this.phase !== 'bet' || !Number.isInteger(n) || n < 0 || n >= this.spots) return false; // n tarayıcıdan gelir
    const sum = this.c.take(p.id, want), old = this.bets.find((b) => b.id === p.id && b.n === n);
    if (!sum) return false;
    if (old) old.sum += sum; else this.bets.push({ id: p.id, n, sum });
    if (!this.until) this.until = this.hall.t + this.betting;
    this.c.say('stake', p.id, n, sum);
    this.mark();
    return true;
  }
  back(id) {
    const mine = this.bets.filter((b) => b.id === id);
    if (this.phase !== 'bet' || !mine.length) return false;
    for (const b of mine) this.c.give(id, b.sum);
    this.bets = this.bets.filter((b) => b.id !== id);
    if (!this.bets.length) this.until = 0;
    this.c.say('unstake', id);
    this.mark();
    return true;
  }
  // Beklemeden başlat: yalnızsa hemen, başkasının da fişi varsa ona beş saniye kalır
  hurry(id) {
    if (this.phase !== 'bet' || !this.has(id)) return false;
    this.until = min(this.until, this.hall.t + (this.bets.some((b) => b.id !== id && !this.hall.byId.get(b.id)?.bot) ? 5 : 0));
    this.mark();
    return true;
  }
  // back(b): o fişe dönen. Herkese kazandığı ya da kaybettiği bir kez söylenir
  pay(back, secs, bull = () => false) {
    const net = new Map();
    for (const b of this.bets) { const sum = floor(back(b)), q = net.get(b.id) ?? { sum: 0, bull: false }; if (sum) this.c.give(b.id, sum); q.sum += sum - b.sum; q.bull ||= bull(b, sum); net.set(b.id, q); }
    for (const [id, q] of net) this.c.settle(id, q.sum, q.bull);
    this.go('pay', secs);
  }
  step() {
    if (!this.until || this.hall.t < this.until) return;
    if (this.phase === 'pay') this.reset(); else this[this.phase]();
  }
  state() { return { phase: this.phase, until: at(this.until), bets: this.bets, last: this.last }; }
}

// --- barbut: zarı, "atan kazanır" diyenlerden sırası gelen atar --------------------------------

export class Dice extends Stand {
  constructor(casino) { super(casino, 'dice', BARBUT, DICE_BET); this.spots = DICE_SPOTS.length; this.dice = [5, 6]; this.by = null; }
  reset() { super.reset(); this.by = null; }
  play(p, m) { if (m.do === 'go' && this.phase === 'hold' && p.id === this.by) { this.hold(); return true; } return super.play(p, m); }
  bet() { // bahisler kapanır, atan belli olur; kimse kendine güvenmediyse krupiye atar
    const list = [...new Set(this.bets.filter((b) => b.n === 0).map((b) => b.id))].sort((a, b) => a - b);
    this.by = list.find((id) => id > (this.turn ?? 0)) ?? list[0] ?? null;
    if (this.by !== null) this.turn = this.by;
    this.wait(HOLD);
  }
  wait(secs) { const p = this.hall.byId.get(this.by); this.go('hold', !p ? 1.1 : p.bot ? 0.8 + this.hall.rng() : secs); }
  hold() { const { rng } = this.hall; this.dice = [1 + floor(rng() * 6), 1 + floor(rng() * 6)]; this.c.say('throw', this.by ?? 0); this.go('roll', ROLLING); }
  roll() {
    const v = verdict(...this.dice);
    this.c.say('dice', ...this.dice, v);
    if (!v) { this.wait(HOLD - 2); return; }
    this.last = [v, ...this.last].slice(0, LAST);
    this.pay((b) => (v > 0 === (b.n === 0) ? b.sum * 2 : 0), DICE_PAY);
    if (v < 0) this.turn = this.by ?? 0; else if (this.by) this.turn = this.by - 1; // kazanan zarı elinde tutar
  }
  state() { return { ...super.state(), by: this.by, dice: this.dice }; }
}

// --- salyangoz yarışı --------------------------------------------------------------------------------

export class Race extends Stand {
  constructor(casino) { super(casino, 'race', TRACK, RACE_BET); this.spots = SNAILS.length; }
  reset() { // her yarışta formları yeniden çekilir
    super.reset();
    const form = SNAILS.map(() => exp((this.hall.rng() - 0.5) * 2.2)), all = form.reduce((a, b) => a + b, 0);
    Object.assign(this, { form, odds: form.map((w) => oddsOf(w / all)), ends: null, seed: 0, start: 0 });
  }
  bet() {
    const { rng, t } = this.hall, left = SNAILS.map((_, i) => i), ends = [];
    let end = RACING;
    this.order = [];
    while (left.length) { // önde bitirme sırası, formla orantılı çekilir
      let r = rng() * left.reduce((s, i) => s + this.form[i], 0);
      const i = left.find((k) => (r -= this.form[k]) <= 0) ?? left[0];
      left.splice(left.indexOf(i), 1); this.order.push(i); ends[i] = at(end); end += 0.35 + rng() * 0.9;
    }
    Object.assign(this, { ends, seed: floor(rng() * 1e6) / 1000, start: t });
    this.c.say('race');
    this.go('run', RACING);
  }
  run() {
    const won = this.order[0];
    this.last = [won, ...this.last].slice(0, LAST);
    this.c.say('finish', won);
    this.pay((b) => (b.n === won ? b.sum * this.odds[won] : 0), RACE_PAY, (b, sum) => sum > 0 && this.odds[won] >= 8);
  }
  state() { return { ...super.state(), odds: this.odds, ends: this.ends, seed: this.seed, start: at(this.start) }; }
}

// --- uçurtma: ip kopmadan çeken kazanır -----------------------------------------------------------------

export class Kite extends Stand {
  constructor(casino) { super(casino, 'kite', KITE, KITE_BET); this.spots = 1; }
  reset() { super.reset(); this.start = 0; this.snap = 0; }
  owed(b) { return b.out ? 0 : b.sum; }
  play(p, m) { return m.do === 'pull' ? this.pull(p.id) : super.play(p, m); }
  bet() { this.snap = snapAt(this.hall.rng()); this.start = this.hall.t; for (const b of this.bets) if (this.hall.byId.get(b.id)?.bot) b.aim = snapAt(this.hall.rng() * 0.8 + 0.1) + 0.2; this.c.say('lift'); this.go('fly', kiteTime(this.snap)); }
  get height() { return min(this.snap, climb(this.hall.t - this.start)); }
  pull(id) {
    const b = this.bets.find((q) => q.id === id), late = this.phase === 'gone';
    if (!b || b.out || (this.phase !== 'fly' && !late) || this.snap <= 1) return false;
    b.out = floor((late ? this.snap - 0.01 : this.height) * 100) / 100; // ip yeni koptuysa ekranı geriden gelen de yetişmiş sayılır
    if (b.out < 1) b.out = 1;
    const sum = floor(b.sum * b.out);
    this.c.give(id, sum);
    this.c.say('cash', id, round(b.out * 100));
    this.c.settle(id, sum - b.sum, b.out >= 8);
    this.mark();
    return true;
  }
  step() {
    super.step();
    if (this.phase !== 'fly') return;
    for (const b of this.bets) if (b.aim && !b.out && this.height >= b.aim) this.pull(b.id);
    if (this.bets.every((b) => b.out)) this.fly(); // herkes çekti: ip nerede kopacaktı, hemen görünür
  }
  fly() { this.free = this.bets.every((b) => b.out); this.c.say('snap', round(this.snap * 100), this.free ? 1 : 0); this.last = [this.snap, ...this.last].slice(0, LAST); this.go('gone', LATE); }
  gone() { for (const b of this.bets) if (!b.out) this.c.settle(b.id, -b.sum); this.go('pay', SNAPPED); }
  // Kopacağı yer, kopana kadar gönderilmez
  state() { const over = this.phase === 'gone' || this.phase === 'pay'; return { ...super.state(), phase: over ? 'pay' : this.phase, until: this.phase === 'bet' ? at(this.until) : 0, start: at(this.start), snap: over ? this.snap : 0, free: over && !!this.free, bets: this.bets.map(({ id, n, sum, out = 0 }) => ({ id, n, sum, out })) }; }
}

// --- tek kollu makineler: ikramiye ortaktır, boş geçen her kolla büyür ----------------------------------------

export class Slots {
  constructor(casino) { this.c = casino; this.pool = JACKPOT; this.reset(); }
  reset() { for (const q of this.list ?? []) if (q.by) this.c.give(q.by, PULL); this.list = SLOTS.map(() => ({ by: null, until: 0, stops: [2, 10, 16], won: 0 })); this.c.mark('slots'); }
  staked(id) { return this.list.reduce((s, q) => s + (q.by === id ? PULL : 0), 0); }
  play(p, m) {
    const k = atSlot(p), q = this.list[k], w = this.c.wallet(p.id), { rng, t } = this.c.hall;
    if (m.do !== 'pull' || !q || q.by || w.chips < PULL) return false;
    w.chips -= PULL;
    const spin = () => [0, 1, 2].map(() => floor(rng() * STRIP.length));
    let stops = spin();
    while (p.bot && lineOf(stops).big) stops = spin(); // büyük ikramiye insanlara kalsın
    Object.assign(q, { by: p.id, until: t + REELING, stops, won: 0 });
    this.c.say('lever', p.id, k);
    this.c.mark('slots'); this.c.mark('purse');
    return true;
  }
  step() {
    this.list.forEach((q, k) => {
      if (!q.by || this.c.hall.t < q.until) return;
      const { times, big } = lineOf(q.stops), sum = big ? this.pool : times * PULL, id = q.by;
      Object.assign(q, { by: null, won: sum });
      if (sum) this.c.give(id, sum); else this.pool += FEED;
      if (big) { this.pool = JACKPOT; this.c.say('jackpot', id, sum, k); }
      this.c.settle(id, sum - PULL, big);
      this.c.mark('slots');
    });
  }
  state() { return { pool: this.pool, list: this.list.map((q) => ({ ...q, until: at(q.until) })) }; }
}
