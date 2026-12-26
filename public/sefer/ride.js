// FERMAN'a giden yol: dolmuşun camından akşam vakti kent geçer. Altın bir çizgi camı süpürür; çizginin geçtiği her şey
// minyatüre döner. Tepeler kaya, apartmanlar otağ, direkler servi olur; camdaki yansımalar da atlı komutanlar.
import { Miniature } from '../ferman/look-miniature.js';
import { grain } from '../ferman/scenery.js';
import { HUES } from '../ferman/view.js';
import { journey } from '../journey.js';
import { COLORS } from '../shared.js';
import { play } from '../sound.js';
import { radio } from '../soundtrack.js';
import { coach } from './air.js';
import { COATS, GOLD, HUE, INK, IVORY, LAPIS, RED, SANS, chief, cloud, horse, turban } from './figures.js';
import { paper } from './leaf.js';

const TAU = Math.PI * 2, { sin, cos, min, max, abs, floor, ceil, PI } = Math;
const TURN = 1.45, TURNED = 3.05, CUT = 4.95; // çizginin sağdan girişi, soldan çıkışı, varış (sn)
const ease = (v) => { const k = max(0, min(1, v)); return k * k * (3 - 2 * k); };

// Camın dışı, uzaktan yakına. Ölçüler ekran boyunun yüzdesidir. pace: saniyede ne kadar kayar
const TOP = 10, SILL = 65, FLAT = 45;
const ROWS = [
  { kind: 'hill', step: 15, pace: 2.2, base: 46, tall: [9, 7], wide: [24, 12], deep: 0 },
  { kind: 'hill', step: 22, pace: 6, base: 48.5, tall: [7, 7], wide: [27, 14], deep: 1 },
  { kind: 'home', step: 27, pace: 11, base: 52 },
  { kind: 'post', step: 16, pace: 25, base: 57.5 },
];
// Öndeki koltuklar: yatay yer (ekran boyuna göre), sıra. Cam kenarındaki herkesin camda yansıması vardır
const SEATS = [-0.34, 0.34, -0.66, 0.66, -0.98, 0.98, 1.3];

// riders: öbür oyuncular { color, bot, team }, me: ben, place: yerin adı, note: altındaki yazı, ready(): savaş alanı boyandı mı
export function ride({ riders, me, place, note, ready }, apply) {
  const crew = riders.slice(0, SEATS.length).map((p, i) => ({ ...p, x: SEATS[i] })), road = coach(TURN, TURNED);
  const beats = [[TURN, () => play('gild')], [TURNED - 0.25, () => play('kos', 0.62)], [TURNED + 0.95, () => play('kos', 0.82, 0.88)]];
  const art = new Miniature(document.createElement('canvas'));
  radio(TURN - 0.2, TURNED - 0.2);
  art.land = { id: 'yol', tint: '' };
  return journey({
    until: CUT, early: TURNED + 0.2, ready,
    tick(t) { while (beats[0]?.[0] <= t) beats.shift()[1](); },
    paint: (ctx, w, h, t) => paint(ctx, w, h, t, { crew, me, place, note, art }),
    leave() { road.stop(); radio(); },
  }, apply);
}

// Bir ânın resmi: çizginin solu kent, sağı minyatür
export function paint(ctx, w, h, t, scene) {
  const u = h / 100, edge = t < TURN ? w + 60 : w + 40 - (w + 120) * ease((t - TURN) / (TURNED - TURN)), rip = (y) => edge + sin(y * 0.021 + t * 3) * 1.6 * u + sin(y * 0.057 - t * 5) * 0.8 * u;
  const half = (right, draw) => {
    ctx.save(); ctx.beginPath(); ctx.moveTo(right ? w : 0, 0);
    for (let y = 0; y <= h; y += 12) ctx.lineTo(rip(y), y);
    ctx.lineTo(rip(h), h); ctx.lineTo(right ? w : 0, h); ctx.closePath(); ctx.clip(); draw(); ctx.restore();
  };
  if (edge > 0) half(false, () => town(ctx, w, h, u, t, scene));
  if (edge < w) half(true, () => page(ctx, w, h, u, t, scene));
  if (edge <= -20 || edge >= w + 30) return;
  // Altın varak: çizginin kendisi ve saçılan pullar
  for (const [lw, color] of [[1.5 * u, INK], [1.1 * u, GOLD], [0.35 * u, '#fff3c4']]) { ctx.strokeStyle = color; ctx.lineWidth = lw; ctx.beginPath(); for (let y = -10; y <= h + 12; y += 12) ctx.lineTo(rip(y), y); ctx.stroke(); }
  for (let i = 0; i < 46; i++) { const life = (t * 1.7 + grain(i)) % 1, y = grain(i + 9) * h + life * 6 * u, x = rip(y) + (4 + grain(i + 50) * 13) * life * u, r = (0.8 + grain(i + 3) * 0.9) * u * (1 - life); ctx.fillStyle = i % 3 ? GOLD : '#fff0b8'; ctx.save(); ctx.translate(x, y); ctx.rotate(t * 5 + i); ctx.fillRect(-r / 2, -r / 2, r, r * (0.4 + 0.6 * abs(sin(t * 9 + i)))); ctx.restore(); }
}

