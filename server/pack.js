// Dosyaların yola çıkışı: sıkıştırılır, sayfa bütün modülleri baştan ister, değişmeyen dosya bir daha indirilmez.
import { createHash } from 'node:crypto';
import { posix } from 'node:path';
import { brotliCompressSync, constants, gzipSync } from 'node:zlib';

const TEXT = new Set(['.html', '.js', '.css', '.svg', '.txt']);

// Giriş dosyasının doğrudan ya da dolaylı içe aktardıkları, yakından uzağa
export function modulesOf(files, entry) {
  const list = [entry];
  for (const at of list) {
    for (const [, name] of files.get(at).body.toString().matchAll(/^(?:import|export)\b[^'"]*?['"](\.[^'"]+)['"]/gm)) {
      const path = posix.join(posix.dirname(at), name);
      if (files.has(path) && !list.includes(path)) list.push(path);
    }
  }
  return list;
}

// files: '/yol' -> { ext, body }
export function pack(files) {
  const hash = createHash('sha256');
  for (const [path, { body }] of files) hash.update(path).update(body);
  const base = `/s/${hash.digest('hex').slice(0, 12)}`, index = files.get('/index.html');
  // Sayfadaki adreslere sürüm eklenir. Modüller birbirini göreli yolla çağırdığı için hepsi aynı sürümün altında kalır
  const ahead = modulesOf(files, '/main.js').map((p) => `<link rel="modulepreload" href="${base}${p}">`).join('');
  index.body = Buffer.from(index.body.toString().replace(/(rel="stylesheet" href|type="module" src)="\//g, `$1="${base}/`).replace('</head>', () => `${ahead}</head>`));
  const small = new Map(); // ilk istenince sıkıştırılır
  return {
    base,
    find(path) { const fixed = path.startsWith(`${base}/`); return { file: files.get(fixed ? path.slice(base.length) : path), fixed }; },
    body(file, accepts) {
      const coding = !TEXT.has(file.ext) ? null : /\bbr\b/.test(accepts) ? 'br' : /\bgzip\b/.test(accepts) ? 'gzip' : null;
      if (!coding) return [file.body, null];
      if (!small.has(file)) small.set(file, {});
      const made = small.get(file);
      made[coding] ??= coding === 'br' ? brotliCompressSync(file.body, { params: { [constants.BROTLI_PARAM_QUALITY]: 5 } }) : gzipSync(file.body, { level: 9 });
      return [made[coding], coding];
    },
  };
}
