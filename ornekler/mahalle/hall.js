// Mahallenin kuralları. Çizimden, sesten ve tarayıcıdan habersizdir: oyuna bağlanınca aynı dosya sunucuda çalışacak.
// Hareket, atılma ve çarpışma SUMO'nun kendisidir, bu yüzden his birebir aynıdır.
import { Arena, TICK } from '../../server/arena.js';
import { ARM, BALL_R, BOARD, CANS, CELLAR, DOORS, FLOOR, FOUNTAIN, GOAL, HAN, HIDES, MUHTAR, PITCH, ROAD, SEATS, TEA, TIPS, TOOLS, TOWN, WELL, below, cellAt, heading, inside, near, roomAt, settle } from './plan.js';

const { hypot, max, min, sin, cos, exp, abs, floor, PI } = Math;
const BODY = 27;
export const SIP = 9; // bir bardak çay kaç saniye sürer
export const SEALS = 5, BOARDING = 15; // saklı mühür sayısı, dolmuşun beklediği süre
export const DAY = 600; // günün uzunluğu (sn)
// Handa çalanlar: band 0 Han takımı, 1 Orta Çağ hanı. dance: halay kurulunca başlayanlar
export const SONGS = [['koz', 'Köz', 0], ['kasik', 'Kaşık', 0], ['omuz', 'Omuz Omuza', 0, true], ['ocak', 'Ocak Başı', 1], ['fici', 'Fıçı', 1], ['halka', 'Halka', 1, true]].map(([id, name, band, dance = false]) => ({ id, name, band, dance }));
const LAP = 75; // istek gelmezse bir parça kaç saniye çalar
export const BUS = { w: 356, h: 104, y: 1040, stop: 1722, door: 214 }; // y: arkadaki tekerin hizası, door: kapının burundan uzaklığı
const GOSSIP = ['Çay iyi demlenmiş', 'Bu mahallede bir şey dönüyor', 'Handaki dolap niye aralık?', 'Kuyudan ses geliyordu', 'Mühür gören var mı?', 'Dolmuş gelir şimdi', 'Bugün hava güzel', 'Sahada maç varmış', 'Bana mı dedin?', 'Muhtar yerinde yok'];
const QUIPS = ['Evrak Kayıt ne tarafta?', 'Üç gündür çıkışı arıyorum', 'Şu imzayı atar mısınız?', 'Beni buraya siz mi yolladınız?', 'Öğle arasındayım', 'Aslı gibi çarptınız', 'Bunun bir de fotokopisi lazım', 'Tutanak tutarım bak'];
export const TICKET = ['İyi yolculuklar', 'Arkaya ilerleyelim', 'Bozuk var mı?'];

const makeBody = (p) => new Arena({ players: [p] }).players[0];

export class Hall extends Arena {
  constructor({ players = [], rng = Math.random } = {}) {
    super({ players: [], rng });
    this.clock = 0.52; // günün neresinde: 0 gece yarısı, 0,5 öğle
    this.goals = [0, 0];
    this.puddles = [];
    this.ball = { x: PITCH.x + PITCH.w / 2, y: PITCH.y + PITCH.h / 2, vx: 0, vy: 0, turn: 0, by: null, drop: 1 };
    this.song = { id: 'koz', by: null, until: LAP, start: 0 };
    this.wish = null; // istenen parça: { id, by }
    this.chain = []; // halaydakiler, baştaki mendili sallar
    this.arm = { seats: [null, null], phase: 'wait', t: 0, pos: 0 };
    this.cats = [[1500, 960], [3500, 860], [560, 1700]].map(([x, y], i) => ({ i, x, y, vx: 0, vy: 0, mood: 'sit', t: 3 + i * 2, fx: 1, by: null }));
    this.birds = Array.from({ length: 13 }, (_, i) => ({ i, x: 1900 + cos(i * 2.4) * (150 + i * 12), y: 890 + sin(i * 2.4) * 40, up: 0, t: rng() * 3, fx: 1 }));
    this.clerks = [[1700, 480], [3000, 1100]].map(([x, y], i) => ({ i, x, y, vx: 0, vy: 0, goal: null, rest: 2, said: 0 }));
    this.seals = [];
    this.found = []; // son bulunan mühürler: { name, color }
    this.hide();
    this.bus = null; // { mode, x, phase: come | wait | suck | go, left }
    for (const p of players) this.add(p);
  }

