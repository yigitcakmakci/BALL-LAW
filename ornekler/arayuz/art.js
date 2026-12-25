// Kart, silah ve mod resimleri. Hepsi 160x96'lık küçük sahnelerdir, oyundaki toplarla çizilir.
// Hareketli parçaların sınıfı m- ile başlar; yalnızca kart seçilince ya da üstüne gelince oynarlar.
const INK = '#1c2430', RED = '#e0312f', BLUE = '#1768d8', ORANGE = '#f07d00', GREEN = '#1f9640', PURPLE = '#7448e0', FOE = '#e2463b', SUN = '#f8dc6b';
const g = (cls, body, at = '') => `<g${at ? ` transform="${at}"` : ''}><g class="${cls}">${body}</g></g>`;
const line = (d, stroke = INK, w = 3, more = '') => `<path d="${d}" fill="none" stroke="${stroke}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" ${more}/>`;
const fill = (d, color, more = '') => `<path d="${d}" fill="${color}" ${more}/>`;
const spot = (x, y, r, color, more = '') => `<circle cx="${x}" cy="${y}" r="${r}" fill="${color}" ${more}/>`;

export function eyes(x, y, r, dx = 1, dy = 0, line = '') {
  const e = r * 0.31, n = Math.hypot(dx, dy) || 1, ux = dx / n, uy = dy / n;
  return [-1, 1].map((s) => { const cx = x + s * r * 0.37 + ux * r * 0.22, cy = y - r * 0.12 + uy * r * 0.22; return spot(cx, cy, e, '#fff', line) + spot(cx + ux * e * 0.45, cy + uy * e * 0.45, e * 0.52, INK); }).join('');
}
export const ball = (x, y, r, color, dx = 1, dy = 0, more = '') => `<ellipse cx="${x}" cy="${y + r * 0.34}" rx="${r}" ry="${r * 0.9}" fill="rgba(28,36,48,.22)"/>${spot(x, y, r, color, more)}${eyes(x, y, r, dx, dy)}`;

// --- zeminler ---------------------------------------------------------------------

const PAPER = `<rect width="160" height="96" fill="#f6f8f7"/>${line('M-10 84Q80 60 170 84', '#4b2ba0', 1.6)}${line('M-10 91Q80 67 170 91', '#d9b25c', 7)}<path d="M-10 95Q80 71 170 95V120H-10Z" fill="#23896a"/>`;
const RIM = `<rect width="160" height="96" fill="#23896a"/><circle cx="20" cy="48" r="104" fill="#a6762b"/><circle cx="20" cy="46" r="102" fill="#ddb765"/><circle cx="20" cy="46" r="95" fill="#f6f8f7"/>${line('M85 -20A82 82 0 0 1 85 112', '#b92525', 2.4, 'stroke-dasharray="7 6"')}`;
const PLANKS = `<rect width="160" height="96" fill="#1b202a"/>${[0, 24, 48, 72].map((y, i) => line(`M0 ${y}H160M${40 + i * 31 % 90} ${y}v24`, '#262d39', 1.5)).join('')}`;
const LAMP = (x, w = 58) => `<path d="M${x - 9} 0H${x + 9}L${x + w} 96H${x - w}Z" fill="#ffc65c" opacity=".2"/><rect x="${x - 10}" width="20" height="4" rx="1" fill="#ffc65c"/>`;
const crate = (x, y, s) => `<rect x="${x}" y="${y}" width="${s}" height="${s}" fill="#7a5f42" stroke="#120e0a" stroke-width="2"/><path d="M${x} ${y}h${s}v${s * 0.14}h-${s}z" fill="#a88a63"/><rect x="${x + s * 0.4}" y="${y + s * 0.14}" width="${s * 0.2}" height="${s * 0.86}" fill="#977850"/>`;
const tulip = (x, y, c = '#d33a2c') => line(`M${x} ${y}v7`, '#3f7a35', 1.6) + fill(`M${x - 3.4} ${y - 6}l3.4 3 3.4-3v5a3.4 3 0 0 1-6.8 0z`, c, 'stroke="#241c2b" stroke-width=".8"');
const MEADOW = `<rect width="160" height="96" fill="#b4d27c"/><ellipse cx="34" cy="20" rx="46" ry="13" fill="#c9e092"/><ellipse cx="126" cy="74" rx="52" ry="15" fill="#a3c46b"/>${tulip(12, 30)}${tulip(149, 24, '#f7f2e6')}${tulip(144, 86)}${tulip(20, 84, '#f7f2e6')}`;

