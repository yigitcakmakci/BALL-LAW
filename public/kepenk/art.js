// TEK KEPENK'in kart resimleri ve afişi
import { BLUE, GREEN, INK, ORANGE, PINK, PURPLE, RED, ball, burst, dizzy, eyes, fill, g, line, oval, puff, spot } from '../art/parts.js';
import { common } from '../art/parti.js';

const E = `stroke="${INK}" stroke-width="2" stroke-linejoin="round"`;
const BG = `<rect width="160" height="96" fill="#e9e2d0"/>${[0, 1, 2, 3].flatMap((r) => [0, 1, 2, 3, 4, 5].map((c) => ((r + c) % 2 ? '' : `<rect x="${c * 28}" y="${r * 28}" width="28" height="28" fill="#cfc6b1"/>`))).join('')}`;
const hat = (x, y, r, color = RED) => fill(`M${x - r * 0.74} ${y - r * 0.7}L${x - r * 0.6} ${y - r * 1.5}H${x + r * 0.6}L${x + r * 0.74} ${y - r * 0.7}Q${x} ${y - r} ${x - r * 0.74} ${y - r * 0.7}z`, '#fff', E) + `<rect x="${x - r * 0.62}" y="${y - r * 1.18}" width="${r * 1.24}" height="${r * 0.2}" fill="${color}"/>`;
export const cook = (x, y, r, color, dx = 1, dy = 0) => ball(x, y, r, color, dx, dy, `stroke="${INK}" stroke-width="1.6"`) + hat(x, y, r, color);
const at = (x, y, k, body) => `<g transform="translate(${x} ${y}) scale(${k})">${body}</g>`;
const toast = (x, y, k = 1, burnt = false) => at(x, y, k, fill('M-16 10V-2Q-18-12-6-11H6Q18-12 16-2V10z', burnt ? '#2b2422' : '#c98a3c', E) + (burnt ? '' : fill('M-17 2H17L15 9 8 5 2 11-5 5-12 10z', '#ffd23f', E)) + fill('M-15 3V-8Q-17-18-6-17H6Q17-18 15-8V3z', burnt ? '#3a302c' : '#e3a552', E) + line('M-9-13l5 12M-1-13l5 12M7-13l4 10', burnt ? '#15110f' : '#a8692a', 2));
const tea = (x, y, k = 1) => at(x, y, k, oval(0, 12, 15, 5, '#fff', E) + fill('M-9-13Q-3-1-7 10H7Q3-1 9-13z', '#b8401c', E));
const tube = (x, y, k = 1) => at(x, y, k, `<rect x="-13" y="-9" width="26" height="30" rx="9" fill="#2f86c9" ${E}/><rect x="-6" y="-18" width="12" height="10" rx="2" fill="#d5dde4" ${E}/>`);
const press = (x, y, color = '#c7353a', lift = 0) => `<rect x="${x - 36}" y="${y - 8}" width="72" height="34" rx="5" fill="#7a4d2a" ${E}/><rect x="${x - 28}" y="${y - 6}" width="56" height="22" rx="5" fill="#5a636e" ${E}/><g transform="rotate(${-lift} ${x - 28} ${y})"><rect x="${x - 29}" y="${y - 22}" width="58" height="18" rx="6" fill="${color}" ${E}/><rect x="${x + 27}" y="${y - 17}" width="14" height="8" rx="3" fill="${INK}"/></g>`;
const smoke = (x, y) => g('m-bob', puff(x, y, 9) + puff(x + 14, y - 12, 7) + puff(x - 8, y - 18, 6));
const COUNTER = `<rect y="66" width="160" height="30" fill="#9b5b2c" ${E}/><rect y="66" width="160" height="10" fill="#c47a3e"/>`;

