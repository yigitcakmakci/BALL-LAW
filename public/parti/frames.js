// Parti oyunlarının ağ biçimi. Her oyun kendi karesini tablolarla anlatır: { men: 'id x~10 y~10 f' }
// Sütun: ad, istenirse çarpan (x*10), iki kare arasında kaydırılacaksa ~ ile (x~10). Hepsi 16 bitlik tam sayıdır.
const { round, max, min } = Math;
export const PARTI = 144; // karenin ilk baytı
const HEAD = 16, read = new Map();

export function columns(text) {
  if (!read.has(text)) read.set(text, text.split(' ').map((c) => { const [, name, how, k] = c.match(/^(\w+)(?:([*~])(\d+))?$/); return { name, k: Number(k ?? 1), move: how === '~' }; }));
  return read.get(text);
}

// shape: tabloların tarifi, body: { tablo: [satır nesneleri] }
export function encodeParti(shape, body, { tour, n, t, ack = 0, still = false }) {
  const names = Object.keys(shape), size = names.reduce((a, k) => a + 2 + (body[k]?.length ?? 0) * columns(shape[k]).length * 2, HEAD), v = new DataView(new ArrayBuffer(size));
  v.setUint8(0, PARTI | (still ? 1 : 0)); v.setUint8(1, tour); v.setUint32(2, n); v.setUint32(6, ack); v.setFloat32(10, t); v.setUint16(14, size);
  let o = HEAD;
  for (const name of names) {
    const cols = columns(shape[name]), rows = body[name] ?? []; v.setUint8(o, cols.length); v.setUint8(o + 1, rows.length); o += 2;
    for (const row of rows) for (const c of cols) { v.setInt16(o, max(-32768, min(32767, round((row[c.name] ?? 0) * c.k)))); o += 2; }
  }
  return new Uint8Array(v.buffer);
}
// Tarif oyuna göre değiştiğinden burada yalnızca sayılar okunur; adları openParti verir
export function decodeParti(v) {
  const end = v.getUint16(14), s = { t: 's', parti: true, still: !!(v.getUint8(0) & 1), tour: v.getUint8(1), n: v.getUint32(2), ack: v.getUint32(6), at: v.getFloat32(10), raw: [] };
  for (let o = HEAD; o < end;) { const w = v.getUint8(o), rows = v.getUint8(o + 1), list = []; o += 2; for (let i = 0; i < rows; i++) { const row = new Array(w); for (let j = 0; j < w; j++, o += 2) row[j] = v.getInt16(o); list.push(row); } s.raw.push(list); }
  return { s, end };
}
export const openParti = (shape, raw) => Object.fromEntries(Object.keys(shape).map((name, i) => { const cols = columns(shape[name]); return [name, (raw[i] ?? []).map((row) => { const out = {}; cols.forEach((c, j) => { out[c.name] = row[j] / c.k; }); return out; })]; }));
