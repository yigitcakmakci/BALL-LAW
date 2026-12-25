// Bekleme Salonu'nun kuralları. Çizimden ve tarayıcıdan habersizdir: oyuna bağlanınca aynı dosya sunucuda çalışacak.
// Hareket, atılma ve çarpışma SUMO'nun kendisidir, bu yüzden his birebir aynıdır.
import { Arena, TICK } from '../../server/arena.js';
import { BIN, BINS, COOLER, DESKS, DROP, FLOOR, FRONT, MATS, PLANTS, RANGE, RING, RUGS, TEA, TICKET, TINS, heading, inside, near, settle } from './plan.js';

const { hypot, max, min, sin, cos, exp, abs } = Math;
const BODY = 27;
export const BALL_R = 33, ROUND = 20, SIP = 9; // poligonda bir hak ve bir bardak çay kaç saniye sürer
const REPLIES = ['Yarın gel', 'Fotokopisi eksik', 'Bu imza okunmuyor', 'Hayırlı olsun', 'Onaylandı', 'Bir de dilekçe yaz', 'Pulu yok bunun', 'Müdür izinde'];
const GOSSIP = ['Sistem yine mi gitti?', 'Çaylar kimden?', 'Ben sadece bir şey soracaktım', 'Sabahtan beri buradayım', 'Maç ne zaman?', 'Sıra kimde?', 'Numaram geçti mi?', 'Aslı gibidir', 'Bana mı dedin?', 'Minderde görüşürüz'];

const makeBody = (p) => new Arena({ players: [p] }).players[0];

export class Hall extends Arena {
  constructor({ players = [], rng = Math.random } = {}) {
    super({ players: [], rng });
    this.number = 46 + Math.floor(rng() * 40);
    this.call = null; // { desk, no, until, hops }: çağrılan gişe
    this.nextCall = 9;
    this.king = null; // minderin ağası
    this.wins = 0;
    this.goals = [0, 0];
    this.record = null; // { name, n }
    this.shots = [];
    this.puddles = [];
    this.papers = [0, 1, 2, 3].map((i) => ({ i, wire: i % 2, x: 0, down: 0 }));
    this.ball = { x: DROP.x, y: DROP.y, vx: 0, vy: 0, turn: 0, by: null, drop: 1 };
    this.launching = null; // { mode, t }
    for (const p of players) this.add(p);
  }

  add({ id, name, color, team = 0, bot = false }) {
    const b = Object.assign(makeBody({ id, bot }), {
      name, color, team, slip: null, tea: 0, points: 0, vote: null, on: null, held: 0, game: null, gone: 0, wet: 0, job: null,
      x: 760 + this.rng() * 480, y: 800 + this.rng() * 40, fx: 0, fy: -1,
    });
    this.players.push(b);
    this.byId.set(id, b);
    return b;
  }
  remove(id) {
    this.players = this.players.filter((p) => p.id !== id);
    this.byId.delete(id);
    if (this.king === id) this.king = null;
  }

  // Poligondayken boşluk tuşu atılmaz, damga fırlatır
  pressDash(id) {
    const p = this.byId.get(id);
    if (p && inside(RANGE.mat, p.x, p.y)) this.throwStamp(p); else super.pressDash(id);
  }

  say(id, text) { this.events.push(['say', id, text]); }

  launch(mode) {
    if (this.launching) return;
    this.launching = { mode, t: 0 };
    this.rest();
    for (const p of this.players) p.game = p.on = null;
    this.events.push(['launch', mode]);
  }

  // --- her adım ----------------------------------------------------------------------

  step() {
    this.t += TICK;
    this.tick++;
    const from = this.events.length;
    if (this.launching) this.suck();
    for (const b of this.alive()) { if (this.launching) b.ix = b.iy = 0; this.move(b); }
    this.collide();
    for (const e of this.events.slice(from)) if (e[0] === 'h') this.struck(e);
    this.rollBall();
    if (!this.launching) {
      for (const b of this.alive()) settle(b, BODY, (nx, ny, what) => this.bump(b, nx, ny, what));
      for (const b of this.alive()) this.stand(b);
      this.minder();
      this.queueUp();
    }
    this.updateRange();
    this.puddles = this.puddles.filter((q) => q.until > this.t);
  }

