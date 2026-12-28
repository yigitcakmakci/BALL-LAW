// Salonun öbür oyunları: poker, tek kollu makine, barbut, salyangoz yarışı, uçurtma. Her birinin salonda küçük,
// başına geçince açılan ekranda büyük hâli vardır. Kuralları games.js ile server/poker.js ve server/salon.js'tedir.
import { stamp } from './prints.js';
import { BARBUT, POKER, SLOTS } from './plan.js';
import { SCREEN } from './luck.js';
import { DICE_SPOTS, HANDS, PULL, RACE_ROWS, REELING, ROLLING, SNAILS, STOPS, STRIP, TURN, climb, crawl, handOf, strength, verdict } from './games.js';
import { INK, PAPER, STAMP, TAU, glass, oval, panel, pick, shade, shape, write } from './art.js';
import { chips, drawCard, nameFor, outlined, seconds, toneFor } from './felt.js';
import { FELT, GOLD, LANES, PRIZE, REELS, SKYBOX, VELVET, WINE, snail } from './salon.js';

const { sin, cos, min, max, abs, floor, log, PI } = Math;
const [W, H] = SCREEN, CREAM = '#f8dc6b', GOOD = '#9fe8b4', BAD = '#ffb0a8', WOOD = '#4a2418';
const mix = (a, b, k) => a + (b - a) * k, clamp = (v) => max(0, min(1, v)), times = (m) => `${m.toLocaleString('tr', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}x`;

// --- poker --------------------------------------------------------------------------------------

const PC = { x: W / 2, y: 176 }; // büyük masanın ortası
// hands: kartların yeri, bets: ortaya sürülen fiş, board: ortadaki kartlar, k: kartın boyu, step: kartlar arası
const FAR = { hands: [[-150, -8], [-110, 42], [-44, 60], [44, 60], [110, 42], [150, -8]], bets: [[-104, -4], [-78, 22], [-34, 34], [34, 34], [78, 22], [104, -4]], board: [0, -20], k: 0.36, step: 12, wide: 25, from: [0, -60], pot: [0, 12] };
const NEAR = { hands: [[-486, -22], [-338, 92], [-116, 106], [116, 106], [338, 92], [486, -22]], bets: [[-378, 2], [-262, 46], [-60, 44], [60, 44], [262, 46], [378, 2]], board: [0, -40], k: 0.8, step: 44, wide: 72, from: [0, -104], pot: [0, 22] };

// Kartlar kutudan yerine kayar, açılan olduğu yerde döner. seen: hangi kart ne zaman göründü
function dealt(ctx, q, seen, now, at, { hands, board, k, step, wide, from }, mine = -1) {
  if (q.phase === 'wait') seen.clear();
  const put = (v, id, x, y, size) => {
    const was = seen.get(id);
    if (!was || was.v !== v) seen.set(id, { v, at: now, slide: !was });
    const o = seen.get(id), u = min(1, (now - o.at) / 260), e = o.slide ? 1 - (1 - u) ** 3 : 1;
    drawCard(ctx, v, at.x + from[0] + (x - from[0]) * e, at.y + from[1] + (y - from[1]) * e, size, o.slide ? 1 : max(0.06, u));
  };
  q.seats.forEach((s, n) => { if (!s?.cards.length || (s.state === 'fold' && n !== mine)) return; const big = n === mine ? 1.18 : 1; ctx.globalAlpha = s.state === 'fold' ? 0.4 : 1; s.cards.forEach((v, i) => put(v, `${n}|${i}`, hands[n][0] + (i - 0.5) * step * big, hands[n][1], k * big)); ctx.globalAlpha = 1; });
  q.board.forEach((v, i) => put(v, `o${i}`, board[0] + (i - 2) * wide, board[1], k));
}
function paintPoker(c) {
  const edge = (k, fill, line, stroke = INK) => { c.beginPath(); c.roundRect(14 + k, 52 + k, W - 28 - k * 2, H - 60 - k * 2, 148 - k); c.fillStyle = fill; c.fill(); if (line) { c.lineWidth = line; c.strokeStyle = stroke; c.stroke(); } };
  c.save(); c.translate(0, 5); edge(0, WOOD, 4); c.restore(); edge(0, '#5a1520', 4); edge(5, '#7a2030', 0); edge(18, FELT, 3, GOLD); edge(34, 'transparent', 1.5, 'rgba(243,246,245,.25)');
  c.setLineDash([6, 6]); c.lineWidth = 2; c.strokeStyle = 'rgba(243,246,245,.28)'; for (let i = 0; i < 5; i++) { c.beginPath(); c.roundRect(PC.x + (i - 2) * NEAR.wide - 24, PC.y + NEAR.board[1] - 34, 48, 68, 6); c.stroke(); } c.setLineDash([]);
}

// --- tek kollu makine ------------------------------------------------------------------------------

