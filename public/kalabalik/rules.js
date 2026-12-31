// KALABALIK'ın sayıları, pazar yeri ve yasa kartları.
export const LEAST = 4, ROUNDS = 6, BARE = 4; // en az oyuncu, maçtaki tur, yasasız maçtaki tur
export const TIME = 80, NEED = 4; // turun süresi (sn), bir turda bitirilecek iş
export const WORK = 2, REACH = 48; // işin sürdüğü saniye, işin yapılabildiği uzaklık
export const EYE = 340, COOL = 14, SHOWN = 4; // bu uzaklıktakini gösterebilirsin, yanlış gösterince bekleme ve belli olma (sn)
export const PAY = { job: 1, all: 2, catch: 2, alive: 1 }; // puanlar
export const CROWD = 34, SPEED = 118, CAT = 175, R = 16;
export const FIELD = { w: 1600, h: 900 };

// Tezgâhlar ve pazarın eşyası: üstünden geçilmez
export const STALLS = [
  { x: 130, y: 84, w: 200, h: 78, kind: 'domates', cloth: '#d8433a' }, { x: 430, y: 84, w: 200, h: 78, kind: 'balik', cloth: '#2f7fc4' }, { x: 730, y: 84, w: 200, h: 78, kind: 'kumas', cloth: '#7a4fc0' },
  { x: 1030, y: 84, w: 200, h: 78, kind: 'peynir', cloth: '#e3a21a' }, { x: 1320, y: 84, w: 190, h: 78, kind: 'baharat', cloth: '#2f9a5c' },
];
export const FOUNTAIN = { x: 740, y: 420, w: 120, h: 92 };
export const CART = { x: 1110, y: 560, w: 110, h: 58 }, TABLES = [{ x: 560, y: 740, w: 64, h: 44 }, { x: 700, y: 772, w: 64, h: 44 }, { x: 840, y: 742, w: 64, h: 44 }];
export const WALLS = [...STALLS, FOUNTAIN, CART, ...TABLES, { x: 0, y: 0, w: 1600, h: 96 }];

// İşler: herkes aynı yerlere uğrar, ama yalnızca oyuncunun işi biter. cry: iş bitince duyulan
export const JOBS = {
  domates: { text: 'Domates aşır', x: 230, y: 204, cry: 'Domatesim!' },
  balik: { text: 'Balık aşır', x: 530, y: 204, cry: 'Balık gitti!' },
  kumas: { text: 'Kumaşa elini sil', x: 830, y: 204, cry: 'İpekti o!' },
  peynir: { text: 'Peynirden tırtıkla', x: 1130, y: 204, cry: 'Peynirim eksik!' },
  baharat: { text: 'Karabiber üfle', x: 1415, y: 204, cry: 'Hapşu!' },
  cesme: { text: 'Çeşmeyi açık bırak', x: 800, y: 548, cry: 'Su akıyor!' },
  duvar: { text: 'Duvara yazı yaz', x: 64, y: 480, cry: 'Kim yazdı bunu?' },
  guvercin: { text: 'Güvercinleri kovala', x: 380, y: 620, cry: 'Pırrr!' },
  simit: { text: 'Simit kap', x: 1165, y: 656, cry: 'Simitler sayılıydı!' },
  cay: { text: 'Çayı içip kalk', x: 732, y: 724, cry: 'Hesap ödenmedi!' },
  kedi: { text: 'Kediyi uyandır', x: 1470, y: 700, cry: 'Miyav!' },
};
// Yalnızca oyalanılan yerler
export const IDLE = [[300, 330], [620, 330], [1000, 330], [1300, 340], [200, 760], [420, 820], [980, 640], [1300, 800], [1500, 480], [980, 470], [560, 520], [240, 540], [1360, 560], [1080, 800]];

export const KALABALIK_WHO = {
  kosan: { text: 'Koşan', hint: 'Shift ile ya da yasa zoruyla' },
  bitiren: { text: 'İşini bitiren', hint: 'her işte' },
  baslayan: { text: 'Bir işe başlayan', hint: 'tuşa bastığı an' },
  yanlis: { text: 'Yanlış kişiyi gösteren', hint: 'gösterdiği mahalleliyse' },
  duran: { text: '4 saniye duran', hint: 'durdukça tekrarlar' },
  carpan: { text: 'Birinin içinden geçen', hint: 'kim olursa olsun' },
  orta: { text: 'Meydanın ortasına giren', hint: 'çeşmenin çevresi' },
  yakin: { text: 'Başka bir oyuncuya sokulan', hint: 'ikisi de belli etmese bile' },
  kalaba: { text: 'Kalabalığa karışan', hint: 'çevresinde dört kişi varken' },
  yalniz: { text: 'Tek başına kalan', hint: 'yakınında kimse yokken' },
  onde: { text: 'İşi en çok biten', hint: '8 saniyede bir' },
  belli: { text: 'Kim olduğu görünen', hint: 'ne yüzden olursa olsun' },
};
export const KALABALIK_WHAT = {
  bagir: { text: 'avazı çıktığı kadar bağırır', hint: 'herkes nereden geldiğini görür', shout: 'BENİM' },
  sapka: { text: 'şapkasını uçurur', hint: '8 saniye şapkasız gezer', shout: 'ŞAPKA GİTTİ' },
  renk: { text: 'rengini belli eder', hint: '2 saniye', shout: 'BELLİ OLDU' },
  kuyruk: { text: 'peşine üç kişi takar', hint: '6 saniye yanından ayrılmazlar', shout: 'PEŞİNDELER' },
  takas: { text: 'en yakındakiyle yer değiştirir', hint: 'göz açıp kapayana kadar', shout: 'YER DEĞİŞTİ' },
  hizli: { text: 'yürüyemez, koşar', hint: '4 saniye', shout: 'KOŞUYOR' },
  don: { text: 'olduğu yerde donar', hint: 'bir buçuk saniye', shout: 'DONDU' },
  ters: { text: 'ters yöne yürür', hint: '3 saniye', shout: 'TERS DÖNDÜ' },
  dev: { text: 'büyür', hint: '6 saniye, kalabalıkta sırıtır', shout: 'BÜYÜDÜ' },
  unut: { text: 'işini unutur, başka iş alır', hint: 'bitmiş işleri sayılır', shout: 'NE YAPACAKTI' },
  puan: { text: '1 puan kazanır', hint: 'o an', shout: 'PUAN' },
  ver: { text: 'en gerideki oyuncuya 1 puan verir', hint: 'bu turun puanından', shout: 'PUAN VERDİ' },
};
