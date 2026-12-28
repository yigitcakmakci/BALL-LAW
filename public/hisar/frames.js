// Hisar Nöbeti karelerinin ağ biçimi. İlk bayt wire.js ile ortaktır: 1 duran kare, 48 (16 ve 32 birlikte) kuşatma karesi.
// Bir asker 4 bayttır: x 12, y 11, yön 6 bit; son ikisi "şimdi vurdu" ve "şimdi yara aldı". Karanlıktaki düşmanın yalnız meşalelerinin yeri gider.
import { TROOPS } from './siege.js';

export const SIEGE = 48;
const TYPES = Object.keys(TROOPS), MODES = ['hold', 'muster', 'march', 'rout', 'gone'];
const HEAD = 20, GATE = 8, UNIT = 7, SPOT = 4, MAN = 4, SHOT = 13, POOL = 6, TAU = Math.PI * 2;
const clip = (v, lo, hi) => Math.max(lo, Math.min(hi, Math.round(v))), u8 = (v) => clip(v, 0, 255), pos = (v) => clip(v * 10, -32767, 32767);
const bits = (list) => list.reduce((a, on, i) => a | (on ? 1 << i : 0), 0), angle = (a, n) => ((Math.round((a / TAU) * n) % n) + n) % n;

export function encodeSiege(s) {
  const size = HEAD + s.gates.length * GATE + s.shots.length * SHOT + s.pools.length * POOL + s.units.reduce((a, u) => a + UNIT + (u.to ? SPOT : 0) + u.lights.length * SPOT + (u.hidden ? 0 : 4 + u.men.length * MAN), 0);
  const buf = new Uint8Array(size), v = new DataView(buf.buffer);
  v.setUint8(0, SIEGE | (s.still ? 1 : 0)); v.setUint8(1, s.tour); v.setUint32(2, s.n);
  v.setUint8(6, s.watch | (bits([s.fight, s.retreat, s.over, s.over?.won, s.over?.last]) << 3)); v.setUint16(7, clip(s.clock * 100, 0, 65535)); v.setUint16(9, clip(s.hour * 65535, 0, 65535));
  v.setUint8(11, u8(s.day * 255)); v.setUint8(12, u8(s.flag * 255)); v.setUint8(13, u8(s.near[0])); v.setUint8(14, u8(s.near[1]));
  v.setUint8(15, s.gates.length); v.setUint16(16, s.units.length); v.setUint8(18, s.shots.length); v.setUint8(19, s.pools.length);
  let o = HEAD;
  for (const g of s.gates) { [bits([g.open, g.broken]), g.hp > 0 ? Math.max(1, (g.hp / g.max) * 255) : 0, g.max / 4, g.k * 255, g.pot.load * 255, g.pot.r, g.lamp / 4, g.bell * 25].forEach((n, i) => v.setUint8(o + i, u8(i === 4 ? Math.floor(n) : n))); o += GATE; } // kaynamamış kazan hazır görünmesin
  const spot = ([x, y]) => { v.setInt16(o, clip(x, -9999, 9999)); v.setInt16(o + 2, clip(y, -9999, 9999)); o += SPOT; };
  for (const u of s.units) {
    v.setUint16(o, u.id); v.setUint8(o + 2, TYPES.indexOf(u.type) | (bits([u.side, u.wall, u.busy, u.fight]) << 4)); v.setUint8(o + 3, MODES.indexOf(u.mode) | (bits([u.hidden, u.shaky, u.haste, u.ice, u.rage]) << 3));
    v.setUint8(o + 4, u.owner | (u.to ? 16 : 0) | (u.lights.length << 5)); v.setUint8(o + 5, clip(u.live, 0, 31)); v.setUint8(o + 6, angle(u.a, 256)); o += UNIT;
    if (u.to) spot(u.to); u.lights.forEach(spot);
    if (u.hidden) continue;
    v.setUint32(o, u.men.reduce((a, m) => a | (1 << m.i), 0) >>> 0); o += 4;
    for (const m of u.men) { v.setUint32(o, (clip((m.x + 100) * 1.93, 0, 4095) * 2 ** 20 + clip((m.y + 60) * 1.7, 0, 2047) * 2 ** 9 + angle(m.a, 64) * 4 + (m.swing ? 2 : 0) + (m.hurt ? 1 : 0)) >>> 0); o += MAN; }
  }
  for (const q of s.shots) {
    v.setUint16(o, q.key); v.setUint8(o + 2, bits([q.side, q.blast]) | (q.owner << 2)); [q.x0, q.y0, q.x, q.y].forEach((n, i) => v.setInt16(o + 3 + i * 2, pos(n)));
    v.setUint8(o + 11, u8(q.t * 100)); v.setUint8(o + 12, u8(q.time * 100)); o += SHOT;
  }
  for (const p of s.pools) { v.setInt16(o, clip(p.x, -9999, 9999)); v.setInt16(o + 2, clip(p.y, -9999, 9999)); v.setUint8(o + 4, u8(p.r)); v.setUint8(o + 5, u8(p.t * 40)); o += POOL; }
  return buf;
}

