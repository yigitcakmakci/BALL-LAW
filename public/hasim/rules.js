// HASIMLAR'ın sayıları ve kartları: kural kodu, botlar ve ekran aynı yerden okur. Silahlar, haritalar ve hareket PvP Arena'nındır (public/pvp.js).
import { PVP_WHAT, PVP_WHO } from '../pvp.js';

export const ROUND = 90; // turun süresi (sn)
export const PRIZE = 3, PLAIN = 1; // hedefini ve başkasını vurmanın puanı
export const LAW = 1, LAWS = 3; // yasası başkasını düşürenin puanı; bir turda en çok bu kadar
export const BACK = 3; // düşenin dönmesi (sn)
export const GUARD = 1.5; // dönenin korunduğu süre; ateş edince biter
export const TIP = 12; // hedefin yeri bu kadar saniyede bir haber verilir
export const STARE = { cone: 0.3, far: 900, hold: 0.25, stay: 0.8 }; // avcının nişanı: açı (radyan), uzaklık, belirtinin gecikmesi ve kalması (sn)
export const TOURS = 5; // maç kaç tur
export const LEAST = 4; // hedef sır kalsın diye sahada en az bu kadar kişi olur, eksiği botlar doldurur
export const WARY = 3; // "Ensesi karıncalanan" yasası bir kişide bu kadar saniyede en çok bir işler

// Takım da para da yok: "takımında tek kalan" ve "parası en çok olan" yerine bu modun kendi kartları var
const { alone, rich, ...rest } = PVP_WHO;
export const RIVAL_WHO = { ...rest,
  prized: { text: 'Hedefini vuran', hint: 'başkasını vurmak sayılmaz' },
  watched: { text: 'Ensesi karıncalanan', hint: 'avcısı nişan alınca' },
  leader: { text: 'Puanı en yüksek olan', hint: '5 saniyede bir' },
};
export const RIVAL_WHAT = PVP_WHAT;
