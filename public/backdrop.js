// Panonun arkasında duran tek resimlik sahne: PvP'nin sorgu masası, FERMAN'ın otağı. Ekran boyu değişmedikçe bir kez çizilir.
// paint(c, w, h, scene): resim. Dönen işlev sahneyi açar kapatır ve yeni açıldıysa true verir
export function backdrop(id, paint) {
  let canvas = null, size = '', scene = '', timer = 0;
  const draw = () => {
    const w = innerWidth, h = innerHeight, k = Math.min(2, devicePixelRatio || 1), c = canvas.getContext('2d'), key = `${w}x${h}x${k}${scene}`;
    if (size === key) return;
    size = key;
    canvas.width = w * k; canvas.height = h * k;
    c.setTransform(k, 0, 0, k, 0, 0);
    paint(c, w, h, scene);
  };
  // next: 'picking', 'final' ya da boş. linger: damga inerken sahne bir süre daha durur, sonra çekilir (ms)
  return (next, linger = 0) => {
    if (!next && !canvas) return false;
    if (!canvas) {
      canvas = Object.assign(document.createElement('canvas'), { id });
      canvas.classList.add('backdrop');
      document.getElementById('overlay').before(canvas);
      addEventListener('resize', () => { if (canvas.classList.contains('on')) draw(); });
      canvas.addEventListener('contextrestored', () => { size = ''; draw(); });
    }
    const was = canvas.classList.contains('on') && !timer;
    if (next) {
      clearTimeout(timer); timer = 0;
      scene = next;
      draw();
      canvas.className = 'backdrop on';
      return !was;
    }
    if (!was) return false;
    const leave = () => { timer = 0; canvas.classList.remove('on'); setTimeout(() => { if (!timer) canvas.classList.remove('hold'); }, 240); };
    if (linger) { canvas.classList.add('hold'); timer = setTimeout(leave, linger); } else leave();
    return false;
  };
}
