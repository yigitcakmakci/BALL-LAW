// Klavye ve dokunmatik kontroller. Yön [-1, 1] aralığında x/y olarak bildirilir.
const KEYS = {
  ArrowLeft: 'l', KeyA: 'l', ArrowRight: 'r', KeyD: 'r',
  ArrowUp: 'u', KeyW: 'u', ArrowDown: 'd', KeyS: 'd',
};

export function setupInput({ onMove, onDash, enabled }) {
  const held = new Set();
  let last = '0,0', lastSent = 0, pending = null;

  function emit(x, y) {
    x = Math.round(x * 100) / 100;
    y = Math.round(y * 100) / 100;
    if (`${x},${y}` === last) return;
    clearTimeout(pending);
    const wait = 33 - (performance.now() - lastSent);
    const go = () => { last = `${x},${y}`; lastSent = performance.now(); onMove(x, y); };
    if (wait <= 0 || (!x && !y)) go(); else pending = setTimeout(go, wait);
  }

  function keys() {
    const dirs = new Set([...held].map((c) => KEYS[c]));
    const x = dirs.has('r') - dirs.has('l'), y = dirs.has('d') - dirs.has('u');
    const l = Math.hypot(x, y) || 1;
    emit(x / l, y / l);
  }

  const typing = (e) => e.target.closest?.('input, textarea');

  addEventListener('keydown', (e) => {
    if (typing(e) || !enabled() || e.ctrlKey || e.metaKey || e.altKey) return;
    if (KEYS[e.code]) { held.add(e.code); keys(); e.preventDefault(); }
    if (e.code === 'Space') { if (!e.repeat) onDash(); e.preventDefault(); }
  });
  addEventListener('keyup', (e) => { if (held.delete(e.code)) keys(); });
  addEventListener('blur', () => { held.clear(); emit(0, 0); });

  stickPad(document.getElementById('stick'), (x, y) => { const l = Math.hypot(x, y); emit(l < 0.18 ? 0 : x, l < 0.18 ? 0 : y); });
  document.getElementById('dash').addEventListener('pointerdown', (e) => { e.preventDefault(); if (enabled()) onDash(); });
  return { release() { held.clear(); emit(0, 0); } }; // basılı tuşlar bırakılmış sayılır
}

// Dokunmatik çubuk: parmağın değdiği yer merkez olur, onMove(x, y) boyu en çok 1 olan yönü alır
export function stickPad(el, onMove) {
  const knob = el.firstElementChild, REACH = 46;
  let finger = null, ox = 0, oy = 0;
  const show = (x, y) => { knob.style.setProperty('--x', `${x * REACH}px`); knob.style.setProperty('--y', `${y * REACH}px`); onMove(x, y); };
  el.addEventListener('pointerdown', (e) => {
    if (finger !== null) return;
    finger = e.pointerId;
    el.setPointerCapture(finger);
    const r = el.getBoundingClientRect();
    ox = e.clientX; oy = e.clientY;
    knob.style.left = `${ox - r.left}px`;
    knob.style.top = `${oy - r.top}px`;
    el.classList.add('on');
  });
  el.addEventListener('pointermove', (e) => {
    if (e.pointerId !== finger) return;
    let x = (e.clientX - ox) / REACH, y = (e.clientY - oy) / REACH;
    const l = Math.hypot(x, y);
    if (l > 1) { x /= l; y /= l; }
    show(x, y);
  });
  const release = (e) => {
    if (e.pointerId !== finger) return;
    finger = null;
    el.classList.remove('on');
    show(0, 0);
  };
  el.addEventListener('pointerup', release);
  el.addEventListener('pointercancel', release);
}
