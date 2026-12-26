// Derbinin görüntüsü: gece ışığında saha, iki takımın tribünü, hakemin gördüğü alan, meşaleler. Oyun durumunu yalnızca okur;
// oyuncuların çizilecek yeri X ve Y alanlarındadır. Tribün maça göre yaşar: atakta zıplar, golde kart kaldırıp yazı yazar.
import { BALL, CUT, FX, FY, TEAMS, dirOf } from './rules.js';
import { wrap } from './match.js';
import { EDGE, HEADS, INK, LIFT, TAU, crossbar, fan, football, freshBall, glow, keeper, mix, mosaic, net, player, post, referee, rgba, seats, shadows, stadium, star, text, turnBall } from './art.js';
import { COLORS } from '../shared.js';
const { sin, cos, min, max, abs, exp, hypot, atan2, random, floor, PI } = Math, any = (a, b) => a + random() * (b - a), smooth = (v) => { const k = max(0, min(1, v)); return k * k * (3 - 2 * k); }, calm = matchMedia('(prefers-reduced-motion: reduce)');
const CONE = 0.74, SIGHT = 580;

export class View {
  constructor(canvas) {
    Object.assign(this, { canvas, ctx: canvas.getContext('2d', { alpha: false }), quality: 1, now: 0, cam: { x: 0, y: 0, z: 1 }, fans: seats(), words: [null, null], heat: [0.25, 0.25], party: [0, 0], woe: [0, 0], wave: null, bits: [], tags: [], rings: [], trail: [], dots: new Map(), steps: new Map(), push: [null, null], half: [130, 130], zoom: null, puffs: new Map(), beat: null });
    this.paint();
  }
  paint() { this.res = min(1.25, max(0.8, (innerHeight / 880) * min(devicePixelRatio || 1, 1.5))); this.base = stadium(this.res); }
  fresh() { this.bits = []; this.tags = []; this.rings = []; this.trail = []; this.zoom = null; this.push = [null, null]; }
  say(side, word, sec = 3) { this.words[side] = { on: mosaic(word, side), at: this.now, until: this.now + sec }; }
  both(a, b, sec) { this.say(0, a, sec); this.say(1, b, sec); }

  // --- olaylar ---

