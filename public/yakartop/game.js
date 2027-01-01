// YAKARTOP: iki takım, üç top. Vurulan karşı takımın arkasındaki kenara geçer, oradan birini vurursa sahaya döner.
import { A, B, C, TICK, Table, clamp, glide, openKeys, packKeys } from '../parti/table.js';
import { Legs } from '../parti/legs.js';
import { BALL, BARE, BONK, CATCH, CHARGE, DRAG, FIELD, FLY, HOLD, LATE, LEAST, LIVE, LONG, MID, PAY, R, ROLL, ROUNDS, SAFE, SIDE, SPEED, THROW, zone } from './rules.js';
const { abs, atan2, cos, exp, hypot, max, min, round, sin, PI } = Math;

export const size = (fx) => R * (fx.dev > 0 ? 1.55 : fx.cuce > 0 ? 0.62 : 1);
// Uçanın yerden yüksekliği; uc: inmesine kalan süre
export const lift = (uc) => { const len = FLY.time - FLY.kick; return uc > 0 && uc < len ? FLY.up * sin((PI * uc) / len) : 0; };
// Vurulan önce topun geldiği yöne itilir, sonra sabit hızla kenarına uçar; tuş dinlemez
function soar(b, r, dt) {
  const z = zone(b.team, 1), left = max(b.uc, dt); b.uc = b.uc - dt < 0.002 ? 0 : b.uc - dt; if (left <= FLY.time - FLY.kick) b.vx = (z.x + z.w / 2 - b.x) / left;
  b.x = clamp(b.x + b.vx * dt, r, FIELD.w - r); b.y = clamp(b.y + b.vy * dt, r, FIELD.h - r); b.vy *= exp(-5 * dt); if (!b.uc) b.vx = b.vy = 0;
}
export function step(b, input, dt = TICK) { const r = size(b.fx), z = zone(b.team, b.out); if (b.uc > 0) return soar(b, r, dt); glide(b, input, dt, { speed: SPEED * (b.dolu > 0 ? 0.72 : 1), field: FIELD, r, grip: 13 }); const x = clamp(b.x, z.x + r, z.x + z.w - r); if (x !== b.x) { b.x = x; b.vx = 0; } }

export class Yakartop extends Table {
  constructor(options) {
    super(options); this.balls = []; this.fallen = []; this.hits = [0, 0]; this.late = LATE[0];
    for (const team of [0, 1]) { const list = this.players.filter((p) => p.team === team); list.forEach((p, i) => { const z = zone(team, 0); Object.assign(p, { x: z.x + z.w * (team ? 0.7 : 0.3), y: ((i + 0.5) * FIELD.h) / list.length, vx: 0, vy: 0, a: team ? PI : 0, out: 0, lives: list.length < 3 ? 3 : 2, ball: null, dolu: 0, tut: 0, cool: 0, safe: 0, uc: 0, still: 0, held: 0, edge: 0, near: new Map(), legs: new Legs(this.rng, SPEED), mind: { skill: 0.35 + this.rng() * 0.45, wait: 0, y: 0, next: 0 } }); }); }
    for (let i = 0; i < 3; i++) this.balls.push(this.fresh(MID, FIELD.h * (0.22 + i * 0.28)));
  }
  fresh(x, y) { return { x, y, vx: 0, vy: 0, live: 0, by: null, own: null, far: 0, bend: 0, n: (this.born = (this.born ?? 0) + 1) }; }
  court(team) { return this.players.filter((p) => p.team === team && !p.out); }

