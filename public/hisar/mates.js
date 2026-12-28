// Kale arkadaşları: kapısını tutan, kazanını döken, darda kalana asker yollayan bot nöbetçiler.
import { CX, CY, THICK, probe, spot } from './keep.js';
import { SUPPLY, TROOPS } from './siege.js';
const { hypot, abs, floor } = Math;

export class Mate {
  constructor(siege, p, rng, skill = 0.6) { Object.assign(this, { siege, p, rng, skill, wait: rng() * 0.6, away: new Map(), sortie: null, called: -99, pick: 1 + rng() * 5 }); }

  // Bir kapının önündeki ve içindeki tehlike; yalnızca bot da oyuncu gibi meşaleden ve ışıktan bildiğini sayar
  threat(i) {
    const { siege } = this; let out = 0, inside = 0;
    for (const u of siege.units) {
      if (!u.side || !u.live || u.mode === 'gone' || u.mode === 'rout') continue;
      const at = probe(siege.keep, u.cx, u.cy);
      if (at.s < 0) { if (at.i === i) inside += u.live; } else if (at.i === i && at.s < 330) out += u.hidden ? u.torch * 3 : TROOPS[u.type].r > 15 ? 7 * u.live : u.live;
    }
    return { out, inside, need: inside * 1.5 + out * (siege.gates[i].broken ? 1.3 : 0.35 + 0.9 * (1 - siege.gates[i].hp / siege.gates[i].max)) + (siege.gates[i].bell > 0 ? 9 : 0) };
  }

  think(dt) {
    const { siege, p } = this, g = siege.gates[p];
    if (siege.over) return;
    if (siege.phase === 'rest') { if (!siege.guards[p].picked && (this.pick -= dt) < 0) { this.choose(); this.pick = 1.5 + this.rng() * 5; } }
    if ((this.wait -= dt) > 0) return;
    this.wait = 0.45 + (1 - this.skill) * 0.9 * this.rng();
    this.boil(g);
    const mine = siege.units.filter((u) => u.owner === p && u.live && u.mode !== 'rout'), foot = mine.filter((u) => u.type !== 'archer'), all = siege.gates.map((_, i) => this.threat(i)), own = all[p];
    if (g.hp < g.max * 0.4 && own.out + own.inside > 9 && siege.t - this.called > 16 && this.rng() < 0.5) { this.called = siege.t; siege.call(p); }
    if (siege.phase === 'rest') { this.sortie = null; for (const u of mine) this.home(u); if (g.open) siege.toggle(p); return; }
    // Sancak iniyorsa herkes avluya
    const lost = siege.near?.[1] > 0;
    let spare = own.need < 5 ? foot.length : own.need < 9 ? foot.length - 1 : 0;
    const needy = all.map((q, i) => ({ i, need: q.need - Math.min(Math.abs(i - p), siege.keep.n - Math.abs(i - p)) * 1.5 })).filter((q) => q.i !== p && q.need > 9).sort((a, b) => b.need - a.need)[0];
    for (const u of foot) {
      if (this.sortie?.id === u.id) continue;
      if (lost && (own.need < 14 || siege.flag < 0.6)) { this.go(u, CX, CY + 20); continue; }
      if (needy && spare > 0 && this.rng() < 0.35 + this.skill * 0.6) { spare--; const [x, y] = spot(siege.keep.sides[needy.i], -(THICK / 2 + 44), (this.rng() - 0.5) * 60); if (this.away.get(u.id) !== needy.i) { this.away.set(u.id, needy.i); siege.send(p, u.id, x, y); } continue; }
      this.home(u);
    }
    for (const u of mine) if (u.type === 'archer') {
      const to = own.need < 3 && needy && needy.need > 12 && this.skill > 0.5 ? needy.i : null;
      if (to === null) this.home(u); else if (this.away.get(u.id) !== to) { this.away.set(u.id, to); siege.send(p, u.id, ...spot(siege.keep.sides[to], 0, 70)); }
    }
    this.raid(foot, own, g);
  }
  go(u, x, y) { this.away.set(u.id, 'avlu'); if (hypot(u.post.x - x, u.post.y - y) > 60 && u.mode !== 'march') this.siege.send(this.p, u.id, x, y); }
  home(u) {
    const { siege, p } = this, q = siege.keep.sides[p], archer = u.type === 'archer', n = siege.units.filter((o) => o.owner === p && (o.type === 'archer') === archer && o.id < u.id).length;
    const [x, y] = archer ? spot(q, 0, n % 2 ? -80 : 80) : spot(q, -(THICK / 2 + 30 + floor(n / 2) * 44), (n % 2 ? 1 : -1) * 26), at = probe(siege.keep, u.post.x, u.post.y);
    if (u.mode === 'march' && !this.away.has(u.id)) return;
    if (this.away.delete(u.id) || (archer ? u.wall?.i !== p : at.i !== p || abs(at.s) > 150 || at.s > 0)) siege.send(p, u.id, x, y);
  }

