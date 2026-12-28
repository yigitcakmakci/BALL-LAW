// Hanın altındaki salonun sunucudaki hâli: herkesin fişi, rulet çarkı ve iki 21 masası. Poker poker.js'te, ayakta
// oynanan öbür oyunlar salon.js'tedir. Kartı da topu da sunucu çeker; kapalı kart, açılana kadar tarayıcıya hiç gitmez.
import { BARBUT, CARD_TABLES, CASH, KITE, POKER, ROULETTE, SLOTS, TRACK } from '../public/town/plan.js';
import { AID, BETTING, DEALING, HOUSE_STOP, LIMIT, PAYING, POKER_SEAT, PURSE, SHOWING, SPINNING, SPOTS, STAKES, THINKING, atWheel, chipsOf, inSalon, natural, seatId, seatOf, staked, worth } from '../public/town/luck.js';
import { PULL } from '../public/town/games.js';
import { Poker } from './poker.js';
import { Dice, Kite, Race, Slots } from './salon.js';

const { hypot, floor, ceil, min, round } = Math;
const LAST = 8; // sıra tabelasında duran son sonuçlar
const PARTS = ['wheel', 'tables', 'poker', 'slots', 'dice', 'race', 'kite', 'purse']; // giden durumun bölümleri; yalnızca değişen gider
const freshTable = () => ({ phase: 'bet', until: 0, house: [], seats: [null, null, null, null] });

export class Casino {
  constructor(hall) {
    this.hall = hall;
    this.purse = new Map(); // oyuncu -> { chips, broke }; oda açık kaldıkça durur
    this.dirty = new Set(PARTS);
    this.seen = new Set(); // salonun tam durumunu almış olanlar
    this.reset();
    Object.assign(this, { poker: new Poker(this), slots: new Slots(this), dice: new Dice(this), race: new Race(this), kite: new Kite(this) });
  }
  reset() {
    this.wheel = { phase: 'open', until: 0, n: null, last: this.wheel?.last ?? [], bets: [] };
    this.tables = CARD_TABLES.map(freshTable);
    this.mark('wheel'); this.mark('tables');
  }
  get games() { return [this.poker, this.slots, this.dice, this.race, this.kite]; }

  mark(part) { this.dirty.add(part); }
  say(...e) { this.hall.events.push(e); }
  wallet(id) { if (!this.purse.has(id)) this.purse.set(id, { chips: PURSE, broke: 0 }); return this.purse.get(id); }
  give(id, sum) { this.wallet(id).chips += sum; this.mark('purse'); }
  // İstenen kadar fiş; eldekinden çoksa eldeki, hiç yoksa 0
  take(id, want) {
    const w = this.wallet(id), sum = min(w.chips, want === -1 ? w.chips : STAKES.includes(want) ? want : STAKES[1]);
    w.chips -= sum;
    this.mark('purse');
    return sum;
  }
  at(p) { const s = seatOf(p?.seat ?? -1); return s && { ...s, t: this.tables[s.table], q: this.tables[s.table].seats[s.n] }; }

  // --- oyuncunun yaptıkları --------------------------------------------------------------

  // at: hangi oyun; boşsa oturulan 21 masası ya da rulet. do: bet | back | spin (rulet), bet | hit | double | rise (21)
  // Öbürlerininki kendi dosyalarında. Yapıldıysa true
  play(id, m) {
    const p = this.hall.byId.get(id);
    if (!p?.alive || p.fly) return false;
    if (p.seat >= POKER_SEAT) { const q = this.poker.seats[p.seat - POKER_SEAT]; if (m.do !== 'rise') return this.poker.play(id, m); if (this.poker.busy(q)) return false; this.hall.rise(p); return true; }
    if (['slots', 'dice', 'race', 'kite'].includes(m.at)) return p.seat === null && this[m.at].play(p, m);
    const s = this.at(p);
    if (!s) return m.do === 'bet' ? this.lay(p, m.n, m.sum) : m.do === 'back' ? this.back(id) : m.do === 'spin' ? this.hurry(id) : false;
    if (m.do === 'bet') return this.ante(s, m.sum);
    if (m.do === 'hit') return this.hit(s);
    if (m.do === 'double') return this.double(s);
    if (m.do === 'rise' && !this.busy(s)) { this.hall.rise(p); return true; }
    return false;
  }