  tag(x, y, label, color = '#fff', { size = 24, sec = 1.3, back = null } = {}) { this.tags = this.tags.filter((q) => hypot(q.x - x, q.y - y) > 30 || q.t < sec * 0.5); this.tags.push({ x, y, label, color, size, t: sec, sec, back }); }
  burst(x, y, n, colors, { v = 220, size = 5, up = 160, life = 0.7, z = 6 } = {}) { if (calm.matches) n *= 0.4; for (let i = 0; i < n; i++) { const a = random() * TAU, s = v * any(0.3, 1); this.bits.push({ x, y, z, vx: cos(a) * s, vy: sin(a) * s, vz: any(0.3, 1) * up, c: colors[floor(random() * colors.length)], r: size * any(0.6, 1.2), t: life * any(0.6, 1.2), a: random() * 6, w: any(-9, 9) }); } }
  hear(e, m) {
    const p = m.byId.get(e.id), hop = (side, k) => { this.heat[side] = min(1, this.heat[side] + k); };
    if (e.type === 'start') this.words = this.words.map((w) => w && { ...w, until: min(w.until, this.now + 0.5) });
    if (e.type === 'kick') { this.burst(e.x, e.y, e.pass ? 3 : 9, ['#6cc46b', '#3d9450', '#a7dd8a'], { v: 150, size: 3.4, up: 130, life: 0.45 }); if (e.shot) hop(p.side, 0.3); if (e.hot) this.rings.push({ x: e.x, y: e.y, t: 0.5, r: 90, c: '#ff8a2a' }); }
    if (e.type === 'slide' && p) this.burst(p.x, p.y + 10, 7, ['#6cc46b', '#8b7a48'], { v: 120, size: 3.6, up: 90, life: 0.5 });
    if (e.type === 'steal') { hop(p.side, 0.2); this.rings.push({ x: p.x, y: p.y, t: 0.35, r: 60, c: '#fff' }); }
    if (e.type === 'fall') this.burst(e.x, e.y, 8, ['#e9dfc2', '#c9bb92'], { v: 130, size: 6, up: 60, life: 0.5 });
    if (e.type === 'post') { this.rings.push({ x: e.x, y: e.y, t: 0.45, r: 120, c: '#fff' }); this.tag(e.x - Math.sign(e.x) * 60, e.y - 60, 'DİREK', '#fff', { size: 36 }); this.heat = [1, 1]; }
    if (e.type === 'save') { hop(e.side, 0.5); if (!e.held) this.burst(e.x, e.y, 8, ['#fff7c2', '#fff'], { v: 200 }); this.tag(e.x, e.y - 62, e.held ? 'TUTTU' : 'ÇELDİ', '#fff7c2', { size: 26 }); }
    if (e.type === 'through') this.tag(e.x, e.y - 60, 'ELİNDEN KAÇTI', '#ffd0c4', { size: 24 });
    if (e.type === 'law') { const r = m.rules.find((q) => q.id === e.rule); this.tag(e.x, e.y - 58, r ? this.effect(r) : '', '#2b1d16', { size: 20, sec: 1.5, back: '#fff8e2' }); this.rings.push({ x: e.x, y: e.y, t: 0.5, r: 80, c: '#fff8e2' }); }
    if (e.type === 'miss') { const him = m.byId.get(e.id); this.tag(e.x, e.y - 60, 'HAKEM GÖRMEDİ', '#fff', { size: 21, sec: 1.5, back: '#39435f' }); if (e.kind === 'foul') { this.say(1 - him.team, 'HOCA?', 2.4); hop(1 - him.team, 0.4); } }
    if (e.type === 'card') this.tag(p.out > 0 ? p.x : p.x, p.y - 62, e.kind === 'red' ? 'KIRMIZI KART' : 'SARI KART', e.kind === 'red' ? '#fff' : INK, { size: 22, back: e.kind === 'red' ? '#e5262c' : '#ffd42a', sec: 1.6 });
    if (e.type === 'refdown') { this.tag(m.ref.x, m.ref.y - 60, 'HAKEM YERDE', '#fff', { size: 26, sec: 1.8 }); this.heat = [1, 1]; }
    if (e.type === 'refball' && this.now - (this.bounced ?? -9) > 6) this.tag(m.ref.x, m.ref.y - 56, 'HAKEME ÇARPTI', '#fff', { size: 19 }, (this.bounced = this.now));
    if (e.type === 'out') this.heat = this.heat.map((h) => min(1, h + 0.2));
    if (e.type === 'warp') { this.rings.push({ x: e.x, y: e.y, t: 0.6, r: 90, c: '#c9b6ff' }, { x: p.x, y: p.y, t: 0.6, r: 90, c: '#c9b6ff' }); }
    if (e.type === 'smoke') this.rings.push({ x: e.x, y: e.y, t: 0.5, r: 130, c: TEAMS[e.side].color });
    if (e.type === 'grow') this.both('GOL?', 'GOL?', 3);
    if (e.type === 'video') this.both('VAR', 'VAR', 3.4);
    if (e.type === 'goal') {
      const q = e.x < 0 ? 0 : 1; this.push[q] = { x: e.x, y: e.y, k: 1 }; this.party[e.side] = 5; this.woe[1 - e.side] = 4; this.heat[e.side] = 1; this.say(e.side, 'GOOOL', 5); this.words[1 - e.side] = null; this.zoom = { x: e.x * 0.93, y: e.y, t: 2.6, k: 1.32 }; const T = TEAMS[e.side];
      for (let i = 0; i < (calm.matches ? 50 : 190); i++) this.bits.push({ x: any(-FX, FX), y: any(-FY - 30, FY), z: any(260, 760), vx: any(-60, 60), vy: any(-20, 20), vz: -any(60, 150), c: [T.color, T.pale, '#fff'][i % 3], r: any(4, 8), t: any(3, 5.2), a: random() * 6, w: any(-7, 7), paper: true });
      const sx = e.side ? 1 : -1; for (let i = 0; i < 12; i++) this.bits.push({ x: sx * (FX + 150), y: any(-350, 350), z: 90, vx: -sx * any(300, 560), vy: any(-80, 80), vz: any(240, 420), c: '#fff', r: 5, t: 2.6, a: 0, w: 0, tail: [] });
    }
  }
  effect(r) { return { dev: 'Dev oldu', cuce: 'Cüce oldu', kayar: 'Buzda kayıyor', ters: 'Yönünü şaşırdı', kart: 'Karta gitti', barut: 'Ayağı barut', yapisik: 'Top yapıştı', isin: 'Kalesine döndü', forma: 'Forma değiştirdi', uyku: 'Kalecisi uyudu', kale: 'Kalesi büyüdü', top: 'İkinci top', goz: 'Hakemin gözü bağlı' }[r.what]; }

  // --- kamera ---

