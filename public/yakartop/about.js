// YAKARTOP'un sözleri: lobi, tarif, ipuçları, cetvel, gazete.
import { HOLD, LATE, PAY } from './rules.js';

export default {
  hint: 'İki sokak, üç top, kenara çıkan geri döner', call: "YAKARTOP'a", sign: ['YAKARTOP', '#c8641a'], paper: 'Sokak Postası', go: 'Yakar',
  place: 'Mahalle arası', points: [[`+${PAY.catch}`, 'havada tuttuğun top'], [`+${PAY.hit}`, 'vurduğun her rakip'], [`+${PAY.win}`, 'turu alan takımın her oyuncusuna']],
  note: () => 'Üst Sokak, Alt Sokak: üç tur alan kazanır', touch: ['At', 'Tut'], writer: 'Kaybeden takımda ilk sen vuruldun.', none: 'Kaybeden takımda ilk vurulan, ilk yasayı yazar.',
  keys: { desk: [[['W', 'A', 'S', 'D'], 'Koş'], [['Sol tuş'], 'Basılı tut, bırakınca atar'], [['Shift'], 'Gelen topu havada tut'], [[], 'Kaybeden takımda ilk vurulan yazar']], phone: [[['Sol altı sürükle'], 'Koş'], [['At tuşu'], 'Basılı tut, bırakınca atar'], [['Tut tuşu'], 'Gelen topu tut']] },
  how: [
    ['Top', `Yerdeki topun üstünden geçince alırsın. Elinde en çok ${HOLD} saniye durur, sonra düşer.`],
    ['At', 'Sol tuşu basılı tuttukça atış sertleşir, bırakınca fareye doğru gider. Yavaşlayan ya da seken top yakmaz.', 'At tuşunu basılı tuttukça atış sertleşir, bırakınca koştuğun yöndeki rakibe gider. Yavaşlayan ya da seken top yakmaz.'],
    ['Tut', `Top sana gelirken Shift'e basarsan havada tutarsın: atan bir can kaybeder, kenardaki bir arkadaşın döner. Erken basan bekler.`, 'Top sana gelirken Tut tuşuna basarsan havada tutarsın: atan bir can kaybeder, kenardaki bir arkadaşın döner. Erken basan bekler.'],
    ['Can', 'Kafandaki şapka canındır. İkişer canla başlanır, iki kişilik takımda üçer.'],
    ['Kenar', 'Canı biten rakip sahanın arkasına geçer. Oradan birini vurursa tek canla sahaya döner.'],
    ['Tur', `Sahada oyuncusu kalmayan takım turu kaybeder. ${LATE[0]}. saniyeden sonra sahaya yeni toplar iner. Üç turu alan maçı alır; yasasız maçta iki.`],
    ['Yasalar', 'Kaybeden takımda ilk vurulan yazar. Yasa iki takımı da bağlar.'],
  ],
  tips: [
    { id: 'yk-al', on: ['countdown', 'playing'], done: (s) => s.ball || s.threw, text: 'Yerdeki topun üstünden geç, eline alırsın.' },
    { id: 'yk-at', on: ['playing'], when: (s) => s.ball, done: (s) => s.threw && !s.ball, text: '[Sol tuş] basılıyken atış sertleşir, bırakınca fareye doğru gider.', phone: 'At tuşu basılıyken atış sertleşir, bırakınca rakibe gider.' },
    { id: 'yk-tut', on: ['playing'], when: (s) => !s.ball && !s.out && s.t > 8, done: (s) => s.caught, text: 'Top sana gelirken [Shift] onu havada tutar.', phone: 'Top sana gelirken Tut tuşu onu havada tutar.' },
    { id: 'yk-kenar', on: ['playing'], when: (s) => s.out, text: 'Kenardasın: gelen topu al, birini vurursan sahaya dönersin.' },
  ],
  row: (q) => (q.out ? 'kenarda' : `${q.can} can`),
  sheet: { title: (n) => `${n}. tur`, last: 'Son tur bitti', sub: (r) => `${['Üst Sokak', 'Alt Sokak'][r.side]} turu aldı, sahada ${r.left[r.side]} oyuncusu kaldı.`, cols: [['team', 'takım', (v) => ['Üst', 'Alt'][v]], ['vurdu', 'vurdu'], ['tuttu', 'tuttu'], ['son', 'sonu', (v) => (v ? 'kenarda' : 'sahada')]] },
  final: () => '',
  news({ most, all, add }) {
    let { p, n } = most('y_vurdu'); if (n > 1) add(2 + n * 0.5, 'Kolu ağrımadı', `${p.name}, maç boyunca ${n} rakibi vurdu.`, p);
    ({ p, n } = most('y_tuttu')); if (n > 1) add(2.4 + n * 0.6, 'Eline yapıştı', `${p.name}, ${n} topu havada tuttu.`, p);
    ({ p, n } = most('y_dondu')); if (n > 1) add(2.2 + n * 0.6, 'Kenara sığmadı', `${p.name}, kenardan sahaya ${n} kez döndü.`, p);
    ({ p, n } = most('y_vuruldu')); if (n > 2) add(2 + n * 0.4, 'Top onu buldu', `${p.name}, ${n} kez vuruldu, izi kalmış.`, p);
    ({ p, n } = most('y_uzak')); if (n) add(3 + n, 'Karşı kaldırımdan', `${p.name}, sahanın öbür ucundan birini vurdu.`, p);
    ({ p, n } = most('y_siyirdi')); if (n > 4) add(2 + n * 0.2, 'Rüzgârını hissetti', `${p.name}, ${n} topu kıl payı savuşturdu.`, p);
    add(0, 'Sokağın bilançosu', `${all('y_atti')} atış yapıldı, ${all('y_vurdu')} isabet, ${all('y_tuttu')} tutuş.`);
  },
};
