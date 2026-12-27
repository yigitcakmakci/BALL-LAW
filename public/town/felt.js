// Kumarhanede kıpırdayanlar: çark ile top, fişler, kartlar, duvardaki tabelalar. view.js her karede çağırır.
import { COLORS } from '../shared.js';
import { stamp } from './prints.js';
import { CARD_TABLES, DESK, GRID, LUCK, WHEEL } from './plan.js';
import { HOUSE_LAWS, ORDER, PAYING, RANKS, SPINNING, SPOTS, limitOf, rankOf, spotAt, suitOf, toneOf, worth } from './luck.js';
import { INK, PAPER, STAMP, TAU, oval, panel, shape, write } from './art.js';
import { GOLD, SIGN, TONES } from './salon.js';

const { sin, cos, min, max, abs, ceil, PI } = Math;
const HUB = 40, RING = 102, POCKET = 70, TRACK = 111; // çarkın göbeği, dönen kısmı, topun yuvası ve koştuğu yol
export const FALLS = 0.62; // dönüşün bu kadarı geçince top yoldan aşağı iner

// --- kartlar -----------------------------------------------------------------------------

export const CARD = [62, 88];
const RED = '#a32a26', DARK = '#1c2430';
// Takımlar: mühür, çay, terazi, lale
function suit(c, i, x, y, s) {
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
// Bütün deste tek resimdedir: 13 sütun, dört takım; sonuncusu kapalı kart
const CW = 28, CH = 40;
function drawCard(ctx, v, x, y, flat = 1) {
  const sheet = stamp(ctx, 'deste', CW * 14, CH * 4, (c) => { for (let i = -1; i < 52; i++) { c.save(); c.translate((i < 0 ? 13 : i % 13) * CW, (i < 0 ? 0 : suitOf(i)) * CH); c.scale(CW / CARD[0], CH / CARD[1]); paintCard(c, i); c.restore(); } });
  const k = sheet.width / (CW * 14), col = v < 0 ? 13 : v % 13, row = v < 0 ? 0 : suitOf(v);
  ctx.drawImage(sheet, col * CW * k, row * CH * k, CW * k, CH * k, x - (CW / 2) * flat, y - CH / 2, CW * flat, CH);
}

// Fiş yığını: rengi sahibinin, boyu miktara göre
const tall = (sum) => (sum >= 100 ? 5 : sum >= 50 ? 4 : sum >= 25 ? 3 : sum >= 10 ? 2 : 1);
function chips(ctx, x, y, sum, tone) {
  const n = tall(sum);
  oval(ctx, x + 2, y + 5, 13, 8, 'rgba(8,20,16,.4)'); ctx.strokeStyle = INK; ctx.lineWidth = 2;
  for (let i = 0; i < n; i++) { ctx.beginPath(); ctx.ellipse(x, y - i * 5, 12, 8, 0, 0, TAU); ctx.fillStyle = tone; ctx.fill(); ctx.stroke(); ctx.fillStyle = PAPER; for (const k of [-9, -2, 5]) ctx.fillRect(x + k, y - i * 5 + 4.500 - abs(k + 2) * 0.28, 4, 3); }
  oval(ctx, x, y - (n - 1) * 5 - 1, 7, 4, PAPER);
  outlined(ctx, sum, x, y - n * 5 - 11, 19);
}
function outlined(ctx, text, x, y, px, fill = PAPER) { ctx.lineJoin = 'round'; ctx.lineWidth = 5; ctx.strokeStyle = INK; ctx.font = `800 ${px}px "Barlow Condensed", "Arial Narrow", sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.strokeText(text, x, y); ctx.fillStyle = fill; ctx.fillText(text, x, y); ctx.lineJoin = 'miter'; }

// --- salon ----------------------------------------------------------------------------------

// Oyuncunun kartlarının ve fişinin masadaki yeri; memurunki düz kenarın önünde
const HANDS = [[-102, 48], [-38, 76], [38, 76], [102, 48]], HOUSE = [0, 27];
const seconds = (until, t) => max(0, ceil(until - t));

export class Felt {
  constructor(view) { this.view = view; this.seen = CARD_TABLES.map(() => new Map()); }

  // Yere ve masalara serilenler: oyuncuların altında kalır
  floor(now, hall, me) {
    const { view } = this;
    if (view.sees(WHEEL.x - 140, GRID.y - 60, 1200, 380)) { this.wheel(hall); this.bets(now, hall, me); }
    CARD_TABLES.forEach((q, k) => { if (view.sees(q.x - 180, LUCK.y, 360, 260)) this.table(q, k, now, hall); });
    if (view.sees(LUCK.x, LUCK.y, LUCK.w, 60)) this.boards(hall);
  }

  wheel(hall) {
    const { ctx } = this.view, { wheel: q } = hall.luck, turn = hall.t * 0.5, size = RING * 2 + 4, slot = TAU / 37;
    ctx.save(); ctx.translate(WHEEL.x, WHEEL.y); ctx.rotate(turn);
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
    ctx.beginPath(); ctx.arc(WHEEL.x, WHEEL.y, HUB, 0, TAU); ctx.fillStyle = n === null ? GOLD : TONES[toneOf(n)]; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = INK; ctx.stroke();
    if (n !== null) write(ctx, n, WHEEL.x, WHEEL.y + 3, 54, PAPER); else { ctx.save(); ctx.translate(WHEEL.x, WHEEL.y); ctx.rotate(turn); for (let i = 0; i < 4; i++) { ctx.rotate(PI / 2); panel(ctx, 6, -4, 30, 8, '#c9a24b', { r: 4, line: 2 }); } ctx.restore(); oval(ctx, WHEEL.x, WHEEL.y, 9, 9, INK); }
    // Top
    const at = q.phase === 'open' ? q.last[0] : q.n;
    if (at === undefined || at === null) return;
    const u = q.phase === 'spin' ? max(0, min(1, 1 - (q.until - hall.t) / SPINNING)) : 1, fall = max(0, min(1, (u - FALLS) / 0.3));
    const a = turn + ORDER.indexOf(at) * slot - (1 - u) ** 2 * TAU * 7, r = POCKET + (TRACK - POCKET) * (1 - fall) ** 1.6 + abs(sin(fall * PI * 3)) * 15 * (1 - fall) * (fall > 0 ? 1 : 0), x = WHEEL.x + cos(a) * r, y = WHEEL.y + sin(a) * r;
    oval(ctx, x + 2, y + 3, 6, 5, 'rgba(8,10,16,.5)'); ctx.beginPath(); ctx.arc(x, y, 6, 0, TAU); ctx.fillStyle = '#fff'; ctx.fill(); ctx.lineWidth = 1.5; ctx.strokeStyle = INK; ctx.stroke();
  }

  bets(now, hall, me) {
    const { ctx } = this.view, { wheel: q } = hall.luck, { x, y, cell: C } = GRID, left = seconds(q.until, hall.t);
    // Halının üstündeki pirinç levha: ne oluyor, son çıkanlar
    panel(ctx, x + C - 4, y - 50, C * 12 + 8, 32, '#2f0f18', { r: 6, line: 3, stroke: GOLD });
    const text = q.phase === 'spin' ? 'Bahisler kapandı, top dönüyor' : q.phase === 'pay' ? `${q.n}, ${toneOf(q.n)}` : q.until ? `Bahisler açık: ${left}` : 'Halıya çık, fişini koy';
    write(ctx, text, x + C + 12, y - 33, 25, q.phase === 'open' && q.until && left <= 5 ? '#ffb0a8' : '#f8dc6b', { align: 'left' });
    q.last.forEach((n, i) => { const cx = x + C * 13 - 20 - i * 34; ctx.globalAlpha = i ? 0.8 : 1; panel(ctx, cx - 14, y - 46, 28, 24, TONES[toneOf(n)], { r: 4, line: i ? 0 : 2.5, stroke: GOLD }); write(ctx, n, cx, y - 33, 21, PAPER); }); ctx.globalAlpha = 1;

    const mark = (s, tone, wide) => { ctx.strokeStyle = tone; ctx.lineWidth = wide; ctx.strokeRect(s.x + 3, s.y + 3, s.w - 6, s.h - 6); }, beat = 0.6 + 0.4 * sin(now / 130);
    if (q.phase === 'open' && me?.alive && !me.fly && me.seat === null) { const n = spotAt(me.x, me.y); if (n >= 0) { ctx.fillStyle = 'rgba(255,226,120,.28)'; ctx.fillRect(SPOTS[n].x, SPOTS[n].y, SPOTS[n].w, SPOTS[n].h); mark(SPOTS[n], '#ffe27a', 5); } }
    if (q.phase === 'pay') { ctx.globalAlpha = beat; mark(SPOTS[q.n], '#ffe27a', 7); ctx.globalAlpha = 1; }
    const spots = new Map(); for (const b of q.bets) spots.set(b.spot, [...(spots.get(b.spot) ?? []), b]);
    for (const [n, list] of spots) {
      const s = SPOTS[n], won = q.phase === 'pay' && s.has(q.n), gone = q.phase === 'pay' && !won ? max(0, 1 - (hall.t - (q.until - PAYING)) / 0.9) : 1;
      if (gone <= 0) continue;
      if (won && n !== q.n) { ctx.globalAlpha = beat; mark(s, '#ffe27a', 6); }
      ctx.globalAlpha = gone;
      list.forEach((b, i) => chips(ctx, s.x + s.w / 2 + (i - (list.length - 1) / 2) * min(26, (s.w - 26) / max(1, list.length - 1)), s.y + s.h / 2 + 14, b.sum, toneFor(hall, b.id)));
      ctx.globalAlpha = 1;
    }
  }

  table(q, k, now, hall) {
    const { ctx } = this.view, t = hall.luck.tables[k], seen = this.seen[k], shoe = [q.x - 114, q.y + 18];
    if (t.phase === 'bet') seen.clear();
    // Kart kutudan yerine kayar, kapalı kart olduğu yerde döner
    const fan = (cards, who, [dx, dy]) => cards.forEach((v, i) => {
      const id = `${who}|${i}`, was = seen.get(id);
      if (!was || was.v !== v) seen.set(id, { v, at: now, from: was ? null : shoe });
      const { at, from } = seen.get(id), u = min(1, (now - at) / 230), e = 1 - (1 - u) ** 3, step = min(13, 52 / cards.length), x = q.x + dx + (i - (cards.length - 1) / 2) * step, y = q.y + dy;
      drawCard(ctx, v, from ? from[0] + (x - from[0]) * e : x, from ? from[1] + (y - from[1]) * e : y, from ? 1 : max(0.06, u));
    });
    const mark = (text, x, y, tone = PAPER) => outlined(ctx, text, x, y, 21, tone);
    if (t.house.length) { fan(t.house, 'm', HOUSE); const { sum } = worth(t.house, t.law); mark(t.house.includes(-1) ? `${sum}+` : sum, q.x + 22 + t.house.length * 6, q.y + 20, t.phase === 'pay' && sum > limitOf(t.law) ? '#ffb0a8' : '#f8dc6b'); }
    t.seats.forEach((s, n) => {
      if (!s?.stake) return;
      const [dx, dy] = HANDS[n], x = q.x + dx, y = q.y + dy;
      if (!s.cards.length) { chips(ctx, x, y + 6, s.stake, toneFor(hall, s.id)); return; }
      ctx.globalAlpha = s.state === 'bust' ? 0.55 : 1; fan(s.cards, n, HANDS[n]); ctx.globalAlpha = 1;
      const { sum } = worth(s.cards, t.law);
      mark(sum, x + 18 + s.cards.length * 6, y - 10, s.state === 'bust' ? '#ffb0a8' : s.state === 'play' && t.phase === 'play' ? '#ffe27a' : PAPER);
    });
  }

  // Duvarda: her masanın yasası ile ne beklediği, en çok fişi olanlar
  boards(hall) {
    const { ctx } = this.view, { luck } = hall;
    luck.tables.forEach((t, k) => {
      const x = CARD_TABLES[k].x, left = seconds(t.until, hall.t), y = LUCK.y + 4;
      ctx.drawImage(stamp(ctx, `yasa|${t.law}`, 300, 54, (c) => { panel(c, 2, 2, 296, 50, t.law ? STAMP : '#2f0f18', { r: 6, line: 3, stroke: GOLD }); write(c, t.law ? HOUSE_LAWS[t.law] : 'Yasa yok, sınır 21', 150, 17, 23, t.law ? PAPER : '#e0bd85'); }), x - 150, y, 300, 54);
      const text = t.pick ? `${hall.byId.get(t.pick.id)?.name ?? 'Biri'} yasa seçiyor` : t.phase === 'bet' ? (t.until ? `Kartlar ${left} saniyeye` : 'Otur, fişini koy') : t.phase === 'play' ? `Karar: ${left}` : t.phase === 'house' ? 'Memur çekiyor' : t.phase === 'deal' ? 'Kart dağıtılıyor' : 'Hesaplar ödendi';
      write(ctx, text, x, y + 39, 21, '#f8dc6b', { weight: 600 });
    });
    const top = [...luck.purse].map(([id, w]) => [hall.byId.get(id)?.name, w.chips]).filter(([name]) => name).sort((a, b) => b[1] - a[1]).slice(0, 2), key = top.join('|');
    ctx.drawImage(stamp(ctx, `sıra|${key}`, 124, 54, (c) => { panel(c, 2, 2, 120, 50, '#f8efd9', { r: 5, line: 3 }); write(c, 'EN ÇOK FİŞ', 62, 12, 14, RED, { gap: 1 }); top.forEach(([name, sum], i) => { write(c, name.slice(0, 9), 9, 27 + i * 16, 17, INK, { align: 'left', weight: 600 }); write(c, sum, 115, 27 + i * 16, 17, INK, { align: 'right' }); }); }), -729 - 62, LUCK.y + 4, 124, 54);
  }

  // Vezne memurunun önündeki demirler
  bars() { const { ctx } = this.view, d = DESK; ctx.strokeStyle = GOLD; ctx.lineWidth = 3; ctx.beginPath(); for (let x = d.x + 28; x < d.x + d.w - 10; x += 26) if (abs(x - d.x - d.w / 2) > 30) { ctx.moveTo(x, LUCK.y + 36); ctx.lineTo(x, d.y); } ctx.stroke(); }

  // Tabelanın ampulleri sırayla yanar
  bulbs(now, glow = 0) {
    const { ctx } = this.view, { x, y, w, h } = SIGN, list = [];
    for (let i = 0; i <= 20; i++) list.push([x + 12 + (i * (w - 24)) / 20, y + 8]);
    for (let i = 1; i <= 2; i++) list.push([x + w - 9, y + 8 + (i * (h - 16)) / 3]);
    for (let i = 20; i >= 0; i--) list.push([x + 12 + (i * (w - 24)) / 20, y + h - 8]);
    for (let i = 2; i >= 1; i--) list.push([x + 9, y + 8 + (i * (h - 16)) / 3]);
    const step = Math.floor(now / 260);
    list.forEach(([a, b], i) => { const on = (i + step) % 3 !== 0; if (glow) { if (on) oval(ctx, a, b, 7, 7, `rgba(255,206,96,${0.8 * glow})`); } else oval(ctx, a, b, 4.500, 4.500, on ? '#ffe9a0' : '#8a5a34'); });
  }
}

const toneFor = (hall, id) => COLORS[hall.byId.get(id)?.color ?? 7].hex;

// Kumarhane olayının yeri; başka bir olaysa null
const SOLO = new Set(['stake', 'unstake', 'win', 'lose', 'even', 'chair', 'ante', 'stay', 'bust', 'aid']), AT_TABLE = new Set(['card', 'flip', 'house']);
export function luckSpot([kind, a], hall) {
  if (kind === 'spin' || kind === 'drop') return WHEEL;
  if (AT_TABLE.has(kind)) return CARD_TABLES[a];
  return SOLO.has(kind) ? hall.byId.get(a) ?? WHEEL : null;
}
