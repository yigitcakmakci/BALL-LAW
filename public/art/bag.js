// EMANET'in iki kart sahnesi ve afişi. Çanta, oyundakiyle aynı biçimdedir (emanet/scene.js).
import { BLUE, FOE, INK, LAMP, ORANGE, PLANKS, SUN, ball, burst, fill, g, ghost, gun, head, lamp, line, spot } from './parts.js';

const { cos, sin, PI } = Math, OURS = '#7448e0';
// Deri evrak çantası: kapağında saat
export const bag = (x, y, s = 1, a = 0) => `<g transform="translate(${x} ${y}) rotate(${a}) scale(${s})">${line('M-8-12v-3a8 8 0 0 1 16 0v3', INK, 6.5)}${line('M-8-12v-3a8 8 0 0 1 16 0v3', '#b98652', 3)}<rect x="-20" y="-12" width="40" height="27" rx="2" fill="#7a4a26" stroke="${INK}" stroke-width="2.4"/><path d="M-19-11h38V0h-38z" fill="#95602f"/><path d="M-14-4h5v6h-5zM9-4h5v6h-5z" fill="${SUN}"/>${spot(0, 3, 8.5, '#f3ecd9', `stroke="${INK}" stroke-width="2"`)}${line('M0 3V-2M0 3l4 2', FOE, 2)}</g>`;
// Saatin çevresindeki tik tak çizgileri
const beats = (x, y, r, color, n = 8) => line(Array.from({ length: n }, (_, i) => { const t = (i / n) * PI * 2 + PI / n, p = (q) => `${(x + cos(t) * q).toFixed(1)} ${(y + sin(t) * q).toFixed(1)}`; return `M${p(r)}L${p(r + 8)}`; }).join(''), color, 3.4);
const halves = (w, h) => `<path d="M0 0H${w / 2}V${h}H0z" fill="${OURS}" opacity=".2"/><path d="M${w / 2} 0H${w}V${h}H${w / 2}z" fill="${FOE}" opacity=".2"/>${line(`M${w / 2} 0V${h}`, '#e8edf0', 3, 'stroke-dasharray="10 8"')}`;

export const EMANET = {
  taker: PLANKS + lamp(96) + g('m-enter', ball(42, 46, 21, BLUE, 1, 0.3)) + line('M66 42h13', '#ffe9a8', 4) + head(83, 42, 0, '#ffe9a8', 8) + g('m-tick', beats(116, 50, 30, LAMP) + bag(116, 50, 1.05)),
  passer: PLANKS + lamp(40) + ball(36, 58, 21, ORANGE, 1, -0.6) + line('M56 40Q92 4 126 40', '#ffe9a8', 3, 'stroke-dasharray="5 7"') + g('m-toss', bag(96, 28, 0.8, 16)) + ghost(134, 66, 14, '#ff5a4d'),
};

export const EMANET_POSTER = `<rect width="320" height="120" fill="#11161e"/>${[0, 30, 60, 90].map((y, i) => line(`M0 ${y}H320M${50 + i * 43} ${y}v30M${230 + i * 19} ${y}v30`, '#1d2430', 1.5)).join('')}${halves(320, 120)}<path d="M150 0h20l58 120H92z" fill="${LAMP}" opacity=".2"/><rect x="148" width="24" height="5" fill="${LAMP}"/>${g('m-left', gun(84, 74, '#9aa6b4', 26) + ball(70, 72, 24, ORANGE))}${g('m-right', gun(212, 74, '#9aa6b4', 26) + ball(250, 72, 24, BLUE, -1))}${burst(160, 62, 46, '#c0352b')}${g('m-tick', beats(160, 62, 40, SUN, 10) + bag(160, 62, 1.45))}`;
