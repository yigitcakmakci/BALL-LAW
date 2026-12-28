// EMANET'in kuralları: PvP'nin turuna tik tak eden bir çanta ekler. Silahlar, haritalar, görüş ve hareket
// server/battle.js'ten olduğu gibi gelir; burada yalnızca çanta, dönüş ve turun nasıl bittiği vardır.
import { Battle } from '../../server/battle.js';
import { cellCenter, isWall, pushOut } from '../../public/maps.js';
import { B_FLASH, B_FRAG, B_SMOKE, B_SWITCH, STEP, angleOf, aimOf, radiusOf, ticks } from '../../public/pvp.js';
import { plan } from './mind.js';

export const SAFE = 25, LAST = 70; // çanta bu saniyeler arasında, herhangi bir anda patlar
export const FIZZ = 0.7; // patlamadan hemen önce duyulan cızırtı: son bir atışa yeter
export const SLOW = 0.72; // taşıyanın hızı
export const BACK = 5; // düşenin dönmesi (sn)
export const REACH = 420; // en uzun atış
export const GRIP = 0.8; // alan, bu süre geçmeden atamaz
export const BLAST_R = 300;
const BAG_R = 15, DRAG = 2.2, GUARD = 1.5; // GUARD: dönenin korunduğu süre
export const HURL = B_FRAG | B_SMOKE | B_FLASH; // taşıyan için bomba tuşları çantayı atar

const { hypot, cos, sin, atan2, exp, max, min } = Math;

// Tik taklar arası: ilk 25 saniye sabit, sonra giderek sık. Yalnızca geçen süreye bakar, patlama anını ele vermez
export const beatOf = (t) => (t < SAFE ? 1 : max(0.32, 1 - 0.68 * ((t - SAFE) / (LAST - SAFE))));

// Taşıyanın girdisi: ağır yürür, silah değiştiremez. Hem oyuncunun ekranında hem maçta işler
export function burden(cmd) {
  const l = hypot(cmd.x, cmd.y), k = l > SLOW + 0.01 ? SLOW / l : 1;
  return { ...cmd, x: cmd.x * k, y: cmd.y * k, bits: cmd.bits & ~B_SWITCH };
}

export class Emanet extends Battle {
  constructor({ players, map, rng = Math.random, ...rest }) {
    super({ players, map, rng, ...rest });
    for (const p of this.players) p.kit = players.find((q) => q.id === p.id).kit ?? {};
    // Orta çizgide, ortaya en yakın açık yer. Ortası duvarsa iki eş yerden biri
    const c = this.map.cols >> 1, m = this.map.rows >> 1, far = [...Array(m).keys()].find((k) => !isWall(this.map, c, m - k)), at = cellCenter(this.map, c, m + (rng() < 0.5 ? far : -far));
    this.bag = { x: at.x, y: at.y, vx: 0, vy: 0, by: null, last: [null, null], hands: 0, ban: null };
    this.fuse = SAFE + rng() * (LAST - SAFE);
    this.beats = 0; this.nextBeat = 0; this.fizz = false; this.loser = null; this.author = null;
  }

  // Mürekkep yok: turu yalnızca çanta bitirir
  get zone() { return 1e5; }
  set zone(v) {}
  flood() {}
  checkOver() {}

  step() {
    super.step();
    if (this.over) return;
    this.rise(); this.moveBag(); this.clock();
  }

  live(p) {
    if (!p.bot && !p.stand) return super.live(p);
    this.age(p);
    this.act(p, plan(this, p));
  }

  act(p, cmd) {
    if (this.bag.by !== p.id) return super.act(p, cmd);
    const go = cmd.bits & HURL, own = burden(cmd);
    super.act(p, { ...own, bits: own.bits & ~HURL });
    if (go) p.eager = true; // erken basılan, tutma süresi dolunca atılır
    if (p.eager && this.bag.by === p.id && p.tossAt <= this.tick) this.hurl(p, angleOf(cmd.aim), max(90, min(REACH, cmd.far ?? 420)));
  }
  shoot(p, cmd) { p.fresh = p.shield = 0; super.shoot(p, cmd); } // ateş eden korumasını bırakır

  // --- çanta ---

  take(p) {
    const { bag } = this;
    bag.by = p.id; bag.last[p.team] = p.id; bag.hands++; bag.vx = bag.vy = 0;
    Object.assign(p, { slot: 1, reload: 0, heat: 0, cool: max(p.cool, ticks(0.2)), tossAt: this.tick + ticks(GRIP), eager: false });
    this.said.push({ e: ['al', p.id, Math.round(bag.x), Math.round(bag.y)] });
  }

  // Elden çıkar. p bir an yeniden alamaz
  release(p, vx, vy, wait) {
    const { bag } = this;
    Object.assign(bag, { by: null, x: p.x, y: p.y, vx, vy, ban: { id: p.id, until: this.t + wait } });
    if (p.guns[0]) Object.assign(p, { slot: 0, reload: 0, heat: 0, cool: max(p.cool, ticks(0.25)) });
    p.reveal = 0;
  }
  hurl(p, a, far) {
    p.tossAt = this.tick + ticks(0.4);
    this.release(p, cos(a) * far * DRAG, sin(a) * far * DRAG, 0.5);
    this.said.push({ e: ['at', p.id, Math.round(p.x), Math.round(p.y)] });
  }

