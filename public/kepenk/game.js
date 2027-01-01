// TEK KEPENK: hep birlikte bir büfe. Malzeme taşınır, tost basılır, müşteriye yetiştirilir; bahşiş, tabağı götürenindir.
import { A, B, TICK, Table, glide, openKeys } from '../parti/table.js';
import { Legs } from '../parti/legs.js';
import { AYRAN, BARE, BREW, BURN, CAY, COOK, EKMEK, FIELD, FOOD, GAS, ITEMS, KARISIK, KASAR, KASARLI, LEAST, MACHINES, PATIENCE, PAY, POT, R, REACH, ROUNDS, SEATS, SHOVE, SPEED, STATIONS, SUCUK, SUCUKLU, TIME, TUP, USE, WALLS, YANIK, goal } from './rules.js';
const { hypot, max, min, cos, sin, atan2, PI, floor } = Math;

const FLY = 520; // bundan hızlı gövde savruluyordur, tuş tutmaz
export const step = (b, input, dt = TICK) => { if (b.fx.savruk > 0) b.fx.savruk = max(0, b.fx.savruk - dt); glide(b, b.fx.savruk > 0 ? { x: 0, y: 0 } : input, dt, { speed: SPEED * (b.hold === TUP ? 0.55 : 1), walls: WALLS, field: FIELD, r: R, grip: b.fx.savruk > 0 ? 4 : 13 }); };
export const made = (m) => (m.b ? (m.k && m.s ? KARISIK : m.k ? KASARLI : m.s ? SUCUKLU : 0) : 0); // makinedekilerden çıkacak tost
export const ST = { open: 0, cook: 1, ready: 2, burnt: 3 };

// Şimdi tuşa basılırsa ne olur? Oyun bunu yapar, ekran bunu yazar. s: { mak, seats, floor, gas, tea }
export function offer(s, b) {
  const near = (o, far = REACH) => hypot(o.x - b.x, o.y - b.y) < far, { hold } = b, item = ITEMS[hold];
  const spots = [...MACHINES.map((m, i) => ({ m, i, d: hypot(m.x - b.x, (m.y - b.y) * 1.1) - 26 })), ...STATIONS.map((m) => ({ m, st: m, d: hypot(m.x - b.x, m.y - b.y) }))].filter((q) => q.d < REACH).sort((p, q) => p.d - q.d);
  if (hold && FOOD.includes(hold)) { const seat = SEATS.map((q, i) => ({ i, q, c: s.seats[i] })).filter(({ q, c }) => c && (c.w1 === hold || c.w2 === hold) && near(q, 84)).sort((p, q) => hypot(p.q.x - b.x, p.q.y - b.y) - hypot(q.q.x - b.x, q.q.y - b.y))[0]; if (seat) return { do: 'servis', i: seat.i, text: `${item.to} ver` }; }
  if (!hold) { const drop = s.floor.filter((q) => near(q, 46)).sort((p, q) => hypot(p.x - b.x, p.y - b.y) - hypot(q.x - b.x, q.y - b.y))[0]; if (drop) return { do: 'al', id: drop.id, text: `${ITEMS[drop.item].to} yerden al` }; }
  for (const { i, st } of spots) {
    if (st) {
      if (st.kind === 'cop') { if (hold && hold !== TUP) return { do: 'at', text: `${item.to} çöpe at` }; } else if (st.kind === 'tup') { if (hold === TUP) return { do: 'tak', text: 'tüpü değiştir' }; } else if (!hold) { if (st.item === CAY && s.tea < 1) return { do: '', text: s.gas > 0 ? 'çay demleniyor' : 'tüp bitti' }; return { do: 'yeni', item: st.item, text: `${ITEMS[st.item].to} al` }; } else if (hold === st.item && hold !== CAY) return { do: 'koy', text: `${item.to} geri koy` };
      continue;
    }
    const m = s.mak[i];
    if (m.st === ST.open) {
      const key = { [EKMEK]: 'b', [KASAR]: 'k', [SUCUK]: 's' }[hold]; if (key) return m[key] ? { do: '', text: `${item.text} zaten var` } : { do: 'doldur', i, key, text: `${item.to} makineye koy` };
      if (!hold && made(m)) return { do: 'bas', i, text: `${ITEMS[made(m)].to} bas` };
      if (!hold && (m.b || m.k || m.s)) return { do: '', text: m.b ? 'kaşar ya da sucuk lazım' : 'ekmek lazım' };
    } else if (!hold && m.st !== ST.cook) return { do: 'cikar', i, text: m.st === ST.ready ? `${ITEMS[made(m)].to} al` : 'yanan tostu al' };
    else if (!hold) return { do: '', text: s.gas > 0 ? 'pişiyor' : 'tüp bitti' };
  }
  return hold ? { do: 'birak', text: `${item.to} yere bırak`, weak: true } : null;
}

