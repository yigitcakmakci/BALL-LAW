// PvP Arena maçının akışı: takımlar, para, alışveriş ve tur sonu. Odanın geri kalanı (yasa yazma, rüşvet,
// gizli madde, mahkeme) klasik modla ortaktır ve server/room.js içindedir.
import { MAPS } from '../public/maps.js';
import { ARMOR, GEAR, GUNS, MONEY, NADES, POINT, WIN_ROUNDS } from '../public/pvp.js';
import { encodeBattle } from '../public/battle-wire.js';
import { frameId, withEvents } from '../public/wire.js';
import { Battle } from './battle.js';

const price = (item) => (GUNS[item] ?? GEAR[item]).price;

export class PvpMatch {
  constructor(room) {
    this.room = room;
    const ids = Object.keys(MAPS);
    this.map = MAPS[room.map] ? room.map : ids[Math.floor(room.rng() * ids.length)];
    this.wins = [0, 0];
    this.losses = [0, 0]; // art arda kaybedilen tur
    this.ready = new Set();
    this.bought = new Map(); // oyuncu -> bu tur aldıkları
    this.before = new Map(); // oyuncu -> alışverişten önceki eşyaları
    for (const p of room.players) Object.assign(p, { money: this.cash.start, kit: {}, deaths: 0, shots: 0, hits: 0 });
  }

  standIns = true; // çıkanın yerine bot gelir
  get cash() { return MONEY; } // EMANET kendi sayılarını koyar
  get goal() { return WIN_ROUNDS; }
  get battle() { return this.room.arena; }
  crew(team) { return this.room.players.filter((p) => p.team === team); } // kopan da sahadadır, yerine bot oynar
  // Bundan sonra kesinlikle tur kalmıyor mu?
  lastRound() { return this.wins.every((w) => w === this.goal - 1); }

  penalty = 'kontroller ters!'; // ihbarla suçlu bulunanın cezası
  purse(p) { return Math.floor(p.money / POINT); }
  pay(p, points) { this.earn(p, points * POINT); }
  earn(p, amount) { p.money = Math.max(0, Math.min(this.cash.max, p.money + amount)); }

  // Maç ortasında gelen, takımının ortalama parasıyla başlar
  join(p) {
    const mates = this.room.players.filter((q) => q !== p && q.team === p.team);
    p.money = Math.max(this.cash.start, Math.round(mates.reduce((s, q) => s + q.money, 0) / (mates.length || 1) / 50) * 50);
  }

  // Maçtan çıkanın yerine bot gerekiyor mu? Takımı eksik kalmıyorsa gerekmez
  short(p) { return this.crew(p.team).length < this.crew(1 - p.team).length; }

  // --- tur başı -----------------------------------------------------------------

  // Bu tur sahaya çıkacaklar; maç sürdürülemiyorsa null
  muster() {
    const { room } = this;
    room.evenTeams({ held: true });
    return room.lonely || !this.crew(0).length || !this.crew(1).length ? null : [...this.crew(0), ...this.crew(1)];
  }
  entry(p) { return { id: p.id, team: p.team, bot: p.bot, kit: p.kit }; }

  prepare() {
    const { room } = this, list = this.muster();
    if (!list) return room.backToLobby('Yeterli oyuncu kalmadı, maç durdu.');
    this.ready.clear();
    this.bought.clear();
    this.before.clear();
    for (const p of list) this.bought.set(p.id, {});
    this.outfit(list);
    room.tour = (room.tour + 1) % 256;
    room.arena = this.field({
      map: this.map, rng: room.rng, power: this.lastRound() ? 2 : 1, rules: room.rules.filter((r) => r.who),
      players: list.map((p) => this.entry(p)),
    });
    for (const p of list) if (!p.connected) room.arena.setInput(p.id);
    room.setPhase('buy', this.armTime + (room.round === 1 && room.rode ? room.timing.ride : 0), () => this.countdown());
    room.sync();
    this.send(true);
  }

  // Tur başında herkesin eşyası ve sahası
  outfit(list) {
    for (const p of list) {
      this.before.set(p.id, { ...p.kit });
      if (p.bot || !p.connected) this.shop(p);
    }
  }
  field(options) { return new Battle(options); }
  get armTime() { const { timing, round } = this.room; return round === 1 ? Math.min(timing.buy, timing.buyFirst) : timing.buy; }

  // Aynı eşyaya ikinci kez basınca iade edilir. Yeni silah, bu tur alınanın yerine geçer.
  buy(p, item) {
    const { room } = this, cart = this.bought.get(p.id), had = this.before.get(p.id);
    if (room.phase !== 'buy' || !cart || item === 'pistol' || !(Object.hasOwn(GUNS, item) || Object.hasOwn(GEAR, item))) return;
    const slot = GUNS[item] ? 'gun' : item, { kit } = p;
    const back = cart[slot] ? price(cart[slot]) : 0;
    if (cart[slot] === item) {
      delete cart[slot];
      kit[slot] = had[slot];
      this.earn(p, back);
    } else {
      if (slot === 'gun' ? kit.gun === item : slot === 'armor' ? kit.armor >= ARMOR : kit[slot]) return;
      if (p.money + back < price(item)) return p.bot ? undefined : room.tell(p, 'Paran buna yetmiyor.');
      this.earn(p, back - price(item));
      cart[slot] = item;
      kit[slot] = slot === 'gun' ? item : slot === 'armor' ? ARMOR : true;
    }
    if (p.bot) return;
    this.battle.equip(p.id, kit);
    room.sync();
    this.send(true);
  }

