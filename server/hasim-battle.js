// HASIMLAR'ın kuralları: PvP'nin turu, takımsız. Herkesin bir hedefi vardır ve onu yalnızca kendisi bilir.
// Silahlar, haritalar, hareket ve hasar server/battle.js'ten olduğu gibi gelir. Orada "takım" olan yer burada tek kişidir:
// her oyuncu kendi takımıdır, bu yüzden herkes yalnızca kendi gördüğünü görür.
import { Battle } from './battle.js';
import { cellCenter, clear, isWall } from '../public/maps.js';
import { VISION, angleOf, aimOf, ticks } from '../public/pvp.js';
import { BACK, GUARD, LAW, LAWS, PLAIN, PRIZE, ROUND, STARE, TIP, WARY } from '../public/hasim/rules.js';
import { plan } from './hasim-bots.js';

const HEARING = 1100; // botun görmediği silah sesini duyduğu uzaklık
const { hypot, atan2, abs, min, max, round, PI } = Math;
const turn = (a) => { const t = (a + PI) % (PI * 2); return (t < 0 ? t + PI * 2 : t) - PI; };

export class RivalBattle extends Battle {
  constructor({ players, map, rng = Math.random, ...rest }) {
    super({ players: players.map((p, i) => ({ ...p, team: i % 2 })), map, rng, ...rest });
    this.players.forEach((p, i) => Object.assign(p, {
      team: i, kit: players[i].kit ?? {}, base: players[i].score ?? 0, // base: maçta önceki turlardan gelen puanı
      score: 0, hitlist: 0, others: 0, laws: 0, downs: 0, // hitlist: vurduğu hedefler, others: vurduğu başkaları, laws: yasasından gelen puan
      prey: null, sought: [], tip: null, tipAt: 0, stare: 0, eyeUntil: -1, waryAt: 0, fell: null, // sought: bu tur peşine düşenler
    }));
    this.risen = 0;
    this.seen = this.players.map(() => new Set());
    this.rumors = this.players.map(() => new Map());
    this.sites = [];
    for (let r = 0; r < this.map.rows; r++) for (let c = 0; c < this.map.cols; c++) if (!isWall(this.map, c, r)) this.sites.push(cellCenter(this.map, c, r));
    this.spread();
    this.deal();
    this.solo = true;
    this.look();
  }

  // Mürekkep yok, elenme yok: turu süre bitirir
  get zone() { return 6e4; }
  set zone(v) {}
  flood() {}
  checkOver() {}

  step() {
    super.step();
    if (this.over) return;
    this.rise(); this.watch(); this.inform();
    if (this.t >= ROUND) this.finish();
  }

  live(p) {
    if (!p.bot && !p.stand) return super.live(p);
    this.age(p);
    this.act(p, plan(this, p));
  }
  shoot(p, cmd) { if (p.fresh > this.t) p.fresh = p.shield = 0; super.shoot(p, cmd); }

  // --- hedefler ---

  // Tur başında tek halka: herkesin bir hedefi, bir avcısı olur
  deal() {
    const ring = [...this.players];
    for (let i = ring.length - 1; i > 0; i--) { const j = Math.floor(this.rng() * (i + 1)); [ring[i], ring[j]] = [ring[j], ring[i]]; }
    ring.forEach((p, i) => this.aimAt(p, ring[(i + 1) % ring.length]));
  }
  aimAt(p, prey) { p.prey = prey.id; prey.sought.push(p.id); p.tipAt = this.t + 1.5; this.said.push({ e: ['hedef', prey.id], only: p.id }); }

  // Hedefini vuran yenisini alır: peşinde en az kişi olan; az önce vurduğu ve onu arayan en sona kalır. Başkasının hedefi değişmez.
  renew(p, last) {
    const cost = (q) => this.players.filter((o) => o !== p && o.prey === q.id).length * 2 + (q.prey === p.id ? 1 : 0) + (q.alive ? 0 : 0.5) + this.rng() * 0.4;
    const others = this.players.filter((q) => q !== p), rest = others.filter((q) => q.id !== last);
    const [next] = (rest.length ? rest : others).map((q) => ({ q, c: cost(q) })).sort((a, b) => a.c - b.c);
    this.aimAt(p, next.q);
  }

