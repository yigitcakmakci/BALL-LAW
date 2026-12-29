// Çevirme'nin ağ karesi: bütün araçlar, bekleyenler, kurulu çevirmeler, devrilen eşya. Gecenin sürmesi için gereken her şey
// karenin içindedir; kaybolan kareyi sonraki bütünüyle düzeltir. Olaylar sona JSON olarak eklenir (wire.js).
import { packKeys } from '../durak/frames.js';
import { FX } from './chase.js';
const { round, max, min, atan2, sin, cos } = Math;
export const CHASE = 96; // karenin ilk baytı
const HEAD = 20, RIDE = 31, fit = (v, k, top) => max(-top, min(top, round((v || 0) * k))), left = (v, k) => fit(max(0, v || 0), k, 255), turn = (a) => round(atan2(sin(a), cos(a)) * 10000);

// s: { tour, n, t, still, ack: işlenen son girdi, eye: izlenen aracın sırası, rides, cars, stops, gates, wreck, things: eşya sayısı }
export function encodeNight(s) {
  const { t, rides, cars, stops, gates } = s, bits = (s.things + 7) >> 3, buf = new Uint8Array(HEAD + stops.length * 8 + bits + gates.length * 9 + rides.length * (RIDE + FX.length + 10) + cars.length * 15), v = new DataView(buf.buffer);
  v.setUint8(0, CHASE | (s.still ? 1 : 0)); v.setUint8(1, s.tour); v.setUint32(2, s.n); v.setFloat32(6, t); v.setUint32(10, s.ack); v.setUint8(14, s.eye);
  [rides.length, cars.length, stops.length, gates.length, s.things].forEach((n, i) => v.setUint8(15 + i, n)); let o = HEAD;
  for (const q of stops) { v.setUint8(o++, q.to | (q.folk.length << 4)); for (const skin of q.folk) v.setUint8(o++, skin); }
  for (const id of s.wreck) buf[o + (id >> 3)] |= 1 << (id & 7); o += bits;
  for (const g of gates) { v.setUint8(o, g.id & 255); v.setInt16(o + 1, round(g.x)); v.setInt16(o + 3, round(g.y)); v.setInt16(o + 5, turn(g.a)); v.setUint8(o + 7, round(g.half)); v.setUint8(o + 8, left(g.until - t, 10)); o += 9; }
  for (const b of rides) {
    const { fx, riders } = b; let mask = 0; FX.forEach((k, i) => { if (fx[k] > 0) mask |= 1 << i; });
    v.setFloat32(o, b.x); v.setFloat32(o + 4, b.y); v.setInt16(o + 8, turn(b.a)); v.setInt16(o + 10, fit(b.vx, 20, 32767)); v.setInt16(o + 12, fit(b.vy, 20, 32767)); v.setInt16(o + 14, fit(b.w, 1000, 32767));
    v.setInt8(o + 16, fit(b.st, 120, 120)); v.setInt8(o + 17, fit(b.input.steer, 120, 120)); v.setUint8(o + 18, packKeys({ ...b.input, steer: 0 }) | (b.scrape ? 64 : 0) | (b.close ? 128 : 0));
    v.setUint8(o + 19, left(b.ring, 255)); v.setUint8(o + 20, left(b.duck, 80)); v.setUint8(o + 21, left((b.cop ? b.gateAt : b.duckAt) - t, 20)); v.setUint8(o + 22, left(b.safe - t, 25));
    v.setUint16(o + 23, b.cash); v.setUint8(o + 25, b.cop ? b.tally.fined : b.tally.caught); v.setUint16(o + 26, mask); v.setInt16(o + 28, fit(b.f, 20, 32767)); v.setUint8(o + 30, riders.length); o += RIDE;
    for (const r of riders) v.setUint8(o++, r.skin | (r.to << 5));
    FX.forEach((k, i) => { if (mask & (1 << i)) v.setUint8(o++, max(1, left(fx[k], 20))); });
  }
  for (const c of cars) {
    const lane = c.mode === 'lane'; v.setUint8(o++, c.id | (lane ? 0 : 128));
    if (lane) { v.setUint16(o, round(c.s * 4)); v.setInt8(o + 2, fit(c.off, 2, 127)); v.setUint8(o + 3, left(c.v, 1)); v.setInt8(o + 4, fit(c.da, 80, 127)); v.setUint8(o + 5, left(c.aside, 50)); v.setUint8(o + 6, left(c.bold, 100)); o += 7; }
    else { v.setInt16(o, round(c.x * 4)); v.setInt16(o + 2, round(c.y * 4)); v.setInt16(o + 4, turn(c.a)); v.setInt16(o + 6, fit(c.vx, 20, 32767)); v.setInt16(o + 8, fit(c.vy, 20, 32767)); v.setInt8(o + 10, fit(c.w, 12, 127)); v.setUint8(o + 11, left(c.calm, 100)); o += 12; }
  }
  return buf.subarray(0, o);
}

