// Haritanın çevresi: duvarların ötesi boşluk değil, gecenin devamı. Oyun alanından hep daha karanlıktır, oynanışa
// etkisi yoktur. Bir kez yarı boyda çizilir; üstünde yalnızca birkaç ışık ve araç yürür.
import { LOOKS, NIGHT, glow, pick } from '../night.js';
import { store } from '../vault.js';

const TAU = Math.PI * 2, { sin, cos, floor, max, min, abs, PI } = Math;
const PX = 960, PY = 700, K = 0.5; // haritanın dört yanına eklenen pay ve resmin küçüklüğü
const WALK = 44, ROAD = 168;
const STYLE = { adliye: district, meydan: district, matbaa: district, arsiv: shelves, metro: tunnels, liman: sea };

export function paintOutside(map) {
  const w = map.w + PX * 2, h = map.h + PY * 2, canvas = store(w * K, h * K), c = canvas.getContext('2d'), W = map.w / 2, H = map.h / 2;
  c.scale(K, K); c.translate(w / 2, h / 2);
  c.fillStyle = '#0b0e13'; c.fillRect(-w / 2, -h / 2, w, h);
  const live = STYLE[map.id](c, map, W, H);
  // Uzaklaştıkça karanlığa karışır
  for (const [x0, y0, x1, y1] of [[-W - 260, 0, -W - PX, 0], [W + 260, 0, W + PX, 0], [0, -H - 220, 0, -H - PY], [0, H + 220, 0, H + PY]]) {
    const g = c.createLinearGradient(x0, y0, x1, y1);
    g.addColorStop(0, `${NIGHT}00`); g.addColorStop(0.55, `${NIGHT}a8`); g.addColorStop(1, NIGHT);
    c.fillStyle = g; c.fillRect(-w / 2, -h / 2, w, h);
  }
  return { canvas, live: live ?? [], w, h };
}

// Haritanın dört yanındaki parçalar basılır; içi oyunun kendi zeminidir
export function drawOutside(ctx, out, map, seen, now) {
  const { canvas, w, h } = out, W = map.w / 2, H = map.h / 2, [x0, y0, x1, y1] = seen;
  if (x0 >= -W && y0 >= -H && x1 <= W && y1 <= H) return;
  const part = (x, y, pw, ph) => { const a = max(x, x0), b = max(y, y0), c = min(x + pw, x1), d = min(y + ph, y1); if (c > a && d > b) ctx.drawImage(canvas, (a + w / 2) * K, (b + h / 2) * K, (c - a) * K, (d - b) * K, a, b, c - a, d - b); };
  part(-w / 2, -h / 2, w, PY + 2); part(-w / 2, H - 2, w, PY + 2); part(-w / 2, -H, PX + 2, map.h); part(W - 2, -H, PX + 2, map.h);
  const near = (x, y, r) => x + r > x0 && x - r < x1 && y + r > y0 && y - r < y1;
  for (const q of out.live) q(ctx, now / 1000, near);
}

// --- sokaklar: adliye, meydan, matbaa ---------------------------------------------------------------

const rect = (c, x, y, w, h, fill) => { c.fillStyle = fill; c.fillRect(x, y, w, h); };
const disc = (c, x, y, r, fill) => { c.fillStyle = fill; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); };
const light = (c, x, y, r, rgb, a) => { const g = c.createRadialGradient(x, y, 2, x, y, r); g.addColorStop(0, `rgba(${rgb},${a})`); g.addColorStop(0.4, `rgba(${rgb},${a * 0.4})`); g.addColorStop(1, `rgba(${rgb},0)`); c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2); };