  // Avcı nişanını hedefine çevirince hedefin ensesi karıncalanır. Kim olduğunu söylemez.
  watch() {
    const on = new Set();
    for (const h of this.alive()) {
      const p = this.byId.get(h.prey);
      if (!p?.alive || p.fresh > this.t || !this.seen[h.team].has(p)) continue;
      const dx = p.x - h.x, dy = p.y - h.y;
      if (hypot(dx, dy) < STARE.far && abs(turn(atan2(dy, dx) - angleOf(h.aim))) < STARE.cone) on.add(p);
    }
    for (const p of this.players) {
      p.stare = on.has(p) ? p.stare + 1 : 0;
      if (p.stare < ticks(STARE.hold)) continue;
      if (p.eyeUntil < this.t) { this.said.push({ e: ['ense'], only: p.id }); if (this.t >= p.waryAt) { p.waryAt = this.t + WARY; this.fire('watched', p); } }
      p.eyeUntil = this.t + STARE.stay;
    }
  }

  // Belli aralıkla hedefin o anki yeri haber verilir; zaten görüyorsa beklenir
  inform() {
    for (const p of this.alive()) {
      if (this.t < p.tipAt) continue;
      const prey = this.byId.get(p.prey);
      if (!prey.alive || this.seen[p.team].has(prey)) { p.tipAt = this.t + 1.5; continue; }
      p.tip = { x: round(prey.x), y: round(prey.y), at: this.t }; p.tipAt = this.t + TIP;
      this.said.push({ e: ['ihbar', p.tip.x, p.tip.y], only: p.id });
    }
  }

  // --- can, puan ve dönüş ---

  hurt(p, amount, o) { if (!(p.fresh > this.t)) super.hurt(p, amount, o); }

  eliminate(p, ...rest) {
    super.eliminate(p, ...rest);
    const fall = this.falls.at(-1), { killer: id, rule } = fall, killer = this.byId.get(id), prize = killer?.prey === p.id, author = rule && this.byId.get(rule.owner);
    Object.assign(p, { backAt: this.t + BACK, downs: p.downs + 1, stare: 0, eyeUntil: -1, fell: { by: id, prize } });
    if (author && author !== p && author.laws < LAWS) { author.laws += LAW; author.score += LAW; fall.paid = author.id; this.said.push({ e: ['yasa', p.id], only: author.id }); }
    if (!killer) return;
    fall.prize = prize;
    killer.score += prize ? PRIZE : PLAIN;
    if (prize) killer.hitlist++; else killer.others++;
    this.said.push({ e: ['av', killer.id, p.id, prize ? 1 : 0, round(p.x), round(p.y)] });
    if (prize) { this.renew(killer, p.id); this.fire('prized', killer); }
  }

  checkTriggers() {
    super.checkTriggers();
    if (this.tick % ticks(5) || !this.rules.some((r) => r.who === 'leader')) return;
    const sum = (p) => p.base + p.score, top = max(...this.players.map(sum));
    if (top > 0) for (const p of this.alive()) if (sum(p) === top) this.fire('leader', p);
  }

  // Tur başı: haritaya birbirinden uzak dağılırlar
  spread() {
    const taken = [];
    for (const p of this.players) {
      const gap = (s) => (taken.length ? min(...taken.map((o) => hypot(o.x - s.x, o.y - s.y))) : 0) + this.rng() * 160;
      const at = this.sites.map((s) => ({ s, g: gap(s) })).sort((a, b) => b.g - a.g)[0].s;
      taken.push(at); Object.assign(p, { x: at.x, y: at.y, aim: aimOf(atan2(-at.y, -at.x)), past: [] });
    }
  }

