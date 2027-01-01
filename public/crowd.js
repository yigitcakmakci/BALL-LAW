// Seyirciler: kâğıt renkli küçük insanlar. Her biri bir oyuncuyu tutar, onun renginde atkı takar.
// Çarpışma, çarpışma yerinden dalga gibi yayılır; arka arkaya çarpışmalar bütün tribünü ısıtır (heat).
import { stamp } from './stamps.js';

const PAPER = '#f3f6f5', INK = '#1c2430';
const FONT = '"Barlow Condensed", "Arial Narrow", sans-serif';
const TAU = Math.PI * 2;
const SKIN = ['#e6d9b8', '#d9b99a', '#efe0a4', '#c99f7c', '#e9c3c3', '#b98d6b'];
const COAT = ['#3f5a74', '#6a5575', '#7a6547', '#46675c', '#84525a', '#59636e'];
const SCRAP = ['#f3f6f5', '#f8dc6b', '#f5b5c6', '#b9d5cd'];
const SPREAD = 1500; // tepkinin tribünde yayılma hızı
const { sin, cos, abs, min, max, hypot, exp } = Math;
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const mix = (a, b, k) => a + (b - a) * k;

// Hep aynı seyirciyi üreten rastgelelik
const pick = (i, k) => { const v = sin(i * 127.1 + k * 311.7) * 43758.5453; return v - Math.floor(v); };

export class Crowd {
  // front: ön sıradaki, back: arka sıradaki kişi sayısı. onCheer(güç): tezahürat sesi
  constructor(front, back, { onCheer = () => {} } = {}) {
    this.slogans = [''];
    this.onCheer = onCheer;
    this.fans = Array.from({ length: front + back }, (_, i) => {
      const row = i < front ? 0 : 1;
      return {
        i, row, seat: row ? (i - front + 0.5) / back : (i + (pick(i, 1) - 0.5) * 0.35) / front,
        skin: SKIN[Math.floor(pick(i, 2) * SKIN.length)], coat: COAT[Math.floor(pick(i, 3) * COAT.length)],
        hat: Math.floor(pick(i, 4) * 6), move: Math.floor(pick(i, 5) * 5), banner: !row && i % 13 === 6,
        temper: 0.65 + pick(i, 6) * 0.35, ph: pick(i, 7) * 9, big: 0.92 + pick(i, 8) * 0.2,
        x: 0, y: 0, e: 0, up: 0, sad: 0, scare: 0, hold: 0, reach: 0, // hold: düşeni başının üstünde tutuyor
        lookX: 0, lookY: 0,
      };
    });
    this.heat = 0;
    this.focus = [0, 0];
    this.scraps = [];
    this.frames = this.spent = 0;
    this.thin = false; // bilgisayar yavaşsa arka sıra çizilmez
    this.clear();
  }

  // Yeni tur: tribün biraz sakinleşir
  clear() {
    if (this.frames > 300) { this.thin ||= this.spent / this.frames > 1 / 54; this.frames = this.spent = 0; }
    this.pulses = [];
    this.heat *= 0.4;
    this.quiet = 0;
    this.lap = null; // Meksika dalgasının konumu
    this.partyLeft = 0;
    this.cheered = 0;
    for (const f of this.fans) f.sad = f.scare = f.hold = 0;
  }

  // --- olaylar ---------------------------------------------------------------------

  pulse(x, y, power, reach = 700) {
    this.pulses.push({ x, y, power, reach, r: 0 });
    this.focus = [x, y];
    this.quiet = 0;
    if (this.pulses.length > 24) this.pulses.shift();
  }

  cheer(power) {
    if (this.cheered > 0) return;
    this.cheered = 1.1;
    this.onCheer(min(1, power));
  }