  play() {
    for (const p of this.players) {
      if (p.bot || p.away) p.input = this.think(p);
      const { act } = p.input; if (act & C || !p.touchy) p.a = p.input.a; this.move(p);
      p.tut = max(0, p.tut - TICK); p.cool = max(0, p.cool - TICK); p.safe = max(0, p.safe - TICK);
      if (p.ball) {
        this.carry(p); p.held += TICK; if (p.held > 3) this.fire('bekleten', p, 9);
        if (p.fx.don > 0) p.dolu = 0; else if (act & (A | C)) p.dolu = min(CHARGE, max(p.dolu, 0.01) + TICK); else if (p.dolu > 0) this.launch(p);
        if (p.ball && p.held > HOLD) this.drop(p);
      } else if (p.hit & B && !p.cool && !p.out && !(p.fx.don > 0)) { p.tut = CATCH.time; p.cool = CATCH.cool; this.say('tut', { id: p.id }); }
      p.still = hypot(p.vx, p.vy) < 14 ? p.still + TICK : 0; if (p.still > 3) { p.still = 0; this.fire('duran', p); }
      if (!p.out && abs(p.x - MID) < size(p.fx) + 3) { if (!p.line) this.fire('cizgide', p, 1.5); p.line = true; } else p.line = false;
      p.edge = p.out ? p.edge + TICK : 0; if (p.edge > 7) { p.edge = 0; this.fire('kenarda', p); }
    }
    this.apart();
    for (const b of this.balls) { if (!b.own) this.fly(b); if (this.ended) return; }
    if (this.tick % 360 === 0) for (const t of [0, 1]) { const c = this.court(t); if (c.length === 1) this.fire('sonkalan', c[0]); }
    if (this.t > this.late && this.balls.length < LATE[2]) { this.late += LATE[1]; this.balls.push(this.fresh(MID, FIELD.h * (0.15 + this.rng() * 0.7))); this.say('yeni', { x: MID, y: round(this.balls.at(-1).y) }); }
    if (this.t > LONG) { const [a, b] = [0, 1].map((t) => this.court(t).length * 100 + this.hits[t]); this.close(a === b ? Number(this.rng() < 0.5) : Number(b > a)); }
  }
  apart() { this.players.forEach((p, i) => { for (const q of this.players.slice(i + 1)) { if (p.team !== q.team || p.out !== q.out || p.uc || q.uc) continue; const r = size(p.fx) + size(q.fx), dx = q.x - p.x, dy = q.y - p.y, d = hypot(dx, dy) || 1; if (d < r) { const k = (r - d) / 2 / d; p.x -= dx * k; p.y -= dy * k; q.x += dx * k; q.y += dy * k; } } }); }
  move(p) { const was = p.uc; step(p, p.input); if (was && !p.uc) { this.say('indi', { id: p.id, ...this.at(p) }); if (p.owed) { p.owed = 0; this.do_topver(p); } } }
  carry({ ball, x, y, a, fx }) { const r = size(fx) + 6; ball.x = x + cos(a) * r; ball.y = y + sin(a) * r; }
  launch(p) {
    const b = p.ball, k = p.dolu / CHARGE, hard = p.fx.mermi > 0, v = (THROW[0] + THROW[1] * k) * (hard ? 1.55 : 1); p.ball = null; p.dolu = 0; p.held = 0;
    Object.assign(b, { own: null, live: p.team + 1, by: p, vx: cos(p.a) * v, vy: sin(p.a) * v, far: 0, bend: p.fx.kavis > 0 ? (this.rng() < 0.5 ? -1 : 1) * 1.1 : 0 }); p.fx.mermi = p.fx.kavis = 0; for (const q of this.players) q.near.delete(b.n);
    this.count(p, 'y_atti'); this.say('at', { id: p.id, k: round(k * 9), hard: hard ? 1 : 0, ...this.at(b) }); this.fire('atan', p, 1.2);
  }
  drop(p, toss = 0) { const b = p.ball; if (!b) return; Object.assign(b, { own: null, live: 0, by: null, bend: 0, vx: cos(p.a) * toss, vy: sin(p.a) * toss }); b.block = p; b.until = this.t + 1; p.ball = null; p.dolu = p.held = 0; this.say('dustu', this.at(b)); }
  roll(b) {
    const v = hypot(b.vx, b.vy), k = exp(-(b.live ? DRAG : ROLL) * TICK); if (b.bend && b.live) { const a = atan2(b.vy, b.vx) + b.bend * TICK; b.vx = cos(a) * v; b.vy = sin(a) * v; } b.vx *= k; b.vy *= k; b.x += b.vx * TICK; b.y += b.vy * TICK; b.far += v * TICK;
    let wall = false; if (b.x < BALL || b.x > FIELD.w - BALL) { b.x = clamp(b.x, BALL, FIELD.w - BALL); b.vx *= -0.55; wall = true; } if (b.y < BALL || b.y > FIELD.h - BALL) { b.y = clamp(b.y, BALL, FIELD.h - BALL); b.vy *= -0.6; wall = true; } if (wall) { if (v > 160) this.say('duvar', { ...this.at(b), v: round(min(9, v / 120)) }); b.live = 0; } if (v < LIVE) b.live = 0;
  }
  fly(b) {
    this.roll(b);
    if (!b.live) { // boş kenardaki top sahaya geri yuvarlanır
      const team = b.x < SIDE ? 1 : b.x > FIELD.w - SIDE ? 0 : null; if (team !== null && !this.players.some((p) => p.team === team && p.out)) b.vx += (team ? 1 : -1) * 260 * TICK;
      for (const p of this.players) if (!p.ball && !p.uc && !(b.block === p && this.t < b.until) && !(p.fx.don > 0) && hypot(p.x - b.x, p.y - b.y) < size(p.fx) + BALL + 5) { this.take(p, b); this.say('al', { id: p.id }); this.fire('toplayan', p, 1.5); return; }
      return;
    }
    for (const p of this.players) {
      if (p.team + 1 === b.live || p.out || p.safe) continue; const d = hypot(p.x - b.x, p.y - b.y), r = size(p.fx);
      if (d < r + BALL + (p.tut > 0 ? 16 : -1)) { if (p.tut > 0 && !p.ball) this.catch(p, b); else this.strike(p, b); return; }
      const last = p.near.get(b.n) ?? 1e9; if (d < r + BALL + 30) p.near.set(b.n, min(last, d)); else if (last < 1e9) { p.near.delete(b.n); this.count(p, 'y_siyirdi'); this.say('siyir', { id: p.id, ...this.at(p) }); this.fire('siyiran', p, 1); }
    }
  }
  take(p, b) { p.ball = b; p.held = 0; p.dolu = 0; Object.assign(b, { own: p, live: 0, by: null, vx: 0, vy: 0, bend: 0 }); }
  strike(p, b) {
    const by = b.by, a = atan2(b.vy, b.vx); b.live = 0; b.vx *= -0.3; b.vy = b.vy * -0.3 + (this.rng() - 0.5) * 200; this.hits[by.team]++; by.score += PAY.hit; this.count(by, 'y_vurdu'); this.count(p, 'y_vuruldu'); if (b.far > 850) this.count(by, 'y_uzak'); this.say('vur', { id: by.id, to: p.id, ...this.at(p) });
    this.fire('vuran', by, 0.5); this.fire('vurulan', p, 0.5); this.hurt(p, a, b); if (by.out && !this.ended) this.back(by);
  }
  catch(p, b) {
    const by = b.by; this.take(p, b); p.tut = 0; p.cool = 0; p.score += PAY.catch; this.count(p, 'y_tuttu'); this.say('tuttu', { id: p.id, from: by.id, ...this.at(p) }); this.fire('tutan', p, 0.5);
    if (!by.out) this.hurt(by); if (this.ended) return; const mate = this.fallen.find((q) => q.team === p.team); if (mate) this.back(mate);
  }
  // a: topun gidişi, b: vuran top; top havada tutulduysa ikisi de yok
  hurt(p, a, b) { if (this.ended) return; (this.first ??= [null, null])[p.team] ??= p.id; if (--p.lives > 0) { this.drop(p); p.safe = SAFE; this.say('can', { id: p.id, ...this.at(p) }); } else this.send(p, a, b); }
  // Kenara uçar. Takımı bitince tur biter
  send(p, a = p.team ? 0 : PI, b = null) {
    if (p.out) return; this.drop(p); p.out = 1; this.fallen.push(p); Object.assign(p, { uc: FLY.time, vx: cos(a) * FLY.push, vy: sin(a) * FLY.push, tut: 0, edge: 0, near: new Map() }); this.say('cikti', { id: p.id, a: round(a * 100), ...this.at(p) });
    if (!this.court(p.team).length) this.close(1 - p.team, p, b);
  }
  back(p) { this.fallen = this.fallen.filter((q) => q !== p); p.out = p.uc = p.owed = 0; p.lives = 1; const z = zone(p.team, 0); Object.assign(p, { x: z.x + (p.team ? z.w - 60 : 60), vx: 0, vy: 0, safe: SAFE }); this.count(p, 'y_dondu'); this.say('dondu', { id: p.id, ...this.at(p) }); this.fire('donen', p, 0.5); }
  close(side, last = null, b = null) {
    if (this.ended) return; for (const q of this.balls) q.live = 0; for (const p of this.players) p.dolu = p.tut = p.safe = 0; this.bonk = last && b && { b, p: last, x: b.x, y: b.y };
    this.last(1.8, last?.id, () => this.score(side));
  }
  score(side) {
    for (const p of this.players) if (p.team === side) p.score += PAY.win;
    this.finish((p) => p.score + (p.team === side ? 1000 : 0), this.first?.[1 - side] ?? null, (p) => ({ team: p.team, vurdu: p.tally.y_vurdu ?? 0, tuttu: p.tally.y_tuttu ?? 0, son: p.out ? 1 : 0 })); Object.assign(this.over, { side, left: [this.court(0).length, this.court(1).length] });
  }
  // Son an: uçan kenara iner, onu vuran top da yükselip kafasına
  after() {
    const { bonk: q } = this; for (const p of this.players) { this.move(p); if (p.ball) this.carry(p); } this.apart(); for (const b of this.balls) if (!b.own && b !== q?.b) this.roll(b); if (!q) return;
    const { b, p } = q, top = size(p.fx) + BALL, s = (this.t - this.coda.at) / BONK, z = zone(p.team, 1);
    if (s < 1) { b.x = q.x + (z.x + z.w / 2 - q.x) * s; b.y = q.y + (p.y - q.y) * s; b.h = 1200 * s * (1 - s) + top * s; return; }
    if (!q.hit) { q.hit = true; this.say('bonk', { id: p.id, ...this.at(p) }); } const u = min(1, (s - 1) * 2.6); b.h = top * (1 - u * u) + 130 * u * (1 - u); b.x += (p.team ? 1 : -1) * 170 * (1 - u * 0.6) * TICK;
  }

