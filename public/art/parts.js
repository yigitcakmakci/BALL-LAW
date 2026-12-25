// Bütün resimlerin ortak parçaları: gözlü toplar, askerler, oklar, zeminler. Hepsi SVG metni döndürür.
// Hareketli parçaların sınıfı m- ile başlar; yalnızca kartın üstüne gelince ya da kart seçilince oynarlar (screens.css).
export const INK = '#1c2430', RED = '#e0312f', BLUE = '#1768d8', ORANGE = '#f07d00', GREEN = '#1f9640', PINK = '#ee4a97', PURPLE = '#7448e0', FOE = '#e2463b', SUN = '#f8dc6b', PALE = '#e8edf0', STAMP = '#4b2ba0', LAMP = '#ffc65c';
const { sin, cos, PI, hypot } = Math;

export const g = (cls, body, at = '') => `<g${at ? ` transform="${at}"` : ''}><g class="${cls}">${body}</g></g>`;
export const line = (d, stroke = INK, w = 3, more = '') => `<path d="${d}" fill="none" stroke="${stroke}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" ${more}/>`;
export const fill = (d, color, more = '') => `<path d="${d}" fill="${color}" ${more}/>`;
export const spot = (x, y, r, color, more = '') => `<circle cx="${x}" cy="${y}" r="${r}" fill="${color}" ${more}/>`;
export const oval = (x, y, rx, ry, color, more = '') => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${color}" ${more}/>`;
export const ghost = (x, y, r, color = INK, more = '') => `<circle cx="${x}" cy="${y}" r="${r}" fill="none" stroke="${color}" stroke-width="2.6" stroke-dasharray="6 6" ${more}/>`;

// --- toplar ---------------------------------------------------------------------------

export function eyes(x, y, r, dx = 1, dy = 0, more = '') {
  const e = r * 0.31, n = hypot(dx, dy) || 1, ux = dx / n, uy = dy / n;
  return [-1, 1].map((s) => { const cx = x + s * r * 0.37 + ux * r * 0.22, cy = y - r * 0.12 + uy * r * 0.22; return spot(cx, cy, e, '#fff', more) + spot(cx + ux * e * 0.45, cy + uy * e * 0.45, e * 0.52, INK); }).join('');
}
const shade = (x, y, r) => oval(x, y + r * 0.34, r, r * 0.9, 'rgba(28,36,48,.22)');
export const ball = (x, y, r, color, dx = 1, dy = 0, more = '') => shade(x, y, r) + spot(x, y, r, color, more) + eyes(x, y, r, dx, dy);
// Sersemlemiş: gözleri çarpı
export const dizzy = (x, y, r, color) => shade(x, y, r) + spot(x, y, r, color) + [-1, 1].map((s) => { const cx = x + s * r * 0.4, cy = y - r * 0.1, e = r * 0.2; return spot(cx, cy, r * 0.32, '#fff') + line(`M${cx - e} ${cy - e}l${e * 2} ${e * 2}M${cx + e} ${cy - e}l${-e * 2} ${e * 2}`, INK, Math.max(1.6, r * 0.11)); }).join('');
// Ters kontroldeki: gözleri burgu
export const whirl = (x, y, r, color) => shade(x, y, r) + spot(x, y, r, color) + [-1, 1].map((s) => { const cx = x + s * r * 0.4, cy = y - r * 0.1, e = r * 0.33; return spot(cx, cy, e, '#fff') + g('m-spin', `<path d="M${cx} ${cy}a${e * 0.3} ${e * 0.3} 0 0 1 ${e * 0.6} 0a${e * 0.6} ${e * 0.6} 0 0 1 ${-e * 1.2} 0" fill="none" stroke="${INK}" stroke-width="${r * 0.09}"/>`); }).join('');

// --- işaretler --------------------------------------------------------------------------

