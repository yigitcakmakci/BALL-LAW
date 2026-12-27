// Derbinin kuralları: koşu, top, kayarak müdahale, kaleci, hakemin gözü, meşale dumanı ve yasalar. Çizimden habersizdir,
// saniyede 60 adım işler. Bir yasa ancak hakem olayı gördüyse işler; görmediği dört saniye içinde VAR'a götürülebilir.
import { BALL, BAR, BOARD, BOX, CUT, DEEP, FX, FY, GOALS, GOOD, GROW, LAWS, MOUTH, POST, R, RING, TICK, WAIT, dice, dirOf } from './rules.js';
import { Bot } from './bot.js';

const { abs, hypot, min, max, atan2, sin, cos, sign, exp, PI } = Math;
export const wrap = (a) => atan2(sin(a), cos(a)), clamp = (v, a, b) => max(a, min(b, v));
export const RUN = 335, WITH = 312, SLIDE = 690, SLIDE_T = 0.3, REST = 1.35, FULL = 0.62, OVER = 1.15, TAP = 0.15; // koşu, topla koşu, kayma hızı ve süresi, dinlenme; tam güç, fazla güç, pas sınırı (sn)
const G = 1500, HOLD = R + BALL + 2, SIGHT = 580, CONE = 0.74, SMOKE = 165, SMOKE_T = 6.5, LATE = 4, REVIEW = 3.4;
const FX_KEYS = ['dev', 'cuce', 'kayar', 'ters', 'barut', 'yapisik', 'forma', 'uyku'];

export class Match {
  // crew: [{ id, name, color, bot, team }]
  // score, fire, first, at: maçın kaldığı yer (skor, tribünlerin coşkusu, topla başlayan takım, geçen süre)
  constructor({ crew, rules = [], seed = 1, score = [0, 0], fire = [0, 0], first = null, at = 0, wait = WAIT }) {
    this.rng = dice(seed); this.rules = rules; this.t = at; this.tick = 0; this.events = []; this.phase = 'kickoff'; this.left = wait; this.live = 0; this.first = first; this.over = null;
    const size = clamp(max(...[0, 1].map((i) => crew.filter((c) => c.team === i).length)), 1, 4); this.grade = [1.25, 0.95, 0.85, 0.8][size - 1]; this.wide = (size - 1) * 30; this.late = GROW[size - 1]; // tenha maçta kaleci daha iyi, kalabalıkta kale daha geniş
    this.sides = [0, 1].map((i) => ({ score: score[i], fire: fire[i], video: 1, kale: 0 }));
    const body = (c) => ({ x: 0, y: 0, vx: 0, vy: 0, a: 0, r: R, side: c.team, fx: {}, input: idle(), was: idle(), charge: 0, want: null, slide: 0, slid: 0, rest: 0, down: 0, frozen: 0, cards: 0, out: 0, lock: 0, held: 0, box: false, clean: false, ...c });
    this.players = crew.map((c) => body(c)); this.keepers = [0, 1].map((team) => ({ ...body({ id: -1 - team, name: 'Kaleci', team, bot: true }), keeper: true, r: 27, dive: 0, dvy: 0, seen: null, hold: 0 }));
    this.byId = new Map([...this.players, ...this.keepers].map((p) => [p.id, p])); this.bots = this.players.filter((p) => p.bot).map((p) => new Bot(this, p));
    this.ref = { x: 0, y: -120, vx: 0, vy: 0, a: PI / 2, r: 23, down: 0, blind: 0, owes: null, show: null }; this.smokes = []; this.cool = new Map(); this.pending = null; this.film = []; this.blame = [null, null]; this.kicks = 0; this.stats = new Map(this.players.map((p) => [p.id, { goals: 0, assists: 0, blocks: 0, steals: 0, falls: 0, cards: 0, shots: 0 }]));
    this.line();
  }
  say(type, more = {}) { this.events.push({ type, ...more }); }
  reward() {} // gol, asist, top çalma ve blok; oyunda prim olur (server/derbi.js)
  mates(side) { return this.players.filter((p) => p.side === side); }
  get ball() { return this.balls[0]; }
  goalX(side) { return -dirOf(side) * FX; } // bu tarafın koruduğu kale
  mouth(side) { return MOUTH + this.wide + (this.sides[side].kale > 0 ? 130 : 0) + clamp((this.live - this.late) / 45, 0, 2.4) * 110; }

  // --- dizilişler ---

  // Başlama vuruşu: golü yiyen (first) ortada topla başlar
  line() {
    const spots = [[-105, 0], [-300, -190], [-300, 190], [-470, 0]];
    for (const side of [0, 1]) {
      const d = dirOf(side), team = this.mates(side), order = side === this.first ? team : team;
      order.forEach((p, i) => { const [x, y] = side === this.first && i === 0 ? [-46, 0] : spots[(i + (side === this.first ? 1 : 0)) % spots.length]; Object.assign(p, { x: x * d, y: y * d, vx: 0, vy: 0, a: d > 0 ? 0 : PI, slide: 0, down: 0, frozen: 0, charge: 0, want: null, lock: 0, held: 0, box: false, out: 0 }); });
      const k = this.keepers[side]; Object.assign(k, { x: -d * (FX - 40), y: 0, vx: 0, vy: 0, a: d > 0 ? 0 : PI, dive: 0, down: 0, hold: 0, seen: null });
    }
    this.balls = [this.fresh(0, 0)]; Object.assign(this.ref, { x: 0, y: -170, vx: 0, vy: 0, a: PI / 2, down: 0, blind: 0, owes: null }); this.smokes = []; this.pending = null; this.live = 0;
  }
  fresh(x, y) { return { x, y, z: 0, vx: 0, vy: 0, vz: 0, spin: 0, owner: null, last: null, by: null, hot: 0, away: 0, n: 0, roll: 0, life: null, shot: null, id: (this.made = (this.made ?? 0) + 1) }; }
  // Gol sonrası yasa yazıldı, oyun yeniden başlar
  resume(rule = null) { if (rule) this.rules = [...this.rules, rule].slice(-LAWS); for (const p of this.players) { for (const k of FX_KEYS) p.fx[k] = 0; p.side = p.team; p.r = R; } this.sides.forEach((s) => { s.kale = 0; s.video = 1; }); this.line(); this.phase = 'kickoff'; this.left = WAIT; }

