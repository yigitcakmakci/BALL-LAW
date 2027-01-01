// Arenayı çizer: sunucudan gelen kareleri yumuşatır, mürekkep izlerini ve efektleri ekler.
import {
  ARENA_R, BOMB_R, COLORS, F_BOOST, F_DASH, F_HIDE, F_ICE, F_REVERSE, F_SHIELD, FROST_R, TOSS_TIME, WHAT,
} from './shared.js';
import { SHAPES, edgeRings, margin, outline, seals } from './shapes.js';
import { newer } from './wire.js';
import { Seals } from './muhur.js';
import { stamp } from './stamps.js';
import { onWipe, store } from './vault.js';
import { Crowd } from './crowd.js';
import { drawHall } from './night.js';
import { Carry } from './panayir/carry.js';
import { HARD, brink, dazed, dent, eyes, fear, healed, squash, sweat } from './panayir/face.js';
import { flat, gone, shade, throwing } from './panayir/slipper.js';
import { SLOGANS, drawGround, laneOf, paperBoat, paperHull, seatOf, strawRope } from './scenery.js';

const PAPER = '#f3f6f5';
const STAMP = '#4b2ba0';
const INK = '#1c2430';
const GOLD = '#e3b400';
const FONT = '"Barlow Condensed", "Arial Narrow", sans-serif';
const TAU = Math.PI * 2;
const INK_R = 640; // mürekkep tuvali en büyük arenayı kaplar
const calm = matchMedia('(prefers-reduced-motion: reduce)');

export class Renderer {
  // Oyuncu çemberi, yazı ve yazının dış çizgisi; PvP karanlık zemine göre değiştirir
  stands = true; // çevrede tribün var: düşen elden ele taşınır
  tone = { line: INK, halo: PAPER, note: STAMP, shade: 'rgba(28,36,48,.18)', fuse: INK, blast: '28,36,48' };

  constructor(canvas, stage, { onEvent, onCheer }) {
    this.crowd = new Crowd(52, 26, { onCheer });
    this.canvas = canvas;
    this.stage = stage;
    this.ctx = canvas.getContext('2d');
    this.onEvent = onEvent;
    this.ink = store(INK_R * 2, INK_R * 2);
    this.inkCtx = this.ink.getContext('2d');
    this.view = { x: 0, y: 0, s: 1 };
    this.zoom = ARENA_R * 1.1;
    this.tour = null; // çizilen karelerin arenası
    this.guest = null; // meydana çıkan cazgır (panayir/cazgir.js)
    this.cam = { x: 0, y: 0, vx: 0, vy: 0 }; // çarpınca hafifçe esneyen kamera
    this.reset();
    onWipe(() => this.repaint());
    new ResizeObserver(() => this.resize()).observe(stage);
    addEventListener('resize', () => this.resize());
    this.resize();
  }

  reset() {
    this.crowd?.clear();
    this.snaps = [];
    this.late = [];
    this.offset = Infinity;
    this.shifted = 0;
    this.delay ??= 70; // bağlantı ölçümü turlar arasında korunur
    this.trail = new Map(); // id -> son çizilen konum ve bakış yönü
    this.fallers = [];
    this.carry = new Carry((id) => this.onEvent(['catch', id]), (q) => { this.onEvent(['gitti', q.id, q.r]); this.crowd.fall(q.id, q.fx, q.fy, q.by); }); // tribün, asılı duran gidince kopar
    this.seals = new Seals(); // yasanın zemine basılan mührü
    this.dents = new Map(); // çarpışmanın yüzdeki izi (panayir/face.js)
    this.slippers = []; // tribünden atılan terlikler (panayir/slipper.js)
    this.pops = [];
    this.rings = [];
    this.bits = [];
    this.flights = new Map(); // aşırılıp havada olanlar: id -> kalktığı an (sn)
    this.arcs = []; // havada bıraktıkları şerit: { id, color, pts, t }
    this.frost = []; // yerdeki buz lekeleri: { x, y, until }
    this.turn(0);
    this.inkCtx.clearRect(-INK_R, -INK_R, INK_R * 2, INK_R * 2);
  }

  // Tarayıcı bir efekti ilk gördüğünde ekran kartı için derler ve o sırada donar. Oyunda olmasın diye sahneler
  // lobideyken görünmeyen bir tuvalde, her seferinde bir adım çizilir. Her karede çağrılabilir.
  rehearse(now) {
    this.scenes ??= this.rehearsal();
    if (!this.scenes.length || now < this.nextScene) return;
    this.nextScene = now + 120;
    this.ctx.drawImage(this.scenes.shift()(now), 0, 0, 1, 1); // tarayıcı tuvali ancak kullanılınca işler
  }

  // Provada oynayan: bu görünümün kendi tuvali ve durumu olan bir kopyası; asıl görünüm değişmez
  stunt(extra) {
    const canvas = document.createElement('canvas'), ink = document.createElement('canvas');
    const w = canvas.width = 640, h = canvas.height = 400;
    ink.width = ink.height = INK_R * 2;
    const s = Object.assign(Object.create(this), {
      canvas, ctx: canvas.getContext('2d'), ink, inkCtx: ink.getContext('2d'), w, h, dpr: 1, onEvent() {},
      box: { left: 0, top: 0, width: w, height: h }, view: { x: 0, y: 0, s: 1 }, cam: { x: 0, y: 0, vx: 0, vy: 0 },
    }, extra);
    s.reset();
    return s;
  }

  // Tekrar için ikinci göz: aynı tuvale çizer ama kareleri, mürekkebi, efektleri ve kamerası kendinindir
  twin(onEvent) {
    const ink = this.spare ??= document.createElement('canvas');
    if (ink.width !== this.ink.width || ink.height !== this.ink.height) { ink.width = this.ink.width; ink.height = this.ink.height; }
    const s = Object.assign(Object.create(this), {
      ink, inkCtx: ink.getContext('2d'), crowd: null, onEvent, view: { ...this.view }, cam: { x: 0, y: 0, vx: 0, vy: 0 }, zoom: this.zoom, playhead: 0,
    });
    s.reset();
    s.crowd = this.crowd;
    s.inkCtx.save();
    s.inkCtx.setTransform(1, 0, 0, 1, 0, 0);
    s.inkCtx.drawImage(this.ink, 0, 0);
    s.inkCtx.restore();
    return s;
  }

