// Botların divandaki aklı. Her birinin sadakati, hırsı ve hafızası vardır; insanın gördüğünden fazlasını görmezler.
import { LETTERS, WALL } from './rules.js';
const { floor, max, min } = Math;

export class Vizier {
  constructor(c, p, rng = Math.random) {
    Object.assign(this, { c, p, rng, loyal: 0.15 + rng() * 0.8, greed: 0.8 + rng() * 0.7, grudge: c.crew.map(() => 0), stamp: -1, read: 0, seen: null });
  }
  any(list) { return list[floor(this.rng() * list.length)]; }

  think(dt) {
    const { c, p } = this, me = c.pashas[p];
    if (this.stamp !== c.season * 10 + c.sitting) this.wake();
    if (me.sealed !== null) return;
    this.t += dt;
    for (; this.read < c.letters.length; this.read++) { const l = c.letters[this.read]; if (l.to === p) this.mail.push({ ...l, at: this.t + 1.2 + this.rng() * 2.5 }); }
    for (const l of this.mail) if (!l.done && this.t >= l.at) { l.done = true; this.answer(l); }
    if (this.t >= this.writeAt) { this.writeAt = this.t + 3 + this.rng() * 5; this.write(); }
    if (this.t >= this.sealAt && !this.mail.some((l) => !l.done)) { c.write(p, this.plan()); c.seal(p); }
  }
  wake() {
    const { c, p } = this, s = c.script;
    this.stamp = c.season * 10 + c.sitting;
    Object.assign(this, { t: 0, mail: [], read: 0, trust: new Set(), aims: [], writeAt: 1.5 + this.rng() * 4, sealAt: 9 + this.rng() * 12 });
    for (let i = 0; i < this.grudge.length; i++) this.grudge[i] *= 0.7;
    const last = this.seen === s ? null : s; this.seen = s; // geçen divanda olanlar akılda kalır
    if (!last) return;
    for (const o of last.oaths) if (!o.kept && o.to === p) this.grudge[o.by] += 3; else if (o.kept && o.to === p) this.grudge[o.by] -= 0.6;
    for (const o of last.orders) if (!o.help && last.start[o.to].owner === p && o.p !== p) this.grudge[o.p] += 1;
  }

  leader() { const top = max(...this.c.pashas.map((q) => q.gold)), all = this.c.pashas.flatMap((q, i) => (q.gold === top ? [i] : [])); return all.length === 1 ? all[0] : -1; }
  neighbours() { const { c, p } = this, turn = floor(this.rng() * c.n); return c.pashas.map((_, i) => (i + turn) % c.n).filter((i) => i !== p && c.borders(p, i)); } // sırası kurayla: eşitlikte hep aynı koltuk seçilmesin

  // --- mektup ---
  write() {
    const { c, p } = this, me = c.pashas[p], near = this.neighbours();
    if (me.sent >= LETTERS || !near.length || this.rng() < 0.25) return;
    const calm = near.filter((i) => this.grudge[i] < 1.5), prey = this.prey();
    if (me.promise === null && calm.length && this.rng() < 0.55) {
      const to = calm.filter((i) => i !== prey?.owner).sort((a, b) => this.grudge[a] - this.grudge[b])[0];
      if (to !== undefined) return void c.send(p, { to, kind: 'soz' });
    }
    if (this.rng() < 0.5) { const to = near.sort((a, b) => this.menace(b) - this.menace(a))[0]; if (!this.trust.has(to) && !c.letters.some((l) => l.by === p && l.to === to && l.kind === 'iste')) return void c.send(p, { to, kind: 'iste' }); }
    if (prey) { const to = this.any(c.map.lands[prey.land].near.map((i) => c.lands[i].owner).filter((o) => o !== null && o !== p && o !== prey.owner)); if (to !== undefined) c.send(p, { to, kind: 'hedef', land: prey.land }); }
  }
  answer(l) {
    const { c, p } = this;
    if (l.kind === 'soz') this.trust.add(l.by);
    if (l.kind === 'iste' && c.pashas[p].promise === null && this.grudge[l.by] < 1.5 && this.rng() < 0.65) c.send(p, { to: l.by, kind: 'soz' });
    if (l.kind === 'hedef' && this.grudge[l.by] < 2 && this.rng() < 0.6) this.aims.push(l.land);
  }
  menace(i) { const { c, p } = this; return c.holds(p).reduce((s, l) => s + c.map.lands[l].near.reduce((m, j) => m + (c.lands[j].owner === i ? c.lands[j].men : 0), 0), 0); }

