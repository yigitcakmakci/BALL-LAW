// Mod afişleri, oyuncu topları, silah ve arena çizimleri, mahkeme ve kürsü.
import { BLUE, FOE, INK, LAMP, ORANGE, PURPLE, RED, SUN, ball, burst, crate, dizzy, eyes, fill, flare, g, gun, head, line, oval, seal, spot, squad, star, svg, tulip } from './parts.js';
import { RACE_POSTER } from './race.js';
import { DERBY_POSTER } from './pitch.js';
import { SITE_POSTER } from './site.js';
import { EMANET_POSTER } from './bag.js';
import { RIVAL_POSTER } from './hunt.js';
import { HISAR_POSTER } from './keep.js';
import { DIVAN_POSTER, table } from './table.js';
import { CEVIRME_POSTER } from './patrol.js';
import { FINALE, MODES } from '../modes.js';
import { ART } from '../parti/art.js';

// Oyuncunun topu. Botun anteni var; kopan oyuncu soluktur
export const token = (hex, { bot = false, look = [0.6, 0.2], sad = false, crown = false } = {}) => svg(`token/${hex}/${bot}/${look}/${sad}/${crown}`, '0 0 64 64', 'token', () => (bot ? line('M32 14V4', INK, 3) + spot(32, 5, 4.5, SUN, `stroke="${INK}" stroke-width="2"`) : '')
  + (sad ? dizzy(32, 36, 22, hex) : ball(32, 36, 22, hex, ...look, `stroke="${INK}" stroke-width="2"`))
  + (crown ? fill('M19 18L16 2l9 7 7-9 7 9 9-7-3 16z', SUN, `stroke="${INK}" stroke-width="2" stroke-linejoin="round"`) : ''));

const fan = (x, y, skin, hat, up = 0) => spot(x, y, 9, skin, `stroke="${INK}" stroke-width="1.2"`) + spot(x - 3, y - 1, 2.4, '#fff') + spot(x + 3, y - 1, 2.4, '#fff') + spot(x - 3, y - 1, 1.2, INK) + spot(x + 3, y - 1, 1.2, INK) + fill(`M${x - 9} ${y - 3}a9 9 0 0 1 18 0z`, hat) + (up ? line(`M${x - 8} ${y + 8}l-5-9M${x + 8} ${y + 8}l5-9`, skin, 3.5) : '');
export const POSTERS = {
  klasik: `<rect width="320" height="120" fill="#23896a"/>${[-60, 20, 100, 180, 260, 340].map((x) => fill(`M160 130L${x} -10h40z`, '#1d7a5e')).join('')}${oval(160, 150, 150, 100, '#a6762b')}${oval(160, 145, 150, 99, '#ddb765')}${oval(160, 145, 140, 91, '#f6f8f7')}${line('M34 144A126 80 0 0 1 286 144', '#4b2ba0', 2)}${[[22, 66], [48, 40], [82, 24], [238, 24], [272, 40], [298, 66]].map(([x, y], i) => fan(x, y, ['#eec39a', '#c98d5e', '#f1d7a4'][i % 3], ['#3a2a22', '#d98a34', INK][i % 3], i % 2)).join('')}${g('m-left', ball(124, 84, 24, RED))}${g('m-right', ball(198, 78, 24, BLUE, -1, -0.4))}${g('m-pop', burst(161, 76, 18))}`,
  pvp: `<rect width="320" height="120" fill="#11161e"/>${[0, 30, 60, 90].map((y, i) => line(`M0 ${y}H320M${60 + i * 47} ${y}v30M${220 + i * 23} ${y}v30`, '#1d2430', 1.5)).join('')}<path d="M64 0h20l66 120H-6z" fill="${LAMP}" opacity=".2"/><path d="M246 0h20l50 120h-128z" fill="${LAMP}" opacity=".14"/><rect x="62" width="24" height="5" fill="${LAMP}"/><rect x="244" width="24" height="5" fill="${LAMP}"/>${crate(150, 40, 42)}${crate(150, 82, 42)}${g('m-tilt', gun(94, 72, '#9aa6b4', 30) + ball(80, 70, 24, ORANGE))}${g('m-pop', flare(126, 72))}${ball(236, 78, 24, '#8a35d1', -1)}${gun(190, 80, '#9aa6b4', 24)}<circle cx="236" cy="78" r="30" fill="none" stroke="#ff5a4d" stroke-width="3" stroke-dasharray="9 6"/>`,
  emanet: EMANET_POSTER,
  hasimlar: RIVAL_POSTER,
  ferman: `<rect width="320" height="120" fill="#b4d27c"/>${[[20, 26, '#9fc4ea'], [66, 20, '#e58a78'], [116, 24, '#a99ae0'], [168, 18, '#7cc4ad'], [220, 24, '#efc35c'], [270, 20, '#9fc4ea'], [312, 26, '#e58a78']].map(([x, y, c]) => [1, 0.7, 0.4].map((k) => oval(x, y + 8, 34 * k, 28 * k, c, `stroke="${INK}" stroke-width="${k === 1 ? 1.6 : 0.7}"`)).join('')).join('')}<path d="M0 36H320V120H0Z" fill="#b4d27c"/>${seal(160, 80, 44)}${g('m-left', squad(78, 78, PURPLE, 1, 3, 2) + squad(38, 78, PURPLE, 1, 3, 1))}${g('m-right', squad(242, 78, FOE, -1, 3, 2) + squad(284, 78, FOE, -1, 3, 1))}${tulip(14, 108)}${tulip(306, 106, '#f7f2e6')}${tulip(132, 112)}`,
  hisar: HISAR_POSTER,
  divan: DIVAN_POSTER,
  durak: RACE_POSTER,
  yol: SITE_POSTER,
  cevirme: CEVIRME_POSTER,
  derbi: DERBY_POSTER,
  ...Object.fromEntries(Object.entries(ART).map(([id, art]) => [id, art.POSTER])),
};
const order = [...Object.keys(MODES), FINALE];
for (const id of order) { const art = POSTERS[id]; delete POSTERS[id]; POSTERS[id] = art; } // lobideki sırayla
export const poster = (mode) => svg(`poster/${mode}`, '0 0 320 120', 'poster', () => POSTERS[mode]);

