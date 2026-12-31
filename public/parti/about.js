// Parti oyunlarının sözleri: lobi, tarif, tuşlar, ipuçları, cetvel, gazete. Ortak ekranlar (lobby.js, main.js, tips.js, server/gazette.js) buradan okur.
import kalabalik from '../kalabalik/about.js';
import kepenk from '../kepenk/about.js';
import camasir from '../camasir/about.js';
import sonkat from '../sonkat/about.js';
import yakartop from '../yakartop/about.js';
import golf from '../golf/about.js';
import kacak from '../kacak/about.js';
import taht from '../taht/about.js';
export const ABOUT = { kalabalik, kepenk, camasir, sonkat, yakartop, golf, kacak, taht };
export const from = (key) => Object.fromEntries(Object.entries(ABOUT).map(([id, a]) => [id, a[key]]));