export function burst(x, y, r, color = SUN) {
  let d = '';
  for (let i = 0; i < 16; i++) { const a = i * PI / 8 - 0.2, q = i % 2 ? r * 0.52 : r; d += `${i ? 'L' : 'M'}${(x + cos(a) * q).toFixed(1)} ${(y + sin(a) * q).toFixed(1)}`; }
  return fill(`${d}Z`, color, `stroke="${INK}" stroke-width="2" stroke-linejoin="round"`);
}
export function star(x, y, r, color = SUN, w = 1.4) {
  let d = '';
  for (let i = 0; i < 10; i++) { const a = i * PI / 5 - PI / 2, q = i % 2 ? r * 0.45 : r; d += `${i ? 'L' : 'M'}${(x + cos(a) * q).toFixed(1)} ${(y + sin(a) * q).toFixed(1)}`; }
  return fill(`${d}Z`, color, `stroke="${INK}" stroke-width="${w}" stroke-linejoin="round"`);
}
export const head = (x, y, a, color, s = 6) => `<path transform="translate(${x} ${y}) rotate(${a})" d="M${s} 0L-${s * 0.7} ${s * 0.85}V-${s * 0.85}Z" fill="${color}"/>`;
// İki yarım daire ok: yer değiştirme
export const swirl = (x, y, r, color, flat = 0.62) => line(`M${x - r} ${y - 6}A${r} ${r * flat} 0 0 1 ${x + r - 4} ${y - 10}`, color, 4) + head(x + r - 1, y - 5, 68, color, 8) + line(`M${x + r} ${y + 6}A${r} ${r * flat} 0 0 1 ${x - r + 4} ${y + 10}`, color, 4) + head(x - r + 1, y + 5, 248, color, 8);
export const rush = (x, y, color = '#8d99a8') => line(`M${x} ${y - 12}h22M${x - 8} ${y}h26M${x} ${y + 12}h22`, color, 3.2);
export const coin = (x, y, r = 8) => spot(x, y, r, SUN, `stroke="${INK}" stroke-width="1.6"`) + line(`M${x - r * 0.12} ${y - r * 0.5}v${r}M${x - r * 0.45} ${y - r * 0.02}l${r * 0.8}-${r * 0.36}`, INK, r * 0.2);
export const clock = (x, y, r = 23, ring = '#a98bf5') => spot(x, y, r, PALE, `stroke="${ring}" stroke-width="4"`) + [0, 1, 2, 3].map((k) => `<rect x="${x - 1.2}" y="${y - r + 4}" width="2.4" height="5" fill="${INK}" transform="rotate(${k * 90} ${x} ${y})"/>`).join('') + g('m-hand', line(`M${x} ${y}V${y - r * 0.65}`, INK, 3.4)) + line(`M${x} ${y}h${r * 0.4}`, '#d8433a', 3.4) + spot(x, y, 3, INK);
export const bomb = (x, y, r = 17) => spot(x, y, r, INK, `stroke="#5b6675" stroke-width="1"`) + spot(x - r * 0.35, y - r * 0.35, r * 0.24, '#5b6675') + `<rect x="${x + r * 0.41}" y="${y - r * 1.18}" width="${r * 0.53}" height="${r * 0.47}" transform="rotate(35 ${x + r * 0.65} ${y - r * 0.94})" fill="${INK}"/>` + line(`M${x + r * 0.82} ${y - r * 1.12}q${r * 0.47}-${r * 0.53} ${r * 0.82}-${r * 0.18}`, '#a6762b', 3) + burst(x + r * 1.76, y - r * 1.35, r * 0.47, ORANGE);
export const puff = (x, y, r, color = '#f1e6c8') => [[-0.85, 0.3, 0.7], [0.85, 0.25, 0.75], [0, 0, 1]].map(([a, b, k]) => spot(x + a * r, y + b * r, r * k, color, `stroke="${INK}" stroke-width="1"`)).join('');
export const drops = (x, y) => fill(`M${x} ${y}q5 7 0 9q-5-2 0-9zM${x + 9} ${y - 9}q5 7 0 9q-5-2 0-9z`, '#5db7f2', `stroke="${INK}" stroke-width="1"`);
export const shout = (x, y, color = FOE) => fill(`M${x - 4} ${y}h8l-2 15h-4z`, color, `stroke="${INK}" stroke-width="1.2"`) + spot(x, y + 21, 3.4, color, `stroke="${INK}" stroke-width="1.2"`);

// --- PvP --------------------------------------------------------------------------------

