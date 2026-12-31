// MİNYATÜR GOLF'ün sayıları, çukurlar, engeller ve yasa kartları
export const LEAST = 3, ROUNDS = 6, BARE = 5;
export const FIELD = { w: 1200, h: 700 }, BALL = 16, CUP = 28, SHOTS = 6; // tur başına en çok vuruş
export const TIMES = { koy: 16, nisan: 11, roll: 8, son: 2 }, POWER = [150, 1420], PULL = 260; // en az ve en çok hız, tam güç için çekiş
export const FRICTION = [150, 0.55], SINK = 560, WORTH = [6, 4, 3, 2, 1, 1]; // yavaşlama: sabit, hıza bağlı; bu hızdan yavaşsa girer; kaçıncı vuruşta kaç puan

// Turu sonuncu bitirenin koyduğu engeller; bundan sonraki bütün çukurlarda dururlar
export const ITEMS = {
  kum: { name: 'Kum', say: 'topu durdurur', r: 62 },
  su: { name: 'Su', say: 'düşen geri döner, 1 vuruş ceza', r: 50 },
  tampon: { name: 'Tampon', say: 'çarpanı fırlatır', r: 27 },
  degirmen: { name: 'Değirmen', say: 'döner, önüne geleni süpürür', r: 72 },
  fan: { name: 'Vantilatör', say: 'yaklaşan topu iter', r: 100 },
  miknatis: { name: 'Mıknatıs', say: 'yaklaşan topu çeker', r: 105 },
};
// Çukurlar. duvar: [x, y, en, boy], engel: [tür, x, y], su: [x, y, en, boy]
export const HOLES = {
  duz: { name: 'Isınma', tee: [130, 350], cup: [1050, 350], duvar: [[560, 0, 30, 250], [560, 450, 30, 250]], engel: [['kum', 830, 200]] },
  dirsek: { name: 'Dirsek', tee: [130, 590], cup: [1070, 110], duvar: [[300, 200, 640, 34], [300, 200, 34, 220], [700, 440, 34, 260]], engel: [['tampon', 900, 480]] },
  zikzak: { name: 'Zikzak', tee: [110, 110], cup: [1090, 590], duvar: [[270, 0, 32, 470], [560, 230, 32, 470], [850, 0, 32, 470]], engel: [] },
  kopru: { name: 'Köprü', tee: [120, 350], cup: [1080, 350], duvar: [], su: [[480, 0, 200, 275], [480, 425, 200, 275]], engel: [['tampon', 850, 270], ['tampon', 850, 430]] },
  degirmen: { name: 'Yel Değirmeni', tee: [120, 350], cup: [1060, 350], duvar: [[590, 0, 34, 235], [590, 465, 34, 235]], engel: [['degirmen', 607, 350]] },
  kumluk: { name: 'Plaj', tee: [120, 130], cup: [1060, 560], duvar: [[430, 250, 34, 450]], su: [[760, 0, 440, 130]], engel: [['kum', 620, 180], ['kum', 760, 420], ['kum', 900, 610]] },
  kale: { name: 'Kale', tee: [120, 350], cup: [860, 350], duvar: [[720, 200, 300, 30], [720, 470, 300, 30], [990, 200, 30, 300], [720, 200, 30, 90], [720, 410, 30, 90]], engel: [['fan', 480, 160]] },
  lunapark: { name: 'Lunapark', tee: [110, 590], cup: [1080, 120], duvar: [[380, 330, 30, 370], [760, 0, 30, 380]], engel: [['tampon', 560, 250], ['tampon', 620, 400], ['tampon', 540, 520], ['miknatis', 950, 520]] },
};

export const GOLF_WHO = {
  carpan: { text: 'Başka topa çarpan', hint: 'kendi vuruşunda' },
  carpilan: { text: 'Topuna çarpılan', hint: 'kim çarparsa çarpsın' },
  itilen: { text: 'Yerinden uzağa itilen', hint: 'başkasının topuyla' },
  giren: { text: 'Çukura giren', hint: 'girdiği an' },
  dudak: { text: 'Çukurun dudağından dönen', hint: 'hızlı geçince' },
  suya: { text: 'Suya düşen', hint: 'her düşüşte' },
  kumda: { text: 'Kumda duran', hint: 'toplar durunca' },
  seken: { text: 'Üç duvardan seken', hint: 'tek vuruşta' },
  sert: { text: 'Tam güç vuran', hint: 'vurduğu an' },
  hafif: { text: 'Hafif vuran', hint: 'çeyrek güçten az' },
  yakin: { text: 'Çukura çok yakın duran', hint: 'iki karış kala' },
  uzak: { text: 'Çukura en uzak kalan', hint: 'toplar durunca' },
};
export const GOLF_WHAT = {
  gulle: { text: 'topu gülle olur', hint: 'sıradaki vuruş yarı yolda kalır', shout: 'GÜLLE' },
  roket: { text: 'topu roket olur', hint: 'sıradaki vuruş çok daha sert', shout: 'ROKET' },
  falso: { text: 'topu falso alır', hint: 'sıradaki vuruş kıvrılır', shout: 'FALSO' },
  buyuk: { text: 'topu kocaman olur', hint: 'sıradaki vuruşta, çukura zor sığar', shout: 'KOCAMAN' },
  kucuk: { text: 'topu misket olur', hint: 'sıradaki vuruşta', shout: 'MİSKET' },
  buz: { text: 'topu buzda gibi kayar', hint: 'sıradaki vuruşta zor durur', shout: 'BUZ' },
  takas: { text: 'en yakın topla yer değiştirir', hint: 'toplar durunca', shout: 'YER DEĞİŞTİ' },
  geri: { text: 'vuruştan önceki yerine döner', hint: 'toplar durunca', shout: 'BAŞA DÖNDÜ' },
  ceza: { text: '1 vuruş ceza alır', hint: 'o an', shout: 'CEZA' },
  sans: { text: 'çukuru genişletir', hint: 'sıradaki vuruşta, yalnızca kendine', shout: 'ŞANSLI' },
  kor: { text: 'nişan çizgisini göremez', hint: 'sıradaki vuruşta', shout: 'GÖRMÜYOR' },
  puan: { text: '1 puan kazanır', hint: 'o an', shout: 'PUAN' },
};
