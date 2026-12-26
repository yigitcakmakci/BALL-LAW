// Derbi karesinin ağ biçimi: oyuncular, kaleciler, hakem, toplar ve meşaleler. Olaylar sona JSON olarak eklenir (wire.js).
// Süreler adım sayısıyla gider: tarayıcıdaki kopya, sunucuyla aynı adımda aynı şeyi yapar.
const { round, max, min, atan2, sin, cos, PI, ceil } = Math;
const HEAD = 42, STEP = 1 / 60, FULL = 4096, fit = (v, k, top) => max(-top, min(top, round((v || 0) * k))), up = (v, k, top) => max(0, min(top, ceil((v || 0) * k - 1e-6))), turn = (a) => round(atan2(sin(a), cos(a)) * 10000);
const PHASES = ['kickoff', 'play', 'goal', 'video', 'law', 'end'], SHOWS = [null, 'law', 'yellow', 'red'];
// Sıfır olmadığında yollanan alanlar: [ad, çarpan]. Hepsi tek bayttır
const TIMES = [['slide', 60], ['slid', 60], ['rest', 60], ['down', 60], ['frozen', 60], ['lock', 60], ['out', 30], ['press', 400]], EFFECTS = ['dev', 'cuce', 'kayar', 'ters', 'barut', 'yapisik', 'forma', 'uyku'];

// Girdi tek sayıdır: koşu yönü (0 durur, 1-16), vuruş, kayma ve bakılan açı
export const packMove = ({ x, y, a, kick, dash }) => (x * x + y * y < 0.04 ? 0 : 1 + ((round(atan2(y, x) / (PI / 8)) + 16) % 16)) | (kick ? 32 : 0) | (dash ? 64 : 0) | (((round((a / (2 * PI)) * FULL) % FULL) + FULL) % FULL << 7);
export function openMove(n) { const d = n & 31, w = ((d - 1) * PI) / 8, a = ((n >> 7) / FULL) * 2 * PI; return { x: d && d < 17 ? cos(w) : 0, y: d && d < 17 ? sin(w) : 0, a: a > PI ? a - 2 * PI : a, kick: !!(n & 32), dash: !!(n & 64) }; }