export const gun = (x, y, color = '#9aa6b4', l = 20) => `<rect x="${x}" y="${y - 4.5}" width="${l}" height="9" rx="1.5" fill="${color}" stroke="${INK}" stroke-width="1"/>`;
export const crate = (x, y, s) => `<rect x="${x}" y="${y}" width="${s}" height="${s}" fill="#7a5f42" stroke="#120e0a" stroke-width="2"/><path d="M${x} ${y}h${s}v${s * 0.14}h-${s}z" fill="#a88a63"/><rect x="${x + s * 0.4}" y="${y + s * 0.14}" width="${s * 0.2}" height="${s * 0.86}" fill="#977850"/>`;
export const flare = (x, y) => fill(`M${x} ${y - 7}l20 7-20 7z`, '#ffe9a8');
export const frag = (x, y, r = 11) => spot(x, y, r, '#6f8a5a', `stroke="${INK}" stroke-width="1.2"`) + line(`M${x - r * 0.8} ${y - r * 0.35}h${r * 1.6}M${x - r * 0.8} ${y + r * 0.35}h${r * 1.6}M${x} ${y - r}v${r * 2}`, '#4c6340', 1.6) + `<rect x="${x - 4}" y="${y - r - 6}" width="8" height="7" fill="#c5ced8" stroke="${INK}" stroke-width="1"/>` + line(`M${x + 4} ${y - r - 5}q8 2 8 9`, '#c5ced8', 2.4);

// --- FERMAN ------------------------------------------------------------------------------

const cap = (x, y, r, color) => `<path d="M${x - r - 1} ${y - 1.5}a${r + 1} ${r + 1} 0 0 1 ${2 * r + 2} 0z" fill="${color}" stroke="${INK}" stroke-width="1.3"/>`;
export const soldier = (x, y, color, dx = 1, r = 8.5, arm = true, dy = 0) => `${arm ? line(`M${x + dx * 3} ${y + 3}h${dx * 17}`, '#7a5530', 2) + head(x + dx * 21, y + 3, dx > 0 ? 0 : 180, '#f7f2e6', 4) : ''}${spot(x, y, r, color, `stroke="${INK}" stroke-width="1.3"`)}${eyes(x, y + 1, r, dx, dy)}${cap(x, y, r, '#a9b1bd')}`;
export const squad = (x, y, color, dx = 1, rows = 3, cols = 2, arm = true) => { let out = ''; for (let i = 0; i < rows; i++) for (let k = 0; k < cols; k++) out += soldier(x + (k - (cols - 1) / 2) * 17, y + (i - (rows - 1) / 2) * 16, color, dx, 8.5, arm && k === (dx > 0 ? cols - 1 : 0)); return out; };
export const flag = (x, y, color, h = 22) => line(`M${x} ${y}v-${h}`, INK, 2) + fill(`M${x} ${y - h}l15 5-15 5z`, color, `stroke="${INK}" stroke-width="1.2"`);
export const seal = (x, y, r) => oval(x, y, r, r * 0.72, '#1d4a9a', 'stroke="#e6b53a" stroke-width="3"') + oval(x, y, r * 0.72, r * 0.5, '#fbf1d8', 'stroke="#e6b53a" stroke-width="1.5"');
export const letter = (x, y, tilt = 0) => `<g transform="rotate(${tilt} ${x} ${y})"><rect x="${x - 15}" y="${y - 10}" width="30" height="20" fill="#fbf1d8" stroke="${INK}" stroke-width="1.6"/><path d="M${x - 15} ${y - 10}l15 11 15-11" fill="none" stroke="${INK}" stroke-width="1.6"/>${spot(x, y + 2, 4, '#c8402f')}</g>`;
export const rider = (x, y, dx = -1) => fill(`M${x - 26} ${y + 30}q-9 0-9-9 0-12 18-12h34q9-1 13-10l11 2-3 9q-2 20-20 20z`, '#7a4a26', `stroke="${INK}" stroke-width="1.6"`) + line(`M${x - 20} ${y + 30}l-7 15M${x - 8} ${y + 30}l4 15M${x + 12} ${y + 30}l-5 15M${x + 24} ${y + 28}l9 14`, INK, 3.4) + g('m-wobble', spot(x, y, 14, PURPLE, `stroke="${INK}" stroke-width="1.4"`) + eyes(x, y + 1, 14, dx, -0.4) + fill(`M${x - 14} ${y - 5}q14-16 28 0z`, '#c8402f', `stroke="${INK}" stroke-width="1.3"`));
export const tree = (x, y, s = 1, leaf = '#4f9a4e') => line(`M${x} ${y}v${-12 * s}`, '#6b4a2b', 4 * s) + [[-9, -16], [9, -16], [0, -26]].map(([a, b]) => spot(x + a * s, y + b * s, 10 * s, leaf, `stroke="${INK}" stroke-width="1.3"`)).join('') + spot(x, y - 18 * s, 9 * s, leaf);
export const tent = (x, y, color = PURPLE) => fill(`M${x - 22} ${y}V${y - 18}L${x} ${y - 38}l22 20V${y}z`, '#f7f2e6', `stroke="${INK}" stroke-width="1.5"`) + fill(`M${x - 22} ${y - 18}L${x} ${y - 38}l22 20z`, color, `stroke="${INK}" stroke-width="1.5"`) + fill(`M${x - 13} ${y}v-18h8v18zM${x + 5} ${y}v-18h8v18z`, color) + fill(`M${x - 5} ${y}v-12q5-6 10 0v12z`, INK) + flag(x, y - 37, color, 14);
export const sword = (x, y, a) => `<g transform="translate(${x} ${y}) rotate(${a})">${fill('M-3 8V-28L0-34 3-28V8z', '#e8edf0', `stroke="${INK}" stroke-width="1.4"`)}<rect x="-9" y="8" width="18" height="4.500" rx="1" fill="#e6b53a" stroke="${INK}" stroke-width="1.2"/><rect x="-2.500" y="12" width="5" height="10" fill="#7a4a26" stroke="${INK}" stroke-width="1.2"/></g>`;
export const tulip = (x, y, c = '#d33a2c') => line(`M${x} ${y}v7`, '#3f7a35', 1.6) + fill(`M${x - 3.4} ${y - 6}l3.4 3 3.4-3v5a3.4 3 0 0 1-6.8 0z`, c, 'stroke="#241c2b" stroke-width=".8"');

