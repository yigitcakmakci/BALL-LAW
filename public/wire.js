// Oyun karelerinin ağ biçimi. Saniyede 60 kare gittiği için metin yerine sıkışık ikili veri kullanılır.
// Olaylar (çarpma, düşme...) seyrektir, karenin sonuna JSON olarak eklenir.
// Doğrudan bağlantıda kareler kaybolabilir ya da sırası şaşabilir; bu yüzden her kare hangi arenadan
// olduğunu (tour, 0-255) taşır.
import { decodeBattle } from './battle-wire.js';
import { decodeWar } from './ferman/frames.js';
import { decodeTown } from './town/frames.js';
import { decodeTrip } from './durak/frames.js';
import { decodeDerby } from './derbi/frames.js';
import { decodeDig } from './yol/frames.js';
import { SIEGE, decodeSiege } from './hisar/frames.js';
import { PARTI, decodeParti } from './parti/frames.js';
import { CHASE, decodeNight } from './cevirme/frames.js';

const HEAD = 12, PLAYER = 9, DECOY = 9, BOMB = 7, ROPE = 4;
const text = { in: new TextEncoder(), out: new TextDecoder() };
const pos = (v) => Math.max(-32767, Math.min(32767, Math.round(v * 10)));

export const frameId = (s) => s.tour * 1e6 + s.n;

// a karesi b'den yeni mi? (tour 255'ten sonra 0'a döner)
export function newer(a, b) {
  const ahead = (a.tour - b.tour + 256) % 256;
  return ahead ? ahead < 128 : a.n > b.n;
}

// Herkese aynı giden kısım
export function encode(s) {
  const buf = new Uint8Array(HEAD + s.p.length * PLAYER + s.d.length * DECOY + s.b.length * BOMB + s.i.length * ROPE);
  const v = new DataView(buf.buffer);
  v.setUint8(0, s.still ? 1 : 0);
  v.setUint32(1, s.n);
  v.setUint16(5, s.R);
  v.setUint8(7, s.p.length); v.setUint8(8, s.d.length); v.setUint8(9, s.b.length);
  v.setUint8(10, s.tour); v.setUint8(11, s.i.length);
  let o = HEAD;
  for (const [id, x, y, r, flags, cd] of s.p) {
    v.setUint16(o, id); v.setInt16(o + 2, pos(x)); v.setInt16(o + 4, pos(y));
    v.setUint8(o + 6, r); v.setUint8(o + 7, flags); v.setUint8(o + 8, cd);
    o += PLAYER;
  }
  for (const [id, owner, x, y, r] of s.d) { // kopyaların kimliği "k12" gibidir
    v.setUint16(o, Number(id.slice(1))); v.setUint16(o + 2, owner);
    v.setInt16(o + 4, pos(x)); v.setInt16(o + 6, pos(y)); v.setUint8(o + 8, r);
    o += DECOY;
  }
  for (const [id, x, y, left] of s.b) {
    v.setUint16(o, id); v.setInt16(o + 2, pos(x)); v.setInt16(o + 4, pos(y)); v.setUint8(o + 6, Math.max(0, left / 10));
    o += BOMB;
  }
  for (const [a, b] of s.i) { v.setUint16(o, a); v.setUint16(o + 2, b); o += ROPE; }
  return buf;
}

export function withEvents(body, events) {
  if (!events.length) return body;
  const tail = text.in.encode(JSON.stringify(events)), out = new Uint8Array(body.length + tail.length);
  out.set(body);
  out.set(tail, body.length);
  return out;
}

