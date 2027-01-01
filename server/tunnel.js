// Cloudflare'in hesapsız "quick tunnel" özelliğiyle geçici bir https linki açar.
import { spawn } from 'node:child_process';
import { Resolver, lookup } from 'node:dns/promises';
import { request } from 'node:https';
import { indir, kurulu } from './parca.js';

const DOMAIN = 'trycloudflare.com';

export const URL_PATTERN = /https:\/\/(?!api\.)[a-z0-9-]+\.trycloudflare\.com/;

// onUrl: adres alındı. onReady: dışarıdan gerçekten açılıyor. onFetch: cloudflared ilk kez iniyor
export async function openTunnel(port, { onUrl, onReady, onFail, onFetch }) {
  let bin;
  try { bin = kurulu() ?? await indir({ say: onFetch }); } catch (e) { return onFail(`Davet linki için gereken program inmedi (${e.message}). Oyun şimdilik yalnızca bu bilgisayarda açılır.\n  İnterneti kontrol edip pencereyi kapat, oyunu yeniden başlat.`); }
  if (!bin) return onFail('Arkadaşların bağlanabilmesi için cloudflared gerekli. Kurulumu: https://developers.cloudflare.com/cloudflare-one/networks/connectors/cloudflare-tunnel/downloads/\n  Kurunca oyunu yeniden başlat.');
  const child = spawn(bin, ['tunnel', '--no-autoupdate', '--url', `http://127.0.0.1:${port}`], {
    stdio: ['ignore', 'pipe', 'pipe'],
    windowsHide: true,
  });
  let url = null, log = '', closed = false;

  const read = async (chunk) => {
    if (url) return;
    log = (log + chunk).slice(-8000);
    url = log.match(URL_PATTERN)?.[0] ?? null;
    if (!url) return;
    // cloudflared linki hemen yazar ama link ancak bir iki dakika sonra açılır, süresi Cloudflare'e bağlıdır.
    // Bu yüzden link hemen verilir, açıldığı ayrıca bildirilir. Erken açanın DNS'i "yok" cevabını bir dakika saklar.
    onUrl(url);
    const ready = await waitUntil(() => reachable(new URL(url).hostname), { limit: 600_000 });
    if (ready && !closed) onReady(url);
  };
  child.stdout.on('data', read);
  child.stderr.on('data', read);

  child.on('error', (e) => {
    closed = true;
    onFail(`Davet linki açılamadı: ${e.message}`);
  });
  child.on('exit', (code) => {
    closed = true;
    if (code !== null) onFail(`Davet linki kapandı (kod ${code}).${url ? '' : `\n${log.split('\n').slice(-6).join('\n')}`}`);
  });

  const stop = () => child.kill();
  process.on('exit', stop);
  process.on('SIGINT', () => process.exit(0));
  process.on('SIGTERM', () => process.exit(0));
  return stop;
}

// check peş peşe iki kez başarılı olana kadar dener
export async function waitUntil(check, { every = 1000, limit = 120_000 } = {}) {
  const end = Date.now() + limit;
  let good = 0;
  while (Date.now() < end) {
    good = (await check().catch(() => false)) ? good + 1 : 0;
    if (good >= 2) return true;
    await new Promise((r) => setTimeout(r, every));
  }
  return false;
}

// Adres yayınlandı mı ve oyun gerçekten cevap veriyor mu? Sıradan DNS'e hiç sorulmaz:
// erken soru, "yok" cevabını bu bilgisayarın ve modemin önbelleğine yerleştirirdi.
async function reachable(host) {
  const [ip] = await publishedAt(host);
  return !!ip && await new Promise((resolve) => {
    const req = request({ host: ip, servername: host, path: '/icon.svg', headers: { host }, timeout: 5000 }, (res) => {
      res.resume();
      resolve(res.statusCode === 200);
    });
    req.on('error', () => resolve(false));
    req.on('timeout', () => { req.destroy(); resolve(false); });
    req.end();
  });
}

let authority = null;
async function publishedAt(host) {
  try {
    if (!authority) {
      const [ns] = await new Resolver({ timeout: 3000, tries: 2 }).resolveNs(DOMAIN);
      authority = new Resolver({ timeout: 3000, tries: 1 });
      authority.setServers([(await lookup(ns, { family: 4 })).address]);
    }
    return await authority.resolve4(host);
  } catch (e) {
    if (e.code === 'ENOTFOUND' || e.code === 'ENODATA') return [];
    // Ağ, dışarıdaki DNS'e doğrudan sormaya izin vermiyor: en azından tüneli sına
    authority = null;
    return [(await lookup(DOMAIN, { family: 4 })).address];
  }
}