  input(id, k) { const p = this.byId.get(id); if (p) p.input = { ...idle(), ...k }; }

  // --- her adım ---

  step() {
    this.tick++;
    if (this.phase === 'law' || this.phase === 'end') return;
    if (this.phase === 'video') { if ((this.left -= TICK) <= 0) this.verdict(); return; }
    this.t += TICK;
    if (this.phase === 'kickoff') { this.left -= TICK; for (const p of this.players) { if (p.bot) continue; p.a = p.input.a; p.was = p.input; } if (this.left <= 0) { this.phase = 'play'; this.say('start'); } this.look(); return; }
    if (this.phase === 'goal' && (this.left -= TICK) <= 0) return this.close();
    if (this.phase === 'play') { this.live += TICK; if (this.live > this.late && this.live - TICK <= this.late) this.say('grow'); }
    for (const b of this.bots) b.step(TICK);
    if (this.phase === 'video') return; // bot VAR istedi: oyun o an durur, yoksa bu adımda çizgiyi geçen top gol sayılmadan ağda kalır
    for (const p of this.players) this.move(p);
    for (const k of this.keepers) this.guard(k);
    this.referee(); this.touch();
    for (const b of [...this.balls]) this.roll(b);
    this.haze(); this.look();
  }

  move(p) {
    const { input, was, fx } = p, power = 1; p.was = input; void power;
    for (const k of FX_KEYS) if (fx[k] > 0 && (fx[k] -= TICK) <= 0) { fx[k] = 0; if (k === 'forma') { p.side = p.team; this.say('shirt', { id: p.id }); } }
    const size = R * (fx.dev > 0 ? 1.62 : fx.cuce > 0 ? 0.62 : 1); p.r += (size - p.r) * 0.14;
    p.lock = max(0, p.lock - TICK); p.rest = max(0, p.rest - TICK); if (p.want && (p.want.t -= TICK) <= 0) p.want = null;
    if (p.out > 0) { if ((p.out -= TICK) <= 0) { p.out = 0; p.x = 0; p.y = FY - 40; this.say('back', { id: p.id }); } else { p.x = (p.id % 5 - 2) * 34; p.y = FY + 62; p.vx = p.vy = 0; p.charge = 0; return; } }
    if (p.down > 0) { p.down -= TICK; p.charge = 0; p.vx *= 0.94; p.vy *= 0.94; return this.shift(p); }
    if (p.frozen > 0) { p.frozen -= TICK; p.charge = 0; p.vx *= 0.8; p.vy *= 0.8; return this.shift(p); }
    const flip = fx.ters > 0 ? -1 : 1; p.a = p.input.a; let mx = input.x * flip, my = input.y * flip; const l = hypot(mx, my); if (l > 1) { mx /= l; my /= l; }
    const has = this.owned(p);
    if (p.slide > 0) { p.slide -= TICK; const k = 0.985; p.vx *= k; p.vy *= k; if (p.slide <= 0) p.slid = 0.22; return this.shift(p); }
    if (input.dash && !was.dash && p.rest <= 0) {
      const a = p.bot && l > 0.2 ? atan2(my, mx) : p.a; p.slide = SLIDE_T; // oyuncu baktığı yere kayar; bot başını geç çevirdiği için koştuğu yöne
      p.rest = REST; p.clean = false; p.vx = cos(a) * SLIDE; p.vy = sin(a) * SLIDE; p.charge = 0; if (has) this.free(has, p, p.vx * 1.05, p.vy * 1.05, 0.12); this.say('slide', { id: p.id }); this.fire('kayan', p); return this.shift(p);
    }
    p.slid = max(0, p.slid - TICK); const top = (has ? WITH : RUN) * (p.slid > 0 ? 0.35 : 1) * (fx.cuce > 0 ? 1.24 : fx.dev > 0 ? 0.92 : 1) * (p.charge > 0.2 ? 0.8 : 1), grip = fx.kayar > 0 ? 1.5 : 12;
    p.vx += (mx * top - p.vx) * min(1, grip * TICK); p.vy += (my * top - p.vy) * min(1, grip * TICK); this.shift(p);
    // Vuruş: basılı tuttukça güç birikir; kısa dokunuş pastır
    if (input.kick) { if (!was.kick) p.charge = 1e-4; if (p.charge > 0) p.charge += TICK; } else if (was.kick && p.charge > 0) { const c = p.charge; p.charge = 0; const b = has ?? this.near(p, 16); if (b) this.kick(p, b, c); else p.want = { t: 0.2, c }; }
    const mine = this.owned(p); p.held = mine ? p.held + TICK : 0; if (p.held >= 3 && p.held - TICK < 3) this.fire('oyalanan', p);
    const inBox = dirOf(p.side) * p.x > FX - BOX.x && abs(p.y) < BOX.y; if (inBox && !p.box && this.phase === 'play') this.fire('ceza', p); p.box = inBox;
  }
  shift(p) { p.x += p.vx * TICK; p.y += p.vy * TICK; const n = fence(p.x, p.y, p.r); if (n) { p.x -= n.x * n.d; p.y -= n.y * n.d; const v = p.vx * n.x + p.vy * n.y; if (v > 0) { p.vx -= n.x * v; p.vy -= n.y * v; } } }
  owned(p) { return this.balls.find((b) => b.owner === p.id) ?? null; }
  near(p, more) { return this.balls.find((b) => b.owner === null && b.away <= 0 && b.z < 62 && hypot(b.x - p.x, b.y - p.y) < p.r + BALL + more) ?? null; }

