// Unvanlar: maçta yaşanan bir andan gelir, hesaba bir kez yazılır. Hiçbiri güç vermez. Sayımı server/titles.js yapar.
// need: kaç kez olunca kazanılır; botların maçlarında ölçülüp o modun aşağı yukarı 7-15 maçına denk getirildi. why: Sicil'de sahibine yazan nedeni
const T = (name, need, why) => ({ name, need, why: why.replace('#', need) });
export const TITLES = {
  rusvet: T('Yılın Rüşvetçisi', 10, 'Yasa yazarken # rüşvet kabul ettin'),
  sir: T('Sır Küpü', 3, '# gizli yasan maç sonuna kadar çözülemedi'),
  kurdele: T('Açılış Kurdelesi', 15, "SUMO'da # kez turun ilk düşeni oldun"),
  fal: T('Kahve Falı', 1, "SUMO'da bir maçta sıradaki düşeni 3 kez bildin"),
  pim: T('Pim Bende Kaldı', 2, "PvP Arena'da # kez kendi bombanla düştün"),
  mesai: T('Mesaiye Kalan', 3, "PvP Arena'da # kez tek başına kalıp turu aldın"),
  bizimkiler: T('Önce Bizimkiler', 50, "FERMAN'da kendi askerlerinden #'sini düşürdün"),
  inecek: T('İnecek Vardı', 10, "SON DURAK'ta # yolcunun durağını kaçırdın"),
  direk: T('Direk Dostu', 3, "GECE DERBİSİ'nde # kez direğe vurdun"),
  veresiye: T('Veresiye Defteri', 5, 'Handa fişin # kez bitti'),
};
