// Savaşın minyatür yaprağı. Resim uydurma değildir: kim kazandı, hangi haritada, kaç asker düştü, hangi birlikler vardı,
// hepsi savaşın kaydından gelir (server/ferman.js, tale). Taşlar, ağaçlar ve şapkalar savaş alanındakilerin aynısıdır.
import { MAPS } from '../ferman/land.js';
import { Miniature } from '../ferman/look-miniature.js';
import { bastion, grain, scatter } from '../ferman/scenery.js';
import { SIDES } from '../ferman/view.js';
import { TEAMS } from '../pvp.js';
import { COLORS } from '../shared.js';
import { COATS, GILT, GOLD, HUE, INK, IVORY, LAPIS, RED, SANS, WHITE, banner, chief, cloud, horse } from './figures.js';
const { PI, cos, sin, min, max, floor, round, abs, hypot } = Math, TAU = PI * 2;

export const WIDE = 900, TALL = 1000; // yaprağın ölçüsü; istenen boya küçültülür
const PIC = { x0: 62, y0: 62, x1: 838, y1: 938 }, SKY = 146, LAND = 322, FOOT = 836; // resmin sınırları, gök, ufuk, alttaki yazı
const MID = { x: 450, y: 562 }; // mührün yeri

const bend = (x, y, n, a) => Array.from({ length: n }, (_, i) => [x + sin(i * 0.8) * a, y + i * 40]);
const ring = (rx, ry) => Array.from({ length: 25 }, (_, i) => { const a = (i / 24) * TAU; return [MID.x + cos(a) * rx, MID.y + sin(a) * ry]; });
// Her haritanın yapraktaki yeri: aynı su, aynı kale, aynı orman
const PLACES = {
  ada: { courses: [bend(452, 240, 5, 10), ring(200, 164), bend(446, 730, 7, 14)], river: 23, spans: [[250, 562, 74, 54], [650, 562, 74, 54]], woods: [[150, 356, 80, 26], [760, 368, 70, 26]] },
  gecit: { courses: [bend(486, 240, 6, 26)], river: 19, cliffs: [[176, 388, 104, 74], [742, 398, 106, 76], [770, 760, 74, 50]], woods: [], night: true },
  bogaz: { courses: [bend(450, 220, 19, 20)], river: 82, spans: [[450, 562, 262, 212]], woods: [[130, 362, 70, 26], [770, 372, 66, 26]], boats: true },
  bozkir: { woods: [[172, 366, 90, 26], [720, 356, 100, 24]] },
  karakis: { lakes: [[450, 574, 300, 178]], courses: [bend(474, 240, 5, 12)], river: 18, frozen: true, woods: [[140, 372, 78, 30], [770, 378, 72, 30]] },
  hisar: { cliffs: [[196, 408, 92, 62, true], [706, 412, 92, 62, true]], woods: [[450, 352, 130, 20]] },
  kumullar: { hills: [[450, 580, 262, 128]], woods: [[150, 382, 70, 26], [756, 396, 70, 30]] },
  karaorman: { woods: [[180, 392, 150, 60], [712, 392, 150, 58], [450, 344, 120, 22], [118, 640, 44, 90], [800, 590, 36, 110]] },
};
const blob = ([x, y, rx, ry, wall]) => ({ x, y, rx, ry, wall });

// Yaprağın ressamı: haritanın mevsimini bilen, ekrana bağlı olmayan bir minyatür
function painter(map, c, scale) {
  const real = MAPS[map] ?? MAPS.ada, p = PLACES[real.id], q = new Miniature(document.createElement('canvas'));
  q.land = { id: `yaprak-${real.id}`, tint: real.tint, look: 'minyatur', frozen: false, sight: 0, courses: [], lakes: [], river: 0, roads: [], ...p, ...Object.fromEntries(['lakes', 'hills', 'woods', 'cliffs'].map((k) => [k, (p[k] ?? []).map(blob)])), bridges: [] };
  return Object.assign(q, { ctx: c, s: scale * 1.6, spot: p, name: real.name });
}
const sideOf = (team) => (SIDES[0].name === TEAMS[team] ? 0 : 1);