export function encodeDerby(m, tour, still = false) {
  const buf = new Uint8Array(HEAD + m.players.length * 40 + 2 * 18 + m.balls.length * 32 + m.smokes.length * 8), v = new DataView(buf.buffer), { ref, sides } = m, all = [...m.players, ...m.keepers], at = (id) => all.findIndex((p) => p.id === id);
  v.setUint8(0, 64 | (still ? 1 : 0)); v.setUint8(1, tour); v.setUint32(2, m.tick); v.setFloat32(6, m.t); // 10-13: işlenen son girdi, oyuncuya göre
  v.setUint8(14, PHASES.indexOf(m.phase)); v.setUint16(15, up(m.left, 1000, 65535)); v.setUint16(17, up(m.live, 60, 65535)); v.setUint8(19, m.players.length | (m.balls.length << 4)); v.setUint8(20, m.smokes.length);
  sides.forEach((s, i) => { v.setUint8(21 + i, s.score); v.setUint8(23 + i, fit(s.fire, 200, 200)); v.setUint8(25 + i, up(s.kale, 10, 255)); });
  v.setUint8(27, (sides[0].video ? 1 : 0) | (sides[1].video ? 2 : 0) | (SHOWS.indexOf(ref.show?.kind ?? null) << 2)); v.setInt16(28, fit(ref.x, 20, 32767)); v.setInt16(30, fit(ref.y, 20, 32767)); v.setInt16(32, turn(ref.a)); v.setInt16(34, fit(ref.vx, 20, 32767)); v.setInt16(36, fit(ref.vy, 20, 32767)); v.setUint8(38, up(ref.down, 60, 255)); v.setUint8(39, up(ref.blind, 20, 255)); v.setUint8(40, up(ref.show?.t, 100, 255)); v.setInt8(41, at(ref.owes));
  let o = HEAD;
  for (const p of m.players) {
    let mask = (p.input.kick ? 1 : 0) | (p.input.dash ? 2 : 0) | (p.side ? 4 : 0) | (p.cards ? 8 : 0) | (p.charge > 0 ? 16 : 0) | (p.want ? 32 : 0); TIMES.forEach(([k], i) => { if (p[k] > 0) mask |= 64 << i; }); EFFECTS.forEach((k, i) => { if (p.fx[k] > 0) mask |= 1 << (14 + i); });
    v.setUint32(o, mask); v.setInt16(o + 4, fit(p.x, 20, 32767)); v.setInt16(o + 6, fit(p.y, 20, 32767)); v.setInt16(o + 8, fit(p.vx, 20, 32767)); v.setInt16(o + 10, fit(p.vy, 20, 32767)); v.setInt16(o + 12, turn(p.a)); v.setInt8(o + 14, fit(p.input.x, 100, 100)); v.setInt8(o + 15, fit(p.input.y, 100, 100)); v.setUint8(o + 16, fit(p.r, 5, 255)); v.setUint8(o + 17, up((p.guard ?? 0) - m.t, 60, 255)); o += 18;
    if (p.charge > 0) v.setUint8(o++, min(255, round(p.charge * 60))); if (p.want) { v.setUint8(o++, up(p.want.t, 60, 255)); v.setUint8(o++, min(255, round(p.want.c * 60))); }
    for (const [k, n] of TIMES) if (p[k] > 0) v.setUint8(o++, up(p[k], n, 255)); for (const k of EFFECTS) if (p.fx[k] > 0) v.setUint8(o++, up(p.fx[k], 10, 255));
  }
  for (const k of m.keepers) { v.setInt16(o, fit(k.x, 20, 32767)); v.setInt16(o + 2, fit(k.y, 20, 32767)); v.setInt16(o + 4, turn(k.a)); v.setInt16(o + 6, fit(k.vy, 20, 32767)); v.setInt16(o + 8, fit(k.dvy, 20, 32767)); v.setUint8(o + 10, up(k.dive, 60, 255)); v.setUint8(o + 11, up(k.down, 60, 255)); v.setUint8(o + 12, up(k.hold, 60, 255)); v.setUint8(o + 13, up(k.lock, 60, 255)); v.setUint8(o + 14, up(k.fx.uyku, 30, 255)); o += 15; }
  for (const b of m.balls) {
    v.setUint8(o, (b.net ? 1 : 0) | (b.by === null ? 0 : b.by ? 4 : 2) | (b.pass ? (b.pass.side ? 16 : 8) : 0)); v.setInt16(o + 1, fit(b.x, 20, 32767)); v.setInt16(o + 3, fit(b.y, 20, 32767)); v.setInt16(o + 5, fit(b.z, 20, 32767)); v.setInt16(o + 7, fit(b.vx, 10, 32767)); v.setInt16(o + 9, fit(b.vy, 10, 32767)); v.setInt16(o + 11, fit(b.vz, 10, 32767)); v.setInt16(o + 13, fit(b.spin, 8000, 32767));
    v.setInt8(o + 15, at(b.owner)); v.setInt8(o + 16, at(b.last)); v.setInt8(o + 17, at(b.shot)); v.setInt8(o + 18, at(b.pass?.from)); v.setUint8(o + 19, up(b.hot, 100, 255)); v.setUint8(o + 20, up(b.away, 60, 255)); v.setUint8(o + 21, b.life === null ? 0 : max(1, up(b.life, 20, 255))); v.setUint16(o + 22, b.n & 65535); v.setUint8(o + 24, b.id & 255); o += 25;
  }
  for (const s of m.smokes) { v.setInt16(o, fit(s.x, 20, 32767)); v.setInt16(o + 2, fit(s.y, 20, 32767)); v.setUint8(o + 4, s.side); v.setUint8(o + 5, up(s.fly, 60, 255)); v.setUint16(o + 6, up(s.left, 60, 65535)); o += 8; }
  return buf.subarray(0, o);
}