export function decode(data) {
  const v = ArrayBuffer.isView(data) ? new DataView(data.buffer, data.byteOffset, data.byteLength) : new DataView(data);
  if (v.getUint8(0) & 246) {
    const kind = v.getUint8(0) & 254, { s, end } = kind === PARTI ? decodeParti(v) : kind === SIEGE ? decodeSiege(v) : kind === CHASE ? decodeNight(v) : v.getUint8(0) & 128 ? decodeDig(v) : v.getUint8(0) & 64 ? decodeDerby(v) : v.getUint8(0) & 32 ? decodeTrip(v) : v.getUint8(0) & 16 ? decodeTown(v) : v.getUint8(0) & 4 ? decodeWar(v) : decodeBattle(v);
    s.e = eventsAt(v, end);
    return s;
  }
  const s = { t: 's', tour: v.getUint8(10), n: v.getUint32(1), R: v.getUint16(5), p: [], d: [], b: [], i: [], e: [] };
  if (v.getUint8(0) & 1) s.still = true;
  let o = HEAD;
  for (let i = v.getUint8(7); i > 0; i--, o += PLAYER) {
    s.p.push([v.getUint16(o), v.getInt16(o + 2) / 10, v.getInt16(o + 4) / 10, v.getUint8(o + 6), v.getUint8(o + 7), v.getUint8(o + 8)]);
  }
  for (let i = v.getUint8(8); i > 0; i--, o += DECOY) {
    s.d.push([`k${v.getUint16(o)}`, v.getUint16(o + 2), v.getInt16(o + 4) / 10, v.getInt16(o + 6) / 10, v.getUint8(o + 8)]);
  }
  for (let i = v.getUint8(9); i > 0; i--, o += BOMB) {
    s.b.push([v.getUint16(o), v.getInt16(o + 2) / 10, v.getInt16(o + 4) / 10, v.getUint8(o + 6) * 10]);
  }
  for (let i = v.getUint8(11); i > 0; i--, o += ROPE) s.i.push([v.getUint16(o), v.getUint16(o + 2)]);
  s.e = eventsAt(v, o);
  return s;
}

// Son vuruş tekrarı: [8][başlık boyu][başlık JSON][kare boyu][kare]... Kareler oyundakilerle aynı biçimdedir.
const TAPE = 8;
export const isTape = (data) => new Uint8Array(ArrayBuffer.isView(data) ? data.buffer : data, ArrayBuffer.isView(data) ? data.byteOffset : 0, 1)[0] === TAPE;
export function encodeTape(head, frames) {
  const parts = [text.in.encode(JSON.stringify(head)), ...frames];
  const out = new Uint8Array(1 + parts.reduce((n, p) => n + 2 + p.length, 0)), v = new DataView(out.buffer);
  out[0] = TAPE;
  let o = 1;
  for (const p of parts) { v.setUint16(o, p.length); out.set(p, o + 2); o += 2 + p.length; }
  return out;
}
export function decodeTape(data) {
  const all = ArrayBuffer.isView(data) ? new Uint8Array(data.buffer, data.byteOffset, data.byteLength) : new Uint8Array(data);
  const v = new DataView(all.buffer, all.byteOffset, all.byteLength), parts = [];
  for (let o = 1; o < all.length; o += 2 + v.getUint16(o)) parts.push(all.subarray(o + 2, o + 2 + v.getUint16(o)));
  return { ...JSON.parse(text.out.decode(parts[0])), frames: parts.slice(1).map(decode) };
}

const eventsAt = (v, o) => (o < v.byteLength ? JSON.parse(text.out.decode(new Uint8Array(v.buffer, v.byteOffset + o, v.byteLength - o))) : []);

// Sunucuya alınan en yeni kareyi bildirir; sunucu buna bakıp hattı yetişmeyene kareleri seyreltir.
// Yeni kare gelmezse onay hemen gider, yoksa iki taraf birbirini bekler ve oyun donar.
const ACK_EVERY = 50, ACK_IDLE = 40; // ms
export function receipts(send) {
  let newest = null, at = -Infinity, timer = null;
  return {
    got(frame) {
      if (newest && !newer(frame, newest)) return;
      newest = frame;
      const got = performance.now();
      const ack = () => { at = performance.now(); send(frameId(frame), Math.round(at - got)); };
      clearTimeout(timer);
      if (got - at >= ACK_EVERY) ack(); else timer = setTimeout(ack, ACK_IDLE);
    },
    reset() { newest = null; },
  };
}
