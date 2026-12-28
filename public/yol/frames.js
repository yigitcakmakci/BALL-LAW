// Yol Çalışması'nın ağ karesi: bütün kepçeler, yığınlar, devrilen koniler ve izlenen kepçenin çevresindeki moloz.
// Yarışın sürmesi için gereken her şey karenin içindedir; kaybolan kareyi sonraki bütünüyle düzeltir. Olaylar sona JSON olarak eklenir (wire.js).
import { packKeys } from '../durak/frames.js';
import { HURL } from './bucket.js';
import { FX } from './digger.js';
const { round, max, min, atan2, sin, cos, floor } = Math;
const HEAD = 25, RIG = 36, fit = (v, k, top) => max(-top, min(top, round((v || 0) * k))), left = (v, k) => fit(max(0, v ?? 0), k, 255), turn = (a) => round(atan2(sin(a), cos(a)) * 10000);
const HOLD = ['up', 'plank', 'greasy', 'jump']; // kepçenin o an bağlı olduğu parçalar

// s: { tour, n, t, still, ack: işlenen son girdi, clock, eye: izlenen kepçenin sırası, rigs, works, heaps, wreck, cones: koni sayısı, rubble, lumps }
export function encodeDig(s) {
  const { t, clock, works, rigs } = s, cones = (s.cones + 7) >> 3, at = new Map(rigs.map((b, i) => [b.id, i])), buf = new Uint8Array(HEAD + works.length * 3 + s.heaps.length + cones + rigs.length * (RIG + FX.length + works.length + 4) + s.rubble.length * 8 + s.lumps.length * 18), v = new DataView(buf.buffer);
  v.setUint8(0, 128 | (s.still ? 1 : 0)); v.setUint8(1, s.tour); v.setUint32(2, s.n); v.setFloat32(6, t); v.setUint32(10, s.ack); v.setFloat32(14, clock); v.setUint8(18, s.eye);
  [rigs.length, works.length, s.heaps.length, s.cones, s.rubble.length, s.lumps.length].forEach((n, i) => v.setUint8(19 + i, n)); let o = HEAD;
  for (const p of works) { v.setUint8(o++, left(p.cover - clock, 20)); for (const side of [-1, 1]) v.setUint8(o++, left((p.broke?.[side] ?? 0) - clock, 50)); }
  for (const q of s.heaps) v.setUint8(o++, left(q.ready - t, 50));
  for (const id of s.wreck) buf[o + (id >> 3)] |= 1 << (id & 7); o += cones;
  for (const b of rigs) {
    const { fx } = b; let mask = 0, held = 0, tied = (b.load ? 4096 : 0) | (b.walk ? 8192 : 0) | (b.scrape ? 16384 : 0) | (b.from > 0 ? 32768 : 0);
    if (b.done === null) FX.forEach((k, i) => { if (fx[k] > 0) mask |= 1 << i; }); works.forEach((p, i) => { if (b.free.get(p) > t) held |= 1 << i; }); HOLD.forEach((k, i) => { tied |= (works.indexOf(b[k]) + 1) << (i * 3); });
    v.setFloat32(o, b.x); v.setFloat32(o + 4, b.y); v.setInt16(o + 8, turn(b.a)); v.setInt16(o + 10, fit(b.vx, 20, 32767)); v.setInt16(o + 12, fit(b.vy, 20, 32767)); v.setInt16(o + 14, fit(b.w, 1000, 32767));
    v.setInt8(o + 16, fit(b.st, 120, 120)); v.setInt8(o + 17, fit(b.input.steer, 120, 120)); v.setUint8(o + 18, packKeys({ ...b.input, steer: 0, boost: b.input.act })); v.setUint8(o + 19, left(b.boost, 200)); v.setUint8(o + 20, b.place); v.setUint8(o + 21, b.done === null ? 0 : b.rank);
    v.setFloat32(o + 22, b.run); v.setUint8(o + 26, left(b.cool - t, 100)); v.setUint8(o + 27, left(b.safe - t, 50)); v.setUint8(o + 28, left(b.flight, 100)); v.setUint8(o + 29, left(b.pace ?? 1, 200)); v.setUint16(o + 30, tied); v.setUint8(o + 32, mask); v.setUint8(o + 33, held); v.setInt16(o + 34, fit(b.f, 20, 32767)); o += RIG;
    FX.forEach((k, i) => { if (mask & (1 << i)) v.setUint8(o++, max(1, left(fx[k], 100))); }); works.forEach((p, i) => { if (held & (1 << i)) v.setUint8(o++, max(1, left(b.free.get(p) - t, 100))); }); if (b.done !== null) { v.setFloat32(o, b.done); o += 4; }
  }
  for (const q of s.rubble) { v.setUint16(o, q.id); v.setInt16(o + 2, round(q.x)); v.setInt16(o + 4, round(q.y)); v.setUint8(o + 6, at.get(q.by) ?? 255); v.setUint8(o + 7, left(t - q.born, 10)); o += 8; }
  for (const q of s.lumps) { [q.x0, q.y0, q.x, q.y, q.off].forEach((n, i) => v.setInt16(o + i * 2, round(n))); v.setUint16(o + 10, floor(q.s)); v.setUint16(o + 12, q.id); v.setUint8(o + 14, at.get(q.by) ?? 255); v.setUint8(o + 15, left(t - q.t0, 200)); v.setUint8(o + 16, left(q.t1 - q.t0, 200)); o += 17; }
  return buf.subarray(0, o);
}

