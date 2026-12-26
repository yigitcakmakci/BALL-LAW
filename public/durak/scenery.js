// Duran her şeyin köşe listeleri: yol, deniz, binalar, tabelalar, lambalar, köprü, dönme dolap. Bir kez kurulur, ekran kartında kalır.
import { LANE, WALK, dice } from './road.js';
import { JUNCTION, GATE } from './race.js';
import { TONE } from './city.js';
import { C, cell } from './atlas.js';
import { hexed } from './models.js';
const { sin, cos, min, max, abs, floor, hypot, PI, atan2, round } = Math, TAU = PI * 2;
export const GROUND_AT = [2, 4, 3, 3, 4], CITY_AT = [3, 3, 2, 3, 4, 3], SPRITE_AT = [3, 2, 2, 4, 2], SIGN_AT = [3, 2, 4], MODEL_AT = [3, 3, 4, 2];
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t), scale = (a, k) => a.map((v) => v * k), NONE = [0, 0, 0];
export const RAINBOW = ['#ff3d9a', '#ffd23c', '#2de2e6', '#7be36b', '#b06bff', '#ff6a3d'].map(hexed);

// Göze dönük ya da yere yatık resim. o: { w, h (yarı boylar), up (yukarı kayma), mode, turn }
export function sprite(d, x, y, z, uv, color, w, h = w, mode = 0, turn = 0, up = 0) {
  const [u0, v0, u1, v1] = uv, [r, g, b, a = 1] = color;
  d.push(x, y, z, -w, h + up, u0, v0, r, g, b, a, mode, turn, x, y, z, w, h + up, u1, v0, r, g, b, a, mode, turn, x, y, z, w, up - h, u1, v1, r, g, b, a, mode, turn, x, y, z, -w, up - h, u0, v1, r, g, b, a, mode, turn);
}

function triangulate(poly) { // kulak kesme
  const area = poly.reduce((a, p, i) => { const q = poly[(i + 1) % poly.length]; return a + p[0] * q[1] - q[0] * p[1]; }, 0), idx = poly.map((_, i) => i), out = []; if (area < 0) idx.reverse();
  const cross = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  for (let guard = 0; idx.length > 3 && guard < 9000; guard++) {
    let cut = false;
    for (let i = 0; i < idx.length; i++) { const [a, b, c] = [idx[(i + idx.length - 1) % idx.length], idx[i], idx[(i + 1) % idx.length]].map((k) => poly[k]); if (cross(a, b, c) <= 0) continue; if (idx.some((k) => { const p = poly[k]; return p !== a && p !== b && p !== c && cross(a, b, p) >= 0 && cross(b, c, p) >= 0 && cross(c, a, p) >= 0; })) continue; out.push(a, b, c); idx.splice(i, 1); cut = true; break; }
    if (!cut) idx.splice(0, 1);
  }
  if (idx.length === 3) out.push(...idx.map((k) => poly[k])); return out;
}

