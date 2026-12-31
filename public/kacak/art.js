// KAÇAK KAT'ın kart resimleri ve afişi
import { BLUE, GREEN, INK, ORANGE, PINK, PURPLE, RED, ball, burst, coin, dizzy, g, head, line, oval, puff, spot, star } from '../art/parts.js';

const E = `stroke="${INK}" stroke-width="2" stroke-linejoin="round"`, W = '#fff';
const BG = '<rect width="160" height="96" fill="#f08a5d"/><path d="M0 0h160v34H0z" fill="#d9718a"/><circle cx="132" cy="30" r="13" fill="#ffe6a3"/><path d="M0 60h18V42h20v30h14V52h12v44H0zM108 96V56h16V46h18v18h18v32z" fill="#7a4468"/><rect y="86" width="160" height="10" fill="#7a4e38"/>';
const flat = (x, y, w = 66, c = '#d9d2c4', h = 22) => `<rect x="${x - w / 2}" y="${y}" width="${w}" height="${h}" fill="${c}" ${E}/><rect x="${x - w / 2 - 3}" y="${y}" width="${w + 6}" height="4" fill="#b9b2a6" ${E}/>` + Array.from({ length: Math.max(1, Math.floor((w - 8) / 20)) }, (_, i, n = Math.max(1, Math.floor((w - 8) / 20))) => `<rect x="${x - w / 2 + (w / n) * (i + 0.5) - 5}" y="${y + 8}" width="10" height="9" fill="${i % 2 ? '#4a6272' : '#ffd97a'}" ${E}/>`).join('');
const rope = (x, y) => line(`M${x} 0V${y - 12}M${x} ${y - 12}L${x - 20} ${y}M${x} ${y - 12}L${x + 20} ${y}`, INK, 2.5), low = flat(80, 64) , sack = (x, y, c, t = '') => `<path d="M${x - 15} ${y + 17}q-5-16 3-30h24q8 14 3 30z" fill="${c}" ${E}/><path d="M${x - 9} ${y - 13}l4 5h10l4-5" fill="none" ${E}/>${t}`;
const cop = (x, y) => ball(x, y, 19, BLUE) + `<path d="M${x - 19} ${y - 10}q19-20 38 0l-3 4h-32z" fill="#26304a" ${E}/>` + star(x, y - 14, 4);