function district(c, map, W, H) {
  const { lamp } = LOOKS[map.id], shed = map.id === 'matbaa', rx = W + WALK, ry = H + WALK, fx = rx + ROAD, fy = ry + ROAD;
  rect(c, -fx - WALK, -fy - WALK, (fx + WALK) * 2, (fy + WALK) * 2, '#1d232b');
  rect(c, -fx, -fy, fx * 2, fy * 2, '#13171d');
  rect(c, -rx, -ry, rx * 2, ry * 2, '#1f262f');
  for (const y of [-1, 1]) for (let x = -W - PX; x < W + PX; x += ROAD * 7) rect(c, x, y < 0 ? -H - PY : fy, ROAD * 0.7, PY - WALK - ROAD, '#13171d'); // ara sokaklar
  c.fillStyle = 'rgba(8,10,14,.5)';
  for (let x = -fx - WALK; x < fx + WALK; x += 44) { c.fillRect(x, -fy - WALK, 2, WALK); c.fillRect(x, fy, 2, WALK); c.fillRect(x, -ry, 2, WALK); c.fillRect(x, H, 2, WALK); }
  for (let y = -fy; y < fy; y += 44) { c.fillRect(-fx - WALK, y, WALK, 2); c.fillRect(fx, y, WALK, 2); c.fillRect(-rx, y, WALK, 2); c.fillRect(W, y, WALK, 2); }
  c.fillStyle = 'rgba(214,206,170,.26)'; // yol çizgileri, yaya geçidi
  const mx = rx + ROAD / 2, my = ry + ROAD / 2;
  for (let x = -rx; x < rx; x += 84) { c.fillRect(x, -my - 2, 44, 5); c.fillRect(x, my - 2, 44, 5); }
  for (let y = -ry; y < ry; y += 84) { c.fillRect(-mx - 2, y, 5, 44); c.fillRect(mx - 2, y, 5, 44); }
  for (let i = 0; i < 6; i++) { c.fillRect(-W * 0.42 + i * 26, -fy + 14, 14, ROAD - 28); c.fillRect(W * 0.3 + i * 26, ry + 14, 14, ROAD - 28); }
  // Karşı kaldırımdaki yapılar: çatı, saçak, aşağı bakan yüzde yanan pencereler
  let n = 0;
  const row = (x0, x1, y0, y1, wide) => { for (let x = x0; x < x1 - 60;) { const bw = min(x1 - x, wide * (0.75 + pick(n, 21) * 0.7)); house(x, y0, bw - 16, y1 - y0 - 16, n++); x += bw; } };
  const ox = fx + WALK, oy = fy + WALK, B = shed ? 520 : 300;
  for (const [a, b] of [[-oy - 210, -oy], [-oy - 470, -oy - 226]]) row(-W - PX, W + PX, a, b, B);
  for (const [a, b] of [[oy, oy + 210], [oy + 226, oy + 480]]) row(-W - PX, W + PX, a, b, B);
  for (let y = -oy; y < oy - 60;) { const bh = min(oy - y, (shed ? 420 : 250) * (0.8 + pick(n, 22) * 0.6)); for (const [x0, x1] of [[-W - PX, -ox - 260], [-ox - 250, -ox], [ox, ox + 250], [ox + 260, W + PX]]) house(x0 + 6, y, x1 - x0 - 14, bh - 16, n++); y += bh; }
  function house(x, y, bw, bh, i) {
    if (bw < 50 || bh < 50) return;
    const v = pick(i, 1), tone = [26 + v * 12, 31 + v * 12, 40 + v * 13].map(floor), face = min(44, bh * 0.3), roof = bh - face;
    rect(c, x + 10, y + 12, bw + 6, bh + 6, 'rgba(3,5,8,.6)');
    rect(c, x, y + roof, bw, face, `rgb(${tone.map((q) => q * 0.52 | 0)})`);
    for (let wx = x + 13, k = 0; wx < x + bw - 22; wx += 27, k++) { const on = pick(i * 31 + k, 5); rect(c, wx, y + roof + 11, 13, 17, on > 0.72 ? 'rgba(255,205,120,.8)' : on > 0.64 ? 'rgba(150,196,230,.55)' : '#0b0e13'); if (on > 0.72) light(c, wx + 6, y + roof + 32, 34, '255,196,110', 0.2); }
    rect(c, x, y, bw, roof, `rgb(${tone})`);
    c.strokeStyle = `rgb(${tone.map((q) => q * 1.5 | 0)})`; c.lineWidth = 6; c.strokeRect(x + 3, y + 3, bw - 6, roof - 6);
    if (shed) { c.fillStyle = 'rgba(6,8,12,.35)'; for (let k = x + 30; k < x + bw - 12; k += 34) c.fillRect(k, y + 9, 12, roof - 18); if (v > 0.5) { rect(c, x + bw * 0.3, y + roof * 0.3, bw * 0.34, 20, 'rgba(255,214,150,.42)'); light(c, x + bw * 0.47, y + roof * 0.3 + 10, 120, '255,214,150', 0.16); } }
    else if (v > 0.55) for (let k = 0; k < 2 + floor(v * 3); k++) { const px = x + 22 + k * 48, py = y + 20 + pick(i, k) * 26; if (px + 34 > x + bw) break; rect(c, px, py, 34, 25, '#1d3348'); c.strokeStyle = 'rgba(150,190,220,.3)'; c.lineWidth = 2; c.strokeRect(px, py, 34, 25); rect(c, px - 2, py - 9, 38, 9, '#6d7782'); } // güneş enerjisi: panel ve su deposu
    else { rect(c, x + bw * 0.55, y + roof * 0.35, 36, 30, '#39424e'); disc(c, x + bw * 0.55 + 18, y + roof * 0.35 + 15, 10, '#1a1f27'); disc(c, x + 34, y + roof - 32, 13, '#4d5865'); disc(c, x + 37, y + roof - 35, 8, '#2a323c'); } // klima, çanak anten
    if (shed && v > 0.8) { disc(c, x + bw - 50, y + 46, 25, '#4a3a34'); disc(c, x + bw - 50, y + 46, 15, '#0c0a0a'); }
  }
  for (let i = 0, x = -rx + 120; x < rx; x += 236, i++) for (const y of [-1, 1]) if (pick(i, 30 + y) > 0.46) car(c, x + pick(i, 33) * 60, y * (y < 0 ? ry + 26 : ry + 26), 0, i * 2 + y + 6); // park etmiş araçlar
  for (let i = 0, y = -ry + 150; y < ry - 60; y += 230, i++) for (const x of [-1, 1]) if (pick(i, 40 + x) > 0.42 && !(x < 0 && abs(y) < 170)) car(c, x * (rx + 26), y, PI / 2, i * 3 + x + 6);
  minibus(c, -rx - 34, 0);
  for (let x = -fx + 60; x < fx; x += 420) for (const y of [-fy - 12, fy + 12]) { light(c, x, y, 250, lamp, 0.2); post(c, x, y, lamp); }
  for (let y = -ry + 40; y < ry; y += 400) for (const x of [-fx - 12, fx + 12]) { light(c, x, y, 250, lamp, 0.2); post(c, x, y, lamp); }
  const trip = [[-mx + 40, -my - 40, mx + 40, -my - 40], [mx + 40, -my - 40, mx + 40, my + 40], [mx + 40, my + 40, -mx - 40, my + 40], [-mx - 40, my + 40, -mx - 40, -my - 40]], round = (mx + my) * 4 + 320;
  const drive = (speed, off, i) => (ctx, t, near) => {
    let d = (t * speed + off) % (round * 1.35); // turun bir kısmında ortada araç yok
    for (const [x0, y0, x1, y1] of trip) {
      const len = abs(x1 - x0) + abs(y1 - y0);
      if (d > len) { d -= len; continue; }
      const k = d / len, x = x0 + (x1 - x0) * k, y = y0 + (y1 - y0) * k, a = Math.atan2(y1 - y0, x1 - x0);
      if (!near(x, y, 330)) return;
      car(ctx, x, y, a, i);
      ctx.globalCompositeOperation = 'lighter';
      for (const s of [-15, 15]) { glow(ctx, x + cos(a) * 130 - sin(a) * s * 2, y + sin(a) * 130 + cos(a) * s * 2, 105, '255,236,196', 0.2); glow(ctx, x + cos(a) * 50 - sin(a) * s, y + sin(a) * 50 + cos(a) * s, 18, '255,244,220', 0.9); glow(ctx, x - cos(a) * 48 - sin(a) * s, y - sin(a) * 48 + cos(a) * s, 24, '255,60,44', 0.6); }
      ctx.globalCompositeOperation = 'source-over';
      return;
    }
  };
  const live = [drive(270, 0, 3), drive(235, round * 0.6, 8)];
  if (map.id === 'adliye') { // kapıda bekleyen iki ekip arabası
    const spots = [[W * 0.52, -ry - 78, 0.09], [W * 0.52 + 130, -ry - 70, -0.05]];
    for (const [x, y, a] of spots) car(c, x, y, a, -1);
    live.push((ctx, t, near) => { ctx.globalCompositeOperation = 'lighter'; for (const [i, [x, y]] of spots.entries()) { if (!near(x, y, 320)) continue; const p = (t * 1.15 + i * 0.4) % 1, red = p < 0.5, q = max(0, sin((p % 0.5) * TAU * 2)); glow(ctx, x + (red ? -9 : 9), y, 26, red ? '255,60,50' : '80,130,255', q); glow(ctx, x + (red ? -40 : 40), y, 300, red ? '255,60,50' : '80,130,255', q * 0.2); } ctx.globalCompositeOperation = 'source-over'; });
  }
  return live;
}
function post(c, x, y, lamp) { disc(c, x, y, 9, '#05070a'); disc(c, x, y, 5, `rgb(${lamp})`); }

