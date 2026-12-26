// FERMAN maçının akışı: bütçe, ihale, plan, savaş, gaziler. Yasa yazma, rüşvet, gizli madde ve mahkeme öbür
// modlarla ortaktır ve server/room.js içindedir. Planlar hep "ordum solda" diye konuşulur, sağdakininki savaşa çevrilir.
import { H, MAPS, W, ZONE } from '../public/ferman/land.js';
import { RAISE, RARE, TROOPS, priceOf, swears } from '../public/ferman/war.js';
import { parade, rivalArmy } from '../public/ferman/rival.js';
import { CARRY, MAX_MERCS, MAX_PATH, MAX_UNITS, MAX_VETS, POINT, PRIZE, RIDER_EVERY, SPOILS, WIN_WARS, costOf, costs, potFor, recall, ridersFor, shareOf } from '../public/ferman/rules.js';
import { encodeWar } from '../public/ferman/frames.js';
import { frameId } from '../public/wire.js';
import { Field } from './field.js';

const between = (v, lo, hi) => (Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : null);

export class FermanMatch {
  constructor(room) {
    Object.assign(this, { room, wins: [0, 0], ready: new Set(), plans: new Map(), shares: new Map(), riders: new Map(), refill: new Map(), felled: new Map(), white: new Set(), tales: [], synced: 0, tender: null });
    const mix = (list) => { for (let i = list.length - 1; i > 0; i--) { const j = Math.floor(room.rng() * (i + 1)); [list[i], list[j]] = [list[j], list[i]]; } return list; };
    this.maps = mix(Object.keys(MAPS)); // sırayla oynanıyorsa haritaların sırası
    this.lots = mix([...RARE]); // ihaleye çıkacak birlikler, sırayla
    for (const p of room.players) Object.assign(p, { money: 0, deaths: 0, vets: [] });
  }

  get penalty() { return this.room.phase === 'playing' ? 'bölükleri 4 saniye dondu!' : 'ordusu yerinde duruyor.'; }
  active(team) { return this.room.players.filter((p) => p.connected && p.team === team); }
  lastRound() { return this.wins.every((w) => w === WIN_WARS - 1); }
  purse(p) { return Math.floor(p.money / POINT); }
  pay(p, points) { p.money = Math.max(0, p.money + points * POINT); }
  join(p) { Object.assign(p, { money: 0, vets: [] }); } // parasını sonraki savaşta alır
  // Dolu odada botun yerine geçen, kasasını ve gazilerini alır; savaş başlamadıysa ordusu da onundur
  adopt(p, bot) {
    Object.assign(p, { money: bot.money, vets: bot.vets });
    if (!['tender', 'plan'].includes(this.room.phase)) return;
    for (const m of [this.shares, this.riders, this.refill, this.plans, this.tender.bids]) if (m.has(bot.id)) { m.set(p.id, m.get(bot.id)); m.delete(bot.id); }
    if (this.tender.result?.holder === bot.id) this.tender.result.holder = p.id;
  }

  // Komutan işaret koyabiliyorsa haritanın sınırları. İki takım da kendini solda gördüğü için yer çevrilmez.
  marking(p) { return ['plan', 'countdown', 'playing'].includes(this.room.phase) && this.shares.has(p.id) ? [0, 0, W, H] : null; }

  // --- savaştan önce ---------------------------------------------------------------------

  prepare() {
    const { room } = this;
    room.evenTeams();
    const teams = [this.active(0), this.active(1)];
    if (!teams[0].length || !teams[1].length) return room.backToLobby('Yeterli oyuncu kalmadı, maç durdu.');
    this.map = this.mapAt(room.round);
    for (const m of [this.ready, this.plans, this.shares, this.riders, this.refill, this.felled]) m.clear();
    const most = Math.max(...teams.map((t) => t.length)), pot = potFor(most);
    for (const team of teams) {
      for (const p of team) {
        const share = shareOf(pot, team.length);
        this.shares.set(p.id, share);
        this.riders.set(p.id, ridersFor(team.length));
        this.refill.set(p.id, RIDER_EVERY * (team.length / most)); // eksik takımın ulakları daha sık gelir
        p.money = Math.min(CARRY, p.money) + share;
      }
    }
    room.arena = null;
    this.openTender();
  }

