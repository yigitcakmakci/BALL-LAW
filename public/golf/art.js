// MİNYATÜR GOLF'ün kart resimleri ve afişi
import { BLUE, GREEN, INK, ORANGE, PINK, PURPLE, RED, ball, burst, coin, dizzy, g, ghost, head, line, oval, puff, spot, star, swirl } from '../art/parts.js';

const E = `stroke="${INK}" stroke-width="2" stroke-linejoin="round"`, W = '#fff';
const BG = `<rect width="160" height="96" fill="#5fc06a"/><path d="M0 0h32v96H0zM64 0h32v96H64zM128 0h32v96h-32z" fill="#6acb75"/>`, wall = (x, y, w, h) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="2" fill="#b8763f" ${E}/>`;
const cup = (x, y, r = 15) => oval(x, y, r, r * 0.62, '#16221a', `stroke="#eef6ee" stroke-width="2.5"`), flag = (x, y, h = 40) => line(`M${x} ${y}V${y - h}`, INK, 4) + line(`M${x} ${y}V${y - h}`, W, 2) + `<path d="M${x} ${y - h}l22 7-22 8z" fill="#e23b4e" ${E}/>`, path = (d, c = W) => line(d, c, 3, 'stroke-dasharray="4 6"');

export const SCENES = {
  carpan: BG + g('m-dash', ball(52, 52, 18, RED)) + burst(76, 46, 11) + g('m-right', ball(104, 50, 18, BLUE, -1, 0)),
  carpilan: BG + path('M10 30L52 46') + burst(62, 48, 12) + g('m-shake', dizzy(90, 54, 21, BLUE)),
  itilen: BG + ghost(44, 58, 17, W) + path('M64 54H96') + g('m-right', ball(118, 50, 19, PINK, -1, 0)) + head(98, 53, 0, W, 8),
  giren: BG + cup(96, 66, 22) + flag(96, 64, 50) + g('m-drop2', ball(66, 36, 16, GREEN, 1, 1)) + path('M20 24Q50 16 60 30'),
  dudak: BG + cup(80, 56, 20) + path('M20 78Q56 56 66 40Q84 22 104 40T136 74') + g('m-bob', ball(134, 70, 14, ORANGE, -1, -0.6)),
  suya: BG + `<path d="M50 40q30-16 62 0t26 34q-20 18-54 14T40 72t10-32z" fill="#3f9fd6" stroke="#8a9aa3" stroke-width="5"/>` + g('m-bob', ball(86, 56, 16, RED, 0, -1)) + line('M62 70q12 7 24 0t24 0', W, 3) + line('M66 34l-6-12M104 34l6-12', '#d4f1ff', 4),
  kumda: BG + `<path d="M24 60q10-26 54-24t58 26q-6 24-56 24T24 60z" fill="#e8cf94" ${E}/>` + ball(80, 54, 18, BLUE, 0, 1) + puff(80, 74, 7, '#d8bb7c') + [40, 56, 112, 122].map((x, i) => spot(x, 60 + (i % 2) * 10, 2, '#b99a5c')).join(''),
  seken: BG + wall(0, 0, 160, 10) + wall(0, 86, 160, 10) + path('M12 74L46 14L82 82L116 14L134 46') + g('m-bob', ball(136, 50, 15, PURPLE, 1, 1)),
  sert: BG + ball(34, 54, 18, RED) + `<path d="M58 46h50v-14l36 22-36 22V62H58z" fill="#ff5a3c" ${E}/>`,
  hafif: BG + ball(48, 54, 20, GREEN) + g('m-bob', `<path d="M76 48h12v-7l16 13-16 13v-7H76z" fill="#ffe066" ${E}/>`),
  yakin: BG + cup(98, 62, 21) + g('m-shake', ball(60, 56, 17, ORANGE, 1, 0.3)) + line('M66 30h24M66 25v10M90 25v10', W, 3),
  uzak: BG + cup(138, 34, 13) + flag(138, 32, 24) + ball(28, 66, 17, BLUE, 1, -0.4) + path('M50 60L118 38'),
  gulle: BG + g('m-shake', spot(80, 54, 24, '#3b4450', E) + spot(71, 44, 5, '#6b7683')) + line('M62 80h36', '#3f8f49', 5),
  roket: BG + `<path d="M12 40l44 4-20 8 22 4-34 12 44-4v-28z" fill="#ff8f3c" ${E}/>` + g('m-dash', ball(92, 52, 21, RED)),
  falso: BG + path('M34 78Q60 4 130 44') + head(134, 48, 40, W, 9) + g('m-spin', ball(34, 70, 16, PURPLE, 1, -1)),
  buyuk: BG + g('m-grow', ball(80, 50, 34, ORANGE, 0, 1)) + ghost(80, 50, 15, W),
  kucuk: BG + ghost(80, 50, 30, W) + g('m-bob', ball(80, 52, 10, BLUE)),
  buz: BG + oval(80, 62, 66, 24, '#d8f3ff', 'stroke="#8fd0ee" stroke-width="3"') + g('m-slide', ball(92, 50, 18, PINK)) + line('M28 62h34M36 70h22', '#8fd0ee', 3),
  takas: BG + swirl(80, 48, 52, W, 0.6) + g('m-bob', ball(54, 48, 17, RED, 1, 0)) + g('m-bob', ball(106, 48, 17, BLUE, -1, 0)),
  geri: BG + ghost(34, 58, 16, W) + g('m-left', ball(112, 54, 18, GREEN, -1, 0)) + line('M92 30Q66 14 44 34', W, 4) + head(42, 37, 130, W, 9),
  ceza: BG + ball(54, 54, 20, RED, 1, 0.5) + g('m-pop', `<rect x="86" y="28" width="52" height="40" rx="5" fill="#fff" ${E}/><text x="112" y="59" text-anchor="middle" font-family="Barlow Condensed, sans-serif" font-weight="800" font-size="32" fill="#e23b4e">+1</text>`),
  sans: BG + g('m-grow', cup(88, 58, 38)) + flag(88, 56, 46) + ball(30, 66, 14, BLUE) + star(134, 26, 8),
  kor: BG + ball(54, 54, 22, ORANGE) + `<rect x="30" y="42" width="48" height="13" rx="4" fill="#26304a"/>` + g('m-shake', `<text x="114" y="68" text-anchor="middle" font-family="Barlow Condensed, sans-serif" font-weight="800" font-size="50" fill="#fff" stroke="${INK}" stroke-width="3" paint-order="stroke">?</text>`),
  puan: BG + g('m-bob', ball(58, 54, 21, PURPLE, 1, -0.6)) + g('m-toss', coin(108, 38, 17)) + line('M108 66v18M99 75h18', W, 5),
};
export const POSTER = `<rect width="320" height="120" fill="#4d8f4a"/><rect x="12" y="12" width="296" height="98" rx="8" fill="#b8763f" ${E}/><rect x="22" y="22" width="276" height="78" fill="#5fc06a" ${E}/><path d="M70 23h46v76H70zM162 23h46v76h-46zM254 23h43v76h-43z" fill="#6acb75"/>${wall(140, 22, 12, 40)}`
  + cup(262, 74, 17) + flag(262, 73, 56) + g('m-spin', `<g transform="translate(200 48) rotate(24)"><rect x="0" y="-4" width="30" height="8" rx="3" fill="#e23b4e" ${E}/><rect x="-30" y="-4" width="30" height="8" rx="3" fill="#fff" ${E}/><circle r="6" fill="#ffd23f" ${E}/></g>`) + path('M66 72L128 84L206 78')
  + ball(52, 68, 16, RED) + g('m-dash', ball(118, 82, 13, BLUE)) + burst(140, 80, 8) + ball(162, 80, 13, ORANGE, -1, 0);
