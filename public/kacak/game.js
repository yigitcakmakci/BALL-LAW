// KAÇAK KAT: herkes aynı binaya sırayla kat çıkar. Malzemeden çalan çok kazanır ama bina çürür; kimin sırasında yıkılırsa yasayı o yazar.
import { A, TICK, Table, clamp } from '../parti/table.js';
import { BARE, BASE, EXACT, LEAST, PAY, ROT, ROUNDS, STUFF, SWING, TIMES, TOP, WIDE } from './rules.js';
const { abs, floor, max, min, round, sign, sin } = Math;

export const PH = { sira: 0, iner: 1, zabita: 2, yikim: 3, cati: 4 };
// Vincin yeri: sıranın başından beri geçen süreye bağlı
export const swing = (s, speed, dir) => sin(s * speed) * SWING * dir;
// Her katın üstündeki yükü ne kadar zorlandığı: 1 olunca bina oradan kırılır. Eksi sola, artı sağa
export function strain(floors) {
  let mass = 0, sum = 0; const out = new Array(floors.length).fill(0);
  for (let i = floors.length - 1; i > 0; i--) { const up = floors[i], low = floors[i - 1]; mass += up.m; sum += up.m * up.x; const l = max(up.x - up.w / 2, low.x - low.w / 2), r = min(up.x + up.w / 2, low.x + low.w / 2), half = max(4, (r - l) / 2), off = (sum / mass - (l + r) / 2) / half, cap = max(0.06, 1 - low.weak * ROT * mass); out[i - 1] = off / cap; }
  return out;
}
export const worst = (floors) => strain(floors).reduce((a, b) => (abs(b) > abs(a) ? b : a), 0);

export class Kacak extends Table {
  constructor(options) {
    super(options); this.floors = [{ x: 0, w: BASE, m: 3, weak: 0, by: -1, pay: 0, kind: 0, seen: 1 }]; this.turn = 0; this.stress = 0; this.ruined = null; this.told = null;
    for (const p of this.players) Object.assign(p, { stuff: 0, zabita: 1, payanda: 1, next: {}, live: {}, skip: 0, skill: 0.35 + this.rng() * 0.6, nose: 0.1 + this.rng() * 0.3 });
    const k = this.no % this.players.length; this.line = [...this.players.slice(k), ...this.players.slice(0, k)]; this.at_ = -1; this.go();
  }
  get now() { return this.line[this.at_ % this.line.length]; }
  get top() { return this.floors.at(-1); }
  go(again = false) {
    if (!again) do { this.at_++; } while (this.now.skip > 0 && this.now.skip-- && this.say('atladi', { id: this.now.id }) === undefined);
    const p = this.now, n = this.floors.length; p.live = p.next; p.next = {}; p.stuff = 0; p.mind = null; let w = WIDE[0] + this.rng() * (WIDE[1] - WIDE[0]); if (p.live.dar) w = 100;
    this.block = { w: round(w), m: (w / 190) * (p.live.agir ? 2 : 1), kind: 1 + floor(this.rng() * 5) }; this.speed = (1.25 + n * 0.055) * (p.live.vinc ? 1.7 : 1) * (p.live.usta ? 0.55 : 1); this.dir = this.rng() < 0.5 ? 1 : -1; this.turn++; this.stage(PH.sira); this.say('sira', { id: p.id });
  }
  stage(ph) { this.ph = ph; this.left = this.full = [TIMES.sira, TIMES.iner, TIMES.zabita, TIMES.yikim, TIMES.cati][ph]; this.since = 0; }
  get crane() { return swing(this.since, this.speed, this.dir); }