  lay(p, n, want) {
    const { wheel } = this, q = Number.isInteger(n) ? SPOTS[n] : null; // n tarayıcıdan gelir
    if (wheel.phase !== 'open' || !q || !atWheel(p)) return false;
    const sum = this.take(p.id, want), old = wheel.bets.find((b) => b.id === p.id && b.spot === n);
    if (!sum) return false;
    if (old) old.sum += sum; else wheel.bets.push({ id: p.id, spot: n, sum });
    if (!wheel.until) wheel.until = this.hall.t + BETTING;
    this.say('stake', p.id, n, sum); this.mark('wheel');
    return true;
  }
  back(id) {
    const { wheel } = this, mine = wheel.bets.filter((b) => b.id === id);
    if (wheel.phase !== 'open' || !mine.length) return false;
    for (const b of mine) this.give(id, b.sum);
    wheel.bets = wheel.bets.filter((b) => b.id !== id);
    if (!wheel.bets.length) wheel.until = 0;
    this.say('unstake', id); this.mark('wheel');
    return true;
  }
  // Topu beklemeden attırmak: yalnızsa hemen, başkasının da fişi varsa ona beş saniye kalır
  hurry(id) {
    const { wheel } = this;
    if (wheel.phase !== 'open' || !wheel.bets.some((b) => b.id === id)) return false;
    const others = wheel.bets.some((b) => b.id !== id && !this.hall.byId.get(b.id)?.bot);
    wheel.until = min(wheel.until, this.hall.t + (others ? 5 : 0));
    this.mark('wheel');
    return true;
  }

  sit(p, k) {
    const table = floor(k / 4), n = k % 4;
    if (p.seat !== null) return;
    if (k + 2 >= POKER_SEAT) { if (!this.poker.sit(p.id, k + 2 - POKER_SEAT)) return; }
    else if (this.tables[table]?.seats[n] !== null) return;
    else this.tables[table].seats[n] = { id: p.id, stake: 0, cards: [], state: 'out', won: 0 };
    p.seat = k + 2; p.settled = false;
    this.say('chair', p.id); this.mark('tables');
  }
  // Kalkan, ortadaki fişini geri alır; kart dağıtıldıysa el bitene kadar kalkılmaz (dolmuşa binen ve odadan çıkan hariç)
  rise(p) {
    if (p.seat >= POKER_SEAT) { const n = p.seat - POKER_SEAT, q = POKER.seats[n]; p.seat = null; this.poker.leave(n); Object.assign(p, { x: q.x, y: q.y + (n % 5 ? 46 : 34), vx: 0, vy: 0 }); return; }
    const s = this.at(p), at = CARD_TABLES[s.table].seats[s.n];
    if (s.q?.stake && s.q.state !== 'bust' && s.t.phase !== 'pay') this.give(p.id, s.q.stake);
    s.t.seats[s.n] = null;
    Object.assign(p, { seat: null, y: at.y + 42, vx: 0, vy: 0 });
    if (s.t.phase === 'bet' && !s.t.seats.some((q) => q?.stake)) s.t.until = 0;
    this.mark('tables');
  }
  busy({ t, q }) { return q?.stake > 0 && ['deal', 'play', 'house'].includes(t.phase); } // elde kart var, kalkılmaz
  ante({ t, q }, want) {
    if (t.phase !== 'bet') return false;
    if (q.stake) { this.give(q.id, q.stake); q.stake = 0; } // sayıyı değiştirmek için yeniden konur
    q.stake = this.take(q.id, want);
    if (!q.stake) return false;
    if (!t.until) t.until = this.hall.t + DEALING;
    this.say('ante', q.id, q.stake); this.mark('tables');
    return true;
  }
  hit({ t, q }) {
    if (t.phase !== 'play' || q.state !== 'play') return false;
    this.deal(t, q);
    return true;
  }
  stand(p) {
    const s = this.at(p);
    if (s?.t.phase !== 'play' || s.q.state !== 'play') return;
    s.q.state = 'stand';
    this.say('stay', p.id); this.mark('tables');
  }
  double({ t, q }) {
    if (t.phase !== 'play' || q.state !== 'play' || q.cards.length !== 2 || this.wallet(q.id).chips < q.stake) return false;
    this.wallet(q.id).chips -= q.stake;
    q.stake *= 2;
    this.mark('purse');
    this.say('ante', q.id, q.stake);
    this.deal(t, q);
    if (q.state === 'play') q.state = 'stand';
    return true;
  }
  aid(p) {
    const w = this.wallet(p.id);
    if (w.chips >= STAKES[0] || staked(this, p.id)) return;
    w.chips += AID; w.broke++;
    this.mark('purse');
    this.say('aid', p.id);
  }

