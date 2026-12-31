// KİRLİ ÇAMAŞIR'ın sözleri: lobi, tarif, ipuçları, cetvel, gazete.
import { GUESS, PAY, TURN, VOTE } from './rules.js';

export default {
  hint: 'Aynı resme birer çizgi, biriniz yalancı', call: "KİRLİ ÇAMAŞIR'a", sign: ['KİRLİ ÇAMAŞIR', '#2f6fa8'], paper: 'Avlu Postası', go: 'Kâğıdını oku',
  place: 'Apartman avlusu', points: [[`+${PAY.escape}`, 'yakalanmayan yalancıya'], [`+${PAY.guess}`, 'kelimeyi bilen yalancıya'], [`+${PAY.right}`, 'yalancıya oy verene'], [`+${PAY.caught}`, 'yalancı düşünce masumlara']],
  note: (rounds) => `Apartman avlusu, ${rounds} çarşaf`, touch: null, writer: 'Kirli çamaşır senin.', none: 'Yakalanan yalancı, ilk yasayı yazar.',
  keys: { desk: [[['Fareyle çiz'], 'Sıran gelince tek çizgi'], [['Topa tıkla'], 'Yalancıya oy ver'], [['Enter'], 'Sohbette tartış'], [[], 'Yakalanan yalancı yasa yazar']], phone: [[['Parmağınla çiz'], 'Sıran gelince tek çizgi'], [['Topa dokun'], 'Yalancıya oy ver']] },
  how: [
    ['Kelime', 'Herkes aynı kelimeyi görür, biri hariç. Yalancıya yalnızca konusu söylenir.'],
    ['Çizgi', `Sıran gelince ${TURN} saniyede tek çizgi çizersin; kalemi kaldırınca sıra geçer. Çok belli edersen yalancı da öğrenir, hiç belli etmezsen senden kuşkulanırlar.`],
    ['Oylama', `Herkes ikişer kez çizince (kalabalıkta kimileri bir kez) ${VOTE} saniye konuşur, yalancı sandığınızın topuna basarsınız. En çok oyu tek başına alan yakalanır.`],
    ['Son şans', `Yakalanan yalancı ${GUESS} saniyede altı kelimeden doğrusunu seçerse yırtar ve ${PAY.guess} puan alır.`],
    ['Puan', `Yalancıya oy veren ${PAY.right}, yalancı yakalanıp kelimeyi bilemezse bütün masumlar ${PAY.caught} puan daha. Yakalanmayan yalancı ${PAY.escape} puan.`],
    ['Yasalar', 'Yakalanan yalancı yazar; yalancı kaçtıysa boş yere en çok oy alan. Yasalar ele işler: titretir, aynadan çizdirir, kalemi değiştirir. Son elde yakalanan, etkisini sonraki turda yaşar.'],
  ],
  tips: [
    { id: 'kc-yalanci', on: ['playing'], when: (s) => s.liar && s.ph <= 1, text: 'Yalancı sensin: ötekilerin çizgilerine uy, kelimeyi çözmeye çalış.' },
    { id: 'kc-ciz', on: ['playing'], when: (s) => s.mine, done: (s) => s.drew, text: 'Çarşafa basılı tutup tek çizgi çiz, bırakınca sıra geçer.' },
    { id: 'kc-oy', on: ['playing'], when: (s) => s.ph === 2, done: (s) => s.voted, text: '[Enter] ile tartış, çizgisi resme uymayanın topuna tıkla.', phone: 'Çizgisi resme uymayanın topuna dokun.' },
  ],
  row: (q) => (q.done ? 'oy verdi' : ''),
  sheet: { title: (n) => `${n}. çarşaf`, last: 'Son çarşaf', sub: (r, name) => { const liar = r.rows.find((x) => x.rol), who = liar ? name(liar.id) : '?'; return r.caught ? (r.knew ? `Yalancı ${who} yakalandı ama kelimeyi bildi.` : `Yalancı ${who} yakalandı.`) : `Yalancı ${who} kimseye yakalanmadı.`; }, cols: [['rol', 'rol', (v) => (v ? 'yalancı' : 'masum')], ['oy', 'aldığı oy'], ['dogru', 'oyu', (v, r) => (r.rol ? '' : v ? 'doğru' : 'yanlış')]] },
  final: (p) => `${p.wins} turda birinci`,
  news({ most, all, add }) {
    let { p, n } = most('m_kacti'); if (n) add(3 + n * 2, 'Yüzü bile kızarmadı', `${p.name}, ${n > 1 ? `${n} kez ` : ''}yalan söyledi, kimse anlamadı.`, p);
    ({ p, n } = most('m_iftira')); if (n) add(2.5 + n * 1.5, 'Masumdu, dinletemedi', `${p.name}, ${n > 1 ? `${n} kez ` : ''}boş yere suçlandı.`, p);
    ({ p, n } = most('m_dogru')); if (n > 1) add(2 + n, 'Yalanın kokusunu aldı', `${p.name}, yalancıyı ${n} kez doğru gösterdi.`, p);
    ({ p, n } = most('m_bildi')); if (n) add(2.4 + n, 'Yakalandı, yine kurtuldu', `${p.name}, son anda kelimeyi bilip ${n > 1 ? `${n} kez ` : ''}yırttı.`, p);
    ({ p, n } = most('m_bos')); if (n > 1) add(2 + n, 'Kalem elinde kaldı', `${p.name}, ${n} kez hiçbir şey çizmeden sırayı geçirdi.`, p);
    add(0, 'Avlunun bilançosu', `${all('m_cizgi')} çizgi çizildi, ${all('m_yalanci')} yalancıdan ${all('m_kacti')} tanesi kaçtı.`);
  },
  lead: (a, b) => ({ title: 'Çarşafı tertemiz', text: `${a.score} puanla birinci. ${b ? `${b.name} ${b.score} puanda kaldı.` : ''}` }),
};