// 0 mühür, 1 çay, 2 terazi, 3 lale
function symbol(c, i, x, y, s) {
  c.save(); c.translate(x, y); c.scale(s, s); c.lineJoin = 'round';
  if (i === 0) { panel(c, -4.500, -14, 9, 15, '#a5683a', { r: 4, line: 2 }); oval(c, 0, -13, 6, 6, INK); oval(c, 0, -13, 4.500, 4.500, '#c58a4e'); panel(c, -13, 0, 26, 8, '#8a5a34', { r: 2, line: 2 }); panel(c, -13, 8, 26, 5, STAMP, { r: 1, line: 2 }); }
  else if (i === 1) glass(c, 0, -1, 1, 1);
  else if (i === 2) { for (const [t, w] of [[INK, 6], [GOLD, 3]]) { c.strokeStyle = t; c.lineWidth = w; c.beginPath(); c.moveTo(0, -13); c.lineTo(0, 11); c.moveTo(-12, -9); c.lineTo(12, -9); c.moveTo(-7, 12); c.lineTo(7, 12); c.stroke(); } for (const k of [-11, 11]) { c.strokeStyle = INK; c.lineWidth = 1.3; c.beginPath(); c.moveTo(k, -8); c.lineTo(k - 6, 1); c.moveTo(k, -8); c.lineTo(k + 6, 1); c.stroke(); c.beginPath(); c.arc(k, 1, 6.500, 0, PI); c.closePath(); c.fillStyle = GOLD; c.fill(); c.lineWidth = 2; c.stroke(); } }
  else { for (const [t, w] of [[INK, 5.500], ['#4c8c46', 3]]) { c.strokeStyle = t; c.lineWidth = w; c.beginPath(); c.moveTo(0, 0); c.lineTo(0, 13); c.moveTo(0, 11); c.quadraticCurveTo(9, 9, 10, 2); c.stroke(); } c.beginPath(); c.moveTo(-10, -12); c.lineTo(-4, -7); c.lineTo(0, -14); c.lineTo(4, -7); c.lineTo(10, -12); c.quadraticCurveTo(11, 4, 0, 4); c.quadraticCurveTo(-11, 4, -10, -12); c.closePath(); c.fillStyle = '#d23c36'; c.fill(); c.lineWidth = 2; c.strokeStyle = INK; c.stroke(); }
  c.restore();
}
// Bir makaranın camı. e: kol çekileli kaç saniye oldu, stop: durduğu an
function reel(ctx, { x, y, w, h }, stop, e, i, cell) {
  const n = STRIP.length, left = STOPS[i] - e, at = left > 0 ? stop - left * 24 : stop + (left > -0.3 ? sin(-left * 21) * 0.13 * (1 + left / 0.3) : 0), blur = left > 0.12;
  const sheet = stamp(ctx, `makara|${cell}|${blur ? 1 : 0}`, w, cell * n, (c) => { STRIP.forEach((s, k) => { if (blur) { c.globalAlpha = 0.3; for (const d of [-0.32, -0.12, 0.12, 0.32]) symbol(c, s, w / 2, (k + 0.5 + d) * cell, cell / 38); c.globalAlpha = 1; } else symbol(c, s, w / 2, (k + 0.5) * cell, cell / 34); }); });
  const f = sheet.height / (cell * n), mid = (((at % n) + n) % n + 0.5) * cell;
  ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip(); ctx.fillStyle = '#fbf6ea'; ctx.fillRect(x, y, w, h);
  for (const k of [-1, 0, 1]) { const top = y + h / 2 - mid + k * cell * n; if (top < y + h && top + cell * n > y) ctx.drawImage(sheet, 0, 0, sheet.width, cell * n * f, x, top, w, cell * n); }
  const g = ctx.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, 'rgba(40,14,18,.6)'); g.addColorStop(0.24, 'rgba(40,14,18,0)'); g.addColorStop(0.76, 'rgba(40,14,18,0)'); g.addColorStop(1, 'rgba(40,14,18,.6)'); ctx.fillStyle = g; ctx.fillRect(x, y, w, h); ctx.restore();
}
const since = (q, t) => (q.by || q.until > t - 1 ? REELING - (q.until - t) : 99); // kol çekileli geçen süre
const MACHINE = { x: 392, y: 14, w: 420, h: 344 }, WINDOWS = [0, 1, 2].map((i) => ({ x: 426 + i * 120, y: 92, w: 112, h: 168 }));
function paintSlots(c) {
  const m = MACHINE; panel(c, 2, 2, W - 4, H - 4, '#3a1018', { r: 24, line: 4 }); c.save(); c.beginPath(); c.roundRect(4, 4, W - 8, H - 8, 22); c.clip(); for (let r = 0; r < 10; r++) for (let k = 0; k < 28; k++) shape(c, [[k * 46 + (r % 2) * 23, r * 42 - 9], [k * 46 + (r % 2) * 23 + 6, r * 42], [k * 46 + (r % 2) * 23, r * 42 + 9], [k * 46 + (r % 2) * 23 - 6, r * 42]], 'rgba(242,194,48,.12)'); c.restore();
  shade(c, m.x + 8, m.y + 14, m.w, m.h, 0.5, 30); panel(c, m.x, m.y, m.w, m.h, VELVET, { r: 30, line: 4 }); panel(c, m.x + 10, m.y + 10, m.w - 20, m.h - 20, 'transparent', { r: 22, line: 2.5, stroke: GOLD }); panel(c, m.x + 24, 78, m.w - 48, 196, GOLD, { r: 12, line: 3.5 }); panel(c, m.x + 31, 87, m.w - 62, 178, '#1c1014', { r: 6, line: 0 });
  write(c, 'TALİH MAKİNESİ', m.x + m.w / 2, 50, 34, CREAM, { gap: 2 }); panel(c, m.x + 100, 288, m.w - 200, 50, '#17100c', { r: 14, line: 3, stroke: '#c9a24b' });
  // Ödeme tablosu
  panel(c, 878, 30, 296, 312, '#2f0f18', { r: 14, line: 3, stroke: GOLD }); write(c, 'ÜÇÜ YAN YANA', 1026, 54, 22, CREAM, { gap: 1 });
  [[0, 'Ortak ikramiye'], [2, `${PULL * 20} fiş`], [3, `${PULL * 10} fiş`], [1, `${PULL * 5} fiş`]].forEach(([s, text], i) => { for (let k = 0; k < 3; k++) symbol(c, s, 906 + k * 34, 92 + i * 47, 1.05); write(c, text, 1158, 92 + i * 47, 25, PAPER, { align: 'right' }); });
  c.fillStyle = 'rgba(242,194,48,.4)'; c.fillRect(894, 274, 264, 2); for (let k = 0; k < 2; k++) symbol(c, 0, 906 + k * 34, 304, 1.05); write(c, 'Fişin geri gelir', 1158, 306, 25, PAPER, { align: 'right' });
}