// --- küçük parçalar -----------------------------------------------------------------

const burst = (x, y, r, color = SUN) => { let d = ''; for (let i = 0; i < 16; i++) { const a = i * Math.PI / 8 - 0.2, q = i % 2 ? r * 0.52 : r; d += `${i ? 'L' : 'M'}${(x + Math.cos(a) * q).toFixed(1)} ${(y + Math.sin(a) * q).toFixed(1)}`; } return fill(`${d}Z`, color, `stroke="${INK}" stroke-width="2" stroke-linejoin="round"`); };
const head = (x, y, a, color, s = 6) => `<path transform="translate(${x} ${y}) rotate(${a})" d="M${s} 0L-${s * 0.7} ${s * 0.85}V-${s * 0.85}Z" fill="${color}"/>`;
const gun = (x, y, color = '#9aa6b4', l = 20) => `<rect x="${x}" y="${y - 4.5}" width="${l}" height="9" rx="1.5" fill="${color}" stroke="${INK}" stroke-width="1"/>`;
const soldier = (x, y, color, dx = 1, r = 8.5, arm = true) => `${arm ? line(`M${x + dx * 3} ${y + 3}h${dx * 17}`, '#7a5530', 2) + head(x + dx * 21, y + 3, dx > 0 ? 0 : 180, '#f7f2e6', 4) : ''}${spot(x, y, r, color, `stroke="${INK}" stroke-width="1.3"`)}${eyes(x, y + 1, r, dx, 0)}<path d="M${x - r - 1} ${y - 1.5}a${r + 1} ${r + 1} 0 0 1 ${2 * r + 2} 0z" fill="#a9b1bd" stroke="${INK}" stroke-width="1.3"/>`;
const squad = (x, y, color, dx = 1, rows = 3, cols = 2) => { let out = ''; for (let i = 0; i < rows; i++) for (let k = 0; k < cols; k++) out += soldier(x + (k - (cols - 1) / 2) * 17, y + (i - (rows - 1) / 2) * 16, color, dx, 8.5, k === (dx > 0 ? cols - 1 : 0)); return out; };
const flag = (x, y, color, h = 22) => line(`M${x} ${y}v-${h}`, INK, 2) + fill(`M${x} ${y - h}l15 5-15 5z`, color, `stroke="${INK}" stroke-width="1.2"`);
const puff = (x, y, r) => [[0, 0, 1], [-0.8, 0.3, 0.7], [0.85, 0.25, 0.75]].map(([a, b, k]) => spot(x + a * r, y + b * r, r * k, '#f1e6c8', `stroke="${INK}" stroke-width="1"`)).join('');
const seal = (x, y, r) => `<ellipse cx="${x}" cy="${y}" rx="${r}" ry="${r * 0.72}" fill="#1d4a9a" stroke="#e6b53a" stroke-width="3"/><ellipse cx="${x}" cy="${y}" rx="${r * 0.72}" ry="${r * 0.5}" fill="#fbf1d8" stroke="#e6b53a" stroke-width="1.5"/>`;

// --- kart sahneleri: [zemin, resim] ----------------------------------------------------

