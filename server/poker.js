// Salondaki poker masası: altı sandalye, ortak pot. Kartları sunucu dağıtır; başkasının eli, açılana kadar
// tarayıcıya kapalı gider. Arkadaşlar azsa salonun gediklileri oturur. Kurallar public/town/games.js'tedir.
import { BLINDS, REGULARS, REVEAL, SHOWDOWN, TURN, handOf, potsOf, raiseTo, regularOf, strength } from '../public/town/games.js';
import { PURSE } from '../public/town/luck.js';

const { floor, max, min, round } = Math;
const [SMALL, BIG] = BLINDS, CROWD = 4; // gediklilerle birlikte masadaki kişi sayısı
const TRIES = 90; // botun elini tartarken denediği dağıtım
const DECK = Array.from({ length: 52 }, (_, i) => i);

export class Poker {
  constructor(casino) { this.c = casino; this.seats = Array(6).fill(null); this.button = 0; this.reset(); }
  // Yarım kalan el bozulur, konan her fiş sahibine döner
  reset() {
    for (const q of this.puts()) this.c.give(q.id, q.put);
    this.seats = this.seats.map((q) => q && this.idle({ id: q.id, missed: 0 }));
    Object.assign(this, { phase: 'wait', until: 0, street: 0, turn: -1, board: [], gone: [], level: 0, gap: BIG });
  }
  idle(q) { return Object.assign(q, { state: 'out', bet: 0, put: 0, cards: [], won: 0, hand: null, act: '', acted: false }); }
  get hall() { return this.c.hall; }
  mark() { this.c.mark('poker'); }
  chips(id) { return this.c.wallet(id).chips; }
  who(q) { return this.hall.byId.get(q.id); }
  puts() { return this.phase === 'bet' ? [...this.seats.filter((q) => q?.put), ...this.gone] : []; }
  live() { return this.seats.filter((q) => q?.state === 'in' || q?.state === 'all'); }
  pot() { return this.seats.reduce((s, q) => s + (q?.put ?? 0), 0) + this.gone.reduce((s, q) => s + q.put, 0); }
  staked(id) { return this.puts().reduce((s, q) => s + (q.id === id ? q.put : 0), 0); }
  busy(q) { return this.phase === 'bet' && (q?.state === 'in' || q?.state === 'all'); }

  // --- oturmak, kalkmak ----------------------------------------------------------------

  sit(id, n) {
    if (this.seats[n] !== null) return false;
    this.seats[n] = this.idle({ id, missed: 0 });
    this.mark();
    return true;
  }
  // Elde kartı varken kalkan (dolmuşa binen, odadan çıkan) pes etmiş sayılır, fişi ortada kalır
  leave(n) {
    const q = this.seats[n];
    if (!q) return;
    if (this.busy(q)) this.quit(q, n);
    if (this.phase === 'bet' && q.put) this.gone.push({ id: q.id, put: q.put, live: false });
    this.seats[n] = null;
    if (this.phase === 'bet' && (this.turn === n || this.live().length < 2)) this.next();
    this.mark();
  }
  // Bir arkadaş varsa gedikliler boş yerleri doldurur; yer daralınca biri kalkar
  regulars() {
    const people = this.seats.filter((q) => q && q.id > 0), total = this.seats.filter(Boolean).length, some = people.some((q) => !this.who(q)?.bot), out = this.seats.findIndex((q) => q && q.id < 0);
    if (out >= 0 && (!some || total > max(CROWD, people.length))) { this.seats[out] = null; this.mark(); return; }
    if (!some || total >= CROWD) return;
    const id = REGULARS.map((_, i) => -i - 1).find((k) => !this.seats.some((q) => q?.id === k)), free = this.seats.flatMap((q, i) => (q ? [] : [i])), w = this.c.wallet(id);
    if (w.chips < BIG * 10) w.chips = PURSE + floor(this.hall.rng() * 60); // cebinden tamamlar
    this.sit(id, free[floor(this.hall.rng() * free.length)]);
  }

  // --- oyuncunun yaptıkları ----------------------------------------------------------------

  // do: call (gör ya da pas geç), fold, raise (n: 0 en az, 1 yarım pot, 2 pot, 3 hepsi)
  play(id, m) {
    const n = this.seats.findIndex((q) => q?.id === id), q = this.seats[n];
    if (!q || this.phase !== 'bet' || this.turn !== n || this.hall.t < this.pause) return false;
    q.missed = 0;
    if (m.do === 'fold') { this.quit(q, n); this.next(); return true; }
    if (m.do === 'call') { this.call(q); return true; }
    if (m.do === 'raise') { this.raise(q, this.raiseTo(q, Number.isInteger(m.n) ? m.n : 0)); return true; }
    return false;
  }
  raiseTo(q, n) { return raiseTo({ level: this.level, gap: this.gap, pot: this.pot() }, q.bet, this.chips(q.id), n); }
  put(q, to) {
    const w = this.c.wallet(q.id), sum = min(w.chips, to - q.bet);
    w.chips -= sum; q.bet += sum; q.put += sum;
    if (!w.chips) q.state = 'all';
    this.c.mark('purse');
    return sum;
  }
  quit(q, n) { q.state = 'fold'; q.act = 'Çekildi'; this.c.say('fold', q.id, n); this.mark(); }
  call(q) {
    const sum = this.put(q, this.level);
    q.acted = true;
    q.act = q.state === 'all' && sum ? 'Hepsini koydu' : sum ? `${sum} gördü` : 'Pas geçti';
    this.c.say(sum ? 'call' : 'check', q.id, sum);
    this.next();
  }
  raise(q, to) {
    if (to <= this.level) { this.call(q); return; } // artıracak kadar fişi yok, elindekiyle görür
    const by = to - this.level;
    this.put(q, to);
    if (by >= this.gap) this.gap = by;
    this.level = to;
    for (const o of this.seats) if (o && o !== q) o.acted = false;
    q.acted = true;
    q.act = q.state === 'all' ? 'Hepsini koydu' : `${to} yaptı`;
    this.c.say('raise', q.id, to);
    this.next();
  }

