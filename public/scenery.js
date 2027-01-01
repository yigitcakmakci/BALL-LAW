// SUMO'nun çevresi: her arena biçiminin kendi mekânı var. Hepsi dünya koordinatında, arenanın altına çizilir.
//   disc: şenlik alanı, ring: çay bahçesi, twin: Boğaz, spin: lunapark
import { isles, round } from './panayir/carry.js';
import { HOLE, seals } from './shapes.js';

const PAPER = '#f3f6f5', INK = '#1c2430', GOLD = '#e3b400';
const TAU = Math.PI * 2;
const PARTY = ['#f8dc6b', '#f5b5c6', '#f3f6f5', '#7fd0c0', '#f08a5d'];
const { sin, cos, abs, min, max, floor } = Math;

export const SLOGANS = {
  disc: ['İT GİTSİN', 'ÖNDEKİ OTURSUN', 'İTİRAZIM VAR', 'ÇEKİRDEK BİTTİ', 'HAKEM UYUMA', 'ANNE BURADAYIM'],
  ring: ['ÇAY NEREDE', 'DELİĞE DİKKAT', 'BİZ KİMİ TUTUYOZ', 'BİR DEMLİK', 'GEÇEN SENE İYİYDİ'],
  twin: ['KARŞIYA GEÇ', 'KÖPRÜ KAPALI', 'TUVALET NEREDE', 'DENİZE DÜŞEN', 'YÜZME BİLMİYO'],
  spin: ['BAŞIM DÖNDÜ', 'BİR TUR DAHA', 'MİDEM BULANDI', 'DURDURUN ŞUNU'],
};

// Seyircinin yeri. Arena küçüldükçe tribün de yaklaşır.
export function seatOf(shape, R) {
  // Alttakilerin havadaki kolları arenaya taşmasın diye orada biraz daha geride durulur
  const off = (a, f) => 46 + 32 * max(0, sin(a)) + f.row * 46 + (f.banner ? 20 + 26 * max(0, sin(a)) : 0);
  if (shape === 'twin') {
    const [, [x, r]] = seals(shape, max(R, 330));
    return (f) => {
      const side = f.i % 2 ? 1 : -1, a = (f.seat * 2 - 1) * Math.PI * 0.74, d = r + off(a, f) + 10;
      return [side * (x + cos(a) * d), sin(a) * d];
    };
  }
  const r = max(R, 250);
  return (f) => { const a = f.seat * TAU, d = r + off(a, f); return [cos(a) * d, sin(a) * d]; };
}

// Düşenlerin taşındığı yol: ön sıradakilerin yeri
export function laneOf(shape, R) {
  const off = (a) => 46 + 32 * max(0, sin(a));
  if (shape !== 'twin') return round(max(R, 250), off);
  const [, [x, r]] = seals(shape, max(R, 330));
  return isles(x, r + 10, off);
}

// o: { shape, R, now (sn), seen: [x0, y0, x1, y1], angle, heat }
export function drawGround(ctx, o) {
  const [x0, y0, x1, y1] = o.seen;
  const fill = (color) => { ctx.fillStyle = color; ctx.fillRect(x0, y0, x1 - x0, y1 - y0); };
  ({ disc: fair, ring: teaGarden, twin: strait, spin: funfair })[o.shape](ctx, o, fill);
}

// Köşelerdeki eşyaların yeri: görünen alanın köşeleri, ama tribünün dışında kalacak kadar uzakta
function corners({ seen: [x0, y0, x1, y1], base }, inset = 105) {
  return [[x0, y0, 1, 1], [x1, y0, -1, 1], [x0, y1, 1, -1], [x1, y1, -1, -1]].map(([x, y, sx, sy]) => {
    let px = x + sx * inset, py = y + sy * inset;
    const d = Math.hypot(px, py), far = base + 250;
    if (d < far) { px *= far / d; py *= far / d; }
    return [px, py];
  });
}

function rays(ctx, n, turn, r, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  for (let i = 0; i < n; i++) { const a = turn + (i / n) * TAU; ctx.moveTo(0, 0); ctx.arc(0, 0, r, a, a + TAU / n / 2); }
  ctx.fill();
}

