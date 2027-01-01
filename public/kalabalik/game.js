// KALABALIK: pazar yerinde herkes birbirine benzer. Oyuncular mahalleli gibi yürüyüp gizli işlerini bitirir, birbirini arar.
// Kare herkese ayrı gider: kimin oyuncu olduğu hiçbir karede yazmaz, yalnızca kendi numaran sana söylenir.
import { A, B, TICK, Table, glide, openKeys } from '../parti/table.js';
import { Legs } from '../parti/legs.js';
import { CAT, COOL, CROWD, EYE, FIELD, IDLE, JOBS, NEED, PAY, R, REACH, SHOWN, SPEED, TIME, WALLS, WORK, BARE, LEAST, ROUNDS } from './rules.js';
const { hypot, max, cos, sin } = Math;

const SPOTS = [...Object.values(JOBS).map((j) => [j.x, j.y, 1]), ...IDLE.map(([x, y]) => [x, y, 0])];
export const F = { hat: 1, busy: 2, run: 4, cat: 8, cry: 16, don: 32, dev: 64, cuce: 128 };
export const step = (b, input, dt = TICK) => glide(b, input, dt, { speed: b.kedi ? CAT : SPEED * (input.act & B ? 1.6 : 1), walls: WALLS, field: FIELD, r: R });

export class Kalabalik extends Table {
  constructor(options) {
    super(options);
    const any = () => this.any(SPOTS), keys = Array.from({ length: CROWD + this.players.length }, (_, i) => i + 1).sort(() => this.rng() - 0.5);
    this.folk = Array.from({ length: CROWD }, () => ({ npc: true, fx: {}, legs: new Legs(this.rng, SPEED) }));
    this.men = [...this.players, ...this.folk]; this.cries = []; this.caught = [];
    this.men.forEach((m, i) => { const [x, y] = any(); Object.assign(m, { k: keys[i], x: x + (this.rng() - 0.5) * 120, y: max(230, y + (this.rng() - 0.5) * 120), vx: 0, vy: 0, a: 0, busy: 0, cry: 0, rest: {}, wait: this.rng() * 3 }); step(m, openKeys(0)); });
    this.men.sort((a, b) => a.k - b.k);
    for (const p of this.players) Object.assign(p, { done: 0, job: null, work: 0, cool: 3, kedi: 0, still: 0, was: {}, legs: new Legs(this.rng, SPEED), mind: { wait: 1 + this.rng() * 4, doubt: new Map(), stroll: null } }), this.assign(p);
  }
  assign(p) { const free = Object.keys(JOBS).filter((j) => j !== p.job && !(p.past ?? []).includes(j) && hypot(JOBS[j].x - p.x, JOBS[j].y - p.y) > 260); p.job = this.any(free.length ? free : Object.keys(JOBS)); (p.past ??= []).push(p.job); p.work = 0; }

  play() {
    for (const m of this.folk) this.stroll(m);
    for (const p of this.players) {
      if (p.bot || p.away) p.input = this.think(p);
      step(p, p.input); this.busy(p); if (p.alive) this.watch(p); else if (p.hit & (A | B)) this.meow(p); if (this.ended) return;
      p.cool = max(0, p.cool - TICK); p.shown = max(0, (p.shown ?? 0) - TICK);
    }
    for (const m of this.men) { if (m.cry > 0) m.cry -= TICK; if (hypot(m.vx, m.vy) > 20) m.a = Math.atan2(m.vy, m.vx); }
    if (this.t > TIME) return this.close();
  }

