// Salonun rulet ve 21 masaları: çark ile top, fişler, kartlar. Aynı çark ve kartlar salonda küçük, masaya
// oturulunca açılan ekranda (table.js) büyük çizilir. Ekranın birimi luck.js'teki SCREEN'dir. Öbür oyunlar: screens.js
import { COLORS } from '../shared.js';
import { stamp } from './prints.js';
import { CARD_TABLES, KITE, POKER, ROULETTE, BARBUT, SLOTS, TRACK } from './plan.js';
import { GRID, HOUSE_STOP, LIMIT, ORDER, PAYING, RANKS, SCREEN, SPINNING, SPOTS, WHEEL, rankOf, suitOf, toneOf, worth } from './luck.js';
import { INK, PAPER, STAMP, TAU, oval, panel, shape, write } from './art.js';
import { regularOf } from './games.js';
import { BOWL, CLOTH, FELT, GOLD, RICH, TONES, moon, rack, shoe } from './salon.js';

const { sin, cos, min, max, abs, ceil, PI } = Math;
const HUB = 40, RING = 102, POCKET = 70, RIM = 111; // çarkın göbeği, dönen kısmı, topun yuvası ve koştuğu yol
export const FALLS = 0.62; // dönüşün bu kadarı geçince top yoldan aşağı iner

// --- kartlar -----------------------------------------------------------------------------

export const CARD = [62, 88];
const RED = '#a32a26', DARK = '#1c2430';
// Takımlar: mühür, çay, terazi, lale
export function suit(c, i, x, y, s) {
  c.save(); c.translate(x, y); c.scale(s, s); c.fillStyle = i % 2 ? RED : DARK; c.strokeStyle = c.fillStyle;
  if (i === 0) { c.beginPath(); c.roundRect(-3, -10, 6, 11, 3); c.fill(); c.beginPath(); c.arc(0, -8, 4.500, 0, TAU); c.fill(); c.beginPath(); c.roundRect(-9, 1, 18, 7, 2); c.fill(); }
  else if (i === 1) { c.beginPath(); c.moveTo(-6, -10); c.quadraticCurveTo(-1, -2, -6, 6); c.lineTo(6, 6); c.quadraticCurveTo(1, -2, 6, -10); c.closePath(); c.fill(); c.beginPath(); c.roundRect(-9, 7, 18, 3, 1.5); c.fill(); }
  else if (i === 2) { c.lineWidth = 2.2; c.beginPath(); c.moveTo(0, -9); c.lineTo(0, 8); c.moveTo(-8, -7); c.lineTo(8, -7); c.moveTo(-5, 9); c.lineTo(5, 9); c.stroke(); for (const k of [-8, 8]) { c.beginPath(); c.arc(k * 0.9, 0, 4.500, 0, PI); c.fill(); } }
  else { c.beginPath(); c.moveTo(-7, -8); c.lineTo(-3, -4); c.lineTo(0, -10); c.lineTo(3, -4); c.lineTo(7, -8); c.quadraticCurveTo(8, 3, 0, 3); c.quadraticCurveTo(-8, 3, -7, -8); c.fill(); c.lineWidth = 2; c.beginPath(); c.moveTo(0, 2); c.lineTo(0, 10); c.stroke(); }
  c.restore();
}
// v: 0-51, -1 kapalı. Resimli kartlarda oyunun gözlü topları durur
export function paintCard(c, v) {
  const [w, h] = CARD;
  if (v < 0) { panel(c, 2, 2, w - 4, h - 4, PAPER, { r: 7, line: 3 }); panel(c, 7, 7, w - 14, h - 14, STAMP, { r: 4, line: 0 }); c.strokeStyle = 'rgba(243,246,245,.5)'; c.lineWidth = 2; for (let i = 0; i < 3; i++) c.strokeRect(12 + i * 6, 12 + i * 9, w - 24 - i * 12, h - 24 - i * 18); return; }
  const r = rankOf(v), s = suitOf(v), tone = s % 2 ? RED : DARK;
  panel(c, 2, 2, w - 4, h - 4, '#fbfcfb', { r: 7, line: 3 });
  write(c, RANKS[r], r === 9 ? 19 : 16, 22, 32, tone, { gap: r === 9 ? -2 : 0 }); suit(c, s, 47, 19, 0.85);
  if (r < 10) { suit(c, s, w / 2, 59, r === 0 ? 2.1 : 1.7); return; }
  const x = w / 2, y = 62, ball = ['#2f8a5f', '#c2456f', '#4b2ba0'][r - 10];
  oval(c, x, y, 17, 17, ball); for (const k of [-1, 1]) { oval(c, x + k * 6, y - 2, 5, 5, '#fff'); oval(c, x + k * 6 + 1, y - 1, 2.500, 2.500, DARK); }
  if (r === 10) shape(c, [[x - 16, y - 10], [x + 16, y - 10], [x + 10, y - 22], [x - 10, y - 22]], RED, 2); // kasket
  else shape(c, [[x - 14, y - 11], [x - 15, y - 25], [x - 7, y - 18], [x, y - 27], [x + 7, y - 18], [x + 15, y - 25], [x + 14, y - 11]], r === 12 ? GOLD : '#f5b5c6', 2);
}
// Bütün deste tek resimdedir: 13 sütun, dört takım; sonuncusu kapalı kart. k: kartın boyu, u: dönerkenki eni
export function drawCard(ctx, v, x, y, k, u = 1) {
  const q = k > 0.7 ? 1 : 0.5, CW = CARD[0] * q, CH = CARD[1] * q, sheet = stamp(ctx, `deste|${q}`, CW * 14, CH * 4, (c) => { for (let i = -1; i < 52; i++) { c.save(); c.translate((i < 0 ? 13 : i % 13) * CW, (i < 0 ? 0 : suitOf(i)) * CH); c.scale(q, q); paintCard(c, i); c.restore(); } });
  const f = sheet.width / (CW * 14), col = v < 0 ? 13 : v % 13, row = v < 0 ? 0 : suitOf(v), w = CARD[0] * k * u, h = CARD[1] * k;
  ctx.drawImage(sheet, col * CW * f, row * CH * f, CW * f, CH * f, x - w / 2, y - h / 2, w, h);
}

