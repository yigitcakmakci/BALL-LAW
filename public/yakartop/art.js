// YAKARTOP'un kart resimleri ve afişi
import { BLUE, GREEN, INK, ORANGE, PINK, PURPLE, RED, ball, burst, clock, dizzy, g, ghost, head, line, rush, spot, star } from '../art/parts.js';
import { common } from '../art/parti.js';

const E = `stroke="${INK}" stroke-width="2" stroke-linejoin="round"`, A = '#ff9d2e', B = '#19b5a5';
const chalk = (d, w = 3) => line(d, 'rgba(255,255,255,.8)', w), BG = `<rect width="160" height="96" fill="#5b6470"/>${chalk('M8 8H152V88H8z')}`, HALF = BG + chalk('M80 8V88', 4);
const top = (x, y, r = 10) => spot(x, y, r, '#e23b4e', E) + line(`M${x - r * 0.45} ${y - r * 0.8}q${r * 0.7} ${r * 0.8} 0 ${r * 1.6}M${x + r * 0.45} ${y - r * 0.8}q-${r * 0.7} ${r * 0.8} 0 ${r * 1.6}`, '#fff', 2);
const cap = (x, y, r, c) => `<path d="M${x - r * 0.8} ${y - r * 0.5}a${r * 0.8} ${r * 0.75} 0 0 1 ${r * 1.6} 0z" fill="${c}" ${E}/><rect x="${x}" y="${y - r * 0.66}" width="${r * 1.2}" height="${r * 0.26}" rx="2" fill="${c}" ${E}/>`;
const base = common(BG, '#fff');

export const SCENES = {
  hizli: base.hizli, yavas: base.yavas, don: base.don, ters: base.ters, kay: base.kay, dev: base.dev, cuce: base.cuce, puan: base.puan, duran: base.duran,
  atan: HALF + ball(40, 54, 20, RED) + cap(40, 54, 20, A) + g('m-dash', top(108, 42, 12)) + rush(72, 42, '#fff'),
  vuran: HALF + ball(34, 54, 19, RED) + cap(34, 54, 19, A) + chalk('M56 48H92', 3) + g('m-pop', burst(108, 40, 13)) + g('m-shake', dizzy(126, 56, 18, BLUE)),
  vurulan: BG + g('m-shake', dizzy(88, 56, 23, BLUE)) + burst(60, 44, 14) + top(46, 38, 10) + g('m-toss', cap(114, 30, 18, B)),
  tutan: BG + ball(96, 52, 23, GREEN, -1, 0) + cap(96, 52, 23, B) + spot(66, 42, 7, GREEN, E) + spot(66, 62, 7, GREEN, E) + g('m-pop', top(56, 52, 12)) + rush(16, 52, '#fff'),
  siyiran: BG + g('m-shake', ball(80, 60, 20, PINK, 0, -1)) + g('m-dash', top(104, 24, 10)) + chalk('M20 24H88', 3),
  bekleten: BG + ball(54, 56, 20, ORANGE) + top(80, 58, 11) + g('m-tick', clock(120, 44, 20, '#fff')),
  cizgide: HALF + line('M80 8V88', '#ffe066', 6) + g('m-bob', ball(80, 48, 20, PURPLE, 0, 1)) + cap(80, 48, 20, A),
  donen: BG + chalk('M112 8V88', 4) + ghost(134, 50, 15, '#fff') + g('m-left', ball(62, 50, 20, GREEN, -1, 0)) + line('M118 26Q96 14 80 26', '#ffe066', 4) + head(78, 28, 150, '#ffe066', 8),
  sonkalan: HALF + ball(40, 50, 20, RED) + cap(40, 50, 20, A) + [28, 50, 72].map((y, i) => ball(112 + (i % 2) * 16, y, 10, [BLUE, GREEN, PURPLE][i], -1, 0)).join(''),
  toplayan: BG + ball(66, 48, 21, BLUE, 1, 1) + g('m-bob', top(102, 72, 12)) + line('M84 58l8 7', INK, 6) + line('M84 58l8 7', BLUE, 3),
  kenarda: BG + chalk('M54 8V88', 5) + ball(30, 52, 17, ORANGE, 1, 0) + `<text x="104" y="60" text-anchor="middle" font-family="Barlow Condensed, sans-serif" font-weight="800" font-size="30" fill="rgba(255,255,255,.8)">KENAR</text>`,
  birak: BG + g('m-shake', ball(52, 48, 21, PINK, 1, 0.6)) + g('m-drop2', top(98, 66, 12)) + chalk('M78 46q12 2 16 10', 3),
  mermi: BG + ball(34, 52, 19, RED) + g('m-dash', top(116, 50, 13) + `<path d="M98 38l-34 4 20 8-30 2 32 6-20 8 32-4z" fill="#ffb03c" ${E}/>`),
  kavis: BG + ball(30, 62, 17, PURPLE) + chalk('M50 58Q96 0 128 56', 4) + g('m-spin', top(128, 60, 12)),
  topver: BG + ball(80, 62, 20, GREEN, 0, -1) + g('m-drop2', top(80, 26, 13)) + star(34, 34, 8) + star(126, 34, 8),
};
export const POSTER = `<rect width="320" height="120" fill="#5b6470"/><rect width="320" height="20" fill="#b9b2a3" ${E}/>${chalk('M14 34H306V112H14z')}${chalk('M160 34V112', 5)}<rect x="16" y="36" width="142" height="74" fill="${A}" opacity=".22"/><rect x="162" y="36" width="142" height="74" fill="${B}" opacity=".22"/>`
  + ball(58, 72, 19, RED) + cap(58, 72, 19, A) + ball(112, 92, 14, PINK, 1, -0.4) + cap(112, 92, 14, A) + chalk('M84 64H196', 3) + g('m-dash', top(208, 60, 12)) + ball(256, 62, 18, BLUE, -1, 0) + cap(256, 62, 18, B) + spot(234, 54, 5, BLUE, E) + spot(234, 70, 5, BLUE, E) + g('m-shake', dizzy(214, 96, 13, GREEN));
