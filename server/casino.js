// Hanın talih köşesinin sunucudaki hâli: rulet çarkı, iki 21 masası ve herkesin fişi. Kartı da topu da sunucu çeker;
// kapalı kart, açılana kadar tarayıcıya hiç gitmez. Ortak kurallar public/town/luck.js'tedir.
import { BAR, CARD_TABLES, ROULETTE } from '../public/town/plan.js';
import { AID, BETTING, DEALING, HOUSE_LAWS, PAYING, PURSE, SHOWING, SPINNING, SPOTS, STAKES, THINKING, atWheel, chipsOf, limitOf, natural, seatId, seatOf, staked, worth } from '../public/town/luck.js';

const { hypot, floor, ceil, min, round } = Math;
const LAST = 8; // sıra tabelasında duran son sonuçlar
const freshTable = () => ({ phase: 'bet', until: 0, house: [], law: null, pick: null, seats: [null, null, null, null] });

export class Casino {
  constructor(hall) {
    this.hall = hall;
    this.purse = new Map(); // oyuncu -> { chips, broke }; oda açık kaldıkça durur
    this.reset();
  }
  reset() {
    this.wheel = { phase: 'open', until: 0, n: null, last: this.wheel?.last ?? [], bets: [] };
    this.tables = CARD_TABLES.map(freshTable);
    this.dirty = true;
  }

  say(...e) { this.hall.events.push(e); this.dirty = true; }
  wallet(id) { if (!this.purse.has(id)) this.purse.set(id, { chips: PURSE, broke: 0 }); return this.purse.get(id); }
  give(id, sum) { this.wallet(id).chips += sum; this.dirty = true; }
  // İstenen kadar fiş; eldekinden çoksa eldeki, hiç yoksa 0
  take(id, want) {
    const w = this.wallet(id), sum = min(w.chips, want === -1 ? w.chips : STAKES.includes(want) ? want : STAKES[1]);
    w.chips -= sum;
    return sum;
  }
  at(p) { const s = p?.seat !== null && p?.seat !== undefined ? seatOf(p.seat) : null; return s && { ...s, t: this.tables[s.table], q: this.tables[s.table].seats[s.n] }; }

  // --- oyuncunun yaptıkları --------------------------------------------------------------

  // do: bet | back | spin (rulet), bet | hit | double | law | rise (21). Yapıldıysa true
  play(id, m) {
    const p = this.hall.byId.get(id);
    if (!p?.alive || p.fly) return false;
    const s = this.at(p);
    if (!s) return m.do === 'bet' ? this.lay(p, m.n, m.sum) : m.do === 'back' ? this.back(id) : m.do === 'spin' ? this.hurry(id) : false;
    if (m.do === 'bet') return this.ante(s, m.sum);
    if (m.do === 'hit') return this.hit(s);
    if (m.do === 'double') return this.double(s);
    if (m.do === 'law') return this.enact(s, m.law);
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
    this.say('stake', p.id, n, sum);
    return true;
  }
  back(id) {
    const { wheel } = this, mine = wheel.bets.filter((b) => b.id === id);
    if (wheel.phase !== 'open' || !mine.length) return false;
    for (const b of mine) this.give(id, b.sum);
    wheel.bets = wheel.bets.filter((b) => b.id !== id);
    if (!wheel.bets.length) wheel.until = 0;
    this.say('unstake', id);
    return true;
  }
  // Topu beklemeden attırmak: yalnızsa hemen, başkasının da fişi varsa ona beş saniye kalır
  hurry(id) {
    const { wheel } = this;
    if (wheel.phase !== 'open' || !wheel.bets.some((b) => b.id === id)) return false;
    const others = wheel.bets.some((b) => b.id !== id && !this.hall.byId.get(b.id)?.bot);
    wheel.until = min(wheel.until, this.hall.t + (others ? 5 : 0));
    this.dirty = true;
    return true;
  }

