// El Kızartmaca: yasa yazılırken bekleyenler elini karta koyup resmini kapatır, yazan o ele vurur.
// Eller odanın durumuna girmez, küçük iletiler olarak gider; yalnızca resim kapanır, kart yine seçilebilir.
const GAP = 60; // iki kıpırtı arası en az (ms)
const SORE = 3000; // tokat yiyen el bu kadar çekilir
const LAST = 5000, BOT_LAST = 1500; // süre biterken eller çekilir
const LATE = 250; // yazanın ekranında hâlâ duran ele vurulmuştur
const { random } = Math;

export class Hands {
  constructor(room) { Object.assign(this, { room, pick: null, down: new Map(), last: new Map(), sore: new Map(), lifted: new Map() }); }

  live() {
    const { room } = this; if (room.phase !== 'picking' || !room.pick) return null;
    if (this.pick !== room.pick) { this.pick = room.pick; for (const m of [this.down, this.last, this.sore, this.lifted]) m.clear(); }
    return room.pick;
  }
  tell(msg, but) { const data = JSON.stringify(msg); for (const q of this.room.players) if (q.id !== but) q.send?.(data); }

  // m: { k: 'who-dash' | null, x, y } (x, y: resmin içinde 0..1)
  put(p, m) {
    const pick = this.live(), now = Date.now(); if (!pick || pick.by === p.id) return;
    if (m.k === null) return this.lift(p.id);
    const author = this.room.find(pick.by), [, kind, id] = /^(who|what)-(\w{1,24})$/.exec(m.k) ?? [];
    if (!author || !kind || !pick[kind].includes(id) || (kind === 'who' && pick.secret) || !Number.isFinite(m.x) || !Number.isFinite(m.y)) return;
    if ((this.sore.get(p.id) ?? 0) > now || now - (this.last.get(p.id) ?? 0) < GAP) return;
    if (this.room.phaseEndsAt - now < (author.bot ? BOT_LAST : LAST)) return this.lift(p.id);
    const fresh = !this.down.has(p.id), at = (v) => Math.round(Math.min(1, Math.max(0, v)) * 100) / 100;
    this.last.set(p.id, now); this.down.set(p.id, m.k);
    this.tell({ t: 'el', id: p.id, k: m.k, x: at(m.x), y: at(m.y) }, p.id);
    if (fresh && author.bot) this.later(900 + random() * 1500, () => this.slap(author, p.id));
  }
  lift(id) { if (!this.down.delete(id)) return; this.lifted.set(id, Date.now()); this.tell({ t: 'el', id, k: null }, id); }

  slap(p, id) {
    const pick = this.live(), now = Date.now(); if (!pick || pick.by !== p.id) return;
    if (!this.down.has(id) && now - (this.lifted.get(id) ?? 0) > LATE) return;
    this.down.delete(id); this.lifted.delete(id); this.sore.set(id, now + SORE);
    this.room.note(id, 'tokat'); this.room.note(p.id, 'samar');
    this.tell({ t: 'tokat', id });
  }

  later(ms, act) { const { pick } = this; setTimeout(() => { if (!this.room.closed && this.live() === pick) act(); }, ms).unref(); }

  // Botlar da arada bir insanın önüne elini uzatır
  tease() {
    const pick = this.live(); if (!pick || pick.blank || this.room.find(pick.by)?.bot) return;
    const bots = this.room.players.filter((q) => q.bot), bot = bots[Math.floor(random() * bots.length)]; if (!bot || random() < 0.45) return;
    const cards = [...(pick.secret ? [] : pick.who.map((id) => `who-${id}`)), ...pick.what.map((id) => `what-${id}`)], k = cards[Math.floor(random() * cards.length)];
    this.later(2500 + random() * 4000, () => { this.put(bot, { k, x: 0.5, y: 0.5 }); this.later(1200 + random() * 1600, () => this.lift(bot.id)); });
  }
}