  bump(b, nx, ny, what) {
    const v = -(b.vx * nx + b.vy * ny);
    if (v <= 0) return;
    const back = v > 260 ? 1.35 : 1;
    b.vx += nx * v * back; b.vy += ny * v * back;
    if (what === TICKET && v > 30 && !b.slip) { b.slip = ++this.number; this.events.push(['slip', b.id, b.slip]); }
    if (v < 150) return;
    const plant = PLANTS.indexOf(what);
    this.events.push(['bump', Math.round(b.x - nx * BODY), Math.round(b.y - ny * BODY), Math.round(v), what === COOLER ? 'cooler' : what === TICKET ? 'ticket' : plant >= 0 ? `plant${plant}` : '']);
  }

  // Sert çarpılan çayını döker, ıslak yer kaydırır
  struck([, , , power, , id]) {
    const b = this.byId.get(id);
    if (!b?.tea || power < 330) return;
    b.tea = 0;
    this.puddles.push({ x: b.x, y: b.y, until: this.t + 9 });
    this.events.push(['spill', Math.round(b.x), Math.round(b.y), id]);
  }

  // Neyin üstünde duruyor? on: yer, held: kaç saniyedir
  place(b) {
    const { x, y } = b;
    if (near(TEA.pad, x, y)) return 'tea';
    const desk = DESKS.findIndex((d) => near(d.pad, x, y));
    if (desk >= 0) return `desk${desk}`;
    if (inside(RANGE.mat, x, y)) return 'range';
    const rug = RUGS.findIndex((r) => inside(r, x, y)), mat = MATS.findIndex((m) => inside(m, x, y)), tin = TINS.findIndex((t) => near(t, x, y, 6));
    return rug >= 0 ? `rug${rug}` : mat >= 0 ? `mat${mat}` : tin >= 0 ? `tin${tin}` : null;
  }

  stand(b) {
    if (b.wet > 0) b.wet -= TICK;
    for (const q of this.puddles) if (hypot(q.x - b.x, q.y - b.y) < 52) b.ice = max(b.ice, 0.25);
    if (b.tea > 0 && (b.tea -= TICK) <= 0) { b.tea = 0; b.boost = 4; this.events.push(['drank', b.id]); }
    const on = this.place(b);
    if (on !== b.on) { b.on = on; b.held = 0; }
    if (!on) return;
    const was = b.held, n = Number(on.at(-1)), id = b.id;
    b.held += TICK;
    const after = (s) => was < s && b.held >= s;
    if (on === 'tea' && after(0.35) && !b.tea) { b.tea = SIP; this.events.push(['tea', id]); }
    else if (on.startsWith('rug') && after(0.3) && b.team !== n) { b.team = n; this.events.push(['team', id, n]); }
    else if (on.startsWith('mat') && after(0.3) && b.vote !== MATS[n].mode) { b.vote = MATS[n].mode; this.events.push(['vote', id, b.vote]); }
    else if (on.startsWith('tin') && after(0.06) && !(b.bot && b.job?.kind !== 'paint')) // bot, üstünden geçerken boyanmaz
      this.dip(b, Number(on.slice(3)));
  }

  // Rengi başkası aldıysa verilmez; botunki alınır, bot da başka renge geçer
  dip(b, color) {
    if (b.color === color) return;
    const owner = this.players.find((p) => p.color === color);
    if (owner && !(owner.bot && !b.bot)) { this.events.push(['deny', b.id]); return; }
    if (owner) owner.color = b.color;
    b.color = color;
    b.wet = 3.5;
    this.events.push(['color', b.id, color]);
  }

  // --- minder ------------------------------------------------------------------------

  minder() {
    for (const b of this.players) {
      const d = hypot(b.x - RING.x, b.y - RING.y), was = b.inRing;
      b.inRing = was ? d < RING.r + 4 : d < RING.r - 12;
      if (b.inRing) { b.away = 0; continue; }
      b.away = (b.away ?? 0) + TICK;
      if (was) {
        const by = b.lastHit && this.t - b.lastHit.t < 1.6 ? this.byId.get(b.lastHit.by) : null;
        if (by?.inRing && by !== b) {
          if (this.king === by.id) this.wins++; else { this.king = by.id; this.wins = 1; }
          by.points++;
          this.events.push(['out', b.id, by.id, this.wins]);
          continue;
        }
      }
      if (this.king === b.id && b.away > 6) { this.king = null; this.wins = 0; }
    }
  }

  // --- gişeler -----------------------------------------------------------------------