  // power: çarpışma hızı (yaklaşık 200-1700)
  hit(x, y, power, who) {
    const p = min(1.3, power / 1100);
    this.heat = min(1, this.heat + p * 0.05);
    this.pulse(x, y, p * (0.55 + this.heat * 0.45));
    for (const f of this.fans) if (f.fan === who && p > 0.6) f.e = max(f.e, 0.9);
    if (p > 0.8 && this.heat > 0.3) this.cheer(p * this.heat);
  }

  boom(x, y) {
    this.heat = min(1, this.heat + 0.12);
    this.pulse(x, y, 1, 900);
    this.cheer(0.7);
  }

  // Tuttuğu düşen elini başına götürür, düşenin geldiği yerdekiler kaçışır, kalanlar coşar.
  // Üzüntüsü geçen, sahada kalan birini tutmaya başlar.
  fall(id, x, y, killer) {
    this.heat = min(1, this.heat + 0.22);
    this.pulse(x, y, 1.1, 1600);
    for (const f of this.fans) {
      if (f.fan === id || f.home === id) { f.fan = id; f.sad = 2 + f.temper; }
      else if (f.fan === killer) f.e = 1;
      if (hypot(f.x - x, f.y - y) < 170) f.scare = 0.4;
    }
    this.cheered = 0;
    this.cheer(1);
  }

  // Cazgır birini tanıttı: taraftarı ayağa kalkar
  salute(id) {
    this.heat = min(1, this.heat + 0.09);
    for (const f of this.fans) f.e = max(f.e, f.fan === id ? 1 : 0.35);
  }

  party(fan = null) {
    this.partyLeft = 2.4;
    this.partyFor = fan;
    this.heat = 1;
    this.cheered = 0;
    this.cheer(1);
    for (const f of this.fans) if (f.fan !== fan && fan !== null) f.sad *= 0.4; // kutlama herkesi neşelendirir
  }

  startWave() { this.lap ??= 0; }

  // --- her kare --------------------------------------------------------------------

  // seat(f): seyircinin yeri [x, y]. sides: tutulanlar, sırayla dağıtılır. left: bunlardan sahada kalanlar
  update(dt, seat, sides, left = sides) {
    this.frames++;
    this.spent += dt;
    this.heat *= exp(-dt / 7);
    this.cheered -= dt;
    this.quiet += dt;
    if (this.quiet > 7) { this.quiet = 0; this.startWave(); }
    if (this.lap !== null && (this.lap += dt * 0.36) > 1.25) this.lap = null;
    for (const p of this.pulses) { p.from = p.r; p.r += SPREAD * dt; }

    const fade = exp(-dt * 1.5), rise = min(1, dt * 10), party = this.partyLeft > 0;
    for (const f of this.fans) {
      [f.x, f.y] = seat(f);
      f.home = sides.length ? sides[(f.i * 5 + f.row) % sides.length] : null;
      if (!(f.sad > 0)) f.fan = left.length && !left.includes(f.home) ? left[f.i % left.length] : f.home;
      f.e *= fade;
      for (const p of this.pulses) {
        const d = hypot(f.x - p.x, f.y - p.y);
        if (d >= p.from && d < p.r && d < p.reach * 1.6) f.e = min(1, f.e + p.power * max(0.25, 1 - d / p.reach) * 0.8);
      }
      if (this.lap !== null) { const d = abs(((f.seat - this.lap + 2.5) % 1) - 0.5); if (d < 0.05) f.e = 1; }
      if (party && (this.partyFor === null || f.fan === this.partyFor || f.i % 3)) f.e = max(f.e, 0.9);
      if (f.sad > 0) f.sad -= dt;
      if (f.scare > 0) f.scare -= dt;
      if (f.hold > 0) f.hold -= dt * 5;
      const want = f.sad > 0 ? 0.08 : max(0.1, f.e, this.heat * f.temper);
      f.up += (want - f.up) * rise;
      f.ph += dt * (1.6 + f.up * f.up * 13) * (calm.matches ? 0.25 : 1);
      const k = min(1, dt * 7), dx = this.focus[0] - f.x, dy = this.focus[1] - f.y, l = hypot(dx, dy) || 1;
      f.lookX += (dx / l - f.lookX) * k; f.lookY += (dy / l - f.lookY) * k;
    }
    this.pulses = this.pulses.filter((p) => p.r < 2600);

    // Konfeti: tur sonunda herkes, çok ısınınca birkaç kişi
    if (party) this.partyLeft -= dt;
    const want = calm.matches ? 0 : party ? dt * 60 : this.heat > 0.7 ? dt * 7 : 0;
    for (let n = Math.floor(want + Math.random()); n > 0 && this.scraps.length < 150; n--) {
      const f = this.fans[Math.floor(Math.random() * this.fans.length)], l = hypot(f.x, f.y) || 1, v = party ? 120 + Math.random() * 260 : 30;
      this.scraps.push({
        x: f.x, y: f.y - 40, vx: (-f.x / l) * v, vy: -260 - Math.random() * 240, spin: Math.random() * 9, t: 0, life: 1.6 + Math.random(),
        color: Math.random() < 0.4 && f.fan !== null ? f.fan : SCRAP[Math.floor(Math.random() * SCRAP.length)],
      });
    }
  }

