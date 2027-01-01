// SUMO'ya giden yol, dolmuş dışarıdan görünür: ayçiçeği tarlasından bayraklı panayır yoluna çıkılır, kasiste herkes
// zıplar, er meydanının kapısında durunca yolcular içeri atlar. Beş saniye sürer, tıklayınca ya da tuşa basınca geçilir.
import { Crowd } from '../crowd.js';
import { journey } from '../journey.js';
import { bunting } from '../scenery.js';
import { COLORS } from '../shared.js';
import { play } from '../sound.js';
import { radio } from '../soundtrack.js';
import { truck } from './air.js';
import { GOLD, INK, PAPER, PARTY, PURPLE, RED, ball, bunch, disc, poly } from './figures.js';

const TAU = Math.PI * 2, { sin, cos, min, max, exp, abs, floor, PI } = Math, FONT = '"Barlow Condensed", "Arial Narrow", sans-serif';
const HONK = 0.3, BUMP = 1.75, BRAKE = 3.35, STOP = 4.15, CUT = 4.95, SPEED = 88; // korna, kasis, fren, duruş, varış (sn); hız: ekran boyunun yüzdesi/sn
const ease = (v) => { const k = max(0, min(1, v)); return k * k * (3 - 2 * k); };
const spring = (t, f = 9, d = 5) => (t <= 0 ? 0 : 1 - exp(-t * d) * cos(t * f)); // 0'dan 1'e, biraz aşıp oturur
const pick = (i, k) => { const v = sin(i * 91.7 + k * 47.3) * 43758.5453; return v - floor(v); };
const gone = (t) => { const s = max(0, min(t, STOP) - BRAKE), d = STOP - BRAKE; return SPEED * (min(t, BRAKE) + s - (s * s) / (2 * d)); };
const GATE = gone(STOP) + 7, FLAGS = 118, FOLK = 138; // kapının, ilk bayrağın ve ilk seyircinin yeri

// Yolcuların yeri: camdan sarkanlar, sonra bagajın üstündekiler. [x, y, boy]; ölçü ekran boyunun yüzdesi, sıfır dolmuşun ortası
const SEATS = [[-3.5, -17.5, 4.1], [7.5, -17.2, 4.1], [-15.5, -17.4, 4.1], [-22.5, -17, 4.1], [2, -17, 4.1], [-13, -32.8, 4.4], [9, -32.8, 4.4]];

// Yoldakiler. riders: öbür oyuncular { id, name, color, bot }, me: ben, place: kapıdaki yazı, note: altındaki
export function cast({ riders, me, place, note }) {
  const crew = riders.slice(0, SEATS.length).map((p, i) => ({ ...p, hex: COLORS[p.color].hex, seat: SEATS[i] })), all = [...riders, me], names = new Map(all.map((p) => [p.id, p])), folk = new Crowd(44, 0);
  folk.slogans = ['HOŞ GELDİN', 'ÖNDEKİ OTURSUN', 'MEYDAN BU TARAF', 'İT GİTSİN'];
  return { crew, me, folk, names, place, note, step(t, dt) { // dolmuşa yakın olan coşar
    const x = (gone(t) * 10) / K;
    folk.focus = [x, -120]; folk.heat = max(folk.heat, 0.12 + 0.75 * ease((t - 1.6) / 2));
    if (floor(t * 5) !== floor((t - dt) * 5) && t < STOP) folk.pulse(x, 0, 0.75, 420);
    folk.update(dt, (f) => [(spot(f.i) * 10) / K, 0], [...names.keys()]);
  } };
}
export function ride(who, apply) {
  const scene = cast(who), road = truck(STOP);
  let stage = 0, last = 0;
  radio(0.4, 1.7);
  return journey({
    until: CUT,
    tick(t) {
      if (stage === 0 && t > HONK) { stage = 1; play('korna'); }
      if (stage === 1 && t > BUMP) { stage = 2; play('kasis'); play('ziplama'); }
      if (stage === 2 && t > BRAKE) { stage = 3; road.brake(STOP - BRAKE); play('brake', 0.5); play('bez'); }
      if (stage === 3 && t > STOP) { stage = 4; play('ziplama', 1.2); play('hey', 1.2); scene.folk.party(); }
      scene.step(t, min(0.05, t - last)); last = t;
    },
    paint: (ctx, w, h, t) => paint(ctx, w, h, t, scene),
    leave() { road.stop(); radio(); },
  }, apply);
}
const K = 2.5; // seyircinin boyu: 60 birimlik çizim, ekranın yüzde on beşi olur
const spot = (i) => { const u = i / 43, x = FOLK + (GATE + 78 - FOLK) * u ** 0.86; return x + (pick(i, 1) - 0.5) * 3; };

