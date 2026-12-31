// Her yasa kartının 160x96'lık küçük sahnesi. Yeni karta burada resim yazılmazsa test uyarır (test/art.test.js).
import { BLUE, FLOOR, FOE, GREEN, INK, LAMP, MEADOW, ORANGE, PALE, PAPER, PINK, PLANKS, PURPLE, RED, RIM, STAMP, SUN, ball, bomb, burst, clock, coin, crate, dizzy, drops, eyes, fill, flag, flare, frag, g, ghost, gun, head, lamp, letter, line, oval, puff, rider, rush, seal, shout, soldier, spot, squad, star, svg, swirl, sword, tent, tree, whirl } from './parts.js';
import { RACE } from './race.js';
import { DERBY } from './pitch.js';
import { EMANET } from './bag.js';
import { RIVALS } from './hunt.js';
import { hisarScenes } from './keep.js';
import { DIVAN_SCENES } from './table.js';
import { CEVIRME } from './patrol.js';
import { MODES } from '../modes.js';
import { ART } from '../parti/art.js';

const HALL = PLANKS + lamp(80, 62), ICE = '#bfe3f7', crown = (x, y, s = 1) => fill(`M${x - 13 * s} ${y}l-2-${15 * s} ${8 * s} ${7 * s} ${7 * s}-${11 * s} ${7 * s} ${11 * s} ${8 * s}-${7 * s}-2 ${15 * s}z`, SUN, `stroke="${INK}" stroke-width="1.6" stroke-linejoin="round"`);
const gone = (x, y, r, color = '#7d8894') => dizzy(x, y, r, color);
const tick = (x, y, color, r = 9) => line(`M${x - r} ${y - r}l6 6M${x + r} ${y - r}l-6 6M${x - r} ${y + r}l6-6M${x + r} ${y + r}l-6-6`, color, 3.6); // isabet işareti

// SUMO ile PvP'nin ortak kartları; yalnızca zemin ve çizgi rengi değişir
const both = (bg, ink) => ({
  dash: bg + spot(36, 46, 19, RED, 'opacity=".16"') + spot(62, 46, 20, RED, 'opacity=".34"') + rush(12, 47, ink) + g('m-dash', ball(98, 46, 22, RED)),
  swapped: bg + swirl(80, 47, 58, ink, 0.6) + g('m-bob', ball(56, 47, 19, RED, 1, -0.5)) + g('m-bob', ball(104, 47, 19, BLUE, -1, 0.5)),
  blasted: bg + g('m-pop2', burst(80, 46, 44, ORANGE) + burst(80, 46, 27, SUN)) + g('m-shake', dizzy(80, 44, 19, GREEN)) + line('M34 20l-9-7M126 20l9-7M30 70l-10 6M130 70l10 6', ink, 3),
  grow: bg + g('m-grow', spot(80, 46, 33, RED) + ghost(80, 46, 17, 'rgba(255,255,255,.75)') + eyes(80, 46, 33, 0, 1)) + line('M37 20l-9-8M123 20l9-8M37 72l-9 8M123 72l9 8', ink, 3.6) + head(27, 11, 222, ink, 7) + head(133, 11, 318, ink, 7) + head(27, 81, 138, ink, 7) + head(133, 81, 42, ink, 7),
  shrink: bg + ghost(94, 46, 33, ink) + rush(28, 48, ink) + g('m-dash', ball(94, 48, 13, BLUE)),
  swap: bg + g('m-over', ball(42, 48, 19, RED)) + g('m-under', ball(118, 48, 19, BLUE, -1)) + line('M50 22Q80 2 108 19', ink, 4) + head(111, 22, 42, ink, 8) + line('M110 74Q80 94 54 77', ink, 4) + head(50, 74, 218, ink, 8),
  bomb: bg + g('m-off', ball(114, 44, 20, GREEN, 1)) + line('M92 58h-12M94 66h-9', '#8d99a8', 3) + g('m-tick', bomb(48, 52)),
  reverse: bg + g('m-shake', whirl(80, 48, 24, PINK)) + line('M50 28H22M110 28h28', ink, 4) + head(19, 28, 180, ink, 8) + head(141, 28, 0, ink, 8) + line('M22 68h24M138 68h-24', '#d8433a', 4) + head(49, 68, 0, '#d8433a', 8) + head(111, 68, 180, '#d8433a', 8),
  decoy: bg + ball(54, 47, 22, ORANGE, 1) + g('m-split', `<g opacity=".55">${ball(108, 47, 22, ORANGE, -1)}</g>` + ghost(108, 47, 26, ink)),
  hide: bg + ghost(80, 48, 24, ink, 'opacity=".6"') + g('m-peek', eyes(80, 48, 24, 1, 0, `stroke="${INK}" stroke-width="1.5"`)),
});