const SCENES = {
  klasik: {
    dash: [PAPER, spot(36, 46, 19, RED, 'opacity=".14"') + spot(62, 46, 20, RED, 'opacity=".3"') + line('M10 34h26M4 47h28M12 60h24', '#4b2ba0', 3.4) + g('m-dash', ball(98, 46, 22, RED))],
    hit: [PAPER, g('m-left', ball(50, 46, 21, RED)) + g('m-right', ball(118, 42, 21, BLUE, -1, -0.5)) + g('m-pop', burst(85, 42, 17))],
    edge: [RIM, g('m-wobble', ball(101, 46, 20, ORANGE, 1, 0.6)) + fill('M72 20q5 7 0 9q-5-2 0-9zM80 9q5 7 0 9q-5-2 0-9z', '#5db7f2', `stroke="${INK}" stroke-width="1"`)],
    pull: [PAPER, [34, 25].map((r) => `<circle cx="80" cy="44" r="${r}" fill="none" stroke="#4b2ba0" stroke-width="2.4" stroke-dasharray="6 6" class="m-in"/>`).join('') + g('m-from-l', ball(20, 28, 12, BLUE, 1, 0.4)) + g('m-from-r', ball(141, 24, 12, GREEN, -1, 0.4)) + g('m-from-r', ball(132, 68, 12, ORANGE, -1, -0.4)) + line('M37 34l8 3M124 32l-8 4M116 62l-7-5', INK, 3) + ball(80, 44, 18, RED, 0, -1)],
    swap: [PAPER, g('m-over', ball(42, 50, 19, RED)) + g('m-under', ball(118, 50, 19, BLUE, -1)) + line('M50 24Q80 4 108 21', '#4b2ba0', 4) + head(111, 24, 42, '#4b2ba0', 8) + line('M110 74Q80 92 54 77', '#4b2ba0', 4) + head(50, 74, 218, '#4b2ba0', 8)],
    bomb: [PAPER, g('m-off', ball(114, 42, 20, GREEN, 1)) + line('M92 58h-12M94 66h-9', '#8d99a8', 3) + g('m-tick', spot(48, 52, 17, INK) + spot(42, 46, 4, '#5b6675') + `<rect x="55" y="32" width="9" height="8" transform="rotate(35 59 36)" fill="${INK}"/>` + line('M62 33q8-9 14-3', '#a6762b', 3) + burst(78, 29, 8, ORANGE))],
  },
  pvp: {
    reload: [PLANKS + LAMP(74), g('m-tilt', ball(62, 48, 21, ORANGE) + gun(78, 50, '#9aa6b4', 30)) + g('m-drop', `<rect x="84" y="64" width="10" height="17" rx="1.5" fill="#ffc65c" stroke="${INK}" stroke-width="1.5"/>`) + line('M126 18a14 14 0 1 1-13 8', '#e8edf0', 4) + head(127, 18, 185, '#e8edf0', 8)],
    still: [PLANKS + LAMP(58), ball(58, 54, 21, BLUE, 0, 1) + `<circle cx="116" cy="40" r="23" fill="#e8edf0" stroke="#a98bf5" stroke-width="4"/>` + [0, 1, 2, 3].map((k) => `<rect x="115" y="21" width="2.4" height="5" fill="${INK}" transform="rotate(${k * 90} 116 40)"/>`).join('') + g('m-hand', line('M116 40V25', INK, 3.4)) + line('M116 40h9', '#d8433a', 3.4) + spot(116, 40, 3, INK)],
    hurt: [PLANKS + LAMP(80), g('m-wobble', ball(80, 42, 22, GREEN, -1, 1) + `<g transform="rotate(-24 84 27)"><rect x="70" y="22" width="28" height="9" rx="2" fill="#f3e3cf" stroke="${INK}" stroke-width="1.2"/><rect x="80" y="23.5" width="8" height="6" fill="#e2b48e"/></g>`) + `<rect x="46" y="76" width="68" height="11" rx="2" fill="#0a0e14" stroke="#e8edf0" stroke-width="2"/><rect x="48.5" y="78.5" width="17" height="6" fill="#ff5a4d" class="m-blink"/>`],
    reveal: [PLANKS, [20, 32, 45].map((r, i) => `<circle cx="104" cy="48" r="${r}" fill="none" stroke="#ff5a4d" stroke-width="${4 - i}" opacity="${0.9 - i * 0.28}" class="m-ping" style="animation-delay:${i * 0.18}s"/>`).join('') + ball(104, 48, 17, '#ee4a97', -1) + crate(30, 24, 48) + `<path d="M104 8l8 13h-16z" fill="#ff5a4d" transform="rotate(180 104 14)"/>`],
    hide: [PLANKS + LAMP(80, 66), `<circle cx="80" cy="50" r="23" fill="none" stroke="#e8edf0" stroke-width="2.4" stroke-dasharray="6 6" opacity=".55"/>` + g('m-peek', eyes(80, 50, 23, 1, 0, `stroke="${INK}" stroke-width="1.5"`))],
    bounce: [PLANKS, `<rect width="160" height="14" fill="#7a5f42"/><rect y="12" width="160" height="5" fill="#120e0a"/>` + line('M58 64L98 17L142 66', '#ffe9a8', 3.6, 'stroke-dasharray="9 7" class="m-flow"') + burst(98, 19, 10, '#ffc65c') + head(142, 66, 48, '#ffe9a8', 8) + `<g transform="rotate(-50 38 70)">${gun(52, 70)}</g>` + ball(38, 70, 18, ORANGE, 1, -1)],
  },
  ferman: {
    courier: [MEADOW, `<path d="M32 66q-9 0-9-9 0-12 18-12h34q9-1 13-10l11 2-3 9q-2 20-20 20z" fill="#7a4a26" stroke="${INK}" stroke-width="1.6"/>` + line('M38 66l-7 15M50 66l4 15M70 66l-5 15M82 64l9 14', INK, 3.4) + g('m-wobble', spot(58, 36, 14, PURPLE, `stroke="${INK}" stroke-width="1.4"`) + eyes(58, 37, 14, -1, -0.4) + fill('M44 31q14-16 28 0z', '#c8402f', `stroke="${INK}" stroke-width="1.3"`)) + g('m-letter', `<g transform="rotate(14 122 58)"><rect x="107" y="48" width="30" height="20" fill="#fbf1d8" stroke="${INK}" stroke-width="1.6"/><path d="M107 48l15 11 15-11" fill="none" stroke="${INK}" stroke-width="1.6"/>${spot(122, 60, 4, '#c8402f')}</g>`) + line('M116 6L74 30', '#5b3a1c', 3) + head(72, 31, 150, '#e8edf0', 6) + line('M112 3l8 3-3 7', '#f7f2e6', 2.6)],
    hill: [MEADOW, [[80, 92, 66, '#e58a78'], [46, 98, 40, '#efa08c'], [118, 98, 42, '#efa08c']].map(([x, y, r, c]) => [1, 0.76, 0.52].map((k, i) => `<ellipse cx="${x}" cy="${y}" rx="${r * k}" ry="${r * 0.72 * k}" fill="${i % 2 ? '#f7c0ae' : c}" stroke="${INK}" stroke-width="${i ? 0.8 : 1.6}"/>`).join('')).join('') + g('m-hop', squad(76, 28, PURPLE, 1, 2, 3)) + flag(120, 46, PURPLE, 28)],
    seal: [MEADOW, seal(92, 54, 56) + g('m-off', squad(58, 46, PURPLE, 1, 3, 2)) + line('M104 54h20', '#c8402f', 4) + head(128, 54, 0, '#c8402f', 8)],
    grow: [MEADOW, squad(48, 48, PURPLE, 1, 3, 2) + g('m-join', squad(118, 48, '#a98bf0', 1, 3, 1)) + line('M84 48h15M91.500 40.500v15', '#fff', 8) + line('M84 48h15M91.500 40.500v15', '#1f7a2e', 5)],
    shell: [MEADOW, `<ellipse cx="86" cy="76" rx="36" ry="11" fill="rgba(36,28,43,.3)" class="m-in"/>` + squad(84, 66, FOE, -1, 2, 3) + g('m-fall', line('M118 4l-14 12M130 10l-16 15M108 0l-8 8', '#fff', 3) + spot(94, 31, 13, INK) + spot(89, 26, 3.600, '#5b6675'))],
    defect: [MEADOW + '<path d="M80 0H160V96H80Z" fill="#e2463b" opacity=".2"/><path d="M80 0V96" stroke="#fff" stroke-width="3" stroke-dasharray="7 6"/>', g('m-cross', squad(40, 56, PURPLE, 1, 3, 1) + flag(24, 50, PURPLE, 26)) + line('M60 34Q82 14 104 30', INK, 4) + head(108, 33, 42, INK, 8) + squad(122, 58, FOE, 1, 3, 1) + flag(140, 50, FOE, 26)],
  },
};
export const DECK = {
  klasik: { who: ['dash', 'hit', 'edge'], what: ['pull', 'swap', 'bomb'] },
  pvp: { who: ['reload', 'still', 'hurt'], what: ['reveal', 'hide', 'bounce'] },
  ferman: { who: ['courier', 'hill', 'seal'], what: ['grow', 'shell', 'defect'] },
};
const svg = (box, body, cls) => { const t = document.createElement('template'); t.innerHTML = `<svg viewBox="${box}" class="${cls}" aria-hidden="true" preserveAspectRatio="xMidYMid slice">${body}</svg>`; return t.content.firstChild; };
export const scene = (mode, id) => svg('0 0 160 96', SCENES[mode][id].join(''), 'scene');

