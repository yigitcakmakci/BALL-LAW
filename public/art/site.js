// YOL ÇALIŞMASI'nın afişi. Kepçe, oyundakiyle aynı biçimde, tepeden görünür (yol/digger-art.js): belinden kırılan iki gövde, önde kova.
import { BLUE, INK, RED, ball, fill, g, line, spot } from './parts.js';

const box = (x, y, w, h, r, color, more = '') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${color}" ${more}/>`, edge = (w = 1.8) => `stroke="${INK}" stroke-width="${w}"`;
const YEL = '#f2c230', STONES = [[41, -10, 5, '#b7a894'], [46, -3, 5.5, '#c9bba6'], [40, 3, 5, '#c2553d'], [46, 9, 5, '#a99a89']];
// Kepçe: burnu sağa bakar. bend: belinin kırıklığı (derece), full: kovası dolu mu
export function digger(x, y, color, { a = 0, s = 1, bend = 0, full = false, look = [1, 0] } = {}) {
  const wheels = (at) => box(at - 8, -18, 17, 8, 3, '#23262f', edge(1.4)) + box(at - 8, 10, 17, 8, 3, '#23262f', edge(1.4));
  return `<g transform="translate(${x} ${y}) rotate(${a}) scale(${s})">${box(-34, -11, 82, 34, 8, 'rgba(60,34,16,.3)')}${wheels(-19)}${box(-36, -12, 32, 24, 4, color, edge(2))}${box(-36, -12, 6, 24, 2, YEL, edge(1.2))}`
    + `<g transform="rotate(${bend})">${wheels(17)}${box(-2, -8, 28, 16, 3, color, edge(2))}${line('M22-9L38-13M22 9L38 13', INK, 6)}${line('M22-9L38-13M22 9L38 13', YEL, 3)}${fill('M35-20h12v40H35l-4-5v-30z', '#8d94a8', edge(2))}${full ? STONES.map(([u, v, r, c]) => spot(u, v, r, c, edge(1.2))).join('') : box(37, -16, 7, 32, 2, '#3b4155')}</g>`
    + `${box(-14, -11, 18, 22, 3, '#4a5063', edge(1.6))}${ball(-5, 0, 8.5, color, ...look, edge(1.4))}${fill('M-13.500-1.500a8.500 8.500 0 0 1 17 0z', YEL, edge(1.2))}</g>`;
}
const cone = (x, y) => `<ellipse cx="${x + 3}" cy="${y + 2}" rx="11" ry="5" fill="rgba(60,34,16,.3)"/>` + fill(`M${x - 9} ${y + 3}h18l-6-22h-6z`, '#ee6a2c', edge(1.6)) + fill(`M${x - 6.6} ${y - 5}h13.200l-1.600-6h-10z`, '#fff');
const board = (x, y) => line(`M${x + 6} ${y + 14}v16M${x + 62} ${y + 14}v16`, INK, 4) + box(x, y, 68, 16, 2, '#fff', edge(2)) + [0, 1, 2, 3].map((i) => fill(`M${x + 3 + i * 17} ${y + 15}l8-14h8l-8 14z`, RED)).join('');
export const SITE_POSTER = `<rect width="320" height="120" fill="#e0b783"/>${[[18, 14, 20], [96, 8, 14], [214, 12, 18], [300, 20, 22], [36, 112, 18], [300, 114, 20]].map(([x, y, r]) => `<ellipse cx="${x}" cy="${y}" rx="${r}" ry="${r * 0.42}" fill="#cc9c68"/>`).join('')}`
  + `${line('M-10 78C70 78 96 60 160 62S256 84 330 72', '#8d5f3a', 78)}${line('M-10 78C70 78 96 60 160 62S256 84 330 72', '#77707f', 70)}${line('M-10 78C70 78 96 60 160 62S256 84 330 72', '#f6f1e2', 3, 'stroke-dasharray="20 16"')}`
  + `${board(232, 8)}${cone(22, 40)}${cone(52, 36)}${cone(206, 32)}${g('m-left', digger(92, 84, RED, { a: -8, s: 1.02, bend: -6, full: true }))}${g('m-right', digger(206, 60, BLUE, { a: 9, s: 1.02, bend: 6, look: [-1, 0.2] }))}`
  + g('m-pop', [[143, 66, 5], [153, 56, 4], [156, 72, 5.5], [166, 63, 3.6]].map(([x, y, r], i) => spot(x, y, r, i % 2 ? '#c2553d' : '#c9bba6', edge(1.3))).join('')) + cone(290, 108) + cone(256, 112);