  // Tekrarın kamerası düşeni, yakınsa itenle birlikte izler
  chase(s) {
    const { shot } = this, [who, by] = shot.ids.map((id) => s?.players.find((p) => p.id === id));
    if (who) {
      const k = by && Math.hypot(by.x - who.x, by.y - who.y) < 700 ? 0.42 : 0;
      shot.to = { x: who.x + ((by?.x ?? 0) - who.x) * k, y: who.y + ((by?.y ?? 0) - who.y) * k };
    }
    if (!who && this.carry.hanging(shot.ids[0])) { const [x, y] = this.carry.where(shot.ids[0]); shot.to = { x, y }; } // asılı duranın yüzü görünsün
    shot.to ??= { x: 0, y: 0 };
    shot.at ??= { ...shot.to };
    const f = Math.min(1, shot.dt * 5);
    shot.at.x += (shot.to.x - shot.at.x) * f;
    shot.at.y += (shot.to.y - shot.at.y) * f;
    return shot;
  }

  // Bekleyen olaylar işlenmeden geçilir
  skip() { for (const q of this.snaps) q.done = true; }

  // Provanın adımları: her arena, bütün işaretler ve çarpışma, patlama, düşme gibi olaylarla
  rehearsal() {
    const s = this.stunt({ crowd: new Crowd(6, 2) });
    const flags = [F_ICE | F_SHIELD, F_BOOST, F_HIDE, F_REVERSE], players = flags.map((_, i) => ({ id: i + 1, name: 'A', color: i, in: true, alive: true }));
    const snap = { n: 0, R: 400, p: players.map((p) => [p.id, p.id * 60, 0, 27]), d: [] };
    snap.pm = new Map(snap.p.map((p) => [p[0], p]));
    const events = [['h', 90, 0, 1200, 1, 2], ['x', 60, 0], ['w', 1, 2, 0, 0, 60, 0], ['g', 1, 0, 0], ['z', 0, 40, 9000], ['k', 1, 0, 0], ['v', 0, 0, 1], ['a', 1, 2, 60, 0], ['y', 2, 120, 0], ['f', 4, 200, 0, 1, 0, 90, 0], ['r', 1, 1, 'pull', 2]];
    s.sample = () => ({ t: 0, clock: 0, R: 400, players: players.map((p, i) => ({ id: p.id, who: p.id, x: p.id * 60, y: 0, r: 27, flags: flags[i], cd: 40 })), decoys: [], bombs: [[1, 0, 90, 700]], ropes: [[1, 2]] });
    return Object.keys(SHAPES).flatMap((shape) => ['playing', 'roundEnd'].map((phase) => (now) => {
      if (phase === 'playing') for (const e of events) s.event(e, snap);
      s.crowd.heat = 1;
      s.draw(now, 0.05, { room: { phase, round: 1, rounds: 2, players, rules: [{ who: 'edge' }, { who: 'center' }], arena: { shape, spin: shape === 'spin' ? 0.5 : 0 } }, meId: 1 });
      return s.canvas;
    }));
  }

  // Saklanan resimler silindi: yerdeki izler gitti, tuvali baştan kurulur
  repaint() { this.ink = store(this.ink.width, this.ink.height); this.inkCtx = this.ink.getContext('2d'); this.turn(this.angle); }

  // Dönen zeminin açısı. Mürekkep hep zemine göre doğru yere damlar.
  turn(angle) {
    this.angle = angle;
    const c = Math.cos(angle), s = Math.sin(angle);
    this.inkCtx.setTransform(c, -s, s, c, INK_R, INK_R);
  }

  // Bağlantı yolu değişti: gecikmeyi baştan ölç
  resync() { this.late = []; this.shifted = 0; }

  resize() {
    const dpr = Math.min(devicePixelRatio || 1, 2);
    this.w = innerWidth;
    this.h = innerHeight;
    const w = Math.floor(this.w * dpr), h = Math.floor(this.h * dpr);
    if (this.canvas.width !== w || this.canvas.height !== h) { this.canvas.width = w; this.canvas.height = h; } // boy vermek tuvali siler; telefonda düşünce yalnız sahne küçülür, o kare boş kalmasın
    this.dpr = dpr;
    this.box = this.stage.getBoundingClientRect();
  }

  // Oyunda arena sahnenin ortasında, giriş ekranlarında sayfanın ortasında durur
  place(inGame) {
    const b = inGame ? this.box : { left: 0, top: 0, width: this.w, height: this.h };
    this.view.x = b.left + b.width / 2;
    this.view.y = b.top + b.height / 2;
    this.fit = (inGame ? Math.min(b.width, b.height) : Math.max(620, Math.min(b.width, b.height) * 1.15)) / 2;
  }

  // Dünyadaki yerin tuvaldeki karşılığı, gazetenin fotoğrafı için
  spot(x, y, w) { const { view: v, cam, dpr } = this; return { canvas: this.canvas, x: dpr * (v.x + cam.x + x * v.s), y: dpr * (v.y + cam.y + y * v.s), w: dpr * v.s * w }; }
  toWorld(px, py) {
    return [(px - this.view.x) / this.view.s, (py - this.view.y) / this.view.s];
  }

