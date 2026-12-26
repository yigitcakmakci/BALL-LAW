// Savaş bitince ekrana gelen yaprak: savaşın minyatürü oyuncunun gözü önünde çizilir ve boyanır.
import { h } from '../dom.js';
import { play } from '../sound.js';
import { Painting, TALL, WIDE, leaf, reason } from './leaf.js';

const begun = new Map(); // yaprak -> çizilmeye başladığı an; ekran yeniden kurulursa kaldığı yerden sürer
const INKED = 0.36, GILDED = 0.8; // çizginin bitişi, altının başlayışı (0..1)
const calm = () => document.hidden || matchMedia('(prefers-reduced-motion: reduce)').matches;

// Boyanmış yaprağın kopyası. w: ekrandaki eni
export function plate(t, w, cls = 'leaf') {
  const k = Math.min(2, devicePixelRatio || 1), src = leaf(t, Math.round(w * k)), el = h('canvas', { class: cls, width: src.width, height: src.height, role: 'img', 'aria-label': `${t.n}. savaşın minyatürü. ${reason(t)}.` });
  el.style.width = `${w}px`;
  el.getContext('2d').drawImage(src, 0, 0);
  return el;
}

// delay: ilk çizgiye kadar, span: çizimin süresi (ms)
export function folio(t, w, { delay = 1150, span = 3700 } = {}) {
  const now = performance.now(), start = begun.get(t.key) ?? now + delay;
  begun.set(t.key, start);
  if (calm() || now > start + span) return plate(t, w);
  const k = Math.min(1.5, devicePixelRatio || 1), full = leaf(t, Math.round(w * k)), el = h('canvas', { class: 'leaf', width: full.width, height: full.height, role: 'img', 'aria-label': `${t.n}. savaşın minyatürü. ${reason(t)}.` }), ctx = el.getContext('2d');
  el.style.width = `${w}px`;
  ctx.fillStyle = '#f7ebcd'; ctx.fillRect(0, 0, el.width, el.height);
  const art = new Painting(full), ready = art.prepare();
  let set = false, next = 0, gilded = false;
  requestAnimationFrame(function step(at) {
    if (!el.isConnected && at > start) return;
    if (!set) { const end = performance.now() + (at < start ? 5 : 40); while (!set && performance.now() < end) set = ready.next().done; } // hesabı, savaşın son anları izlenirken yapılır
    const p = (at - start) / span;
    if (set && p > 0) {
      const over = art.draw(ctx, Math.min(1, p));
      if (at > next && p < 0.95) { next = at + (p < INKED ? 170 : 300) + Math.random() * 120; play(p < INKED ? 'kamis' : 'firca'); }
      if (!gilded && p > GILDED) { gilded = true; play('gild', 0.7); }
      if (over) return;
    }
    requestAnimationFrame(step);
  });
  return el;
}
export const ratio = TALL / WIDE;
