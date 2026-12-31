// Parti oyunlarının sözleri: lobi, tarif, tuşlar, ipuçları, cetvel, gazete. Ortak ekranlar (lobby.js, main.js, tips.js, server/gazette.js) buradan okur.
import kalabalik from '../kalabalik/about.js';
import kepenk from '../kepenk/about.js';
export const ABOUT = { kalabalik, kepenk };
export const from = (key) => Object.fromEntries(Object.entries(ABOUT).map(([id, a]) => [id, a[key]]));