  // --- vuruş ---

  // c: basılı kalma süresi. Hareket ederken vurulan top o yana açılıp nişana doğru döner (falso)
  kick(p, b, c, volley = false) {
    const d = dirOf(p.side), hot = p.fx.barut > 0; let a = p.a, v, vz = 0, spin = 0, to = null;
    if (c < TAP) { to = this.mate(p, a); if (to) { const D = hypot(to.x - p.x, to.y - p.y), tx = to.x + to.vx * 0.3, ty = to.y + to.vy * 0.3; a = atan2(ty - b.y, tx - b.x); v = clamp(D * 1.35 + 260, 430, 980); } else v = 560; } else {
      const k = min(1, (c - TAP) / (FULL - TAP)), over = clamp((c - 0.95) / (OVER - 0.95), 0, 1); v = 600 + 660 * k ** 0.9; vz = k > 0.4 ? (k - 0.4) * 780 : 0; vz += over * 640; if (hot) { v *= 1.45; vz *= 0.6; } if (volley) v *= 1.12;
      const side = (p.vx * -sin(a) + p.vy * cos(a)) / RUN; a += side * 0.3; spin = -side * 1.15 * (v / 1000);
    }
    if (hot && c >= TAP) { p.fx.barut = 0; b.hot = 1.6; } this.free(b, p, cos(a) * v, sin(a) * v, 0.32); b.vz = vz; b.spin = spin; b.z = max(b.z, 1); b.n = ++this.kicks; b.pass = to ? { from: p.id, side: p.side } : null;
    // Kaleye giden sert vuruş şut sayılır
    const gx = d * FX, ty = b.y + ((gx - b.x) / (cos(a) * v)) * sin(a) * v, aimed = c >= TAP && cos(a) * d > 0.2 && abs(ty) < this.mouth(1 - p.side) / 2 + 70; b.shot = aimed ? p.id : null;
    this.say('kick', { id: p.id, v, vz, pass: !!to, shot: aimed, hot: b.hot > 0, volley, x: b.x, y: b.y }); if (aimed) { this.cheer(p.side, 0.13); this.stats.get(p.id).shots++; this.fire('sut', p); } else if (to) this.cheer(p.side, 0.03);
  }
  // Nişanın baktığı yöndeki en uygun arkadaş
  mate(p, a) { let best = null, top = 0.5; for (const q of this.mates(p.side)) { if (q === p || q.out > 0 || q.down > 0) continue; const dx = q.x - p.x, dy = q.y - p.y, D = hypot(dx, dy), off = abs(wrap(atan2(dy, dx) - a)); const s = 1 - off / 0.75 - D / 3200; if (off < 0.62 && s > top - 0.3 && (!best || s > top)) { best = q; top = s; } } return best; }
  free(b, p, vx, vy, lock) { Object.assign(b, { owner: null, vx, vy, spin: 0, last: p?.id ?? b.last, by: p?.side ?? b.by, shot: null, pass: null }); if (p) p.lock = lock; }
  take(b, p) {
    const from = b.owner === null ? null : this.byId.get(b.owner), { pass } = b;
    const fed = pass && pass.side === p.side && pass.from !== p.id; if (fed) { const q = this.byId.get(pass.from); this.cheer(p.side, 0.06); this.fire('pas', q); }
    if (fed) b.feed = { from: pass.from, to: p.id, at: this.t }; else if (b.feed?.to !== p.id) b.feed = null; // golü bulursa asist sayılır
    Object.assign(b, { owner: p.id, vx: 0, vy: 0, vz: 0, z: 0, spin: 0, hot: 0, last: p.id, by: p.side, shot: null, pass: null }); p.held = 0; p.press = 0; p.guard = this.t + 0.5;
    if (from && from.side !== p.side) { from.lock = 0.55; from.charge = 0; this.blame[from.side] = from.id; this.stats.get(p.id).steals++; this.reward(p, 'calma'); this.cheer(p.side, 0.12); this.say('steal', { id: p.id, from: from.id }); this.fire('calan', p); this.fire('kaptiran', from); }
    if (p.want && b.owner === p.id) { const { c } = p.want; p.want = null; this.kick(p, b, c, true); }
  }
  cheer(side, k) { const s = this.sides[side]; if (this.phase !== 'play') return; const was = s.fire; s.fire = min(1, s.fire + k); if (was < 1 && s.fire === 1) this.say('ready', { side }); }

  // --- top ---

