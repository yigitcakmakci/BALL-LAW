// Yasa destesi: oda sahibi lobide hangi kartların çıkabileceğini seçer. Deste moda göredir; hazır desteler yalnızca "ne olur" kartlarını ayırır.
import { MODES } from './modes.js';

export const LEAST = 5; // her türden en az bu kadar kart açık kalır, yoksa eller hep aynı olur
export const DECKS = { hepsi: { name: 'Hepsi', say: 'bütün kartlar' }, sakin: { name: 'Sakin', say: 'kimsenin turunu bozmayanlar' }, kaos: { name: 'Kaos', say: 'ortalığı karıştıranlar' } };
const PVP = { sakin: 'grow shrink reveal shield bounce decoy smoke', kaos: 'swap arms bomb reverse jam hide decoy' };
const SETS = {
  klasik: { sakin: 'grow shrink hide shield decoy trail', kaos: 'swap bomb pull ice reverse rope' }, kalabalik: { sakin: 'sapka renk hizli unut puan ver', kaos: 'bagir kuyruk takas don ters dev' },
  kepenk: { sakin: 'hizli yavas cay puan ver', kaos: 'don ters kay firlat savrul takas acele' }, camasir: { sakin: 'kalin renk acele cift puan ver', kaos: 'titrer ayna kisa kor solar harf' },
  sonkat: { sakin: 'hizli yavas balon sekme firla puan', kaos: 'don ters kay agir takas su' }, pvp: PVP, emanet: PVP, hasimlar: PVP,
  ferman: { sakin: 'haste grow veil rage wall retreat', kaos: 'ice defect swap shell panic jump' }, hisar: { sakin: 'haste rage grow mend boil', kaos: 'ice panic home shell spill open' },
  divan: { sakin: 'muster coin alms swift spy read', kaos: 'desert revolt swap open gate lame stray' }, kacak: { sakin: 'usta tekrar saglam puan ver vinc', kaos: 'vinc dar agir sis ruzgar sarsinti atla' },
  durak: { sakin: 'gazdolar far takilir hayalet firlar', kaos: 'kayar ters lastik iner yerdeg dev fren' }, cevirme: { sakin: 'far belli hayalet turbo takilir firlar', kaos: 'kayar ters lastik iner isinlanir dev donar' },
  derbi: { sakin: 'dev cuce barut yapisik kart kale', kaos: 'kayar ters isin forma uyku top goz' }, yakartop: { sakin: 'hizli yavas cuce topver kavis puan', kaos: 'don ters kay dev birak mermi' },
  golf: { sakin: 'roket kucuk sans puan geri', kaos: 'gulle falso buyuk buz takas ceza kor' },
};

export const hasDeck = (mode) => Object.hasOwn(SETS, mode);
export const cardsOf = (mode) => ['who', 'what'].flatMap((kind) => Object.keys(MODES[mode][kind]).map((id) => `${kind}-${id}`));
// Hazır destede kapalı duran kartlar
export function setOf(mode, name) { const open = SETS[mode]?.[name]?.split(' '); return open ? Object.keys(MODES[mode].what).filter((id) => !open.includes(id)).map((id) => `what-${id}`) : []; }
export const nameOf = (mode, off) => Object.keys(DECKS).find((k) => { const list = setOf(mode, k); return list.length === off.length && list.every((c) => off.includes(c)); }) ?? null;
// Kart çıkarılabilir mi: türünde yeterince kart kalmalı. Başka karta bağlı (needs) ya da kalabalık isteyen (min) kart sayılmaz
export function spare(mode, off, card) { const [kind, id] = card.split('-'), all = MODES[mode][kind], free = (k) => !all[k].needs && !all[k].min; return !free(id) || Object.keys(all).filter((k) => free(k) && k !== id && !off.includes(`${kind}-${k}`)).length >= LEAST; }