// --- oyuncu topu: botun anteni, oda sahibinin mührü var -----------------------------------

export const token = (color, { bot = false, look = [0.6, 0.2], asleep = false } = {}) => svg('0 0 64 64', `${bot ? line('M32 14V4', INK, 3) + spot(32, 5, 4.500, SUN, `stroke="${INK}" stroke-width="2"`) : ''}${asleep ? '' : ball(32, 36, 22, color, ...look, `stroke="${INK}" stroke-width="2"`)}`, 'token');

// --- mod afişleri ---------------------------------------------------------------------

const fan = (x, y, skin, hat, up = 0) => spot(x, y, 9, skin, `stroke="${INK}" stroke-width="1.2"`) + spot(x - 3, y - 1, 2.4, '#fff') + spot(x + 3, y - 1, 2.4, '#fff') + spot(x - 3, y - 1, 1.2, INK) + spot(x + 3, y - 1, 1.2, INK) + fill(`M${x - 9} ${y - 3}a9 9 0 0 1 18 0z`, hat) + (up ? line(`M${x - 8} ${y + 8}l-5-9M${x + 8} ${y + 8}l5-9`, skin, 3.500) : '');
const POSTERS = {
  klasik: `<rect width="320" height="120" fill="#23896a"/>${[-60, 20, 100, 180, 260, 340].map((x) => fill(`M160 130L${x} -10h40z`, '#1d7a5e')).join('')}<ellipse cx="160" cy="150" rx="150" ry="100" fill="#a6762b"/><ellipse cx="160" cy="145" rx="150" ry="99" fill="#ddb765"/><ellipse cx="160" cy="145" rx="140" ry="91" fill="#f6f8f7"/>${line('M34 144A126 80 0 0 1 286 144', '#4b2ba0', 2)}${[[22, 66], [48, 40], [82, 24], [238, 24], [272, 40], [298, 66]].map(([x, y], i) => fan(x, y, ['#eec39a', '#c98d5e', '#f1d7a4'][i % 3], ['#3a2a22', '#d98a34', INK][i % 3], i % 2)).join('')}${g('m-left', ball(124, 84, 24, RED))}${g('m-right', ball(198, 78, 24, BLUE, -1, -0.4))}${g('m-pop', burst(161, 76, 18))}`,
  pvp: `<rect width="320" height="120" fill="#11161e"/>${[0, 30, 60, 90].map((y, i) => line(`M0 ${y}H320M${60 + i * 47} ${y}v30M${220 + i * 23} ${y}v30`, '#1d2430', 1.5)).join('')}<path d="M64 0h20l66 120H-6z" fill="#ffc65c" opacity=".2"/><path d="M246 0h20l50 120h-128z" fill="#ffc65c" opacity=".14"/><rect x="62" width="24" height="5" fill="#ffc65c"/><rect x="244" width="24" height="5" fill="#ffc65c"/>${crate(150, 40, 42)}${crate(150, 82, 42)}${g('m-tilt', gun(94, 72, '#9aa6b4', 30) + ball(80, 70, 24, ORANGE))}${g('m-pop', fill('M126 64l20 8-20 8z', '#ffe9a8'))}${ball(236, 78, 24, '#8a35d1', -1)}${gun(190, 80, '#9aa6b4', 24)}<circle cx="236" cy="78" r="30" fill="none" stroke="#ff5a4d" stroke-width="3" stroke-dasharray="9 6"/>`,
  ferman: `<rect width="320" height="120" fill="#b4d27c"/>${[[20, 26, '#9fc4ea'], [66, 20, '#e58a78'], [116, 24, '#a99ae0'], [168, 18, '#7cc4ad'], [220, 24, '#efc35c'], [270, 20, '#9fc4ea'], [312, 26, '#e58a78']].map(([x, y, c]) => [1, 0.7, 0.4].map((k) => `<ellipse cx="${x}" cy="${y + 8}" rx="${34 * k}" ry="${28 * k}" fill="${c}" stroke="${INK}" stroke-width="${k === 1 ? 1.6 : 0.7}"/>`).join('')).join('')}<path d="M0 36H320V120H0Z" fill="#b4d27c"/>${seal(160, 80, 44)}${g('m-left', squad(78, 78, PURPLE, 1, 3, 2) + squad(38, 78, PURPLE, 1, 3, 1))}${g('m-right', squad(242, 78, FOE, -1, 3, 2) + squad(284, 78, FOE, -1, 3, 1))}${tulip(14, 108)}${tulip(306, 106, '#f7f2e6')}${tulip(132, 112)}`,
};
export const poster = (mode) => svg('0 0 320 120', POSTERS[mode], 'poster');