  boil(g) { // önü kalabalıkken döker, kendi askeri oradaysa dökmez
    const { siege, p } = this;
    if (g.pot.load < 1) return;
    const [x, y] = spot(siege.keep.sides[p], THICK / 2 + 40); let foes = 0, ours = 0;
    for (const m of siege.men) if (m.hp > 0 && m.u.mode !== 'gone' && hypot(m.x - x, m.y - y) < g.pot.r && m.at?.s > 0) m.side ? (foes += m.u.type === 'ram' ? 5 : 1) : ours++;
    if (foes >= 6 - this.skill * 1.5 && ours < 3) siege.pour(p);
  }

  // Atlıyla baskın: topçuyu ve okçuyu susturur, sonra kapı kapanır
  raid(foot, own, g) {
    const { siege, p } = this, s = this.sortie;
    if (s) {
      const u = siege.units[s.id], out = u?.live && u.mode !== 'rout' && probe(siege.keep, u.cx, u.cy).s > 0, crowd = own.inside + (siege.men.some((m) => m.side && m.hp > 0 && m.at?.s > 0 && hypot(m.x - g.x, m.y - g.y) < 95 && m.u.mode !== 'rout') ? 1 : 0);
      if (!u?.live || u.mode === 'rout') { this.sortie = null; if (g.open) siege.toggle(p); return; }
      if (s.back) { if (!out) { this.sortie = null; if (g.open) siege.toggle(p); } else if (!g.open && !g.broken && !crowd) siege.toggle(p); return; }
      if (out && g.open) siege.toggle(p);
      if ((s.t -= 0.7) < 0 || !siege.units[s.prey]?.live || siege.units[s.prey].mode === 'rout' || u.live < u.n * 0.5) { s.back = true; siege.send(p, u.id, ...spot(siege.keep.sides[p], -60)); if (!g.open && !g.broken) siege.toggle(p); return; }
      const prey = siege.units[s.prey];
      if (hypot(u.post.x - prey.cx, u.post.y - prey.cy) > 60) siege.send(p, u.id, prey.cx, prey.cy);
      return;
    }
    const horse = foot.find((u) => u.type === 'horse' && u.live > 3 && u.mode === 'hold'), prey = horse && this.rng() < this.skill * 0.4 && siege.units.find((u) => u.side && u.live && u.seen && u.mode === 'march' && (u.type === 'cannon' || u.type === 'archer') && hypot(u.cx - g.x, u.cy - g.y) < 380);
    const near = siege.men.some((m) => m.side && m.hp > 0 && m.at?.s > 0 && hypot(m.x - g.x, m.y - g.y) < 120);
    if (!prey || near || g.broken) return;
    this.sortie = { id: horse.id, prey: prey.id, t: 14, back: false };
    if (!g.open) siege.toggle(p);
    siege.send(p, horse.id, prey.cx, prey.cy);
  }

  choose() {
    const { siege, p } = this, { offer } = siege.guards[p], g = siege.gates[p], mine = siege.units.filter((u) => u.owner === p), worth = (k) => (SUPPLY[k].troop ? 3.2 - mine.filter((u) => u.type === k).length * 0.8 + (k === 'horse' ? -0.4 : 0) : k === 'fill' ? mine.reduce((a, u) => a + 1 - u.live / u.n, 0) * 2.2 : k === 'gate' ? 1.8 + (1 - g.low) * 1.6 : k === 'pot' ? 2 : 1.3) + this.rng() * 0.8;
    const best = offer.map((k, i) => [worth(k), i]).sort((a, b) => b[0] - a[0])[0];
    siege.choose(p, best[1]);
  }
}
