// FERMAN maçının akışı: bütçe, plan, savaş, gaziler. Yasa yazma, rüşvet, gizli madde ve mahkeme öbür
// modlarla ortaktır ve server/room.js içindedir. Planlar hep "ordum solda" diye konuşulur, sağdakininki savaşa çevrilir.
import { H, MAPS, W, ZONE } from '../public/ferman/land.js';
import { TROOPS, priceOf } from '../public/ferman/war.js';
import { rivalArmy } from '../public/ferman/rival.js';
import { CARRY, MAX_PATH, MAX_UNITS, MAX_VETS, POINT, SPOILS, WIN_WARS, costOf, costs, potFor, ridersFor, shareOf } from '../public/ferman/rules.js';
import { encodeWar } from '../public/ferman/frames.js';
import { frameId } from '../public/wire.js';
import { Field } from './field.js';

const between = (v, lo, hi) => (Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : null);

export class FermanMatch {
  constructor(room) {
    Object.assign(this, { room, wins: [0, 0], ready: new Set(), plans: new Map(), shares: new Map(), riders: new Map(), synced: 0 });
    this.first = Math.floor(room.rng() * 2); // sırayla oynanıyorsa hangi haritayla başlanacağı
    for (const p of room.players) Object.assign(p, { money: 0, deaths: 0, vets: [] });
  }

  get penalty() { return this.room.phase === 'playing' ? 'bölükleri 4 saniye dondu!' : 'ordusu yerinde duruyor.'; }
  active(team) { return this.room.players.filter((p) => p.connected && p.team === team); }
  lastRound() { return this.wins.every((w) => w === WIN_WARS - 1); }
  purse(p) { return Math.floor(p.money / POINT); }
  pay(p, points) { p.money = Math.max(0, p.money + points * POINT); }
  join(p) { Object.assign(p, { money: 0, vets: [] }); } // parasını sonraki savaşta alır

  // --- plan -------------------------------------------------------------------------

  prepare() {
    const { room } = this;
    room.evenTeams();
    const teams = [this.active(0), this.active(1)];
    if (!teams[0].length || !teams[1].length) return room.backToLobby('Yeterli oyuncu kalmadı, maç durdu.');
    this.map = MAPS[room.map] ? room.map : Object.keys(MAPS)[(this.first + room.round) % 2];
    this.ready.clear(); this.plans.clear(); this.shares.clear(); this.riders.clear();
    const pot = potFor(Math.max(...teams.map((t) => t.length)));
    for (const team of teams) {
      for (const p of team) {
        const share = shareOf(pot, team.length);
        this.shares.set(p.id, share);
        this.riders.set(p.id, ridersFor(team.length));
        p.money = Math.min(CARRY, p.money) + share;
        // Gaziler geçen savaştaki yerlerinde hazır bekler; harita değiştiyse yolları silinir
        if (!p.bot) this.plans.set(p.id, this.check(p, p.vets.map((v) => ({ ...v, vet: v.id, ...(v.map !== this.map && { path: [], wait: 0 }) }))));
      }
      this.muster(team.filter((p) => p.bot));
    }
    room.arena = null;
    this.total = room.round === 1 ? room.timing.plan : room.timing.planNext;
    room.setPhase('plan', this.total, () => this.deploy());
    room.sync();
  }

  // Oyuncudan gelen plan: parası, alanı ve sayısı denetlenir
  check(p, list) {
    const out = [], used = new Set();
    let left = p.money;
    for (const q of Array.isArray(list) ? list : []) {
      if (out.length >= MAX_UNITS || !q || typeof q !== 'object') continue;
      const vet = Number.isInteger(q.vet) && !used.has(q.vet) ? p.vets.find((v) => v.id === q.vet) : null, type = vet?.type ?? q.type;
      const x = between(q.x, 40, ZONE - 30), y = between(q.y, 36, H - 36);
      if (!Object.hasOwn(TROOPS, type) || x === null || y === null) continue;
      const u = { type, x, y, path: [], wait: between(q.wait, 0, 30) ?? 0, vet: vet?.id ?? null, rank: vet?.rank ?? 0 };
      if (costOf(u) > left) continue;
      const path = (Array.isArray(q.path) ? q.path : []).slice(0, MAX_PATH).map((k) => (Array.isArray(k) ? [between(k[0], 20, W - 20), between(k[1], 24, H - 24)] : [null]));
      if (path.every((k) => k[0] !== null && k[1] !== null)) u.path = path;
      left -= costOf(u);
      if (vet) used.add(vet.id);
      out.push(u);
    }
    return out;
  }

  army(p, list) {
    const { room } = this;
    if (room.phase !== 'plan' || !this.plans.has(p.id) || p.bot) return;
    const units = this.check(p, list);
    this.plans.set(p.id, units);
    const data = JSON.stringify({ t: 'plan', id: p.id, units }); // takım arkadaşları birbirinin planını görür
    for (const q of room.players) if (q !== p && q.team === p.team) q.send?.(data);
  }

