// TEK KEPENK'in sözleri: lobi, tarif, ipuçları, cetvel, gazete.
import { BURN, COOK, PAY, TIME, goal } from './rules.js';

export default {
  hint: 'Hep birlikte bir büfe, bahşiş götürenin', call: "TEK KEPENK'e", sign: ['TEK KEPENK', '#b3262c'], paper: 'Büfe Postası', go: 'Kepenk açıldı',
  place: 'Gece büfesi', points: [[`${PAY.tip[0]}-${PAY.tip[2]}`, 'götürdüğün her sipariş'], [`+${PAY.gas}`, 'tüpü değiştirene'], [`+${PAY.goal}`, 'kasa dolarsa herkese'], ['½', 'kasa dolmazsa bahşişler']],
  note: (rounds) => `Gece büfesi, ${rounds} vardiya`, touch: ['Yap', 'Omuz'], writer: 'En az bahşişi sen aldın.', none: 'En az bahşiş alan, ilk yasayı yazar.',
  keys: { desk: [[['W', 'A', 'S', 'D'], 'Koş'], [['Boşluk'], 'Al, koy, bas, ver'], [['Shift'], 'Omuz at, elindekini düşür'], [[], 'En az bahşiş alan yasa yazar']], phone: [[['Sol altı sürükle'], 'Koş'], [['Yap tuşu'], 'Al, koy, bas, ver'], [['Omuz tuşu'], 'Elindekini düşürt']] },
  how: [
    ['Tost', `Makineye ekmek koy, içine kaşar, sucuk ya da ikisini birden ekle, sonra elin boşken bas. ${COOK} saniyede pişer, ${BURN} saniye daha beklersen yanar.`],
    ['Bahşiş', `Siparişi müşterinin önüne koyan alır, tostu kimin yaptığı sorulmaz. Müşteri ne kadar az beklediyse o kadar çok: ${PAY.tip.join(', ')}.`],
    ['Omuz', 'Shift ile omuz atarsan karşındaki savrulur, elindeki yere düşer. Yerdeki herkesindir.', 'Omuz tuşuyla karşındaki savrulur, elindeki yere düşer. Yerdeki herkesindir.'],
    ['Tüp', `Tüp bitince ne tost pişer ne çay demlenir. Sağdaki dolu tüpü soldaki yerine takan ${PAY.gas} bahşiş alır; taşırken ağır yürür.`],
    ['Kasa', `Ortaktır. ${TIME} saniyede hedef kadar servis çıkarsa (dört kişiyle ilk vardiyada ${goal(4, 1)}) herkes ${PAY.goal} bahşiş daha alır, çıkmazsa herkesin o vardiyadaki bahşişi yarıya iner.`],
    ['Çöp', `Yanan tostu çöpe atan ${PAY.bin} bahşiş alır, makine de boşalır.`],
    ['Yasalar', 'Vardiyada en az bahşişi alan yazar, herkesi bağlar.'],
  ],
  tips: [
    { id: 'kp-al', on: ['countdown', 'playing'], when: (s) => !s.hold, done: (s) => s.hold > 0, text: 'Balonlarda siparişler yazar: ekmeği al, makineye koy, içini doldur, bas.' },
    { id: 'kp-yap', on: ['playing'], when: (s) => s.can, text: 'Her işi [Boşluk] yapar; ne yapacağı altta yazar.', phone: 'Her işi Yap tuşu yapar; ne yapacağı altta yazar.' },
    { id: 'kp-tup', on: ['playing'], when: (s) => s.gas < 20, text: 'Tüp bitiyor: sağdaki dolu tüpü soldaki yerine tak, bahşişi senin.' },
    { id: 'kp-omuz', on: ['playing'], when: (s) => s.age > 26, done: (s) => s.shoved, text: '[Shift] ile omuz atarsan elindekini düşürür, yerdeki tabak kapanındır.', phone: 'Omuz tuşu karşındakinin elindekini düşürür, yerdeki tabak kapanındır.' },
  ],
  row: (q) => `${q.servis} servis`,
  sheet: { title: (n) => `${n}. vardiya`, last: 'Son vardiya', sub: (r) => (r.full ? `Kasa doldu, herkese ${PAY.goal} bahşiş daha.` : 'Kasa dolmadı, bahşişler yarıya indi.'), cols: [['servis', 'servis'], ['yardim', 'yardım'], ['omuz', 'omuz']] },
  final: (p) => `${p.wins} vardiyada birinci`,
  news({ most, all, add }) {
    let { p, n } = most('t_kapma'); if (n > 1) add(2 + n * 0.6, 'Hazır tosta konan', `${p.name}, başkasının bastığı ya da düşürdüğü ${n} tabağı kaptı.`, p);
    ({ p, n } = most('t_omuz')); if (n > 1) add(2 + n * 0.8, 'Tezgâh arkası arbede', `${p.name}, ${n} kez omuz attı. Mutfağın dar olduğunu söylüyor.`, p);
    ({ p, n } = most('t_yanik')); if (n) add(2.5 + n, 'Büfeden duman yükseldi', `${p.name}, ${n} tostu kömür etti.`, p);
    ({ p, n } = most('t_tup')); if (n > 1) add(2 + n, 'Mahallenin tüpçüsü', `${p.name}, ${n} tüp taşıdı, kimse kapıyı tutmadı.`, p);
    ({ p, n } = most('t_yedi')); if (n > 2) add(1 + n * 0.7, 'Tabakları tutamadı', `${p.name}, ${n} kez omuz yedi.`, p);
    add(0, 'Büfenin defteri', `${all('t_servis')} servis çıktı, ${all('t_yanik')} tost yandı.`);
  },
  lead: (a, b) => ({ title: 'Bahşiş kutusu doldu', text: `${a.score} bahşişle birinci. ${b ? `${b.name} ${b.score} topladı.` : ''}` }),
};
