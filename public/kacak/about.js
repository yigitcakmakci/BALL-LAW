// KAÇAK KAT'ın sözleri: lobi, tarif, ipuçları, cetvel, gazete.
import { PAY, STUFF, TOP } from './rules.js';

export default {
  hint: 'Aynı binaya sırayla kat çıkarsınız, malzemeden çalan kazanır', call: "KAÇAK KAT'a", sign: ['KAÇAK KAT', '#b5532f'], paper: 'Temelden Satılık', go: 'Kat çık',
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
  news({ line, all, add }) {
    line('c_kayip', 1, 3, 0.12, (w, n) => [['Depozito geri verilmiyor', `${w} yıkılan binada ${n} puan bıraktı.`], ['Bütün birikimi o dairedeydi', `${w}, giden ${n} puan.`]]);
    line('c_yikti', 2, 3, 1, (w, n) => [['Müteahhit aranıyor', `${n} bina yıkıldı. Vinçte hep ${w} vardı.`], ['Telefonu kapalı', `${w} ${n} binayı indirdi.`]]);
    line('c_caldi', 2, 2, 0.25, (w, n) => [['Duvardan midye çıktı', `${w}, ${n} kat.`], ['Tuzu var, çimentosu yok', `${w} ${n} katta malzemeden çaldı.`], ['Plajı şantiyeye taşımış', `${n} katın harcı eksik. Ustası ${w}.`]]);
    line('c_yakalandi', 1, 2.4, 1, (w, n, kez) => [['Ruhsat arabadaymış', `${w} ${kez}çalarken yakalandı.`], ['Zabıta kapıda', `${w}, ${n} eksik kat. Kum ıslaktı diyor.`]]);
    line('c_bastirdi', 1, 2, 1, (w, n, kez) => [['Ben demiştim', `${w} ${kez}zabıta çağırdı, haklı çıktı.`], ['Çimentonun tadına bakmış', `${w} ${n} eksik katı bildi.`]]);
    line('c_iftira', 1, 2, 1, (w, n, kez) => [['Zabıta çay içip gitti', `${w} ${kez}boşuna çağırdı.`], ['Kat sağlammış', `${w} ${kez}yanlış ihbar etti, komşuluk bozuldu.`]]);
    line('c_tam', 2, 2, 0.6, (w, n) => [['Su terazisi utandı', `${w} ${n} katı tam oturttu.`], ['Usta elinden belli olur', `${w}, ${n} katta bir santim bile kaymadı.`]]);
    line('c_payanda', 1, 1.6, 0.6, (w, n, kez) => [['İki kalas bir çivi', `${w} binaya ${kez}payanda vurdu.`], ['Mahalle onun sayesinde uyuyor', `${w}, ${n} payanda.`]]);
    if (all('c_caldi') > 3) add(null, 1, ['Kum nereden geldi', `${all('c_kat')} kat çıkıldı, ${all('c_caldi')} tanesi eksik malzeme.`]);
  },
  lead: (a) => [['Ruhsatı sonra alacak', `${a.score} puan.`], ['Kolonlar emanet', `${a.score} puan. Üst katta hızlı yürümeyin.`], ['Anahtar teslim', `${a.score} puan, kapı kolu hariç.`]],
};