// Bir sıradaki görünen her şey
function each(row, w, u, t, draw) {
  const off = row.pace * t, from = floor((off - w / u / 2 - 40) / row.step), to = ceil((off + w / u / 2 + 40) / row.step);
  for (let i = from; i <= to; i++) { const s = grain(i * 3.7 + row.pace), q = grain(i * 9.1 + row.pace * 2); draw((i * row.step + (s - 0.5) * row.step * 0.5 - off) * u + w / 2, s, q, i); }
}
const pick = (row, s, q) => [(row.tall[0] + q * row.tall[1]), (row.wide[0] + s * row.wide[1])];
const mates = ({ crew, me }) => [...crew.map((p, i) => ({ ...p, y: i % 2 ? 56 : 58, k: 0.88 })), { ...me, x: 0, y: 63, k: 1.22, own: true }];

// --- kent: akşam karanlığı -------------------------------------------------------------------------

function town(c, w, h, u, t, scene) {
  const cx = w / 2, sky = c.createLinearGradient(0, TOP * u, 0, 48 * u);
  sky.addColorStop(0, '#1c2440'); sky.addColorStop(0.55, '#5a4a66'); sky.addColorStop(0.85, '#c9785a'); sky.addColorStop(1, '#eda766');
  c.fillStyle = sky; c.fillRect(0, 0, w, h);
  c.fillStyle = '#ffd9a0'; c.beginPath(); c.arc(cx + 34 * u, 33 * u, 3.4 * u, 0, TAU); c.fill();
  c.fillStyle = 'rgba(40,38,62,.5)'; for (const [x, y, l] of [[-52, 21, 30], [-8, 17, 40], [40, 25, 34]]) { c.beginPath(); c.ellipse(cx + (x - t * 0.8) * u, y * u, l * u, 0.9 * u, 0, 0, TAU); c.fill(); }
  for (const row of ROWS) {
    if (row.kind === 'hill') {
      c.fillStyle = ['#4b4560', '#2c2d44'][row.deep];
      each(row, w, u, t, (x, s, q, i) => { const [tall, wide] = pick(row, s, q); c.beginPath(); c.moveTo(x - (wide / 2) * u, row.base * u); c.bezierCurveTo(x - wide * 0.26 * u, (row.base - tall * 1.32) * u, x + wide * 0.22 * u, (row.base - tall * 1.38) * u, x + (wide / 2) * u, row.base * u); c.fill(); });
      if (row.deep) { // yamaçtaki evlerin ışıkları
        each(row, w, u, t, (x, s, q) => { c.fillStyle = 'rgba(255,205,130,.8)'; for (let k = 0; k < 9; k++) c.fillRect(x + (grain(k + s * 9) - 0.5) * 15 * u, (row.base - 1 - grain(k * 3 + q) * 4.6) * u, 0.3 * u, 0.3 * u); });
        c.fillStyle = '#1b1d2b'; c.fillRect(0, (FLAT + 1.5) * u, w, h);
      }
    } else if (row.kind === 'home') each(row, w, u, t, (x, s, q, i) => {
      if (i % 5 === 0) { c.strokeStyle = '#10121c'; c.lineWidth = 0.4 * u; c.beginPath(); c.moveTo(x - 1.6 * u, row.base * u); c.lineTo(x, 30 * u); c.lineTo(x + 1.6 * u, row.base * u); c.stroke(); c.fillStyle = sin(t * 7) > 0 ? '#ff5040' : '#6a2320'; c.beginPath(); c.arc(x, 30 * u, 0.55 * u, 0, TAU); c.fill(); return; } // verici direği
      const wide = 7 + s * 6, tall = 9 + q * 9;
      c.fillStyle = '#12141f'; c.fillRect(x - (wide / 2) * u, (row.base - tall) * u, wide * u, (tall + 2) * u); c.fillRect(x - wide * 0.12 * u, (row.base - tall - 1.4) * u, wide * 0.2 * u, 1.6 * u);
      for (let a = 0; a < wide / 2 - 1; a++) for (let b = 0; b < tall / 2.1 - 1; b++) if (grain(a * 7 + b * 3 + i) > 0.42) { c.fillStyle = grain(a + b * 5 + i) > 0.84 ? '#9fc4ff' : '#ffc873'; c.fillRect(x + (-wide / 2 + 0.9 + a * 2) * u, (row.base - tall + 1.1 + b * 2.1) * u, 1 * u, 1.05 * u); }
    });
    else { // elektrik direkleri ve telleri
      const xs = []; each(row, w, u, t, (x, s, q, i) => { if (i % 2 === 0) xs.push(x); });
      c.strokeStyle = '#0b0d14'; c.lineWidth = 0.22 * u;
      xs.forEach((x, i) => { if (i) for (const d of [-1.7, 1.7]) { c.beginPath(); c.moveTo(xs[i - 1] + d * u, 31 * u); c.quadraticCurveTo((x + xs[i - 1]) / 2, 37 * u, x + d * u, 31 * u); c.stroke(); } });
      for (const x of xs) { c.fillStyle = '#0b0d14'; c.fillRect(x - 0.45 * u, 28.5 * u, 0.9 * u, 40 * u); c.fillRect(x - 2.6 * u, 30.6 * u, 5.2 * u, 0.6 * u); }
    }
  }
  // Yol kenarı: bariyer akıp gider
  c.fillStyle = '#0d0f17'; c.fillRect(0, 60 * u, w, h);
  c.fillStyle = '#6a6f7e'; c.fillRect(0, 60.6 * u, w, 1.5 * u); c.fillStyle = 'rgba(255,255,255,.18)'; c.fillRect(0, 60.6 * u, w, 0.35 * u);
  c.fillStyle = 'rgba(60,64,78,.8)'; for (let i = -12; i < 14; i++) { const x = cx + ((i * 14 - (t * 74) % 14)) * u; c.fillRect(x, 60 * u, 2.4 * u, 6 * u); }

  // Camdaki yansımalar: içeridekilerin kendileri
  for (const p of mates(scene)) {
    const x = cx + p.x * h, y = (p.own ? 41 : 45) * u + sin(t * 9 + p.x * 5) * 0.25 * u, r = (p.own ? 9 : 6.6) * u;
    c.save(); c.globalAlpha = p.own ? 0.5 : 0.3; c.fillStyle = COLORS[p.color].hex; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill();
    c.globalAlpha *= 1.5; for (const e of [-1, 1]) { c.fillStyle = '#eef2f8'; c.beginPath(); c.arc(x + e * r * 0.36, y - r * 0.05, r * 0.28, 0, TAU); c.fill(); c.fillStyle = '#11131c'; c.beginPath(); c.arc(x + e * r * 0.36 + r * 0.07, y - r * 0.02, r * 0.14, 0, TAU); c.fill(); }
    c.restore();
  }
  const shine = c.createLinearGradient(cx - 60 * u, 0, cx + 30 * u, 60 * u); shine.addColorStop(0, 'rgba(255,240,214,0)'); shine.addColorStop(0.5, 'rgba(255,240,214,.07)'); shine.addColorStop(0.53, 'rgba(255,240,214,0)'); shine.addColorStop(0.62, 'rgba(255,240,214,.05)'); shine.addColorStop(0.68, 'rgba(255,240,214,0)');
  c.fillStyle = shine; c.fillRect(0, TOP * u, w, SILL * u);

  // Dolmuşun içi: pencere kasası, perdeler, püsküller
  c.fillStyle = '#3a322f'; c.beginPath(); c.rect(0, 0, w, h);
  for (const [a, b] of panes(w, u)) c.roundRect(a, TOP * u, b - a, (SILL - TOP) * u, 3 * u);
  c.fill('evenodd');
  c.strokeStyle = '#15120f'; c.lineWidth = 1 * u; for (const [a, b] of panes(w, u)) { c.beginPath(); c.roundRect(a, TOP * u, b - a, (SILL - TOP) * u, 3 * u); c.stroke(); }
  c.fillStyle = '#241d1b'; c.fillRect(0, (SILL + 3) * u, w, h); c.fillStyle = '#5c4b43'; c.fillRect(0, (SILL + 1.4) * u, w, 1.7 * u);
  for (const [a, b] of panes(w, u)) for (const [x, d] of [[a, 1], [b, -1]]) for (let i = 0; i < 5; i++) { const sway = sin(t * 2.4 + i + x) * 0.3 * u; c.fillStyle = i % 2 ? '#7d2530' : '#94303b'; c.beginPath(); c.moveTo(x + d * i * 2.2 * u, (TOP - 1) * u); c.lineTo(x + d * (i * 2.2 + 2.4) * u, (TOP - 1) * u); c.quadraticCurveTo(x + d * (3.4 + i * 0.7) * u, 34 * u, x + d * (1.2 + i * 0.75) * u + sway, 44 * u); c.lineTo(x + d * i * 0.75 * u + sway, 44 * u); c.quadraticCurveTo(x + d * i * 0.8 * u, 28 * u, x + d * i * 2.2 * u, (TOP - 1) * u); c.fill(); }
  c.fillStyle = '#8d2c37'; c.fillRect(0, (TOP - 3.4) * u, w, 3.2 * u); c.fillStyle = '#d6a64c'; c.fillRect(0, (TOP - 0.7) * u, w, 0.6 * u);
  c.strokeStyle = '#d6a64c'; c.lineWidth = 0.5 * u; for (let x = 1 * u; x < w; x += 2.6 * u) { c.beginPath(); c.moveTo(x, (TOP - 0.2) * u); c.lineTo(x + sin(t * 7 + x) * 0.35 * u, (TOP + 2.4) * u); c.stroke(); }

  for (const p of scene.crew) {
    const x = cx + p.x * h, y = 79 * u + sin(t * 9 + p.x * 8) * 0.25 * u, r = 8.4 * u, g = c.createRadialGradient(x, y - r * 0.8, r * 0.2, x, y, r * 1.1);
    if (p.bot) { c.strokeStyle = '#3b3a40'; c.lineWidth = 0.7 * u; c.beginPath(); c.moveTo(x, y - r); c.lineTo(x, y - r * 1.4); c.stroke(); c.fillStyle = '#b99a3f'; c.beginPath(); c.arc(x, y - r * 1.46, r * 0.13, 0, TAU); c.fill(); }
    c.fillStyle = COLORS[p.color].hex; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill();
    g.addColorStop(0, 'rgba(16,12,18,.18)'); g.addColorStop(1, 'rgba(10,8,14,.78)'); c.fillStyle = g; c.beginPath(); c.arc(x, y, r + 0.5, 0, TAU); c.fill();
    c.strokeStyle = 'rgba(255,186,120,.6)'; c.lineWidth = 0.5 * u; c.beginPath(); c.arc(x, y, r * 0.95, PI * 1.15, PI * 1.85); c.stroke();
  }
  for (const x of [...SEATS.slice(0, 6), 0]) seat(c, cx + x * h, 84 * u, 8.4 * u, h, ['#5a2527', '#331315', '#cbbfa8']);
}
// Camlar: ortadaki geniş, yanlardakiler ekranın dışına taşar
const panes = (w, u) => { const m = min(w / 2 - 3 * u, 69 * u), out = [[w / 2 - m, w / 2 + m]]; if (w / 2 - m > 9 * u) out.push([w / 2 - m - 130 * u, w / 2 - m - 6 * u], [w / 2 + m + 6 * u, w / 2 + m + 130 * u]); return out; };
function seat(c, x, y, r, h, [fill, line, lace], ink = null) {
  c.fillStyle = fill; c.beginPath(); c.roundRect(x - r * 1.3, y, r * 2.6, h, [r * 0.42, r * 0.42, 0, 0]); c.fill(); if (ink) { c.strokeStyle = ink; c.lineWidth = r * 0.08; c.stroke(); }
  c.strokeStyle = line; c.lineWidth = r * 0.05; for (const k of [-0.62, 0, 0.62]) { c.beginPath(); c.moveTo(x + k * r, y + r * 0.7); c.lineTo(x + k * r, h); c.stroke(); }
  c.fillStyle = lace; c.beginPath(); c.moveTo(x - r * 0.8, y); c.lineTo(x + r * 0.8, y); c.lineTo(x + r * 0.8, y + r * 0.34);
  for (let i = 5; i >= 0; i--) c.quadraticCurveTo(x + (-0.8 + (i + 0.5) * 0.2667) * r, y + r * 0.6, x + (-0.8 + i * 0.2667) * r, y + r * 0.34);
  c.fill(); if (ink) { c.strokeStyle = ink; c.lineWidth = r * 0.06; c.stroke(); }
}