  // Odadan çıkanın fişleri geri verilir
  leave(id) { if (this.wheel.phase === 'open') this.back(id); for (const g of [this.dice, this.race, this.kite]) g.back(id); this.seen.delete(id); }
  // Maç başladı: yarım kalan ne varsa sahibine döner
  close() {
    if (this.wheel.phase !== 'pay') for (const b of this.wheel.bets) this.give(b.id, b.sum);
    for (const t of this.tables) if (t.phase !== 'pay') for (const q of t.seats) if (q?.stake) this.give(q.id, q.stake);
    this.reset();
    for (const g of this.games) g.reset();
    this.seen.clear();
  }

  // --- her adım --------------------------------------------------------------------------

  step() {
    this.roulette();
    this.chairs();
    this.tables.forEach((t, k) => this.cards(t, k));
    for (const g of this.games) g.step();
    this.bots();
  }

  roulette() {
    const { wheel, hall } = this;
    if (!wheel.until || hall.t < wheel.until) return;
    if (wheel.phase === 'open') { Object.assign(wheel, { phase: 'spin', n: floor(hall.rng() * 37), until: hall.t + SPINNING }); this.say('spin'); this.mark('wheel'); return; }
    if (wheel.phase === 'pay') { Object.assign(wheel, { phase: 'open', until: 0, bets: [] }); this.mark('wheel'); return; }
    const { n } = wheel, net = new Map();
    for (const b of wheel.bets) { const q = SPOTS[b.spot], back = q.has(n) ? b.sum * (q.pays + 1) : 0; if (back) this.give(b.id, back); const m = net.get(b.id) ?? { back: 0, sum: 0, bull: false }; m.back += back; m.sum += b.sum; m.bull ||= back > 0 && q.pays === 35; net.set(b.id, m); }
    wheel.last = [n, ...wheel.last].slice(0, LAST);
    Object.assign(wheel, { phase: 'pay', until: hall.t + PAYING });
    this.say('drop', n); this.mark('wheel');
    for (const [id, m] of net) this.settle(id, m.back - m.sum, m.bull);
  }
  settle(id, net, bull = false) { this.say(net > 0 ? 'win' : net < 0 ? 'lose' : 'even', id, Math.abs(net), bull ? 1 : 0); }

  // Oturan yerinde durur; yürümek isteyen, elde kartı yoksa kalkar
  chairs() {
    this.tables.forEach((t, k) => t.seats.forEach((q, n) => { if (q && this.hall.byId.get(q.id)?.seat !== seatId(k, n)) { t.seats[n] = null; this.mark('tables'); } }));
    this.poker.seats.forEach((q, n) => { if (q?.id > 0 && this.hall.byId.get(q.id)?.seat !== POKER_SEAT + n) this.poker.leave(n); });
    for (const p of this.hall.players) {
      if (!(p.seat >= 2)) continue;
      const poker = p.seat >= POKER_SEAT, s = poker ? null : this.at(p), table = poker ? POKER : CARD_TABLES[s.table], at = table.seats[poker ? p.seat - POKER_SEAT : s.n];
      Object.assign(p, { x: at.x, y: at.y, vx: 0, vy: 0, fx: (table.x - at.x) / 160, fy: -1 });
      const push = hypot(p.ix, p.iy);
      if (push < 0.2) p.settled = true; // otururken basılı kalan tuş hemen kaldırmasın
      if (push > 0.5 && p.settled && !p.bot && !(poker ? this.poker.busy(this.poker.seats[p.seat - POKER_SEAT]) : this.busy(s))) this.hall.rise(p);
    }
  }

  draw(t) {
    if (!t.shoe?.length) { t.shoe = Array.from({ length: 104 }, (_, i) => i % 52); for (let i = t.shoe.length - 1; i > 0; i--) { const j = floor(this.hall.rng() * (i + 1)); [t.shoe[i], t.shoe[j]] = [t.shoe[j], t.shoe[i]]; } }
    return t.shoe.pop();
  }
  deal(t, q) {
    q.cards.push(this.draw(t));
    this.say('card', this.tables.indexOf(t), t.seats.indexOf(q)); this.mark('tables');
    const { sum } = worth(q.cards);
    if (sum > LIMIT) { q.state = 'bust'; this.say('bust', q.id); }
    else if (sum === LIMIT) q.state = 'stand';
  }