  // Botların ortak ordusu: paralarını birleştirir, bölükleri paylaşırlar
  muster(bots) {
    if (!bots.length) return;
    const { room } = this, pool = bots.reduce((a, p) => a + p.money, 0), land = MAPS[this.map];
    let { army } = rivalArmy(room.rng, 0, { land, budget: pool });
    const vets = bots.flatMap((p) => p.vets.map((v) => ({ v, p })));
    for (const p of bots) { this.plans.set(p.id, []); p.purse = pool / bots.length; }
    for (const u of army) {
      const i = vets.findIndex(({ v }) => v.type === u.type), old = i >= 0 ? vets.splice(i, 1)[0] : null;
      const p = old?.p ?? [...bots].sort((a, b) => b.purse - a.purse)[0], unit = { ...u, wait: u.wait ?? 0, vet: old?.v.id ?? null, rank: old?.v.rank ?? 0 };
      this.plans.get(p.id).push(unit);
      p.purse -= costOf(unit);
    }
    const rest = Math.max(0, bots.reduce((a, p) => a + p.purse, 0));
    for (const p of bots) { p.money = Math.floor(rest / bots.length) + costs(this.plans.get(p.id)); delete p.purse; }
  }

  setReady(p) {
    const { room } = this;
    if (room.phase !== 'plan' || !this.plans.has(p.id)) return;
    if (this.ready.has(p.id)) this.ready.delete(p.id); else this.ready.add(p.id);
    this.checkReady();
  }
  checkReady() {
    const { room } = this;
    if (room.phase !== 'plan') return;
    if (room.humans().filter((p) => p.connected && this.plans.has(p.id)).every((p) => this.ready.has(p.id))) this.deploy();
    else room.sync();
  }

  // --- savaş -----------------------------------------------------------------------

  deploy() {
    const { room } = this, armies = [[], []], land = MAPS[this.map];
    for (const p of room.players) {
      if (!this.plans.has(p.id)) continue;
      let units = p.bot ? this.plans.get(p.id) : this.check(p, this.plans.get(p.id).map((u) => ({ ...u }))); // bu sırada para azaldıysa sığmayan düşer
      if (!units.length) { // boş bırakana hazır ordu verilir, takımı eksik kalmasın
        units = rivalArmy(room.rng, 0, { land, budget: p.money }).army.map((u) => ({ ...u, vet: null, rank: 0 }));
        this.plans.set(p.id, units);
        room.tell(p, 'Ordu kurmadın, sana hazır ordu verildi.');
      }
      p.money = Math.max(0, p.money - costs(units));
      const turn = p.team === 1 ? ([x, y]) => [W - x, H - y] : (q) => q;
      for (const u of units) { const [x, y] = turn([u.x, u.y]); armies[p.team].push({ ...u, x, y, path: u.path.map(turn), owner: p.id, plan: u }); }
    }
    room.tour = (room.tour + 1) % 256;
    room.arena = new Field({
      armies, land, seed: Math.floor(room.rng() * 1e9), rng: room.rng, riders: this.riders, power: this.lastRound() ? 2 : 1, rules: room.rules.filter((r) => r.who),
      players: room.players.filter((p) => this.plans.has(p.id)).map((p) => ({ id: p.id, team: p.team, bot: p.bot })),
    });
    [...armies[0], ...armies[1]].forEach((q, i) => { room.arena.units[i].plan = q.plan; });
    this.startValue = [0, 1].map((s) => priceOf(armies[s]));
    room.setPhase('countdown', room.timing.countdown, () => room.play());
    room.sync();
    this.send(true);
  }

  order(p, id, path) {
    const { room } = this, field = room.arena;
    if (room.phase !== 'playing' || !Number.isInteger(id) || !Array.isArray(path)) return;
    const clean = path.slice(0, MAX_PATH).map((k) => (Array.isArray(k) ? [between(k[0], 20, W - 20), between(k[1], 24, H - 24)] : [null]));
    if (!clean.length || clean.some((k) => k[0] === null || k[1] === null)) return;
    if (!(field.rights.get(p.id) > 0)) return room.tell(p, 'Ulağın kalmadı, artık emir gönderemezsin.');
    if (!field.command(p.id, id, p.team === 1 ? clean.map(([x, y]) => [W - x, H - y]) : clean)) return room.tell(p, 'Bu bölüğe şu an emir gönderemezsin.');
    room.sync();
  }

  send(still = false) {
    const { room } = this, field = room.arena;
    this.count();
    for (const team of [0, 1]) {
      const viewers = room.players.filter((p) => p.send && p.team === team);
      if (!viewers.length) continue;
      const view = field.view(team, { tour: room.tour, still }), body = encodeWar(view), id = frameId(view);
      for (const p of viewers) room.deliver(p, body, id, view.e, still);
    }
    field.events.length = 0;
    const now = Date.now();
    if (field.urgent || (field.dirty && now - this.synced > 700)) { field.dirty = field.urgent = false; this.synced = now; room.sync(); }
  }

