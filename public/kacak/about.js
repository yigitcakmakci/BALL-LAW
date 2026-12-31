// KAÇAK KAT'ın sözleri: lobi, tarif, ipuçları, cetvel, gazete.
import { PAY, STUFF, TOP } from './rules.js';

export default {
  hint: 'Aynı binaya sırayla kat çıkarsınız, malzemeden çalan kazanır', call: "KAÇAK KAT'a", sign: ['KAÇAK KAT', '#b5532f'], paper: 'Mahalle İnşaat Postası', go: 'Kat çık',
  place: 'Şantiye', points: [['+1', 'tam çimento'], ['+2', 'az çimento'], ['+3', 'deniz kumu'], [`+${PAY.exact}`, 'tam oturtana'], ['0', 'binayı yıkana']],
  note: (rounds) => `Şantiye, ${rounds} bina`, touch: ['Bırak', null], writer: 'Bina senin sıranda yıkıldı.', none: 'Binayı yıkan, ilk yasayı yazar.',
  keys: { desk: [[['Tıkla', 'Boşluk'], 'Katı bırak'], [['Alttaki kart'], 'Malzemeni seç'], [['Zabıta çağır'], 'Son katı denetlet']], phone: [[['Dokun'], 'Katı bırak'], [['Alttaki kart'], 'Malzemeni seç'], [['Zabıta çağır'], 'Son katı denetlet']] },
  how: [
    ['Sıra', 'Herkes aynı binaya sırayla kat çıkar. Vinç katı sağa sola sallar; tıkla ya da Boşluk, kat düşsün.', 'Herkes aynı binaya sırayla kat çıkar. Vinç katı sağa sola sallar; dokun, kat düşsün.'],
    ['Malzeme', `Katı bırakmadan seç: ${STUFF.map((q) => `${q.name.toLocaleLowerCase('tr')} ${q.pay}`).join(', ')} puan. Seçtiğini yalnızca sen görürsün. Çürük kat, üstüne yük bindikçe dayanamaz olur.`],
    ['Denge', 'Üstteki katların ağırlığı bir yana kayarsa bina oradan kırılır. Üstteki çubuk binanın ne kadar zorlandığını, çatlaklar nereden kırılacağını gösterir.'],
    ['Yıkım', `Bina kimin sırasında yıkılırsa o binadan puan alamaz ve yasayı o yazar. ${TOP} kata varırsanız ruhsat çıkar, herkes ${PAY.roof} puan alır.`],
    ['Zabıta', 'Her binada bir kez, son katı çıkanı denetletirsin. Çalmışsa payı sana geçer ve kat sağlamlaşır. Çalmamışsa 1 puan ödersin.'],
    ['Payanda', 'Her binada bir kez, sırandayken kat çıkmak yerine binayı doğrultursun.'],
  ],
  tips: [
    { id: 'kk-izle', on: ['playing'], when: (s) => !s.mine && !s.used, done: (s) => s.mine, text: 'Sıranı beklerken üstteki çubuğa bak: kızardıkça bina yıkılmaya yaklaşır.' },
    { id: 'kk-birak', on: ['playing'], when: (s) => s.mine, done: (s) => s.used, text: 'Kat binanın üstüne gelince tıkla.', phone: 'Kat binanın üstüne gelince dokun.' },
    { id: 'kk-zabita', on: ['playing'], when: (s) => s.can && s.n > 3, done: (s) => s.called, text: 'Son katı çıkanın çaldığını düşünüyorsan zabıta çağır.' },
    { id: 'kk-zor', on: ['playing'], when: (s) => s.mine && s.stress > 0.6, text: 'Bina zorlanıyor: katı öteki yana koy ya da payanda vur.' },
  ],
  row: (q) => (q.sira ? 'kat çıkıyor' : ''),
  sheet: { title: (n) => `${n}. bina`, last: 'Son bina', sub: (r, name) => (r.yikan ? `${r.kat} katlı bina ${name(r.yikan)} çıkarken yıkıldı` : `${r.kat} kat çıktı, bina ruhsat aldı`), cols: [['kat', 'kat'], ['caldi', 'malzeme', (v, r) => (r.yikti ? (r.kayip ? `${r.kayip} puanı enkazda` : 'binayı yıktı') : v ? `${v} kez çaldı` : 'dürüst')]] },
  final: (p) => `${p.wins} binada birinci`,
  news({ most, all, add }) {
    let { p, n } = most('c_kayip'); if (n) add(3 + n * 0.35, 'Emeği enkazda kaldı', `${p.name}, yıkılan binada ${n} puan bıraktı.`, p);
    ({ p, n } = most('c_yikti')); if (n > 1) add(3 + n, 'Müteahhit aranıyor', `${n} bina ${p.name} çıkarken yıkıldı.`, p);
    ({ p, n } = most('c_caldi')); if (n > 1) add(2 + n * 0.5, 'Deniz kumu bitti', `${p.name}, ${n} katta malzemeden çaldı.`, p);
    ({ p, n } = most('c_yakalandi')); if (n) add(2.4 + n, 'Zabıta kapıda', `${p.name}, ${n > 1 ? `${n} kez ` : ''}çalarken yakalandı.`, p);
    ({ p, n } = most('c_iftira')); if (n) add(2 + n, 'Boş ihbar', `${p.name}, ${n > 1 ? `${n} kez ` : ''}zabıtayı boşuna yordu.`, p);
    ({ p, n } = most('c_tam')); if (n > 1) add(2 + n * 0.6, 'Terazi gibi usta', `${p.name}, ${n} katı tam oturttu.`, p);
    ({ p, n } = most('c_payanda')); if (n) add(1.6 + n * 0.6, 'Mahalleyi kurtardı', `${p.name}, binaya ${n > 1 ? `${n} kez ` : ''}payanda vurdu.`, p);
    add(0, 'Şantiyenin bilançosu', `${all('c_kat')} kat çıkıldı, ${all('c_caldi')} tanesinde malzeme eksikti, ${all('c_yikti')} bina yıkıldı.`);
  },
  lead: (a, b) => ({ title: 'Mahallenin müteahhidi', text: `${a.score} puanla birinci. ${b ? `${b.name} ${b.score} puanda kaldı.` : ''}` }),
};