// --- zarlar ---------------------------------------------------------------------------------------------

const PIPS = { 1: [[0, 0]], 2: [[-1, -1], [1, 1]], 3: [[-1, -1], [0, 0], [1, 1]], 4: [[-1, -1], [1, -1], [-1, 1], [1, 1]], 5: [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]], 6: [[-1, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [1, 1]] };
function die(c, n, x, y, s, turn = 0) {
  c.save(); c.translate(x, y); c.rotate(turn); panel(c, -s / 2, -s / 2, s, s, '#fffdf6', { r: s * 0.2, line: max(1.5, s * 0.055) });
  for (const [a, b] of PIPS[n]) oval(c, a * s * 0.26, b * s * 0.26, s * 0.1, s * 0.1, n === 1 ? '#a32a26' : INK); c.restore();
}
// Zarlar masada: atılınca sekerek gelir. at: ortası, s: zarın boyu, run: ne kadar uzaktan geldiği
function pair(ctx, q, t, [x, y], s, run) {
  const u = q.phase === 'roll' ? clamp(1 - (q.until - t) / ROLLING) : 1, e = 1 - (1 - u) ** 2;
  for (const k of [0, 1]) {
    const far = (1 - e) * run, up = u < 1 ? abs(sin(u * PI * (2.5 + k * 0.5))) * s * 1.1 * (1 - u) : 0, px = x + (k ? 1 : -1) * s * 0.72 - far * (k ? 0.92 : 1), py = y + (k ? s * 0.12 : 0) + far * 0.12, turn = (1 - e) * (k ? 15 : -13) + (k ? 0.14 : -0.1);
    oval(ctx, px + s * 0.08, py + s * 0.5, s * 0.52, s * 0.16, 'rgba(8,20,16,.4)'); die(ctx, u < 0.93 ? 1 + (floor(t * 16) + k * 3) % 6 : q.dice[k], px, py - up, s, turn);
  }
}
function paintDice(c) {
  panel(c, 2, 2, W - 4, H - 4, '#7a2030', { r: 34, line: 4 }); panel(c, 20, 20, W - 40, H - 40, FELT, { r: 20, line: 3, stroke: GOLD }); shade(c, 22, 22, W - 44, 14, 0.35, 12);
  DICE_SPOTS.forEach((q) => { panel(c, q.x, q.y, q.w, q.h, 'rgba(8,30,24,.35)', { r: 14, line: 2.5, stroke: 'rgba(243,246,245,.7)' }); write(c, q.name, q.x + q.w / 2, q.y + 30, 33, PAPER); q.pairs.forEach(([a, b], i) => { const x = q.x + 46 + i * 83; die(c, a, x - 17, q.y + 84, 31); die(c, b, x + 17, q.y + 84, 31); }); c.fillStyle = 'rgba(243,246,245,.3)'; c.fillRect(q.x + 20, q.y + 116, q.w - 40, 2); });
}

// --- salyangozlar ------------------------------------------------------------------------------------------

const run = (q, i, t) => (q.ends && q.phase !== 'bet' ? crawl(q.seed, i, q.ends[i], t - q.start) : 0);
const COURSE = { x: 458, w: 660 }; // büyük ekranda yolun başı ve boyu
function paintRace(c) {
  panel(c, 2, 2, W - 4, H - 4, '#7a4a2e', { r: 20, line: 4 }); panel(c, 10, 6, W - 20, 34, '#2f0f18', { r: 8, line: 2.5, stroke: GOLD });
  RACE_ROWS.forEach((r, i) => {
    panel(c, r.x, r.y, 330, r.h, '#4a2418', { r: 8, line: 2.5 }); panel(c, r.x + 8, r.y + 8, 36, r.h - 16, SNAILS[i].tone, { r: 7, line: 2.5 }); write(c, i + 1, r.x + 26, r.y + r.h / 2 + 2, 27, PAPER); write(c, SNAILS[i].name, r.x + 58, r.y + r.h / 2 + 1, 27, PAPER, { align: 'left' });
    c.fillStyle = i % 2 ? '#8db56b' : '#7fa75e'; c.fillRect(r.x + 336, r.y, r.w - 336, r.h); for (let k = 0; k < 26; k++) { const x = r.x + 350 + pick(k + i * 40, 91) * 800, y = r.y + 10 + pick(k + i * 40, 92) * 34; c.strokeStyle = 'rgba(50,90,40,.45)'; c.lineWidth = 2; c.beginPath(); c.moveTo(x - 4, y - 6); c.lineTo(x, y); c.lineTo(x + 4, y - 6); c.stroke(); }
    c.lineWidth = 2.5; c.strokeStyle = INK; c.strokeRect(r.x + 336, r.y, r.w - 336, r.h);
  });
  const y = RACE_ROWS[0].y, h = RACE_ROWS[5].y + RACE_ROWS[5].h - y; c.fillStyle = PAPER; c.fillRect(COURSE.x, y, 4, h); for (let r = 0; r < 24; r++) for (let k = 0; k < 2; k++) { c.fillStyle = (r + k) % 2 ? INK : PAPER; c.fillRect(COURSE.x + COURSE.w + k * 13, y + (r * h) / 24, 13, h / 24); }
}