  cards(t, k) {
    const { hall } = this, now = hall.t, inn = t.seats.filter((q) => q?.stake);
    if (t.phase === 'bet') {
      if (!inn.length) return;
      if (t.seats.every((q) => !q || q.stake)) t.until = min(t.until, now + 0.7); // herkes koydu, beklenmez
      if (now < t.until) return;
      Object.assign(t, { phase: 'deal', until: now, shoe: null, step: 0 });
      this.mark('tables');
    } else if (!inn.length && t.phase !== 'pay') { this.clear(t); return; } // herkes gitti
    if (t.phase === 'deal' && now >= t.until) {
      const all = inn.length + 1, i = t.step++, n = i % all;
      if (i >= all * 2) {
        for (const q of inn) if (natural(q.cards)) q.state = 'stand';
        Object.assign(t, { phase: 'play', until: now + THINKING }); this.mark('tables');
        return;
      }
      t.until = now + 0.16; this.mark('tables');
      if (n < inn.length) { inn[n].state = 'play'; inn[n].cards.push(this.draw(t)); this.say('card', k, t.seats.indexOf(inn[n])); }
      else { t.house.push(this.draw(t)); this.say('card', k, -1); }
    } else if (t.phase === 'play') {
      if (now >= t.until) for (const q of inn) if (q.state === 'play') q.state = 'stand';
      if (inn.some((q) => q.state === 'play')) return;
      Object.assign(t, { phase: 'house', until: now + 0.7, open: false }); this.mark('tables');
    } else if (t.phase === 'house' && now >= t.until) {
      t.until = now + 0.75; this.mark('tables');
      if (!t.open) { t.open = true; this.say('flip', k); return; }
      if (inn.some((q) => q.state === 'stand') && worth(t.house).sum < HOUSE_STOP) { t.house.push(this.draw(t)); this.say('card', k, -1); return; }
      this.pay(t, inn);
    } else if (t.phase === 'pay' && now >= t.until) this.clear(t);
  }

  pay(t, inn) {
    const house = worth(t.house).sum, ace = natural(t.house);
    for (const q of inn) {
      const { sum } = worth(q.cards), nat = natural(q.cards);
      const how = q.state === 'bust' ? -1 : nat !== ace ? (nat ? 1 : -1) : house > LIMIT || sum > house ? 1 : sum === house ? 0 : -1;
      const gain = how > 0 ? ceil(q.stake * (nat ? 1.5 : 1)) : 0;
      q.won = how > 0 ? gain : how * q.stake;
      if (how >= 0) this.give(q.id, q.stake + gain);
      this.settle(q.id, q.won, nat);
    }
    Object.assign(t, { phase: 'pay', until: this.hall.t + SHOWING });
    this.mark('tables');
  }

  clear(t) {
    for (const q of t.seats) if (q) Object.assign(q, { stake: 0, cards: [], state: 'out', won: 0 });
    Object.assign(t, { phase: 'bet', until: 0, house: [], open: false });
    this.mark('tables');
  }

  // --- botlar: işi 'luck' olan bot salona iner, masadan masaya gezer --------------------

