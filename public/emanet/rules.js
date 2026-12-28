// EMANET'in ortak sayıları ve kartları. Silahlar, haritalar ve hareket PvP Arena'nındır (public/pvp.js); burada yalnızca çantanınkiler durur.
import { B_FLASH, B_FRAG, B_SMOKE, B_SWITCH, PVP_WHAT, PVP_WHO } from '../pvp.js';

export const GOAL = 4; // maçı alan tur sayısı
export const SAFE = 25, LAST = 70; // çanta bu saniyeler arasında, herhangi bir anda patlar
export const FIZZ = 0.7; // patlamadan hemen önce duyulan cızırtı: son bir atışa yeter
export const SLOW = 0.72; // taşıyanın hızı
export const BACK = 5; // düşenin dönmesi (sn)
export const REACH = 420; // en uzun atış
export const GRIP = 0.8; // alan, bu süre geçmeden atamaz
export const BLAST_R = 300;
export const HURL = B_FRAG | B_SMOKE | B_FLASH; // taşıyan için bomba tuşları çantayı atar

// Dükkân yok, silah bedava seçilir. Para yalnızca rüşvet, tahmin ve dava içindir
export const PAY = { start: 500, max: 9000, kill: 50, drop: 50, win: 400, loss: 200, law: 50 };

// Tik taklar arası: ilk 25 saniye sabit, sonra giderek sık. Yalnızca geçen süreye bakar, patlama anını ele vermez
export const beatOf = (t) => (t < SAFE ? 1 : Math.max(0.32, 1 - 0.68 * ((t - SAFE) / (LAST - SAFE))));

// Taşıyanın girdisi: ağır yürür, silah değiştiremez. Hem oyuncunun ekranında hem maçta işler, ikinci kez uygulanınca değişmez
export function burden(cmd) {
  const l = Math.hypot(cmd.x, cmd.y), k = l > SLOW + 0.01 ? SLOW / l : 1;
  return { ...cmd, x: cmd.x * k, y: cmd.y * k, bits: cmd.bits & ~B_SWITCH };
}

// Düşen döndüğü için "takımında tek kalan" yok; yerine çantanın iki kartı var
const { alone, ...rest } = PVP_WHO;
export const EMANET_WHO = { ...rest, taker: { text: 'Çantayı alan', hint: 'yerden ya da havada' }, passer: { text: 'Çantayı atan', hint: 'düşürmek sayılmaz' } };
export const EMANET_WHAT = PVP_WHAT;
