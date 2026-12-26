// Sorgu masası: tutanak burada yazılır, dosya burada kapanır. Ekranın arkasında duran tek bir tuvaldir.
import { pick } from '../night.js';

const TAU = Math.PI * 2, { sin, cos, max, min, floor } = Math;
let canvas = null, size = '', whole = false, timer = 0;

// scene: 'picking', 'final' ya da boş. linger: damga inerken masa bir süre daha durur, sonra çekilir (ms)
export function desk(scene, linger = 0) {
  const on = !!scene;
  if (!on && !canvas) return false;
  if (!canvas) {
    canvas = Object.assign(document.createElement('canvas'), { id: 'desk' });
    document.getElementById('overlay').before(canvas);
    addEventListener('resize', () => { if (canvas.classList.contains('on')) paint(); });
    canvas.addEventListener('contextrestored', () => { size = ''; paint(); });
  }
  const was = canvas.classList.contains('on') && !timer;
  if (on) {
    clearTimeout(timer); timer = 0;
    whole = scene === 'final';
    paint();
    canvas.className = 'on';
    return !was;
  }
  if (!was) return false;
  const leave = () => { timer = 0; canvas.classList.remove('on'); setTimeout(() => { if (!timer) canvas.classList.remove('hold'); }, 240); };
  if (linger) { canvas.classList.add('hold'); timer = setTimeout(leave, linger); } else leave();
  return false;
}

function paint() {
  const w = innerWidth, h = innerHeight, k = min(2, devicePixelRatio || 1), c = canvas.getContext('2d');
  if (size === `${w}x${h}x${k}${whole}`) return;
  size = `${w}x${h}x${k}${whole}`;
  canvas.width = w * k; canvas.height = h * k;
  c.setTransform(k, 0, 0, k, 0, 0);
  wood(c, w, h);
  const mid = w / 2, wide = min(620, w / 2 - 14), pad = whole ? wide * 2 + 44 : 446; // altlık: tutanağın ya da bütün dosyanın altında
  // Yazı altlığı
  c.fillStyle = 'rgba(4,3,3,.5)'; c.fillRect(mid - wide - 14, 34, pad, h - 58);
  c.fillStyle = '#1d3329'; c.fillRect(mid - wide - 22, 26, pad, h - 58);
  c.strokeStyle = '#2b4a3b'; c.lineWidth = 2; c.strokeRect(mid - wide - 15, 33, pad - 14, h - 72);
  for (const [x, y, a] of [[mid - wide - 22, 26, 0], [mid - wide - 22 + pad, 26, 1], [mid - wide - 22 + pad, h - 32, 2], [mid - wide - 22, h - 32, 3]]) { c.save(); c.translate(x, y); c.rotate(a * Math.PI / 2); c.fillStyle = '#3a2419'; c.beginPath(); c.moveTo(0, 0); c.lineTo(46, 0); c.lineTo(0, 46); c.fill(); c.restore(); }
  // Geniş ekranda kenarlarda kalan öteberi
  folders(c, mid - 850, h * 0.36);
  tea(c, mid + 790, h * 0.3);
  stampPad(c, mid + 800, h * 0.62);
  pen(c, mid - 770, h * 0.8, -0.9);
  // Lambanın ışığı dışındaki her yer karanlık
  const lx = mid - wide + 200, g = c.createRadialGradient(lx, h * 0.34, 60, lx + w * 0.16, h * 0.46, max(w * 0.68, h * 0.9));
  g.addColorStop(0, 'rgba(255,206,130,.2)'); g.addColorStop(0.28, 'rgba(120,80,40,.05)'); g.addColorStop(0.62, 'rgba(5,5,8,.52)'); g.addColorStop(1, 'rgba(3,4,7,.93)');
  c.fillStyle = g; c.fillRect(0, 0, w, h);
}

