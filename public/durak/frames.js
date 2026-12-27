// Yarış karesinin ağ biçimi: bütün dolmuşlar ve izlenen dolmuşun çevresindeki trafik. Olaylar sona JSON olarak eklenir (wire.js).
import { EFFECTS } from './bus.js';
const { round, max, min, abs, atan2, sin, cos } = Math;
const HEAD = 18, fit = (v, k, top) => max(-top, min(top, round((v || 0) * k))), turn = (a) => round(atan2(sin(a), cos(a)) * 10000);
const MODES = ['lane', 'loose', 'wreck', 'cross'];

// Tuşlar tek sayıda gider. Son dört bit direksiyonun ne kadar kırılmadığıdır; tuşla sonuna kadar kırılır ve sıfır kalır
export const KEY_BITS = 1023;
export const packKeys = (k) => { const turn = round(min(1, abs(k.steer || 0)) * 15); return (k.gas ? 1 : 0) | (k.brake ? 2 : 0) | (turn && ((k.steer < 0 ? 4 : 8) | ((15 - turn) << 6))) | (k.boost ? 16 : 0) | (k.horn ? 32 : 0); };
export const openKeys = (n) => ({ gas: !!(n & 1), brake: !!(n & 2), steer: n & 12 ? ((n & 4 ? -1 : 1) * (15 - ((n >> 6) & 15))) / 15 : 0, boost: !!(n & 16), horn: !!(n & 32) });

// s: { tour, n, t, still, eye: izlenen dolmuşun sırası, ack: işlenen son girdi, buses, cars }
export function encodeTrip(s) {
  const buf = new Uint8Array(HEAD + s.buses.length * (28 + EFFECTS.length + 4) + s.cars.length * 22), v = new DataView(buf.buffer);
  v.setUint8(0, 32 | (s.still ? 1 : 0)); v.setUint8(1, s.tour); v.setUint32(2, s.n); v.setFloat32(6, s.t); v.setUint32(10, s.ack); v.setUint8(14, s.eye); v.setUint8(15, s.buses.length); v.setUint16(16, s.cars.length);
  let o = HEAD;
  for (const b of s.buses) {
    let mask = 0; EFFECTS.forEach((k, i) => { if (b.fx[k] > 0) mask |= 1 << i; });
    v.setFloat32(o, b.x); v.setFloat32(o + 4, b.y); v.setInt16(o + 8, turn(b.a)); v.setInt16(o + 10, fit(b.vx, 20, 32767)); v.setInt16(o + 12, fit(b.vy, 20, 32767)); v.setInt16(o + 14, fit(b.w, 1000, 32767));
    v.setInt8(o + 16, fit(b.st, 120, 120)); v.setInt8(o + 17, fit(b.input.steer, 120, 120)); v.setUint8(o + 18, packKeys({ ...b.input, steer: 0 }) | (b.door ? 64 : 0) | (b.whirl < 0 ? 128 : 0));
    v.setUint8(o + 19, fit(max(0, b.boost), 150, 255)); v.setUint8(o + 20, fit(b.tank, 80, 255)); v.setUint8(o + 21, b.place); v.setUint8(o + 22, b.done === null ? 0 : b.rank); v.setUint16(o + 23, b.cash); v.setUint16(o + 25, mask); o += 27;
    EFFECTS.forEach((k, i) => { if (mask & (1 << i)) v.setUint8(o++, max(1, fit(b.fx[k], 20, 255))); });
    if (b.done !== null) { v.setFloat32(o, b.done); o += 4; }
  }
  for (const c of s.cars) {
    const m = MODES.indexOf(c.mode); v.setUint16(o, c.id | (m << 12)); o += 2;
    if (!m) { v.setFloat32(o, c.s); v.setInt16(o + 4, fit(c.off, 20, 32767)); v.setUint16(o + 6, fit(max(0, c.v), 50, 65535)); v.setInt8(o + 8, fit(c.da, 40, 127)); v.setUint8(o + 9, c.lane | (fit(max(0, c.aside), 20, 60) << 2)); o += 10; } else {
      v.setFloat32(o, c.x); v.setFloat32(o + 4, c.y); v.setInt16(o + 8, turn(c.a)); v.setInt16(o + 10, fit(c.vx, 20, 32767)); v.setInt16(o + 12, fit(c.vy, 20, 32767)); v.setInt8(o + 14, fit(c.w, 12, 127)); v.setUint8(o + 15, fit(c.calm, 100, 255)); o += 16;
    }
  }
  return buf.subarray(0, o);
}

export function decodeTrip(v) {
  const s = { t: 's', trip: true, still: !!(v.getUint8(0) & 1), tour: v.getUint8(1), n: v.getUint32(2), at: v.getFloat32(6), ack: v.getUint32(10), eye: v.getUint8(14), buses: [], cars: [] };
  let o = HEAD;
  for (let i = v.getUint8(15); i > 0; i--) {
    const bits = v.getUint8(o + 18), rank = v.getUint8(o + 22), mask = v.getUint16(o + 25), input = openKeys(bits & 51); input.steer = v.getInt8(o + 17) / 120;
    const b = { x: v.getFloat32(o), y: v.getFloat32(o + 4), a: v.getInt16(o + 8) / 10000, vx: v.getInt16(o + 10) / 20, vy: v.getInt16(o + 12) / 20, w: v.getInt16(o + 14) / 1000, st: v.getInt8(o + 16) / 120, input, door: !!(bits & 64), whirl: bits & 128 ? -1 : 1, boost: v.getUint8(o + 19) / 150, tank: v.getUint8(o + 20) / 80, place: v.getUint8(o + 21), rank: rank || undefined, cash: v.getUint16(o + 23), done: null, fx: {} };
    o += 27; EFFECTS.forEach((k, j) => { b.fx[k] = mask & (1 << j) ? v.getUint8(o++) / 20 : 0; }); if (rank) { b.done = v.getFloat32(o); o += 4; } s.buses.push(b);
  }
  for (let i = v.getUint16(16); i > 0; i--) {
    const h = v.getUint16(o), c = { id: h & 4095, mode: MODES[h >> 12] }; o += 2;
    if (c.mode === 'lane') { const l = v.getUint8(o + 9); Object.assign(c, { s: v.getFloat32(o), off: v.getInt16(o + 4) / 20, v: v.getUint16(o + 6) / 50, da: v.getInt8(o + 8) / 40, lane: l & 3, aside: (l >> 2) / 20 }); o += 10; } else { Object.assign(c, { x: v.getFloat32(o), y: v.getFloat32(o + 4), a: v.getInt16(o + 8) / 10000, vx: v.getInt16(o + 10) / 20, vy: v.getInt16(o + 12) / 20, w: v.getInt8(o + 14) / 12, calm: v.getUint8(o + 15) / 100 }); o += 16; }
    s.cars.push(c);
  }
  return { s, end: o };
}