  add({ id, name, color, team = 0, bot = false }) {
    const b = Object.assign(makeBody({ id, bot }), { name, color, team, job: null, ...this.fresh() });
    this.players.push(b);
    this.byId.set(id, b);
    return b;
  }
  fresh() {
    const a = this.rng() * 6.28;
    return { alive: true, vx: 0, vy: 0, tea: 0, on: null, held: 0, wet: 0, tool: null, seat: null, aboard: false, fly: null, passed: 0, x: FOUNTAIN.x + cos(a) * 210, y: 800 + sin(a) * 100, fx: 0, fy: 1 };
  }
  remove(id) {
    const p = this.byId.get(id);
    if (!p) return;
    this.leaveAll(p);
    this.players = this.players.filter((q) => q !== p);
    this.byId.delete(id);
  }

  say(id, text) { this.events.push(['say', id, text]); }
  crowd(b) { return this.players.filter((p) => p.alive && roomAt(p.x, p.y) === b); }

  // --- tuşlar ------------------------------------------------------------------------

  pressDash(id) {
    const p = this.byId.get(id);
    if (!p || p.fly || p.aboard) return;
    if (p.seat !== null) { this.push(p); return; } // bilek güreşinde boşluk bastırır
    if (this.chain.includes(id)) this.unlink(id);
    super.pressDash(id);
  }

  // E ile yapılabilecek en yakın şey: { kind, n, text, x, y }
  offer(p) {
    if (!p?.alive || p.fly || p.aboard || this.bus?.phase === 'suck') return null;
    if (p.seat !== null) return { kind: 'stand', text: 'Masadan kalk', x: p.x, y: p.y };
    if (p.tool !== null) return { kind: 'drop', text: 'Çalgıyı bırak', x: p.x, y: p.y };
    if (this.chain.includes(p.id)) return { kind: 'unlink', text: 'Halaydan çık', x: p.x, y: p.y };
    const list = [];
    if (near(TIPS, p.x, p.y, 62)) list.push({ kind: 'tips', text: 'Şarkı iste', x: TIPS.x, y: TIPS.y });
    TOOLS.forEach((q, n) => { if (hypot(q.x - p.x, q.y - p.y) < 44 && !this.players.some((o) => o.tool === n)) list.push({ kind: 'tool', n, text: `${q.name} çal`, x: q.x, y: q.y }); });
    ARM.seats.forEach((q, n) => { if (hypot(q.x - p.x, q.y - p.y) < 58 && this.arm.seats[n] === null) list.push({ kind: 'arm', n, text: 'Bilek güreşine otur', x: q.x, y: q.y }); });
    DOORS.forEach((q, n) => { if (!q.auto && hypot(q.x - p.x, q.y - p.y) < q.r) list.push({ kind: 'door', n, text: q.text, x: q.x, y: q.y }); });
    for (const c of this.cats) if (c.mood !== 'run' && hypot(c.x - p.x, c.y - p.y) < 74) list.push({ kind: 'cat', n: c.i, text: 'Kediyi sev', x: c.x, y: c.y });
    list.sort((a, b) => hypot(a.x - p.x, a.y - p.y) - hypot(b.x - p.x, b.y - p.y));
    if (list.length) return list[0];
    if (this.tail(p)) return { kind: 'link', text: 'Halaya katıl', x: p.x, y: p.y };
    if (inside(FLOOR, p.x, p.y) && !this.chain.length) return { kind: 'link', text: 'Halay başı ol', x: p.x, y: p.y };
    return null;
  }

  act(id) {
    const p = this.byId.get(id), o = this.offer(p);
    if (!o) return null;
    if (o.kind === 'stand') this.rise(p);
    if (o.kind === 'drop') { p.tool = null; this.events.push(['tool', id, null]); }
    if (o.kind === 'unlink') this.unlink(id);
    if (o.kind === 'tool') { p.tool = o.n; this.events.push(['tool', id, o.n]); }
    if (o.kind === 'arm') { p.seat = o.n; this.arm.seats[o.n] = id; this.arm.t = 0; this.events.push(['sit', id]); }
    if (o.kind === 'door') this.pass(p, o.n);
    if (o.kind === 'cat') { const c = this.cats[o.n]; Object.assign(c, { mood: 'follow', by: id, t: 22 }); this.events.push(['pet', id, o.n]); }
    if (o.kind === 'link') { this.chain.push(id); this.events.push(['link', id, this.chain.length]); }
    return o.kind;
  }

  leaveAll(p) { if (p.seat !== null) this.rise(p); p.tool = null; if (this.chain.includes(p.id)) this.unlink(p.id); }

  pass(p, n) {
    const to = DOORS[DOORS[n].to], from = [round(p.x), round(p.y)];
    Object.assign(p, { x: to.x + to.out[0], y: to.y + to.out[1], vx: 0, vy: 0, passed: 0.8 });
    if (p.bot) p.job = null;
    if (this.chain.includes(p.id)) this.unlink(p.id);
    this.events.push(['pass', p.id, n, ...from]);
  }