// --- zeminler: 160x96 ---------------------------------------------------------------------

export const PAPER = `<rect width="160" height="96" fill="#f6f8f7"/>${line('M-10 84Q80 60 170 84', STAMP, 1.6)}${line('M-10 91Q80 67 170 91', '#d9b25c', 7)}<path d="M-10 95Q80 71 170 95V120H-10Z" fill="#23896a"/>`;
export const FLOOR = '<rect width="160" height="96" fill="#f6f8f7"/>'; // tepeden bakış
export const RIM = `<rect width="160" height="96" fill="#23896a"/><circle cx="20" cy="48" r="104" fill="#a6762b"/><circle cx="20" cy="46" r="102" fill="#ddb765"/><circle cx="20" cy="46" r="95" fill="#f6f8f7"/>${line('M85 -20A82 82 0 0 1 85 112', '#b92525', 2.4, 'stroke-dasharray="7 6"')}`;
export const PLANKS = `<rect width="160" height="96" fill="#1b202a"/>${[0, 24, 48, 72].map((y, i) => line(`M0 ${y}H160M${40 + i * 31 % 90} ${y}v24`, '#262d39', 1.5)).join('')}`;
export const lamp = (x, w = 58) => `<path d="M${x - 9} 0H${x + 9}L${x + w} 96H${x - w}Z" fill="${LAMP}" opacity=".2"/><rect x="${x - 10}" width="20" height="4" rx="1" fill="${LAMP}"/>`;
export const MEADOW = `<rect width="160" height="96" fill="#b4d27c"/>${oval(34, 20, 46, 13, '#c9e092')}${oval(126, 74, 52, 15, '#a3c46b')}${tulip(12, 30)}${tulip(149, 24, '#f7f2e6')}${tulip(144, 86)}${tulip(20, 84, '#f7f2e6')}`;

// SVG metnini bir kez çözer, sonra kopyalar
const made = new Map();
export function svg(key, box, cls, body) {
  if (!made.has(key)) { const t = document.createElement('template'); t.innerHTML = `<svg viewBox="${box}" class="${cls}" aria-hidden="true" preserveAspectRatio="xMidYMid slice">${body()}</svg>`; made.set(key, t.content.firstChild); }
  return made.get(key).cloneNode(true);
}