const S = '#c5ced8', D = '#8794a3', W = '#a5744a';
export const GOODS = {
  pistol: fill('M44 14h38v11H60l-3 19H45l3-19h-4z', S) + fill('M62 25h9l-2 7h-8z', D),
  smg: fill('M26 14h56v11H26z', S) + fill('M82 17h14v4H82z', D) + fill('M44 25h10l-3 15H41zM60 25h9l3 17h-9z', D) + line('M26 16H12v12', D, 4),
  shotgun: fill('M34 13h74v5H34zM34 20h62v5H34z', S) + fill('M8 18l26-5v13l-10 1L10 36z', W) + fill('M62 20h26v8H62z', W),
  rifle: fill('M34 14h46v11H34z', S) + fill('M80 16h32v4H80z', D) + fill('M8 17l26-2v10L12 30z', D) + fill('M56 25h10l5 15H61zM40 25h8l-3 12h-8z', D) + line('M104 16v-6', D, 3),
  sniper: fill('M36 17h34v8H36z', S) + fill('M70 18h46v4H70z', D) + fill('M4 21l32-4v8L10 33z', W) + fill('M42 8h28v6H42z', D) + line('M48 14v3M64 14v3', D, 3) + line('M90 22l-6 16M92 22l8 16', D, 3),
  armor: fill('M42 6l10-3q8 8 16 0l10 3 4 10-6 4v22q-16 6-32 0V20l-6-4z', S) + line('M60 14v28M46 28h28', D, 3),
  frag: spot(60, 28, 14, '#6f8a5a') + line('M50 22h20M48 30h24M55 15v26M65 15v26', '#4c6340', 2) + fill('M54 6h12v9H54z', S) + line('M66 8q12 2 12 14', S, 3.5),
  smoke: fill('M50 14h20v28H50z', D) + fill('M50 20h20v5H50z', S) + fill('M54 7h12v7H54z', S) + spot(80, 14, 7, '#e8edf0', 'opacity=".7"') + spot(90, 10, 9, '#e8edf0', 'opacity=".45"') + spot(102, 14, 7, '#e8edf0', 'opacity=".25"'),
  flash: fill('M52 16h16v26H52z', D) + fill('M55 8h10v8H55z', S) + line('M78 14l10-5M80 24h12M78 34l10 5M42 14l-10-5M40 24H28M42 34l-10 5', LAMP, 3.5),
};
export const ware = (id) => svg(`ware/${id}`, '0 0 120 46', 'silhouette', () => GOODS[id]);

