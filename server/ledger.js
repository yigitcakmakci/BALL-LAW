// Maç kaydı: biten ya da yarıda kalan her maç veri/maclar.jsonl dosyasına bir satır olur. Yalnızca sayılar yazılır: ad, elle yazılmış
// yasa metni ve oda kodu tutulmaz, oyuncular "1. oyuncu, 2. oyuncu" sırasıyladır. Hiçbir yere gönderilmez. Özeti: npm run kayit
import { appendFileSync, existsSync, mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { FINALE, MODES, ruleText } from '../public/modes.js';
import { nameOf } from '../public/deck.js';
import { matchPoints } from './evening.js';

const FILE = 'maclar.jsonl', sec = (ms) => Math.round(ms / 1000);

// Süren maçın defteri
export class Entry {
  turns = []; seats = new Map(); left = []; playing = null;
  constructor(room, now = Date.now()) { this.at = now; this.law = room.law; this.night = room.evening ? room.evening.matches.length + 1 : 0; for (const p of room.players) this.seat(p); }
  seat(p) { if (!this.seats.has(p.id)) this.seats.set(p.id, this.seats.size + 1); return this.seats.get(p.id); }
  // Odanın her evre değişiminde: turların süresi buradan çıkar
  phase(name, now = Date.now()) { if (this.playing !== null && name !== 'playing') { this.turns.push(sec(now - this.playing)); this.playing = null; } if (name === 'playing' && this.playing === null) this.playing = now; }
  leave(p, round) { if (!p.bot) this.left.push({ oyuncu: this.seat(p), tur: round }); }

  // son: bitti | bozuldu | eksildi | kapandi
  close(room, son, now = Date.now()) {
    this.phase('', now); const { players, match, history, mode } = room, no = (id) => this.seats.get(id) ?? null, played = players.filter((p) => p.played), points = son === 'bitti' ? matchPoints(played, match?.wins, match?.coop) : new Map(), people = players.filter((p) => !p.sub);
    return {
      tarih: new Date(this.at).toISOString().slice(0, 16), mod: mode, harita: match?.map ?? room.map ?? null, son, sure: sec(now - this.at), turlar: this.turns, law: this.law, deste: this.law ? nameOf(mode, room.decks[mode] ?? []) ?? 'ozel' : null, gece: this.night, insan: people.filter((p) => !p.bot).length, bot: players.length - people.filter((p) => !p.bot).length,
      skor: match?.wins ? [...match.wins] : null, kazanan: [...points].filter(([, v]) => v.won).map(([id]) => no(id)),
      oyuncular: players.map((p) => ({ oyuncu: this.seat(p), bot: p.bot ? 1 : 0, takim: MODES[mode].teams ? p.team : null, puan: p.score, tur: p.wins, oynadi: p.played, sayilar: Object.fromEntries(Object.entries(p.deeds).filter(([, n]) => typeof n === 'number')) })),
      yasalar: history.map((r) => ({ kim: r.who ?? null, ne: r.what ?? null, elle: r.text ? 1 : 0, yazan: no(r.owner), tur: r.round, tuttu: r.kills, gizli: r.wasSecret ? 1 : 0, iptal: r.cancelled ? 1 : 0, rusvet: r.bribe?.points ?? 0 })), cikanlar: this.left,
    };
  }
}

export class Ledger {
  rows = []; // klasör verilmediyse (testler) kayıt burada kalır
  constructor(dir = null, { log = () => {} } = {}) { Object.assign(this, { dir, log }); }
  write(row) {
    if (!this.dir) return void this.rows.push(row);
    try { mkdirSync(this.dir, { recursive: true }); appendFileSync(join(this.dir, FILE), `${JSON.stringify(row)}\n`); } catch (e) { if (!this.sick) this.log(`Maç kaydı yazılamadı: ${e.message}`); this.sick = true; } // oyun bunun için durmaz
  }
}

export const readLedger = (dir) => (existsSync(join(dir, FILE)) ? readFileSync(join(dir, FILE), 'utf8').split('\n').flatMap((l) => { try { return l ? [JSON.parse(l)] : []; } catch { return []; } }) : []);

// Mod mod özet: denge ayarı buna bakılarak yapılır
export function digest(rows) {
  const out = [], mean = (l) => (l.length ? l.reduce((a, b) => a + b, 0) / l.length : 0), most = (list, n = 3) => Object.entries(list.reduce((m, k) => ({ ...m, [k]: (m[k] ?? 0) + 1 }), {})).sort((a, b) => b[1] - a[1]).slice(0, n);
  for (const mod of Object.keys(MODES)) {
    const all = rows.filter((r) => r.mod === mod), done = all.filter((r) => r.son === 'bitti'); if (!all.length) continue;
    const turns = done.flatMap((r) => r.turlar), laws = all.flatMap((r) => r.yasalar).filter((y) => y.kim && Object.hasOwn(MODES[mod].who, y.kim) && Object.hasOwn(MODES[mod].what, y.ne)), mixed = done.filter((r) => r.insan && r.bot && r.kazanan.length === 1), human = mixed.filter((r) => !r.oyuncular.find((p) => p.oyuncu === r.kazanan[0])?.bot), quits = all.reduce((n, r) => n + r.cikanlar.length, 0);
    out.push(`${MODES[mod].name}: ${done.length} maç bitti${all.length > done.length ? `, ${all.length - done.length} yarıda kaldı` : ''}`);
    if (done.length) out.push(`  Maç ${(mean(done.map((r) => r.sure)) / 60).toFixed(1)} dk, tur ${mean(turns).toFixed(0)} sn (en kısa ${Math.min(...turns, Infinity)}, en uzun ${Math.max(...turns, 0)}), ortalama ${mean(done.map((r) => r.insan)).toFixed(1)} insan ${mean(done.map((r) => r.bot)).toFixed(1)} bot`);
    if (mixed.length) out.push(`  Botlu maçların %${Math.round((human.length / mixed.length) * 100)}'ini insan kazandı`);
    if (quits) out.push(`  Maç sürerken ${quits} kişi çıktı`);
    if (laws.length) { out.push(`  Çok yazılan: ${most(laws.map((y) => ruleText({ who: y.kim, what: y.ne }, mod))).map(([t, n]) => `${t} (${n})`).join(', ')}`); const idle = most(laws.filter((y) => !y.tuttu).map((y) => MODES[mod].who[y.kim].text)); if (idle.length) out.push(`  Hiç tutmayan "kim": ${idle.map(([t, n]) => `${t} (${n})`).join(', ')}`); const cut = most(laws.filter((y) => y.iptal).map((y) => MODES[mod].what[y.ne].text)); if (cut.length) out.push(`  İptal edilen "ne olur": ${cut.map(([t, n]) => `${t} (${n})`).join(', ')}`); }
  }
  const crowns = rows.filter((r) => r.mod === FINALE && r.son === 'bitti'), kept = crowns.filter((r) => r.oyuncular.find((p) => p.oyuncu === r.kazanan[0])?.sayilar.t_lider); if (crowns.length) out.push(`${MODES[FINALE].name}: ${crowns.length} kez oynandı, önde olan ${kept.length} kez birinciliğini korudu`);
  return out.length ? out.join('\n') : 'Henüz kayıtlı maç yok.';
}

if (process.argv[1] === fileURLToPath(import.meta.url)) console.log(digest(readLedger(process.env.VERI ?? fileURLToPath(new URL('../veri/', import.meta.url)))));
