// KİRLİ ÇAMAŞIR'ın kart resimleri ve afişi
import { BLUE, GREEN, INK, ORANGE, PINK, PURPLE, RED, ball, burst, dizzy, g, line, oval, spot } from '../art/parts.js';
import { common } from '../art/parti.js';

const E = `stroke="${INK}" stroke-width="2" stroke-linejoin="round"`;
const peg = (x, y = 4, c = '#e0a860') => `<rect x="${x - 4}" y="${y}" width="8" height="18" rx="2.5" fill="${c}" ${E}/><rect x="${x - 5}" y="${y + 7}" width="10" height="3" fill="#8d98a4"/>`;
const BG = `<rect width="160" height="96" fill="#9fd3ea"/>${line('M-4 12Q80 18 164 12', '#f3ead2', 3)}<path d="M8 13H152V88Q134 94 116 88T80 89T44 88T8 88z" fill="#fffdf6" ${E}/>${peg(20)}${peg(80)}${peg(140)}`;
const pencil = (x, y, color, k = 1, r = -40) => `<g transform="translate(${x} ${y}) rotate(${r}) scale(${k})"><path d="M0 0L11-5V5z" fill="#f3d3a0" ${E}/><rect x="11" y="-5" width="34" height="10" fill="${color}" ${E}/><rect x="45" y="-5" width="6" height="10" fill="#ff9ec0" ${E}/></g>`;
const scrawl = (d, c, w = 5) => line(d, c, w), clock = (x, y, r) => spot(x, y, r, '#fff', `stroke="${INK}" stroke-width="3.5"`) + line(`M${x} ${y}V${y - r * 0.65}M${x} ${y}l${r * 0.45} ${r * 0.3}`, INK, 3);
const base = common(BG);