const disc = (x, y, r) => spot(x, y, r + 2.5, '#ddb765') + spot(x, y, r, '#f6f8f7'), field = (color) => `<rect width="96" height="54" fill="${color}"/>`;
export const RINGS = {
  disc: field('#23896a') + disc(48, 27, 20),
  ring: field('#d9786c') + disc(48, 27, 20) + spot(48, 27, 8, '#ddb765') + spot(48, 27, 5.5, '#d9786c'),
  twin: `${field('#237da0')}<rect x="34" y="21" width="28" height="12" fill="#ddb765"/>${disc(28, 27, 14)}${disc(68, 27, 14)}<rect x="34" y="23" width="28" height="8" fill="#f6f8f7"/>`,
  spin: field('#5b38a3') + disc(48, 27, 20) + line('M38 20A12 12 0 0 1 59 22', '#8f7fd0', 3) + head(60, 25, 70, '#8f7fd0', 5) + line('M58 34A12 12 0 0 1 37 32', '#8f7fd0', 3) + head(36, 29, 250, '#8f7fd0', 5),
};
export const ring = (shape) => svg(`ring/${shape}`, '0 0 96 54', 'chart', () => RINGS[shape]);
export const moon = () => svg('moon', '0 0 44 44', 'moon', () => fill('M27 5a17 17 0 1 0 11 26A14 14 0 0 1 27 5z', SUN, `stroke="${INK}" stroke-width="2.4" stroke-linejoin="round"`) + star(35, 13, 5, SUN, `stroke="${INK}" stroke-width="1.6"`));
export const realmPic = (kind) => svg(`masa/${kind}`, '0 0 96 54', 'chart', () => table(kind)); // Divan'ın haritaları
// Harita seçilmemiş: zar
export const dice = () => svg('dice', '0 0 96 54', 'chart', () => `<rect width="96" height="54" fill="#0a0e14"/><rect x="30" y="10" width="34" height="34" rx="6" fill="#e8edf0" transform="rotate(-10 47 27)"/>${[[38, 21], [47, 27], [56, 33], [39, 34], [55, 20]].map(([x, y]) => spot(x, y, 3.2, INK)).join('')}`);

// Hâkim kürsüde: cübbesi üstünde, çayı önünde, dosyalar yanında. Duvar saati hep yanlış. Karar çıkınca damga iner
export const bench = () => svg('bench', '0 0 420 130', 'bench', () => {
  const ink = (w = 2) => `stroke="${INK}" stroke-width="${w}" stroke-linejoin="round"`, skin = '#e2b48e';
  const file = (i) => `<g transform="translate(${146 + [0, 5, -3, 4, 9, 3, 12][i]} ${72 - i * 9.5}) rotate(${[0, -2, 1.5, -1, 3, -3, 5][i]})"><rect x="-27" y="-4" width="56" height="7" fill="#f6f0df" ${ink(1.4)}/><rect x="-29" y="-5" width="54" height="9" rx="1.5" fill="${['#c9473c', '#2f6fb0', '#d9a441', '#3f8a5a', '#c9473c', '#8a6bb0', '#d9a441'][i]}" ${ink(1.6)}/><path d="M-8 -5v9" stroke="#f6f0df" stroke-width="2.4"/></g>`;
  return `<g transform="translate(356 42)">${spot(0, 0, 24, '#f6f0df', ink(3))}${[0, 1, 2, 3].map((i) => `<path d="M0 -20v4" ${ink(2)} transform="rotate(${i * 90})"/>`).join('')}${line('M0 0L-9 8', INK, 3)}${line('M0 0L4 -14', INK, 2.4)}</g>`
    + fill('M58 20h46v58h-46z', '#f6f0df', ink(2)) + fill('M58 20h46v13h-46z', '#c3212f', ink(2)) + `<text x="81" y="64" text-anchor="middle" font-size="27" font-weight="800" fill="${INK}">31</text>`
    + fill('M158 92q2-32 52-32t52 32z', '#1d2026', ink(2)) + fill('M186 62q24 30 48 0l7 5q-31 42-62 0z', '#c3212f', ink(2))
    + `<g class="m-nod">${spot(210, 44, 27, skin, ink(2))}${eyes(210, 43, 27, 0, 0.5)}${fill('M192 57q9-8 18-1q9-7 18 1q-3 8-18 4q-15 4-18-4z', '#6b6257', ink(1.6))}${fill('M183 40q-3-10 3-17q-1 9 1 13zM237 40q3-10-3-17q1 9-1 13z', '#8d857a', ink(1.4))}</g>`
    + [0, 1, 2, 3, 4, 5, 6].map(file).join('')
    + fill('M120 130V88h180v42z', '#7a4a26', ink(2)) + fill('M108 78h204v14H108z', '#a5683a', ink(2)) + star(210, 110, 11, '#e6b53a')
    + `<ellipse cx="252" cy="78" rx="13" ry="3.4" fill="#f6f0df" ${ink(1.4)}/>` + fill('M245 58h14q-3 8-1 12q1 5-2 7h-8q-3-2-2-7q2-4-1-12z', '#b8431f', ink(1.6)) + line('M249 52q3-4 0-8M256 52q3-4 0-8', '#c9d2d6', 2)
    + g('gavel', `<g transform="translate(286 62)"><rect x="-13" y="6" width="26" height="10" rx="2" fill="#5b3a1c" ${ink(1.8)}/><path d="M-5 6q2-7-1-13a6 6 0 1 1 12 0q-3 6-1 13z" fill="#a5683a" ${ink(1.8)}/></g>`);
});
