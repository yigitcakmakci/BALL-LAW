// Unvanlar: maçta yaşanan bir andan gelir, hesaba bir kez yazılır. Hiçbiri güç vermez. Sayımı server/titles.js yapar.
// need: kaç kez olunca kazanılır; botların maçlarında ölçülüp o modun aşağı yukarı 7-15 maçına denk getirildi (terlik, şaplak ve tutanak insan işidir, göz kararı). why: Sicil'de sahibine yazan nedeni
const T = (name, need, why) => ({ name, need, why: why.replace('#', need) });
export const TITLES = {
  rusvet: T('Zarfçı', 10, 'Yasa yazarken # rüşvet kabul ettin'),
  sir: T('Sır Küpü', 3, '# gizli yasan maç sonuna kadar çözülemedi'),
  kurdele: T('Açılış Kurdelesi', 15, "SUMO'da # kez turun ilk düşeni oldun"),
  fal: T('Kahve Falı', 1, "SUMO'da bir maçta sıradaki düşeni 3 kez bildin"),
  pim: T('Pim Bende Kaldı', 2, "PvP Arena'da # kez kendi bombanla düştün"),
  mesai: T('Mesaiye Kalan', 3, "PvP Arena'da # kez tek başına kalıp turu aldın"),
  bizimkiler: T('Önce Bizimkiler', 50, "FERMAN'da kendi askerlerinden #'sini düşürdün"),
  inecek: T('İnecek Vardı', 10, "SON DURAK'ta # yolcunun durağını kaçırdın"),
  direk: T('Direk Dostu', 3, "GECE DERBİSİ'nde # kez direğe vurdun"),
  kedi: T('Pazarın Kedisi', 40, "KALABALIK'ta # kez yakalandın"),
  tupcu: T('Tüpçü', 18, "TEK KEPENK'te tüpü # kez sen değiştirdin"),
  temiz: T('Tertemiz', 5, "KİRLİ ÇAMAŞIR'da # kez yalancıydın, kimse anlamadı"),
  zemin: T('Zemin Kat', 12, "SON KAT'ta # kez ilk sen ıslandın"),
  kumcu: T('Deniz Kumu', 90, "KAÇAK KAT'ta # kattan malzeme çaldın"),
  elma: T('Çürük Elma', 50, "YAKARTOP'ta # kez vuruldun"),
  dalgic: T('Balık Adam', 30, "MİNYATÜR GOLF'te topunu # kez suya attın"),
  terlik: T('Anne Terliği', 10, "SUMO'da # kişiyi tribünden terlikle düşürdün"),
  kizarik: T('Eli Kızarık', 15, 'Başkasının kartına uzanıp # şaplak yedin'),
  gevsek: T('Ağzı Gevşek', 10, 'Ağız yasalarından # tutanak yedin'),
  veresiye: T('Veresiye Defteri', 5, 'Handa fişin # kez bitti'),
};
