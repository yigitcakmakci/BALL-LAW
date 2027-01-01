// YAKARTOP'un sözleri: lobi, tarif, ipuçları, cetvel, gazete.
import { HOLD, LATE, PAY } from './rules.js';

export default {
  hint: 'İki sokak, üç top, kenara çıkan geri döner', call: "YAKARTOP'a", sign: ['YAKARTOP', '#c8641a'], paper: 'Camı Kim Kırdı', go: 'Yakar',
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
  news({ line, all, add }) {
    line('y_vurdu', 2, 2, 0.5, (w, n) => [['Camcıyla anlaşmış', `${w} ${n} kez vurdu.`], ['Annesinden öğrenmiş', `${w}, ${n} isabet. Terlikle de atıyormuş.`]]);
    line('y_tuttu', 2, 2.4, 0.6, (w, n) => [['Karpuz tutar gibi', `${w} havada ${n} top kaptı.`], ['Eline yapıştı', `${w}, ${n} top. Atanlar hâlâ bekliyor.`]]);
    line('y_dondu', 2, 2.2, 0.6, (w, n) => [['Ben daha çıkmadım', `${w} kenardan ${n} kez döndü.`], ['Kenara sığmadı', `${w} ${n} kez çıktı, ${n} kez geri geldi.`]]);
    line('y_vuruldu', 3, 2, 0.4, (w, n) => [['Top onu buldu', `${w} ${n} kez vuruldu, izi kalmış.`], ['Hep bana mı', `${w}, yediği top ${n}.`]]);
    line('y_uzak', 1, 3, 1, (w, n) => [['Karşı kaldırımdan', `${w} sahanın öbür ucundan ${n > 1 ? `${n} kez` : 'birini'} vurdu.`], ['Balkondakiler alkışladı', `${w} ta nereden attı, ${n > 1 ? `${n} kez` : 'bir de'} tutturdu.`]]);
    line('y_siyirdi', 5, 2, 0.2, (w, n) => [['Bağcığını bağlıyormuş', `${n} top geçti, ${w} hep eğilmişti.`], ['Rüzgârını hissetti', `${n} top teğet geçti, ${w} şapkasını tuttu.`]]);
    if (all('y_atti') > 40) add(null, 0, ['Anneler çağırana kadar', `${all('y_atti')} atış, ${all('y_vurdu')} isabet.`]);
  },
  lead: (text) => [['Öbür sokak eve çağrıldı', text], ['Top onlarda kalıyor', text]], // takım oyunu: cümleyi gazete verir
};