export class Kepenk extends Table {
  constructor(options) {
    super(options);
    this.mak = MACHINES.map(() => ({ b: 0, k: 0, s: 0, st: ST.open, p: 0, by: null })); this.seats = SEATS.map(() => null); this.floor = []; this.ids = 0;
    this.gas = this.no === 1 ? GAS : 62; this.tea = POT; this.brew = 0; this.served = 0; this.lost = 0; this.goal = goal(this.players.length, this.no); this.due = 0.4; this.face = 0;
    this.open = min(SEATS.length, 3 + floor(this.players.length / 2)); // aynı anda bekleyen en çok müşteri
    this.players.forEach((p, i) => Object.assign(p, { x: 300 + (i % 4) * 200, y: i < 4 ? 210 : 450, vx: 0, vy: 0, a: PI / 2, hold: 0, cool: 0, idle: 0, still: 0, legs: new Legs(this.rng, SPEED), mind: { until: 0, key: null } }));
  }
  get rate() { return max(1.7, 10.5 / (this.players.length ** 0.8) - this.no * 0.2) * (this.t > TIME * 0.6 ? 0.8 : 1); }

  play() {
    this.guests(); this.kitchen();
    for (const p of this.players) {
      if (p.bot || p.away) p.input = this.think(p);
      step(p, p.input); if (hypot(p.vx, p.vy) > 30 && !(p.fx.savruk > 0)) p.a = atan2(p.vy, p.vx);
      p.cool = max(0, p.cool - TICK); if (p.fx.don > 0) continue;
      if (p.hit & A) this.use(p); if (p.hit & B) this.shove(p);
      p.idle = p.hold ? 0 : p.idle + TICK; if (p.idle > 6) { p.idle = 0; this.fire('bos', p); }
      p.still = hypot(p.vx, p.vy) < 12 ? p.still + TICK : 0; if (p.still > 3) { p.still = 0; this.fire('duran', p); }
    }
    this.floor = this.floor.filter((q) => (q.t -= TICK) > 0); for (const q of this.floor) if (q.vx || q.vy) { q.vx *= 0.92; q.vy *= 0.92; q.x = max(70, min(FIELD.w - 70, q.x + q.vx * TICK)); q.y = max(126, min(536, q.y + q.vy * TICK)); }
    if (this.tick % 480 === 0) { const by = [...this.players].sort((p, q) => q.score - p.score || p.i - q.i); if (by[0].score > by.at(-1).score) { this.fire('onde', by[0]); this.fire('geride', by.at(-1)); } }
    if (this.t > TIME) this.close();
  }
  close() { if (this.ended) return; this.say('kepenk', { full: this.served >= this.goal ? 1 : 0 }); this.last(1.6, null, () => this.score()); }
  after() { for (const p of this.players) step(p, p.input); } // ocak, müşteri ve hesap durur, kepenk iner
  score() {
    const full = this.served >= this.goal;
    for (const p of this.players) if (full) p.score += PAY.goal; else p.score = floor(p.score / 2);
    this.finish((p) => p.score * 100 + (p.tally.t_servis ?? 0), null, (p) => ({ servis: p.tally.t_servis ?? 0, yardim: p.tally.t_yardim ?? 0, omuz: p.tally.t_omuz ?? 0 })); this.over.full = full;
  }