  do_birak(p) { if (p.ball) this.drop(p, 420); }
  do_mermi(p) { p.fx.mermi = 60; }
  do_kavis(p) { p.fx.kavis = 60; }
  do_topver(p) {
    if (p.uc) { p.owed = 1; return; } // havadayken alamaz, inince gelir
    if (p.ball || this.ended) return; const b = this.balls.filter((q) => !q.own && !q.live).sort((q, w) => hypot(q.x - p.x, q.y - p.y) - hypot(w.x - p.x, w.y - p.y))[0]; if (b) { this.take(p, b); this.say('al', { id: p.id }); }
  }

  // --- bot: top arar, bekleyip atar, gelen topun yolundan çekilir ---

  think(p) {
    const { mind } = p, foes = this.players.filter((q) => q.team !== p.team && !q.out && !q.safe), key = (x, y, act = 0, a = p.a) => openKeys(packKeys({ x, y, a, act })), walk = (x, y, act, a, near) => { const w = openKeys(p.legs.toward(p, x, y, this.t, near)); return key(w.x, w.y, act, a); };
    if (!p.out) for (const b of this.balls) if (b.live && b.live !== p.team + 1) { // gelen top
      const v = hypot(b.vx, b.vy), dx = p.x - b.x, dy = p.y - b.y, on = (dx * b.vx + dy * b.vy) / v, off = (dx * -b.vy + dy * b.vx) / v; if (on < 0 || on > 520 || abs(off) > 62) continue;
      if (b.n + b.by.i * 10 + round(this.hits[0] + this.hits[1]) * 100 !== mind.saw) { mind.saw = b.n + b.by.i * 10 + round(this.hits[0] + this.hits[1]) * 100; const q = this.rng(); mind.plan = q < mind.skill * 0.42 ? 'tut' : q < 0.25 + mind.skill * 0.75 ? 'kac' : ''; }
      if (mind.plan === 'tut' && !p.ball) { if (on / v < 0.2 && !p.cool) p.hit |= B; return key(0, 0, 0, atan2(-dy, -dx)); } if (mind.plan === 'kac') { const s = off >= 0 ? 1 : -1; let y = (b.vx / v) * s; if ((p.y < 60 && y < 0) || (p.y > FIELD.h - 60 && y > 0)) y = -y; return key((-b.vy / v) * s, y, 0, atan2(-dy, -dx)); }
    }
    if (p.ball) {
      if (!mind.shot) mind.shot = { at: this.t + 0.4 + this.rng() * 1.5, foe: foes[Math.floor(this.rng() * foes.length)], full: 0.25 + this.rng() * 0.5, miss: (this.rng() - 0.5) * (0.42 - mind.skill * 0.34) }; const { shot } = mind; if (!shot.foe || shot.foe.out) shot.foe = foes.sort((a, b) => hypot(a.x - p.x, a.y - p.y) - hypot(b.x - p.x, b.y - p.y))[0]; const f = shot.foe; if (!f) return key(0, 0);
      const d = hypot(f.x - p.x, f.y - p.y), lead = (d / 1000) * mind.skill, a = atan2(f.y + f.vy * lead - p.y, f.x + f.vx * lead - p.x) + shot.miss, go = this.t - shot.at; if (go > 0) { if (go > shot.full) { mind.shot = null; return key(0, 0, 0, a); } return key(0, cos(this.t * 2 + p.i) * 0.6, A, a); }
      return p.out ? walk(p.x, f.y, 0, a, 50) : walk(MID + (p.team ? 1 : -1) * (70 + p.i * 12), clamp(f.y + sin(p.i * 2 + this.t) * 120, 50, FIELD.h - 50), 0, a, 40);
    }
    mind.shot = null; const z = zone(p.team, p.out), free = this.balls.filter((b) => !b.own && !b.live && b.x > z.x - 20 && b.x < z.x + z.w + 20 && !this.players.some((q) => q !== p && q.team === p.team && q.out === p.out && !q.ball && hypot(q.x - b.x, q.y - b.y) < hypot(p.x - b.x, p.y - b.y))).sort((a, b) => hypot(a.x - p.x, a.y - p.y) - hypot(b.x - p.x, b.y - p.y))[0];
    if (free) return walk(clamp(free.x, z.x + 20, z.x + z.w - 20), free.y, 0, atan2(free.y - p.y, free.x - p.x), 6);
    if (this.t > mind.next) { mind.next = this.t + 0.8 + this.rng() * (this.rng() < 0.12 ? 4 : 1.6); mind.x = z.x + z.w * (p.out ? 0.5 : p.team ? 0.35 + this.rng() * 0.5 : 0.15 + this.rng() * 0.5); mind.y = 60 + this.rng() * (FIELD.h - 120); } return walk(mind.x, mind.y, 0, p.team ? PI : 0, 26);
  }

