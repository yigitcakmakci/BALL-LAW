// Salonu çizer: sabit oda resmi, üstünde oyuncular, vatandaşlar, gişe tabelaları ve efektler.
import { COLORS } from '../../public/shared.js';
import { Crowd } from '../../public/crowd.js';
import { stamp } from './prints.js';
import { drop, guard, onWipe, store } from '../../public/vault.js';
import { POSTERS } from '../../public/art/lobby.js';
import { BENCHES, BIN, BINS, COOLER, DESKS, FLOOR, H, MATS, PLANTS, RANGE, RING, SEAT, TEA, TICKET, TINS, W } from './plan.js';
import { BALL_R, SIP } from './hall.js';
import { FONT, SIDES, TYPE, glass, paintRoom, panel, write } from './room-art.js';

const INK = '#1c2430', PAPER = '#f3f6f5', STAMP = '#4b2ba0', AMBER = '#ffb52e', TAU = Math.PI * 2, BODY = 27;
const { sin, cos, min, max, hypot, abs, floor, PI, exp, round } = Math;
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const any = (a, b) => a + Math.random() * (b - a);
const MUTTER = ['Bu kuyruk ilerlemiyor', 'Kalemi olan var mı?', 'Dün de böyleydi', 'Fotokopici nerede?', 'Bir çay söyleyin', 'Şunlara bak hele', 'Müdür yerinde mi?'];
const SCRAPS = ['#f8dc6b', '#f5b5c6', '#b9d5cd', '#f3f6f5'];

