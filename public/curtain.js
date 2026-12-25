// Ekranlar arası geçişler: daire, perde, kenara çekilen pano ve uçan yasa kâğıdı.
import { play } from './sound.js';

const root = document.documentElement, reduced = matchMedia('(prefers-reduced-motion: reduce)');
const calm = () => reduced.matches || document.hidden;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

// Yeni ekran, at noktasından açılan bir daireyle gelir. apply: yeni ekranı kurar, quiet: ekranın kendi sesi var
export function iris(apply, at, quiet = false) {
  if (!document.startViewTransition || calm()) return apply();
  root.style.setProperty('--x', `${at?.x ?? innerWidth / 2}px`);
  root.style.setProperty('--y', `${at?.y ?? innerHeight / 2}px`);
  const t = document.startViewTransition(apply);
  if (!quiet) play('iris');
  for (const p of [t.ready, t.finished]) p.catch(() => {}); // araya yeni geçiş girerse yarım kalır
}

// Maç başlarken modun renginde perde iner, arkada yeni ekran kurulur. ready: arkası hazır mı
export async function curtain({ mode, title, note }, apply, ready) {
  if (calm()) return apply();
  const el = document.getElementById('curtain'), move = (clipPath, duration) => el.animate({ clipPath }, { duration, easing: 'cubic-bezier(.6, 0, .2, 1)', fill: 'forwards' });
  el.dataset.mode = mode;
  el.replaceChildren(...[['b', title], ['span', note]].map(([tag, text]) => Object.assign(document.createElement(tag), { textContent: text })));
  el.hidden = false;
  play('curtain-down');
  move(['inset(0 0 100%)', 'inset(0)'], 260);
  await wait(270);
  apply();
  const start = performance.now();
  await wait(420);
  while (!ready() && performance.now() - start < 2500) await wait(40);
  play('curtain-up');
  move(['inset(0)', 'inset(100% 0 0)'], 260);
  await wait(270);
  el.hidden = true;
}

// Kapanan pano olduğu yerde kalır, sonra süzülerek kaybolur
function park(view, dim) {
  const box = document.createElement('div'), r = view.getBoundingClientRect();
  box.className = `parting${dim ? ' dim' : ''}`;
  box.inert = true;
  view.classList.remove('enter');
  Object.assign(view.style, { position: 'absolute', left: `${r.x}px`, top: `${r.y}px`, width: `${r.width}px`, height: `${r.height}px`, margin: '0' });
  box.append(view);
  document.body.append(box);
  return box;
}
export function part(view) {
  if (calm()) return;
  const box = park(view);
  box.animate({ opacity: [1, 0], transform: ['none', 'translateY(14px)'] }, { duration: 190, easing: 'ease-in', fill: 'forwards' });
  setTimeout(() => box.remove(), 190);
}

export const stamping = () => !!document.querySelector('.parting.dim');
// Damga iner, yasa kâğıdı anayasadaki yerine uçar. slip: panodaki kâğıt, home(): gideceği öğe
export async function enact(view, slip, home) {
  if (calm()) return;
  const box = park(view, true);
  await wait(780);
  const a = slip.getBoundingClientRect(), b = home()?.getBoundingClientRect();
  box.animate({ opacity: [1, 0] }, { duration: 240, fill: 'forwards' });
  setTimeout(() => box.remove(), 240);
  if (!b?.width) return;
  const copy = slip.cloneNode(true), k = Math.min(1, b.width / a.width);
  copy.inert = true;
  Object.assign(copy.style, { position: 'fixed', zIndex: 6, left: `${a.x}px`, top: `${a.y}px`, width: `${a.width}px`, height: `${a.height}px`, transformOrigin: '0 0' });
  document.body.append(copy);
  play('fly');
  copy.animate([{ transform: 'none' }, { transform: `translate(${b.x - a.x}px, ${b.y - a.y}px) scale(${k})`, opacity: 0.25 }], { duration: 430, easing: 'cubic-bezier(.5, 0, .3, 1)', fill: 'forwards' });
  setTimeout(() => copy.remove(), 430);
}
