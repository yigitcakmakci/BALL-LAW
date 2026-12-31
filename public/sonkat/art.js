// SON KAT'ın kart resimleri ve afişi
import { BLUE, GREEN, INK, ORANGE, PINK, PURPLE, RED, ball, burst, dizzy, g, head, line, spot, star } from '../art/parts.js';
import { common } from '../art/parti.js';

const E = `stroke="${INK}" stroke-width="2" stroke-linejoin="round"`;
const win = (x, y) => `<rect x="${x}" y="${y}" width="20" height="22" fill="#8fb9cc" stroke="#a87350" stroke-width="2.5"/>`, WALL = `<rect width="160" height="96" fill="#e9b48c"/>${[10, 70, 130].map((x) => win(x, 10) + win(x, 56)).join('')}`;
const ledge = (x, y, w) => `<rect x="${x}" y="${y}" width="${w}" height="8" rx="2" fill="#f6e6cd" ${E}/>`, sea = (y) => `<path d="M-4 ${y}q10-6 20 0t20 0 20 0 20 0 20 0 20 0 20 0 20 0 20 0V100H-4z" fill="#2680ba" opacity=".88"/>${line(`M-4 ${y}q10-6 20 0t20 0 20 0 20 0 20 0 20 0 20 0 20 0 20 0`, '#f2fbff', 3)}`;
const up = (x, y, l = 18) => line(`M${x} ${y}v-${l}`, INK, 4) + head(x, y - l - 2, -90, INK, 8), base = common(WALL + ledge(20, 76, 120));

export const SCENES = {
  hizli: base.hizli, yavas: base.yavas, don: base.don, ters: base.ters, kay: base.kay, takas: base.takas, puan: base.puan, duran: base.duran,
  ziplayan: WALL + ledge(30, 80, 100) + g('m-bob', ball(80, 40, 20, RED, 0, -1)) + line('M66 74v-8M80 74v-10M94 74v-8', INK, 3.2),
  basan: WALL + ledge(40, 86, 80) + ball(80, 68, 17, BLUE, 0, 1) + g('m-bob', ball(80, 30, 18, RED, 0, 1)) + burst(104, 50, 9),
  basilan: WALL + ledge(40, 86, 80) + g('m-shake', dizzy(80, 66, 20, ORANGE)) + g('m-drop2', line('M68 18v16M80 12v22M92 18v16', INK, 3.6) + head(80, 38, 90, INK, 8)),
  ceken: WALL + ledge(24, 34, 70) + ball(62, 78, 17, GREEN, 0, -1) + line('M62 66V38', INK, 9) + line('M62 66V38', GREEN, 5) + g('m-shake', ball(62, 18, 15, PINK, 0, 1)) + up(112, 70, 30),
  cekilen: WALL + ledge(84, 26, 60) + g('m-drop2', dizzy(64, 42, 20, PINK)) + line('M64 96V66', INK, 10) + line('M64 96V66', GREEN, 6) + spot(64, 65, 6, '#fff', E),
  dusen: WALL + ledge(90, 14, 60) + ledge(90, 46, 60) + g('m-drop2', dizzy(52, 60, 20, ORANGE)) + line('M38 14v20M52 8v24M66 14v20', INK, 3.4),
  ipte: WALL + line('M16 56Q80 84 144 56', INK, 7) + line('M16 56Q80 84 144 56', '#ffe066', 3.5) + `<rect x="34" y="66" width="16" height="20" fill="#e8607a" ${E}/><rect x="110" y="66" width="16" height="20" fill="#5a8fd8" ${E}/>` + g('m-bob', ball(80, 36, 18, PURPLE, 0, -1)),
  tepede: WALL + ledge(50, 50, 60) + ledge(6, 80, 50) + ball(30, 66, 12, BLUE, 1, -1) + g('m-bob', ball(80, 32, 17, RED, 0, -1)) + star(118, 24, 9),
  altta: WALL + ledge(20, 66, 60) + ledge(90, 30, 60) + ball(48, 48, 17, RED, 1, -1) + ball(120, 16, 12, BLUE, -1, 1) + sea(84),
  kiyida: WALL + ledge(44, 62, 72) + g('m-shake', ball(80, 42, 19, ORANGE, 0, 1)) + sea(72),
  yarida: WALL + line('M0 50H160', RED, 4, 'stroke-dasharray="9 7"') + g('m-bob', ball(80, 38, 19, GREEN, 0, -1)) + up(128, 80, 50),
  firla: WALL + g('m-dash', ball(80, 30, 19, RED, 0, -1)) + line('M66 90V62M80 94V58M94 90V62', '#ffe066', 6),
  agir: WALL + ledge(24, 82, 112) + ball(80, 50, 20, BLUE, 0, -1) + g('m-shake', `<rect x="58" y="66" width="44" height="17" rx="4" fill="#6b7683" ${E}/>`) + line('M112 26l16 16M128 26l-16 16', RED, 5),
  sekme: WALL + ledge(14, 82, 132) + line('M26 72Q40 24 56 72Q70 24 86 72', INK, 3, 'stroke-dasharray="5 6"') + g('m-bob', ball(108, 48, 19, PINK, 1, -0.6)),
  su: WALL + sea(54) + g('m-bob', up(80, 46, 28)) + g('m-bob', ball(34, 52, 14, ORANGE, 0, -1)),
  balon: WALL + g('m-bob', line('M80 56V26', INK, 3) + `<path d="M46 34a34 28 0 0 1 68 0q-8.500-7-17 0-8.500-7-17 0-8.500-7-17 0-8.500-7-17 0z" fill="${PURPLE}" ${E}/>` + ball(80, 66, 17, PURPLE, 0, 1)),
};
export const POSTER = `<rect width="320" height="120" fill="#6f8fc0"/><rect x="56" y="16" width="208" height="110" fill="#e9b48c" ${E}/><rect x="48" y="10" width="224" height="11" rx="2" fill="#b5533f" ${E}/>${[74, 126, 178, 230].map((x) => win(x - 8, 32) + win(x - 8, 72)).join('')}${ledge(70, 60, 62)}${ledge(170, 60, 66)}${ledge(116, 88, 60)}`
  + g('m-bob', ball(200, 42, 16, RED, 0, -1)) + ball(146, 71, 15, GREEN, 0, -1) + line('M156 60L190 54', INK, 8) + line('M156 60L190 54', GREEN, 4) + ball(98, 45, 13, PINK, 1, 0) + sea(98) + ball(36, 94, 14, BLUE, 1, -0.6) + `<path d="M18 100a18 6 0 0 0 36 0" fill="none" stroke="${INK}" stroke-width="10"/><path d="M18 100a18 6 0 0 0 36 0" fill="none" stroke="#ff7a5c" stroke-width="6" stroke-dasharray="8 7"/>`;