export const SCENES = {
  klasik: {
    ...both(PAPER, STAMP),
    hit: PAPER + g('m-left', ball(50, 46, 21, RED)) + g('m-right', ball(118, 42, 21, BLUE, -1, -0.5)) + g('m-pop', burst(85, 42, 17)),
    still: PAPER + ball(54, 48, 21, BLUE, 0, 1) + clock(114, 38, 23, STAMP),
    edge: RIM + g('m-wobble', ball(101, 46, 20, ORANGE, 1, 0.6)) + drops(72, 20),
    kill: RIM + rush(24, 46, STAMP) + g('m-left', ball(80, 46, 20, RED, 1, 0.3)) + g('m-drop2', line('M118 40l8 5M116 52l9 5', INK, 3) + dizzy(142, 60, 12, BLUE)),
    leader: PAPER + star(28, 30, 9) + star(132, 30, 9) + star(140, 58, 6) + star(20, 58, 6) + g('m-bob', ball(80, 52, 23, PURPLE, 0, -1) + crown(80, 33, 1.1)),
    last: PAPER + g('m-sway', puff(80, 20, 14, '#aab7c2')) + line('M62 40l-3 8M80 42l-3 8M98 40l-3 8', '#5db7f2', 3, 'class="m-rain"') + ball(80, 64, 17, GREEN, 0, 1),
    struck: PAPER + ball(28, 46, 19, RED, 1) + g('m-pop', burst(58, 44, 15)) + g('m-right', dizzy(94, 47, 21, BLUE)) + g('m-orbit', star(76, 18, 6) + star(96, 13, 6) + star(115, 20, 6)),
    center: FLOOR + spot(108, 48, 38, 'none', `stroke="${STAMP}" stroke-width="3" stroke-dasharray="8 6"`) + spot(108, 48, 20, '#e4dcf8') + star(108, 48, 12, STAMP, 0) + g('m-enter', ball(38, 48, 19, ORANGE)) + line('M64 48h15', STAMP, 4) + head(84, 48, 0, STAMP, 8),
    betted: PAPER + `<g opacity=".5">${ball(34, 42, 18, '#aab7c2', 1, 0.2)}</g>` + ghost(34, 42, 21, INK) + ball(118, 50, 21, GREEN, -1, -0.6) + g('m-toss', coin(78, 20, 11)) + line('M54 24q8-9 14-8M90 15q14 1 20 9', INK, 2.4, 'stroke-dasharray="4 5"'),
    pull: PAPER + [34, 25].map((r) => `<circle cx="80" cy="44" r="${r}" fill="none" stroke="${STAMP}" stroke-width="2.4" stroke-dasharray="6 6" class="m-in"/>`).join('') + g('m-from-l', ball(20, 28, 12, BLUE, 1, 0.4)) + g('m-from-r', ball(141, 24, 12, GREEN, -1, 0.4)) + g('m-from-r', ball(132, 68, 12, ORANGE, -1, -0.4)) + line('M37 34l8 3M124 32l-8 4M116 62l-7-5', INK, 3) + ball(80, 44, 18, RED, 0, -1),
    ice: FLOOR + oval(80, 60, 74, 30, ICE, 'stroke="#7cc3ea" stroke-width="2.5"') + line('M24 60q18-9 34 0t30 0', '#7cc3ea', 3) + star(132, 58, 5, '#fff', 0) + star(38, 74, 4, '#fff', 0) + g('m-slide', `<g transform="rotate(14 98 42)">${ball(98, 42, 21, PINK, 1, 0.4)}</g>`) + line('M60 26h13M54 36h15', '#7cc3ea', 3),
    rope: PAPER + line('M42 48q18 22 38 2t38-2', '#a6762b', 6) + line('M42 48q18 22 38 2t38-2', '#d9b25c', 3, 'stroke-dasharray="5 5"') + g('m-left', ball(34, 44, 19, RED)) + g('m-right', ball(126, 44, 19, GREEN, -1)) + spot(80, 50, 6, '#a6762b', `stroke="${INK}" stroke-width="1.4"`),
    trail: FLOOR + line('M-4 74Q34 82 54 56T112 44', '#7cc3ea', 24) + line('M-4 74Q34 82 54 56T112 44', ICE, 18) + star(28, 70, 5, '#fff', 0) + star(66, 52, 4, '#fff', 0) + g('m-bob', ball(118, 42, 20, BLUE, 1, -0.3)),
    shield: PAPER + g('m-tick', spot(56, 46, 30, 'rgba(248,220,107,.35)', 'stroke="#d9a21e" stroke-width="4"')) + ball(56, 46, 20, PURPLE) + g('m-bounce', ball(124, 40, 16, ORANGE, 1, -0.4)) + line('M106 58q-14 0-14-12t16-12', INK, 3.4) + head(110, 34, -8, INK, 7),
  },

  pvp: {
    ...both(HALL, PALE),
    reload: PLANKS + lamp(74) + g('m-tilt', ball(62, 48, 21, ORANGE) + gun(78, 50, '#9aa6b4', 30)) + g('m-drop', `<rect x="84" y="64" width="10" height="17" rx="1.5" fill="${LAMP}" stroke="${INK}" stroke-width="1.5"/>`) + line('M126 18a14 14 0 1 1-13 8', PALE, 4) + head(127, 18, 185, PALE, 8),
    shot: PLANKS + lamp(104) + line('M4 46h44', '#ffe9a8', 3, 'stroke-dasharray="12 8" class="m-flow"') + g('m-shake', ball(108, 48, 22, BLUE, -1, 0.2)) + g('m-pop', burst(82, 46, 15, '#ff7a55')) + fill('M52 41h14l7 5-7 5H52z', LAMP, `stroke="${INK}" stroke-width="1.2"`),
    hitter: PLANKS + lamp(42) + g('m-tilt', gun(56, 48, '#9aa6b4', 24) + ball(42, 46, 20, ORANGE)) + g('m-pop', flare(81, 48)) + ball(128, 46, 18, '#8a35d1', -1) + g('m-tick', tick(128, 46, '#fff', 21)),
    kill: PLANKS + lamp(42) + gun(54, 42, '#9aa6b4', 24) + ball(40, 40, 20, ORANGE, 1, 0.3) + oval(122, 74, 26, 7, 'rgba(0,0,0,.4)') + g('m-topple', `<g transform="rotate(28 122 58)">${gone(122, 58, 18)}</g>`) + g('m-tick', tick(122, 26, '#ff5a4d')),
    dash: PLANKS + lamp(98) + spot(36, 46, 19, RED, 'opacity=".22"') + spot(62, 46, 20, RED, 'opacity=".42"') + rush(12, 47, PALE) + g('m-dash', ball(98, 46, 22, RED)),
    still: PLANKS + lamp(58) + ball(58, 54, 21, BLUE, 0, 1) + clock(116, 40),
    thrower: PLANKS + lamp(40) + ball(40, 56, 21, GREEN, 1, -0.7) + line('M58 38Q92 4 128 42', '#ffe9a8', 3, 'stroke-dasharray="5 7"') + g('m-toss', frag(102, 28, 13)) + ghost(134, 66, 14, '#ff5a4d'),
    hurt: PLANKS + lamp(80) + g('m-wobble', ball(80, 42, 22, GREEN, -1, 1) + `<g transform="rotate(-24 84 27)"><rect x="70" y="22" width="28" height="9" rx="2" fill="#f3e3cf" stroke="${INK}" stroke-width="1.2"/><rect x="80" y="23.5" width="8" height="6" fill="#e2b48e"/></g>`) + `<rect x="46" y="76" width="68" height="11" rx="2" fill="#0a0e14" stroke="${PALE}" stroke-width="2"/><rect x="48.5" y="78.5" width="17" height="6" fill="#ff5a4d" class="m-blink"/>`,
    rich: PLANKS + lamp(64) + g('m-bob', ball(62, 46, 22, PURPLE, 1, 0.5)) + [[112, 78], [112, 70], [112, 62], [112, 54], [136, 78], [136, 70]].map(([x, y]) => oval(x, y, 12, 5, SUN, `stroke="${INK}" stroke-width="1.4"`)).join('') + g('m-toss', coin(112, 30, 10)),
    alone: PLANKS + lamp(80, 40) + [[22, 40], [138, 40], [34, 74], [126, 74]].map(([x, y]) => ghost(x, y, 13, '#7d8894')).join('') + ball(80, 54, 21, ORANGE, -1, -0.2) + drops(100, 34),
    arms: HALL + g('m-tilt', ball(30, 58, 18, RED, 1, -0.3)) + g('m-tilt', ball(130, 58, 18, BLUE, -1, -0.3)) + g('m-cross2', `<g transform="rotate(-12 64 30)">${gun(48, 30, '#c5ced8', 32)}${fill('M54 34h8l-2 9h-7z', '#8794a3')}</g>`) + g('m-cross3', `<g transform="rotate(12 98 62)">${gun(80, 62, '#a5744a', 36)}${fill('M86 66h8l-2 9h-7z', '#8794a3')}</g>`) + line('M52 52q28-16 56-8', PALE, 3.4) + head(111, 46, 24, PALE, 7),
    smoke: HALL + g('m-sway', [[50, 58, 22], [110, 58, 22], [80, 40, 26], [80, 66, 24]].map(([x, y, r]) => spot(x, y, r, '#aeb8c2')).join('') + [[62, 48, 17], [98, 50, 17], [80, 60, 18]].map(([x, y, r]) => spot(x, y, r, '#cdd5dc')).join('')) + g('m-peek', eyes(80, 52, 22, 1, 0)) + `<rect x="24" y="76" width="14" height="10" rx="2" fill="#8794a3" stroke="${INK}" stroke-width="1.4"/>`,
    jam: PLANKS + lamp(60) + g('m-shake', ball(40, 48, 21, PINK, 1, 0.3) + gun(56, 48, '#7d8894', 40) + fill('M66 52h11l-3 13h-10z', '#5b6672', `stroke="${INK}" stroke-width="1"`)) + puff(106, 34, 8, '#8d99a8') + line('M116 38l24 24M140 38l-24 24', '#ff5a4d', 7),
    reveal: PLANKS + [20, 32, 45].map((r, i) => `<circle cx="104" cy="48" r="${r}" fill="none" stroke="#ff5a4d" stroke-width="${4 - i}" opacity="${0.9 - i * 0.28}" class="m-ping" style="animation-delay:${i * 0.18}s"/>`).join('') + ball(104, 48, 17, PINK, -1) + crate(30, 24, 48) + fill('M96 6h16l-8 13z', '#ff5a4d'),
    shield: HALL + g('m-tick', spot(62, 48, 32, 'rgba(255,198,92,.22)', `stroke="${LAMP}" stroke-width="4"`)) + ball(62, 48, 20, PURPLE) + line('M150 20L98 40L148 62', '#ffe9a8', 3.4, 'stroke-dasharray="9 7" class="m-flow"') + burst(98, 40, 9, LAMP) + head(150, 63, 24, '#ffe9a8', 8),
    bounce: PLANKS + `<rect width="160" height="14" fill="#7a5f42"/><rect y="12" width="160" height="5" fill="#120e0a"/>` + line('M58 64L98 17L142 66', '#ffe9a8', 3.6, 'stroke-dasharray="9 7" class="m-flow"') + burst(98, 19, 10, LAMP) + head(142, 66, 48, '#ffe9a8', 8) + `<g transform="rotate(-50 38 70)">${gun(52, 70)}</g>` + ball(38, 70, 18, ORANGE, 1, -1),
  },

  ferman: {
    courier: MEADOW + rider(58, 36) + g('m-letter', letter(122, 58, 14)) + line('M116 6L74 30', '#5b3a1c', 3) + head(72, 31, 150, PALE, 6) + line('M112 3l8 3-3 7', '#f7f2e6', 2.6),
    order: MEADOW + squad(48, 54, PURPLE, 1, 3, 2) + g('m-hop', letter(108, 34, -8)) + line('M84 60h52M84 70h40', '#7a5530', 3, 'stroke-dasharray="6 5"') + shout(140, 20, '#1f7a2e'),
    rout: MEADOW + flag(80, 66, PURPLE, 18) + g('m-run-l', soldier(44, 28, PURPLE, -1, 10, false) + soldier(34, 66, PURPLE, -1, 10, false)) + g('m-run-r', soldier(120, 30, PURPLE, 1, 10, false) + soldier(122, 72, PURPLE, 1, 10, false)) + line('M62 32l9 4M58 64l9-3M104 34l-9 4M104 68l-9-4', INK, 3) + drops(48, 13),
    rally: MEADOW + g('m-hop', flag(80, 62, PURPLE, 50)) + squad(44, 62, PURPLE, 1, 2, 2, false) + squad(118, 62, PURPLE, -1, 2, 2, false) + line('M18 34V16M142 34V16', '#1f7a2e', 5) + head(18, 14, 270, '#1f7a2e', 9) + head(142, 14, 270, '#1f7a2e', 9),
    water: MEADOW + fill('M58-4Q78 24 64 48T74 100H132Q116 72 126 48T116-4z', '#1d4a9a', 'stroke="#e6b53a" stroke-width="3"') + line('M76 22q8-6 16 0t16 0M74 74q8-6 16 0t16 0', '#7fb0ee', 3) + squad(34, 48, PURPLE, 1, 3, 1) + g('m-hop', squad(88, 48, PURPLE, 1, 2, 1)) + fill('M72 50q8-6 16 0t16 0v8q-8-6-16 0t-16 0zM72 66q8-6 16 0t16 0v6q-8-6-16 0t-16 0z', '#3f74c9'),
    wood: MEADOW + tree(76, 48, 1.1) + tree(126, 46, 1.1, '#3f8a48') + g('m-enter', squad(38, 62, PURPLE, 1, 2, 2)) + tree(100, 72, 1.25, '#5da85a') + tree(140, 90, 1.2) + g('m-peek', eyes(100, 52, 11, 1, 0)),
    hill: MEADOW + [[80, 92, 66, '#e58a78'], [46, 98, 40, '#efa08c'], [118, 98, 42, '#efa08c']].map(([x, y, r, c]) => [1, 0.76, 0.52].map((k, i) => oval(x, y, r * k, r * 0.72 * k, i % 2 ? '#f7c0ae' : c, `stroke="${INK}" stroke-width="${i ? 0.8 : 1.6}"`)).join('')).join('') + g('m-hop', squad(76, 28, PURPLE, 1, 2, 3)) + flag(120, 46, PURPLE, 28),
    seal: MEADOW + seal(92, 54, 56) + g('m-enter', squad(58, 46, PURPLE, 1, 3, 2)) + line('M104 54h20', '#c8402f', 4) + head(128, 54, 0, '#c8402f', 8),
    arrive: MEADOW + line('M8 80Q34 82 44 58T92 46', '#7a5530', 4, 'stroke-dasharray="8 7"') + g('m-hop', squad(108, 48, PURPLE, 1, 3, 2, false)) + flag(138, 58, '#1f7a2e', 40) + oval(138, 60, 9, 3.4, 'rgba(36,28,43,.35)'),
    half: MEADOW + squad(52, 48, PURPLE, 1, 3, 2, false) + [[98, 32], [115, 32], [98, 48], [115, 48], [98, 64], [115, 64]].map(([x, y]) => ghost(x, y, 8.5, '#5b4650', 'class="m-blink"')).join('') + line('M80 14l-6 16 9 12-10 14 8 12-5 14', FOE, 4),
    flank: MEADOW + g('m-enter', squad(28, 48, FOE, 1, 2, 1)) + g('m-pop', burst(66, 48, 14)) + g('m-shake', squad(102, 48, PURPLE, 1, 3, 2)) + shout(80, 10),
    fight: MEADOW + soldier(26, 52, PURPLE, 1, 13, false) + soldier(134, 52, FOE, -1, 13, false) + g('m-clash-l', sword(66, 58, 34)) + g('m-clash-r', sword(94, 58, -34)) + g('m-pop', burst(80, 32, 13)),
    shelled: MEADOW + g('m-pop2', burst(80, 58, 38, ORANGE) + burst(80, 58, 22, SUN)) + g('m-fly', soldier(42, 26, PURPLE, -1, 9, false, -1) + soldier(80, 16, PURPLE, 1, 9, false, -1) + soldier(118, 28, PURPLE, 1, 9, false, -1)) + line('M54 40l-5-6M80 34v-7M106 42l5-6', INK, 3),
    swapped: MEADOW + swirl(80, 48, 62, INK, 0.58) + g('m-bob', squad(54, 48, PURPLE, 1, 2, 2, false)) + g('m-bob', squad(106, 48, FOE, -1, 2, 2, false)),
    haste: MEADOW + line('M8 34h28M2 50h32M10 66h26', '#fff', 4) + puff(48, 76, 6) + puff(30, 80, 4.5) + g('m-dash', squad(98, 48, PURPLE, 1, 3, 3)),
    ice: MEADOW + squad(78, 48, PURPLE, 1, 3, 3, false) + g('m-tick', fill('M38 18l74-6 12 12-2 56-76 4-12-10z', ICE, 'opacity=".62" stroke="#5aa7d6" stroke-width="3" stroke-linejoin="round"') + line('M52 30l12-10M54 46l26-22M104 74l12-10', '#fff', 4)) + star(26, 26, 7, '#fff') + star(136, 74, 6, '#fff'),
    defect: MEADOW + '<path d="M80 0H160V96H80Z" fill="#e2463b" opacity=".2"/><path d="M80 0V96" stroke="#fff" stroke-width="3" stroke-dasharray="7 6"/>' + g('m-cross', squad(40, 56, PURPLE, 1, 3, 1) + flag(24, 50, PURPLE, 26)) + line('M60 34Q82 14 104 30', INK, 4) + head(108, 33, 42, INK, 8) + squad(122, 58, FOE, 1, 3, 1) + flag(140, 50, FOE, 26),
    swap: MEADOW + g('m-over', squad(38, 50, PURPLE, 1, 3, 2, false)) + g('m-under', squad(122, 50, FOE, -1, 3, 2, false)) + line('M56 20Q80 6 104 18', INK, 4) + head(107, 21, 42, INK, 8) + line('M104 80Q80 94 58 82', INK, 4) + head(54, 79, 218, INK, 8),
    shell: MEADOW + `<ellipse cx="86" cy="76" rx="36" ry="11" fill="rgba(36,28,43,.3)" class="m-in"/>` + squad(84, 66, FOE, -1, 2, 3) + g('m-fall', line('M118 4l-14 12M130 10l-16 15M108 0l-8 8', '#fff', 3) + spot(94, 31, 13, INK) + spot(89, 26, 3.6, '#5b6675')),
    grow: MEADOW + squad(48, 48, PURPLE, 1, 3, 2) + g('m-join', squad(118, 48, '#a98bf0', 1, 3, 1)) + line('M84 48h15M91.5 40.5v15', '#fff', 8) + line('M84 48h15M91.5 40.5v15', '#1f7a2e', 5),
    panic: MEADOW + puff(126, 70, 7) + puff(142, 76, 5) + g('m-shake', soldier(40, 40, PURPLE, -1, 12, false) + soldier(72, 64, PURPLE, -1, 12, false) + soldier(98, 34, PURPLE, -1, 12, false)) + drops(52, 19) + drops(112, 14) + shout(20, 14) + shout(66, 12),
    veil: MEADOW + [0, 1, 2].flatMap((i) => [0, 1].map((k) => ghost(66 + k * 28, 22 + i * 26, 11, '#5b4650', 'opacity=".55"') + eyes(66 + k * 28, 23 + i * 26, 11, 1, 0, `stroke="${INK}" stroke-width="1"`))).join('') + g('m-sway', fill('M-10 62q24-14 48 0t48 0 48 0 48 0v36H-10z', '#fff', 'opacity=".45"')),
    rage: MEADOW + g('m-tick', fill('M30 82Q22 44 46 22q0 14 10 18Q58 12 82 4q-4 18 10 28 10-6 10-18 30 24 24 68z', ORANGE, `stroke="${INK}" stroke-width="1.6"`) + fill('M48 82q-6-24 12-38 2 10 10 14 4-14 14-20 4 14 14 20 4-4 5-10 14 14 8 34z', SUN)) + squad(78, 62, PURPLE, 1, 2, 3) + line('M66 47l9 4M88 47l-9 4', INK, 2.4) + sword(136, 40, 24),
    retreat: MEADOW + tent(34, 76) + g('m-back', squad(118, 56, PURPLE, -1, 3, 2, false)) + line('M94 26Q76 12 58 26', INK, 4) + head(55, 29, 138, INK, 8) + puff(146, 80, 5),
    wall: MEADOW + squad(42, 48, PURPLE, 1, 3, 2) + g('m-rise', [0, 1, 2, 3].map((i) => fill(`M${96 + (i % 2) * 6} ${6 + i * 20}h8l5 7v14l-5 3h-8l-5-3v-14z`, i % 2 ? '#a87443' : '#8b5a33', `stroke="${INK}" stroke-width="1.6"`)).join('') + line('M90 16l28 60M118 16L90 76', '#5b3a1c', 4)) + line('M150 48h-16', FOE, 4) + head(131, 48, 180, FOE, 8),
    jump: MEADOW + seal(104, 60, 44) + line('M22 74Q40 10 92 24', '#fff', 4, 'stroke-dasharray="4 8"') + ghost(22, 76, 11, '#5b4650') + g('m-land', fill('M84 0h40l10 62H74z', '#fff', 'opacity=".5"') + squad(104, 46, PURPLE, 1, 2, 2, false) + star(74, 30, 6) + star(136, 34, 6) + star(140, 60, 4)),
  },

  durak: RACE,
  yol: {}, // bu modda yasa yok
  derbi: DERBY,
};
const { alone, ...arena } = SCENES.pvp, { rich, ...street } = arena; // EMANET'te tek kalan yok, çantanın iki kartı var; HASIMLAR'da para da yok
SCENES.emanet = { ...arena, ...EMANET };
SCENES.hasimlar = { ...street, ...RIVALS };
SCENES.hisar = hisarScenes(SCENES.ferman);
SCENES.divan = DIVAN_SCENES;
SCENES.cevirme = CEVIRME;
for (const [id, art] of Object.entries(ART)) SCENES[id] = Object.fromEntries(Object.entries(art.SCENES).filter(([k]) => k in MODES[id].who || k in MODES[id].what)); // ortak resimlerden kullanılanlar

