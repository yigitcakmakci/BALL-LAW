// Divan'ın sayıları ve yasa kartları. Emirlerin çözülmesi council.js'te, yasaların karşılığı decrees.js'tedir.
export const LEAST = 4, SEASONS = 5, SITTINGS = 2; // en az paşa, maçtaki mevsim, bir mevsimdeki divan
export const THINK = { first: 60, usual: 40, hush: 2.5 }; // saniye: ilk divan, sonrakiler, herkes mühürleyince kalan
export const ORDERS = 3, LETTERS = 3;
export const START = { home: 5, village: 2, inner: 2, crown: 6 }; // baştaki askerler
export const WALL = 3; // kalenin suru bu kadar asker sayılır
export const GROW = { home: 2, land: 1 }; // her divan sonunda gelen asker
export const YIELD = { home: 1, land: 1, crown: 3 }; // her divan sonunda gelen altın
export const CAP = 12; // bir toprakta kışlayan asker; fazlası divan sonunda dağılır
export const OATH = 1; // tutulan söz iki tarafa da bu kadar altın getirir
export const LOOT = 3; // yağmalanan kaleden en çok bu kadar altın gider
export const POINT = 2; // rüşvet, tahmin ve davada 1 puanın karşılığı
export const DIVAN_MAPS = { ova: 'Ova', gol: 'Göl', dag: 'Sıradağ' };
export const NOTES = { ova: 'Her toprak komşusuna açık', gol: 'Göl kıyısındakiler birbirine kayıkla geçer', dag: 'İç topraklar yalnız Payitaht üzerinden buluşur' };

export const DIVAN_WHO = {
  broke: { text: 'Sözünden dönen', hint: 'dokunmam deyip saldıran' },
  kept: { text: 'Sözünü tutan', hint: 'söz verip saldırmayan' },
  fooled: { text: 'Söze kanan', hint: 'ona verilen söz tutulmayan' },
  silent: { text: 'Mektup yollamayan', hint: 'o divanda hiç yazmayan' },
  writer: { text: 'Üç mektup yollayan', hint: 'bütün mektuplarını harcayan' },
  took: { text: 'Toprak alan', hint: 'divanda bir kez sayılır' },
  lost: { text: 'Toprak kaybeden', hint: 'isyan da sayılır' },
  beaten: { text: 'Saldırısı boşa çıkan', hint: 'ordusu bir toprakta eriyen' },
  pointer: { text: 'Hedef gösteren', hint: 'mektupla bir toprağı işaret eden' },
  helper: { text: 'Yardıma asker yollayan', hint: 'başkasının toprağına' },
  last: { text: 'Zarfını en son mühürleyen', hint: 'süresi dolan da' },
  meek: { text: 'Kimseye saldırmayan', hint: 'sahipsiz toprak sayılmaz' },
  crown: { text: "Payitaht'ı tutan", hint: 'her divanın sonunda' },
  rich: { text: 'Altını en çok olan', hint: 'her divanın sonunda' },
  small: { text: 'Toprağı en az olan', hint: 'her divanın sonunda' },
};

export const DIVAN_WHAT = {
  muster: { text: 'kalesine iki asker alır', hint: 'o an gelirler', shout: 'ASKER GELDİ' },
  desert: { text: 'iki askerini kaçırır', hint: 'en kalabalık toprağından', shout: 'KAÇTILAR' },
  coin: { text: 'iki altın kazanır', hint: 'hazineden', shout: 'ALTIN GELDİ' },
  alms: { text: 'en yoksula iki altın verir', hint: 'altını en az olana', shout: 'SADAKA VERDİ' },
  revolt: { text: 'bir toprağını isyana kaptırır', hint: 'askeri en az olanı, kale sayılmaz', shout: 'İSYAN' },
  swap: { text: 'bir toprağını sınırdakiyle değişir', hint: 'askerler yerinde kalır, sahipleri değişir', shout: 'TAKAS' },
  open: { text: 'sıradaki zarfını açık yollar', hint: 'emirlerini herkes görür', shout: 'ZARFI AÇIK', next: 'zarfı açık' },
  read: { text: 'sıradaki mektuplarını herkese okutur', hint: 'yazdıkları masada okunur', shout: 'MEKTUPLARI OKUNACAK', next: 'mektupları okunuyor' },
  gate: { text: 'sıradaki divanda sursuz kalır', hint: 'kalesinin suru sayılmaz', shout: 'SURU YIKILDI', next: 'suru yıkık' },
  lame: { text: 'sıradaki divanda tek emir verir', hint: 'öbür iki hakkı gider', shout: 'TEK EMİR', next: 'tek emri var' },
  swift: { text: 'sıradaki divanda bir emir fazla verir', hint: 'dört emir', shout: 'DÖRT EMİR', next: 'dört emri var' },
  stray: { text: 'sıradaki divanda yolunu şaşırır', hint: 'bir ordusu başka komşuya sapar', shout: 'YOLUNU ŞAŞIRACAK', next: 'yolunu şaşıracak' },
  spy: { text: 'sıradaki divanda sağındakinin zarfını görür', hint: 'emirleri yazılırken', shout: 'CASUS TUTTU', next: 'casusu var' },
};
