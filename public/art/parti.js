// Parti oyunlarında ortak etkilerin kart resimleri. bg: oyunun zemini (160x96), hex: topun rengi, ink: çizgi rengi
import { BLUE, GREEN, INK, ORANGE, PINK, PURPLE, RED, SUN, ball, burst, coin, dizzy, drops, eyes, fill, g, ghost, head, line, oval, puff, rush, spot, star, swirl, whirl } from './parts.js';

export const ICE = '#bfe3f7';
export const cube = (x, y, s) => `<rect x="${x - s}" y="${y - s}" width="${s * 2}" height="${s * 2}" rx="6" fill="rgba(170,220,250,.62)" stroke="#eaf8ff" stroke-width="3"/>` + line(`M${x - s + 7} ${y - s + 16}l9-9M${x - s + 8} ${y - s + 28}l20-20`, '#fff', 2.4);
export const common = (bg, ink = INK) => ({
  hizli: bg + spot(36, 48, 18, RED, 'opacity=".2"') + spot(62, 48, 19, RED, 'opacity=".4"') + rush(10, 48, ink) + g('m-dash', ball(100, 48, 21, RED)),
  yavas: bg + line('M20 74h118', '#8bbf6a', 10) + line('M34 78v8M70 78v10M110 78v7', '#6a9a4c', 5) + g('m-wobble', ball(80, 52, 22, GREEN, 1, 0.6)) + drops(110, 30),
  don: bg + g('m-shake', ball(80, 50, 22, BLUE)) + cube(80, 50, 29) + star(30, 26, 6, '#fff') + star(134, 70, 5, '#fff'),
  ters: bg + g('m-shake', whirl(80, 48, 24, PINK)) + line('M50 28H22M110 28h28', ink, 4) + head(19, 28, 180, ink, 8) + head(141, 28, 0, ink, 8) + line('M22 68h24M138 68h-24', '#d8433a', 4) + head(49, 68, 0, '#d8433a', 8) + head(111, 68, 180, '#d8433a', 8),
  kay: bg + oval(80, 70, 70, 20, ICE, 'stroke="#7cc3ea" stroke-width="2.5"') + line('M30 70q16-8 30 0t30 0 30 0', '#7cc3ea', 3) + g('m-slide', `<g transform="rotate(16 92 44)">${ball(92, 44, 21, PINK, 1, -0.4)}</g>`),
  dev: bg + g('m-grow', spot(80, 48, 34, RED, `stroke="${INK}" stroke-width="2"`) + ghost(80, 48, 17, 'rgba(255,255,255,.75)') + eyes(80, 48, 34, 0, 1)) + line('M36 20l-9-8M124 20l9-8M36 76l-9 8M124 76l9 8', ink, 3.6),
  cuce: bg + ghost(92, 46, 32, ink) + rush(26, 48, ink) + g('m-dash', ball(92, 50, 12, BLUE)),
  takas: bg + swirl(80, 47, 58, ink, 0.6) + g('m-bob', ball(54, 47, 19, RED, 1, -0.5)) + g('m-bob', ball(106, 47, 19, BLUE, -1, 0.5)),
  puan: bg + g('m-bob', ball(58, 54, 22, PURPLE, 1, -0.6)) + g('m-toss', coin(108, 36, 17)) + line('M108 66v18M99 75h18', ink, 5),
  ver: bg + ball(40, 50, 20, ORANGE, 1) + ball(126, 56, 16, BLUE, -1) + g('m-toss', coin(82, 26, 13)) + line('M60 38Q82 14 108 38', ink, 2.6, 'stroke-dasharray="4 6"') + head(111, 42, 60, ink, 7),
  onde: bg + star(28, 28, 9) + star(132, 28, 9) + star(140, 60, 6) + g('m-bob', ball(80, 56, 23, PURPLE, 0, -1) + fill('M66 36l-3-17 10 8 7-12 7 12 10-8-3 17z', SUN, `stroke="${INK}" stroke-width="2" stroke-linejoin="round"`)),
  duran: bg + ball(58, 52, 22, BLUE, 0, 1) + spot(116, 40, 21, '#fff', `stroke="${ink}" stroke-width="4"`) + g('m-tick', line('M116 40V27M116 40l9 6', INK, 3.4)),
  carpan: bg + g('m-left', ball(50, 50, 21, RED)) + g('m-right', ball(116, 46, 21, BLUE, -1, -0.4)) + g('m-pop', burst(84, 46, 17)),
  dusen: bg + g('m-drop2', dizzy(88, 58, 20, ORANGE)) + line('M70 14v16M88 8v20M106 14v16', ink, 3.4) + puff(60, 82, 7) + puff(116, 84, 6),
});