  queueUp() {
    const c = this.call;
    if (!c) {
      if (this.t < this.nextCall || !this.players.some((p) => p.slip)) return;
      this.callTo(Math.floor(this.rng() * DESKS.length), 0);
      return;
    }
    const winner = this.players.find((p) => p.slip && p.on === `desk${c.desk}` && p.held > 0.55);
    if (winner) {
      if (c.hops < 2 && this.rng() < 0.3) { // devlet dairesi klasiği: başka gişeye yollar
        const desk = (c.desk + 1 + Math.floor(this.rng() * 2)) % DESKS.length;
        this.events.push(['reply', c.desk, `Gişe ${desk + 1}'e gidin`]);
        this.callTo(desk, c.hops + 1);
        return;
      }
      winner.points += 2;
      this.events.push(['served', winner.id, c.desk, REPLIES[Math.floor(this.rng() * REPLIES.length)]]);
      winner.slip = null;
      this.rest();
    } else if (this.t > c.until) {
      this.events.push(['reply', c.desk, 'Sıranız geçti']);
      this.rest();
    }
  }
  callTo(desk, hops) {
    this.call = { desk, hops, until: this.t + 11, no: this.players.find((p) => p.slip)?.slip };
    this.events.push(['call', desk, this.call.no]);
  }
  rest() { this.call = null; this.nextCall = this.t + 9 + this.rng() * 9; }

  // --- damga poligonu ----------------------------------------------------------------

  throwStamp(p) {
    if ((p.reload ?? 0) > this.t) return;
    p.reload = this.t + 0.32;
    p.fx = 0; p.fy = -1;
    if (!p.game) p.game = { until: this.t + ROUND, n: 0 };
    this.shots.push({ x: p.x, y: p.y - 24, by: p.id });
    this.events.push(['throw', p.id]);
  }

  updateRange() {
    for (const q of this.papers) {
      const wide = RANGE.w / 2 - 42, mid = RANGE.x + RANGE.w / 2;
      q.x = mid + sin(this.t * (q.wire ? 0.9 : 1.25) * (q.i > 1 ? 1 : -1) + q.i * 1.9) * wide;
      q.y = RANGE.wires[q.wire] + 6;
      if (q.down > 0) q.down -= TICK;
    }
    this.shots = this.shots.filter((s) => {
      s.y -= 980 * TICK;
      const hit = this.papers.find((q) => !(q.down > 0) && abs(q.x - s.x) < 27 && abs(q.y + 18 - s.y) < 16), p = this.byId.get(s.by);
      if (hit) {
        hit.down = 1.1;
        if (p?.game) p.game.n++;
        this.events.push(['stamp', Math.round(hit.x), Math.round(hit.y + 18), hit.i, s.by]);
        return false;
      }
      return s.y > 26;
    });
    for (const p of this.players) {
      if (!p.game || this.t < p.game.until) continue;
      const { n } = p.game, best = n > (this.record?.n ?? 0);
      if (best) this.record = { name: p.name, n };
      this.events.push(['score', p.id, n, best]);
      p.game = null;
    }
  }

  // --- evrak topu --------------------------------------------------------------------

