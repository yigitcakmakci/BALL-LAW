// Divan masasının çizimi: halı, ceviz masa, parşömen harita, çevresinde sarıklı paşalar. Zemin ve mürekkep katmanı bir kez boyanır.
import { castle, palace, place } from './icons.js';
import { RINGS, realm, seatAngle, shapes } from './map.js';
import { marching } from './council.js';
import { decreeAt, fightAt, fought, sceneAt } from './script.js';
import { turban } from '../sefer/figures.js';
const { PI, cos, sin, min, max, hypot, abs, round, atan2, floor } = Math, TAU = PI * 2;

export const INK = '#2a1a16', PAPER = '#ecdab0', CREAM = '#f6ecd2', GOLD = '#e2b04a', WAX = '#b3261e', FONT = '"Barlow Condensed", "Arial Narrow", sans-serif';
const FREE = '#d8c79b', ease = (t) => t * t * (3 - 2 * t), clamp = (v, a = 0, b = 1) => max(a, min(b, v));
const mix = (a, b, k) => { const h = (s) => [1, 3, 5].map((i) => parseInt(s.slice(i, i + 2), 16)), x = h(a), y = h(b); return `#${x.map((v, i) => round(v + (y[i] - v) * k).toString(16).padStart(2, '0')).join('')}`; };
const SEASON = ['bahar', 'yaz', 'guz', 'kis', 'bahar'];

export class Table {
  constructor(canvas) { Object.assign(this, { canvas, ctx: canvas.getContext('2d'), key: '', looks: [], seats: [], mid: [], pops: [], puffs: [], flights: [], fired: 0, was: null }); }

  spoil() { this.key = ''; } // saklanan katmanlar silindi, yeniden boyanır
  // --- ölçü ------------------------------------------------------------------------------

  // pad: kenarlardaki göstergelerin yeri (CSS pikseli)
  layout(w, h, dpr, pad, state) {
    const key = [w, h, dpr, pad.l, pad.r, pad.t, pad.b, state.n, state.kind, state.me, state.season, this.paint].join('/');
    if (this.key === key) return;
    Object.assign(this, { key, w, h, dpr, n: state.n, map: realm(state.n, state.kind) });
    this.canvas.width = w * dpr; this.canvas.height = h * dpr;
    const W = w - pad.l - pad.r, H = h - pad.t - pad.b, r = this.r = clamp(min(W, H * 1.4) * 0.036, 13, 34);
    this.cx = pad.l + W / 2; this.ry = (H - r * 4.6) / 2; this.rx = min(this.ry * 1.5, W / 2 - r * 1.9); this.rx = max(60, this.rx); this.ry = max(40, min(this.ry, this.rx * 1.25));
    this.cy = pad.t + r * 2.6 + (H - r * 4.6) / 2;
    this.turn = state.me > 0 ? (-state.me * TAU) / state.n : 0;
    const { polys, mids } = shapes(this.map), at = ([d, a]) => this.at(d, a);
    this.path = polys.map((list) => { const p = new Path2D(); list.map(at).forEach(([x, y], i) => p[i ? 'lineTo' : 'moveTo'](x, y)); p.closePath(); return p; });
    this.mid = mids.map(at);
    this.k = clamp(min(this.rx, this.ry * 1.35) / 280, 0.55, 1.9) * (state.n > 6 ? 0.88 : state.n < 6 ? 1.1 : 1); // yazı ve taşların ölçeği
    this.seats = Array.from({ length: state.n }, (_, i) => { const a = seatAngle(i, state.n) + this.turn, low = sin(a) > 0.9 && state.me >= 0; return { x: this.cx + cos(a) * (this.rx + r * 1.15), y: this.cy + sin(a) * (this.ry + r * (low ? 1.55 : 1.15)), a }; });
    this.floor = this.sheet((c) => this.paintFloor(c, state)); this.ink = this.sheet((c) => this.paintInk(c));
    this.tint = null; this.looks = this.seats.map((s, i) => ({ x: -cos(s.a), y: -sin(s.a), blink: 1 + i * 0.7 }));
  }
  at(d, a) { return [this.cx + cos(a + this.turn) * d * this.rx * 0.93, this.cy + sin(a + this.turn) * d * this.ry * 0.93]; }
  sheet(draw) { const s = document.createElement('canvas'); s.width = this.canvas.width; s.height = this.canvas.height; const c = s.getContext('2d'); c.scale(this.dpr, this.dpr); draw(c); return s; }
  oval(c, k, more = 0) { c.beginPath(); c.ellipse(this.cx, this.cy, this.rx * k + more, this.ry * k + more, 0, 0, TAU); }