  play() {
    this.left -= TICK; const p = this.now;
    if (this.ph === PH.sira) { this.since += TICK; if (p.bot || p.away) this.think(p); else if (p.hit & A && this.since > 0.25) this.drop(p, this.crane); if (this.ph === PH.sira && this.left <= 0) { this.fire('bekleyen', p, 1); this.drop(p, this.crane); } if (this.ph === PH.sira || this.ph === PH.iner) for (const q of this.players) if ((q.bot || q.away) && q !== p) this.sniff(q); return; }
    if (this.left > 0) return;
    if (this.ph === PH.iner) this.land(p); else if (this.ph === PH.zabita) { this.told = null; this.dirty = true; this.ph = this.was.ph; this.left = this.was.left; this.since = this.was.since; this.full = this.was.full; } else this.close();
  }
  act(id, m) {
    const p = this.byId.get(id); if (!p || !m) return; const mine = p === this.now && this.ph === PH.sira;
    if (m.k === 'malzeme' && mine && STUFF[m.n]) p.stuff = m.n | 0;
    if (m.k === 'birak' && mine && this.since > 0.25) { let x = this.crane; if (Number.isFinite(m.x)) for (let s = 0, best = 1e9; s < 0.4 && s < this.since; s += 0.02) { const q = swing(this.since - s, this.speed, this.dir), d = abs(q - m.x); if (d < best) { best = d; x = q; } } this.drop(p, x); } // ekranında gördüğü yer, son 0,4 saniyeden
    if (m.k === 'payanda' && mine) this.prop(p); if (m.k === 'zabita') this.inspect(p);
  }
  drop(p, x) { this.falling = { ...this.block, x, weak: STUFF[p.stuff].weak, pay: STUFF[p.stuff].pay, by: p.i, seen: 0 }; if (this.since < 2) this.fire('acele', p, 1); this.stage(PH.iner); this.say('birak', { id: p.id }); }
  land(p) {
    const b = this.falling, low = this.top, off = b.x - low.x, over = min(b.x + b.w / 2, low.x + low.w / 2) - max(b.x - b.w / 2, low.x - low.w / 2); this.falling = null; const shaky = abs(this.stress) > 0.55;
    if (over < min(b.w, low.w) * 0.28 || abs(off) > low.w * 0.48) { this.count(p, 'c_dusurdu'); this.say('kacti', { id: p.id, x: round(b.x), y: this.floors.length }); this.fire('dusuren', p, 1); for (const f of this.floors.slice(-2)) if (f !== this.floors[0]) f.x += sign(off) * 5; return this.check(p, true); }
    this.floors.push(b); this.count(p, 'c_kat'); let n = b.pay; if (b.weak) this.count(p, 'c_caldi'); if (abs(off) < EXACT) { b.x = low.x; n += PAY.exact; this.count(p, 'c_tam'); this.say('tam', { id: p.id, x: round(b.x), y: this.floors.length - 1 }); }
    b.pay = n; p.score += n; this.say('kondu', { id: p.id, n, x: round(b.x), y: this.floors.length - 1 }); if (abs(off) < EXACT) this.fire('tam', p, 1); if (over < b.w * 0.76) this.fire('yamuk', p, 1); if (b.weak === 2) this.fire('calan', p, 1); if (!b.weak) this.fire('durust', p, 1); if (b.w > low.w && this.floors.length > 2) this.fire('genisci', p, 1); if (shaky) this.fire('cesur', p, 1); this.check(p);
  }
  // Bina dayanıyor mu; dayanıyorsa sıra geçer
  check(p, missed = false) {
    const list = strain(this.floors); this.stress = list.reduce((a, b) => (abs(b) > abs(a) ? b : a), 0); const at = list.findIndex((v) => abs(v) >= 1);
    if (at >= 0) { this.ruined = p; this.broken = at; this.lost = p.score; p.score = 0; this.count(p, 'c_yikti'); this.count(p, 'c_kayip', this.lost); this.say('yikildi', { id: p.id, at, side: sign(list[at]) }); return this.stage(PH.yikim); }
    if (abs(this.stress) > 0.62) this.say('gicir', { v: round(abs(this.stress) * 9) }); if (this.floors.length > TOP) { for (const q of this.players) q.score += PAY.roof; this.say('ruhsat'); return this.stage(PH.cati); }
    if (p.again && !missed) { p.again = false; this.go(true); } else { p.again = false; this.go(); }
  }
  prop(p) { if (!p.payanda || this.floors.length < 4) return; p.payanda = 0; const list = strain(this.floors), i = list.reduce((a, v, k) => (abs(v) > abs(list[a]) ? k : a), 0); this.floors[i].weak = max(0, this.floors[i].weak - 1); for (const f of this.floors) f.x *= 0.62; this.count(p, 'c_payanda'); this.say('payanda', { id: p.id }); this.fire('destekci', p, 1); this.check(p); }
  // Son kata zabıta: çalan verir, boşuna çağıran öder
  inspect(p) {
    const f = this.top; if (!p.zabita || f.by < 0 || f.by === p.i || f.seen || this.ph > PH.iner) return; p.zabita = 0; f.seen = 1; const q = this.players[f.by], ok = f.weak > 0;
    if (ok) { const n = min(q.score, f.pay); q.score -= n; p.score += f.pay; f.weak = 0; this.count(p, 'c_bastirdi'); this.count(q, 'c_yakalandi'); } else { p.score = max(0, p.score - PAY.wrong); this.count(p, 'c_iftira'); }
    this.stress = worst(this.floors); this.was = { ph: this.ph, left: this.left, since: this.since, full: this.full }; this.told = { by: p.i, to: q.i, ok: ok ? 1 : 0, n: ok ? f.pay : PAY.wrong }; this.say('zabita', { id: p.id, to: q.id, ok: ok ? 1 : 0, n: this.told.n }); this.stage(PH.zabita); this.dirty = true; this.since = this.was.since; this.fire('cagiran', p, 1); if (ok) this.fire('yakalanan', q, 1);
  }
  close() { this.finish((p) => (p === this.ruined ? -1 : p.score), this.ruined?.id ?? null, (p) => ({ kat: p.tally.c_kat ?? 0, caldi: p.tally.c_caldi ?? 0, yikti: p === this.ruined ? 1 : 0, kayip: p === this.ruined ? this.lost : 0 })); Object.assign(this.over, { kat: this.floors.length - 1, yikan: this.ruined?.id ?? null }); }

