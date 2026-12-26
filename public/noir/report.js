// Tutanak: yazanın seçtiği yasa daktiloyla harf harf dökülür. Fikir değişince eski satırın üstü çizilir, yenisi başlar.
import { h } from '../dom.js';
import { play } from '../sound.js';

const KEEP = 2; // kâğıtta duran eski satır
let sheet = '', old = [], line = null, box = null, timer = 0, hidden = false;
const blank = () => ({ who: { text: null, n: 0 }, what: { text: null, n: 0 } });
const calm = () => document.hidden || matchMedia('(prefers-reduced-motion: reduce)').matches;
const cross = (t) => t.replace(/\S/g, 'x'); // harflerin üstüne x
const redacted = () => h('span', { class: 'redacted', role: 'img', 'aria-label': 'karalanmış' });

function update(id, target, secret) {
  if (sheet !== id) { sheet = id; old = []; line = blank(); hidden = secret; }
  const changed = ['who', 'what'].filter((k) => line[k].text !== target[k]);
  if (changed.some((k) => line[k].text && line[k].n)) {
    old = [...old, `${hidden ? '█████' : line.who.text?.slice(0, line.who.n) ?? '.....'} ${line.what.text?.slice(0, line.what.n) ?? ''}`.trim()].slice(-KEEP);
    line = blank();
    play('strike');
  }
  for (const k of ['who', 'what']) if (line[k].text !== target[k]) line[k] = { text: target[k], n: 0 };
  if (calm()) for (const p of Object.values(line)) p.n = p.text?.length ?? 0;
  if (!timer) timer = setTimeout(step, changed.length ? 90 : 0);
}
function step() {
  timer = 0;
  const p = [line.who, line.what].find((q) => q.text && q.n < q.text.length);
  if (!p) return;
  p.n++;
  if (box?.isConnected && p.text[p.n - 1] !== ' ') play('key');
  draw();
  if (p === line.what && p.n === p.text.length && line.who.n === (line.who.text?.length ?? 0) && box?.isConnected) play('carriage'); // satır bitti
  timer = setTimeout(step, 24 + Math.random() * 26 + (p.text[p.n] === ' ' ? 26 : 0));
}
function draw() {
  if (!box) return;
  const part = (k, cls) => h('mark', { class: line[k].text ? cls : `${cls} gap` }, line[k].text ? line[k].text.slice(0, line[k].n) : k === 'who' ? '.......... ' : '..............');
  const busy = [line.who, line.what].some((q) => q.text && q.n < q.text.length);
  box.replaceChildren(...old.map((t) => h('p', { class: 'struck' }, t, h('i', { 'aria-hidden': 'true' }, cross(t)))),
    h('p', { class: 'law', 'aria-label': `${hidden ? 'karalanmış' : line.who.text ?? 'kim?'} ${line.what.text ?? 'ne olur?'}` }, hidden ? redacted() : part('who', 'y'), ' ', part('what', 'p'), h('i', { class: `caret${busy ? ' busy' : ''}` })));
}

const head = ({ no, place, falls, author, photo }) => [
  photo && h('img', { class: 'shot', src: photo, alt: 'Olay yerinin fotoğrafı' }),
  h('h4', {}, 'Tutanak'),
  h('dl', {}, [['No', no], ['Yer', place], falls != null && ['Düşen', String(falls)], ['Yazan', author]].filter(Boolean).flatMap(([a, b]) => [h('dt', {}, a), h('dd', {}, b)])),
];
// info: { no, place, falls, author, photo, who, what, secret }
export function report(info) {
  update(info.no, { who: info.secret ? null : info.who ?? null, what: info.what ?? null }, info.secret);
  box = h('div', { class: 'typed' });
  draw();
  return h('div', { class: 'paper report' }, head(info), box);
}
// Damgalanmış hâli; anayasadaki yerine uçan kâğıt budur
export function signed(info, law, secret) {
  box = null;
  return h('div', { class: 'paper report' }, head(info), h('div', { class: 'typed' }, old.map((t) => h('p', { class: 'struck' }, t, h('i', { 'aria-hidden': 'true' }, cross(t)))), h('p', { class: 'law' }, law)), h('i', { class: 'stamp' }, secret ? 'Gizli madde' : 'Kabul edildi'));
}