  mapAt(round) { return MAPS[this.room.map] ? this.room.map : this.maps[(round - 1) % this.maps.length]; }

  // --- kapalı zarf ihale ---------------------------------------------------------------

  // Her savaştan önce tek bir özel birlik satılır. Takımın zarfı ortaktır; dolu olan alır ve koyduğunu öder
  openTender() {
    const { room } = this, type = this.lots[(room.round - 1) % this.lots.length], { floor } = TROOPS[type];
    this.tender = { type, floor, bids: new Map(), result: null };
    for (const team of [0, 1]) {
      const crew = this.active(team), want = floor * (0.8 + room.rng() * 1.1);
      for (const p of crew) if (p.bot) this.tender.bids.set(p.id, Math.min(this.limit(p), Math.floor(Math.min(want / crew.length, p.money * 0.4) / 10) * 10));
    }
    room.setPhase('tender', room.timing.tender + (room.round === 1 && room.rode ? room.timing.ride : 0), () => this.openBids());
    room.sync();
  }
  limit(p) { return Math.floor(p.money / 20) * 10; } // zarfa en çok parasının yarısı girer, ordusuz kalan olmasın
  bid(p, amount) {
    const { room, tender } = this;
    if (room.phase !== 'tender' || tender.result || p.bot || !this.shares.has(p.id) || this.ready.has(p.id) || !Number.isFinite(amount)) return;
    tender.bids.set(p.id, Math.max(0, Math.min(this.limit(p), Math.round(amount / 10) * 10)));
    for (const q of room.players) if (q.team === p.team) q.send?.(JSON.stringify({ t: 'bid', bids: this.bidsOf(p.team) })); // zarfı yalnızca takımı görür
  }
  bidsOf(team) { return this.room.players.filter((p) => p.team === team && this.shares.has(p.id)).map((p) => [p.id, this.tender.bids.get(p.id) ?? 0]); }
  openBids() {
    const { room, tender } = this, { type, floor } = tender, sums = [0, 1].map((t) => this.bidsOf(t).reduce((a, [, n]) => a + n, 0)), good = sums.map((s) => (s >= floor ? s : 0));
    // Eşitlikte geride olan takım, o da eşitse kura
    const winner = !good[0] && !good[1] ? null : good[0] !== good[1] ? Number(good[1] > good[0]) : this.wins[0] !== this.wins[1] ? Number(this.wins[1] < this.wins[0]) : Math.floor(room.rng() * 2);
    let holder = null;
    if (winner !== null) {
      for (const [id, n] of this.bidsOf(winner)) { const p = room.find(id); p.money -= n; if (n) room.note(id, 'tender', n); }
      const crew = this.bidsOf(winner).map(([id, n]) => ({ p: room.find(id), n })).filter(({ p }) => p.connected).sort((a, b) => b.n - a.n || a.p.bot - b.p.bot);
      holder = crew[0]?.p ?? null; // en çok koyan yönetir
      if (holder) { const { x, y, path, wait } = parade(MAPS[this.map], type); holder.vets = [{ id: PRIZE, type, x, y, path, wait, rank: 0, prize: true, map: this.map }, ...holder.vets]; }
    }
    tender.result = { sums, winner, holder: holder?.id ?? null };
    room.setPhase('tender', room.timing.tenderShow, () => this.openPlan());
    room.sync();
  }

  // --- plan -------------------------------------------------------------------------

  openPlan() {
    const { room } = this;
    this.ready.clear();
    for (const team of [0, 1]) {
      const crew = room.players.filter((p) => p.team === team && this.shares.has(p.id) && (p.connected || !p.bot));
      // Gaziler geçen savaştaki yerlerinde hazır bekler; harita değiştiyse yolları silinir
      for (const p of crew) if (!p.bot) this.plans.set(p.id, this.check(p, this.spread(p.vets.map((v) => ({ ...v, vet: v.id, ...(v.map !== this.map && { path: [], wait: 0 }) })))));
      this.muster(crew.filter((p) => p.bot));
    }
    this.total = room.round === 1 ? room.timing.plan : room.timing.planNext;
    room.setPhase('plan', this.total, () => this.deploy());
    room.sync();
  }

