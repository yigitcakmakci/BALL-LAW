// Kumar salonundaki yeni oyunların sunucuyla tarayıcının birlikte kullandığı kuralları: poker, tek kollu makine,
// barbut, salyangoz yarışı, uçurtma. Oyunları yürüten server/poker.js ve server/salon.js'tir.
const { exp, sin, min, max, floor, round, PI } = Math;

// --- poker: elde iki, ortada beş kart ------------------------------------------------------

export const BLINDS = [2, 4], TURN = 22, REVEAL = 1.1, SHOWDOWN = 7; // kör bahisler; karar, kart açma ve sonuç süresi (sn)
export const RAISES = ['En az', 'Yarım pot', 'Pot', 'Hepsi'];
export const HANDS = ['Boş el', 'Çift', 'İki çift', 'Üçlü', 'Kent', 'Renk', 'Ful', 'Kare', 'Sıralı renk'];
// Salonun gediklileri: masada arkadaşın azsa boş sandalyelere otururlar. bold: atak mı, look: kılığı
export const REGULARS = [['Saatçi Vefa', 0.25, 2], ['Kâtip Sedat', 0.45, 5], ['Perihan Abla', 0.7, 8], ['Tekaüt Hakkı', 0.35, 11]].map(([name, bold, look]) => ({ name, bold, look }));
export const regularOf = (id) => (id < 0 ? REGULARS[-id - 1] : null);

const high = (c) => (c % 13 + 12) % 13; // as en büyüktür: 2 -> 0, papaz -> 11, as -> 12
const topRun = (bits) => { for (let t = 12; t > 3; t--) if (((bits >> (t - 4)) & 31) === 31) return t; return (bits & 0x100f) === 0x100f ? 3 : -1; }; // as, beşliden önce bir de sayılır
// 5-7 kartın en iyi beşlisi, büyük olan kazanır. Elin adı: HANDS[handOf(sayı)]
export function strength(cards) {
  const n = new Uint8Array(13), suits = [0, 0, 0, 0], size = [0, 0, 0, 0];
  let all = 0, kind = 0;
  for (const c of cards) { const r = high(c), s = floor(c / 13); n[r]++; all |= 1 << r; suits[s] |= 1 << r; size[s]++; }
  const flush = size.findIndex((k) => k > 4), best = [], pack = (k, list) => { kind = k; for (let i = 0; i < 5; i++) best[i] = list[i] ?? 0; };
  const tops = (bits, count, skip = 0) => { const list = []; for (let r = 12; r >= 0 && list.length < count; r--) if ((bits >> r) & 1 && !((skip >> r) & 1)) list.push(r); return list; };
  const same = (k) => { const list = []; for (let r = 12; r >= 0; r--) if (n[r] === k) list.push(r); return list; };
  const four = same(4), three = same(3), two = same(2), run = topRun(all), pure = flush < 0 ? -1 : topRun(suits[flush]);
  if (pure >= 0) pack(8, [pure]);
  else if (four.length) pack(7, [four[0], ...tops(all, 1, 1 << four[0])]);
  else if (three.length && three.length + two.length > 1) pack(6, [three[0], max(three[1] ?? -1, two[0] ?? -1)]);
  else if (flush >= 0) pack(5, tops(suits[flush], 5));
  else if (run >= 0) pack(4, [run]);
  else if (three.length) pack(3, [three[0], ...tops(all, 2, 1 << three[0])]);
  else if (two.length > 1) pack(2, [two[0], two[1], ...tops(all, 1, (1 << two[0]) | (1 << two[1]))]);
  else if (two.length) pack(1, [two[0], ...tops(all, 3, 1 << two[0])]);
  else pack(0, tops(all, 5));
  return best.reduce((v, r) => v * 13 + r, kind);
}
export const handOf = (value) => floor(value / 371293); // 13 üzeri 5

// Ortadaki fişler ve kimin ne alacağı. puts: [{ id, put, live }]. Az fişle giren, yalnızca kendi koyduğu kadarını herkesten alır
export function potsOf(puts) {
  const levels = [...new Set(puts.filter((q) => q.live).map((q) => q.put))].sort((a, b) => a - b), pots = [];
  let from = 0;
  levels.forEach((to, i) => {
    const last = i === levels.length - 1, sum = puts.reduce((s, q) => s + max(0, (last ? q.put : min(q.put, to)) - min(q.put, from)), 0);
    pots.push({ sum, who: puts.filter((q) => q.live && q.put >= to).map((q) => q.id) });
    from = to;
  });
  return pots;
}

// Seçilen artırışın masadaki karşılığı; eldeki yetmezse hepsi. n: RAISES sırası, bet: önündeki, have: cebindeki
export function raiseTo({ level, gap, pot }, bet, have, n) {
  const all = bet + have, least = level + gap;
  return min(all, max(least, n === 3 ? all : n ? level + round((pot + level - bet) * (n === 1 ? 0.5 : 1)) : least));
}

