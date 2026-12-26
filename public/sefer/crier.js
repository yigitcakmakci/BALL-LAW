// Tellal: yeni yasayı davul eşliğinde meydana okur. Kelimeler tokmakla birlikte gelir; yazı sonra yerinde kalır.
import { h } from '../dom.js';
import { play } from '../sound.js';
import { INK, chief } from './figures.js';

const { sin, max, min, PI } = Math, TAU = PI * 2;
const BEAT = 300, HITS = [0, 600, 900, 1200, 1800, 2100], calm = () => document.hidden || matchMedia('(prefers-reduced-motion: reduce)').matches;

function drummer(c, size, t, live) { // t: konuşmaya başlayalı geçen süre (ms)
  const k = size / 100, hit = live ? max(0, ...HITS.map((at) => (t >= at ? 1 - (t - at) / 170 : 0))) : 0, tick = live ? max(0, sin((t / BEAT) * TAU)) : 0, hop = live ? Math.abs(sin((t / BEAT) * PI)) * 3 : 0;
  c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, c.canvas.width, c.canvas.height);
  const z = c.canvas.width / size; c.scale(z * k, z * k); c.lineJoin = c.lineCap = 'round';
  c.fillStyle = 'rgba(36,28,43,.22)'; c.beginPath(); c.ellipse(46, 93, 30, 5, 0, 0, TAU); c.fill();
  c.translate(0, -hop);
  chief(c, 44, 60, 25, '#f2c230', { look: 1, hue: '#2f7d58' });
  if (live) { c.fillStyle = '#5a1420'; c.strokeStyle = INK; c.lineWidth = 2; c.beginPath(); c.ellipse(53, 74, 6, 2 + 3.4 * Math.abs(sin(t / 95)), 0, 0, TAU); c.fill(); c.stroke(); } // ağzı açılıp kapanır
  c.save(); c.translate(73, 76); c.rotate(-0.16); c.strokeStyle = INK; c.lineWidth = 2.6; // davul
  c.fillStyle = '#c0341f'; c.beginPath(); c.roundRect(-12, -17, 24, 34, 4); c.fill(); c.stroke();
  c.strokeStyle = '#f8df86'; c.lineWidth = 1.8; c.beginPath(); for (let i = 0; i < 5; i++) c.lineTo(i % 2 ? 10 : -10, -15 + i * 7.5); c.stroke();
  c.strokeStyle = INK; c.lineWidth = 2.4; c.fillStyle = '#fbf1d8'; for (const s of [-1, 1]) { c.beginPath(); c.ellipse(s * 12, 0, 4.5 - (s > 0 ? hit * 2 : 0), 17, 0, 0, TAU); c.fill(); c.stroke(); }
  c.restore();
  const stick = (x, y, a, len, w, knob) => { c.save(); c.translate(x, y); c.rotate(a); c.strokeStyle = INK; c.lineWidth = w + 2.4; c.beginPath(); c.moveTo(0, 0); c.lineTo(len, 0); c.stroke(); c.strokeStyle = '#c98f4e'; c.lineWidth = w; c.stroke(); if (knob) { c.fillStyle = '#c98f4e'; c.strokeStyle = INK; c.lineWidth = 2; c.beginPath(); c.arc(len, 0, 5, 0, TAU); c.fill(); c.stroke(); } c.restore(); };
  stick(66, 48, 0.2 + hit * 0.75, 26, 3.4, true); stick(52, 88, -0.5 - tick * 0.35, 13, 2, false);
}

// Kelimeleri tek tek görünür yapar. from: ilk kelimenin gecikmesi, gap: kelimelerin arası (ms)
export function spoken(nodes, from, gap = 150) {
  let i = 0;
  const each = (node) => {
    if (node.nodeType !== 3) { if (node.matches?.('.redacted, .whole')) { node.classList.add('word'); node.style.animationDelay = `${from + i++ * gap}ms`; } else [...node.childNodes].forEach(each); return; }
    node.replaceWith(...node.textContent.split(/(\s+)/).filter(Boolean).map((w) => (/^\s+$/.test(w) ? w : h('span', { class: 'word', style: { 'animation-delay': `${from + i++ * gap}ms` } }, w))));
  };
  nodes.forEach(each);
}

// host: yazının kutusu, key: aynı haber ikinci kez okunmasın, live: şimdi mi okunuyor
export function cry(host, key, parts, live) {
  if (host.dataset.key === key) return;
  host.dataset.key = key;
  const size = 88, k = min(2, devicePixelRatio || 1), face = h('canvas', { width: size * k, height: size * k, 'aria-hidden': 'true' }), c = face.getContext('2d', { willReadFrequently: true }), text = h('p', {}, ...parts);
  live &&= !calm();
  host.replaceChildren(face, text);
  drummer(c, size, 0, false);
  if (!live) return;
  spoken([...text.childNodes], 250);
  play('davul');
  const start = performance.now();
  requestAnimationFrame(function step(now) { if (!face.isConnected) return; const t = max(0, now - start), on = t < 2500; drummer(c, size, t, on); if (on) requestAnimationFrame(step); });
}
