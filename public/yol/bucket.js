// Kovanın kuralı: boş kova molozu toplar, dolu kova molozu savurur. Yoldaki moloz kovası boş olana cephane, dolu olana engeldir.
// Boş kova, dibine girdiği kepçeyi de kaldırıp atar.
import { WORKS } from './works.js';
const { sin, cos, max, min, abs, hypot, sign, atan2, PI } = Math, clamp = (v, a, b) => max(a, min(b, v));

export const HEAP = { r: 50, back: 5, n: 8 }; // yol kenarındaki yığın: yarıçapı, alınınca kaç saniyede dolduğu, sayısı
export const HURL = { time: 0.55, far: 320, back: 150, r: 46, life: 18, most: 14 }; // uçuş, öndeki ve arkadaki yeri, yoldaki ömrü
export const TOSS = { reach: 172, side: 48, air: 0.8, cool: 1.3, safe: 4.5 }; // kaldırma: menzil, bekleme; atılan kepçeye bir süre dokunulmaz
export const COVER = 12; // moloz çukuru ve yağı bu kadar saniye örter
const slow = (b, k) => { b.vx *= k; b.vy *= k; };
const spare = (b) => b.done === null && !(b.fx.air > 0) && !(b.fx.ghost > 0);

// Yığınların yeri: iki yana sırayla; parçaya, dörtyola ve çizgiye denk gelen kayar
export function heaps(road, works) {
  const L = road.length, bad = (s) => abs(road.gap(0, s)) < 330 || road.cross.s.some((q) => abs(road.gap(q, s)) < 270) || works.some((p) => abs(road.gap(p.s, s)) < WORKS[p.kind].len / 2 + 90);
  return Array.from({ length: HEAP.n }, (_, i) => { const at = ((i + 0.62) * L) / HEAP.n, side = i % 2 ? 1 : -1; for (let k = 0; k < 24; k++) { const s = road.mod(at + (k % 2 ? 1 : -1) * ((k + 1) >> 1) * 45); if (bad(s)) continue; const off = side * (road.at(s).half - 10); return { ...road.at(s, off), off, ready: -9 }; } return null; }).filter(Boolean).map((q, id) => ({ ...q, id }));
}
// Önünde kaldırılacak kepçe
export function mark(race, b) {
  if (b.load || !spare(b) || race.t < (b.cool ?? -9)) return null; const c = cos(b.a), s = sin(b.a); let best = null, near = TOSS.reach;
  for (const o of race.rigs) { if (o === b || !spare(o) || race.t < (o.safe ?? -9)) continue; const dx = o.x - b.x, dy = o.y - b.y, u = dx * c + dy * s; if (u > 40 && u < near && abs(dy * c - dx * s) < TOSS.side) { best = o; near = u; } } return best;
}
// Tuşa basıldı: dolu kova savurur, boş kova öndekini kaldırır
export function act(race, b, back) {
  const { road, t } = race; if (t < (b.cool ?? -9)) return;
  if (b.load) {
    b.load = 0; b.cool = t + 0.35; b.act = { kind: back ? 'dok' : 'savur', t }; const rel = atan2(sin(b.a - b.ra), cos(b.a - b.ra)), far = back ? -HURL.back : HURL.far + max(0, b.f) * HURL.time, off = clamp(b.off + (back ? 0 : clamp(Math.tan(clamp(rel, -0.9, 0.9)), -0.6, 0.6) * far), -b.half + 26, b.half - 26);
    const to = road.at(b.s + far, off), k = back ? -40 : 62; race.lumps.push({ id: ++race.serial, x0: b.x + cos(b.a) * k, y0: b.y + sin(b.a) * k, x: to.x, y: to.y, s: to.s, off, t0: t, t1: t + (back ? 0.4 : HURL.time), by: b.id }); race.say('savur', { id: b.id, back }); return;
  }
  const o = mark(race, b); b.cool = t + (o ? TOSS.cool : 0.6); b.act = { kind: o ? 'devir' : 'bos', t }; if (o) race.heave(b, o); else race.say('bos', { id: b.id });
}
// Kaldırılan havada bir tam dönüş atar, biraz yan düşer
export function heave(race, b, o) {
  const { t } = race, p = race.road.at(o.s), way = o.off > 0 ? -1 : 1, v = max(140, o.f * 0.55); o.vx = cos(p.a) * v - sin(p.a) * way * 210; o.vy = sin(p.a) * v + cos(p.a) * way * 210; o.w = (way * (PI * 2 + 0.5 + race.luck(o, b.id) * 0.5)) / TOSS.air;
  o.fx.air = o.flight = TOSS.air; o.from = 0; o.jump = o.up = null; o.lift = 0; o.boost = 0; o.load = 0; o.fx.ghost = TOSS.air + 0.8; o.safe = t + TOSS.safe; slow(b, 0.94); b.tossed = (b.tossed ?? 0) + 1; race.say('devir', { id: b.id, other: o.id });
}
// Araç ile yığın ve yoldaki moloz
export function dig(race, b) {
  if (!spare(b)) return; const { t } = race, x = b.x + cos(b.a) * 50, y = b.y + sin(b.a) * 50;
  if (!b.load && b.f > 40) for (const q of race.heaps) if (t >= q.ready && hypot(q.x - x, q.y - y) < HEAP.r + 12) { b.load = 1; q.ready = t + HEAP.back; slow(b, 0.9); race.say('doldu', { id: b.id, x: q.x, y: q.y }); break; }
  for (const q of race.rubble) {
    if (min(hypot(q.x - x, q.y - y), hypot(q.x - b.x, q.y - b.y)) > HURL.r + 6) continue; q.until = 0;
    if (!b.load) { b.load = 1; slow(b, 0.94); race.say('doldu', { id: b.id, x: q.x, y: q.y }); } else { slow(b, 0.5); b.w += (race.luck(b, q.id) - 0.5) * 7; b.jolt = t; b.falls++; race.count(q.by); race.say('moloz', { id: b.id, by: q.by, x: q.x, y: q.y }); }
  }
}
// Havadaki moloz iner: birinin üstüne, çukura, yağa ya da yola
export function land(race) {
  const { t, road } = race; for (const q of race.lumps) {
    if (t < q.t1) continue; q.down = true; const o = race.rigs.find((b) => b.id !== q.by && spare(b) && hypot(b.x - q.x, b.y - q.y) < 62), p = race.works.find((w) => (w.kind === 'cukur' || w.kind === 'yag') && abs(road.gap(w.s, q.s)) < WORKS[w.kind].len / 2 + 10 && abs(w.off - q.off) < 90);
    if (o) { slow(o, 0.5); o.w += sign(race.luck(o, q.id) - 0.5) * 2.4; o.buried = t; o.falls++; race.count(q.by); race.say('gomdu', { id: o.id, by: q.by, x: q.x, y: q.y }); }
    else if (p) { p.cover = race.clock + COVER; race.say('orttu', { id: q.by, x: q.x, y: q.y, work: p }); } else { race.rubble.push({ id: q.id, x: q.x, y: q.y, s: q.s, off: q.off, by: q.by, born: t, until: t + HURL.life }); if (race.rubble.length > HURL.most) race.rubble.shift(); race.say('indi', { id: q.by, x: q.x, y: q.y }); }
  }
  race.lumps = race.lumps.filter((q) => !q.down); race.rubble = race.rubble.filter((q) => q.until > t);
}
