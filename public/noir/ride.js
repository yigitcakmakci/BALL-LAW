// PvP'ye giden yol, dolmuşun arka koltuğundan: tünele girilir, radyo susar, lambalar biter. Karanlıkta yalnızca gözler
// kalır, sonra farlar yer tabelasını yakalar. Beş saniye sürer, tıklayınca ya da tuşa basınca geçilir.
import { COLORS } from '../shared.js';
import { glow } from '../night.js';
import { play, playAt } from '../sound.js';
import { radio } from '../soundtrack.js';
import { engine } from './ambience.js';

const TAU = Math.PI * 2, { sin, cos, min, max, exp, abs, floor, PI } = Math;
const FONT = '"Barlow Condensed", "Arial Narrow", sans-serif', SODIUM = '255,168,78', HEAD = '232,238,255';
const ENTER = 1.05, SILENT = 2.75, LAST = 3.35, SIGN = 3.5, CUT = 4.55; // tünele giriş, radyonun susması, son lamba, tabela, karartma (sn)
const SPEED = 23, GAP = 8.4, WIDE = 4.3, TALL = 5.1, EYE = 1.75; // m/sn ve m
const ease = (v) => { const k = max(0, min(1, v)); return k * k * (3 - 2 * k); };
const mix = (a, b, k) => a + (b - a) * k;
// Gidilen yol: sonunda frene basılır
const gone = (t) => { const s = max(0, t - SIGN), d = CUT - SIGN; return SPEED * min(t, SIGN) + (s < d ? SPEED * (s - (s * s) / (2 * d)) : (SPEED * d) / 2); };
const MOUTH = gone(ENTER), LAMPS = Array.from({ length: floor((gone(LAST) - MOUTH) / GAP) + 1 }, (_, i) => MOUTH + 4 + i * GAP), BOARD = gone(CUT) + 5.2;

// Arkadaki koltuktan görünen yolcular: yatay yer, boy, derinlik (ekranın boyuna göre)
const SEATS = [[-0.4, 0.8, 0.115, 1], [0.41, 0.81, 0.115, 1], [-0.235, 0.7, 0.08, 2], [0.25, 0.705, 0.08, 2], [0.14, 0.628, 0.055, 3], [-0.47, 0.69, 0.078, 2], [0.48, 0.695, 0.078, 2]];

// riders: öbür oyuncular { color, bot }, me: benim rengim, place: yerin adı, note: tur
export function ride({ riders, me, place, note }, apply) {
  const canvas = Object.assign(document.createElement('canvas'), { id: 'ride' }), ctx = canvas.getContext('2d');
  const hint = Object.assign(document.createElement('p'), { id: 'ride-skip', textContent: 'Geçmek için tıkla' });
  document.body.append(canvas, hint);
  const fit = () => { const k = min(devicePixelRatio || 1, 1.5); canvas.width = innerWidth * k; canvas.height = innerHeight * k; ctx.setTransform(k, 0, 0, k, 0, 0); };
  fit();
  addEventListener('resize', fit);
  const motor = engine(), start = performance.now(), crew = riders.slice(0, SEATS.length).map((p, i) => ({ ...p, hex: COLORS[p.color].hex, seat: SEATS[i], blink: 3.5 + i * 0.13 + (i % 3) * 0.17 }));
  let lamp = 0, stage = 0, done = false;
  radio(ENTER, SILENT);

  return new Promise((resolve) => {
    const skip = (e) => { if (performance.now() - start > 350 && !e.repeat) { e.preventDefault?.(); finish(); } };
    addEventListener('pointerdown', skip);
    addEventListener('keydown', skip);
    async function finish() {
      if (done) return;
      done = true;
      removeEventListener('pointerdown', skip);
      removeEventListener('keydown', skip);
      removeEventListener('resize', fit);
      ctx.fillStyle = '#05070a'; ctx.fillRect(0, 0, innerWidth, innerHeight);
      motor.stop();
      radio();
      play('door');
      await new Promise((r) => setTimeout(r, 60));
      apply();
      resolve();
      hint.remove();
      canvas.animate({ opacity: [1, 0] }, { duration: 420, delay: 160, easing: 'ease-out', fill: 'forwards' });
      setTimeout(() => canvas.remove(), 600);
    }
    function step(now) {
      if (done) return;
      const t = (now - start) / 1000;
      if (t >= CUT || document.hidden) return finish();
      while (LAMPS[lamp] < gone(t) + 1) { playAt('pass', { vol: 0.5, pan: lamp % 2 ? 0.5 : -0.5, dip: 1 }); lamp++; }
      if (stage === 0 && t > ENTER) { stage = 1; motor.tunnel(); }
      if (stage === 1 && t > SIGN) { stage = 2; motor.brake(CUT - SIGN); play('brake'); }
      paint(ctx, innerWidth, innerHeight, t, { crew, me: COLORS[me].hex, place, note });
      hint.style.opacity = min(0.7, max(0, t - 0.8));
      requestAnimationFrame(step);
    }
    step(start);
  });
}

