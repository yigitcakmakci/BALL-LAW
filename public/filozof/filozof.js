// Sohbetteki söz yazılınca yukarıdan inen kitabe, arkasında pazılarını şişiren filozof heykeli ve kalın sesi.
import { h } from '../dom.js';
import { playRecord, record } from '../sound.js';
import { LENGTH, WORDS } from './soz.js';

const INK = '#1c2430', STONE = '#ebe5d6', DARK = '#cbc1a9', DEEP = '#a99d81', LIGHT = '#fffdf5', GOLD = '#e3b400';
const { sin, cos, PI } = Math;
const path = (d, fill = 'none', stroke = '', w = 3.4) => `<path d="${d}" fill="${fill}"${stroke ? ` stroke="${stroke}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"` : ''}/>`;
const disc = (x, y, r, fill, more = '') => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" ${more}/>`;
const both = (body) => `${body}<g transform="translate(440 0) scale(-1 1)">${body}</g>`;

// Heykelin arkasında dönen ışınlar
function rays() {
  let d = '';
  for (let i = 0; i < 18; i++) { const a = (i * PI) / 9, b = a + PI / 18; d += `M220 130L${(220 + cos(a) * 250).toFixed(1)} ${(130 + sin(a) * 250).toFixed(1)}L${(220 + cos(b) * 250).toFixed(1)} ${(130 + sin(b) * 250).toFixed(1)}Z`; }
  return `<radialGradient id="fz-isik" gradientUnits="userSpaceOnUse" cx="220" cy="130" r="215"><stop offset=".2" stop-color="#ffd84a"/><stop offset=".72" stop-color="#ffc21f" stop-opacity=".75"/><stop offset="1" stop-color="#ffb000" stop-opacity="0"/></radialGradient><g class="isin">${path(d, 'url(#fz-isik)')}</g>`;
}
// Defne yaprağı
const leaf = (a, r) => { const x = 220 + cos(a) * r, y = 74 + sin(a) * r; return `<path transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${((a * 180) / PI + 62).toFixed(0)})" d="M-3 0Q5 -9 19 -3Q9 7 -3 0Z" fill="${GOLD}" stroke="${INK}" stroke-width="1.8" stroke-linejoin="round"/>`; };

const arm = `<g class="kol">
  ${path('M50 150C32 122 40 90 58 66L92 68C100 86 96 102 88 114C104 104 122 100 140 106L164 168C132 184 88 184 66 170C56 165 53 157 50 150Z', STONE, INK)}
  ${path('M52 148C62 166 104 176 150 164L156 152C116 164 74 158 52 148Z', DARK)}
  ${path('M58 128C52 110 56 92 66 78', 'none', DEEP, 3)}
  <g class="pazu">${path('M82 122C84 96 106 84 124 90C140 96 146 112 140 126C122 138 98 138 82 122Z', STONE, INK)}${path('M94 112C98 100 110 95 120 98', 'none', LIGHT, 5)}${path('M96 126C112 132 126 130 136 122', 'none', DEEP, 3)}${path('M112 91C108 100 116 104 112 114', 'none', '#8aa0b4', 2.4)}</g>
  ${path('M54 66C44 52 48 34 62 30L88 29C102 32 104 54 94 68Z', STONE, INK)}
  ${path('M64 32V46M74 30V46M84 30V46M58 48C70 54 88 54 98 46', 'none', INK, 2.4)}
</g>`;
const body = `
  ${both(path('M194 98C178 112 156 108 142 116C124 126 124 150 142 166C150 190 164 214 168 262H222V98Z', STONE))}
  ${path('M194 98C178 112 156 108 142 116C124 126 124 150 142 166C150 190 164 214 168 262M246 98C262 112 284 108 298 116C316 126 316 150 298 166C290 190 276 214 272 262', 'none', INK)}
  ${both(path('M150 172C160 196 170 220 172 262H186C186 226 172 196 150 172Z', DARK) + path('M218 138C202 124 168 124 156 142C152 166 170 182 194 182C208 182 216 176 218 168Z', STONE, INK, 2.8) + path('M158 158C166 176 200 180 216 166C214 176 206 181 194 181C174 181 160 172 158 158Z', DARK) + path('M170 142C178 135 190 134 200 137', 'none', LIGHT, 5) + disc(178, 163, 3.6, DEEP) + path('M216 190H198Q190 199 198 209H216M216 214H198Q191 223 199 232H216M216 237H200', 'none', DEEP, 3))}
  ${path('M220 184V262', 'none', DEEP, 3)}
  ${path('M208 142q5-6 9 0t9 0 9 0M203 152q5-6 9 0t9 0 9 0 9 0M210 162q5-6 9 0t9 0M215 172q4-5 8 0', 'none', INK, 2.4)}`;
const head = `<g class="bas">
  ${disc(220, 74, 43, STONE, `stroke="${INK}" stroke-width="3.4"`)}
  ${path('M181 88C190 112 250 112 259 88C258 106 240 115.500 220 115.500S182 106 181 88Z', DARK)}
  ${both(disc(205, 66, 12, '#fff') + disc(207, 69, 6.4, INK) + path('M190 57C200 55 210 58 219 65L218 54C208 47 196 46 187 50Z', INK) + [3.35, 3.68, 4.01, 4.34].map((a) => leaf(a, 43)).join(''))}
  <g class="agiz"><ellipse cx="220" cy="99" rx="13" ry="9" fill="#6d2018"/>${path('M211 94h18v3h-18z', '#fff')}</g>
  ${both(path('M220 82C208 78 192 84 182 82C170 80 162 70 166 60C154 66 152 84 166 94C184 104 210 100 220 92Z', INK) + path('M210 88C196 92 180 92 170 86', 'none', '#4d5a70', 2.4))}
</g>`;
const STATUE = `<svg viewBox="0 0 440 262" aria-hidden="true">${rays()}${both(arm)}${body}${head}</svg>`;

let tape = null, now = null;
const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

export function hush() {
  now?.quiet();
  now?.root.remove();
  clearTimeout(now?.end);
  now = null;
}

// small: maçta sahayı kapatmasın
export async function proclaim(small) {
  if (now) return;
  const mine = now = { root: h('div', { id: 'filozof', class: small && 'small', 'aria-hidden': 'true' }), quiet() {}, end: 0 };
  tape ??= record('/filozof/ses.mp3').catch(() => (tape = null)); // ilk çağrıda iner
  const sound = await Promise.race([tape, new Promise((ok) => { setTimeout(ok, 2500); })]);
  if (now !== mine) return;
  mine.root.innerHTML = STATUE;
  mine.root.append(h('p', {}, WORDS.flatMap(([w, at]) => [h('span', { style: { '--at': `${at}s` } }, w), ' '])));
  document.body.append(mine.root);
  if (sound) mine.quiet = playRecord(sound, 1.4);
  // Ağız hecelerle açılıp kapanır
  if (!still()) mine.root.querySelector('.agiz').animate([{ offset: 0, transform: 'scaleY(.12)' }, ...WORDS.flatMap(([, a, b, n]) => Array.from({ length: n }, (_, i) => [[a + ((b - a) * i) / n, 0.15], [a + ((b - a) * (i + 0.45)) / n, 1]]).flat().concat([[b, 0.12]])).map(([t, k]) => ({ offset: t / LENGTH, transform: `scaleY(${k})` })), { offset: 1, transform: 'scaleY(.12)' }], LENGTH * 1000);
  mine.end = setTimeout(hush, LENGTH * 1000);
}
