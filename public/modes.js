// Oyun modları. Yeni mod: buraya adı ve kartları, server/room.js içindeki MATCHES'a maç akışı eklenir.
// kind: lobide hangi türün altında durduğu, of: görünüşünü ve seslerini aldığı mod (çeşitlerde), teams: takımlı modlarda takımların adları, maps: seçilebilen haritalar, point: rüşvet ve davada 1 puanın para karşılığı (yoksa puanla ödenir), unit: paranın adı (yoksa ₺)
import { WHAT, WHO } from './shared.js';
import { MAPS } from './maps.js';
import { POINT, PVP_WHAT, PVP_WHO, TEAMS } from './pvp.js';
import { EMANET_WHAT, EMANET_WHO } from './emanet/rules.js';
import { RIVAL_WHAT, RIVAL_WHO } from './hasim/rules.js';
import { MAPS as LANDS } from './ferman/land.js';
import { FERMAN_WHAT, FERMAN_WHO, POINT as FERMAN_POINT } from './ferman/rules.js';
import { DURAK_WHAT, DURAK_WHO, POINT as DURAK_POINT } from './durak/rules.js';
import { HISAR_WHAT, HISAR_WHO, NIGHTS, POINT as HISAR_POINT } from './hisar/rules.js';
import { DIVAN_MAPS, DIVAN_WHAT, DIVAN_WHO, POINT as DIVAN_POINT } from './divan/rules.js';
import { CEVIRME_WHAT, CEVIRME_WHO, POINT as CEVIRME_POINT } from './cevirme/rules.js';
import { KALABALIK_WHAT, KALABALIK_WHO } from './kalabalik/rules.js';
import { DERBI_WHAT, DERBI_WHO, POINT as DERBI_POINT, TEAMS as CLUBS } from './derbi/rules.js';
import { KEPENK_WHAT, KEPENK_WHO } from './kepenk/rules.js';
import { CAMASIR_WHAT, CAMASIR_WHO } from './camasir/rules.js';
import { SONKAT_WHAT, SONKAT_WHO } from './sonkat/rules.js';
import { YAKARTOP_WHAT, YAKARTOP_WHO } from './yakartop/rules.js';
import { GOLF_WHAT, GOLF_WHO } from './golf/rules.js';
import { KACAK_WHAT, KACAK_WHO } from './kacak/rules.js';

// Lobideki türler, bu sırayla. Her türün altında bir ya da daha çok oyun olur
export const KINDS = { parti: 'Parti', pvp: 'PvP', strateji: 'Strateji', yaris: 'Yarış', spor: 'Spor' };
export const gamesOf = (kind) => Object.keys(MODES).filter((id) => MODES[id].kind === kind);