// --- uçurtma --------------------------------------------------------------------------------------------------

function kite(c, x, y, s, turn, now) {
  c.save(); c.translate(x, y); c.rotate(turn); c.scale(s, s); c.lineJoin = 'round';
  c.strokeStyle = INK; c.lineWidth = 2; c.beginPath(); c.moveTo(0, 34); for (let i = 1; i <= 5; i++) c.quadraticCurveTo(sin(now / 160 + i) * 9 + 6, 26 + i * 14, sin(now / 190 + i * 1.1) * 7, 34 + i * 14); c.stroke();
  for (let i = 1; i <= 5; i++) { const px = sin(now / 190 + i * 1.1) * 7, py = 34 + i * 14; shape(c, [[px - 8, py - 5], [px + 8, py + 5], [px + 8, py - 5], [px - 8, py + 5]], i % 2 ? GOLD : '#d23c36', 1.5); }
  shape(c, [[0, -32], [25, -4], [0, 34], [-25, -4]], '#d23c36', 3); shape(c, [[0, -32], [25, -4], [0, -4]], GOLD, 2); shape(c, [[0, 34], [-25, -4], [0, -4]], GOLD, 2);
  for (const k of [-7, 7]) { oval(c, k, -6, 6, 6, '#fff'); oval(c, k + 1.500, -7, 3, 3, INK); } c.restore();
}
// Gökyüzü: uçurtma yükseldikçe damlar aşağıda kalır, akşam olur. big: ekranda mı
function heaven(ctx, q, t, now, { x, y, w, h }, big) {
  const fly = q.phase === 'fly', gone = q.phase === 'pay' && q.snap > 0, m = fly ? climb(t - q.start) : gone ? q.snap : 1, up = min(1, log(m) / log(20)), drop = gone && !q.free ? clamp((t - (q.start + log(q.snap) / 0.14)) / 3) : 0;
  const tone = (k) => { const a = [[140, 198, 224], [246, 178, 128], [58, 66, 122]], n = min(1.999, k * 2), i = floor(n); return `rgb(${a[i].map((v, j) => Math.round(mix(v, a[i + 1][j], n - i))).join()})`; };
  ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip(); const g = ctx.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, tone(up)); g.addColorStop(1, tone(max(0, up - 0.28))); ctx.fillStyle = g; ctx.fillRect(x, y, w, h);
  if (up > 0.55) { ctx.globalAlpha = (up - 0.55) * 2; for (let i = 0; i < 40; i++) oval(ctx, x + pick(i, 51) * w, y + pick(i, 52) * h * 0.8, big ? 2 : 1.2, big ? 2 : 1.2, '#fff8d8'); ctx.globalAlpha = 1; }
  const s = h / 372, sink = up * h * 1.9; // damlar ve bulutlar aşağı kayar
  for (let i = 0; i < 7; i++) { const cx = x + ((pick(i, 53) * w + now * 0.008 * s * (1 + (i % 3) * 0.5)) % (w + 260 * s)) - 130 * s, cy = y + ((pick(i, 54) * 1.6 - 1.1) * h + sink * 0.7); ctx.fillStyle = 'rgba(255,255,255,.8)'; ctx.beginPath(); for (const [a, b, r] of [[-38, 6, 22], [0, -4, 32], [38, 6, 24]]) { ctx.moveTo(cx + (a + r) * s, cy + b * s); ctx.ellipse(cx + a * s, cy + b * s, r * s, r * 0.7 * s, 0, 0, TAU); } ctx.fill(); }
  for (let i = 0; i < 12; i++) { const rw = (90 + pick(i, 55) * 50) * s, rh = (50 + pick(i, 56) * 60) * s, rx = x + (i * 108 - 20) * s * (w / h / 3.24), ry = y + h + sink - rh; ctx.fillStyle = ['#e6cfa8', '#d9b99a', '#efe2c0'][i % 3]; ctx.fillRect(rx, ry, rw, rh); shape(ctx, [[rx - 8 * s, ry], [rx + rw / 2, ry - 30 * s], [rx + rw + 8 * s, ry]], '#c4623e', big ? 3 : 1.5); ctx.fillStyle = '#5f7f8f'; ctx.fillRect(rx + rw * 0.2, ry + 14 * s, 14 * s, 18 * s); ctx.fillRect(rx + rw * 0.6, ry + 14 * s, 14 * s, 18 * s); }
  // İp ve uçurtma: kopunca savrulup gider
  const hx = x + w * 0.2, hy = y + h + 6, sway = sin(now / 620) * 12 * s, kx = x + w * mix(0.3, 0.52, min(1, up * 3)) + sway + drop * w * 0.42, ky = y + h * mix(0.74, 0.3, min(1, up * 3.2)) + sin(now / 480) * 7 * s - drop * h * 0.55, size = s * (big ? 1.5 : 2), taut = !gone || q.free;
  ctx.strokeStyle = big ? 'rgba(28,36,48,.85)' : INK; ctx.lineWidth = big ? 2 : 1.2; ctx.beginPath(); if (taut) { ctx.moveTo(hx, hy); ctx.quadraticCurveTo(mix(hx, kx, 0.55), mix(hy, ky, 0.3) + 22 * s, kx, ky); } else { ctx.moveTo(hx, hy); ctx.quadraticCurveTo(hx + 80 * s, hy - 90 * s * (1 - drop), hx + 150 * s, hy - 20 * s); ctx.moveTo(kx, ky); ctx.quadraticCurveTo(kx - 26 * s, ky + 50 * s, kx - 60 * s + sin(now / 130) * 16 * s, ky + 90 * s); } ctx.stroke();
  kite(ctx, kx, ky, size, 0.34 + sin(now / 540) * 0.12 + drop * 5, now); ctx.restore();
  return m;
}

