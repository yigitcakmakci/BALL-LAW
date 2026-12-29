// ÇEVİRME'ye giriş: gece yolda zabıta durmuş, tıklım tıklım bir dolmuş yanaşıyor. "Çökün!" denince içerisi boşalıverir; memur
// tam yutacakken birinin kafası çıkar. Düdük, siren, gaz. Dört buçuk saniye sürer, tıklayınca geçilir.
import { journey } from '../journey.js';
import { COLORS } from '../shared.js';
import { play } from '../sound.js';
import { C, spriteAtlas } from '../durak/atlas.js';
import { korna } from '../durak/noise.js';
import './noise.js'; // sesleri

const TAU = Math.PI * 2, { sin, cos, min, max, floor, abs, PI } = Math, FONT = '"Barlow Condensed", "Arial Narrow", sans-serif', INK = '#161a30', NAVY = '#24356e', RED = '#ff3b3b', BLUE = '#3f7dff', LIME = '#d9f04a';
const STOP = 1.05, SHOUT = 1.12, DUCK = 1.36, ROLL = 1.7, HICCUP = 2.72, WHISTLE = 2.95, GO = 3.12, SIGN = 3.2, CUT = 4.6; // durur, bağırır, çökerler, yavaşça geçer, hıçkırık, düdük, gaz, tabela, varış (sn)
const ease = (v) => { const k = max(0, min(1, v)); return k * k * (3 - 2 * k); }, pop = (v) => { const k = max(0, min(1, v)); return k + sin(k * PI) * 0.22; };
const mix = (hex, to, k) => `rgb(${[1, 3, 5].map((i) => floor(parseInt(hex.slice(i, i + 2), 16) * (1 - k) + to[(i - 1) / 2] * k)).join()})`;

export function ride({ crew, me, place = 'ÇEVİRME', note = '' }, apply) {
  let stage = 0; const cues = [[0.1, () => play('sdMars', 0.5)], [STOP - 0.35, () => play('sdTas', 0.5)], [SHOUT, () => korna(me.color, 0.4)], [DUCK, () => play('cvCok')], [HICCUP, () => play('cvKalk', 1, 1.5)], [WHISTLE, () => play('cvDuduk')], [GO, () => { play('sdKalkis'); play('sdGaz', 0.8); }], [SIGN, () => play('cvCan', 0.6)]];
  return journey({ until: CUT, end: null, tick(t) { while (stage < cues.length && t > cues[stage][0]) cues[stage++][1](); }, paint: (ctx, w, h, t) => paint(ctx, w, h, t, { crew, me, place, note }) }, apply);
}

