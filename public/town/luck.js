// Hanın altındaki salonda sunucuyla tarayıcının birlikte kullandığı kurallar: rulet örtüsü, 21'in sayımı, E ile
// yapılacaklar. Öbür oyunlarınki games.js'tedir. Masaları yürüten server/casino.js'tir. Fiş maçlara karışmaz.
import { BARBUT, CARD_TABLES, CASH, KITE, POKER, ROULETTE, SALON, SLOTS, TRACK, zoneAt } from './plan.js';
import { PULL } from './games.js';

export const PURSE = 100, AID = 50; // odaya girenin fişi, sıfırı tüketene kasanın veresiyesi
export const STAKES = [5, 10, 25, 50, -1]; // 1-5 tuşları; -1 eldeki her şey
export const BETTING = 18, SPINNING = 6.2, PAYING = 4.5; // rulet: ilk fişten sonra bahis, topun dönüşü, ödeme (sn)
export const DEALING = 10, THINKING = 14, SHOWING = 4; // 21: ilk fişten sonra bahis, karar, sonuç (sn)

// --- rulet -------------------------------------------------------------------------------

export const ORDER = [0, 32, 15, 19, 4, 21, 2, 25, 17, 34, 6, 27, 13, 36, 11, 30, 8, 23, 10, 5, 24, 16, 33, 1, 20, 14, 31, 9, 22, 18, 29, 7, 28, 12, 35, 3, 26];
const RED = new Set([1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36]);
export const toneOf = (n) => (n === 0 ? 'yeşil' : RED.has(n) ? 'kırmızı' : 'siyah');

// Masanın ekrandaki ölçüsü, çark ve örtü bu ekranın birimiyledir (felt.js çizer)
export const SCREEN = [1204, 372], WHEEL = { x: 156, y: 190, r: 132 }, GRID = { x: 310, y: 58, cell: 62, row: 54 };
// Örtüdeki yerler: { name, x, y, w, h, pays, has(n) }. pays: konan fişin kaç katı kazanılır
const { x: X, y: Y, cell: C, row: R } = GRID, spot = (name, x, y, w, h, pays, has, tone = null) => ({ name, x, y, w, h, pays, has, tone });
export const SPOTS = [
  spot('0', X, Y, C, C * 3, 35, (n) => n === 0, 'yeşil'),
  ...Array.from({ length: 36 }, (_, i) => spot(String(i + 1), X + C * (1 + Math.floor(i / 3)), Y + C * (2 - (i % 3)), C, C, 35, (n) => n === i + 1, toneOf(i + 1))),
  ...['Üst sıra', 'Orta sıra', 'Alt sıra'].map((name, i) => spot(name, X + C * 13, Y + C * i, C, C, 2, (n) => n > 0 && n % 3 === (3 - i) % 3)),
  ...['İlk 12', 'Orta 12', 'Son 12'].map((name, i) => spot(name, X + C * (1 + i * 4), Y + C * 3, C * 4, R, 2, (n) => n > i * 12 && n <= i * 12 + 12)),
  ...[['1-18', (n) => n > 0 && n < 19], ['Çift', (n) => n > 0 && n % 2 === 0], ['Kırmızı', (n) => toneOf(n) === 'kırmızı', 'kırmızı'], ['Siyah', (n) => toneOf(n) === 'siyah', 'siyah'], ['Tek', (n) => n % 2 === 1], ['19-36', (n) => n > 18]]
    .map(([name, has, tone], i) => spot(name, X + C * (1 + i * 2), Y + C * 3 + R, C * 2, R, 1, has, tone)),
];
export const spotAt = (x, y) => SPOTS.findIndex((q) => x >= q.x && x < q.x + q.w && y >= q.y && y < q.y + q.h);

// --- 21 ----------------------------------------------------------------------------------

// Kart 0-51 arası bir sayıdır: 13'lük dört takım, sırasıyla as, 2-10, vale, kız, papaz. -1: kapalı kart
export const rankOf = (c) => c % 13, suitOf = (c) => Math.floor(c / 13);
export const RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];

export const LIMIT = 21, HOUSE_STOP = 17; // memur bu toplamda durur
export function worth(cards) {
  let sum = 0, aces = 0;
  for (const c of cards) { if (c < 0) continue; const r = rankOf(c); if (r === 0) aces++; sum += r === 0 ? 1 : Math.min(r + 1, 10); }
  const soft = aces > 0 && sum + 10 <= LIMIT;
  return { sum: soft ? sum + 10 : sum, soft };
}
// İlk iki kartla 21
export const natural = (cards) => cards.length === 2 && worth(cards).sum === LIMIT;