  sit(p, k) {
    const table = floor(k / 4), n = k % 4;
    if (this.tables[table]?.seats[n] !== null || p.seat !== null) return;
    this.tables[table].seats[n] = { id: p.id, stake: 0, cards: [], state: 'out', won: 0, free: false };
    p.seat = seatId(table, n);
    this.say('chair', p.id);
  }
  // Kalkan, ortadaki fişini geri alır; kart dağıtıldıysa el bitene kadar kalkılmaz (dolmuşa binen ve odadan çıkan hariç)
  rise(p) {
    const s = this.at(p), at = CARD_TABLES[s.table].seats[s.n];
    if (s.q?.stake && s.q.state !== 'bust' && s.t.phase !== 'pay') this.give(p.id, s.q.stake);
    s.t.seats[s.n] = null;
    if (s.t.pick?.id === p.id) s.t.pick = null;
    Object.assign(p, { seat: null, y: at.y + 42, vx: 0, vy: 0 });
    if (s.t.phase === 'bet' && !s.t.seats.some((q) => q?.stake)) s.t.until = 0;
    this.dirty = true;
  }
  busy({ t, q }) { return q?.stake > 0 && ['deal', 'play', 'house'].includes(t.phase); } // elde kart var, kalkılmaz
  ante({ t, q }, want) {
    if (t.phase !== 'bet') return false;
    if (q.stake) { this.give(q.id, q.stake); q.stake = 0; } // sayıyı değiştirmek için yeniden konur
    q.stake = this.take(q.id, want);
    if (!q.stake) return false;
    if (!t.until) t.until = this.hall.t + DEALING;
    this.say('ante', q.id, q.stake);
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
    this.say('stay', p.id);
  }
  double({ t, q }) {
    if (t.phase !== 'play' || q.state !== 'play' || q.cards.length !== 2 || this.wallet(q.id).chips < q.stake) return false;
    this.wallet(q.id).chips -= q.stake;
    q.stake *= 2;
    this.say('ante', q.id, q.stake);
    this.deal(t, q);
    if (q.state === 'play') q.state = 'stand';
    return true;
  }
  enact({ t, q }, law) {
    if (t.phase !== 'bet' || t.pick?.id !== q.id || !t.pick.list.includes(law)) return false;
    t.law = law; t.pick = null;
    this.say('house', this.tables.indexOf(t), law, q.id);
    return true;
  }
  aid(p) {
    const w = this.wallet(p.id);
    if (w.chips >= STAKES[0] || staked(this, p.id)) return;
    w.chips += AID; w.broke++;
    this.say('aid', p.id);
  }

  // Odadan çıkanın fişleri geri verilir
  leave(id) { if (this.wheel.phase === 'open') this.back(id); }
  // Maç başladı: yarım kalan ne varsa sahibine döner
  close() {
    if (this.wheel.phase !== 'pay') for (const b of this.wheel.bets) this.give(b.id, b.sum);
    for (const t of this.tables) if (t.phase !== 'pay') for (const q of t.seats) if (q?.stake) this.give(q.id, q.stake);
    this.reset();
  }

  // --- her adım --------------------------------------------------------------------------

  step() {
    this.roulette();
    this.tables.forEach((t, k) => { this.chairs(t, k); this.cards(t, k); });
    this.bots();
  }

  roulette() {
    const { wheel, hall } = this;
    if (!wheel.until || hall.t < wheel.until) return;
    if (wheel.phase === 'open') { Object.assign(wheel, { phase: 'spin', n: floor(hall.rng() * 37), until: hall.t + SPINNING }); this.say('spin'); return; }
    if (wheel.phase === 'pay') { Object.assign(wheel, { phase: 'open', until: 0, bets: [] }); this.dirty = true; return; }
    const { n } = wheel, net = new Map();
    for (const b of wheel.bets) { const q = SPOTS[b.spot], back = q.has(n) ? b.sum * (q.pays + 1) : 0; if (back) this.give(b.id, back); const m = net.get(b.id) ?? { back: 0, sum: 0, bull: false }; m.back += back; m.sum += b.sum; m.bull ||= back > 0 && q.pays === 35; net.set(b.id, m); }
    wheel.last = [n, ...wheel.last].slice(0, LAST);
    Object.assign(wheel, { phase: 'pay', until: hall.t + PAYING });
    this.say('drop', n);
    for (const [id, m] of net) this.settle(id, m.back - m.sum, m.bull);
  }
  settle(id, net, bull = false) { this.say(net > 0 ? 'win' : net < 0 ? 'lose' : 'even', id, Math.abs(net), bull ? 1 : 0); }

