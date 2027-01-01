// Tek bir turun simülasyonu. Ağdan ve odadan habersizdir, bu yüzden tek başına test edilebilir.
import {
  ARENA_R, BOMB_R, FROST_R, MAX_CHAIN, ROUND_LIMIT, SLIPPER_TIME, TOSS_TIME, arenaRadius,
  F_BOOST, F_DASH, F_HIDE, F_ICE, F_REVERSE, F_SHIELD,
} from '../public/shared.js';
import { SHAPES, margin, onBridge, refuge, route, startAt } from '../public/shapes.js';

export const TICK = 1 / 60;

const BASE_R = 27;
const ACCEL = 1700;
const DAMP = 4.2;
const DASH_SPEED = 620;
const DASH_COOLDOWN = 1.1;
const DASH_TIME = 0.42; // atılış bu süre içinde çarparsa savurur
const KNOCK = 650; // atılarak vurulanın çarpma yönündeki hızı en az bu olur
const SLIDE = 0.2; // vurulan bu süre tutunamaz
const HIT_SPEED = 140; // bundan yavaş temaslar "çarpma" sayılmaz
const MAX_SPEED = 1500;
// Aşırma: yapışan rakipten uzağa basıp atılan, onu üstünden arkasına atar
const TOUCH = 12; // bu kadar yakındaki yapışık sayılır
const TOUCH_LATE = 0.18; // temastan sonra bu kadar geçse de olur
const TOSS_AWAY = 0.35; // basılan yön rakibin tersine en az bu kadar dönük olmalı
const TOSS_PAST = 34; // aşırılan, atanın bu kadar arkasına düşer
const TOSS_SPEED = 400;
const TOSS_BACK = 190; // atan ters yöne, içeri kayar
const BOT_TOSS = 0.027; // kenara itilen bot her adımda bu olasılıkla dener
const CHAIN_DELAY = 0.18; // zincir adımları gözle takip edilebilsin
const MAX_BOMBS = 24;
const MAX_DECOYS = 12;
const MAX_ROPES = 12;
const ROPE_LENGTH = 120; // ip bu boya kadar toplanır
const ROPE_REEL = 260; // saniyede bu kadar kısalır
const MAX_FROST = 80;
const FROST_LIFE = 5;
const SPIN = 0.55; // dönen arenanın hızı, radyan/saniye
const SLAP_R = 150; // terlik indiği yerde bu kadar çevresini iter
const SLAP_BLAME = 1.5; // terlik yiyen bu süre içinde düşerse terlik de yazılır