  fit() { const { canvas } = this, w = canvas.clientWidth, h = canvas.clientHeight, q = min(devicePixelRatio || 1, 1.5) * this.quality, W = Math.round(w * q), H = Math.round(h * q); if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; } this.w = w; this.h = h; this.q = q; }
  look(m, me, dt, wide = false) {
    this.fit(); const { cam } = this, b = m.ball; let tx, ty, z = 1; if (this.zoom && (this.zoom.t -= dt) > 0) { ({ x: tx, y: ty, k: z } = this.zoom); if (calm.matches) z = 1.05; } else if (wide || !me) { tx = b.X * 0.6 - (wide ? min(260, this.w * 0.16) : 0); ty = b.Y * 0.5 - 90; z = wide ? 0.92 : 1; } else { tx = b.X * 0.62 + me.X * 0.38; ty = b.Y * 0.62 + me.Y * 0.38 - 30; if (m.phase === 'kickoff') { const k = smooth((m.left - 0.5) / 0.9); ty = ty * (1 - k) + -410 * k; z = 1 - 0.17 * k; } }
    const k = 1 - exp(-dt * 4.2); cam.z += (z - cam.z) * (1 - exp(-dt * 5)); const S = (this.S = max(this.h / 930, this.w / 1980) * cam.z), hw = this.w / 2 / S, hh = this.h / 2 / S; if (me && !wide && !(this.zoom?.t > 0)) { tx = max(me.X - hw + 130, min(me.X + hw - 130, tx)); ty = max(me.Y - hh + 150, min(me.Y + hh - 140, ty)); } cam.x += (tx - cam.x) * k; cam.y += (ty - cam.y) * k; cam.x = max(-EDGE.x + hw, min(EDGE.x - hw, cam.x)); if (hw > EDGE.x) cam.x = 0; cam.y = max(EDGE.top + hh, min(EDGE.bottom - hh, cam.y));
  }
  world(sx, sy) { return { x: this.cam.x + (sx - this.w / 2) / this.S, y: this.cam.y + (sy - this.h / 2) / this.S }; }
  screen(x, y) { return { x: (x - this.cam.x) * this.S + this.w / 2, y: (y - this.cam.y) * this.S + this.h / 2 }; }

  // --- kare ---

  draw(m, me, dt, aim = null) {
    this.now += dt; const { ctx: c, cam, S, q, now } = this, set = () => c.setTransform(q * S, 0, 0, q * S, q * (this.w / 2 - cam.x * S), q * (this.h / 2 - cam.y * S)); this.box = { x0: cam.x - this.w / 2 / S - 40, x1: cam.x + this.w / 2 / S + 40, y0: cam.y - this.h / 2 / S - 40, y1: cam.y + this.h / 2 / S + 60 };
    set(); c.imageSmoothingQuality = 'medium'; c.lineJoin = c.lineCap = 'round'; c.drawImage(this.base, -EDGE.x, EDGE.top, EDGE.x * 2, EDGE.bottom - EDGE.top);
    this.crowd(c, m, dt, false); this.sight(c, m);
    this.half = this.half.map((h, i) => h + (m.mouth(i) / 2 - h) * min(1, dt * 5)); this.push.forEach((p) => { if (p) p.k *= exp(-dt * 1.1); });
    this.actors(c, m, me, dt);
    if (aim && me && m.phase !== 'video') this.aiming(c, m, me, aim);
    this.fog(c, m, me, dt); this.sparks(c, dt); this.crowd(c, m, dt, true); this.flags(c, m); this.beams(c); this.labels(c, m, me, dt);
    if (m.phase === 'video' && m.tape) this.replay(c, m); void now;
  }

  // Hakemin gördüğü yer: yasa burada işler. Duman ışığı keser
  sight(c, m, ref = null) {
    const r = ref ?? m.ref, x0 = r.X ?? r.x, y0 = r.Y ?? r.y, face = r.A ?? r.a; if (r.down > 0 || r.blind > 0) return; const n = 30, pts = [];
    for (let i = 0; i <= n; i++) { const a = face - CONE + (2 * CONE * i) / n, ux = cos(a), uy = sin(a); let l = SIGHT; for (const s of m.smokes) { if (s.fly > 0) continue; const dx = s.x - x0, dy = s.y - y0, b = dx * ux + dy * uy, R = s.r * 0.72, d = dx * dx + dy * dy - b * b; if (b > 0 && d < R * R) l = min(l, max(0, b - Math.sqrt(R * R - d))); } pts.push([x0 + ux * l, y0 + uy * l]); }
    c.save(); c.beginPath(); c.roundRect(-FX, -FY, FX * 2, FY * 2, CUT); c.clip(); const g = c.createRadialGradient(x0, y0, 20, x0, y0, SIGHT); g.addColorStop(0, 'rgba(255,250,190,.34)'); g.addColorStop(0.6, 'rgba(255,250,190,.17)'); g.addColorStop(1, 'rgba(255,250,190,.1)'); c.fillStyle = g; c.beginPath(); c.moveTo(x0, y0); for (const p of pts) c.lineTo(...p); c.closePath(); c.fill();
    c.strokeStyle = 'rgba(255,252,214,.6)'; c.lineWidth = 2.4; c.setLineDash([12, 11]); c.beginPath(); c.moveTo(x0, y0); c.lineTo(...pts[0]); for (const p of pts) c.lineTo(...p); c.lineTo(x0, y0); c.stroke(); c.restore();
  }

  gait(p, dt) { let s = this.steps.get(p.id); if (!s) this.steps.set(p.id, (s = { step: random() * 6, dir: 0 })); const v = hypot(p.vx, p.vy ?? 0); s.step += v * dt * 0.052; if (v > 30) s.dir = s.dir + wrap(atan2(p.vy, p.vx) - s.dir) * min(1, dt * 16); return { step: s.step, dir: s.dir, speed: v }; }
  figure(p, me, dt) { return { ...this.gait(p, dt), x: p.X, y: p.Y, r: p.r, a: p.A ?? p.a, side: p.side, hex: COLORS[p.color].hex, id: p.id, down: p.down > 0, vx: p.vx, slide: p.slide > 0, charge: p.charge, fx: p.fx, me: p === me, bot: p.bot, t: this.now }; }
  actors(c, m, me, dt) {
    const list = [], { ref } = m; for (const p of m.players) { shadows(c, p.X, p.Y + 6, p.r); list.push([p.Y, () => player(c, this.figure(p, me, dt))]); }
    for (const k of m.keepers) { shadows(c, k.X, k.Y + 6, k.r); list.push([k.Y, () => keeper(c, { ...this.gait(k, dt), x: k.X, y: k.Y, r: k.r, a: k.A ?? k.a, side: k.team, vy: k.vy, dive: k.dive, dvy: k.dvy, sleep: k.fx.uyku > 0, t: this.now })]); }
    shadows(c, ref.X, ref.Y + 6, ref.r); list.push([ref.Y, () => referee(c, { ...this.gait({ id: 'hakem', vx: ref.vx, vy: ref.vy }, dt), x: ref.X, y: ref.Y, r: ref.r, a: ref.A ?? ref.a, down: ref.down > 0, blind: ref.blind > 0, show: ref.show, t: this.now })]);
    for (const b of m.balls) { const z = max(0, b.Z ?? b.z); c.fillStyle = `rgba(8,26,20,${0.34 - min(0.2, z * 0.0012)})`; c.beginPath(); c.ellipse(b.X, b.Y + 3, BALL * (1.05 + z * 0.004), BALL * 0.7, 0, 0, TAU); c.fill(); shadows(c, b.X, b.Y, BALL * 0.8, z); let d = this.dots.get(b.id); if (!d) this.dots.set(b.id, (d = { m: freshBall(), x: b.X, y: b.Y })); d.m = turnBall(d.m, b.X - d.x, b.Y - d.y); d.x = b.X; d.y = b.Y;
      const v = hypot(b.vx, b.vy); if (b.owner === null && v > 700 && !b.net) this.trail.push({ x: b.X, y: b.Y - z * LIFT - 4, t: 0.22, hot: b.hot > 0 }); list.push([b.Y + (z > 60 ? 40 : 4), () => football(c, b.X, b.Y, z, d.m, { hot: b.hot, t: this.now, extra: b.life !== null })]); }
    for (const q of [0, 1]) { const s = q ? 1 : -1, h = this.half[q]; list.push([-h, () => post(c, s, -h)], [h, () => post(c, s, h)]); }
    this.trail = this.trail.filter((q) => (q.t -= dt) > 0); for (const q of this.trail) { const k = q.t / 0.22; c.fillStyle = q.hot ? `rgba(255,150,50,${k * 0.5})` : `rgba(255,255,255,${k * 0.3})`; c.beginPath(); c.arc(q.x, q.y, BALL * (0.35 + 0.6 * k), 0, TAU); c.fill(); }
    for (const [, fn] of list.sort((a, b) => a[0] - b[0])) fn(); for (const q of [0, 1]) { net(c, q ? 1 : -1, this.half[q], this.push[q]?.k > 0.05 ? this.push[q] : null); crossbar(c, q ? 1 : -1, this.half[q]); }
  }
  // Nişan çizgisi ve güç halkası
  aiming(c, m, me, aim) {
    if (me.out > 0 || me.down > 0) return; const has = m.owned(me), x = me.X, y = me.Y, ux = cos(aim.a), uy = sin(aim.a), r = me.r; c.strokeStyle = has ? 'rgba(255,255,255,.75)' : 'rgba(255,255,255,.3)'; c.lineWidth = 3; c.setLineDash([3, 11]); c.beginPath(); c.moveTo(x + ux * (r + 34), y + uy * (r + 34)); c.lineTo(x + ux * min(420, max(90, aim.d)), y + uy * min(420, max(90, aim.d))); c.stroke(); c.setLineDash([]);
    if (me.charge > 0.12) { const k = min(1, (me.charge - 0.15) / 0.47), over = max(0, min(1, (me.charge - 0.95) / 0.2)); c.lineWidth = 9; c.strokeStyle = 'rgba(10,16,30,.6)'; c.beginPath(); c.arc(x, y - 4, r + 17, -PI / 2, TAU - PI / 2); c.stroke(); c.lineWidth = 6; c.strokeStyle = over > 0 ? '#ff4238' : k >= 1 ? '#ffe14a' : '#fff'; c.beginPath(); c.arc(x, y - 4, r + 17, -PI / 2, -PI / 2 + TAU * max(0.02, k)); c.stroke(); if (over > 0) text(c, 'FAZLA', x, y - r - 46, 20, '#ff6a5e', { line: 5 }); }
  }

  // --- meşale ---

  fog(c, m, me, dt) {
    for (const s of m.smokes) {
      const T = TEAMS[s.side]; if (s.fly > 0) { const k = 1 - s.fly / 0.75, x = s.from.x + (s.x - s.from.x) * k, y = s.from.y + (s.y - s.from.y) * k, z = sin(k * PI) * 260, Y = y - z * LIFT; c.fillStyle = 'rgba(8,26,20,.3)'; c.beginPath(); c.ellipse(x, y, 9, 5, 0, 0, TAU); c.fill(); this.torch(c, x, Y, k * 14, T); if (random() < dt * 60) this.bits.push({ x, y, z: z + 6, vx: any(-20, 20), vy: any(-20, 20), vz: any(10, 60), c: random() < 0.5 ? '#ffb347' : T.color, r: any(4, 9), t: 0.6, a: 0, w: 0, soft: true }); continue; }
      let p = this.puffs.get(s); if (!p) this.puffs.set(s, (p = Array.from({ length: 17 }, (_, i) => ({ a: i * 2.4, d: Math.sqrt((i + 0.5) / 17), r: any(0.34, 0.52), w: any(-0.25, 0.25), ph: random() * 6 })))); const fade = min(1, s.left / 1.1);
      const glowing = glow(T.color); c.globalCompositeOperation = 'lighter'; c.globalAlpha = 0.5 * fade; c.drawImage(glowing, s.x - s.r * 1.5, s.y - s.r * 1.5, s.r * 3, s.r * 3); c.globalCompositeOperation = 'source-over';
      for (const [k, tone, up] of [[1, mix(T.color, '#1a2236', 0.35), 0], [0.86, mix(T.color, '#ffffff', 0.12), 13], [0.55, mix(T.color, '#ffffff', 0.45), 28]]) { c.fillStyle = tone; c.globalAlpha = fade * (k === 1 ? 0.8 : 0.62); c.beginPath(); for (const q of p) { const a = q.a + this.now * q.w, R = s.r * q.r * k * (1 + 0.08 * sin(this.now * 1.7 + q.ph)), x = s.x + cos(a) * q.d * s.r * 0.72, y = s.y + sin(a) * q.d * s.r * 0.62 - up; c.moveTo(x + R, y); c.arc(x, y, R, 0, TAU); } c.fill(); } c.globalAlpha = 1; this.torch(c, s.x, s.y + 4, 1.9, T);
    }
    for (const s of this.puffs.keys()) if (!m.smokes.includes(s)) this.puffs.delete(s);
    if (me && me.out <= 0) for (const s of m.smokes) if (!(s.fly > 0) && hypot(me.X - s.x, me.Y - s.y) < s.r) { c.strokeStyle = '#fff'; c.lineWidth = 3; c.beginPath(); c.arc(me.X, me.Y - 8, me.r + 3, 0, TAU); c.stroke(); c.fillStyle = rgba(COLORS[me.color].hex, 0.6); c.fill(); } // dumanda kendini kaybetme
  }
  torch(c, x, y, a, T) { c.save(); c.translate(x, y); c.rotate(a); c.fillStyle = INK; c.fillRect(-4, -9, 8, 20); c.fillStyle = '#c6352c'; c.fillRect(-2.6, -7.6, 5.2, 17); c.restore(); const f = 46 + sin(this.now * 37) * 9; c.globalCompositeOperation = 'lighter'; c.drawImage(glow('#ff5a3c'), x - f, y - f - 6, f * 2, f * 2); c.drawImage(glow('#ffe9b0'), x - f * 0.4, y - f * 0.4 - 8, f * 0.8, f * 0.8); c.globalCompositeOperation = 'source-over'; void T; }

  sparks(c, dt) {
    this.rings = this.rings.filter((r) => (r.t -= dt) > 0); for (const r of this.rings) { const k = 1 - r.t / 0.5; c.globalAlpha = max(0, 1 - k); c.strokeStyle = r.c; c.lineWidth = 6 * (1 - k) + 1; c.beginPath(); c.ellipse(r.x, r.y, max(4, r.r * smooth(k + 0.15)), max(3, r.r * 0.8 * smooth(k + 0.15)), 0, 0, TAU); c.stroke(); } c.globalAlpha = 1;
    this.bits = this.bits.filter((b) => (b.t -= dt) > 0); if (this.bits.length > 420) this.bits.splice(0, this.bits.length - 420); for (const b of this.bits) {
      b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; if (b.paper) { b.vx += sin(this.now * 3 + b.a) * 60 * dt; if (b.z < 0) { b.z = 0; b.vx = b.vy = b.vz = b.w = 0; } } else if (!b.soft) { b.vz -= (b.tail ? 420 : 620) * dt; if (b.z < 0) { b.z = 0; b.vx *= 0.6; b.vy *= 0.6; b.vz = 0; } } b.a += b.w * dt; if (b.x < this.box.x0 || b.x > this.box.x1) continue; const y = b.y - b.z * LIFT;
      if (b.tail) { b.tail.push([b.x, y]); if (b.tail.length > 26) b.tail.shift(); c.strokeStyle = '#fff'; c.lineWidth = 4; c.globalAlpha = min(1, b.t); c.beginPath(); b.tail.forEach(([u, v], i) => c.lineTo(u, v + sin(i * 0.9 + this.now * 6) * 3)); c.stroke(); c.globalAlpha = 1; continue; }
      c.globalAlpha = min(1, b.t * 2.4) * (b.soft ? 0.5 : 1); c.fillStyle = b.c; if (b.paper) { const s = cos(b.a); c.save(); c.translate(b.x, y); c.rotate(b.a * 0.4); c.fillRect(-b.r, -b.r * 0.55 * abs(s), b.r * 2, b.r * 1.1 * abs(s) + 0.8); c.restore(); } else { c.beginPath(); c.arc(b.x, y, b.r * (b.soft ? 2 - b.t : 1), 0, TAU); c.fill(); }
    } c.globalAlpha = 1;
  }

  // --- tribün ---

  crowd(c, m, dt, low) {
    const { box, now } = this, beat = this.beat ?? now * 2.1, b = m.ball; if (!low) {
      for (const side of [0, 1]) { const near = m.phase === 'play' ? max(0, (dirOf(side) * b.x) / FX) : 0, want = 0.16 + near * 0.34 + m.sides[side].fire * 0.18 + (m.phase === 'kickoff' ? 0.35 : 0) + (this.party[side] > 0 ? 1 : 0); this.heat[side] += (min(1, want) - this.heat[side]) * min(1, dt * (want > this.heat[side] ? 3 : 0.7)); this.party[side] = max(0, this.party[side] - dt); this.woe[side] = max(0, this.woe[side] - dt); }
    }
    for (const f of this.fans) {
      if ((f.block === 'low') !== low || f.x < box.x0 || f.x > box.x1 || f.y < box.y0 || f.y - 60 > box.y1) continue; const h = this.heat[f.side], word = f.block === 'top' ? this.words[f.side] : null, sad = this.woe[f.side] > 0 && f.temper < 0.9, phase = beat + (f.temper - 0.8) * 0.9 + (f.block === 'end' ? 0 : f.ph * 0.25), hot = h * f.temper * 1.5; let jump = sad ? 0 : abs(sin(phase * PI)) * max(0, hot - 0.22) * 15; if (this.party[f.side] > 0) jump = abs(sin((now * 3.2 + f.ph) * PI)) * 17 * f.temper; const pose = sad ? 2 : hot > 0.5 + f.ph * 0.42 || this.party[f.side] > 0 ? 1 : 0;
      let on = 0, k = 0; if (word) { const late = f.col * 0.018 + (f.row % 2) * 0.03; k = smooth((now - word.at - late) / 0.22) * smooth((word.until - now - late) / 0.25); on = word.on(f.col, f.row); if (now > word.until + 1.2) this.words[f.side] = null; }
      c.drawImage(fan(f.side, f.v, k > 0.4 ? 1 : pose, f.back), f.x - 17, f.y - 40 - jump, 34, 48); if (k > 0.03) { const T = TEAMS[f.side]; const x = f.x - ((f.row % 2) * 6 - 3) * k, y = f.y - 40; c.fillStyle = on ? '#cfc9b4' : INK; c.fillRect(x - 15, y - 13.5 * k, 30.4, 27.4 * k); c.fillStyle = on ? '#fffdf2' : T.deep; c.fillRect(x - 14.5, y - 13 * k, 29.2, 26 * k); }
    }
    if (low) return; // Tribündeki meşaleler: takımın coşkusu dolunca yanar
    for (const side of [0, 1]) { const s = m.sides[side], n = s.fire >= 1 || this.party[side] > 0 ? 5 : s.fire > 0.55 ? 1 : 0; for (let i = 0; i < n; i++) { const x = (side ? 1 : -1) * (FX + 180 + ((i * 53) % 110)), y = -330 + i * 165; if (x < box.x0 - 90 || x > box.x1 + 90) continue; this.torch(c, x, y - 44, sin(now * 3 + i) * 0.3, TEAMS[side]); if (random() < dt * 7) this.bits.push({ x, y, z: 80, vx: any(-14, 14), vy: -8, vz: any(40, 90), c: mix(TEAMS[side].color, '#d9dde8', 0.45), r: any(9, 16), t: 1.5, a: 0, w: 0, soft: true }); } }
  }
  flags(c, m) { // kale arkalarında sallanan bayraklar
    for (const side of [0, 1]) for (const [i, y, k] of [[0, -240, 1], [1, 40, 1.25], [2, 330, 0.95]]) { const x = (side ? 1 : -1) * (FX + 205 + i * 26); if (x < this.box.x0 - 150 || x > this.box.x1 + 150) continue; const T = TEAMS[side], h = this.heat[side], a = sin(this.now * (1.6 + h * 2.2) + i * 2) * (0.35 + h * 0.4), W = 118 * k, H = 70 * k; c.save(); c.translate(x, y); c.rotate(a); c.strokeStyle = INK; c.lineWidth = 7; c.beginPath(); c.moveTo(0, 0); c.lineTo(0, -150 * k); c.stroke(); c.strokeStyle = '#d9c9a4'; c.lineWidth = 3.6; c.stroke(); const s = side ? -1 : 1, top = -148 * k; c.beginPath(); for (let j = 0; j <= 8; j++) c.lineTo((s * W * j) / 8, top + sin(this.now * 6 + j * 0.8 + i) * 5 * (j / 8)); for (let j = 8; j >= 0; j--) c.lineTo((s * W * j) / 8, top + H + sin(this.now * 6 + j * 0.8 + i) * 5 * (j / 8)); c.closePath(); c.fillStyle = i === 1 ? T.pale : T.color; c.fill(); c.lineWidth = 3; c.strokeStyle = INK; c.stroke(); if (i === 1) { star(c, (s * W) / 2, top + H / 2, 21, T.color); } else { c.save(); c.clip(); c.fillStyle = T.pale; c.fillRect(-W, top + H * 0.36, W * 2, H * 0.28); c.restore(); } c.restore(); }
  }
  beams(c) { c.globalCompositeOperation = 'lighter'; for (const { x, y } of HEADS) { if (y + 560 < this.box.y0) continue; const g = c.createRadialGradient(x, y, 10, x, y, 560); g.addColorStop(0, 'rgba(255,250,226,.55)'); g.addColorStop(0.16, 'rgba(255,248,214,.2)'); g.addColorStop(1, 'rgba(255,248,214,0)'); c.fillStyle = g; c.fillRect(x - 560, y - 560, 1120, 1120); } c.globalCompositeOperation = 'source-over'; }

  labels(c, m, me, dt) {
    const put = []; for (const p of [...m.players].sort((p, q) => (m.owned(q) ? 1 : 0) - (m.owned(p) ? 1 : 0) || p.bot - q.bot || q.Y - p.Y)) { if (p === me) continue; const y = p.Y - p.r * 1.5 - 24; if (put.some(([u, v]) => abs(u - p.X) < 104 && abs(v - y) < 21)) continue; put.push([p.X, y]); text(c, p.name, p.X, p.out > 0 ? p.Y + 40 : y - (p.bot ? 8 : 0), 17, '#fff', { line: 4.5 }); if (p.out > 0) text(c, `${Math.ceil(p.out)}`, p.X, p.Y - 48, 26, '#ffd9d4', { line: 5 }); }
    if (me) { const y = me.Y - me.r * 1.5 - 18 + sin(this.now * 5) * 3; c.fillStyle = '#fff'; c.strokeStyle = INK; c.lineWidth = 3; c.beginPath(); c.moveTo(me.X - 11, y - 14); c.lineTo(me.X + 11, y - 14); c.lineTo(me.X, y); c.closePath(); c.stroke(); c.fill(); if (me.out > 0) text(c, `${Math.ceil(me.out)}`, me.X, me.Y - 66, 30, '#ffd9d4', { line: 5 }); }
    this.tags = this.tags.filter((q) => (q.t -= dt) > 0); for (const q of this.tags) { const k = 1 - q.t / q.sec, y = q.y - smooth(k * 2) * 16, pop = 1 + 0.35 * max(0, 1 - k * 9); c.globalAlpha = min(1, q.t * 4); c.save(); c.translate(q.x, y); c.scale(pop, pop); if (q.back) { c.font = `800 ${q.size}px "Barlow Condensed"`; const w = c.measureText(q.label).width + 20; c.fillStyle = q.back; c.strokeStyle = INK; c.lineWidth = 3; c.beginPath(); c.roundRect(-w / 2, -q.size * 0.72, w, q.size * 1.44, 5); c.stroke(); c.fill(); text(c, q.label, 0, 1, q.size, q.color); } else text(c, q.label, 0, 0, q.size, q.color, { line: q.size * 0.24 }); c.restore(); } c.globalAlpha = 1;
  }

  // --- VAR: hakemin kaçırdığı an dev ekranda ağır çekimde oynar ---

  replay(c, m) {
    const { tape, left } = m, { e, frames } = tape, spent = 3.4 - left, k = min(1, spent / 0.3), run = min(1, max(0, (spent - 0.35) / 2.1)), i = min(frames.length - 1, floor(frames.length * run)), f = frames[i]; c.setTransform(this.q, 0, 0, this.q, 0, 0); const { w, h } = this; c.fillStyle = `rgba(6,10,20,${0.72 * k})`; c.fillRect(0, 0, w, h); if (!f) return;
    const W = min(w * 0.66, h * 1.12), H = W * 0.56, x = (w - W) / 2, y = (h - H) / 2 + 6 + (1 - smooth(k)) * -h * 0.7, z = (W / 760) * (1 + run * 0.3); c.fillStyle = '#0b1120'; c.strokeStyle = '#4a5677'; c.lineWidth = 3; c.beginPath(); c.roundRect(x - 16, y - 58, W + 32, H + 74, 10); c.fill(); c.stroke(); for (const s of [0.2, 0.8]) { c.fillStyle = '#39435f'; c.fillRect(x + W * s - 5, 0, 10, max(0, y - 58)); }
    c.save(); c.beginPath(); c.rect(x, y, W, H); c.clip(); c.translate(x + W / 2, y + H / 2); c.scale(z, z); c.translate(-e.x, -e.y + 20); c.drawImage(this.base, -EDGE.x, EDGE.top, EDGE.x * 2, EDGE.bottom - EDGE.top); this.sight(c, { smokes: m.smokes }, { x: f.r[0], y: f.r[1], a: f.r[2], down: f.r[3] });
    const all = [...m.players, ...m.keepers]; f.p.map((q, n) => ({ q, p: all[n], was: frames[max(0, i - 2)].p[n] })).filter(({ q }) => q[3] !== 3).sort((a, b) => a.q[1] - b.q[1]).forEach(({ q, p, was }) => { const dx = q[0] - was[0], dy = q[1] - was[1], v = hypot(dx, dy) * 15; shadows(c, q[0], q[1] + 6, q[4]); const o = { x: q[0], y: q[1], r: q[4], a: q[2], side: p.side, t: this.now, step: i * 0.5, dir: atan2(dy, dx), speed: v }; if (p.keeper) keeper(c, { ...o, dive: 0, vy: 0 }); else player(c, { ...o, hex: COLORS[p.color].hex, id: p.id, down: q[3] === 1, slide: q[3] === 2, vx: dx, fx: {}, charge: 0, bot: p.bot }); });
    shadows(c, f.r[0], f.r[1] + 6, 23); referee(c, { x: f.r[0], y: f.r[1], r: 23, a: f.r[2], down: f.r[3], t: this.now, step: i * 0.4, dir: 0, speed: 100 }); for (const [bx, by, bz] of f.b) football(c, bx, by, bz, freshBall());
    const who = f.p[all.findIndex((p) => p.id === e.id)]; if (who && run > 0.55) { c.strokeStyle = '#ff4238'; c.lineWidth = 4; const R = who[4] + 26; c.strokeRect(who[0] - R, who[1] - R - 8, R * 2, R * 2); } c.restore();
    text(c, 'VAR İNCELEMESİ', x + 4, y - 30, 30, '#fff', { align: 'left' }); if (floor(this.now * 2) % 2) { c.fillStyle = '#ff4238'; c.beginPath(); c.arc(x + W - 12, y - 30, 8, 0, TAU); c.fill(); } const label = e.kind === 'foul' ? 'Topsuz ya da arkadan müdahale' : this.said?.(e.rule) ?? ''; c.fillStyle = 'rgba(8,12,24,.8)'; c.fillRect(x, y + H - 40, W, 40); text(c, `${m.byId.get(e.id).name}: ${label}`, x + W / 2, y + H - 19, 22, '#fff', { wide: W - 30 });
    if (spent > 2.45) { const s = 1 + 0.6 * max(0, 1 - (spent - 2.45) / 0.14); c.save(); c.translate(x + W / 2, y + H * 0.36); c.rotate(-0.08); c.scale(s, s); c.font = '800 54px "Barlow Condensed"'; const t = e.kind === 'foul' ? 'FAUL' : 'YASA İŞLER', L = c.measureText(t).width + 44; c.fillStyle = '#fff8e2'; c.strokeStyle = '#b3261e'; c.lineWidth = 6; c.fillRect(-L / 2, -40, L, 80); c.strokeRect(-L / 2, -40, L, 80); text(c, t, 0, 3, 54, '#b3261e'); c.restore(); }
  }
}
