// Dolmuş yolculuğunun kabuğu: tam ekran resim, geçme tuşu ve yeni ekrana bağlanış. Camın dışını her modun kendi dosyası çizer.
const SKIP_AFTER = 350, PATIENCE = 2500; // binerken basılan tuş yolu atlamasın; varılan yer en çok bu kadar beklenir (ms)

// until: kaç saniye sürer, tick(t): sesler, paint(ctx, w, h, t): resim, leave(): iniş sesi, end: son karenin rengi (boşsa son resim durur)
// early ve ready(): zemini uzun hazırlanan yerler için. Yeni ekran early saniyesinde arkada kurulur, yol o hazır olana kadar sürer
export function journey({ until, end = null, early = until, ready = () => true, tick = () => {}, paint, leave = () => {} }, apply) {
  const canvas = Object.assign(document.createElement('canvas'), { id: 'ride' }), ctx = canvas.getContext('2d');
  const hint = Object.assign(document.createElement('p'), { id: 'ride-skip', textContent: 'Geçmek için tıkla' });
  document.body.append(canvas, hint);
  const fit = () => { const k = Math.min(devicePixelRatio || 1, 1.5); canvas.width = innerWidth * k; canvas.height = innerHeight * k; ctx.setTransform(k, 0, 0, k, 0, 0); };
  fit();
  addEventListener('resize', fit);
  const start = performance.now();
  let done = false, skipped = false, landed = 0;

  return new Promise((resolve) => {
    const skip = (e) => { if (performance.now() - start > SKIP_AFTER && !e.repeat) { e.preventDefault?.(); skipped = true; hint.remove(); step(performance.now(), true); } };
    addEventListener('pointerdown', skip);
    addEventListener('keydown', skip);
    const land = () => { landed = performance.now(); apply(); resolve(); };
    async function finish() {
      if (done) return;
      done = true;
      removeEventListener('pointerdown', skip);
      removeEventListener('keydown', skip);
      removeEventListener('resize', fit);
      if (end) { ctx.fillStyle = end; ctx.fillRect(0, 0, innerWidth, innerHeight); }
      leave();
      if (!landed) { await new Promise((r) => setTimeout(r, 60)); land(); }
      hint.remove();
      canvas.animate({ opacity: [1, 0] }, { duration: 420, delay: 160, easing: 'ease-out', fill: 'forwards' });
      setTimeout(() => canvas.remove(), 600);
    }
    function step(now, once = false) {
      if (done) return;
      const t = Math.max(0, now - start) / 1000, over = skipped || t >= until;
      if (document.hidden) return finish();
      if (!landed && early < until && (skipped || t >= early)) land();
      if (over && (ready() || (landed && performance.now() - landed > PATIENCE))) return finish();
      if (once) return;
      tick(t);
      paint(ctx, innerWidth, innerHeight, t);
      hint.style.opacity = Math.min(0.7, Math.max(0, t - 0.8));
      requestAnimationFrame(step);
    }
    step(start);
  });
}