// --- minyatür: aynı yol, nakkaşın elinden -------------------------------------------------------------

function page(c, w, h, u, t, scene) {
  const cx = w / 2, { art, place, note } = scene, at = (x, y, k, draw) => { c.save(); c.translate(x, y); c.scale(k, k); draw(); c.restore(); };
  art.ctx = c;
  c.lineJoin = c.lineCap = 'round';
  c.fillStyle = '#efc65a'; c.fillRect(0, 0, w, 50 * u);
  c.strokeStyle = 'rgba(255,240,190,.55)'; c.lineWidth = 0.22 * u; for (let y = TOP; y < 46; y += 1.5) { c.beginPath(); c.moveTo(0, y * u); c.lineTo(w, y * u); c.stroke(); }
  at(cx + 34 * u, 33 * u, 0.125 * u, () => { c.strokeStyle = RED; c.lineWidth = 3; for (let i = 0; i < 20; i++) { const a = (i / 20) * TAU + t * 0.2; c.beginPath(); c.moveTo(cos(a) * 34, sin(a) * 34); c.lineTo(cos(a) * (i % 2 ? 42 : 52), sin(a) * (i % 2 ? 42 : 52)); c.stroke(); } c.fillStyle = '#f08a3c'; c.strokeStyle = INK; c.lineWidth = 2.6; c.beginPath(); c.arc(0, 0, 27, 0, TAU); c.fill(); c.stroke(); });
  for (const [x, y, k] of [[-52, 24, 1.1], [-14, 31, 0.8], [58, 23, 1]]) cloud(c, cx + (x - t * 0.8) * u, y * u, 0.115 * k * u);
  for (const row of ROWS) {
    if (row.kind === 'hill') {
      each(row, w, u, t, (x, s, q, i) => { const [tall, wide] = pick(row, s, q); at(x, row.base * u, 0.13 * u, () => art.rock(c, 0, 0, wide / 0.13, tall / 0.13, HUE[floor(grain(i * 5.3 + row.deep) * 5.99)], q)); });
      if (row.deep) { c.fillStyle = '#b4d27c'; c.fillRect(0, (FLAT + 1.5) * u, w, h); c.strokeStyle = INK; c.lineWidth = 0.3 * u; c.beginPath(); c.moveTo(0, (FLAT + 1.5) * u); c.lineTo(w, (FLAT + 1.5) * u); c.stroke(); }
    } else if (row.kind === 'home') each(row, w, u, t, (x, s, q, i) => {
      const k = (0.13 + q * 0.03) * u;
      if (i % 5 === 0) return at(x, row.base * u, 0.17 * u, () => { for (const d of [-26, 0, 26]) art.tree(c, d, 0, 0.1, grain(d + i)); });
      at(x, row.base * u, k, () => art.tent({ x: 4, y: -16 }, i % 2 ? 1 : 0, t * 1000));
    });
    else each(row, w, u, t, (x, s, q, i) => { at(x, row.base * u, 0.2 * u, () => art.tree(c, 0, 0, i % 2 ? 0.9 : 0.1, q)); });
  }
  // Yol boyunca atlılar: biraz önce camda yansıyanlar
  for (const p of mates(scene).sort((a, b) => a.y - b.y)) {
    const x = cx + p.x * h + sin(t * 1.7 + p.x * 4) * 1.4 * u, beat = t * 11 + p.x * 3, hop = abs(sin(beat)) * 1.1 * u, k = 0.165 * p.k * u, hue = HUES[p.team ?? 0];
    for (let i = 0; i < 3; i++) { const v = (t * 2.2 + i / 3) % 1; at(x - (6 + v * 9) * p.k * u, (p.y - v * 2) * u, 0.05 * p.k * u * sin(PI * min(1, v + 0.12)), () => cloud(c, 0, 0, 1.6, '#ecd9a0', '#b48a45')); }
    horse(c, x, p.y * u - hop, k, { coat: COATS[(p.color * 5) % 6], hue: hue.body, pale: hue.pale, run: sin(beat) > -0.35, rider: () => chief(c, 0, 0, 27 * k, COLORS[p.color].hex, { look: p.own ? 0.15 : 1, mood: 'glad', hue: hue.body }) });
  }
  // Bariyerin yerinde lale tarlası
  for (let i = -12; i < 14; i++) at(cx + (i * 14 - (t * 74) % 14) * u + 4 * u, 65.5 * u, 0.2 * u, () => { art.tulip(c, 0, 0, i & 1 ? 0.8 : 0.4); art.tuft(c, 28, 2, 0.5); });

  // Pencere kasası cetvel, duvar halkârlı kâğıt olur
  c.save(); c.beginPath(); c.rect(0, 0, w, h); c.rect(cx - min(w / 2 - 3 * u, 69 * u), TOP * u, min(w / 2 - 3 * u, 69 * u) * 2, (SILL - TOP) * u); c.clip('evenodd');
  const k = u / 8; c.scale(k, k); paper(c, 3, w / k, h / k, 62); c.restore();
  const m = min(w / 2 - 3 * u, 69 * u);
  for (const [d, color, lw] of [[0.2, GOLD, 1.2], [1, INK, 0.25], [-0.5, INK, 0.25], [1.7, LAPIS, 0.5], [2.4, RED, 0.28]]) { c.lineJoin = 'miter'; c.strokeStyle = color; c.lineWidth = lw * u; c.strokeRect(cx - m - d * u, (TOP - d) * u, (m + d * u) * 2, (SILL - TOP + d * 2) * u); }

  // Üstte yerin adı: yaprağın başlığı gibi
  const bw = 52 * u, bh = 9.4 * u, bx = cx - bw / 2, by = TOP * u + 1.2 * u, n = 10, s = bw / n;
  c.fillStyle = IVORY; c.strokeStyle = INK; c.lineWidth = 0.35 * u; c.beginPath(); c.moveTo(bx, by); for (let i = 0; i < n; i++) c.quadraticCurveTo(bx + (i + 0.5) * s, by - 1.3 * u, bx + (i + 1) * s, by); c.quadraticCurveTo(bx + bw + 3 * u, by + bh / 2, bx + bw, by + bh); for (let i = n; i > 0; i--) c.quadraticCurveTo(bx + (i - 0.5) * s, by + bh + 1.3 * u, bx + (i - 1) * s, by + bh); c.quadraticCurveTo(bx - 3 * u, by + bh / 2, bx, by); c.fill(); c.stroke();
  c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = INK; c.font = `800 ${6.2 * u}px ${SANS}`; c.fillText(place, cx, by + 3.5 * u); c.fillStyle = '#6a4a2c'; c.font = `600 ${2.7 * u}px ${SANS}`; c.fillText(note, cx, by + 7.6 * u);

  for (const p of scene.crew) {
    const x = cx + p.x * h, y = 79 * u + sin(t * 9 + p.x * 8) * 0.25 * u, r = 8.4 * u;
    c.fillStyle = COLORS[p.color].hex; c.strokeStyle = INK; c.lineWidth = 0.9 * u; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); c.stroke();
    c.save(); c.translate(x, y); turban(c, r, HUES[p.team ?? 0].body); c.restore();
  }
  for (const [i, x] of [...SEATS.slice(0, 6), 0].entries()) seat(c, cx + x * h, 84 * u, 8.4 * u, h, [HUE[i % 6][0], HUE[i % 6][1], '#fffaf0'], INK);
}