  pack(id) {
    const me = this.byId.get(id), F = (p) => (p.out ? 1 : 0) | (p.ball ? 2 : 0) | (p.tut > 0 ? 4 : 0) | (p.safe > 0 ? 8 : 0) | (p.fx.don > 0 ? 16 : 0) | (p.fx.ters > 0 ? 32 : 0) | (p.fx.hizli > 0 ? 64 : 0) | (p.fx.yavas > 0 ? 128 : 0) | (p.fx.dev > 0 ? 256 : 0) | (p.fx.cuce > 0 ? 512 : 0) | (p.fx.mermi > 0 ? 1024 : 0) | (p.fx.kavis > 0 ? 2048 : 0);
    return { me: me ? [{ ...me, ...me.fx, ball: me.ball ? 1 : 0, held: min(6.5, me.held) }] : [], men: this.players.map((p) => ({ i: p.i, x: p.x, y: p.y, a: p.a, k: p.dolu / CHARGE, can: p.out ? 0 : p.lives, f: F(p), h: lift(p.uc) })), top: this.balls.map((b) => ({ n: b.n, x: b.x, y: b.y, h: b.h ?? 0, own: b.own ? b.own.i + 1 : 0, live: b.live, v: min(1.5, hypot(b.vx, b.vy) / 1000) })), pano: this.players.map((p) => ({ i: p.i, out: p.out, score: p.score, can: p.out ? 0 : p.lives })) };
  }
}

export const yakartop = {
  Game: Yakartop, least: LEAST, rounds: ROUNDS, bare: BARE, step,
  shape: { me: 'x~8 y~8 vx*8 vy*8 team out uc~1000 ball dolu*100 held*100 cool*100 safe*100 don*100 ters*100 hizli*100 yavas*100 kay*100 dev*100 cuce*100', men: 'i x~8 y~8 a*1000 k*100 can f h~4', top: 'n x~8 y~8 h~4 own live v*1000', pano: 'i out score can' },
};
