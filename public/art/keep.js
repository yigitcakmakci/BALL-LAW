// Hisar Nöbeti'nin kart sahneleri ve afişi: gece, meşale ışığı, taş kapı. Askerler FERMAN'ın kartlarındakilerdir.
import { FOE, INK, MEADOW, PURPLE, SUN, ball, burst, drops, fill, flag, g, ghost, head, line, oval, puff, shout, soldier, spot, squad, star } from './parts.js';

const STONE = '#b8ac98', SEAM = '#8b8070', WOOD = '#8a5528', IRON = '#c9d0d6', TAR = '#17121c', FIRE = '#ff8a2a', GLOW = '#ffd05a', OURS = '#4f9bf0', ASH = '#cfc6b4', PALE = '#f0e6d2';
const edge = (w = 2) => `stroke="${INK}" stroke-width="${w}" stroke-linejoin="round"`, put = (x, y, s, body) => `<g transform="translate(${x} ${y}) scale(${s})">${body}</g>`;
// Meşale ışığı düşen gece toprağı
const DARK = `<rect width="160" height="96" fill="#241d42"/>${oval(80, 52, 98, 60, '#3d3153')}${oval(80, 52, 74, 43, '#6a5668')}${oval(80, 52, 50, 28, '#8a7170')}`;
const NIGHT = `<rect width="160" height="96" fill="#2a2350"/>${[[14, 14], [44, 8], [112, 16], [146, 10], [132, 34], [22, 38]].map(([x, y]) => spot(x, y, 1.6, PALE)).join('')}<rect y="80" width="160" height="16" fill="#54475f"/>`;

const arch = 'M-17 0v-24a17 17 0 0 1 34 0V0z';
const block = fill('M-36 0v-62h10v8h10v-8h11v8h10v-8h11v8h10v-8h10V0z', STONE, edge()) + line('M-35-30h13M24-42h11M24-16h11M-35-12h12', SEAM, 1.8);
const hole = (color = '#120d1c') => fill(arch, color, edge());
const shut = fill(arch, WOOD, edge()) + line('M-16-26H16M-16-10H16', IRON, 3.6) + line('M0-41V0', INK, 2);
const wide = hole('#ffd98f') + fill('M-17 0v-24q0-8 4-12l-15 9V7z', WOOD, edge()) + fill('M17 0v-24q0-8-4-12l15 9V7z', WOOD, edge()) + line('M-28-14l11-5M28-14l-11-5', IRON, 2.6);
const wreck = hole() + fill('M-17 0v-22l8 5-3 7 6 10z', WOOD, edge(1.6)) + fill('M17 0v-28l-9 8 4 6-6 14z', WOOD, edge(1.6)) + line('M-22-56l9 17-6 9 7 9', INK, 2.6);
const gate = (x, y, s, leaf) => put(x, y, s, block + leaf);
const flame = (x, y, s = 1) => put(x, y, s, g('m-tick', fill('M0-24q13 10 9 20-3 7-9 7t-9-7q-2-8 4-12 1 5 3 6 3-6 2-14z', FIRE, edge(1.6)) + fill('M0-9q6 5 4 9-1 3-4 3t-4-3q-1-4 4-9z', GLOW)));
const pot = (x, y, s = 1, tilt = 0) => `<g transform="translate(${x} ${y}) rotate(${tilt}) scale(${s})">${fill('M-20-12q-6 30 20 30t20-30z', '#4a4452', edge())}${oval(0, -12, 20, 6.5, FIRE, edge(1.8))}${oval(0, -11, 13, 3.4, GLOW)}</g>`;
const steam = (x, y, color = PALE) => g('m-sway', line(`M${x - 11} ${y}q-6-7 0-13t0-13M${x} ${y - 3}q-6-7 0-13t0-13M${x + 11} ${y}q-6-7 0-13t0-13`, color, 3));
const pool = (x, y, rx, ry) => oval(x, y, rx, ry, TAR, `stroke="${FIRE}" stroke-width="2.6"`) + oval(x - rx * 0.3, y - ry * 0.25, rx * 0.3, ry * 0.2, '#ff8a2a', 'opacity=".75"');
const wall = (gap) => [[0, 34], [62, 34]].map(([y, h]) => `<rect x="70" y="${y}" width="20" height="${h}" fill="${STONE}" ${edge()}/>${[0, 1].map((i) => `<rect x="86" y="${y + 3 + i * 16}" width="8" height="9" fill="${STONE}" ${edge(1.4)}/>`).join('')}`).join('') + (gap ? '' : `<rect x="76" y="34" width="8" height="28" fill="${WOOD}" ${edge()}/>`); // yukarıdan: sur ve kapı aralığı