// --- tek kollu makine ------------------------------------------------------------------------

export const PULL = 10, REELING = 2.5, JACKPOT = 300, FEED = 2; // bir kolun fişi, makaraların dönüşü (sn), ikramiyenin tabanı ve boş geçen her kolun payı
export const STOPS = [0.9, 1.6, 2.35]; // makaraların durduğu anlar
// Makaranın üstündeki sıra. 0 mühür, 1 çay, 2 terazi, 3 lale (kartların takımlarıyla aynı)
export const STRIP = [1, 3, 0, 1, 2, 3, 1, 3, 1, 2, 0, 3, 1, 2, 3, 1, 0, 1, 2, 3, 1, 3, 0, 2, 1];
export const PAYS = [0, 5, 20, 10]; // üçü bir olunca kaç kat; mühürde ortadaki ikramiye
// Üç makarada görünen: { times, big }. İki mühür fişi geri verir
export function lineOf(stops) {
  const [a, b, c] = stops.map((k) => STRIP[k]);
  if (a === b && b === c) return a === 0 ? { times: 0, big: true } : { times: PAYS[a], big: false };
  return { times: [a, b, c].filter((s) => s === 0).length === 2 ? 1 : 0, big: false };
}

// --- barbut --------------------------------------------------------------------------------------

export const DICE_BET = 14, HOLD = 7, ROLLING = 1.25, DICE_PAY = 4; // bahis, atanın eli, zarın yuvarlanışı, sonuç (sn)
const WINS = ['33', '55', '66', '56'], LOSES = ['11', '22', '44', '12'];
// 1: atan kazandı, -1: kaybetti, 0: bir daha atılır
export const verdict = (a, b) => { const k = `${min(a, b)}${max(a, b)}`; return WINS.includes(k) ? 1 : LOSES.includes(k) ? -1 : 0; };
export const DICE_SPOTS = [ // ekrandaki yerleri, SCREEN birimiyle
  { name: 'Atan kazanır', x: 40, y: 76, w: 340, h: 262, pairs: [[3, 3], [5, 5], [6, 6], [5, 6]] },
  { name: 'Atan kaybeder', x: 824, y: 76, w: 340, h: 262, pairs: [[1, 1], [2, 2], [4, 4], [1, 2]] },
];

// --- salyangoz yarışı -------------------------------------------------------------------------------

export const SNAILS = [['Acele', '#d23c36'], ['Dilekçe', '#3c6fd1'], ['Pazartesi', '#2f8a5f'], ['Mola', '#e08a1f'], ['Tensikat', '#7a4bc4'], ['Yıldırım', '#c2456f']].map(([name, tone]) => ({ name, tone }));
export const RACE_ROWS = SNAILS.map((q, i) => ({ name: q.name, x: 16, y: 44 + i * 53, w: 1172, h: 51 })); // ekrandaki yolları
export const RACE_BET = 20, RACING = 17, RACE_PAY = 6; // bahis, birincinin süresi, sonuç (sn)
// Kazanma payı p olana ödenen kat: kasaya yüzde altı kalır
export const oddsOf = (p) => max(1.2, min(30, floor((0.94 / p) * 10) / 10));
const wave = (seed, i, k) => { const v = sin(seed * 12.9898 + i * 78.233 + k * 37.719) * 43758.5453; return v - floor(v); };
// i numaralı salyangoz yolun neresinde (0-1). end: yolu bitirdiği an. Yarış boyunca kâh hızlanır kâh durur
export function crawl(seed, i, end, t) {
  const u = max(0, min(1, t / end)), a = [0.08, 0.02, 0.0035];
  return a.reduce((x, amp, k) => { const q = wave(seed, i, k) * 2 * PI, n = 2 * PI * (k * 2 + 1); return x + amp * (0.45 + 0.55 * wave(seed, i, k + 9)) * (sin(n * u + q) - sin(q)); }, u);
}

// --- uçurtma -------------------------------------------------------------------------------------------

export const KITE_BET = 9, SNAPPED = 4.5, KITE_TOP = 50, LATE = 0.25; // bahis, kopunca bekleme (sn), en yüksek kat, geç basana tanınan süre
export const climb = (t) => exp(0.14 * max(0, t)); // t saniye uçan uçurtmanın katı
export const kiteTime = (m) => Math.log(m) / 0.14;
// r: 0-1 arası zar. İp m kata varmadan 0,96/m olasılıkla kopmamıştır
export const snapAt = (r) => max(1, min(KITE_TOP, floor((0.96 / (1 - r)) * 100) / 100));
