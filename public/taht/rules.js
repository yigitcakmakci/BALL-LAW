// Gece finalinin sayıları. Yasa kartı yoktur
export const FIELD = { w: 1240, h: 780 }, R = 29, SPEED = 285, TIME = 60;
export const DASH = { v: 820, time: 0.2, cool: 1.7, king: 1.05, duel: 2.4 }; // atılışın hızı, süresi, beklemesi; king: tacı takanınki, duel: karşısında tek kişi varken
export const STUN = 1.7, SAFE = 1.9, WAVE = 250; // savrulanın sersemliği, tacı vurulanın korunması, vurunca açılan halkanın yarıçapı (sn, sn, birim)
export const PAY = { hit: 1, king: 3, hold: 10 };
// Tacın taşları: rakip sayısına göre, puan farkı büyükse fazlası
export const jewels = (foes, gap = 0) => [2, 2, 4, 6, 9, 11, 12, 13][Math.min(7, foes)] + (gap >= 8 ? 1 + (foes > 2) : gap >= 4 ? 1 : 0);
// Ortada taht, köşelerde ağaç saksıları
export const WALLS = [{ x: 560, y: 330, w: 120, h: 110 }, ...[[250, 190], [930, 190], [250, 530], [930, 530]].map(([x, y]) => ({ x, y, w: 60, h: 60 }))];