  // --- elin akışı -----------------------------------------------------------------------------

  after(n, ok) { for (let i = 1; i <= 6; i++) { const k = (n + i) % 6; if (this.seats[k] && ok(this.seats[k])) return k; } return -1; }

  // Yeni el: düğme döner, kör bahisler konur, ikişer kart
  start() {
    const { rng } = this.hall, ready = this.seats.filter((q) => q && this.chips(q.id) > 0);
    this.deck = [...DECK];
    for (let i = 51; i > 0; i--) { const j = floor(rng() * (i + 1)); [this.deck[i], this.deck[j]] = [this.deck[j], this.deck[i]]; }
    for (const q of this.seats) if (q) this.idle(q);
    for (const q of ready) { q.state = 'in'; q.cards = [this.deck.pop(), this.deck.pop()]; }
    Object.assign(this, { phase: 'bet', street: 0, board: [], gone: [], gap: BIG, level: BIG });
    const inn = (q) => q.state === 'in';
    this.button = this.after(this.button, inn);
    const small = ready.length === 2 ? this.button : this.after(this.button, inn), big = this.after(small, inn);
    this.put(this.seats[small], SMALL); this.seats[small].act = `Küçük kör ${SMALL}`;
    this.put(this.seats[big], BIG); this.seats[big].act = `Büyük kör ${BIG}`;
    this.c.say('hole');
    this.turn = big;
    this.next();
    this.pause = this.hall.t + 1; // kartlar yerine kayarken kimse oynamaz
  }

  // Sıra kimde: konuşacak kimse kalmadıysa yeni kart açılır ya da el biter
  next() {
    const live = this.live();
    this.mark();
    if (live.length < 2) { this.finish(); return; }
    const able = this.seats.filter((q) => q?.state === 'in'), owes = (q) => q.state === 'in' && (!q.acted || q.bet < this.level);
    const talk = able.length > 1 || able.some((q) => q.bet < this.level) ? this.after(this.turn, owes) : -1;
    if (talk < 0) { this.turn = -1; this.until = this.hall.t + REVEAL; return; }
    this.turn = talk;
    this.until = this.hall.t + TURN;
    this.pause = this.hall.t;
    this.seats[talk].ready = this.hall.t + 1 + this.hall.rng() * 1.6; // botun düşünme süresi
  }

  reveal() {
    if (this.board.length === 5) { this.finish(); return; }
    this.street++;
    for (const q of this.seats) if (q) Object.assign(q, { bet: 0, acted: false, act: q.state === 'in' ? '' : q.act });
    Object.assign(this, { level: 0, gap: BIG });
    for (let i = this.street === 1 ? 3 : 1; i > 0; i--) this.board.push(this.deck.pop());
    this.c.say('street', this.board.length);
    this.turn = this.button;
    this.next();
    this.pause = this.hall.t + 0.5;
  }

  finish() {
    const live = this.live(), show = live.length > 1, all = [...this.seats.filter((q) => q?.put), ...this.gone].map((q) => ({ id: q.id, put: q.put, live: live.includes(q) })), back = new Map();
    if (show) for (const q of live) { q.worth = strength([...q.cards, ...this.board]); q.hand = handOf(q.worth); }
    for (const pot of potsOf(all)) {
      const best = show ? max(...pot.who.map((id) => live.find((q) => q.id === id).worth)) : 0;
      const won = this.seats.map((_, i) => this.seats[(this.button + 1 + i) % 6]).filter((q) => q && pot.who.includes(q.id) && (!show || q.worth === best)), each = floor(pot.sum / won.length);
      won.forEach((q, i) => back.set(q.id, (back.get(q.id) ?? 0) + each + (i < pot.sum - each * won.length ? 1 : 0))); // bölünmeyen fiş düğmeden sonrakine
    }
    Object.assign(this, { phase: 'show', shown: show, turn: -1, until: this.hall.t + (show ? SHOWDOWN : 3.2) });
    for (const q of all) {
      const sum = back.get(q.id) ?? 0, seat = this.seats.find((s) => s?.id === q.id), net = sum - q.put;
      if (sum) this.c.give(q.id, sum);
      if (seat) { seat.won = net; if (net > 0) seat.act = show ? '' : 'Potu aldı'; }
      if (q.id > 0) this.c.settle(q.id, net, seat?.hand >= 6 && net > 0); // ful ve üstü gürültü koparır
    }
    this.gone = [];
    this.mark();
  }

