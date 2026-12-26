// Derbiye giriş: iki takım hakemin arkasında, yan yana stadın tünelinden yürür. Gözler öne, arada yandaki rakibe bakar.
// Tünelin ağzından ışık ve tribün taşar, koşarak sahaya çıkılır. Beş saniyeden kısa sürer, tıklayınca geçilir.
import { journey } from '../journey.js';
import { COLORS } from '../shared.js';
import { play } from '../sound.js';
import { FONT, INK, football, freshBall, glow, player, referee, turnBall } from './art.js';
import { TEAMS } from './rules.js';
import './noise.js'; // sesleri

const TAU = Math.PI * 2, { sin, min, max, floor, PI } = Math, RUN = 2.7, MOUTH = 2.5, CUT = 4.6, FLOOR = 68; // koşunun başlaması, ağzın görünmesi, varış (sn); duvarın dibi
const ease = (v) => { const k = max(0, min(1, v)); return k * k * (3 - 2 * k); };
const walked = (t) => 24 * t + (t > RUN ? 60 * (t - RUN) ** 2 : 0), pace = (t) => (t > RUN ? 1 + (t - RUN) * 0.8 : 1); // kamera onlarla gider

// Kendi takımım önde yürür. x: ekranın ortasından uzaklık, sıradaki yere göre
export function lineup(crew, me) {
  const mine = crew.filter((p) => p.team === me.team).sort((a, b) => (b.id === me.id) - (a.id === me.id)), other = crew.filter((p) => p.team !== me.team);
  return [...other.map((p, i) => ({ ...p, back: true, i })), ...mine.map((p, i) => ({ ...p, back: false, i, own: p.id === me.id }))];
}
export function ride({ crew, me, place, note }, apply) {
  const line = lineup(crew, me); let on = false, steps = 0;
  return journey({
    until: CUT, end: null,
    tick(t) {
      if (!on) { on = true; play('dbTunel'); }
      const n = floor(t * 3.4 + max(0, t - RUN) ** 2 * 2.4); if (n > steps) { steps = n; if (t < 4.1) play('dbKram', 0.55 + (n % 2) * 0.25); }
    },
    paint: (ctx, w, h, t) => paint(ctx, w, h, t, { line, place, note }),
  }, apply);
}

