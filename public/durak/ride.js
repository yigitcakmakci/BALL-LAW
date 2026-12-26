// SON DURAK'a giriş: karanlık garajda dolmuşlar burun buruna durur. Kontaklar sırayla döner, tabelalarda şoförlerin
// adı yanar, kepenk kalkar ve herkes üstümüze doğru gaza basar. Beş saniyeden kısa sürer, tıklayınca geçilir.
import { journey } from '../journey.js';
import { COLORS } from '../shared.js';
import { play } from '../sound.js';
import './noise.js'; // sesleri

const TAU = Math.PI * 2, { sin, min, max, floor, ceil, PI } = Math, FONT = '"Barlow Condensed", "Arial Narrow", sans-serif', INK = '#1c1a2c';
const FIRST = 0.35, NEON = 2.05, OPEN = 2.35, UP = 1.15, GO = 3.62, CUT = 4.65; // ilk kontak, tabela, kepenk, kepenğin süresi, kalkış, varış (sn)
const ease = (v) => { const k = max(0, min(1, v)); return k * k * (3 - 2 * k); };
const mix = (hex, to, k) => `rgb(${[1, 3, 5].map((i) => floor(parseInt(hex.slice(i, i + 2), 16) * (1 - k) + to[(i - 1) / 2] * k)).join()})`;
const flicker = (t) => (t < 0 ? 0 : t > 0.4 ? 1 : [1, 0.2, 0.9, 0.1, 1, 0.6][floor(t * 15)] ?? 1); // floresan gibi titreyip yanar

// Kim nerede durur: ben ortada önde; kalabalıkta kalanlar arka sırada
export function lineup(crew, me) {
  const rest = crew.filter((p) => p.id !== me.id), order = [me, ...rest], front = order.length > 5 ? ceil(order.length / 2 + 0.5) : order.length, gap = min(1, 5.2 / front) * 34;
  // Arkadakiler öndekilerin arasından görünür: ön sıra çiftse arka sıra ortalanır, tekse yarım boy kayar
  const spread = (list, half, back) => list.map((p, i) => ({ ...p, hex: COLORS[p.color].hex, back, x: (i % 2 ? -1 : 1) * ceil(i / 2) * gap + (half ? gap / 2 : 0) }));
  const even = front % 2 === 0, seats = [...spread(order.slice(0, front), even, false), ...spread(order.slice(front), !even, true)], step = min(0.24, 1.35 / seats.length);
  return seats.map((p, i) => ({ ...p, on: FIRST + i * step + (i ? 0.12 : 0) }));
}
export function ride({ crew, me, place, note }, apply) {
  const seats = lineup(crew, me); let stage = 0, lit = 0;
  return journey({
    until: CUT, end: null,
    tick(t) {
      while (lit < seats.length && t > seats[lit].on) { play('sdMars', lit ? 0.45 : 1); lit++; }
      if (stage === 0 && t > OPEN) { stage = 1; play('sdKepenk'); }
      if (stage === 1 && t > GO - 0.12) { stage = 2; play('sdGaz'); play('sdKalkis'); }
    },
    paint: (ctx, w, h, t) => paint(ctx, w, h, t, { seats, place, note }),
  }, apply);
}