  // --- şarkı isteği ve çalgılar -----------------------------------------------------------

  request(id, song) {
    const p = this.byId.get(id);
    if (!p || !SONGS.some((s) => s.id === song) || (p.asked ?? -9) > this.t - 6) return false;
    p.asked = this.t;
    this.wish = { id: song, by: p.name };
    this.events.push(['wish', id, song]);
    return true;
  }
  note(id, n) { const p = this.byId.get(id); if (p && p.tool !== null && n >= 0 && n < 8) { p.strum = this.t; this.events.push(['note', id, p.tool, n]); } }

  // Bölüm sonunda sıradaki parçaya geçilir. Halay kurulunca halay havası başlar, iki ekip sırayla çalar
  music() {
    const s = this.song, now = SONGS.find((q) => q.id === s.id), dancing = this.chain.length > 1;
    let next = null;
    if (this.wish && this.t - s.start > 6) next = this.wish;
    else if (dancing && !now.dance && !s.by) next = { id: SONGS.find((q) => q.dance && q.band !== now.band).id, by: null };
    else if (this.t > s.until && !(dancing && now.dance)) { const calm = SONGS.filter((q) => !q.dance && q.band !== now.band); next = { id: calm[floor(this.rng() * calm.length)].id, by: null }; }
    if (!next) return;
    this.song = { ...next, start: this.t, until: this.t + LAP };
    if (next === this.wish) this.wish = null;
    this.events.push(['song', next.id, next.by]);
  }

  // --- halay: baştaki gezdirir, gerisi el ele peşinden gelir --------------------------------

  tail(p) {
    const last = this.byId.get(this.chain.at(-1));
    return last && this.chain.length < 8 && this.chain.some((id) => { const q = this.byId.get(id); return hypot(q.x - p.x, q.y - p.y) < 120; }) ? last : null;
  }
  unlink(id) { this.chain = this.chain.filter((q) => q !== id); this.events.push(['unlink', id]); }

  dance() {
    this.chain = this.chain.filter((id) => this.byId.get(id)?.alive);
    if (this.chain.length === 1) { this.alone = (this.alone ?? 0) + TICK; if (this.alone > 14) this.unlink(this.chain[0]); } else this.alone = 0;
    for (let i = 1; i < this.chain.length; i++) {
      const a = this.byId.get(this.chain[i - 1]), b = this.byId.get(this.chain[i]), dx = a.x - b.x, dy = a.y - b.y, d = hypot(dx, dy) || 1;
      if (d > 420) { this.chain.slice(i).forEach((id) => this.unlink(id)); break; }
      const k = min(1, max(0, (d - 60) / 60)) * 5.2; // el mesafesi 60; açıldıkça çeker
      b.vx += ((dx / d) * 330 * k * 0.4 - b.vx * 0.5) * TICK * 9; b.vy += ((dy / d) * 330 * k * 0.4 - b.vy * 0.5) * TICK * 9;
    }
  }

  // --- bilek güreşi ------------------------------------------------------------------------

  rise(p) {
    this.arm.seats[p.seat] = null;
    p.seat = null; p.y += 34;
    if (this.arm.phase !== 'wait') this.events.push(['armoff']);
    Object.assign(this.arm, { phase: 'wait', t: 0, pos: 0 });
  }
  push(p) {
    const m = this.arm;
    if (m.phase !== 'go' || (p.pushed ?? 0) > this.t - 0.05) return;
    p.pushed = this.t;
    m.pos += (p.seat ? -1 : 1) * 0.052; // soldaki sağa doğru yatırır
    this.events.push(['push', p.id]);
  }
  wrestle() {
    const m = this.arm, [a, b] = m.seats.map((id) => this.byId.get(id));
    m.t += TICK;
    for (const p of [a, b]) if (p) { const q = ARM.seats[p.seat]; Object.assign(p, { x: q.x, y: q.y, vx: 0, vy: 0, fx: p.seat ? -1 : 1, fy: 0 }); if (m.phase === 'wait' && hypot(p.ix, p.iy) > 0.5 && !p.bot && m.t > 0.4) this.rise(p); }
    if (!a || !b) { m.phase = 'wait'; return; }
    if (m.phase === 'wait') { m.phase = 'ready'; m.t = 0; m.pos = 0; this.events.push(['armready']); }
    if (m.phase === 'ready' && m.t > 3) { m.phase = 'go'; m.t = 0; this.events.push(['armgo']); }
    if (m.phase === 'go') {
      for (const p of [a, b]) if (p.bot && this.rng() < TICK * (5.2 + p.grip * 2)) this.push(p);
      m.pos *= exp(-0.12 * TICK);
      if (abs(m.pos) >= 1 || m.t > 25) { const win = m.pos >= 0 ? a : b; m.phase = 'done'; m.t = 0; m.pos = win === a ? 1 : -1; win.wins = (win.wins ?? 0) + 1; this.events.push(['armwin', win.id, (win === a ? b : a).id]); }
    }
    if (m.phase === 'done' && m.t > 3) for (const p of [a, b]) { this.rise(p); if (p.bot) p.job = null; }
  }

