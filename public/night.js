// PvP Arena'nın görünümü: gece, loş ışık, sert gölgeler. Her haritanın kendi zemini ve duvarı var.
import { CELL, isWall } from './maps.js';
import { onWipe, store } from './vault.js';

const TAU = Math.PI * 2;
const { cos, sin, min, max, floor } = Math;
export const pick = (i, k) => { const v = sin(i * 127.1 + k * 311.7) * 43758.5453; return v - floor(v); };

export const NIGHT = '#0a0e14'; // harita dışı
export const PALE = '#e8edf0'; // karanlıkta yazı ve çizgi
export const FRIEND = '#a98bf5', FOE = '#ff5a4d', BRASS = '#ffc65c';

// floor: zemin, seam: karo çizgisi, top/lip/side: duvarın üstü, ışık alan kenarı ve yan yüzü, lamp: lambanın rengi
export const LOOKS = {
  adliye: { floor: '#2a3342', seam: '#222a37', top: '#566580', lip: '#7f90ad', side: '#0d1219', lamp: '255,214,150' },
  arsiv: { floor: '#332c27', seam: '#29231f', top: '#7a6148', lip: '#a3845f', side: '#120e0b', lamp: '255,190,110' },
  meydan: { floor: '#25312f', seam: '#1c2625', top: '#4c6a5c', lip: '#6f927f', side: '#0b1211', lamp: '170,220,255' },
  metro: { floor: '#31383c', seam: '#272d31', top: '#6b7a80', lip: '#a3b3b8', side: '#0b1013', lamp: '205,240,228' },
  matbaa: { floor: '#35322f', seam: '#2a2826', top: '#5b564d', lip: '#8d8575', side: '#12100d', lamp: '255,224,178' },
  liman: { floor: '#2b3238', seam: '#21272c', top: '#5d6670', lip: '#93a0ab', side: '#0a0e12', lamp: '255,178,96' },
};
const FLOORS = { adliye: marble, arsiv: planks, meydan: cobbles, metro: platform, matbaa: press, liman: quay };
const WALLS = { adliye: stone, arsiv: boxes, meydan: hedge, metro: tiles, matbaa: rolls, liman: containers };

// Lambalar: duvar diplerinde, haritaya yayılmış
export function lampsOf(map) {
  const spots = [];
  for (let r = 1; r < map.rows - 1; r++) {
    for (let c = 1; c < map.cols - 1; c++) {
      if (isWall(map, c, r) || !isWall(map, c, r - 1)) continue;
      const x = (c + 0.5) * CELL - map.w / 2, y = r * CELL - map.h / 2;
      if (spots.every((s) => Math.hypot(s.x - x, s.y - y) > 400)) spots.push({ x, y, bad: pick(spots.length, 3) > 0.72 });
    }
  }
  return spots;
}

// Zemin bir kez, ayrı bir tuvale çizilir
export function paintFloor(map, lamps) {
  const canvas = store(map.w, map.h), ctx = canvas.getContext('2d'), look = LOOKS[map.id];
  ctx.translate(map.w / 2, map.h / 2);
  ctx.fillStyle = look.floor;
  ctx.fillRect(-map.w / 2, -map.h / 2, map.w, map.h);
  FLOORS[map.id](ctx, map, look);
  for (let i = 0; i < 26; i++) stain(ctx, (pick(i, 1) - 0.5) * map.w, (pick(i, 2) - 0.5) * map.h, 40 + pick(i, 3) * 90);
  for (const l of lamps) if (!l.bad) pool(ctx, l, look.lamp, 0.3);
  // Duvar diplerine gölge
  ctx.fillStyle = 'rgba(4,7,11,.4)';
  for (const b of map.blocks) { ctx.fillRect(b.x - 9, b.y - 6, b.w + 18, b.h + 34); }
  return canvas;
}