  // o: { color(id), name(id), seen: [x0, y0, x1, y1], under(ctx, f): altına çizilecek, round }
  draw(ctx, o) {
    const [x0, y0, x1, y1] = o.seen;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    const list = this.fans.filter((f) => !(this.thin && f.row) && f.x > x0 - 90 && f.x < x1 + 90 && f.y > y0 - 60 && f.y < y1 + 110).sort((a, b) => low(a) - low(b) || a.y - b.y); // alçak pankartlar komşuların önünde
    for (const f of list) drawFan(ctx, f, o, this);
    ctx.lineCap = 'butt';
    ctx.lineJoin = 'miter';
  }

  drawScraps(ctx, dt, color) {
    this.scraps = this.scraps.filter((q) => (q.t += dt) < q.life);
    for (const q of this.scraps) {
      q.vy += 420 * dt; q.vx *= exp(-dt); q.vy *= exp(-dt * 1.2);
      q.x += (q.vx + sin(q.t * 7 + q.spin) * 60) * dt; q.y += q.vy * dt;
      const a = q.spin + q.t * 5;
      ctx.globalAlpha = min(1, (q.life - q.t) * 3);
      ctx.fillStyle = typeof q.color === 'number' ? color(q.color) : q.color;
      ctx.save(); ctx.translate(q.x, q.y); ctx.rotate(a); ctx.scale(1, cos(q.t * 9 + q.spin)); ctx.fillRect(-7, -5, 14, 10); ctx.restore();
    }
    ctx.globalAlpha = 1;
  }

  slogan(f, name) {
    if (f.i % 2 && f.fan !== null && name) return `HAYDİ ${name.split(' ')[0].toLocaleUpperCase('tr').slice(0, 10)}`;
    return this.slogans[Math.floor(f.i / 13) % this.slogans.length];
  }
}

// Ellerin yeri: [sol x, sol y, sağ x, sağ y]. u: heyecan, w: sallanma (-1..1)
function hands(f, u, w) {
  if (f.scare > 0) return [-25, -12 + w * 3, 25, -12 - w * 3];
  if (f.hold > 0) return [-15, 14 - f.reach, 15, 14 - f.reach];
  if (f.sad > 0) return [-14, -19, 14, -19];
  if (low(f)) return [-30, 6, 30, 6];
  if (f.banner) return [-24, -34 - u * 9 * (1 + w), 24, -34 - u * 9 * (1 + w)];
  const rest = [-18, 22 + w * 2, 18, 22 - w * 2];
  const top = [
    [-21 + w * 10, -38, 21 + w * 10, -38], // iki kolunu sallar
    [-19, 12, 20 + w * 3, -26 + w * 15], // yumruk sallar
    [-3 - abs(w) * 13, -4 - u * 34, 3 + abs(w) * 13, -4 - u * 34], // alkışlar
    [-20, -20 + w * 14, 20, -22 - w * 5], // bayrak sallar
    [-20 - w * 6, -30 + w * 12, 20 - w * 6, -30 - w * 12], // kollarını sırayla kaldırır
  ][f.move];
  const k = min(1, u * 1.25);
  return rest.map((v, i) => mix(v, top[i], k));
}