  guests() {
    this.due -= TICK;
    const waiting = this.seats.filter(Boolean).length; if ((this.due <= 0 || !waiting) && waiting < this.open && this.t < TIME - 8) this.call();
    this.seats.forEach((c, i) => { if (!c) return; c.left -= TICK; if (c.left <= 0) { this.seats[i] = null; this.lost++; this.say('kacti', { i, x: SEATS[i].x, y: 600 }); } });
  }
  call() {
    const free = this.seats.flatMap((c, i) => (c ? [] : [i])); if (!free.length) return;
    const one = () => { const r = this.rng(); return r < 0.24 ? CAY : r < 0.42 ? AYRAN : r < 0.64 ? KASARLI : r < 0.84 ? SUCUKLU : KARISIK; }, i = this.any(free), w1 = one(), w2 = this.rng() < 0.3 + this.no * 0.05 ? one() : 0;
    this.seats[i] = { w1, w2, left: PATIENCE + (w2 ? 8 : 0), full: PATIENCE + (w2 ? 8 : 0), who: 1 + floor(this.rng() * 90) }; this.due = this.rate * (0.7 + this.rng() * 0.6); this.say('geldi', { i });
  }
  kitchen() {
    let fire = false;
    for (const [i, m] of this.mak.entries()) {
      if (m.st === ST.cook && this.gas > 0) { fire = true; m.p += TICK; this.gas -= (USE / COOK) * TICK; if (m.p >= COOK) { m.st = ST.ready; m.p = 0; this.say('pisti', { i, ...MACHINES[i], box: undefined }); } } else if (m.st === ST.ready) { m.p += TICK; if (m.p >= BURN) { m.st = ST.burnt; m.p = 0; this.say('yandi', { i, x: MACHINES[i].x, y: MACHINES[i].y }); const p = this.byId.get(m.by); if (p) { this.count(p, 't_yanik'); this.fire('yakan', p, 0.5); } } }
    }
    if (this.tea < POT && this.gas > 0) { fire = true; this.brew += TICK; this.gas -= 0.7 * TICK; if (this.brew >= BREW) { this.brew = 0; this.tea++; } }
    if (fire && this.gas <= 0) { this.gas = 0; this.say('tupbitti'); }
  }

  use(p) {
    const o = offer(this, p); if (!o?.do) return; const pop = (type, more) => this.say(type, { id: p.id, ...this.at(p), ...more });
    if (o.do === 'servis') return this.serve(p, o.i);
    if (o.do === 'al') { const q = this.floor.find((f) => f.id === o.id); this.floor.splice(this.floor.indexOf(q), 1); p.hold = q.item; if (q.by !== p.id && FOOD.includes(q.item)) this.count(p, 't_kapma'); pop('al', { item: q.item }); this.fire('kapan', p, 0.5); }
    if (o.do === 'yeni') { p.hold = o.item; if (o.item === CAY) this.tea--; pop('al', { item: o.item }); if (o.item === CAY) this.fire('cayci', p, 0.5); }
    if (o.do === 'koy') { p.hold = 0; pop('koy'); }
    if (o.do === 'at') { if (p.hold === YANIK) { this.help(p, PAY.bin); } p.hold = 0; pop('cop'); }
    if (o.do === 'tak') { p.hold = 0; this.gas = GAS; this.help(p, PAY.gas); this.count(p, 't_tup'); pop('tup'); this.fire('tupcu', p, 0.5); }
    if (o.do === 'doldur') { this.mak[o.i][o.key] = 1; p.hold = 0; pop('koy'); }
    if (o.do === 'bas') { Object.assign(this.mak[o.i], { st: ST.cook, p: 0, by: p.id }); pop('bas', { i: o.i }); this.fire('kapatan', p, 0.5); }
    if (o.do === 'cikar') { const m = this.mak[o.i]; p.hold = m.st === ST.ready ? made(m) : YANIK; if (m.st === ST.ready && m.by !== p.id) this.count(p, 't_kapma'); Object.assign(m, { b: 0, k: 0, s: 0, st: ST.open, p: 0 }); pop('al', { item: p.hold }); }
    if (o.do === 'birak') this.drop(p);
  }
  serve(p, i) {
    const c = this.seats[i], k = c.left / c.full, tip = PAY.tip[k > 0.62 ? 2 : k > 0.32 ? 1 : 0]; if (c.w1 === p.hold) { c.w1 = c.w2; c.w2 = 0; } else c.w2 = 0; p.hold = 0; p.score += tip; this.served++; this.count(p, 't_servis'); this.count(p, 't_bahsis', tip);
    this.say('servis', { id: p.id, i, n: tip, x: SEATS[i].x, y: 560 }); if (!c.w1) this.seats[i] = null; else c.left = min(c.full, c.left + 8); if (this.served === this.goal) this.say('kasa'); this.fire('servis', p, 0.5);
  }
  help(p, n) { p.score += n; this.count(p, 't_yardim'); this.say('puan', { id: p.id, n, ...this.at(p) }); }
  drop(p, vx = 0, vy = 0) { if (!p.hold) return; this.floor.push({ id: (this.ids = (this.ids % 9999) + 1), item: p.hold, x: p.x, y: p.y + 6, vx, vy, t: 14, by: p.id }); if (this.floor.length > 14) this.floor.shift(); this.say('dustu', { item: p.hold, ...this.at(p) }); p.hold = 0; }
  shove(p) {
    if (p.cool > 0 || p.fx.savruk > 0) return; p.cool = SHOVE.cool; let hit = null;
    for (const q of this.players) { if (q === p) continue; const dx = q.x - p.x, dy = q.y - p.y, d = hypot(dx, dy); if (d < SHOVE.far && (d < 30 || (dx * cos(p.a) + dy * sin(p.a)) / d > 0.3) && (!hit || d < hit.d)) hit = { q, d, a: d > 1 ? atan2(dy, dx) : p.a }; }
    this.say('omuz', { id: p.id, hit: hit?.q.id, ...this.at(p) }); if (!hit) return;
    this.throwBack(hit.q, hit.a); this.count(p, 't_omuz'); this.count(hit.q, 't_yedi'); this.fire('omuz', p, 0.5); this.fire('yiyen', hit.q, 0.5);
  }
  throwBack(q, a) { this.drop(q, cos(a + 0.5) * 260, sin(a + 0.5) * 260); q.fx.savruk = 0.42; q.vx = cos(a) * SHOVE.kick; q.vy = sin(a) * SHOVE.kick; }