  // Oturan yerinde durur; yürümek isteyen, elde kartı yoksa kalkar
  chairs(t, k) {
    t.seats.forEach((q, n) => {
      if (!q) return;
      const p = this.hall.byId.get(q.id), at = CARD_TABLES[k].seats[n];
      if (!p || p.seat !== seatId(k, n)) { t.seats[n] = null; this.dirty = true; return; }
      Object.assign(p, { x: at.x, y: at.y, vx: 0, vy: 0, fx: (CARD_TABLES[k].x - at.x) / 160, fy: -1 });
      const push = hypot(p.ix, p.iy);
      if (push < 0.2) q.free = true; // otururken basılı kalan tuş hemen kaldırmasın
      if (push > 0.5 && q.free && !p.bot && !this.busy({ t, q })) this.hall.rise(p);
    });
  }

  draw(t) {
    if (!t.shoe?.length) { t.shoe = Array.from({ length: 104 }, (_, i) => i % 52); for (let i = t.shoe.length - 1; i > 0; i--) { const j = floor(this.hall.rng() * (i + 1)); [t.shoe[i], t.shoe[j]] = [t.shoe[j], t.shoe[i]]; } }
    return t.shoe.pop();
  }
  deal(t, q) {
    q.cards.push(this.draw(t));
    this.say('card', this.tables.indexOf(t), t.seats.indexOf(q));
    const { sum } = worth(q.cards, t.law), top = limitOf(t.law);
    if (sum > top) { q.state = 'bust'; this.say('bust', q.id); }
    else if (sum === top || (t.law === 'bes' && q.cards.length >= 5)) q.state = 'stand';
  }

  cards(t, k) {
    const { hall } = this, now = hall.t, inn = t.seats.filter((q) => q?.stake);
    if (t.phase === 'bet') {
      if (!inn.length) return;
      if (t.seats.every((q) => !q || q.stake) && !t.pick) t.until = min(t.until, now + 0.7); // herkes koydu, beklenmez
      if (now < t.until) return;
      Object.assign(t, { phase: 'deal', until: now, pick: null, shoe: null, step: 0 });
      this.dirty = true;
    } else if (!inn.length && t.phase !== 'pay') { this.clear(t); return; } // herkes gitti
    if (t.phase === 'deal' && now >= t.until) {
      const all = inn.length + 1, i = t.step++, n = i % all;
      if (i >= all * 2) {
        for (const q of inn) if (natural(q.cards, t.law)) q.state = 'stand';
        Object.assign(t, { phase: 'play', until: now + THINKING }); this.dirty = true;
        return;
      }
      t.until = now + 0.16;
      if (n < inn.length) { inn[n].state = 'play'; inn[n].cards.push(this.draw(t)); this.say('card', k, t.seats.indexOf(inn[n])); }
      else { t.house.push(this.draw(t)); this.say('card', k, -1); }
    } else if (t.phase === 'play') {
      if (now >= t.until) for (const q of inn) if (q.state === 'play') q.state = 'stand';
      if (inn.some((q) => q.state === 'play')) return;
      Object.assign(t, { phase: 'house', until: now + 0.7, open: false }); this.dirty = true;
    } else if (t.phase === 'house' && now >= t.until) {
      t.until = now + 0.75;
      if (!t.open) { t.open = true; this.say('flip', k); return; }
      const { sum } = worth(t.house, t.law), stop = t.law === 'mola' ? 14 : limitOf(t.law) - 4;
      if (inn.some((q) => q.state === 'stand') && sum < stop) { t.house.push(this.draw(t)); this.say('card', k, -1); return; }
      this.pay(t, inn);
    } else if (t.phase === 'pay' && now >= t.until) this.clear(t);
  }

  pay(t, inn) {
    const { law } = t, top = limitOf(law), house = worth(t.house, law).sum, ace = natural(t.house, law);
    for (const q of inn) {
      const { sum } = worth(q.cards, law), nat = natural(q.cards, law), five = law === 'bes' && q.cards.length >= 5;
      const how = q.state === 'bust' ? -1 : five ? 1 : nat !== ace ? (nat ? 1 : -1) : house > top || sum > house ? 1 : sum === house ? (law === 'esit' ? 1 : 0) : -1;
      const gain = how > 0 ? ceil(q.stake * (nat ? 1.5 : 1)) * (law === 'kat' ? 2 : 1) : 0;
      q.won = how > 0 ? gain : how * q.stake;
      if (how >= 0) this.give(q.id, q.stake + gain);
      this.settle(q.id, q.won, nat);
    }
    Object.assign(t, { phase: 'pay', until: this.hall.t + SHOWING });
    this.dirty = true;
  }

