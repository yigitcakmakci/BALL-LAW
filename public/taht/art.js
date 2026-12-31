// Gece finalinin afişi; kartı yoktur
import { BLUE, GREEN, INK, ORANGE, PURPLE, ball, fill, g, line, rush, spot, star } from '../art/parts.js';

const E = `stroke="${INK}" stroke-width="2" stroke-linejoin="round"`;
export const SCENES = {};
export const POSTER = `<rect width="320" height="120" fill="#3a2358"/><circle cx="160" cy="150" r="118" fill="#8f2440"/><circle cx="160" cy="150" r="100" fill="none" stroke="#e8b93c" stroke-width="4"/>`
  + [[24, 18], [64, 34], [116, 14], [206, 16], [262, 32], [300, 14]].map(([x, y]) => spot(x, y, 3.4, '#ffe39a')).join('') + line('M0 12Q80 44 160 10T320 12', '#1c2430', 2)
  + `<path d="M138 104V50q0-16 22-16t22 16v54z" fill="#a3203f" ${E}/>` + g('m-bob', ball(160, 72, 23, PURPLE, 0, 1) + fill('M138 58l-4-26 14 12 12-18 12 18 14-12-4 26z', '#ffd23f', E) + spot(160, 50, 4, '#e23b4e', E))
  + g('m-dash', ball(66, 84, 18, BLUE, 1, -0.3)) + rush(18, 86, '#d9c8f2') + ball(258, 88, 18, ORANGE, -1, -0.3) + ball(232, 52, 13, GREEN, -1, 0.4) + star(100, 48, 7) + star(222, 24, 6);