export function decodeNight(v) {
  const s = { t: 's', chase: true, still: !!(v.getUint8(0) & 1), tour: v.getUint8(1), n: v.getUint32(2), at: v.getFloat32(6), ack: v.getUint32(10), eye: v.getUint8(14), stops: [], wreck: [], gates: [], rides: [], cars: [] };
  const [rides, cars, stops, gates, things] = Array.from({ length: 5 }, (_, i) => v.getUint8(15 + i)); let o = HEAD;
  for (let i = 0; i < stops; i++) { const h = v.getUint8(o++), folk = []; for (let k = h >> 4; k > 0; k--) folk.push(v.getUint8(o++)); s.stops.push({ to: h & 15, folk }); }
  for (let i = 0; i < things; i++) if (v.getUint8(o + (i >> 3)) & (1 << (i & 7))) s.wreck.push(i); o += (things + 7) >> 3;
  for (let i = 0; i < gates; i++) { s.gates.push({ id: v.getUint8(o), x: v.getInt16(o + 1), y: v.getInt16(o + 3), a: v.getInt16(o + 5) / 10000, half: v.getUint8(o + 7), until: s.at + v.getUint8(o + 8) / 10 }); o += 9; }
  for (let i = 0; i < rides; i++) {
    const keys = v.getUint8(o + 18), mask = v.getUint16(o + 26), b = { x: v.getFloat32(o), y: v.getFloat32(o + 4), a: v.getInt16(o + 8) / 10000, vx: v.getInt16(o + 10) / 20, vy: v.getInt16(o + 12) / 20, w: v.getInt16(o + 14) / 1000, st: v.getInt8(o + 16) / 120, input: { gas: !!(keys & 1), brake: !!(keys & 2), steer: v.getInt8(o + 17) / 120, boost: !!(keys & 16), horn: !!(keys & 32) }, scrape: !!(keys & 64), close: !!(keys & 128), ring: v.getUint8(o + 19) / 255, duck: v.getUint8(o + 20) / 80, rest: v.getUint8(o + 21) / 20, safe: v.getUint8(o + 22) / 25, cash: v.getUint16(o + 23), fined: v.getUint8(o + 25), f: v.getInt16(o + 28) / 20, riders: [], fx: {} };
    const n = v.getUint8(o + 30); o += RIDE; for (let k = 0; k < n; k++) { const r = v.getUint8(o++); b.riders.push({ skin: r & 31, to: r >> 5 }); }
    FX.forEach((k, j) => { b.fx[k] = mask & (1 << j) ? v.getUint8(o++) / 20 : 0; }); s.rides.push(b);
  }
  for (let i = 0; i < cars; i++) {
    const h = v.getUint8(o++), c = { id: h & 127, mode: h & 128 ? 'loose' : 'lane' };
    if (h & 128) { Object.assign(c, { x: v.getInt16(o) / 4, y: v.getInt16(o + 2) / 4, a: v.getInt16(o + 4) / 10000, vx: v.getInt16(o + 6) / 20, vy: v.getInt16(o + 8) / 20, w: v.getInt8(o + 10) / 12, calm: v.getUint8(o + 11) / 100 }); o += 12; }
    else { Object.assign(c, { s: v.getUint16(o) / 4, off: v.getInt8(o + 2) / 2, v: v.getUint8(o + 3), da: v.getInt8(o + 4) / 80, aside: v.getUint8(o + 5) / 50, bold: v.getUint8(o + 6) / 100 }); o += 7; }
    s.cars.push(c);
  }
  return { s, end: o };
}
