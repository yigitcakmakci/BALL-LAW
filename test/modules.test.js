import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync, readdirSync } from 'node:fs';
import { posix } from 'node:path';
import { fileURLToPath } from 'node:url';

// Bulunmayan tek bir ad bütün sayfanın açılmasını engeller; tarayıcıya gerek kalmadan burada görülsün
test('tarayıcı dosyalarının birbirinden aldığı her ad gerçekten var', () => {
  const files = readdirSync(new URL('../public/', import.meta.url), { recursive: true }).map((f) => f.replaceAll('\\', '/')).filter((f) => f.endsWith('.js'));
  const text = new Map(files.map((f) => [f, readFileSync(new URL(`../public/${f}`, import.meta.url), 'utf8')]));
  const gives = (f) => new Set([
    ...[...text.get(f).matchAll(/^export (?:async )?(?:function\*?|class) (\w+)/gm)].map((m) => m[1]),
    ...[...text.get(f).matchAll(/^export (?:const|let) (.+)$/gm)].flatMap((m) => [...m[1].matchAll(/(?:^|[,{[]\s*)(\w+)(?=\s*[=,}\]])/g)].map((x) => x[1])),
    ...[...text.get(f).matchAll(/^export \{([^}]*)\}/gm)].flatMap((m) => m[1].split(',').map((x) => x.trim().split(' as ').at(-1))),
  ]);
  let seen = 0;
  for (const f of files) for (const [, names, from] of text.get(f).matchAll(/^(?:import|export) \{([^}]*)\} from '(\.[^']+)';/gm)) {
    const target = posix.join(posix.dirname(f), from);
    assert.ok(text.has(target), `${f}: ${target} yok`);
    for (const n of names.split(',').map((x) => x.trim().split(' as ')[0]).filter(Boolean)) { seen++; assert.ok(gives(target).has(n), `${f}: ${target} içinde ${n} yok`); }
  }
  assert.ok(seen > 100, `yalnızca ${seen} ad bakıldı`);
});

// Alınmayı unutulan ad sayfa açılırken değil, o satır çalışınca patlar: bir kez dolmuşun çizimi böyle silinmiş, maç başlayınca herkesin ekranı donmuştu
test('hiçbir dosya tanımlanmamış bir ad kullanmaz', (t) => {
  const at = (p) => fileURLToPath(new URL(p, import.meta.url)), run = (...dirs) => spawnSync(process.execPath, ['--expose-internals', at('./undefined-names.cjs'), ...dirs], { encoding: 'utf8' });
  const got = run(at('../public'), at('../server'));
  if (got.status === 3) return t.skip('bu Node sürümünde ayrıştırıcı yok');
  assert.equal(got.stderr, '');
  const { files, missing } = JSON.parse(got.stdout);
  assert.deepEqual(missing, []);
  assert.ok(files > 100, `yalnızca ${files} dosya bakıldı`);
});