  // İhaleden gelen birlik gazilerin üstüne binmesin
  spread(units) {
    const out = [];
    for (const u of units) { let { y } = u; for (let k = 1; k < 12 && out.some((q) => Math.hypot(q.x - u.x, (q.y - y) * 1.25) < 62); k++) y = Math.max(40, Math.min(H - 40, u.y + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 56)); out.push({ ...u, y }); }
    return out;
  }

  cap() { return MAX_UNITS; } // oyuncunun kurabileceği bölük sayısı

  // Oyuncudan gelen plan: parası, alanı ve sayısı denetlenir
  check(p, list) {
    const out = [], used = new Set();
    let left = p.money;
    const cap = this.cap(p);
    for (const q of Array.isArray(list) ? list : []) {
      if (out.length >= cap || !q || typeof q !== 'object') continue;
      const vet = Number.isInteger(q.vet) && !used.has(q.vet) ? p.vets.find((v) => v.id === q.vet) : null, type = vet?.type ?? q.type;
      const x = between(q.x, 40, ZONE - 30), y = between(q.y, 36, H - 36);
      if (!Object.hasOwn(TROOPS, type) || (TROOPS[type].rare && !vet?.prize) || x === null || y === null) continue;
      if (TROOPS[type].hired && out.filter((u) => TROOPS[u.type].hired).length >= MAX_MERCS) continue;
      const u = { type, x, y, path: [], wait: between(q.wait, 0, 30) ?? 0, vet: vet?.id ?? null, rank: vet?.rank ?? 0, ...(vet?.prize && { prize: true }) };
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
    const { room } = this, land = MAPS[this.map], cash = bots.reduce((a, p) => a + p.money, 0);
    const pool = cash - (cash > 900 && room.rng() < 0.5 ? 150 : 0); // bazen paralı askere kese ayırır
    let { army } = rivalArmy(room.rng, 0, { land, budget: pool });
    const swap = army.findIndex((u) => u.type === 'spear'), room4 = pool - priceOf(army) >= TROOPS.merc.price - TROOPS.spear.price;
    if (swap >= 0 && room4 && room.rng() < 0.6) army[swap] = { ...army[swap], type: 'merc' };
    const vets = bots.flatMap((p) => p.vets.filter((v) => !v.prize).map((v) => ({ v, p })));
    for (const p of bots) { this.plans.set(p.id, p.vets.filter((v) => v.prize).map((v) => ({ ...v, vet: v.id }))); p.purse = pool / bots.length; }
    for (const u of army) {
      const i = vets.findIndex(({ v }) => v.type === u.type), old = i >= 0 ? vets.splice(i, 1)[0] : null;
      const p = old?.p ?? [...bots].sort((a, b) => b.purse - a.purse)[0], unit = { ...u, wait: u.wait ?? 0, vet: old?.v.id ?? null, rank: old?.v.rank ?? 0 };
      this.plans.get(p.id).push(unit);
      p.purse -= costOf(unit);
    }
    const rest = Math.max(0, bots.reduce((a, p) => a + p.purse, 0)) + cash - pool;
    for (const p of bots) { p.money = Math.floor(rest / bots.length) + costs(this.plans.get(p.id)); delete p.purse; }
  }

  setReady(p) {
    const { room } = this;
    if (!['tender', 'plan'].includes(room.phase) || !this.shares.has(p.id)) return;
    if (this.ready.has(p.id)) this.ready.delete(p.id); else this.ready.add(p.id);
    this.checkReady();
  }
  checkReady() {
    const { room } = this;
    const buying = room.phase === 'tender' && !this.tender.result;
    if (!buying && room.phase !== 'plan') return;
    if (!room.humans().filter((p) => p.connected && this.shares.has(p.id)).every((p) => this.ready.has(p.id))) return room.sync();
    if (buying) this.openBids(); else this.deploy();
  }

  // --- savaş -----------------------------------------------------------------------

  deploy() {
    const { room } = this, armies = [[], []], land = MAPS[this.map];
    for (const p of room.players) {
      if (!this.plans.has(p.id)) continue;
      let units = p.bot ? this.plans.get(p.id) : this.check(p, this.plans.get(p.id).map((u) => ({ ...u }))); // bu sırada para azaldıysa sığmayan düşer
      if (!units.length) { // boş bırakana hazır ordu verilir, takımı eksik kalmasın
        units = this.check(p, recall(rivalArmy(room.rng, 0, { land, budget: p.money }).army, p.vets.filter((v) => v.prize)));
        this.plans.set(p.id, units);
        room.tell(p, 'Ordu kurmadın, sana hazır ordu verildi.');
      }
      p.money = Math.max(0, p.money - costs(units));
      const turn = p.team === 1 ? ([x, y]) => [W - x, H - y] : (q) => q;
      for (const u of units) { const [x, y] = turn([u.x, u.y]); armies[p.team].push({ ...u, x, y, path: u.path.map(turn), owner: p.id, plan: u }); }
    }
    room.tour = (room.tour + 1) % 256;
    room.arena = new Field({
      armies, land, seed: Math.floor(room.rng() * 1e9), rng: room.rng, riders: this.riders, refill: this.refill, botBribe: (team, u) => this.botBribe(team, u), power: this.lastRound() ? 2 : 1, rules: room.rules.filter((r) => r.who),
      players: room.players.filter((p) => this.plans.has(p.id)).map((p) => ({ id: p.id, team: p.team, bot: p.bot })),
    });
    [...armies[0], ...armies[1]].forEach((q, i) => { room.arena.units[i].plan = q.plan; });
    this.white.clear();
    room.setPhase('countdown', room.timing.countdown, () => room.play());
    room.sync();
    this.send(true);
  }

  order(p, id, path) {
    const { room } = this, field = room.arena;
    if (room.phase !== 'playing' || !Number.isInteger(id) || !Array.isArray(path)) return;
    const clean = path.slice(0, MAX_PATH).map((k) => (Array.isArray(k) ? [between(k[0], 20, W - 20), between(k[1], 24, H - 24)] : [null]));
    if (!clean.length || clean.some((k) => k[0] === null || k[1] === null)) return;
    if (!(field.rights.get(p.id) > 0)) return room.tell(p, 'Ulağın yok, yenisi yolda.');
    if (TROOPS[field.units[id]?.type]?.mad) return room.tell(p, 'Deliler emir dinlemez.');
    if (field.units[id]?.oath && field.units[id].owner === p.id) return room.tell(p, 'Bu bölük ölümüne direniyor, yeni emir almaz.');
    if (!field.command(p.id, id, p.team === 1 ? clean.map(([x, y]) => [W - x, H - y]) : clean)) return room.tell(p, 'Bu bölüğe şu an emir gönderemezsin.');
    room.sync();
  }

  // Pes etmek: takımın savaştaki bağlı komutanlarının yarısından çoğu isterse savaş düşmanın olur. İstekten düşmanın haberi olmaz
  concede(p) {
    const { room } = this;
    if (room.phase !== 'playing' || room.arena.over || !this.plans.has(p.id)) return;
    if (!this.white.delete(p.id)) {
      this.white.add(p.id);
      this.checkYield();
      if (!room.arena.over) for (const q of this.chiefs(p.team)) if (q !== p) room.tell(q, `${p.name} pes etmek istiyor.`);
    }
    room.sync();
  }
  chiefs(team) { return this.active(team).filter((q) => !q.bot && this.plans.has(q.id)); }
  checkYield() {
    if (this.room.phase !== 'playing') return;
    for (const team of [0, 1]) { const all = this.chiefs(team); if (all.filter((q) => this.white.has(q.id)).length * 2 > all.length) this.room.arena.yield(team); }
  }

  // Ölümüne diren emri
  stand(p, id) {
    const { room } = this, field = room.arena, u = Number.isInteger(id) ? field?.units?.[id] : null;
    if (room.phase !== 'playing' || u?.owner !== p.id) return;
    if (!swears(u.type)) return room.tell(p, 'Bu bölük ölümüne direnmez.');
    if (field.sworn(p.team, p.id)) return room.tell(p, 'Bu emir savaşta tek bölüğe verilir.');
    if (!(field.rights.get(p.id) > 0)) return room.tell(p, 'Ulağın yok, yenisi yolda.');
    if (!field.vow(p.id, id)) return room.tell(p, 'Bu bölüğe şu an emir gönderemezsin.');
    room.sync();
  }

  // Düşmanın paralı askerine kese yollar. Para ulakla gider; ulak vurulursa askerin eski patronuna kalır
  bribe(p, id) {
    const { room } = this, field = room.arena, u = Number.isInteger(id) ? field?.units?.[id] : null;
    if (room.phase !== 'playing' || !u?.fee || u.home === p.team || (u.hidden && u.side !== p.team)) return false; // görünmeyen, cevaptan da anlaşılmasın
    const price = u.fee + RAISE, say = (text) => { if (!p.bot) room.tell(p, text); return false; };
    if (p.money < price) return say(`Kasanda ${price}₺ yok.`);
    if (field.t < u.loyal) return say('Parasını yeni aldı, birkaç saniye bekle.');
    if (!(field.rights.get(p.id) > 0)) return say('Ulağın yok, yenisi yolda.');
    if (!field.pay(p.id, id, price)) return say('Bu bölüğe şu an ulaşamazsın.');
    p.money -= price;
    room.note(p.id, 'purses');
    if (!p.bot) room.sync();
    return true;
  }
  botBribe(team, u) {
    const p = this.room.players.filter((q) => q.bot && q.team === team && this.plans.has(q.id)).sort((a, b) => b.money - a.money)[0];
    return !!p && p.money >= u.fee + RAISE && this.bribe(p, u.id);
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
      if (hunter && hunter.team !== victim?.team) { hunter.score++; this.felled.set(by, (this.felled.get(by) ?? 0) + 1); room.note(by, 'pushed'); }
      else if (hunter && victim) room.note(by, 'friendly');
      room.note(of, 'fell');
      if (rule) { rule.kills++; if (rule.owner === of) { const o = room.find(of); if (o) o.ownGoals++; } }
      field.dirty = true;
    }
    for (const e of field.events) {
      const u = field.units[e.id];
      if (e.type === 'courierDown') { room.note(e.by, 'riderLost'); if (e.purse) this.refund(u.owner, e.purse); }
      if (e.type === 'noone' && e.purse) this.refund(e.by, e.purse);
      if (e.type === 'sold') { room.note(e.by, 'bought'); room.note(e.from, 'betrayed'); }
      if (e.type === 'delivered') room.note(u.owner, 'riderDone');
      if (e.type === 'rout') room.note(u.owner, 'routed');
      if (e.type === 'bridge') room.note(u.owner, 'bridge');
      if (e.type === 'law' && e.what === 'defect') room.note(u.owner, 'defected');
    }
  }
  refund(id, purse) { const p = this.room.find(id); if (p) p.money += purse; }
  fall() {} // askerler count() içinde sayılır

