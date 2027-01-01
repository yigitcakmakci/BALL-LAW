// Gazetenin fotoğrafı: maçın en utanılacak anı. Herkesin kendi ekranından kesilir, hiçbir yere gönderilmez;
// gazetedeki ve paylaşılan görseldeki hâli noktalı baskıdır.
import { store } from './vault.js';

const W = 800, H = 450, DOT = 5, { min, max, random, round, sqrt, PI } = Math;
export const RANK = { fall: 1, law: 2, own: 3 }; // düşüş, yasa yüzünden düşüş, kendi yasası

// Noktalı baskı: renk soluk kalır, koyuluk noktaların büyüklüğüyle verilir
function print(shot) {
  const out = store(W, H), c = out.getContext('2d'), px = shot.getContext('2d').getImageData(0, 0, W, H).data;
  c.drawImage(shot, 0, 0); c.globalCompositeOperation = 'saturation'; c.fillStyle = 'rgba(128,128,128,.35)'; c.fillRect(0, 0, W, H);
  c.globalCompositeOperation = 'screen'; c.fillStyle = '#3d3628'; c.fillRect(0, 0, W, H); c.globalCompositeOperation = 'multiply'; c.fillStyle = '#f4ecd8'; c.fillRect(0, 0, W, H);
  c.fillStyle = 'rgba(28,24,32,.5)'; c.beginPath();
  for (let r = 0, y = 0; y < H + DOT; r++, y += DOT * 0.5) for (let x = (r % 2) * DOT * 0.5; x < W + DOT; x += DOT) {
    const i = (min(H - 1, round(y)) * W + min(W - 1, round(x))) * 4, dark = 1 - (px[i] * 0.3 + px[i + 1] * 0.59 + px[i + 2] * 0.11) / 255, s = DOT * 0.5 * sqrt(max(0, dark - 0.12)) * 0.95;
    if (s > 0.45) { c.moveTo(x + s, y); c.arc(x, y, s, 0, 2 * PI); }
  }
  c.fill(); return out;
}

export function createCamera() {
  let best = null, aimed = null, tries = 0;
  return {
    reset() { best = aimed = null; tries = 0; },
    // rank: RANK, caption: altındaki yazı, frame(): { canvas, x, y, w } kesilecek yer (tuvalin pikseliyle; x, y ortası). Eşitler arasında kura çekilir
    aim(rank, caption, frame, wait = 230) {
      const kept = aimed?.rank ?? best?.rank ?? 0; tries = rank > kept ? 1 : tries + (rank === kept);
      if (rank < kept || (rank === kept && random() > 1 / tries)) return;
      aimed = { rank, caption, frame, at: performance.now() + wait };
    },
    // Kare çizildikten hemen sonra çağrılır: tuvalin içi o an doludur
    tick(now) {
      if (!aimed || now < aimed.at) return; const { rank, caption, frame } = aimed; aimed = null;
      try {
        const f = frame(); if (!f?.canvas?.width) return;
        const w = min(f.canvas.width, f.canvas.height * W / H, f.w ?? Infinity), h = w * H / W, x = min(f.canvas.width - w, max(0, f.x - w / 2)), y = min(f.canvas.height - h, max(0, f.y - h / 2));
        const shot = store(W, H); shot.getContext('2d').drawImage(f.canvas, x, y, w, h, 0, 0, W, H); best = { rank, caption, shot };
      } catch { /* çekilemeyen fotoğraf gazeteyi durdurmaz */ }
    },
    // Gazeteye giren: { canvas, caption } ya da null
    photo() { if (!best) return null; best.sheet ??= print(best.shot); return { canvas: best.sheet, caption: best.caption }; },
  };
}

// Altyazılar: ad yalın kalır, ek almaz
const SAY = {
  own: [(n, l) => `${n}. Arkadaki yazıyı da kendi yazmıştı: ${l}.`, (n, l) => `Suçlu ile mağdur aynı karede: ${n}. ${l}.`, (n, l) => `${n}, ${l} ile tanışırken. Yazan da kendisi.`],
  law: [(n, l) => `${l} iş üstünde. Kurban: ${n}.`, (n, l) => `${n}. Sebep: ${l}.`, (n, l) => `Görgü tanıkları ${l} diyor. Giden: ${n}.`],
  fall: [(n) => `${n}, son görüldüğü yer.`, (n) => `${n}. Ailesi haberdar edildi.`, (n) => `Kadrajın ortasındaki: ${n}. Birazdan değildi.`],
};
export const captionOf = (kind, name, law, turn) => `${SAY[kind][(name.length + turn) % SAY[kind].length](name, law)}`;