export function decodeDerby(v) {
  const bits = v.getUint8(27), many = v.getUint8(19), show = SHOWS[(bits >> 2) & 3], s = {
    t: 's', derby: true, still: !!(v.getUint8(0) & 1), tour: v.getUint8(1), n: v.getUint32(2), at: v.getFloat32(6), ack: v.getUint32(10), phase: PHASES[v.getUint8(14)], left: v.getUint16(15) / 1000, live: v.getUint16(17) * STEP,
    sides: [0, 1].map((i) => ({ score: v.getUint8(21 + i), fire: v.getUint8(23 + i) / 200, kale: v.getUint8(25 + i) / 10, video: bits & (1 << i) ? 1 : 0 })),
    ref: { x: v.getInt16(28) / 20, y: v.getInt16(30) / 20, a: v.getInt16(32) / 10000, vx: v.getInt16(34) / 20, vy: v.getInt16(36) / 20, down: v.getUint8(38) * STEP, blind: v.getUint8(39) / 20, show: show && { kind: show, t: v.getUint8(40) / 100 } }, owes: v.getInt8(41), players: [], keepers: [], balls: [], smokes: [],
  };
  let o = HEAD;
  for (let i = many & 15; i > 0; i--) {
    const mask = v.getUint32(o), p = { side: mask & 4 ? 1 : 0, cards: mask & 8 ? 1 : 0, x: v.getInt16(o + 4) / 20, y: v.getInt16(o + 6) / 20, vx: v.getInt16(o + 8) / 20, vy: v.getInt16(o + 10) / 20, a: v.getInt16(o + 12) / 10000, input: { x: v.getInt8(o + 14) / 100, y: v.getInt8(o + 15) / 100, kick: !!(mask & 1), dash: !!(mask & 2) }, r: v.getUint8(o + 16) / 5, guard: v.getUint8(o + 17) * STEP, charge: 0, want: null, fx: {} }; p.input.a = p.a; o += 18;
    if (mask & 16) p.charge = v.getUint8(o++) * STEP + 1e-4; if (mask & 32) { p.want = { t: v.getUint8(o) * STEP, c: v.getUint8(o + 1) * STEP + 1e-4 }; o += 2; }
    TIMES.forEach(([k, n], j) => { p[k] = mask & (64 << j) ? v.getUint8(o++) / n : 0; }); EFFECTS.forEach((k, j) => { p.fx[k] = mask & (1 << (14 + j)) ? v.getUint8(o++) / 10 : 0; }); s.players.push(p);
  }
  for (let i = 0; i < 2; i++, o += 15) s.keepers.push({ x: v.getInt16(o) / 20, y: v.getInt16(o + 2) / 20, a: v.getInt16(o + 4) / 10000, vy: v.getInt16(o + 6) / 20, dvy: v.getInt16(o + 8) / 20, dive: v.getUint8(o + 10) * STEP, down: v.getUint8(o + 11) * STEP, hold: v.getUint8(o + 12) * STEP, lock: v.getUint8(o + 13) * STEP, uyku: v.getUint8(o + 14) / 30 });
  for (let i = many >> 4; i > 0; i--, o += 25) {
    const f = v.getUint8(o), life = v.getUint8(o + 21); s.balls.push({ net: !!(f & 1), by: f & 2 ? 0 : f & 4 ? 1 : null, x: v.getInt16(o + 1) / 20, y: v.getInt16(o + 3) / 20, z: v.getInt16(o + 5) / 20, vx: v.getInt16(o + 7) / 10, vy: v.getInt16(o + 9) / 10, vz: v.getInt16(o + 11) / 10, spin: v.getInt16(o + 13) / 8000, owner: v.getInt8(o + 15), last: v.getInt8(o + 16), shot: v.getInt8(o + 17), pass: f & 24 ? { from: v.getInt8(o + 18), side: f & 16 ? 1 : 0 } : null, hot: v.getUint8(o + 19) / 100, away: v.getUint8(o + 20) * STEP, life: life ? life / 20 : null, n: v.getUint16(o + 22), id: v.getUint8(o + 24) });
  }
  for (let i = v.getUint8(20); i > 0; i--, o += 8) s.smokes.push({ x: v.getInt16(o) / 20, y: v.getInt16(o + 2) / 20, side: v.getUint8(o + 4), fly: v.getUint8(o + 5) * STEP, left: v.getUint16(o + 6) * STEP });
  return { s, end: o };
}