const PAINTS = ['#2b333d', '#3a2a2c', '#28343a', '#39352c', '#2a2f3a', '#404750'];
function car(c, x, y, a, i) {
  const cop = i === -1, body = cop ? '#cfd6dc' : PAINTS[((i % 6) + 6) % 6];
  c.save(); c.translate(x, y); c.rotate(a);
  c.fillStyle = 'rgba(3,5,8,.55)'; c.beginPath(); c.roundRect(-48, -20, 102, 50, 12); c.fill();
  c.fillStyle = body; c.beginPath(); c.roundRect(-50, -23, 100, 46, 13); c.fill();
  if (cop) rect(c, -50, -5, 100, 10, '#274a9a');
  c.fillStyle = '#0c1016'; c.beginPath(); c.roundRect(-30, -19, 56, 38, 8); c.fill();
  c.fillStyle = body; c.beginPath(); c.roundRect(-20, -17, 32, 34, 6); c.fill();
  if (cop) { rect(c, -7, -14, 8, 14, '#d23c36'); rect(c, -7, 0, 8, 14, '#2f62d8'); }
  rect(c, 45, -19, 5, 9, '#7f8791'); rect(c, 45, 10, 5, 9, '#7f8791'); rect(c, -50, -19, 4, 9, '#6b2320'); rect(c, -50, 10, 4, 9, '#6b2320');
  c.restore();
}
// Sizi getiren dolmuş, tepeden: bekliyor, içi ışıklı
function minibus(c, x, y) {
  light(c, x, y, 210, '255,206,120', 0.2);
  c.save(); c.translate(x, y); c.rotate(-PI / 2);
  c.fillStyle = 'rgba(3,5,8,.6)'; c.beginPath(); c.roundRect(-88, -32, 188, 78, 14); c.fill();
  c.fillStyle = '#b8ad92'; c.beginPath(); c.roundRect(-92, -36, 184, 72, 15); c.fill();
  c.strokeStyle = '#0a0d12'; c.lineWidth = 3; c.stroke();
  rect(c, -92, -8, 184, 16, '#5a4a9a'); rect(c, 62, -30, 16, 60, '#1a2028'); rect(c, -86, -26, 8, 52, '#1a2028');
  rect(c, -14, -22, 52, 44, '#14181c'); rect(c, -9, -17, 42, 34, '#c99a45');
  c.restore();
  light(c, x, y - 190, 150, '255,240,206', 0.26);
}