  // --- kayıp mühürler ------------------------------------------------------------------------

  hide() {
    const free = [...HIDES], deep = free.filter((q) => below(q.y));
    this.seals = [deep[floor(this.rng() * deep.length)]];
    while (this.seals.length < SEALS) { const q = free.splice(floor(this.rng() * free.length), 1)[0]; if (!below(q.y)) this.seals.push(q); }
    this.seals = this.seals.map((q) => ({ x: q.x, y: q.y, by: null }));
    this.again = 0;
  }
  seek(p) {
    if (p.bot) return; // bulmak insanlara kalsın
    const s = this.seals.find((q) => q.by === null && hypot(q.x - p.x, q.y - p.y) < 46);
    if (!s) return;
    s.by = p.id;
    this.found.unshift({ name: p.name, color: p.color });
    this.found.length = min(this.found.length, 6);
    const n = this.seals.filter((q) => q.by !== null).length;
    this.events.push(['seal', p.id, n]);
    if (n === SEALS) this.again = this.t + 40;
  }

  // --- her adım --------------------------------------------------------------------------------

  step() {
    this.t += TICK;
    this.tick++;
    this.clock = (this.clock + TICK / DAY) % 1;
    const from = this.events.length;
    if (this.bus) this.drive();
    for (const b of this.alive()) {
      if (b.fly) { this.glide(b); continue; }
      if (b.seat !== null) { b.dashBuffer = 0; if (b.bot) this.think(b); continue; }
      this.move(b);
    }
    this.dance();
    this.collide();
    for (const e of this.events.slice(from)) if (e[0] === 'h') this.struck(e);
    this.rollBall();
    for (const b of this.alive()) if (!b.fly && b.seat === null) { settle(b, BODY, (nx, ny, what) => this.bump(b, nx, ny, what)); this.stand(b); }
    this.wrestle();
    this.music();
    this.animals();
    if (this.again && this.t > this.again) { this.hide(); this.events.push(['hidden']); }
    this.puddles = this.puddles.filter((q) => q.until > this.t);
  }
  // Dolmuştakiler ve havada uçanlar çarpışmaya girmez
  bodies() { return this.alive().filter((b) => !b.fly && b.seat === null); }

  bump(b, nx, ny, what) {
    const v = -(b.vx * nx + b.vy * ny);
    if (v <= 0) return;
    const back = v > 260 ? 1.35 : 1;
    b.vx += nx * v * back; b.vy += ny * v * back;
    if (v > 170) this.events.push(['bump', round(b.x - nx * BODY), round(b.y - ny * BODY), round(v), what?.tag ?? '']);
  }

  // Sert çarpılan çayını döker, ıslak yer kaydırır. Halaydaki düşer
  struck([, , , power, , id]) {
    const b = this.byId.get(id);
    if (!b || power < 330) return;
    if (this.chain.includes(id) && power > 700) this.unlink(id);
    if (!b.tea) return;
    b.tea = 0;
    this.puddles.push({ x: b.x, y: b.y, until: this.t + 9 });
    this.events.push(['spill', round(b.x), round(b.y), id]);
  }

  stand(b) {
    if (b.wet > 0) b.wet -= TICK;
    if (b.passed > 0) b.passed -= TICK;
    if (b.tool !== null && roomAt(b.x, b.y) !== HAN) { b.tool = null; this.events.push(['tool', b.id, null]); } // çalgı handan çıkmaz
    for (const q of this.puddles) if (hypot(q.x - b.x, q.y - b.y) < 52) b.ice = max(b.ice, 0.25);
    if (b.tea > 0 && (b.tea -= TICK) <= 0) { b.tea = 0; b.boost = 4; this.events.push(['drank', b.id]); }
    this.seek(b);
    const door = b.passed > 0 ? -1 : DOORS.findIndex((d) => d.auto && near(d, b.x, b.y));
    if (door >= 0 && !(b.bot && b.job?.kind !== 'deep')) { this.pass(b, door); return; }
    const can = CANS.findIndex((c) => near(c, b.x, b.y)), on = near(TEA, b.x, b.y) ? 'tea' : can >= 0 ? `can${can}` : null;
    if (on !== b.on) { b.on = on; b.held = 0; }
    if (!on) return;
    const was = b.held;
    b.held += TICK;
    const after = (s) => was < s && b.held >= s;
    if (on === 'tea' && after(0.35) && !b.tea) { b.tea = SIP; this.events.push(['tea', b.id]); }
    if (can >= 0 && after(0.25) && !(b.bot && b.job?.kind !== 'paint')) this.dip(b, can);
  }