  push(snap) {
    const now = performance.now();
    if (this.tour !== null && snap.tour !== this.tour) {
      if (!newer(snap, this)) return; // önceki arenadan geç kalmış kare
      this.reset();
    }
    this.tour = snap.tour;
    this.index(snap);
    // Doğrudan bağlantıda kareler sıra değiştirebilir, geç kalanı yerine koy
    let at = this.snaps.length;
    while (at > 0 && this.snaps[at - 1].n > snap.n) at--;
    this.snaps.splice(at, 0, snap);
    if (this.snaps.length > 60) this.snaps.shift();

    // Geri sayımda dururken gelen kare saat hesabına katılmaz. Katılırsa bekleme süresi gecikme
    // sanılır ve turun ilk saniyeleri tahminle, takılarak çizilir.
    if (snap.still) return;
    const late = now - snap.n;
    // Sunucu bir an durakladıysa saat kalıcı olarak kayar: eski ölçümleri at
    this.shifted = late - this.offset > 300 ? this.shifted + 1 : 0;
    if (this.shifted >= 3) { this.late = []; this.shifted = 0; }

    // Gecikme payı bağlantının dalgalanmasına göre ayarlanır: iyi bağlantı = daha seri kontrol
    this.late.push(late);
    if (this.late.length > 150) this.late.shift();
    this.offset = Math.min(...this.late);
    const spread = this.late.map((v) => v - this.offset).sort((a, b) => a - b)[Math.floor(this.late.length * 0.9)];
    // Kareler seyrek geliyorsa iki kare arasını dolduracak kadar geriden gidilir
    const back = Math.min(20, this.snaps.length - 1);
    const gap = back > 0 ? (this.snaps.at(-1).n - this.snaps.at(-1 - back).n) / back : 17;
    const want = Math.max(32, Math.min(180, spread + gap + 4));
    this.delay += (want - this.delay) * Math.min(0.3, 0.04 * (gap / 17));
  }

  // Kimliğe göre hızlı erişim
  index(snap) {
    snap.pm = new Map(snap.p.map((p) => [p[0], p]));
    snap.dm = new Map(snap.d.map((d) => [d[0], d]));
  }

  // Şu anın iki yanındaki kareler ve aralarındaki oran. Zamanı gelen olayları da işler.
  moment(now) {
    const s = this.snaps;
    if (!s.length) return null;
    const t = this.playhead ?? (this.late.length ? now - this.offset - this.delay : s.at(-1).n);
    let i = s.length - 1;
    while (i > 0 && s[i].n > t) i--;
    const a = s[i], b = s[i + 1];
    for (const q of s) if (!q.done && q.n <= t) { q.done = true; for (const e of q.e) this.event(e, q); }

    const prev = b ? a : s[i - 1] ?? a, next = b ?? a;
    const span = next.n - prev.n;
    // sonraki kare gelmediyse en fazla 80 ms ileriye tahmin et
    const f = span > 0 ? Math.max(0, Math.min((t - prev.n) / span, b ? 1 : 1 + 80 / span)) : 1;
    return { prev, next, f };
  }

  // q'nun önceki karedeki yeriyle arasındaki konum: [x, y, sıçradı mı]. xi: x'in dizideki sırası
  between(map, q, xi, f, limit = 110) {
    const o = map.get(q[0]);
    if (!o || Math.hypot(q[xi] - o[xi], q[xi + 1] - o[xi + 1]) > limit) return [q[xi], q[xi + 1], true];
    return [o[xi] + (q[xi] - o[xi]) * f, o[xi + 1] + (q[xi + 1] - o[xi + 1]) * f, false];
  }

  // Şu an gösterilecek konumlar
  sample(now) {
    const m = this.moment(now);
    if (!m) return null;
    const { prev, next, f } = m;
    const clock = (prev.n + (next.n - prev.n) * f) / 1000;
    const s = {
      t: next.n / 1000,
      clock,
      R: prev.R + (next.R - prev.R) * Math.min(f, 1),
      players: next.p.map((q) => { const [x, y, jump] = this.between(prev.pm, q, 1, f); return { id: q[0], who: q[0], x, y, jump, r: q[3], flags: q[4], cd: q[5] }; }),
      decoys: next.d.map((q) => { const [x, y, jump] = this.between(prev.dm, q, 2, f); return { id: q[0], who: q[1], x, y, jump, r: q[4], flags: 0, cd: 0, decoy: true }; }),
      bombs: next.b,
      ropes: next.i,
    };
    // Düşen, düştüğü kareye varılana kadar arenadadır; yoksa bir an yok olur
    if (this.stands && !next.done) for (const [type, id, x, y] of next.e) {
      const q = type === 'f' && prev.pm.get(id);
      if (q) s.players.push({ id, who: id, x: q[1] + (x - q[1]) * f, y: q[2] + (y - q[2]) * f, r: q[3], flags: q[4], cd: q[5] });
    }
    if (this.flights.size) for (const p of s.players) this.soar(p, clock);
    return s;
  }

  // Aşırılan bir yay çizer: ortada en yüksekte ve biraz büyük
  soar(p, clock) {
    const from = this.flights.get(p.id);
    if (from === undefined) return;
    const k = (clock - from) / TOSS_TIME;
    if (k >= 1) this.flights.delete(p.id);
    if (k <= 0 || k >= 1) return;
    const up = Math.sin(Math.PI * k);
    p.air = true;
    p.lift = 84 * up;
    p.r *= 1 + 0.2 * up;
  }

  // Yüz: çarpışmanın izi, boşluğun kıyısındaki korku
  feel(p, clock, scared) {
    const q = this.dents.get(p.id);
    p.clock = clock;
    if (q) { p.squash = calm.matches ? 0 : squash(q, clock); p.hitFrom = q.a; p.dizzy = dazed(q, clock); if (healed(q, clock)) this.dents.delete(p.id); }
    if (!scared || p.air) return;
    const [room, x, y] = brink(this.shape, p.x, p.y, this.R);
    p.fear = fear(room, p.r);
    p.abyss = [x, y];
  }

  // Darbenin yerindeki gövde ezilir. Sahte kopyanın vuruşu sahibinin adıyla gelir; uzaktaki sahibi ezilse kopya ele verilirdi
  bruise(snap, id, x, y, power, hurt) {
    const all = [...snap.p.map(([i, px, py, r]) => [i, i, px, py, r]), ...snap.d];
    const q = all.find(([i, owner, px, py, r]) => (i === id || owner === id) && Math.hypot(px - x, py - y) < r + 30);
    if (q) this.dents.set(q[0], dent(snap.n / 1000, Math.atan2(y - q[3], x - q[2]), power, hurt));
  }

