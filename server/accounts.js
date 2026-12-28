// Hesaplar: ad, şifrenin özeti, ayarlar, fişler ve maç sicili. E-posta ya da başka kişisel bilgi tutulmaz.
// Hepsi tek JSON dosyasındadır (veri/hesaplar.json, git dışında). Klasör verilmezse yalnızca bellekte durur (testler).
import { createHash, randomBytes, randomUUID, scrypt, timingSafeEqual } from 'node:crypto';
import { copyFileSync, existsSync, mkdirSync, readFileSync, renameSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { cleanPrefs } from '../public/prefs.js';
import { PURSE } from '../public/town/luck.js';

export const PASS = { least: 6, most: 64 };
const NAME = 14, MOST = 5000; // ad boyu, hesap sayısı
const LIFE = 180 * 864e5, DOORS = 8; // oturumun ömrü ve kişi başı açık oturum
const SAVE = 3000; // değişen ne varsa bu aralıkla yazılır (ms)
const COST = { N: 2 ** 15, r: 8, p: 1, maxmem: 2 ** 26 };

// "PAYSİ", "paysi" ve "Pay Si" aynı addır; benzer adla başkasının yerine geçilemez
export const fold = (s) => String(s ?? '').toLocaleLowerCase('tr').normalize('NFKD').replace(/ı/g, 'i').replace(/[^\p{L}\p{N}]/gu, '');
const hashOf = (token) => createHash('sha256').update(token).digest('base64url');

// Şifre özeti bilerek yavaştır. Aynı anda en çok ikisi hesaplanır ki oyun takılmasın, sıra uzarsa yenisi alınmaz
let busy = 0;
const line = [];
async function digest(pass, salt) {
  if (line.length >= 20) throw new Error('yoğun');
  if (busy >= 2) await new Promise((r) => line.push(r)); else busy++;
  try {
    return await new Promise((ok, no) => scrypt(pass.normalize('NFC'), salt, 32, COST, (e, key) => (e ? no(e) : ok(key))));
  } finally { if (line.length) line.shift()(); else busy--; }
}
async function lock(pass) { const salt = randomBytes(16); return { salt: salt.toString('base64url'), hash: (await digest(pass, salt)).toString('base64url') }; }

// Herkesin görebileceği kadarı
export const card = (a) => {
  const rows = Object.values(a.record);
  return { name: a.name, title: a.title, titles: a.titles, matches: rows.reduce((s, r) => s + r[0], 0), wins: rows.reduce((s, r) => s + r[1], 0), modes: a.record, laws: a.laws, nights: a.nights, chips: a.purse.chips, since: a.since };
};
// Biten maçı sicile işler
export function addMatch(a, mode, { won = false, laws = 0 } = {}) {
  const row = a.record[mode] ??= [0, 0];
  row[0]++;
  if (won) row[1]++;
  a.laws += laws;
}

export class Accounts {
  constructor(dir = null, { now = Date.now, log = () => {} } = {}) {
    Object.assign(this, { now, log, list: new Map(), names: new Map(), doors: new Map(), saved: new Map(), mark: '' });
    this.file = dir && join(dir, 'hesaplar.json');
    if (!this.file) return;
    mkdirSync(dir, { recursive: true });
    this.load();
    this.timer = setInterval(() => this.flush(), SAVE);
    this.timer.unref();
  }

  // --- dosya ---------------------------------------------------------------------------

  // Bozuk dosyanın üstüne yazılmaz: kenara ayrılır, bir önceki açılışın yedeğinden devam edilir
  load() {
    const spare = `${this.file}.yedek`;
    for (const from of [this.file, spare]) {
      if (!existsSync(from)) continue;
      try {
        for (const a of JSON.parse(readFileSync(from, 'utf8')).hesaplar) this.adopt(a);
        if (from === this.file) { this.mark = this.stamp(); if (this.list.size) copyFileSync(this.file, spare); }
        return;
      } catch (e) {
        this.list.clear(); this.names.clear(); this.doors.clear(); this.saved.clear();
        const aside = `${from}.bozuk-${this.now()}`;
        renameSync(from, aside);
        this.log(`Hesap dosyası okunamadı (${e.message}), kenara ayrıldı: ${aside}`);
      }
    }
  }
  stamp() { try { const s = statSync(this.file); return `${s.mtimeMs}|${s.size}`; } catch { return ''; } }

  // Dosyadan gelen hesap. Odalar cüzdanın kendisini tuttuğu için nesneler değişmez, içleri değişir
  adopt(raw) {
    const a = { tally: {}, titles: [], title: null, ...raw }; // unvanlardan önce açılmış hesaplarda bunlar yok
    const old = this.list.get(a.id);
    if (old) { Object.assign(old.purse, a.purse); Object.assign(old, a, { purse: old.purse }); }
    const mine = old ?? a;
    this.list.set(mine.id, mine);
    this.names.set(fold(mine.name), mine);
    for (const d of mine.doors) this.doors.set(d.hash, mine);
    this.saved.set(mine.id, JSON.stringify(mine));
  }

  // Oyun iki kez açıldıysa öbürü de aynı dosyaya yazar: onun değiştirdikleri alınır, kimse kimseninkini silmez
  refresh() {
    if (!this.file || this.stamp() === this.mark) return;
    try {
      const { hesaplar } = JSON.parse(readFileSync(this.file, 'utf8'));
      this.mark = this.stamp();
      for (const a of hesaplar) { const mine = this.list.get(a.id); if (!mine || (a.at > mine.at && JSON.stringify(mine) === this.saved.get(a.id))) this.adopt(a); }
    } catch { /* öbürü tam yazarken denk gelindi, sonraki turda okunur */ }
  }

  // Değişen hesap varsa hepsini yeni dosyaya yazar, sonra eskisinin yerine koyar: yarım kalan yazma hiçbir şeyi bozmaz
  flush() {
    if (!this.file) return;
    this.refresh();
    const moved = [...this.list.values()].filter((a) => JSON.stringify(a) !== this.saved.get(a.id));
    if (!moved.length) return;
    for (const a of moved) a.at = this.now();
    try {
      const temp = `${this.file}.${process.pid}`;
      writeFileSync(temp, JSON.stringify({ hesaplar: [...this.list.values()] }), { mode: 0o600 });
      renameSync(temp, this.file);
      this.mark = this.stamp();
      for (const a of moved) this.saved.set(a.id, JSON.stringify(a));
      this.stuck = false;
    } catch (e) {
      if (!this.stuck) this.log(`Hesaplar kaydedilemedi, yeniden denenecek: ${e.message}`);
      this.stuck = true;
    }
  }
  close() { clearInterval(this.timer); this.flush(); }

  // --- giriş ------------------------------------------------------------------------------

  find(name) { return this.names.get(fold(name)) ?? null; }

  // Uygunsa null, değilse nedeni
  static fault(name, pass) {
    if (!name) return 'Önce adını yaz.';
    if (name.length > NAME || fold(name).length < 2) return 'Hesap adında en az iki harf ya da rakam olsun.';
    if (typeof pass !== 'string' || pass.length < PASS.least) return `Şifren en az ${PASS.least} karakter olsun.`;
    if (pass.length > PASS.most) return `Şifren en çok ${PASS.most} karakter olabilir.`;
    return fold(pass) === fold(name) ? 'Şifren adınla aynı olmasın.' : null;
  }

  async create(name, pass, prefs = {}) {
    const fault = Accounts.fault(name, pass), taken = { error: 'Bu ad alınmış. Seninse giriş yap, değilse başka bir ad seç.' };
    if (fault) return { error: fault };
    this.refresh();
    if (this.find(name)) return taken;
    if (this.list.size >= MOST) return { error: 'Yeni hesap için yer kalmadı.' };
    const key = await lock(pass), at = this.now();
    if (this.find(name)) return taken; // özet hesaplanırken başkası aldı
    const a = { id: randomUUID(), name, key, since: at, at, doors: [], prefs: cleanPrefs(prefs), purse: { chips: PURSE, broke: 0 }, used: false, record: {}, laws: 0, nights: 0, tally: {}, titles: [], title: null };
    this.list.set(a.id, a);
    this.names.set(fold(name), a);
    return { account: a, token: this.open(a) };
  }

  async check(a, pass) {
    if (typeof pass !== 'string' || pass.length > PASS.most) return false;
    return timingSafeEqual(await digest(pass, Buffer.from(a.key.salt, 'base64url')), Buffer.from(a.key.hash, 'base64url'));
  }
  async login(name, pass) {
    this.refresh();
    const a = this.find(name);
    if (!a) return { error: 'Bu adla açılmış hesap yok.' };
    return await this.check(a, pass) ? { account: a, token: this.open(a) } : { error: 'Şifre yanlış.', wrong: true };
  }

  // Tarayıcıya verilen anahtarın kendisi saklanmaz, yalnızca özeti
  open(a) {
    const token = randomBytes(32).toString('base64url'), hash = hashOf(token);
    a.doors.push({ hash, at: this.now() });
    while (a.doors.length > DOORS) this.doors.delete(a.doors.shift().hash);
    this.doors.set(hash, a);
    this.flush();
    return token;
  }
  bySession(token) {
    if (!token) return null;
    const hash = hashOf(token), a = this.doors.get(hash), door = a?.doors.find((d) => d.hash === hash), now = this.now();
    if (!door) return null;
    if (now - door.at > LIFE) { this.shut(token); return null; }
    if (now - door.at > 864e5) door.at = now; // kullanıldıkça uzar
    return a;
  }
  shut(token) {
    const hash = hashOf(token), a = this.doors.get(hash);
    if (!a) return;
    this.doors.delete(hash);
    a.doors = a.doors.filter((d) => d.hash !== hash);
    this.flush();
  }

  // Yeni şifre öbür cihazlardaki oturumları kapatır
  async rekey(a, pass) {
    a.key = await lock(pass);
    for (const d of a.doors) this.doors.delete(d.hash);
    a.doors = [];
    return this.open(a);
  }
  async change(a, old, pass) {
    const fault = Accounts.fault(a.name, pass);
    if (fault) return { error: fault };
    return await this.check(a, old) ? { account: a, token: await this.rekey(a, pass) } : { error: 'Şimdiki şifren yanlış.', wrong: true };
  }
  // Şifresini unutana geçici şifre; hesap yoksa null
  async reset(name) {
    const a = this.find(name);
    if (!a) return null;
    const pass = Array.from(randomBytes(8), (b) => 'abcdefghjkmnprstuvyz23456789'[b % 28]).join('');
    this.shut(await this.rekey(a, pass));
    return { name: a.name, pass };
  }
}
