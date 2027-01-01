// KALABALIK'ın sözleri: lobi, tarif, ipuçları, cetvel, gazete.
import { CROWD, NEED, PAY, SHOWN, COOL, TIME } from './rules.js';

export default {
  hint: 'Mahalleli gibi yürü, işini bitir, sahteyi bul', call: "KALABALIK'a", sign: ['KALABALIK', '#8a5a1e'], paper: 'Tezgâh Altı', go: 'Pazar açıldı',
  place: 'Pazar yeri', points: [[`+${PAY.job}`, 'biten her iş'], [`+${PAY.catch}`, 'bulduğun her oyuncu'], [`+${PAY.all}`, `${NEED} işi ilk bitirene`], [`+${PAY.alive}`, 'yakalanmayana']],
  note: (rounds) => `Pazar yeri, ${rounds} tur`, touch: ['Yap', 'Koş'], writer: 'İlk sen yakalandın.', none: 'İlk yakalanan, ilk yasayı yazar.',
  keys: { desk: [[['W', 'A', 'S', 'D'], 'Yürü'], [['Boşluk'], 'İşini yap'], [['Sol tuş'], 'Kuşkulandığını göster'], [['Shift'], 'Koş, ama belli olursun'], [[], 'İlk yakalanan yasa yazar']], phone: [[['Sol altı sürükle'], 'Yürü'], [['Yap tuşu'], 'İşini yap'], [['Birine dokun'], 'Kuşkulandığını göster']] },
  how: [
    ['Pazar', `${CROWD} mahalleli ile aynı görünürsün. Seni ele veren tek şey nasıl yürüdüğündür.`],
    ['İşin', `Kâğıtta yazan yere git, Boşluk'a basıp iki saniye kıpırdama. Her iş ${PAY.job} puan; ${NEED} işi ilk bitiren turu kapatır ve ${PAY.all} puan daha alır.`, `Kâğıtta yazan yere git, Yap tuşuna basıp iki saniye kıpırdama. Her iş ${PAY.job} puan; ${NEED} işi ilk bitiren turu kapatır ve ${PAY.all} puan daha alır.`],
    ['Göster', `Kuşkulandığına tıkla. Oyuncuysa yakalanır, ${PAY.catch} puan alırsın. Mahalleliyse rengin ${SHOWN} saniye belli olur, ${COOL} saniye kimseyi gösteremezsin.`, `Kuşkulandığına dokun. Oyuncuysa yakalanır, ${PAY.catch} puan alırsın. Mahalleliyse rengin ${SHOWN} saniye belli olur, ${COOL} saniye kimseyi gösteremezsin.`],
    ['İz', 'Bir iş bitince tezgâhtan ses çıkar. O sırada orada kimler vardı?'],
    ['Kedi', 'Yakalanan tur bitene kadar kedi olur, pazarda dolaşır ve miyavlar.'],
    ['Süre', `Tur en çok ${TIME} saniye. Yakalanmadan bitiren ${PAY.alive} puan alır.`],
    ['Yasalar', 'İlk yakalanan yazar. Yasa saklananı ele verebilir: kimin bağırdığına, kimin şapkasız kaldığına bak.'],
  ],
  tips: [
    { id: 'kl-yuru', on: ['countdown', 'playing'], text: '[W][A][S][D] ile mahalleli gibi yürü, arada dur, tezgâha bakıyormuş gibi yap.', phone: 'Mahalleli gibi yürü: arada bir dur, bir tezgâha bakıyormuş gibi yap.' },
    { id: 'kl-is', on: ['playing'], when: (s) => s.near && !s.done, text: '[Boşluk] işi başlatır, bitene kadar kıpırdama.', phone: 'Yap tuşu işi başlatır, bitene kadar kıpırdama.' },
    { id: 'kl-goster', on: ['playing'], when: (s) => s.age > 14 && !s.cat, done: (s) => s.pointed, text: 'Bir iş bitince tezgâhın yanındakilere bak, kuşkulandığına tıkla.', phone: 'Bir iş bitince tezgâhın yanındakilere bak, kuşkulandığına dokun.' },
    { id: 'kl-kedi', on: ['playing'], when: (s) => s.cat, text: 'Yakalandın ve kedi oldun: istediğin gibi dolaş, [Boşluk] miyavlar.', phone: 'Yakalandın ve kedi oldun: istediğin gibi dolaş, tuşla miyavla.' },
  ],
  row: (q) => (q.out ? 'kedi' : `${q.done}/${NEED}`),
  sheet: { title: (n) => `${n}. pazar`, last: 'Son pazar', sub: (r, name) => (r.writer !== null && r.rows.find((x) => x.id === r.writer)?.out ? `İlk yakalanan: ${name(r.writer)}` : 'Bu tur kimse yakalanmadı.'), cols: [['done', 'iş'], ['caught', 'yakaladı'], ['out', 'sonu', (v) => (v ? 'kedi' : 'saklandı')]] },
  final: (p) => `${p.wins} pazarda birinci`,
  // Gazete: line(anahtar, en az, ağırlık, kat, (ad, sayı, 'N kez ') => [[başlık, cümle], ...]) en çok yapanı yazar, all(anahtar) toplamı verir
  news({ line, all, add }) {
    line('k_yakala', 2, 2, 1, (w, n) => [['Pencereden ayrılmıyor', `${w} kalabalığın içinden ${n} kişiyi buldu.`], ['Yürüyüşünden tanımış', `${n} kişi yakalandı. Parmağıyla gösteren ${w}.`]]);
    line('k_yanlis', 2, 2, 1.4, (w, n) => [['Masum vatandaşa iftira', `${w} ${n} kez mahalleliyi gösterdi, özür dilemedi.`], ['Pazarcıya ayıp oldu', `${w}, ${n} yanlış kişi. Artık domatesi pahalıya alacak.`]]);
    line('k_yakalandi', 2, 2, 1, (w, n) => [['Miyav', `${w} ${n} turu kedi olarak bitirdi.`], ['Balıkçının önünden ayrılmadı', `${n} tur kedi gezdi ${w}.`], ['Kasketi ters takmış', `${w} ${n} kez yakalandı.`]]);
    line('k_is', 4, 2, 0.4, (w, n) => [['Tezgâhlar eksik sayıldı', `${w} ${n} iş bitirdi. Tezgâhtar yüzünü çıkaramıyor.`], ['Poşetsiz çıktı', `${w} pazarda ${n} iş gördü.`], ['Hepsini veresiye yazdırmış', `${w}, ${n} iş.`]]);
    if (!all('k_yakala')) add(null, 1, ['Pazarda herkes masum', `${all('k_is')} iş bitti, yakalanan yok.`]);
  },
  lead: (a) => [['Kimse görmemiş', `${a.score} puan. Tezgâhlara soruldu.`], ['Simit de çaldı', `${a.score} puan, bir simit.`], ['Kasketi kimden aldı', `${a.score} puan. Kasket iade edilmedi.`]],
};