export function hisarScenes(war) {
  const night = (id) => war[id].replace(MEADOW, DARK).replaceAll(PURPLE, OURS); // aynı olay, gece
  return {
    door: NIGHT + fill('M40 96L64 40H96l24 56z', GLOW, 'opacity=".28"') + gate(80, 82, 1.12, wide) + g('m-enter', soldier(80, 74, OURS, 1, 10, false)),
    pour: NIGHT + `<rect x="0" y="34" width="84" height="62" fill="${STONE}" ${edge()}/><path d="M-2 34V20h16v14M30 34V20h16v14" fill="${STONE}" ${edge()}/>` + line('M8 54h26M44 70h28M6 84h30', SEAM, 1.8) + pot(84, 26, 0.95, 62) + fill('M100 24q22 4 20 56h-16q4-34-10-42z', TAR, `stroke="${FIRE}" stroke-width="2.6"`) + pool(112, 84, 38, 9) + steam(140, 66),
    call: NIGHT + line('M34 10h92', WOOD, 8) + line('M46 12v80M114 12v80', WOOD, 6) + g('m-tilt', line('M80 12v8', INK, 5) + fill('M80 18q22 0 23 28 1 12 9 18H48q8-6 9-18 1-28 23-28z', SUN, edge(2.4)) + spot(80, 69, 6.5, '#a8842c', edge(1.8)) + line('M57 52h46', '#a8842c', 3)) + g('m-ping', line('M30 34q-9 14 0 28M18 26q-14 22 0 44M130 34q9 14 0 28M142 26q14 22 0 44', PALE, 3.4)),
    broken: NIGHT + gate(80, 82, 1.12, wreck) + g('m-pop2', burst(80, 58, 17, FIRE)) + g('m-fly', fill('M28 66l16-7 3 7-16 7zM116 58l17 6-3 7-16-6zM36 34l9-9 5 5-9 9z', WOOD, edge(1.4))),
    ram: NIGHT + gate(118, 82, 1.05, shut) + g('m-dash', `<rect x="22" y="54" width="66" height="13" rx="5" fill="${WOOD}" ${edge()}/>` + fill('M84 51h9l7 9.500-7 9.500h-9z', IRON, edge()) + soldier(36, 74, ASH, 1, 10, false) + soldier(62, 74, ASH, 1, 10, false)) + g('m-pop', burst(103, 60, 12)),
    light: '<rect width="160" height="96" fill="#17122e"/>' + oval(116, 58, 60, 44, '#6a5668') + oval(116, 58, 42, 30, '#a5877a') + line('M126 84l-9-22M108 84l9-22', INK, 4) + fill('M103 58h28l-6 9h-16z', '#4c4a52', edge()) + flame(117, 56, 1.25) + g('m-enter', soldier(62, 44, ASH, 1, 12, false)) + ghost(28, 44, 12, '#7d7396') + line('M44 66h16', PALE, 3.6) + head(64, 66, 0, PALE, 7),
    tar: DARK + pool(82, 66, 60, 20) + g('m-shake', soldier(62, 46, OURS, 1, 14, false) + soldier(104, 48, ASH, -1, 14, false)) + fill('M48 60q14 8 28 0l3 9q-17 8-34 0zM90 62q14 8 28 0l3 8q-17 8-34 0z', TAR) + g('m-pop', spot(30, 68, 4, FIRE) + spot(136, 66, 5, FIRE) + spot(84, 76, 4, GLOW)),
    yard: DARK + wall(true) + flag(26, 70, SUN, 46) + g('m-back', squad(118, 48, ASH, -1, 2, 2, false)) + line('M100 48H60', PALE, 4, 'stroke-dasharray="8 7"') + head(56, 48, 180, PALE, 9),
    out: DARK + wall(true) + flag(24, 70, SUN, 46) + g('m-enter', squad(52, 48, OURS, 1, 2, 2, false)) + line('M72 48h46', PALE, 4, 'stroke-dasharray="8 7"') + head(124, 48, 0, PALE, 9),
    help: NIGHT + gate(26, 82, 0.72, shut) + gate(134, 82, 0.72, shut) + shout(134, 6, SUN) + puff(52, 78, 5, '#b9aebb') + g('m-dash', soldier(70, 68, OURS, 1, 12) + soldier(66, 44, OURS, 1, 9, false)),
    flag: DARK + oval(92, 76, 42, 13, STONE, edge()) + oval(92, 71, 30, 8, '#d3c8b4', edge(1.6)) + line('M92 72V8', INK, 4) + g('m-sway', fill('M94 9h46l-10 13 10 13H94z', '#d8433a', edge()) + star(112, 22, 7)) + g('m-enter', soldier(48, 66, OURS, 1, 13, false)),
    fight: night('fight').replaceAll(`fill="${FOE}"`, `fill="${ASH}"`),
    half: DARK + squad(50, 50, OURS, 1, 3, 2, false) + [[98, 34], [115, 34], [98, 50], [115, 50], [98, 66], [115, 66]].map(([x, y]) => ghost(x, y, 8.5, PALE, 'class="m-blink"')).join('') + line('M78 16l-6 16 9 12-10 14 8 12-5 14', '#ff7a5c', 4),
    rout: night('rout'), shelled: night('shelled'),

    haste: night('haste'), ice: night('ice'), rage: night('rage'), grow: night('grow'), panic: night('panic'), shell: night('shell').replaceAll(`fill="${FOE}"`, `fill="${ASH}"`),
    home: DARK + gate(32, 80, 0.8, wide) + ghost(122, 56, 13, PALE) + g('m-back', soldier(78, 60, OURS, -1, 12, false)) + line('M120 34Q98 12 72 34', PALE, 4) + head(69, 38, 128, PALE, 9) + star(134, 34, 6) + star(144, 60, 4),
    spill: DARK + pool(74, 70, 62, 18) + g('m-tick', spot(22, 62, 4, FIRE) + spot(44, 82, 4.500, GLOW) + spot(128, 66, 4, FIRE)) + g('m-bob', soldier(92, 42, OURS, 1, 15, false) + line('M80 58v10M92 60v10M104 58v10', TAR, 5)) + drops(120, 28),
    open: NIGHT + gate(92, 82, 1.12, wide) + g('m-left', line('M50 58H34', GLOW, 5) + head(28, 58, 180, GLOW, 9)) + g('m-right', line('M134 58h10', GLOW, 5) + head(150, 58, 0, GLOW, 9)) + g('m-hop', soldier(18, 84, OURS, 1, 9, false)),
    mend: NIGHT + gate(72, 82, 1.12, shut) + `<rect x="50" y="58" width="44" height="9" fill="#d7a566" ${edge(1.6)} transform="rotate(-9 72 62)"/>` + g('m-tilt', `<g transform="rotate(32 118 44)"><rect x="115" y="34" width="6" height="40" rx="2" fill="${WOOD}" ${edge(1.4)}/><rect x="104" y="24" width="28" height="14" rx="2" fill="${IRON}" ${edge()}/></g>`) + line('M140 66h14M147 59v14', '#7fe08f', 5),
    boil: NIGHT + line('M52 88l10-14M108 88l-10-14', INK, 5) + flame(64, 86, 1) + flame(80, 90, 1.2) + flame(96, 86, 1) + pot(80, 52, 1.35) + g('m-bob', spot(70, 32, 5, FIRE, edge(1.4)) + spot(88, 27, 6.500, FIRE, edge(1.4)) + spot(80, 36, 4, GLOW)) + steam(44, 50) + steam(118, 50),
  };
}