  // Yeni el: en çok kaybeden, üç yasadan birini bu el için masaya koyar
  clear(t) {
    const worst = t.phase === 'pay' ? t.seats.filter((q) => q?.won < 0).sort((a, b) => a.won - b.won)[0] : null;
    const free = Object.keys(HOUSE_LAWS).filter((l) => l !== t.law);
    const list = worst ? Array.from({ length: 3 }, () => free.splice(floor(this.hall.rng() * free.length), 1)[0]) : null;
    for (const q of t.seats) if (q) Object.assign(q, { stake: 0, cards: [], state: 'out', won: 0 });
    Object.assign(t, { phase: 'bet', until: 0, house: [], law: null, open: false, pick: worst ? { id: worst.id, list } : null });
    this.dirty = true;
  }

  // --- botlar: işi 'luck' olan bot masaya oturur ya da rulet oynar --------------------

  bots() {
    const { hall } = this, r = hall.rng;
    for (const t of this.tables) for (const q of t.seats) {
      const p = q && hall.byId.get(q.id);
      if (!p?.bot || (q.next ?? 0) > hall.t) continue;
      q.next = hall.t + 0.7 + r() * 0.9;
      if (t.pick?.id === q.id) this.enact({ t, q }, t.pick.list[floor(r() * 3)]);
      if (t.phase === 'bet' && !q.stake) {
        if (chipsOf(this, q.id) < STAKES[0] || !p.job || p.job.until < hall.t || hall.bus) hall.rise(p); else this.ante({ t, q }, STAKES[floor(r() * 3)]);
      } else if (t.phase === 'play' && q.state === 'play') { const { sum, soft } = worth(q.cards, t.law); if (sum < limitOf(t.law) - (soft ? 3 : 5)) this.hit({ t, q }); else this.stand(p); }
    }
  }
  // Botun gideceği yer: [x, y] ve varınca yapacağı
  errand(p) {
    const r = this.hall.rng;
    if (chipsOf(this, p.id) < STAKES[0]) return staked(this, p.id) ? null : { x: BAR.at.x, y: BAR.at.y, go: () => this.aid(p) };
    const free = this.tables.flatMap((t, k) => t.seats.map((q, n) => (q ? null : k * 4 + n))).filter((k) => k !== null);
    if (free.length && r() < 0.5) { const k = free[floor(r() * free.length)], at = CARD_TABLES[floor(k / 4)].seats[k % 4]; return { x: at.x, y: at.y + 34, go: () => this.sit(p, k) }; }
    const n = r() < 0.45 ? 1 + floor(r() * 36) : 37 + floor(r() * (SPOTS.length - 37));
    return { x: ROULETTE.x + 20 + r() * (ROULETTE.w - 40), y: ROULETTE.y + ROULETTE.h + 36, go: () => this.lay(p, n, STAKES[floor(r() * 3)]) };
  }

  // --- giden bilgi -----------------------------------------------------------------------

  state() {
    const { wheel } = this, at = (t) => round(t * 1000) / 1000;
    return {
      t: 'luck', at: at(this.hall.t),
      wheel: { phase: wheel.phase, until: at(wheel.until), n: wheel.phase === 'open' ? null : wheel.n, last: wheel.last, bets: wheel.bets },
      tables: this.tables.map((t) => ({
        phase: t.phase, until: at(t.until), law: t.law, pick: t.pick, open: !!t.open || t.phase === 'pay' || t.law === 'acik',
        house: t.house.map((c, i) => (i === 1 && !t.open && t.phase !== 'pay' && t.law !== 'acik' ? -1 : c)),
        seats: t.seats.map((q) => q && { id: q.id, stake: q.stake, cards: q.cards, state: q.state, won: q.won }),
      })),
      purse: this.hall.players.map((p) => { const w = this.wallet(p.id); return [p.id, w.chips, w.broke]; }),
    };
  }
  // Değişiklik varsa yeni durum, yoksa null
  fresh() { if (!this.dirty) return null; this.dirty = false; return this.state(); }
}
