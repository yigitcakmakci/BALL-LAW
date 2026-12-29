// Çevirme'nin sayıları ve yasa kartları
export const NIGHT = 80, LAST = 10; // bir gecenin süresi ve son uyarı (sn)
export const COUNT = 3.6; // sayım (sn)
export const SEATS = 6, FULL = 10; // oturan yolcu, dolmuşun alabildiği
export const FARE = 10, FINE = { base: 30, head: 15 }; // yolcu parası; ceza: sabit, ayaktaki kişi başına (₺)
export const DUCK = { hold: 3, rest: 7 }; // çökme süresi ve dinlenmesi (sn)
export const TAIL = { reach: 230, full: 1.2, drain: 1.8 }; // zabıtanın yanında durması gereken uzaklık, sürenin dolması ve boşalması (sn)
export const HELD = 2.4, SAFE = 6; // çevrilen dolmuşun bekleyişi ve sonra dokunulmadığı süre (sn)
export const GATE = { life: 24, rest: 9, most: 2, stop: 300, apart: 420, deep: 34 }; // çevirme noktası: ömrü, arası, en çok kaç tane, durağa ve ötekine uzaklığı
export const POINT = 10; // rüşvet ve davada 1 puanın karşılığı (₺)
export const LEAST = 4; // en az kaç kişiyle oynanır; eksiği bot tamamlar

export const CEVIRME_WHO = {
  ayakta: { text: 'Ayakta yolcu alan', hint: 'altıdan fazlası ayakta gider' },
  coken: { text: 'Yolcusunu çöktüren', hint: 'boşluk tuşu' },
  yakalanan: { text: 'Zabıtaya yakalanan', hint: 'ceza kesildiği an' },
  kesen: { text: 'Ceza kesen', hint: 'o gecenin zabıtası' },
  kuran: { text: 'Çevirme kuran', hint: 'o gecenin zabıtası' },
  indiren: { text: 'Yolcu indiren', hint: 'ineceği durakta' },
  korna: { text: 'Kornaya basan', hint: 'öndekiler kenara çekilirken' },
  carpan: { text: 'Birine çarpan', hint: 'sertçe vurduğu an' },
  carpilan: { text: 'Birinden darbe yiyen', hint: 'sertçe vurulduğu an' },
  kaza: { text: 'Trafikteki araca çarpan', hint: 'taksi, kamyonet, araba' },
  sokak: { text: 'Ara sokağa giren', hint: 'dar olanlar' },
  tiklim: { text: 'Tıklım tıklım dolan', hint: 'on yolcuyla' },
  meydan: { text: 'Meydandan geçen', hint: 'saat kulesinin çevresi' },
  deviren: { text: 'Tezgâh deviren', hint: 'kaldırımdaki ne varsa' },
};
export const CEVIRME_WHAT = {
  kayar: { text: 'yağda gibi kayar', hint: '3 saniye' },
  ters: { text: 'direksiyonu ters döner', hint: '3 saniye' },
  far: { text: 'farları söner', hint: '6 saniye önünü zor görür' },
  lastik: { text: 'lastiğini patlatır', hint: '4 saniye yavaşlar' },
  belli: { text: 'yerini herkese belli eder', hint: '8 saniye haritada' },
  iner: { text: 'iki yolcusunu kaybeder', hint: 'zabıtaysa 20₺ düşürür' },
  isinlanir: { text: 'başka bir durağa ışınlanır', hint: 'kurayla' },
  firlar: { text: 'havaya fırlar', hint: 'altından her şey geçer' },
  dev: { text: 'kamyon kadar olur', hint: '5 saniye, çarptığını uçurur' },
  hayalet: { text: 'hayalet olur', hint: '4 saniye kimse dokunamaz' },
  turbo: { text: 'gazı köklenir', hint: '4 saniye çok hızlı' },
  takilir: { text: 'kornası takılır', hint: '5 saniye susmaz' },
  donar: { text: 'olduğu yerde kalır', hint: 'motor stop eder, 1 saniye' },
};
export const lawText = (r) => `${CEVIRME_WHO[r.who].text} ${CEVIRME_WHAT[r.what].text}`;