export class Games {
  constructor(view) { this.view = view; this.far = new Map(); this.near = new Map(); }

  // --- salondaki küçük hâlleri ---------------------------------------------------------------

  room(now, hall) {
    const { view } = this, { ctx } = view, { poker, slots, dice, race, kite: sky } = hall.luck, { t } = hall;
    dealt(ctx, poker, this.far, now, POKER, FAR);
    poker.seats.forEach((q, n) => { if (q?.bet && poker.phase === 'bet') chips(ctx, POKER.x + FAR.bets[n][0], POKER.y + FAR.bets[n][1], q.bet, toneFor(hall, q.id), { k: 0.6, text: false }); });
    const pot = poker.pot - poker.seats.reduce((s, q) => s + (q?.bet ?? 0), 0); if (poker.phase === 'bet' && pot > 0) chips(ctx, POKER.x + FAR.pot[0], POKER.y + FAR.pot[1], pot, GOLD, { k: 0.75, text: false });
    // Makineler ve ortak ikramiye
    slots.list.forEach((q, i) => { const e = since(q, t), r = REELS[i], m = SLOTS[i]; for (let k = 0; k < 3; k++) reel(ctx, { ...r, x: r.x + k * r.gap }, q.stops[k], e, k, 21); lever(ctx, m.x + m.w + 5, m.y - 8, 0.42, e); });
    const p = PRIZE; ctx.drawImage(stamp(ctx, `ikramiye|${slots.pool}`, p.w, p.h, (c) => write(c, `ORTAK İKRAMİYE  ${slots.pool}`, p.w / 2, p.h / 2 + 1, 19, '#ffc65c', { gap: 2 })), p.x, p.y, p.w, p.h);
    // Barbut
    const b = BARBUT, side = [0, 0]; for (const q of dice.bets) { const n = side[q.n]++; chips(ctx, b.x + (q.n ? b.w - 66 : 30) + (n % 3) * 18, b.y + 50 + floor(n / 3) * 14, q.sum, toneFor(hall, q.id), { k: 0.55, text: false }); }
    pair(ctx, dice, t, [b.x + b.w / 2, b.y + 46], 21, 78);
    // Salyangozlar
    SNAILS.forEach((q, i) => { const { x, y, w, h } = LANES, at = run(race, i, t); ctx.save(); ctx.translate(x + 44 + at * (w - 70), y + i * h + h - 2); ctx.scale(0.56, 0.56); snail(ctx, q.tone, race.phase === 'run' ? t * 1.6 + i * 0.3 : 0); ctx.restore(); });
    race.bets.forEach((q, i) => chips(ctx, LANES.x + 14 + (i % 2) * 14, LANES.y + (q.n + 0.55) * LANES.h, q.sum, toneFor(hall, q.id), { k: 0.4, text: false }));
    // Gökyüzü
    const s = SKYBOX, m = heaven(ctx, sky, t, now, s, false), over = sky.phase === 'pay';
    if (sky.phase !== 'bet') outlined(ctx, times(m), s.x + s.w * 0.8, s.y + 40, 38, over && !sky.free ? BAD : PAPER); else if (sky.until) outlined(ctx, `Kalkışa ${seconds(sky.until, t)}`, s.x + s.w * 0.8, s.y + 40, 27, PAPER);
  }

  // --- büyük ekranlar --------------------------------------------------------------------------------

  back(ctx, key, paint) { ctx.drawImage(stamp(ctx, `ekran|${key}`, W, H, paint), 0, 0, W, H); }