// Alttakiler pankartı göğsünde tutar; yukarı kaldırsalar arenayı örter
const low = (f) => Number(f.banner && f.y > 0);

function drawFan(ctx, f, o, crowd) {
  const { x, y, up: u } = f, w = sin(f.ph), sad = f.sad > 0, scared = f.scare > 0;
  const team = f.fan === null || f.fan === undefined ? SCRAP[f.i % 4] : o.color(f.fan);
  const hop = calm.matches || sad ? 0 : abs(sin(f.ph * 0.5)) * 17 * max(0, u - 0.35);
  ctx.save();
  ctx.translate(x, y);
  if (o.under) o.under(ctx, f);
  else { ctx.fillStyle = 'rgba(8,24,30,.3)'; ctx.beginPath(); ctx.ellipse(0, 27, 21, 7, 0, 0, TAU); ctx.fill(); }
  ctx.save();
  ctx.scale(f.big, f.big);
  if (scared) { const l = hypot(x, y) || 1; ctx.translate((x / l) * 14 * min(1, f.scare * 2), 0); ctx.rotate((x > 0 ? 1 : -1) * 0.16); }
  ctx.translate(w * 1.5, sad ? 3 : -hop);
  const [lx, ly, rx, ry] = hands(f, u, w);

  // Gövde ve kollar
  ctx.fillStyle = f.coat;
  ctx.beginPath(); ctx.moveTo(-18, 27); ctx.quadraticCurveTo(-19, 1, 0, 1); ctx.quadraticCurveTo(19, 1, 18, 27); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = f.coat;
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.moveTo(-13, 9); ctx.quadraticCurveTo(-25, mix(9, ly, 0.4), lx, ly);
  ctx.moveTo(13, 9); ctx.quadraticCurveTo(25, mix(9, ry, 0.4), rx, ry);
  ctx.stroke();

  const held = f.hold > 0, banner = f.banner && !sad && !scared && !held && ((y) => drawBanner(ctx, crowd.slogan(f, o.name(f.fan)), y, w * u * 0.05));
  if (banner) low(f) || banner((ly + ry) / 2 - 20);
  else if (f.move === 3 && !sad && !scared && !held) { // bayrak
    ctx.strokeStyle = '#8a6a45'; ctx.lineWidth = 4;
    const lean = w * 9 * u, tx = rx + lean, ty = ry - 44;
    ctx.beginPath(); ctx.moveTo(rx - lean * 0.3, ry + 10); ctx.lineTo(tx, ty); ctx.stroke();
    ctx.fillStyle = team;
    ctx.beginPath(); ctx.moveTo(tx, ty); ctx.quadraticCurveTo(tx + 16, ty - 5 + w * 6, tx + 33, ty + 3 - w * 7); ctx.lineTo(tx + 31, ty + 22 - w * 7); ctx.quadraticCurveTo(tx + 15, ty + 14 + w * 6, tx - lean * 0.4, ty + 20); ctx.closePath(); ctx.fill();
  }
  ctx.fillStyle = f.skin;
  ctx.beginPath(); ctx.arc(lx, ly, 6, 0, TAU); ctx.moveTo(rx + 6, ry); ctx.arc(rx, ry, 6, 0, TAU); ctx.fill();

  // Atkı ve baş
  ctx.fillStyle = team;
  ctx.fillRect(-13, 1, 26, 7);
  ctx.fillRect(4, 5, 7, 15);
  const hy = sad ? -9 : -12;
  ctx.fillStyle = f.skin;
  ctx.beginPath(); ctx.arc(0, hy, 16, 0, TAU); ctx.fill();
  drawHat(ctx, f, hy);
  const er = scared ? 6 : 5;
  for (const side of [-6, 6]) {
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.arc(side, hy - 1, er, 0, TAU); ctx.fill();
    ctx.fillStyle = INK;
    ctx.beginPath(); ctx.arc(side + f.lookX * 2.3, hy - 1 + (sad ? 2.4 : f.lookY * 2.3), 2.6, 0, TAU); ctx.fill();
  }
  // Ağız: heyecanlandıkça açılır, üzülünce bükülür
  if (sad) {
    ctx.strokeStyle = INK; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(0, hy + 13, 4.5, Math.PI * 1.15, Math.PI * 1.85); ctx.stroke();
    ctx.fillStyle = '#5db7f2';
    ctx.beginPath(); ctx.arc(-9, hy + 5 + ((f.ph * 5) % 9), 2.4, 0, TAU); ctx.fill();
  } else if (u > 0.3 || scared) {
    ctx.fillStyle = '#5a1f24';
    ctx.beginPath(); ctx.ellipse(0, hy + 9, 3 + u * 2.4, 1.5 + u * 4 * (0.75 + 0.25 * w), 0, 0, TAU); ctx.fill();
  } else {
    ctx.strokeStyle = INK; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(0, hy + 5, 4.5, 0.4, Math.PI - 0.4); ctx.stroke();
  }
  ctx.restore();
  o.over?.(ctx, f); // kâğıt geminin önü
  if (banner && low(f)) banner(25 - hop);
  ctx.restore();
}