export function paint(ctx, w, h, t, { crew, me, folk, names, place, note }) {
  const u = h / 100, W = w / u, cx = W / 2, s = gone(t), now = t, fest = ease((t - 0.6) / 2.4);
  const X = (x, p = 1) => cx - 7 * (p === 1) + (x - s) * p; // p: uzaklık; uzaktaki yavaş kayar
  ctx.save(); ctx.scale(u, u); ctx.lineCap = ctx.lineJoin = 'round';

  // --- gök, ışınlar, tepeler ---
  const sky = ctx.createLinearGradient(0, 0, 0, 62);
  sky.addColorStop(0, '#58b7b4'); sky.addColorStop(1, '#fbe6ae');
  ctx.fillStyle = sky; ctx.fillRect(0, 0, W, 100);
  ctx.fillStyle = `rgba(255,250,224,${0.1 + 0.17 * fest})`; ctx.beginPath();
  const sun = X(GATE, 0.16);
  for (let i = 0; i < 16; i++) { const a = now * 0.05 + (i / 16) * TAU; ctx.moveTo(sun, 60); ctx.arc(sun, 60, 260, a, a + TAU / 32); }
  ctx.fill();
  hills(0.07, 55, 8, '#a5cf9f', 41); hills(0.15, 59, 9, '#6fb588', 33);
  wheel(X(GATE - 30, 0.2) - 34, 45); // panayırın dönme dolabı uzaktan görünür
  for (let i = 0; i < 5; i++) tent(X(GATE, 0.26) + (i - 2) * 24 + (i % 2) * 6, 64, 15 + (i * 7) % 5, PARTY[i]);
  hills(0.3, 64.5, 6, '#3f9a70', 27);
  field();

  // --- yolun öte yanı ---
  ctx.fillStyle = '#1c7a5f'; ctx.fillRect(0, 72, W, 12);
  for (let i = floor((s - cx - 20) / 14); i < (s + cx + 20) / 14; i++) if (i * 14 < FLAGS - 10) poplar(X(i * 14 + pick(i, 2) * 6), 73, 24 + pick(i, 3) * 13);
  signpost(X(66), 74);
  gate();
  for (let i = 0; FLAGS + i * 33 < GATE - 58; i++) post(FLAGS + i * 33, i);
  cart(X(196), 76); seller(X(262), 76);
  ctx.save(); ctx.translate(X(0), 77.5); ctx.scale(K / 10, K / 10);
  const x0 = ((s - cx) * 10) / K, x1 = ((s + cx + 20) * 10) / K;
  folk.draw(ctx, { seen: [x0, -400, x1, 100], color: (id) => COLORS[names.get(id)?.color ?? 7].hex, name: (id) => names.get(id)?.name });
  folk.drawScraps(ctx, 1 / 60, (id) => COLORS[names.get(id)?.color ?? 7].hex);
  ctx.restore();

  // --- yol ---
  ctx.fillStyle = '#dcb67c'; ctx.fillRect(0, 81, W, 19);
  ctx.fillStyle = '#c99d5f'; ctx.fillRect(0, 81, W, 1); ctx.fillRect(0, 89.5, W, 1.3);
  for (let i = floor((s - cx - 10) / 7); i < (s + cx + 20) / 7; i++) disc(ctx, X(i * 7 + pick(i, 5) * 5), 83.5 + pick(i, 6) * 13, 0.4 + pick(i, 7) * 0.7, '#c08f52', 0.3 + pick(i, 7) * 0.35);
  const hump = X(gone(BUMP) + 12); // kasis: ön teker üstündeyken zıplanır
  ctx.fillStyle = '#b98a4e'; ctx.beginPath(); ctx.ellipse(hump, 90.5, 5.5, 2.3, 0, PI, TAU); ctx.fill();

  van();

  // --- önde kalanlar: sırtı dönük kalabalık ve bayraklar ---
  const front = 1.7, A = 230;
  for (let i = 0; i < 34; i++) {
    const x = cx + (A + i * 13 + pick(i, 8) * 6 - s) * front;
    if (x < -12 || x > W + 12) continue;
    const up = 2.2 * abs(sin(now * (6 + pick(i, 9) * 3) + i)), y = 96 + pick(i, 10) * 2.5 - up;
    ctx.fillStyle = '#0c3d31'; ctx.beginPath(); ctx.arc(x, y - 4.6, 4, 0, TAU); ctx.moveTo(x - 7, 104); ctx.quadraticCurveTo(x - 7.5, y - 1.5, x, y - 1.5); ctx.quadraticCurveTo(x + 7.5, y - 1.5, x + 7, 104); ctx.fill();
    ctx.strokeStyle = '#0c3d31'; ctx.lineWidth = 2.2; ctx.beginPath(); ctx.moveTo(x + 4, y + 1); ctx.lineTo(x + 6.5 + sin(now * 9 + i) * 1.3, y - 10 - up); ctx.stroke();
    if (i % 3 === 0) { const fx = x + 6.5 + sin(now * 9 + i) * 1.3, fy = y - 10 - up; ctx.lineWidth = 0.7; ctx.beginPath(); ctx.moveTo(fx, fy); ctx.lineTo(fx + 1, fy - 12); ctx.stroke(); ctx.fillStyle = names.size ? COLORS[[...names.values()][i % names.size].color].hex : PARTY[0]; ctx.beginPath(); ctx.moveTo(fx + 1, fy - 12); ctx.quadraticCurveTo(fx + 5, fy - 13.5 + sin(now * 11 + i), fx + 9, fy - 11); ctx.lineTo(fx + 8.6, fy - 5.5); ctx.quadraticCurveTo(fx + 5, fy - 7.5 + sin(now * 11 + i), fx + 0.7, fy - 6); ctx.fill(); }
  }
  ctx.restore();

  function hills(p, y, amp, color, step) {
    ctx.fillStyle = color; ctx.beginPath(); ctx.moveTo(-10, 100);
    for (let x = -10; x <= W + 10; x += 6) { const q = (x + s * p) / step; ctx.lineTo(x, y - amp * (0.5 + 0.5 * sin(q * PI) * cos(q * 1.9))); }
    ctx.lineTo(W + 10, 100); ctx.fill();
  }
  // Ayçiçekleri: panayıra yaklaştıkça yerini çayıra bırakır
  function field() {
    ctx.fillStyle = '#2b8a63'; ctx.fillRect(0, 66, W, 10);
    for (const [p, y, r, step] of [[0.5, 67.5, 1.3, 4.6], [0.72, 70.8, 1.8, 5.6]]) for (let i = floor((s * p - cx) / step) - 1; i < (s * p + cx) / step + 1; i++) {
      if (i * step > 60 * p + 30 && pick(i, 11) > 0.12) continue;
      const x = cx + i * step - s * p + pick(i, 12) * 2, yy = y + sin(now * 1.7 + i) * 0.25;
      ctx.strokeStyle = '#1d6a49'; ctx.lineWidth = r * 0.3; ctx.beginPath(); ctx.moveTo(x, yy); ctx.lineTo(x, yy + 7); ctx.stroke(); disc(ctx, x, yy, r, '#f2c230'); disc(ctx, x, yy, r * 0.5, '#6b3f1a');
    }
  }
  function poplar(x, y, tall) { if (x < -8 || x > W + 8) return; const a = sin(now * 1.4 + x * 0.1) * 0.4; ctx.fillStyle = '#7a5532'; ctx.fillRect(x - 0.5, y - 5, 1, 6); ctx.fillStyle = '#14624b'; ctx.beginPath(); ctx.ellipse(x + a * 0.5, y - tall * 0.55, tall * 0.13, tall * 0.48, a * 0.03, 0, TAU); ctx.fill(); ctx.fillStyle = '#1f7d5e'; ctx.beginPath(); ctx.ellipse(x + a * 0.5 - tall * 0.03, y - tall * 0.6, tall * 0.06, tall * 0.36, a * 0.03, 0, TAU); ctx.fill(); }
  function signpost(x, y) { if (x < -40 || x > W + 40) return; ctx.fillStyle = '#7a5532'; ctx.fillRect(x - 0.8, y - 22, 1.6, 24); poly(ctx, [[x - 15, y - 22], [x + 12, y - 22], [x + 18, y - 17.5], [x + 12, y - 13], [x - 15, y - 13]], '#f8dc6b'); write('PANAYIR', x, y - 17.3, 7, INK); }
  function post(at, i) {
    const x = X(at), next = min(at + 33, GATE - 47), b = X(next);
    if (b < -10 || x > W + 12) return;
    ctx.fillStyle = i % 2 ? '#c94f3d' : PAPER; ctx.fillRect(x - 0.7, 33, 1.4, 43); disc(ctx, x, 32.5, 1.5, GOLD);
    ctx.save(); ctx.scale(0.12, 0.12); const q = 1 / 0.12;
    bunting(ctx, x * q, 34 * q, b * q, 34 * q, 50, now, i); bunting(ctx, x * q, 34 * q, (x + 24) * q, -6 * q, 26, now, i + 2); // ikincisi yolun üstünden geçer
    ctx.restore();
  }
  function wheel(x, y) {
    if (x < -30 || x > W + 30) return;
    const r = 17; ctx.strokeStyle = '#f3f6f5'; ctx.lineWidth = 0.9; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - 9, y + 23); ctx.moveTo(x, y); ctx.lineTo(x + 9, y + 23); ctx.stroke();
    ctx.strokeStyle = '#f08a5d'; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); for (let i = 0; i < 5; i++) { const a = now * 0.5 + (i / 5) * PI; ctx.moveTo(x + cos(a) * r, y + sin(a) * r); ctx.lineTo(x - cos(a) * r, y - sin(a) * r); } ctx.stroke();
    for (let i = 0; i < 10; i++) { const a = now * 0.5 + (i / 10) * TAU, gx = x + cos(a) * r, gy = y + sin(a) * r; ctx.fillStyle = PARTY[i % 5]; ctx.beginPath(); ctx.arc(gx, gy + 1.4, 2.5, 0, PI); ctx.fill(); ctx.fillRect(gx - 2.5, gy - 1, 5, 0.8); }
  }
  function tent(x, y, r, color) { if (x < -20 || x > W + 20) return; for (let i = 0; i < 6; i++) poly(ctx, [[x, y - r * 0.95], [x - r + (i * r) / 3, y - r * 0.35], [x - r + ((i + 1) * r) / 3, y - r * 0.35]], i % 2 ? PAPER : color); ctx.fillStyle = '#e4ebe3'; ctx.fillRect(x - r * 0.86, y - r * 0.36, r * 1.72, r * 0.5); poly(ctx, [[x, y - r * 0.95], [x, y - r * 1.3], [x + 4 + sin(now * 6) * 0.6, y - r * 1.2]], '#c94f3d'); }
  function cart(x, y) { // simitçi
    if (x < -20 || x > W + 20) return;
    ctx.strokeStyle = '#7a5532'; ctx.lineWidth = 0.9; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y - 27); ctx.stroke();
    for (let i = 0; i < 6; i++) { ctx.fillStyle = i % 2 ? PAPER : RED; ctx.beginPath(); ctx.moveTo(x, y - 32); ctx.quadraticCurveTo(x - 12 + i * 4, y - 31, x - 12 + i * 4, y - 25); ctx.lineTo(x - 8 + i * 4, y - 25); ctx.quadraticCurveTo(x - 8 + i * 4, y - 31, x, y - 32); ctx.fill(); }
    ctx.fillStyle = '#c94f3d'; ctx.fillRect(x - 9, y - 11, 18, 9); ctx.fillStyle = GOLD; ctx.fillRect(x - 9, y - 11, 18, 1.4);
    ctx.lineWidth = 1.2; ctx.strokeStyle = '#b8712c'; for (let i = 0; i < 9; i++) { ctx.beginPath(); ctx.arc(x - 7 + (i % 5) * 3.5 + (i > 4 ? 1.7 : 0), y - 12.6 - (i > 4 ? 2 : 0), 1.4, 0, TAU); ctx.stroke(); }
    for (const q of [-5, 5]) { disc(ctx, x + q, y - 0.5, 3, INK); disc(ctx, x + q, y - 0.5, 1.3, '#c3ccd1'); }
  }
  function seller(x, y) { if (x < -20 || x > W + 20) return; ctx.save(); ctx.translate(x, y - 14); ctx.scale(0.2, 0.2); bunch(ctx, 0, 0, 1.4, now, [...PARTY, ...PARTY.slice(0, 3)]); ctx.restore(); }

  // Er meydanının kapısı: iki direk, arasında açılan bez
  function gate() {
    const x = X(GATE), half = 42;
    if (x - half - 12 > W) return;
    ctx.fillStyle = '#17644f'; ctx.fillRect(x - half, 38, half * 2, 40); // içerisi
    ctx.fillStyle = '#228a6b'; ctx.save(); ctx.beginPath(); ctx.rect(x - half, 38, half * 2, 40); ctx.clip(); ctx.beginPath(); for (let i = 0; i < 9; i++) { const a = PI + ((i + 0.25) / 9) * PI; ctx.moveTo(x, 78); ctx.lineTo(x + cos(a) * 66, 78 + sin(a) * 66); ctx.lineTo(x + cos(a + 0.18) * 66, 78 + sin(a + 0.18) * 66); } ctx.fill(); ctx.restore();
    ctx.fillStyle = '#e2bd74'; ctx.fillRect(x - half, 66, half * 2, 2); ctx.fillStyle = '#a9782f'; for (let i = 0; i < 28; i++) ctx.fillRect(x - half + i * 3, 66, 0.8, 2); // içerideki halat
    for (const q of [-1, 1]) {
      const px = x + q * half; ctx.save(); ctx.beginPath(); ctx.rect(px - 4, 12, 8, 66); ctx.clip(); ctx.fillStyle = PAPER; ctx.fillRect(px - 4, 12, 8, 66); ctx.fillStyle = RED; for (let i = 0; i < 9; i++) poly(ctx, [[px - 4, 14 + i * 9], [px + 4, 9 + i * 9], [px + 4, 13.5 + i * 9], [px - 4, 18.5 + i * 9]], RED); ctx.restore();
      disc(ctx, px, 11, 3.2, GOLD); const wave = sin(now * 7 + q) * 1.2; ctx.strokeStyle = INK; ctx.lineWidth = 0.6; ctx.beginPath(); ctx.moveTo(px, 9); ctx.lineTo(px, 0); ctx.stroke(); ctx.fillStyle = COLORS[me.color].hex; ctx.beginPath(); ctx.moveTo(px, 0); ctx.quadraticCurveTo(px + 5, -1 + wave, px + 10, 0.8); ctx.lineTo(px + 9.6, 6 + wave * 0.4); ctx.quadraticCurveTo(px + 5, 4.8 + wave, px, 6); ctx.fill();
    }
    ctx.fillStyle = '#7d2f36'; ctx.fillRect(x - half - 6, 12, half * 2 + 12, 4); ctx.fillStyle = GOLD; ctx.fillRect(x - half - 6, 15.4, half * 2 + 12, 0.8);
    const lit = floor(now * 7); for (let i = 0; i < 22; i++) disc(ctx, x - half - 3 + i * 4.28, 14, 1, (i + lit) % 3 ? '#ffe27a' : '#fff8dc');
    const roll = spring(t - BRAKE - 0.12, 11, 6); // bez yukarıdan açılır
    if (roll > 0.02) {
      const tall = 25 * roll, sway = sin(now * 3) * 0.4; ctx.save(); ctx.beginPath(); ctx.moveTo(x - 34, 16); ctx.lineTo(x + 34, 16); ctx.lineTo(x + 34 + sway, 16 + tall); for (let i = 7; i >= 0; i--) ctx.quadraticCurveTo(x - 34 + (i + 0.5) * 8.5 + sway, 16 + tall + 3.4, x - 34 + i * 8.5 + sway, 16 + tall); ctx.closePath(); ctx.fillStyle = PAPER; ctx.fill(); ctx.clip();
      ctx.fillStyle = PURPLE; ctx.fillRect(x - 36, 16, 72, 1.6); ctx.fillRect(x - 36, 14.5 + tall, 72, 1.2);
      write(place, x + sway * 0.5, 16 + tall - 14.8, 17, PURPLE, 62); write(note, x + sway * 0.7, 16 + tall - 4.4, 7, INK, 62); ctx.restore();
    }
  }
  function write(text, x, y, size, color, wide = 0) {
    ctx.font = `800 ${size}px ${FONT}`; const long = ctx.measureText(text).width; if (wide && long > wide) ctx.font = `800 ${(size * wide) / long}px ${FONT}`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = color; ctx.fillText(text, x, y);
  }

  // Dolmuş: kasiste havalanır, frende burnunu eğer
  function van() {
    const b = t - BUMP, air = b > 0 && b < 0.42 ? sin((b / 0.42) * PI) * 5 : 0, land = b > 0.42 ? exp(-(b - 0.42) * 9) * sin((b - 0.42) * 26) * 0.9 : 0;
    const f = t - BRAKE, nose = f > 0 ? 0.035 * ease(f * 4) * (t < STOP ? 1 : exp(-(t - STOP) * 7) * cos((t - STOP) * 15)) : 0, tilt = (b > -0.02 && b < 0.42 ? -0.07 * cos((b / 0.42) * PI) : 0) + nose, idle = t < STOP ? sin(t * 41) * 0.16 : sin(t * 60) * 0.07;
    const x = cx - 7, y = 88 - air + land + idle;
    ctx.fillStyle = 'rgba(60,34,10,.28)'; ctx.beginPath(); ctx.ellipse(x, 90.5, 34 - air, 2.4 - air * 0.15, 0, 0, TAU); ctx.fill();
    if (t < STOP + 0.4) for (let i = 0; i < 7; i++) { const q = (t * 2.4 + i / 7) % 1, k = min(1, (gone(t + 0.1) - s) / 8); disc(ctx, x - 31 - q * 26, 88 - q * 7 - (i % 3), (1.4 + q * 4) * k, `rgba(236,208,158,${0.6 * (1 - q) * k})`); } // toz
    ctx.save(); ctx.translate(x, y); ctx.rotate(tilt);
    const bounce = (i, k = 1) => { const q = b - 0.05 - i * 0.012; return (q > 0 && q < 0.62 ? sin((q / 0.62) * PI) * 9 * k : 0) + abs(sin(t * 7.5 + i * 1.3)) * 0.9; };
    const seated = (p, x, y, r, i, k) => { // kapıya varınca atlayıp içeri uçar
      const q = (t - STOP - 0.12 - i * 0.045) / 0.55; if (q >= 1) return;
      if (q > 0) { const gx = 7 - x + (i % 2 ? 1 : -1) * (4 + i * 3); ball(ctx, x + gx * q, y - 74 * sin(q * PI * 0.62) - 6 * q, r * (1 + 0.15 * sin(q * PI)), p.hex, { look: [0.3, -0.9], bot: p.bot }); } else ball(ctx, x, y - bounce(i, k), r, p.hex, { look: [f > 0 ? 0.6 : 1, b > 0 && b < 0.6 ? -0.8 : f > 0 ? -0.5 : 0.05 * sin(t * 3 + i)], bot: p.bot, shut: (t * 1.3 + i * 0.37) % 2.1 < 0.07 });
    };
    // Bagaj: bavullar, davul, bayraklı ben ve sığmayanlar
    ctx.strokeStyle = '#5b6675'; ctx.lineWidth = 0.8; ctx.beginPath(); ctx.moveTo(-25, -27.5); ctx.lineTo(-25, -31); ctx.lineTo(17, -31); ctx.lineTo(17, -27.5); for (const q of [-14, -3, 8]) { ctx.moveTo(q, -27.5); ctx.lineTo(q, -31); } ctx.stroke();
    ctx.fillStyle = '#8a5a34'; ctx.beginPath(); ctx.roundRect(-24, -35 - bounce(9, 0.35), 9, 7, 1); ctx.fill(); ctx.fillStyle = GOLD; ctx.fillRect(-20.2, -35 - bounce(9, 0.35), 1.2, 7);
    const dy = -34 - bounce(8, 0.45); ctx.fillStyle = '#7d2f36'; ctx.fillRect(12, dy - 4, 7, 8.4); disc(ctx, 12, dy, 1.6, PAPER, 4.3); disc(ctx, 19, dy, 1.6, '#e2e9e7', 4.3); // davul
    crew.slice(5).forEach((p, i) => seated(p, p.seat[0], p.seat[1], p.seat[2], i + 5, 1.2));
    const flag = -31 - bounce(3, 0.5); ctx.strokeStyle = '#8a6a45'; ctx.lineWidth = 0.7; ctx.beginPath(); ctx.moveTo(-6.5, -30); ctx.lineTo(-7.5, flag - 17); ctx.stroke(); const wv = sin(t * 12) * 1.2; ctx.fillStyle = COLORS[me.color].hex; ctx.beginPath(); ctx.moveTo(-7.5, flag - 17); ctx.quadraticCurveTo(-12, flag - 18.5 + wv, -17, flag - 16); ctx.lineTo(-16.6, flag - 8.5); ctx.quadraticCurveTo(-12, flag - 10.5 + wv, -7.2, flag - 8.5); ctx.fill();
    seated({ ...me, hex: COLORS[me.color].hex }, -1.5, -35.2, 5, 0, 1.35);

    // Gövde
    ctx.beginPath(); ctx.moveTo(-31, -24); ctx.quadraticCurveTo(-31, -28, -27, -28); ctx.lineTo(16, -28); ctx.quadraticCurveTo(21, -28, 23.5, -20); ctx.lineTo(26, -14.5); ctx.quadraticCurveTo(31, -13.5, 31, -10); ctx.lineTo(31, -1.5); ctx.lineTo(-31, -1.5); ctx.closePath();
    ctx.fillStyle = '#f6efdc'; ctx.fill(); ctx.save(); ctx.clip();
    ctx.fillStyle = PURPLE; ctx.fillRect(-32, -11.5, 64, 5.2); ctx.fillStyle = '#f2c230'; ctx.fillRect(-32, -6, 64, 1); ctx.fillStyle = 'rgba(60,50,30,.16)'; ctx.fillRect(-32, -4, 64, 3); ctx.restore();
    // Camlar: içi görünür, yolcular dışarı sarkar
    for (const [a, b] of [[-27.5, -17], [-15.5, -5], [-2, 10]]) { ctx.fillStyle = '#4a6670'; ctx.beginPath(); ctx.roundRect(a, -24.5, b - a, 10.5, 1.3); ctx.fill(); }
    poly(ctx, [[12.5, -24.5], [17, -24.5], [22.5, -14], [12.5, -14]], '#bfe0ea');
    disc(ctx, 16, -17, 3, '#d9b99a'); ctx.fillStyle = '#5c5448'; ctx.beginPath(); ctx.ellipse(16, -18.6, 3.3, 2, 0, PI, TAU); ctx.fill(); ctx.fillRect(16, -19, 4.6, 0.8); ctx.fillStyle = INK; ctx.fillRect(16.6, -16, 3, 0.9); // bıyıklı şoför
    crew.slice(0, 5).forEach((p, i) => seated(p, p.seat[0], p.seat[1] - 0.5, p.seat[2], i + 1, 0.42));
    ctx.fillStyle = '#e6dcc2'; for (const [a, b] of [[-27.5, -17], [-15.5, -5], [-2, 10]]) ctx.fillRect(a - 0.4, -14.6, b - a + 0.8, 1.2);
    write('ER MEYDANI', -5, -8.7, 4.6, '#fff');
    ctx.save(); ctx.scale(0.055, 0.055); const q = 1 / 0.055; bunting(ctx, -29 * q, -27 * q, 17 * q, -27 * q, 24, now, 1); ctx.restore();
    disc(ctx, 30, -9.5, 1.5, '#ffe7a0', 2); ctx.fillStyle = '#d23c36'; ctx.fillRect(-31, -10, 1.4, 3); ctx.fillStyle = '#5b6675'; ctx.fillRect(26, -3.2, 7, 1.8); ctx.fillRect(-33, -3.2, 6, 1.8);
    for (const wx of [-18, 19]) { ctx.save(); ctx.translate(wx, 0); if (air) ctx.translate(0, 1); disc(ctx, 0, 0, 5, INK); disc(ctx, 0, 0, 2.5, '#c3ccd1'); ctx.rotate(s / 5); ctx.fillStyle = '#5b6675'; ctx.fillRect(-2.2, -0.5, 4.4, 1); ctx.fillRect(-0.5, -2.2, 1, 4.4); ctx.restore(); }
    ctx.restore();
  }
}