// --- yaprak --------------------------------------------------------------------------------------

export const reason = ({ why, winner, hold }) => {
  const w = TEAMS[winner], l = TEAMS[1 - winner];
  return { seal: `${w} mührü ${hold[winner]} saniye elinde tuttu`, time: `Süre doldu, mührü daha uzun tutan ${w} oldu`, worth: `Süre doldu, sahada ${w} daha güçlü kaldı`, rout: `${l} ordusunda savaşacak bölük kalmadı`, yield: `${l} pes etti` }[why];
};
const facts = (t) => { const fell = t.fallen[0][0] + t.fallen[1][0]; return fell ? `${fell} asker düştü` : 'Tek asker düşmedi'; };

// t: savaşın kaydı { n, map, winner, why, hold, fallen, armies: [[tür, kalan, sayı]], chiefs: [[{ name, color, kills }]] }
export function paintLeaf(c, w, t) {
  const k = w / WIDE, q = painter(t.map, c, k), { land, tint, spot } = q, win = sideOf(t.winner), lose = 1 - win, hue = SIDES[win], foe = SIDES[lose], pick = (i) => grain(t.n * 13.7 + i * 3.1);
  c.save(); c.scale(k, k); c.lineJoin = c.lineCap = 'round';
  paper(c, t.n);
  c.save(); c.beginPath(); c.rect(PIC.x0, PIC.y0, PIC.x1 - PIC.x0, PIC.y1 - PIC.y0); c.clip();
  if (t.winner) { c.translate(WIDE, 0); c.scale(-1, 1); } // İktidar hep solda, Muhalefet hep sağdadır

  // Gök: gündüz altın, süre dolduysa akşam kızılı, kışın soluk, gece lacivert
  const late = t.why === 'time' || t.why === 'worth';
  c.fillStyle = spot.night ? '#16295f' : tint.snow ? '#c5d6e8' : late ? '#e9935a' : '#efc65a'; c.fillRect(PIC.x0, PIC.y0, 776, LAND + 60 - PIC.y0);
  if (spot.night) { c.fillStyle = GILT; for (let i = 0; i < 46; i++) { const x = PIC.x0 + pick(i) * 776, y = SKY + 8 + pick(i + 60) * 140; c.beginPath(); for (let a = 0; a < 8; a++) { const r = a % 2 ? 1.6 : 4.4; c.lineTo(x + cos(a * PI / 4) * r, y + sin(a * PI / 4) * r); } c.fill(); } }
  else { c.strokeStyle = tint.snow ? 'rgba(255,255,255,.7)' : 'rgba(255,240,190,.55)'; c.lineWidth = 1.6; for (let y = SKY + 10; y < LAND + 30; y += 11) { c.beginPath(); c.moveTo(PIC.x0, y); c.lineTo(PIC.x1, y); c.stroke(); } }
  const sx = 640 + pick(1) * 110, sy = late ? 262 : 206; // güneş ya da ay
  c.fillStyle = spot.night ? '#fbf3d6' : RED; c.strokeStyle = INK; c.lineWidth = 2.6;
  if (spot.night) { c.beginPath(); c.arc(sx, 206, 27, 0.5, 5.2); c.quadraticCurveTo(sx - 8, 204, sx + 24, 219); c.fill(); c.stroke(); }
  else if (!tint.snow) { c.strokeStyle = RED; c.lineWidth = 3; for (let i = 0; i < 20; i++) { const a = (i / 20) * TAU; c.beginPath(); c.moveTo(sx + cos(a) * 33, sy + sin(a) * 33); c.lineTo(sx + cos(a) * (i % 2 ? 40 : 48), sy + sin(a) * (i % 2 ? 40 : 48)); c.stroke(); } c.strokeStyle = INK; c.lineWidth = 2.6; c.fillStyle = '#f08a3c'; c.beginPath(); c.arc(sx, sy, 27, 0, TAU); c.fill(); c.stroke(); }
  cloud(c, 170 + pick(2) * 60, 190, 1.05); cloud(c, 420 + pick(3) * 90, 214, 0.8);

  // Toprak ve su
  c.fillStyle = tint.ground; c.fillRect(PIC.x0, LAND, 776, PIC.y1 - LAND);
  c.save(); c.beginPath(); c.rect(PIC.x0, LAND, 776, PIC.y1 - LAND); c.clip();
  for (const p of scatter({ x0: 60, y0: LAND, x1: 840, y1: FOOT }, 120, 3)) { c.fillStyle = tint.dabs[p.r > 0.5 ? 0 : 1]; c.beginPath(); c.ellipse(p.x, p.y, 62 + p.q * 40, 24 + p.r * 22, 0, 0, TAU); c.fill(); }
  if (land.courses.length || land.lakes.length) q.river(c);
  c.restore();

  const things = [], put = (y, draw) => things.push({ y, draw }), wet = (x, y) => (spot.river ?? 0) && (land.lakes.some((l) => ((x - l.x) / (l.rx + 24)) ** 2 + ((y - l.y) / (l.ry + 24)) ** 2 < 1) || land.courses.some((s) => s.some(([a, b]) => hypot(a - x, b - y) < land.river + 26)));
  // Ufuktaki kayalar; arkalarından bakanlar da olur
  const band = put.bind(null, LAND - 40), rocks = [0, 1, 2, 3, 4, 5].map((i) => HUE[(tint.rocks ?? [0, 1, 2, 3, 4, 5])[i]]);
  for (let i = 0; i < 9; i++) {
    const x = 74 + i * 94 + (pick(i + 20) - 0.5) * 34, h = 74 + pick(i + 30) * 58, wd = 128 + pick(i + 40) * 40;
    if (i === 1 || i === 2 || i === 7) { const side = i === 7 ? lose : win; band(() => { for (const d of [-15, 14]) { q.man({ a: i === 7 ? 0 : 0.4, vx: 0, vy: 0, swing: 9, hurt: 9, id: 1, u: {} }, x + d, LAND + 6 - h * 0.98 + abs(d) * 0.5, i === 7 ? 'spear' : 'band', side, 1); } }); }
    band(() => q.rock(c, x, LAND + 14, wd, h, rocks[floor(pick(i + 50) * 5.99)], pick(i + 70), tint.snow));
  }
  for (const h of land.hills) q.hill(h, c, things);
  for (const e of land.cliffs) if (e.wall) put(e.y + e.ry * 0.6, () => bastion(c, e, { stone: '#d8b98a', shade: '#a9835a', light: '#f3dfb4', floor: '#c9a86f', line: INK, dome: LAPIS })); else q.cliff(e, c, things);
  for (const g of land.woods) for (const p of scatter({ x0: g.x - g.rx, y0: g.y - g.ry, x1: g.x + g.rx, y1: g.y + g.ry }, 34, g.x)) if (((p.x - g.x) / g.rx) ** 2 + ((p.y - g.y) / g.ry) ** 2 < 1.05) put(p.y + 6, () => q.tree(c, p.x, p.y + 10, p.r, p.q));
  for (const p of scatter({ x0: 70, y0: LAND + 50, x1: 830, y1: FOOT }, 40, t.n + 5)) if (!wet(p.x, p.y) && hypot(p.x - MID.x, p.y - MID.y) > 130) put(p.y, () => (p.r < 0.16 * tint.lush ? q.tulip(c, p.x, p.y, p.q) : p.r < 0.3 * tint.lush ? q.bloom(c, p.x, p.y, p.q) : p.r < 0.72 ? q.tuft(c, p.x, p.y, p.q) : 0));
  if (spot.boats) for (const [x, y] of [[446, 414], [456, 790]]) put(y, () => boat(c, x, y));
  for (const [x, y, len, wd] of spot.spans ?? []) put(y - wd / 2 - 4, () => q.bridge({ x, y, a: 0, len, w: wd }, c));
  put(land.hills.length ? 700 : 420, () => { c.save(); c.translate(MID.x, MID.y); c.scale(1.18, 1.18); c.translate(-800, -450); q.medal(c); c.restore(); });
  things.sort((a, b) => a.y - b.y);
  for (const d of things.splice(0)) d.draw();

  army(c, q, t, { win, lose, hue, foe, put, pick });
  things.sort((a, b) => a.y - b.y);
  for (const d of things) d.draw();
  c.restore();

  panel(c, PIC.y0, SKY - PIC.y0 - 4); panel(c, FOOT, PIC.y1 - FOOT);
  const write = (text, x, y, size, color, weight = 800, align = 'center') => { let z = size; do c.font = `${weight} ${z}px ${SANS}`; while (c.measureText(text).width > 700 && --z > 18); c.textAlign = align; c.textBaseline = 'middle'; c.fillStyle = color; c.fillText(text, x, y); };
  write(`${t.n}. savaş, ${q.name}`, 450, 104, 50, INK);
  write(reason(t), 450, 872, 34, INK); write(facts(t), 450, 909, 27, '#6a4a2c', 600);
  rules(c);
  c.restore();
}


