// Mahallenin tarayıcıdaki hâli: sunucudan saniyede 30 kez gelen karelerin arasını yumuşatır ve çizimin okuduğu
// nesneleri (oyuncular, top, kediler, dolmuş...) günceller. Güvercinler yalnızca burada yaşar, herkesinki ayrıdır.
import { newer } from '../wire.js';
import { PITCH, BALL_R, roomAt } from './plan.js';
import { SONGS, doorOf, offerFor } from './rules.js';
import { POKER_SEAT, seatId } from './luck.js';
import { JACKPOT, SNAILS } from './games.js';

const quiet = () => ({
  at: 0, wheel: { phase: 'open', until: 0, n: null, last: [], bets: [] }, tables: [0, 1].map(() => ({ phase: 'bet', until: 0, house: [], open: false, seats: [null, null, null, null] })), purse: new Map(),
  poker: { phase: 'wait', until: 0, turn: -1, button: 0, board: [], level: 0, gap: 0, pot: 0, seats: Array(6).fill(null) }, slots: { pool: JACKPOT, list: Array.from({ length: 4 }, () => ({ by: null, until: 0, stops: [2, 10, 16], won: 0 })) },
  dice: { phase: 'bet', until: 0, bets: [], last: [], by: null, dice: [5, 6] }, race: { phase: 'bet', until: 0, bets: [], last: [], odds: SNAILS.map(() => 5), ends: null, seed: 0, start: 0 }, kite: { phase: 'bet', until: 0, bets: [], last: [], start: 0, snap: 0, free: false },
});

const { min, max, hypot, cos, sin, PI } = Math;
const MOVES = 120; // iki kare arasında bundan uzağa giden bir geçitten geçmiştir, arası çizilmez
const blend = (a, b, k) => a + (b - a) * k;

export class Mirror {
  constructor() {
    this.delay = 90; // ağın dalgalanmasına göre ne kadar geriden gidildiği (ms); odadan odaya korunur
    this.news({ goals: [0, 0], seals: [], found: [], song: { id: SONGS[0].id, by: null } });
    this.birds = Array.from({ length: 13 }, (_, i) => ({ i, x: 1900 + cos(i * 2.4) * (150 + i * 12), y: 890 + sin(i * 2.4) * 40, up: 0, t: Math.random() * 3, fx: 1 }));
    this.tour = null;
    this.reset();
  }

  reset() {
    Object.assign(this, { snaps: [], late: [], offset: Infinity, shifted: 0, players: [], byId: new Map(), chain: [], puddles: [], bus: null, poll: null, t: 0, clock: 0.52 });
    this.luck = quiet(); this.dealt = []; // kumar salonu: ekrandaki durum ve saati gelince görünecekler
    this.ball = { x: PITCH.x + PITCH.w / 2, y: PITCH.y + PITCH.h / 2, turn: 0, drop: 2 };
    this.arm = { phase: 'wait', pos: 0, t: 0, seats: [null, null] };
    this.cats = [0, 1, 2].map((i) => ({ i, x: -999, y: 0, vx: 0, vy: 0, fx: 1, mood: 'sit' }));
    this.clerks = [0, 1].map((i) => ({ i, x: -999, y: 0 }));
  }
  resync() { this.late = []; this.shifted = 0; } // bağlantı yolu değişti
  news({ goals, seals, found, song }) { Object.assign(this, { goals, seals, found, song }); }

  // Salonun durumu ayrı bir mesajla, yalnızca içeridekine ve yalnızca değişen bölümü gelir; öncekinin üstüne konur,
  // karelerle aynı anda görünsün diye bekletilir
  casino(m) { const was = this.dealt.at(-1) ?? this.luck; this.dealt.push({ ...was, ...m, purse: m.purse ? new Map(m.purse.map(([id, chips, broke]) => [id, { chips, broke }])) : was.purse }); }

  // --- kareler ----------------------------------------------------------------------

  push(snap, now = performance.now()) {
    if (this.tour !== null && snap.tour !== this.tour) { if (!newer(snap, this)) return; const { dealt } = this; this.reset(); this.dealt = dealt; }
    this.tour = snap.tour;
    snap.byId = new Map(snap.p.map((p) => [p.id, p]));
    let i = this.snaps.length;
    while (i > 0 && this.snaps[i - 1].n > snap.n) i--; // doğrudan yolda kareler sıra değiştirebilir
    this.snaps.splice(i, 0, snap);
    if (this.snaps.length > 60) this.snaps.shift();
    const late = now - snap.n;
    this.shifted = late - this.offset > 300 ? this.shifted + 1 : 0; // sunucu durakladıysa saat kalıcı kayar
    if (this.shifted >= 3) this.resync();
    this.late.push(late);
    if (this.late.length > 90) this.late.shift();
    this.offset = min(...this.late);
    const spread = this.late.map((v) => v - this.offset).sort((a, b) => a - b)[Math.floor(this.late.length * 0.9)], back = min(10, this.snaps.length - 1);
    const gap = back > 0 ? (this.snaps.at(-1).n - this.snaps.at(-1 - back).n) / back : 33;
    this.delay += (max(42, min(220, spread + gap + 5)) - this.delay) * min(0.3, 0.06 * (gap / 33));
  }

