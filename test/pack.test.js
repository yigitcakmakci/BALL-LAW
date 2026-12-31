import test from 'node:test';
import assert from 'node:assert/strict';
import { brotliDecompressSync, gunzipSync } from 'node:zlib';
import { modulesOf, pack } from '../server/pack.js';

const file = (ext, text) => ({ ext, body: Buffer.from(text) });
const make = () => new Map([
  ['/index.html', file('.html', '<head><link rel="stylesheet" href="/a.css"></head><script type="module" src="/main.js"></script>')],
  ['/a.css', file('.css', 'b{}')], ['/x.woff2', file('.woff2', 'yazı')],
  ['/main.js', file('.js', "import { b } from './alt/b.js';\nimport {\n  c,\n} from './c.js';\n")],
  ['/alt/b.js', file('.js', "export { c } from '../c.js';\n")], ['/c.js', file('.js', 'export const c = 1;\n')], ['/bos.js', file('.js', '')],
]);

test('sayfa bütün modülleri baştan, sürümlü adresten ister', () => {
  const files = make(), p = pack(files), html = p.find('/index.html').file.body.toString();
  assert.deepEqual(modulesOf(files, '/main.js'), ['/main.js', '/alt/b.js', '/c.js']);
  for (const path of ['/a.css', '/main.js', '/alt/b.js', '/c.js']) assert.ok(html.includes(`${p.base}${path}"`), path);
  assert.ok(!html.includes('bos.js'));
  assert.equal(p.find(`${p.base}/c.js`).fixed, true); assert.equal(p.find('/c.js').fixed, false); assert.equal(p.find('/s/eski/c.js').file, undefined);
  const other = make(); other.get('/c.js').body = Buffer.from('export const c = 2;\n'); assert.notEqual(pack(other).base, p.base, 'dosya değişince adres değişir');
});

test('yazı dosyaları tarayıcının anladığı biçimde sıkışır', () => {
  const files = make(), p = pack(files), js = files.get('/c.js'), text = js.body.toString();
  const [br, how] = p.body(js, 'gzip, deflate, br'), [gz, other] = p.body(js, 'gzip');
  assert.deepEqual([how, other], ['br', 'gzip']); assert.equal(brotliDecompressSync(br).toString(), text); assert.equal(gunzipSync(gz).toString(), text);
  assert.deepEqual(p.body(js, ''), [js.body, null]); assert.equal(p.body(files.get('/x.woff2'), 'br')[1], null);
});