// --- arşiv: raflar karanlığa doğru sürer -------------------------------------------------------------

function shelves(c, map, W, H) {
  rect(c, -W - PX, -H - PY, (W + PX) * 2, (H + PY) * 2, '#17130f');
  c.fillStyle = '#110e0b'; for (let y = -H - PY; y < H + PY; y += 34) c.fillRect(-W - PX, y, (W + PX) * 2, 3);
  const unit = (x, y, w, i) => {
    rect(c, x + 8, y + 10, w, 92, 'rgba(3,3,4,.6)'); rect(c, x, y + 62, w, 26, '#0c0907'); rect(c, x, y, w, 66, '#33271d');
    for (let k = 0; k * 38 < w - 30; k++) { const v = pick(i * 17 + k, 3); if (v > 0.14) { rect(c, x + 6 + k * 38, y + 6, 32, 25, `rgb(${62 + v * 34 | 0},${48 + v * 26 | 0},${34 + v * 16 | 0})`); rect(c, x + 12 + k * 38, y + 12, 12, 7, 'rgba(214,196,150,.4)'); } if (v < 0.8) rect(c, x + 6 + k * 38, y + 35, 32, 25, `rgb(${54 + v * 40 | 0},${40 + v * 28 | 0},${30 + v * 14 | 0})`); }
    c.strokeStyle = '#5a4531'; c.lineWidth = 3; c.strokeRect(x + 1.5, y + 1.5, w - 3, 63);
  };
  let i = 0;
  for (let y = -H - PY + 30; y < H + PY - 60; y += 168) for (let x = -W - PX + 40 + (floor(y / 168) % 2) * 60; x < W + PX - 200; x += 470) { if (y > -H - 110 && y < H + 20 && x > -W - 430 && x < W + 20) continue; unit(x, y, 410, i++); }
  const bulbs = [[-W - 190, -H * 0.4], [W + 210, H * 0.35], [-W * 0.35, -H - 180], [W * 0.5, H + 190]];
  for (const [x, y] of bulbs) light(c, x, y, 300, LOOKS.arsiv.lamp, 0.2);
  return bulbs.map(([x, y], k) => (ctx, t, near) => { if (!near(x, y, 120)) return; const s = sin(t * 0.9 + k * 2) * 9; ctx.globalCompositeOperation = 'lighter'; glow(ctx, x + s, y, 78, LOOKS.arsiv.lamp, 0.42); ctx.globalCompositeOperation = 'source-over'; disc(ctx, x + s, y, 5, '#ffe2a8'); });
}

