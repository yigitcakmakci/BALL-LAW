// PvP Arena'yı çizer: karanlık mekân, görüş alanı, ışıklar, mermiler. Toplar SUMO ile aynıdır.
import { F_HIDE } from './shared.js';
import { MAPS, loadMap, ray } from './maps.js';
import { DASH_COOL, F_BOUNCE, F_JAM, F_RELOAD, F_REVEAL, GUNS, GUN_IDS, PVP_WHAT, TEAMS, VISION, ZONE_START, angleOf, spreadOf } from './pvp.js';
import { Renderer } from './render.js';
import { drop, guard } from './vault.js';
import { BRASS, FOE, FRIEND, NIGHT, PALE, drawAir, drawBlocks, drawLamps, glow, lampsOf, paintFloor, works } from './night.js';
import { FEEL, Impact } from './noir/impact.js';
import { drawOutside, paintOutside } from './noir/outside.js';
import { chalk, pop, tape, tent } from './noir/scene.js';

const INK = '#0a0e14', STEEL = '#b9c6d2', FIRE = '255,190,90';
const FONT = '"Barlow Condensed", "Arial Narrow", sans-serif', TYPE = '"Courier Prime", "Courier New", monospace';
const TAU = Math.PI * 2;
const VIEW_AREA = 1420 * 900; // ekran ne olursa olsun haritanın bu kadarı görünür, büyük ekran avantaj sağlamaz
const MASK = 0.5; // görüş maskesi yarı çözünürlükte
const PHOTO = { w: 640, h: 400, at: 1.9 }; // olay yerinin fotoğrafı ve çekildiği an (sn)
const { hypot, cos, sin, atan2, min, max, floor } = Math;
const calm = matchMedia('(prefers-reduced-motion: reduce)');

export class BattleView extends Renderer {
  stands = false;
  tone = { line: PALE, halo: INK, note: '#d3c4ff', shade: 'rgba(0,0,0,.4)', fuse: BRASS, blast: '255,140,90' };

  constructor(canvas, stage, options) {
    super(canvas, stage, options);
    this.mask = document.createElement('canvas');
    this.maskCtx = this.mask.getContext('2d');
    this.eye = { x: 0, y: 0 }; // bakılan nokta
    this.lean = { x: 0, y: 0 }; // nişan yönüne doğru kayma
    this.shown = 0; // ekranda görünen sunucu zamanı (ms)
    this.watch = 0; // ölünce izlenen takım arkadaşı
    this.seenShapes = new Map();
    this.bodies = [];
    this.dark = 0; // tur başındaki elektrik kesintisi
    this.rise = 0; // olay yerine yukarıdan bakış: 0 oyundaki yakınlık, 1 bütün harita
    this.photo = null; // son turun olay yeri fotoğrafı: { canvas, url }
  }

  setMap(id) {
    if (this.map?.id === id) return;
    this.map = loadMap(id);
    this.ink.width = this.map.w;
    this.ink.height = this.map.h;
    this.labels = labelsFor(this.map);
    this.lamps = lampsOf(this.map);
    this.ground = paintFloor(this.map, this.lamps);
    this.surround();
    this.seenShapes.clear();
    this.reset();
  }
  surround() { if (this.bare) return; drop(this.outside?.canvas); this.outside = paintOutside(this.map); }

  // Provanın adımları: her harita önce boş, sonra dostu düşmanıyla
  rehearsal() {
    const mask = document.createElement('canvas');
    const stunt = this.stunt({ map: null, bare: true, outside: null, lit: new Set([0]), marks: [], mask, maskCtx: mask.getContext('2d'), seenShapes: new Map(), eye: { x: 0, y: 0 }, lean: { x: 0, y: 0 } });
    const ball = { x: 0, y: 0, r: 26, flags: 0, a: 0, gun: 'pistol', hp: 60, cd: 0 };
    const own = { ...ball, id: 1, vx: 0, vy: 0, dashCd: 0, heat: 0, jam: 0, reload: 0, flash: 0 };
    const cast = { R: 300, t: ZONE_START, players: [{ ...ball, id: 1, who: 1 }, { ...ball, id: 2, who: 2, x: 90 }], decoys: [], bombs: [], bullets: [{ who: 2, x: 60, y: 40, a: 0 }], nades: [{ kind: 0, x: 40, y: 60 }], smokes: [[0, 120, 100, 1]] };
    const play = (now, phase, s) => {
      stunt.sample = () => s;
      stunt.draw(now, 0.016, {
        room: { phase, round: 1, players: [{ id: 1, name: 'A', color: 0, team: 0 }, { id: 2, name: 'B', color: 1, team: 1 }] },
        meId: 1, pilot: { pose: () => s && { ...own }, shots: [] }, pointer: { x: 400, y: 200 },
      });
      return stunt.canvas;
    };
    return Object.keys(MAPS).flatMap((id) => [
      () => { stunt.setMap(id); stunt.ctx.drawImage(stunt.ground, 0, 0); return stunt.canvas; },
      (now) => play(now, 'buy', null),
      (now) => { stunt.flash(0, 0, 200, 1, 1); return play(now, 'playing', cast); },
    ]);
  }