// --- mağaza ------------------------------------------------------------------------------

const S = '#c5ced8', D = '#8794a3', B = '#ffc65c';
const WARES = {
  pistol: fill('M44 14h38v11H60l-3 19H45l3-19h-4z', S) + fill('M62 25h9l-2 7h-8z', D),
  smg: fill('M26 14h56v11H26z', S) + fill('M82 17h14v4H82z', D) + fill('M44 25h10l-3 15H41zM60 25h9l3 17h-9z', D) + line('M26 16H12v12', D, 4),
  shotgun: fill('M34 13h74v5H34zM34 20h62v5H34z', S) + fill('M8 18l26-5v13l-10 1L10 36z', '#a5744a') + fill('M62 20h26v8H62z', '#a5744a'),
  rifle: fill('M34 14h46v11H34z', S) + fill('M80 16h32v4H80z', D) + fill('M8 17l26-2v10L12 30z', D) + fill('M56 25h10l5 15H61zM40 25h8l-3 12h-8z', D) + line('M104 16v-6', D, 3),
  sniper: fill('M36 17h34v8H36z', S) + fill('M70 18h46v4H70z', D) + fill('M4 21l32-4v8L10 33z', '#a5744a') + fill('M42 8h28v6H42z', D) + line('M48 14v3M64 14v3', D, 3) + line('M90 22l-6 16M92 22l8 16', D, 3),
  armor: fill('M42 6l10-3q8 8 16 0l10 3 4 10-6 4v22q-16 6-32 0V20l-6-4z', S) + line('M60 14v28M46 28h28', D, 3),
  frag: spot(60, 28, 14, '#6f8a5a') + line('M50 22h20M48 30h24M55 15v26M65 15v26', '#4c6340', 2) + fill('M54 6h12v9H54z', S) + line('M66 8q12 2 12 14', S, 3.500),
  smoke: fill('M50 14h20v28H50z', D) + fill('M50 20h20v5H50z', S) + fill('M54 7h12v7H54z', S) + spot(80, 12, 7, '#e8edf0', 'opacity=".7"') + spot(90, 7, 9, '#e8edf0', 'opacity=".45"') + spot(102, 12, 7, '#e8edf0', 'opacity=".25"'),
  flash: fill('M52 16h16v26H52z', D) + fill('M55 8h10v8H55z', S) + line('M78 14l10-5M80 24h12M78 34l10 5M42 14l-10-5M40 24H28M42 34l-10 5', B, 3.500),
};
export const ware = (id) => svg('0 0 120 46', WARES[id], 'silhouette');