export function paint(ctx, w, h, t, { seats, place, note }) {
  const u = h / 100, W = w / u, cx = W / 2, shut = ease((t - OPEN) / UP), go = max(0, t - GO), floorY = 70;
  ctx.save(); ctx.scale(u, u); ctx.lineCap = ctx.lineJoin = 'round';
  const push = 1 + go * 0.16; ctx.translate(cx, 48); ctx.scale(push, push); ctx.translate(-cx, -48);

  // --- garaj: tuğla duvar, borular, raflar, beton zemin ---
  ctx.fillStyle = '#6d5a63'; ctx.fillRect(-20, -10, W + 40, floorY + 10); ctx.strokeStyle = '#5c4a55'; ctx.lineWidth = 0.35; ctx.beginPath();
  for (let y = 2, r = 0; y < floorY; y += 4.4, r++) { ctx.moveTo(-20, y); ctx.lineTo(W + 20, y); for (let x = -20 + (r % 2) * 4.5; x < W + 20; x += 9) { ctx.moveTo(x, y); ctx.lineTo(x, y + 4.4); } } ctx.stroke();
  ctx.fillStyle = '#4c3f4e'; ctx.fillRect(-20, 52, W + 40, floorY - 52); ctx.fillStyle = '#e9b23c'; ctx.fillRect(-20, 51.2, W + 40, 1);
  for (const [y, c] of [[5, '#8d6a4a'], [8.6, '#59636f']]) { ctx.strokeStyle = INK; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(-20, y); ctx.lineTo(W + 20, y); ctx.stroke(); ctx.strokeStyle = c; ctx.lineWidth = 1.5; ctx.stroke(); }
  for (const q of [-1, 1]) for (let i = 0; i < 3; i++) tyres(cx + q * (W / 2 - 9 - i * 9.5), floorY + 1, 2 + (i * 2 + (q > 0 ? 1 : 0)) % 3);
  const ground = ctx.createLinearGradient(0, floorY, 0, 100); ground.addColorStop(0, '#54505f'); ground.addColorStop(1, '#73707f'); ctx.fillStyle = ground; ctx.fillRect(-20, floorY, W + 40, 50);
  ctx.strokeStyle = '#eae3d355'; ctx.lineWidth = 0.7; ctx.beginPath(); for (let i = -6; i <= 6; i++) { ctx.moveTo(cx + (i + 0.5) * 24, floorY); ctx.lineTo(cx + (i + 0.5) * 52, 104); } ctx.stroke();
  sign();

  // --- dolmuşlar: önce arkadakiler ---
  const placed = seats.map((p, i) => { const k = p.back ? 0.74 : 1, g = go > 0 ? (go * (p.back ? 0.8 : 1.5 + (i % 3) * 0.16)) ** 2 : 0, s = k * (1 + g * 1.7), shake = t > p.on ? sin(t * 74 + i * 2) * 0.13 * (t - p.on < 0.4 ? 2.6 : 1) : 0; return { p, i, s, x: cx + p.x * (1 + g * 1.5), y: (p.back ? 71.5 : 88) + g * 20 + shake }; }).sort((a, b) => a.s - b.s);
  for (const q of placed) van(q);

  // --- karanlık: kepenk kalktıkça sokak ışığı yerden yukarı tırmanır ---
  const edge = 115 - shut * 123, dark = 0.86 - 0.08 * min(1, seats.filter((p) => t > p.on).length / seats.length);
  if (edge > -8) {
    const g = ctx.createLinearGradient(0, edge - 9, 0, edge + 3); g.addColorStop(0, `rgba(12,8,20,${dark})`); g.addColorStop(1, 'rgba(12,8,20,0)'); ctx.fillStyle = g; ctx.fillRect(-20, edge - 9, W + 40, 12);
    ctx.fillStyle = `rgba(12,8,20,${dark})`; ctx.fillRect(-20, -10, W + 40, edge + 1.05); if (shut > 0) { ctx.fillStyle = 'rgba(12,8,20,.28)'; for (let i = 0; i < 5; i++) ctx.fillRect(-20, edge + 3 + i * 5.5, W + 40, 1.6 - i * 0.25); } // kepenk aralıklarının gölgesi
  }
  ctx.globalCompositeOperation = 'lighter'; if (shut > 0) { const warm = ctx.createLinearGradient(0, 100, 0, edge); warm.addColorStop(0, `rgba(255,164,72,${0.2 * shut})`); warm.addColorStop(1, 'rgba(255,164,72,0)'); ctx.fillStyle = warm; ctx.fillRect(-20, max(-8, edge), W + 40, 112); }
  ctx.globalCompositeOperation = 'source-over';

  // --- karanlıkta görünenler: gözler, farlar, tabelalar ---
  // Öndeki dolmuşların arkasında kalan ışıklar görünmez
  ctx.save(); for (const { p, s, x, y } of placed) if (!p.back) { ctx.beginPath(); ctx.rect(-60, -60, W + 120, 240); ctx.roundRect(x - 14.4 * s, y - 34 * s, 28.8 * s, 35 * s, 4 * s); ctx.clip('evenodd'); }
  neon(); for (const q of placed) if (q.p.back) glow(q); ctx.restore();
  for (const q of placed) if (!q.p.back) glow(q);
  ctx.restore();
  if (go > 0.45) { const k = ease((go - 0.45) / 0.55); ctx.fillStyle = `rgba(18,13,26,${k})`; ctx.fillRect(0, 0, w, h); } // altımızdan geçip geceye karışır

  function tyres(x, y, n) { for (let i = 0; i < n; i++) { ctx.fillStyle = INK; ctx.beginPath(); ctx.roundRect(x - 4.6, y - 3.6 - i * 3.6, 9.2, 3.5, 1.5); ctx.fill(); ctx.fillStyle = '#3a3648'; ctx.fillRect(x - 3, y - 2.6 - i * 3.6, 6, 0.6); } }
  function sign() { // hattın adı, sönükken de okunur
    ctx.fillStyle = INK; ctx.beginPath(); ctx.roundRect(cx - 35, 13, 70, 19, 2.4); ctx.fill(); ctx.strokeStyle = '#0d0a13'; ctx.lineWidth = 0.8; ctx.stroke(); for (const q of [-22, 22]) { ctx.beginPath(); ctx.moveTo(cx + q, 13); ctx.lineTo(cx + q, 9); ctx.stroke(); }
  }
  function neon() {
    const k = flicker(t - NEON); write(place, cx, 21.4, 14, k ? mix('#4a3547', [255, 190, 96], k) : '#4a3547', 64, k, '#ff9a3d'); write(note, cx, 28.9, 4.6, k ? mix('#3a3648', [79, 227, 255], k) : '#3a3648', 60, k, '#2de2e6');
  }
  function write(text, x, y, size, color, wide, light = 0, halo = null) {
    ctx.font = `800 ${size}px ${FONT}`; const long = ctx.measureText(text).width; if (long > wide) ctx.font = `800 ${(size * wide) / long}px ${FONT}`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = color; if (light > 0.3 && halo) { ctx.shadowColor = halo; ctx.shadowBlur = 16 * light; ctx.fillText(text, x, y); } ctx.fillText(text, x, y); ctx.shadowBlur = 0;
  }

  // Önden dolmuş; sıfır noktası iki tekerin yere bastığı yerin ortası
  function van({ p, s, x, y }) {
    const box = (a, b, c, d, r, fill, lw = 0.7) => { ctx.beginPath(); ctx.roundRect(a, b, c, d, r); ctx.fillStyle = fill; ctx.fill(); if (lw) { ctx.lineWidth = lw; ctx.strokeStyle = INK; ctx.stroke(); } }, deep = mix(p.hex, [20, 12, 30], 0.32), pale = mix(p.hex, [255, 255, 255], 0.28);
    ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
    ctx.fillStyle = 'rgba(12,8,20,.5)'; ctx.beginPath(); ctx.ellipse(0, 0.4, 16, 2.2, 0, 0, TAU); ctx.fill();
    for (const q of [-11.4, 6.6]) box(q, -6, 4.8, 6.4, 1.4, '#16131f');
    box(-14, -29, 28, 26, 4.6, p.hex, 0.9); ctx.fillStyle = pale; ctx.beginPath(); ctx.roundRect(-11, -28.4, 22, 1.3, 0.6); ctx.fill();
    ctx.fillStyle = deep; ctx.beginPath(); ctx.roundRect(-13.6, -10.6, 27.2, 7.2, [0, 0, 4, 4]); ctx.fill();
    box(-11.6, -25.6, 23.2, 12.6, 2.6, t > p.on ? '#5a4a3e' : '#1d2230'); // ön cam, içi kontakla aydınlanır
    ctx.save(); ctx.beginPath(); ctx.roundRect(-11.2, -25.2, 22.4, 11.8, 2.3); ctx.clip();
    ctx.fillStyle = '#c4505f'; for (const q of [-9.6, 1.4]) { ctx.beginPath(); ctx.roundRect(q, -21.6, 8.2, 12, 1.8); ctx.fill(); }
    face(p, 1); ctx.fillStyle = 'rgba(255,255,255,.14)'; ctx.beginPath(); ctx.moveTo(-9, -13); ctx.lineTo(-4, -26); ctx.lineTo(-1, -26); ctx.lineTo(-6, -13); ctx.fill(); ctx.restore();
    ctx.strokeStyle = INK; ctx.lineWidth = 0.6; ctx.beginPath(); ctx.arc(5.4, -12.4, 3.2, PI, TAU); ctx.moveTo(-8.6, -13); ctx.lineTo(-2.6, -15.4); ctx.stroke(); // direksiyon, silecek
    const swing = sin(t * 5 + p.x) * 0.12; ctx.beginPath(); ctx.moveTo(-0.6, -25.4); ctx.lineTo(-0.6 + swing * 6, -21.6); ctx.stroke(); ctx.fillStyle = '#2a6fd0'; ctx.beginPath(); ctx.arc(-0.6 + swing * 6, -20.9, 1, 0, TAU); ctx.fill(); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(-0.6 + swing * 6, -20.9, 0.45, 0, TAU); ctx.fill(); // nazarlık
    for (const q of [-1, 1]) { box(q * 15.6 - 1.2, -21.4, 2.4, 4.6, 0.9, deep, 0.6); box(q * 9.6 - 2.8, -11.2, 5.6, 4.6, 2.2, t > p.on ? '#fff6d8' : '#8b8796', 0.7); } // aynalar, farlar
    box(-5.6, -10.8, 11.2, 3.6, 0.9, INK, 0); ctx.fillStyle = '#6b6478'; for (let i = 0; i < 3; i++) ctx.fillRect(-4.8, -10.2 + i, 9.6, 0.42);
    box(-14.6, -5.6, 29.2, 2.8, 1.2, '#c9ced8', 0.7); box(-4, -5.3, 8, 2.2, 0.4, '#fff', 0.4); ctx.fillStyle = INK; ctx.font = `800 1.9px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(`34 SD ${String(p.id).padStart(2, '0')}`, 0, -4.1);
    box(-10.6, -33.6, 21.2, 5, 1.3, '#17131f', 0.8);
    ctx.restore();
  }
  function face(p) { // şoför: gözleri yola, sonra yan koltuktaki rakibe bakar
    const x = 5.4, y = -18.2, r = 4.5, side = t > p.on + 0.5 && t < GO - 0.35 ? -sin((t - p.on) * 2.1) : 0;
    ctx.fillStyle = p.hex; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill(); ctx.lineWidth = 0.6; ctx.strokeStyle = INK; ctx.stroke(); eyes(p, x, y, r, side);
  }
  function eyes(p, x, y, r, side) { const blink = (t * 0.9 + p.id * 0.61) % 1.7 < 0.07 ? 0.15 : 1; for (const s of [-1, 1]) { const ex = x + s * r * 0.38 + side * r * 0.16, ey = y - r * 0.1; ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.ellipse(ex, ey, r * 0.31, r * 0.31 * blink, 0, 0, TAU); ctx.fill(); if (blink > 0.5) { ctx.fillStyle = INK; ctx.beginPath(); ctx.arc(ex + side * r * 0.13, ey + r * 0.05, r * 0.15, 0, TAU); ctx.fill(); } } }
  function glow({ p, s, x, y }) {
    const a = t - p.on, k = flicker(a), flash = a > 0 ? 1 + 1.5 * max(0, 1 - a * 3.4) : 0; ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
    const side = a > 0.5 && t < GO - 0.35 ? -sin(a * 2.1) : 0; eyes(p, 5.4, -18.2, 4.5, side); // gözler karanlıkta da parlar
    if (p.bot) { ctx.strokeStyle = INK; ctx.lineWidth = 0.4; ctx.beginPath(); ctx.moveTo(5.4, -22.6); ctx.lineTo(5.4, -24); ctx.stroke(); ctx.fillStyle = '#f8dc6b'; ctx.beginPath(); ctx.arc(5.4, -24.2, 0.7, 0, TAU); ctx.fill(); }
    if (k) { ctx.fillStyle = `rgba(255,181,69,${k})`; ctx.font = `800 4.1px ${FONT}`; const name = p.name.toLocaleUpperCase('tr'), long = ctx.measureText(name).width; if (long > 19) ctx.font = `800 ${(4.1 * 19) / long}px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.shadowColor = '#ff9a3d'; ctx.shadowBlur = 8 * k; ctx.fillText(name, 0, -30.9); ctx.shadowBlur = 0; }
    if (a > 0) {
      ctx.globalCompositeOperation = 'lighter';
      for (const q of [-1, 1]) {
        const r = (9 + 3 * flash) * max(0.4, 1 - go * 0.5), g = ctx.createRadialGradient(q * 9.6, -8.9, 0, q * 9.6, -8.9, r); g.addColorStop(0, `rgba(255,240,196,${min(1, 0.55 + 0.3 * flash) * k})`); g.addColorStop(0.28, `rgba(255,206,128,${0.32 * k})`); g.addColorStop(1, 'rgba(255,180,90,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(q * 9.6, -8.9, r, 0, TAU); ctx.fill();
        const f = ctx.createLinearGradient(0, -1, 0, 15); f.addColorStop(0, `rgba(255,214,140,${0.3 * k})`); f.addColorStop(1, 'rgba(255,190,100,0)'); ctx.fillStyle = f; ctx.beginPath(); ctx.moveTo(q * 9.6 - 2.6, -1); ctx.lineTo(q * 9.6 + 2.6, -1); ctx.lineTo(q * 9.6 + q * 5 + 5.5, 15); ctx.lineTo(q * 9.6 + q * 5 - 5.5, 15); ctx.fill(); // yerdeki yansıma
      }
      ctx.fillStyle = `rgba(255,170,90,${0.12 * k})`; ctx.beginPath(); ctx.roundRect(-11.2, -25.2, 22.4, 11.8, 2.3); ctx.fill(); ctx.globalCompositeOperation = 'source-over';
    }
    ctx.restore();
  }
}