function wood(c, w, h) {
  c.fillStyle = '#3a271b'; c.fillRect(0, 0, w, h);
  for (let y = 0, i = 0; y < h; y += 118, i++) {
    c.fillStyle = `rgba(${pick(i, 1) > 0.5 ? '255,214,160' : '0,0,0'},${0.03 + pick(i, 2) * 0.05})`; c.fillRect(0, y, w, 118);
    for (let k = 0; k < 15; k++) { // damarlar
      const at = y + 6 + pick(i * 20 + k, 3) * 106, bend = (pick(i * 20 + k, 4) - 0.5) * 16;
      c.strokeStyle = `rgba(18,9,4,${0.12 + pick(i * 20 + k, 5) * 0.2})`; c.lineWidth = 0.6 + pick(i * 20 + k, 6) * 1.5;
      c.beginPath(); c.moveTo(0, at); c.bezierCurveTo(w * 0.3, at + bend, w * 0.62, at - bend, w, at + bend * 0.4); c.stroke();
    }
    c.fillStyle = 'rgba(8,4,2,.6)'; c.fillRect(0, y, w, 2);
  }
  c.strokeStyle = 'rgba(16,8,4,.4)'; c.lineWidth = 3; // bardak izleri
  for (const [x, y, r, a] of [[w * 0.93, h * 0.86, 31, 5], [w * 0.955, h * 0.83, 31, 4]]) { c.beginPath(); c.arc(x, y, r, 0.4, a); c.stroke(); }
}
const at = (c, x, y, a, fn) => { c.save(); c.translate(x, y); c.rotate(a); fn(); c.restore(); };
const slab = (c, x, y, w, h, r, fill) => { c.fillStyle = fill; c.beginPath(); c.roundRect(x, y, w, h, r); c.fill(); };
function folders(c, x, y) {
  for (const [dx, dy, a, tone] of [[-8, 26, -0.09, '#8a6d42'], [6, 8, 0.05, '#a18150'], [0, 0, -0.03, '#b6955f']]) at(c, x + dx, y + dy, a, () => { slab(c, -100, -136, 212, 288, 4, 'rgba(4,3,3,.45)'); slab(c, -106, -156, 84, 26, 5, tone); slab(c, -106, -142, 212, 284, 4, tone); c.strokeStyle = 'rgba(40,24,10,.5)'; c.lineWidth = 1.5; c.strokeRect(-105, -141, 210, 282); });
  at(c, x, y, -0.03, () => { slab(c, -62, -92, 124, 54, 2, '#ece6d6'); c.fillStyle = '#39342c'; for (const [q, l] of [[-78, 92], [-66, 70], [-54, 84]]) c.fillRect(-50, q, l, 4); });
}
function tea(c, x, y) {
  c.fillStyle = 'rgba(4,3,3,.5)'; c.beginPath(); c.arc(x + 7, y + 10, 62, 0, TAU); c.fill();
  for (const [r, f] of [[60, '#d9d6cc'], [52, '#c4c0b4'], [48, '#e6e3da'], [31, '#8f3b1a'], [27, '#7a2a10']]) { c.fillStyle = f; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); }
  c.strokeStyle = 'rgba(255,255,255,.75)'; c.lineWidth = 2.5; c.beginPath(); c.arc(x, y, 31, 0, TAU); c.stroke();
  c.strokeStyle = 'rgba(255,190,120,.6)'; c.lineWidth = 3; c.beginPath(); c.arc(x, y, 22, 3.5, 4.8); c.stroke();
  at(c, x + 34, y + 30, 0.7, () => { slab(c, -4, -3, 58, 5, 2, '#b8bcc0'); c.fillStyle = '#c9cdd1'; c.beginPath(); c.ellipse(-10, 0, 13, 7, 0, 0, TAU); c.fill(); });
  slab(c, x - 48, y + 18, 17, 13, 2, '#f4f2ec');
}
function stampPad(c, x, y) {
  at(c, x, y, 0.12, () => { slab(c, -58, -34, 124, 84, 6, 'rgba(4,3,3,.5)'); slab(c, -62, -42, 124, 84, 6, '#2a3038'); slab(c, -54, -34, 108, 68, 3, '#5e1712'); slab(c, -54, -34, 108, 22, 3, 'rgba(0,0,0,.2)'); });
  at(c, x - 4, y + 104, -0.2, () => { slab(c, -30, -22, 70, 52, 6, 'rgba(4,3,3,.5)'); slab(c, -36, -28, 72, 52, 6, '#6b4a2c'); slab(c, -30, -22, 60, 40, 4, '#7d5836'); c.fillStyle = '#4a3019'; c.beginPath(); c.arc(0, -2, 17, 0, TAU); c.fill(); c.fillStyle = '#93683f'; c.beginPath(); c.arc(-3, -5, 12, 0, TAU); c.fill(); });
}
function pen(c, x, y, a) { at(c, x, y, a, () => { slab(c, -78, 4, 160, 10, 5, 'rgba(4,3,3,.45)'); slab(c, -80, -5, 118, 11, 5, '#12171f'); slab(c, 26, -6, 54, 13, 6, '#1f2733'); slab(c, 40, -8, 34, 3, 1, '#c9a24a'); c.fillStyle = '#c9a24a'; c.beginPath(); c.moveTo(-80, -4); c.lineTo(-98, 0.5); c.lineTo(-80, 5); c.fill(); }); }
