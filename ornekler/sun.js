// Örnek sayfaları yalnızca bu bilgisayara sunar: node ornekler/sun.js → http://localhost:3140/ornekler/
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('../', import.meta.url)), OPEN = ['ornekler', 'public', 'server'];
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.woff2': 'font/woff2', '.svg': 'image/svg+xml' };

createServer(async (req, res) => {
  const path = normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname)).split(sep).filter(Boolean);
  const file = OPEN.includes(path[0]) ? path : ['public', ...path]; // oyunun kendi adresleri (/fonts gibi) public içindedir
  try {
    const body = file.includes('..') ? null : await readFile(join(ROOT, ...file));
    if (!body) throw new Error('yol dışarı çıkıyor');
    res.writeHead(200, { 'content-type': TYPES[extname(file.at(-1))] ?? 'application/octet-stream', 'cache-control': 'no-cache' }).end(body);
  } catch { res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' }).end('Bulunamadı'); }
}).listen(Number(process.env.PORT) || 3140, '127.0.0.1');
