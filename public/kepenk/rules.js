// TEK KEPENK'in sayıları, büfenin yerleşimi ve yasa kartları.
export const LEAST = 2, ROUNDS = 5, BARE = 4, TIME = 80;
export const FIELD = { w: 1200, h: 690 }, R = 19, SPEED = 235;
export const COOK = 6, BURN = 7; // tostun pişmesi, pişince yanmasına kalan (sn)
export const GAS = 100, USE = 13, POT = 4, BREW = 4; // tüp, bir tostun yaktığı, çaydanlıktaki bardak, bir bardağın dolması (sn)
export const PATIENCE = 36, SHOVE = { far: 62, cool: 1.4, kick: 620 };
export const PAY = { tip: [1, 2, 3], gas: 2, bin: 1, goal: 2 }; // bahşiş (sabrı azken, orta, çokken), tüp değiştirmek, yanığı atmak, kasa dolunca herkese
const { floor } = Math;
export const goal = (n, no) => floor(7 + n * 1.5 + no); // kasanın dolması için gereken servis

// Eldeki şeyler. need: tostun içi
export const ITEMS = [null, { id: 'ekmek', text: 'ekmek', to: 'ekmeği' }, { id: 'kasar', text: 'kaşar', to: 'kaşarı' }, { id: 'sucuk', text: 'sucuk', to: 'sucuğu' }, { id: 'kasarli', text: 'kaşarlı tost', to: 'kaşarlı tostu' }, { id: 'sucuklu', text: 'sucuklu tost', to: 'sucuklu tostu' }, { id: 'karisik', text: 'karışık tost', to: 'karışık tostu' }, { id: 'cay', text: 'çay', to: 'çayı' }, { id: 'ayran', text: 'ayran', to: 'ayranı' }, { id: 'tup', text: 'dolu tüp', to: 'tüpü' }, { id: 'yanik', text: 'yanık tost', to: 'yanığı' }];
export const EKMEK = 1, KASAR = 2, SUCUK = 3, KASARLI = 4, SUCUKLU = 5, KARISIK = 6, CAY = 7, AYRAN = 8, TUP = 9, YANIK = 10;
export const FOOD = [KASARLI, SUCUKLU, KARISIK, CAY, AYRAN];

// Dolaplar ve ocak: x, y önünde durulan yer; box geçilmeyen gövde
const top = (kind, x, w, item) => ({ kind, item, x: x + w / 2, y: 130, box: { x, y: 0, w, h: 104 } });
export const STATIONS = [
  top('kasa', 130, 110, EKMEK), top('kasa', 262, 110, KASAR), top('kasa', 394, 110, SUCUK), top('dolap', 706, 120, AYRAN), top('ocak', 850, 130, CAY),
  { kind: 'depo', item: TUP, x: 1116, y: 330, box: { x: 1142, y: 262, w: 58, h: 136 } },
  { kind: 'tup', x: 84, y: 330, box: { x: 0, y: 270, w: 58, h: 120 } },
  { kind: 'cop', x: 84, y: 488, box: { x: 0, y: 452, w: 54, h: 72 } },
];
export const MACHINES = [400, 600, 800].map((x) => ({ x, y: 318, box: { x: x - 52, y: 284, w: 104, h: 68 } }));
export const COUNTER = { x: 0, y: 556, w: 1200, h: 60 };
export const SEATS = [190, 354, 518, 682, 846, 1010].map((x) => ({ x, y: 530 }));
export const WALLS = [{ x: 0, y: 0, w: 1200, h: 104 }, ...STATIONS.slice(5).map((s) => s.box), ...MACHINES.map((m) => m.box), COUNTER];
export const REACH = 74;

export const KEPENK_WHO = {
  servis: { text: 'Servis yapan', hint: 'müşteriye bir şey veren' },
  yakan: { text: 'Tostu yanan', hint: 'makineyi en son kapatan' },
  kapatan: { text: 'Tostu basan', hint: 'makineyi kapattığı an' },
  omuz: { text: 'Omuz atan', hint: 'isabet ederse' },
  yiyen: { text: 'Omuz yiyen', hint: 'elindekini de düşürür' },
  kapan: { text: 'Yerden bir şey alan', hint: 'kimin düşürdüğü fark etmez' },
  tupcu: { text: 'Tüpü değiştiren', hint: 'yeni tüpü taktığı an' },
  cayci: { text: 'Çay dolduran', hint: 'her bardakta' },
  bos: { text: 'Eli 6 saniye boş kalan', hint: 'boş kaldıkça tekrarlar' },
  duran: { text: '3 saniye duran', hint: 'durdukça tekrarlar' },
  onde: { text: 'Bahşişi en çok olan', hint: '8 saniyede bir' },
  geride: { text: 'Bahşişi en az olan', hint: '8 saniyede bir' },
};
export const KEPENK_WHAT = {
  hizli: { text: 'hızlanır', hint: '4 saniye', shout: 'HIZLANDI' },
  yavas: { text: 'ağırlaşır', hint: '4 saniye', shout: 'AĞIRLAŞTI' },
  don: { text: 'olduğu yerde donar', hint: 'bir buçuk saniye', shout: 'DONDU' },
  ters: { text: 'ters yöne yürür', hint: '3 saniye', shout: 'TERS DÖNDÜ' },
  kay: { text: 'yağa basmış gibi kayar', hint: '5 saniye', shout: 'YAĞA BASTI' },
  firlat: { text: 'elindekini fırlatır', hint: 'nereye düşerse', shout: 'ELİNDEN UÇTU' },
  cay: { text: 'eline bir çay alır', hint: 'elindeki yere düşer', shout: 'ÇAY GELDİ' },
  savrul: { text: 'geriye savrulur', hint: 'omuz yemiş gibi', shout: 'SAVRULDU' },
  takas: { text: 'en yakındakiyle yer değiştirir', hint: 'elindekiler yanlarında gider', shout: 'YER DEĞİŞTİ' },
  acele: { text: 'müşterileri acele ettirir', hint: 'hepsinin sabrından 5 saniye', shout: 'ACELE EDİN' },
  puan: { text: '1 bahşiş kazanır', hint: 'o an', shout: 'BAHŞİŞ' },
  ver: { text: 'en gerideki oyuncuya 1 bahşiş verir', hint: 'bu turun bahşişinden', shout: 'BAHŞİŞ VERDİ' },
};
