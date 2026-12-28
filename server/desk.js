// Hesap gişesi: tarayıcının /hesap/ altındaki istekleri. Oturum anahtarı, sayfadaki kodun okuyamadığı bir çerezde durur.
import { cleanPrefs } from '../public/prefs.js';
import { cleanText } from './room.js';
import { card } from './accounts.js';

const COOKIE = 'kkk', YEAR = 31_536_000, BODY = 4096;

export const sessionOf = ({ headers }) => (headers.cookie ?? '').match(/(?:^|;\s*)kkk=([\w-]{20,90})(?:;|$)/)?.[1] ?? null;
const isLocal = (req) => /^(::ffff:)?127\.|^::1$/.test(req.socket.remoteAddress ?? '');
// Tünelden gelenin gerçek adresi başlıktadır; başlığa yalnızca bu bilgisayardan bağlanan tünel yazabilir
const addressOf = (req) => (isLocal(req) && req.headers['cf-connecting-ip']) || req.socket.remoteAddress || '?';

// Aynı anahtarla span süresinde en çok most deneme
export class Brake {
  constructor(most, span, now = Date.now) { Object.assign(this, { most, span, now, hits: new Map() }); }
  recent(key) { const t = this.now(); return (this.hits.get(key) ?? []).filter((at) => t - at < this.span); }
  full(key) { return this.recent(key).length >= this.most; }
  hit(key) {
    if (this.hits.size > 2000) for (const k of this.hits.keys()) if (!this.recent(k).length) this.hits.delete(k);
    this.hits.set(key, [...this.recent(key), this.now()]);
  }
}

const read = (req) => new Promise((ok, no) => {
  let text = '';
  req.setEncoding('utf8');
  req.on('data', (d) => { text += d; if (text.length > BODY) { no(new Error('uzun')); req.destroy(); } });
  req.on('end', () => { try { const m = JSON.parse(text); if (m && typeof m === 'object') ok(m); else no(new Error('biçim')); } catch (e) { no(e); } });
  req.on('error', no);
});

// changed(hesap): odadakiler de görsün diye
export function createDesk(accounts, changed = () => {}) {
  const guesses = new Brake(8, 300_000), siege = new Brake(40, 300_000), births = new Brake(10, 3_600_000); // kişinin yanlış şifresi, bir hesaba herkesten gelen yanlışlar, aynı yerden açılan hesap

  return async function serve(req, res, path) {
    const reply = (status, body, headers = {}) => res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff', ...headers }).end(JSON.stringify(body));
    const safe = !!req.headers['cf-ray'] || req.headers['x-forwarded-proto'] === 'https';
    const cookie = (token) => ({ 'set-cookie': `${COOKIE}=${token ?? ''}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${token ? YEAR : 0}${safe ? '; Secure' : ''}` });
    const token = sessionOf(req), me = accounts.bySession(token), about = (a) => ({ me: card(a), prefs: a.prefs });
    if (path === 'ben' && req.method === 'GET') return reply(200, me ? about(me) : { me: null });
    if (req.method !== 'POST' || !/^application\/json/.test(req.headers['content-type'] ?? '')) return reply(404, { text: 'Bulunamadı' });

    let m;
    try { m = await read(req); } catch { return res.headersSent || req.destroyed ? undefined : reply(400, { text: 'Anlaşılmadı.' }); }
    const from = addressOf(req), slow = { text: 'Çok deneme oldu, beş dakika sonra yeniden dene.' };
    // Yanlış şifreler sayılır; önce hesaba, sonra deneyene bakılır
    const guarded = async (a, work) => {
      const mine = `${from}|${a?.id}`;
      if (a && (guesses.full(mine) || siege.full(a.id))) return reply(429, slow);
      const got = await work();
      if (got.wrong) { guesses.hit(mine); siege.hit(a.id); }
      return got.error ? reply(400, { text: got.error }) : reply(200, about(got.account), cookie(got.token));
    };

    try {
      if (path === 'ac') {
        if (births.full(from)) return reply(429, { text: 'Buradan çok hesap açıldı, bir saat sonra yeniden dene.' });
        const got = await accounts.create(cleanText(m.name ?? '', 14), m.pass, m.prefs);
        if (got.error) return reply(400, { text: got.error });
        births.hit(from);
        return reply(200, about(got.account), cookie(got.token));
      }
      if (path === 'gir') { const name = cleanText(m.name ?? '', 14); return await guarded(accounts.find(name), () => accounts.login(name, m.pass)); }
      if (path === 'cik') { if (token) accounts.shut(token); return reply(200, { me: null }, cookie(null)); }
      if (!me) return reply(401, { text: 'Oturumun kapanmış, yeniden giriş yap.' });
      if (path === 'ayar') { me.prefs = { ...me.prefs, ...cleanPrefs(m.prefs) }; return reply(200, {}); }
      if (path === 'unvan') { // yalnızca kazandığını takabilir, null çıkarır
        if (m.id !== null && !me.titles.includes(m.id)) return reply(400, { text: 'Bu unvanı kazanmadın.' });
        me.title = m.id; changed(me); return reply(200, about(me));
      }
      if (path === 'sifre') return await guarded(me, () => accounts.change(me, m.old, m.pass));
      return reply(404, { text: 'Bulunamadı' });
    } catch { return reply(503, { text: 'Sunucu şu an yoğun, birazdan yeniden dene.' }); }
  };
}