export const SCENES = {
  tam: BG + low + g('m-drop2', flat(80, 40, 66, '#9fc7b4')) + line('M42 34v56M118 34v56', W, 2, 'stroke-dasharray="5 5"'),
  yamuk: BG + low + g('m-shake', flat(104, 42, 66, '#e79b7a')) + line('M126 74v10', W, 3),
  dusuren: BG + flat(56, 64) + g('m-drop2', `<g transform="rotate(38 122 50)">${flat(122, 40, 54, '#f0cf8e')}</g>`) + line('M108 12v12M136 8v12', W, 3),
  calan: BG + sack(52, 60, '#ecd08a') + `<path d="M78 82q22-34 46 0z" fill="#ecd08a" ${E}/>` + g('m-bob', `<path d="M112 40l12 26-9 4-12-26z" fill="#8a5227" ${E}/>`) + line('M88 40q8-6 16 0', W, 3),
  durust: BG + sack(54, 58, '#8d98a4') + g('m-bob', ball(106, 56, 20, GREEN, -1, 0)) + oval(106, 30, 14, 5, 'none', 'stroke="#ffe066" stroke-width="3"'),
  cagiran: BG + g('m-shake', ball(46, 56, 20, ORANGE, 1, 0)) + `<path d="M70 48l24-12v32l-24-10z" fill="#fff" ${E}/>` + line('M102 42l10-6M104 52h12M102 62l10 6', W, 4),
  yakalanan: BG + g('m-bob', cop(46, 54)) + g('m-shake', dizzy(108, 58, 19, RED)) + sack(136, 66, '#ecd08a'),
  acele: BG + low + rope(80, 28) + flat(80, 28, 60, '#a9bcd9', 20) + g('m-dash', line('M20 20h26M14 32h32M22 44h22', W, 4)),
  bekleyen: BG + flat(48, 64) + `<circle cx="112" cy="48" r="26" fill="#fff" ${E}/>` + g('m-spin', line('M112 48V30', '#e23b4e', 4)) + line('M112 48l12 6', INK, 4),
  destekci: BG + flat(80, 64) + `<g transform="rotate(-7 80 60)">${flat(84, 40, 60, '#eab0a8')}</g>` + line('M122 88L108 48', INK, 9) + line('M122 88L108 48', '#d8973a', 5) + ball(136, 70, 14, GREEN, -1, -0.4),
  genisci: BG + flat(80, 64, 46) + g('m-drop2', flat(80, 40, 124, '#f0cf8e')) + line('M20 32h120', W, 3) + head(16, 32, 180, W, 8) + head(144, 32, 0, W, 8),
  cesur: BG + g('m-shake', `<g transform="rotate(9 80 88)">${flat(80, 64, 54)}${flat(84, 42, 54, '#9fc7b4')}</g>` + ball(92, 26, 15, RED, 1, -0.5)) + line('M38 50q-8 8 0 16M130 46q8 8 0 16', W, 3),
  vinc: BG + g('m-slide', rope(80, 40) + flat(80, 40, 60, '#e79b7a')) + line('M14 46h22M10 58h24', W, 4) + line('M0 8h160', '#f2b632', 7),
  usta: BG + g('m-bob', ball(70, 58, 23, PURPLE)) + `<path d="M46 44q24-30 48 0z" fill="#ffd23f" ${E}/>` + line('M40 45h60', INK, 4) + line('M116 70V44', '#8a5227', 6) + `<rect x="104" y="34" width="26" height="13" rx="2" fill="#8d98a4" ${E}/>`,
  dar: BG + flat(80, 64, 90) + g('m-drop2', flat(80, 40, 26, '#eab0a8')) + head(56, 50, 0, W, 9) + head(104, 50, 180, W, 9),
  agir: BG + low + g('m-drop2', flat(80, 42, 62, '#8d98a4') + `<path d="M58 40l6-20h32l6 20z" fill="#3b4450" ${E}/><text x="80" y="36" text-anchor="middle" font-family="Barlow Condensed, sans-serif" font-weight="800" font-size="14" fill="#fff">x2</text>`),
  sis: BG + low + flat(80, 42, 62, '#9fc7b4') + g('m-slide', [30, 56, 84, 110, 134].map((x, i) => spot(x, 60 + (i % 2) * 12, 21, '#ece4f0')).join('')),
  ruzgar: BG + `<g transform="rotate(7 80 88)">${flat(80, 64, 54)}${flat(80, 42, 54, '#f0cf8e')}</g>` + g('m-dash', line('M6 30h40q10 0 8-9M4 46h34M8 62h30q10 0 8 9', W, 4)),
  sarsinti: BG + g('m-shake', flat(80, 64) + flat(70, 42, 60, '#e79b7a') + flat(92, 20, 54, '#a9bcd9')) + line('M20 88l8-9 6 9 8-9M118 88l8-9 6 9 8-9', W, 3),
  atla: BG + ball(34, 62, 16, ORANGE) + ball(80, 62, 16, '#9aa4ae') + ball(126, 62, 16, GREEN) + line('M36 38Q80 0 120 36', W, 4) + head(123, 39, 50, W, 9),
  tekrar: BG + low + flat(80, 42, 62, '#9fc7b4') + g('m-drop2', flat(80, 16, 62, '#f0cf8e')) + `<text x="134" y="60" text-anchor="middle" font-family="Barlow Condensed, sans-serif" font-weight="800" font-size="30" fill="#fff" stroke="${INK}" stroke-width="3" paint-order="stroke">+1</text>`,
  saglam: BG + low + flat(80, 42, 62, '#a9bcd9') + g('m-pop', `<path d="M126 22l18 6v16q-2 16-18 22-16-6-18-22V28z" fill="#3fa35c" ${E}/>` + line('M117 44l7 8 12-15', W, 4)),
  puan: BG + g('m-bob', ball(58, 54, 21, PINK, 1, -0.6)) + g('m-toss', coin(108, 38, 17)) + line('M108 66v18M99 75h18', W, 5),
  ver: BG + ball(44, 58, 19, RED, 1, 0) + g('m-right', coin(82, 50, 14)) + ball(122, 60, 16, BLUE, -1, 0) + puff(60, 40, 5, W) + burst(84, 74, 6),
};
export const POSTER = `<rect width="320" height="120" fill="#f08a5d"/><path d="M0 0h320v44H0z" fill="#a0527e"/><circle cx="58" cy="50" r="20" fill="#ffe6a3"/><path d="M0 70h26V50h26v36h20V62h22v58H0zM220 120V66h24V46h26v30h24V58h26v62z" fill="#5f3a64"/><rect y="110" width="320" height="10" fill="#7a4e38"/>`
  + line('M270 120V6', '#f2b632', 10) + line('M96 12h216', '#f2b632', 8) + flat(160, 88, 92) + flat(166, 66, 80, '#e79b7a') + flat(154, 44, 84, '#9fc7b4') + g('m-slide', line('M176 14v6M176 20l-24 0', INK, 2) + flat(178, 18, 66, '#f0cf8e', 19)) + ball(100, 96, 14, RED, 1, -1) + ball(234, 96, 14, BLUE, -1, -1) + sack(60, 98, '#ecd08a');
