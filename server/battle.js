// PvP Arena'da tek bir turun simülasyonu. Ağdan ve odadan habersizdir.
import { MAX_CHAIN, F_BOOST, F_DASH, F_HIDE, F_REVERSE, F_SHIELD } from '../public/shared.js';
import { clear, loadMap, pushOut } from '../public/maps.js';
import {
  B_FLASH, B_FRAG, B_SMOKE, F_BOUNCE, F_JAM, F_RELOAD, F_REVEAL, FRAG_R, GUNS, LAW_BOMB_R, NADES, SMOKE_R, STEP, VISION, ZONE_END, ZONE_START,
  advance, aimOf, angleOf, fly, makeBullet, pellets, radiusOf, ticks, zoneRadius,
} from '../public/pvp.js';
import { think, wander } from './battle-bots.js';

const MAX_BACK = 15; // adım: ateş eden, hedefi en çok 250 ms geçmişte vurabilir
const PAST = 24; // tutulan geçmiş konum
const RAM = 35; // atılarak çarpmanın hasarı
const MAX_BOMBS = 24;
const MAX_DECOYS = 12;
const MAX_SMOKES = 12;
const CHAIN_DELAY = 0.18;
const HEARING = 1500; // görülmeyen silah sesi buradan duyulur
const LOW = 35;
const IDLE_AFTER = ticks(0.5); // girdisi kesilen oyuncuyu sunucu durdurur

