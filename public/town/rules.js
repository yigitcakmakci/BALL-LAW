// Mahallenin sunucuyla tarayıcının birlikte kullandığı kuralları. Hareketli kısmı server/hall.js'tedir.
import { ARM, DOORS, FLOOR, TIPS, TOOLS, inside, near } from './plan.js';
import { luckOffers } from './luck.js';

export const SIP = 9; // bir bardak çay kaç saniye sürer
export const SEALS = 5, BOARDING = 10; // saklı mühür sayısı, dolmuşun beklediği süre (sn)
// Handa çalanlar: band 0 Han takımı, 1 Orta Çağ hanı. dance: halay kurulunca başlayanlar
export const SONGS = [['koz', 'Köz', 0], ['kasik', 'Kaşık', 0], ['omuz', 'Omuz Omuza', 0, true], ['ocak', 'Ocak Başı', 1], ['fici', 'Fıçı', 1], ['halka', 'Halka', 1, true]].map(([id, name, band, dance = false]) => ({ id, name, band, dance }));
// Oyun gecesinde sıradaki oyun meydanda seçilir: herkes aynı halkadaysa SURE saniyede biter, son LATE saniyede aday gösterilemez
export const SURE = 4, LATE = 5;
// Bir maç ortalama kaç dakika sürer (beş kişi, yasalı). İlk yedisi oynanarak ölçüldü, kalanı botlu maçlardan
export const MINUTES = { klasik: 6, pvp: 9, ferman: 17, yakartop: 4, cevirme: 10, hasimlar: 10, hisar: 10, kalabalik: 8, kepenk: 9, camasir: 9, sonkat: 6, emanet: 8, divan: 12, kacak: 9, durak: 12, yol: 7, derbi: 7, golf: 7 };
export const BUS = { w: 356, h: 104, y: 1040, stop: 1722, door: 214 }; // y: arkadaki tekerin hizası, door: kapının burundan uzaklığı
export const doorOf = (bus) => [bus.x + BUS.w - BUS.door + 24, BUS.y + BUS.h + 26];

// Halay varsa ve p birinin yanındaysa zincirin sonu, yoksa null
export function tailFor(town, p) {
  const { chain, byId } = town, last = byId.get(chain.at(-1));
  return last && chain.length < 8 && chain.some((id) => { const q = byId.get(id); return q && Math.hypot(q.x - p.x, q.y - p.y) < 120; }) ? last : null;
}

// E ile yapılabilecek en yakın şey: { kind, n, text, x, y }. Tarayıcı ipucunu, sunucu işin kendisini buradan bulur
export function offerFor(town, p) {
  if (!p?.alive || p.fly || p.aboard || town.bus?.phase === 'suck') return null;
  const { hypot } = Math, { arm, cats, chain, players } = town;
  if (p.seat >= 2) return null; // 21 masasının kendi tuşları var
  if (p.seat !== null) return { kind: 'stand', text: 'Masadan kalk', x: p.x, y: p.y };
  if (p.tool !== null) return { kind: 'drop', text: 'Çalgıyı bırak', x: p.x, y: p.y };
  if (chain.includes(p.id)) return { kind: 'unlink', text: 'Halaydan çık', x: p.x, y: p.y };
  const list = [];
  if (near(TIPS, p.x, p.y, 62)) list.push({ kind: 'tips', text: 'Şarkı iste', x: TIPS.x, y: TIPS.y });
  TOOLS.forEach((q, n) => { if (hypot(q.x - p.x, q.y - p.y) < 44 && !players.some((o) => o.tool === n)) list.push({ kind: 'tool', n, text: `${q.name} çal`, x: q.x, y: q.y }); });
  ARM.seats.forEach((q, n) => { if (hypot(q.x - p.x, q.y - p.y) < 58 && arm.seats[n] === null) list.push({ kind: 'arm', n, text: 'Bilek güreşine otur', x: q.x, y: q.y }); });
  if (!town.poll) DOORS.forEach((q, n) => { if (!q.auto && hypot(q.x - p.x, q.y - p.y) < q.r) list.push({ kind: 'door', n, text: q.text, x: q.x, y: q.y }); });
  for (const c of cats) if (c.mood !== 'run' && hypot(c.x - p.x, c.y - p.y) < 74) list.push({ kind: 'cat', n: c.i, text: 'Kediyi sev', x: c.x, y: c.y });
  if (town.luck) list.push(...luckOffers(town.luck, p));
  list.sort((a, b) => hypot(a.x - p.x, a.y - p.y) - hypot(b.x - p.x, b.y - p.y));
  if (list.length) return list[0];
  if (tailFor(town, p)) return { kind: 'link', text: 'Halaya katıl', x: p.x, y: p.y };
  if (inside(FLOOR, p.x, p.y) && !chain.length) return { kind: 'link', text: 'Halay başı ol', x: p.x, y: p.y };
  return null;
}