  // Mahalleli: bir yere yürür, orada oyalanır. Kuyruğa takıldıysa birinin peşinden gider
  stroll(m) {
    if (m.tail && this.t < m.tail.until) { step(m, openKeys(m.legs.toward(m, m.tail.p.x + m.tail.dx, m.tail.p.y + m.tail.dy, this.t, 30))); m.busy = 0; return; }
    if (m.wait > 0) { m.wait -= TICK; step(m, openKeys(0)); if (m.wait <= 0) { m.busy = 0; const [x, y, job] = this.any(SPOTS); m.to = [x + (this.rng() - 0.5) * 50, y + (this.rng() - 0.3) * 34, job]; m.tired = this.t + 16; } return; }
    const k = m.to ? m.legs.toward(m, m.to[0], m.to[1], this.t) : 0; step(m, openKeys(k));
    if (!k || this.t > m.tired) { m.wait = 0.8 + this.rng() * 3.6; m.busy = m.to?.[2] && this.rng() < 0.7 ? 1 : 0; }
  }

  // İş: yerindeyken tuşa bas, bitene kadar kıpırdama
  busy(p) {
    if (!p.alive) return;
    const job = JOBS[p.job], near = hypot(job.x - p.x, job.y - p.y) < REACH, moving = p.input.x || p.input.y;
    if (p.work > 0) {
      if (moving || !near || p.fx.don > 0) { p.work = 0; p.busy = 0; return; }
      p.work += TICK; if (p.work < WORK) return;
      p.work = 0; p.busy = 0; p.done++; p.score += PAY.job; this.count(p, 'k_is'); this.say('is', { job: p.job, x: job.x, y: job.y }); this.say('bitti', { id: p.id }); this.gossip(job);
      if (p.done >= NEED) { p.score += PAY.all; return this.close(p.id); }
      this.assign(p); this.fire('bitiren', p, 0.5);
    } else if (near && (p.hit & A)) { p.work = TICK; p.busy = 1; this.fire('baslayan', p); }
  }
  // Yasaların baktığı hâller
  watch(p) {
    const v = hypot(p.vx, p.vy), others = this.men.filter((m) => m !== p && hypot(m.x - p.x, m.y - p.y) < 130), now = { orta: hypot(p.x - 800, p.y - 470) < 150, kalaba: others.filter((m) => hypot(m.x - p.x, m.y - p.y) < 85).length >= 4, yalniz: !others.length, belli: p.shown > 0, yakin: others.some((m) => !m.npc && m.alive && hypot(m.x - p.x, m.y - p.y) < 60), kosan: v > SPEED * 1.25 };
    for (const k in now) { if (now[k] && !p.was[k]) this.fire(k, p, 4); p.was[k] = now[k]; }
    if (others.some((m) => hypot(m.x - p.x, m.y - p.y) < 17)) this.fire('carpan', p, 5);
    p.still = v < 8 ? p.still + TICK : 0; if (p.still > 4) { p.still = 0; this.fire('duran', p); }
    if (this.tick % 480 === 0) { const top = max(...this.players.map((q) => q.done)); if (p.done === top && top) this.fire('onde', p); }
  }
  meow(p) { if ((p.rest.miyav ?? -9) > this.t) return; p.rest.miyav = this.t + 1; p.cry = 0.9; this.say('miyav', { k: p.k, ...this.at(p) }); }