  // Düşen askerler: puan tablosu, yasaların kurbanları
  count() {
    const { room } = this, field = room.arena;
    for (const { by, of, rule } of field.kills.splice(0)) {
      const hunter = room.find(by), victim = room.find(of);
      if (victim) victim.deaths++;
      if (hunter && hunter.team !== victim?.team) { hunter.score++; room.note(by, 'pushed'); }
      else if (hunter && victim) room.note(by, 'friendly');
      room.note(of, 'fell');
      if (rule) { rule.kills++; if (rule.owner === of) { const o = room.find(of); if (o) o.ownGoals++; } }
      field.dirty = true;
    }
    for (const e of field.events) {
      const u = field.units[e.id];
      if (e.type === 'courierDown') { room.note(u.owner, 'riderLost'); }
      if (e.type === 'delivered') room.note(u.owner, 'riderDone');
      if (e.type === 'rout') room.note(u.owner, 'routed');
      if (e.type === 'bridge') room.note(u.owner, 'bridge');
      if (e.type === 'law' && e.what === 'defect') room.note(u.owner, 'defected');
    }
  }
  fall() {} // askerler count() içinde sayılır

  endRound() {
    const { room } = this, field = room.arena, { winner, why } = field.over, lost = 1 - winner;
    this.wins[winner]++;
    const loss = new Map(), left = (u) => (u.mode === 'gone' ? 0 : u.men.filter((m) => m.hp > 0).length);
    for (const p of room.players) {
      const mine = field.units.filter((u) => u.owner === p.id);
      if (!mine.length) { p.vets = []; continue; }
      if (p.team === winner) p.wins++;
      const worth = (u, k) => TROOPS[u.type].price * k;
      loss.set(p.id, 1 - mine.reduce((a, u) => a + worth(u, Math.min(1, left(u) / TROOPS[u.type].n)), 0) / mine.reduce((a, u) => a + worth(u, 1), 0));
      // En az yarısı ayakta kalan bölük gazi olur, sonraki savaşa bir yıldız fazlasıyla gelir
      p.vets = mine.filter((u) => left(u) * 2 >= TROOPS[u.type].n).sort((a, b) => b.rank - a.rank || worth(b, 1) - worth(a, 1)).slice(0, MAX_VETS)
        .map((u, i) => ({ id: i, type: u.type, x: u.plan.x, y: u.plan.y, path: u.plan.path, wait: u.plan.wait, rank: Math.min(3, u.rank + 1), map: this.map }));
      if (p.vets.length) room.note(p.id, 'vets', p.vets.length);
    }
    for (const p of room.players) if (loss.has(p.id)) p.money += this.spoils(p.team);
    // Yasayı kaybeden takımda en çok kayıp veren yazar
    const by = (team) => room.players.filter((p) => p.team === team && loss.has(p.id)).sort((a, b) => loss.get(b.id) - loss.get(a.id)).map((p) => p.id);
    const order = [...by(lost), ...by(winner)];
    room.note(order[0], 'first');
    const dead = (s) => field.men.filter((m) => m.u.home === s && m.hp <= 0).length, all = (s) => field.men.filter((m) => m.u.home === s).length;
    room.last = {
      winner, why, loser: order[0], hold: field.hold.map(Math.floor), fallen: [0, 1].map((s) => [dead(s), all(s)]), routs: field.tally.map((q) => q.routs), riders: field.tally.map((q) => [q.delivered, q.sent]),
      vets: [0, 1].map((s) => room.players.filter((p) => p.team === s).reduce((a, p) => a + p.vets.length, 0)),
    };
    room.setPhase('roundEnd', room.timing.warEnd, () => {
      clearInterval(room.loop);
      if (this.wins[winner] >= WIN_WARS) room.finish();
      else room.hearCases(() => room.startPick(order));
    });
    room.sync();
  }

  spoils(team) { return shareOf(SPOILS, Math.max(1, this.room.players.filter((p) => p.team === team && this.plans.has(p.id)).length)); }

  // --- ağ ---------------------------------------------------------------------------

  state(viewer) {
    const { room } = this, field = room.arena, { team } = viewer, turn = team === 1 ? ([x, y]) => [W - x, H - y] : (q) => q, tidy = (path) => path.map((q) => turn(q).map(Math.round));
    const plan = room.phase === 'plan';
    return {
      map: this.map, wins: this.wins, money: viewer.money, spoils: this.spoils(team), point: POINT, total: this.total, final: this.lastRound(),
      vets: viewer.vets ?? [], in: this.plans.has(viewer.id), riders: field?.rights.get(viewer.id) ?? this.riders.get(viewer.id) ?? 0,
      plans: plan ? room.players.filter((p) => p.team === team && this.plans.has(p.id)).map((p) => ({ id: p.id, units: this.plans.get(p.id) })) : null,
      paths: field ? Object.fromEntries(field.units.filter((u) => u.home === team && u.path.length).map((u) => [u.id, tidy(u.path)])) : {},
      sent: field ? field.couriers.filter((c) => c.side === team).map((c) => ({ key: c.key % 256, path: tidy(c.path) })) : [],
    };
  }
}