  step() {
    const { t } = this.hall;
    if (this.phase === 'show') {
      if (t < this.until) return;
      for (const [n, q] of this.seats.entries()) if (q) { const p = this.who(q); this.idle(q); if (q.id > 0 && (!p || q.missed > 1 || (!this.chips(q.id) && p.bot))) { if (p) this.hall.rise(p); else this.seats[n] = null; } } // iki el sesi çıkmayan kalkar
      Object.assign(this, { phase: 'wait', until: 0, board: [], street: 0 });
      this.mark();
    }
    if (this.phase === 'wait') {
      if ((this.look ?? 0) < t) { this.look = t + 0.6; this.regulars(); }
      const ready = this.seats.filter((q) => q && this.chips(q.id) > 0).length;
      if (ready < 2) { if (this.until) { this.until = 0; this.mark(); } return; }
      if (!this.until) { this.until = t + 3; this.mark(); }
      if (t >= this.until) this.start();
      return;
    }
    if (this.turn < 0) { if (t >= this.until) this.reveal(); return; }
    const q = this.seats[this.turn], p = this.who(q);
    if (t < this.pause) return;
    if ((q.id < 0 || p?.bot) && t >= q.ready) this.think(q, regularOf(q.id)?.bold ?? p.grip ?? 0.4);
    else if (t >= this.until) { q.missed++; if (q.bet < this.level) { this.quit(q, this.turn); this.next(); } else this.call(q); } // süresi dolan pas geçer ya da çekilir
  }

  // --- botlar ------------------------------------------------------------------------------------

  // Yalnızca kendi kartını ve ortayı bilerek kazanma payını tartar: kalan desteden rastgele dağıtıp dener
  equity(q, foes) {
    const known = new Set([...q.cards, ...this.board]), rest = DECK.filter((c) => !known.has(c)), { rng } = this.hall, need = 5 - this.board.length;
    let won = 0;
    for (let k = 0; k < TRIES; k++) {
      for (let i = 0; i < need + foes * 2; i++) { const j = i + floor(rng() * (rest.length - i)); [rest[i], rest[j]] = [rest[j], rest[i]]; }
      const board = [...this.board, ...rest.slice(0, need)], mine = strength([...q.cards, ...board]);
      let best = 1;
      for (let f = 0; f < foes && best; f++) { const his = strength([rest[need + f * 2], rest[need + f * 2 + 1], ...board]); if (his > mine) best = 0; else if (his === mine) best = 0.5; }
      won += best;
    }
    return won / TRIES;
  }
  think(q, bold) {
    const { rng } = this.hall, foes = this.live().length - 1, share = this.equity(q, foes) * (foes + 1), owe = min(this.level - q.bet, this.chips(q.id)), pot = this.pot(), r = rng(); // share: 1 ortalama el
    const size = share > 2.2 && r < 0.3 ? 2 : r < 0.6 ? 1 : 0, calm = this.level > BIG * 6 ? 0.5 : 1; // büyüyen potta daha seyrek artırır
    if (!owe) { if ((share > 1.45 - bold * 0.35 && r < 0.75) || r < 0.04 + bold * 0.1) this.raise(q, this.raiseTo(q, size)); else this.call(q); return; }
    const price = (owe / (pot + owe)) * (foes + 1), heavy = owe / (owe + this.chips(q.id) + q.bet); // price: görmeye değmesi için gereken el
    if (share > 1.8 - bold * 0.3 && r < 0.55 * calm) this.raise(q, this.raiseTo(q, share > 2.6 && bold > 0.4 && r < 0.12 ? 3 : size));
    else if (share + (1 - heavy) * 0.22 > price && (heavy < 0.35 || share > 1.3 - bold * 0.25)) this.call(q);
    else if (r < bold * 0.05 * calm) this.raise(q, this.raiseTo(q, 1)); // blöf
    else { this.quit(q, this.turn); this.next(); }
  }

  // --- giden bilgi -----------------------------------------------------------------------------------

  // me: kendi kartını yalnızca sahibi görür; öbürleri el gösterilince açılır
  state(me) {
    const open = this.phase === 'show' && this.shown;
    return {
      phase: this.phase, until: round(this.until * 1000) / 1000, turn: this.turn, button: this.button, board: this.board, level: this.level, gap: this.gap, pot: this.pot(),
      seats: this.seats.map((q) => q && { id: q.id, state: q.state, bet: q.bet, put: q.put, won: q.won, act: q.act, hand: open && q.state !== 'fold' ? q.hand : null, cards: q.id === me || (open && (q.state === 'in' || q.state === 'all')) ? q.cards : q.cards.map(() => -1), ...(q.id < 0 && { chips: this.chips(q.id) }) }),
    };
  }
}
