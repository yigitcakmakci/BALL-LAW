// Kişisel ayarlar tarayıcıda durur. Hesabı olanınki sunucuya da yazılır: link değişse, başka bilgisayardan girilse de geri gelir.
const NUMBER = /^\d{1,3}$/, SWITCH = /^[01]$/, WORD = /^[a-z]{1,16}$/, WORDS = /^([a-z-]{2,16}(,[a-z-]{2,16}){0,239})?$/;
const KEYS = {
  renk: NUMBER, mod: WORD, sessiz: SWITCH, 'efekt-sesi': NUMBER, muziksiz: SWITCH, 'muzik-sesi': NUMBER, 'muzik-seti': WORD,
  'nara-kapali': SWITCH, 'ferman-gorunum': WORD, 'durak-tus': WORD, 'durak-bakis': WORD, ipucu: WORDS, 'ipucu-kapali': SWITCH, yurudu: SWITCH,
};
const readers = [];
let changed = () => {};

// Yalnızca bilinen ayarlar, beklenen biçimde
export const cleanPrefs = (raw) => Object.fromEntries(Object.entries(KEYS).filter(([k, ok]) => typeof raw?.[k] === 'string' && ok.test(raw[k])).map(([k]) => [k, raw[k]]));

export function keep(key, value) { localStorage.setItem(key, value); changed(); }
export const myPrefs = () => cleanPrefs(Object.fromEntries(Object.keys(KEYS).map((k) => [k, localStorage.getItem(k)])));
export const onKeep = (fn) => { changed = fn; };
export const onAdopt = (fn) => { readers.push(fn); }; // hesaptan gelen ayarları yeniden okuyacak olan
export function adopt(prefs) {
  const seen = [localStorage.getItem('ipucu'), prefs?.ipucu].filter(Boolean).join().split(','); // burada görülen ipuçları hesaptakilere eklenir
  for (const [k, v] of Object.entries(cleanPrefs({ ...prefs, ...(seen[0] && { ipucu: [...new Set(seen)].join() }) }))) localStorage.setItem(k, v);
  for (const fn of readers) fn();
}