  poker(ctx, now, hall, { me }) {
    const q = hall.luck.poker, { view } = this, { t } = hall, face = view.gangs.croupier.c, at = ([x, y]) => [PC.x + x, PC.y + y], mine = q.seats.findIndex((s) => s?.id === me);
    ctx.save(); ctx.translate(W / 2, 33); ctx.scale(1.25, 1.25); ctx.translate(-face.fans[0].x, -face.fans[0].y); face.draw(ctx, { ...view.figure, seen: [-9999, -9999, 9999, 9999], over: null }); ctx.restore(); // kâğıdı dağıtan
    this.back(ctx, 'poker', paintPoker);
    q.seats.forEach((s, n) => {
      const [x, y] = at(NEAR.hands[n]);
      if (!s) { ctx.setLineDash([7, 6]); ctx.lineWidth = 2.5; ctx.strokeStyle = 'rgba(243,246,245,.3)'; ctx.beginPath(); ctx.roundRect(x - 44, y - 32, 88, 64, 8); ctx.stroke(); ctx.setLineDash([]); write(ctx, 'Boş', x, y + 1, 21, 'rgba(243,246,245,.45)', { weight: 600 }); return; }
      if (q.turn === n) { const k = clamp((q.until - t) / TURN); ctx.fillStyle = `rgba(255,226,120,${0.2 + 0.09 * sin(now / 200)})`; ctx.beginPath(); ctx.roundRect(x - 68, y - 46, 136, 124, 14); ctx.fill(); ctx.fillStyle = k < 0.25 ? '#ff9a8c' : '#ffe27a'; ctx.fillRect(x - 60, y + 70, 120 * k, 4); }
    });
    dealt(ctx, q, this.near, now, PC, NEAR, mine);
    q.seats.forEach((s, n) => {
      if (!s) return;
      const [x, y] = at(NEAR.hands[n]), isMe = n === mine, left = s.id < 0 ? s.chips : hall.luck.purse.get(s.id)?.chips ?? 0, dim = s.state === 'fold' ? 0.55 : 1, won = q.phase === 'show' && s.won > 0;
      ctx.globalAlpha = dim; panel(ctx, x - 74, y + 36, 148, 28, won ? '#1f6b4f' : '#2f0f18', { r: 14, line: 2.5, stroke: isMe ? '#ffe27a' : GOLD }); write(ctx, (isMe ? 'Sen' : nameFor(hall, s.id)).slice(0, 12), x - 63, y + 51, 19, isMe ? '#ffe27a' : PAPER, { align: 'left', weight: 700 }); write(ctx, left, x + 63, y + 51, 21, CREAM, { align: 'right' }); ctx.globalAlpha = 1;
      if (q.button === n) { const bx = x + (n < 3 ? 86 : -86); oval(ctx, bx, y + 50, 12, 12, INK); oval(ctx, bx, y + 50, 10, 10, '#fffdf6'); write(ctx, 'D', bx, y + 51, 16, INK); }
      const say = q.phase === 'show' ? (s.won ? `${s.hand !== null && s.hand !== undefined ? `${HANDS[s.hand]}, ` : ''}${s.won > 0 ? '+' : ''}${s.won}` : s.hand !== null && s.hand !== undefined ? HANDS[s.hand] : '') : s.act;
      if (say) outlined(ctx, say, x, s.cards.length && (isMe || s.state !== 'fold') ? y - (isMe ? 55 : 45) : y + 18, 21, q.phase === 'show' ? (s.won > 0 ? GOOD : s.won < 0 ? BAD : PAPER) : s.state === 'fold' ? '#c9d2d0' : PAPER);
      if (s.bet && q.phase === 'bet') chips(ctx, ...at(NEAR.bets[n]), s.bet, toneFor(hall, s.id), { k: 1 });
    });
    // Ortadaki pot ve sıradaki iş
    if (q.phase !== 'wait') { const [x, y] = at(NEAR.pot); outlined(ctx, `Ortada ${q.pot}`, x, y, 28, CREAM); const my = q.seats[mine]; if (my?.cards.length && my.state !== 'fold' && q.board.length > 2 && q.phase === 'bet') write(ctx, `Elin: ${HANDS[handOf(strength([...my.cards, ...q.board]))]}`, PC.x, 88, 21, 'rgba(243,246,245,.8)', { weight: 700 }); }
    else { const n = q.seats.filter(Boolean).length; panel(ctx, PC.x - 190, PC.y - 62, 380, 44, '#2f0f18', { r: 10, line: 3, stroke: GOLD }); write(ctx, q.until ? `Yeni el: ${seconds(q.until, t)}` : n > 1 ? 'Fişi biten beklenmez, birazdan başlar' : 'Masaya biri daha otursun', PC.x, PC.y - 39, 25, CREAM); }
  }