  reset() {
    super.reset();
    this.stings = []; // vurulma yönü göstergeleri: { a, t }
    this.feel = new Impact(); // ateşin ve isabetin hissi
    this.noises = [];
    this.lights = []; // namlu ve patlama ışıkları: { x, y, r, rgb, a, t, life }
    this.focus = null;
    this.marks = []; // düşenler, sırasıyla: { n, id, by, how, x, y, seen }
    this.lit = new Set(); // yanan lambalar
    this.rise = 0;
    this.survey = 0; // olay yerine kaç saniyedir bakılıyor
    if (this.map) this.inkCtx.clearRect(-this.map.w / 2, -this.map.h / 2, this.map.w, this.map.h);
  }

  repaint() { super.repaint(); if (this.map) { this.ground = paintFloor(this.map, this.lamps); this.surround(); } }
  turn() { this.angle = 0; this.inkCtx.setTransform(1, 0, 0, 1, this.ink.width / 2, this.ink.height / 2); }

  index(snap) {
    super.index(snap);
    snap.qm = new Map(snap.q.map((q) => [q[0], q]));
    snap.gm = new Map(snap.g.map((g) => [g[0], g]));
  }

  sample(now) {
    const m = this.moment(now);
    if (!m) return null;
    const { prev, next, f } = m;
    this.shown = prev.n + (next.n - prev.n) * f;
    const aim = (map, id, a, i) => { const o = map.get(id); if (!o) return angleOf(a); const d = ((a - o[i] + 98304) % 65536) - 32768; return angleOf(o[i] + d * min(1, f)); };
    return {
      R: prev.R + (next.R - prev.R) * min(f, 1),
      t: this.shown / 1000,
      players: next.p.map((q) => {
        const [x, y, jump] = this.between(prev.pm, q, 1, f);
        return { id: q[0], who: q[0], x, y, jump, r: q[3], flags: q[4], a: aim(prev.pm, q[0], q[5], 5), gun: q[6], hp: q[7], cd: 0 };
      }),
      decoys: next.d.map((q) => {
        const [x, y, jump] = this.between(prev.dm, q, 2, f);
        return { id: q[0], who: q[1], x, y, jump, r: q[4], flags: 0, a: aim(prev.dm, q[0], q[5], 5), gun: q[6], hp: 100, cd: 0, decoy: true };
      }),
      bombs: next.b,
      bullets: next.q.map((q) => { const [x, y] = this.between(prev.qm, q, 2, f, 260); return { id: q[0], who: q[1], x, y, a: angleOf(q[4]) }; }),
      nades: next.g.map((q) => { const [x, y] = this.between(prev.gm, q, 2, f, 260); return { kind: q[1], x, y }; }),
      smokes: next.m,
    };
  }

  // Sunucudan gelen olayların görüntüsü; sesi ve yazıyı onEvent halleder
  event(e, snap) {
    const [type] = e, at = (id) => { const p = snap.pm.get(id); return p && [p[1], p[2]]; };
    if (type === 'b') { if (e[1] !== this.meId || this.shot) this.fire(e[1], GUN_IDS[e[4]], e[2], e[3], angleOf(snap.pm.get(e[1])?.[5] ?? 0)); } // kendi atışımız çoktan göründü
    else if (type === 'h') {
      const [, x, y, victim, by, damage, aim] = e, a = angleOf(aim), { feel } = this;
      feel.spray(x, y, a, this.color(victim), damage, this.inkCtx);
      feel.strike(victim, a);
      if (victim === this.meId) {
        this.stings.push({ a: a + Math.PI, t: 0 });
        if (!this.shot) { this.kick(cos(a), sin(a), 2 + damage / 6); feel.shake(min(0.9, 0.34 + damage / 90)); feel.edge = { a, t: 0, k: min(0.6, 0.24 + damage / 130) }; }
      } else if (by === this.meId) {
        feel.confirm();
        if (damage > 0) this.tally(victim, x, y, damage, snap.n);
      }
    } else if (type === 'x') {
      const [, x, y, R] = e;
      this.rings.push({ x, y, from: 20, to: R, color: BRASS, life: 0.4, t: 0, w: 14 });
      this.burst(x, y, BRASS, 16, 640);
      this.burst(x, y, STEEL, 12, 420);
      this.flash(x, y, R * 2.4, 1, 0.45);
      this.scorch(x, y, R * 0.6);
      const near = this.focus && !this.shot ? max(0, 1 - hypot(this.focus.x - x, this.focus.y - y) / 1000) : 0;
      if (near) { this.kick(this.focus.x - x, this.focus.y - y, 13 * near ** 2); this.feel.shake(near); }
    } else if (type === 'q') this.rings.push({ x: e[1], y: e[2], from: 10, to: 260, color: '#ffffff', life: 0.35, t: 0, w: 26 });
    else if (type === 'n') this.noises.push({ x: e[1], y: e[2], t: 0 });
    else if (type === 'f') {
      const [, id, x, y, by, , how, vx, vy] = e, old = this.trail.get(id), seen = !!old && hypot(old.x - x, old.y - y) < 200;
      const mark = { n: this.marks.length + 1, id, by, how, x, y, r: old?.r ?? 24, seen };
      this.marks.push(mark);
      if (seen) {
        this.fallers.push({ id, x, y, vx, vy, r: old.r, t: 0 }); this.outline(mark);
        const { feel } = this, last = feel.hurt.get(id); feel.spray(x, y, last?.a ?? atan2(vy, vx), this.color(id), 80, this.inkCtx);
        this.rings.push({ x, y, from: 16, to: 120, color: this.color(id), life: 0.28, t: 0, w: 12 });
      }
      if (by === this.meId && id !== by) { this.feel.confirm(true); if (!this.shot) this.feel.shake(0.4); }
      if (id === this.meId && !this.shot) this.feel.shake(1);
    } else if (type === 'r') {
      const [, , id, what, depth] = e, p = at(id);
      if (p) this.pops.push({ id, x: p[0], y: p[1], text: PVP_WHAT[what].shout + (depth > 1 ? ` ×${depth}` : ''), size: 13 + depth * 3, t: 0 });
    } else if (type === 'w' || type === 'k' || type === 'v') return super.event(e, snap);
    this.onEvent(e);
  }

