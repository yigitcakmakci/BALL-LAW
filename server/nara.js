// Naraların gişesi. Kayıt, mesaj sınırına sığmadığı için HTTP ile gelir; diske yazılmaz, oda kapanınca gider.
export const MOST = 22_000; // 12 kHz, örnek başına bir bayt: 1,8 saniye
const SPAN = 800; // aynı kişinin iki kaydı arası (ms)
const FILL = 10; // bir kişinin bir dakikada yollayabileceği kayıt: her kayıt bütün odaya iner

export function createVoices(rooms) {
  return function serve(req, res, path) {
    const reply = (status, body = '', type = 'text/plain; charset=utf-8', age = 'no-store') => { if (!res.headersSent) res.writeHead(status, { 'content-type': type, 'cache-control': age, 'x-content-type-options': 'nosniff' }).end(body); };
    const [code, key, more] = path.split('/'), room = rooms.get(String(code).toUpperCase());
    if (!room || !key || more !== undefined) return reply(404);
    if (req.method === 'GET') { const data = room.voice(key); return data ? reply(200, data, 'application/octet-stream', 'private, max-age=31536000, immutable') : reply(404); }
    const token = req.headers['x-anahtar'], p = req.method === 'POST' && typeof token === 'string' && room.players.find((q) => !q.bot && q.token === token);
    if (!p) return reply(404);
    if (Number(req.headers['content-length']) > MOST) { req.resume(); return reply(413); }
    const parts = []; let size = 0;
    req.on('data', (d) => { size += d.length; if (size > MOST) { reply(413); req.destroy(); } else parts.push(d); });
    req.on('error', () => {});
    req.on('end', () => {
      if (size > MOST) return;
      const now = Date.now(); p.sung = (p.sung ?? []).filter((t) => now - t < 60_000); if (now - (p.sung.at(-1) ?? 0) < SPAN || p.sung.length >= FILL) return reply(429); p.sung.push(now);
      reply(room.record(p, Number(key), Buffer.concat(parts)) ? 204 : 403);
    });
  };
}