  rollBall() {
    const q = this.ball;
    if (q.drop > 0) { q.drop -= TICK * 1.8; return; }
    const k = exp(-0.85 * TICK);
    q.vx *= k; q.vy *= k;
    q.x += q.vx * TICK; q.y += q.vy * TICK;
    q.turn += (q.vx * TICK) / BALL_R;
    for (const b of this.alive()) {
      const dx = q.x - b.x, dy = q.y - b.y, d = hypot(dx, dy) || 0.01, gap = BODY + BALL_R - d;
      if (gap <= 0) continue;
      const nx = dx / d, ny = dy / d, v = (b.vx - q.vx) * nx + (b.vy - q.vy) * ny;
      q.x += nx * gap; q.y += ny * gap;
      if (v <= 0) continue;
      const kick = v * (b.dashT > 0 ? 1.75 : 1.25);
      q.vx += nx * kick; q.vy += ny * kick;
      b.vx -= nx * v * 0.25; b.vy -= ny * v * 0.25;
      q.by = b.id;
      if (v > 120) this.events.push(['kick', Math.round(q.x), Math.round(q.y), Math.round(kick)]);
    }
    const v = hypot(q.vx, q.vy);
    if (v > 1250) { q.vx *= 1250 / v; q.vy *= 1250 / v; }
    settle(q, BALL_R, (nx, ny) => { const w = -(q.vx * nx + q.vy * ny); if (w > 0) { q.vx += nx * w * 1.65; q.vy += ny * w * 1.65; } });
    if (q.y < FRONT + BALL_R) { q.y = FRONT + BALL_R; q.vy = abs(q.vy) * 0.65; } // tezgâhların arasındaki girintiye kaçmaz
    // Kenarda unutulan top yenilenir
    const lost = v < 40 && (q.x < FLOOR.x0 + 90 || q.x > FLOOR.x1 - 90 || q.y < FRONT + 80 || q.y > FLOOR.y1 - 60);
    q.idle = lost ? (q.idle ?? 0) + TICK : 0;
    if (q.idle > 9) Object.assign(q, { x: DROP.x, y: DROP.y, vx: 0, vy: 0, by: null, drop: 1.9, idle: 0 });
    for (const b of BINS) {
      if (abs(q.y - b.y) > BIN.half || abs(q.x - b.x) > BIN.depth - 14) continue;
      const team = 1 - b.side; // soldaki kovaya atılan sayı Muhalefet'e yazılır
      this.goals[team]++;
      const by = this.byId.get(q.by);
      if (by && by.team === team) by.points += 2;
      this.events.push(['goal', team, q.by, Math.round(q.x), Math.round(q.y)]);
      Object.assign(q, { x: DROP.x, y: DROP.y, vx: 0, vy: 0, by: null, drop: 1.9 });
    }
  }

  // --- maç başlıyor: kapak açılır, herkes içine düşer ---------------------------------

  suck() {
    const l = this.launching, m = MATS.find((q) => q.mode === l.mode), x = m.x + m.w / 2, y = m.y + m.h / 2;
    l.t += TICK;
    if (l.t < 0.55) return;
    const pull = min(1, (l.t - 0.55) * 1.4);
    for (const b of this.alive()) {
      const dx = x - b.x, dy = y - b.y, d = hypot(dx, dy) || 1, want = 260 + 900 * pull;
      b.vx += ((dx / d) * want - (dy / d) * 220 - b.vx) * TICK * 6;
      b.vy += ((dy / d) * want + (dx / d) * 220 - b.vy) * TICK * 6;
      if (d < 46 || l.t > 3.2) { b.alive = false; b.gone = this.t; b.x = x; b.y = y; this.events.push(['fall', b.id, x, y]); }
    }
    if (!l.done && !this.alive().length) { l.done = true; this.events.push(['launched', l.mode]); }
  }
  reopen() {
    this.launching = null;
    for (const b of this.players) Object.assign(b, { alive: true, vx: 0, vy: 0, tea: 0, job: null, x: 760 + this.rng() * 480, y: 800 + this.rng() * 40 });
  }

  // --- botlar ------------------------------------------------------------------------

