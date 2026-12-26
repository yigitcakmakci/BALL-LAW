// Ferman tomarı: yazanın seçtiği yasa kamış kalemle yazılır, fikir değişince eskisi kazınır ve izi kalır. Mühür yerine tuğra çekilir.
import { h } from '../dom.js';
import { play } from '../sound.js';

const INK_MS = 520; // bir parçanın yazılma süresi
let sheet = '', line = {}, ghost = null;
const calm = () => document.hidden || matchMedia('(prefers-reduced-motion: reduce)').matches;
const redacted = () => h('span', { class: 'redacted', role: 'img', 'aria-label': 'karalanmış' });

// Tuğra: üç tuğ, iki beyze, sere ve kollar. Yazı taklidi değil, biçimin kendisidir
const STROKES = [
  'M88 104 C86 78 87 48 90 16 M88 18 C101 27 95 44 106 62', 'M105 106 C103 76 104 44 107 10 M105 12 C119 23 112 42 123 60', 'M122 106 C120 78 121 46 124 16 M122 18 C137 29 129 46 139 64',
  'M126 92 C98 44 14 30 12 76 C11 112 78 112 136 88', 'M118 90 C92 58 40 52 38 76 C37 96 82 100 124 84',
  'M124 92 C152 80 178 86 208 68 M128 104 C156 100 182 104 206 92', 'M74 104 C80 126 134 128 142 100 C128 112 92 114 74 104 M84 118 C96 132 122 132 132 117',
];
function tugra(live) {
  const NS = 'http://www.w3.org/2000/svg', svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', '0 0 220 140'); svg.setAttribute('class', `tugra${live ? ' live' : ''}`); svg.setAttribute('aria-hidden', 'true');
  for (const cls of ['gold', 'ink']) STROKES.forEach((d, i) => { const p = document.createElementNS(NS, 'path'); p.setAttribute('d', d); p.setAttribute('class', cls); p.setAttribute('pathLength', '1'); p.style.animationDelay = `${i * 62}ms`; svg.append(p); });
  return svg;
}

const head = ({ n, author }) => h('div', { class: 'edict-head' }, h('h4', {}, 'Ferman'), h('p', {}, `${n}. savaşın yasası, yazan ${author}`));
const sheetOf = (cls, ...inside) => h('div', { class: `paper edict ${cls}` }, h('i', { class: 'roll' }), h('div', { class: 'vellum' }, ...inside), h('i', { class: 'roll' }));

// info: { n, author, who, what, secret }
export function edict({ n, author, who, what, secret }) {
  const id = `${n}${author}`, now = performance.now();
  if (sheet !== id) { sheet = id; line = {}; ghost = null; }
  const want = { who: secret ? null : who ?? null, what: what ?? null };
  if (['who', 'what'].some((k) => line[k]?.text && line[k].text !== want[k])) ghost = [line.who?.text, line.what?.text].filter(Boolean).join(' ');
  for (const k of ['who', 'what']) if ((line[k]?.text ?? null) !== want[k]) { line[k] = { text: want[k], at: now }; if (want[k] && !calm()) play('kamis'); }
  const part = (k, cls) => { // yazılmakta olan parça soldan sağa açılır; ekran yeniden kurulursa kaldığı yerden sürer
    const { text, at } = line[k] ?? {}, el = h('mark', { class: text ? cls : `${cls} gap` }, text ?? (k === 'who' ? 'kim' : 'ne olur'));
    if (text && now - at < INK_MS && !calm()) { el.classList.add('inking'); el.style.animationDelay = `${at - now}ms`; }
    return el;
  };
  return sheetOf('', head({ n, author }), h('div', { class: 'writ' }, ghost && h('p', { class: 'scraped', 'aria-hidden': 'true' }, ghost), h('p', { class: 'law' }, secret ? redacted() : part('who', 'y'), ' ', part('what', 'p'))), h('div', { class: 'sere' }, 'tuğra yeri'));
}
// Tuğrası çekilmiş hâli; anayasadaki yerine uçan kâğıt budur
export function decreed({ n, author, secret }, law) {
  line = {}; ghost = null; sheet = '';
  return sheetOf('done', head({ n, author }), h('div', { class: 'writ' }, h('p', { class: 'law' }, law)), h('div', { class: 'sere' }, tugra(!calm())), secret && h('i', { class: 'stamp' }, 'Gizli madde'));
}
export { tugra };