const torch = (x, y, s = 1) => spot(x, y, 15 * s, GLOW, 'opacity=".16"') + spot(x, y, 8 * s, GLOW, 'opacity=".28"') + put(x, y + 3 * s, 0.42 * s, fill('M0-24q13 10 9 20-3 7-9 7t-9-7q-2-8 4-12 1 5 3 6 3-6 2-14z', FIRE) + fill('M0-9q6 5 4 9-1 3-4 3t-4-3q-1-4 4-9z', GLOW));
export const HISAR_POSTER = `<rect width="320" height="120" fill="#221a4a"/><path d="M0 62H320V120H0z" fill="#31275a"/><path d="M0 92H320V120H0z" fill="#1a1436"/>${[[18, 16], [58, 30], [96, 12], [226, 14], [262, 32], [304, 18], [120, 34], [204, 38]].map(([x, y]) => spot(x, y, 1.7, PALE)).join('')}${spot(282, 26, 13, '#f6edd0')}${spot(276, 23, 12, '#221a4a')}`
  + fill('M92 120V52h9v8h11v-8h11v8h11v-8h9v18h34V52h9v8h11v-8h11v8h11v-8h9v68z', STONE, edge(2.4)) + fill('M143 120V62h34v58z', STONE) + line('M100 78h14M206 74h14M98 98h12M208 98h14M118 88h10M194 88h10', SEAM, 2)
  + line('M160 62V10', INK, 3) + fill('M161 11h34l-8 9 8 9h-34z', '#d8433a', edge(2)) + put(160, 120, 1.1, hole('#ffd98f') + fill('M-17 0v-24q0-8 4-12l-15 9V7z', WOOD, edge()) + fill('M17 0v-24q0-8-4-12l15 9V7z', WOOD, edge()))
  + ball(112, 46, 12, OURS, -1, 0.3) + ball(133, 58, 11, SUN, -1, 0.5) + ball(209, 46, 12, '#e0508f', 1, 0.3) + ball(187, 58, 11, '#5cc27a', 1, 0.5)
  + [[14, 84, 1.1], [34, 100, 1.25], [56, 82, 1], [72, 104, 1.1], [250, 82, 1], [262, 104, 1.25], [286, 88, 1.1], [306, 102, 1.2]].map((q) => torch(...q)).join('');
