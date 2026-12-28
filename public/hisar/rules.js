// Hisar Nöbeti'nin maç kuralları ve yasa kartları. Etkilerin karşılığı server/hisar.js içindedir.
export const POINT = 50; // rüşvet, tahmin ve davada 1 puanın karşılığı
export const PAY = { kill: 4, aid: 4, burnt: 3, gate: 60 }; // ulufe: düşürülen, başkasının kapısında düşürülen, ziftle yakalanan, ayakta kalan kapı
export const NIGHTS = { az: 'Sakin gece', orta: 'Uzun gece', cok: 'Kanlı gece' }; // düşmanın çokluğu; oranları siege.js içindedir
export const PLAIN = 'orta'; // gece seçilmemişse

// Kapıyla ilgili olaylar o nöbetçinin bütün bölüklerini bağlar. Aynı yasa aynı düşman bölüğüne nöbette bir kez işler
export const HISAR_WHO = {
  door: { text: 'Kapısını açan', hint: 'o nöbetçinin bütün bölükleri' },
  pour: { text: 'Zift döken', hint: 'o nöbetçinin bütün bölükleri' },
  call: { text: 'Yardım çağıran', hint: 'o nöbetçinin bütün bölükleri' },
  broken: { text: 'Kapısı kırılan', hint: 'o nöbetçinin bütün bölükleri' },
  ram: { text: 'Kapıya dayanan', hint: 'düşman bölüğü, vurmaya başlayınca' },
  light: { text: 'Işığa giren', hint: 'karanlıktan çıkan düşman bölüğü' },
  tar: { text: 'Zifte basan', hint: 'dost düşman ayrılmaz' },
  yard: { text: 'Kapıdan içeri giren', hint: 'düşman da, baskından dönen de' },
  out: { text: 'Kapıdan dışarı çıkan', hint: 'baskına giden bölük' },
  help: { text: 'Komşuya koşan', hint: 'başkasının kapısına varan bölük' },
  flag: { text: 'Sancağın dibine varan', hint: 'dost düşman ayrılmaz' },
  fight: { text: 'Kılıç çeken', hint: 'dövüşe her girişte' },
  half: { text: 'Yarısını kaybeden', hint: 'nöbette bir kez' },
  rout: { text: 'Dağılan', hint: 'kaçmaya başladığı an' },
  shelled: { text: 'Gülle yiyen', hint: 'gülle kimin olursa olsun', needs: 'shell' },
};

export const HISAR_WHAT = {
  haste: { text: 'koşar adım gider', hint: '10 saniye', shout: 'KOŞUYOR' },
  ice: { text: 'donup kalır', hint: '4 saniye kımıldamaz', shout: 'DONDU' },
  rage: { text: 'iki kat sert vurur', hint: '10 saniye', shout: 'COŞTU' },
  grow: { text: 'takviye alır', hint: 'üç asker katılır', shout: 'TAKVİYE GELDİ' },
  panic: { text: 'korkup kaçar', hint: 'düşman biraz sonra döner', shout: 'KORKTU' },
  home: { text: 'geldiği yere ışınlanır', hint: 'düşman karanlığa, bizimki kapısına', shout: 'GERİ GİTTİ' },
  shell: { text: 'üstüne gülle çeker', hint: 'üç gülle, yanındakini de vurur', shout: 'GÜLLE GELİYOR' },
  spill: { text: 'bastığı yere zift döker', hint: 'çevresindeki herkes yanar', shout: 'ZİFT DÖKTÜ' },
  open: { text: 'en yakın kapıyı açar', hint: 'kapatmak nöbetçisine kalır', shout: 'KAPIYI AÇTI' },
  mend: { text: 'en yakın kapıyı onarır', hint: 'kapının dörtte biri, kırılmışsa işlemez', shout: 'KAPIYI ONARDI' },
  boil: { text: 'en yakın kazanı kaynatır', hint: 'zift hemen hazır olur', shout: 'KAZAN KAYNADI' },
};