// Solda kazananın safları, mührün üstünde en çok düşüren komutan, sağda çekilenler, önde düşenler
function army(c, q, t, { win, lose, hue, foe, put, pick }) {
  const Z = 1.42, stand = (type, x, y, side, a, i, more = {}) => put(y, () => { c.save(); c.translate(x, y); c.scale(Z, Z); q.man({ a, vx: 0, vy: 0, swing: 9, hurt: 9, id: i, u: {}, ...more }, 0, 0, type, side, 1); c.restore(); });
  const foot = (list) => list.filter(([type]) => !BIG.has(type)).flatMap(([type, left]) => Array(left).fill(type)), big = (list) => list.filter(([type, left]) => BIG.has(type) && left).map(([type]) => type);
  const share = (all, n) => (all.length <= n ? all : Array.from({ length: n }, (_, i) => all[floor((i * all.length) / n)])); // hepsi sığmaz, oranı kalır
  const spear = (side, x, y, i) => put(y - 1, () => { if (i % 7 === 3) banner(c, x - 12, y + 8, 92, SIDES[side], { k: 0.72, flip: side === win ? 1 : -1 }); });
  const mine = share(foot(t.armies[t.winner]), 26), rest = share(foot(t.armies[1 - t.winner]), 12), heavy = big(t.armies[t.winner]).slice(0, 2);
  mine.forEach((type, i) => { const col = i % 4, row = floor(i / 4), x = 104 + col * 45 + (row % 2) * 20, y = 432 + row * 57 + col * 3; stand(type, x, y, win, 0, i); spear(win, x, y, i); });
  heavy.forEach((type, i) => stand(type, 214 + i * 40, 760 - i * 340, win, 0, i));
  rest.forEach((type, i) => stand(type, 640 + (i % 4) * 50 + pick(i + 90) * 16, 474 + floor(i / 4) * 118 + pick(i + 120) * 30, lose, i % 3 ? 0 : PI * 0.92, i));

  // Düşenler, sayılarıyla orantılı
  const spots = [[356, 742], [470, 786], [566, 728], [418, 818], [612, 806], [318, 800], [520, 752], [660, 826], [380, 776], [560, 822], [474, 730], [336, 832], [620, 758], [436, 764], [524, 800], [300, 760], [590, 780], [688, 792]];
  const drops = [t.winner, 1 - t.winner].flatMap((team) => Array(min(9, Math.ceil(t.fallen[team][0] / 9))).fill(sideOf(team))).sort((a, b) => pick(a * 7 + 1) - pick(b * 7 + 1));
  drops.forEach((side, i) => { const [x, y] = spots[i]; put(y - 20, () => fallen(c, q, x + pick(i + 150) * 16, y, drops[(i * 5) % drops.length], pick(i + 170))); });

  // Komutanlar: yaralı, kırgın ya da muzaffer, ama kendi renklerinde
  const lead = (team) => [...t.chiefs[team]].sort((a, b) => b.kills - a.kills).slice(0, 4), up = lead(t.winner), down = lead(1 - t.winner);
  const mount = (p, x, y, k, i, { flip = 1, run = false, mood, look = 1, side, white = false }) => put(y, () => {
    const h = SIDES[side];
    if (white) banner(c, x + 34 * k, y - 14 * k, 190 * k, WHITE, { k: 1.3 });
    if (!run) banner(c, x - 40 * k * flip, y - 14 * k, (i ? 176 : 196) * k, h, { flip: i ? -flip : flip, k: i ? k : 1.35 });
    horse(c, x, y, k, { coat: COATS[(p.color * 5 + i) % COATS.length], hue: h.body, pale: h.pale, flip, run, rider: () => chief(c, 0, 0, 27 * k, COLORS[p.color].hex, { look, mood, hue: h.body }) });
  });
  if (up[0]) mount(up[0], MID.x, MID.y + 62, t.why === 'rout' ? 1.36 : 1.5, 0, { run: t.why === 'rout', mood: 'glad', side: win }); // dağılan düşmanı kovalar, mührü tutan yerinde durur
  [[322, 470, 0.92], [306, 700, 0.98], [560, 420, 0.8]].forEach(([x, y, k], i) => { if (up[i + 1]) mount(up[i + 1], x, y, k, i + 1, { mood: 'glad', side: win }); });
  [[716, 520, 0.98], [770, 690, 1], [650, 770, 0.92], [778, 420, 0.78]].forEach(([x, y, k], i) => { if (down[i]) mount(down[i], x, y, k, i + 3, { run: true, mood: 'sad', look: -1, side: lose, white: !i && t.why === 'yield' }); });
}
const BIG = new Set(['cannon', 'elephant', 'bombard']);