function marble(ctx, map, look) {
  ctx.fillStyle = look.seam;
  for (let r = 0; r < map.rows * 2; r++) for (let c = r % 2; c < map.cols * 2; c += 2) ctx.fillRect(c * 40 - map.w / 2, r * 40 - map.h / 2, 40, 40);
  // Koridordaki kırmızı halı
  ctx.fillStyle = 'rgba(122,30,38,.42)';
  ctx.fillRect(-map.w / 2, -38, map.w, 76);
  ctx.fillStyle = 'rgba(214,170,90,.28)';
  ctx.fillRect(-map.w / 2, -32, map.w, 3); ctx.fillRect(-map.w / 2, 29, map.w, 3);
}

function planks(ctx, map, look) {
  ctx.fillStyle = look.seam;
  for (let y = 0; y < map.h; y += 34) {
    ctx.fillRect(-map.w / 2, y - map.h / 2, map.w, 3);
    for (let x = ((y / 34) % 3) * 90; x < map.w; x += 270) ctx.fillRect(x - map.w / 2, y - map.h / 2, 3, 34);
  }
  // Yere saçılmış evrak
  for (let i = 0; i < 46; i++) {
    ctx.save();
    ctx.translate((pick(i, 4) - 0.5) * map.w * 0.94, (pick(i, 5) - 0.5) * map.h * 0.92);
    ctx.rotate(pick(i, 6) * TAU);
    ctx.fillStyle = i % 5 ? 'rgba(214,205,186,.2)' : 'rgba(214,180,90,.2)'; ctx.fillRect(-19, -26, 38, 52);
    ctx.fillStyle = 'rgba(20,16,12,.3)'; for (let k = -16; k < 18; k += 8) ctx.fillRect(-13, k, 26, 2);
    ctx.restore();
  }
}

function cobbles(ctx, map, look) {
  ctx.strokeStyle = look.seam;
  ctx.lineWidth = 3;
  ctx.beginPath();
  for (let r = 0; r * 28 < map.h; r++) {
    const y = r * 28 - map.h / 2;
    ctx.moveTo(-map.w / 2, y); ctx.lineTo(map.w / 2, y);
    for (let x = (r % 2) * 22; x < map.w; x += 44) { ctx.moveTo(x - map.w / 2, y); ctx.lineTo(x - map.w / 2, y + 28); }
  }
  ctx.stroke();
  // Su birikintileri
  for (let i = 0; i < 17; i++) {
    const x = (pick(i, 7) - 0.5) * map.w * 0.9, y = (pick(i, 8) - 0.5) * map.h * 0.88, w = 46 + pick(i, 9) * 74;
    ctx.fillStyle = 'rgba(120,168,190,.2)';
    ctx.beginPath(); ctx.ellipse(x, y, w, w * 0.52, pick(i, 1), 0, TAU); ctx.ellipse(x + w * 0.6, y + 9, w * 0.5, w * 0.3, 0.3, 0, TAU); ctx.fill();
    ctx.strokeStyle = 'rgba(200,230,245,.16)'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.ellipse(x - w * 0.1, y - 3, w * 0.62, w * 0.28, pick(i, 1), 3.4, 5.4); ctx.stroke();
  }
}

// Peron karoları, ortada raylar ve sarı çizgi
function platform(ctx, map, look) {
  const w = map.w, x0 = -w / 2;
  ctx.fillStyle = look.seam;
  for (let y = -map.h / 2; y < map.h / 2; y += 40) ctx.fillRect(x0, y, w, 2);
  for (let x = x0; x < w / 2; x += 40) ctx.fillRect(x, -map.h / 2, 2, map.h);
  ctx.fillStyle = '#1a1e21'; ctx.fillRect(x0, -44, w, 88);
  ctx.fillStyle = '#2c2621'; for (let x = x0 + 6; x < w / 2; x += 26) ctx.fillRect(x, -36, 11, 72);
  ctx.fillStyle = '#6f7a80'; ctx.fillRect(x0, -24, w, 5); ctx.fillRect(x0, 19, w, 5);
  ctx.fillStyle = 'rgba(222,178,62,.62)';
  for (let x = x0; x < w / 2; x += 20) { ctx.fillRect(x + 2, -62, 16, 10); ctx.fillRect(x + 2, 52, 16, 10); }
}

