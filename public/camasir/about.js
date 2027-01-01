// KİRLİ ÇAMAŞIR'ın sözleri: lobi, tarif, ipuçları, cetvel, gazete.
import { GUESS, PAY, TURN, VOTE } from './rules.js';

export default {
  hint: 'Aynı resme birer çizgi, biriniz yalancı', call: "KİRLİ ÇAMAŞIR'a", sign: ['KİRLİ ÇAMAŞIR', '#2f6fa8'], paper: 'Mandal', go: 'Kâğıdını oku',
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
  news({ line, all, add }) {
    line('m_kacti', 1, 3, 2, (w, n, kez) => [['Yüzü bile kızarmadı', `${w} ${kez}yalan söyledi, kimse anlamadı.`], ['Çizdi de ne çizdi', `${w} kelimeyi bilmiyordu. Soran olmadı.`]]);
    line('m_iftira', 1, 2.5, 1.5, (w, n, kez) => [['Yanlış çarşafı astılar', `${w} ${kez}boş yere suçlandı.`], ['Masumdu, dinletemedi', `${w} ${kez}anlattı, oylar öbür türlü çıktı.`]]);
    line('m_dogru', 2, 2, 1, (w, n) => [['Çizgisinden anlamış', `${w} yalancıyı ${n} kez buldu.`], ['Mum yatsıyı görmedi', `${n} yalancı söndü. Üfleyen ${w}.`]]);
    line('m_bildi', 1, 2.4, 1, (w, n, kez) => [['Kopya çekmiş', `Yakalanan yalancı ${w}, kelimeyi ${kez}doğru söyledi.`], ['Son anda aklına geldi', `${w} ${kez}yakalanıp yırttı.`]]);
    line('m_bos', 2, 2, 1, (w, n) => [['Beyaz üstüne beyaz', `${w} ${n} kez hiçbir şey çizmedi.`], ['İlham gelmedi', `${n} sıra boş geçti. Kalemi tutan ${w}.`]]);
    const [liars, free] = [all('m_yalanci'), all('m_kacti')];
    if (liars > 1 && !free) add(null, 1, ['Bu avluda yalan tutmuyor', `${liars} yalancı, hepsi yakalandı.`]); else if (liars > 1 && free === liars) add(null, 1, ['Avluda selam kesildi', `${liars} yalancı, yakalanan yok.`]);
  },
  lead: (a) => [['Çarşafı tertemiz', `${a.score} puan.`], ['Leke tutmuyor', `${a.score} puan. Deterjanını söylemiyor.`], ['Balkondan el salladı', `${a.score} puan, bir leğen.`]],
};