  // Birini göstermek
  act(id, m) { if (!this.ended && m.k === 'goster' && Number.isInteger(m.n)) this.point(this.byId.get(id), this.men.find((q) => q.k === m.n)); }
  point(p, m) {
    if (!p?.alive || !m || m === p || p.cool > 0 || this.t < 0 || (!m.npc && !m.alive) || hypot(m.x - p.x, m.y - p.y) > EYE) return;
    if (m.npc) { p.cool = COOL; this.expose(p, SHOWN); this.count(p, 'k_yanlis'); this.say('yanlis', { id: p.id, k: m.k, ...this.at(m) }); this.fire('yanlis', p, 0.5); return; }
    p.cool = 3; p.score += PAY.catch; this.count(p, 'k_yakala'); this.count(m, 'k_yakalandi'); this.out(m, p);
  }
  out(m, by) {
    m.alive = false; m.kedi = 1; m.work = m.busy = 0; m.shown = 0; m.fx = {}; this.caught.push(m); this.say('yakala', { id: m.id, by: by.id, ...this.at(m) });
    const left = this.players.filter((q) => q.alive); if (left.length < 2) this.close(m.id);
  }
  expose(p, s) { p.shown = max(p.shown ?? 0, s); }
  close(id) { this.last(1.6, id, () => this.score()); }
  // Kimliği açılan: önce turu bitiren, biraz sonra herkes; süre dolduysa hepsi birden
  open(m) { const { coda } = this; return m.kedi || m.shown > 0 || this.over || (coda && !m.npc && (coda.id === null || coda.id === m.id || this.t > coda.at + 0.7)); }
  // Son an: herkes yerinde kalır, çevredeki mahalleli durup bakar; süre dolduysa en yakınında açılana
  after() {
    const one = this.byId.get(this.coda.id), far = (m, q) => hypot(q.x - m.x, q.y - m.y);
    for (const m of this.men) { const at = one ?? this.players.reduce((a, q) => (far(m, q) < far(m, a) ? q : a)), d = far(m, at), look = m.npc && d < (one ? 420 : 200) && this.t > this.coda.at + d / 900; if (m.cry > 0) m.cry -= TICK; if (m.npc && !look) this.stroll(m); else { m.busy = 0; step(m, openKeys(0)); } if (look) m.a = Math.atan2(at.y - m.y, at.x - m.x); else if (hypot(m.vx, m.vy) > 20) m.a = Math.atan2(m.vy, m.vx); }
  }
  score() { for (const p of this.players) if (p.alive) p.score += PAY.alive; this.finish((p) => p.score * 10 + (p.alive ? 5 : 0) + p.done, this.caught[0]?.id ?? null, (p) => ({ done: p.done, caught: p.tally.k_yakala ?? 0, out: !p.alive })); }

  do_bagir(p) { p.cry = 1.6; this.say('bagir', { k: p.k, ...this.at(p) }); }
  do_sapka(p, k) { p.fx.sapka = 8 * k; }
  do_renk(p, k) { this.expose(p, 2 * k); }
  do_kuyruk(p, k) { const near = this.folk.filter((m) => !(m.tail?.until > this.t)).sort((a, b) => hypot(a.x - p.x, a.y - p.y) - hypot(b.x - p.x, b.y - p.y)).slice(0, 3); near.forEach((m, i) => { m.tail = { p, until: this.t + 6 * k, dx: cos(i * 2.1) * 42, dy: sin(i * 2.1) * 42 }; m.wait = 0; m.to = null; }); }
  do_takas(p) { const m = this.men.filter((q) => q !== p && (q.npc || q.alive)).sort((a, b) => hypot(a.x - p.x, a.y - p.y) - hypot(b.x - p.x, b.y - p.y))[0]; if (!m) return; [p.x, m.x] = [m.x, p.x]; [p.y, m.y] = [m.y, p.y]; m.wait = 0.5; p.work = 0; this.say('takas', { ...this.at(p), x2: Math.round(m.x), y2: Math.round(m.y) }); }
  do_unut(p) { if (!p.job) return; this.assign(p); }

  // --- bot: mahalleli gibi yürür, gördüğünden kuşkulanır ---