// --- metro: hattın devamı ve yan tüneller ------------------------------------------------------------

function tunnels(c, map, W, H) {
  rect(c, -W - PX, -H - PY, (W + PX) * 2, (H + PY) * 2, '#14181b');
  for (let i = 0; i < 420; i++) { const x = (pick(i, 1) - 0.5) * (W + PX) * 2, y = (pick(i, 2) - 0.5) * (H + PY) * 2, r = 12 + pick(i, 3) * 34; c.fillStyle = i % 2 ? 'rgba(6,8,10,.4)' : 'rgba(46,54,58,.24)'; c.beginPath(); c.ellipse(x, y, r, r * 0.6, i, 0, TAU); c.fill(); }
  const track = (y, x0, x1) => {
    rect(c, x0, y - 92, x1 - x0, 184, '#23292d'); rect(c, x0, y - 74, x1 - x0, 148, '#0b0e10');
    c.fillStyle = '#1f1b17'; for (let x = x0 + 6; x < x1; x += 26) c.fillRect(x, y - 34, 11, 68);
    rect(c, x0, y - 24, x1 - x0, 5, '#59646a'); rect(c, x0, y + 19, x1 - x0, 5, '#59646a');
    c.fillStyle = '#39454b'; for (let x = x0 + 30; x < x1; x += 190) { c.fillRect(x, y - 92, 16, 18); c.fillRect(x, y + 74, 16, 18); }
  };
  track(0, -W - PX, -W); track(0, W, W + PX);
  const lines = [-H - 230, H + 230];
  for (const y of lines) track(y, -W - PX, W + PX);
  for (const [x, y] of [[-W * 0.7, -H - 430], [W * 0.2, -H - 440], [W * 0.75, H + 420], [-W * 0.3, H + 430]]) { rect(c, x, y - 60, 300, 120, '#2a3136'); rect(c, x + 12, y - 48, 276, 96, '#39434a'); rect(c, x + 30, y - 30, 80, 44, '#141a1d'); rect(c, x + 130, y - 30, 120, 60, '#20282c'); light(c, x + 210, y, 170, '205,240,228', 0.24); }
  c.strokeStyle = '#3b4449'; c.lineWidth = 9; for (const s of [-1, 1]) for (const k of [0, 20, 40]) { c.beginPath(); c.moveTo(-W - PX, s * (H + 46 + k)); c.lineTo(W + PX, s * (H + 46 + k)); c.stroke(); }
  const signals = [[-W - 130, -100, 0], [W + 130, -100, 1], [-W * 0.5, -H - 340, 2], [W * 0.5, H + 340, 3]];
  const train = (y, dir, off) => (ctx, t, near) => { // yan hattan geçen tren
    const d = ((t + off) % 19) * 980 - 1700;
    if (d > (W + PX) * 2 + 1900) return;
    for (let k = 0; k < 5; k++) {
      const x = dir * (d - W - PX - k * 336);
      if (!near(x, y, 260)) continue;
      rect(ctx, x - 160, y - 38, 320, 76, '#59656b'); rect(ctx, x - 160, y - 30, 320, 6, '#8a7434'); rect(ctx, x - 160, y + 24, 320, 6, '#8a7434');
      ctx.fillStyle = 'rgba(214,240,232,.72)'; for (let j = 0; j < 6; j++) ctx.fillRect(x - 142 + j * 50, y - 15, 32, 30);
      ctx.globalCompositeOperation = 'lighter'; glow(ctx, x, y, 240, '205,240,228', 0.2); if (!k) glow(ctx, x + dir * 260, y, 170, '255,246,220', 0.45); ctx.globalCompositeOperation = 'source-over';
    }
  };
  return [train(lines[0], 1, 4), train(lines[1], -1, 12.5), (ctx, t, near) => { for (const [x, y, k] of signals) { if (!near(x, y, 60)) continue; const red = floor(t / 7 + k) % 2 === 0; ctx.globalCompositeOperation = 'lighter'; glow(ctx, x, y, 44, red ? '255,60,46' : '70,230,140', 0.75); ctx.globalCompositeOperation = 'source-over'; } }];
}