  // Döşeme, halı, masa, parşömen
  paintFloor(c, { season }) {
    const { cx, cy, rx, ry, w, h, r } = this;
    c.fillStyle = '#171013'; c.fillRect(0, 0, w, h);
    c.strokeStyle = '#231719'; c.lineWidth = 2; for (let y = 0; y < h; y += 46) { c.beginPath(); c.moveTo(0, y); c.lineTo(w, y); c.stroke(); for (let x = ((y / 46) % 2) * 130 + 60; x < w; x += 260) { c.beginPath(); c.moveTo(x, y); c.lineTo(x, y + 46); c.stroke(); } }
    // halı
    const L = max(-40, cx - rx - r * 5.4), R = min(w + 40, cx + rx + r * 5.4), T = -30, B = h + 30, band = (d, f) => { c.fillStyle = f; c.fillRect(L + d, T, R - L - d * 2, B - T); };
    band(0, '#120b0e'); band(4, '#7c2422'); band(12, '#1e2b4a'); band(12 + r * 1.3, '#c9a25a'); band(15 + r * 1.3, '#5e1b1d');
    const m = r * 0.65 + 13; for (let y = 8; y < h + 20; y += r * 1.5) for (const x of [L + m, R - m]) { c.fillStyle = '#c9a25a'; this.gem(c, x, y, r * 0.5); c.fillStyle = '#7c2422'; this.gem(c, x, y, r * 0.24); }
    c.save(); c.beginPath(); c.rect(L + 16 + r * 1.3, T, R - L - 32 - r * 2.6, B - T); c.clip(); c.strokeStyle = 'rgba(201,162,90,.17)'; c.lineWidth = 2;
    const u = r * 2.6; for (let y = -u; y < h + u; y += u) for (let x = cx - ceilTo(rx + 300, u); x < cx + rx + 300; x += u) { const o = round(y / u) % 2 ? u / 2 : 0; c.beginPath(); c.moveTo(x + o, y - u * 0.4); c.lineTo(x + o + u * 0.4, y); c.lineTo(x + o, y + u * 0.4); c.lineTo(x + o - u * 0.4, y); c.closePath(); c.stroke(); c.beginPath(); c.moveTo(x + o - u * 0.16, y); c.lineTo(x + o + u * 0.16, y); c.moveTo(x + o, y - u * 0.16); c.lineTo(x + o, y + u * 0.16); c.stroke(); }
    c.restore();
    // ışık: masanın üstündeki kandil
    const g = c.createRadialGradient(cx, cy, ry * 0.5, cx, cy, max(rx, ry) * 1.9); g.addColorStop(0, 'rgba(255,190,96,.2)'); g.addColorStop(0.5, 'rgba(20,8,8,.1)'); g.addColorStop(1, 'rgba(12,6,10,.82)'); c.fillStyle = g; c.fillRect(0, 0, w, h);
    // masa
    c.fillStyle = 'rgba(8,3,5,.55)'; c.beginPath(); c.ellipse(cx, cy + r * 0.5, rx + r * 0.75, ry + r * 0.8, 0, 0, TAU); c.fill();
    this.oval(c, 1, r * 0.42); c.fillStyle = '#26130d'; c.fill(); this.oval(c, 1, r * 0.34); c.fillStyle = '#8a532d'; c.fill(); this.oval(c, 1, r * 0.1); c.fillStyle = '#6a3b20'; c.fill();
    c.strokeStyle = 'rgba(255,214,150,.22)'; c.lineWidth = 2; this.oval(c, 1, r * 0.27); c.stroke();
    for (let i = 0; i < 60; i++) { const a = (i / 60) * TAU; c.strokeStyle = 'rgba(38,19,13,.4)'; c.beginPath(); c.moveTo(cx + cos(a) * (rx + r * 0.12), cy + sin(a) * (ry + r * 0.12)); c.lineTo(cx + cos(a) * (rx + r * 0.32), cy + sin(a) * (ry + r * 0.32)); c.stroke(); }
    this.oval(c, 0.975); c.fillStyle = 'rgba(20,8,5,.55)'; c.fill(); this.oval(c, 0.965); c.fillStyle = PAPER; c.fill();
    c.save(); this.oval(c, 0.965); c.clip(); const age = c.createRadialGradient(cx, cy, ry * 0.4, cx, cy, max(rx, ry)); age.addColorStop(0, 'rgba(255,246,214,.35)'); age.addColorStop(1, 'rgba(150,96,40,.28)'); c.fillStyle = age; c.fillRect(0, 0, w, h); c.restore();
    this.paintSeason(c, SEASON[(season - 1) % 5] ?? 'bahar');
    // minderler
    for (const s of this.seats) { c.save(); c.translate(s.x, s.y + r * 0.42); c.rotate(s.a - PI / 2); c.lineWidth = 3; c.strokeStyle = '#0f1526'; c.fillStyle = '#27365c'; c.beginPath(); c.roundRect(-r * 1.4, -r * 0.7, r * 2.8, r * 1.5, r * 0.5); c.fill(); c.stroke(); c.strokeStyle = 'rgba(226,176,74,.75)'; c.lineWidth = 1.6; c.beginPath(); c.roundRect(-r * 1.2, -r * 0.5, r * 2.4, r * 1.1, r * 0.36); c.stroke(); c.restore(); }
  }
  gem(c, x, y, r) { c.beginPath(); c.moveTo(x, y - r); c.lineTo(x + r * 0.75, y); c.lineTo(x, y + r); c.lineTo(x - r * 0.75, y); c.closePath(); c.fill(); }
  // Masanın kenarına mevsimden kalanlar: lale yaprağı, karpuz, kuru yaprak, kar
  paintSeason(c, name) {
    const { cx, cy, rx, ry, r, n } = this, tone = { bahar: ['#d8495b', '#f08a9b'], yaz: ['#e0483e', '#3d8a4a'], guz: ['#c4702a', '#d9a33a'], kis: ['#eef4f8', '#cfdde8'] }[name];
    for (let i = 0; i < n * 5; i++) {
      const v = (k) => { const s = sin(i * 91.7 + k * 37.3 + n) * 9999; return s - floor(s); }, a = seatAngle(floor(i / 5), n) + this.turn + (0.32 + v(1) * 0.36) * (TAU / n), d = 1.1 + v(2) * 0.2, x = cx + cos(a) * rx * d, y = cy + sin(a) * ry * d, s = r * (0.16 + v(3) * 0.14);
      c.save(); c.translate(x, y); c.rotate(v(4) * TAU); c.fillStyle = tone[i % 2]; c.globalAlpha = 0.85; c.beginPath();
      if (name === 'kis') c.arc(0, 0, s * 0.7, 0, TAU); else if (name === 'yaz') { c.arc(0, 0, s * 1.2, 0, PI); c.closePath(); } else c.ellipse(0, 0, s * 1.4, s * 0.62, 0, 0, TAU);
      c.fill(); c.restore();
    }
  }
  // Sınırlar, yer işaretleri ve adlar
  paintInk(c) {
    const { map, k } = this; c.lineJoin = 'round'; c.strokeStyle = 'rgba(42,26,22,.85)'; c.lineWidth = 2.1 * max(0.8, k);
    for (const p of this.path) c.stroke(p);
    if (map.kind === 'gol') this.lake(c); if (map.kind === 'dag') this.peaks(c);
    c.textAlign = 'center'; c.textBaseline = 'middle';
    map.lands.forEach((l, i) => {
      if (l.kind === 'home') return; const [x, y] = this.mid[i], big = l.kind === 'crown';
      if (big) palace(c, x, y - 21 * k, k * 0.84, INK); else place(c, l.name, x, y - 24 * k, k * 0.76, 'rgba(42,26,22,.78)');
      c.font = `700 ${big ? 14.5 * k : 13.5 * k}px ${FONT}`; c.fillStyle = INK; c.fillText(l.name, x, big ? y + 2 * k : y - 8 * k);
    });
  }
  lake(c) { // Payitaht'ın çevresindeki su: iç toprakların kıyısı
    const [x, y] = this.mid[this.map.crown], q = RINGS.crown * 0.93; c.save(); c.strokeStyle = '#5f9fb0'; c.lineWidth = 9 * this.k; c.globalAlpha = 0.85; c.beginPath(); c.ellipse(x, y, this.rx * q, this.ry * q, 0, 0, TAU); c.stroke(); c.globalAlpha = 1; c.strokeStyle = '#dff0ee'; c.lineWidth = 1.6; c.setLineDash([7, 8]); c.beginPath(); c.ellipse(x, y, this.rx * q, this.ry * q, 0, 0, TAU); c.stroke(); c.restore();
  }
  peaks(c) { // iç toprakların arasında geçit vermeyen dağlar
    const { n, k } = this; for (let i = 0; i < n; i++) for (const d of [0.31, 0.38, 0.45, 0.52]) { const [x, y] = this.at(d, seatAngle(i, n) + PI / n), s = (d === 0.38 || d === 0.52 ? 9 : 11) * k; c.fillStyle = '#8f7a5c'; c.strokeStyle = INK; c.lineWidth = 1.6; c.beginPath(); c.moveTo(x - s, y + s * 0.6); c.lineTo(x, y - s); c.lineTo(x + s, y + s * 0.6); c.closePath(); c.fill(); c.stroke(); c.fillStyle = '#f7f1e0'; c.beginPath(); c.moveTo(x, y - s); c.lineTo(x + s * 0.36, y - s * 0.42); c.lineTo(x, y - s * 0.2); c.lineTo(x - s * 0.36, y - s * 0.42); c.closePath(); c.fill(); }
  }
  // Toprakların rengi: sahipler değişince yeniden boyanır
  paintTint(lands, hues) {
    const key = lands.map((l) => l[0]).join() + hues.join(); if (this.tint && this.tintKey === key) return; this.tintKey = key;
    this.tint = this.sheet((c) => lands.forEach(([owner], i) => this.fillLand(c, i, owner === null ? null : hues[owner])));
  }
  fillLand(c, i, hue) {
    const p = this.path[i]; c.fillStyle = hue ? mix(hue, PAPER, 0.4) : FREE; c.fill(p); if (!hue) return;
    c.save(); c.clip(p); c.strokeStyle = mix(hue, '#1b0f12', 0.12); c.lineWidth = 9 * this.k; c.globalAlpha = 0.75; c.stroke(p); c.restore();
  }