let folk = null; const skins = [2, 1, 7, 3, 6, 4, 0, 9, 10, 5];
export function paint(c, w, h, t, { crew, me, place, note }) {
  folk ??= spriteAtlas(); const u = h / 100, W = w / u, cx = W / 2, road = 74, gone = max(0, t - GO), low = ease((t - DUCK) / 0.13) * (1 - ease((t - GO - 0.12) / 0.2)), siren = t > WHISTLE ? floor(t * 4.6) % 2 : -1;
  c.save(); c.scale(u, u); c.lineCap = c.lineJoin = 'round'; const near = 1 + 0.16 * ease((t - ROLL) / 1) * (1 - ease((t - GO) / 0.4)); c.translate(cx, 62); c.scale(near, near); c.translate(-cx, -62);
  const box = (x, y, a, b, r, fill, lw = 0.8) => { c.beginPath(); c.roundRect(x, y, a, b, r); c.fillStyle = fill; c.fill(); if (lw) { c.lineWidth = lw; c.strokeStyle = INK; c.stroke(); } };
  const disc = (x, y, r, fill, lw = 0) => { c.beginPath(); c.arc(x, y, r, 0, TAU); c.fillStyle = fill; c.fill(); if (lw) { c.lineWidth = lw; c.strokeStyle = INK; c.stroke(); } };
  const glow = (x, y, r, color, a) => { const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, color); g.addColorStop(1, `${color}00`); c.globalCompositeOperation = 'lighter'; c.globalAlpha = a; c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; };

  // --- gece: gök, evler, kaldırım, asfalt ---
  const sky = c.createLinearGradient(0, 0, 0, road); sky.addColorStop(0, '#1a2350'); sky.addColorStop(1, '#4a4a80'); c.fillStyle = sky; c.fillRect(-20, -20, W + 40, road + 20); disc(cx + 58, 12, 4.4, '#fff3cf');
  for (let i = -1, x = -14; x < W + 14; i++) { const b = 17 + ((i * 37 + 50) % 9), tall = 26 + ((i * 53 + 80) % 22), color = ['#7a4a5a', '#5a5486', '#8a5a4c', '#4f5f86', '#75507a'][(i + 5) % 5]; box(x, road - 8 - tall, b, tall + 8, 0.5, color, 0.7); box(x - 0.8, road - 9.6 - tall, b + 1.6, 2.2, 0.4, mix('#b0503f', [20, 20, 50], (i + 5) % 3 * 0.18), 0.7); for (let r = 0; r < floor(tall / 10); r++) for (let k = 0; k < 3; k++) { const lit = (i * 7 + r * 5 + k * 3 + 40) % 4 > 1; box(x + 2 + (k * (b - 4)) / 3, road - 4 - tall + r * 9, 3, 4.6, 0.3, lit ? '#ffd68a' : '#2c3158', 0.5); } x += b + 0.6; }
  c.fillStyle = '#a08d92'; c.fillRect(-20, road - 7, W + 40, 6); c.fillStyle = '#ece2da'; c.fillRect(-20, road - 1.6, W + 40, 1.6); const tar = c.createLinearGradient(0, road, 0, 104); tar.addColorStop(0, '#4b4968'); tar.addColorStop(1, '#615e80'); c.fillStyle = tar; c.fillRect(-20, road, W + 40, 60);
  c.fillStyle = '#e8e4f0'; for (let x = (cx % 22) - 44; x < W + 22; x += 22) c.fillRect(x, road + 14.6, 12, 1.2);
  for (const q of [-46, 50]) { c.strokeStyle = INK; c.lineWidth = 1.7; c.beginPath(); c.moveTo(cx + q, road - 3); c.lineTo(cx + q, 27); c.quadraticCurveTo(cx + q, 23, cx + q + 6, 23); c.stroke(); c.lineWidth = 0.9; c.strokeStyle = '#6b7496'; c.stroke(); glow(cx + q + 7, 24, 24, '#ffd890', 0.55); disc(cx + q + 7, 24, 1.5, '#fff6dc'); }
  c.fillStyle = 'rgba(14,16,40,.34)'; c.fillRect(-20, -20, W + 40, 140);
  for (const q of [-46, 50]) { const g = c.createLinearGradient(0, 24, 0, 92); g.addColorStop(0, 'rgba(255,214,140,.34)'); g.addColorStop(1, 'rgba(255,214,140,0)'); c.globalCompositeOperation = 'lighter'; c.fillStyle = g; c.beginPath(); c.moveTo(cx + q + 5, 24); c.lineTo(cx + q + 9, 24); c.lineTo(cx + q + 30, 92); c.lineTo(cx + q - 16, 92); c.fill(); c.globalCompositeOperation = 'source-over'; }

  // --- arkada zabıtanın cipi ---
  jeep(cx + 47 + ease((t - GO - 0.1) / 1.1) ** 2 * 90, road + 2 + (t > WHISTLE ? abs(sin(t * 22)) * 0.5 : 0));

  // --- dolmuşlar: önde ben, arkada sıradakiler ---
  const line = [me, ...crew.filter((p) => p.id !== me.id)].slice(0, 4), at = (i) => { const from = -40 - i * 62, wait = cx - 34 - i * 61, k = ease((t - i * 0.05) / STOP), roll = i ? 0 : ease((t - ROLL) / (GO - ROLL)) * 33, run = i ? max(0, gone - 0.16 * i) ** 2 * 120 : gone ** 2 * 170; return from + (wait - from) * k + roll + run; };
  line.map((p, i) => [p, i]).reverse().forEach(([p, i]) => van(p, at(i), road + 9, i));

  // --- önde memur: gözü camlarda ---
  const vx = at(0), lean = ease((t - ROLL - 0.25) / 0.4) * (1 - ease((t - WHISTLE) / 0.12)), shock = ease((t - HICCUP - 0.05) / 0.1), hop = t > WHISTLE ? abs(sin((t - WHISTLE) * 13)) * 3.4 * max(0, 1 - (t - WHISTLE) * 0.7) : 0, ox = cx + 9 + ease((t - GO - 0.15) / 0.8) * 26, oy = 87 - lean * 3 - hop;
  for (const [q, z] of [[-24, 95], [30, 96], [38, 92]]) duba(cx + q, z);
  board(cx + 25, 92);
  officer(ox, oy, vx, lean, shock);

  // --- söz balonları ---
  if (t > SHOUT && t < DUCK + 0.75) bubble(vx + 13, 32, 'Çökün!', pop((t - SHOUT) / 0.16), LIME, 8.6);
  if (t > ROLL + 0.45 && t < HICCUP) bubble(ox + 9, oy - 21, '?', pop((t - ROLL - 0.45) / 0.16), '#fff', 8);
  if (t > HICCUP && t < GO + 0.1) bubble(vx - 14, 32, 'Hık!', pop((t - HICCUP) / 0.12), '#fff', 7.4);
  if (t > WHISTLE && t < WHISTLE + 0.7) bubble(ox + 15, oy - 25, 'Düüüt!', pop((t - WHISTLE) / 0.12), '#ff5a4a', 6.6, '#fff');

  // Siren bütün sokağı boyar
  if (siren >= 0) { const k = min(1, (t - WHISTLE) * 5); c.globalCompositeOperation = 'lighter'; c.fillStyle = siren ? `rgba(255,50,60,${0.1 * k})` : `rgba(50,110,255,${0.13 * k})`; c.fillRect(-30, -30, W + 60, 160); c.globalCompositeOperation = 'source-over'; }
  c.restore();
  if (t > SIGN) title();
  if (t < 0.3) { c.fillStyle = `rgba(12,14,30,${1 - t / 0.3})`; c.fillRect(0, 0, w, h); } if (t > CUT - 0.4) { c.fillStyle = `rgba(16,21,43,${ease((t - CUT + 0.4) / 0.4)})`; c.fillRect(0, 0, w, h); }

  function eyes(x, y, r, dx, dy, wide = 1) { const blink = (t * 0.8 + x * 0.013) % 1.9 < 0.07 ? 0.15 : 1; for (const s of [-1, 1]) { const X = x + s * r * 0.37 + dx * r * 0.24, Y = y - r * 0.1 + dy * r * 0.2, e = r * 0.31 * wide; c.fillStyle = '#fff'; c.beginPath(); c.ellipse(X, Y, e, e * blink, 0, 0, TAU); c.fill(); if (blink > 0.5) disc(X + dx * e * 0.45, Y + dy * e * 0.45, e * 0.5 / wide, INK); } }
  function rider(i, x, y, r, look) { c.drawImage(folk, (skins[i % 10] % 8) * 128, floor(skins[i % 10] / 8) * 128, 128, 128, x - r * 1.23, y - r * 1.23, r * 2.46, r * 2.46); const k = C.eyes + ((Math.round((look / TAU) * 8) + 8) % 8); c.drawImage(folk, (k % 8) * 128, floor(k / 8) * 128, 128, 128, x - r * 1.23, y - r * 1.23, r * 2.46, r * 2.46); }
  function van(p, x, y, i) {
    const own = !i, full = own ? 10 : 6, v = own ? (t < STOP ? 1 - ease(t / STOP) : t > GO ? 1 : 0.2) : 0, sag = (own ? 1.3 : 0.3) + low * (own ? 1.4 : 0), bob = sin(t * 34 + i) * 0.16 + sin(t * 9 + i * 2) * 0.28 * v, tilt = own ? (t > GO ? -0.035 * (1 - ease((t - GO - 0.4) / 0.6)) : t > STOP - 0.45 && t < STOP + 0.15 ? 0.03 * sin(((t - STOP + 0.45) / 0.6) * PI) : 0) : 0, hex = COLORS[p.color].hex, deep = mix(hex, [20, 16, 44], 0.34);
    c.save(); c.translate(x, y); c.fillStyle = 'rgba(10,10,28,.42)'; c.beginPath(); c.ellipse(0, 0.6, 29, 2.8, 0, 0, TAU); c.fill(); c.rotate(tilt);
    const Y = sag + bob; // gövde çöker, tekerlek yerinde kalır
    // Dışarı sarkanlar: arka merdivende ve kapıda
    if (own && low < 0.98) { const o = 1 - low; c.save(); c.globalAlpha = min(1, o * 3); rider(8, -30.5 + low * 6, -19 + Y + sin(t * 8) * 0.5 + low * 5, 3.6, PI); c.restore(); }
    box(-28, -30 + Y, 56, 25, 4.6, hex, 1); c.fillStyle = mix(hex, [255, 255, 255], 0.3); c.beginPath(); c.roundRect(-25, -29.3 + Y, 49, 1.4, 0.7); c.fill(); c.fillStyle = deep; c.beginPath(); c.roundRect(-27.5, -12.6 + Y, 55, 7.2, [0, 0, 4, 4]); c.fill(); c.fillStyle = '#fff'; c.fillRect(-27.5, -14.2 + Y, 55, 1);
    // İçerisi: camlardan görünür
    const wins = [[-25.5, 9.6], [-14.8, 9.6], [-4.100, 9.6], [16.2, 9.4]]; c.save(); c.beginPath(); for (const [a, b] of wins) c.roundRect(a, -27 + Y, b, 11, 1.8); c.rect(6.6, -27 + Y, 8.6, 21); c.clip(); c.fillStyle = '#4a4260'; c.fillRect(-30, -30 + Y, 60, 30); c.fillStyle = '#ffdf9a'; c.globalAlpha = 0.34; c.fillRect(-30, -30 + Y, 60, 9); c.globalAlpha = 1;
    const drop = low * 13, seat = (k) => [-22.6 + (k % 6) * 5.9, -19.4 + (k % 2) * 1.6]; for (let k = 0; k < min(6, full); k++) { const [a, b] = seat(k); rider(k, a, b + Y + (own ? drop : 0) + sin(t * 11 + k * 1.7) * 0.35, 3.3, sin(t * 1.3 + k) > 0 ? 0 : PI / 4); }
    if (own) for (let k = 6; k < 8; k++) { const [a, b] = [[-17, -24], [-5.4, -24.4]][k - 6]; rider(k, a, b + Y + drop * 1.3 + sin(t * 12 + k) * 0.4, 3.3, PI / 4); }
    if (own) { const up = t > HICCUP ? pop((t - HICCUP) / 0.1) * (1 - ease((t - GO) / 0.1)) : 0; if (up > 0) rider(1, -10, -9 + Y - up * 11, 3.4, 0); } // tutamayan
    // Şoför: gözleri memurda
    const dx = own && t > ROLL && t < GO ? cos(min(1, (t - ROLL) / 1.4) * PI * 0.8) : 1; disc(20.5, -19.6 + Y, 4.1, hex, 0.7); eyes(20.5, -19.6 + Y, 4.1, dx, own && t > STOP && t < GO ? 0.55 : 0.1, own && t > HICCUP && t < GO + 0.3 ? 1.25 : 1); c.restore();
    c.lineWidth = 0.9; c.strokeStyle = INK; for (const [a, b] of wins) { c.beginPath(); c.roundRect(a, -27 + Y, b, 11, 1.8); c.stroke(); } c.beginPath(); c.rect(6.6, -27 + Y, 8.6, 21); c.stroke();
    if (own && low < 0.98) { const o = 1 - low; c.save(); c.globalAlpha = min(1, o * 3); rider(9, 11 + o * 1.2, -20 + Y + low * 7 + sin(t * 9 + 1) * 0.5, 3.7, 0); c.strokeStyle = INK; c.lineWidth = 1.2; c.beginPath(); c.moveTo(13.4 + o, -21 + Y); c.lineTo(15.4, -25 + Y); c.stroke(); c.restore(); }
    // Tavan: bagajlar ve tabela
    box(-22, -33.4 + Y, 34, 1.4, 0.6, '#5a6282', 0.6); if (own) { box(-20, -38.4 + Y, 9, 5.2, 1, '#9a6a3e', 0.8); box(-10, -37.4 + Y, 7, 4.2, 1.6, '#3f8f86', 0.8); box(-2, -39.6 + Y, 8, 6.4, 1, '#c25a4a', 0.8); c.lineWidth = 0.5; c.beginPath(); c.moveTo(-21, -34 + Y); c.lineTo(-6, -39.4 + Y); c.lineTo(9, -34 + Y); c.stroke(); }
    box(12.5, -35.4 + Y, 14, 4.9, 1.1, '#141a30', 0.7); c.fillStyle = '#ffb545'; c.font = `800 3.4px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; const name = p.name.toLocaleUpperCase('tr'), long = c.measureText(name).width; if (long > 12.6) c.font = `800 ${(3.4 * 12.6) / long}px ${FONT}`; c.fillText(name, 19.5, -32.8 + Y);
    for (const q of [-17, 17.5]) { disc(q, -3.6, 5, INK); disc(q, -3.6, 2.5, '#c9d0e2', 0.5); c.save(); c.translate(q, -3.6); c.rotate((x + q) / 5); c.strokeStyle = INK; c.lineWidth = 0.6; c.beginPath(); c.moveTo(-2, 0); c.lineTo(2, 0); c.stroke(); c.restore(); }
    box(26.4, -12.4 + Y, 2.4, 3.8, 0.9, '#fff6d8', 0.6); box(-28.8, -12.4 + Y, 2, 3.8, 0.8, '#ff5148', 0.6); box(27.4, -7.6 + Y, 3, 2.6, 0.9, '#c9d0e2', 0.6); c.restore();
    const L = c.createLinearGradient(x + 28, 0, x + 74, 0); L.addColorStop(0, 'rgba(255,232,170,.5)'); L.addColorStop(1, 'rgba(255,232,170,0)'); c.globalCompositeOperation = 'lighter'; c.fillStyle = L; c.beginPath(); c.moveTo(x + 28, y - 10.6 + Y); c.lineTo(x + 74, y - 18); c.lineTo(x + 74, y + 5); c.lineTo(x + 28, y - 8 + Y); c.fill(); c.globalCompositeOperation = 'source-over'; glow(x + 28, y - 10 + Y, 7, '#ffe9b0', 0.8);
    if (own && gone > 0) for (let k = 0; k < 7; k++) { const a = gone * 1.5 - k * 0.07; if (a > 0 && a < 1) { c.globalAlpha = 0.5 * (1 - a); disc(cx - 26 - k * 5 - a * 10, y - 2 - a * 7, 2 + a * 6, '#d9d4e8'); c.globalAlpha = 1; } }
  }
  function officer(x, y, van0, lean0, shock0) {
    const look = max(-1, min(1, (van0 - x) / 14)), r = 7.2; c.fillStyle = 'rgba(10,10,28,.4)'; c.beginPath(); c.ellipse(x, 95, 8, 1.8, 0, 0, TAU); c.fill();
    c.save(); c.translate(x, y); c.rotate(look * 0.12 * lean0); const wave = t < STOP ? sin(t * 9) * 0.35 - 0.5 : t > WHISTLE ? sin(t * 26) * 0.5 - 0.9 : 0.5;
    c.save(); c.translate(-r * 0.9, 0.8); c.rotate(wave - 0.5); c.strokeStyle = INK; c.lineWidth = 2.6; c.beginPath(); c.moveTo(0, 0); c.lineTo(-3, -11); c.stroke(); c.strokeStyle = '#ff5a4a'; c.lineWidth = 1.5; c.stroke(); c.restore(); glow(x - r - 4, y - 8, 0.1, RED, 0);
    disc(0, 0, r, '#e9c09a', 1); c.save(); c.beginPath(); c.arc(0, 0, r - 0.4, 0, TAU); c.clip(); c.fillStyle = LIME; c.fillRect(-9, 1.9, 18, 9); c.fillStyle = '#eef0f4'; c.fillRect(-9, 4, 18, 1.4); c.restore(); eyes(0, -0.6, r, look, -0.35 * lean0, 1 + shock0 * 0.35);
    c.strokeStyle = '#4a2f22'; c.lineWidth = 1.3; c.beginPath(); c.moveTo(-3 + look, 1.5); c.quadraticCurveTo(-1.4 + look, 0.3, look, 1.2); c.quadraticCurveTo(1.4 + look, 0.3, 3 + look, 1.5); c.stroke(); // bıyık
    const lift = shock0 * 3 * (1 - ease((t - HICCUP - 0.3) / 0.3)); c.fillStyle = NAVY; c.strokeStyle = INK; c.lineWidth = 0.9; c.beginPath(); c.moveTo(-6.4, -5 - lift); c.quadraticCurveTo(-9.6, -11.6 - lift, 0, -11.8 - lift); c.quadraticCurveTo(9.6, -11.6 - lift, 6.4, -5 - lift); c.closePath(); c.fill(); c.stroke(); box(-6.6, -6.8 - lift, 13.2, 2, 0.5, '#e9c75a', 0.6); c.fillStyle = INK; c.beginPath(); c.ellipse(look * 2, -4.3 - lift, 6.6, 1.3, 0, 0, TAU); c.fill(); disc(0, -9.2 - lift, 1.2, '#f6d45f', 0.4); c.restore();
  }
  function jeep(x, y) {
    c.save(); c.translate(x, y); c.fillStyle = 'rgba(10,10,28,.4)'; c.beginPath(); c.ellipse(0, 0.4, 20, 2, 0, 0, TAU); c.fill(); box(-18, -13, 36, 10, 2.6, '#f1f4fb', 0.9); c.save(); c.beginPath(); c.roundRect(-17.6, -9.6, 35.2, 3.2, 0.4); c.clip(); for (let k = 0; k < 14; k++) for (let j = 0; j < 2; j++) { c.fillStyle = (k + j) % 2 ? NAVY : '#fff'; c.fillRect(-18 + k * 2.7, -9.6 + j * 1.6, 2.7, 1.6); } c.restore();
    box(-10, -22, 18, 9.4, 2, '#f1f4fb', 0.9); box(-8.4, -20.4, 6.6, 6.4, 0.8, '#8fb4c8', 0.6); box(-0.6, -20.4, 7, 6.4, 0.8, '#8fb4c8', 0.6); box(-6, -24.4, 9, 2.6, 1, '#1b254a', 0.6); for (const [q, color, on] of [[-3.6, RED, siren === 1], [0.8, BLUE, siren === 0]]) { box(q - 1.7, -24.2, 3.4, 2.2, 0.6, on ? color : mix(color, [20, 24, 60], 0.55), 0); } for (const q of [-10.5, 10.5]) { disc(q, -2.8, 4, INK); disc(q, -2.8, 1.9, '#c9d0e2', 0.4); } c.restore();
    if (siren >= 0) glow(x + (siren ? -3.6 : 0.8), y - 23, 40, siren ? RED : BLUE, 0.9);
  }
  function duba(x, y) { c.fillStyle = INK; c.beginPath(); c.ellipse(x, y, 3.4, 1.1, 0, 0, TAU); c.fill(); c.beginPath(); c.moveTo(x - 2.4, y); c.lineTo(x - 0.7, y - 9); c.lineTo(x + 0.7, y - 9); c.lineTo(x + 2.4, y); c.closePath(); c.fillStyle = '#ff7a2e'; c.fill(); c.lineWidth = 0.7; c.strokeStyle = INK; c.stroke(); c.fillStyle = '#fff'; c.fillRect(x - 1.75, y - 4.8, 3.5, 1.9); }
  function board(x, y) { c.strokeStyle = INK; c.lineWidth = 1.4; c.beginPath(); c.moveTo(x - 6, y); c.lineTo(x - 4, y - 9); c.moveTo(x + 6, y); c.lineTo(x + 4, y - 9); c.stroke(); box(x - 11, y - 20, 22, 11.4, 1.2, '#f4f7fc', 0.9); box(x - 9.9, y - 18.9, 19.8, 9.2, 0.8, '#d3302b', 0); c.fillStyle = '#fff'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = `800 4px ${FONT}`; c.fillText('ZABITA', x, y - 16.4); c.font = `800 5px ${FONT}`; c.fillText('DUR', x, y - 12.1); }
  function bubble(x, y, text, k, fill, size, ink = INK) { if (k <= 0) return; c.save(); c.translate(x, y); c.scale(k, k); c.font = `800 ${size}px ${FONT}`; const b = c.measureText(text).width + size * 0.9, a = size * 1.35; c.beginPath(); c.moveTo(-3, a * 0.4); c.lineTo(-5, a * 0.95); c.lineTo(3, a * 0.4); c.closePath(); c.lineWidth = 1.8; c.strokeStyle = INK; c.stroke(); c.beginPath(); c.roundRect(-b / 2, -a / 2, b, a, a * 0.36); c.stroke(); c.fillStyle = fill; c.fill(); c.beginPath(); c.moveTo(-3, a * 0.36); c.lineTo(-5, a * 0.95); c.lineTo(3, a * 0.36); c.fill(); c.fillStyle = ink; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(text, 0, size * 0.06); c.restore(); }
  // Tabela: yol levhası gibi yukarıdan iner
  function title() {
    const k = pop((t - SIGN) / 0.26), H = h / 100; c.save(); c.translate(w / 2, h * 0.27); c.scale(k * H, k * H); c.rotate(-0.02); c.font = `800 23px ${FONT}`; const b = c.measureText(place).width + 20; c.fillStyle = 'rgba(8,10,26,.5)'; c.beginPath(); c.roundRect(-b / 2 + 1, -18, b, 41, 3); c.fill(); box(-b / 2, -20, b, 40, 3, '#f4f7fc', 1.3); c.save(); c.beginPath(); c.roundRect(-b / 2 + 0.8, -19.2, b - 1.6, 38.4, 2.6); c.clip(); for (let i = 0; i * 3 < b; i++) for (let j = 0; j < 2; j++) { c.fillStyle = (i + j) % 2 ? NAVY : '#f4f7fc'; c.fillRect(-b / 2 + i * 3, -19.4 + j * 2.6, 3, 2.6); c.fillRect(-b / 2 + i * 3, 14.2 + j * 2.6, 3, 2.6); } c.restore();
    c.fillStyle = '#d3302b'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(place, 0, note ? -1.4 : 0.8); if (note) { c.fillStyle = INK; c.font = `800 4.6px ${FONT}`; c.fillText(note, 0, 10.6); } c.restore();
  }
}
