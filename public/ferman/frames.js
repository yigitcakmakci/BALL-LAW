// FERMAN karelerinin ağ biçimi. İlk bayt wire.js ile ortaktır: 1 duran kare, 4 FERMAN karesi, 8 savaş bitti.
// Bir asker 4 bayttır: x 12, y 11, yön 6 bit; son ikisi "şimdi vurdu" ve "şimdi yara aldı".
import { TROOPS } from './war.js';

const TYPES = Object.keys(TROOPS), MODES = ['hold', 'wait', 'march', 'rout', 'gone'];
const HEAD = 16, UNIT = 16, MAN = 4, COURIER = 7, SHOT = 13, WALL = 7, BRIDGE = 7, TAU = Math.PI * 2;
const clip = (v, lo, hi) => Math.max(lo, Math.min(hi, Math.round(v)));
const u8 = (v) => clip(v, 0, 255), pos = (v) => clip(v * 10, -32767, 32767);
const bits = (list) => list.reduce((a, on, i) => a | (on ? 1 << i : 0), 0);
const angle = (a, n) => ((Math.round((a / TAU) * n) % n) + n) % n;

export function encodeWar(s) {
  const men = s.units.reduce((a, u) => a + u.men.length, 0);
  const buf = new Uint8Array(HEAD + s.units.length * UNIT + men * MAN + s.couriers.length * COURIER + s.shots.length * SHOT + s.walls.length * WALL + s.bridges.length * BRIDGE);
  const v = new DataView(buf.buffer);
  v.setUint8(0, (s.still ? 1 : 0) | 4 | (s.open ? 8 : 0));
  v.setUint32(1, s.n); v.setUint8(5, s.tour); v.setUint8(6, s.holder + 1);
  v.setUint16(7, clip(s.hold[0] * 100, 0, 65535)); v.setUint16(9, clip(s.hold[1] * 100, 0, 65535));
  [s.units, s.couriers, s.shots, s.walls, s.bridges].forEach((l, i) => v.setUint8(11 + i, l.length));
  let o = HEAD;
  for (const u of s.units) {
    v.setUint8(o, u.id); v.setUint16(o + 1, u.owner);
    v.setUint8(o + 3, TYPES.indexOf(u.type) | (u.side << 4) | (u.home << 5) | (u.rank << 6));
    v.setUint8(o + 4, MODES.indexOf(u.mode) | (bits([u.fight, u.hidden, u.hot, u.busy]) << 3));
    v.setUint8(o + 5, bits([u.haste, u.ice, u.rage, u.veil, u.drum, u.shaky, u.oath])); v.setUint8(o + 15, u8((u.fee ?? 0) / 10));
    v.setUint8(o + 6, u8(u.n)); v.setUint8(o + 7, u8(u.morale)); v.setUint8(o + 8, u8(Math.ceil(u.wait))); v.setUint8(o + 9, u8(u.left)); v.setUint8(o + 10, u8(u.live));
    v.setUint32(o + 11, u.men.reduce((a, m) => a | (1 << m.i), 0) >>> 0);
    o += UNIT;
    for (const m of u.men) { v.setUint32(o, ((clip((m.x + 100) * 2.2, 0, 4095) * 2 ** 20) + clip((m.y + 20) * 2.1, 0, 2047) * 2 ** 9 + angle(m.a, 64) * 4 + (m.swing ? 2 : 0) + (m.hurt ? 1 : 0)) >>> 0); o += MAN; }
  }
  for (const c of s.couriers) { v.setUint8(o, c.key); v.setUint8(o + 1, c.id); v.setUint8(o + 2, c.side | (c.purse ? 2 : 0) | (c.oath ? 4 : 0)); v.setInt16(o + 3, pos(c.x)); v.setInt16(o + 5, pos(c.y)); o += COURIER; }
  for (const q of s.shots) {
    v.setUint16(o, q.key); v.setUint8(o + 2, q.side | (q.blast ? 2 : 0));
    [q.x0, q.y0, q.x, q.y].forEach((n, i) => v.setInt16(o + 3 + i * 2, pos(n)));
    v.setUint8(o + 11, u8(q.t * 100)); v.setUint8(o + 12, u8(q.time * 100)); o += SHOT;
  }
  for (const w of s.walls) { v.setUint8(o, w.side); v.setInt16(o + 1, pos(w.x)); v.setInt16(o + 3, pos(w.y)); v.setUint16(o + 5, angle(w.a, 65536)); o += WALL; }
  for (const b of s.bridges) { v.setInt16(o, pos(b.x)); v.setInt16(o + 2, pos(b.y)); v.setUint16(o + 4, angle(b.a, 65536)); v.setUint8(o + 6, u8(b.len)); o += BRIDGE; }
  return buf;
}