  // Rengi başkası aldıysa verilmez; botunki alınır, bot da başka renge geçer
  dip(b, color) {
    if (b.color === color) return true;
    const owner = this.players.find((p) => p.color === color);
    if (owner && !(owner.bot && !b.bot)) { this.events.push(['deny', b.id]); return false; }
    if (owner) owner.color = b.color;
    b.color = color;
    b.wet = 3.5;
    this.events.push(['color', b.id, color]);
    return true;
  }

  // --- evrak topu: sahanın dışına çıkmaz --------------------------------------------------------

  rollBall() {
    const q = this.ball, x1 = PITCH.x + PITCH.w, y1 = PITCH.y + PITCH.h, mid = PITCH.y + PITCH.h / 2;
    if (q.drop > 0) { q.drop -= TICK * 1.8; return; }
    const k = exp(-0.85 * TICK);
    q.vx *= k; q.vy *= k;
    q.x += q.vx * TICK; q.y += q.vy * TICK;
    q.turn += (q.vx * TICK) / BALL_R;
    for (const b of this.bodies()) {
      const dx = q.x - b.x, dy = q.y - b.y, d = hypot(dx, dy) || 0.01, gap = BODY + BALL_R - d;
      if (gap <= 0) continue;
      const nx = dx / d, ny = dy / d, v = (b.vx - q.vx) * nx + (b.vy - q.vy) * ny;
      q.x += nx * gap; q.y += ny * gap;
      if (v <= 0) continue;
      const kick = v * (b.dashT > 0 ? 1.75 : 1.25);
      q.vx += nx * kick; q.vy += ny * kick;
      b.vx -= nx * v * 0.25; b.vy -= ny * v * 0.25;
      q.by = b.id;
      if (v > 120) this.events.push(['kick', round(q.x), round(q.y), round(kick)]);
    }
    const v = hypot(q.vx, q.vy);
    if (v > 1250) { q.vx *= 1250 / v; q.vy *= 1250 / v; }
    if (abs(q.y - mid) < GOAL - 8 && (q.x < PITCH.x + 12 || q.x > x1 - 12)) {
      const team = Number(q.x < PITCH.x + 12); // soldaki kovaya atılan sayı Muhalefet'e yazılır
      this.goals[team]++;
      this.events.push(['goal', team, q.by, round(q.x), round(q.y)]);
      Object.assign(q, { x: PITCH.x + PITCH.w / 2, y: mid, vx: 0, vy: 0, by: null, drop: 1.9 });
      return;
    }
    const wall = (hit, axis, to) => { if (!hit) return; q[axis] = to; q[`v${axis}`] *= -0.65; };
    const mouth = abs(q.y - mid) < GOAL - 8 ? -40 : BALL_R;
    wall(q.x < PITCH.x + mouth, 'x', PITCH.x + mouth); wall(q.x > x1 - mouth, 'x', x1 - mouth); wall(q.y < PITCH.y + BALL_R, 'y', PITCH.y + BALL_R); wall(q.y > y1 - BALL_R, 'y', y1 - BALL_R);
  }

  // --- kediler, güvercinler, yolunu kaybetmiş memurlar -------------------------------------------