  endRound() {
    const { room } = this, field = room.arena, { winner, why } = field.over, lost = 1 - winner;
    this.wins[winner]++;
    for (const c of field.couriers) if (c.purse && !c.done) { c.done = true; this.refund(c.by, c.purse); } // yoldaki keseler sahibine döner
    // Satılan paralı asker, onu tutan için kayıptır
    const loss = new Map(), left = (u) => (u.mode === 'gone' || u.owner !== u.first ? 0 : u.men.filter((m) => m.hp > 0).length);
    for (const p of room.players) {
      const mine = field.units.filter((u) => u.first === p.id);
      if (!mine.length) { p.vets = []; continue; }
      if (p.team === winner) p.wins++;
      const worth = (u, k) => TROOPS[u.type].price * k;
      loss.set(p.id, 1 - mine.reduce((a, u) => a + worth(u, Math.min(1, left(u) / TROOPS[u.type].n)), 0) / mine.reduce((a, u) => a + worth(u, 1), 0));
      // En az yarısı ayakta kalan bölük gazi olur, sonraki savaşa bir yıldız fazlasıyla gelir. Ölümüne direnen olmaz
      p.vets = mine.filter((u) => !TROOPS[u.type].rare && !TROOPS[u.type].hired && !u.oath && left(u) * 2 >= TROOPS[u.type].n).sort((a, b) => b.rank - a.rank || worth(b, 1) - worth(a, 1)).slice(0, MAX_VETS)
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
    room.last.tale = this.tale(room.last, left);
    this.tales.push(room.last.tale);
    room.setPhase('roundEnd', room.timing.warEnd, () => {
      clearInterval(room.loop);
      if (this.wins[winner] >= WIN_WARS) room.finish();
      else room.hearCases(() => room.startPick(order));
    });
    room.sync();
  }

  // Savaşın kaydı: minyatür yaprağı (public/sefer/leaf.js) buna bakılarak çizilir, maç sonunda yapraklar kitap olur
  tale({ winner, why, hold, fallen }, left) {
    const { room } = this, armies = [0, 1].map((s) => { const sum = {}; for (const u of room.arena.units) if (u.home === s) { const q = (sum[u.type] ??= [u.type, 0, 0]); q[1] += left(u); q[2] += u.men.length; } return Object.values(sum); });
    const chiefs = [0, 1].map((s) => room.players.filter((p) => p.team === s && this.plans.has(p.id)).map((p) => ({ name: p.name, color: p.color, bot: p.bot, kills: this.felled.get(p.id) ?? 0 })));
    return { key: `${Date.now().toString(36)}${room.round}`, n: room.round, map: this.map, winner, why, hold, fallen, armies, chiefs };
  }

  spoils(team) { return shareOf(SPOILS, Math.max(1, this.room.players.filter((p) => p.team === team && this.plans.has(p.id)).length)); }

  // --- ağ ---------------------------------------------------------------------------

  state(viewer) {
    const { room } = this, field = room.arena, { team } = viewer, turn = team === 1 ? ([x, y]) => [W - x, H - y] : (q) => q, tidy = (path) => path.map((q) => turn(q).map(Math.round));
    const plan = room.phase === 'plan';
    return {
      map: this.map, wins: this.wins, money: viewer.money, spoils: this.spoils(team), point: POINT, total: this.total, final: this.lastRound(), cap: this.cap(viewer),
      vets: viewer.vets ?? [], in: this.shares.has(viewer.id), riders: field?.rights.get(viewer.id) ?? this.riders.get(viewer.id) ?? 0,
      white: this.chiefs(team).filter((q) => this.white.has(q.id)).map((q) => q.id), chiefs: this.chiefs(team).length, // takımımda pes etmek isteyenler
      stock: this.riders.get(viewer.id) ?? 0, refill: this.refill.get(viewer.id) ?? 0, due: field?.due.get(viewer.id) ?? null, vow: !!field?.sworn(team, viewer.id), // yeni ulağın geleceği savaş saniyesi
      next: this.mapAt(room.round + 1), // tarayıcı zeminini önceden hazırlasın
      tales: room.phase === 'final' ? this.tales : null,
      tender: room.phase === 'tender' ? { type: this.tender.type, floor: this.tender.floor, bids: this.bidsOf(team), result: this.tender.result, max: this.limit(viewer) } : null,
      plans: plan ? room.players.filter((p) => p.team === team && this.plans.has(p.id)).map((p) => ({ id: p.id, units: this.plans.get(p.id) })) : null,
      paths: field ? Object.fromEntries(field.units.filter((u) => u.home === team && u.path.length).map((u) => [u.id, tidy(u.path)])) : {},
      sent: field ? field.couriers.filter((c) => c.side === team).map((c) => ({ key: c.key % 256, path: tidy(c.path) })) : [],
    };
  }
}
