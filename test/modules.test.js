import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { posix } from 'node:path';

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