  animals() {
    const r = this.rng, folk = this.bodies();
    for (const c of this.cats) {
      const close = folk.reduce((m, p) => { const d = hypot(p.x - c.x, p.y - c.y); return d < m.d ? { p, d } : m; }, { d: 9e9 }), fast = close.p && hypot(close.p.vx, close.p.vy) > 480;
      c.t -= TICK;
      if (c.mood !== 'run' && close.d < 130 && (fast || close.d < 26)) { Object.assign(c, { mood: 'run', t: 1.3, by: null }); this.events.push(['hiss', round(c.x), round(c.y)]); const a = Math.atan2(c.y - close.p.y, c.x - close.p.x) + (r() - 0.5); c.dir = [cos(a), sin(a)]; }
      const lead = c.mood === 'follow' && this.byId.get(c.by);
      if (c.mood === 'follow' && (!lead?.alive || c.t < 0 || hypot(lead.x - c.x, lead.y - c.y) > 700)) Object.assign(c, { mood: 'sit', t: 5, by: null });
      if (c.t < 0) { if (c.mood === 'sit') Object.assign(c, { mood: 'walk', t: 2 + r() * 4, dir: [cos(r() * 6.28), sin(r() * 6.28) * 0.6] }); else Object.assign(c, { mood: 'sit', t: 4 + r() * 9 }); }
      let want = [0, 0];
      if (c.mood === 'run') want = c.dir.map((v) => v * 470); else if (c.mood === 'walk') want = c.dir.map((v) => v * 75);
      else if (lead) { const d = hypot(lead.x - c.x, lead.y - c.y); if (d > 74) want = heading(c.x, c.y, lead.x, lead.y).map((v) => v * min(330, d * 2)); }
      c.vx += (want[0] - c.vx) * TICK * 7; c.vy += (want[1] - c.vy) * TICK * 7;
      c.x += c.vx * TICK; c.y += c.vy * TICK;
      settle(c, 16, (nx, ny) => { if (c.dir) c.dir = [nx + (r() - 0.5), ny + (r() - 0.5)]; });
      if (abs(c.vx) > 12) c.fx = Math.sign(c.vx);
    }
    // Yanına koşulan güvercinler havalanır, başka yere konar
    for (const b of this.birds) {
      if (b.up > 0) { b.up -= TICK / 2.6; const k = 1 - max(0, b.up); b.x = b.from[0] + (b.to[0] - b.from[0]) * k; b.y = b.from[1] + (b.to[1] - b.from[1]) * k; if (b.up <= 0) b.up = 0; continue; }
      if ((b.t -= TICK) < 0) { b.t = 0.6 + r() * 3; b.fx = r() < 0.5 ? -1 : 1; b.x += b.fx * 9; }
      if (!folk.some((p) => hypot(p.x - b.x, p.y - b.y) < 92 && hypot(p.vx, p.vy) > 90)) continue;
      const a = r() * 6.28;
      this.events.push(['flap', round(b.x), round(b.y)]);
      Object.assign(b, { up: 1, from: [b.x, b.y], to: [1900 + cos(a) * (170 + r() * 380), 800 + sin(a) * 130 - (r() < 0.3 ? 340 : 0)] });
      b.fx = Math.sign(b.to[0] - b.from[0]);
    }
    for (const m of this.clerks) {
      if ((m.rest -= TICK) < 0 && !m.goal) m.goal = [[1700, 480], [2250, 960], [3230, 960], [1660, 1230], [2850, 1100], [560, 1140], [2000, 220], [1040, 1690]][floor(r() * 8)];
      const [dx, dy] = m.goal ? heading(m.x, m.y, ...m.goal) : [0, 0];
      m.vx += (dx * 88 - m.vx) * TICK * 4; m.vy += (dy * 88 - m.vy) * TICK * 4;
      m.x += m.vx * TICK; m.y += m.vy * TICK;
      settle(m, 24);
      if (m.goal && hypot(m.goal[0] - m.x, m.goal[1] - m.y) < 40) { m.goal = null; m.rest = 3 + r() * 6; }
      for (const p of folk) {
        const px = m.x - p.x, py = m.y - p.y, d = hypot(px, py) || 1;
        if (d > BODY + 22) continue;
        const v = hypot(p.vx, p.vy);
        m.vx += (px / d) * (60 + v * 0.7); m.vy += (py / d) * (60 + v * 0.7);
        if (this.t - m.said > 3) { m.said = this.t; this.events.push(['quip', m.i, QUIPS[floor(r() * QUIPS.length)]]); }
      }
    }
  }

  // --- maç başlıyor: dolmuş gelir, 15 saniye bekler, gelmeyeni kapıdan içeri çeker -----------------

  launch(mode) {
    if (this.bus) return;
    this.bus = { mode, x: -BUS.w - 60, v: 760, phase: 'come', left: BOARDING };
    this.events.push(['launch', mode]);
  }
  doorway() { return [this.bus.x + BUS.w - BUS.door + 24, BUS.y + BUS.h + 26]; }