// Üçgen bayraklı ip: iki nokta arasında sarkar
export function bunting(ctx, ax, ay, bx, by, sag, now, k = 0) {
  const n = max(4, floor(Math.hypot(bx - ax, by - ay) / 52)), at = (t) => [ax + (bx - ax) * t, ay + (by - ay) * t + sin(t * Math.PI) * sag];
  ctx.strokeStyle = 'rgba(243,246,245,.8)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  for (let i = 0; i <= n; i++) ctx[i ? 'lineTo' : 'moveTo'](...at(i / n));
  ctx.stroke();
  for (let i = 0; i < n; i++) {
    const [x, y] = at((i + 0.5) / n), w = sin(now * 2.2 + i * 0.9 + k) * 5;
    ctx.fillStyle = PARTY[(i + k) % PARTY.length];
    ctx.beginPath(); ctx.moveTo(x - 17, y - 2); ctx.lineTo(x + 17, y - 2); ctx.lineTo(x + w, y + 34); ctx.fill();
  }
}

export function balloons(ctx, x, y, now, k) {
  [[-30, -20, 0], [26, -34, 1], [0, -74, 2]].forEach(([dx, dy, i]) => {
    const bx = x + dx + sin(now * 0.9 + i + k) * 6, by = y + dy + cos(now * 0.7 + i * 2 + k) * 5;
    ctx.strokeStyle = 'rgba(243,246,245,.7)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(bx, by + 28); ctx.quadraticCurveTo(x + dx * 0.2, y + 30, x, y + 86); ctx.stroke();
    ctx.fillStyle = PARTY[(i + k) % PARTY.length];
    ctx.beginPath(); ctx.ellipse(bx, by, 25, 30, 0, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.moveTo(bx - 6, by + 36); ctx.lineTo(bx + 6, by + 36); ctx.lineTo(bx, by + 27); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.55)';
    ctx.beginPath(); ctx.ellipse(bx - 9, by - 11, 5, 8, 0.5, 0, TAU); ctx.fill();
  });
}

// --- şenlik alanı ----------------------------------------------------------------------

function fair(ctx, o, fill) {
  const { now, base } = o, [x0, y0, x1, y1] = o.seen;
  fill('#1c7a5f');
  rays(ctx, 16, now * 0.02, 2600, '#228a6b');
  ctx.fillStyle = '#17644f';
  ctx.beginPath(); ctx.arc(0, 0, o.R + 150, 0, TAU); ctx.fill();
  const top = y0 + 26;
  bunting(ctx, x0 - 20, top, 0, top + 6, 74, now);
  bunting(ctx, 0, top + 6, x1 + 20, top, 74, now, 2);
  const [, , c, d] = corners(o);
  balloons(ctx, c[0], c[1] - 30, now, 0);
  balloons(ctx, d[0], d[1] - 30, now, 3);
  drum(ctx, corners(o, 190)[2][0] + 60, y1 - 70, now, o.heat);
}

function drum(ctx, x, y, now, heat) {
  const hit = heat > 0.25 ? max(0, sin(now * (7 + heat * 6))) : 0;
  ctx.fillStyle = '#7d2f36'; ctx.fillRect(x - 48, y - 14, 96, 50);
  ctx.strokeStyle = GOLD; ctx.lineWidth = 4;
  ctx.beginPath(); for (let i = 0; i <= 6; i++) ctx[i ? 'lineTo' : 'moveTo'](x - 48 + i * 16, y + (i % 2 ? 34 : -8)); ctx.stroke();
  ctx.fillStyle = PAPER; ctx.beginPath(); ctx.ellipse(x, y - 14, 48, 15 - hit * 3, 0, 0, TAU); ctx.fill();
  ctx.strokeStyle = '#8a5a34'; ctx.lineWidth = 7; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(x + 6, y - 18 - 26 * (1 - hit)); ctx.lineTo(x + 50, y - 62); ctx.moveTo(x - 10, y - 20 - 26 * hit); ctx.lineTo(x - 52, y - 60); ctx.stroke();
  ctx.lineCap = 'butt';
}

// --- çay bahçesi -------------------------------------------------------------------------