function fallen(c, q, x, y, side, r) {
  const hue = SIDES[side];
  c.save(); c.translate(x, y); c.rotate((r - 0.5) * 2.4);
  c.fillStyle = hue.body; c.strokeStyle = INK; c.lineWidth = 2.6; c.beginPath(); c.ellipse(0, 0, 17, 13, 0, 0, TAU); c.fill(); c.stroke();
  c.lineWidth = 2.6; for (const e of [-6, 6]) { c.beginPath(); c.moveTo(e - 3.4, -3.4); c.lineTo(e + 3.4, 3.4); c.moveTo(e + 3.4, -3.4); c.lineTo(e - 3.4, 3.4); c.stroke(); }
  c.restore();
  c.save(); c.translate(x + (r > 0.5 ? 27 : -27), y + 6); c.rotate((r - 0.5) * 3); c.scale(1.3, 1.3); c.translate(0, 9); q.hat(c, r > 0.6 ? 'spear' : 'horse', side); c.restore();
}
function boat(c, x, y) {
  c.save(); c.translate(x, y); c.strokeStyle = INK; c.lineWidth = 2.6; c.fillStyle = '#9a5b2c'; c.beginPath(); c.moveTo(-40, -4); c.quadraticCurveTo(0, 26, 40, -4); c.lineTo(31, -4); c.quadraticCurveTo(0, 8, -31, -4); c.closePath(); c.fill(); c.stroke();
  c.beginPath(); c.moveTo(0, 4); c.lineTo(0, -58); c.stroke(); c.fillStyle = '#fff7e2'; c.beginPath(); c.moveTo(3, -54); c.quadraticCurveTo(38, -34, 30, -4); c.lineTo(3, -4); c.closePath(); c.fill(); c.stroke(); c.fillStyle = RED; c.beginPath(); c.moveTo(0, -58); c.lineTo(-20, -52); c.lineTo(0, -46); c.fill(); c.stroke();
  c.restore();
}