export class View {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d', { alpha: false });
    this.posters = {};
    this.folk = new Crowd(0, 8);
    this.clerks = new Crowd(0, 4); // üç memur ve çaycı
    for (const f of [...this.folk.fans, ...this.clerks.fans]) if (f.move === 3) f.move = 2; // salonda bayrak sallanmaz
    this.gossip = 6;
    this.eyes = new Map(); // oyuncunun baktığı yön, esnemesi
    this.bits = []; this.notes = []; this.bubbles = []; this.falling = []; this.trail = []; this.inks = [];
    this.wobble = PLANTS.map(() => 0); this.glug = 0; this.print = 0;
    this.quake = 0;
    for (const [mode, body] of Object.entries(POSTERS)) {
      const img = new Image();
      img.onload = () => { this.posters[mode] = img; this.size = null; };
      img.src = `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 120" width="640" height="240" preserveAspectRatio="none">${body}</svg>`)}`;
    }
    onWipe(() => { this.size = null; });
    document.fonts?.addEventListener('loadingdone', () => { this.size = null; });
  }

  // Bütün salon ekrana sığar; ekran çok küçükse kamera oyuncuyu izler
  fit(me) {
    const dpr = min(devicePixelRatio || 1, 2), w = round(this.canvas.clientWidth * dpr), h = round(this.canvas.clientHeight * dpr);
    if (!w || !h) return false;
    if (this.canvas.width !== w || this.canvas.height !== h) { this.canvas.width = w; this.canvas.height = h; this.size = null; }
    const s = max(min(w / W, h / H), 0.5 * dpr);
    if (this.size !== s) {
      this.size = s;
      drop(this.room);
      this.room = store(Math.ceil(W * s), Math.ceil(H * s));
      const c = this.room.getContext('2d');
      c.scale(s, s);
      paintRoom(c, this.posters);
    }
    const side = (view, world, at) => (world * s <= view + 1 ? (view - world * s) / 2 : min(0, max(view - world * s, view / 2 - at * s)));
    this.x = round(side(w, W, me?.x ?? W / 2)); this.y = round(side(h, H, me?.y ?? H / 2));
    return true;
  }

  // --- olaylar ---------------------------------------------------------------------

  pop(text, x, y, color = INK, px = 30, life = 1.3) { this.notes.push({ text, x, y, color, px, t: 0, life }); }
  burst(x, y, n, colors, v = 320, up = 0) { if (!calm.matches) for (let i = 0; i < n; i++) { const a = any(0, TAU), k = any(0.3, 1) * v; this.bits.push({ x, y, vx: cos(a) * k, vy: sin(a) * k - up, r: any(3, 7), color: colors[i % colors.length], t: 0, life: any(0.4, 0.9), spin: any(-9, 9), square: up > 0 }); } }
  bubble(who, text, life = 3.6) { this.bubbles = this.bubbles.filter((b) => b.who !== who); this.bubbles.push({ who, text, t: 0, life }); }

  event(e, hall, meId) {
    const [kind, a, b, c, d] = e, p = hall.byId.get(a), color = (id) => COLORS[hall.byId.get(id)?.color ?? 7].hex;
    switch (kind) {
      case 'h': { const k = min(1, c / 1300); this.burst(a, b, 4 + floor(k * 12), [color(d), PAPER], 180 + k * 300); this.folk.pulse(a, b, k * 1.2, 420); this.clerks.pulse(a, b, k, 300); if (c > 900) this.quake = max(this.quake, k * 7); break; }
      case 'out': { const o = hall.byId.get(a), by = hall.byId.get(b); if (!o || !by) break; this.pop('DÜŞTÜ', o.x, o.y - 48, SIDES[1], 25, 0.9); this.burst(o.x, o.y, 14, [PAPER, '#ddb765'], 300); this.folk.pulse(o.x, o.y, 1.2, 1100); if (c > 1) this.pop(`ÜST ÜSTE ${c}`, by.x, by.y - 66, STAMP, 28); break; }
      case 'spill': this.burst(a, b, 16, ['#b8431a', '#d9764a'], 260); this.pop('ÇAY GİTTİ', a, b - 46, '#a8380f', 27); break;
      case 'drank': this.pop('AFİYET OLSUN', p.x, p.y - 50, '#17594a', 25); break;
      case 'slip': this.print = 1; this.pop(`NO ${b}`, p.x, p.y - 50, INK, 25); break;
      case 'served': this.pop('ONAYLANDI', p.x, p.y - 52, STAMP, 36, 1.8); this.burst(p.x, p.y, 26, SCRAPS, 260, 220); this.bubble(`desk${b}`, c); this.folk.pulse(p.x, p.y, 1, 900); break;
      case 'reply': this.bubble(`desk${a}`, b); break;
      case 'call': this.clerks.fans[a].e = 1; this.folk.pulse(DESKS[a].pad.x, 200, 0.5, 1200); break;
      case 'kick': this.burst(a, b, 5, [PAPER, '#d5dbd9'], 60 + c * 0.25); break;
      case 'goal': { const q = BINS[1 - a]; this.pop('KOVAYA GİRDİ', min(1800, max(200, c)), d - 60, SIDES[a], 40, 1.9); this.burst(c, d, 40, [...SCRAPS, SIDES[a]], 420, 260); this.folk.party(null); this.quake = 6; this.lit = { side: q.side, t: 1.4 }; break; }
      case 'stamp': this.pop(['ONAY', 'RET', 'OLUR', 'İADE'][floor(Math.random() * 4)], a, b, Math.random() < 0.5 ? STAMP : SIDES[1], 27, 0.8); break;
      case 'score': this.pop(c ? `${b} DAMGA, REKOR` : `${b} DAMGA`, p.x, p.y - 54, STAMP, 30, 2); if (c) this.burst(p.x, p.y, 22, SCRAPS, 260, 200); break;
      case 'color': this.burst(p.x, p.y, 16, [COLORS[b].hex], 260); if (a === meId) this.pop(COLORS[b].name.toLocaleUpperCase('tr'), p.x, p.y - 50, INK, 25); break;
      case 'deny': if (a === meId) this.pop('BU RENK DOLU', p.x, p.y - 50, SIDES[1], 24); break;
      case 'team': this.pop(['İKTİDAR', 'MUHALEFET'][b], p.x, p.y - 50, SIDES[b], 28); break;
      case 'bump': if (d.startsWith('plant')) this.wobble[+d[5]] = 1; if (d === 'cooler') this.glug = 1; if (d === 'ticket') this.print = 1; this.burst(a, b, 3, [PAPER], 120); break;
      case 'say': this.bubble(a, b); break;
      case 'launch': this.bubbles = []; this.quake = 5; break;
      case 'fall': this.falling.push({ x: b, y: c, color: color(a), t: 0 }); break;
      default:
    }
  }

  // --- her kare --------------------------------------------------------------------

  draw(dt, now, hall, meId) {
    const { ctx } = this, me = hall.byId.get(meId);
    if (!this.fit(me)) return;
    guard(this.room);
    this.quake *= exp(-dt * 9);
    const shake = calm.matches ? 0 : this.quake, sx = sin(now / 17) * shake, sy = cos(now / 13) * shake;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#3f6f5f';
    ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
    ctx.setTransform(this.size, 0, 0, this.size, this.x + sx, this.y + sy);
    ctx.drawImage(this.room, 0, 0, this.room.width / this.size, this.room.height / this.size);

    this.people(dt, hall, me);
    this.wallThings(now, hall);
    this.floorThings(dt, now, hall);
    if (hall.launching) this.hatch(hall.launching, dt);

    const list = hall.alive().map((p) => ({ y: p.y, go: () => this.player(p, now, dt, p.id === meId, hall) }));
    list.push({ y: hall.ball.y, go: () => this.paperBall(hall.ball) }, { y: BENCHES[0].y + 26, go: () => { this.folk.draw(ctx, this.figure); this.oldTimer(); } });
    list.push({ y: TICKET.y + 20, go: () => this.machine(now, hall) }, { y: COOLER.y + 20, go: () => this.cooler(dt, now) });
    PLANTS.forEach((q, i) => list.push({ y: q.y + 20, go: () => this.plant(q, i, dt, now) }));
    for (const o of list.sort((a, b) => a.y - b.y)) o.go();

    for (const s of hall.shots) this.stampTool(s.x, s.y, 0.9);
    for (const p of hall.alive()) this.name(p, p.id === meId, hall);
    this.effects(dt);
    this.talk(dt, hall);
  }

  figure = { seen: [0, 0, W, H], color: (id) => COLORS[id]?.hex ?? PAPER, name: () => '', under: () => {} };

  people(dt, hall, me) {
    const spot = me ?? hall.ball;
    this.clerks.focus = [spot.x, spot.y];
    this.clerks.update(dt, (f) => (f.i < 3 ? [DESKS[f.i].x + 130, 122] : [TEA.x + 178, 122]), []);
    const hot = hall.players.filter((p) => p.inRing);
    if (hot.length > 1) this.folk.focus = [RING.x, RING.y]; else this.folk.focus = [hall.ball.x, hall.ball.y];
    this.folk.quiet = 0; this.clerks.quiet = 0;
    this.folk.update(dt, (f) => { const b = BENCHES[floor(f.i / 4)]; return [b.x + (f.i % 4 + 0.5) * SEAT, b.y + 4]; }, []);
  }

  // En soldaki vatandaş üç numarayla yıllardır bekler, örümcek ağı tutmuş
  oldTimer() {
    const { ctx } = this, x = BENCHES[0].x + 36, y = BENCHES[0].y + 4;
    ctx.strokeStyle = 'rgba(120,130,128,.85)'; ctx.lineWidth = 1.6;
    ctx.beginPath();
    for (const [a, b] of [[-34, -6], [-34, -26], [-16, -34]]) { ctx.moveTo(x - 36, y - 36); ctx.lineTo(x + a + 16, y + b); }
    ctx.moveTo(x - 34, y - 22); ctx.quadraticCurveTo(x - 28, y - 24, x - 24, y - 35); ctx.moveTo(x - 32, y - 10); ctx.quadraticCurveTo(x - 20, y - 18, x - 8, y - 34); ctx.stroke();
    ctx.save(); ctx.translate(x + 2, y + 21); ctx.rotate(-0.12);
    ctx.drawImage(stamp(ctx, 'fiş|3', 36, 25, (c) => { panel(c, 1, 1, 34, 23, '#f3e6bd', { line: 1.6 }); write(c, '3', 18, 13.5, 19, INK); }), -18, -13, 36, 25);
    ctx.restore();
  }

  // Memurlar, tabelalar, uçan evraklar, panolar
  wallThings(now, hall) {
    const { ctx } = this, { call } = hall;
    ctx.save();
    ctx.beginPath(); ctx.rect(0, 0, W, 144); ctx.clip(); // tezgâhın arkasında dururlar
    this.clerks.draw(ctx, this.figure);
    ctx.restore();
    DESKS.forEach((d, i) => {
      const on = call?.desk === i, lit = on && floor(now / 260) % 2 === 0, x = d.x + d.w / 2;
      const text = on ? `SIRA ${call.no}` : ['ÖĞLE ARASI', 'BEKLEYİNİZ', 'SİSTEM YOK'][i];
      const w = 184, sheet = stamp(ctx, `led|${text}|${lit}`, w, 34, (c) => write(c, text, w / 2, 18, 26, on ? (lit ? '#fff3c4' : AMBER) : '#7d6a3a', { gap: 2 }));
      ctx.drawImage(sheet, x - w / 2, 14, w, 34);
      if (!on) return;
      const left = max(0, (call.until - hall.t) / 11), k = 1 + sin(now / 120) * 0.05;
      ctx.strokeStyle = AMBER; ctx.lineWidth = 7;
      ctx.beginPath(); ctx.arc(d.pad.x, d.pad.y, d.pad.r * k, -PI / 2, -PI / 2 + TAU * left); ctx.stroke();
      ctx.fillStyle = 'rgba(255,181,46,.28)'; ctx.beginPath(); ctx.arc(d.pad.x, d.pad.y, d.pad.r * k, 0, TAU); ctx.fill();
      const y = d.pad.y - 20 + sin(now / 130) * 9;
      ctx.fillStyle = '#fff3c4'; ctx.strokeStyle = INK; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(x - 15, y + 16); ctx.lineTo(x, y - 6); ctx.lineTo(x + 15, y + 16); ctx.lineTo(x + 6, y + 16); ctx.lineTo(x + 6, y + 36); ctx.lineTo(x - 6, y + 36); ctx.lineTo(x - 6, y + 16); ctx.closePath(); ctx.fill(); ctx.stroke();
    });
    // Poligondaki evraklar
    for (const q of hall.papers) {
      const fall = q.down > 0, a = fall ? (1.1 - q.down) : 0, y = q.y + a * a * 260;
      if (y > 150) continue;
      ctx.save(); ctx.translate(q.x, y); ctx.rotate(fall ? a * 3 : sin(now / 300 + q.i) * 0.07);
      ctx.fillStyle = INK; ctx.fillRect(-23.5, -1.5, 47, 41); ctx.fillStyle = ['#fff', '#f8dc6b', '#fff', '#f5b5c6'][q.i]; ctx.fillRect(-21.5, 0.5, 43, 37);
      ctx.fillStyle = '#9aa6a5'; for (let i = 0; i < 4; i++) ctx.fillRect(-16, 7 + i * 7, i === 3 ? 18 : 32, 2.6);
      if (!fall) { ctx.fillStyle = '#d23c36'; ctx.fillRect(-4, -8, 8, 13); }
      ctx.restore();
    }
    this.board(ctx, 412, 14, 184, 'KOVA MAÇI', (c) => {
      write(c, String(hall.goals[0]), 54, 76, 54, SIDES[0]); write(c, String(hall.goals[1]), 130, 76, 54, SIDES[1]); write(c, '-', 92, 72, 40, INK);
    }, hall.goals.join());
    const king = hall.byId.get(hall.king)?.name, clip = (t) => (t.length > 13 ? `${t.slice(0, 12)}.` : t);
    this.board(ctx, 1404, 14, 164, 'GÜNÜN EVRAKI', (c) => {
      write(c, 'Minderin ağası', 82, 47, 17, '#52605f', { weight: 600 }); write(c, king ? `${clip(king)} (${hall.wins})` : 'boşta', 82, 66, 21, INK);
      write(c, 'Damga rekoru', 82, 89, 17, '#52605f', { weight: 600 }); write(c, hall.record ? `${clip(hall.record.name)} (${hall.record.n})` : 'yok', 82, 107, 21, INK);
    }, `${king}|${hall.wins}|${hall.record?.name}|${hall.record?.n}`);
  }

  board(ctx, x, y, w, title, paint, key) {
    const h = 130;
    ctx.drawImage(stamp(ctx, `pano|${title}|${key}`, w, h, (c) => {
      panel(c, 2, 2, w - 4, h - 4, '#8a5a34', { r: 4 }); panel(c, 9, 9, w - 18, h - 18, PAPER, { line: 1.5 });
      c.fillStyle = '#17594a'; c.fillRect(10, 10, w - 20, 25); write(c, title, w / 2, 24, 20, '#f8dc6b', { gap: 1 });
      paint(c);
    }), x, y, w, h);
  }

  floorThings(dt, now, hall) {
    const { ctx } = this;
    // Boyanın izi: birkaç saniyede kurur
    for (const p of hall.alive()) {
      if (!(p.wet > 0)) continue;
      let q = this.inks.findLast((o) => o.id === p.id && o.color === COLORS[p.color].hex && o.open);
      if (!q) this.inks.push(q = { id: p.id, color: COLORS[p.color].hex, open: true, t: 0, at: [] });
      const end = q.at.at(-1), gap = end ? hypot(end[0] - p.x, end[1] - p.y) : 99;
      if (gap > 200) q.at.length = 0;
      if (gap > 7) q.at.push([p.x, p.y]);
      q.t = 0;
    }
    for (const q of this.inks) if ((q.t += dt) > 0.2) q.open = false;
    this.inks = this.inks.filter((q) => q.t < 4.5);
    ctx.lineCap = ctx.lineJoin = 'round'; ctx.lineWidth = 25;
    for (const q of this.inks) { ctx.globalAlpha = 0.34 * min(1, (4.5 - q.t) / 2.5); ctx.strokeStyle = q.color; ctx.beginPath(); q.at.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.stroke(); }
    ctx.globalAlpha = 1; ctx.lineCap = 'butt'; ctx.lineJoin = 'miter';
    // Dökülen çay
    for (const q of hall.puddles) {
      const k = min(1, (q.until - hall.t) / 1.5, (9 - (q.until - hall.t)) * 6 + 0.2);
      ctx.save(); ctx.translate(q.x, q.y); ctx.scale(k, k);
      ctx.fillStyle = `rgba(214,96,24,${0.42 * min(1, k)})`;
      ctx.beginPath(); ctx.moveTo(46, 2); for (let i = 1; i <= 9; i++) { const a = (i / 9) * TAU, m = ((i - 0.5) / 9) * TAU, r = i % 9 === 0 ? 46 : 36 + ((i * 7) % 5) * 3.4; ctx.quadraticCurveTo(cos(m) * 34, sin(m) * 19, cos(a) * r, sin(a) * r * 0.56 + (i === 9 ? 2 : 0)); } ctx.fill();
      ctx.beginPath(); for (const [x, y, r] of [[58, -13, 6], [-56, 15, 7], [-47, -23, 4], [50, 24, 4.5], [8, 35, 3.5]]) { ctx.moveTo(x + r, y); ctx.ellipse(x, y, r, r * 0.65, 0, 0, TAU); } ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,.75)'; ctx.lineWidth = 3; ctx.lineCap = 'round'; ctx.beginPath(); ctx.ellipse(0, 0, 29, 13, 0, PI * 1.12, PI * 1.45); ctx.stroke();
      ctx.fillStyle = 'rgba(226,241,243,.95)'; ctx.strokeStyle = INK; ctx.lineWidth = 1.6; ctx.lineCap = 'butt';
      for (const [x, y] of [[9, 3], [22, -5], [-10, 7]]) { ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 9, y - 3); ctx.lineTo(x + 5, y + 6); ctx.closePath(); ctx.fill(); ctx.stroke(); }
      ctx.restore();
    }
    // Istampalar: alınan renk kapaklıdır
    TINS.forEach((t, i) => {
      const owner = hall.players.find((p) => p.color === i);
      ctx.fillStyle = 'rgba(38,34,20,.22)'; ctx.beginPath(); ctx.arc(t.x + 2, t.y + 5, t.r, 0, TAU); ctx.fill();
      ctx.fillStyle = '#8794a3'; ctx.beginPath(); ctx.arc(t.x, t.y, t.r, 0, TAU); ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 2.5; ctx.stroke();
      ctx.fillStyle = COLORS[i].hex; ctx.beginPath(); ctx.arc(t.x, t.y, t.r - 5, 0, TAU); ctx.fill();
      if (!owner) { ctx.fillStyle = 'rgba(255,255,255,.32)'; ctx.beginPath(); ctx.ellipse(t.x - 5, t.y - 6, 6, 3.5, -0.5, 0, TAU); ctx.fill(); return; }
      ctx.fillStyle = '#c3ccd1'; ctx.beginPath(); ctx.arc(t.x, t.y, t.r - 5, PI * 0.12, PI * 1.12); ctx.fill();
      ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(t.x + cos(PI * 0.12) * 16, t.y + sin(PI * 0.12) * 16); ctx.lineTo(t.x - cos(PI * 0.12) * 16, t.y - sin(PI * 0.12) * 16); ctx.stroke();
    });
    // Oylama paspasları: oy verenlerin topları, önde olan parlar
    const votes = MATS.map((m) => hall.players.filter((p) => p.vote === m.mode)), top = max(...votes.map((v) => v.length));
    MATS.forEach((m, i) => {
      if (top && votes[i].length === top) { ctx.strokeStyle = '#f2c230'; ctx.lineWidth = 6; ctx.beginPath(); ctx.roundRect(m.x - 1, m.y - 1, m.w + 2, m.h + 2, 8); ctx.stroke(); }
      votes[i].forEach((p, k) => { const x = m.x + m.w - 20 - k * 17, y = m.y + m.h - 21; ctx.fillStyle = COLORS[p.color].hex; ctx.beginPath(); ctx.arc(x, y, 10, 0, TAU); ctx.fill(); ctx.strokeStyle = '#f8efd9'; ctx.lineWidth = 2; ctx.stroke(); });
    });
    if (this.lit?.t > 0) { this.lit.t -= dt; const b = BINS[this.lit.side]; ctx.fillStyle = `rgba(255,214,90,${0.55 * abs(sin(this.lit.t * 9))})`; ctx.fillRect(b.side ? b.x - BIN.depth : b.x, b.y - BIN.half, BIN.depth, BIN.half * 2); }
  }

  player(p, now, dt, mine, hall) {
    const { ctx } = this, r = BODY * p.size, speed = hypot(p.vx, p.vy);
    let e = this.eyes.get(p.id);
    if (!e) this.eyes.set(p.id, e = { x: p.fx, y: p.fy, blink: any(1, 4) });
    const k = min(1, dt * 14);
    e.x += (p.fx - e.x) * k; e.y += (p.fy - e.y) * k;
    if ((e.blink -= dt) < -0.12) e.blink = any(1.5, 5);
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.fillStyle = 'rgba(28,36,48,.2)'; ctx.beginPath(); ctx.ellipse(0, r * 0.32, r, r * 0.92, 0, 0, TAU); ctx.fill();
    ctx.strokeStyle = SIDES[p.team]; ctx.globalAlpha = 0.85; ctx.lineWidth = 5; // takımının halkası
    ctx.beginPath(); ctx.arc(0, 0, r + 4, 0, TAU); ctx.stroke(); ctx.globalAlpha = 1;
    if (mine) { ctx.strokeStyle = INK; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(0, 0, r + 11, -PI / 2, -PI / 2 + TAU * (1 - max(0, p.dashCd) / 1.1)); ctx.stroke(); }
    const st = min(0.22, speed / 4200);
    ctx.save(); ctx.rotate(Math.atan2(p.vy, p.vx)); ctx.scale(1 + st, 1 - st);
    ctx.fillStyle = COLORS[p.color].hex; ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.fill();
    if (p.boost > 0) { ctx.fillStyle = 'rgba(255,255,255,.45)'; for (const q of [-0.5, 0, 0.5]) ctx.fillRect(-r * 0.95, q * r - 1.5, r * 0.6, 3); }
    ctx.restore();
    const er = r * 0.3, a = Math.atan2(e.y, e.x);
    for (const side of [-1, 1]) {
      const cx = side * r * 0.36 + e.x * r * 0.22, cy = -r * 0.12 + e.y * r * 0.22;
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.ellipse(cx, cy, er, e.blink < 0 ? er * 0.15 : er, 0, 0, TAU); ctx.fill();
      if (e.blink >= 0) { ctx.fillStyle = INK; ctx.beginPath(); ctx.arc(cx + cos(a) * er * 0.45, cy + sin(a) * er * 0.45, er * 0.5, 0, TAU); ctx.fill(); }
    }
    if (p.tea > 0) {
      const gx = e.x < 0 ? -r - 6 : r + 6, tilt = p.tea < 1.2 ? -0.7 : sin(now / 170) * min(0.18, speed / 1400);
      ctx.save(); ctx.translate(gx, 8); ctx.rotate(tilt); glass(ctx, 0, 0, 1.05, max(0.1, p.tea / SIP));
      ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.lineWidth = 3; ctx.lineCap = 'round';
      for (const q of [-4, 4]) { const u = (now / 900 + q) % 1; ctx.globalAlpha = 1 - abs(u); ctx.beginPath(); ctx.moveTo(q, -18 - u * 8); ctx.quadraticCurveTo(q + 5, -25 - u * 9, q, -32 - u * 10); ctx.stroke(); }
      ctx.restore();
    }
    if (p.on === 'range' && hall.alive().includes(p)) this.stampTool(0, -r - 14, 0.8);
    if (p.slip) { // sıra fişi
      ctx.save(); ctx.translate(e.x < 0 ? r * 0.8 : -r * 0.8, -r * 0.75); ctx.rotate(e.x < 0 ? 0.2 : -0.2);
      ctx.drawImage(stamp(ctx, `fiş|${p.slip}`, 36, 25, (c) => { panel(c, 1, 1, 34, 23, '#fff', { line: 1.6 }); write(c, p.slip, 18, 13.5, 19, INK); }), -18, -13, 36, 25);
      ctx.restore();
    }
    if (hall.king === p.id) { // ağanın tacı
      ctx.translate(0, -r - 4 + sin(now / 260) * 1.5);
      ctx.fillStyle = '#f2c230'; ctx.strokeStyle = INK; ctx.lineWidth = 2.5; ctx.lineJoin = 'round';
      ctx.beginPath(); ctx.moveTo(-15, 4); ctx.lineTo(-18, -14); ctx.lineTo(-8, -5); ctx.lineTo(0, -18); ctx.lineTo(8, -5); ctx.lineTo(18, -14); ctx.lineTo(15, 4); ctx.closePath(); ctx.fill(); ctx.stroke();
    }
    ctx.restore();
  }

  name(p, mine, hall) {
    const { ctx } = this, text = mine ? `▼ ${p.name}` : p.name, px = mine ? 21 : 18, w = text.length * px * 0.62 + 14, up = BODY * p.size + (hall.king === p.id ? 34 : 17) + (p.slip ? 5 : 0);
    ctx.drawImage(stamp(ctx, `ad|${text}|${mine}`, w, 30, (c) => {
      c.lineJoin = 'round'; c.lineWidth = 5; c.strokeStyle = PAPER; c.font = `${mine ? 800 : 600} ${px}px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.strokeText(text, w / 2, 15); c.fillStyle = INK; c.fillText(text, w / 2, 15);
    }), p.x - w / 2, p.y - up - 15, w, 30);
    if (p.game) { const left = max(0, p.game.until - hall.t); this.tag(mine ? `${p.game.n} damga, ${Math.ceil(left)} sn` : `${p.game.n}`, p.x, p.y + 47); }
  }
  tag(text, x, y) {
    const w = text.length * 9.5 + 22;
    this.ctx.drawImage(stamp(this.ctx, `etiket|${text}`, w, 28, (c) => { panel(c, 1, 1, w - 2, 26, STAMP, { r: 13, line: 0 }); write(c, text, w / 2, 15, 19, PAPER); }), x - w / 2, y - 14, w, 28);
  }

  paperBall(q) {
    const { ctx } = this, up = max(0, q.drop) * 240, r = BALL_R;
    if (q.drop > 1.1) return;
    ctx.save();
    ctx.translate(q.x, q.y);
    ctx.fillStyle = `rgba(28,36,48,${0.22 * (1 - min(1, up / 400))})`; ctx.beginPath(); ctx.ellipse(0, r * 0.34, r, r * 0.9, 0, 0, TAU); ctx.fill();
    ctx.translate(0, -up); ctx.rotate(q.turn);
    ctx.fillStyle = '#fbfcfb'; ctx.strokeStyle = INK; ctx.lineWidth = 2.5; ctx.lineJoin = 'round';
    ctx.beginPath(); for (let i = 0; i < 14; i++) { const a = (i / 14) * TAU, k = r * (i % 2 ? 0.93 : 1.03); ctx.lineTo(cos(a) * k, sin(a) * k); } ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = '#b4c0bf'; ctx.lineWidth = 2;
    ctx.beginPath(); for (const [a, b, c, d, e, f] of [[-24, -8, -6, -14, 2, -28], [-6, -14, 8, 2, 27, -6], [8, 2, 0, 16, 10, 29], [0, 16, -14, 12, -27, 16], [-6, -14, -12, 0, -14, 12]]) { ctx.moveTo(a, b); ctx.lineTo(c, d); ctx.lineTo(e, f); } ctx.stroke();
    ctx.strokeStyle = 'rgba(75,43,160,.6)'; ctx.lineWidth = 3; ctx.strokeRect(-19, -2, 17, 9);
    ctx.restore();
  }

  stampTool(x, y, s) {
    const { ctx } = this;
    ctx.save(); ctx.translate(x, y); ctx.scale(s, s); ctx.strokeStyle = INK; ctx.lineWidth = 2.5;
    ctx.fillStyle = '#7a4a26'; ctx.beginPath(); ctx.arc(0, 13, 8, 0, TAU); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#a5683a'; ctx.fillRect(-4, -4, 8, 13); ctx.strokeRect(-4, -4, 8, 13);
    ctx.fillStyle = '#7a4a26'; ctx.beginPath(); ctx.roundRect(-14, -13, 28, 10, 3); ctx.fill(); ctx.stroke();
    ctx.fillStyle = STAMP; ctx.fillRect(-13, -17, 26, 4);
    ctx.restore();
  }

  machine(now, hall) {
    const { ctx } = this, { x, y } = TICKET;
    this.print = max(0, this.print - 0.03);
    ctx.save(); ctx.translate(x, y);
    ctx.fillStyle = 'rgba(38,34,20,.2)'; ctx.beginPath(); ctx.ellipse(3, 24, 37, 13, 0, 0, TAU); ctx.fill();
    panel(ctx, -31, -62, 62, 88, '#d23c36', { r: 9 }); panel(ctx, -16, -54, 32, 22, '#14181c', { r: 3, line: 2 });
    ctx.drawImage(stamp(ctx, `numaratör|${hall.number + 1}`, 32, 22, (c) => write(c, hall.number + 1, 16, 12, 19, AMBER)), -16, -54, 32, 22);
    ctx.fillStyle = INK; ctx.fillRect(-14, -22, 28, 6);
    ctx.fillStyle = '#fff'; ctx.fillRect(-10, -19, 20, 12 + this.print * 16); ctx.strokeStyle = INK; ctx.lineWidth = 1.6; ctx.strokeRect(-10, -19, 20, 12 + this.print * 16);
    ctx.drawImage(stamp(ctx, 'numara al', 56, 34, (c) => { write(c, 'NUMARA', 28, 9, 17, PAPER); write(c, 'AL', 28, 25, 17, PAPER); }), -28, -8 + this.print * 12, 56, 34);
    ctx.restore();
  }

  cooler(dt, now) {
    const { ctx } = this, { x, y } = COOLER;
    this.glug = max(0, this.glug - dt * 0.7);
    ctx.save(); ctx.translate(x + sin(now / 30) * this.glug * 3, y);
    ctx.fillStyle = 'rgba(38,34,20,.2)'; ctx.beginPath(); ctx.ellipse(3, 24, 32, 13, 0, 0, TAU); ctx.fill();
    panel(ctx, -22, -26, 44, 52, '#eef2f1', { r: 6 }); panel(ctx, -19, -76, 38, 52, '#a9d8ee', { r: 13 });
    ctx.fillStyle = 'rgba(255,255,255,.65)'; ctx.fillRect(-13, -68, 5, 34);
    ctx.fillStyle = '#fff'; for (let i = 0; i < 4; i++) if (this.glug > 0) { const u = (now / 500 + i * 0.27) % 1; ctx.beginPath(); ctx.arc(-5 + i * 5, -30 - u * 36, 3.4, 0, TAU); ctx.fill(); }
    ctx.fillStyle = '#1768d8'; ctx.fillRect(-13, -15, 9, 7); ctx.fillStyle = '#d23c36'; ctx.fillRect(4, -15, 9, 7);
    ctx.fillStyle = '#c3ccd1'; ctx.fillRect(-14, 2, 28, 6);
    ctx.restore();
  }

  plant({ x, y }, i, dt, now) {
    const { ctx } = this;
    this.wobble[i] = max(0, this.wobble[i] - dt * 1.1);
    const w = sin(now / 45) * this.wobble[i] * 0.2 + sin(now / 1400 + i) * 0.02;
    ctx.save(); ctx.translate(x, y);
    ctx.fillStyle = 'rgba(38,34,20,.2)'; ctx.beginPath(); ctx.ellipse(3, 22, 34, 14, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = '#b5603c'; ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(-25, -10); ctx.lineTo(25, -10); ctx.lineTo(18, 27); ctx.lineTo(-18, 27); ctx.closePath(); ctx.fill(); ctx.stroke();
    panel(ctx, -28, -18, 56, 12, '#cf7a50', { r: 3 });
    ctx.translate(0, -16); ctx.rotate(w);
    for (const [a, l, c] of [[-1.15, 54, '#2f7a4c'], [1.15, 54, '#2f7a4c'], [-0.62, 68, '#3c9160'], [0.62, 68, '#3c9160'], [0, 76, '#4aa870']]) {
      ctx.save(); ctx.rotate(a + w * 0.6);
      ctx.fillStyle = c; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(0, 0); ctx.bezierCurveTo(-19, -l * 0.35, -13, -l * 0.8, 0, -l); ctx.bezierCurveTo(13, -l * 0.8, 19, -l * 0.35, 0, 0); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.beginPath(); ctx.moveTo(0, -5); ctx.lineTo(0, -l * 0.85); ctx.stroke(); ctx.strokeStyle = INK;
      ctx.restore();
    }
    ctx.restore();
  }

  // Seçilen paspasın altındaki kapak açılır, düşenler küçülerek kaybolur
  hatch({ mode, t }, dt) {
    const { ctx } = this, m = MATS.find((q) => q.mode === mode), k = min(1, max(0, (t - 0.15) / 0.4)), x = m.x + m.w / 2, w = (m.w - 8) * k;
    ctx.save();
    ctx.beginPath(); ctx.rect(x - w / 2, m.y + 4, w, m.h - 8); ctx.fillStyle = '#0c1014'; ctx.fill(); ctx.clip();
    const g = ctx.createRadialGradient(x, m.y + m.h / 2, 8, x, m.y + m.h / 2, 110);
    g.addColorStop(0, { klasik: '#7448e0', pvp: '#ffc65c', ferman: '#e6b53a' }[mode]); g.addColorStop(1, 'rgba(12,16,20,0)');
    ctx.globalAlpha = 0.6; ctx.fillStyle = g; ctx.fillRect(m.x, m.y, m.w, m.h); ctx.globalAlpha = 1;
    ctx.restore();
    ctx.strokeStyle = '#f2c230'; ctx.lineWidth = 5; ctx.strokeRect(x - w / 2, m.y + 4, w, m.h - 8);
    this.falling = this.falling.filter((f) => (f.t += dt) < 0.6);
    for (const f of this.falling) { const s = 1 - f.t / 0.6; ctx.fillStyle = f.color; ctx.globalAlpha = min(1, s * 2); ctx.beginPath(); ctx.arc(f.x + sin(f.t * 14) * 9 * s, f.y, BODY * s, 0, TAU); ctx.fill(); }
    ctx.globalAlpha = 1;
  }

  effects(dt) {
    const { ctx } = this;
    this.bits = this.bits.filter((q) => (q.t += dt) < q.life);
    for (const q of this.bits) {
      const k = exp(-dt * 4); q.vx *= k; q.vy = q.vy * k + (q.square ? 520 * dt : 0); q.x += q.vx * dt; q.y += q.vy * dt;
      const s = 1 - q.t / q.life; ctx.globalAlpha = min(1, s * 2); ctx.fillStyle = q.color;
      if (q.square) { ctx.save(); ctx.translate(q.x, q.y); ctx.rotate(q.spin * q.t); ctx.fillRect(-q.r, -q.r * 0.7, q.r * 2, q.r * 1.4); ctx.restore(); } else { ctx.beginPath(); ctx.arc(q.x, q.y, q.r * s, 0, TAU); ctx.fill(); }
    }
    ctx.globalAlpha = 1;
    this.notes = this.notes.filter((q) => (q.t += dt) < q.life);
    for (const q of this.notes) {
      const u = q.t / q.life, w = q.text.length * q.px * 0.6 + 30, hh = q.px + 16, s = q.t < 0.12 ? 1.7 - (q.t / 0.12) * 0.7 : 1, half = w / 2;
      ctx.save(); ctx.globalAlpha = min(1, (1 - u) * 3); ctx.translate(min(FLOOR.x1 - half, max(FLOOR.x0 + half, q.x)), q.y - u * 26); ctx.rotate(-0.05); ctx.scale(s, s);
      ctx.drawImage(stamp(ctx, `damga|${q.text}|${q.color}|${q.px}`, w, hh, (c) => { panel(c, 3, 3, w - 6, hh - 6, 'rgba(247,249,248,.95)', { r: 4, line: 3.5, stroke: q.color }); write(c, q.text, w / 2, hh / 2 + 1, q.px, q.color, { gap: 0.6 }); }), -half, -hh / 2, w, hh);
      ctx.restore();
    }
  }

  // Konuşma balonları: oyuncunun ya da memurun üstünde
  talk(dt, hall) {
    const { ctx } = this;
    if ((this.gossip -= dt) < 0) { this.gossip = any(9, 17); const i = floor(any(0, 8)); this.bubble(`folk${i}`, i ? MUTTER[floor(any(0, MUTTER.length))] : ['3 numara geçti mi?', 'Doksan dörtten beri buradayım'][floor(any(0, 2))]); }
    this.bubbles = this.bubbles.filter((b) => (b.t += dt) < b.life && (typeof b.who === 'string' || hall.byId.get(b.who)?.alive));
    for (const b of this.bubbles) {
      const seat = typeof b.who === 'string' && b.who.startsWith('folk') ? this.folk.fans[+b.who[4]] : null, desk = typeof b.who === 'string' && !seat ? DESKS[+b.who[4]] : null, p = seat ?? hall.byId.get(b.who), px = 22;
      ctx.font = `700 ${px}px ${TYPE}`;
      const w = min(420, ctx.measureText(b.text).width + 30), x = desk ? desk.x + desk.w / 2 : min(FLOOR.x1 - w / 2, max(FLOOR.x0 + w / 2, p.x)), y = desk ? 172 : max(24, p.y - 88), k = min(1, b.t / 0.12, (b.life - b.t) / 0.2);
      ctx.save(); ctx.translate(x, y); ctx.scale(k, k);
      ctx.drawImage(stamp(ctx, `balon|${b.text}|${!!desk}`, w, 56, (c) => {
        c.beginPath(); c.roundRect(2, desk ? 14 : 2, w - 4, 38, 12); c.fillStyle = '#fff'; c.fill(); c.lineWidth = 3; c.strokeStyle = INK; c.stroke();
        const m = w / 2; c.beginPath(); if (desk) { c.moveTo(m - 9, 16); c.lineTo(m, 3); c.lineTo(m + 9, 16); } else { c.moveTo(m - 9, 38); c.lineTo(m, 53); c.lineTo(m + 9, 38); } c.fill(); c.stroke();
        c.fillRect(m - 8, desk ? 14.5 : 34, 16, 5);
        write(c, b.text, m, desk ? 34 : 22, px, INK, { weight: 700, font: TYPE });
      }), -w / 2, -28, w, 56);
      ctx.restore();
    }
  }
}