  // Etkilerin yeri: binanın tepesi
  at() { return { x: round(this.top.x), y: this.floors.length }; }
  soon(p, k) { p.next[k] = 1; }
  do_vinc(p) { this.soon(p, 'vinc'); } do_usta(p) { this.soon(p, 'usta'); } do_dar(p) { this.soon(p, 'dar'); } do_agir(p) { this.soon(p, 'agir'); } do_sis(p) { this.soon(p, 'sis'); }
  do_atla(p, k) { p.skip = min(2, p.skip + k); if (this.players.every((q) => q.skip > 0)) p.skip = 0; }
  do_tekrar(p) { if (this.now === p) p.again = true; else p.next.usta = 1; }
  do_saglam(p) { const f = this.floors.findLast((q) => q.by === p.i); if (f) f.weak = 0; this.stress = worst(this.floors); }
  tilt(move) { const was = this.floors.map((f) => f.x); this.floors.forEach(move); if (abs(worst(this.floors)) > 0.97) this.floors.forEach((f, i) => { f.x = was[i]; }); this.stress = worst(this.floors); } // yasa tek başına yıkmaz
  do_ruzgar(p, k) { const s = this.rng() < 0.5 ? -1 : 1; this.tilt((f, i) => { f.x += s * i * 1.5 * k; }); this.say('ruzgar', { side: s }); }
  do_sarsinti(p, k) { const n = this.floors.length; this.tilt((f, i) => { if (i && i >= n - 3) f.x += (this.rng() - 0.5) * 30 * k; }); this.say('sarsinti'); }

  // --- bot: yükü ortalayacak yeri hesaplar, bina zorlanıyorsa az çalar ---

  think(p) {
    const s = abs(this.stress), n = this.floors.length; if (!p.mind) { const greed = this.rng() - s * 0.75 + (1 - p.skill) * 0.2 - (n > 12 ? 0.12 : 0); p.stuff = greed > 0.52 ? 2 : greed > 0.2 ? 1 : 0; const low = this.top; let mass = 0, sum = 0; for (const f of this.floors.slice(max(1, n - 6))) { mass += f.m; sum += f.m * f.x; } const lean = mass ? sum / mass - low.x : 0; p.mind = { at: 0.7 + this.rng() * 2.6, x: clamp(low.x + lean * -0.5 - low.x * 0.22 + (this.rng() + this.rng() + this.rng() - 1.5) * 74 * (1.15 - p.skill), low.x - 90, low.x + 90), prop: s > 0.66 && this.rng() < 0.75, last: this.crane }; if (this.rng() < 0.05) p.mind.x = 1e4; }
    const { mind } = p, x = this.crane; if (this.since < mind.at) { mind.last = x; return; } if (mind.prop && p.payanda) return this.prop(p); if ((mind.last - mind.x) * (x - mind.x) <= 0) this.drop(p, x); else mind.last = x;
  }
  sniff(q) { if (!q.zabita || this.tick % 40 !== q.i * 5) return; const f = this.top; if (f.by < 0 || f.seen || f.by === q.i || f.sniffed?.has(q.i)) return; (f.sniffed ??= new Set()).add(q.i); if (this.rng() < (f.weak ? q.nose * f.weak * 0.3 : 0.08)) this.inspect(q); }

  pack(id) {
    const me = this.byId.get(id), n = this.now, list = strain(this.floors), b = this.falling ?? this.block;
    return {
      me: me ? [{ i: me.i, stuff: me.stuff, zabita: me.zabita, payanda: me.payanda, can: this.top.by >= 0 && this.top.by !== me.i && !this.top.seen && this.ph < PH.zabita ? 1 : 0 }] : [],
      durum: [{ ph: this.ph, left: max(0, this.left), full: this.full, turn: n.i, stress: clamp(this.stress, -1.2, 1.2), next: this.line[(this.at_ + 1) % this.line.length].i }],
      vinc: this.ph <= PH.zabita ? [{ k: this.turn % 200, x: this.falling ? this.falling.x : this.crane, w: b.w, kind: b.kind, heavy: b.m > (b.w / 190) * 1.5 ? 1 : 0, fall: this.falling ? clamp(1 - (this.ph === PH.iner ? this.left : this.was.left) / TIMES.iner, 0, 1) : 0, sis: n.live.sis ? 1 : 0 }] : [],
      kat: this.floors.map((f, i) => ({ n: i, x: f.x, w: f.w, by: f.by + 1, kind: f.kind, crack: f.weak && abs(list[i]) > 0.22 ? min(3, 1 + floor((abs(list[i]) - 0.22) * 4)) : 0, own: me && f.by === me.i ? f.weak : 0 })),
      pano: this.players.map((p) => ({ i: p.i, score: p.score, zabita: p.zabita, payanda: p.payanda, sira: p === n ? 1 : 0 })),
    };
  }
  info() { return { broken: this.broken ?? null, told: this.told }; }
}

export const kacak = {
  Game: Kacak, least: LEAST, rounds: ROUNDS, bare: BARE,
  shape: { me: 'i stuff zabita payanda can', durum: 'ph left*100 full*100 turn stress~1000 next', vinc: 'k x~8 w kind heavy fall~200 sis', kat: 'n x~8 w by kind crack own', pano: 'i score zabita payanda sira' },
};
