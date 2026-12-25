// Çalgılar: müzisyenlerin elinde, hanın duvarında ve çalgı alan oyuncuda aynı çizim. Merkezi (0, 0).
const INK = '#1c2430', TAU = Math.PI * 2;
const { PI } = Math;
export function tool(c, id, s = 1) {
  c.save(); c.scale(s, s); c.strokeStyle = INK; c.lineWidth = 2.5; c.lineJoin = 'round';
  const fill = (color) => { c.fillStyle = color; c.fill(); c.stroke(); }, box = (x, y, w, h, color, r = 2) => { c.beginPath(); c.roundRect(x, y, w, h, r); fill(color); };
  const strings = (x0, x1, y, n, gap) => { c.strokeStyle = 'rgba(255,248,220,.8)'; c.lineWidth = 1; c.beginPath(); for (let i = 0; i < n; i++) { c.moveTo(x0, y + i * gap); c.lineTo(x1, y + i * gap); } c.stroke(); };
  if (id === 'saz' || id === 'lavta') {
    c.rotate(-0.32); const long = id === 'saz';
    box(8, -3.5, long ? 46 : 28, 7, '#6b3f26'); box(long ? 50 : 32, -6, 9, 12, '#3d2a1c');
    c.beginPath(); c.ellipse(-8, 0, long ? 19 : 21, long ? 12.5 : 17, 0, 0, TAU); fill(long ? '#c98a3b' : '#b5662a'); c.beginPath(); c.arc(-5, 0, long ? 4 : 5.5, 0, TAU); c.fillStyle = INK; c.fill();
    strings(-20, long ? 52 : 34, -2, 3, 2);
  } else if (id === 'klarnet' || id === 'flut') {
    c.rotate(id === 'flut' ? 0.16 : 0.62); const dark = id === 'klarnet';
    box(-6, -4, dark ? 46 : 50, 8, dark ? '#2b2f38' : '#d9b26a', 4); if (dark) { c.beginPath(); c.moveTo(38, -5); c.lineTo(50, -9); c.lineTo(50, 9); c.lineTo(38, 5); c.closePath(); fill('#2b2f38'); }
    c.fillStyle = dark ? '#d5dbe0' : INK; for (let i = 0; i < 5; i++) { c.beginPath(); c.arc(4 + i * 7, 0, 1.9, 0, TAU); c.fill(); }
  } else if (id === 'keman') {
    c.rotate(-0.42); box(10, -2.5, 27, 5, '#2b1a10'); c.beginPath(); c.arc(-14, 0, 11.5, 0, TAU); c.arc(5, 0, 9, 0, TAU); fill('#b5512a'); c.beginPath(); c.arc(-14, 0, 10, 0, TAU); c.arc(5, 0, 7.5, 0, TAU); c.rect(-12, -7, 16, 14); c.fillStyle = '#b5512a'; c.fill(); strings(-18, 34, -1.5, 3, 1.5);
    c.rotate(1.25); c.strokeStyle = '#6b3f26'; c.lineWidth = 3; c.beginPath(); c.moveTo(-34, -2); c.lineTo(28, -2); c.stroke(); c.strokeStyle = '#f4ecd6'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(-32, 1); c.lineTo(26, 1); c.stroke();
  } else if (id === 'kanun') {
    c.beginPath(); c.moveTo(-34, 12); c.lineTo(-34, -9); c.lineTo(14, -9); c.lineTo(38, 12); c.closePath(); fill('#c98a3b'); strings(-31, 14, -5, 5, 3.6); c.beginPath(); c.arc(-20, 3, 4, 0, TAU); c.fillStyle = INK; c.fill();
  } else if (id === 'davul') { // darbuka
    c.beginPath(); c.moveTo(-15, -14); c.bezierCurveTo(-13, 4, -5, 4, -6, 10); c.lineTo(-11, 21); c.lineTo(11, 21); c.lineTo(6, 10); c.bezierCurveTo(5, 4, 13, 4, 15, -14); c.closePath(); fill('#3f8f9f'); c.fillStyle = '#f2c230'; c.fillRect(-9, -3, 18, 4); c.beginPath(); c.ellipse(0, -14, 16, 6, 0, 0, TAU); fill('#f8efd9');
  } else { // bendir
    c.beginPath(); c.ellipse(0, 0, 22, 22, 0, 0, TAU); fill('#8a5a34'); c.beginPath(); c.arc(0, 0, 17.5, 0, TAU); c.fillStyle = '#efe0bd'; c.fill(); c.strokeStyle = 'rgba(120,80,40,.5)'; c.lineWidth = 2; c.beginPath(); c.arc(0, 0, 10, 0, PI * 1.4); c.stroke();
  }
  c.restore();
}
