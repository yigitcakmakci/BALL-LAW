// Örf: masanın çoğunluğuyla kalıcı olan yasa. Her oyunun bir örfü vardır; sonraki maçlara, haftaya da olsa, yürürlükte başlar.
// Tek kaldırma yolu mahkemedir. veri/orf.json içinde durur (git dışında); klasör verilmezse yalnızca bellekte.
import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { LAW_NAME, MODES } from '../public/modes.js';
import { COLORS } from '../public/shared.js';

const DAY = 864e5;
const text = (v, most) => (typeof v === 'string' && v.trim() ? v.trim().slice(0, most) : null);
// Dosya elle bozulmuş ya da kart oyundan kalkmış olabilir: uymayan atlanır
function sound(mode, r) {
  const m = MODES[mode], own = text(r?.text, 60), ok = m?.who && (own || (Object.hasOwn(m.who, r?.who) && Object.hasOwn(m.what, r?.what)));
  return ok && Number.isFinite(r.since) ? { ...(own ? { text: own } : { who: r.who, what: r.what }), title: text(r.title, LAW_NAME), name: text(r.name, 14) ?? 'Meçhul', color: COLORS[r.color] ? r.color : 7, since: r.since } : null;
}

export class Customs {
  constructor(dir = null, { now = Date.now, log = () => {} } = {}) {
    Object.assign(this, { now, log, list: new Map(), file: dir && join(dir, 'orf.json') });
    if (!this.file) return;
    try {
      mkdirSync(dir, { recursive: true });
      for (const [mode, r] of Object.entries(JSON.parse(readFileSync(this.file, 'utf8')))) { const kept = sound(mode, r); if (kept) this.list.set(mode, kept); }
    } catch (e) { // bozuk dosyanın üstüne yazılmaz, kenara ayrılır
      if (e.code === 'ENOENT') return;
      log(`Örf dosyası okunamadı, boş başlandı: ${e.message}`);
      try { renameSync(this.file, `${this.file}.bozuk-${now()}`); } catch { this.file = null; }
    }
  }
  get(mode) { return this.list.get(mode) ?? null; }
  age(mode) { const r = this.get(mode); return r ? Math.max(0, Math.floor((this.now() - r.since) / DAY)) : 0; } // gün
  set(mode, rule) { const r = sound(mode, { ...rule, name: rule.ownerName, color: rule.ownerColor, since: this.now() }); if (r) { this.list.set(mode, r); this.save(); } return r; }
  // Bu arada başka bir oda yenisini koyduysa düşen yasa o değildir
  drop(mode, rule) { const r = this.get(mode); if (!r || ['who', 'what', 'text'].some((k) => (r[k] ?? null) !== (rule[k] ?? null))) return false; this.list.delete(mode); this.save(); return true; }
  save() {
    if (!this.file) return;
    try { writeFileSync(`${this.file}.yeni`, JSON.stringify(Object.fromEntries(this.list), null, 1)); renameSync(`${this.file}.yeni`, this.file); } catch (e) { this.log(`Örf yazılamadı: ${e.message}`); }
  }
}