// --- SUMO arenaları ------------------------------------------------------------------------

const TOP = (body) => `<rect width="96" height="54" fill="#23896a"/>${body}`, disc = (x, y, r) => spot(x, y, r + 2.500, '#ddb765') + spot(x, y, r, '#f6f8f7');
export const RINGS = {
  Düz: TOP(disc(48, 27, 20)), Delikli: `<rect width="96" height="54" fill="#d9786c"/>${disc(48, 27, 20)}${spot(48, 27, 8, '#ddb765')}${spot(48, 27, 5.500, '#d9786c')}`,
  'İki adalı': `<rect width="96" height="54" fill="#237da0"/><rect x="34" y="21" width="28" height="12" fill="#ddb765"/>${disc(28, 27, 14)}${disc(68, 27, 14)}<rect x="34" y="23" width="28" height="8" fill="#f6f8f7"/>`,
  Dönen: `<rect width="96" height="54" fill="#5b38a3"/>${disc(48, 27, 20)}${line('M38 20A12 12 0 0 1 59 22', '#8f7fd0', 3)}${head(60, 25, 70, '#8f7fd0', 5)}${line('M58 34A12 12 0 0 1 37 32', '#8f7fd0', 3)}${head(36, 29, 250, '#8f7fd0', 5)}`,
};
export const ring = (name) => svg('0 0 96 54', RINGS[name], 'chart');
