// KALABALIK'ın kart resimleri ve afişi
import { BLUE, GREEN, INK, ORANGE, PINK, PURPLE, RED, SUN, ball, burst, eyes, fill, g, ghost, head, line, oval, rush, spot } from '../art/parts.js';
import { common } from '../art/parti.js';

const SKIN = '#d9b48a', EDGE = `stroke="${INK}" stroke-width="1.6"`;
const cap = (x, y, r, dx = 1) => fill(`M${x - r * 0.88} ${y - r * 0.55}a${r * 0.88} ${r * 0.6} 0 0 1 ${r * 1.76} 0z`, '#5a6b7c', EDGE) + oval(x + dx * r * 0.7, y - r * 0.52, r * 0.5, r * 0.16, '#5a6b7c', EDGE);
export const folk = (x, y, r = 15, dx = 1, color = SKIN) => ball(x, y, r, color, dx, 0, EDGE) + cap(x, y, r, dx);
const awning = (x, y, w, color, n = 6) => { let d = ''; const q = w / n; for (let i = 0; i < n; i++) d += fill(`M${x + i * q} ${y}h${q}v12a${q / 2} ${q / 2} 0 0 1 ${-q} 0z`, i % 2 ? '#fff6e6' : color, EDGE); return d; };
const BG = `<rect width="160" height="96" fill="#d8c199"/>${[0, 1, 2, 3].map((r) => line(`M0 ${20 + r * 24}H160M${20 + (r % 2) * 24} ${20 + r * 24}v24M${84 + (r % 2) * 24} ${20 + r * 24}v24M${140 - (r % 2) * 10} ${20 + r * 24}v24`, '#c2a87c', 2)).join('')}`;
const STALL = `${BG}<rect x="24" y="30" width="112" height="22" fill="#9a6a3f" ${EDGE}/>${[36, 50, 64, 78, 92, 106, 120].map((x) => spot(x, 34, 6.5, '#e23b2e', EDGE)).join('')}${awning(18, 4, 124, '#d8433a', 8)}`;
const say = (x, y, text, w = 46) => `<rect x="${x - w / 2}" y="${y - 13}" width="${w}" height="24" rx="6" fill="#fff" ${EDGE}/>${fill(`M${x - 6} ${y + 10}l5 9 6-9z`, '#fff')}<text x="${x}" y="${y + 6}" text-anchor="middle" font-family="Barlow Condensed, sans-serif" font-weight="800" font-size="17" fill="${INK}">${text}</text>`;

export const SCENES = {
  ...common(BG, '#4a3a26'),
  kosan: BG + folk(28, 32, 13) + folk(132, 66, 13, -1) + rush(20, 58, '#4a3a26') + g('m-dash', folk(86, 56, 18)),
  bitiren: STALL + g('m-bob', folk(70, 72, 17)) + `<rect x="106" y="58" width="26" height="30" fill="#fff" ${EDGE}/>${line('M112 72l5 6 9-12', '#1f9640', 4)}`,
  baslayan: STALL + g('m-shake', folk(80, 70, 18, 0.01)) + line('M58 46l-6-6M102 46l6-6M80 44v-6', '#4a3a26', 3),
  yanlis: BG + ball(30, 58, 17, RED, 1, 0, EDGE) + line('M50 52h34', RED, 5) + head(90, 52, 0, RED, 9) + folk(124, 58, 17, -1) + g('m-pop', say(118, 18, 'BEN Mİ?', 58)),
  carpan: BG + folk(64, 52, 18) + `<g opacity=".72">${g('m-left', ball(84, 52, 18, BLUE, 1, 0, EDGE))}</g>` + line('M118 34l8-6M120 52h10M118 70l8 6', '#4a3a26', 3),
  orta: BG + oval(80, 52, 56, 34, 'none', 'stroke="#a5895f" stroke-width="6"') + `<rect x="62" y="38" width="36" height="28" rx="6" fill="#8f9aa6" ${EDGE}/><rect x="67" y="43" width="26" height="18" rx="4" fill="#4fa9d6"/>` + g('m-enter', ball(34, 62, 15, ORANGE, 1, 0, EDGE)),
  yakin: BG + folk(26, 26, 11) + folk(138, 78, 11, -1) + g('m-left', ball(62, 52, 18, PURPLE, 1, 0, EDGE)) + g('m-right', ball(100, 52, 18, GREEN, -1, 0, EDGE)) + line('M81 20v10M72 24l4 8M90 24l-4 8', '#4a3a26', 3),
  kalaba: BG + [[34, 28], [80, 22], [126, 30], [30, 70], [130, 70], [80, 82]].map(([x, y], i) => folk(x, y, 14, i % 2 ? 1 : -1)).join('') + g('m-bob', ball(80, 52, 15, RED, 0, 1, EDGE)),
  yalniz: BG + folk(18, 18, 9, -1) + folk(144, 20, 9) + folk(16, 82, 9, -1) + folk(146, 80, 9) + ghost(80, 50, 38, '#4a3a26') + ball(80, 50, 17, BLUE, 0, 1, EDGE),
  belli: BG + folk(34, 52, 15) + folk(126, 52, 15, -1) + g('m-tick', burst(80, 50, 38, SUN)) + ball(80, 50, 19, PINK, 0, 0.4, EDGE),
  bagir: BG + g('m-shake', ball(58, 58, 20, ORANGE, 1, -0.3, EDGE) + oval(66, 68, 6, 7, INK)) + g('m-pop', say(112, 28, 'BENİM!', 60)),
  sapka: BG + folk(24, 66, 13) + folk(138, 66, 13, -1) + ball(78, 62, 18, SKIN, 0, -1, EDGE) + g('m-toss', `<g transform="rotate(24 98 22)">${cap(98, 30, 18)}</g>`) + line('M78 34v-8M66 36l-4-7', '#4a3a26', 3),
  renk: BG + folk(30, 50, 16) + folk(130, 50, 16, -1) + g('m-grow', spot(80, 50, 27, RED, 'opacity=".25"')) + ball(80, 50, 20, RED, 0, 0, EDGE) + cap(80, 50, 20),
  kuyruk: BG + g('m-dash', ball(122, 50, 17, RED, 1, 0, EDGE)) + folk(84, 46, 14) + folk(54, 56, 14) + folk(24, 46, 14),
  unut: BG + ball(54, 58, 20, GREEN, 0, -1, EDGE) + g('m-bob', `<text x="100" y="70" font-family="Barlow Condensed, sans-serif" font-weight="800" font-size="64" fill="#4b2ba0" stroke="#fff" stroke-width="3" paint-order="stroke">?</text>`),
};
export const POSTER = `<rect width="320" height="120" fill="#d8c199"/>${[30, 60, 90].map((y, i) => line(`M0 ${y}H320M${30 + i * 20} ${y}v30M${130 + i * 24} ${y}v30M${240 - i * 14} ${y}v30`, '#c2a87c', 2)).join('')}<rect y="0" width="320" height="26" fill="#9a6a3f"/>${awning(-6, 0, 170, '#d8433a', 8)}${awning(164, 0, 170, '#2f7fc4', 8)}`
  + [[22, 58], [64, 46], [104, 62], [214, 50], [256, 62], [298, 48], [40, 96], [86, 104], [128, 92], [200, 98], [246, 104], [290, 94]].map(([x, y], i) => folk(x, y, 16, i % 2 ? 1 : -1)).join('')
  + ball(162, 66, 24, RED, 1, 0, EDGE) + `<g transform="translate(162 66)">${cap(0, 0, 24)}</g>` + eyes(162, 66, 24, 1, 0);