  roll(b) {
    if (b.life !== null && (b.life -= TICK) <= 0 && this.phase === 'play') { this.balls = this.balls.filter((q) => q !== b); this.say('pop', { x: b.x, y: b.y }); return; }
    if (b.away > 0) { // tribünde; taraftar geri atar
      b.x += b.vx * TICK; b.y += b.vy * TICK; b.vx *= 0.95; b.vy *= 0.95; b.z = max(30, b.z + b.vz * TICK); b.vz -= G * TICK; if ((b.away -= TICK) <= 0) { b.away = 0; const n = hypot(b.x, b.y), k = min(1, (FX - 90) / abs(b.x || 1), (FY - 60) / abs(b.y || 1)); b.x *= k; b.y *= k; b.z = 60; b.vx = (-b.x / n) * 300; b.vy = (-b.y / n) * 300; b.vz = 330; this.say('throw', { x: b.x, y: b.y }); } return;
    }
    if (b.owner !== null) {
      const p = this.byId.get(b.owner); if (p.keeper) return; if (p.down > 0 || p.out > 0 || p.frozen > 0) { this.free(b, null, p.vx * 0.6, p.vy * 0.6); return; }
      const l = p.r + BALL + 2, tx = p.x + cos(p.a) * l, ty = p.y + sin(p.a) * l, k = min(1, 17 * TICK), ox = b.x, oy = b.y; b.x += (tx - b.x) * k + p.vx * TICK * (1 - k); b.y += (ty - b.y) * k + p.vy * TICK * (1 - k); b.roll += hypot(b.x - ox, b.y - oy); b.vx = p.vx; b.vy = p.vy;
      const n = fence(b.x, b.y, BALL); if (n && !(abs(b.y) < this.mouth(b.x < 0 ? 0 : 1) / 2 - BALL)) { b.x -= n.x * n.d; b.y -= n.y * n.d; } return this.inside(b);
    }
    b.hot = max(0, b.hot - TICK); const v = hypot(b.vx, b.vy); if (b.spin) { const a = b.spin * TICK, c = cos(a), s = sin(a), { vx } = b; b.vx = vx * c - b.vy * s; b.vy = vx * s + b.vy * c; b.spin *= exp(-1.3 * TICK); }
    if (b.z > 0 || b.vz > 0) { b.vz -= G * TICK; b.z += b.vz * TICK; if (b.z <= 0) { b.z = 0; if (b.vz < -160) { this.say('bounce', { x: b.x, y: b.y, v: -b.vz }); b.vz *= -0.5; } else b.vz = 0; } } else if (v > 0) { const slow = max(0, v * exp(-0.62 * TICK) - 95 * TICK) / v; b.vx *= slow; b.vy *= slow; if (v < 260) b.shot = null; }
    b.x += b.vx * TICK; b.y += b.vy * TICK; b.roll += v * TICK; this.walls(b); this.inside(b);
  }
  walls(b) {
    const side = b.x < 0 ? 0 : 1, half = this.mouth(side) / 2, s = side ? 1 : -1, deep = s * b.x - FX;
    if (b.net) { // ağın içi
      if (deep > DEEP - BALL) { b.x = s * (FX + DEEP - BALL); b.vx *= -0.12; b.vy *= 0.5; } if (abs(b.y) > half - BALL) { b.y = sign(b.y) * (half - BALL); b.vy *= -0.2; } b.vx *= 0.9; b.vy *= 0.92; if (deep < BALL && b.vx * s < 0) b.vx = 0; return;
    }
    // Direkler
    if (b.z < BAR) for (const y of [-half, half]) { const dx = b.x - s * FX, dy = b.y - y, d = hypot(dx, dy); if (d < BALL + POST && d > 0) { const nx = dx / d, ny = dy / d, v = b.vx * nx + b.vy * ny; b.x = s * FX + nx * (BALL + POST); b.y = y + ny * (BALL + POST); if (v < 0) { b.vx -= 1.75 * v * nx; b.vy -= 1.75 * v * ny; if (v < -170) this.post(b, -v); } return; } }
    if (abs(b.y) < half && deep > -BALL) {
      if (abs(b.z - BAR) < 13 && deep < 12) { this.post(b, abs(b.vx)); b.vx *= -0.6; b.vz = abs(b.vz) * 0.4 + 60; b.x = s * (FX - BALL - 1); return; }
      if (b.z < BAR) return; // kaleye giriyor
    }
    const n = fence(b.x, b.y, BALL); if (!n) return;
    if (b.z > BOARD) { b.away = 1.25; b.shot = null; b.vx *= 0.55; b.vy *= 0.55; this.say('out', { x: b.x, y: b.y, id: b.last }); const p = this.byId.get(b.last); if (p && !p.keeper) this.fire('tribun', p, b.x, b.y); return; }
    b.x -= n.x * n.d; b.y -= n.y * n.d; const v = b.vx * n.x + b.vy * n.y; if (v > 0) { b.vx -= 1.62 * v * n.x; b.vy -= 1.62 * v * n.y; b.spin *= 0.3; if (v > 120) this.say('board', { x: b.x, y: b.y, v }); }
  }
  post(b, v) { const p = this.byId.get(b.last); this.say('post', { x: b.x, y: b.y, v, id: b.last }); b.shot = null; if (p && !p.keeper) { this.cheer(p.side, 0.15); this.fire('direk', p, b.x, b.y); } }
  inside(b) {
    if (b.net || abs(b.x) < FX + BALL * 0.6 || b.z > BAR) return; const side = b.x < 0 ? 0 : 1; if (abs(b.y) > this.mouth(side) / 2) return;
    if (b.owner !== null) { const p = this.byId.get(b.owner); this.free(b, p, p.vx, p.vy, 0.5); } b.net = true; if (this.phase === 'play') this.goal(b, 1 - side);
  }
  goal(b, side) {
    const p = this.byId.get(b.last), own = !p || p.side !== side; this.sides[side].score++; let assist = null;
    if (p && !own && !p.keeper) { this.stats.get(p.id).goals++; this.reward(p, 'gol'); const { feed } = b, q = feed?.to === p.id && this.t - feed.at < 8 ? this.byId.get(feed.from) : null; if (q && q.side === side) { assist = q.id; this.stats.get(assist).assists++; this.reward(q, 'asist'); } }
    this.first = 1 - side; const lost = this.mates(1 - side).filter((q) => q.team === 1 - side), pool = lost.length ? lost : this.players.filter((q) => q.team === 1 - side), guilty = this.byId.get(this.blame[1 - side]); this.loser = pool.includes(guilty) ? guilty.id : pool[Math.floor(this.rng() * pool.length)]?.id ?? null;
    this.scorer = { id: p?.keeper ? null : p?.id ?? null, assist, side, own, speed: hypot(b.vx, b.vy), at: this.live }; this.phase = 'goal'; this.left = 3.4; this.pending = null; for (const s of this.sides) s.fire = min(s.fire, 1); this.say('goal', { ...this.scorer, x: b.x, y: b.y });
  }
  close() { this.balls.length = 1; this.blame = [null, null]; const win = this.sides.findIndex((s) => s.score >= GOALS); if (win >= 0) { this.phase = 'end'; this.over = { side: win }; this.say('end', { side: win }); } else { this.phase = 'law'; this.say('law?', { id: this.loser }); } }
  get point() { return this.sides.every((s) => s.score === GOALS - 1); } // altın gol: yasalar iki kat