// Fiş yığını: rengi sahibinin, boyu miktara göre
const tall = (sum) => (sum >= 100 ? 5 : sum >= 50 ? 4 : sum >= 25 ? 3 : sum >= 10 ? 2 : 1);
export function chips(ctx, x, y, sum, tone, { k = 1, text = true } = {}) {
  const n = tall(sum);
  ctx.save(); ctx.translate(x, y); ctx.scale(k, k); oval(ctx, 2, 5, 13, 8, 'rgba(8,20,16,.4)'); ctx.strokeStyle = INK; ctx.lineWidth = 2;
  for (let i = 0; i < n; i++) { ctx.beginPath(); ctx.ellipse(0, -i * 5, 12, 8, 0, 0, TAU); ctx.fillStyle = tone; ctx.fill(); ctx.stroke(); ctx.fillStyle = PAPER; for (const q of [-9, -2, 5]) ctx.fillRect(q, -i * 5 + 4.500 - abs(q + 2) * 0.28, 4, 3); }
  oval(ctx, 0, -(n - 1) * 5 - 1, 7, 4, PAPER); if (text) outlined(ctx, sum, 0, -n * 5 - 11, 19); ctx.restore();
}
export function outlined(ctx, text, x, y, px, fill = PAPER) { ctx.lineJoin = 'round'; ctx.lineWidth = 5; ctx.strokeStyle = INK; ctx.font = `800 ${px}px "Barlow Condensed", "Arial Narrow", sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.strokeText(text, x, y); ctx.fillStyle = fill; ctx.fillText(text, x, y); ctx.lineJoin = 'miter'; }
export const toneFor = (hall, id) => (id < 0 ? ['#8a6a45', '#5d6f8a', '#8a4b6a', '#4f7a5a'][-id - 1] : COLORS[hall.byId.get(id)?.color ?? 7].hex), nameFor = (hall, id) => regularOf(id)?.name ?? hall.byId.get(id)?.name ?? '', seconds = (until, t) => max(0, ceil(until - t));

// Çark ve top. k: boyu; ekranda 1, handaki masada küçük
function wheel(ctx, hall, { x, y }, k) {
  const { wheel: q } = hall.luck, turn = hall.t * 0.5, size = RING * 2 + 4, slot = TAU / 37;
  ctx.save(); ctx.translate(x, y); ctx.scale(k, k); ctx.save(); ctx.rotate(turn);
  ctx.drawImage(stamp(ctx, 'çark', size, size, (c) => {
    c.translate(size / 2, size / 2);
    ORDER.forEach((n, i) => { const a = i * slot - slot / 2; c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, RING, a, a + slot); c.closePath(); c.fillStyle = TONES[toneOf(n)]; c.fill(); });
    c.strokeStyle = GOLD; c.lineWidth = 1.5; c.beginPath(); for (let i = 0; i < 37; i++) { const a = i * slot - slot / 2; c.moveTo(cos(a) * 58, sin(a) * 58); c.lineTo(cos(a) * RING, sin(a) * RING); } c.stroke();
    c.lineWidth = 2.5; for (const r of [RING, 80, 58]) { c.beginPath(); c.arc(0, 0, r, 0, TAU); c.stroke(); }
    ORDER.forEach((n, i) => { c.save(); c.rotate(i * slot + PI / 2); write(c, n, 0, -90, 16, PAPER); c.restore(); });
    oval(c, 0, 0, 57, 57, '#7a4a2e'); c.strokeStyle = 'rgba(40,18,8,.5)'; c.lineWidth = 2; for (let i = 0; i < 8; i++) { const a = (i * TAU) / 8; c.beginPath(); c.moveTo(cos(a) * HUB, sin(a) * HUB); c.lineTo(cos(a) * 56, sin(a) * 56); c.stroke(); }
  }), -size / 2, -size / 2, size, size);
  ctx.restore();
  // Göbek: çıkan sayı burada yazar
  const n = q.phase === 'pay' ? q.n : null;
  ctx.beginPath(); ctx.arc(0, 0, HUB, 0, TAU); ctx.fillStyle = n === null ? GOLD : TONES[toneOf(n)]; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = INK; ctx.stroke();
  if (n !== null) write(ctx, n, 0, 3, 54, PAPER); else { ctx.save(); ctx.rotate(turn); for (let i = 0; i < 4; i++) { ctx.rotate(PI / 2); panel(ctx, 6, -4, 30, 8, '#c9a24b', { r: 4, line: 2 }); } ctx.restore(); oval(ctx, 0, 0, 9, 9, INK); }
  // Top: bahis açıkken son çıkan sayının yuvasında durur
  const at = q.phase === 'open' ? q.last[0] : q.n;
  if (at !== undefined && at !== null) {
    const u = q.phase === 'spin' ? max(0, min(1, 1 - (q.until - hall.t) / SPINNING)) : 1, fall = max(0, min(1, (u - FALLS) / 0.3));
    const a = turn + ORDER.indexOf(at) * slot - (1 - u) ** 2 * TAU * 7, r = POCKET + (RIM - POCKET) * (1 - fall) ** 1.6 + (fall > 0 ? abs(sin(fall * PI * 3)) * 15 * (1 - fall) : 0), bx = cos(a) * r, by = sin(a) * r, s = k < 0.7 ? 10 : 6;
    oval(ctx, bx + 2, by + 3, s, s * 0.85, 'rgba(8,10,16,.5)'); ctx.beginPath(); ctx.arc(bx, by, s, 0, TAU); ctx.fillStyle = '#fff'; ctx.fill(); ctx.lineWidth = 1.5; ctx.strokeStyle = INK; ctx.stroke();
  }
  ctx.restore();
}

// 21 masasının iki hâli: dağıtanın ve dört oyuncunun kartlarının yeri, kart kutusu, kartın boyu, kartlar arası, kartın yanındaki yazılar
const [W, H] = SCREEN, MOON = { x: W / 2, y: 66, rx: 584, ry: 300 };
const SMALL = { house: [0, 24], hands: [[-78, 36], [-30, 58], [30, 58], [78, 36]], shoe: [-84, 14], k: 0.31, step: 8, wide: 26 };
const LARGE = { house: [0, 62], hands: [[-425, 106], [-172, 197], [172, 197], [425, 106]], shoe: [-330, 24], k: 1, step: 30, wide: 108 };

export class Felt {
  constructor(view) { this.view = view; this.near = CARD_TABLES.map(() => new Map()); this.far = CARD_TABLES.map(() => new Map()); }

  // --- salondaki küçük masalar -------------------------------------------------------------------

  room(now, hall) {
    const { view } = this, { ctx } = view;
    if (view.sees(ROULETTE.x, ROULETTE.y, ROULETTE.w, ROULETTE.h)) {
      wheel(ctx, hall, BOWL, (BOWL.r - 4) / RIM);
      for (const b of hall.luck.wheel.bets) { const s = SPOTS[b.spot]; chips(ctx, CLOTH.x + (s.x + s.w / 2 - GRID.x) * CLOTH.k, CLOTH.y + (s.y + s.h / 2 - GRID.y) * CLOTH.k * 1.75, b.sum, toneFor(hall, b.id), { k: 0.42, text: false }); }
    }
    CARD_TABLES.forEach((q, k) => {
      if (!view.sees(q.x - q.rx, q.y, q.rx * 2, q.ry)) return;
      const t = hall.luck.tables[k];
      this.deal(ctx, q, t, this.far[k], now, SMALL);
      t.seats.forEach((s, n) => { if (s?.stake && !s.cards.length) chips(ctx, q.x + SMALL.hands[n][0], q.y + SMALL.hands[n][1] + 4, s.stake, toneFor(hall, s.id), { k: 0.8, text: false }); });
    });
    // Duvardaki pano: en çok fişi olanlar
    const top = this.rich(hall, 3), key = top.join('|'), r = RICH;
    ctx.drawImage(stamp(ctx, `sıra|${key}`, r.w, r.h, (c) => { write(c, 'EN ÇOK FİŞ', r.w / 2, 14, 16, '#f8dc6b', { gap: 1 }); top.forEach(([name, sum], i) => { write(c, name.slice(0, 9), 8, 36 + i * 19, 18, PAPER, { align: 'left', weight: 600 }); write(c, sum, r.w - 8, 36 + i * 19, 18, '#f8dc6b', { align: 'right' }); }); }), r.x, r.y, r.w, r.h);
  }
  rich(hall, n) { return [...hall.luck.purse].map(([id, w]) => [hall.byId.get(id)?.name, w.chips]).filter(([name]) => name).sort((a, b) => b[1] - a[1]).slice(0, n); }

  // Kart kutudan yerine kayar, kapalı kart olduğu yerde döner. seen: hangi kart ne zaman göründü
  deal(ctx, q, t, seen, now, { house, hands, shoe: [sx, sy], k, step, wide }) {
    if (t.phase === 'bet') seen.clear();
    const fan = (cards, who, [dx, dy]) => cards.forEach((v, i) => {
      const id = `${who}|${i}`, was = seen.get(id);
      if (!was || was.v !== v) seen.set(id, { v, at: now, slide: !was });
      const { at, slide } = seen.get(id), u = min(1, (now - at) / 230), e = slide ? 1 - (1 - u) ** 3 : 1, gap = min(step, wide / cards.length), x = q.x + dx + (i - (cards.length - 1) / 2) * gap, y = q.y + dy;
      drawCard(ctx, v, q.x + sx + (x - q.x - sx) * e, q.y + sy + (y - q.y - sy) * e, k, slide ? 1 : max(0.06, u));
    });
    fan(t.house, 'm', house);
    t.seats.forEach((s, n) => { if (!s?.cards.length) return; ctx.globalAlpha = s.state === 'bust' ? 0.55 : 1; fan(s.cards, n, hands[n]); ctx.globalAlpha = 1; });
  }

  // --- masa ekranları -------------------------------------------------------------------------------

  // hover: farenin üstünde durduğu yer (SPOTS sırası) ya da -1
  roulette(ctx, now, hall, hover) {
    ctx.drawImage(stamp(ctx, 'ekran|rulet', W, H, paintRoulette), 0, 0, W, H);
    wheel(ctx, hall, WHEEL, 1);
    const { wheel: q } = hall.luck, { x, y, cell: C } = GRID, left = seconds(q.until, hall.t), over = q.phase === 'open' ? SPOTS[hover] : null, name = (id) => hall.byId.get(id)?.name ?? '';
    // Örtünün üstündeki levha: ne oluyor, üstünde durulan yer ne kazandırır, son çıkanlar
    const there = over ? q.bets.filter((b) => b.spot === hover).map((b) => `${name(b.id)} ${b.sum}`).join(', ') : '';
    const text = over ? `${over.name}: ${over.pays} katını kazandırır${there ? ` (${there})` : ''}` : q.phase === 'spin' ? 'Bahisler kapandı, top dönüyor' : q.phase === 'pay' ? `${q.n}, ${toneOf(q.n)}` : q.until ? `Bahisler açık: ${left}` : 'Örtüde bir yere tıkla, fişin oraya konur';
    write(ctx, text, x + C + 10, y - 27, 25, !over && q.phase === 'open' && q.until && left <= 5 ? '#ffb0a8' : '#f8dc6b', { align: 'left' });
    q.last.forEach((n, i) => { const cx = x + C * 13 - 18 - i * 32; ctx.globalAlpha = i ? 0.8 : 1; panel(ctx, cx - 14, y - 41, 28, 26, TONES[toneOf(n)], { r: 4, line: i ? 0 : 2.5, stroke: GOLD }); write(ctx, n, cx, y - 27, 21, PAPER); }); ctx.globalAlpha = 1;

    const mark = (s, wide) => { ctx.strokeStyle = '#ffe27a'; ctx.lineWidth = wide; ctx.strokeRect(s.x + 3, s.y + 3, s.w - 6, s.h - 6); }, beat = 0.6 + 0.4 * sin(now / 130);
    if (over) { ctx.fillStyle = 'rgba(255,226,120,.3)'; for (const s of SPOTS.slice(0, 37)) if (over.has(+s.name)) ctx.fillRect(s.x, s.y, s.w, s.h); if (hover > 36) ctx.fillRect(over.x, over.y, over.w, over.h); mark(over, 5); } // tuttuğu sayılar da aydınlanır
    if (q.phase === 'pay') { ctx.globalAlpha = beat; mark(SPOTS[q.n], 7); ctx.globalAlpha = 1; }
    const spots = new Map(); for (const b of q.bets) spots.set(b.spot, [...(spots.get(b.spot) ?? []), b]);
    for (const [n, list] of spots) {
      const s = SPOTS[n], won = q.phase === 'pay' && s.has(q.n), gone = q.phase === 'pay' && !won ? max(0, 1 - (hall.t - (q.until - PAYING)) / 0.9) : 1;
      if (gone <= 0) continue;
      if (won && n !== q.n) { ctx.globalAlpha = beat; mark(s, 6); }
      ctx.globalAlpha = gone;
      list.forEach((b, i) => chips(ctx, s.x + s.w / 2 + (i - (list.length - 1) / 2) * min(28, (s.w - 26) / max(1, list.length - 1)), s.y + s.h / 2 + 14, b.sum, toneFor(hall, b.id)));
      ctx.globalAlpha = 1;
    }
  }

  // k: masanın sırası, me: ekrana bakanın kimliği
  cards(ctx, now, hall, k, me) {
    const t = hall.luck.tables[k], { view } = this, face = view.gangs[`dealer${k}`].c;
    ctx.save(); ctx.translate(W / 2, 45); ctx.scale(1.3, 1.3); ctx.translate(-face.fans[0].x, -face.fans[0].y); face.draw(ctx, { ...view.figure, seen: [-9999, -9999, 9999, 9999], over: null }); ctx.restore(); // kâğıdı dağıtan
    ctx.drawImage(stamp(ctx, 'ekran|21', W, H, paintCards), 0, 0, W, H);
    const place = ([dx, dy]) => [MOON.x + dx, MOON.y + dy], mark = (text, x, y, tone, px = 34) => outlined(ctx, text, x, y, px, tone), half = (n) => 31 + ((n - 1) / 2) * min(LARGE.step, LARGE.wide / n);
    t.seats.forEach((s, n) => {
      const [x, y] = place(LARGE.hands[n]), mine = s?.id === me;
      if (!s?.cards.length) { ctx.setLineDash([7, 6]); ctx.lineWidth = 2.5; ctx.strokeStyle = mine ? '#ffe27a' : 'rgba(243,246,245,.35)'; ctx.beginPath(); ctx.roundRect(x - 31, y - 44, 62, 88, 8); ctx.stroke(); ctx.setLineDash([]); }
      else if (s.state === 'play' && t.phase === 'play') { ctx.fillStyle = `rgba(255,226,120,${0.22 + 0.1 * sin(now / 200)})`; const w = half(s.cards.length) + 9; ctx.beginPath(); ctx.roundRect(x - w, y - 53, w * 2, 106, 13); ctx.fill(); }
      if (s) outlined(ctx, mine ? 'Sen' : hall.byId.get(s.id)?.name ?? '', x, y + 60, 23, mine ? '#ffe27a' : PAPER);
    });
    this.deal(ctx, MOON, t, this.near[k], now, LARGE);
    if (t.house.length) { const { sum } = worth(t.house), [x, y] = place(LARGE.house); mark(t.house.includes(-1) ? `${sum}+` : sum, x + half(t.house.length) + 28, y, sum > LIMIT ? '#ffb0a8' : '#f8dc6b'); }
    t.seats.forEach((s, n) => {
      if (!s?.stake) return;
      const [x, y] = place(LARGE.hands[n]), edge = x + (s.cards.length ? half(s.cards.length) + 28 : 0);
      chips(ctx, edge, y + (s.cards.length ? 34 : 14), s.stake, toneFor(hall, s.id), { k: 1.15 });
      if (!s.cards.length) return;
      const { sum } = worth(s.cards), paid = t.phase === 'pay';
      mark(paid && s.won ? (s.won > 0 ? `+${s.won}` : s.won) : sum, edge, y - 30, s.state === 'bust' || (paid && s.won < 0) ? '#ffb0a8' : paid && s.won > 0 ? '#9fe8b4' : PAPER);
    });
  }
}

function paintRoulette(c) {
  const { x, y, cell: C } = GRID, q = WHEEL;
  panel(c, 2, 2, W - 4, H - 4, '#6b3f26', { r: 34, line: 4 }); panel(c, 12, 12, W - 24, H - 24, FELT, { r: 26, line: 2.5, stroke: GOLD });
  panel(c, x + C - 3, y - 46, C * 12 + 6, 36, '#2f0f18', { r: 6, line: 3, stroke: GOLD });
  oval(c, q.x + 5, q.y + 13, q.r + 2, q.r, 'rgba(10,16,26,.4)'); oval(c, q.x, q.y, q.r, q.r, INK); oval(c, q.x, q.y, q.r - 4, q.r - 4, '#6b3f26'); oval(c, q.x, q.y, q.r - 9, q.r - 9, '#8a5a34');
  for (let i = 0; i < 8; i++) { const a = (i + 0.5) * TAU / 8; c.save(); c.translate(q.x + cos(a) * (q.r - 15), q.y + sin(a) * (q.r - 15)); c.rotate(a); shape(c, [[-6, 0], [0, -4], [6, 0], [0, 4]], GOLD, 1.5); c.restore(); }
  c.strokeStyle = PAPER;
  SPOTS.forEach((s, i) => {
    const cx = s.x + s.w / 2, cy = s.y + s.h / 2;
    c.lineWidth = 2.5;
    if (i === 0) { shape(c, [[s.x + s.w, s.y], [s.x + 26, s.y], [s.x + 3, cy], [s.x + 26, s.y + s.h], [s.x + s.w, s.y + s.h]], TONES.yeşil); c.strokeStyle = PAPER; c.stroke(); write(c, '0', cx + 5, cy + 2, 42, PAPER); return; }
    if (i < 37) { c.fillStyle = TONES[s.tone]; c.fillRect(s.x, s.y, s.w, s.h); c.strokeRect(s.x, s.y, s.w, s.h); write(c, s.name, cx, cy + 2, 34, PAPER); return; }
    c.strokeRect(s.x, s.y, s.w, s.h);
    if (s.tone) { shape(c, [[cx - 40, cy], [cx, cy - 19], [cx + 40, cy], [cx, cy + 19]], TONES[s.tone]); c.lineWidth = 2; c.stroke(); } else write(c, i < 40 ? '2 kat' : s.name.toLocaleUpperCase('tr'), cx, cy + 2, i < 40 ? 25 : 30, PAPER, { gap: i < 40 ? 0 : 1 });
  });
}
function paintCards(c) {
  c.save(); c.translate(0, 6); moon(c, MOON); c.fillStyle = '#4a2a18'; c.fill(); c.lineWidth = 4; c.strokeStyle = INK; c.stroke(); c.restore();
  moon(c, MOON); c.fillStyle = '#7a4a2e'; c.fill(); c.stroke(); moon(c, MOON, 16); c.fillStyle = FELT; c.fill(); c.lineWidth = 3; c.strokeStyle = GOLD; c.stroke();
  c.save(); c.translate(MOON.x, MOON.y + 18); c.scale(1.3, 1.3); shoe(c, -270, 0); rack(c, 190, 4); c.restore();
  write(c, `Memur ${HOUSE_STOP}'de durur. İlk iki kartta ${LIMIT}, bir buçuk kat kazandırır`, W / 2, 195, 23, 'rgba(243,246,245,.62)');
}

// Salondaki olayın yeri; başka bir olaysa null
const SOLO = new Set(['stake', 'unstake', 'win', 'lose', 'even', 'chair', 'ante', 'stay', 'bust', 'aid', 'fold', 'check', 'call', 'raise', 'cash']), AT_TABLE = new Set(['card', 'flip']);
const mid = (q) => ({ x: q.x + q.w / 2, y: q.y + q.h / 2 }), PLACE = { spin: BOWL, drop: BOWL, hole: POKER, street: POKER, throw: mid(BARBUT), dice: mid(BARBUT), race: mid(TRACK), finish: mid(TRACK), lift: mid(KITE), snap: mid(KITE) };
export function luckSpot([kind, a, , k], hall) {
  if (PLACE[kind]) return PLACE[kind];
  if (AT_TABLE.has(kind)) return CARD_TABLES[a];
  if (kind === 'lever' || kind === 'jackpot') return hall.byId.get(a) ?? mid(SLOTS[k] ?? SLOTS[0]);
  if (!SOLO.has(kind)) return null;
  return hall.byId.get(a) ?? POKER.seats[hall.luck.poker.seats.findIndex((q) => q?.id === a)] ?? BOWL;
}