  slots(ctx, now, hall, { k }) {
    const { slots: s } = hall.luck, q = s.list[k], e = since(q, hall.t), m = MACHINE, won = !q.by && q.won;
    this.back(ctx, 'makine', paintSlots);
    WINDOWS.forEach((w, i) => reel(ctx, w, q.stops[i], e, i, 76));
    ctx.strokeStyle = won ? `rgba(255,90,60,${0.6 + 0.4 * sin(now / 90)})` : 'rgba(163,42,38,.55)'; ctx.lineWidth = won ? 6 : 3; ctx.beginPath(); ctx.moveTo(m.x + 28, 176); ctx.lineTo(m.x + m.w - 28, 176); ctx.stroke();
    for (let i = 0; i < 12; i++) { const on = q.by ? (floor(now / 90) + i) % 3 === 0 : won ? floor(now / 160) % 2 === 0 : i % 2 === 0; for (const x of [m.x + 17, m.x + m.w - 17]) oval(ctx, x, 84 + i * 16.500, 4.500, 4.500, on ? '#ffe27a' : '#7a3a20'); }
    lever(ctx, m.x + m.w + 18, 188, 1.5, e);
    outlined(ctx, q.by ? '...' : won ? `+${q.won}` : e < 90 ? 'Boş geçti' : `${PULL} fiş`, m.x + m.w / 2, 314, won ? 42 : 29, won ? GOOD : PAPER);
    panel(ctx, 30, 74, 316, 204, '#2f0f18', { r: 14, line: 3.5, stroke: GOLD }); write(ctx, 'ORTAK İKRAMİYE', 188, 108, 27, CREAM, { gap: 1.5 }); outlined(ctx, s.pool, 188, 172, 84, '#ffc65c'); write(ctx, 'Boş geçen her kol büyütür', 188, 236, 22, PAPER, { weight: 600 });
  }

  dice(ctx, now, hall, { hover }) {
    const q = hall.luck.dice, { t } = hall, v = q.phase === 'pay' ? verdict(...q.dice) : 0, name = nameFor(hall, q.by) || 'Krupiye', left = seconds(q.until, t);
    this.back(ctx, 'barbut', paintDice);
    DICE_SPOTS.forEach((s, n) => { const won = v && (v > 0) === (n === 0); if ((hover === n && q.phase === 'bet') || won) { ctx.strokeStyle = '#ffe27a'; ctx.globalAlpha = won ? 0.6 + 0.4 * sin(now / 120) : 1; ctx.lineWidth = 6; ctx.beginPath(); ctx.roundRect(s.x, s.y, s.w, s.h, 14); ctx.stroke(); ctx.globalAlpha = 1; }
      const list = q.bets.filter((b) => b.n === n), gap = min(74, (s.w - 60) / max(1, list.length)); list.forEach((b, i) => { const x = s.x + s.w / 2 + (i - (list.length - 1) / 2) * gap; ctx.globalAlpha = v && !won ? 0.4 : 1; chips(ctx, x, s.y + 190, b.sum, toneFor(hall, b.id), { k: 1.25 }); outlined(ctx, nameFor(hall, b.id).slice(0, 9), x, s.y + 224, 18); ctx.globalAlpha = 1; }); if (!list.length) write(ctx, 'Tıkla, fişin buraya konur', s.x + s.w / 2, s.y + 188, 21, 'rgba(243,246,245,.5)', { weight: 600 }); });
    const text = q.phase === 'bet' ? (q.until ? `Bahisler açık: ${left}` : 'Bahis bekleniyor') : q.phase === 'hold' ? `Zar ${name} elinde` : q.phase === 'roll' ? 'Zarlar yuvarlanıyor' : v > 0 ? 'Atan kazandı' : 'Atan kaybetti';
    panel(ctx, W / 2 - 200, 32, 400, 42, '#2f0f18', { r: 10, line: 3, stroke: GOLD }); write(ctx, text, W / 2, 54, 26, v ? (v > 0 ? GOOD : BAD) : q.phase === 'bet' && q.until && left < 6 ? BAD : CREAM);
    pair(ctx, q, t, [W / 2, 178], 82, 330);
    const again = q.phase === 'hold' && !verdict(...q.dice) && this.rolled; if (again) outlined(ctx, 'Bir daha atılır', W / 2, 262, 26, PAPER); this.rolled = q.phase !== 'bet' && (this.rolled || q.phase === 'roll');
    write(ctx, 'Son atışlar', W / 2, 296, 19, 'rgba(243,246,245,.6)', { weight: 600 }); q.last.forEach((r, i) => { const x = W / 2 + (i - (q.last.length - 1) / 2) * 34; oval(ctx, x, 322, 12, 12, INK); oval(ctx, x, 322, 10, 10, r > 0 ? '#2f8a5f' : '#a32a26'); write(ctx, r > 0 ? '+' : '-', x, 322, 20, PAPER); });
  }