export function decodeDig(v) {
  const s = { t: 's', dig: true, still: !!(v.getUint8(0) & 1), tour: v.getUint8(1), n: v.getUint32(2), at: v.getFloat32(6), ack: v.getUint32(10), clock: v.getFloat32(14), eye: v.getUint8(18), rigs: [], works: [], heaps: [], wreck: [], rubble: [], lumps: [] };
  const [rigs, works, heaps, cones, rubble, lumps] = Array.from({ length: 6 }, (_, i) => v.getUint8(19 + i)); let o = HEAD; const byte = (k) => v.getUint8(o++) / k;
  for (let i = 0; i < works; i++) s.works.push({ cover: byte(20), broke: [byte(50), byte(50)] }); for (let i = 0; i < heaps; i++) s.heaps.push(byte(50));
  for (let i = 0; i < cones; i++) if (v.getUint8(o + (i >> 3)) & (1 << (i & 7))) s.wreck.push(i); o += (cones + 7) >> 3;
  for (let i = 0; i < rigs; i++) {
    const keys = v.getUint8(o + 18), rank = v.getUint8(o + 21), tied = v.getUint16(o + 30), mask = v.getUint8(o + 32), held = v.getUint8(o + 33);
    const b = { x: v.getFloat32(o), y: v.getFloat32(o + 4), a: v.getInt16(o + 8) / 10000, vx: v.getInt16(o + 10) / 20, vy: v.getInt16(o + 12) / 20, w: v.getInt16(o + 14) / 1000, st: v.getInt8(o + 16) / 120, f: v.getInt16(o + 34) / 20, input: { gas: !!(keys & 1), brake: !!(keys & 2), steer: v.getInt8(o + 17) / 120, act: !!(keys & 16), horn: !!(keys & 32) },
      boost: v.getUint8(o + 19) / 200, place: v.getUint8(o + 20), rank: rank || undefined, done: null, run: v.getFloat32(o + 22), cool: v.getUint8(o + 26) / 100, safe: v.getUint8(o + 27) / 50, flight: v.getUint8(o + 28) / 100, pace: v.getUint8(o + 29) / 200, load: tied & 4096 ? 1 : 0, walk: !!(tied & 8192), scrape: !!(tied & 16384), ramp: !!(tied & 32768), hold: HOLD.map((k, j) => [k, ((tied >> (j * 3)) & 7) - 1]), fx: {}, free: [] };
    o += RIG; FX.forEach((k, j) => { b.fx[k] = mask & (1 << j) ? byte(100) : 0; }); for (let j = 0; j < works; j++) b.free.push(held & (1 << j) ? byte(100) : 0); if (rank) { b.done = v.getFloat32(o); b.fx.ghost = 1e9; o += 4; } s.rigs.push(b);
  }
  for (let i = 0; i < rubble; i++) { const age = v.getUint8(o + 7) / 10; s.rubble.push({ id: v.getUint16(o), x: v.getInt16(o + 2), y: v.getInt16(o + 4), by: v.getUint8(o + 6), born: s.at - age, until: s.at - age + HURL.life }); o += 8; }
  for (let i = 0; i < lumps; i++) { const [x0, y0, x, y, off] = [0, 2, 4, 6, 8].map((k) => v.getInt16(o + k)), t0 = s.at - v.getUint8(o + 15) / 200; s.lumps.push({ x0, y0, x, y, off, s: v.getUint16(o + 10), id: v.getUint16(o + 12), by: v.getUint8(o + 14), t0, t1: t0 + v.getUint8(o + 16) / 200 }); o += 17; }
  return { s, end: o };
}