  // --- her kare ---------------------------------------------------------------------------

  // o: { state, crew: [{ name, hex }], now, dt, hover, pick, draft, aim, ask, pointer }
  draw(o) {
    const { ctx: c, dpr } = this, { state, now, dt } = o, { script } = state, hues = o.crew.map((q) => q.hex), t = script ? clamp(state.total - state.left, 0, state.total) : 0;
    const shown = script ? sceneAt(script, t) : { lands: state.lands, gold: state.pashas.map((p) => p.gold) };
    c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(this.floor, 0, 0);
    this.paintTint(shown.lands, hues); c.drawImage(this.tint, 0, 0); c.setTransform(dpr, 0, 0, dpr, 0, 0); c.lineJoin = c.lineCap = 'round';
    if (script) this.spread(script, t, hues);
    if (!script && state.phase === 'emir') this.hints(o, hues);
    c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(this.ink, 0, 0); c.setTransform(dpr, 0, 0, dpr, 0, 0);
    shown.lands.forEach(([owner, men], i) => { if (this.map.lands[i].kind === 'home') castle(c, this.mid[i][0], this.mid[i][1] - 13 * this.k, this.k * 0.92, hues[i], INK, !this.bare(state, i)); });
    if (script) this.paths(script, t, hues);
    else { for (const s of state.seen) this.drafts(s.orders, state, hues[s.p], 0.55); this.drafts(o.draft, state, hues[state.me], 1, o); if (o.aim) this.lead(o, hues); }
    shown.lands.forEach(([owner, men], i) => this.troop(i, men, owner === null ? null : hues[owner], o.hover === i || o.pick === i));
    if (script) this.march(script, t, hues, now);
    this.council(o, shown, t);
    if (script) this.verdicts(script, t, o); this.fly(dt, hues); this.burst(dt);
  }
  bare(state, i) { return state.pashas[i].state.includes('gate'); }