function teaGarden(ctx, o, fill) {
  const { now } = o, [x0, y0, x1, y1] = o.seen;
  fill('#b8403f');
  ctx.fillStyle = 'rgba(243,246,245,.16)'; // pötikare örtü
  for (let x = floor(x0 / 160) * 160; x < x1; x += 160) ctx.fillRect(x, y0, 80, y1 - y0);
  for (let y = floor(y0 / 160) * 160; y < y1; y += 160) ctx.fillRect(x0, y, x1 - x0, 80);
  ctx.fillStyle = 'rgba(90,20,28,.45)';
  ctx.beginPath(); ctx.arc(0, 0, o.R + 150, 0, TAU); ctx.fill();
  const [, , c, d] = corners(o), side = x1 - 190;
  simit(ctx, ...c, 1.9); tea(ctx, ...d, now + 2);
  if (side > o.base + 280) { simit(ctx, side - 20, 40, 0.4); tea(ctx, 30 - side, 130, now); }
  // Ortadaki delik koca bir çay bardağıdır
  const r = HOLE * o.R + 4;
  ctx.fillStyle = '#5a1a10'; ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.fill();
  ctx.fillStyle = '#8f3315'; ctx.beginPath(); ctx.arc(0, r * 0.14, r * 0.92, 0, TAU); ctx.fill();
  ctx.strokeStyle = 'rgba(255,196,140,.5)'; ctx.lineWidth = 4;
  for (const k of [0, 0.5]) { const f = (now * 0.25 + k) % 1; ctx.globalAlpha = 1 - f; ctx.beginPath(); ctx.arc(0, r * 0.14, r * 0.8 * f, 0, TAU); ctx.stroke(); }
  ctx.globalAlpha = 1;
}

function tea(ctx, x, y, now) {
  ctx.fillStyle = 'rgba(60,10,16,.35)'; ctx.beginPath(); ctx.arc(x + 5, y + 10, 78, 0, TAU); ctx.fill();
  ctx.fillStyle = PAPER; ctx.beginPath(); ctx.arc(x, y, 76, 0, TAU); ctx.fill();
  ctx.strokeStyle = '#c92a2a'; ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(x, y, 66, 0, TAU); ctx.stroke();
  ctx.fillStyle = '#d5dedc'; ctx.beginPath(); ctx.arc(x, y, 45, 0, TAU); ctx.fill();
  ctx.fillStyle = '#a63a12'; ctx.beginPath(); ctx.arc(x, y, 38, 0, TAU); ctx.fill();
  ctx.fillStyle = '#c9572a'; ctx.beginPath(); ctx.ellipse(x - 12, y - 14, 14, 8, -0.6, 0, TAU); ctx.fill();
  ctx.fillStyle = PAPER; ctx.save(); ctx.translate(x + 58, y + 26); ctx.rotate(0.5); ctx.fillRect(-11, -11, 22, 22); ctx.restore();
  ctx.strokeStyle = 'rgba(255,255,255,.5)'; ctx.lineWidth = 7; ctx.lineCap = 'round';
  for (const k of [-13, 13]) {
    ctx.beginPath();
    for (let i = 0; i <= 8; i++) ctx[i ? 'lineTo' : 'moveTo'](x + k + sin(i * 0.8 - now * 2.4 + k) * 7, y - 20 - i * 9);
    ctx.stroke();
  }
  ctx.lineCap = 'butt';
}

function simit(ctx, x, y, turn) {
  ctx.lineWidth = 34;
  ctx.strokeStyle = 'rgba(60,10,16,.35)'; ctx.beginPath(); ctx.arc(x + 4, y + 9, 52, 0, TAU); ctx.stroke();
  ctx.strokeStyle = '#b8712c'; ctx.beginPath(); ctx.arc(x, y, 52, 0, TAU); ctx.stroke();
  ctx.lineWidth = 12; ctx.strokeStyle = '#d1914a'; ctx.beginPath(); ctx.arc(x - 2, y - 4, 52, 0, TAU); ctx.stroke();
  ctx.fillStyle = '#f7e3b5';
  ctx.beginPath();
  for (let i = 0; i < 34; i++) { const a = turn + i * 2.4, r = 41 + ((i * 7) % 23), px = x + cos(a) * r, py = y + sin(a) * r; ctx.moveTo(px + 3.4, py); ctx.arc(px, py, 3.4, 0, TAU); }
  ctx.fill();
}

// --- Boğaz -------------------------------------------------------------------------------

function strait(ctx, o, fill) {
  const { now, R } = o, [x0, y0, x1, y1] = o.seen;
  fill('#1f7a9c');
  ctx.strokeStyle = '#3f9dbd'; ctx.lineWidth = 5; ctx.lineCap = 'round';
  ctx.beginPath();
  for (let r = floor(y0 / 92); r < y1 / 92; r++) {
    for (let c = floor(x0 / 170); c < x1 / 170; c++) {
      const x = c * 170 + (r % 2 ? 85 : 0) + sin(now * 0.7 + r) * 16, y = r * 92 + sin(now * 1.3 + c * 2 + r) * 5;
      ctx.moveTo(x, y); ctx.quadraticCurveTo(x + 13, y - 13, x + 26, y); ctx.quadraticCurveTo(x + 39, y - 13, x + 52, y);
    }
  }
  ctx.stroke();
  ctx.lineCap = 'butt';
  tower(ctx, 0, max(y0 + 210, -R * 0.44 - 160));
  // Vapur alt taraftan geçer
  const span = x1 - x0 + 500, x = x0 - 250 + ((now * 38) % span);
  ferry(ctx, x, min(y1 - 95, R * 0.44 + 260) + sin(now * 1.4) * 4, now);
  gulls(ctx, now, o);
}