  do_firlat(p) { const a = this.rng() * PI * 2; this.drop(p, cos(a) * 640, sin(a) * 640); }
  do_cay(p) { this.drop(p); p.hold = CAY; }
  do_savrul(p) { this.throwBack(p, p.a + PI); }
  do_takas(p) { const q = this.players.filter((o) => o !== p).sort((a, b) => hypot(a.x - p.x, a.y - p.y) - hypot(b.x - p.x, b.y - p.y))[0]; if (!q) return; for (const k of ['x', 'y', 'vx', 'vy']) [p[k], q[k]] = [q[k], p[k]]; this.say('takas', { ...this.at(p), x2: floor(q.x), y2: floor(q.y) }); }
  do_acele() { for (const c of this.seats) if (c) c.left = max(2, c.left - 5); }

  // --- bot: en yakın işe koşar, başka botun işine dokunmaz ---

  think(p) {
    const { mind } = p; if (this.t > mind.until || !mind.job) { mind.job = this.chore(p); mind.until = this.t + 0.6 + this.rng() * 0.7; } const job = mind.job;
    if (!p.cool && this.tick % 30 === p.i * 3 && this.rng() < 0.07) { const q = this.players.find((o) => o !== p && FOOD.includes(o.hold) && hypot(o.x - p.x, o.y - p.y) < 52); if (q) { p.a = atan2(q.y - p.y, q.x - p.x); p.hit |= B; } } // gözü tabakta
    if (!job) return openKeys(p.legs.toward(p, 480 + p.i * 40, 450, this.t, 50));
    const k = p.legs.toward(p, job.x, job.y, this.t, job.near ?? 26); if (k) return openKeys(k);
    if (this.t > (mind.rest ?? 0)) { p.hit |= A; mind.rest = this.t + 0.35 + this.rng() * 0.45; mind.until = this.t + 0.1; } return openKeys(0);
  }
  chore(p) {
    const taken = new Set(this.players.filter((o) => o !== p && (o.bot || o.away)).map((o) => o.mind.job?.key)), at = (key, o, more) => ({ key, x: o.x, y: o.y, ...more }), st = (kind, item) => STATIONS.find((s) => s.kind === kind && (!item || s.item === item)), side = (i) => ({ x: MACHINES[i].x, y: p.y > MACHINES[i].y ? 376 : 260 }), far = (o) => hypot(o.x - p.x, o.y - p.y);
    const wants = this.seats.flatMap((c, i) => (c ? [c.w1, c.w2].filter(Boolean).map((w) => ({ w, i, left: c.left })) : [])), bin = at('cop', st('cop'));
    if (p.hold) {
      if (p.hold === TUP) return at('tup', st('tup')); if (p.hold === YANIK) return bin;
      if (FOOD.includes(p.hold)) { const c = wants.filter((q) => q.w === p.hold).sort((a, b) => far(SEATS[a.i]) + a.left * 6 - far(SEATS[b.i]) - b.left * 6)[0]; return c ? at(`s${c.i}`, SEATS[c.i]) : p.hold >= CAY && this.t < TIME - 5 && far({ x: 600, y: 470 }) > 60 ? { x: 600, y: 470, key: 'bekle', near: 60 } : bin; }
      const key = { [EKMEK]: 'b', [KASAR]: 'k', [SUCUK]: 's' }[p.hold], i = this.mak.map((m, k) => k).filter((k) => this.mak[k].st === ST.open && !this.mak[k][key]).sort((a, b) => this.fits(b, key) - this.fits(a, key) || far(MACHINES[a]) - far(MACHINES[b]))[0]; return i === undefined ? at('geri', STATIONS.find((s) => s.item === p.hold)) : at(`m${i}${key}`, side(i));
    }
    const list = [], add = (key, o, w, more) => { if (!taken.has(key)) list.push({ ...at(key, o, more), w: w - far(o) / 60 }); };
    if (this.gas < 10 && !this.players.some((o) => o.hold === TUP)) add('depo', st('depo'), 40);
    for (const q of this.floor) if (wants.some((c) => c.w === q.item)) add(`y${q.id}`, q, 22); else if (q.item === TUP && this.gas < 10) add(`y${q.id}`, q, 60);
    const left = [...wants.map((c) => c.w)]; for (const o of this.players) { const k = left.indexOf(o.hold); if (k >= 0) left.splice(k, 1); }
    this.mak.forEach((m, i) => { const t = made(m), k = left.indexOf(t); if (m.st === ST.ready) { if (k >= 0) left.splice(k, 1); add(`c${i}`, side(i), k >= 0 ? 34 : 12); } else if (m.st === ST.burnt) add(`c${i}`, side(i), 14); else if (m.st === ST.cook) { if (k >= 0) left.splice(k, 1); if (COOK - m.p < 1.5) add(`c${i}`, side(i), 12); } });
    this.plan = this.mak.map((m) => { if (m.st !== ST.open) return 0; const can = left.filter((w) => w < CAY && (!m.k || w !== SUCUKLU) && (!m.s || w !== KASARLI)), w = can.sort((a, b) => (made(m) === b) - (made(m) === a))[0] ?? 0; if (w) left.splice(left.indexOf(w), 1); return w; });
    this.mak.forEach((m, i) => { if (m.st !== ST.open) return; const w = this.plan[i]; if (made(m) && (made(m) === w || !w)) return add(`b${i}`, side(i), 26); if (!w) return; if (!m.b) add(`m${i}b`, STATIONS[0], 16); if (w !== SUCUKLU && !m.k) add(`m${i}k`, STATIONS[1], 15); if (w !== KASARLI && !m.s) add(`m${i}s`, STATIONS[2], 15); });
    for (const w of left) if (w === CAY && this.tea > 0) add('cay', st('ocak'), 18); else if (w === AYRAN) add('ayran', st('dolap'), 18);
    return list.sort((a, b) => b.w - a.w)[0] ?? null;
  }
  fits(i, key) { const w = this.plan?.[i]; return !w ? 0 : key === 'b' ? 2 : (key === 'k') === (w !== SUCUKLU) || w === KARISIK ? 3 : 0; }

