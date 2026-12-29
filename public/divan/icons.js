// Haritadaki yer işaretleri: 24x24 kutuda, tek renk mürekkeple. Kale ve Payitaht ayrı çizilir.
const D = {
  Değirmen: 'M9 22l1.5-11h3L15 22zM12 10L4 3M12 10l8-7M12 10l-7 8M12 10l7 8', Köprübaşı: 'M1 11h22M3 11v9M21 11v9M5 20a7 7 0 0 1 14 0', Kuyular: 'M5 13h14v8H5zM7 13V5M17 13V5M4 5l8-3 8 3M12 5v5',
  Bağlar: 'M12 3v4M8.5 9a2.3 2.3 0 1 0 .1 0M15.5 9a2.3 2.3 0 1 0 .1 0M12 13a2.3 2.3 0 1 0 .1 0M12 7c3-4 6-3 7-3-1 3-4 4-7 3', İskele: 'M3 14h18l-3 6H6zM12 14V3M12 4l7 7h-7', Yayla: 'M2 20l7-13 5 9 3-5 5 9zM7 11l2 2 2-2',
  Maden: 'M4 21L17 6M9 4c5-2 10 1 12 7M3 21h7', Tuzla: 'M3 20h18M5 20l4-8 3 5 3-9 4 12',
  Çarşı: 'M3 9h18v3H3zM5 12v9M19 12v9M9 21v-5a3 3 0 0 1 6 0v5M4 9l2-5h12l2 5', Hamam: 'M3 21v-6a9 8 0 0 1 18 0v6zM12 7V3M8 15h.1M12 12h.1M16 15h.1', Medrese: 'M4 20V5c4-2 7-1 8 1 1-2 4-3 8-1v15c-4-2-7-1-8 1-1-2-4-3-8-1zM12 6v15',
  Kervansaray: 'M3 21V8h3V5h3v3h6V5h3v3h3v13zM9 21v-5a3 3 0 0 1 6 0v5', Bedesten: 'M2 12a5 5 0 0 1 10 0 5 5 0 0 1 10 0v9H2zM12 12v9', Darphane: 'M8 8a5 3 0 1 0 .1 0M3 11v4c0 4 10 4 10 0v-4M16 13a4 2.5 0 1 0 .1 0M12 16v3c0 3 8 3 8 0v-3',
  Saraçhane: 'M4 9c3 3 12 3 16-1 1 4 0 7-3 8v4M7 16c-3-1-4-4-3-7M7 16v4M7 16c3 1 7 1 10 0', Tophane: 'M3 15L18 6l2 4L6 18zM8 19a3 3 0 1 0 .1 0',
};
const paths = {};
export function place(c, name, x, y, k, ink) {
  const p = (paths[name] ??= new Path2D(D[name]));
  c.save(); c.translate(x - 12 * k, y - 12 * k); c.scale(k, k); c.strokeStyle = ink; c.lineWidth = 1.7; c.lineJoin = c.lineCap = 'round'; c.stroke(p); c.restore();
}
// Kale: iki kule, mazgal ve kapı; fill sahibinin rengi
export function castle(c, x, y, k, fill, ink, wall = true) {
  c.save(); c.translate(x, y); c.scale(k, k); c.lineJoin = 'round'; c.lineWidth = 2; c.strokeStyle = ink;
  const box = (l, t, w, h, f) => { c.fillStyle = f; c.beginPath(); c.moveTo(l, t + h); c.lineTo(l, t); const n = w > 12 ? 3 : 2, u = w / (n * 2 - 1); for (let i = 0; i < n; i++) { c.lineTo(l + i * 2 * u, t - 4); c.lineTo(l + (i * 2 + 1) * u, t - 4); c.lineTo(l + (i * 2 + 1) * u, t); if (i < n - 1) c.lineTo(l + (i + 1) * 2 * u, t); } c.lineTo(l + w, t + h); c.closePath(); c.fill(); c.stroke(); };
  if (wall) box(-13, -3, 26, 15, '#e4d2a8'); else { c.fillStyle = '#cdb98c'; c.beginPath(); c.moveTo(-13, 12); c.lineTo(-13, 5); c.lineTo(-8, 8); c.lineTo(-4, 4); c.lineTo(1, 9); c.lineTo(6, 5); c.lineTo(13, 8); c.lineTo(13, 12); c.closePath(); c.fill(); c.stroke(); }
  box(-19, -10, 10, 22, '#efe0ba'); box(9, -10, 10, 22, '#efe0ba');
  c.fillStyle = ink; c.beginPath(); c.moveTo(-4, 12); c.lineTo(-4, 6); c.arc(0, 6, 4, Math.PI, 0); c.lineTo(4, 12); c.fill();
  for (const s of [-14, 14]) { c.beginPath(); c.moveTo(s, -14); c.lineTo(s, -25); c.stroke(); c.fillStyle = fill; c.beginPath(); c.moveTo(s, -25); c.lineTo(s + 10, -21.5); c.lineTo(s, -18); c.closePath(); c.fill(); c.stroke(); }
  c.restore();
}
// Payitaht: üç kubbe, iki minare
export function palace(c, x, y, k, ink) {
  c.save(); c.translate(x, y); c.scale(k, k); c.lineJoin = 'round'; c.lineWidth = 2; c.strokeStyle = ink;
  const dome = (cx, by, r, f) => { c.fillStyle = f; c.beginPath(); c.moveTo(cx - r, by); c.bezierCurveTo(cx - r, by - r * 1.1, cx - r * 0.2, by - r * 1.05, cx, by - r * 1.35); c.bezierCurveTo(cx + r * 0.2, by - r * 1.05, cx + r, by - r * 1.1, cx + r, by); c.closePath(); c.fill(); c.stroke(); };
  for (const s of [-24, 24]) { c.fillStyle = '#efe0ba'; c.beginPath(); c.rect(s - 2.5, -16, 5, 30); c.fill(); c.stroke(); c.fillStyle = '#c79a3b'; c.beginPath(); c.moveTo(s - 3.5, -16); c.lineTo(s, -27); c.lineTo(s + 3.5, -16); c.closePath(); c.fill(); c.stroke(); }
  c.fillStyle = '#efe0ba'; c.beginPath(); c.rect(-19, 0, 38, 14); c.fill(); c.stroke();
  dome(-12, 0, 7, '#d9b65a'); dome(12, 0, 7, '#d9b65a'); dome(0, 0, 11, '#e6c25f');
  c.fillStyle = ink; for (const s of [-12, 0, 12]) { c.beginPath(); c.moveTo(s - 3, 14); c.lineTo(s - 3, 8); c.arc(s, 8, 3, Math.PI, 0); c.lineTo(s + 3, 14); c.fill(); }
  c.restore();
}