const len = (x, y) => Math.hypot(x, y);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export class Arena {
  constructor({ players, rules = [], power = 1, shape = 'disc', tossing = true, rng = Math.random }) {
    this.rng = rng;
    this.rules = rules;
    this.power = power; // finalde 2
    this.shape = shape;
    this.tossing = tossing;
    this.spin = shape === 'spin' ? (rng() < 0.5 ? -SPIN : SPIN) : 0;
    this.t = 0;
    this.tick = 0;
    this.radius = ARENA_R * SHAPES[shape].size;
    this.over = false;
    this.order = []; // elenme sırası, kazanan en sonda
    this.falls = []; // { id, killer, rule, at }
    this.events = [];
    this.queue = [];
    this.bombs = [];
    this.decoys = [];
    this.ropes = []; // { a, b, until, length, rule }
    this.frost = []; // yerdeki buz lekeleri: { x, y, until, owner, rule }
    this.slippers = []; // tribünden atılıp havada olanlar: { by, x, y, at }
    this.nextId = 1;
    this.nextLeaderAt = 5;

    const turn = rng() * Math.PI * 2;
    this.players = players.map((p, i) => {
      const { x, y } = startAt(shape, i, players.length, turn, this.radius);
      const home = shape === 'ring' ? { x: 0, y: 0 } : refuge(shape, x, y, this.radius), d = len(home.x - x, home.y - y);
      return makeBody({
        id: p.id, bot: !!p.bot, leader: !!p.leader, last: !!p.last,
        x, y, fx: (home.x - x) / d, fy: (home.y - y) / d,
      });
    });
    this.byId = new Map(this.players.map((p) => [p.id, p]));
  }

  // --- oyuncu girdileri -------------------------------------------------

  setInput(id, x, y) {
    const p = this.byId.get(id);
    if (!p) return;
    const l = len(x, y);
    p.ix = l > 1 ? x / l : x;
    p.iy = l > 1 ? y / l : y;
  }

  pressDash(id) {
    const p = this.byId.get(id);
    if (p?.alive) p.dashBuffer = 0.18; // bekleme bitmeden azıcık erken basılırsa boşa gitmesin
  }

  ghostPush(id, x, y) {
    const g = this.byId.get(id);
    if (!g || g.alive || this.over || g.ghostReady > this.t) return false;
    g.ghostReady = this.t + 1.5;
    this.slippers.push({ by: id, x, y, at: this.t + SLIPPER_TIME });
    this.events.push(['g', id, Math.round(x), Math.round(y)]);
    return true;
  }

  // İtiş, terlik yere inince işler
  updateSlippers() {
    const due = this.slippers.filter((q) => q.at <= this.t);
    if (!due.length) return;
    this.slippers = this.slippers.filter((q) => q.at > this.t);
    for (const { by, x, y } of due) {
      for (const b of this.bodies()) {
        const dx = b.x - x, dy = b.y - y, d = len(dx, dy);
        if (d > SLAP_R) continue;
        const k = (300 * (1 - d / 200)) / Math.sqrt(mass(b)) / (d || 1);
        b.vx += dx * k;
        b.vy += dy * k;
        b.slapped = { by, t: this.t };
      }
    }
  }

  punish(id) {
    const p = this.byId.get(id);
    if (p?.alive) p.reverse = Math.max(p.reverse, 4);
  }

  // --- ana döngü --------------------------------------------------------

  alive() { return this.players.filter((p) => p.alive); }
  margin(b) { return b.air ? 99 : margin(this.shape, b.x, b.y, this.radius); } // boşluğa uzaklık; havadaki düşmez
  bodies() { return [...this.alive().filter((p) => !p.air), ...this.decoys]; } // yerdekiler

  step() {
    this.t += TICK;
    this.tick++;
    if (!this.over) this.radius = arenaRadius(this.t) * SHAPES[this.shape].size;

    for (const p of this.players) if (p.air) this.fly(p);
    for (const b of this.bodies()) this.move(b);
    if (this.spin) this.carry();
    this.pullRopes();
    this.collide();
    this.updateFrost();
    this.updateSlippers();
    this.updateBombs();
    this.updateDecoys();
    if (!this.over) {
      this.checkTriggers();
      this.runQueue();
      this.checkFalls();
    } else for (const p of this.alive()) this.hold(p);
  }

  // Tur bitti: kazanan hızıyla boşluğa kaymaz, kenarda durur
  hold(p) {
    const room = this.margin(p);
    if (room >= 0 || room < -40) return; // süre dolduysa zemin zaten yoktur
    const home = refuge(this.shape, p.x, p.y, this.radius), d = len(home.x - p.x, home.y - p.y) || 1, nx = (home.x - p.x) / d, ny = (home.y - p.y) / d;
    const out = Math.min(0, p.vx * nx + p.vy * ny);
    p.x -= nx * room; p.y -= ny * room;
    p.vx -= nx * out; p.vy -= ny * out;
  }

  // Dönen zemin, üstünde duran bombaları ve buz izlerini de götürür
  carry() {
    const c = Math.cos(this.spin * TICK), s = Math.sin(this.spin * TICK);
    for (const q of [...this.bombs, ...this.frost]) [q.x, q.y] = [q.x * c - q.y * s, q.x * s + q.y * c];
  }

  move(b) {
    if (this.tossing && !b.decoy) {
      if (b.bot && !this.over) this.resist(b);
      const o = b.dashBuffer > 0 && b.dashCd <= 0 && b.slide <= 0 && this.clinging(b);
      if (o) this.toss(b, o);
    }
    if (b.bot || b.decoy) this.think(b);

    const ice = b.ice > 0;
    const sign = b.reverse > 0 ? -1 : 1;
    const dx = b.ix * sign, dy = b.iy * sign;
    if (dx || dy) { const l = len(dx, dy); b.fx = dx / l; b.fy = dy / l; }

    const speed = b.size ** -0.45 * (b.boost > 0 ? 1.3 : 1);
    const loose = b.slide > 0;
    const { grip } = SHAPES[this.shape];
    const accel = (ice ? 760 : ACCEL * grip) * speed * (loose ? 0.35 : 1);
    b.vx += dx * accel * TICK;
    b.vy += dy * accel * TICK;

    if (b.dashBuffer > 0 && b.dashCd <= 0) {
      b.dashBuffer = 0;
      b.dashCd = DASH_COOLDOWN;
      b.dashT = DASH_TIME;
      b.vx += b.fx * DASH_SPEED;
      b.vy += b.fy * DASH_SPEED;
      this.events.push(['d', b.id]);
      if (!b.decoy) this.fire('dash', b);
    }

    const k = Math.exp(-(ice ? 1.2 : (loose ? 1.6 : DAMP) * grip) * TICK);
    // Sürtünme zemine göredir: dönen arena üstündekini sürükler, buzdaki daha az sürüklenir
    const gx = -this.spin * b.y, gy = this.spin * b.x;
    b.vx = gx + (b.vx - gx) * k;
    b.vy = gy + (b.vy - gy) * k;
    const v = len(b.vx, b.vy);
    if (v > MAX_SPEED) { b.vx *= MAX_SPEED / v; b.vy *= MAX_SPEED / v; }
    b.x += b.vx * TICK;
    b.y += b.vy * TICK;

    // büyüklük yavaşça normale döner
    b.size += (1 - b.size) * TICK * 0.16;
    if (Math.abs(b.size - 1) < 0.12) b.sizeRule = null;
    for (const key of ['ice', 'reverse', 'boost', 'slide', 'hide', 'shield', 'frost', 'dashT', 'dashCd', 'dashBuffer']) {
      if (b[key] > 0) b[key] -= TICK;
    }
  }

  // --- aşırma -----------------------------------------------------------

  // Bastığı yönün tersinde ona yapışık duran. Kalkanlı aşırılamaz.
  clinging(b) {
    const s = b.reverse > 0 ? -1 : 1, l = len(b.ix, b.iy), wx = l ? (b.ix / l) * s : b.fx, wy = l ? (b.iy / l) * s : b.fy;
    let best = null, most = TOSS_AWAY;
    for (const [o, at] of b.near) {
      if (this.t - at > TOUCH_LATE || !o.alive || o.air || o.shield > 0) continue;
      const dx = o.x - b.x, dy = o.y - b.y, away = -(dx * wx + dy * wy) / (len(dx, dy) || 1);
      if (away > most) { most = away; best = o; }
    }
    if (best) { b.fx = wx; b.fy = wy; }
    return best;
  }

  toss(b, o) {
    const { fx, fy } = b, k = clamp(Math.sqrt(mass(b) / mass(o)), 0.5, 1.4), far = radius(b) + radius(o) + TOSS_PAST * k;
    b.dashBuffer = 0;
    b.dashCd = DASH_COOLDOWN;
    b.vx = -fx * TOSS_BACK;
    b.vy = -fy * TOSS_BACK;
    o.dashT = o.dashBuffer = 0;
    o.air = { t: 0, by: b, from: [o.x, o.y], to: [b.x + fx * far, b.y + fy * far], vx: fx * TOSS_SPEED * k, vy: fy * TOSS_SPEED * k };
    this.markHit(o, b);
    this.events.push(['a', b.id, o.id, Math.round(b.x), Math.round(b.y)]);
    this.fire('dash', b);
  }

  // Havadaki kimseye çarpmaz, düşmez, bombadan etkilenmez; çarpma yasaları yere konunca işler
  fly(o) {
    const { air } = o, k = Math.min(1, (air.t += TICK) / TOSS_TIME);
    o.x = air.from[0] + (air.to[0] - air.from[0]) * k;
    o.y = air.from[1] + (air.to[1] - air.from[1]) * k;
    if (k < 1) return;
    o.air = null;
    o.vx = air.vx;
    o.vy = air.vy;
    o.slide = SLIDE;
    this.events.push(['y', o.id, Math.round(o.x), Math.round(o.y)]);
    this.fire('hit', air.by);
    this.fire('struck', o);
  }

  collide() {
    const list = this.bodies();
    for (let i = 0; i < list.length; i++) {
      for (let j = i + 1; j < list.length; j++) {
        const a = list[i], b = list[j];
        let dx = b.x - a.x, dy = b.y - a.y;
        let d = len(dx, dy);
        const gap = radius(a) + radius(b) - d;
        if (this.tossing && gap > -TOUCH && !a.decoy && !b.decoy) { a.near.set(b, this.t); b.near.set(a, this.t); }
        if (gap <= 0) continue;
        if (d < 0.01) { const r = this.rng() * 6.28; dx = Math.cos(r); dy = Math.sin(r); d = 1; }
        const nx = dx / d, ny = dy / d;
        const ma = mass(a), mb = mass(b);

        a.x -= nx * gap * (mb / (ma + mb));
        a.y -= ny * gap * (mb / (ma + mb));
        b.x += nx * gap * (ma / (ma + mb));
        b.y += ny * gap * (ma / (ma + mb));

        const toB = a.vx * nx + a.vy * ny;
        const toA = -(b.vx * nx + b.vy * ny);
        const closing = toA + toB;
        if (closing <= 0) continue;
        const [hitter, victim] = toB >= toA ? [a, b] : [b, a];
        if (closing >= HIT_SPEED && victim.shield > 0) {
          this.reflect(hitter, victim, closing, hitter === a ? -nx : nx, hitter === a ? -ny : ny);
          continue;
        }

        // Yavaş temasta sekme yok, böylece itişmek akıcı kalır; hızlı çarpmada seker.
        const bounce = clamp((closing - 200) / 900, 0, 0.6);
        const jImp = ((1 + bounce) * closing) / (1 / ma + 1 / mb);
        // Hızlı gelen taraf hızının bir kısmını korur, yoksa her çarpmada yerinde çakılır.
        const lead = (toB - toA) / closing; // 1: yalnızca a geliyor, -1: yalnızca b geliyor
        const ja = jImp * (1 - 0.5 * clamp(lead, 0, 1));
        const jb = jImp * (1 - 0.5 * clamp(-lead, 0, 1));
        a.vx -= (ja / ma) * nx; a.vy -= (ja / ma) * ny;
        b.vx += (jb / mb) * nx; b.vy += (jb / mb) * ny;
        if (closing < HIT_SPEED) continue;

        // İkisi birden atıldıysa ikisi de savrulur
        const dashA = a.dashT > 0, dashB = b.dashT > 0;
        if (dashA) knock(a, b, nx, ny);
        if (dashB) knock(b, a, -nx, -ny);
        this.markHit(victim, hitter);
        if (Math.min(toA, toB) > HIT_SPEED) this.markHit(hitter, victim);
        this.events.push([
          'h', Math.round(a.x + nx * radius(a)), Math.round(a.y + ny * radius(a)),
          Math.round(closing) + (dashA || dashB ? 600 : 0), hitter.owner ?? hitter.id, victim.id,
        ]);
        if (!hitter.decoy) this.fire('hit', hitter);
        if (!victim.decoy) this.fire('struck', victim);
      }
    }
  }

  // Kalkanlı kişiye çarpan, (nx, ny) yönünde geldiği gibi geri uçar
  reflect(hitter, victim, closing, nx, ny) {
    const speed = Math.max(KNOCK, closing) / Math.sqrt(mass(hitter)) - (hitter.vx * nx + hitter.vy * ny);
    hitter.vx += nx * speed;
    hitter.vy += ny * speed;
    hitter.slide = SLIDE;
    this.markHit(hitter, victim);
    if (!hitter.decoy) this.blame(hitter, victim.shieldRule);
    if (--victim.charges <= 0) victim.shield = 0;
    const x = Math.round(victim.x + nx * radius(victim)), y = Math.round(victim.y + ny * radius(victim));
    this.events.push(['h', x, y, Math.round(closing) + 600, hitter.owner ?? hitter.id, victim.id], ['k', victim.id, x, y]);
    if (!hitter.decoy) this.fire('hit', hitter);
    this.fire('struck', victim);
  }

  // İp gerilince iki ucu birbirine çeker, giderek kısalır
  pullRopes() {
    this.ropes = this.ropes.filter((r) => r.until > this.t && r.a.alive && r.b.alive);
    for (const r of this.ropes) {
      const { a, b } = r;
      r.length = Math.max(ROPE_LENGTH, r.length - ROPE_REEL * TICK);
      const d = len(b.x - a.x, b.y - a.y), over = d - r.length;
      if (over <= 0) continue;
      const nx = (b.x - a.x) / d, ny = (b.y - a.y) / d, ma = mass(a), mb = mass(b);
      const shift = over * 0.3 / (ma + mb);
      a.x += nx * shift * mb; a.y += ny * shift * mb;
      b.x -= nx * shift * ma; b.y -= ny * shift * ma;
      const apart = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
      if (apart > 0) {
        const j = apart / (1 / ma + 1 / mb);
        a.vx += (j / ma) * nx; a.vy += (j / ma) * ny;
        b.vx -= (j / mb) * nx; b.vy -= (j / mb) * ny;
      }
      this.blame(a, r.rule);
      this.blame(b, r.rule);
    }
  }

  // Buz izi bırakan ilerledikçe leke damlatır; kendisi dışında basan kayar
  updateFrost() {
    this.frost = this.frost.filter((f) => f.until > this.t);
    for (const p of this.alive()) {
      if (p.air || p.frost <= 0 || (p.dropped && len(p.x - p.dropped.x, p.y - p.dropped.y) < FROST_R * 0.9)) continue;
      if (this.frost.length >= MAX_FROST) this.frost.shift();
      p.dropped = { x: p.x, y: p.y, until: this.t + FROST_LIFE, owner: p.id, rule: p.frostRule };
      this.frost.push(p.dropped);
      this.events.push(['z', Math.round(p.x), Math.round(p.y), FROST_LIFE * 1000]);
    }
    if (!this.frost.length) return;
    for (const b of this.bodies()) {
      const f = this.frost.find((q) => q.owner !== (b.owner ?? b.id) && len(b.x - q.x, b.y - q.y) < FROST_R + 10);
      if (!f) continue;
      b.ice = Math.max(b.ice, 0.6);
      if (!b.decoy) this.blame(b, f.rule);
    }
  }

  markHit(victim, hitter) {
    if (victim.decoy) return;
    if (hitter.decoy) this.blame(victim, hitter.rule);
    else victim.lastHit = { by: hitter.id, t: this.t };
  }

  updateBombs() {
    const due = this.bombs.filter((b) => b.at <= this.t);
    if (!due.length) return;
    this.bombs = this.bombs.filter((b) => b.at > this.t);
    for (const bomb of due) {
      this.events.push(['x', Math.round(bomb.x), Math.round(bomb.y)]);
      for (const b of this.bodies()) {
        let dx = b.x - bomb.x, dy = b.y - bomb.y;
        let d = len(dx, dy);
        const reach = BOMB_R + radius(b) * 0.6;
        if (d > reach) continue;
        if (d < 1) { const r = this.rng() * 6.28; dx = Math.cos(r); dy = Math.sin(r); d = 1; }
        const push = (820 * this.power * (1 - 0.55 * (d / reach))) / Math.sqrt(mass(b));
        b.vx += (dx / d) * push;
        b.vy += (dy / d) * push;
        if (b.decoy) continue;
        this.blame(b, bomb.rule);
        if (bomb.owner !== b.id) b.lastHit = { by: bomb.owner, t: this.t };
        this.fire('blasted', b, bomb.depth + 1);
      }
    }
  }

  updateDecoys() {
    this.decoys = this.decoys.filter((d) => {
      if (d.until > this.t && this.margin(d) >= 0) return true;
      this.events.push(['v', Math.round(d.x), Math.round(d.y), d.owner]);
      return false;
    });
  }

  checkTriggers() {
    const { edge, center } = SHAPES[this.shape];
    for (const p of this.alive()) {
      if (p.air) continue;
      const idle = !p.ix && !p.iy && len(p.vx + this.spin * p.y, p.vy - this.spin * p.x) < 40;
      p.stillT = idle ? p.stillT + TICK : 0;
      if (p.stillT >= 2) { p.stillT = 0; this.fire('still', p); }

      const d = len(p.x, p.y), room = this.margin(p);
      if (!p.nearEdge && room < this.radius * edge) {
        p.nearEdge = true;
        this.fire('edge', p);
      } else if (p.nearEdge && room > this.radius * (edge + 0.06)) {
        p.nearEdge = false;
      }
      if (!p.inCenter && d < this.radius * center) {
        p.inCenter = true;
        this.fire('center', p);
      } else if (p.inCenter && d > this.radius * (center + 0.05)) {
        p.inCenter = false;
      }
    }
    if (this.t >= this.nextLeaderAt) {
      this.nextLeaderAt += 5;
      for (const p of this.alive()) {
        if (p.leader) this.fire('leader', p);
        if (p.last) this.fire('last', p);
      }
    }
  }

  checkFalls() {
    const out = this.alive()
      .map((p) => ({ p, room: this.margin(p) }))
      .filter(({ room }) => room < 0 || this.t >= ROUND_LIMIT)
      .sort((a, b) => a.room - b.room); // aynı anda düşenlerde zemine yakın olan kazançlı
    for (const { p } of out) {
      if (this.alive().length <= 1) break;
      this.eliminate(p);
    }
    const left = this.alive();
    if (left.length <= 1) {
      this.over = true;
      if (left[0]) this.order.push(left[0].id);
      this.queue = [];
      this.bombs = [];
      this.ropes = [];
    }
  }

  eliminate(p) {
    p.alive = false;
    this.order.push(p.id);
    const killer = p.lastHit && this.t - p.lastHit.t < 4 ? this.byId.get(p.lastHit.by) : null;
    let rule = null;
    if (p.lastRule && this.t - p.lastRule.t < 2.5) rule = p.lastRule.rule;
    else if (killer?.sizeRule) rule = killer.sizeRule; // büyüten yasa sayesinde itti
    else if (killer?.hide > 0) rule = killer.hideRule; // görünmeden itti
    // İple bağlı olduğu kişiyi peşinden çeker
    for (const r of this.ropes) {
      const other = r.a === p ? r.b : r.b === p ? r.a : null;
      if (!other?.alive) continue;
      const dx = p.x - other.x, dy = p.y - other.y, k = 430 / Math.sqrt(mass(other)) / (len(dx, dy) || 1);
      other.vx += dx * k;
      other.vy += dy * k;
      this.blame(other, r.rule);
    }
    const slipper = p.slapped && this.t - p.slapped.t < SLAP_BLAME ? p.slapped.by : null;
    const fall = { id: p.id, killer: killer?.id ?? null, rule, at: this.t, slipper };
    this.falls.push(fall);
    this.events.push([
      'f', p.id, Math.round(p.x), Math.round(p.y), fall.killer, rule?.id ?? null,
      Math.round(p.vx), Math.round(p.vy), slipper,
    ]);
    if (killer?.alive) this.fire('kill', killer);
  }

  // --- kurallar ---------------------------------------------------------

  // Bir tetikleyici gerçekleşti. depth: zincirde kaçıncı adımdan geldiği.
  fire(trigger, p, depth = 0) {
    if (this.over || !p.alive || depth >= MAX_CHAIN) return;
    if ((p.cool[trigger] ?? 0) > this.t) return;
    const matching = this.rules.filter((r) => r.who === trigger);
    if (!matching.length) return;
    p.cool[trigger] = this.t + (trigger === 'hit' || trigger === 'struck' ? 0.8 : 0.12);
    for (const rule of matching) {
      this.queue.push({ at: this.t + (depth ? CHAIN_DELAY : 0), rule, p, depth });
    }
  }

  runQueue() {
    if (!this.queue.length) return;
    const ready = (q) => q.at <= this.t && !q.p.air; // havadakinin yasası konunca işler
    const due = this.queue.filter(ready);
    this.queue = this.queue.filter((q) => !ready(q));
    for (const { rule, p, depth } of due) if (p.alive) this.apply(rule, p, depth);
  }

  blame(p, rule) { p.lastRule = { rule, t: this.t }; }

  apply(rule, p, depth) {
    const w = this.power;
    this.events.push(['r', rule.id, p.id, rule.what, depth + 1]);
    switch (rule.what) {
      case 'grow':
        p.size = Math.min(p.size * 1.38 ** w, w > 1 ? 3.5 : 2.7);
        p.sizeRule = rule;
        break;
      case 'shrink':
        p.size = Math.max(p.size * 0.72 ** w, w > 1 ? 0.4 : 0.52);
        p.boost = 4 * w;
        this.blame(p, rule);
        break;
      case 'ice':
        p.ice = 3 * w;
        this.blame(p, rule);
        break;
      case 'reverse':
        p.reverse = 3 * w;
        this.blame(p, rule);
        break;
      case 'bomb':
        if (this.bombs.length < MAX_BOMBS) {
          this.bombs.push({
            id: this.nextId++, x: p.x, y: p.y, at: this.t + 1.5, rule, owner: p.id, depth,
          });
        }
        break;
      case 'pull':
        for (const o of this.alive()) {
          if (o === p || o.air) continue;
          const dx = p.x - o.x, dy = p.y - o.y, d = len(dx, dy) || 1;
          const k = (520 * w) / Math.sqrt(mass(o)) / d;
          o.vx += dx * k;
          o.vy += dy * k;
          this.blame(o, rule);
        }
        break;
      case 'swap': {
        // finalde iki kez: önce en yakınla, sonra ikinci en yakınla
        const near = this.nearest(p, w);
        for (const o of near) {
          this.events.push(['w', p.id, o.id, Math.round(p.x), Math.round(p.y), Math.round(o.x), Math.round(o.y)]);
          for (const key of ['x', 'y', 'vx', 'vy']) [p[key], o[key]] = [o[key], p[key]];
          this.blame(p, rule);
          this.blame(o, rule);
        }
        if (near.length) for (const q of [p, ...near]) this.fire('swapped', q, depth + 1);
        break;
      }
      case 'rope':
        for (const o of this.nearest(p, w)) {
          this.ropes = this.ropes.filter((r) => !((r.a === p && r.b === o) || (r.a === o && r.b === p)));
          if (this.ropes.length >= MAX_ROPES) this.ropes.shift();
          this.ropes.push({ a: p, b: o, until: this.t + 4 * w, length: Math.max(ROPE_LENGTH, len(o.x - p.x, o.y - p.y)), rule });
        }
        break;
      case 'hide':
        p.hide = 4 * w;
        p.hideRule = rule;
        break;
      case 'trail':
        p.frost = 4 * w;
        p.frostRule = rule;
        break;
      case 'shield':
        p.shield = 8;
        p.charges = w;
        p.shieldRule = rule;
        break;
      case 'decoy':
        for (let i = 0; i < w; i++) {
          if (this.decoys.length >= MAX_DECOYS) break;
          if (this.decoys.filter((d) => d.owner === p.id).length >= 3) break;
          const a = this.rng() * Math.PI * 2;
          this.decoys.push(makeBody({
            id: `k${this.nextId++}`, decoy: true, owner: p.id, rule, until: this.t + 6,
            x: p.x + Math.cos(a) * 45, y: p.y + Math.sin(a) * 45,
            vx: Math.cos(a) * 250, vy: Math.sin(a) * 250, size: p.size,
          }));
        }
        break;
    }
  }

  nearest(p, n) {
    return this.alive().filter((o) => o !== p && !o.air)
      .sort((a, b) => len(a.x - p.x, a.y - p.y) - len(b.x - p.x, b.y - p.y))
      .slice(0, n);
  }

  // --- botlar ve sahte kopyalar ------------------------------------------

  // Kenara itilen bot, iteni arada bir aşırır
  resist(b) {
    if (b.dashCd > 0 || b.slide > 0 || b.reverse > 0 || this.margin(b) > 115 || this.rng() > BOT_TOSS) return;
    for (const [o, at] of b.near) {
      const dx = b.x - o.x, dy = b.y - o.y, d = len(dx, dy) || 1;
      if (this.t - at > 0.04 || !o.alive || o.air || o.shield > 0 || this.margin(o) < this.margin(b)) continue;
      Object.assign(b, { ix: dx / d, iy: dy / d, dashBuffer: 0.05, thinkAt: this.t + 0.12 });
      return;
    }
  }

  think(b) {
    if (b.thinkAt > this.t) return;
    b.thinkAt = this.t + 0.12 + this.rng() * 0.16;
    if (this.over) { b.ix = Math.cos(this.t * 5); b.iy = Math.sin(this.t * 5); return; }

    const { shape, radius: R } = this;
    const here = this.margin(b), ahead = b.ice > 0 ? 0.6 : 0.25;
    const soon = { x: b.x + b.vx * ahead, y: b.y + b.vy * ahead };
    const care = (SHAPES[shape].edge > 0.2 ? 0.28 : 0.14) * R;
    const crossing = onBridge(shape, b.x, b.y, R) && onBridge(shape, 0, soon.y, R);
    const safe = refuge(shape, b.x, b.y, R);
    let tx = 0, ty = 0;
    if (!crossing && Math.min(here, this.margin(soon)) < care) {
      tx = safe.x - b.x; ty = safe.y - b.y;
    } else {
      let best = null, bd = Infinity;
      for (const o of this.alive()) {
        if (o === b || o.id === b.owner) continue;
        const od = len(o.x - b.x, o.y - b.y);
        if (o.hide > 0 && od > 130) continue; // görünmeyeni ancak yakınındayken fark eder
        if (od < bd) { bd = od; best = o; }
      }
      if (best) {
        const via = route(shape, b, best, R);
        tx = via.x - b.x; ty = via.y - b.y;
        const outward = this.margin(best) < here + 30;
        if (bd < 190 && outward && via === best && this.rng() < 0.4) b.dashBuffer = 0.1;
      }
    }
    // hayattaki bombadan uzaklaş
    for (const m of this.bombs) {
      const md = len(b.x - m.x, b.y - m.y);
      if (md < BOMB_R && here > care) { tx = b.x - m.x; ty = b.y - m.y; }
    }
    const a = Math.atan2(ty, tx) + (this.rng() - 0.5) * 0.9;
    const go = this.rng() < 0.93 ? 1 : 0;
    // ters kontrole insan gibi biraz geç uyum sağla
    if (b.reverse <= 0) b.adaptAt = this.t + 0.5 + this.rng() * 0.5;
    const flip = b.reverse > 0 && this.t > b.adaptAt ? -1 : 1;
    b.ix = Math.cos(a) * go * flip;
    b.iy = Math.sin(a) * go * flip;
  }

  // --- ağ için özet ------------------------------------------------------

  snapshot() {
    const r = Math.round, fine = (v) => Math.round(v * 10) / 10; // konumlar onda bir hassasiyetle
    const events = this.events;
    this.events = [];
    return {
      t: 's',
      n: r(this.t * 1000),
      R: r(this.radius),
      p: this.alive().map((p) => [
        p.id, fine(p.x), fine(p.y), r(radius(p)),
        (p.ice > 0 ? F_ICE : 0) | (p.reverse > 0 ? F_REVERSE : 0)
          | (p.boost > 0 ? F_BOOST : 0) | (p.dashT > 0 ? F_DASH : 0)
          | (p.hide > 0 ? F_HIDE : 0) | (p.shield > 0 ? F_SHIELD : 0),
        Math.max(0, r((p.dashCd / DASH_COOLDOWN) * 100)),
      ]),
      d: this.decoys.map((d) => [d.id, d.owner, fine(d.x), fine(d.y), r(radius(d))]),
      b: this.bombs.map((b) => [b.id, r(b.x), r(b.y), r((b.at - this.t) * 1000)]),
      i: this.ropes.map((q) => [q.a.id, q.b.id]),
      e: events,
    };
  }
}