const BLANK = `<rect width="160" height="96" fill="#fdfaf0"/>${line('M26 34h70M26 50h54M26 66h36', '#b9c2c0', 4)}${fill('M150 6Q104 16 88 66l-6 22 6-4 6-16Q134 58 150 6z', STAMP, `stroke="${INK}" stroke-width="1.6"`)}${line('M140 18Q108 40 92 72', '#fff', 1.6)}`;
const SECRET = `<rect width="160" height="96" fill="#12161d"/><rect x="0" y="22" width="160" height="52" fill="#05070a"/><text x="80" y="66" text-anchor="middle" font-family="Barlow Condensed, sans-serif" font-weight="800" font-size="56" fill="#e8edf0">?</text>`;

export const scene = (mode, id) => svg(`${mode}/${id}`, '0 0 160 96', 'scene', () => SCENES[mode][id]);
export const secret = () => svg('secret', '0 0 160 96', 'scene', () => SECRET); // karalanmış
// Bir yasanın iki resmi yan yana: kim, ne olur. Karalanan soru işareti, elle yazılan boş kâğıt olur
export function strip(rule, mode) {
  const box = document.createElement('div');
  box.className = 'strip';
  if (rule.custom) box.append(svg('blank', '0 0 160 96', 'scene', () => BLANK));
  else box.append(rule.who ? scene(mode, rule.who) : secret(), rule.what ? scene(mode, rule.what) : '');
  return box;
}