  moveBag() {
    const { bag } = this, held = bag.by && this.byId.get(bag.by);
    if (held) { bag.x = held.x; bag.y = held.y; held.reveal = 2; held.slot = 1; return; } // taşıyanı herkes görür
    const k = exp(-DRAG * STEP); bag.vx *= k; bag.vy *= k;
    for (let i = 0; i < 2; i++) {
      bag.x += bag.vx * STEP / 2; bag.y += bag.vy * STEP / 2;
      const wall = pushOut(this.map, bag, BAG_R); if (!wall) continue;
      const l = hypot(wall.x, wall.y) || 1, nx = wall.x / l, ny = wall.y / l, into = bag.vx * nx + bag.vy * ny;
      if (into < 0) { bag.vx -= 1.5 * into * nx; bag.vy -= 1.5 * into * ny; if (into < -160) this.said.push({ e: ['tak', Math.round(bag.x), Math.round(bag.y)] }); }
    }
    let best = null, near = Infinity;
    for (const p of this.alive()) {
      const d = hypot(p.x - bag.x, p.y - bag.y) - radiusOf(p) - BAG_R;
      if (d < 4 && d < near && !(bag.ban?.id === p.id && this.t < bag.ban.until)) { near = d; best = p; }
    }
    if (best) this.take(best);
  }

  clock() {
    if (this.t >= this.nextBeat) { this.said.push({ e: ['tik', this.beats++] }); this.nextBeat = this.t + beatOf(this.t); }
    if (!this.fizz && this.fuse - this.t <= FIZZ) { this.fizz = true; this.said.push({ e: ['fitil'] }); }
    if (this.t >= this.fuse) this.blast();
  }

  // Hangi yarıda patladıysa o takım kaybeder. Yasayı o takımdan çantaya son dokunan yazar
  blast() {
    const { bag } = this, off = (p) => hypot(p.x - bag.x, p.y - bag.y);
    this.loser = bag.hands ? (bag.x < 0 ? 0 : 1) : null; // kimse dokunmadıysa tur sayılmaz
    if (this.loser !== null) { this.winner = 1 - this.loser; this.author = bag.last[this.loser] ?? this.players.filter((p) => p.team === this.loser).sort((a, b) => off(a) - off(b))[0].id; }
    for (const p of this.players) p.lastHit = null; // çantanın düşürdüğü kimsenin hanesine yazılmaz
    this.boom(bag, BLAST_R, 160, { how: 'canta' });
    this.said.push({ e: ['patladi', Math.round(bag.x), Math.round(bag.y), this.loser] });
    this.over = true; this.queue = []; this.bombs = []; this.nades = [];
  }

  // --- can ve dönüş ---

  hurt(p, amount, o) {
    if (p.fresh > this.t) return;
    super.hurt(p, amount, o);
    if (o.how === 'dash' && p.alive && this.bag.by === p.id) { this.release(p, o.dx * 520, o.dy * 520, 0.7); this.said.push({ e: ['dustu', p.id, Math.round(p.x), Math.round(p.y)] }); } // atılıp çarpan düşürtür
  }
  eliminate(p, ...rest) {
    super.eliminate(p, ...rest);
    p.backAt = this.t + BACK;
    if (this.bag.by === p.id) this.release(p, p.vx * 0.4, p.vy * 0.4, 0);
  }

  // Düşen, kendi yanında rakibe en uzak yerde döner. Bombaları geri gelmez
  rise() {
    for (const p of this.players) {
      if (p.alive || this.t < p.backAt) continue;
      const gap = (s, list) => min(1e4, ...list.map((o) => hypot(o.x - s.x, o.y - s.y))), foes = this.squad(1 - p.team), all = this.alive();
      const at = [...this.map.spawns[p.team]].sort((a, b) => (gap(b, all) > 70) - (gap(a, all) > 70) || gap(b, foes) - gap(a, foes))[0], shield = ticks(GUARD);
      Object.assign(p, {
        x: at.x, y: at.y, vx: 0, vy: 0, aim: aimOf(atan2(-at.y, -at.x)), alive: true, hp: 100, maxHp: 100, size: 1, cool: ticks(0.3), fresh: this.t + GUARD, shield,
        inbox: [], past: [], mind: { skill: p.mind.skill }, lastHit: null, lastRule: null, low: false, stillT: 0,
        reload: 0, heat: 0, dashCd: 0, dashT: 0, slide: 0, reverse: 0, boost: 0, jam: 0, bounce: 0, hide: 0, reveal: 0, flash: 0, odd: 0,
      });
      this.equip(p.id, { gun: p.kit.gun, armor: p.kit.armor });
      this.said.push({ e: ['dondu', p.id, at.x, at.y] });
    }
  }

  views(viewers) {
    const { bag } = this, state = [bag.x, bag.y, bag.by ?? 0, this.fizz ? 1 : 0];
    return super.views(viewers).map((s) => ({ ...s, bag: state }));
  }
}