  drive() {
    const q = this.bus, [dx, dy] = this.doorway(), out = this.alive();
    if (q.phase === 'come') {
      q.v = max(70, min(760, (BUS.stop - q.x) * 1.7));
      q.x = min(BUS.stop, q.x + q.v * TICK);
      if (q.x >= BUS.stop) { q.phase = 'wait'; this.events.push(['open', q.mode]); }
    } else if (q.phase === 'wait') {
      const was = Math.ceil(q.left);
      q.left -= TICK;
      if (q.left < 5 && Math.ceil(q.left) !== was) this.events.push(['tick', Math.ceil(q.left)]);
      for (const b of out) if (hypot(b.x - dx, b.y - dy) < 48) this.board(b);
      if (!this.alive().length) q.left = min(q.left, 0.7);
      if (q.left <= 0) {
        q.phase = 'suck'; q.t = 0;
        for (const b of this.alive()) { this.leaveAll(b); if (below(b.y)) Object.assign(b, { x: WELL.x, y: WELL.y }); const d = hypot(b.x - dx, b.y - dy); b.fly = { x: b.x, y: b.y, t: 0, life: 0.9 + d / 2600, turn: this.rng() < 0.5 ? -1 : 1 }; }
        if (this.alive().length) this.events.push(['suck']);
      }
    } else if (q.phase === 'suck') {
      if (!this.alive().length && (q.t += TICK) > 0.5) { q.phase = 'go'; q.v = 40; this.events.push(['leave']); }
    } else {
      q.v = min(900, q.v + 620 * TICK); q.x += q.v * TICK;
      if (q.x > BUS.stop + 1500 && !q.done) { q.done = true; this.events.push(['launched', q.mode]); }
    }
    // Yolda duranı kenara iter
    for (const b of this.bodies()) {
      const px = max(q.x, min(q.x + BUS.w, b.x)), py = max(BUS.y, min(BUS.y + BUS.h - 24, b.y)), ex = b.x - px, ey = b.y - py, d = hypot(ex, ey);
      if (d >= BODY) continue;
      const up = b.y < BUS.y + BUS.h / 2 ? -1 : 1;
      if (d > 0.01) { b.x += (ex / d) * (BODY - d); b.y += (ey / d) * (BODY - d); }
      if (q.phase !== 'wait') { b.vy += up * 260 * TICK * 20; b.y += up * 3; if ((q.horn ?? -9) < this.t - 1.2) { q.horn = this.t; this.events.push(['horn']); } }
    }
  }
  board(b) {
    this.leaveAll(b);
    Object.assign(b, { alive: false, aboard: true, fly: null, vx: 0, vy: 0, job: null, tea: 0 });
    this.events.push(['board', b.id, this.players.filter((p) => p.aboard).length]);
  }
  glide(b) {
    const f = b.fly, [x, y] = this.doorway(), k = min(1, (f.t += TICK) / f.life), e = k * k, a = e * PI * 3 * f.turn, r = sin(k * PI) * 130;
    b.x = f.x + (x - f.x) * e + cos(a) * r; b.y = f.y + (y - 50 - f.y) * e + sin(a) * r * 0.6;
    if (k >= 1) this.board(b);
  }
  reopen() {
    this.bus = null;
    this.chain = [];
    Object.assign(this.arm, { seats: [null, null], phase: 'wait', t: 0, pos: 0 });
    for (const b of this.players) Object.assign(b, this.fresh(), { job: null });
  }

  // --- botlar -------------------------------------------------------------------------------------