const { hypot, cos, sin, atan2, PI } = Math;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export class Battle {
  // players: { id, team, bot, rich, kit: { gun, armor, frag, smoke, flash } }
  constructor({ players, rules = [], power = 1, map = 'adliye', rng = Math.random }) {
    this.map = loadMap(map);
    this.rules = rules;
    this.power = power;
    this.rng = rng;
    this.tick = 0;
    this.t = 0;
    this.over = false;
    this.winner = null; // kazanan takım
    this.order = [];
    this.falls = []; // { id, killer, rule, how, at }
    this.said = []; // bu karede yollanacak olaylar: { e, x, y, to }
    this.queue = [];
    this.bullets = [];
    this.nades = [];
    this.bombs = [];
    this.smokes = [];
    this.decoys = [];
    this.nextId = 1;
    this.zone = zoneRadius(0, this.map);
    this.seen = [new Set(), new Set()];
    this.rumors = [new Map(), new Map()]; // takımın düşmanı en son gördüğü ya da duyduğu yer
    const spots = this.map.spawns.map((s) => shuffle([...s], rng));
    this.players = players.map((p) => {
      const at = spots[p.team].pop() ?? this.map.spawns[p.team][0];
      const b = makeFighter({ id: p.id, team: p.team, bot: !!p.bot, rich: !!p.rich, x: at.x, y: at.y, aim: aimOf(atan2(-at.y, -at.x)) });
      equip(b, p.kit);
      return b;
    });
    this.byId = new Map(this.players.map((p) => [p.id, p]));
    this.look();
  }

  alive() { return this.players.filter((p) => p.alive); }
  squad(team) { return this.players.filter((p) => p.alive && p.team === team); }
  equip(id, kit) { const p = this.byId.get(id); if (p) equip(p, kit); }

  // --- girdiler -------------------------------------------------------------

  // k: ilk adımın numarası, v: oyuncunun o an ekranında gördüğü sunucu zamanı (ms), list: [x, y, aim, bits, uzaklık]
  command(id, k, v, list) {
    const p = this.byId.get(id);
    if (!p || !Number.isInteger(k) || k < 0 || k > 4e9 || !Array.isArray(list)) return;
    p.heard = this.tick;
    p.stand = false; // girdisi gelen, yerini bottan geri alır
    list.slice(0, 10).forEach((c, i) => {
      if (k + i <= p.queued || !Array.isArray(c) || c.length < 4 || !c.slice(0, 4).every(Number.isFinite)) return;
      const l = Math.max(1, hypot(c[0], c[1]));
      p.queued = k + i;
      p.inbox.push({
        n: k + i, x: c[0] / l, y: c[1] / l, aim: c[2] & 65535, bits: c[3] & 127,
        far: Number.isFinite(c[4]) ? clamp(c[4], 90, 760) : 420, seen: Number.isFinite(v) ? v : null,
      });
    });
    if (p.inbox.length > 24) p.inbox.splice(0, p.inbox.length - 24);
  }

  setInput(id) { const p = this.byId.get(id); if (p) { p.inbox = []; p.heard = -IDLE_AFTER; p.stand = true; } } // bağlantı koptu: dönene kadar yerine bot oynar
  punish(id) { const p = this.byId.get(id); if (p?.alive) p.reverse = Math.max(p.reverse, ticks(4)); }

  // --- ana döngü --------------------------------------------------------------

  step() {
    this.tick++;
    this.t = this.tick * STEP;
    if (!this.over) this.zone = zoneRadius(this.t, this.map);
    const before = this.over ? null : [0, 1].map((team) => this.squad(team).reduce((s, p) => s + p.hp, 0));

    for (const p of this.alive()) this.live(p);
    for (const d of this.decoys) { this.age(d); advance(d, { ...wander(this, d), n: this.tick }, this.map); }
    this.decoys = this.decoys.filter((d) => {
      if (d.until > this.t && d.hp > 0) return true;
      this.say(['v', Math.round(d.x), Math.round(d.y), d.owner], d);
      return false;
    });
    this.collide();
    for (const b of this.bodies()) { b.past.unshift({ x: b.x, y: b.y }); if (b.past.length > PAST) b.past.pop(); }
    this.moveBullets();
    this.moveNades();
    this.blowBombs();
    this.smokes = this.smokes.filter((s) => s.until > this.t);
    if (!this.over) {
      this.flood();
      this.checkTriggers();
      this.runQueue();
      this.checkOver(before);
    }
    this.look();
  }

  bodies() { return [...this.alive(), ...this.decoys]; }

  age(b) {
    for (const key of ['reverse', 'boost', 'jam', 'bounce', 'hide', 'shield', 'reveal', 'flash', 'odd']) if (b[key] > 0) b[key]--;
    if (b.size !== 1 && b.odd <= 0) {
      b.size = 1;
      b.maxHp = 100;
      b.hp = Math.min(b.hp, 100);
    }
  }

  // Oyuncunun sıradaki girdisini işler. Bağlantı dalgalanınca biriken girdiler ikişer ikişer eritilir.
  live(p) {
    this.age(p);
    if (p.bot || p.stand) return this.act(p, think(this, p));
    p.credit = Math.min(15, p.credit + 1);
    let n = p.inbox.length > 4 ? 2 : 1;
    if (!p.inbox.length) {
      if (this.tick - p.heard > IDLE_AFTER) advance(p, { n: 0, x: 0, y: 0, aim: p.aim, bits: 0 }, this.map);
      return;
    }
    for (; n > 0 && p.inbox.length && p.credit >= 1 && p.alive; n--) {
      p.credit--;
      const cmd = p.inbox.shift();
      p.ack = cmd.n;
      this.act(p, cmd);
    }
  }

  act(p, cmd) {
    const did = advance(p, cmd, this.map);
    p.stillT = !cmd.x && !cmd.y && hypot(p.vx, p.vy) < 40 ? p.stillT + 1 : 0;
    if (did.dash) { this.say(['d', p.id], p); this.fire('dash', p); }
    if (did.reload) { this.say(['l', p.id], p); this.fire('reload', p); }
    if (did.shot) this.shoot(p, cmd);
    if (cmd.bits & (B_FRAG | B_SMOKE | B_FLASH)) this.toss(p, cmd);
  }

  // --- silahlar ----------------------------------------------------------------

  shoot(p, cmd) {
    const back = cmd.seen === null || cmd.seen === undefined ? 0 : clamp(this.tick - (cmd.seen / 1000) / STEP, 0, MAX_BACK);
    const gun = GUN(p);
    p.shots++;
    p.loud = this.tick;
    const volley = { landed: false };
    for (const a of pellets(p, cmd.n)) {
      const q = makeBullet(p, a, this.map);
      if (!q) continue;
      this.bullets.push({ ...q, id: this.nextId++ % 65536, owner: p.id, team: p.team, back, volley, weak: p.size < 0.9 ? 0.7 : 1, rule: p.bounce > 0 ? p.bounceRule : null });
    }
    this.say(['b', p.id, Math.round(p.x), Math.round(p.y), gun.index], p, { loud: true });
    this.rumor(1 - p.team, p);
  }

  moveBullets() {
    for (const q of this.bullets) {
      const { x, y, dx, dy } = q, d = fly(q, this.map);
      let best = null, near = d;
      for (const b of this.bodies()) {
        if (b.team === q.team) continue;
        const at = b.past[Math.min(b.past.length - 1, Math.round(q.back))] ?? b;
        const along = clamp((at.x - x) * dx + (at.y - y) * dy, 0, d);
        const gap = radiusOf(b) + 3, off = hypot(x + dx * along - at.x, y + dy * along - at.y);
        if (off > gap) continue;
        const enter = Math.max(0, along - Math.sqrt(gap * gap - off * off));
        if (enter <= near) { near = enter; best = b; }
      }
      if (!best) continue;
      q.x = x + dx * near; q.y = y + dy * near;
      if (best.shield > 0) { this.reflect(q, best, dx, dy); continue; }
      q.dead = true;
      if (best.decoy) { best.hp -= 40; this.say(['h', Math.round(q.x), Math.round(q.y), best.owner, q.owner, 0, aimOf(atan2(dy, dx))], q); continue; }
      const gun = GUNS[q.gun], worn = clamp((q.gone / gun.range - 0.6) / 0.4, 0, 1); // uzakta yarıya iner
      if (!q.volley.landed) { q.volley.landed = true; const s = this.byId.get(q.owner); if (s) s.hits++; }
      this.hurt(best, gun.damage * q.weak * (1 - 0.5 * worn), { by: q.owner, how: q.gun, rule: q.rule, x: q.x, y: q.y, dx, dy });
    }
    this.bullets = this.bullets.filter((q) => !q.dead);
  }

  // Kalkan mermiyi geldiği yere yollar; artık kalkanlının mermisidir
  reflect(q, b, dx, dy) {
    const a = atan2(-dy, -dx) + (this.rng() - 0.5) * 0.12;
    Object.assign(q, { dx: cos(a), dy: sin(a), owner: b.owner ?? b.id, team: b.team, back: 0, dead: false, rule: b.shieldRule, gone: 0, left: GUNS[q.gun].range, volley: { landed: true }, mirrored: true });
    q.x += q.dx * 6; q.y += q.dy * 6;
    this.say(['k', b.id, Math.round(q.x), Math.round(q.y)], q);
  }

  toss(p, cmd) {
    const kind = cmd.bits & B_FRAG ? 0 : cmd.bits & B_SMOKE ? 1 : 2;
    if (!(p.nades & (1 << kind)) || p.tossAt > this.tick) return;
    p.nades &= ~(1 << kind);
    p.tossAt = this.tick + ticks(0.4);
    const a = angleOf(cmd.aim), fuse = kind ? 1 : 1.25, drag = 1.6;
    const v = (cmd.far ?? 420) * drag / (1 - Math.exp(-drag * fuse));
    this.nades.push({ id: this.nextId++ % 65536, kind, x: p.x, y: p.y, vx: cos(a) * v, vy: sin(a) * v, drag, at: this.t + fuse, by: p.id, team: p.team });
    this.say(['t', p.id], p);
    this.fire('thrower', p);
  }

  moveNades() {
    for (const g of this.nades) {
      const k = Math.exp(-g.drag * STEP);
      g.vx *= k; g.vy *= k;
      for (let i = 0; i < 2; i++) { // hızlı bomba duvarı delip geçmesin
        g.x += g.vx * STEP / 2; g.y += g.vy * STEP / 2;
        const wall = pushOut(this.map, g, 9);
        if (!wall) continue;
        const l = hypot(wall.x, wall.y) || 1, nx = wall.x / l, ny = wall.y / l, into = g.vx * nx + g.vy * ny;
        if (into < 0) { g.vx -= 1.6 * into * nx; g.vy -= 1.6 * into * ny; }
      }
      if (g.at > this.t) continue;
      if (g.kind === 0) this.boom(g, FRAG_R, 95, { by: g.by, team: g.team, how: 'frag' });
      else if (g.kind === 1) this.smoke(g.x, g.y, SMOKE_R, 9);
      else this.dazzle(g);
    }
    this.nades = this.nades.filter((g) => g.at > this.t);
  }

  smoke(x, y, r, seconds) {
    if (this.smokes.length >= MAX_SMOKES) this.smokes.shift();
    this.smokes.push({ x, y, r, born: this.t, until: this.t + seconds });
    this.say(['s', Math.round(x), Math.round(y)], { x, y });
  }

  dazzle(g) {
    this.say(['q', Math.round(g.x), Math.round(g.y)], g, { loud: true });
    for (const p of this.alive()) {
      const d = hypot(p.x - g.x, p.y - g.y);
      if (d > 850 || !this.sight(g.x, g.y, p.x, p.y)) continue;
      const off = Math.abs(turn(atan2(g.y - p.y, g.x - p.x) - angleOf(p.aim)));
      p.flash = Math.max(p.flash, ticks(2.6 * (1 - d / 1100) * (off < 1.7 ? 1 : 0.35)));
    }
  }

  blowBombs() {
    const due = this.bombs.filter((b) => b.at <= this.t);
    if (!due.length) return;
    this.bombs = this.bombs.filter((b) => b.at > this.t);
    for (const b of due) this.boom(b, LAW_BOMB_R, 55 * this.power, { by: b.owner, how: 'law', rule: b.rule, depth: b.depth });
  }

  // team verilirse o takım, atan hariç, zarar görmez
  boom(at, R, damage, { by, team = null, how, rule = null, depth = 0 }) {
    this.say(['x', Math.round(at.x), Math.round(at.y), R], at, { loud: true });
    for (const b of this.bodies()) {
      let dx = b.x - at.x, dy = b.y - at.y, d = hypot(dx, dy);
      if (d > R + radiusOf(b) * 0.5 || (team === b.team && b.id !== by && !b.decoy)) continue;
      if (!clear(this.map, at.x, at.y, b.x, b.y)) continue;
      if (d < 1) { const a = this.rng() * PI * 2; dx = cos(a); dy = sin(a); d = 1; }
      const near = 1 - 0.7 * Math.min(1, d / R);
      b.vx += (dx / d) * 620 * near; b.vy += (dy / d) * 620 * near;
      b.slide = ticks(0.35);
      if (b.decoy) { b.hp = 0; continue; }
      this.hurt(b, damage * near, { by, how, rule, x: b.x, y: b.y, dx: dx / d, dy: dy / d });
      this.fire('blasted', b, depth + 1);
    }
  }

  // --- can ---------------------------------------------------------------------

  hurt(p, amount, { by = null, how, rule = null, x = p.x, y = p.y, dx = 0, dy = 0 }) {
    if (this.over || !p.alive) return;
    const soak = how === 'zone' ? 0 : Math.min(p.armor, amount * 0.5);
    p.armor -= soak;
    p.hp -= amount - soak;
    const foe = this.byId.get(by);
    if (foe && foe.team !== p.team) { p.lastHit = { by, t: this.t }; foe.dealt += Math.min(amount, amount + p.hp); }
    if (rule) this.blame(p, rule);
    if (how !== 'zone') this.say(['h', Math.round(x), Math.round(y), p.id, by, Math.round(amount - soak), aimOf(atan2(dy, dx))], p, { to: by });
    if (p.hp <= 0) return this.eliminate(p, by, how, rule);
    if (how === 'zone') return;
    this.fire('shot', p);
    if (foe && foe.team !== p.team) this.fire('hitter', foe);
    if (p.hp < LOW && !p.low) { p.low = true; this.fire('hurt', p); }
  }

  eliminate(p, by, how, rule) {
    p.alive = false;
    p.hp = 0;
    this.order.push(p.id);
    let killer = this.byId.get(by);
    if ((!killer || killer.team === p.team) && p.lastHit && this.t - p.lastHit.t < 5) killer = this.byId.get(p.lastHit.by);
    if (killer?.team === p.team) killer = null;
    // Yasanın payı: doğrudan öldürdü, kurbanı az önce etkiledi ya da vurana güç verdi
    let law = rule;
    if (!law && p.lastRule && this.t - p.lastRule.t < 2.5) law = p.lastRule.rule;
    if (!law && killer?.hide > 0) law = killer.hideRule;
    this.falls.push({ id: p.id, killer: killer?.id ?? null, by, rule: law, how, at: this.t });
    this.said.push({ e: ['f', p.id, Math.round(p.x), Math.round(p.y), killer?.id ?? null, law?.id ?? null, how, Math.round(p.vx), Math.round(p.vy)] });
    if (killer?.alive) this.fire('kill', killer);
  }

  flood() {
    if (this.t < ZONE_START || this.tick % 30) return;
    // Can dolduran yasalar turu uzatamasın diye, alan kapandıktan sonra hızla ağırlaşır
    const bite = 5 + (this.t - ZONE_START) / 3 + Math.max(0, this.t - ZONE_END) * 3;
    for (const p of this.alive()) if (hypot(p.x, p.y) > this.zone) this.hurt(p, bite, { how: 'zone' });
  }

  // before: adımın başındaki toplam canlar. İki takım aynı anda biterse canı çok olan kazanır.
  checkOver(before) {
    const left = [this.squad(0).length, this.squad(1).length];
    if (left[0] && left[1]) return;
    this.over = true;
    this.queue = [];
    this.bombs = [];
    this.nades = [];
    this.winner = left[0] ? 0 : left[1] ? 1 : before[0] === before[1] ? Number(this.rng() < 0.5) : Number(before[1] > before[0]);
  }

  collide() {
    const list = this.bodies();
    for (let i = 0; i < list.length; i++) {
      for (let j = i + 1; j < list.length; j++) {
        const a = list[i], b = list[j];
        let dx = b.x - a.x, dy = b.y - a.y, d = hypot(dx, dy);
        const gap = radiusOf(a) + radiusOf(b) - d;
        if (gap <= 0) continue;
        if (d < 0.01) { dx = 1; dy = 0; d = 1; }
        const nx = dx / d, ny = dy / d;
        a.x -= nx * gap / 2; a.y -= ny * gap / 2;
        b.x += nx * gap / 2; b.y += ny * gap / 2;
        pushOut(this.map, a, radiusOf(a));
        pushOut(this.map, b, radiusOf(b));
        if (a.team === b.team) continue;
        for (const [from, to, sx, sy] of [[a, b, nx, ny], [b, a, -nx, -ny]]) {
          if (from.dashT <= 0 || from.decoy) continue;
          from.dashT = 0;
          to.vx += sx * 700; to.vy += sy * 700;
          to.slide = ticks(0.25);
          if (to.decoy) to.hp = 0;
          else this.hurt(to, RAM, { by: from.id, how: 'dash', dx: sx, dy: sy });
        }
      }
    }
  }

  // --- görüş -------------------------------------------------------------------

  // İki nokta arasında duvar ya da sis var mı? Sisin içindeyken burnunun dibi görünür.
  sight(ax, ay, bx, by) {
    const d = hypot(bx - ax, by - ay);
    if (d < 1) return true;
    const ux = (bx - ax) / d, uy = (by - ay) / d;
    if (d > 110) {
      for (const s of this.smokes) {
        const along = clamp((s.x - ax) * ux + (s.y - ay) * uy, 0, d);
        if (hypot(ax + ux * along - s.x, ay + uy * along - s.y) < s.r * 0.85 * Math.min(1, (this.t - s.born) * 4)) return false;
      }
    }
    return clear(this.map, ax, ay, bx, by);
  }

  // p, b'yi görüyor mu? Bir kenarı görünse yeter.
  spots(p, b) {
    const d = hypot(b.x - p.x, b.y - p.y);
    if (d > VISION) return false;
    if (this.sight(p.x, p.y, b.x, b.y)) return true;
    const r = radiusOf(b) * 0.8, ox = (-(b.y - p.y) / d) * r, oy = ((b.x - p.x) / d) * r;
    return this.sight(p.x, p.y, b.x + ox, b.y + oy) || this.sight(p.x, p.y, b.x - ox, b.y - oy);
  }

  look() {
    for (const team of [0, 1]) {
      const eyes = this.squad(team), seen = new Set();
      for (const b of this.bodies()) {
        if (b.team !== team && (b.reveal > 0 || eyes.some((p) => this.spots(p, b)))) seen.add(b);
      }
      this.seen[team] = seen;
      for (const b of seen) if (!b.hide) this.rumor(team, b, 0);
    }
  }

  sees(team, x, y) { return this.over || this.squad(team).some((p) => hypot(x - p.x, y - p.y) < VISION + 60 && this.sight(p.x, p.y, x, y)); }

  rumor(team, b, blur = 130) {
    this.rumors[team].set(b.id, { x: b.x + (this.rng() - 0.5) * blur, y: b.y + (this.rng() - 0.5) * blur, at: this.t });
  }

  // --- yasalar -------------------------------------------------------------------

  checkTriggers() {
    const every = (s) => this.tick % ticks(s) === 0;
    for (const p of this.alive()) {
      if (p.stillT >= ticks(3)) { p.stillT = 0; this.fire('still', p); }
      if (p.hp >= LOW + 10) p.low = false;
      if (p.rich && every(7)) this.fire('rich', p);
      if (every(6) && this.squad(p.team).length === 1) this.fire('alone', p);
    }
  }

  // Bir tetikleyici gerçekleşti. depth: zincirde kaçıncı adımdan geldiği.
  fire(trigger, p, depth = 0) {
    if (this.over || !p.alive || p.decoy || depth >= MAX_CHAIN || (p.wait[trigger] ?? 0) > this.t) return;
    const matching = this.rules.filter((r) => r.who === trigger);
    if (!matching.length) return;
    p.wait[trigger] = this.t + (trigger === 'shot' || trigger === 'hitter' ? 1 : 0.12);
    for (const rule of matching) this.queue.push({ at: this.t + (depth ? CHAIN_DELAY : 0), rule, p, depth });
  }

  runQueue() {
    if (!this.queue.length) return;
    const due = this.queue.filter((q) => q.at <= this.t);
    this.queue = this.queue.filter((q) => q.at > this.t);
    for (const { rule, p, depth } of due) if (p.alive) this.apply(rule, p, depth);
  }

  blame(p, rule) { p.lastRule = { rule, t: this.t }; }

  apply(rule, p, depth) {
    const w = this.power;
    this.said.push({ e: ['r', rule.id, p.id, rule.what, depth + 1] });
    switch (rule.what) {
      case 'grow':
        p.size = w > 1 ? 1.6 : 1.4;
        p.odd = ticks(8);
        p.maxHp = 100 + 50 * w;
        p.hp = Math.min(p.maxHp, p.hp + 40 * w);
        p.boost = 0;
        this.blame(p, rule);
        break;
      case 'shrink':
        p.size = w > 1 ? 0.5 : 0.65;
        p.odd = p.boost = ticks(4);
        this.blame(p, rule);
        break;
      case 'swap': {
        const near = this.nearest(p, w);
        for (const o of near) {
          this.say(['w', p.id, o.id, Math.round(p.x), Math.round(p.y), Math.round(o.x), Math.round(o.y)], p);
          for (const key of ['x', 'y', 'vx', 'vy']) [p[key], o[key]] = [o[key], p[key]];
          for (const q of [p, o]) { q.past = []; pushOut(this.map, q, radiusOf(q)); this.blame(q, rule); }
        }
        if (near.length) for (const q of [p, ...near]) this.fire('swapped', q, depth + 1);
        break;
      }
      case 'arms': {
        const [o] = this.nearest(p, 1);
        if (!o) break;
        for (const key of ['guns', 'ammo', 'slot']) [p[key], o[key]] = [o[key], p[key]];
        for (const q of [p, o]) { q.reload = q.heat = 0; q.cool = ticks(0.4); this.blame(q, rule); }
        break;
      }
      case 'bomb':
        if (this.bombs.length < MAX_BOMBS) this.bombs.push({ id: this.nextId++ % 65536, x: p.x, y: p.y, at: this.t + 1.5, rule, owner: p.id, depth });
        break;
      case 'smoke': this.smoke(p.x, p.y, 130, 6 * w); break;
      case 'reverse': p.reverse = ticks(3) * w > 250 ? 250 : ticks(3) * w; this.blame(p, rule); break;
      case 'jam': p.jam = ticks(2) * w; this.blame(p, rule); break;
      case 'reveal': p.reveal = ticks(4) * w; this.blame(p, rule); break;
      case 'hide': p.hide = ticks(4) * w; p.hideRule = rule; break;
      case 'shield': p.shield = ticks(3) * w; p.shieldRule = rule; break;
      case 'bounce': p.bounce = ticks(7) * w; p.bounceRule = rule; break;
      case 'decoy':
        for (let i = 0; i < w && this.decoys.length < MAX_DECOYS && this.decoys.filter((d) => d.owner === p.id).length < 3; i++) {
          this.decoys.push(makeFighter({
            id: `k${this.nextId++ % 65536}`, decoy: true, owner: p.id, team: p.team, x: p.x, y: p.y, aim: p.aim, size: p.size, odd: p.odd,
            guns: [...p.guns], ammo: [0, 0], slot: p.slot, hp: 40, until: this.t + 6, heading: this.rng() * PI * 2,
          }));
        }
        break;
    }
  }

  nearest(p, n) {
    return this.alive().filter((o) => o !== p).sort((a, b) => hypot(a.x - p.x, a.y - p.y) - hypot(b.x - p.x, b.y - p.y)).slice(0, n);
  }

  // --- ağ -------------------------------------------------------------------------

  // at: olayın yeri; yalnızca orayı gören takıma gider. loud: görmeyen ses olarak duyar. to: görmese de bu oyuncuya gider.
  say(e, at, { loud = false, to = null } = {}) { this.said.push({ e, x: at.x, y: at.y, team: at.team, loud, to }); }

  // Her takımın görebildiği olaylar. Ses, yeri kabaca belli edilerek gider.
  heard(team) {
    return this.said.flatMap((s) => {
      if (s.x === undefined || s.team === team || this.sees(team, s.x, s.y)) return [s];
      if (s.loud && this.squad(team).some((p) => hypot(p.x - s.x, p.y - s.y) < HEARING)) {
        return [{ e: ['n', Math.round(s.x / 90) * 90, Math.round(s.y / 90) * 90, s.e[0] === 'b' ? s.e[4] : -1] }];
      }
      return s.to ? [{ ...s, only: s.to }] : [];
    });
  }

  // Bir takımın gördüğü kadarı. t null ise her şey: yalnızca tur bitince gösterilen tekrar için saklanır.
  scene(t) {
    const r = Math.round, all = this.bodies(), whole = t === null;
    const visible = (b) => whole || this.over || b.team === t || this.seen[t].has(b), spot = (q) => whole || q.team === t || this.sees(t, q.x, q.y);
    return {
      n: r(this.t * 1000), R: r(this.zone),
      p: all.filter((b) => !b.decoy && visible(b)).map((b) => [b.id, b.x, b.y, radiusOf(b), flagsOf(b), b.aim, b.guns[b.slot], whole || b.team === t ? Math.ceil((b.hp / b.maxHp) * 100) : 0]),
      d: all.filter((b) => b.decoy && visible(b)).map((b) => [b.id, b.owner, b.x, b.y, radiusOf(b), b.aim, b.guns[b.slot]]),
      b: this.bombs.filter((b) => whole || this.sees(t, b.x, b.y)).map((b) => [b.id, b.x, b.y, (b.at - this.t) * 1000]),
      q: this.bullets.filter(spot).slice(0, 80).map((q) => [q.id, q.mirrored ? 0 : q.owner, q.x, q.y, aimOf(atan2(q.dy, q.dx))]),
      g: this.nades.filter(spot).map((g) => [g.id, g.kind, g.x, g.y]),
      m: this.smokes.map((s) => [r(s.x), r(s.y), s.r * Math.min(1, (this.t - s.born) * 4 + 0.1), s.until - this.t]),
    };
  }

  // Tekrar için bu karenin tamamı; views'tan önce çağrılır
  whole() { return { ...this.scene(null), me: null, e: this.said.map((s) => s.e) }; }

  // Bütün oyuncular için bu karenin görünümü. Çağrılınca olaylar boşalır.
  views(viewers) {
    const team = [0, 1].map((t) => ({ ...this.scene(t), said: this.heard(t) }));
    this.said = [];
    return viewers.map(({ id, team: t }) => {
      const p = this.byId.get(id), { said, ...view } = team[t];
      return {
        ...view,
        me: p?.alive ? { ...p, hp: Math.ceil(p.hp), armor: Math.ceil(p.armor), flash: p.flash } : null,
        e: said.filter((s) => !s.only || s.only === id).map((s) => s.e),
      };
    });
  }
}