export function scenery(road, city, text, rail) {
  const ground = [], solid = [], signs = [], glows = [], pools = [], cut = [], rng = dice(99), L = road.length, cuts = road.strips.slice(1);
  const tone = (z) => ({ road: hexed(TONE[z].road), walk: hexed(TONE[z].walk), land: hexed(TONE[z].land), lamp: hexed(TONE[z].lamp) }), TONES = Object.fromEntries(Object.keys(TONE).map((z) => [z, tone(z)]));
  const blend = (s, k) => { let c = NONE; for (const d of [-150, -50, 50, 150]) c = c.map((v, i) => v + TONES[road.at(max(0, min(L, s + d))).zone][k][i] / 4); return c; };

  // --- zemin ---
  const gv = (x, y, s, off, half, dcut, r, w, info) => ground.push(x, y, s, off, half, dcut, ...r, ...w, ...info);
  const X0 = -3200, X1 = 25500, Y0 = -9200, Y1 = 7000, G = 700, spots = Array.from({ length: 140 }, (_, i) => road.at((i / 139) * L));
  for (let x = X0; x < X1; x += G) for (let y = Y0; y < Y1; y += G) { const c = (px, py) => { let best = 1e9, z = 'sanayi'; for (const p of spots) { const d = hypot(p.x - px, p.y - py); if (d < best) { best = d; z = p.zone; } } return TONES[z === 'kopru' ? 'istasyon' : z].land; }, q = [[x, y], [x + G, y], [x + G, y + G], [x, y + G]].map((p) => [...p, c(...p)]); for (const k of [0, 1, 2, 0, 2, 3]) gv(q[k][0], q[k][1], 0, 0, 1, 1e3, q[k][2], NONE, [2, 0, 0, 0]); }
  for (const poly of city.sea) for (const p of triangulate(poly)) gv(p[0], p[1], 0, 0, 1, 1e3, NONE, NONE, [3, 0, 0, 0]);
  const strip = (rows, info) => { for (let i = 0; i < rows.length - 1; i++) { const a = rows[i], b = rows[i + 1], it = info(a, b); for (let k = 0; k < a.pts.length - 1; k++) for (const [r, j] of [[a, k], [b, k], [b, k + 1], [a, k], [b, k + 1], [a, k + 1]]) { const p = r.pts[j]; gv(p[0], p[1], r.s, p[2], r.half, p[3], r.road, r.walk, it); } } };
  const row = (p, s, half, walk, r, w, d = () => 1e3) => ({ s, half, road: r, walk: w, pts: [-half - walk, -half, 0, half, half + walk].map((o) => { const x = p.x - sin(p.a) * o, y = p.y + cos(p.a) * o; return [x, y, o, d(x, y)]; }) });
  const side = (j, a, half, walk, z, mat) => strip([-1700, 1700].map((u) => row({ x: j.x - sin(j.a) * u, y: j.y + cos(j.a) * u, a: j.a + PI / 2 }, u, half, walk, TONES[z].road, TONES[z].walk)), () => [mat, 1, 0, walk]);
  for (const j of road.lights) side(j, 0, 84, 30, j.zone, 0); side(road.rail, 0, 74, 0, 'istasyon', 2);
  cuts.forEach((st, k) => strip(st.pts.map((p) => row(p, p.s, p.half, k ? 0 : st.walk, k ? hexed('#4a3a3c') : TONES.ara.road, TONES.ara.walk)), () => [k ? 1 : 0, 0, 0, k ? 0 : st.walk]));
  const gap = (x, y) => { let d = 1e3; for (const st of cuts) for (let i = 0; i < st.pts.length; i += 2) { const p = st.pts[i], ex = cos(p.a), ey = sin(p.a), t = max(-50, min(50, (x - p.x) * ex + (y - p.y) * ey)); d = min(d, hypot(x - p.x - ex * t, y - p.y - ey * t) - p.half); } return d; };
  const at = [0]; for (let s = 20; s < L; s += 20) at.push(s); at.push(L); const edges = [...road.lights.map((j) => [j.s, 84]), [road.rail.s, 74]]; for (const [s, w] of edges) at.push(s - w, s + w); at.sort((a, b) => a - b);
  strip(at.map((s) => { const p = road.at(s); return row(p, s, p.half, WALK, blend(s, 'road'), blend(s, 'walk'), gap); }), (a, b) => { const m = (a.s + b.s) / 2, open = edges.some(([s, w]) => abs(m - s) < w); return [0, road.at(m).lanes, open || edges.some(([s]) => abs(m - s) < 120) ? (open ? 1 : 0) : 0, WALK]; });

  // --- kutular ---
  const push = (p, n, uv, c, info, g = NONE) => solid.push(...p, ...n, ...uv, ...c, ...info, ...g);
  const quad = (a, b, c, d, n, col, info = [0, 0, 0, 0], uv = [[0, 0], [0, 0], [0, 0], [0, 0]], g = NONE) => { const p = [a, b, c, d]; for (const k of [0, 1, 2, 0, 2, 3]) push(p[k], n, uv[k], col, info, g); };
  // Yönlü kutu: o merkezli, a yönünde; yerel sınırlar x0..x1, y0..y1
  const box = (o, a, x0, x1, y0, y1, z0, z1, color, kind = 0, g = NONE) => {
    const c = cos(a), s = sin(a), q = (x, y, z) => [o.x + x * c - y * s, o.y + x * s + y * c, z], col = typeof color === 'string' ? hexed(color) : color, f = [[x0, y0], [x1, y0], [x1, y1], [x0, y1]], nn = [[s, -c, 0], [c, s, 0], [-s, c, 0], [-c, -s, 0]];
    for (let i = 0; i < 4; i++) { const [p, r] = [f[i], f[(i + 1) % 4]]; quad(q(...p, z0), q(...r, z0), q(...r, z1), q(...p, z1), nn[i], col, [kind, 0, 0, 0], undefined, g); }
    quad(...f.map((p) => q(...p, z1)), [0, 0, 1], col, [kind, 0, 0, 0], undefined, g);
  };
  // İki nokta arasında ince çubuk
  const rod = (a, b, w, color, kind = 0) => { const dx = b[0] - a[0], dy = b[1] - a[1], l = hypot(dx, dy) || 1, nx = (-dy / l) * w, ny = (dx / l) * w, col = typeof color === 'string' ? hexed(color) : color, v = l < 2; quad([a[0] - (v ? w : nx), a[1] - ny, a[2]], [b[0] - (v ? w : nx), b[1] - ny, b[2]], [b[0] + (v ? w : nx), b[1] + ny, b[2]], [a[0] + (v ? w : nx), a[1] + ny, a[2]], [0, 0, 1], col, [kind, 0, 0, 0]); quad([a[0], a[1] - (v ? w : 0), a[2] - (v ? 0 : w)], [b[0], b[1] - (v ? w : 0), b[2] - (v ? 0 : w)], [b[0], b[1] + (v ? w : 0), b[2] + (v ? 0 : w)], [a[0], a[1] + (v ? w : 0), a[2] + (v ? 0 : w)], [0, 0, 1], col, [kind, 0, 0, 0]); };
  const local = (s, off) => { const p = road.at(s, off); return { x: p.x, y: p.y, a: p.a, half: p.half, zone: p.zone }; };
  const flat = (o, a, x0, x1, y0, y1, color, z = 0.4) => { const c = cos(a), s = sin(a), q = (x, y) => [o.x + x * c - y * s, o.y + x * s + y * c, z]; quad(q(x0, y0), q(x1, y0), q(x1, y1), q(x0, y1), [0, 0, 1], typeof color === 'string' ? hexed(color) : color); };
  // Yazı: o noktasından r yönünde uzanır; h yükseklik, tall: dikey yazılır
  const write = (word, x, y, z, rx, ry, h, color, { tall = false, blink = false, ground = null } = {}) => {
    const t = text.get(word); if (!t) return; const w = (h * t.ratio) / 2, col = [...(typeof color === 'string' ? hexed(color) : color), blink ? 1 : 0.5], put = (p, u, v) => signs.push(...p, u, v, ...col), P = ground ? (i, j) => [x + rx * i + ground[0] * j, y + ry * i + ground[1] * j, z] : tall ? (i, j) => [x + rx * j, y + ry * j, z - i] : (i, j) => [x + rx * i, y + ry * i, z + j];
    const q = [[-w, h / 2, t.u0, t.v0], [w, h / 2, t.u1, t.v0], [w, -h / 2, t.u1, t.v1], [-w, -h / 2, t.u0, t.v1]]; for (const k of [0, 1, 2, 0, 2, 3]) put(P(q[k][0], tall ? q[k][1] : q[k][1]), q[k][2], q[k][3]); return w;
  };

  // --- binalar ---
  for (const b of city.blocks) {
    const c = cos(b.a), s = sin(b.a), q = (x, y, z = 0) => [b.x + x * c - y * s, b.y + x * s + y * c, z], w = b.w / 2, d = b.d / 2, col = hexed(b.wall), neon = b.sign ? hexed(b.sign.color) : NONE, warm = b.row ? NONE : b.sign ? mix(neon, hexed('#ffcf8a'), 0.45) : scale(TONES[b.zone].lamp, 0.35), info = [1, (b.seed % 997) / 10, b.h, b.lit];
    const wall = (p, r, n, len, g) => quad(q(...p), q(...r), q(...r, b.h), q(...p, b.h), n, col, info, [[0, 0], [len, 0], [len, b.h], [0, b.h]], g);
    wall([-w, d], [w, d], [-s, c, 0], b.w, warm); wall([w, d], [w, -d], [c, s, 0], b.d, scale(warm, 0.1)); wall([-w, -d], [-w, d], [-c, -s, 0], b.d, scale(warm, 0.1)); wall([w, -d], [-w, -d], [s, -c, 0], b.w, NONE);
    const roof = mix(col, hexed('#1a1830'), 0.35); quad(q(-w, -d, b.h), q(w, -d, b.h), q(w, d, b.h), q(-w, d, b.h), [0, 0, 1], roof, [2, b.w, 0, b.d], [[0, 0], [b.w, 0], [b.w, b.d], [0, b.d]]);
    const r2 = dice(b.seed), o = { x: b.x, y: b.y }; // çatıda su deposu, güneş enerjisi, çanak
    if (b.w > 100) { const px = (r2() - 0.5) * (b.w - 60), py = (r2() - 0.5) * (b.d - 60), tank = r2(); if (tank < 0.5) { box({ x: q(px, py)[0], y: q(px, py)[1] }, b.a, -14, 14, -9, 9, b.h, b.h + 7, '#2a3350'); box({ x: q(px, py)[0], y: q(px, py)[1] }, b.a, -14, 14, -5, 5, b.h + 9, b.h + 18, '#a9b2c8'); } else box({ x: q(px, py)[0], y: q(px, py)[1] }, b.a, -17, 17, -13, 13, b.h, b.h + 26, scale(col, 0.8)); }
    if (r2() < 0.4) { const p = q((r2() - 0.5) * b.w * 0.7, (r2() - 0.5) * b.d * 0.7); box({ x: p[0], y: p[1] }, 0, -1, 1, -1, 1, b.h, b.h + 34, '#5a6078'); if (b.h > 150) sprite(glows, p[0], p[1], b.h + 36, cell(C.glow), [1, 0.2, 0.15, 0.9], 15); }
    void o;
    if (b.row || !b.sign) continue;
    const hue = neon, blink = r2() < 0.1;
    if (b.sign.up) { // caddeye dik asılan uzun tabela
      const fx = (r2() < 0.5 ? -1 : 1) * (w - 18), p = q(fx, d + 17), t = text.get(b.sign.text), len = min(b.h - 62, 21 * t.ratio * 1.05), h = len / t.ratio, mid = b.h - 14 - len / 2;
      box({ x: p[0], y: p[1] }, b.a, -2, 2, -h * 0.55, h * 0.55, mid - len / 2 - 3, mid + len / 2 + 3, '#15131f'); for (const k of [-1, 1]) write(b.sign.text, p[0] + c * 2.6 * k, p[1] + s * 2.6 * k, mid, s * k, -c * k, h, hue, { tall: true, blink });
      sprite(glows, p[0], p[1], mid, cell(C.glow), [...hue, 0.22], len * 0.85);
    } else {
      const h = min(30, (b.w - 16) / text.get(b.sign.text).ratio), p = q(0, d + 3), hw = (h * text.get(b.sign.text).ratio) / 2; box({ x: p[0], y: p[1] }, b.a, -hw - 3, hw + 3, -3, 1.5, 38, 42 + h, '#15131f'); const g = q(0, d + 5.4); write(b.sign.text, g[0], g[1], 40 + h / 2, c, s, h, hue, { blink }); sprite(glows, g[0], g[1], 44, cell(C.glow), [...hue, 0.16], hw * 1.5, 42);
      if (b.h > 86 && b.w > 105 && r2() < 0.45) { const e = q((w - 12) * (r2() < 0.5 ? -1 : 1), d + 14), t2 = min(24, 26); box({ x: e[0], y: e[1] }, b.a, -2, 2, -13, 13, 70, 70 + t2, '#15131f'); for (const k of [-1, 1]) signs.length, sprite(glows, e[0] + c * 3 * k, e[1] + s * 3 * k, 82, cell(C.glow), [...hue, 0.4], 24); box({ x: e[0], y: e[1] }, b.a, -2.4, 2.4, -10, 10, 73, 91, hue, 3); }
    }
    const f = q(0, d + 58); sprite(pools, f[0], f[1], 0.5, cell(C.glow), [...mix(hue, hexed('#ffcf8a'), 0.25), 0.8], b.w * 0.75, 125, 1, b.a);
    if (b.awning !== null) { const a1 = hexed(['#c9382f', '#2f7d5a', '#e0902a', '#2f6fb0'][b.awning]), n = floor(b.w / 15); for (let i = 0; i < n; i++) { const x0 = -w + 4 + (i * (b.w - 8)) / n, x1 = x0 + (b.w - 8) / n; quad(q(x0, d, 37), q(x1, d, 37), q(x1, d + 27, 28), q(x0, d + 27, 28), [0, 0, 1], i % 2 ? hexed('#d9cdb4') : a1, [0, 0, 0, 0], undefined, hexed('#ffcf8a')); } }
  }

  // --- kenarlar: bina olmayan yerde alçak duvar, köprüde korkuluk ---
  const edge = (p, o, z, len, key) => {
    const sea = z === 'kopru' || key === 'sea', x = { x: p.x - sin(p.a) * o, y: p.y + cos(p.a) * o };
    if (z === 'kopru') { box(x, p.a, -len / 2, len / 2, -3, 3, 0, 9, '#3a3f66'); box(x, p.a, -len / 2, len / 2, -1.6, 1.6, 15, 18, '#8f6bff', 3); }
    else if (key === 'pier') { box(x, p.a, -len / 2, len / 2, -2, 2, 12, 15, '#7a5a48'); box(x, p.a, -2, 2, -2, 2, 0, 16, '#5a4038'); }
    else box(x, p.a, -len / 2, len / 2, -4, 4, 0, sea ? 12 : 16, sea ? '#6a6f92' : '#4a4358');
  };
  const covered = (x, y) => city.near.around(x, y, 300).some((b) => { const dx = x - b.x, dy = y - b.y; return abs(dx * cos(b.a) + dy * sin(b.a)) < b.w / 2 + 3 && abs(dy * cos(b.a) - dx * sin(b.a)) < b.d / 2 + 14; });
  for (let s = 0; s < L; s += 30) for (const k of [-1, 1]) {
    const p = road.at(s + 15), o = k * (p.half + WALK + 4), x = p.x - sin(p.a) * o, y = p.y + cos(p.a) * o; if (gap(x, y) < 14 || edges.some(([m, w]) => abs(s + 15 - m) < w + 10) || covered(x - sin(p.a) * k * 12, y + cos(p.a) * k * 12)) continue;
    edge(p, o, p.zone, 31, k < 0 && ['sahil', 'iskele'].includes(p.zone) ? 'sea' : null);
  }
  cuts.forEach((st, k) => { for (let i = 4; i < st.pts.length - 4; i++) for (const z of [-1, 1]) { const p = st.pts[i], o = z * (p.half + st.walk + 4), x = p.x - sin(p.a) * o, y = p.y + cos(p.a) * o; if (road.near(x, y).st !== st || road.near(x, y).d < 1.5 || (!k && covered(x - sin(p.a) * z * 12, y + cos(p.a) * z * 12))) continue; edge(p, o, 'ara', 41, k ? 'pier' : null); } });
  for (let k = 0; k < 2; k++) for (const p of [{ x: 0, y: 0 }]) void p;
  { const p = road.at(0), q = road.at(L); box(p, p.a, -40, -20, -240, 240, 0, 70, '#3d3a4c'); box(q, q.a, 10, 30, -200, 200, 0, 20, '#6a6f92'); }
  // Kavşak ağızlarında dubalar
  for (const j of road.lights) for (const z of [-1, 1]) for (const u of [-80, -58, -8, 8, 58, 80]) { const o = z * (j.half + WALK + 4), p = { x: j.x - sin(j.a) * o + cos(j.a) * u, y: j.y + cos(j.a) * o + sin(j.a) * u }; box(p, j.a, -4, 4, -4, 4, 0, 24, '#ff7a1e'); box(p, j.a, -4.3, 4.3, -4.3, 4.3, 14, 19, '#ffffff', 3); }

  // --- lambalar, ampuller, ağaçlar ---
  for (const l of city.lamps) {
    const col = TONES[l.zone].lamp, arm = l.zone === 'ara' ? 16 : 34, hx = l.x + cos(l.a) * arm, hy = l.y + sin(l.a) * arm; box(l, l.a, -1.8, 1.8, -1.8, 1.8, 0, l.tall, '#39405a'); box(l, l.a, 0, arm, -1.2, 1.2, l.tall - 2, l.tall + 0.5, '#39405a'); box({ x: hx, y: hy }, l.a, -8, 6, -3.4, 3.4, l.tall - 4, l.tall - 1.5, l.dead ? '#222222' : mix(col, [1, 1, 1], 0.5), l.dead ? 0 : 3); if (l.dead) continue;
    sprite(glows, hx, hy, l.tall - 5, cell(C.glow), [...col, 0.62], l.zone === 'ara' ? 40 : 62); const r = l.zone === 'ara' ? 130 : 205; sprite(pools, l.x + cos(l.a) * (arm + 26), l.y + sin(l.a) * (arm + 26), 0.4, cell(C.glow), [...col, 0.8], r, r, 1, 0);
  }
  for (const g of city.strings) {
    const pts = Array.from({ length: g.n + 1 }, (_, i) => { const t = i / g.n; return [g.ax + (g.bx - g.ax) * t, g.ay + (g.by - g.ay) * t, g.h - 60 * t * (1 - t)]; });
    pts.forEach((p, i) => { if (i < g.n) rod(p, pts[i + 1], 0.7, '#2a2634'); if (i === 0 || i === g.n) return; const c = g.tone === 1 ? RAINBOW[i % 6] : hexed('#ffcf7a'); box({ x: p[0], y: p[1] }, 0, -1.7, 1.7, -1.7, 1.7, p[2] - 5, p[2] - 1, mix(c, [1, 1, 1], 0.4), 3); sprite(glows, p[0], p[1], p[2] - 3, cell(C.glow), [...c, 0.55], 13); });
    sprite(pools, g.x, g.y, 0.45, cell(C.glow), [1, 0.78, 0.5, 0.5], 190, 190, 1, 0);
  }
  for (const t of city.trees) { const big = t.palm ? 74 : 62, uv = cell(t.palm ? C.palm : rng() < 0.75 ? C.plane : C.pine, 2); sprite(cut, t.x, t.y, 0, uv, [1, 1, 1, 1], big, big, 2, 0, big - 2); if (!t.palm && rng() < 0.4) for (let i = 0; i < 9; i++) sprite(glows, t.x + (rng() - 0.5) * 46, t.y + (rng() - 0.5) * 46, 62 + rng() * 48, cell(C.glow), [...RAINBOW[i % 6], 0.6], 7); }

  // --- yol boyası ---
  const white = '#a7aac0', band = (s, x0, x1) => { const p = road.at(s); for (let o = -p.half + 12; o < p.half - 8; o += 24) flat(p, p.a, x0, x1, o, o + 12, white); };
  for (const j of road.lights) { band(j.s - 118, -16, 16); band(j.s + 118, -16, 16); for (const [s, k] of [[j.s - JUNCTION, 1], [j.s + JUNCTION, -1]]) { const p = road.at(s); flat(p, p.a, -4, 4, k > 0 ? 6 : -p.half + 10, k > 0 ? p.half - 10 : -6, white); } }
  { const r = road.rail; for (const k of [-1, 1]) { for (const o of [-26, 26]) { const p = { x: r.x + cos(r.a) * (k * 0 + o), y: r.y + sin(r.a) * o }; if (k > 0) box(p, r.a, -2.4, 2.4, -1700, 1700, 0, 1.4, '#9aa3bd'); } const p = road.at(r.s - k * GATE); flat(p, p.a, -4, 4, k > 0 ? 6 : -p.half + 10, k > 0 ? p.half - 10 : -6, white); } for (let u = -1700; u < 1700; u += 26) { const p = { x: r.x - sin(r.a) * u, y: r.y + cos(r.a) * u }; if (abs(u) > r.half) flat(p, r.a, -36, 36, -5, 5, '#2e2734', 0.2); } }
  // Duraklar: sarı cep, levha, camlı bekleme yeri
  for (const q of road.stops) {
    if (q.last) continue; const p = road.at(q.s), c = cos(p.a), s = sin(p.a);
    for (let u = -165; u < 165; u += 22) { const e = road.at(q.s + u + 6); flat(e, e.a, -6, 6, e.half - 3.5, e.half + 1, '#e0a420'); flat(e, e.a, -6, 6, e.half - 58, e.half - 55, '#b98a24'); }
    const g = road.at(q.s - 20, p.half - 30); write('DURAK', g.x, g.y, 0.6, -sin(g.a), cos(g.a), 44, [0.75, 0.56, 0.16], { ground: [cos(g.a), sin(g.a)] });
    const o = road.at(q.s + 20, p.half + 34); box(o, p.a, -62, 62, 7, 9, 6, 48, '#39507e', 0, [0.4, 0.55, 1]); box(o, p.a, -66, 66, -20, 11, 50, 54, '#e8ebf6', 0, [0.5, 0.6, 1]); box(o, p.a, -60, 60, -16, 7, 48.4, 50, '#dff0ff', 3); for (const u of [-62, 62]) box(o, p.a, u - 1.5, u + 1.5, -18, -15, 0, 50, '#59608a'); box(o, p.a, -46, 46, 0, 6, 10, 13, '#8a5a34');
    write(q.name.toLocaleUpperCase('tr'), o.x + sin(p.a) * 21 * 1 - 0 * c, o.y - cos(p.a) * 21, 66, c, s, 21, '#ffffff'); sprite(glows, o.x, o.y, 44, cell(C.glow), [0.6, 0.78, 1, 0.5], 110, 62); sprite(pools, o.x + sin(p.a) * 40, o.y - cos(p.a) * 40, 0.5, cell(C.glow), [0.7, 0.85, 1, 1], 210, 120, 1, p.a);
    const m = road.at(q.s - 74, p.half + 9); box(m, p.a, -1.8, 1.8, -1.8, 1.8, 0, 104, '#8a93b8'); sprite(cut, m.x, m.y, 118, cell(C.dee), [1, 1, 1, 1], 19); sprite(glows, m.x, m.y, 118, cell(C.glow), [0.25, 0.5, 1, 0.55], 58);
    const tw = text.get(q.name.toLocaleUpperCase('tr')).ratio * 11; box(m, p.a, -1, 1, 1, tw * 2 + 3, 82, 100, '#0d2f6e'); write(q.name.toLocaleUpperCase('tr'), m.x - c * 1.6 - s * (tw + 2), m.y - s * 1.6 + c * (tw + 2), 91, -s, c, 20, '#dfe9ff');
  }
  // Trafik ışığı direkleri; lambaları kareden kareye çizilir (view.js)
  const heads = road.lights.map((j) => { const p = road.at(j.s - JUNCTION + 26, 0), e = road.at(j.s - JUNCTION + 26, p.half + 10), out = []; box(e, p.a, -2.4, 2.4, -2.4, 2.4, 0, 128, '#39405a'); box(e, p.a, -1.6, 1.6, -p.half - 6, 0, 124, 127, '#39405a'); for (const o of [LANE * 0.5, p.half - 26]) { const h = road.at(j.s - JUNCTION + 24, o); box(h, p.a, -5, 5, -8, 8, 88, 130, '#12131c'); out.push({ x: h.x - cos(p.a) * 7, y: h.y - sin(p.a) * 7 }); } return out; });
  const gates = [1, -1].map((k) => { const p = road.at(road.rail.s - k * GATE), q = road.at(road.rail.s - k * (GATE - 6), k * (p.half + 6)); box(q, p.a, -5, 5, -5, 5, 0, 40, '#c9cede'); const l = road.at(road.rail.s - k * (GATE - 6), k * (p.half + 20)); box(l, p.a, -2, 2, -2, 2, 0, 76, '#c9cede'); box(l, p.a, -3, 3, -17, 17, 60, 76, '#15131f'); return { ...q, a: p.a - (k * PI) / 2, lamp: [-10, 10].map((u) => ({ x: l.x - sin(p.a) * u - cos(p.a) * 4 * k, y: l.y + cos(p.a) * u - sin(p.a) * 4 * k })) }; });

  // --- köprü ---
  const T = [23750, 26150], top = 430, deck = (s, k) => { const p = road.at(s); return road.at(s, k * (p.half + WALK + 20)); };
  for (const s of T) { const p = road.at(s), w = p.half + WALK + 20; for (const k of [-1, 1]) { const q = deck(s, k); box(q, p.a, -17, 17, -13, 13, 0, top, '#4a4c86'); for (const u of [-1, 1]) box(q, p.a, u * 17 - 1, u * 17 + 1, -2.5, 2.5, 20, top, '#b06bff', 3); sprite(glows, q.x, q.y, top + 10, cell(C.glow), [1, 0.25, 0.2, 1], 46); for (const z of [90, 190, 300, 400]) sprite(glows, q.x, q.y, z, cell(C.glow), [0.62, 0.36, 1, 0.34], 100); } for (const z of [160, 300, 410]) { box(p, p.a, -10, 10, -w, w, z, z + 20, '#4a4c86'); box(p, p.a, -11, -10, -w, w, z + 8, z + 12, '#2de2e6', 3); } }
  const hang = (s) => { const [a, b] = T, e = 780; if (s < a) return 30 + (top - 40) * max(0, (s - a + e) / e) ** 1.6; if (s > b) return 30 + (top - 40) * max(0, (b + e - s) / e) ** 1.6; const t = (s - a) / (b - a); return 64 + (top - 74) * (2 * t - 1) ** 2; };
  for (const k of [-1, 1]) for (let s = T[0] - 780, i = 0; s < T[1] + 780; s += 60, i++) { const a = deck(s, k), b = deck(s + 60, k), za = hang(s), zb = hang(s + 60); rod([a.x, a.y, za], [b.x, b.y, zb], 3.2, '#7d80c4'); const c = mix(hexed('#b06bff'), hexed('#2de2e6'), 0.5 + 0.5 * sin(s / 260)); box(a, a.a, -2.6, 2.6, -2.6, 2.6, za - 3, za + 3, mix(c, [1, 1, 1], 0.4), 3); sprite(glows, a.x, a.y, za, cell(C.glow), [...c, 0.6], 26); if (i % 2 === 0 && za > 40) box(a, a.a, -0.9, 0.9, -0.9, 0.9, 14, za, '#6a6fb4'); }

  // --- dönme dolap: iskele kestirmesinin yanında ---
  const pier = cuts[1], pm = pier.pts[floor(pier.pts.length * 0.47)], wheel = { x: pm.x - sin(pm.a) * -330, y: pm.y + cos(pm.a) * -330, z: 238, r: 200, a: pm.a - 0.5, n: 14 };
  { const ux = -sin(wheel.a), uy = cos(wheel.a), rim = (t, r = wheel.r) => [wheel.x + ux * cos(t) * r, wheel.y + uy * cos(t) * r, wheel.z + sin(t) * r]; for (let i = 0; i < 42; i++) for (const r of [wheel.r, wheel.r * 0.86]) rod(rim((i / 42) * TAU, r), rim(((i + 1) / 42) * TAU, r), 2, RAINBOW[floor(i / 7) % 6], 3); for (let i = 0; i < 14; i++) rod([wheel.x, wheel.y, wheel.z], rim((i / 14) * TAU), 1.4, '#c9cede'); for (const k of [-1, 1]) for (const e of [-1, 1]) rod([wheel.x + ux * 95 * k + cos(wheel.a) * 30 * e, wheel.y + uy * 95 * k + sin(wheel.a) * 30 * e, 0], [wheel.x + cos(wheel.a) * 12 * e, wheel.y + sin(wheel.a) * 12 * e, wheel.z], 5, '#d23c5a'); box(wheel, wheel.a, -90, 90, -150, 150, 0, 9, '#5a4038'); write('LUNAPARK', wheel.x - cos(wheel.a) * 24, wheel.y - sin(wheel.a) * 24, wheel.z - 60, ux, uy, 70, '#ff5fb0'); }

  // --- garaj ve son durak ---
  const arch = (s, word, col, z = 128) => { const p = road.at(s), w = p.half + 12; for (const k of [-1, 1]) { const q = road.at(s, k * w); box(q, p.a, -8, 8, -8, 8, 0, z + 34, '#4a4358'); box(q, p.a, -9, -8, -3, 3, 8, z + 30, col, 3); } box(p, p.a, -6, 6, -w, w, z, z + 40, '#1a1726'); const c = cos(p.a), q = sin(p.a); write(word, p.x - c * 8, p.y - q * 8, z + 21, -q, c, 38, col); for (let o = -w; o <= w; o += 17) { const b = road.at(s - 7, o); sprite(glows, b.x, b.y, z - 1, cell(C.glow), [1, 0.8, 0.45, 0.7], 11); } sprite(glows, p.x - c * 12, p.y - q * 12, z + 20, cell(C.glow), [...hexed(col), 0.3], 210, 70); return { x: p.x - c * 8, y: p.y - q * 8, a: p.a, z }; };
  const start = arch(road.grid0 + 260, 'GARAJ', '#ffb02e', 150); arch(road.finish, 'SON DURAK', '#ff3d5a', 140);
  { const p = road.at(road.grid0 + 90); flat(p, p.a, -4, 4, -p.half + 10, p.half - 10, white); for (let r = 0; r < 2; r++) for (let i = 0; i < 4; i++) { const g = road.at(road.grid0 - r * 150 - i * 22 + 54, [31, 93, -31, -93][i]); flat(g, g.a, -3, 0, -26, 26, white); } const f = road.at(road.finish); for (let i = 0; i < 4; i++) for (let k = 0; k < 18; k++) { const o = -f.half + 8 + (k * (f.half * 2 - 16)) / 18; if ((i + k) % 2) flat(f, f.a, i * 14, i * 14 + 14, o, o + (f.half * 2 - 16) / 18, '#c9cede'); } }
  // Vapur
  { const p = road.at(L - 420), o = -(p.half + WALK + 210), v = { x: p.x - sin(p.a) * o, y: p.y + cos(p.a) * o }; box(v, p.a, -330, 330, -78, 78, 0, 34, '#e9ebf4', 0, [0.6, 0.5, 0.4]); box(v, p.a, -331, 331, -79, 79, 0, 9, '#c9382f'); for (const [x, y, z0, z1, c] of [[290, 66, 34, 66, '#f6f1e4'], [220, 56, 72, 100, '#f6f1e4'], [60, 40, 104, 126, '#f6f1e4']]) { box(v, p.a, -x, x, -y, y, z0, z1, c, 0, [0.6, 0.5, 0.4]); box(v, p.a, -x + 10, x - 10, -y - 0.6, y + 0.6, z0 + 9, z1 - 9, '#ffdf9e', 3); box(v, p.a, -x - 12, x + 12, -y - 10, y + 10, z1, z1 + 5, '#c9ccda'); } box(v, p.a, -40, 0, -17, 17, 126, 178, '#e2b63c'); box(v, p.a, -41, 1, -18, 18, 160, 178, '#1d2030'); for (let x = -300; x <= 300; x += 40) sprite(glows, v.x + cos(p.a) * x - sin(p.a) * 80, v.y + sin(p.a) * x + cos(p.a) * 80, 72, cell(C.glow), [1, 0.82, 0.5, 0.7], 20); }

  // Uzak mahallelerin ışıkları
  for (let i = 0; i < 1500; i++) { const p = road.at(rng() * L), o = (rng() < 0.5 ? -1 : 1) * (620 + rng() ** 1.6 * 2600), x = p.x - sin(p.a) * o, y = p.y + cos(p.a) * o; if (city.wet(x, y) || road.near(x, y).d < 420) continue; sprite(glows, x, y, 20 + rng() * 60, cell(C.glow), [...(rng() < 0.75 ? hexed('#ffc070') : rng() < 0.5 ? hexed('#bcd4ff') : RAINBOW[floor(rng() * 6)]), 0.5 + rng() * 0.5], 9 + rng() * 8); }

  // Yol kenarındaki seyirciler: varışta kalabalık, durak aralarında tek tük
  const folk = (s, off, k) => { const p = road.at(s, off), i = floor(rng() * C.folk), z = 13; sprite(cut, p.x, p.y, 0, cell(i), [1, 1, 1, 1], 13, 13, 2, k, z); sprite(cut, p.x - cos(p.a) * 0.6, p.y - sin(p.a) * 0.6, 0.4, cell(C.eyes + floor(rng() * 8)), [1, 1, 1, 1], 13, 13, 2, k, z); };
  for (const [a, b, n] of [[road.finish - 420, road.finish + 300, 90], [road.grid0 - 200, road.grid0 + 420, 34]]) for (let i = 0; i < n; i++) { const s = a + rng() * (b - a), h = road.at(s).half, k = rng() < 0.5 ? -1 : 1; folk(s, k * (h + 16 + rng() * 24), 0.02 + rng()); }
  for (let s = 1500; s < L - 1500; s += 230 + rng() * 320) { const p = road.at(s); if (p.zone === 'kopru' || edges.some(([m]) => abs(m - s) < 200)) continue; const k = rng() < 0.5 ? -1 : 1; folk(s, k * (p.half + 34 + rng() * 6), rng() < 0.3 ? rng() : 0); }

  return { ground, solid, signs, glows, pools, cut, heads, gates, wheel, start };
}