const base = common(BG);
export const SCENES = {
  hizli: base.hizli, yavas: base.yavas, don: base.don, ters: base.ters, takas: base.takas, puan: base.puan, ver: base.ver, duran: base.duran, onde: base.onde,
  servis: BG + g('m-bob', cook(50, 40, 19, RED, 1, 0.4)) + COUNTER + oval(108, 68, 24, 7, '#fff', E) + g('m-drop', toast(108, 58, 1.1)),
  yakan: BG + press(98, 60, '#3a3230', 26) + toast(98, 58, 0.9, true) + smoke(104, 30) + cook(34, 58, 18, BLUE, 1, 0),
  kapatan: BG + press(100, 62, '#c7353a', 0) + g('m-drop', line('M100 14v16', INK, 5) + fill('M90 28h20l-10 11z', INK)) + cook(34, 58, 18, GREEN, 1, 0),
  omuz: BG + g('m-dash', cook(58, 54, 20, RED, 1, 0)) + g('m-pop', burst(88, 50, 16)) + `<g transform="rotate(20 120 52)">${dizzy(120, 52, 18, BLUE)}</g>`,
  yiyen: BG + cook(24, 56, 15, ORANGE, 1, 0) + g('m-pop', burst(46, 50, 14)) + g('m-shake', dizzy(82, 56, 21, PINK)) + g('m-toss', toast(126, 34, 0.9)),
  kapan: BG + oval(100, 78, 26, 6, 'rgba(28,36,48,.2)') + g('m-bob', cook(56, 46, 20, PURPLE, 1, 0.8)) + toast(102, 68, 1),
  tupcu: BG + `<rect x="104" y="20" width="44" height="66" rx="5" fill="#59636f" ${E}/>` + g('m-right', tube(96, 54, 1.4)) + cook(46, 54, 20, BLUE, 1, 0),
  cayci: BG + g('m-bob', oval(56, 38, 26, 19, '#c9d2da', E) + fill('M78 34l20-10 2 8-20 14z', '#c9d2da', E) + oval(56, 16, 15, 10, '#e8eef3', E)) + line('M100 34v22', '#b8401c', 4) + tea(102, 70, 1.2),
  bos: BG + cook(80, 46, 21, GREEN, 0, 1) + spot(52, 70, 7, GREEN, E) + spot(108, 70, 7, GREEN, E) + line('M44 58l-8-6M116 58l8-6M40 72h-9M120 72h9', INK, 3),
  geride: BG + `<rect x="92" y="50" width="42" height="32" rx="4" fill="#ffe9b0" ${E}/>` + line('M104 50h18', INK, 5) + g('m-shake', cook(48, 56, 20, BLUE, 1, 0.8)) + line('M105 70h16', '#b3262c', 4),
  kay: BG + oval(84, 76, 60, 13, '#e6b93c', E) + oval(66, 73, 14, 4, '#fff2b8') + g('m-slide', `<g transform="rotate(24 86 46)">${cook(86, 46, 20, PINK, 1, -0.4)}</g>`),
  firlat: BG + g('m-shake', cook(44, 62, 20, RED, 1, -0.6)) + line('M66 48Q86 16 114 24', INK, 2.6, 'stroke-dasharray="4 7"') + g('m-toss', `<g transform="rotate(28 126 32)">${toast(126, 32, 1)}</g>`),
  cay: BG + cook(52, 54, 21, ORANGE, 1, 0.3) + g('m-pop', burst(112, 50, 30)) + tea(112, 50, 1.4),
  savrul: BG + line('M150 34h-34M150 52h-26M150 70h-34', INK, 3.4) + g('m-left', `<g transform="rotate(-24 74 50)">${dizzy(74, 50, 22, PURPLE)}</g>`) + puff(110, 82, 7),
  acele: BG + COUNTER + [28, 80, 132].map((x, i) => g('m-shake', spot(x, 58, 17, ['#e8b98a', '#c98d5c', '#f0cda6'][i], E) + eyes(x, 58, 17, 0, -1)) + line(`M${x - 5} 26v10M${x + 5} 22v14`, '#d8302a', 4)).join(''),
};
export const POSTER = `<rect width="320" height="120" fill="#1d2540"/><rect y="0" width="320" height="26" fill="#c7353a"/>${[0, 1, 2, 3, 4, 5, 6, 7].map((i) => `<rect x="${i * 40}" y="0" width="20" height="26" fill="#d8434a"/>`).join('')}<rect x="18" y="26" width="284" height="66" fill="#ffdf9a"/><rect x="18" y="26" width="284" height="8" fill="rgba(28,36,48,.3)"/>`
  + press(74, 72, '#c7353a', 18) + smoke(150, 58) + cook(136, 66, 19, RED, 1, 0) + cook(190, 66, 19, BLUE, -1, 0) + burst(163, 60, 11) + toast(163, 40, 0.8) + tube(262, 72, 1.1) + cook(232, 68, 17, GREEN, 1, 0)
  + `<rect y="90" width="320" height="30" fill="#9b5b2c" ${E}/><rect y="90" width="320" height="9" fill="#c47a3e"/>` + tea(40, 88, 0.9) + tea(292, 88, 0.9);