  // --- emir ---
  worth(i) { // bir toprağın değeri
    const { c, p } = this, l = c.lands[i], kind = c.map.lands[i].kind;
    let v = kind === 'crown' ? 6.5 : kind === 'home' ? min(3, c.pashas[l.owner]?.gold ?? 0) * 0.9 : 2.6;
    if (l.owner !== null) v += max(0, this.grudge[l.owner]) * 0.7 + (l.owner === this.leader() ? 1.2 : 0);
    if (this.aims.includes(i)) v += 1.6;
    if (c.pashas[p].promise === l.owner && l.owner !== null) v -= this.loyal * 4.2;
    return v;
  }
  guard(i) { // karşıdaki tahmini savunma
    const { c, p } = this, l = c.lands[i], promised = l.owner !== null && c.pashas[p].promise === l.owner;
    if (l.owner === null) return l.men;
    const more = c.map.lands[i].near.reduce((s, j) => s + (c.lands[j].owner === l.owner ? c.lands[j].men : 0), 0);
    return (promised ? floor(l.men / 2) : l.men) + (c.map.lands[i].kind === 'home' && !c.pashas[l.owner].state.gate ? WALL : 0) + more * 0.18;
  }
  danger(i) { // bu toprağa gelebilecek asker
    const { c, p } = this, by = {};
    for (const j of c.map.lands[i].near) { const o = c.lands[j].owner; if (o !== null && o !== p) by[o] = (by[o] ?? 0) + c.lands[j].men * (this.trust.has(o) ? 0.25 : 1); }
    return Math.max(0, ...Object.values(by));
  }
  prey() {
    const { c, p } = this, all = [...new Set(c.holds(p).flatMap((i) => c.map.lands[i].near))].filter((j) => c.lands[j].owner !== null && c.lands[j].owner !== p);
    const land = all.sort((a, b) => this.worth(b) - this.guard(b) * 0.3 - this.worth(a) + this.guard(a) * 0.3)[0];
    return land === undefined ? null : { land, owner: c.lands[land].owner };
  }
  plan() {
    const { c, p } = this, own = c.holds(p), men = Object.fromEntries(own.map((i) => [i, c.lands[i].men])), used = {}, out = [], room = c.allowance(p), { near } = { near: (i) => c.map.lands[i].near };
    const options = [];
    for (const from of own) for (const to of near(from)) for (const all of [true, false]) {
      const n = all ? men[from] : Math.ceil(men[from] / 2); if (!n) continue;
      const owner = c.lands[to].owner;
      if (owner === p) { // sınıra takviye
        const need = this.danger(to) - men[to] - (c.map.lands[to].kind === 'home' ? WALL : 0), spare = this.danger(from) - (men[from] - n) - (c.map.lands[from].kind === 'home' ? WALL : 0);
        const v = max(0, min(need, n)) * 0.42 - max(0, min(spare, n)) * 0.42; if (v > 0.5) options.push({ from, to, all, v });
        continue;
      }
      const joint = this.aims.includes(to) ? 1.5 : 0, margin = n + joint - this.guard(to), win = 1 / (1 + Math.exp(-(margin - 0.2) * 0.9)), idle = max(0, men[from] - 5) * 0.12; // kalabalık ordu boş durmaz
      const leave = this.danger(from) - (men[from] - n) - (c.map.lands[from].kind === 'home' ? WALL : 0), risk = max(0, min(leave, 6)) * (c.map.lands[from].kind === 'home' ? 0.12 : 0.3);
      options.push({ from, to, all, v: win * this.worth(to) * this.greed - (1 - win) * n * 0.22 - risk + idle + (this.rng() - 0.5) * 1.1 });
    }
    options.sort((a, b) => b.v - a.v);
    for (const o of options) {
      if (out.length >= room || o.v < 0.35) break;
      if ((used[o.from] ?? 0) >= 1 && (o.all || used[o.from] === 2 || out.find((x) => x.from === o.from).all)) continue;
      if (out.some((x) => x.to === o.to && x.from !== o.from && this.rng() < 0.6)) continue;
      out.push({ from: o.from, to: o.to, all: o.all }); used[o.from] = (used[o.from] ?? 0) + 1;
    }
    return out;
  }
}