let dots = null;
export function paint(ctx, w, h, t, { line, place, note }) {
  const u = h / 100, W = w / u, cx = W / 2, cam = walked(t), gate = W + walked(MOUTH) - cam, light = ease((t - 1.6) / 2.4);
  ctx.save(); ctx.scale(u, u); ctx.lineCap = ctx.lineJoin = 'round';
  if (gate > -2) tunnel();
  if (gate < W) outside();

  // --- takımlar ---
  const gap = min(21, W / 8.4), rate = 8.6 * t + max(0, t - RUN) ** 2 * 7, speed = 200 * pace(t);
  const walker = (x, y, s, draw, i) => { ctx.save(); ctx.translate(x, y); ctx.scale(s, s); ctx.fillStyle = 'rgba(6,10,20,.4)'; ctx.beginPath(); ctx.ellipse(-4, 24, 30, 9, 0, 0, TAU); ctx.fill(); draw({ x: 0, y: 0, r: 25, dir: 0, speed, step: rate + i * 1.7, t, down: 0, fx: {}, bare: true }); ctx.restore(); };
  const glance = (p) => { const k = sin(t * 1.5 + p.i * 1.3 + (p.back ? 2 : 0)); return t < RUN && k > 0.35 ? (p.back ? 1.15 : -1.15) : 0; }; // yandaki rakibe bakış
  const lead = cx + 2.5 * gap;
  for (const p of line) if (p.back) walker(lead - gap * (p.i + 1.45), 73, 0.27, (q) => player(ctx, { ...q, a: glance(p), side: p.team, hex: COLORS[p.color].hex, id: p.id, bot: p.bot }), p.i);
  walker(lead + gap * 0.15, 80, 0.31, (q) => { referee(ctx, { ...q, a: 0 }); dots = turnBall(dots ?? freshBall(), 1.6, 0); ctx.save(); ctx.translate(26, 8); ctx.scale(1.1, 1.1); football(ctx, 0, 0, 0, dots); ctx.restore(); }, 9);
  for (const p of line) if (!p.back) walker(lead - gap * (p.i + 1), 87, 0.36, (q) => player(ctx, { ...q, a: glance(p), side: p.team, hex: COLORS[p.color].hex, id: p.id, bot: p.bot }), p.i + 4);

  // --- ışık ---
  if (gate > -30) { // tünelin karanlığı, kapıdan içeri vuran beyazlık
    const g = ctx.createLinearGradient(gate - 150, 0, gate, 0), dark = 0.62 * (1 - light * 0.5); g.addColorStop(0, `rgba(6,9,20,${dark})`); g.addColorStop(1, `rgba(6,9,20,${dark * 0.12})`); ctx.fillStyle = g; ctx.fillRect(0, 0, max(0, gate), 100);
    ctx.globalCompositeOperation = 'lighter';
    for (let i = floor((cam - 30) / 46); i * 46 - cam < W + 30; i++) { const x = i * 46 - cam + 20; if (x > gate - 8) break; const on = i % 5 === 3 ? (floor(t * 17) * 7) % 5 > 1 : 1; if (on) { const l = ctx.createLinearGradient(0, 8, 0, 96); l.addColorStop(0, 'rgba(190,214,255,.30)'); l.addColorStop(1, 'rgba(190,214,255,.03)'); ctx.fillStyle = l; ctx.beginPath(); ctx.moveTo(x - 7, 8); ctx.lineTo(x + 7, 8); ctx.lineTo(x + 25, 96); ctx.lineTo(x - 25, 96); ctx.fill(); } }
    if (light > 0) { const l = ctx.createLinearGradient(gate - 90 * light - 10, 0, gate, 0); l.addColorStop(0, 'rgba(230,240,255,0)'); l.addColorStop(1, `rgba(236,244,255,${0.62 * light})`); ctx.fillStyle = l; ctx.beginPath(); ctx.moveTo(gate, 12); ctx.lineTo(gate - 110 * light, 60); ctx.lineTo(gate - 130 * light, 100); ctx.lineTo(gate, 100); ctx.fill(); }
    ctx.globalCompositeOperation = 'source-over';
  }
  for (const p of line) { // adlar: arkadakinin tepesinde, öndekinin ayağında
    const x = p.back ? lead - gap * (p.i + 1.45) : lead - gap * (p.i + 1), k = ease((t - 0.35 - p.i * 0.12) / 0.3) * (1 - ease((t - 3.9) / 0.4)); if (k <= 0) continue;
    ctx.globalAlpha = k; write(p.name, x, p.back ? 61 : 98.2 - 1.4, p.own ? 4.6 : 3.7, p.own ? '#ffffff' : TEAMS[p.team].pale, gap * 0.98, true); ctx.globalAlpha = 1;
  }
  const flash = ease((t - 3.55) / 0.35) * (1 - ease((t - 3.95) / 0.5)); if (flash > 0) { ctx.fillStyle = `rgba(240,246,255,${flash * 0.55})`; ctx.fillRect(0, 0, W, 100); } // göz kamaşır
  ctx.restore();

  function write(text, x, y, size, color, wide, line = false) {
    ctx.font = `800 ${size}px ${FONT}`; const long = ctx.measureText(text).width; if (long > wide) ctx.font = `800 ${(size * wide) / long}px ${FONT}`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; if (line) { ctx.lineWidth = size * 0.26; ctx.strokeStyle = INK; ctx.strokeText(text, x, y); } ctx.fillStyle = color; ctx.fillText(text, x, y);
  }

  function tunnel() {
    ctx.save(); ctx.beginPath(); ctx.rect(0, 0, max(0, gate), 100); ctx.clip();
    ctx.fillStyle = '#59627a'; ctx.fillRect(0, 0, W, FLOOR); ctx.fillStyle = '#3c465f'; ctx.fillRect(0, 0, W, 10);
    ctx.strokeStyle = '#4c556c'; ctx.lineWidth = 0.4; ctx.beginPath(); for (let i = floor(cam / 14); i * 14 - cam < W; i++) { const x = i * 14 - cam; ctx.moveTo(x, 10); ctx.lineTo(x, FLOOR); } for (const y of [24, 38]) { ctx.moveTo(0, y); ctx.lineTo(W, y); } ctx.stroke(); // beton blokların arası
    ctx.fillStyle = '#28314a'; ctx.fillRect(0, 50, W, FLOOR - 50); for (const [y, T] of [[47.2, TEAMS[0]], [49, TEAMS[1]]]) { ctx.fillStyle = T.color; ctx.fillRect(0, y, W, 1.6); }
    for (const [y, c, s] of [[4.6, '#a4502f', 2.2], [7.6, '#77839c', 1.5]]) { ctx.fillStyle = INK; ctx.fillRect(0, y - s / 2 - 0.4, W, s + 0.8); ctx.fillStyle = c; ctx.fillRect(0, y - s / 2, W, s); }
    // Duvara boyanmış yazı ve kapılar
    const mid = cx + walked(1.25), at = (x) => x - cam; write(place.toLocaleUpperCase('tr'), at(mid), 26.5, 17, '#f3f0e2', min(84, W * 0.8)); write(note, at(mid), 40.6, 6, '#ffcf3f', min(84, W * 0.8));
    door(at(mid - 66), 'SOYUNMA ODASI', '#8b5a33'); door(at(mid + 66), 'VAR ODASI', '#2b6fae', true);
    const ground = ctx.createLinearGradient(0, FLOOR, 0, 100); ground.addColorStop(0, '#2f3750'); ground.addColorStop(1, '#4b5570'); ctx.fillStyle = ground; ctx.fillRect(0, FLOOR, W, 34); ctx.fillStyle = INK; ctx.fillRect(0, FLOOR - 0.5, W, 1);
    ctx.fillStyle = '#2f8f50'; ctx.fillRect(0, FLOOR + 5, W, 26); ctx.fillStyle = 'rgba(12,40,24,.22)'; for (let i = floor(cam / 30); i * 30 - cam < W; i += 1) if (i % 2) { const x = i * 30 - cam; ctx.beginPath(); ctx.moveTo(x, FLOOR + 5); ctx.lineTo(x + 30, FLOOR + 5); ctx.lineTo(x + 22, FLOOR + 31); ctx.lineTo(x - 8, FLOOR + 31); ctx.fill(); } // yere serili çim halı
    for (let i = floor((cam - 20) / 46); i * 46 - cam < W + 20; i++) { const x = i * 46 - cam + 20; ctx.fillStyle = INK; ctx.fillRect(x - 8, 9.6, 16, 3.4); ctx.fillStyle = '#eef5ff'; ctx.fillRect(x - 7.2, 10.6, 14.4, 1.8); }
    ctx.restore();
    if (gate < W + 8) { ctx.fillStyle = INK; ctx.fillRect(gate - 5, 0, 7, FLOOR + 5); ctx.fillStyle = '#ffcf3f'; for (let y = 0; y < FLOOR + 5; y += 8) ctx.fillRect(gate - 4.2, y, 5.4, 4); } // ağzın kenarı
  }
  function door(x, sign, color, lit) {
    if (x < -30 || x > W + 30) return; ctx.fillStyle = INK; ctx.fillRect(x - 11, 22, 22, FLOOR - 22); ctx.fillStyle = color; ctx.fillRect(x - 9.8, 23.2, 19.6, FLOOR - 23.2); ctx.fillStyle = 'rgba(0,0,0,.18)'; ctx.fillRect(x - 7.4, 44, 14.8, 19); ctx.fillStyle = INK; ctx.fillRect(x - 6.6, 27.4, 13.2, 11.4);
    ctx.fillStyle = lit ? (floor(t * 9) % 4 ? '#7fd4ff' : '#c9efff') : '#d9b45a'; ctx.fillRect(x - 5.8, 28.2, 11.6, 9.8); if (lit) { ctx.fillStyle = INK; for (const q of [-2.6, 2.6]) { ctx.beginPath(); ctx.arc(x + q, 36.8, 2.1, PI, TAU); ctx.fill(); ctx.fillRect(x + q - 2.6, 36.8, 5.2, 1.3); } } // ekran başında iki kafa
    ctx.fillStyle = '#e8edf0'; ctx.beginPath(); ctx.arc(x + 7.4, 46, 0.9, 0, TAU); ctx.fill(); ctx.fillStyle = '#f3f0e2'; ctx.fillRect(x - 11.5, 15.4, 23, 5); write(sign, x, 18.1, 3.7, INK, 21.5);
  }
  // Tünelin ağzından görünen gece: projektörler, iki tribün ve çim
  function outside() {
    ctx.save(); ctx.beginPath(); ctx.rect(max(0, gate + 2), 0, W, 100); ctx.clip(); const px = gate * 0.55 - 20;
    ctx.fillStyle = '#0d1424'; ctx.fillRect(0, 0, W, 60);
    for (let r = 0; r < 7; r++) { const y = 21 + r * 5.2; ctx.fillStyle = r % 2 ? '#16203a' : '#131b32'; ctx.fillRect(0, y - 2.8, W, 5.4); }
    for (const [n, T] of [[0, TEAMS[0]], [1, TEAMS[1]]]) for (const shade of [T.color, T.pale, T.deep]) { ctx.fillStyle = shade; ctx.beginPath(); for (let r = 0; r < 7; r++) for (let i = 0; i < 26; i++) { const k = (i * 7 + r * 5) % 9; if ((k < 5 ? T.color : k < 7 ? T.pale : T.deep) !== shade) continue; const x = px + n * 122 + i * 4.6 + (r % 2) * 2.3, y = 21 + r * 5.2 - max(0, sin(t * 9 + i * 0.5 + n * 2)) * 1.6; if (x < gate - 4 || x > W + 4) continue; ctx.moveTo(x + 1.9, y); ctx.arc(x, y, 1.9, 0, TAU); } ctx.fill(); }
    for (const [x, T] of [[px + 40, TEAMS[0]], [px + 184, TEAMS[1]]]) { ctx.fillStyle = T.deep; ctx.fillRect(x - 27, 40, 54, 9); write(T.name.toLocaleUpperCase('tr'), x, 44.8, 7, T.pale, 50); } // pankartlar
    ctx.fillStyle = '#0a101e'; ctx.fillRect(0, 56, W, 6); ctx.fillStyle = '#ffcf3f'; for (let i = 0; i < 40; i++) if ((i + floor(t * 6)) % 4) ctx.fillRect(px + i * 7, 58, 4.4, 1.7);
    ctx.fillStyle = '#eef6ea'; ctx.fillRect(0, 62, W, 1.2); ctx.fillStyle = '#2f8f50'; ctx.fillRect(0, 63.2, W, 40); ctx.fillStyle = '#2a8449'; for (let i = 0; i < 9; i += 2) { const x = gate + i * 34; ctx.beginPath(); ctx.moveTo(x, 63.2); ctx.lineTo(x + 34, 63.2); ctx.lineTo(x + 20, 101); ctx.lineTo(x - 22, 101); ctx.fill(); }
    ctx.globalCompositeOperation = 'lighter'; for (const x of [px + 74, px + 150]) { ctx.drawImage(glow('#dfeaff'), x - 34, 8 - 34, 68, 68); for (const q of [-6, -2, 2, 6]) { ctx.fillStyle = '#fffbe6'; ctx.beginPath(); ctx.arc(x + q, 8, 1.5, 0, TAU); ctx.fill(); } } for (const [x, c] of [[px + 18, '#ff5a2a'], [px + 226, '#ff5a2a']]) { const s = 26 + sin(t * 31 + x) * 3; ctx.drawImage(glow(c), x - s / 2, 34 - s / 2, s, s); } ctx.globalCompositeOperation = 'source-over';
    ctx.restore();
  }
}