// Kareyi ve olayların başladığı yeri döndürür
export function decodeSiege(v) {
  const a = v.getUint8(6), f = a >> 3, count = [v.getUint8(15), v.getUint16(16), v.getUint8(18), v.getUint8(19)];
  const s = { t: 's', siege: true, tour: v.getUint8(1), n: v.getUint32(2), watch: a & 7, fight: !!(f & 1), retreat: !!(f & 2), over: f & 4 ? { won: !!(f & 8), last: !!(f & 16) } : null, clock: v.getUint16(7) / 100, hour: v.getUint16(9) / 65535, day: v.getUint8(11) / 255, flag: v.getUint8(12) / 255, near: [v.getUint8(13), v.getUint8(14)], gates: [], units: [], shots: [], pools: [], e: [] };
  if (v.getUint8(0) & 1) s.still = true;
  let o = HEAD;
  const at = (k) => v.getUint8(o + k), at10 = (k) => v.getInt16(o + k) / 10, spot = () => { const p = [v.getInt16(o), v.getInt16(o + 2)]; o += SPOT; return p; };
  for (let i = 0; i < count[0]; i++, o += GATE) { const max = at(2) * 4; s.gates.push({ i, open: !!(at(0) & 1), broken: !!(at(0) & 2), hp: (at(1) / 255) * max, max, k: at(3) / 255, pot: { load: at(4) / 255, r: at(5) }, lamp: at(6) * 4, bell: at(7) / 25 }); }
  for (let i = 0; i < count[1]; i++) {
    const b = at(2), m = at(3), c = at(4), q = b >> 4, w = m >> 3, u = { id: v.getUint16(o), type: TYPES[b & 15], side: q & 1, wall: !!(q & 2), busy: !!(q & 4), fight: !!(q & 8), mode: MODES[m & 7], hidden: !!(w & 1), shaky: !!(w & 2), haste: !!(w & 4), ice: !!(w & 8), rage: !!(w & 16), owner: c & 15, live: at(5) & 31, a: (at(6) / 256) * TAU, to: null, lights: [], men: [] };
    o += UNIT; if (c & 16) u.to = spot(); for (let k = c >> 5; k > 0; k--) u.lights.push(spot());
    if (!u.hidden) { const mask = v.getUint32(o); o += 4; for (let k = 0; k < 32; k++) if (mask & (1 << k)) { const n = v.getUint32(o); o += MAN; u.men.push({ i: k, x: (n >>> 20) / 1.93 - 100, y: ((n >>> 9) & 2047) / 1.7 - 60, a: (((n >> 2) & 63) / 64) * TAU, swing: !!(n & 2), hurt: !!(n & 1) }); } }
    u.n = Math.max(u.live, TROOPS[u.type].n); s.units.push(u);
  }
  for (let i = 0; i < count[2]; i++, o += SHOT) { const q = at(2); s.shots.push({ key: v.getUint16(o), side: q & 1, blast: q & 2 ? 1 : 0, owner: q >> 2, x0: at10(3), y0: at10(5), x: at10(7), y: at10(9), t: at(11) / 100, time: at(12) / 100 }); }
  for (let i = 0; i < count[3]; i++, o += POOL) s.pools.push({ x: v.getInt16(o), y: v.getInt16(o + 2), r: at(4), t: at(5) / 40 });
  return { s, end: o };
}