  race(ctx, now, hall, { hover }) {
    const q = hall.luck.race, { t } = hall, left = seconds(q.until, t), won = q.phase === 'pay' ? q.last[0] : -1;
    this.back(ctx, 'yarış', paintRace);
    const spots = SNAILS.map((_, i) => run(q, i, t)), lead = q.phase === 'run' ? spots.indexOf(max(...spots)) : -1;
    write(ctx, q.phase === 'bet' ? (q.until ? `Bahisler açık: ${left}` : 'Bir salyangoza tıkla, fişin ona konur') : q.phase === 'run' ? (t - q.start < 2 ? 'Yarış başladı' : `Önde ${SNAILS[lead].name}`) : `${SNAILS[won].name} kazandı`, 28, 24, 25, won >= 0 ? GOOD : q.phase === 'bet' && q.until && left < 6 ? BAD : CREAM, { align: 'left' });
    if (q.last.length) { write(ctx, 'Son kazananlar', W - 30 - q.last.length * 32, 24, 19, 'rgba(243,246,245,.65)', { align: 'right', weight: 600 }); q.last.forEach((n, i) => { const x = W - 34 - i * 32; panel(ctx, x - 13, 11, 26, 25, SNAILS[n].tone, { r: 5, line: 2 }); write(ctx, n + 1, x, 25, 19, PAPER); }); }
    RACE_ROWS.forEach((r, i) => {
      if ((hover === i && q.phase === 'bet') || i === won) { ctx.fillStyle = `rgba(255,226,120,${i === won ? 0.3 + 0.12 * sin(now / 130) : 0.24})`; ctx.fillRect(r.x, r.y, r.w, r.h); ctx.strokeStyle = '#ffe27a'; ctx.lineWidth = 4; ctx.strokeRect(r.x + 1, r.y + 1, r.w - 2, r.h - 2); }
      write(ctx, `${q.odds[i].toLocaleString('tr')} kat`, r.x + 318, r.y + r.h / 2 + 1, 25, CREAM, { align: 'right' });
      ctx.save(); ctx.translate(COURSE.x + spots[i] * COURSE.w, r.y + r.h - 6); ctx.scale(1.12, 1.12); snail(ctx, SNAILS[i].tone, q.phase === 'run' ? t * 1.6 + i * 0.3 : 0, i + 1); ctx.restore();
      q.bets.filter((b) => b.n === i).forEach((b, k) => { ctx.globalAlpha = won >= 0 && won !== i ? 0.4 : 1; chips(ctx, r.x + 356 + k * 26, r.y + r.h / 2 + 12, b.sum, toneFor(hall, b.id), { k: 0.9 }); ctx.globalAlpha = 1; });
    });
  }

  kite(ctx, now, hall) {
    const q = hall.luck.kite, { t } = hall, left = seconds(q.until, t), box = { x: 6, y: 6, w: W - 12, h: H - 12 };
    ctx.save(); ctx.beginPath(); ctx.roundRect(6, 6, W - 12, H - 12, 22); ctx.clip(); const m = heaven(ctx, q, t, now, box, true); ctx.restore();
    ctx.beginPath(); ctx.roundRect(6, 6, W - 12, H - 12, 22); ctx.lineWidth = 12; ctx.strokeStyle = INK; ctx.stroke(); ctx.lineWidth = 6; ctx.strokeStyle = GOLD; ctx.stroke();
    if (q.phase === 'bet') outlined(ctx, q.until ? `Kalkışa ${left}` : 'Fişini koy, uçurtma kalksın', 200, 60, 34, CREAM); else { outlined(ctx, times(m), 190, 82, 88, q.phase === 'pay' ? BAD : PAPER); if (q.phase === 'pay') outlined(ctx, q.free ? 'Burada kopacaktı' : 'İp koptu', 190, 146, 34, q.free ? CREAM : BAD); }
    // Kim ne koydu, kaçta çekti
    panel(ctx, 878, 22, 302, 254, 'rgba(47,15,24,.88)', { r: 14, line: 3, stroke: GOLD }); if (!q.bets.length) write(ctx, 'Kimsenin fişi yok', 1029, 148, 23, 'rgba(243,246,245,.6)', { weight: 600 });
    q.bets.slice(0, 8).forEach((b, i) => { const y = 42 + i * 29.500, lost = q.phase === 'pay' && !b.out; oval(ctx, 900, y, 8, 8, toneFor(hall, b.id)); write(ctx, nameFor(hall, b.id).slice(0, 11), 916, y + 1, 22, lost ? BAD : PAPER, { align: 'left', weight: 700 }); write(ctx, b.out ? `+${floor(b.sum * b.out) - b.sum}` : lost ? `-${b.sum}` : b.sum, 1166, y + 1, 23, b.out ? GOOD : lost ? BAD : CREAM, { align: 'right' }); if (b.out) write(ctx, times(b.out), 1104, y + 1, 21, GOOD, { align: 'right', weight: 600 }); });
    if (q.last.length) { panel(ctx, 878, 288, 302, 56, 'rgba(47,15,24,.88)', { r: 14, line: 3, stroke: GOLD }); q.last.slice(0, 5).forEach((r, i) => write(ctx, times(r), 1166 - i * 58, 317, 21, r >= 3 ? GOOD : r < 1.5 ? BAD : PAPER, { align: 'right' })); }
  }
}
// Makinenin kolu: çekilince iner. (x, y) mafsalı
function lever(ctx, x, y, s, e) {
  const u = e < 0.7 ? sin(clamp(e / 0.7) * PI) : 0, a = -PI / 2 + 0.28 + u * 1.9, tx = x + cos(a) * 58 * s, ty = y + sin(a) * 58 * s;
  panel(ctx, x - 9 * s, y - 13 * s, 18 * s, 26 * s, '#c9a24b', { r: 5 * s, line: max(1.5, 2.5 * s) }); ctx.lineCap = 'round'; for (const [tone, w] of [[INK, 11], ['#d8dde2', 6]]) { ctx.strokeStyle = tone; ctx.lineWidth = w * s; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(tx, ty); ctx.stroke(); } ctx.lineCap = 'butt'; oval(ctx, tx, ty, 14 * s, 14 * s, INK); oval(ctx, tx, ty, 11 * s, 11 * s, '#d23c36'); oval(ctx, tx - 3 * s, ty - 4 * s, 3.500 * s, 3 * s, 'rgba(255,255,255,.7)');
}