  // Birinin ateşi. a: namlunun yönü
  fire(who, gun, x, y, a) {
    const f = FEEL[gun], c = cos(a), s = sin(a), tip = 26 + GUNS[gun].length;
    this.feel.fire(who, gun, x, y, a);
    this.flash(x + c * tip, y + s * tip, f.light, 0.62, 0.1);
    if (who === this.meId && !this.shot) { this.kick(-c, -s, f.kick); if (f.shake) this.feel.shake(f.shake); }
  }
  // Duvara giren mermi
  chip(x, y, a) { this.feel.wall(x, y, a); this.flash(x, y, 70, 0.55, 0.08); this.onEvent(['chip', x, y]); }

  // Verdiğim hasar: pompalının saçmaları tek sayıda toplanır
  tally(victim, x, y, damage, n) {
    const { sum } = this.feel, on = sum?.victim === victim && n - sum.n < 60;
    if (on) sum.all += damage; else this.pops.push((this.feel.sum = { victim, n, all: damage, pop: { id: `n${this.pops.length}${n}`, x: x + (this.pops.length % 3 - 1) * 26, y: y - 10 - (this.pops.length % 2) * 14, color: FOE } }).pop);
    const { all, pop } = this.feel.sum; Object.assign(pop, { text: String(all), size: 16 + min(14, all / 7), t: 0 });
  }

  outline(m) { this.splat(m.x, m.y, this.color(m.id), 14); chalk(this.inkCtx, m.x, m.y, m.r, m.n); }

  // Tur başı: lambalar kendi takımımın yanından başlayıp karşıya doğru, saniyede bir öbek yanar; sonuncusu turu başlatır
  power(phase, left, team, dt) {
    const dim = phase === 'buy' || phase === 'countdown';
    if (this.lamps.team !== team) {
      const [q] = this.map.spawns[team], far = (l) => hypot(l.x - q.x, l.y - q.y);
      this.lamps.team = team;
      this.lamps.turn = this.lamps.map((l, i) => i).sort((a, b) => far(this.lamps[a]) - far(this.lamps[b]));
    }
    const { turn } = this.lamps, n = turn.length;
    if (!dim) { if (this.lit.size < n) turn.forEach((i) => this.lit.add(i)); this.dark = max(0, this.dark - dt * (this.dark > 0.55 ? 9 : 3.4)); return; }
    this.dark = phase === 'buy' ? 0.84 : 0.93;
    if (phase === 'countdown') turn.forEach((i, k) => {
      const group = min(3, floor((k / n) * 4)), at = (3 - group) * 1000 - ((k % (n / 4)) | 0) * 75;
      if (group < 3 && left <= at && !this.lit.has(i)) { this.lit.add(i); this.onEvent(['lamp', this.lamps[i].x, this.lamps[i].y]); }
    });
  }