const GUN = (p) => ({ ...GUNS[p.guns[p.slot]], index: Object.keys(GUNS).indexOf(p.guns[p.slot]) });
export const turn = (a) => { const t = (a + PI) % (PI * 2); return (t < 0 ? t + PI * 2 : t) - PI; };

function flagsOf(b) {
  return (b.reverse > 0 ? F_REVERSE : 0) | (b.boost > 0 ? F_BOOST : 0) | (b.dashT > 0 ? F_DASH : 0) | (b.hide > 0 ? F_HIDE : 0)
    | (b.shield > 0 ? F_SHIELD : 0) | (b.jam > 0 ? F_JAM : 0) | (b.reveal > 0 ? F_REVEAL : 0) | (b.bounce > 0 ? F_BOUNCE : 0) | (b.reload > 0 ? F_RELOAD : 0);
}

function shuffle(l, rng) {
  for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; }
  return l;
}

function equip(b, kit = {}) {
  b.guns = [kit.gun ?? null, 'pistol'];
  b.ammo = [kit.gun ? GUNS[kit.gun].mag : 0, GUNS.pistol.mag];
  b.slot = kit.gun ? 0 : 1;
  b.armor = kit.armor ?? 0;
  b.nades = NADES.reduce((bits, k, i) => bits | (kit[k] ? 1 << i : 0), 0);
}

function makeFighter(props) {
  return {
    x: 0, y: 0, vx: 0, vy: 0, aim: 0, size: 1, hp: 100, maxHp: 100, armor: 0, alive: true, decoy: false,
    guns: [null, 'pistol'], ammo: [0, 12], slot: 1, cool: 0, reload: 0, heat: 0, nades: 0, tossAt: 0,
    dashCd: 0, dashT: 0, slide: 0, reverse: 0, boost: 0, jam: 0, bounce: 0, hide: 0, shield: 0, reveal: 0, flash: 0,
    odd: 0, // boyu değişikken kalan süre
    hideRule: null, shieldRule: null, bounceRule: null, lastHit: null, lastRule: null, low: false, stillT: 0, wait: {},
    inbox: [], queued: 0, ack: 0, credit: 5, heard: 0, past: [], mind: {}, shots: 0, hits: 0, dealt: 0,
    ...props,
  };
}

