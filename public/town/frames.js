// Mahalle karelerinin ağ biçimi. İlk bayt wire.js ile ortaktır: 16 mahalle karesi. Olayları sona wire.js ekler.
// Saniyede 30 kare gider: sekiz kişiyle 170 bayt kadar.
import { SIP } from './rules.js';

const HEAD = 29, PLAYER = 12, CAT = 5, CLERK = 4;
const PHASES = [null, 'come', 'wait', 'suck', 'go'], ARMS = ['wait', 'ready', 'go', 'done'], MOODS = ['sit', 'walk', 'follow', 'run'];
const TAU = Math.PI * 2, COOL = 1.1;
const u8 = (v) => Math.max(0, Math.min(255, Math.round(v)));
const pos = (v) => Math.max(-32767, Math.min(32767, Math.round(v * 8))); // mahalle 4000 birim: sekizde bir hassasiyet

// s: Hall.snapshot() + tour
export function encodeTown(s) {
  const buf = new Uint8Array(HEAD + s.p.length * PLAYER + s.cats.length * CAT + s.clerks.length * CLERK + s.chain.length * 2), v = new DataView(buf.buffer);
  v.setUint8(0, 16);
  v.setUint32(1, s.n);
  v.setUint8(5, s.tour);
  v.setUint16(6, Math.floor(s.clock * 65535));
  [s.p.length, s.cats.length, s.clerks.length, s.chain.length].forEach((n, i) => v.setUint8(8 + i, n));
  v.setUint8(12, s.bus ? PHASES.indexOf(s.bus.phase) : 0);
  if (s.bus) { v.setInt16(13, pos(s.bus.x)); v.setUint8(15, u8(s.bus.left * 16)); }
  v.setInt16(16, pos(s.ball.x)); v.setInt16(18, pos(s.ball.y)); v.setUint8(20, u8(s.ball.drop * 100));
  v.setUint8(21, ARMS.indexOf(s.arm.phase)); v.setInt8(22, Math.round(Math.max(-1, Math.min(1, s.arm.pos)) * 127)); v.setUint8(23, u8(s.arm.t * 8));
  s.arm.seats.forEach((id, i) => v.setUint16(24 + i * 2, id ?? 0));
  v.setUint8(28, s.poll > 0 ? Math.max(1, u8(s.poll * 10)) : 0); // meydandaki oylamadan kalan
  let o = HEAD;
  for (const p of s.p) {
    const on = p.on === 'tea' ? 1 : p.on ? 2 + Number(p.on.slice(3)) : 0;
    v.setUint16(o, p.id); v.setInt16(o + 2, pos(p.x)); v.setInt16(o + 4, pos(p.y));
    v.setUint8(o + 6, Math.round(((Math.atan2(p.fy, p.fx) + TAU) % TAU) / TAU * 255));
    v.setUint8(o + 7, (p.alive ? 1 : 0) | (p.aboard ? 2 : 0) | (p.fly ? 4 : 0) | (p.boost > 0 ? 8 : 0) | (p.ice > 0 ? 16 : 0) | (p.dashT > 0 ? 32 : 0) | (p.wet > 0 ? 64 : 0) | (p.fly?.turn > 0 ? 128 : 0));
    v.setUint8(o + 8, ((p.tool === null ? 0 : p.tool + 1) << 4) | on);
    v.setUint8(o + 9, p.tea > 0 ? Math.max(1, u8((p.tea / SIP) * 255)) : 0);
    v.setUint8(o + 10, u8((p.dashCd / COOL) * 255));
    v.setUint8(o + 11, p.fly ? u8((p.fly.t / p.fly.life) * 255) : 0);
    o += PLAYER;
  }
  for (const c of s.cats) { v.setInt16(o, pos(c.x)); v.setInt16(o + 2, pos(c.y)); v.setUint8(o + 4, MOODS.indexOf(c.mood)); o += CAT; }
  for (const m of s.clerks) { v.setInt16(o, pos(m.x)); v.setInt16(o + 2, pos(m.y)); o += CLERK; }
  for (const id of s.chain) { v.setUint16(o, id); o += 2; }
  return buf;
}

// Kareyi ve olayların başladığı yeri döndürür
export function decodeTown(v) {
  const at = (o) => v.getInt16(o) / 8, [p, cats, clerks, chain] = [0, 1, 2, 3].map((i) => v.getUint8(8 + i)), phase = PHASES[v.getUint8(12)], seat = (i) => v.getUint16(24 + i * 2) || null;
  const s = {
    t: 's', town: true, n: v.getUint32(1), tour: v.getUint8(5), clock: v.getUint16(6) / 65535,
    poll: v.getUint8(28) / 10, bus: phase ? { phase, x: at(13), left: v.getUint8(15) / 16 } : null, ball: { x: at(16), y: at(18), drop: v.getUint8(20) / 100 },
    arm: { phase: ARMS[v.getUint8(21)], pos: v.getInt8(22) / 127, t: v.getUint8(23) / 8, seats: [seat(0), seat(1)] }, p: [], cats: [], clerks: [], chain: [], e: [],
  };
  let o = HEAD;
  for (let i = 0; i < p; i++, o += PLAYER) {
    const id = v.getUint16(o), a = (v.getUint8(o + 6) / 255) * TAU, f = v.getUint8(o + 7), kit = v.getUint8(o + 8), on = kit & 15, n = s.arm.seats.indexOf(id);
    s.p.push({
      id, x: at(o + 2), y: at(o + 4), fx: Math.cos(a), fy: Math.sin(a), alive: !!(f & 1), aboard: !!(f & 2), boost: f & 8 ? 1 : 0, ice: f & 16 ? 1 : 0, dashT: f & 32 ? 1 : 0, wet: f & 64 ? 1 : 0,
      tool: kit >> 4 ? (kit >> 4) - 1 : null, on: on === 0 ? null : on === 1 ? 'tea' : `can${on - 2}`, seat: n < 0 ? null : n,
      tea: (v.getUint8(o + 9) / 255) * SIP, dashCd: (v.getUint8(o + 10) / 255) * COOL, fly: f & 4 ? { k: v.getUint8(o + 11) / 255, turn: f & 128 ? 1 : -1 } : null,
    });
  }
  for (let i = 0; i < cats; i++, o += CAT) s.cats.push({ x: at(o), y: at(o + 2), mood: MOODS[v.getUint8(o + 4)] });
  for (let i = 0; i < clerks; i++, o += CLERK) s.clerks.push({ x: at(o), y: at(o + 2) });
  for (let i = 0; i < chain; i++, o += 2) s.chain.push(v.getUint16(o));
  return { s, end: o };
}