  // Yanmayan lambaların altı görünmez; kendi çevremiz bir adım kadar seçilir
  drawBlackout(own) {
    const { ctx, maskCtx: c, mask, view, map } = this;
    if (this.dark < 0.02) return;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.globalCompositeOperation = 'copy';
    c.fillStyle = 'rgba(0,0,0,0)';
    c.fillRect(0, 0, mask.width, mask.height);
    c.globalCompositeOperation = 'source-over';
    c.setTransform(MASK * view.s, 0, 0, MASK * view.s, (view.x + this.cam.x) * MASK, (view.y + this.cam.y) * MASK);
    c.fillStyle = `rgba(3,5,9,${this.dark})`;
    c.fillRect(-map.w / 2, -map.h / 2, map.w, map.h + 21);
    c.globalCompositeOperation = 'destination-out';
    const hole = (x, y, r, a) => { const g = c.createRadialGradient(x, y, 10, x, y, r); g.addColorStop(0, `rgba(0,0,0,${a})`); g.addColorStop(0.55, `rgba(0,0,0,${a * 0.72})`); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2); };
    for (const i of this.lit) hole(this.lamps[i].x, this.lamps[i].y + 120, 340, 1);
    if (own) hole(own.x, own.y, 190, 0.62);
    c.globalCompositeOperation = 'source-over';
    ctx.drawImage(mask, 0, 0, mask.width / MASK, mask.height / MASK);
  }

  // En yakın bozuk lambanın vızıltısı: { vol, pan }
  hum(now) {
    let best = null;
    this.lamps?.forEach((l, i) => { const d = hypot(l.x - (this.focus?.x ?? 0), l.y - (this.focus?.y ?? 0)); if (l.bad && this.lit.has(i) && d < 560 && !(best?.d < d)) best = { d, l, i }; });
    return best && works(best.l, best.i, now) ? { vol: (1 - best.d / 560) ** 2, pan: max(-0.8, min(0.8, (best.l.x - this.focus.x) / 500)) } : null;
  }

  // Delil işaretleri. Tur sürerken yalnızca gözümüzün önünde düşenler; bitince hepsi, sırayla ve flaşla
  drawMarks(over) {
    const { ctx } = this, up = this.survey, size = max(34, 27 / this.view.s);
    if (over) for (const m of this.marks) if (!m.seen) { m.seen = true; this.outline(m); }
    if (!up) { for (const m of this.marks) if (m.seen) tent(ctx, m.x + 30, m.y + 16, m.n, 34); return; }
    const last = this.marks.at(-1), step = min(0.2, 1.2 / this.marks.length);
    if (last) tape(ctx, last.x, last.y, max(0, min(1, (up - 0.35) / 0.8)), max(22, 11 / this.view.s));
    this.marks.forEach((m, i) => {
      const age = up - 0.55 - i * step;
      tent(ctx, m.x + 30, m.y + 16, m.n, size, max(0, min(1, age / 0.16 + 1e-3)));
      if (age >= 0 && !m.shot) { m.shot = true; this.onEvent(['photo', m.x, m.y, m.n]); }
      pop(ctx, m.x, m.y, age);
    });
  }

  // Olay yeri yukarıdan görünürken bir kare saklanır: tutanağa ve dosyaya iliştirilir
  snap() {
    const { map, view, dpr, canvas } = this, k = view.s * dpr, w = min(map.w * k, canvas.width), h = min(w * PHOTO.h / PHOTO.w, canvas.height), photo = Object.assign(document.createElement('canvas'), { width: PHOTO.w, height: PHOTO.h });
    photo.getContext('2d').drawImage(canvas, view.x * dpr - w / 2, view.y * dpr - h / 2, w, h, 0, 0, PHOTO.w, PHOTO.h);
    photo.toBlob((b) => { if (this.photo?.url) URL.revokeObjectURL(this.photo.url); this.photo = b && { canvas: photo, url: URL.createObjectURL(b) }; }, 'image/jpeg', 0.86);
  }

  // Geçici ışık
  flash(x, y, r, a, life, rgb = FIRE) { this.lights.push({ x, y, r, rgb, a, life, t: 0 }); if (this.lights.length > 40) this.lights.shift(); }

  scorch(x, y, r) {
    const g = this.inkCtx.createRadialGradient(x, y, 4, x, y, r);
    g.addColorStop(0, 'rgba(4,6,9,.75)');
    g.addColorStop(1, 'rgba(4,6,9,0)');
    this.inkCtx.fillStyle = g;
    this.inkCtx.fillRect(x - r, y - r, r * 2, r * 2);
  }

  // pilot: kendi oyuncumuzun öngörülen durumu. pointer: { x, y } fare ya da null (dokunmatik)
  // left: ekranın kapanmasına kalan süre (ms), survey: tekrar bitti, olay yerine bakılıyor
  draw(now, dt, { room, meId, pilot, pointer, left = 0, survey = false }) {
    const { ctx, view } = this;
    this.meId = meId;
    const mine = room.players.find((p) => p.id === meId), myTeam = mine?.team ?? 0, rerun = !!this.shot;
    this.colors = new Map(room.players.map((p) => [p.id, p.color]));
    const names = new Map(room.players.map((p) => [p.id, p.name])), team = new Map(room.players.map((p) => [p.id, p.team]));
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.fillStyle = NIGHT;
    ctx.fillRect(0, 0, this.w, this.h);
    const s = this.sample(now);
    this.time = s?.t ?? 0; // turun saati, müzik de buna bakar
    const own = rerun ? null : pilot.pose();
    if (own && s) {
      const seen = s.players.find((p) => p.id === meId);
      s.players = [...s.players.filter((p) => p.id !== meId), {
        ...own, id: meId, who: meId, jump: own.jump, flags: seen?.flags ?? 0, hp: seen?.hp ?? 100, cd: (own.dashCd / DASH_COOL) * 100,
      }];
    }
    const mates = s ? s.players.filter((p) => team.get(p.id) === myTeam) : [];
    if (!rerun) this.power(room.phase, left, myTeam, dt);
    this.survey = survey ? this.survey + dt : 0;
    if (rerun) this.aimShot(s); else this.look(dt, own, mates, pointer);
    this.moveCamera(dt);

    ctx.save();
    ctx.translate(this.cam.x, this.cam.y);
    ctx.translate(this.view.x, this.view.y);
    ctx.scale(this.view.s, this.view.s);
    this.drawFloor(room, myTeam);
    if (s?.t > ZONE_START - 4) this.drawFlood(s.R, now);
    ctx.restore();
    this.drawFog(s && room.phase !== 'roundEnd' ? mates : null);

    ctx.save();
    ctx.translate(this.view.x + this.cam.x, this.view.y + this.cam.y);
    ctx.scale(this.view.s, this.view.s);
    this.seen = [...this.toWorld(-10, -30), ...this.toWorld(this.w + 10, this.h + 10)];
    if (this.outside) drawOutside(ctx, this.outside, this.map, this.seen, now);
    this.drawWalls(now, dt);
    if (!this.survey) this.drawMarks(room.phase === 'roundEnd');
    if (s) {
      this.bodies = [...s.decoys, ...s.players].sort((a, b) => a.y - b.y);
      for (const q of this.feel.follow(s.bullets.filter((b) => rerun || b.who !== meId), this.map, this.bodies)) this.chip(q.x, q.y, q.a);
      this.feel.floor(ctx);
      this.drawFallers(dt);
      for (const b of s.bombs) this.drawBomb(b);
      for (const g of s.nades) this.drawNade(g, now);
      for (const p of this.bodies) { this.track(p, dt); p.fx = cos(p.a); p.fy = sin(p.a); } // gözler nişana bakar
      for (const p of this.bodies) this.drawFighter(p, now, dt, p.id === meId, team.get(p.who) === myTeam);
      for (const q of s.bullets) if (rerun || q.who !== meId) this.drawBullet(q.x, q.y, q.a, this.color(q.who));
      if (!rerun) for (const q of pilot.shots) this.drawBullet(q.x, q.y, atan2(q.dy, q.dx), this.color(meId), q.gone);
      this.drawSmokes(s.smokes, own);
      this.drawFx(dt);
      this.feel.air(ctx);
      if (this.survey) this.drawMarks(true); // yukarıdan bakarken ayakta kalanlar numaraları örtmesin
      if (this.dark > 0) { ctx.restore(); this.drawBlackout(own); ctx.save(); ctx.translate(this.view.x + this.cam.x, this.view.y + this.cam.y); ctx.scale(this.view.s, this.view.s); }
      for (const p of this.bodies) {
        const friend = team.get(p.who) === myTeam;
        if (p.flags & F_HIDE && !friend) continue;
        this.label(p.id === meId ? `▼ ${names.get(p.who)}` : names.get(p.who) ?? '', p.x, p.y - p.r - 16, p.id === meId ? 16 : 14, friend ? PALE : '#ff9087', p.id === meId ? 800 : 600);
      }
      this.drawPops(dt);
      this.drawNoises(dt);
      if (own) this.drawStings(dt, own);
    }
    ctx.restore();
    if (this.survey > PHOTO.at && !this.taken) { this.taken = true; this.snap(); } else if (!this.survey) this.taken = false;
    drawAir(ctx, this.map, view, this.w, this.h, now);
    if (!rerun) this.feel.blush(ctx, this.w, this.h);
    if (own && !this.survey && ['playing', 'countdown', 'roundEnd'].includes(room.phase)) this.drawAim(own, pointer);
    if (own?.flash > 0) {
      ctx.globalAlpha = min(1, own.flash / 45);
      ctx.fillStyle = '#f3f6f5';
      ctx.fillRect(0, 0, this.w, this.h);
      ctx.globalAlpha = 1;
    }
  }

  // Vuruşta kamera SUMO'dakinden sert teper, üstüne kısa bir titreme biner
  kick(dx, dy, n) {
    if (calm.matches) return;
    const d = hypot(dx, dy) || 1, { cam } = this, v = n * 55, fit = (q) => max(-800, min(800, q));
    cam.vx = fit(cam.vx + (dx / d) * v); cam.vy = fit(cam.vy + (dy / d) * v);
  }
  moveCamera(dt) {
    const { cam, feel } = this, was = feel.sway;
    cam.x -= was.x; cam.y -= was.y;
    super.moveCamera(dt);
    feel.step(dt, this.inkCtx);
    cam.x += feel.sway.x; cam.y += feel.sway.y;
  }

  // Tekrarda kamera düşene yaklaşır
  aimShot(s) {
    const { at, near } = this.chase(s), b = this.box, k = max(0.4, Math.sqrt((this.w * this.h) / VIEW_AREA)) * (1 + 0.3 * near);
    this.focus = { ...at };
    this.view.s = k;
    this.view.x = b.left + b.width / 2 - at.x * k;
    this.view.y = b.top + b.height / 2 - at.y * k;
  }

  // Kamera kendi topumuzu, öldüysek bir takım arkadaşını izler ve nişan yönüne hafifçe kayar
  look(dt, own, mates, pointer) {
    const target = own ?? mates[this.watch % max(1, mates.length)] ?? this.focus ?? { x: 0, y: 0 };
    this.focus = { x: target.x, y: target.y };
    this.spectated = own ? null : mates.length ? target.id : null;
    const s = max(0.4, Math.sqrt((this.w * this.h) / VIEW_AREA)), b = this.box;
    const cx = b.left + b.width / 2, cy = b.top + b.height / 2;
    let lx = 0, ly = 0;
    if (own) {
      const far = own.gun === 'sniper' ? 0.5 : 0.28;
      if (pointer) { lx = ((pointer.x - cx) / s) * far; ly = ((pointer.y - cy) / s) * far; } else { lx = cos(own.a) * 320 * far; ly = sin(own.a) * 320 * far; }
    }
    const k = min(1, dt * 9);
    this.lean.x += (lx - this.lean.x) * k;
    this.lean.y += (ly - this.lean.y) * k;
    if (own || hypot(this.eye.x - target.x, this.eye.y - target.y) > 900) this.eye = { ...this.focus };
    else { this.eye.x += (target.x - this.eye.x) * k; this.eye.y += (target.y - this.eye.y) * k; }
    // Tur bitince kamera yükselir, bütün olay yeri görünür. Altta sonuç kâğıdına yer kalır
    this.rise = this.survey ? min(1, this.rise + dt / 0.75) : 0;
    const up = this.rise ** 2 * (3 - 2 * this.rise), whole = min((b.width - 24) / this.map.w, (b.height - 200) / (this.map.h + 40)), z = s * (whole / s) ** up * (1 + 0.035 * this.feel.punch ** 2);
    this.view.s = z;
    this.view.x = cx - (this.eye.x + this.lean.x) * z * (1 - up);
    this.view.y = cy - (this.eye.y + this.lean.y) * z * (1 - up) - 100 * up;
  }

  drawFloor(room, myTeam) {
    const { ctx, map } = this, { w, h } = map;
    guard(this.ground);
    ctx.drawImage(this.ground, -w / 2, -h / 2);
    ctx.globalAlpha = 0.2;
    ctx.strokeStyle = PALE;
    ctx.lineWidth = 6;
    ctx.beginPath(); ctx.arc(0, 0, 330, 0, TAU); ctx.stroke();
    this.drawSeal(0, 336, { ...room, rounds: 0 }, PALE);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `800 58px ${FONT}`;
    map.spawns.forEach((spots, t) => {
      const x = spots.reduce((q, p) => q + p.x, 0) / spots.length, y = spots.reduce((q, p) => q + p.y, 0) / spots.length;
      ctx.fillStyle = t === myTeam ? FRIEND : FOE;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(-Math.PI / 2);
      ctx.fillText(TEAMS[t].toLocaleUpperCase('tr'), 0, 0);
      ctx.restore();
    });
    ctx.globalAlpha = 0.8;
    ctx.drawImage(this.ink, -w / 2, -h / 2);
    ctx.globalAlpha = 1;
  }

  // Kenarlardan basan mürekkep: kıyısı dalgalı
  drawFlood(R, now) {
    const { ctx, map } = this;
    ctx.beginPath();
    ctx.rect(-map.w / 2, -map.h / 2, map.w, map.h);
    for (let i = 0; i <= 90; i++) {
      const a = (-i / 90) * TAU, r = max(0, R + sin(a * 7 + now / 700) * 9 + sin(a * 13 - now / 500) * 6);
      ctx[i ? 'lineTo' : 'moveTo'](cos(a) * r, sin(a) * r);
    }
    ctx.fillStyle = 'rgba(70,14,28,.62)';
    ctx.fill('evenodd');
    ctx.strokeStyle = 'rgba(255,90,77,.7)';
    ctx.lineWidth = 5;
    ctx.stroke();
  }

  // Takımın görmediği yerler kararır; görünen yer de oyuncudan uzaklaştıkça loşlaşır. mates yoksa her yer hafif loş.
  drawFog(mates) {
    const { ctx, maskCtx: c, mask, view } = this, w = Math.ceil(this.w * MASK), h = Math.ceil(this.h * MASK);
    if (mask.width !== w || mask.height !== h) { mask.width = w; mask.height = h; }
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.globalCompositeOperation = 'copy';
    c.fillStyle = mates ? 'rgba(4,7,12,.74)' : 'rgba(4,7,12,.3)';
    c.fillRect(0, 0, w, h);
    c.globalCompositeOperation = 'destination-out';
    c.setTransform(MASK * view.s, 0, 0, MASK * view.s, (view.x + this.cam.x) * MASK, (view.y + this.cam.y) * MASK);
    for (const p of mates ?? []) {
      const shape = this.sightOf(p), g = c.createRadialGradient(p.x, p.y, 120, p.x, p.y, VISION);
      g.addColorStop(0, '#000'); g.addColorStop(1, 'rgba(0,0,0,.55)');
      c.fillStyle = g;
      c.beginPath();
      for (let i = 0; i < shape.length; i += 2) c[i ? 'lineTo' : 'moveTo'](shape[i], shape[i + 1]);
      c.fill();
    }
    ctx.drawImage(mask, 0, 0, w / MASK, h / MASK);
  }

  // Bir noktadan görünen alanın çokgeni: köşelere ve aralara ışın atılır
  sightOf(p) {
    const old = this.seenShapes.get(p.id);
    if (old && hypot(old.x - p.x, old.y - p.y) < 0.5) return old.shape;
    const angles = Array.from({ length: 72 }, (_, i) => (i / 72) * TAU - Math.PI);
    for (const [x, y] of this.map.corners) {
      if (hypot(x - p.x, y - p.y) > VISION) continue;
      const a = atan2(y - p.y, x - p.x);
      angles.push(a - 0.0006, a, a + 0.0006);
    }
    angles.sort((a, b) => a - b);
    const shape = new Float32Array(angles.length * 2);
    angles.forEach((a, i) => { const dx = cos(a), dy = sin(a), d = ray(this.map, p.x, p.y, dx, dy, VISION); shape[i * 2] = p.x + dx * d; shape[i * 2 + 1] = p.y + dy * d; });
    this.seenShapes.set(p.id, { x: p.x, y: p.y, shape });
    return shape;
  }

  // Duvarların üstündeki numara sesli tarif için ("B2'nin arkasında")
  drawWalls(now, dt) {
    const { ctx, map } = this;
    drawBlocks(ctx, map, this.seen);
    drawLamps(ctx, this.lamps, map, now, this.lit);
    this.lights = this.lights.filter((l) => (l.t += dt) < l.life);
    ctx.globalCompositeOperation = 'lighter';
    for (const l of this.lights) glow(ctx, l.x, l.y, l.r, l.rgb, l.a * (1 - l.t / l.life));
    ctx.globalCompositeOperation = 'source-over';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `700 24px ${TYPE}`;
    for (const l of this.labels) {
      ctx.fillStyle = 'rgba(10,14,20,.62)';
      ctx.fillRect(l.x - 25, l.y - 16, 50, 32);
      ctx.fillStyle = PALE;
      ctx.fillText(l.text, l.x, l.y + 2);
    }
  }

  drawFighter(p, now, dt, mine, friend) {
    const { ctx, feel } = this, hidden = p.flags & F_HIDE, gun = GUNS[p.gun], jolt = p.decoy ? null : feel.jolt(p.id);
    if (jolt) p = { ...p, x: p.x + jolt.x, y: p.y + jolt.y };
    if (!hidden || mine || friend) {
      // Halka: dost düz mor, düşman kesik kırmızı
      ctx.globalAlpha = hidden ? 0.35 : 1;
      ctx.strokeStyle = friend ? FRIEND : FOE;
      ctx.lineWidth = 4;
      if (!friend) ctx.setLineDash([10, 6]);
      if (!mine) { ctx.beginPath(); ctx.arc(p.x, p.y, p.r + 6, 0, TAU); ctx.stroke(); }
      ctx.setLineDash([]);
      if (p.flags & F_REVEAL) { const f = (now % 700) / 700; ctx.globalAlpha = 1 - f; ctx.beginPath(); ctx.arc(p.x, p.y, p.r + 6 + f * 60, 0, TAU); ctx.stroke(); ctx.globalAlpha = 1; }
      if (gun) {
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.a);
        const w = p.gun === 'shotgun' ? 13 : p.gun === 'sniper' ? 8 : 10;
        if (!p.decoy) ctx.translate(-feel.back(p.id), 0); // ateşte silah geri kayar
        ctx.fillStyle = p.flags & F_JAM ? '#5b6672' : STEEL;
        ctx.fillRect(p.r * 0.5, -w / 2, p.r * 0.5 + gun.length, w);
        if (p.flags & F_BOUNCE) { ctx.fillStyle = BRASS; ctx.fillRect(p.r + gun.length - 7, -w / 2, 7, w); }
        if (!p.decoy) feel.flame(ctx, p.id, p.r + gun.length);
        ctx.restore();
      }
      ctx.globalAlpha = 1;
      if (!hidden) { ctx.fillStyle = 'rgba(232,237,240,.6)'; ctx.beginPath(); ctx.arc(p.x, p.y, p.r + 2.5, 0, TAU); ctx.fill(); } // koyu renkli top da seçilsin
    }
    this.drawBody(p, now, mine);
    if (jolt?.white > 0 && !hidden) { ctx.globalAlpha = 0.85 * jolt.white; ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(p.x, p.y, p.r + 1, 0, TAU); ctx.fill(); ctx.globalAlpha = 1; } // vurulan bir an parlar
    if (p.flags & F_RELOAD && !hidden) {
      ctx.strokeStyle = PALE;
      ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(p.x + p.r + 12, p.y - p.r - 4, 7, now / 120, now / 120 + 4.4); ctx.stroke();
    }
    if (friend && !p.decoy && p.hp < 100) {
      const w = 46, x = p.x - w / 2, y = p.y + p.r + 12;
      ctx.fillStyle = INK; ctx.fillRect(x - 2, y - 2, w + 4, 9);
      ctx.fillStyle = p.hp > 35 ? PALE : FOE; ctx.fillRect(x, y, (w * p.hp) / 100, 5);
    }
  }

  // gone: namludan beri aldığı yol; iz namludan geriye uzamaz
  drawBullet(x, y, a, color, gone = 46) {
    const { ctx } = this, dx = cos(a), dy = sin(a), long = min(46, gone + 6);
    ctx.lineCap = 'round';
    // Karanlıkta iz bırakan mermi: renkli kuyruk, parlak uç
    ctx.strokeStyle = color; ctx.lineWidth = 7;
    ctx.beginPath(); ctx.moveTo(x - dx * long, y - dy * long); ctx.lineTo(x, y); ctx.stroke();
    ctx.strokeStyle = '#fff3cf'; ctx.lineWidth = 3.5;
    ctx.beginPath(); ctx.moveTo(x - dx * long * 0.56, y - dy * long * 0.56); ctx.lineTo(x, y); ctx.stroke();
    ctx.lineCap = 'butt';
  }

  drawNade({ kind, x, y }, now) {
    const { ctx } = this;
    ctx.fillStyle = ['#ff5a4d', '#9fb0ba', '#ffffff'][kind];
    ctx.strokeStyle = BRASS;
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(x, y, 10, 0, TAU); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.arc(x, y, 16, now / 90, now / 90 + 2); ctx.stroke();
  }

  drawSmokes(smokes, own) {
    const { ctx } = this;
    for (const [x, y, r, left] of smokes) {
      ctx.globalAlpha = min(1, left) * (own && hypot(own.x - x, own.y - y) < r ? 0.72 : 0.95);
      for (const [grow, color] of [[1, '#57636e'], [0.93, '#77848f']]) {
        ctx.fillStyle = color;
        ctx.beginPath();
        for (let i = 0; i < 9; i++) {
          const a = (i / 9) * TAU + x, q = r * 0.62, cx = x + cos(a) * q, cy = y + sin(a) * q, k = r * (0.4 + 0.05 * sin(i * 4 + y)) * grow;
          ctx.moveTo(cx + k, cy); ctx.arc(cx, cy, k, 0, TAU);
        }
        ctx.moveTo(x + r * 0.7, y); ctx.arc(x, y, r * 0.7, 0, TAU);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }
  }

  // Görülmeyen silah sesinin kabaca yeri
  drawNoises(dt) {
    const { ctx } = this;
    this.noises = this.noises.filter((n) => (n.t += dt) < 0.7);
    ctx.strokeStyle = PALE;
    for (const n of this.noises) {
      ctx.globalAlpha = 0.9 * (1 - n.t / 0.7);
      ctx.lineWidth = 5;
      for (const k of [0, 1]) { ctx.beginPath(); ctx.arc(n.x, n.y, 14 + k * 22 + n.t * 60, 0, TAU); ctx.stroke(); }
    }
    ctx.globalAlpha = 1;
  }

  drawStings(dt, own) {
    const { ctx } = this;
    this.stings = this.stings.filter((q) => (q.t += dt) < 0.8);
    ctx.strokeStyle = FOE;
    ctx.lineWidth = 9;
    for (const q of this.stings) { ctx.globalAlpha = 1 - q.t / 0.8; ctx.beginPath(); ctx.arc(own.x, own.y, own.r + 44, q.a - 0.35, q.a + 0.35); ctx.stroke(); }
    ctx.globalAlpha = 1;
  }

  // Fare nişangâhı sapmayla açılır; dokunmatikte nişan çizgisi görünür
  drawAim(own, pointer) {
    const { ctx, view } = this, gun = GUNS[own.gun];
    if (!pointer) {
      const d = ray(this.map, own.x, own.y, cos(own.a), sin(own.a), 420), from = own.r + gun.length + 8;
      if (d <= from) return;
      ctx.save();
      ctx.translate(view.x, view.y); ctx.scale(view.s, view.s);
      ctx.strokeStyle = 'rgba(232,237,240,.45)'; ctx.lineWidth = 4; ctx.setLineDash([14, 12]);
      ctx.beginPath(); ctx.moveTo(own.x + cos(own.a) * from, own.y + sin(own.a) * from); ctx.lineTo(own.x + cos(own.a) * d, own.y + sin(own.a) * d); ctx.stroke();
      ctx.setLineDash([]); this.feel.cross(ctx, own.x + cos(own.a) * d, own.y + sin(own.a) * d);
      ctx.restore();
      return;
    }
    const [wx, wy] = this.toWorld(pointer.x, pointer.y);
    const gap = 5 + min(60, spreadOf(gun, min(1, hypot(own.vx, own.vy) / 255), own.heat) * hypot(wx - own.x, wy - own.y) * view.s);
    const hot = this.bodies.some((b) => b.id !== this.meId && hypot(b.x - wx, b.y - wy) < b.r + 6);
    for (const [color, w] of [[INK, 6], [own.jam > 0 || own.reload > 0 ? '#7d8893' : hot ? FOE : '#ffffff', 3]]) {
      ctx.strokeStyle = color; ctx.lineWidth = w;
      ctx.beginPath();
      for (const [x, y] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { ctx.moveTo(pointer.x + x * gap, pointer.y + y * gap); ctx.lineTo(pointer.x + x * (gap + 9), pointer.y + y * (gap + 9)); }
      ctx.stroke();
    }
    this.feel.cross(ctx, pointer.x, pointer.y);
    if (own.reload > 0) {
      const f = 1 - own.reload / (gun.reload * 60);
      ctx.strokeStyle = BRASS; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(pointer.x, pointer.y, 22, -Math.PI / 2, -Math.PI / 2 + TAU * f); ctx.stroke();
    }
  }
}

// Büyük kutulara soldan sağa harf, yukarıdan aşağı numara
function labelsFor(map) {
  const big = map.blocks.filter((b) => !b.edge && max(b.w, b.h) >= 160).map((b) => ({ x: b.x + b.w / 2, y: b.y + b.h / 2 }));
  const count = {};
  return big.sort((a, b) => a.y - b.y || a.x - b.x).map((b) => {
    const letter = 'ABCDE'[Math.min(4, Math.floor(((b.x + map.w / 2) / map.w) * 5))];
    count[letter] = (count[letter] ?? 0) + 1;
    return { ...b, text: `${letter}${count[letter]}` };
  });
}