  // --- çarpışmalar ---

  touch() {
    const { ref } = this, all = this.players.filter((p) => p.out <= 0);
    for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) this.bump(all[i], all[j]);
    for (const p of all) for (const k of this.keepers) { const dx = p.x - k.x, dy = p.y - k.y, d = hypot(dx, dy) || 1, l = p.r + k.r - d; if (l > 0) { p.x += (dx / d) * l; p.y += (dy / d) * l; if (p.slide > 0) p.slide = min(p.slide, 0.05); } }
    // Hakeme kayan onu yere serer; hakem kalkınca kırmızıyı çıkarır
    if (ref.down <= 0) for (const p of all) { const dx = ref.x - p.x, dy = ref.y - p.y, d = hypot(dx, dy) || 1, l = p.r + ref.r - d; if (l <= 0) continue; ref.x += (dx / d) * l; ref.y += (dy / d) * l; if (p.slide > 0 && this.phase === 'play') { ref.down = 3; ref.owes = p.id; ref.vx = p.vx * 0.6; ref.vy = p.vy * 0.6; this.say('refdown', { id: p.id }); } }
    for (const b of this.balls) { if (b.away > 0 || b.net) continue; this.contest(b, all); }
  }
  contest(b, all) {
    const { ref } = this, own = b.owner === null ? null : this.byId.get(b.owner); if (own?.keeper) return;
    if (own) { // ayaktaki top: rakibin gövdesi topa değerse çalınır, kayan söküp alır
      if (own.fx.yapisik > 0) return; for (const q of all) { if (q.side === own.side || q.down > 0 || q.frozen > 0 || q.lock > 0) continue; const d = hypot(q.x - b.x, q.y - b.y); if (q.slide > 0 && d < q.r + BALL + 9) { q.clean = true; this.free(b, q, q.vx * 0.7, q.vy * 0.7, 0.1); own.lock = 0.55; own.charge = 0; this.blame[own.side] = own.id; this.stats.get(q.id).steals++; this.reward(q, 'calma'); this.cheer(q.side, 0.12); this.say('steal', { id: q.id, from: own.id, slide: true }); this.fire('calan', q); this.fire('kaptiran', own); return; } if (q.slide <= 0 && d < q.r + BALL + 2 && this.t > (own.guard ?? 0)) { own.press = (own.press ?? 0) + TICK * 2; if (own.press > 0.26) { own.press = 0; this.take(b, q); return; } } } own.press = max(0, (own.press ?? 0) - TICK); return;
    }
    if (b.z > 58) return; const v = hypot(b.vx, b.vy);
    if (hypot(ref.x - b.x, ref.y - b.y) < ref.r + BALL && v > 120 && ref.down <= 0) { const dx = b.x - ref.x, dy = b.y - ref.y, d = hypot(dx, dy) || 1, n = (b.vx * dx + b.vy * dy) / d; if (n < 0) { b.vx -= (1.6 * n * dx) / d; b.vy -= (1.6 * n * dy) / d; b.shot = null; this.say('refball', { x: b.x, y: b.y }); } }
    let best = null, near = 9e9; for (const p of all) { if (p.down > 0 || p.frozen > 0 || p.lock > 0) continue; const d = hypot(p.x - b.x, p.y - b.y) - p.r; if (d < (v > 760 && b.by !== p.side ? BALL - 7 : BALL + 6) && d < near) { near = d; best = p; } } if (!best) return;
    if (best.slide > 0) { const a = atan2(best.vy, best.vx); this.free(b, best, cos(a) * 640, sin(a) * 640, 0.25); this.say('poke', { id: best.id, x: b.x, y: b.y }); return; }
    if (v > 760 && b.by !== best.side && !(best.fx.dev > 0)) { // sert şutun önüne yatan yalnızca saptırır
      const dx = b.x - best.x, dy = b.y - best.y, d = hypot(dx, dy) || 1, n = (b.vx * dx + b.vy * dy) / d; if (n < 0) { b.vx -= (1.08 * n * dx) / d; b.vy -= (1.08 * n * dy) / d; b.vx *= 0.84; b.vy *= 0.84; b.n = ++this.kicks; best.lock = 0.12; if (b.shot !== null) { this.stats.get(best.id).blocks++; this.reward(best, 'blok'); } this.cheer(best.side, 0.06); this.say('block', { id: best.id, x: b.x, y: b.y }); if (b.hot > 0) this.topple(best, null, b.vx, b.vy); } return;
    }
    this.take(b, best);
  }
  bump(p, q) {
    const dx = q.x - p.x, dy = q.y - p.y, d = hypot(dx, dy) || 1, l = p.r + q.r - d; if (l <= 0) return; const nx = dx / d, ny = dy / d, mp = p.r ** 2, mq = q.r ** 2, k = mq / (mp + mq); p.x -= nx * l * k; p.y -= ny * l * k; q.x += nx * l * (1 - k); q.y += ny * l * (1 - k);
    if (p.side === q.side) return;
    for (const [s, v] of [[p, q], [q, p]]) {
      if (v.down > 0) continue; const giant = s.fx.dev > 0 && s.r > v.r * 1.3 && hypot(s.vx, s.vy) > 150; if (!(s.slide > 0) && !giant) continue;
      const has = this.owned(v), va = hypot(v.vx, v.vy) > 60 ? atan2(v.vy, v.vx) : v.a, behind = cos(atan2(s.vy, s.vx) - va) > 0.45, foul = !giant && !s.clean && (!has || behind);
      this.topple(v, s, s.vx, s.vy); if (foul) this.foul(s, v); return;
    }
  }
  topple(v, s, vx, vy) { const b = this.owned(v); if (b) { this.free(b, null, vx * 0.55, vy * 0.55); b.last = v.id; b.by = v.side; if (s) this.blame[v.side] = v.id; } v.down = 0.95; v.slide = 0; v.charge = 0; v.vx = vx * 0.55; v.vy = vy * 0.55; this.stats.get(v.id).falls++; this.say('fall', { id: v.id, by: s?.id ?? null, x: v.x, y: v.y }); if (s) this.fire('deviren', s); this.fire('dusen', v); }

  // --- hakem ---

  sees(x, y) { const { ref } = this, dx = x - ref.x, dy = y - ref.y, d = hypot(dx, dy); return ref.down <= 0 && ref.blind <= 0 && d < SIGHT && (d < 80 || abs(wrap(atan2(dy, dx) - ref.a)) < CONE) && !this.foggy(ref.x, ref.y, x, y); }
  foggy(x0, y0, x1, y1) { const dx = x1 - x0, dy = y1 - y0, L = dx * dx + dy * dy || 1; return this.smokes.some((s) => { if (s.fly > 0) return false; const k = clamp(((s.x - x0) * dx + (s.y - y0) * dy) / L, 0, 1); return hypot(x0 + dx * k - s.x, y0 + dy * k - s.y) < s.r * 0.72; }); }
  referee() {
    const { ref } = this, b = this.ball; ref.blind = max(0, ref.blind - TICK); if (ref.show && (ref.show.t -= TICK) <= 0) ref.show = null;
    if (ref.down > 0) { ref.x += ref.vx * TICK; ref.y += ref.vy * TICK; ref.vx *= 0.93; ref.vy *= 0.93; if ((ref.down -= TICK) <= 0) { ref.down = 0; const p = this.byId.get(ref.owes); ref.owes = null; if (p && p.out <= 0) this.red(p, 'ref'); } const n = fence(ref.x, ref.y, ref.r); if (n) { ref.x -= n.x * n.d; ref.y -= n.y * n.d; } return; }
    const bx = clamp(b.x, -FX, FX), by = clamp(b.y, -FY, FY), c = hypot(bx, by) || 1, tx = bx - (bx / c) * 150 * (c > 200 ? 1 : 0.2), ty = by + (by > 0 ? -1 : 1) * 175, dx = tx - ref.x, dy = ty - ref.y, d = hypot(dx, dy), v = min(228, d * 2) * (ref.show ? 0.45 : 1), k = min(1, 5 * TICK);
    ref.vx += ((d > 24 ? dx / d : 0) * v - ref.vx) * k; ref.vy += ((d > 24 ? dy / d : 0) * v - ref.vy) * k; ref.x += ref.vx * TICK; ref.y += ref.vy * TICK; const n = fence(ref.x, ref.y, ref.r); if (n) { ref.x -= n.x * n.d; ref.y -= n.y * n.d; }
  }
  look() { const { ref } = this, b = this.ball; if (ref.down > 0) return; const e = ref.gaze && (ref.gaze.t -= TICK) > 0 ? ref.gaze : b, want = atan2(e.y - ref.y, e.x - ref.x), turn = wrap(want - ref.a); ref.a = wrap(ref.a + clamp(turn, -2.4 * TICK, 2.4 * TICK)); }
  foul(s, v) {
    this.say('foul', { id: s.id, on: v.id, x: v.x, y: v.y, seen: this.sees(v.x, v.y) }); if (this.sees(v.x, v.y)) return this.punish(s, v); this.miss({ kind: 'foul', id: s.id, on: v.id, x: v.x, y: v.y });
  }
  // Görülen faul: devrilen hemen kalkar, top onun ayağına verilir
  punish(s, v) { const b = this.ball; if (v.out <= 0) { v.down = min(v.down, 0.25); v.lock = 0; if (b.away <= 0 && !b.net && !(b.owner !== null && this.byId.get(b.owner).keeper)) { Object.assign(b, { x: v.x + cos(v.a) * HOLD, y: v.y + sin(v.a) * HOLD, z: 0, vx: 0, vy: 0, vz: 0, owner: null, spin: 0, last: v.id, by: v.side, shot: null, pass: null }); for (const q of this.players) if (q.side !== v.side) q.lock = max(q.lock, 0.9); } } this.card(s); }
  card(p) { p.cards++; this.stats.get(p.id).cards++; if (p.cards >= 2) return this.red(p); p.frozen = 1.1; p.slide = 0; this.ref.show = { kind: 'yellow', t: 1.3 }; this.ref.gaze = { x: p.x, y: p.y, t: 0.7 }; this.say('card', { id: p.id, kind: 'yellow' }); }
  red(p, why = null) { p.cards = 0; const b = this.owned(p); if (b) this.free(b, null, 0, 0); p.out = 7; p.slide = 0; p.down = 0; p.fx = {}; p.side = p.team; this.ref.show = { kind: 'red', t: 1.6 }; this.say('card', { id: p.id, kind: 'red', why }); }

  // Bir şey oldu: yasası varsa ve hakem gördüyse işler
  fire(who, p, x = p.x, y = p.y) {
    if (this.phase !== 'play' || p.keeper) return;
    for (const rule of this.rules) { if (rule.who !== who) continue; const key = `${rule.id}/${p.id}`; if ((this.cool.get(key) ?? -9) > this.t - 2.6) continue; this.cool.set(key, this.t); if (this.sees(x, y)) this.apply(p, rule); else this.miss({ kind: 'law', id: p.id, rule: rule.id, x, y }); }
  }
  miss(e) { this.pending = { ...e, until: this.t + LATE, at: this.t }; this.say('miss', { ...e, at: this.t }); }
  apply(p, rule, video = false) {
    const k = this.point ? 2 : 1, { what } = rule, put = (key, sec) => { p.fx[key] = sec * k; }; this.say('law', { id: p.id, rule: rule.id, video, x: p.x, y: p.y }); if (!this.ref.show) this.ref.show = { kind: 'law', t: 0.9 };
    if (what === 'dev') { put('dev', 6); p.fx.cuce = 0; } else if (what === 'cuce') { put('cuce', 6); p.fx.dev = 0; } else if (what === 'kayar') put('kayar', 5); else if (what === 'ters') put('ters', 3); else if (what === 'barut') put('barut', 12); else if (what === 'yapisik') put('yapisik', 5);
    else if (what === 'kart') this.card(p); else if (what === 'isin') { const b = this.owned(p); if (b) this.free(b, null, 0, 0); this.say('warp', { id: p.id, x: p.x, y: p.y }); p.x = this.goalX(p.side) * 0.84; p.y = (this.rng() - 0.5) * 160; p.vx = p.vy = 0; p.slide = 0; p.lock = 0.2; }
    else if (what === 'forma') { put('forma', 8); p.side = 1 - p.team; this.say('shirt', { id: p.id }); } else if (what === 'uyku') { this.keepers[p.side].fx.uyku = 4 * k; this.say('sleep', { side: p.side }); } else if (what === 'kale') { this.sides[p.side].kale = 8 * k; this.say('wide', { side: p.side }); }
    else if (what === 'top') { if (this.balls.length < 1 + k) { const b = this.fresh(0, 0); b.z = 160; b.life = 10; b.vx = (this.rng() - 0.5) * 300; b.vy = (this.rng() - 0.5) * 300; this.balls.push(b); this.say('ball', {}); } } else if (what === 'goz') { this.ref.blind = 5 * k; this.say('blind', {}); }
  }

  // --- VAR: hakemin görmediği son olay ekrana gelir, oyun o arada durur ---

  // Bu takımın işine yarayan, hakemin kaçırdığı an: rakibin faulü, rakibe kötü ya da kendine iyi gelen yasa
  claim(team) { const e = this.pending; if (!e || e.until < this.t || this.phase !== 'play' || this.sides[team].video < 1) return null; const foe = this.byId.get(e.id).team !== team, good = e.kind === 'law' && GOOD.has(this.rules.find((r) => r.id === e.rule)?.what); return foe !== good ? e : null; }
  review(id) {
    const p = this.byId.get(id), e = p && this.claim(p.team); if (!e) return false;
    this.sides[p.team].video--; this.phase = 'video'; this.left = REVIEW; this.tape = { e, by: id, side: p.team, frames: this.cut(e) }; this.pending = null; this.say('video', { by: id, side: p.team, ...e }); return true;
  }
  // Olayın biraz öncesinden biraz sonrasına kadar
  cut(e) { return this.film.filter((f) => f.t > e.at - 1.4 && f.t < e.at + 0.45); }
  verdict() { const { e } = this.tape; this.phase = 'play'; this.tape = null; const p = this.byId.get(e.id); this.say('verdict', e); if (p.out > 0) return; if (e.kind === 'foul') this.punish(p, this.byId.get(e.on)); else this.apply(p, this.rules.find((r) => r.id === e.rule), true); }
  haze() {
    for (const s of this.sides) s.kale = max(0, s.kale - TICK);
    for (const s of this.smokes) { if (s.fly > 0) { if ((s.fly -= TICK) <= 0) this.say('smoke', { x: s.x, y: s.y, side: s.side }); continue; } s.left -= TICK; const grow = min(1, (SMOKE_T - s.left) / 0.7), fade = min(1, s.left / 1.2); s.r = SMOKE * (0.35 + 0.65 * grow) * (0.55 + 0.45 * fade); } this.smokes = this.smokes.filter((s) => s.left > 0);
    if (this.pending && this.pending.until < this.t) this.pending = null;
    if (this.tick % 2 === 0) this.record();
  }
  record() {
    this.film.push({ t: this.t, p: [...this.players, ...this.keepers].map((q) => [q.x, q.y, q.a, q.down > 0 ? 1 : q.slide > 0 ? 2 : q.out > 0 ? 3 : 0, q.r]), b: this.balls.map((q) => [q.x, q.y, q.z]), r: [this.ref.x, this.ref.y, this.ref.a, this.ref.down > 0 ? 1 : 0] }); if (this.film.length > 180) this.film.shift();
  }
  // Tribünün meşalesi: takımın coşkusu dolunca imlecin olduğu yere atılır, dumanı hakemin ve kalecinin önünü keser
  flare(id, x, y) { const p = this.byId.get(id), s = p && this.sides[p.team]; if (!s || s.fire < 1 || this.phase !== 'play') return false; s.fire = 0; const tx = clamp(x, -FX + 20, FX - 20), ty = clamp(y, -FY + 20, FY - 20); this.smokes.push({ x: tx, y: ty, from: { x: this.goalX(p.team) * 1.12, y: clamp(ty, -200, 200) }, side: p.team, fly: 0.75, left: SMOKE_T, r: 0 }); this.say('flare', { id, x: tx, y: ty, side: p.team }); return true; }

  // --- kaleci: yerini alır, geç kalırsa uzanır; dumanda ve uykuda göremez ---

  guard(k) {
    const d = dirOf(k.team), half = this.mouth(k.team) / 2, line = -d * (FX - 36), b = [...this.balls].filter((q) => !q.net && q.away <= 0).sort((p, q) => d * p.x - d * q.x)[0] ?? this.ball, sleep = k.fx.uyku > 0; if (sleep) k.fx.uyku -= TICK;
    const held = this.balls.find((q) => q.owner === k.id); // sahada iki top varken kaleye yakın olan, elindeki olmayabilir
    if (!held) k.hold = 0; else { // topu tutuyor, sonra en boştaki arkadaşına atar
      held.x = k.x + d * 34; held.y = k.y; held.z = 12; k.y += (0 - k.y) * 0.02; if ((k.hold -= TICK) <= 0) { let best = null, top = -9e9; for (const p of this.mates(k.team)) { if (p.out > 0 || p.down > 0) continue; const space = min(400, ...this.mates(1 - k.team).filter((q) => q.out <= 0).map((q) => hypot(q.x - p.x, q.y - p.y))), v = space - abs(hypot(p.x - k.x, p.y - k.y) - 420) * 0.35 + (p.bot ? 0 : 60); if (v > top) { top = v; best = p; } } const a = best ? atan2(best.y + best.vy * 0.3 - k.y, best.x + best.vx * 0.3 - k.x) : d > 0 ? 0 : PI, D = best ? hypot(best.x - k.x, best.y - k.y) : 500; this.free(held, null, cos(a) * clamp(D * 1.3 + 250, 450, 950), sin(a) * clamp(D * 1.3 + 250, 450, 950)); held.z = 14; held.vz = 190; held.last = k.id; held.by = k.team; k.lock = 0.6; this.say('throwout', { side: k.team }); } return;
    }
    k.lock = max(0, k.lock - TICK); const v = hypot(b.vx, b.vy), coming = b.owner === null && b.vx * -d > 150 && v > 300, far = abs(line - b.x), blind = !sleep && this.foggy(k.x, k.y, b.x, b.y); let want = clamp(b.y * (0.24 + 0.34 * clamp(1 - far / 1100, 0, 1)), -half + 30, half - 30), speed = 215;
    if (coming) {
      if (k.seen?.n !== b.n) k.seen = { n: b.n, at: this.t + (blind ? 0.62 : (0.13 + this.rng() * 0.12) / this.grade), err: ((this.rng() + this.rng() - 1) * (20 + v * 0.052) * (blind ? 2.4 : 1)) / this.grade };
      const th = max(0.01, far / max(60, abs(b.vx))), hit = b.y + b.vy * th + (b.spin ? b.spin * v * th * th * 0.36 * sign(b.vx) : 0); if (this.t > k.seen.at && !sleep && abs(hit) < half + 60) { want = clamp(hit + k.seen.err, -half + 4, half - 4); speed = 330; const gap = want - k.y; if (abs(gap) > 30 && th < 0.36 && k.dive <= 0) { k.dive = 0.4; k.dvy = clamp(gap / max(0.1, th), -600, 600) * min(1, this.grade + 0.1); this.say('dive', { side: k.team }); } }
    }
    if (k.dive > 0) { k.dive -= TICK; k.y += k.dvy * TICK; k.dvy *= 0.965; if (k.dive <= 0) k.down = 0.4; } else if (k.down > 0) k.down -= TICK; else if (!sleep) { const gap = want - k.y; k.vy = clamp(gap * 9, -speed, speed); k.y += k.vy * TICK; const out = b.owner === null && v < 380 && hypot(b.x - line, b.y) < 190 && !blind ? clamp(d * (b.x - line), 0, 130) : clamp(26 + (far - 200) * 0.03, 0, 40); k.x += clamp((line + d * out - k.x) * 6, -230, 230) * TICK; }
    k.y = clamp(k.y, -half - 10, half + 10); k.a = atan2(b.y - k.y, b.x - k.x); if (sleep || k.lock > 0) return;
    for (const q of this.balls) {
      if (q.net || q.away > 0 || q.z > BAR + 4 || (q.owner !== null && this.byId.get(q.owner).keeper)) continue; const reach = k.r + BALL + (k.dive > 0 ? 15 : 4), D = hypot(q.x - k.x, q.y - k.y); if (D > reach) continue; const s = hypot(q.vx, q.vy), shooter = q.shot !== null ? this.byId.get(q.shot) : null, danger = q.owner === null && q.vx * -d > 120;
      if (q.owner !== null) { const p = this.byId.get(q.owner); if (p.side === k.team || p.fx.yapisik > 0) continue; p.lock = 0.6; }
      if (q.hot > 0 || (s > 1040 && this.rng() < 0.3 / this.grade)) { q.vx *= 0.82; q.vy += (q.y - k.y) * 6; k.lock = 0.35; this.say('through', { x: q.x, y: q.y }); if (q.hot > 0) k.down = 1; continue; } // elinden kaçtı
      if (s < 800 && k.dive <= 0) { Object.assign(q, { owner: k.id, vx: 0, vy: 0, vz: 0, spin: 0, shot: null, pass: null }); k.hold = 0.75; } else { const out = sign(q.y - k.y || 1); this.free(q, null, d * (170 + this.rng() * 160), out * (210 + this.rng() * 220)); q.vz = 170; q.last = k.id; q.by = k.team; k.lock = 0.3; }
      if (danger && shooter) { this.cheer(k.team, 0.16); this.say('save', { side: k.team, id: shooter.id, x: k.x, y: k.y, held: k.hold > 0 }); this.fire('takilan', shooter); } else this.say('catch', { side: k.team }); return;
    }
  }
}
const idle = () => ({ x: 0, y: 0, a: 0, kick: false, dash: false });
// Panolar: köşeleri yuvarlak dikdörtgen. Dışarı taşan için dışa bakan yön ve taşma
export function fence(x, y, r) {
  const ax = abs(x), ay = abs(y), cx = FX - CUT, cy = FY - CUT; if (ax > cx && ay > cy) { const dx = ax - cx, dy = ay - cy, D = hypot(dx, dy), d = D - (CUT - r); return d > 0 ? { x: (dx / D) * sign(x), y: (dy / D) * sign(y), d } : null; }
  if (ax > FX - r) return { x: sign(x), y: 0, d: ax - FX + r }; if (ay > FY - r) return { x: 0, y: sign(y), d: ay - FY + r }; return null;
}
void RING;
