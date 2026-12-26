// Yarışın parası, süreleri ve yasa kartları
export const FARE = { stop: 15, end: 10, sour: 3 }; // istediği durakta inen, son durakta inen, durağını kaçıran (₺)
export const PRIZE = [100, 75, 55, 40, 28, 18, 9, 0]; // varış sırasına göre ₺
export const POINT = 10; // rüşvet ve davada 1 puanın karşılığı (₺)
export const CLOSING = 25; // birinci varınca kalanların süresi (sn)
export const DURAK_WHO = {
  korna: { text: 'Kornaya basan', hint: 'öndekiler kenara çekilirken' },
  yolcu: { text: 'Yolcu alan', hint: 'duraktan ya da rakipten' },
  indiren: { text: 'Yolcu indiren', hint: 'istediği durakta' },
  carpan: { text: 'Rakibine çarpan', hint: 'sertçe vurduğu an' },
  carpilan: { text: 'Rakibinden darbe yiyen', hint: 'sertçe vurulduğu an' },
  kaza: { text: 'Trafikteki araca çarpan', hint: 'taksi, kamyonet, otobüs' },
  siyrilan: { text: 'Trafikten sıyrılan', hint: 'arabanın dibinden geçen' },
  gaz: { text: 'Gaza abanan', hint: 'boşluğa bastığı an' },
  kirmizi: { text: 'Kırmızıda geçen', hint: 'ışıklı kavşakta' },
  kaldirim: { text: 'Kaldırıma çıkan', hint: 'iki teker yeter' },
  karsi: { text: 'Karşı şeride geçen', hint: 'yolun soluna geçtiği an' },
  lider: { text: 'Birinciliği alan', hint: 'en öne geçtiği an' },
};
export const DURAK_WHAT = {
  kayar: { text: 'yağda gibi kayar', hint: '3 saniye' },
  ters: { text: 'direksiyonu ters döner', hint: '3 saniye' },
  far: { text: 'farları söner', hint: '6 saniye önünü zor görür' },
  lastik: { text: 'lastiğini patlatır', hint: '4 saniye yavaşlar' },
  gazdolar: { text: 'gazını doldurur', hint: 'üç göz birden' },
  iner: { text: 'bir yolcusunu kaybeder', hint: 'kapıdan atlar' },
  yerdeg: { text: 'önündekiyle yer değiştirir', hint: 'hızları da değişir' },
  firlar: { text: 'havaya fırlar', hint: 'altından her şey geçer' },
  dev: { text: 'kamyon kadar olur', hint: '5 saniye, çarptığını uçurur' },
  hayalet: { text: 'hayalet olur', hint: '4 saniye kimse dokunamaz' },
  fren: { text: 'freni boşalır', hint: '5 saniye' },
  takilir: { text: 'kornası takılır', hint: '5 saniye susmaz, öndekiler kaçışır' },
};
export const lawText = (r) => `${DURAK_WHO[r.who].text} ${DURAK_WHAT[r.what].text}`;