// Kâğıt: kenarında halkâr, yani soluk altından dal ve çiçekler
export function paper(c, seed = 1, w = WIDE, h = TALL, edge = 62) {
  c.fillStyle = IVORY; c.fillRect(0, 0, w, h);
  for (let i = 0; i < 26; i++) { c.fillStyle = `rgba(176,132,70,${0.03 + grain(i + seed) * 0.05})`; c.beginPath(); c.ellipse(grain(i * 2.3 + seed) * w, grain(i * 5.1 + seed) * h, 40 + grain(i) * 130, 26 + grain(i + 9) * 70, grain(i + 4) * 3, 0, TAU); c.fill(); }
  c.lineCap = 'round';
  const sprig = (x, y, a, i) => {
    c.save(); c.translate(x, y); c.rotate(a); c.strokeStyle = 'rgba(196,146,48,.62)'; c.lineWidth = 2.1;
    c.beginPath(); c.moveTo(-34, 0); c.bezierCurveTo(-17, -17, 17, 17, 34, 0); c.stroke();
    c.fillStyle = 'rgba(214,166,66,.5)'; for (const [lx, ly, la] of [[-20, -11, -0.7], [20, 11, 2.4], [-6, 8, 1.2], [8, -8, -2]]) { c.beginPath(); c.ellipse(lx, ly, 8.5, 3.6, la, 0, TAU); c.fill(); }
    c.fillStyle = 'rgba(206,152,46,.75)'; for (let k = 0; k < (i % 2 ? 6 : 5); k++) { const b = (k / (i % 2 ? 6 : 5)) * TAU; c.beginPath(); c.arc(cos(b) * 6.4, sin(b) * 6.4, 4.4, 0, TAU); c.fill(); }
    c.fillStyle = IVORY; c.beginPath(); c.arc(0, 0, 2.7, 0, TAU); c.fill();
    c.restore();
  };
  const nx = round((w - edge) / 74), ny = round((h - edge) / 74), m = edge / 2;
  for (let i = 0; i <= nx; i++) for (const y of [m, h - m]) sprig(m + ((w - m * 2) * i) / nx, y, 0, i);
  for (let i = 1; i < ny; i++) for (const x of [m, w - m]) sprig(x, m + ((h - m * 2) * i) / ny, PI / 2, i);
}
// Yazı alanı: altın zemin üstünde bulut biçimli boşluk
function panel(c, y, h) {
  c.fillStyle = '#e7bd52'; c.fillRect(PIC.x0, y, 776, h);
  c.fillStyle = 'rgba(192,52,31,.75)'; for (let x = PIC.x0 + 18; x < PIC.x1; x += 32) for (const v of [y + 11, y + h - 11]) { c.beginPath(); c.arc(x, v, 3, 0, TAU); c.fill(); }
  c.fillStyle = IVORY; c.strokeStyle = INK; c.lineWidth = 2.4; const n = 12, l = 104, r = 796, s = (r - l) / n, a = y + 17, b = y + h - 17;
  c.beginPath(); c.moveTo(l, a); for (let i = 0; i < n; i++) c.quadraticCurveTo(l + (i + 0.5) * s, a - 11, l + (i + 1) * s, a); c.quadraticCurveTo(r + 24, (a + b) / 2, r, b); for (let i = n; i > 0; i--) c.quadraticCurveTo(l + (i - 0.5) * s, b + 11, l + (i - 1) * s, b); c.quadraticCurveTo(l - 24, (a + b) / 2, l, a); c.fill(); c.stroke();
}
// Cetvel: resmi çevreleyen altın, lacivert ve kırmızı çizgiler
function rules(c) {
  for (const [d, color, w] of [[-2, GOLD, 8], [-7, INK, 1.6], [3, INK, 1.6], [-12, LAPIS, 3.4], [-17, RED, 1.8]]) { c.strokeStyle = color; c.lineWidth = w; c.lineJoin = 'miter'; c.strokeRect(PIC.x0 + d, PIC.y0 + d, 776 - d * 2, 876 - d * 2); }
  c.strokeStyle = INK; c.lineWidth = 2.4; for (const y of [SKY - 4, FOOT]) { c.beginPath(); c.moveTo(PIC.x0, y); c.lineTo(PIC.x1, y); c.stroke(); }
}

