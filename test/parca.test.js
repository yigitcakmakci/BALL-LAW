import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { delimiter, join } from 'node:path';
import { indir, kurulu } from '../server/parca.js';

const iyi = Buffer.from('program'), ozet = createHash('sha256').update(iyi).digest('hex'), yanit = (b, ok = true) => ({ ok, status: ok ? 200 : 404, arrayBuffer: async () => b });

test('davet programı bir kez iner, sonra yerinde bulunur', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'arac-')); let n = 0, said = 0; const o = { parca: ['cf', ozet], dir, say: () => { said++; }, get: async () => { n++; return yanit(iyi); } };
  const to = await indir(o); assert.deepEqual(readFileSync(to), iyi); assert.equal(await indir(o), to); assert.deepEqual([n, said], [1, 1]);
  rmSync(dir, { recursive: true });
});
test('özeti tutmayan dosya diske yazılmaz, kopan indirme yeniden denenir', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'arac-'));
  await assert.rejects(indir({ parca: ['cf', ozet], dir, get: async () => yanit(Buffer.from('sahte')) }), /bozuk/); assert.deepEqual(readdirSync(dir), []);
  let n = 0; await indir({ parca: ['cf', ozet], dir, get: async () => { if (++n < 3) throw new Error('koptu'); return yanit(iyi); } }); assert.equal(n, 3);
  rmSync(dir, { recursive: true });
});
test('kurulu cloudflared varsa o kullanılır', () => {
  const dir = mkdtempSync(join(tmpdir(), 'arac-')), name = process.platform === 'win32' ? 'cloudflared.exe' : 'cloudflared';
  assert.equal(kurulu({ path: dir, platform: 'linux' }), null); writeFileSync(join(dir, name), ''); assert.equal(kurulu({ path: ['/yok', dir].join(delimiter) }), join(dir, name));
  rmSync(dir, { recursive: true });
});
test('baslat.bat zipten çıkınca da çalışır: CRLF satır sonu, düz harf', () => {
  const t = readFileSync(new URL('../baslat.bat', import.meta.url), 'latin1');
  assert.ok(!/[^\r]\n/.test(t) && !/[^\x00-\x7f]/.test(t)); for (const [, l] of t.matchAll(/goto (\w+)/g)) assert.ok(t.includes(`\r\n:${l}\r\n`), l);
});