  think(b) {
    if (b.thinkAt > this.t) return;
    b.thinkAt = this.t + 0.09 + this.rng() * 0.05;
    const c = this.call;
    if (c && b.slip && b.job?.kind !== 'desk' && c.until !== b.skipped) {
      if (this.rng() < 0.75) b.job = { kind: 'desk', until: c.until + 1 }; else b.skipped = c.until;
    }
    if (!b.job || b.job.until < this.t) b.job = this.pickJob(b);
    const j = b.job;
    const go = (x, y, stop = 14) => {
      if (hypot(x - b.x, y - b.y) < stop) { b.ix = b.iy = 0; return true; }
      [b.ix, b.iy] = heading(b.x, b.y, x, y);
      return false;
    };
    const dash = (chance) => { if (this.rng() < chance) this.pressDash(b.id); };
    switch (j.kind) {
      case 'desk': {
        if (!c || !b.slip) { b.job = null; break; }
        const { pad } = DESKS[c.desk], there = go(pad.x, pad.y + 6, 20);
        if (!there && hypot(pad.x - b.x, pad.y - b.y) > 190) dash(0.07);
        break;
      }
      case 'slip': if (b.slip) b.job = null; else [b.ix, b.iy] = heading(b.x, b.y, TICKET.x, TICKET.y + 52).map((v, i) => (hypot(TICKET.x - b.x, TICKET.y + 52 - b.y) < 34 ? [0, -1][i] : v)); break;
      case 'tea': if (go(TEA.pad.x + j.dx, TEA.pad.y + 8) && b.tea) b.job = { kind: 'chat', until: this.t + 5, x: 300 + this.rng() * 300, y: 340 + this.rng() * 40 }; break;
      case 'ring': {
        const foe = this.players.filter((p) => p !== b && p.inRing).sort((p, q) => hypot(p.x - b.x, p.y - b.y) - hypot(q.x - b.x, q.y - b.y))[0];
        if (!b.inRing || !foe) { go(RING.x + cos(this.t * 0.7 + j.dx) * 60, RING.y + sin(this.t * 0.7 + j.dx) * 60, 24); break; }
        const d = hypot(foe.x - b.x, foe.y - b.y), edge = hypot(b.x - RING.x, b.y - RING.y) / RING.r;
        if (edge > 0.82) { [b.ix, b.iy] = heading(b.x, b.y, RING.x, RING.y); break; }
        [b.ix, b.iy] = heading(b.x, b.y, foe.x + foe.vx * 0.12, foe.y + foe.vy * 0.12);
        if (d < 170) dash(0.16);
        break;
      }
      case 'ball': {
        const q = this.ball, goal = BINS[1 - b.team], dx = goal.x - q.x, dy = goal.y - q.y, d = hypot(dx, dy) || 1, bx = q.x - (dx / d) * 74, by = q.y - (dy / d) * 74;
        const lined = ((q.x - b.x) * dx + (q.y - b.y) * dy) / (d * (hypot(q.x - b.x, q.y - b.y) || 1)) > 0.86;
        if (lined) { [b.ix, b.iy] = heading(b.x, b.y, q.x, q.y); if (hypot(q.x - b.x, q.y - b.y) < 130) dash(0.14); } else go(bx, by, 8);
        break;
      }
      case 'range': {
        const paper = this.papers.filter((q) => !(q.down > 0)).sort((p, q) => abs(p.x - b.x) - abs(q.x - b.x))[0], x = max(RANGE.mat.x + 34, min(RANGE.mat.x + RANGE.mat.w - 34, paper?.x ?? b.x));
        if (b.on !== 'range') go(RANGE.mat.x + 160, RANGE.mat.y + 60);
        else { b.ix = abs(x - b.x) < 12 ? 0 : (x > b.x ? 0.7 : -0.7); b.iy = 0; if (paper && abs(paper.x - b.x) < 34) this.pressDash(b.id); }
        break;
      }
      default: if (go(j.x, j.y, 20)) { b.ix = b.iy = 0; if (j.line && !j.said) { j.said = true; this.say(b.id, j.line); } }
    }
  }

  pickJob(b) {
    const r = this.rng, t = this.t, dx = (r() - 0.5) * 50, spot = (q) => ({ x: q.x + q.w * (0.25 + r() * 0.5), y: q.y + q.h * (0.35 + r() * 0.3) });
    if (!b.slip && r() < 0.4) return { kind: 'slip', until: t + 12 };
    const fighting = this.players.filter((p) => p.inRing).length;
    const list = [['ring', fighting === 1 ? 5 : fighting < 4 ? 2.4 : 0.3, 14], ['ball', 2.4, 12], ['tea', b.tea ? 0 : 1.2, 12], ['range', this.players.some((p) => p.on === 'range') ? 0 : 1, 22], ['chat', 1.6, 7], ['vote', 0.6, 6], ['rug', 0.4, 7], ['paint', 0.3, 9]];
    let at = r() * list.reduce((s, [, w]) => s + w, 0);
    const [kind, , long] = list.find(([, w]) => (at -= w) <= 0) ?? list[0];
    if (kind === 'vote') return { kind, until: t + long, ...spot(MATS[Math.floor(r() * 3)]) };
    if (kind === 'rug') return { kind, until: t + long, ...spot(RUGS[Math.floor(r() * 2)]) };
    if (kind === 'paint') { const free = TINS.filter((_, i) => !this.players.some((p) => p.color === i)), tin = free[Math.floor(r() * free.length)]; return { kind, until: t + long, x: tin.x, y: tin.y }; }
    if (kind === 'chat') return { kind, until: t + long, x: 480 + r() * 1040, y: r() < 0.5 ? 350 + r() * 30 : 790 + r() * 50, line: GOSSIP[Math.floor(r() * GOSSIP.length)] };
    return { kind, until: t + long, dx };
  }
}
