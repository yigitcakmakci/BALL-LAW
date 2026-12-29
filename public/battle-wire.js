// PvP karelerinin ağ biçimi. Her oyuncuya yalnızca takımının gördüğü ve kendi ayrıntılı durumu gider.
// İlk bayt wire.js ile ortaktır: 1 duran kare, 2 PvP karesi. Olayları sona wire.js ekler.
import { GUN_IDS } from './pvp.js';

const HEAD = 16, ME = 48, PLAYER = 14, DECOY = 13, BOMB = 7, BULLET = 10, NADE = 7, SMOKE = 6, BAG = 8, RIVAL = 11, POINT = 5;
const pos = (v) => Math.max(-32767, Math.min(32767, Math.round(v * 10)));
const u8 = (v) => Math.max(0, Math.min(255, Math.round(v)));
const gun = (id) => (id ? GUN_IDS.indexOf(id) + 1 : 0);
const gunId = (n) => GUN_IDS[n - 1] ?? null;

// s: { still, n, tour, R, me, p, d, b, q, g, m, bag, sir, score, left }  bag yalnızca EMANET'te vardır: [x, y, taşıyan, cızırdıyor mu, bakanın dönmesine kalan saniye]
// sir, score ve left yalnızca HASIMLAR'da: bakanın kendi sırrı { prey, eye, back, fell }, herkesin [kimlik, puan, düşme, ayakta mı] satırı, turun kalan saniyesi
export function encodeBattle(s) {
  const buf = new Uint8Array(HEAD + (s.me ? ME : 0) + s.p.length * PLAYER + s.d.length * DECOY + s.b.length * BOMB
    + s.q.length * BULLET + s.g.length * NADE + s.m.length * SMOKE + (s.bag ? BAG : s.sir ? RIVAL + s.score.length * POINT : 0));
  const v = new DataView(buf.buffer);
  v.setUint8(0, (s.still ? 1 : 0) | 2);
  v.setUint32(1, s.n);
  v.setUint16(5, s.R);
  v.setUint8(7, s.tour);
  [s.me ? 1 : 0, s.p.length, s.d.length, s.b.length, s.q.length, s.g.length, s.m.length, s.bag ? 1 : s.sir ? 2 : 0].forEach((c, i) => v.setUint8(8 + i, c));
  let o = HEAD;
  if (s.me) {
    const { me } = s;
    v.setUint32(o, me.ack);
    [me.x, me.y, me.vx, me.vy, me.size].forEach((f, i) => v.setFloat32(o + 4 + i * 4, f)); // öngörü tam değer ister
    [me.hp, me.armor, me.slot, gun(me.guns[0]), gun(me.guns[1]), me.ammo[0], me.ammo[1], me.cool, me.reload, me.heat,
      me.dashCd, me.dashT, me.slide, me.reverse, me.boost, me.jam, me.bounce, me.flash, me.nades, me.maxHp].forEach((n, i) => v.setUint8(o + 24 + i, u8(n)));
    v.setUint32(o + 44, me.id);
    o += ME;
  }
  for (const [id, x, y, r, flags, aim, g, hp] of s.p) {
    v.setUint16(o, id); v.setInt16(o + 2, pos(x)); v.setInt16(o + 4, pos(y)); v.setUint8(o + 6, u8(r));
    v.setUint16(o + 7, flags); v.setUint16(o + 9, aim); v.setUint8(o + 11, gun(g)); v.setUint8(o + 12, u8(hp)); v.setUint8(o + 13, 0);
    o += PLAYER;
  }
  for (const [id, owner, x, y, r, aim, g] of s.d) {
    v.setUint16(o, Number(id.slice(1))); v.setUint16(o + 2, owner); v.setInt16(o + 4, pos(x)); v.setInt16(o + 6, pos(y));
    v.setUint8(o + 8, u8(r)); v.setUint16(o + 9, aim); v.setUint8(o + 11, gun(g)); v.setUint8(o + 12, 0);
    o += DECOY;
  }
  for (const [id, x, y, left] of s.b) {
    v.setUint16(o, id); v.setInt16(o + 2, pos(x)); v.setInt16(o + 4, pos(y)); v.setUint8(o + 6, u8(left / 10));
    o += BOMB;
  }
  for (const [id, who, x, y, aim] of s.q) {
    v.setUint16(o, id); v.setUint16(o + 2, who); v.setInt16(o + 4, pos(x)); v.setInt16(o + 6, pos(y)); v.setUint16(o + 8, aim);
    o += BULLET;
  }
  for (const [id, kind, x, y] of s.g) {
    v.setUint16(o, id); v.setUint8(o + 2, kind); v.setInt16(o + 3, pos(x)); v.setInt16(o + 5, pos(y));
    o += NADE;
  }
  for (const [x, y, r, left] of s.m) {
    v.setInt16(o, x); v.setInt16(o + 2, y); v.setUint8(o + 4, u8(r)); v.setUint8(o + 5, u8(left * 10));
    o += SMOKE;
  }
  if (s.bag) { const [x, y, by, fizz, wait] = s.bag; v.setInt16(o, pos(x)); v.setInt16(o + 2, pos(y)); v.setUint16(o + 4, by); v.setUint8(o + 6, fizz); v.setUint8(o + 7, u8(wait * 10)); }
  else if (s.sir) {
    const { prey, eye, back, fell } = s.sir;
    v.setUint16(o, Math.round(s.left * 10)); v.setUint16(o + 2, prey); v.setUint8(o + 4, eye); v.setUint8(o + 5, u8(back * 10));
    v.setUint16(o + 6, fell?.by ?? 0); v.setUint8(o + 8, fell ? (fell.prize ? 2 : 1) : 0); v.setUint16(o + 9, s.score.length);
    o += RIVAL;
    for (const [id, points, downs, up] of s.score) { v.setUint16(o, id); v.setUint8(o + 2, u8(points)); v.setUint8(o + 3, u8(downs)); v.setUint8(o + 4, up); o += POINT; }
  }
  return buf;
}

