// HASIMLAR'ın üç kart sahnesi ve afişi. Kırmızı halka ve göz, oyundakiyle aynı biçimdedir (hasim/scene.js).
import { BLUE, GREEN, INK, LAMP, ORANGE, PINK, PLANKS, PURPLE, SUN, ball, dizzy, fill, flare, g, ghost, gun, lamp, line, oval, spot, star } from './parts.js';

const { cos, sin, PI } = Math, RING = '#ff5a4d';
// Hedefin halkası: çevresinde dört çentik
const aim = (x, y, r, w = 3) => spot(x, y, r, 'none', `stroke="${RING}" stroke-width="${w}"`) + line([0, 1, 2, 3].map((k) => { const a = k * PI / 2 + PI / 4, p = (q) => `${(x + cos(a) * q).toFixed(1)} ${(y + sin(a) * q).toFixed(1)}`; return `M${p(r)}L${p(r + 7)}`; }).join(''), RING, w);
// Ensedeki göz
const eye = (x, y, s = 1) => fill(`M${x - 23 * s} ${y}Q${x} ${y - 26 * s} ${x + 23 * s} ${y}Q${x} ${y + 26 * s} ${x - 23 * s} ${y}Z`, '#fff', `stroke="${INK}" stroke-width="4"`) + spot(x, y, 8.4 * s, '#e02020') + spot(x, y, 4 * s, INK);

export const RIVALS = {
  prized: PLANKS + lamp(114) + g('m-left', gun(50, 52, '#9aa6b4', 22) + ball(38, 50, 20, BLUE)) + g('m-pop', flare(76, 52)) + dizzy(118, 52, 19, ORANGE) + g('m-tick', aim(118, 52, 27)),
  watched: PLANKS + lamp(56) + ball(56, 64, 20, PURPLE, -1, 0.1) + g('m-tick', eye(56, 28, 0.86)) + g('m-peek', gun(112, 60, '#7d8894', 22) + ghost(144, 60, 17, '#7d8894')) + line('M104 60H82', RING, 2.4, 'stroke-dasharray="5 6"'),
  leader: PLANKS + lamp(80, 40) + [[24, 74, '#3b4657'], [62, 46, LAMP], [100, 64, '#3b4657']].map(([x, y, c]) => `<rect x="${x}" y="${y}" width="36" height="${96 - y}" fill="${c}" stroke="${INK}" stroke-width="1.6"/>`).join('') + ball(42, 62, 12, PINK, 1, -0.6) + ball(118, 52, 12, GREEN, -1, -0.6) + g('m-hop', ball(80, 32, 14, ORANGE)) + star(80, 72, 11),
};

// Afiş: herkesin fotoğrafı, kimin kimin peşinde olduğunu gösteren kırmızı ip
const photo = (x, y, tilt, hex, dx, dy) => `<g transform="translate(${x} ${y}) rotate(${tilt})"><rect x="-25" y="-28" width="50" height="60" fill="#ece6d6" stroke="${INK}" stroke-width="1.6"/><rect x="-20" y="-23" width="40" height="40" fill="#39424f"/>${ball(0, -1, 15, hex, dx, dy)}${line('M-14 24H14', '#8d866f', 3)}</g>`;
const PINS = [[40, 26], [104, 52], [160, 22], [218, 54], [282, 26]], thread = (a, b) => line(`M${a[0]} ${a[1]}L${b[0]} ${b[1]}`, '#d8342a', 2.6);
export const RIVAL_POSTER = `<rect width="320" height="120" fill="#2b2119"/>${[[20, 90], [70, 14], [128, 104], [190, 100], [250, 12], [300, 96]].map(([x, y]) => oval(x, y, 60, 26, '#35291f')).join('')}<path d="M144 0h32l74 120H70z" fill="${LAMP}" opacity=".16"/>`
  + photo(40, 52, -5, BLUE, 1, 0.2) + photo(104, 78, 4, PINK, 1, -0.5) + photo(218, 80, -4, GREEN, 1, -0.5) + photo(282, 52, 5, PURPLE, -1, 0.1)
  + PINS.slice(1).map((p, i) => thread(PINS[i], p)).join('') + line('M40 26Q160 -16 282 26', '#d8342a', 2.6)
  + photo(160, 50, -1, ORANGE, -1, 0.3) + g('m-tick', aim(160, 49, 22, 3.6)) + PINS.map(([x, y]) => spot(x, y, 4.4, SUN, `stroke="${INK}" stroke-width="1.5"`)).join('');