// --- masaların başı ------------------------------------------------------------------------

export const inSalon = (p) => !!p && zoneAt(p.x, p.y) === SALON;
const gap = (q, p) => Math.hypot(Math.max(q.x - p.x, 0, p.x - q.x - q.w), Math.max(q.y - p.y, 0, p.y - q.y - q.h));
const HOLD = 130; // itilen oyuncunun ekranı kapanmasın: masa bu kadar uzaktan da bırakılmaz
export const beside = (q, p, reach = HOLD) => gap(q, p) < reach; // masanın başında mı
export const atWheel = (p, reach) => beside(ROULETTE, p, reach);
export const atSlot = (p) => SLOTS.findIndex((q) => Math.abs(q.at.x - p.x) <= 60 && Math.abs(q.at.y - p.y) < 62); // her makine önündeki payı tutar, arada boşluk kalmaz
// Ayakta oynananlar: masa ekranının adı ve başında durulup durulmadığı
export const STANDS = {
  wheel: { text: 'Rulet oyna', near: atWheel, x: ROULETTE.x + ROULETTE.w / 2, y: ROULETTE.y + 40 },
  dice: { text: 'Barbut oyna', near: (p, reach) => beside(BARBUT, p, reach), x: BARBUT.x + BARBUT.w / 2, y: BARBUT.y + 40 },
  race: { text: 'Salyangozlara oyna', near: (p, reach) => beside(TRACK, p, reach), x: TRACK.x + TRACK.w / 2, y: TRACK.y + 40 },
  kite: { text: 'Uçurtmaya oyna', near: (p, reach) => beside(KITE, p, reach), x: KITE.x + KITE.w / 2, y: KITE.y + 10 },
  slots: { text: `Kolu çek: ${PULL} fiş`, near: (p) => atSlot(p) >= 0 },
};

// --- E ile yapılabilecekler ----------------------------------------------------------------

// Oturulan yer: 0-1 bilek güreşi, 2-9 21 masaları, 10-15 poker
export const POKER_SEAT = 2 + CARD_TABLES.length * 4;
export const seatId = (table, n) => 2 + table * 4 + n, seatOf = (seat) => (seat >= 2 && seat < POKER_SEAT ? { table: Math.floor((seat - 2) / 4), n: (seat - 2) % 4 } : null);
// Oyuncunun ortada duran fişleri. luck: sunucuda Casino, tarayıcıda gelen durum
const mine = (list, id, of) => list.reduce((s, q) => s + (q && (q.id ?? q.by) === id ? of(q) : 0), 0);
export const staked = (luck, id) => mine(luck.wheel.bets, id, (b) => b.sum) + luck.tables.reduce((s, t) => s + (t.phase === 'pay' ? 0 : mine(t.seats, id, (q) => q.stake)), 0)
  + (luck.poker.phase === 'bet' ? mine(luck.poker.seats, id, (q) => q.put) : 0) + mine(luck.slots.list, id, () => PULL)
  + ['dice', 'race', 'kite'].reduce((s, k) => s + (luck[k].phase === 'pay' ? 0 : mine(luck[k].bets, id, (b) => (b.out ? 0 : b.sum))), 0);
export const chipsOf = (luck, id) => luck.purse.get(id)?.chips ?? PURSE;

export function luckOffers(luck, p) {
  if (!inSalon(p)) return [];
  const far = (q) => Math.hypot(q.x - p.x, q.y - p.y), list = [], chips = chipsOf(luck, p.id);
  CARD_TABLES.forEach((t, k) => t.seats.forEach((q, n) => { if (far({ x: q.x, y: q.y + 16 }) < 52 && !luck.tables[k].seats[n]) list.push({ kind: 'chair', n: k * 4 + n, text: '21 masasına otur', x: q.x, y: q.y }); }));
  POKER.seats.forEach((q, n) => { if (far({ x: q.x, y: q.y + 16 }) < 54 && !luck.poker.seats[n]) list.push({ kind: 'chair', n: POKER_SEAT - 2 + n, text: 'Poker masasına otur', x: q.x, y: q.y }); });
  for (const [desk, q] of Object.entries(STANDS)) if (q.near(p, 74)) { const at = q.x ? q : SLOTS[atSlot(p)]; list.push({ kind: 'desk', desk, text: q.text, x: q.x ?? at.x + 44, y: at.y }); }
  if (far(CASH.at) < 80 && chips < STAKES[0] && !staked(luck, p.id)) list.push({ kind: 'aid', text: `Veresiye al: ${AID} fiş`, x: CASH.at.x, y: CASH.at.y - 40 });
  return list;
}
