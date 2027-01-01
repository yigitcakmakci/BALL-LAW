// Hem sunucunun hem tarayıcının kullandığı ortak bilgiler: kartlar ve arena ölçüleri.
// Yeni kart eklemek için buraya yaz, etkisini server/arena.js içinde tanımla.

export const WHO = {
  dash: { text: 'Atılan', hint: 'her atılışta' },
  hit: { text: 'Birine çarpan', hint: 'hızlı gelen taraf sayılır' },
  swapped: { text: 'Yer değiştiren', hint: 'yer değişen iki kişi de', needs: 'swap' },
  still: { text: '2 saniye duran', hint: 'durdukça tekrarlar' },
  edge: { text: 'Kenara yaklaşan', hint: 'kesik çizgiyi her geçişte' },
  blasted: { text: 'Patlamaya yakalanan', hint: 'bomba kimin olursa olsun', needs: 'bomb' },
  kill: { text: 'Birini eleyen', hint: 'düşmeden önce son çarpan' },
  leader: { text: 'Puanı en yüksek olan', hint: '5 saniyede bir' },
  last: { text: 'Puanı en düşük olan', hint: '5 saniyede bir' },
  struck: { text: 'Çarpılan', hint: 'yavaş kalan taraf sayılır' },
  center: { text: 'Ortaya giren', hint: 'ortadaki daireye her girişte' },
  betted: { text: 'Üstüne bahis oynanan', hint: 'düşenler ona oynadığı an', min: 4 }, // daha az kişide bahis neredeyse hiç olmaz
};

export const WHAT = {
  grow: { text: 'büyür', hint: 'ağırlaşır, zor itilir', shout: 'BÜYÜDÜ' },
  swap: { text: 'en yakındakiyle yer değiştirir', hint: 'hızları da değişir', shout: 'YER DEĞİŞTİ' },
  bomb: { text: 'bomba bırakır', hint: 'bir buçuk saniyede patlar', shout: 'BOMBA' },
  pull: { text: 'herkesi kendine çeker', hint: 'arenanın her yerinden', shout: 'GEL BURAYA' },
  ice: { text: 'buzdaymış gibi kayar', hint: '3 saniye', shout: 'KAYIYOR' },
  reverse: { text: 'sağını solunu şaşırır', hint: '3 saniye', shout: 'TERS DÖNDÜ' },
  shrink: { text: 'küçülüp hızlanır', hint: 'ama kolay uçar', shout: 'KÜÇÜLDÜ' },
  decoy: { text: 'sahte kopyasını çıkarır', hint: 'kopya 6 saniye yaşar', shout: 'KOPYALANDI' },
  rope: { text: 'en yakındakine iple bağlanır', hint: 'biri düşerse öbürünü de çeker', shout: 'BAĞLANDI' },
  hide: { text: 'görünmez olur', hint: '4 saniye, yalnızca gözleri kalır', shout: 'KAYBOLDU' },
  trail: { text: 'arkasında buz izi bırakır', hint: 'ize basan kayar', shout: 'BUZ İZİ' },
  shield: { text: 'sıradaki çarpmayı geri yansıtır', hint: '8 saniye içinde', shout: 'KALKAN' },
};

// Doğrudan bağlantı kurulurken iki tarafın dış adresini öğrenmek için
export const STUN = ['stun:stun.cloudflare.com:3478', 'stun:stun.l.google.com:19302'];

export const MAX_PLAYERS = 8;
export const MAX_RULES = 7;
export const MAX_CHAIN = 5;
export const GUESS_POINTS = 2; // gizli maddeyi ilk çözene
export const APPEAL_COST = 2; // davayı kaybedenden
export const BRIBE_MAX = 3; // tek teklifte en çok
export const BET_POINTS = 2; // sıradaki düşeni bilen hayalete; iki kişi kaldıysa 1

export const ARENA_R = 500;
export const BOMB_R = 175;
export const FROST_R = 34; // buz izindeki tek lekenin yarıçapı
export const ROUND_LIMIT = 45;

// Arena 6. saniyeden sonra daralır ve 44. saniyede tamamen yok olur.
export function arenaRadius(t) {
  if (t < 6) return ARENA_R;
  if (t < 36) return ARENA_R - (ARENA_R - 150) * ((t - 6) / 30);
  if (t < 44) return 150 * (1 - (t - 36) / 8);
  return 0;
}

// Durum bayrakları (sunucu -> tarayıcı, bit olarak)
export const TOSS_TIME = 0.36; // aşırılan bu kadar saniye havada kalır
export const SLIPPER_TIME = 0.35; // tribünden atılan terliğin uçuşu
export const F_ICE = 1;
export const F_REVERSE = 2;
export const F_BOOST = 4;
export const F_DASH = 8;
export const F_HIDE = 16;
export const F_SHIELD = 32;

export const COLORS = [
  { name: 'kırmızı', hex: '#e0312f' },
  { name: 'mavi', hex: '#1768d8' },
  { name: 'turuncu', hex: '#f07d00' },
  { name: 'yeşil', hex: '#1f9640' },
  { name: 'mor', hex: '#8a35d1' },
  { name: 'pembe', hex: '#ee4a97' },
  { name: 'turkuaz', hex: '#0897a6' },
  { name: 'siyah', hex: '#353b48' },
  { name: 'sarı', hex: '#e3b400' },
  { name: 'kahverengi', hex: '#8a5426' },
  { name: 'fıstık yeşili', hex: '#86c81e' },
  { name: 'açık mavi', hex: '#5db7f2' },
];

// Oyun gecesi: maç sayısı seçenekleri ve bir maçın puanları. SUMO'da ilk üç, takımlı modlarda kazanan takım ve her takımın en iyisi
export const EVENING = { lengths: [3, 5], places: [4, 2, 1], win: 3, star: 1 };

// Takım işareti: ekranda kaldığı süre (saniye) ve iki işaret arasındaki bekleme (ms)
export const MARK = { pvp: 5, ferman: 9, derbi: 4, cool: 900 };
