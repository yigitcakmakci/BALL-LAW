// Gece finalinin sözleri
import { TIME } from './rules.js';

export default {
  hint: 'Önde olana karşı herkes', call: 'finale', sign: ['GECE FİNALİ', '#a3203f'], paper: 'Resmî Gazete', go: 'Başla',
  place: 'Mahalle meydanı', points: [], note: (n, info) => `${info?.crew.find((p) => p.id === info.info.king)?.name ?? 'Önde olan'} tacı ${TIME} saniye korursa birinci kalır`, touch: ['Atıl'], writer: '', none: '',
  keys: { desk: [[['W', 'A', 'S', 'D'], 'Hareket'], [['Boşluk'], 'Atıl']], phone: [[['Sol altı sürükle'], 'Hareket'], [['Sağ alttaki tuş'], 'Atıl']] },
  how: [
    ['Taç', 'Gecenin son maçından sonra oynanır. Puan tablosunda önde olan tacı takar.'],
    ['Ötekiler', 'Atılıp tacı takana çarpan bir taş söker. Taşlar biterse taç, en çok taş sökene geçer; eşitlikte tabloda önde olan alır.'],
    ['Tacı takan', 'Daha sık atılır. Atılırken çarptığı savrulur, bir süre sersemler. Süre dolunca hâlâ tek taşı varsa birinci kalır.'],
    ['Taş sayısı', 'Rakip çoksa taç daha çok taşla başlar. Puan farkı büyükse bir iki taş daha eklenir.'],
  ],
  tips: [
    { id: 'th-kral', on: ['countdown', 'playing'], when: (s) => s.king, done: (s) => s.tossed, text: 'Taç sende: [Boşluk] ile üstlerine atıl, çarptığın savrulur.', phone: 'Taç sende: Atıl tuşuyla üstlerine git, çarptığın savrulur.' },
    { id: 'th-rakip', on: ['countdown', 'playing'], when: (s) => !s.king, done: (s) => s.took, text: 'Tacı takana [Boşluk] ile atıl, en çok taş söken tacı alır.', phone: 'Tacı takana Atıl tuşuyla çarp, en çok taş söken tacı alır.' },
  ],
  row: (q) => (q.lider ? 'taç onda' : q.score ? `${q.score} taş` : ''),
  sheet: { title: () => 'Gece finali', last: 'Final bitti', sub: (r, name) => (r.held ? `${name(r.king)} tacını korudu, gecenin birincisi. Taçta ${r.left} taş kaldı.` : `Taç el değiştirdi. Gecenin yeni birincisi: ${name(r.king)}.`), cols: [['tas', 'söktüğü taş'], ['savurdu', 'savurduğu']] },
  round: () => '', final: () => '', news() {}, lead: (p) => ({ title: 'Taç', text: p.name }),
};