// Kareyi ve olayların başladığı yeri döndürür
export function decodeWar(v) {
  const s = { t: 's', war: true, open: !!(v.getUint8(0) & 8), n: v.getUint32(1), tour: v.getUint8(5), holder: v.getUint8(6) - 1, hold: [v.getUint16(7) / 100, v.getUint16(9) / 100], units: [], couriers: [], shots: [], walls: [], bridges: [], e: [] };
  if (v.getUint8(0) & 1) s.still = true;
  const [units, couriers, shots, walls, bridges] = [0, 1, 2, 3, 4].map((i) => v.getUint8(11 + i)), at = (o) => v.getInt16(o) / 10, turn = (o) => (v.getUint16(o) / 65536) * TAU;
  let o = HEAD;
  for (let i = 0; i < units; i++) {
    const a = v.getUint8(o + 3), b = v.getUint8(o + 4) >> 3, c = v.getUint8(o + 5), mask = v.getUint32(o + 11);
    const u = {
      id: v.getUint8(o), owner: v.getUint16(o + 1), type: TYPES[a & 15], side: (a >> 4) & 1, home: (a >> 5) & 1, rank: a >> 6, mode: MODES[v.getUint8(o + 4) & 7],
      fight: !!(b & 1), hidden: !!(b & 2), hot: !!(b & 4), busy: !!(b & 8), haste: !!(c & 1), ice: !!(c & 2), rage: !!(c & 4), veil: !!(c & 8), drum: !!(c & 16), shaky: !!(c & 32), oath: !!(c & 64), fee: v.getUint8(o + 15) * 10,
      n: v.getUint8(o + 6), morale: v.getUint8(o + 7), wait: v.getUint8(o + 8), left: v.getUint8(o + 9), live: v.getUint8(o + 10), men: [],
    };
    o += UNIT;
    for (let k = 0; k < 32; k++) if (mask & (1 << k)) {
      const m = v.getUint32(o); o += MAN;
      u.men.push({ i: k, x: (m >>> 20) / 2.2 - 100, y: ((m >>> 9) & 2047) / 2.1 - 20, a: (((m >> 2) & 63) / 64) * TAU, swing: !!(m & 2), hurt: !!(m & 1) });
    }
    s.units.push(u);
  }
  for (let i = 0; i < couriers; i++, o += COURIER) s.couriers.push({ key: v.getUint8(o), id: v.getUint8(o + 1), side: v.getUint8(o + 2) & 1, purse: !!(v.getUint8(o + 2) & 2), oath: !!(v.getUint8(o + 2) & 4), x: at(o + 3), y: at(o + 5) });
  for (let i = 0; i < shots; i++, o += SHOT) { const f = v.getUint8(o + 2); s.shots.push({ key: v.getUint16(o), side: f & 1, blast: f & 2 ? 1 : 0, x0: at(o + 3), y0: at(o + 5), x: at(o + 7), y: at(o + 9), t: v.getUint8(o + 11) / 100, time: v.getUint8(o + 12) / 100 }); }
  for (let i = 0; i < walls; i++, o += WALL) s.walls.push({ side: v.getUint8(o), x: at(o + 1), y: at(o + 3), a: turn(o + 5), len: 150 });
  for (let i = 0; i < bridges; i++, o += BRIDGE) s.bridges.push({ x: at(o), y: at(o + 2), a: turn(o + 4), len: v.getUint8(o + 6), w: 58, made: 0 });
  return { s, end: o };
}