  pack(id) {
    const me = this.byId.get(id);
    return {
      me: me ? [{ ...me, ...me.fx }] : [], yer: this.floor,
      men: this.players.map((p) => ({ i: p.i, x: p.x, y: p.y, a: p.a, hold: p.hold, f: (p.fx.don > 0 ? 1 : 0) | (p.fx.ters > 0 ? 2 : 0) | (p.fx.hizli > 0 ? 4 : 0) | (p.fx.yavas > 0 ? 8 : 0) | (p.fx.savruk > 0 ? 16 : 0) | (p.fx.kay > 0 ? 32 : 0) })),
      mak: this.mak, mus: this.seats.flatMap((c, i) => (c ? [{ i, who: c.who, w1: c.w1, w2: c.w2, left: c.left / c.full }] : [])), ocak: [{ gas: this.gas, tea: this.tea, served: this.served, goal: this.goal }],
      pano: this.players.map((p) => ({ i: p.i, score: p.score, servis: p.tally.t_servis ?? 0 })),
    };
  }
}

export const kepenk = {
  Game: Kepenk, least: LEAST, rounds: ROUNDS, bare: BARE, step,
  shape: { me: 'x~10 y~10 vx*10 vy*10 a*1000 hold cool*100 savruk*100 ters*100 hizli*100 yavas*100 don*100 kay*100', men: 'i x~10 y~10 a*1000 hold f', yer: 'id item x~10 y~10', mak: 'b k s st p*100', mus: 'i who w1 w2 left*1000', ocak: 'gas*10 tea served goal', pano: 'i score servis' },
};