// --- liman: açıkta gemi, şamandıra, fener --------------------------------------------------------------

function sea(c, map, W, H) {
  rect(c, -W - PX, -H - PY, (W + PX) * 2, (H + PY) * 2, '#123643'); // haritanın kenarındaki denizle aynı renk
  c.lineWidth = 3;
  for (let i = 0; i < 900; i++) { const x = (pick(i, 1) - 0.5) * (W + PX) * 2, y = (pick(i, 2) - 0.5) * (H + PY) * 2; c.strokeStyle = `rgba(150,205,215,${0.07 + pick(i, 3) * 0.13})`; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + 9, y - 8, x + 18, y); c.quadraticCurveTo(x + 27, y + 8, x + 36, y); c.stroke(); }
  // Demirli yük gemisi
  const sx = -W * 0.62, sy = -H - 300, L = 1480, B = 220;
  c.fillStyle = 'rgba(4,12,16,.5)'; c.beginPath(); c.roundRect(sx + 14, sy - B / 2 + 24, L, B, 60); c.fill();
  c.fillStyle = '#4a2622'; c.beginPath(); c.moveTo(sx, sy - B * 0.4); c.lineTo(sx + L * 0.86, sy - B / 2); c.quadraticCurveTo(sx + L * 0.98, sy - B * 0.4, sx + L, sy); c.quadraticCurveTo(sx + L * 0.98, sy + B * 0.4, sx + L * 0.86, sy + B / 2); c.lineTo(sx, sy + B * 0.4); c.fill();
  c.fillStyle = '#333c42'; c.beginPath(); c.moveTo(sx + 14, sy - B * 0.34); c.lineTo(sx + L * 0.85, sy - B * 0.43); c.quadraticCurveTo(sx + L * 0.95, sy - B * 0.34, sx + L * 0.965, sy); c.quadraticCurveTo(sx + L * 0.95, sy + B * 0.34, sx + L * 0.85, sy + B * 0.43); c.lineTo(sx + 14, sy + B * 0.34); c.fill();
  const box = ['#5a4230', '#2f4f54', '#5a5432', '#434d56', '#394f3b', '#5a3230'];
  for (let i = 0; i < 9; i++) for (let k = 0; k < 4; k++) if (pick(i * 5 + k, 9) > 0.12) { rect(c, sx + 300 + i * 104, sy - 76 + k * 39, 96, 35, box[floor(pick(i * 7 + k, 4) * 6)]); c.fillStyle = 'rgba(5,9,12,.26)'; for (let j = 8; j < 90; j += 13) c.fillRect(sx + 300 + i * 104 + j, sy - 73 + k * 39, 5, 29); }
  rect(c, sx + 90, sy - 80, 150, 160, '#77828a'); rect(c, sx + 104, sy - 66, 122, 132, '#8e99a0'); rect(c, sx + 218, sy - 58, 14, 116, '#ffd48a'); disc(c, sx + 136, sy, 24, '#4b2622'); disc(c, sx + 136, sy, 14, '#0b0c0d');
  light(c, sx + 250, sy, 260, '255,206,130', 0.22);
  // Dalgakıran ve deniz feneri
  for (let i = 0; i < 130; i++) { const t = i / 130, x = -W - 150 - t * 760, y = H + 210 + sin(t * 3) * 120 + (pick(i, 6) - 0.5) * 90, r = 16 + pick(i, 7) * 22; c.fillStyle = ['#2b3338', '#353f45', '#22292e'][i % 3]; c.beginPath(); c.ellipse(x, y, r, r * 0.8, i, 0, TAU); c.fill(); }
  const [fx, fy] = [-W - 180, H + 210];
  disc(c, fx, fy, 52, '#3b454b'); disc(c, fx, fy, 38, '#9aa4a8'); disc(c, fx, fy, 38, 'rgba(160,40,36,.55)'); disc(c, fx, fy, 24, '#c7ced0'); disc(c, fx, fy, 13, '#fff0c0');
  const boats = [[W + 260, -H * 0.35, 0.3, '#5b4634'], [W + 420, H * 0.3, -0.5, '#3f4a40'], [W * 0.35, H + 270, 0.1, '#4c3a44']];
  const buoys = [[-W - 330, -H * 0.3], [W + 210, H + 160], [W * 0.9, -H - 190], [-W * 0.2, H + 330]];
  return [
    (ctx, t, near) => { // huzmenin haritanın üstüne düşmemesi için yalnızca açığa döner
      if (!near(fx, fy, 900)) return;
      const a = PI * 0.86 + sin(t * 0.42) * 0.62;
      ctx.save(); ctx.beginPath(); ctx.rect(-W - PX, -H - PY, PX, (H + PY) * 2); ctx.rect(-W - PX, H, (W + PX) * 2, PY); ctx.clip();
      ctx.globalCompositeOperation = 'lighter';
      const g = ctx.createRadialGradient(fx, fy, 20, fx, fy, 880); g.addColorStop(0, 'rgba(255,240,196,.4)'); g.addColorStop(1, 'rgba(255,240,196,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(fx, fy); ctx.arc(fx, fy, 880, a - 0.09, a + 0.09); ctx.fill();
      glow(ctx, fx, fy, 90, '255,240,196', 0.7);
      ctx.restore();
    },
    (ctx, t, near) => { for (const [i, [x, y, a, color]] of boats.entries()) { if (!near(x, y, 90)) continue; ctx.save(); ctx.translate(x, y + sin(t * 1.1 + i) * 5); ctx.rotate(a + sin(t * 0.8 + i * 2) * 0.05); ctx.fillStyle = 'rgba(4,12,16,.4)'; ctx.beginPath(); ctx.ellipse(6, 9, 74, 27, 0, 0, TAU); ctx.fill(); ctx.fillStyle = color; ctx.beginPath(); ctx.ellipse(0, 0, 72, 26, 0, 0, TAU); ctx.fill(); ctx.fillStyle = '#1c2226'; ctx.beginPath(); ctx.ellipse(0, 0, 60, 18, 0, 0, TAU); ctx.fill(); rect(ctx, -30, -13, 34, 26, '#737d80'); rect(ctx, -1, -9, 4, 18, '#ffd48a'); ctx.restore(); } },
    (ctx, t, near) => { for (const [i, [x, y]] of buoys.entries()) { if (!near(x, y, 60)) continue; const b = y + sin(t * 1.4 + i * 1.8) * 5; disc(ctx, x + 3, b + 5, 15, 'rgba(4,12,16,.45)'); disc(ctx, x, b, 14, '#8a2f28'); disc(ctx, x, b, 6, '#c7ced0'); if ((t + i * 0.7) % 2.6 < 0.4) { ctx.globalCompositeOperation = 'lighter'; glow(ctx, x, b, 90, '255,70,50', 0.7); ctx.globalCompositeOperation = 'source-over'; } } },
  ];
}