function makeBody(props) {
  return {
    x: 0, y: 0, vx: 0, vy: 0, fx: 1, fy: 0, ix: 0, iy: 0,
    size: 1, sizeRule: null, ice: 0, reverse: 0, boost: 0, slide: 0,
    hide: 0, hideRule: null, shield: 0, charges: 0, shieldRule: null, frost: 0, frostRule: null, dropped: null,
    dashT: 0, dashCd: 0, dashBuffer: 0, stillT: 0, nearEdge: false, inCenter: false,
    air: null, near: new Map(), // near: en son değdikleri ve ne zaman
    alive: true, lastHit: null, lastRule: null, slapped: null, cool: {}, ghostReady: 0, thinkAt: 0, adaptAt: 0,
    ...props,
  };
}

const radius = (b) => BASE_R * b.size;
const mass = (b) => b.size * b.size;

// Atılan, çarptığını (nx, ny) yönünde savurur. Ağır olan zor savrulur.
function knock(from, to, nx, ny) {
  const want = KNOCK * clamp(Math.sqrt(mass(from) / mass(to)), 0.45, 1.5);
  const add = want - (to.vx * nx + to.vy * ny);
  if (add > 0) { to.vx += nx * add; to.vy += ny * add; }
  to.slide = SLIDE;
}
