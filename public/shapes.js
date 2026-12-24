// Arena biçimleri. Kimin düştüğünü sunucu, kenarın nerede göründüğünü tarayıcı buradan hesaplar.
// Bütün ölçüler o anki yarıçapın (R) oranıdır, arena küçülürken biçim bozulmaz.

export const HOLE = 0.25; // deliğin yarıçapı
const ISLE = 0.44, ISLE_X = 0.56; // adaların yarıçapı ve merkezden uzaklığı
const BRIDGE = 0.12; // köprünün yarı genişliği

// edge: boşluğa bundan yakın olan "kenarda" sayılır. center: "orta" dairesi. min: en az oyuncu.
// size: dar biçimler biraz daha büyük kurulur. grip: oralarda zemin daha çok tutar, darbeyle daha az uçulur.
export const SHAPES = {
  disc: { edge: 0.22, center: 0.22, size: 1, grip: 1 },
  ring: { name: 'Ortası delik arena', edge: 0.13, center: 0.5, size: 1.15, grip: 1.45 },
  twin: { name: 'İki adalı arena', edge: 0.13, center: 0.22, min: 4, size: 1.25, grip: 1.8 },
  spin: { name: 'Dönen arena', edge: 0.22, center: 0.22, size: 1, grip: 1 },
};

// En yakın boşluğa uzaklık. Eksiyse boşluktadır.
export function margin(shape, x, y, R) {
  const d = Math.hypot(x, y);
  if (shape === 'ring') return Math.min(R - d, d - HOLE * R);
  if (shape !== 'twin') return R - d;
  const isle = ISLE * R - Math.hypot(Math.abs(x) - ISLE_X * R, y);
  return Math.abs(x) < ISLE_X * R ? Math.max(isle, BRIDGE * R - Math.abs(y)) : isle;
}

// i. oyuncunun başlangıç yeri; n: oyuncu sayısı, turn: rastgele açı
export function startAt(shape, i, n, turn, R) {
  if (shape !== 'twin') {
    const a = turn + (i / n) * Math.PI * 2, d = shape === 'ring' ? 0.65 * R : 0.6 * R;
    return { x: Math.cos(a) * d, y: Math.sin(a) * d };
  }
  const side = i % 2 ? 1 : -1, a = turn + (Math.floor(i / 2) / Math.ceil(n / 2)) * Math.PI * 2;
  return { x: side * ISLE_X * R + Math.cos(a) * 0.23 * R, y: Math.sin(a) * 0.23 * R };
}

// Botun tehlikedeyken kaçacağı yer
export function refuge(shape, x, y, R) {
  if (shape === 'ring') { const d = Math.hypot(x, y) || 1; return { x: (x / d) * 0.65 * R, y: (y / d) * 0.65 * R }; }
  if (shape === 'twin') return { x: Math.sign(x || 1) * ISLE_X * R, y: 0 };
  return { x: 0, y: 0 };
}

// Botun hedefe giderken boşluğa düşmemek için yöneleceği ara nokta
export function route(shape, from, to, R) {
  if (shape === 'ring') {
    const a = Math.atan2(from.y, from.x);
    const turn = Math.atan2(Math.sin(Math.atan2(to.y, to.x) - a), Math.cos(Math.atan2(to.y, to.x) - a));
    if (Math.abs(turn) < 0.6) return to;
    const b = a + Math.sign(turn) * 0.6;
    return { x: Math.cos(b) * 0.65 * R, y: Math.sin(b) * 0.65 * R };
  }
  if (shape === 'twin' && from.x * to.x < 0) {
    const lined = Math.abs(from.y) < BRIDGE * R * 0.6; // köprünün ağzına hizalandı mı
    return { x: Math.sign(lined ? to.x : from.x) * 0.32 * R, y: 0 };
  }
  return to;
}

export const onBridge = (shape, x, y, R) => shape === 'twin' && Math.abs(x) < 0.34 * R && Math.abs(y) < BRIDGE * R * 0.75;

const TAU = Math.PI * 2;

// Zeminin sınırını çizim yoluna ekler. grow: bu kadar dışarı (eksiyse içeri) kaydırır.
export function outline(ctx, shape, R, grow = 0) {
  if (shape !== 'twin') {
    ctx.arc(0, 0, Math.max(0, R + grow), 0, TAU);
    if (shape === 'ring') {
      const h = Math.max(0, HOLE * R - grow);
      ctx.moveTo(h, 0);
      ctx.arc(0, 0, h, 0, TAU, true); // ters yönde: ortası boş kalır
    }
    return;
  }
  const r = Math.max(1, ISLE * R + grow), w = Math.max(0, BRIDGE * R + grow), a = Math.asin(Math.min(1, w / r));
  ctx.arc(ISLE_X * R, 0, r, a - Math.PI, Math.PI - a);
  ctx.arc(-ISLE_X * R, 0, r, a, TAU - a);
  ctx.closePath();
}

// Mühür halkaları: [merkez x, yarıçap]
export const seals = (shape, R) => (shape === 'twin' ? [[-ISLE_X * R, ISLE * R], [ISLE_X * R, ISLE * R]] : [[0, R]]);

// "Kenar" yasasının kesik çizgileri: [merkez x, yarıçap]
export function edgeRings(shape, R) {
  const { edge } = SHAPES[shape];
  if (shape === 'twin') return [[-ISLE_X * R, (ISLE - edge) * R], [ISLE_X * R, (ISLE - edge) * R]];
  return shape === 'ring' ? [[0, (1 - edge) * R], [0, (HOLE + edge) * R]] : [[0, (1 - edge) * R]];
}
