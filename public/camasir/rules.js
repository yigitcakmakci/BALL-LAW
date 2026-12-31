// KİRLİ ÇAMAŞIR'ın sayıları ve yasa kartları.
export const LEAST = 4, ROUNDS = 5, BARE = 4;
export const PAPER = { w: 1000, h: 640 }, INKPOT = 1500, STEP = 9; // çarşafın ölçüsü, bir çizginin en uzunu, noktaların arası
export const READ = 5, TURN = 9, GAP = 0.7, VOTE = 22, GUESS = 12, SHOW = 5.5; // kâğıdı okuma, bir çizgi, arası, oylama, yalancının tahmini, açıklama (sn)
export const laps = (n) => (n > 6 ? 1.5 : 2); // kişi başına çizgi; kalabalıkta ikinci turu yarısı çizer
export const PAY = { caught: 1, right: 1, escape: 3, guess: 2 }; // yalancı yakalanınca masumlara, doğru oya, kaçan yalancıya, kelimeyi bilen yalancıya
export const PH = { oku: 0, ciz: 1, oy: 2, tahmin: 3, son: 4 };

export const CAMASIR_WHO = {
  ilk: { text: 'İlk çizen', hint: 'her elde, çizmeden önce' },
  son: { text: 'Son çizen', hint: 'her elde, çizmeden önce' },
  uzun: { text: 'Upuzun çizen', hint: 'mürekkebin yarısından çoğu' },
  kisacik: { text: 'Kısacık çizen', hint: 'bir karıştan az' },
  dolan: { text: 'Süresi dolan', hint: 'kalemi kendisi kaldırmadıysa' },
  kesisen: { text: 'Başkasının çizgisini kesen', hint: 'üstünden bir kez geçse yeter' },
  kenar: { text: 'Kenara değen', hint: 'çarşafın kıyısı' },
  orta: { text: 'Tam ortadan geçen', hint: 'çarşafın ortası' },
  kapali: { text: 'Başladığı yere dönen', hint: 'yuvarlak, kutu, ne çizerse' },
  duz: { text: 'Dümdüz çizen', hint: 'cetvel tutmuş gibi' },
  onde: { text: 'Puanı en çok olan', hint: 'her elde, çizmeden önce' },
  supheli: { text: 'Geçen tur en çok oy alan', hint: 'ilk çizgisinden önce' },
};
export const CAMASIR_WHAT = {
  kalin: { text: 'fırçayla çizer', hint: 'sıradaki çizgisinde, kocaman', shout: 'FIRÇA' },
  titrer: { text: 'titreyerek çizer', hint: 'sıradaki çizgisinde', shout: 'ELİ TİTRİYOR' },
  ayna: { text: 'aynadan çizer', hint: 'sıradaki çizgisinde sağ ile sol yer değiştirir', shout: 'AYNA' },
  kisa: { text: 'yarım kalemle çizer', hint: 'sıradaki çizgisinde mürekkep çabuk biter', shout: 'YARIM KALEM' },
  acele: { text: '3 saniyede çizer', hint: 'sıradaki çizgisinde', shout: 'ACELE' },
  cift: { text: 'iki çizgi çizer', hint: 'sıradaki elinde', shout: 'İKİ ÇİZGİ' },
  kor: { text: 'gözü kapalı çizer', hint: 'sıradaki çizgisinde resmi göremez', shout: 'GÖZLERİ KAPALI' },
  renk: { text: 'başkasının rengiyle çizer', hint: 'sıradaki çizgisinde', shout: 'KALEM KARIŞTI' },
  solar: { text: 'solan mürekkeple çizer', hint: 'sıradaki çizgisi zor görünür', shout: 'SOLUK MÜREKKEP' },
  harf: { text: 'bir harfi ağzından kaçırır', hint: 'yalancı da duyar', shout: 'AĞZINDAN KAÇTI' },
  puan: { text: '1 puan kazanır', hint: 'o an', shout: 'PUAN' },
  ver: { text: 'en gerideki oyuncuya 1 puan verir', hint: 'bu turun puanından', shout: 'PUAN VERDİ' },
};
// Yasanın bozduğu el: aynı nokta sunucuda da tarayıcıda da aynı yere düşer
export const warp = (x, y, i, marks) => { if (marks.ayna) x = PAPER.w - x; if (marks.titrer) { x += Math.sin(i * 2.3) * 17; y += Math.cos(i * 3.1) * 17; } return [Math.max(4, Math.min(PAPER.w - 4, x)), Math.max(4, Math.min(PAPER.h - 4, y))]; };
