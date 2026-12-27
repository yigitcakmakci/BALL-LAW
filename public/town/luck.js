// Hanın talih köşesinde sunucuyla tarayıcının birlikte kullandığı kurallar: rulet örtüsü, 21'in sayımı ve masa yasaları.
// Masaları yürüten server/casino.js'tir. Fiş yalnızca mahallede geçer, maçlara karışmaz.
import { BAR, CARD_TABLES, ROULETTE } from './plan.js';

export const PURSE = 100, AID = 50; // odaya girenin fişi, sıfırı tüketene hancının veresiyesi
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

// En çok kaybeden, sonraki el için bunlardan birini masaya yasa yapar
export const HOUSE_LAWS = {
  acik: 'Memurun iki kartı da açıktır',
  sinir: 'Sınır 21 değil 24\'tür',
  resim: 'Resimli kartlar 1 sayılır',
  kat: 'Kazanan iki katını alır',
  esit: 'Berabere kalan kazanır',
  bes: 'Batmadan 5 kart toplayan kazanır',
  mola: 'Memur 14\'te durur',
};
export const limitOf = (law) => (law === 'sinir' ? 24 : 21);
export function worth(cards, law) {
  let sum = 0, aces = 0;
  for (const c of cards) { if (c < 0) continue; const r = rankOf(c); if (r === 0) aces++; sum += r === 0 ? 1 : r > 9 ? (law === 'resim' ? 1 : 10) : r + 1; }
  const soft = aces > 0 && sum + 10 <= limitOf(law);
  return { sum: soft ? sum + 10 : sum, soft };
}
// İlk iki kartla tam sınır
export const natural = (cards, law) => cards.length === 2 && worth(cards, law).sum === limitOf(law);

// Rulet masasının başında mı
export const atWheel = (p) => Math.hypot(Math.max(ROULETTE.x - p.x, 0, p.x - ROULETTE.x - ROULETTE.w), Math.max(ROULETTE.y - p.y, 0, p.y - ROULETTE.y - ROULETTE.h)) < 74;

// --- E ile yapılabilecekler ----------------------------------------------------------------

// Oturulan yer: 0-1 bilek güreşi, 2 ve sonrası 21 masaları
export const seatId = (table, n) => 2 + table * 4 + n, seatOf = (seat) => (seat >= 2 ? { table: Math.floor((seat - 2) / 4), n: (seat - 2) % 4 } : null);
// Oyuncunun ortada duran fişleri
export const staked = (luck, id) => luck.wheel.bets.reduce((s, b) => s + (b.id === id ? b.sum : 0), 0) + luck.tables.reduce((s, t) => s + (t.phase === 'pay' ? 0 : t.seats.reduce((m, q) => m + (q?.id === id ? q.stake : 0), 0)), 0);
export const chipsOf = (luck, id) => luck.purse.get(id)?.chips ?? PURSE;

export function luckOffers(luck, p) {
  const far = (q) => Math.hypot(q.x - p.x, q.y - p.y), list = [], chips = chipsOf(luck, p.id);
  CARD_TABLES.forEach((t, k) => t.seats.forEach((q, n) => { if (far({ x: q.x, y: q.y + 16 }) < 52 && !luck.tables[k].seats[n]) list.push({ kind: 'chair', n: k * 4 + n, text: '21 masasına otur', x: q.x, y: q.y }); }));
  if (atWheel(p)) list.push({ kind: 'wheel', text: 'Rulet oyna', x: ROULETTE.x + ROULETTE.w / 2, y: ROULETTE.y + 40 });
  if (far(BAR.at) < 80 && chips < STAKES[0] && !staked(luck, p.id)) list.push({ kind: 'aid', text: `Veresiye al: ${AID} fiş`, x: BAR.at.x, y: BAR.at.y - 40 });
  return list;
}