  // Düşen, herkese uzak ve kimsenin görmediği bir yerde döner. Bombaları geri gelmez
  rise() {
    for (const p of this.players) {
      if (p.alive || this.t < p.backAt) continue;
      const all = this.alive(), worth = (s) => {
        const near = min(900, ...all.map((o) => hypot(o.x - s.x, o.y - s.y)));
        return near - (all.some((o) => hypot(o.x - s.x, o.y - s.y) < VISION && clear(this.map, o.x, o.y, s.x, s.y)) ? 500 : 0) + this.rng() * 140;
      };
      const at = this.sites.map((s) => ({ s, w: worth(s) })).sort((a, b) => b.w - a.w)[0].s;
      Object.assign(p, {
        x: at.x, y: at.y, vx: 0, vy: 0, aim: aimOf(atan2(-at.y, -at.x)), alive: true, hp: 100, maxHp: 100, size: 1, cool: ticks(0.3), fresh: this.t + GUARD, shield: ticks(GUARD),
        inbox: [], past: [], mind: { skill: p.mind.skill, calm: p.mind.calm }, lastHit: null, lastRule: null, hideRule: null, shieldRule: null, bounceRule: null, low: false, stillT: 0,
        reload: 0, heat: 0, dashCd: 0, dashT: 0, slide: 0, reverse: 0, boost: 0, jam: 0, bounce: 0, hide: 0, reveal: 0, flash: 0, odd: 0,
      });
      this.equip(p.id, { gun: p.kit.gun, armor: p.kit.armor });
      this.risen++;
      this.said.push({ e: ['dondu', p.id, at.x, at.y], x: at.x, y: at.y, team: p.team });
    }
  }

  // Puan, eşitse az düşen, o da eşitse çok hasar veren öndedir. Sonuncu yasa yazar
  rank() { return [...this.players].sort((a, b) => b.score - a.score || a.downs - b.downs || b.dealt - a.dealt); }
  finish() {
    const list = this.rank();
    this.winner = list[0].id; this.author = list.at(-1).id;
    this.over = true; this.queue = []; this.bombs = []; this.nades = [];
  }

  // --- görüş: takımın değil, herkesin kendi gözü ---

  look() {
    if (!this.solo) return; // kurucu bitmeden çağrılır
    const all = this.bodies();
    for (const p of this.players) {
      const seen = new Set();
      if (p.alive) for (const b of all) if (b.team !== p.team && (b.reveal > 0 || this.spots(p, b))) { seen.add(b); if (!b.hide && !b.decoy) this.rumor(p.team, b, 0); }
      this.seen[p.team] = seen;
    }
  }
  // blur verilmediyse bir silah sesidir: yakındakiler duyar ama kimin attığını bilmez
  rumor(team, b, blur) {
    if (blur !== undefined) return super.rumor(team, b, blur);
    for (const p of this.alive()) if (p !== b && hypot(p.x - b.x, p.y - b.y) < HEARING) this.rumors[p.team].set('ses', { x: b.x + (this.rng() - 0.5) * 130, y: b.y + (this.rng() - 0.5) * 130, at: this.t });
  }

  // Herkese kendi karesi. sir yalnızca bakana gider: hedefi, ensesindeki göz, dönüşüne kalan. Bu tur oynamayan, öndekinin gözünden izler ve hiçbir hedefi öğrenmez
  views(viewers) {
    const score = this.players.map((p) => [p.id, p.score, p.downs, p.alive ? 1 : 0]), [first] = this.rank();
    const out = viewers.map(({ id }) => {
      const p = this.byId.get(id), { team } = p ?? first;
      return {
        ...this.scene(team), me: p?.alive ? { ...p, hp: Math.ceil(p.hp), armor: Math.ceil(p.armor) } : null,
        e: this.heard(team).filter((s) => !s.only || s.only === id).map((s) => s.e), score, left: max(0, ROUND - this.t),
        sir: p ? { prey: p.prey, eye: p.eyeUntil > this.t ? 1 : 0, back: p.alive || this.over ? 0 : max(0, p.backAt - this.t), fell: p.alive ? null : p.fell } : { prey: 0, eye: 0, back: 0, fell: null },
      };
    });
    this.said = [];
    return out;
  }
}