// Beton zemin, taşıma bantları, renk şeritleri ve yere düşmüş baskılar
function press(ctx, map, look) {
  ctx.fillStyle = look.seam;
  for (let x = 0; x < map.w; x += 160) ctx.fillRect(x - map.w / 2, -map.h / 2, 4, map.h);
  for (let y = 0; y < map.h; y += 160) ctx.fillRect(-map.w / 2, y - map.h / 2, map.w, 4);
  const inks = ['64,164,190', '190,84,140', '214,182,70', '10,10,12'];
  for (let i = 0; i < 15; i++) {
    const x = (pick(i, 11) - 0.5) * map.w * 0.86, y = (pick(i, 12) - 0.5) * map.h * 0.84;
    inks.forEach((c, k) => { ctx.fillStyle = `rgba(${c},.42)`; ctx.fillRect(x + k * 17, y, 14, 14); });
  }
  for (let i = 0; i < 38; i++) {
    ctx.save();
    ctx.translate((pick(i, 14) - 0.5) * map.w * 0.93, (pick(i, 15) - 0.5) * map.h * 0.9);
    ctx.rotate(pick(i, 16) * TAU);
    ctx.fillStyle = 'rgba(214,210,198,.24)'; ctx.fillRect(-26, -34, 52, 68);
    ctx.fillStyle = 'rgba(18,16,14,.42)'; ctx.fillRect(-20, -28, 40, 8); ctx.fillRect(-20, -14, 18, 18);
    for (let k = -14; k < 28; k += 6) ctx.fillRect(k < 6 ? 3 : -20, k, k < 6 ? 17 : 40, 2);
    ctx.restore();
  }
}

// Rıhtım: beton plakalar, vinç rayları ve istif çizgileri
function quay(ctx, map, look) {
  ctx.fillStyle = look.seam;
  for (let r = 0; r * 120 < map.h; r++) {
    ctx.fillRect(-map.w / 2, r * 120 - map.h / 2, map.w, 4);
    for (let x = (r % 2) * 120; x < map.w; x += 240) ctx.fillRect(x - map.w / 2, r * 120 - map.h / 2, 4, 120);
  }
  for (const y of [-172, 164]) {
    ctx.fillStyle = '#1a1f24'; ctx.fillRect(-map.w / 2, y - 4, map.w, 16);
    ctx.fillStyle = '#7c8790'; ctx.fillRect(-map.w / 2, y, map.w, 4);
  }
  ctx.strokeStyle = 'rgba(226,186,84,.34)'; ctx.lineWidth = 5;
  for (let i = -3; i <= 3; i++) if (i) ctx.strokeRect(i * 250 - 84, -110, 168, 220);
  ctx.fillStyle = 'rgba(226,186,84,.4)'; // deniz kenarında uyarı çizgisi
  for (const y of [-map.h / 2 + 92, map.h / 2 - 102]) for (let x = -map.w / 2 + 92; x < map.w / 2 - 92; x += 40) ctx.fillRect(x, y, 24, 10);
}

function stain(ctx, x, y, r) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, 'rgba(5,8,12,.3)'); g.addColorStop(1, 'rgba(5,8,12,0)');
  ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2);
}

function pool(ctx, { x, y }, rgb, a, r = 300) {
  const g = ctx.createRadialGradient(x, y + 40, 10, x, y + 40, r);
  g.addColorStop(0, `rgba(${rgb},${a})`); g.addColorStop(0.45, `rgba(${rgb},${a * 0.38})`); g.addColorStop(1, `rgba(${rgb},0)`);
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.moveTo(x - 26, y); ctx.lineTo(x + 26, y); ctx.lineTo(x + r, y + r); ctx.lineTo(x - r, y + r); ctx.fill();
}

const inside = (b, [x0, y0, x1, y1]) => b.x < x1 && b.x + b.w > x0 && b.y < y1 && b.y + b.h + 20 > y0;