// --- boyanışı ------------------------------------------------------------------------------------

const cached = new Map(); // aynı yaprak aynı boyda bir kez çizilir; ana bellekte durur, ekran kartı sıfırlansa da silinmez
export function leaf(t, w) {
  const key = `${t.key}/${w}/${SIDES[0].name}`;
  if (!cached.has(key)) {
    if (cached.size > 24) cached.delete(cached.keys().next().value);
    const q = Object.assign(document.createElement('canvas'), { width: w, height: round((w * TALL) / WIDE) });
    paintLeaf(q.getContext('2d', { willReadFrequently: true }), w, t);
    cached.set(key, q);
  }
  return cached.get(key);
}

// Yaprağın gözünüzün önünde çizilişi: önce mürekkep çizgi, sonra renk renk boya, en son altın. Nakkaşlar da böyle çalışır.
const STEPS = 1024;
export class Painting {
  constructor(full) { this.full = full; }
  // Her noktanın ne zaman boyanacağını hesaplar; oyunu takmasın diye parça parça ilerler
  *prepare() {
    const { width: w, height: h } = this.full, src = this.full.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, w, h), out = new ImageData(w, h);
    Object.assign(this, { w, h, from: new Uint32Array(src.data.buffer), out, to: new Uint32Array(out.data.buffer), at: 0, lined: 0 });
    yield;
    const d = src.data, n = w * h, when = new Uint16Array(n), count = new Uint32Array(STEPS + 1), ink = new Uint32Array(n);
    for (let y = 0, i = 0; y < h; y++) {
      if (y % 24 === 23) yield;
      for (let x = 0; x < w; x++, i++) {
        const o = i * 4, r = d[o], g = d[o + 1], b = d[o + 2], dark = max(0, 1 - hypot(r - 36, g - 28, b - 43) / 116), v = 1 - dark * 0.86;
        ink[i] = 0xff000000 | (205 * v + 40 * (1 - v)) << 16 | (235 * v + 28 * (1 - v)) << 8 | (247 * v + 44 * (1 - v)); // kâğıt ve çizgi
        // Boyanın sırası: çizgi, yeşiller ve açık renkler, maviler, kırmızılar ve morlar, altın
        const gold = r > 190 && g > 130 && b < 130 && r - b > 85, stage = dark > 0.7 ? 0 : gold ? 4 : b > r + 24 && b > g + 8 ? 2 : r > g + 52 || (r > g + 12 && b > g + 20) ? 3 : 1;
        const u = x / w, z = y / h, sweep = z * 0.55 + (floor(z * 9) % 2 ? 1 - u : u) * 0.12 + 0.33 * grain(floor(z * 46) * 1.7 + floor(u * 6 + z * 3) * 9.1); // fırça şerit şerit gider
        when[i] = min(STEPS - 1, floor((stage === 0 ? sweep * 0.34 : 0.26 + stage * 0.125 + sweep * 0.24) * STEPS));
        count[when[i] + 1]++;
      }
    }
    for (let i = 1; i <= STEPS; i++) count[i] += count[i - 1];
    yield;
    const next = count.slice(), order = new Uint32Array(n);
    for (let i = 0; i < n; i++) order[next[when[i]]++] = i;
    this.to.fill(0xffcdebf7); // boş kâğıt
    Object.assign(this, { order, count, when, ink });
  }
  // p: 0 boş kâğıt, 1 bitmiş yaprak
  draw(c, p) {
    const step = min(STEPS, floor(p * STEPS)), until = this.count[step];
    // Mürekkep, boyadan önce bütün yaprağı dolaşır
    const lines = min(this.h, floor((p / 0.4) * this.h));
    for (let i = this.lined * this.w; i < lines * this.w; i++) if (this.when[i] >= step) this.to[i] = this.ink[i];
    this.lined = max(this.lined, lines);
    for (; this.at < until; this.at++) { const i = this.order[this.at]; this.to[i] = this.from[i]; }
    c.putImageData(this.out, 0, 0);
    return p >= 1;
  }
}
