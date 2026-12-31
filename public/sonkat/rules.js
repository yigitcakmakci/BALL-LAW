// SON KAT'ın sayıları, apartmanın kuruluşu ve yasa kartları. Yükseklik yukarı doğru eksidir, zemin 0.
import { dice } from '../durak/road.js';
export const LEAST = 3, ROUNDS = 5, BARE = 4, LONG = 110; // LONG: tur en çok bu kadar sürer (sn)
export const W = 1000, R = 20, ROW = 126, ROWS = 17, ROOF = -(ROWS + 1) * ROW; // eni, top, katların arası, kat, çatının yüksekliği
export const SPEED = 285, JUMP = 735, GRAVITY = 1720, HOP = 690, SPRING = 1010; // yürüyüş, zıplama, çekim, kafaya basınca, çamaşır ipi
export const PULL = { side: 58, up: 118, cool: 1.8, down: 520, lift: 430 }, SPLASH = { side: 78, up: 230, cool: 2.4 };
export const RISE = [15, 0.78]; // suyun hızı: başlangıç ve her saniye eklenen
export const PAY = { roof: 2 };

const { floor, max, min } = Math;
// Pervazlar, balkonlar, klimalar, çamaşır ipleri: alttan geçilir, üstüne basılır. Her katta bir öncekinden zıplanabilen yer vardır
export function build(seed) {
  const rng = dice(seed), out = [{ kind: 'zemin', x: -40, y: 0, w: W + 80 }]; let was = [0, 1, 2, 3, 4];
  for (let r = 1; r <= ROWS; r++) {
    const wide = r % 5 === 0, count = wide ? 5 : rng() < 0.45 ? 3 : 2, slots = [];
    if (wide) { const gap = floor(rng() * 5); slots.push(...[0, 1, 2, 3, 4].filter((s) => s !== gap)); } else while (slots.length < count) { const near = [0, 1, 2, 3, 4].filter((s) => !slots.includes(s) && was.some((q) => Math.abs(q - s) <= 1)); slots.push(near[floor(rng() * near.length)]); }
    for (const s of slots) { const q = rng(), kind = wide ? 'kat' : q < 0.2 && r > 1 ? 'ip' : q < 0.42 ? 'klima' : q < 0.72 ? 'balkon' : 'pervaz', w = { kat: 200, ip: 170, klima: 92, balkon: 168, pervaz: 128 }[kind], x = s * 200 + (200 - w) * (wide ? 0 : rng()); out.push({ kind, x, y: -r * ROW, w, row: r, ...(kind === 'ip' && { spring: true }) }); }
    was = slots;
  }
  out.push({ kind: 'cati', x: -40, y: ROOF, w: W + 80, row: ROWS + 1 }, { kind: 'depo', x: 380, y: ROOF - ROW, w: 240, row: ROWS + 2 }, { kind: 'anten', x: 120, y: ROOF - ROW, w: 100, row: ROWS + 2 }, { kind: 'canak', x: 780, y: ROOF - ROW, w: 100, row: ROWS + 2 }, { kind: 'tepe', x: 440, y: ROOF - ROW * 2, w: 120, row: ROWS + 3 });
  return out;
}
export const slot = (x) => max(0, min(4, floor(x / 200)));

export const SONKAT_WHO = {
  ziplayan: { text: 'Zıplayan', hint: 'en çok 3 saniyede bir' },
  basan: { text: 'Birinin kafasına basan', hint: 'üstünden sekerken' },
  basilan: { text: 'Kafasına basılan', hint: 'kim basarsa bassın' },
  ceken: { text: 'Ayaktan çeken', hint: 'isabet ederse' },
  cekilen: { text: 'Ayağından çekilen', hint: 'kim çekerse çeksin' },
  dusen: { text: 'İki kat birden düşen', hint: 'bir yere konunca' },
  ipte: { text: 'Çamaşır ipine basan', hint: 'her basışta' },
  duran: { text: '3 saniye duran', hint: 'durdukça tekrarlar' },
  tepede: { text: 'En yukarıda olan', hint: '7 saniyede bir' },
  altta: { text: 'En aşağıda olan', hint: '7 saniyede bir' },
  kiyida: { text: 'Suya bir karış kalan', hint: 'ayağı değmeden' },
  yarida: { text: 'Binanın yarısına varan', hint: 'turda bir kez' },
};
export const SONKAT_WHAT = {
  hizli: { text: 'hızlanır', hint: '4 saniye', shout: 'HIZLANDI' },
  yavas: { text: 'ağırlaşır', hint: '4 saniye', shout: 'AĞIRLAŞTI' },
  don: { text: 'havada bile donar', hint: 'bir buçuk saniye', shout: 'DONDU' },
  ters: { text: 'ters yöne gider', hint: '3 saniye', shout: 'TERS DÖNDÜ' },
  kay: { text: 'ıslak ayakla kayar', hint: '5 saniye', shout: 'KAYIYOR' },
  firla: { text: 'yukarı fırlar', hint: 'iki kat kadar', shout: 'FIRLADI' },
  agir: { text: 'zıplayamaz', hint: '2 saniye', shout: 'AYAĞI TUTMUYOR' },
  sekme: { text: 'durmadan zıplar', hint: '4 saniye', shout: 'DURAMIYOR' },
  takas: { text: 'en yukarıdakiyle yer değiştirir', hint: 'en yukarıdaki kendisiyse en aşağıdakiyle', shout: 'YER DEĞİŞTİ' },
  su: { text: 'suyu yükseltir', hint: 'yarım kat', shout: 'SU GELİYOR' },
  balon: { text: 'şemsiyesini açar', hint: '4 saniye, yavaş yavaş iner', shout: 'ŞEMSİYE' },
  puan: { text: '1 puan kazanır', hint: 'o an', shout: 'PUAN' },
};