// Bir ânın resmi. t: saniye
export function paint(ctx, w, h, t, { crew, me, place, note }) {
  const z0 = gone(t), F = h * 0.92, cx = w / 2, hy = h * 0.4 + sin(t * 9.5) * h * 0.0016 + sin(t * 23) * h * 0.0007;
  const X = (x, z) => cx + (x * F) / z, Y = (y, z) => hy - ((y - EYE) * F) / z;
  // Bir derinlikteki ışık: geçen lambalar, bir de farlar
  const lit = (z, soft = 2.6) => { let s = 0; for (const l of LAMPS) { const d = l - z0 - z; if (abs(d) < 14) s += exp(-(d * d) / (2 * soft * soft)); } return min(1, s); };
  const head = (z) => 0.5 * exp(-max(0, z - 5) / 9) * ease((t - 0.2) * 3);
  const quad = (a, b, c, d, fill) => { ctx.fillStyle = fill; ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.lineTo(c[0], c[1]); ctx.lineTo(d[0], d[1]); ctx.fill(); };
  const tone = ([r, g, b], l, c) => { const k = 0.05 + l * 0.95; return `rgb(${min(255, r * k * 1.25 + r * c * 0.7) | 0},${min(255, g * k * 0.92 + g * c * 0.75) | 0},${min(255, b * k * 0.6 + b * c * 0.85) | 0})`; };

  // --- camın dışı ---
  const sky = ctx.createLinearGradient(0, 0, 0, hy);
  sky.addColorStop(0, '#070a10'); sky.addColorStop(1, '#1b1a22');
  ctx.fillStyle = sky; ctx.fillRect(0, 0, w, h);
  const mouth = MOUTH - z0; // tünelin ağzına kalan yol
  if (mouth > 1) { // yolun iki yanında kent
    for (let i = 0; i < 26; i++) {
      const side = i % 2 ? 1 : -1, z = 14 + i * 3.4, x = side * (13 + (i * 7) % 9), wide = 5 + (i * 5) % 5, tall = 6 + (i * 11) % 13;
      ctx.fillStyle = `rgb(${14 + i % 3 * 3},${17 + i % 3 * 3},${25 + i % 3 * 3})`;
      ctx.fillRect(X(x - wide, z), Y(tall, z), (wide * 2 * F) / z, (tall * F) / z);
      ctx.fillStyle = 'rgba(255,196,110,.75)';
      for (let k = 0; k < 14; k++) if ((i * 13 + k * 29) % 5 < 2) ctx.fillRect(X(x - wide + 0.9 + (k % 4) * wide * 0.5, z), Y(tall - 1.2 - floor(k / 4) * 2, z), (0.75 * F) / z, (0.95 * F) / z);
    }
  }
  // Uzaktan yakına dilimler: yol, duvarlar, tavan
  const S = 2.8, first = floor(z0 / S);
  for (let i = first + 26; i >= first; i--) {
    const a = max(0.75, i * S - z0), b = i * S + S - z0;
    if (b < 0.8) continue;
    const inside = i * S >= MOUTH - S * 0.5, z = (a + b) / 2, l = inside ? lit(z) : 0.1 + 0.1 * (i % 3 === 0), c = head(z);
    if (inside && i * S < MOUTH + S * 0.5) portal(max(0.9, a));
    quad([X(-WIDE, a), Y(0, a)], [X(WIDE, a), Y(0, a)], [X(WIDE, b), Y(0, b)], [X(-WIDE, b), Y(0, b)], tone([84, 82, 84], l * 0.75, c * 0.7));
    if (!inside) quad([X(-40, a), Y(0, a)], [X(-WIDE, a), Y(0, a)], [X(-WIDE, b), Y(0, b)], [X(-40, b), Y(0, b)], '#0d1015'), quad([X(40, a), Y(0, a)], [X(WIDE, a), Y(0, a)], [X(WIDE, b), Y(0, b)], [X(40, b), Y(0, b)], '#0d1015');
    if (i % 3 === 0) quad([X(-0.09, a), Y(0, a)], [X(0.09, a), Y(0, a)], [X(0.09, mix(a, b, 0.75)), Y(0, mix(a, b, 0.75))], [X(-0.09, mix(a, b, 0.75)), Y(0, mix(a, b, 0.75))], tone([215, 205, 180], l, c));
    if (!inside) continue;
    for (const s of [-1, 1]) {
      quad([X(s * WIDE, a), Y(0, a)], [X(s * WIDE, a), Y(2.1, a)], [X(s * WIDE, b), Y(2.1, b)], [X(s * WIDE, b), Y(0, b)], tone(i % 2 ? [176, 168, 150] : [160, 153, 138], l, c)); // fayanslı alt duvar
      quad([X(s * WIDE, a), Y(2.1, a)], [X(s * WIDE * 0.86, a), Y(TALL, a)], [X(s * WIDE * 0.86, b), Y(TALL, b)], [X(s * WIDE, b), Y(2.1, b)], tone([96, 86, 74], l * 0.85, c * 0.6));
      quad([X(s * WIDE, a), Y(2.16, a)], [X(s * WIDE, a), Y(2.02, a)], [X(s * WIDE, b), Y(2.02, b)], [X(s * WIDE, b), Y(2.16, b)], tone([190, 60, 44], l, c));
    }
    quad([X(-WIDE * 0.86, a), Y(TALL, a)], [X(WIDE * 0.86, a), Y(TALL, a)], [X(WIDE * 0.86, b), Y(TALL, b)], [X(-WIDE * 0.86, b), Y(TALL, b)], tone([58, 52, 48], l * 0.7, c * 0.3));
  }
  function portal(z) {
    if (z < 1) return;
    ctx.fillStyle = `rgb(${46 + 60 * head(z) | 0},${47 + 60 * head(z) | 0},${52 + 60 * head(z) | 0})`;
    ctx.beginPath(); ctx.rect(X(-30, z), Y(10.5, z), (60 * F) / z, (10.5 * F) / z);
    ctx.moveTo(X(-WIDE, z), Y(0, z)); ctx.lineTo(X(-WIDE, z), Y(2.1, z)); ctx.lineTo(X(-WIDE * 0.86, z), Y(TALL, z)); ctx.lineTo(X(WIDE * 0.86, z), Y(TALL, z)); ctx.lineTo(X(WIDE, z), Y(2.1, z)); ctx.lineTo(X(WIDE, z), Y(0, z));
    ctx.fill('evenodd');
    const px = (0.8 * F) / z;
    if (px < 4 || px > h) return;
    ctx.fillStyle = '#e9b93c'; ctx.fillRect(X(-3.4, z), Y(7.3, z), (6.8 * F) / z, (1.25 * F) / z);
    ctx.fillStyle = '#14171c'; ctx.font = `800 ${px}px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('FARLARINIZI YAKIN', cx, Y(6.66, z));
  }
  ctx.globalCompositeOperation = 'lighter';
  for (const l of LAMPS) {
    const z = l - z0;
    if (z < 1.6 || z > 66) continue;
    for (const s of [-1, 1]) {
      const x = s * WIDE * 0.62;
      quad([X(x - 0.28, z - 0.8 > 0.9 ? z - 0.8 : 0.9), Y(TALL - 0.08, max(0.9, z - 0.8))], [X(x + 0.28, max(0.9, z - 0.8)), Y(TALL - 0.08, max(0.9, z - 0.8))], [X(x + 0.28, z + 0.8), Y(TALL - 0.08, z + 0.8)], [X(x - 0.28, z + 0.8), Y(TALL - 0.08, z + 0.8)], '#ffdf9e');
      glow(ctx, X(x, z), Y(TALL - 0.1, z), min(h * 0.6, (1.9 * F) / z), SODIUM, 0.75);
    }
  }
  ctx.globalCompositeOperation = 'source-over';
  if (t > SIGN - 0.25) board(BOARD - z0);
  function board(z) { // yer tabelası
    const k = ease((t - SIGN + 0.2) * 2.4), W = 1.75, H = 0.82, mid = 1.72, x0 = 0.25;
    ctx.fillStyle = `rgba(150,158,170,${0.7 * k})`;
    for (const s of [-1, 1]) ctx.fillRect(X(x0 + s * W * 0.7 - 0.05, z), Y(mid - H, z), (0.1 * F) / z, ((mid - H) * F) / z);
    const bx = X(x0 - W, z), by = Y(mid + H, z), bw = (W * 2 * F) / z, bh = (H * 2 * F) / z, u = bh / 100;
    ctx.fillStyle = `rgb(${mix(6, 24, k) | 0},${mix(9, 74, k) | 0},${mix(14, 158, k) | 0})`; ctx.beginPath(); ctx.roundRect(bx, by, bw, bh, 9 * u); ctx.fill();
    ctx.globalAlpha = k;
    ctx.strokeStyle = '#f4f7fa'; ctx.lineWidth = 3 * u; ctx.beginPath(); ctx.roundRect(bx + 4 * u, by + 4 * u, bw - 8 * u, bh - 8 * u, 6 * u); ctx.stroke();
    ctx.fillStyle = '#f4f7fa'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = `800 ${50 * u}px ${FONT}`; ctx.fillText(place, bx + bw / 2, by + 40 * u);
    ctx.font = `600 ${22 * u}px ${FONT}`; ctx.fillText(note, bx + bw / 2, by + 77 * u);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'lighter';
    glow(ctx, X(x0, z), Y(mid, z), (3.4 * F) / z, HEAD, 0.3 * k);
    ctx.globalCompositeOperation = 'source-over';
  }

  // --- dolmuşun içi ---
  const L = [0, 1, 2, 3].map((d) => lit(d * 1.6 - 1.4, 1.5)), back = t > SIGN ? 0.16 * ease((t - SIGN) * 3) : 0, warm = (r, g, b, l) => `rgb(${min(255, r * (0.1 + l * 1.35 + back)) | 0},${min(255, g * (0.1 + l + back * 1.1)) | 0},${min(255, b * (0.12 + l * 0.62 + back * 1.4)) | 0})`;
  const u = h / 100, half = min(w / 2 - 2 * u, 74 * u), top = 11 * u, foot = 60 * u;
  ctx.fillStyle = warm(58, 50, 46, L[3] * 0.55); // ön camın çevresi
  ctx.beginPath(); ctx.rect(0, 0, w, h);
  ctx.moveTo(cx - half * 0.9, top); ctx.lineTo(cx - half, foot); ctx.lineTo(cx + half, foot); ctx.lineTo(cx + half * 0.9, top); ctx.closePath(); ctx.fill('evenodd');
  for (const s of [-1, 1]) if (w / 2 > half + 14 * u) { // yan camlar: lamba geçtikçe parlar
    const a = cx + s * (half + 7 * u), b = cx + s * max(half + 9 * u, w / 2 + 8 * u);
    quad([a, 20 * u], [b, 9 * u], [b, 66 * u], [a, 58 * u], `rgb(${12 + L[2] * 190 | 0},${13 + L[2] * 118 | 0},${17 + L[2] * 46 | 0})`);
  }
  // Tavan bandı, püsküller
  ctx.fillStyle = warm(150, 34, 40, L[3]); ctx.fillRect(cx - half * 0.93, top - 3 * u, half * 1.86, 3.4 * u);
  for (let i = 0; i <= 44; i++) { const x = cx - half * 0.92 + (i / 44) * half * 1.84, a = sin(t * 7 + i * 0.7) * 0.5 * u; ctx.strokeStyle = warm(224, 176, 76, L[3]); ctx.lineWidth = 0.55 * u; ctx.beginPath(); ctx.moveTo(x, top + 0.4 * u); ctx.lineTo(x + a, top + 3.4 * u); ctx.stroke(); }
  // Gösterge paneli ve radyo
  ctx.fillStyle = warm(44, 42, 46, L[3]); ctx.beginPath(); ctx.moveTo(cx - half, foot - 3.5 * u); ctx.quadraticCurveTo(cx, foot - 7.5 * u, cx + half, foot - 3.5 * u); ctx.lineTo(cx + half, 74 * u); ctx.lineTo(cx - half, 74 * u); ctx.fill();
  ctx.fillStyle = '#07090c'; ctx.beginPath(); ctx.roundRect(cx - 9 * u, foot - 2.4 * u, 18 * u, 6.6 * u, 0.8 * u); ctx.fill();
  const weak = max(0, (t - ENTER) / (SILENT - ENTER)), dead = t > SILENT, flick = sin(t * 61) + sin(t * 37) > 1.7 - weak * 2.2;
  if (t < LAST - 0.15) {
    ctx.globalAlpha = dead ? 0.75 : flick && t > ENTER ? 0.3 : 1;
    ctx.fillStyle = '#ff4a3a'; ctx.font = `700 ${4.6 * u}px "Courier Prime", monospace`; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillText(dead ? '--.-' : t > ENTER && flick ? `9${floor(t * 17) % 10}.${floor(t * 41) % 10}` : '94.5', cx - 7.6 * u, foot + 1.3 * u);
    for (let i = 0; i < 6; i++) { const v = dead ? 0.2 : (0.35 + 0.65 * abs(sin(t * (7 + i * 1.7) + i))) * (1 - weak * 0.6); ctx.fillRect(cx + (3.2 + i * 0.85) * u, foot + (3 - 3.8 * v) * u, 0.55 * u, 3.8 * v * u); }
    ctx.globalAlpha = 1;
  }
  // Şoför: kasketli, direksiyonun başında
  const dx = cx - 0.29 * h, dy = 0.6 * h;
  head3(dx, dy, 0.062 * h, '#c9a27a', L[3], 0, false);
  ctx.fillStyle = warm(92, 84, 72, L[3]); ctx.beginPath(); ctx.ellipse(dx, dy - 0.036 * h, 0.068 * h, 0.036 * h, 0, PI, TAU); ctx.fill(); ctx.fillRect(dx - 0.068 * h, dy - 0.038 * h, 0.136 * h, 0.012 * h);
  seat(dx, dy, 0.062 * h, L[3]);
  // Dikiz aynası: içinde kendin, altında nazar boncuğu
  const my = top + 9.5 * u;
  ctx.fillStyle = '#0a0c10'; ctx.fillRect(cx - 0.6 * u, top, 1.2 * u, 6 * u); ctx.beginPath(); ctx.roundRect(cx - 15 * u, my - 4 * u, 30 * u, 8 * u, 2.4 * u); ctx.fill();
  ctx.save(); ctx.beginPath(); ctx.roundRect(cx - 14.2 * u, my - 3.3 * u, 28.4 * u, 6.6 * u, 1.9 * u); ctx.clip();
  ctx.fillStyle = `rgb(${18 + L[0] * 90 | 0},${20 + L[0] * 60 | 0},${26 + L[0] * 34 | 0})`; ctx.fillRect(cx - 15 * u, my - 4 * u, 30 * u, 8 * u);
  head3(cx, my + 2.2 * u, 5 * u, me, max(L[0], 0.1), 1, true, 0, t > 3.95 && t < 4.05);
  ctx.restore();
  const swing = sin(t * 3.1) * 0.13 + (t > SIGN ? sin((t - SIGN) * 9) * 0.32 * exp(-(t - SIGN) * 1.2) : 0), bx = cx + sin(swing) * 9 * u, by = my + 4 * u + cos(swing) * 9 * u;
  ctx.strokeStyle = warm(170, 150, 120, L[3]); ctx.lineWidth = 0.35 * u; ctx.beginPath(); ctx.moveTo(cx, my + 4 * u); ctx.lineTo(bx, by); ctx.stroke();
  for (const [r, c] of [[2.1, [36, 82, 178]], [1.35, [240, 244, 248]], [0.9, [96, 176, 226]], [0.45, [14, 18, 28]]]) { ctx.fillStyle = warm(...c, max(0.25, L[3])); ctx.beginPath(); ctx.arc(bx, by, r * u, 0, TAU); ctx.fill(); }

  // Yolcular, uzaktan yakına. Radyo susunca birbirlerine bakarlar
  for (const p of [...crew].sort((a, b) => b.seat[3] - a.seat[3])) {
    const [sx, sy, sr, row] = p.seat, x = cx + sx * h, y = sy * h + sin(t * 9.5 + sx * 8) * h * 0.0022, r = sr * h, turn = ease((t - SILENT - 0.12 - abs(sx) * 0.5) * 3.2);
    if (p.bot) { ctx.strokeStyle = warm(120, 120, 126, L[row]); ctx.lineWidth = r * 0.07; ctx.beginPath(); ctx.moveTo(x, y - r); ctx.lineTo(x, y - r * 1.42); ctx.stroke(); ctx.fillStyle = warm(248, 212, 92, L[row]); ctx.beginPath(); ctx.arc(x, y - r * 1.46, r * 0.13, 0, TAU); ctx.fill(); }
    head3(x, y, r, p.hex, L[row], turn, true, -Math.sign(sx), t > p.blink && t < p.blink + 0.09);
    seat(x, y, r, L[row]);
  }
  if (t > CUT - 0.12) { ctx.fillStyle = `rgba(5,7,10,${(t - CUT + 0.12) / 0.12})`; ctx.fillRect(0, 0, w, h); }

  // Arkası dönük top; turn 1 olunca yüzü görünür. Gözler karanlıkta da seçilir
  function head3(x, y, r, hex, l, turn, eyes, dir = 1, shut = false) {
    const g = ctx.createRadialGradient(x, y - r * 0.55, r * 0.1, x, y, r * 1.05), k = min(1, 0.07 + l + back);
    ctx.fillStyle = hex; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
    g.addColorStop(0, `rgba(4,6,10,${max(0, 0.86 - k * 1.05)})`); g.addColorStop(1, `rgba(4,6,10,${0.97 - k * 0.42})`);
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r + 0.6, 0, TAU); ctx.fill();
    if (l > 0.05) { ctx.strokeStyle = `rgba(255,190,110,${l * 0.7})`; ctx.lineWidth = r * 0.06; ctx.beginPath(); ctx.arc(x, y, r * 0.95, PI * 1.16, PI * 1.84); ctx.stroke(); }
    if (!eyes || turn <= 0) return;
    ctx.save(); ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.clip();
    const off = (1 - turn) * r * 1.5 * dir, bright = 0.62 + 0.38 * min(1, l);
    for (const s of [-1, 1]) {
      const ex = x + off + s * r * 0.34 + dir * r * 0.16, ey = y - r * 0.12;
      ctx.fillStyle = `rgb(${236 * bright | 0},${240 * bright | 0},${244 * bright | 0})`; ctx.beginPath(); ctx.ellipse(ex, ey, r * 0.27, r * (shut ? 0.03 : 0.29), 0, 0, TAU); ctx.fill();
      if (!shut) { ctx.fillStyle = '#0a0d12'; ctx.beginPath(); ctx.arc(ex + dir * r * 0.1, ey + r * 0.02, r * 0.14, 0, TAU); ctx.fill(); }
    }
    ctx.restore();
  }
  // Koltuğun sırtı, üstünde dantel
  function seat(x, y, r, l) {
    const s = y + r * 0.42;
    ctx.fillStyle = warm(96, 40, 38, l * 0.85); ctx.beginPath(); ctx.roundRect(x - r * 1.28, s, r * 2.56, h - s + r, [r * 0.42, r * 0.42, 0, 0]); ctx.fill();
    ctx.strokeStyle = warm(40, 16, 18, l); ctx.lineWidth = r * 0.05; for (const k of [-0.62, 0, 0.62]) { ctx.beginPath(); ctx.moveTo(x + k * r, s + r * 0.55); ctx.lineTo(x + k * r, h); ctx.stroke(); }
    ctx.fillStyle = warm(226, 218, 202, l * 0.9); ctx.beginPath(); ctx.moveTo(x - r * 0.8, s); ctx.lineTo(x + r * 0.8, s); ctx.lineTo(x + r * 0.8, s + r * 0.34);
    for (let i = 5; i >= 0; i--) ctx.quadraticCurveTo(x + (-0.8 + (i + 0.5) * 0.2667) * r, s + r * 0.6, x + (-0.8 + i * 0.2667) * r, s + r * 0.34);
    ctx.fill();
  }
}