// Duvarlar: yan yüz, üst ve ışık alan kenar. Üstlerindeki doku haritaya göre değişir.
export function drawBlocks(ctx, map, seen) {
  const look = LOOKS[map.id], list = map.blocks.filter((b) => inside(b, seen));
  ctx.fillStyle = look.side;
  for (const b of list) if (!b.edge || map.id !== 'liman') ctx.fillRect(b.x, b.y + b.h - 1, b.w, 21); // limanın kenarı denizdir, yan yüzü yok
  ctx.fillStyle = look.top;
  for (const b of list) ctx.fillRect(b.x - 0.5, b.y - 0.5, b.w + 1, b.h + 1);
  WALLS[map.id](ctx, list, look, map);
  ctx.fillStyle = look.lip;
  for (const b of list) if (!b.edge) { ctx.fillRect(b.x, b.y + b.h - 5, b.w, 5); ctx.fillRect(b.x, b.y, b.w, 2.5); }
}

function cells(list, fn) {
  for (const b of list) for (let y = b.y; y < b.y + b.h - 1; y += CELL) for (let x = b.x; x < b.x + b.w - 1; x += CELL) fn(x, y, b);
}

function stone(ctx, list) {
  ctx.fillStyle = 'rgba(13,18,25,.28)';
  cells(list, (x, y) => { ctx.fillRect(x + 77, y, 3, CELL); ctx.fillRect(x, y + 38, CELL, 3); ctx.fillRect(x + 38, y, 3, 38); });
}

function boxes(ctx, list, look) {
  cells(list, (x, y) => {
    ctx.strokeStyle = 'rgba(18,14,11,.5)'; ctx.lineWidth = 3; ctx.strokeRect(x + 4, y + 4, 72, 72);
    ctx.fillStyle = 'rgba(214,190,140,.28)'; ctx.fillRect(x + 34, y + 4, 12, 72); // koli bandı
    ctx.fillStyle = look.lip; ctx.fillRect(x + 9, y + 9, 16, 9);
  });
}