export const SCENES = {
  puan: base.puan, ver: base.ver, onde: base.onde,
  ilk: BG + scrawl('M34 62Q50 30 66 56', RED) + g('m-bob', pencil(66, 56, RED)) + `<text x="122" y="76" text-anchor="middle" font-family="Barlow Condensed, sans-serif" font-weight="800" font-size="40" fill="${RED}">1</text>`,
  son: BG + scrawl('M24 60Q36 34 48 58', BLUE) + scrawl('M46 40L70 66', GREEN) + scrawl('M64 40Q80 30 86 52', ORANGE) + g('m-bob', scrawl('M90 66Q100 74 110 60', PURPLE) + pencil(110, 60, PURPLE)),
  uzun: BG + scrawl('M20 74Q34 26 48 62T78 60T106 58T142 34', RED) + pencil(142, 34, RED, 0.8, -100),
  kisacik: BG + scrawl('M70 58l9-3', BLUE, 6) + g('m-bob', pencil(80, 55, BLUE)) + line('M58 68v6h32v-6', '#8a93a0', 2.5),
  dolan: BG + scrawl('M26 70Q40 44 58 60', GREEN) + pencil(58, 60, GREEN, 0.8) + g('m-tick', clock(116, 54, 24)) + line('M92 28l-8-6M140 28l8-6', RED, 3.4),
  kesisen: BG + scrawl('M30 34L128 76', BLUE) + g('m-dash', scrawl('M36 74L124 32', RED)) + g('m-pop', burst(80, 54, 13)),
  kenar: BG + g('m-right', scrawl('M96 56Q124 40 148 52', ORANGE)) + line('M150 26v50', RED, 3, 'stroke-dasharray="5 5"') + ball(56, 58, 19, ORANGE, 1, 0),
  orta: BG + spot(80, 54, 17, 'none', `stroke="${RED}" stroke-width="3" stroke-dasharray="6 5"`) + spot(80, 54, 4, RED) + g('m-dash', scrawl('M28 72Q60 58 80 54T134 34', PURPLE)),
  kapali: BG + g('m-spin', scrawl('M80 30A24 24 0 1 1 72 31', PINK, 6)) + spot(76, 30, 5, INK),
  duz: BG + `<g transform="rotate(-12 80 56)"><rect x="24" y="58" width="112" height="16" rx="2" fill="#f2c230" ${E}/>${[36, 50, 64, 78, 92, 106, 120].map((x) => line(`M${x} 58v6`, INK, 2)).join('')}${scrawl('M26 52H134', RED)}</g>`,
  supheli: BG + g('m-shake', ball(80, 60, 20, ORANGE, 0, 1)) + peg(58, 28, RED) + peg(72, 22, BLUE) + peg(88, 22, GREEN) + peg(102, 28, PINK),
  kalin: BG + scrawl('M28 66Q62 34 108 58', RED, 17) + `<g transform="translate(108 58) rotate(-50)"><rect x="0" y="-9" width="14" height="18" fill="#6b4527" ${E}/><rect x="14" y="-6" width="38" height="12" rx="3" fill="${RED}" ${E}/></g>`,
  titrer: BG + g('m-shake', scrawl('M22 58l8-10 7 16 8-18 8 18 7-15 8 13 8-14 8 12', BLUE, 4) + pencil(86, 60, BLUE)),
  ayna: BG + line('M80 24v62', '#4b6fa5', 4, 'stroke-dasharray="8 6"') + scrawl('M30 68Q36 36 64 46', PURPLE) + g('m-pop', scrawl('M130 68Q124 36 96 46', '#c5b4f2')),
  kisa: BG + scrawl('M26 68Q42 40 62 56', GREEN) + pencil(62, 56, GREEN, 0.62) + g('m-toss', `<g transform="translate(116 48) rotate(24)"><rect x="-14" y="-5" width="26" height="10" fill="${GREEN}" ${E}/><rect x="12" y="-5" width="6" height="10" fill="#ff9ec0" ${E}/></g>`),
  acele: BG + g('m-tick', clock(48, 54, 22)) + `<text x="112" y="72" text-anchor="middle" font-family="Barlow Condensed, sans-serif" font-weight="800" font-size="50" fill="${RED}">3</text>`,
  cift: BG + scrawl('M26 44Q50 26 74 44', PINK) + g('m-bob', scrawl('M36 72Q60 54 84 72', PINK) + pencil(84, 72, PINK)) + `<text x="134" y="78" text-anchor="middle" font-family="Barlow Condensed, sans-serif" font-weight="800" font-size="28" fill="${INK}">x2</text>`,
  kor: BG + ball(56, 56, 22, RED, 1, 0) + `<rect x="32" y="44" width="48" height="13" rx="4" fill="#26304a"/>` + line('M80 50l12-8M80 53l13 3', '#26304a', 5) + g('m-shake', pencil(108, 70, RED, 0.8)),
  renk: BG + ball(38, 60, 17, RED, 1, 0) + scrawl('M66 66Q84 38 104 58', BLUE) + pencil(104, 58, BLUE, 0.9) + g('m-pop', oval(64, 34, 10, 6, 'none', `stroke="${INK}" stroke-width="2.4" stroke-dasharray="4 4"`)),
  solar: BG + scrawl('M26 66Q46 30 66 58', ORANGE) + `<g opacity=".45">${scrawl('M66 58Q78 72 90 54', ORANGE)}</g><g opacity=".18">${scrawl('M90 54Q104 34 128 60', ORANGE)}</g>`,
  harf: BG + g('m-shake', ball(46, 62, 20, GREEN, 1, -0.4) + oval(56, 72, 5, 6, INK)) + g('m-pop', `<rect x="78" y="26" width="62" height="34" rx="8" fill="#ffe066" ${E}/><text x="109" y="51" text-anchor="middle" font-family="Barlow Condensed, sans-serif" font-weight="800" font-size="24" fill="${INK}">K _ _ _</text>`),
};
export const POSTER = `<rect width="320" height="120" fill="#7cc4e8"/><rect x="0" y="30" width="76" height="90" fill="#e79b7a" ${E}/><rect x="248" y="24" width="72" height="96" fill="#f0cf8e" ${E}/>${[14, 44].map((x) => `<rect x="${x}" y="46" width="20" height="26" fill="#a9d3e4" ${E}/>`).join('')}${[262, 292].map((x) => `<rect x="${x}" y="42" width="20" height="26" fill="#4a6272" ${E}/>`).join('')}${line('M-4 10Q160 24 324 10', '#f3ead2', 4)}`
  + `<path d="M70 14H250V92Q228 100 205 92T160 93T115 92T70 92z" fill="#fffdf6" ${E}/>${peg(84, 5)}${peg(160, 7)}${peg(236, 5)}` + scrawl('M112 74Q112 40 134 40Q150 40 150 74', BLUE) + scrawl('M112 48L108 28L124 38', GREEN) + scrawl('M150 48L156 28L140 38', ORANGE) + scrawl('M150 70Q176 66 172 44', PURPLE) + g('m-shake', scrawl('M186 64l12-26 14 26 12-26', RED) + pencil(224, 38, RED, 0.8, -60))
  + ball(36, 100, 17, BLUE, 1, -0.4) + dizzy(286, 100, 17, RED);
