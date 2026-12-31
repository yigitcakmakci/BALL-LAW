// KAÇAK KAT'ın sayıları ve yasa kartları. x: binanın ortasından uzaklık, katlar aşağıdan yukarı dizilir
export const LEAST = 3, ROUNDS = 5, BARE = 4, TOP = 24; // TOP: bu kata varan bina ruhsat alır, tur biter
export const BASE = 330, H = 62, SWING = 250, WIDE = [150, 236]; // temelin eni, katın boyu, vincin salınımı, katların eni
export const TIMES = { sira: 9, iner: 0.75, zabita: 2.4, yikim: 3.6, cati: 3 };
export const STUFF = [ // malzeme: verdiği puan ve çürüklüğü
  { name: 'Tam çimento', say: 'sapasağlam', pay: 1, weak: 0 },
  { name: 'Az çimento', say: 'yük binince çatlar', pay: 2, weak: 1 },
  { name: 'Deniz kumu', say: 'üstüne kat çıkana yazık', pay: 3, weak: 2 },
];
export const PAY = { exact: 1, wrong: 1, roof: 2 }, EXACT = 7, ROT = 0.042; // tam oturma payı (nokta), çürüklüğün üstteki her katla büyümesi

export const KACAK_WHO = {
  tam: { text: 'Katı tam oturtan', hint: 'alttakiyle aynı hizada' },
  yamuk: { text: 'Katı yamuk koyan', hint: 'dörtte bir dışarıda' },
  dusuren: { text: 'Katı aşağı düşüren', hint: 'binayı tutturamazsa' },
  calan: { text: 'Deniz kumu katan', hint: 'yasa hırsızı ele verir' },
  durust: { text: 'Tam çimento döken', hint: 'dürüstlüğün bedeli' },
  cagiran: { text: 'Zabıta çağıran', hint: 'haklı da çıksa haksız da' },
  yakalanan: { text: 'Zabıtaya yakalanan', hint: 'malzemeden çalmışsa' },
  acele: { text: 'Katı hemen bırakan', hint: 'iki saniye dolmadan' },
  bekleyen: { text: 'Süreyi dolduran', hint: 'vinç kendi bırakır' },
  destekci: { text: 'Payanda vuran', hint: 'binayı doğrultunca' },
  genisci: { text: 'Geniş kat çıkan', hint: 'alttakinden genişse' },
  cesur: { text: 'Sallanan binaya çıkan', hint: 'bina gıcırdarken' },
};
export const KACAK_WHAT = {
  vinc: { text: 'vinci hızlanır', hint: 'sıradaki katında', shout: 'VİNÇ KAÇTI' },
  usta: { text: 'vinci yavaşlar', hint: 'sıradaki katında', shout: 'USTA GELDİ' },
  dar: { text: 'daracık kat çıkar', hint: 'sıradaki katında', shout: 'DAR KAT' },
  agir: { text: 'ağır kat çıkar', hint: 'sıradaki katı iki kat ağır', shout: 'AĞIR KAT' },
  sis: { text: 'katı siste koyar', hint: 'sıradaki katında binayı göremez', shout: 'SİS BASTI' },
  ruzgar: { text: 'binaya rüzgâr estirir', hint: 'bütün katlar kayar', shout: 'RÜZGÂR' },
  sarsinti: { text: 'binayı sarsar', hint: 'en üst üç kat yerinden oynar', shout: 'SARSINTI' },
  atla: { text: 'sırasını savar', hint: 'bir sonraki turunda çıkmaz', shout: 'SIRASI YANDI' },
  tekrar: { text: 'bir kat daha çıkar', hint: 'hemen arkasından', shout: 'BİR KAT DAHA' },
  saglam: { text: 'son katını sağlamlaştırır', hint: 'çürüğü gider', shout: 'SAĞLAMLADI' },
  puan: { text: '1 puan kazanır', hint: 'o an', shout: 'PUAN' },
  ver: { text: '1 puan kaptırır', hint: 'en az puanlı olana', shout: 'KAPTIRDI' },
};