  bots() {
    const { hall } = this, r = hall.rng;
    for (const p of hall.players) if (p.bot && p.seat >= POKER_SEAT && this.poker.phase === 'wait' && (!p.job || p.job.until < hall.t || hall.bus)) hall.rise(p);
    for (const t of this.tables) for (const q of t.seats) {
      const p = q && hall.byId.get(q.id);
      if (!p?.bot || (q.next ?? 0) > hall.t) continue;
      q.next = hall.t + 0.7 + r() * 0.9;
      if (t.phase === 'bet' && !q.stake) {
        if (chipsOf(this, q.id) < STAKES[0] || !p.job || p.job.until < hall.t || hall.bus) hall.rise(p); else this.ante({ t, q }, STAKES[floor(r() * 3)]);
      } else if (t.phase === 'play' && q.state === 'play') { const { sum, soft } = worth(q.cards); if (sum < LIMIT - (soft ? 3 : 5)) this.hit({ t, q }); else this.stand(p); }
    }
  }
  // Botun gideceği yer: [x, y] ve varınca yapacağı
  errand(p) {
    const r = this.hall.rng;
    const some = (list) => list[floor(r() * list.length)], front = (q) => ({ x: q.x + 20 + r() * (q.w - 40), y: q.y + q.h + 36 }), sum = STAKES[floor(r() * 3)], chips = chipsOf(this, p.id);
    if (chips < STAKES[0]) return staked(this, p.id) ? null : { ...CASH.at, go: () => this.aid(p) };
    const free = this.tables.flatMap((t, k) => t.seats.flatMap((q, n) => (q ? [] : [k * 4 + n]))), chairs = this.poker.seats.flatMap((q, n) => (q ? [] : [n]));
    const lone = SLOTS.flatMap((q, k) => (this.hall.players.some((o) => o !== p && hypot(o.x - q.at.x, o.y - q.at.y) < 80) ? [] : [k])); // önünde kimse olmayan makineler
    const guests = this.poker.seats.filter((q) => q?.id > 0), stand = (g, n) => ({ ...front(g.place), go: () => g.lay(p, n, sum) });
    const list = [
      [2, () => stand(this.dice, r() < 0.6 ? 0 : 1)], [2, () => stand(this.race, floor(r() * this.race.spots))], [2, () => stand(this.kite, 0)],
      [2, () => ({ ...front(ROULETTE), go: () => this.lay(p, r() < 0.45 ? 1 + floor(r() * 36) : 37 + floor(r() * (SPOTS.length - 37)), sum) })],
      [chips >= PULL && lone.length ? 1.5 : 0, () => { const k = some(lone); return { ...SLOTS[k].at, go: () => this.slots.play(p, { do: 'pull' }) }; }],
      [free.length ? 3 : 0, () => { const k = some(free), at = CARD_TABLES[floor(k / 4)].seats[k % 4]; return { x: at.x, y: at.y + 34, go: () => this.sit(p, k) }; }],
      [chairs.length > 1 && guests.length < 4 && guests.some((q) => !this.hall.byId.get(q.id)?.bot) ? 4 : 0, () => { const n = some(chairs), at = POKER.seats[n]; return { x: at.x, y: at.y + 34, go: () => this.sit(p, POKER_SEAT - 2 + n) }; }],
    ];
    let k = r() * list.reduce((s, [w]) => s + w, 0);
    return (list.find(([w]) => (k -= w) < 0) ?? list[0])[1]();
  }

  // --- giden bilgi -----------------------------------------------------------------------

  // Bir oyuncuya giden durum: parts, istenen bölümler
  state(id = null, parts = PARTS) {
    const { wheel } = this, at = (t) => round(t * 1000) / 1000, m = { t: 'luck', at: at(this.hall.t) };
    const make = {
      wheel: () => ({ phase: wheel.phase, until: at(wheel.until), n: wheel.phase === 'open' ? null : wheel.n, last: wheel.last, bets: wheel.bets }),
      tables: () => this.tables.map((t) => ({
        phase: t.phase, until: at(t.until), open: !!t.open || t.phase === 'pay',
        house: t.house.map((c, i) => (i === 1 && !t.open && t.phase !== 'pay' ? -1 : c)),
        seats: t.seats.map((q) => q && { id: q.id, stake: q.stake, cards: q.cards, state: q.state, won: q.won }),
      })),
      purse: () => this.hall.players.map((p) => { const w = this.wallet(p.id); return [p.id, w.chips, w.broke]; }),
    };
    for (const k of parts) m[k] = make[k] ? make[k]() : this[k].state(id);
    return m;
  }
  // Salondakilere gidecekler: [[oyuncu, durum]]. Yeni inen her şeyi, öbürleri yalnızca değişeni alır
  fresh() {
    const parts = [...this.dirty], list = [];
    this.dirty.clear();
    for (const p of this.hall.players) {
      if (p.bot) continue;
      if (!p.alive || !inSalon(p)) { this.seen.delete(p.id); continue; }
      if (!this.seen.has(p.id)) { this.seen.add(p.id); list.push([p.id, this.state(p.id)]); } else if (parts.length) list.push([p.id, this.state(p.id, parts)]);
    }
    return list;
  }
}
