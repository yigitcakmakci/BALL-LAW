// YAKARTOP'un sayıları ve yasa kartları. Saha enine uzanır: [kenar 1] [sıfırıncı takım] [birinci takım] [kenar 0]
export const LEAST = 4, ROUNDS = 5, BARE = 3; // tur sayısı: çoğunu alan maçı kazanır
export const FIELD = { w: 1560, h: 780 }, SIDE = 150, MID = 780, R = 31, BALL = 17;
export const SPEED = 265, THROW = [640, 520], CHARGE = 0.7, LIVE = 330, DRAG = 0.42, ROLL = 1.5; // yürüyüş, atış (en az, dolunca eklenen), dolma süresi, altında yakmaz, havada ve yerde yavaşlama
export const CATCH = { time: 0.34, cool: 1.5 }, HOLD = 6, SAFE = 1.2, LATE = [45, 8, 6], LONG = 100; // tutma, elde tutma sınırı, dönenin korunması, [kaçıncı saniyeden, kaç saniyede bir, en çok kaç top]
export const PAY = { hit: 2, catch: 3, win: 2 };
export const FLY = { time: 0.6, kick: 0.1, push: 560, up: 150 }, BONK = 0.95; // vurulanın kenara uçuşu: toplam süre, ilk itiliş, itilişin hızı, yükseklik; son vuran topun kafaya inişi (sn)

// Bir oyuncunun durabildiği yer
export const zone = (team, out) => (out ? (team ? { x: 0, w: SIDE } : { x: FIELD.w - SIDE, w: SIDE }) : team ? { x: MID, w: MID - SIDE } : { x: SIDE, w: MID - SIDE });

export const YAKARTOP_WHO = {
  atan: { text: 'Top atan', hint: 'her atışta' },
  vuran: { text: 'Birini vuran', hint: 'kenardan da olur' },
  vurulan: { text: 'Vurulan', hint: 'kenara geçerken' },
  tutan: { text: 'Topu havada tutan', hint: 'canını kurtarırken' },
  siyiran: { text: 'Topu kıl payı kaçıran', hint: 'yanından geçen topla' },
  bekleten: { text: 'Topu elinde bekleten', hint: '3 saniye' },
  cizgide: { text: 'Orta çizgiye basan', hint: 'değdiği an' },
  duran: { text: '3 saniye duran', hint: 'durdukça tekrarlar' },
  donen: { text: 'Kenardan dönen', hint: 'sahaya girerken' },
  sonkalan: { text: 'Takımının son oyuncusu', hint: '6 saniyede bir' },
  toplayan: { text: 'Yerden top alan', hint: 'her alışta' },
  kenarda: { text: 'Kenarda bekleyen', hint: '7 saniyede bir' },
};
export const YAKARTOP_WHAT = {
  hizli: { text: 'hızlanır', hint: '4 saniye', shout: 'HIZLANDI' },
  yavas: { text: 'ağırlaşır', hint: '4 saniye', shout: 'AĞIRLAŞTI' },
  don: { text: 'donar', hint: 'bir buçuk saniye', shout: 'DONDU' },
  ters: { text: 'ters yöne koşar', hint: '3 saniye', shout: 'TERS DÖNDÜ' },
  kay: { text: 'buzda gibi kayar', hint: '5 saniye', shout: 'KAYIYOR' },
  dev: { text: 'dev olur', hint: '6 saniye, vurması kolay', shout: 'DEV' },
  cuce: { text: 'küçülür', hint: '6 saniye, vurması zor', shout: 'KÜÇÜLDÜ' },
  birak: { text: 'topu elinden kaçırır', hint: 'top karşıya yuvarlanır', shout: 'TOPU KAÇIRDI' },
  mermi: { text: 'topu mermi gibi atar', hint: 'sıradaki atışı', shout: 'MERMİ KOL' },
  kavis: { text: 'topu falsolu atar', hint: 'sıradaki atışı', shout: 'FALSOLU' },
  topver: { text: 'eline top alır', hint: 'en yakın boş top gelir', shout: 'TOP GELDİ' },
  puan: { text: '1 puan kazanır', hint: 'o an', shout: 'PUAN' },
};