function drawHat(ctx, f, hy) {
  ctx.fillStyle = INK;
  ctx.beginPath();
  switch (f.hat) {
    case 0: ctx.ellipse(0, hy - 11, 19, 4, 0, 0, TAU); ctx.rect(-11, hy - 24, 22, 13); break; // fötr
    case 1: ctx.fillStyle = f.coat; ctx.arc(0, hy - 6, 15, Math.PI, TAU); ctx.rect(-4, hy - 9, 24, 4); break; // kasket
    case 2: ctx.fillStyle = '#4a3322'; ctx.arc(0, hy - 5, 16, Math.PI, TAU); ctx.moveTo(6, hy - 23); ctx.arc(0, hy - 23, 6, 0, TAU); break; // topuz
    case 3: ctx.fillStyle = '#6b6f73'; ctx.arc(-13, hy - 5, 5, 0, TAU); ctx.moveTo(18, hy - 5); ctx.arc(13, hy - 5, 5, 0, TAU); break; // tepesi açık
    case 4: ctx.fillStyle = '#2b2320'; ctx.arc(0, hy - 4, 16, Math.PI, TAU); ctx.rect(-7, hy + 4, 14, 3); break; // bıyıklı
    default: ctx.fillStyle = '#c98a3b'; ctx.arc(0, hy - 4, 16.5, Math.PI, TAU); ctx.rect(-16.5, hy - 5, 5, 15); ctx.rect(11.5, hy - 5, 5, 15); // uzun saç
  }
  ctx.fill();
}

function drawBanner(ctx, text, y, tilt) {
  ctx.font = `800 25px ${FONT}`;
  const w = ctx.measureText(text).width + 27, h = 39;
  const sheet = stamp(ctx, `pankart|${text}`, w, h, (c) => {
    c.fillStyle = INK; c.fillRect(0, 0, w, h);
    c.fillStyle = PAPER; c.fillRect(2.5, 2.5, w - 5, h - 5);
    c.fillStyle = INK;
    c.font = `800 25px ${FONT}`;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(text, w / 2, 21);
  });
  ctx.save();
  ctx.translate(0, y);
  ctx.rotate(tilt);
  ctx.drawImage(sheet, -w / 2, -h / 2, w, h);
  ctx.restore();
}