export const MODES = {
  klasik: { kind: 'parti', name: 'SUMO', hint: 'Rakiplerini mühürden aşağı it. İlk düşen yasa yazar.', who: WHO, what: WHAT },
  kalabalik: { kind: 'parti', name: 'KALABALIK', hint: 'Pazarda herkes birbirinin aynısı. Gizlice işini bitir, sahteyi bul. İlk yakalanan yasa yazar.', who: KALABALIK_WHO, what: KALABALIK_WHAT },
  kepenk: { kind: 'parti', name: 'TEK KEPENK', hint: 'Hep birlikte bir büfe. Tostu kimin yaptığı değil, kimin götürdüğü önemli. En az bahşiş alan yasa yazar.', who: KEPENK_WHO, what: KEPENK_WHAT },
  camasir: { kind: 'parti', name: 'KİRLİ ÇAMAŞIR', hint: 'Herkes aynı resme bir çizgi ekler, biriniz ne çizildiğini bilmez. Yakalanan yalancı yasa yazar.', who: CAMASIR_WHO, what: CAMASIR_WHAT },
  sonkat: { kind: 'parti', name: 'SON KAT', hint: 'Su yükselen apartmanda yukarı kaçılır. Omza basılır, ayaktan çekilir. İlk ıslanan yasa yazar.', who: SONKAT_WHO, what: SONKAT_WHAT },
  pvp: { kind: 'pvp', name: 'PvP Arena', hint: 'İki takım, silahlar ve para. Turu kaybeden takım yasa yazar.', who: PVP_WHO, what: PVP_WHAT, teams: TEAMS, maps: MAPS, point: POINT },
  emanet: { kind: 'pvp', of: 'pvp', name: 'EMANET', hint: 'Tik tak eden bir çanta. Kimin yarısında patlarsa o takım yasa yazar.', who: EMANET_WHO, what: EMANET_WHAT, teams: TEAMS, maps: MAPS, point: POINT },
  hasimlar: { kind: 'pvp', of: 'pvp', name: 'HASIMLAR', hint: 'Takım yok. Herkesin gizli bir hedefi var, sen de birinin hedefisin.', who: RIVAL_WHO, what: RIVAL_WHAT, maps: MAPS },
  ferman: { kind: 'strateji', name: 'FERMAN', hint: 'Orduyu sen kurar, emri ulakla yollarsın. Savaşı kaybeden takım yasa yazar.', who: FERMAN_WHO, what: FERMAN_WHAT, teams: TEAMS, maps: Object.fromEntries(Object.values(LANDS).map((l) => [l.id, l.name])), point: FERMAN_POINT },
  hisar: { kind: 'strateji', name: 'HİSAR NÖBETİ', hint: 'Herkes aynı kalede, gün doğana kadar altı nöbet. Kapısı ilk düşen yasa yazar.', who: HISAR_WHO, what: HISAR_WHAT, maps: NIGHTS, point: HISAR_POINT },
  divan: { kind: 'strateji', name: 'DİVAN', hint: 'Kapalı zarfla verilen emirler, tutulan ve tutulmayan sözler. Mevsimde en az kazanan yasa yazar.', who: DIVAN_WHO, what: DIVAN_WHAT, maps: DIVAN_MAPS, point: DIVAN_POINT, unit: ' altın' },
  kacak: { kind: 'strateji', name: 'KAÇAK KAT', hint: 'Aynı binaya sırayla kat çıkarsınız, malzemeden çalan çok kazanır. Bina kimin sırasında yıkılırsa yasayı o yazar.', who: KACAK_WHO, what: KACAK_WHAT },
  durak: { kind: 'yaris', name: 'SON DURAK', hint: 'Gece yarısı dolmuş yarışı. Son durağa en son varan yasa yazar.', who: DURAK_WHO, what: DURAK_WHAT, point: DURAK_POINT },
  yol: { kind: 'yaris', name: 'YOL ÇALIŞMASI', hint: 'Şantiyede kepçe yarışı. Sonuncu, yola kalıcı bir parça koyar.', who: {}, what: {}, point: DURAK_POINT }, // yasası yoldaki parçadır
  cevirme: { kind: 'yaris', name: 'ÇEVİRME', hint: 'Biriniz zabıta, gerisi dolmuş. Gecenin en az kazananı yasa yazar.', who: CEVIRME_WHO, what: CEVIRME_WHAT, point: CEVIRME_POINT },
  derbi: { kind: 'spor', name: 'GECE DERBİSİ', hint: 'İki takım, bir top, bir hakem. Golü yiyen takım yasa yazar.', who: DERBI_WHO, what: DERBI_WHAT, teams: CLUBS.map((t) => t.name), point: DERBI_POINT },
  yakartop: { kind: 'spor', name: 'YAKARTOP', hint: 'İki takım, üç top. Vurulan kenara geçer, oradan birini vurup dönebilir. Kaybeden takım yasa yazar.', who: YAKARTOP_WHO, what: YAKARTOP_WHAT, teams: ['Üst Sokak', 'Alt Sokak'] },
  golf: { kind: 'spor', name: 'MİNYATÜR GOLF', hint: 'Herkes aynı anda vurur, toplar çarpışır. Sonuncu yasa yazar, sahaya kalıcı bir engel koyar.', who: GOLF_WHO, what: GOLF_WHAT },
};
// Gece finali: yalnızca oyun gecesinin sonunda oynanır, seçilemez. Bu yüzden MODES'un sayılan anahtarları arasında değildir
export const FINALE = 'taht';
Object.defineProperty(MODES, FINALE, { value: { kind: 'parti', name: 'GECE FİNALİ', hint: 'Önde olan tacı takar, ötekiler kapmaya çalışır.', who: {}, what: {} } });
export const playable = (mode) => Object.keys(MODES).includes(mode);
// Torbadaki oyunlar: hepsi ya da bir tür
export const scopeOf = (scope) => (scope === 'hepsi' ? Object.keys(MODES) : Object.hasOwn(KINDS, scope ?? '') ? gamesOf(scope) : []);

// LAW kapalıyken anlatımdan yasa, rüşvet ve dava cümleleri düşer ("yasak" kalır)
export const lawless = (text) => text.split(/(?<=[.!?]) /).filter((s) => !/yasa(?!k)|rüşvet|dava/i.test(s)).join(' ');

export const skin = (mode) => MODES[mode]?.of ?? mode; // ekranın biçimi, düğme sesleri ve müzik buna göre seçilir

export const ruleText = (rule, mode = 'klasik') =>
  rule.text ?? `${MODES[mode].who[rule.who].text} ${MODES[mode].what[rule.what].text}`;

// Yasanın anıldığı ad: yazan koyduysa o, koymadıysa "Can Yasası"
export const LAW_NAME = 26;
export const lawName = (rule) => rule.title || `${rule.ownerName} Yasası`;
// Örfün yaşı: "3 haftadır yürürlükte"
export const standing = (days) => (days < 1 ? 'bugün örf oldu' : `${days < 7 ? `${days} gündür` : days < 60 ? `${Math.floor(days / 7)} haftadır` : `${Math.floor(days / 30)} aydır`} yürürlükte`);

export const worth = (points, mode) => (MODES[mode]?.point ? `${points * MODES[mode].point}${MODES[mode].unit ?? '₺'}` : `${points} puan`);