  // Terlik indi: toz kalkar, altında kalan sersemler
  slap({ id, x, y }, bodies, clock) {
    for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU, v = 330 + (i % 3) * 60; this.bits.push({ x: x + Math.cos(a) * 24, y: y + Math.sin(a) * 24, vx: Math.cos(a) * v, vy: Math.sin(a) * v, r: 7 - (i % 3) * 1.5, color: '#a9b6b2', t: 0, life: 0.3 }); }
    for (const p of bodies) if (!p.air && Math.hypot(p.x - x, p.y - y) < p.r + 16) this.dents.set(p.id, dent(clock, Math.atan2(y - p.y, x - p.x), HARD, true));
    this.onEvent(['slap', id]);
  }

  event(e, snap) {
    const [type] = e;
    const at = (id) => { const p = snap.pm.get(id) ?? this.trail.get(id); return p && (p.x !== undefined ? [p.x, p.y] : [p[1], p[2]]); };
    if (type === 'h') {
      const [, x, y, power, who, other] = e;
      this.crowd.hit(x, y, power, who);
      this.splat(x, y, this.color(who), Math.min(power / 90, 9));
      if (power > HARD) { this.bruise(snap, who, x, y, power, false); this.bruise(snap, other, x, y, power, true); }
      if (power > 900) this.rings.push({ x, y, from: 12, to: 80, color: this.color(who), life: 0.28, t: 0, w: 9 }); // atılarak vuruş
      // Kamera yalnızca kendi çarpışmalarında, darbenin yönünde esner
      const mine = (who === this.meId || other === this.meId) && at(this.meId);
      if (mine) this.kick(mine[0] - x, mine[1] - y, Math.min(5, power / 200));
    } else if (type === 'x') {
      const [, x, y] = e;
      this.crowd.boom(x, y);
      this.rings.push({ x, y, from: 20, to: BOMB_R, color: INK, life: 0.4, t: 0, w: 14 });
      this.burst(x, y, INK, 22, 620);
      const g = this.inkCtx.createRadialGradient(x, y, 4, x, y, BOMB_R * 0.7);
      g.addColorStop(0, 'rgba(28,36,48,.5)');
      g.addColorStop(1, 'rgba(28,36,48,0)');
      this.inkCtx.fillStyle = g;
      this.inkCtx.fillRect(x - BOMB_R, y - BOMB_R, BOMB_R * 2, BOMB_R * 2);
      this.kick(-x, -y, 5);
    } else if (type === 'w') {
      const [, a, b, x1, y1, x2, y2] = e;
      this.rings.push({ x: x1, y: y1, from: 60, to: 12, color: this.color(b), life: 0.3, t: 0, w: 6 });
      this.rings.push({ x: x2, y: y2, from: 60, to: 12, color: this.color(a), life: 0.3, t: 0, w: 6 });
    } else if (type === 'g') {
      const [, id, x, y] = e, lane = laneOf(this.shape, snap.R), [fx, fy] = this.carry.where(id) ?? lane.at(lane.near(x, y));
      this.slippers.push({ id, x, y, from: [fx, fy], at: snap.n / 1000, turn: Math.random() * TAU });
    } else if (type === 'z') {
      const a = -(this.spin ?? 0) * snap.n / 1000, c = Math.cos(a), q = Math.sin(a);
      this.frost.push({ x: e[1] * c - e[2] * q, y: e[1] * q + e[2] * c, until: snap.n + e[3] });
    } else if (type === 'k') {
      const q = this.dents.get(e[1]); if (q) q.hurt = false; // kalkan darbeyi yemez
      this.rings.push({ x: e[2], y: e[3], from: 14, to: 95, color: GOLD, life: 0.35, t: 0, w: 10 });
      this.burst(e[2], e[3], GOLD, 10, 420);
    } else if (type === 'v') {
      const [, x, y, who] = e;
      this.burst(x, y, this.color(who), 12, 260);
    } else if (type === 'a') {
      const [, by, id, x, y] = e;
      this.flights.set(id, snap.n / 1000);
      this.arcs.push({ id, color: this.color(id), pts: [], t: 0 });
      this.rings.push({ x, y, from: 20, to: 74, color: this.color(by), life: 0.3, t: 0, w: 8 });
      this.pops.push({ id: by, x, y, text: 'AŞIRDI', size: 20, t: -TOSS_TIME, color: this.color(by) }); // konunca yazar, uçanı örtmesin
    } else if (type === 'y') {
      const [, , x, y] = e;
      this.burst(x, y, '#a9b6b2', 9, 260);
      this.rings.push({ x, y, from: 18, to: 70, color: INK, life: 0.26, t: 0, w: 6 });
    } else if (type === 'f') {
      const [, id, x, y, killer, , vx, vy] = e;
      const r = this.trail.get(id)?.r ?? 27;
      if (!this.stands) { this.crowd.fall(id, x, y, killer); this.fallers.push({ id, x, y, vx, vy, r, t: 0 }); } else { // kenarı yeni geçmiştir, bütünüyle boşluğa alınır
        const [room, ox, oy] = brink(this.shape, x, y, snap.R), d = Math.max(0, room + Math.min(r, 36));
        this.crowd.focus = [x, y];
        this.carry.add(id, x, y, vx, vy, { r, out: [x + ox * d, y + oy * d], by: killer });
      }
    } else if (type === 'r') {
      const [, , id, what, depth] = e;
      const p = at(id);
      if (p) {
        this.pops.push({ id, x: p[0], y: p[1], text: WHAT[what].shout + (depth > 1 ? ` ×${depth}` : ''), size: 13 + depth * 3, t: 0 });
        if (what === 'pull') this.rings.push({ x: p[0], y: p[1], from: 420, to: 30, color: STAMP, life: 0.35, t: 0, w: 5 });
      }
    }
    this.onEvent(e);
  }

  // Yasası yüzünden düşüldü: mührü, düşülen yerin yanında zemine iner
  seal(rule, own, x, y) { this.seals.add(rule, own, x, y, (a, b) => margin(this.shape, a, b, this.R ?? ARENA_R)); }

  color(id) { return COLORS[this.colors?.get(id) ?? 7].hex; }

  // Sönümlü yay: rastgele titreme yok, tek ve yumuşak bir esneme. n: yaklaşık piksel
  kick(dx, dy, n) {
    if (calm.matches) return;
    const d = Math.hypot(dx, dy) || 1, v = n * 55;
    this.cam.vx = Math.max(-330, Math.min(330, this.cam.vx + (dx / d) * v));
    this.cam.vy = Math.max(-330, Math.min(330, this.cam.vy + (dy / d) * v));
  }

  moveCamera(dt) {
    const c = this.cam, damp = Math.exp(-38 * dt);
    c.vx = (c.vx - c.x * 600 * dt) * damp;
    c.vy = (c.vy - c.y * 600 * dt) * damp;
    c.x += c.vx * dt;
    c.y += c.vy * dt;
  }

  burst(x, y, color, n, speed) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * TAU, v = speed * (0.3 + Math.random() * 0.7);
      this.bits.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, r: 3 + Math.random() * 6, color, t: 0, life: 0.3 + Math.random() * 0.3 });
    }
  }

  splat(x, y, color, n) {
    this.burst(x, y, color, n, 420);
    const c = this.inkCtx;
    c.fillStyle = color;
    c.globalAlpha = 0.3;
    for (let i = 0; i < n * 1.5; i++) {
      const a = Math.random() * TAU, d = Math.random() ** 2 * 85;
      c.beginPath();
      c.arc(x + Math.cos(a) * d, y + Math.sin(a) * d, 1.5 + Math.random() * 7 * (1 - d / 110), 0, TAU);
      c.fill();
    }
    c.globalAlpha = 1;
  }

  // dark: lobide PvP seçili, guests: maç dışında tribünün tuttuğu kişiler, party: maç bitti, tribün kutluyor
  draw(now, dt, { room, meId, guests = room?.players ?? [], party = false, dark = false }) {
    const { ctx } = this;
    this.meId = meId;
    const bet = room?.players.find((p) => p.id === meId)?.bet;
    this.betOn = bet?.won === null ? bet.on : null; // hayaletin bahis oynadığı kişi
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    if (dark) return drawHall(ctx, this.w, this.h, now);
    ctx.clearRect(0, 0, this.w, this.h);
    this.colors = new Map(guests.map((p) => [p.id, p.color]));
    const names = new Map(guests.map((p) => [p.id, p.name]));
    this.place(!!room);
    this.shape = room?.arena?.shape ?? 'disc';
    this.spin = room?.arena?.spin ?? 0;
    const s = room ? this.sample(now) : null;
    const R = this.R = s ? s.R : ARENA_R;
    this.turn(s ? this.spin * s.clock : 0);

    // Arena küçüldükçe hafifçe yaklaş. Çevrede seyircilere yer kalır.
    const zoom = Math.max(R * (this.shape === 'twin' ? 1.12 : 1.2), 380);
    this.zoom += (zoom - this.zoom) * Math.min(1, dt * 2);
    this.view.s = this.fit / this.zoom;
    if (this.shot) {
      const { at, near } = this.chase(s), close = calm.matches ? 0 : near;
      this.view.s *= 1 + 0.65 * close;
      this.view.x -= at.x * this.view.s * close; this.view.y -= at.y * this.view.s * close;
    }
    const lean = s && this.guest?.lean(s, dt);
    if (lean) { this.view.s *= 1 + 0.1 * lean.k; this.view.x -= lean.x * this.view.s * 0.2 * lean.k; this.view.y -= lean.y * this.view.s * 0.2 * lean.k; }
    this.moveCamera(dt);

    ctx.save();
    ctx.translate(this.view.x + this.cam.x, this.view.y + this.cam.y);
    ctx.scale(this.view.s, this.view.s);

    this.drawAround(now, dt, R, room, names, party);
    if (R > 1) this.drawArena(R, room, s ? s.t * 1000 : 0);
    if (this.seals.list.length) this.seals.draw(ctx, this.inkCtx, dt, calm.matches, (q) => { this.kick(0, 1, q.own ? 7 : 3); this.onEvent(['seal', q.own]); });
    if (this.carry.list.length) this.carry.update(dt, laneOf(this.shape, R), this.crowd.fans, room?.phase === 'roundEnd');

    if (s) {
      const bodies = [...s.decoys, ...s.players].sort((a, b) => !!a.air - !!b.air || a.y - b.y); // havadaki en üstte
      for (const b of s.bombs) this.drawBomb(b);
      this.drawRopes(s);
      const tense = room.phase === 'playing' || !!this.shot;
      for (const p of bodies) { this.track(p, dt); this.feel(p, s.clock, tense); }
      for (const q of this.slippers) if (!flat(q, s.clock)) shade(ctx, q, s.clock);
      this.guest?.draw(ctx, s, { shape: this.shape, now, color: (id) => this.color(id) });
      for (const p of bodies) this.drawBody(p, now, p.id === meId);
      this.drawFx(dt);
      this.carry.draw(ctx, (id) => this.color(id), (id, x, y) => this.label(id === meId ? `▼ ${names.get(id) ?? ''}` : names.get(id) ?? '', x, y - 9, id === meId ? 15 : 13, INK, id === meId ? 800 : 600));
      for (const q of this.slippers) {
        throwing(ctx, q, s.clock, this.color(q.id));
        if (!q.down && flat(q, s.clock)) { q.down = true; if (s.clock - q.at < 1) this.slap(q, bodies, s.clock); } // sekme arkadayken inenler toplu patlamasın
      }
      this.slippers = this.slippers.filter((q) => !gone(q, s.clock));
      for (const p of bodies) if (!(p.flags & F_HIDE) || p.id === meId) this.drawName(p, names.get(p.who) ?? '', p.id === meId);
      this.drawPops(dt);
    }
    if (room?.phase !== 'playing') this.crowd.drawScraps(ctx, dt, (id) => this.color(id));
    ctx.restore();
  }

  // Mekân ve seyirciler
  drawAround(now, dt, R, room, names, party) {
    const { ctx, view, crowd, shape } = this, t = now / 1000;
    const phase = party ? 'party' : room?.phase ?? 'idle';
    const held = phase === 'roundEnd' && (this.carry.hanging() || this.snaps.some((q) => !q.done && q.e.some(([type]) => type === 'f'))); // son düşen gitmeden tribün kutlamaz
    if (phase !== this.mood && !held) {
      if (phase === 'party') crowd.party();
      if (phase === 'countdown') crowd.startWave();
      if (phase === 'roundEnd') crowd.party(room.last?.winner ?? null);
      this.mood = phase;
    }
    crowd.slogans = SLOGANS[shape];
    const left = ['playing', 'roundEnd'].includes(room?.phase) ? room.players.filter((p) => p.in && (p.alive || this.carry.hanging(p.id))).map((p) => p.id) : undefined;
    crowd.update(dt, seatOf(shape, R), [...names.keys()], left);
    const seen = [...this.toWorld(-20, -20), ...this.toWorld(this.w + 20, this.h + 20)];
    drawGround(ctx, { shape, R, base: ARENA_R * SHAPES[shape].size, now: t, seen, angle: this.angle, spin: this.spin, heat: crowd.heat });
    const boat = shape === 'twin';
    crowd.draw(ctx, { seen, color: (id) => this.color(id), name: (id) => names.get(id), under: boat ? paperBoat(t) : null, over: boat ? paperHull : null });
    if (phase === 'playing') crowd.drawScraps(ctx, dt, (id) => this.color(id));
  }

  drawArena(R, room, t) {
    const { ctx, shape, angle } = this;
    const floor = (color, y) => {
      ctx.save();
      ctx.translate(0, y);
      ctx.fillStyle = color;
      ctx.beginPath(); outline(ctx, shape, R); ctx.fill();
      ctx.restore();
    };
    floor('rgba(8,24,30,.45)', 28);
    floor('#a9782f', 14);
    floor(PAPER, 0);
    ctx.save();
    ctx.beginPath(); outline(ctx, shape, R); ctx.clip();
    ctx.rotate(angle); // mürekkep ve buz, dönen zeminle birlikte döner
    ctx.drawImage(this.ink, -INK_R, -INK_R);
    this.drawFrost(t);
    if (shape === 'spin') this.drawSpokes(R, room.arena.spin);
    ctx.restore();

    // Düşme sınırındaki halat ve mühür
    strawRope(ctx, (grow) => outline(ctx, shape, R, grow));
    ctx.strokeStyle = STAMP;
    for (const [x, r] of seals(shape, R)) if (r > 90) this.drawSeal(x, r, room);

    // Yere bağlı yasaların sınırları
    ctx.save();
    ctx.beginPath(); outline(ctx, shape, R); ctx.clip();
    ctx.setLineDash([16, 14]);
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#c92a2a';
    const rings = { edge: () => edgeRings(shape, R), center: () => [[0, SHAPES[shape].center * R]] };
    for (const who of Object.keys(rings)) {
      if (!room?.rules.some((r) => r.who === who)) continue;
      for (const [x, r] of rings[who]()) { ctx.beginPath(); ctx.arc(x, 0, Math.max(0, r), 0, TAU); ctx.stroke(); }
    }
    ctx.restore();
  }

  // İnce iç çizgi ve çevresinde dönen yazı
  drawSeal(x, R, room, color = STAMP) {
    const { ctx } = this;
    const round = room && (room.round === room.rounds ? 'FİNAL TURU ★ ' : `${room.round}. TUR ★ `);
    const unit = `${room?.law === false ? 'BALL' : 'BALL-LAW'} ★ ${round ?? ''}`;
    const r = R - 25, step = 15.5;
    const count = Math.max(1, Math.floor((TAU * r) / (step * unit.length)));
    const text = unit.repeat(count), da = TAU / text.length;
    ctx.save();
    ctx.translate(x, 0);
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(0, 0, R - 44, 0, TAU); ctx.stroke();
    // Yazının harfleri yan yana, 32x40'lık kutularda
    const sheet = stamp(ctx, `mühür|${unit}|${color}`, unit.length * 32, 40, (c) => {
      c.fillStyle = color;
      c.font = `800 25px ${FONT}`;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      for (let i = 0; i < unit.length; i++) c.fillText(unit[i], i * 32 + 16, 20);
    });
    const cell = sheet.width / unit.length;
    ctx.rotate(this.angle);
    for (let i = 0; i < text.length; i++) {
      ctx.drawImage(sheet, (i % unit.length) * cell, 0, cell, sheet.height, -16, -r - 20, 32, 40);
      ctx.rotate(da);
    }
    ctx.restore();
  }

  // Zeminin döndüğünü ve hangi yöne döndüğünü gösteren oklar
  drawSpokes(R, spin) {
    const { ctx } = this, dir = Math.sign(spin);
    ctx.strokeStyle = 'rgba(75,43,160,.22)';
    ctx.lineWidth = 10;
    ctx.lineCap = 'round';
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * TAU, end = a + dir * 0.9, r = R * 0.55;
      const x = Math.cos(end) * r, y = Math.sin(end) * r;
      ctx.beginPath();
      ctx.arc(0, 0, r, a, end, dir < 0);
      for (const side of [-1, 1]) {
        const b = end - dir * 0.16, q = r + side * R * 0.07;
        ctx.moveTo(x, y);
        ctx.lineTo(Math.cos(b) * q, Math.sin(b) * q);
      }
      ctx.stroke();
    }
    ctx.lineCap = 'butt';
  }

  // Lekeler tek şekil olarak boyanır, üst üste binenler koyulaşmaz
  drawFrost(t) {
    this.frost = this.frost.filter((f) => f.until > t);
    const { ctx } = this;
    ctx.fillStyle = 'rgba(93,183,242,.42)';
    ctx.beginPath();
    for (const f of this.frost) {
      const r = FROST_R * Math.min(1, (f.until - t) / 500);
      ctx.moveTo(f.x + r, f.y);
      ctx.arc(f.x, f.y, r, 0, TAU);
    }
    ctx.fill();
  }

  drawRopes(s) {
    const { ctx } = this, at = new Map(s.players.map((p) => [p.id, p]));
    for (const [i, j] of s.ropes) {
      const a = at.get(i), b = at.get(j);
      if (!a || !b) continue;
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y);
      ctx.strokeStyle = '#6b3f1a'; ctx.lineWidth = 8; ctx.stroke();
      ctx.strokeStyle = '#d9a866'; ctx.lineWidth = 4; ctx.setLineDash([9, 6]); ctx.stroke();
      ctx.setLineDash([]);
    }
  }

  drawBomb([, x, y, left]) {
    const { ctx } = this;
    const f = Math.max(0, 1 - left / 1500);
    ctx.strokeStyle = `rgba(${this.tone.blast},.45)`;
    ctx.lineWidth = 3;
    ctx.setLineDash([10, 10]);
    ctx.beginPath(); ctx.arc(x, y, BOMB_R, 0, TAU); ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = `rgba(${this.tone.blast},.12)`;
    ctx.beginPath(); ctx.arc(x, y, BOMB_R * f, 0, TAU); ctx.fill();
    const blink = Math.sin(f * f * 60) > 0;
    ctx.fillStyle = blink ? '#c92a2a' : this.tone.fuse;
    ctx.beginPath(); ctx.arc(x, y, 17 + f * 6, 0, TAU); ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.arc(x - 6, y - 6, 4, 0, TAU); ctx.fill();
  }

  // Hız, bakış yönü ve kâğıttaki mürekkep izi
  track(p, dt) {
    const old = this.trail.get(p.id);
    let vx = 0, vy = 0, fx = old?.fx ?? 1, fy = old?.fy ?? 0;
    if (old && !p.jump) {
      const dx = p.x - old.x, dy = p.y - old.y, d = Math.hypot(dx, dy);
      if (d < 110) {
        vx = dx / Math.max(dt, 0.004); vy = dy / Math.max(dt, 0.004);
        if (d > 0.4) {
          const k = Math.min(1, dt * 14);
          fx += (dx / d - fx) * k; fy += (dy / d - fy) * k;
        }
      }
    }
    p.vx = vx; p.vy = vy; p.fx = fx; p.fy = fy;
    // İz, eşit aralıklı çok soluk damlalardan oluşur: ekran hızı ne olursa olsun aynı ve kesintisiz görünür
    let ink = old?.ink;
    if (!ink || p.jump) ink = [p.x, p.y];
    let gap = Math.hypot(p.x - ink[0], p.y - ink[1]);
    if (p.flags & F_HIDE || p.air) { ink = [p.x, p.y]; gap = 0; } // görünmeyen ve havadaki iz bırakmaz
    if (p.air && !(p.flags & F_HIDE)) this.arcs.findLast((q) => q.id === p.id)?.pts.push([p.x, p.y - p.lift]);
    if (gap >= 4) {
      const c = this.inkCtx, dash = p.flags & F_DASH;
      const sx = ((p.x - ink[0]) / gap) * 4, sy = ((p.y - ink[1]) / gap) * 4;
      c.fillStyle = this.color(p.who);
      c.globalAlpha = dash ? 0.055 : 0.03;
      ink = [...ink];
      for (; gap >= 4; gap -= 4) {
        ink[0] += sx; ink[1] += sy;
        c.beginPath(); c.arc(ink[0], ink[1], p.r * (dash ? 0.75 : 0.45), 0, TAU); c.fill();
      }
      c.globalAlpha = 1;
    }
    this.trail.set(p.id, { x: p.x, y: p.y, r: p.r, fx, fy, ink });
  }

  drawBody(p, now, mine) {
    const { ctx } = this;
    const color = this.color(p.who), r = p.r;
    const speed = Math.hypot(p.vx, p.vy);
    const st = Math.min(0.22, speed / 4200);
    ctx.save();
    ctx.translate(p.x, p.y);
    // Görünmeyenin yalnızca gözleri kalır; kendisi soluk bir çember görür
    const hidden = p.flags & F_HIDE;
    if (!hidden) {
      ctx.fillStyle = this.tone.shade;
      ctx.beginPath(); ctx.ellipse(0, r * 0.3, r, r * 0.92, 0, 0, TAU); ctx.fill();
    }
    if (p.lift) ctx.translate(0, -p.lift); // cazgır çağırınca zıplar

    if (mine) {
      ctx.strokeStyle = this.tone.line;
      ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(0, 0, r + 9, -Math.PI / 2, -Math.PI / 2 + TAU * (1 - p.cd / 100)); ctx.stroke();
    }
    if (p.flags & F_SHIELD && (!hidden || mine)) {
      ctx.strokeStyle = GOLD;
      ctx.lineWidth = 5;
      ctx.beginPath(); ctx.arc(0, 0, r + 16, 0, TAU); ctx.stroke();
    }
    if (p.flags & F_ICE && (!hidden || mine)) {
      ctx.strokeStyle = '#3f9fd8';
      ctx.lineWidth = 5;
      ctx.setLineDash([9, 7]);
      ctx.beginPath(); ctx.arc(0, 0, r + 5, 0, TAU); ctx.stroke();
      ctx.setLineDash([]);
    }

    if (p.squash) { // darbenin geldiği yön yerinde kalır, gövde oraya yığılır
      ctx.rotate(p.hitFrom); ctx.translate(r * p.squash, 0); ctx.scale(1 - p.squash, 1 + p.squash * 0.7); ctx.rotate(-p.hitFrom);
    }
    ctx.save();
    ctx.globalAlpha = !hidden ? 1 : mine ? 0.3 : 0;
    ctx.rotate(Math.atan2(p.vy, p.vx));
    ctx.scale(1 + st, 1 - st);
    ctx.fillStyle = color;
    ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.fill();
    if (p.flags & F_BOOST) {
      ctx.fillStyle = 'rgba(255,255,255,.45)';
      for (const k of [-0.5, 0, 0.5]) ctx.fillRect(-r * 0.95, k * r - 1.5, r * 0.6, 3);
    }
    ctx.restore();

    // Gözler gidilen yöne, kıyıda boşluğa bakar; ters kontrolde fırıl fırıl döner
    const k = p.fear ?? 0, look = k ? [p.fx + (p.abyss[0] - p.fx) * k, p.fy + (p.abyss[1] - p.fy) * k] : [p.fx, p.fy];
    eyes(ctx, r, look, { wide: k * 0.8, dizzy: p.dizzy, spin: p.flags & F_REVERSE ? now / 90 : null, rim: !!hidden });
    if (k > 0.5 && !hidden) sweat(ctx, r, p.clock, p.abyss[0] > 0 ? -1 : 1);
    ctx.restore();
  }

  // px: ekrandaki boyu. Kamera ölçeği dışında, tam sayı boyda yazılır; yoksa yakınlaşırken her karede yeniden üretilir.
  label(text, x, y, px, fill, weight = 600) {
    const { ctx, view, cam, dpr } = this;
    ctx.save();
    ctx.setTransform(dpr, 0, 0, dpr, dpr * (view.x + cam.x + x * view.s), dpr * (view.y + cam.y + y * view.s));
    ctx.font = `${weight} ${Math.round(px)}px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    ctx.lineJoin = 'round';
    ctx.lineWidth = 4;
    ctx.strokeStyle = this.tone.halo;
    ctx.strokeText(text, 0, 0);
    ctx.fillStyle = fill;
    ctx.fillText(text, 0, 0);
    ctx.restore();
  }

  drawName(p, name, mine) {
    this.label(mine ? `▼ ${name}` : name, p.x, p.y - p.r - 14 - (p.air ? p.lift : 0), mine ? 16 : 14, INK, mine ? 800 : 600);
    // Sahte kopyada da yazar, yoksa hangisinin gerçek olduğu belli olurdu
    if (p.who === this.betOn) this.label('bahsin', p.x, p.y + p.r + 14 + 14 / this.view.s, 15, '#4b2ba0', 800);
  }

  drawFallers(dt) {
    const { ctx } = this;
    this.fallers = this.fallers.filter((f) => (f.t += dt) < 0.7);
    for (const f of this.fallers) {
      f.x += f.vx * dt * 0.6; f.y += (f.vy * 0.6 + 500 * f.t) * dt;
      const k = 1 - f.t / 0.7;
      ctx.globalAlpha = Math.min(1, k * 1.6);
      ctx.fillStyle = this.color(f.id);
      ctx.beginPath(); ctx.arc(f.x, f.y, f.r * k, 0, TAU); ctx.fill();
      ctx.globalAlpha = 1;
    }
  }

  drawArcs(dt) {
    const { ctx } = this;
    this.arcs = this.arcs.filter((q) => (q.t += dt) < 0.75);
    ctx.lineCap = 'round';
    for (const { pts, t, color } of this.arcs) {
      ctx.strokeStyle = color;
      for (let i = 1; i < pts.length; i++) {
        const k = i / pts.length;
        ctx.globalAlpha = 0.55 * Math.min(1, (0.75 - t) / 0.4) * k;
        ctx.lineWidth = 4 + 16 * k;
        ctx.beginPath(); ctx.moveTo(...pts[i - 1]); ctx.lineTo(...pts[i]); ctx.stroke();
      }
    }
    ctx.globalAlpha = 1;
    ctx.lineCap = 'butt';
  }

  drawFx(dt) {
    const { ctx } = this;
    if (this.arcs.length) this.drawArcs(dt);
    this.rings = this.rings.filter((q) => (q.t += dt) < q.life);
    for (const q of this.rings) {
      const f = q.t / q.life;
      ctx.globalAlpha = 1 - f * 0.8;
      ctx.strokeStyle = q.color;
      ctx.lineWidth = q.w * (1 - f * 0.7);
      ctx.beginPath(); ctx.arc(q.x, q.y, q.from + (q.to - q.from) * f, 0, TAU); ctx.stroke();
    }
    this.bits = this.bits.filter((q) => (q.t += dt) < q.life);
    for (const q of this.bits) {
      q.x += q.vx * dt; q.y += q.vy * dt;
      ctx.globalAlpha = 1 - q.t / q.life;
      ctx.fillStyle = q.color;
      ctx.beginPath(); ctx.arc(q.x, q.y, q.r, 0, TAU); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  drawPops(dt) {
    // Yazılar oyuncuyu takip eder; aynı oyuncununkiler üst üste binmek yerine alt alta dizilir
    this.pops = this.pops.filter((q) => (q.t += dt) < 0.9);
    const rows = new Map();
    for (let i = this.pops.length - 1; i >= 0; i--) {
      const q = this.pops[i], row = rows.get(q.id) ?? 0;
      if (row > 2 || q.t < 0) continue;
      rows.set(q.id, row + 1);
      const p = this.trail.get(q.id) ?? q;
      this.ctx.globalAlpha = Math.min(1, (0.9 - q.t) * 4);
      const grow = q.t < 0.1 ? 0.6 + q.t * 4 : 1;
      this.label(q.text, p.x, p.y - (p.r ?? 27) - 14 - (20 + row * 19) / this.view.s, q.size * grow, q.color ?? this.tone.note, 800);
    }
    this.ctx.globalAlpha = 1;
  }
}
