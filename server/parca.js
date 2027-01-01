// Davet linkini açan cloudflared. Bilgisayarda yoksa oyunun arac/ klasörüne bir kez iner; yönetici izni istemez.
import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import { chmod, mkdir, rename, writeFile } from 'node:fs/promises';
import { delimiter, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const SURUM = '2026.12.2', ARAC = fileURLToPath(new URL('../arac/', import.meta.url));
// Özetler sürümle birlikte değişir: inen dosya tutmazsa çalıştırılmaz
const PARCA = {
  'win32-x64': ['cloudflared-windows-amd64.exe', '6957105acaf646bd45a85f651057bde93738a7124dc41d6324f8abfe530a7264'],
  'linux-x64': ['cloudflared-linux-amd64', '758796d8fdea3c095a6899865e50a7a80b99d12d63a6e0e881ac14dcb1da51c2'],
};
PARCA['win32-arm64'] = PARCA['win32-x64']; // Windows kendisi çevirir

// Kurulu olan: winget PATH'i ancak yeni pencerede günceller, o yüzden bilinen yerlere de bakılır
export function kurulu({ path = process.env.PATH ?? '', platform = process.platform } = {}) {
  const name = platform === 'win32' ? 'cloudflared.exe' : 'cloudflared';
  return [...(platform === 'win32' ? ['C:\\Program Files (x86)\\cloudflared', 'C:\\Program Files\\cloudflared'] : []), ...path.split(delimiter).filter(Boolean)].map((dir) => join(dir, name)).find((f) => existsSync(f)) ?? null;
}

export async function indir({ parca = PARCA[`${process.platform}-${process.arch}`], dir = ARAC, get = fetch, say = () => {} } = {}) {
  if (!parca) return null;
  const [name, ozet] = parca, to = join(dir, `${SURUM}-${name}`);
  if (existsSync(to)) return to;
  say();
  for (let left = 3; ; left--) {
    try {
      const res = await get(`https://github.com/cloudflare/cloudflared/releases/download/${SURUM}/${name}`);
      if (!res.ok) throw new Error(`sunucu ${res.status} dedi`);
      const data = Buffer.from(await res.arrayBuffer());
      if (createHash('sha256').update(data).digest('hex') !== ozet) throw new Error('dosya eksik ya da bozuk indi');
      await mkdir(dir, { recursive: true }); await writeFile(`${to}.yarim`, data); await chmod(`${to}.yarim`, 0o755); await rename(`${to}.yarim`, to);
      return to;
    } catch (e) { if (left <= 1) throw e; }
  }
}