  // Şu an görünecek durumu kurar, zamanı gelen olayları döndürür. people: odadaki oyuncular (ad, renk, takım)
  show(now, dt, people, mode) {
    const { snaps: s } = this;
    if (!s.length) return [];
    const t = min(now - this.offset - this.delay, s.at(-1).n + 60);
    let i = s.length - 1;
    while (i > 0 && s[i].n > t) i--;
    const next = s[i + 1] ?? s[i], prev = s[i + 1] ? s[i] : s[i - 1] ?? s[i], span = next.n - prev.n, k = span > 0 ? max(0, (t - prev.n) / span) : 1;
    const far = max(MOVES, span * 2.2), secs = max(span, 1) / 1000;
    this.t = max(0, t) / 1000;
    while (this.dealt.length && (this.dealt[0].at <= this.t || this.dealt.length > 40)) this.luck = this.dealt.shift();
    const chairs = new Map([...this.luck.tables.flatMap((q, table) => q.seats.map((s, i) => [s?.id, seatId(table, i)])), ...this.luck.poker.seats.map((s, i) => [s?.id, POKER_SEAT + i])]);
    this.clock = next.clock;

    // o: çizilen nesne, a ve b: iki yanındaki kareler
    const go = (o, a, b) => {
      if (!a || hypot(b.x - a.x, b.y - a.y) > far) return Object.assign(o, { x: b.x, y: b.y, vx: 0, vy: 0 });
      return Object.assign(o, { x: blend(a.x, b.x, k), y: blend(a.y, b.y, k), vx: (b.x - a.x) / secs, vy: (b.y - a.y) / secs });
    };
    this.players = [];
    for (const p of people) {
      const b = next.byId.get(p.id), a = prev.byId.get(p.id);
      if (!b) { this.byId.delete(p.id); continue; }
      let o = this.byId.get(p.id);
      if (!o) this.byId.set(p.id, o = { id: p.id, size: 1 });
      const { x, y, fly, ...rest } = b;
      if (rest.seat === null) rest.seat = chairs.get(p.id) ?? null;
      go(Object.assign(o, rest, { name: p.name, color: p.color, team: p.team, bot: p.bot, title: p.card?.title }), a?.alive ? a : null, b);
      o.fly = fly && { t: blend(a?.fly?.k ?? 0, fly.k, min(1, k)) * 1.4, life: 1.4, turn: fly.turn };
      this.players.push(o);
    }
    for (const id of this.byId.keys()) if (!next.byId.has(id)) this.byId.delete(id);
    this.chain = next.chain.filter((id) => this.byId.has(id));
    this.arm = { ...next.arm, pos: blend(prev.arm.pos, next.arm.pos, min(1, k)) };
    this.cats.forEach((c, n) => { go(c, prev.cats[n], next.cats[n]).mood = next.cats[n].mood; if (Math.abs(c.vx) > 12) c.fx = Math.sign(c.vx); });
    this.clerks.forEach((c, n) => go(c, prev.clerks[n], next.clerks[n]));
    const was = this.ball.x;
    go(this.ball, prev.ball, next.ball).drop = next.ball.drop;
    if (Math.abs(this.ball.x - was) < 90) this.ball.turn += (this.ball.x - was) / BALL_R;
    this.poll = next.poll > 0 ? { left: next.poll } : null; // oylamadan kalan süre; halkalardaki oyunlar odanın bilgisindedir
    this.bus = next.bus && { ...next.bus, mode, x: prev.bus ? blend(prev.bus.x, next.bus.x, k) : next.bus.x };
    this.flock(dt);
    this.puddles = this.puddles.filter((q) => q.until > this.t);

    const due = [];
    for (const q of s) if (!q.done && q.n <= t) { q.done = true; due.push(...q.e); }
    for (const e of due) {
      if (e[0] === 'spill') this.puddles.push({ x: e[1], y: e[2], until: this.t + 9 });
      if (e[0] === 'note') this.strum(e[1]);
    }
    return due.concat(this.flaps.splice(0));
  }

  strum(id) { const p = this.byId.get(id); if (p) p.strum = this.t; }

  // Yanına koşulan güvercinler havalanır, başka yere konar
  flaps = [];
  flock(dt) {
    const r = Math.random, folk = this.alive().filter((p) => !p.fly && hypot(p.vx, p.vy) > 90);
    for (const b of this.birds) {
      if (b.up > 0) { b.up = max(0, b.up - dt / 2.6); const k = 1 - b.up; b.x = blend(b.from[0], b.to[0], k); b.y = blend(b.from[1], b.to[1], k); continue; }
      if ((b.t -= dt) < 0) { b.t = 0.6 + r() * 3; b.fx = r() < 0.5 ? -1 : 1; b.x += b.fx * 9; }
      if (!folk.some((p) => hypot(p.x - b.x, p.y - b.y) < 92)) continue;
      const a = r() * PI * 2;
      this.flaps.push(['flap', Math.round(b.x), Math.round(b.y)]);
      Object.assign(b, { up: 1, from: [b.x, b.y], to: [1900 + cos(a) * (170 + r() * 380), 800 + sin(a) * 130 - (r() < 0.3 ? 340 : 0)] });
      b.fx = Math.sign(b.to[0] - b.from[0]);
    }
  }

  // --- çizimin ve seslerin sordukları ---------------------------------------------------

  alive() { return this.players.filter((p) => p.alive); }
  crowd(b) { return this.players.filter((p) => p.alive && roomAt(p.x, p.y) === b); }
  doorway() { return doorOf(this.bus); }
  offer(p) { return offerFor(this, p); }
}