  think(b) {
    if (b.thinkAt > this.t) return;
    b.thinkAt = this.t + 0.09 + this.rng() * 0.05;
    b.grip ??= this.rng();
    if (b.seat !== null) { if (this.arm.seats.includes(null) && this.arm.t > 16) this.rise(b); return; }
    if (this.bus?.phase === 'wait') { if (b.job?.kind !== 'bus') b.job = { kind: 'bus', until: 9e9, slow: b.grip > 0.86 }; }
    else if (!b.job || b.job.until < this.t) b.job = this.pickJob(b);
    // Köşeye sıkışan bir an yana çekilir, sonra yoluna döner
    if (!b.mark || !(b.ix || b.iy) || hypot(b.x - b.mark.x, b.y - b.mark.y) > 30) b.mark = { x: b.x, y: b.y, t: this.t };
    else if (this.t - b.mark.t > 1.4) { const a = this.rng() * 6.28; b.aside = { until: this.t + 0.45, x: cos(a), y: sin(a) }; b.mark = null; }
    if (b.aside?.until > this.t) { b.ix = b.aside.x; b.iy = b.aside.y; return; }
    const j = b.job, go = (x, y, stop = 14) => {
      if (hypot(x - b.x, y - b.y) < stop) { b.ix = b.iy = 0; return true; }
      [b.ix, b.iy] = heading(b.x, b.y, x, y);
      return false;
    };
    const dash = (chance) => { if (this.rng() < chance) this.pressDash(b.id); }, i = this.chain.indexOf(b.id);
    if (i > 0) { b.ix = b.iy = 0; if (j.until < this.t + 0.3) this.unlink(b.id); return; }
    switch (j.kind) {
      case 'bus': { const [x, y] = this.doorway(); if (!j.slow) go(x, y - 10, 6); else b.ix = b.iy = 0; break; } // biri hep oyalanır
      case 'tea': if (go(TEA.x + j.dx, TEA.y + 10) && b.tea) b.job = { kind: 'chat', until: this.t + 9, x: 2900 + this.rng() * 700, y: 470 + this.rng() * 240, line: GOSSIP[0] }; break;
      case 'ball': {
        const q = this.ball;
        if (!inside(PITCH, b.x, b.y, -60)) { go(PITCH.x + PITCH.w / 2 + j.dx * 6, PITCH.y + 80, 60); break; }
        const goal = { x: b.team ? PITCH.x : PITCH.x + PITCH.w, y: PITCH.y + PITCH.h / 2 }, dx = goal.x - q.x, dy = goal.y - q.y, d = hypot(dx, dy) || 1;
        const lined = ((q.x - b.x) * dx + (q.y - b.y) * dy) / (d * (hypot(q.x - b.x, q.y - b.y) || 1)) > 0.84;
        if (lined) { [b.ix, b.iy] = heading(b.x, b.y, q.x, q.y); if (hypot(q.x - b.x, q.y - b.y) < 130) dash(0.14); } else go(q.x - (dx / d) * 74, q.y - (dy / d) * 74, 8);
        break;
      }
      case 'dance': {
        if (i === 0) { const a = this.t * 0.55; go(FLOOR.x + FLOOR.w / 2 + cos(a) * 170, FLOOR.y + FLOOR.h / 2 + sin(a) * 88, 10); b.ix *= 0.62; b.iy *= 0.62; break; }
        const last = this.byId.get(this.chain.at(-1));
        if (last ? go(last.x, last.y, 84) : go(FLOOR.x + 120 + abs(j.dx) * 8, FLOOR.y + 140, 20)) this.act(b.id);
        break;
      }
      case 'arm': { const n = this.arm.seats.indexOf(null); if (n < 0) { b.job = null; break; } const q = ARM.seats[n]; if (go(q.x, q.y + 20, 40) && this.offer(b)?.kind === 'arm') this.act(b.id); break; }
      case 'deep': if (below(b.y)) { if (!j.x2) { const q = cellAt(floor(this.rng() * 11), floor(this.rng() * 6)); j.x2 = q.x; j.y2 = q.y; } if (go(j.x2, j.y2, 30)) j.x2 = 0; } else go(DOORS[0].x, DOORS[0].y, 10); break;
      default: if (go(j.x, j.y, 20) && j.line && !j.said) { j.said = true; this.say(b.id, j.line); }
    }
  }

  pickJob(b) {
    const r = this.rng, t = this.t, dx = (r() - 0.5) * 50;
    if (below(b.y)) { const q = DOORS[r() < 0.5 ? 1 : 3]; return { kind: 'deep', until: t + 20, x2: q.x, y2: q.y }; }
    const doing = (k) => this.players.filter((p) => p !== b && p.bot && p.job?.kind === k).length, lonely = this.arm.seats.filter((q) => q !== null).length === 1, dancers = this.chain.length;
    const list = [['arm', lonely ? 40 : doing('arm') < 2 ? 0.8 : 0, 34], ['dance', dancers ? 3.5 : doing('dance') ? 2 : 0.8, 40], ['ball', doing('ball') < 4 ? 2 : 0, 32], ['tea', b.tea ? 0 : 1.2, 40], ['chat', 2, 22], ['paint', 0.25, 30], ['deep', 0.35, 45]];
    let at = r() * list.reduce((s, [, w]) => s + w, 0);
    const [kind, , long] = list.find(([, w]) => (at -= w) <= 0) ?? list[0], until = t + long * (0.7 + r() * 0.6);
    if (kind === 'paint') { const free = CANS.filter((_, i) => !this.players.some((p) => p.color === i)), can = free[floor(r() * free.length)]; return { kind, until, x: can.x, y: can.y }; }
    if (kind === 'chat') { const q = [[1450, 420], [1900, 480], [2300, 700], [1650, 960], [2900, 480], [3200, 640], [1500, 690], [700, 780], [1340, 1560], [3300, 1500], [2300, 1290], [BOARD.x + 100, 370], [SEATS[0].x + 70, 660], [MUHTAR.x + 240, 1580]][floor(r() * 14)]; return { kind, until, x: q[0] + dx, y: q[1] + dx * 0.4, line: GOSSIP[floor(r() * GOSSIP.length)] }; }
    return { kind, until, dx };
  }
}
const round = Math.round;
export const zoneOf = (y) => (below(y) ? CELLAR : TOWN);
export { ROAD };
