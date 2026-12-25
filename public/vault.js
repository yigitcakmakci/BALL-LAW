// Bellekte bekleyen resimlerin bekçisi. Zemin, asker ve yazı resimleri bir kez çizilip ayrı tuvallerde saklanır.
// Ekran kartı sıfırlanınca (sürücü hatası, uyku, belleğin dolması) tarayıcı bunların içini boşaltır ve kendisi geri
// getirmez. Burada fark edilir, onWipe ile yazılan herkes sakladığını baştan çizer.
const EVERY = 5000; // resmin yerinde olduğuna bu kadar ms'de bir bakılır
const heirs = [];
let timer = 0, due = 0, looking = false, strikes = 0, soft = false, eye = null;

export const onWipe = (fn) => heirs.push(fn);

function wipe() {
  clearTimeout(timer);
  timer = 0;
  for (const fn of heirs) fn();
}
const soon = (ms) => { clearTimeout(timer); timer = setTimeout(wipe, ms); };

// Saklanacak bir resim için tuval. Ekran kartında üst üste kaybolursa sonrakiler ana bellekte tutulur, orada silinmez.
export function store(width, height) {
  const canvas = Object.assign(document.createElement('canvas'), { width, height });
  canvas.getContext('2d', soft ? { willReadFrequently: true } : undefined);
  canvas.addEventListener?.('contextlost', () => soon(1200));
  canvas.addEventListener?.('contextrestored', () => { if (timer) soon(60); }); // hepsi geri gelince bir kez
  return canvas;
}

// İşi biten büyük resim ekran kartında yer tutmasın; tarayıcının çöp toplaması gecikebilir
export const drop = (canvas) => { if (canvas) canvas.width = canvas.height = 0; };

// Haber vermeden boşalanı yakalar: resmin ortasından ince bir şerit alıp dolu mu diye bakar. Resim baştan başa dolu olmalıdır.
export function guard(canvas, now = performance.now()) {
  if (looking || timer || now < due || !canvas.width || !globalThis.createImageBitmap) return;
  looking = true;
  due = now + EVERY;
  createImageBitmap(canvas, 0, canvas.height >> 1, canvas.width, 1).then((strip) => {
    eye ??= Object.assign(document.createElement('canvas'), { width: 64, height: 1 }).getContext('2d', { willReadFrequently: true });
    eye.imageSmoothingEnabled = false;
    eye.clearRect(0, 0, 64, 1);
    eye.drawImage(strip, 0, 0, 64, 1);
    strip.close();
    if (eye.getImageData(0, 0, 64, 1).data.every((v, i) => i % 4 < 3 || v > 250)) { strikes = 0; return; }
    if (++strikes > 1) soft = true;
    due = now + EVERY * strikes; // yeniden çizilmesine vakit tanı
    wipe();
  }).catch(() => {}).finally(() => { looking = false; });
}
export const checkNow = () => { due = 0; };
globalThis.document?.addEventListener?.('visibilitychange', checkNow);