// Kareyi ve olayların başladığı yeri döndürür
export function decodeBattle(v) {
  const s = { t: 's', battle: true, n: v.getUint32(1), R: v.getUint16(5), tour: v.getUint8(7), me: null, p: [], d: [], b: [], q: [], g: [], m: [], e: [] };
  if (v.getUint8(0) & 1) s.still = true;
  const [me, p, d, b, q, g, m, bag] = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => v.getUint8(8 + i));
  let o = HEAD;
  const at = (i) => v.getInt16(o + i) / 10;
  if (me) {
    const f = (i) => v.getFloat32(o + 4 + i * 4), n = (i) => v.getUint8(o + 24 + i);
    s.me = {
      id: v.getUint32(o + 44), ack: v.getUint32(o), x: f(0), y: f(1), vx: f(2), vy: f(3), size: f(4),
      hp: n(0), armor: n(1), slot: n(2), guns: [gunId(n(3)), gunId(n(4))], ammo: [n(5), n(6)], cool: n(7), reload: n(8), heat: n(9),
      dashCd: n(10), dashT: n(11), slide: n(12), reverse: n(13), boost: n(14), jam: n(15), bounce: n(16), flash: n(17), nades: n(18), maxHp: n(19),
    };
    o += ME;
  }
  for (let i = 0; i < p; i++, o += PLAYER) s.p.push([v.getUint16(o), at(2), at(4), v.getUint8(o + 6), v.getUint16(o + 7), v.getUint16(o + 9), gunId(v.getUint8(o + 11)), v.getUint8(o + 12)]);
  for (let i = 0; i < d; i++, o += DECOY) s.d.push([`k${v.getUint16(o)}`, v.getUint16(o + 2), at(4), at(6), v.getUint8(o + 8), v.getUint16(o + 9), gunId(v.getUint8(o + 11))]);
  for (let i = 0; i < b; i++, o += BOMB) s.b.push([v.getUint16(o), at(2), at(4), v.getUint8(o + 6) * 10]);
  for (let i = 0; i < q; i++, o += BULLET) s.q.push([v.getUint16(o), v.getUint16(o + 2), at(4), at(6), v.getUint16(o + 8)]);
  for (let i = 0; i < g; i++, o += NADE) s.g.push([v.getUint16(o), v.getUint8(o + 2), at(3), at(5)]);
  for (let i = 0; i < m; i++, o += SMOKE) s.m.push([v.getInt16(o), v.getInt16(o + 2), v.getUint8(o + 4), v.getUint8(o + 5) / 10]);
  if (bag === 1) { s.bag = [at(0), at(2), v.getUint16(o + 4), v.getUint8(o + 6), v.getUint8(o + 7) / 10]; o += BAG; }
  if (bag === 2) {
    const how = v.getUint8(o + 8), count = v.getUint16(o + 9);
    s.left = v.getUint16(o) / 10; s.score = [];
    s.sir = { prey: v.getUint16(o + 2), eye: v.getUint8(o + 4), back: v.getUint8(o + 5) / 10, fell: how ? { by: v.getUint16(o + 6) || null, prize: how === 2 } : null };
    o += RIVAL;
    for (let i = 0; i < count; i++, o += POINT) s.score.push([v.getUint16(o), v.getUint8(o + 2), v.getUint8(o + 3), v.getUint8(o + 4)]);
  }
  return { s, end: o };
}