  // Yazarken: seçilen toprağın gidebileceği yerler
  hints({ state, hover, pick, ask, now }, hues) {
    const { ctx: c } = this, glow = (i, a, color = CREAM, w = 4) => { c.save(); c.clip(this.path[i]); c.globalAlpha = a; c.strokeStyle = color; c.lineWidth = w * 2 * this.k; c.stroke(this.path[i]); c.restore(); }, beat = 0.55 + 0.35 * sin(now / 210);
    if (ask) { if (hover !== null) glow(hover, 1); return; }
    if (pick !== null) { glow(pick, 1); for (const j of this.map.lands[pick].near) glow(j, j === hover ? 1 : beat); } else if (hover !== null) glow(hover, 0.85);
  }
  // Ordu taşı: sahibinin renginde piyonlar ve sayı
  troop(i, men, hue, up) {
    const { ctx: c, k } = this, [mx, my] = this.mid[i], kind = this.map.lands[i].kind, y = my + (kind === 'crown' ? 24 : kind === 'home' ? 17 : 14) * k - (up ? 2 : 0), body = hue ? mix(hue, '#140b0e', 0.1) : '#84755a', many = men > 6 ? 3 : men > 2 ? 2 : men > 0 ? 1 : 0, wide = 8 * k * (many - 1), x = mx - (wide + 17 * k) / 2;
    for (let q = 0; q < many; q++) this.pawn(c, x + q * 8 * k, y + (q % 2) * 2 * k, k * 0.92, body);
    c.font = `800 ${21 * k}px ${FONT}`; c.textAlign = 'left'; c.textBaseline = 'middle'; const tx = many ? x + wide + 9 * k : mx - 5 * k;
    c.lineWidth = 4.5 * k; c.strokeStyle = CREAM; c.strokeText(men, tx, y + 1); c.fillStyle = INK; c.fillText(men, tx, y + 1);
  }
  pawn(c, x, y, k, color) {
    c.save(); c.translate(x, y); c.scale(k, k); c.lineWidth = 1.7; c.strokeStyle = INK; c.fillStyle = color; c.beginPath(); c.moveTo(-7.5, 10); c.quadraticCurveTo(-7, 1.5, -2.6, 0); c.lineTo(2.6, 0); c.quadraticCurveTo(7, 1.5, 7.5, 10); c.closePath(); c.fill(); c.stroke();
    c.fillStyle = '#e3b98c'; c.beginPath(); c.arc(0, -3.2, 4, 0, TAU); c.fill(); c.stroke(); c.fillStyle = '#fff'; c.beginPath(); c.moveTo(-4.8, -5); c.quadraticCurveTo(-4, -13.5, 1, -13.5); c.quadraticCurveTo(6.5, -13, 7.5, -7.5); c.quadraticCurveTo(5.5, -9, 4.6, -5); c.closePath(); c.fill(); c.stroke(); c.restore();
  }

  // --- oklar --------------------------------------------------------------------------------