  gossip(job) { // iş bitince yakındakiler kuşkulu olur
    const near = this.men.filter((m) => (m.npc || m.alive) && hypot(m.x - job.x, m.y - job.y) < 95);
    for (const p of this.players) if (p.alive && (p.bot || p.away) && hypot(p.x - job.x, p.y - job.y) < 520 && this.rng() < 0.55) for (const m of near) if (m !== p) p.mind.doubt.set(m.k, (p.mind.doubt.get(m.k) ?? 0) + 0.85 / near.length);
  }
  think(p) {
    const { mind } = p;
    if (!p.alive) { if (!mind.stroll || hypot(mind.stroll[0] - p.x, mind.stroll[1] - p.y) < 30) mind.stroll = this.any(SPOTS); return openKeys(p.legs.toward(p, mind.stroll[0], mind.stroll[1], this.t)); }
    if (this.tick % 20 === p.i % 20 && !p.cool && this.t > 8) for (const m of this.men) {
      if (m === p || (!m.npc && !m.alive)) continue;
      const far = hypot(m.x - p.x, m.y - p.y), odd = (m.shown > 0 ? 1.2 : 0) + (hypot(m.vx, m.vy) > SPEED * 1.3 ? 0.16 : 0) + (m.fx.sapka > 0 || m.cry > 0.4 ? 0.12 : 0); if (odd) mind.doubt.set(m.k, (mind.doubt.get(m.k) ?? 0) + odd);
      if ((mind.doubt.get(m.k) ?? 0) > 0.95 && far < EYE - 20 && this.rng() < 0.12) { mind.doubt.set(m.k, 0); this.point(p, m); if (!p.alive) return openKeys(0); break; }
    }
    if (this.tick % 60 === p.i * 7 && !p.cool && this.t > 14 && this.rng() < 0.03) { const near = this.men.filter((m) => m !== p && (m.npc || m.alive) && hypot(m.x - p.x, m.y - p.y) < EYE - 40); if (near.length) { this.point(p, this.any(near)); if (!p.alive) return openKeys(0); } } // arada içine doğar, çoğu zaman yanılır
    if (p.work > 0) return openKeys(0);
    if (mind.wait > 0) { mind.wait -= TICK; return openKeys(0); }
    if (mind.stroll) { const k = p.legs.toward(p, mind.stroll[0], mind.stroll[1], this.t); if (!k) { mind.stroll = null; mind.wait = 0.5 + this.rng() * 2.5; } return openKeys(k); }
    const job = JOBS[p.job], k = p.legs.toward(p, job.x, job.y, this.t, 30);
    if (k) return openKeys(k);
    if (!mind.ready) { mind.ready = true; mind.wait = 0.3 + this.rng() * 1.6; return openKeys(0); }
    mind.ready = false; p.hit = A; mind.stroll = this.rng() < 0.55 ? this.any(SPOTS) : null; return openKeys(0);
  }

  // --- kare ---

  pack(id) {
    const me = this.byId.get(id), men = this.men.map((m) => ({ k: m.k, x: m.x, y: m.y, a: m.a, c: this.open(m) ? (m.npc ? 0 : m.i + 1) : 0, f: (m.fx.sapka > 0 || (this.coda && !m.npc && this.open(m)) ? F.hat : 0) | (m.busy ? F.busy : 0) | (hypot(m.vx, m.vy) > SPEED * 1.25 ? F.run : 0) | (m.kedi ? F.cat : 0) | (m.cry > 0 ? F.cry : 0) | (m.fx.don > 0 ? F.don : 0) | (m.fx.dev > 0 ? F.dev : 0) }));
    return { me: me ? [{ ...me, ...me.fx, job: Object.keys(JOBS).indexOf(me.job) }] : [], men, pano: this.players.map((p) => ({ i: p.i, done: p.done, out: p.alive ? 0 : 1, got: p.tally.k_yakala ?? 0, score: p.score })) };
  }
  hears(id, e) { return e.type !== 'bitti' || e.id === id; } // işini kimin bitirdiğini yalnızca kendisi duyar
  // Yasanın kimi yakaladığı ele verilmez: yasa olayı yalnızca hangi yasanın işlediğini söyler
  news() { return super.news().flatMap((e) => (e.type === 'law' ? [{ ...e, x: undefined, y: undefined }] : [e])); }
}

export const kalabalik = {
  Game: Kalabalik, least: LEAST, rounds: ROUNDS, bare: BARE,
  shape: { me: 'x~10 y~10 vx*10 vy*10 k work*100 cool*100 shown*100 job done kedi ters*100 hizli*100 yavas*100 don*100 kay*100 dev*100', men: 'k x~10 y~10 a*1000 c f', pano: 'i done out got score' },
  step,
};