function hedge(ctx, list, look) {
  for (const [color, k, r] of [['rgba(11,18,17,.32)', 0, 14], [look.lip, 1, 7]]) {
    ctx.fillStyle = color;
    ctx.globalAlpha = k ? 0.5 : 1;
    ctx.beginPath();
    cells(list, (x, y) => {
      const n = x * 0.13 + y * 0.31;
      for (let i = 0; i < 5; i++) { const px = x + 12 + pick(n + i, k) * 56, py = y + 12 + pick(n + i, k + 2) * 56; ctx.moveTo(px + r, py); ctx.arc(px, py, r, 0, TAU); }
    });
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

// Fayanslı duvar; raydaki uzun bloklar tren
function tiles(ctx, list) {
  const train = (b) => !b.edge && b.y === -CELL / 2 && b.h === CELL && b.w > CELL * 3;
  ctx.fillStyle = 'rgba(11,16,19,.3)';
  cells(list.filter((b) => !train(b)), (x, y) => { for (let i = 0; i < 4; i++) { ctx.fillRect(x, y + i * 20, CELL, 2); ctx.fillRect(x + i * 20 + (i % 2) * 10, y, 2, CELL); } });
  ctx.fillStyle = 'rgba(222,178,62,.75)';
  for (const b of list) if (!b.edge && !train(b)) ctx.fillRect(b.x, b.y + b.h - 16, b.w, 7);
  for (const b of list.filter(train)) {
    ctx.fillStyle = '#8b979c'; ctx.fillRect(b.x, b.y, b.w, b.h);
    ctx.fillStyle = '#d0a33c'; ctx.fillRect(b.x, b.y + 5, b.w, 7); ctx.fillRect(b.x, b.y + b.h - 17, b.w, 7);
    ctx.fillStyle = '#737f85'; for (let x = b.x + 14; x < b.x + b.w - 8; x += 14) ctx.fillRect(x, b.y + 16, 4, 44);
    ctx.fillStyle = '#59656b'; for (let x = b.x + 60; x < b.x + b.w - 90; x += 200) { ctx.fillRect(x, b.y + 22, 84, 32); ctx.fillStyle = '#3b454a'; ctx.fillRect(x + 8, b.y + 28, 30, 20); ctx.fillRect(x + 46, b.y + 28, 30, 20); ctx.fillStyle = '#59656b'; }
    ctx.fillStyle = '#20282c'; ctx.fillRect(b.x, b.y, 9, b.h); ctx.fillRect(b.x + b.w - 9, b.y, 9, b.h);
  }
}

// Dik duran kâğıt bobinleri
function rolls(ctx, list) {
  const rings = (r) => { ctx.beginPath(); cells(list, (x, y) => { ctx.moveTo(x + 40 + r, y + 40); ctx.arc(x + 40, y + 40, r, 0, TAU); }); };
  ctx.fillStyle = '#9a9382'; rings(37); ctx.fill();
  ctx.strokeStyle = 'rgba(54,48,38,.38)'; ctx.lineWidth = 2; for (const r of [30, 23, 16]) { rings(r); ctx.stroke(); }
  ctx.fillStyle = '#2b2620'; rings(8); ctx.fill();
}

// Konteynerler; haritanın kenarı deniz
const STEEL = ['#7a5a3c', '#3d6d73', '#7d7440', '#5c6a76', '#4d6b4f'];
function containers(ctx, list, look, map) {
  for (const b of list) {
    if (b.edge) {
      ctx.fillStyle = '#123643'; ctx.fillRect(b.x - 0.5, b.y - 0.5, b.w + 1, b.h + 1);
      ctx.strokeStyle = 'rgba(150,205,215,.24)'; ctx.lineWidth = 3; ctx.beginPath();
      cells([b], (x, y) => { for (let i = 0; i < 3; i++) { const px = x + pick(x + i, y) * 44, py = y + 14 + i * 25; ctx.moveTo(px, py); ctx.quadraticCurveTo(px + 9, py - 8, px + 18, py); ctx.quadraticCurveTo(px + 27, py + 8, px + 36, py); } });
      ctx.stroke();
      continue;
    }
    const tall = b.h > b.w, step = tall ? b.h : b.w;
    ctx.fillStyle = STEEL[floor(pick(b.x * 0.07 + b.y * 0.013, 5) * STEEL.length)]; ctx.fillRect(b.x, b.y, b.w, b.h);
    ctx.fillStyle = 'rgba(8,12,16,.26)';
    for (let k = 12; k < step - 8; k += 16) if (tall) ctx.fillRect(b.x + 7, b.y + k, b.w - 14, 7); else ctx.fillRect(b.x + k, b.y + 7, 7, b.h - 14);
    ctx.strokeStyle = 'rgba(8,12,16,.42)'; ctx.lineWidth = 5; ctx.strokeRect(b.x + 3, b.y + 3, b.w - 6, b.h - 6);
  }
  ctx.strokeStyle = '#59636b'; ctx.lineWidth = 9; // rıhtımın taş kenarı
  ctx.strokeRect(-map.w / 2 + CELL - 4, -map.h / 2 + CELL - 4, map.w - CELL * 2 + 8, map.h - CELL * 2 + 8);
}

// Işık lekesi: bir kez üretilir, toplamalı karışımla basılır
const sprites = new Map();
onWipe(() => sprites.clear());
export function glow(ctx, x, y, r, rgb, a) {
  let s = sprites.get(rgb);
  if (!s) {
    s = store(128, 128);
    const c = s.getContext('2d'), g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, `rgba(${rgb},1)`); g.addColorStop(0.3, `rgba(${rgb},.45)`); g.addColorStop(1, `rgba(${rgb},0)`);
    c.fillStyle = g; c.fillRect(0, 0, 128, 128);
    sprites.set(rgb, s);
  }
  ctx.globalAlpha = max(0, min(1, a));
  ctx.drawImage(s, x - r, y - r, r * 2, r * 2);
  ctx.globalAlpha = 1;
}

// Lambaların kendisi; bozuk olanlar titrer
export const works = (l, i, now) => { const t = now / 1000 + i * 3.7; return !l.bad || (sin(t * 2.1) + sin(t * 7.3) > -0.3 && sin(t * 31) > -0.9); };
// lit: tur başında yanmış olanların sırası; yoksa hepsi yanıktır
export function drawLamps(ctx, lamps, map, now, lit = null) {
  const { lamp } = LOOKS[map.id];
  ctx.globalCompositeOperation = 'lighter';
  for (const [i, l] of lamps.entries()) {
    if ((lit && !lit.has(i)) || !works(l, i, now)) continue;
    if (l.bad) glow(ctx, l.x, l.y + 90, 190, lamp, 0.24);
    glow(ctx, l.x, l.y + 4, 44, lamp, 0.8);
  }
  ctx.globalCompositeOperation = 'source-over';
  for (const [i, l] of lamps.entries()) { ctx.fillStyle = '#0d1219'; ctx.fillRect(l.x - 17, l.y - 5, 34, 7); ctx.fillStyle = lit && !lit.has(i) ? '#39434f' : `rgb(${lamp})`; ctx.fillRect(l.x - 12, l.y + 2, 24, 4); }
}

// Hava: Meydan'da yağmur, Liman'da pus, içeride ışıkta süzülen toz. Ekran koordinatında, kamerayla birlikte kayar.
export function drawAir(ctx, map, view, w, h, now) {
  const t = now / 1000, wrap = (v, m) => ((v % m) + m) % m;
  if (map.id === 'meydan') {
    ctx.strokeStyle = 'rgba(190,220,235,.17)'; ctx.lineWidth = 1.5;
    ctx.beginPath();
    for (let i = 0; i < 110; i++) {
      const v = 900 + pick(i, 1) * 500, x = wrap(pick(i, 2) * w + view.x - t * v * 0.16, w + 60) - 30, y = wrap(pick(i, 3) * h + view.y + t * v, h + 60) - 30;
      ctx.moveTo(x, y); ctx.lineTo(x + 5, y - 30);
    }
    ctx.stroke();
    return;
  }
  if (map.id === 'liman') { // denizden gelen pus; görüşü kesmeyecek kadar ince
    for (let i = 0; i < 6; i++) glow(ctx, wrap(pick(i, 1) * (w + 900) + view.x + t * (14 + i * 4), w + 900) - 450, wrap(pick(i, 2) * (h + 700) + view.y, h + 700) - 350, 330 + pick(i, 3) * 160, '176,200,214', 0.09);
    return;
  }
  ctx.fillStyle = `rgba(${LOOKS[map.id].lamp},.2)`;
  ctx.beginPath();
  for (let i = 0; i < 46; i++) {
    const x = wrap(pick(i, 1) * w + view.x + t * (6 + pick(i, 4) * 10), w), y = wrap(pick(i, 2) * h + view.y + sin(t * 0.4 + i) * 22 - t * 5, h), r = 0.9 + pick(i, 3) * 1.4;
    ctx.moveTo(x + r, y); ctx.arc(x, y, r, 0, TAU);
  }
  ctx.fill();
}

// Lobide PvP seçiliyken: boş, karanlık salon ve sallanan lamba
export function drawHall(ctx, w, h, now) {
  ctx.fillStyle = NIGHT; ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = '#10161f';
  for (let y = 0; y < h; y += 60) for (let x = (y / 60) % 2 ? 60 : 0; x < w; x += 120) ctx.fillRect(x, y, 60, 60);
  const a = sin(now / 1100) * 0.16, r = max(w, h);
  for (const x0 of [w * 0.12, w * 0.88]) {
    const g = ctx.createRadialGradient(x0, 90, 10, x0, 90, r * 0.62);
    g.addColorStop(0, 'rgba(255,214,150,.34)'); g.addColorStop(1, 'rgba(255,214,150,0)');
    ctx.save(); ctx.translate(x0, 0); ctx.rotate(a); ctx.translate(-x0, 0);
    ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(x0 - 18, 92); ctx.lineTo(x0 + 18, 92); ctx.lineTo(x0 + r * 0.3, r); ctx.lineTo(x0 - r * 0.3, r); ctx.fill();
    ctx.fillStyle = '#2c3646'; ctx.fillRect(x0 - 2, 0, 4, 66); ctx.beginPath(); ctx.moveTo(x0 - 40, 92); ctx.lineTo(x0 + 40, 92); ctx.lineTo(x0 + 13, 64); ctx.lineTo(x0 - 13, 64); ctx.fill();
    ctx.fillStyle = '#ffe0a3'; ctx.beginPath(); ctx.arc(x0, 92, 13, 0, Math.PI); ctx.fill();
    ctx.restore();
  }
}