  curve(from, to) { // iki toprağın ortası arasında hafif kavis; karşılıklı oklar üst üste binmez
    const [x0, y0] = this.mid[from], [x1, y1] = this.mid[to], dx = x1 - x0, dy = y1 - y0, d = hypot(dx, dy) || 1, bend = d * 0.12, cut = 11 * this.k / d;
    const q = [(x0 + x1) / 2 - (dy / d) * bend, (y0 + y1) / 2 + (dx / d) * bend], at = (t) => { const u = 1 - t; return [u * u * x0 + 2 * u * t * q[0] + t * t * x1, u * u * y0 + 2 * u * t * q[1] + t * t * y1]; };
    return { at: (t) => at(cut + (1 - cut * 3.1) * t), side: [-(dy / d), dx / d] };
  }
  arrow(from, to, men, hue, { grow = 1, help = false, alpha = 1, chip = true, hot = false } = {}) {
    if (grow <= 0) return; const { ctx: c, k } = this, { at, side } = this.curve(from, to), w = (5 + min(9, men) * 0.45) * k, n = 16, pts = Array.from({ length: n + 1 }, (_, i) => at((i / n) * grow)), [hx, hy] = pts[n], [bx, by] = pts[n - 2], a = atan2(hy - by, hx - bx), nose = w * 2.1;
    const body = (extra) => { c.beginPath(); pts.slice(0, n).forEach(([x, y], i) => c[i ? 'lineTo' : 'moveTo'](x, y)); c.lineWidth = w + extra; c.stroke(); }, head = (g) => { c.beginPath(); c.moveTo(hx + cos(a) * (nose * 0.55 + g), hy + sin(a) * (nose * 0.55 + g)); c.lineTo(hx + cos(a + 2.45) * (nose * 0.8 + g), hy + sin(a + 2.45) * (nose * 0.8 + g)); c.lineTo(hx + cos(a - 2.45) * (nose * 0.8 + g), hy + sin(a - 2.45) * (nose * 0.8 + g)); c.closePath(); c.fill(); };
    c.save(); c.globalAlpha = alpha; c.lineCap = 'round'; c.strokeStyle = c.fillStyle = help ? hue : INK; body(4 * k); head(3.4 * k);
    c.strokeStyle = c.fillStyle = help ? CREAM : hue; if (help) c.setLineDash([w * 1.2, w * 1.5]); body(0); c.setLineDash([]); head(0);
    if (chip && grow > 0.6) { const [x, y] = at(0.4 * grow); this.chip(x + side[0] * 15 * k, y + side[1] * 15 * k, men, hue, hot); } c.restore();
  }
  chip(x, y, men, hue, hot) { const { ctx: c, k } = this, r = 10.5 * k; c.fillStyle = hot ? '#fff' : CREAM; c.strokeStyle = INK; c.lineWidth = 2.2 * k; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); c.stroke(); c.strokeStyle = hue; c.lineWidth = 2.4 * k; c.beginPath(); c.arc(x, y, r - 2.6 * k, 0, TAU); c.stroke(); c.fillStyle = INK; c.font = `800 ${15 * k}px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(men, x, y + 0.8); }
  drafts(orders, state, hue, alpha, o = null) { const men = marching((i) => state.lands[i][1], orders); orders.forEach((q, i) => { if (men[i] > 0) this.arrow(q.from, q.to, men[i], hue, { help: q.help, alpha, hot: o?.hot === i }); }); }
  lead({ aim, pick, hover, state }, hues) { // sürüklerken imlece uzayan çizgi
    const { ctx: c, k } = this, near = hover !== null && this.map.lands[pick].near.includes(hover); if (near) return this.arrow(pick, hover, Math.ceil(state.lands[pick][1] / 2), hues[state.me], { alpha: 0.8, chip: false });
    const [x, y] = this.mid[pick]; c.save(); c.globalAlpha = 0.7; c.strokeStyle = INK; c.lineWidth = 5 * k; c.setLineDash([9 * k, 8 * k]); c.beginPath(); c.moveTo(x, y); c.lineTo(...aim); c.stroke(); c.restore();
  }
  // Okun üstündeki sayıya basıldı mı
  chipAt(orders, [x, y]) { for (let i = orders.length - 1; i >= 0; i--) { const { at, side } = this.curve(orders[i].from, orders[i].to), [px, py] = at(0.4), [qx, qy] = at(0.75); if (min(hypot(px + side[0] * 15 * this.k - x, py + side[1] * 15 * this.k - y), hypot(px - x, py - y), hypot(qx - x, qy - y)) < 13 * this.k) return i; } return -1; }
  landAt([x, y]) { const c = this.ctx; c.save(); c.setTransform(1, 0, 0, 1, 0, 0); const i = this.path.findIndex((p) => c.isPointInPath(p, x, y)); c.restore(); return i < 0 ? null : i; }
  pashaAt([x, y]) { const i = this.seats.findIndex((s) => hypot(s.x - x, s.y - this.r * 0.2 - y) < this.r * 1.6); return i < 0 ? null : i; }

  // --- açılış --------------------------------------------------------------------------------

  paths(s, t, hues) { // bütün emirler aynı anda görünür, yürüyüş bitince silinir
    const b = s.beats, end = b.cenk[0] + 0.5, fade = clamp((end - t) / 0.5); if (fade <= 0) return;
    s.orders.forEach((o, i) => this.arrow(o.from, o.to, o.men, hues[o.p], { help: o.help, grow: ease(clamp((t - 0.35 - (i % 5) * 0.06) / 0.75)), alpha: fade * (t > b.yol[0] ? 0.55 : 1), chip: t < b.yol[0] }));
  }
  march(s, t, hues, now) {
    const b = s.beats, u = clamp((t - b.yol[0]) / b.yol[1]); if (t < b.yol[0] || t > b.cenk[0] + 0.35) return;
    const met = new Map(); for (const x of s.clashes) { met.set(x.a, x); met.set(x.b, x); }
    s.orders.forEach((o, i) => {
      const x = met.get(i), hit = x && u > 0.5, men = hit ? o.men - x.lost : o.men, stop = x && u > 0.42 && u < 0.58, { at } = this.curve(o.from, o.to), g = x ? (u < 0.42 ? ease(u / 0.42) * 0.47 : u < 0.58 ? 0.47 : 0.47 + ease((u - 0.58) / 0.42) * 0.53) : ease(u), [px, py] = at(g);
      if (men <= 0) return; const { ctx: c, k } = this, hop = stop ? 0 : abs(sin(now / 85 + i)) * 3 * k;
      for (let q = min(3, Math.ceil(men / 3)) - 1; q >= 0; q--) this.pawn(c, px + (q - 1) * 8 * k, py - hop - (q % 2) * 4 * k, k * 1.05, hues[o.p]);
      c.font = `800 ${19 * k}px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineWidth = 4 * k; c.strokeStyle = CREAM; c.strokeText(men, px, py - 24 * k); c.fillStyle = INK; c.fillText(men, px, py - 24 * k);
    });
  }
  spread(s, t, hues) { // alınan toprağa yeni sahibinin rengi yayılır
    const { ctx: c } = this; fought(s).forEach((x, i) => { const u = (t - fightAt(s.beats, i)) / 0.5; if (x.kind !== 'aldi' || u < 0 || u >= 1) return; const [px, py] = this.mid[x.land]; c.save(); c.clip(this.path[x.land]); this.fillLand(c, x.land, x.owner === null ? null : hues[x.owner]); c.beginPath(); c.arc(px, py, ease(u) * 130 * this.k, 0, TAU); c.clip(); this.fillLand(c, x.land, hues[x.by]); c.restore(); });
  }
  // Bozulan söz: iki paşa arasındaki ip kopar, dönenin üstüne damga iner
  verdicts(s, t, { state, crew }) {
    const { ctx: c, k, r } = this, [t0, len] = s.beats.soz, u = t - t0; if (!len || u < 0 || t > s.beats.yol[0] + 1.2) return;
    const kept = s.oaths.filter((o) => o.kept), broken = s.oaths.filter((o) => !o.kept), line = (o, draw) => { const a = this.seats[o.by], b = this.seats[o.to], q = [(a.x + b.x) / 2 * 0.5 + this.cx * 0.5, (a.y + b.y) / 2 * 0.5 + this.cy * 0.5]; draw(a, b, q); };
    for (const o of kept) line(o, (a, b, q) => { const f = clamp(u / 0.4) * clamp((len - u + 0.3) / 0.3); if (f <= 0) return; c.save(); c.globalAlpha = f; for (const [w, col] of [[7 * k, INK], [3.6 * k, GOLD]]) { c.lineWidth = w; c.strokeStyle = col; c.beginPath(); c.moveTo(a.x, a.y); c.quadraticCurveTo(...q, b.x, b.y); c.stroke(); } c.restore(); });
    broken.forEach((o, i) => line(o, (a, b, q) => {
      const v = u - i * 0.6; if (v < 0) return; const gap = clamp((v - 0.45) / 0.25), fade = clamp((len + 0.9 - u) / 0.4); if (fade <= 0) return;
      const pt = (g) => { const w = 1 - g; return [w * w * a.x + 2 * w * g * q[0] + g * g * b.x, w * w * a.y + 2 * w * g * q[1] + g * g * b.y]; };
      c.save(); c.globalAlpha = fade; for (const [w, col] of [[7 * k, INK], [3.6 * k, WAX]]) { c.lineWidth = w; c.strokeStyle = col; for (const [g0, g1] of [[0, 0.5 - gap * 0.34], [0.5 + gap * 0.34, 1]]) { c.beginPath(); for (let j = 0; j <= 10; j++) { const [x, y] = pt(g0 + ((g1 - g0) * j) / 10), curl = gap * sin(j * 1.9) * 7 * k; c[j ? 'lineTo' : 'moveTo'](x + curl, y + curl); } c.stroke(); } }
      const z = clamp((v - 0.45) / 0.16); if (z > 0) this.stamp(a.x, clamp(a.y + (a.y < this.cy ? r * 1.5 : -r * 2.1), 24, this.h - 40), 'SÖZÜNDEN DÖNDÜ', 2.1 - 1.1 * ease(z), z);
      c.restore();
    }));
  }
  stamp(x, y, text, scale, alpha) {
    const { ctx: c, k } = this; c.save(); c.globalAlpha *= alpha; c.font = `900 ${20 * max(0.85, k)}px ${FONT}`; const w = c.measureText(text).width + 18, half = (w / 2) * 1.05; c.translate(clamp(x, half + 6, this.w - half - 6), y); c.rotate(-0.09); c.scale(scale, scale);
    c.fillStyle = CREAM; c.strokeStyle = WAX; c.lineWidth = 3; c.beginPath(); c.roundRect(-w / 2, -15 * max(0.85, k), w, 30 * max(0.85, k), 3); c.fill(); c.stroke(); c.fillStyle = WAX; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(text, 0, 1.5); c.restore();
  }

  // --- paşalar ---------------------------------------------------------------------------------

  council({ state, crew, now, dt, pointer, hoverPasha, ask }, shown, t) {
    const { ctx: c, r } = this, s = state.script, liar = s && t > s.beats.soz[0] + 0.4 && t < s.beats.yol[0] + 0.4 ? s.oaths.find((o) => !o.kept)?.by : undefined;
    this.seats.forEach((q, i) => {
      const p = state.pashas[i], e = this.looks[i]; let tx, ty;
      if (liar !== undefined && liar !== i) [tx, ty] = [this.seats[liar].x, this.seats[liar].y]; // herkes sözünden dönene bakar
      else if (i === state.me && pointer) [tx, ty] = pointer;
      else { const f = this.flights.find((x) => x.to === i || x.by === i), g = floor(now / 2600 + i * 1.7), spot = this.mid[(g * 7 + i * 3) % this.mid.length]; [tx, ty] = f ? [f.x, f.y] : spot; }
      const d = hypot(tx - q.x, ty - q.y) || 1, m = min(1, dt * 9); e.x += ((tx - q.x) / d - e.x) * m; e.y += ((ty - q.y) / d - e.y) * m; if ((e.blink -= dt) < -0.12) e.blink = 1.6 + (i * 1.3 + now / 1000) % 3.2;
      const hot = hoverPasha === i && i !== state.me; if (hot || ask?.to === i) { c.strokeStyle = CREAM; c.lineWidth = 3.5; c.beginPath(); c.arc(q.x, q.y, r + 5, 0, TAU); c.stroke(); }
      this.face(q.x, q.y, r, crew[i].hex, e, liar === i);
      this.plate(q, i, crew[i].name, shown.gold[i], p, state);
    });
  }
  face(x, y, r, hex, e, shy = false) {
    const c = this.ctx; c.save(); c.translate(x, y); c.fillStyle = hex; c.strokeStyle = INK; c.lineWidth = r * 0.12; c.beginPath(); c.arc(0, 0, r, 0, TAU); c.fill(); c.stroke();
    const lx = shy ? 0 : e.x, ly = shy ? 1 : max(-0.35, e.y); for (const s of [-1, 1]) { const ex = s * r * 0.36 + lx * r * 0.2, ey = r * 0.1 + ly * r * 0.18; c.fillStyle = '#fff'; c.beginPath(); c.ellipse(ex, ey, r * 0.3, e.blink < 0 ? r * 0.05 : r * 0.3, 0, 0, TAU); c.fill(); if (e.blink >= 0) { c.fillStyle = INK; c.beginPath(); c.arc(ex + lx * r * 0.13, ey + ly * r * 0.13, r * 0.15, 0, TAU); c.fill(); } }
    c.translate(0, -r * 0.16); c.scale(0.86, 0.86); turban(c, r, hex); c.restore();
  }
  // Ad, altın ve zarf: masanın kenarında, paşanın önünde
  plate(q, i, name, gold, p, state) {
    const { ctx: c, r, k } = this, size = clamp(r * 0.56, 11, 17), y = q.y + r * 1.02, writing = state.phase === 'emir'; c.font = `700 ${size}px ${FONT}`; c.textBaseline = 'middle'; c.textAlign = 'left';
    const short = fit(c, name, r * 4.4), a = c.measureText(short).width; c.font = `800 ${size}px ${FONT}`; const g = String(gold), b = c.measureText(g).width, w = a + b + size * 1.95, x = clamp(q.x - w / 2, 4, this.w - w - 4);
    c.fillStyle = 'rgba(23,13,14,.88)'; c.beginPath(); c.roundRect(x - 6, y - 2, w + 12, size * 1.4, 3); c.fill(); if (i === state.me) { c.strokeStyle = GOLD; c.lineWidth = 1.6; c.stroke(); }
    c.fillStyle = GOLD; c.beginPath(); c.arc(x + a + size * 1.02, y + size * 0.7 - 2, size * 0.4, 0, TAU); c.fill(); c.fillText(g, x + a + size * 1.6, y + size * 0.7 - 1); c.font = `700 ${size}px ${FONT}`; c.fillStyle = CREAM; c.fillText(short, x, y + size * 0.7 - 1);
    if (writing) this.envelope(q.x + (q.x > this.cx ? -1 : 1) * r * 1.55, q.y - r * 0.1, r * 0.62, p.sealed, state.seen.some((s) => s.p === i));
    if (p.broke) for (let j = 0; j < min(4, p.broke); j++) this.crack(q.x + (q.x > this.cx ? 1 : -1) * (r * 1.3 + j * r * 0.5), q.y - r * 0.35, r * 0.2); // kırık mühür: her bozulan söz
  }
  crack(x, y, r) { const c = this.ctx; c.fillStyle = WAX; c.strokeStyle = INK; c.lineWidth = 1.6; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); c.stroke(); c.strokeStyle = CREAM; c.lineWidth = 1.8; c.beginPath(); c.moveTo(x - r * 0.3, y - r); c.lineTo(x + r * 0.25, y - r * 0.2); c.lineTo(x - r * 0.2, y + r * 0.2); c.lineTo(x + r * 0.25, y + r); c.stroke(); }
  envelope(x, y, s, sealed, open) {
    const c = this.ctx; c.save(); c.translate(x, y); c.rotate(-0.08); c.fillStyle = CREAM; c.strokeStyle = INK; c.lineWidth = 1.8; c.beginPath(); c.roundRect(-s, -s * 0.66, s * 2, s * 1.32, 2); c.fill(); c.stroke();
    c.beginPath(); if (sealed || !open) { c.moveTo(-s, -s * 0.6); c.lineTo(0, s * 0.16); c.lineTo(s, -s * 0.6); } else { c.moveTo(-s * 0.6, -s * 0.2); c.lineTo(s * 0.6, -s * 0.2); c.moveTo(-s * 0.6, s * 0.2); c.lineTo(s * 0.3, s * 0.2); } c.stroke();
    if (sealed) { c.fillStyle = WAX; c.beginPath(); c.arc(0, s * 0.14, s * 0.36, 0, TAU); c.fill(); c.stroke(); } c.restore();
  }

  // --- uçanlar ve yazılar --------------------------------------------------------------------------

  letter(by, to, hue) { const a = this.seats[by], b = this.seats[to]; if (a && b) this.flights.push({ by, to, hue, t: 0, x: a.x, y: a.y }); }
  coins(from, to, n) { for (let i = 0; i < min(6, n); i++) this.flights.push({ coin: true, t: -i * 0.07, from, to, x: from[0], y: from[1] }); }
  fly(dt) {
    const { ctx: c, r } = this;
    for (const f of this.flights) {
      f.t += dt * (f.coin ? 1.7 : 1.15); if (f.t < 0) continue; const [x0, y0] = f.coin ? f.from : [this.seats[f.by].x, this.seats[f.by].y], [x1, y1] = f.coin ? f.to : [this.seats[f.to].x, this.seats[f.to].y], u = ease(clamp(f.t)); f.x = x0 + (x1 - x0) * u; f.y = y0 + (y1 - y0) * u - sin(PI * u) * (f.coin ? 34 : 46);
      if (f.coin) { c.fillStyle = GOLD; c.strokeStyle = INK; c.lineWidth = 1.6; c.beginPath(); c.arc(f.x, f.y, r * 0.24, 0, TAU); c.fill(); c.stroke(); } else { c.save(); c.translate(f.x, f.y); c.rotate(sin(f.t * 9) * 0.16); this.envelope(0, 0, r * 0.62, true); c.restore(); }
    }
    this.flights = this.flights.filter((f) => f.t < 1);
  }
  pop(x, y, text, color = CREAM, size = 20, life = 1.3) { this.pops.push({ x, y, text, color, size: size * max(0.8, this.k), t: 0, life }); }
  puff(i, big = false) { const [x, y] = this.mid[i]; for (let q = 0; q < (big ? 12 : 8); q++) { const a = (q / (big ? 12 : 8)) * TAU + q; this.puffs.push({ x, y: y + 8 * this.k, vx: cos(a) * (46 + (q % 3) * 22) * this.k, vy: sin(a) * (30 + (q % 3) * 12) * this.k, r: (6 + (q % 3) * 3) * this.k, t: 0 }); } }
  burst(dt) {
    const c = this.ctx;
    for (const p of this.puffs) { p.t += dt * 1.7; p.x += p.vx * dt * (1 - p.t); p.y += p.vy * dt * (1 - p.t); c.globalAlpha = clamp(1 - p.t) * 0.85; c.fillStyle = '#f3e4bf'; c.strokeStyle = 'rgba(42,26,22,.5)'; c.lineWidth = 1.4; c.beginPath(); c.arc(p.x, p.y, p.r * (0.7 + p.t * 0.8), 0, TAU); c.fill(); c.stroke(); } c.globalAlpha = 1; this.puffs = this.puffs.filter((p) => p.t < 1);
    c.textAlign = 'center'; c.textBaseline = 'middle';
    for (const p of this.pops) { p.t += dt; const u = p.t / p.life; c.globalAlpha = clamp((1 - u) * 3); c.font = `800 ${p.size * (0.8 + 0.2 * clamp(p.t / 0.12))}px ${FONT}`; const y = p.y - 16 * ease(clamp(u)), w = c.measureText(p.text).width / 2 + 5, x = clamp(p.x, w, this.w - w); c.lineWidth = p.size * 0.3; c.strokeStyle = INK; c.strokeText(p.text, x, y); c.fillStyle = p.color; c.fillText(p.text, x, y); } c.globalAlpha = 1; this.pops = this.pops.filter((p) => p.t < p.life);
  }
  clear() { this.pops = []; this.puffs = []; this.flights = []; }
}
const ceilTo = (v, u) => Math.ceil(v / u) * u;
function fit(c, text, w) { if (c.measureText(text).width <= w) return text; let s = text; while (s.length > 1 && c.measureText(`${s}…`).width > w) s = s.slice(0, -1); return `${s}…`; }
export { decreeAt, fightAt, fought };