  shop(p) {
    const luck = this.room.rng(), rich = p.money;
    if (!p.kit.gun || (p.kit.gun !== 'rifle' && p.kit.gun !== 'sniper' && rich > 5000)) {
      if (rich >= price('sniper') + 600 && luck < 0.2) this.take(p, 'sniper');
      else if (rich >= price('rifle')) this.take(p, 'rifle');
      else if (rich >= 1800) this.take(p, luck < 0.6 ? 'smg' : 'shotgun');
    }
    if (p.money >= 600 && (p.kit.gun || luck < 0.5)) this.take(p, 'armor');
    for (const k of NADES) if (p.money >= price(k) + 300 && this.room.rng() < 0.45) this.take(p, k);
  }

  // Botun alışverişi, tur kurulurken
  take(p, item) {
    const slot = GUNS[item] ? 'gun' : item;
    if (p.money < price(item) || (slot === 'armor' ? p.kit.armor >= ARMOR : slot !== 'gun' && p.kit[slot])) return;
    this.earn(p, -price(item));
    p.kit[slot] = slot === 'gun' ? item : slot === 'armor' ? ARMOR : true;
  }

  setReady(p) {
    const { room } = this;
    if (room.phase !== 'buy' || !this.bought.has(p.id)) return;
    if (this.ready.has(p.id)) this.ready.delete(p.id); else this.ready.add(p.id);
    this.checkReady();
  }

  checkReady() {
    const { room } = this;
    if (room.phase !== 'buy') return;
    if (room.humans().filter((p) => p.connected && this.bought.has(p.id)).every((p) => this.ready.has(p.id))) this.countdown();
    else room.sync();
  }

  countdown() {
    const { room, battle } = this, top = Math.max(...battle.players.map((b) => room.find(b.id)?.money ?? 0));
    for (const b of battle.players) b.rich = top > 0 && room.find(b.id)?.money === top;
    room.setPhase('countdown', room.newRule ? room.timing.countdownWithRule : room.timing.countdown, () => room.play());
    room.sync();
    this.send(true);
  }

  // Oyuncu şu an işaret koyabiliyorsa haritanın sınırları, yoksa null
  marking(p) {
    const { phase } = this.room, { battle } = this;
    if (!['countdown', 'playing'].includes(phase) || !battle?.byId.get(p.id)?.alive) return null;
    return [-battle.map.w / 2, -battle.map.h / 2, battle.map.w / 2, battle.map.h / 2];
  }

  // --- tur ----------------------------------------------------------------------

  // Herkese kendi takımının gördüğü kare gider
  send(still = false) {
    const { room } = this, viewers = room.players.filter((p) => p.send);
    if (!still && room.tape) { const all = this.battle.whole(); room.tape.add(all.n, withEvents(encodeBattle({ ...all, tour: room.tour }), all.e)); }
    this.battle.views(viewers).forEach((view, i) => {
      Object.assign(view, { tour: room.tour, still });
      room.deliver(viewers[i], encodeBattle(view), frameId(view), view.e, still);
    });
  }

  fall({ id, killer, by, rule, how }) {
    const { room } = this, victim = room.find(id), hunter = room.find(killer);
    if (victim) victim.deaths++;
    room.note(id, 'fell');
    if (how === 'zone') room.note(id, 'drowned');
    if (how === 'frag' && by === id) room.note(id, 'own');
    if (hunter) {
      hunter.score++;
      this.earn(hunter, this.cash.kill);
      room.note(killer, 'pushed');
      room.note(killer, `by_${how}`);
      room.grudge(hunter, id);
    }
    if (!rule) return;
    rule.kills++;
    const owner = room.find(rule.owner);
    if (!owner) return;
    if (owner === victim) owner.ownGoals++;
    else if (victim && owner.team !== victim.team) { this.earn(owner, this.cash.law); room.note(owner.id, 'lawMoney', this.cash.law); }
  }

  endRound() {
    const { room, battle } = this, won = battle.winner, lost = 1 - won;
    this.wins[won]++;
    this.losses[won] = 0;
    this.losses[lost]++;
    const consolation = Math.min(MONEY.lossMax, MONEY.loss + MONEY.streak * (this.losses[lost] - 1));
    for (const b of battle.players) {
      const p = room.find(b.id);
      if (!p) continue;
      p.shots += b.shots;
      p.hits += b.hits;
      p.kit = b.alive ? { gun: b.guns[0], armor: Math.ceil(b.armor), ...Object.fromEntries(NADES.map((k, i) => [k, !!(b.nades & (1 << i))])) } : {};
      if (p.team === won) p.wins++;
      this.earn(p, p.team === won ? MONEY.win : consolation);
    }
    const team = battle.players.filter((b) => b.team === won), left = team.filter((b) => b.alive);
    if (left.length === 1 && team.length > 1) room.note(left[0].id, 'clutch');
    // Yasayı, kaybeden takımdan ilk ölen yazar
    const inLost = battle.order.filter((id) => battle.byId.get(id).team === lost);
    const order = [...inLost, ...battle.order.filter((id) => !inLost.includes(id)), ...left.map((b) => b.id)];
    room.note(order[0], 'first');
    room.last = { winner: won, loser: order[0] };
    room.setPhase('roundEnd', room.epilogue() + room.timing.crime, () => {
      clearInterval(room.loop);
      if (this.wins[won] >= this.goal) room.finish();
      else room.hearCases(() => room.startPick(order));
    });
    room.sync();
  }

  // --- ağ -------------------------------------------------------------------------

  state(viewer) {
    const cart = this.bought.get(viewer.id);
    return { map: this.map, wins: this.wins, money: viewer.money, kit: viewer.kit, cart: cart ?? null, final: this.lastRound(), point: POINT, goal: this.goal, total: this.armTime };
  }
}