function tower(ctx, x, y) {
  ctx.fillStyle = '#165f7b'; ctx.beginPath(); ctx.ellipse(x, y + 72, 106, 26, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = '#8a8f86'; ctx.beginPath(); ctx.ellipse(x, y + 62, 90, 22, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = PAPER; ctx.fillRect(x - 62, y + 18, 124, 44); ctx.fillRect(x - 21, y - 62, 42, 90);
  ctx.fillStyle = '#c94f3d'; ctx.beginPath(); ctx.moveTo(x - 70, y + 20); ctx.lineTo(x + 70, y + 20); ctx.lineTo(x + 50, y + 2); ctx.lineTo(x - 50, y + 2); ctx.fill();
  ctx.fillStyle = PAPER; ctx.fillRect(x - 21, y - 40, 42, 50);
  ctx.fillStyle = '#4a5a66'; ctx.beginPath(); ctx.moveTo(x - 28, y - 60); ctx.lineTo(x + 28, y - 60); ctx.lineTo(x, y - 106); ctx.fill();
  ctx.fillStyle = INK; for (const k of [-38, 0, 38]) ctx.fillRect(x + k - 6, y + 32, 12, 18); ctx.fillRect(x - 5, y - 44, 10, 16);
  ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x, y - 104); ctx.lineTo(x, y - 134); ctx.stroke();
  ctx.fillStyle = '#c92a2a'; ctx.fillRect(x, y - 134, 24, 15);
}

function ferry(ctx, x, y, now) {
  ctx.fillStyle = 'rgba(243,246,245,.45)'; ctx.beginPath(); ctx.ellipse(x - 130, y + 34, 70, 8, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = PAPER; ctx.fillRect(x - 92, y - 24, 176, 34); ctx.fillRect(x - 62, y - 48, 112, 26);
  ctx.fillStyle = INK; for (let i = 0; i < 8; i++) ctx.fillRect(x - 80 + i * 20, y - 15, 11, 11);
  ctx.fillStyle = '#243447'; ctx.beginPath(); ctx.moveTo(x - 118, y + 8); ctx.lineTo(x + 126, y + 8); ctx.lineTo(x + 100, y + 38); ctx.lineTo(x - 104, y + 38); ctx.fill();
  ctx.fillStyle = GOLD; ctx.fillRect(x - 14, y - 82, 28, 36); ctx.fillStyle = INK; ctx.fillRect(x - 14, y - 88, 28, 9);
  for (let i = 0; i < 4; i++) { const f = (now * 0.4 + i / 4) % 1; ctx.globalAlpha = 0.5 * (1 - f); ctx.fillStyle = PAPER; ctx.beginPath(); ctx.arc(x - f * 80, y - 94 - f * 46, 9 + f * 17, 0, TAU); ctx.fill(); }
  ctx.globalAlpha = 1;
}

function gulls(ctx, now, { base }) {
  ctx.strokeStyle = PAPER; ctx.lineWidth = 6; ctx.lineCap = 'round';
  for (let i = 0; i < 4; i++) {
    const a = now * (0.16 + i * 0.03) + i * 1.7, x = cos(a) * base * (0.7 + i * 0.12), y = -base * 0.66 + sin(a * 2) * 90, flap = sin(now * 6 + i * 2) * 11;
    ctx.beginPath(); ctx.moveTo(x - 27, y - flap); ctx.quadraticCurveTo(x - 11, y - 11, x, y); ctx.quadraticCurveTo(x + 11, y - 11, x + 27, y - flap); ctx.stroke();
  }
  ctx.lineCap = 'butt';
}

// Boğaz'daki seyirciler kâğıt gemide oturur
export function paperBoat(now) {
  return (ctx, f) => {
    ctx.translate(0, sin(now * 1.7 + f.i * 1.3) * 4);
    ctx.fillStyle = 'rgba(10,50,70,.4)'; ctx.beginPath(); ctx.ellipse(0, 45, 35, 6, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = '#d5dedc'; ctx.beginPath(); ctx.moveTo(-22, 26); ctx.lineTo(0, 2); ctx.lineTo(22, 26); ctx.fill();
  };
}
export function paperHull(ctx) {
  ctx.fillStyle = PAPER; ctx.beginPath(); ctx.moveTo(-38, 15); ctx.lineTo(0, 24); ctx.lineTo(38, 15); ctx.lineTo(24, 44); ctx.lineTo(-24, 44); ctx.fill();
  ctx.fillStyle = '#d5dedc'; ctx.beginPath(); ctx.moveTo(38, 15); ctx.lineTo(24, 44); ctx.lineTo(0, 44); ctx.lineTo(0, 24); ctx.fill();
}

// --- lunapark ----------------------------------------------------------------------------

function funfair(ctx, o, fill) {
  const { now, angle, R } = o, [x0, y0, x1] = o.seen;
  fill('#4a2f86');
  rays(ctx, 14, angle * 0.35, 2600, '#5a3a9e');
  ctx.fillStyle = '#38226b';
  ctx.beginPath(); ctx.arc(0, 0, R + 150, 0, TAU); ctx.fill();
  // Dönüş yönünde koşan ampuller
  const n = 44, run = floor(now * 7) * Math.sign(o.spin || 1);
  for (const lit of [0, 1]) {
    ctx.fillStyle = lit ? '#ffe27a' : '#8a6bd0';
    ctx.beginPath();
    for (let i = 0; i < n; i++) {
      if (Number((((i - run) % 4) + 4) % 4 < 2) !== lit) continue;
      const a = (i / n) * TAU, x = cos(a) * (R + 150), y = sin(a) * (R + 150);
      ctx.moveTo(x + 9, y); ctx.arc(x, y, 9, 0, TAU);
    }
    ctx.fill();
  }
  const [, , c] = corners(o);
  wheel(ctx, ...corners(o, 175)[3], now);
  balloons(ctx, c[0], c[1] - 30, now, 1);
  if (x1 - 170 > o.base + 260) popcorn(ctx, x1 - 170, 0, now);
  bunting(ctx, x0 - 20, y0 + 26, x1 + 20, y0 + 26, 40, now, 1);
}

function wheel(ctx, x, y, now) {
  const r = 104, turn = now * 0.35;
  ctx.strokeStyle = '#f3f6f5'; ctx.lineWidth = 6;
  ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - 58, y + 142); ctx.moveTo(x, y); ctx.lineTo(x + 58, y + 142); ctx.stroke();
  ctx.strokeStyle = '#f08a5d';
  ctx.beginPath(); ctx.arc(x, y, r, 0, TAU);
  for (let i = 0; i < 4; i++) { const a = turn + (i / 4) * Math.PI; ctx.moveTo(x + cos(a) * r, y + sin(a) * r); ctx.lineTo(x - cos(a) * r, y - sin(a) * r); }
  ctx.stroke();
  for (let i = 0; i < 8; i++) {
    const a = turn + (i / 8) * TAU, cx = x + cos(a) * r, cy = y + sin(a) * r;
    ctx.fillStyle = PARTY[i % PARTY.length];
    ctx.beginPath(); ctx.arc(cx, cy + 9, 17, 0, Math.PI); ctx.fill(); ctx.fillRect(cx - 17, cy - 9, 34, 5);
  }
}

function popcorn(ctx, x, y, now) {
  ctx.fillStyle = '#fbeec0';
  ctx.beginPath();
  for (let i = 0; i < 12; i++) { const px = x - 38 + (i % 6) * 15, py = y - 46 - (i > 5 ? 14 : 0) - abs(sin(now * 3 + i)) * 5; ctx.moveTo(px + 13, py); ctx.arc(px, py, 13, 0, TAU); }
  ctx.fill();
  for (let i = 0; i < 5; i++) { ctx.fillStyle = i % 2 ? PAPER : '#c92a2a'; ctx.beginPath(); ctx.moveTo(x - 50 + i * 20, y - 42); ctx.lineTo(x - 30 + i * 20, y - 42); ctx.lineTo(x - 22 + i * 15, y + 52); ctx.lineTo(x - 37 + i * 15, y + 52); ctx.fill(); }
}

// Güreş minderindeki gibi samandan kalın halat: düşme sınırını belli eder
export function strawRope(ctx, path) {
  ctx.lineWidth = 17; ctx.strokeStyle = '#a9782f';
  ctx.beginPath(); path(-7); ctx.stroke();
  ctx.lineWidth = 12; ctx.strokeStyle = '#e2bd74';
  ctx.beginPath(); path(-7); ctx.stroke();
  ctx.lineWidth = 12; ctx.strokeStyle = '#c4974d';
  ctx.setLineDash([5, 15]);
  ctx.beginPath(); path(-7); ctx.stroke();
  ctx.setLineDash([]);
}
