// HASIMLAR maçının akışı: takım yoktur, herkesin gizli bir hedefi vardır, beş turun puanı toplanır, her turun sonuncusu yasa yazar.
// Turun kuralları hasim-battle.js'te, sayıları public/hasim/rules.js'tedir. Rüşvet, tahmin ve dava SUMO'daki gibi puanla ödenir.
import { LAW, LEAST, PLAIN, PRIZE, TOURS } from '../public/hasim/rules.js';
import { RivalBattle } from './hasim-battle.js';
import { FreeMatch } from './free.js';

export class RivalMatch extends FreeMatch {
  solo = true; // herkes tek başına: takım, takım işareti ve takım skoru yok
  wins = null;
  rounds = TOURS;

  lastRound() { return this.room.round >= this.rounds; }
  purse(p) { return p.score; }
  pay(p, points) { p.score = Math.max(0, p.score + points); }
  join() {} // sonradan gelen sıfır puanla başlar
  marking() { return null; }
  short() { return this.room.players.length < LEAST; }

  // Kopan da sahadadır, yerine bot oynar. Üç kişide herkes herkesin hedefini bilir: eksiği maç boyunca bot tamamlar
  muster() {
    const { room } = this;
    if (room.lonely) return null;
    while (room.players.length < LEAST) room.addBot().sub = true;
    return [...room.players];
  }
  entry(p) { return { ...super.entry(p), score: p.score }; }
  field(options) { return new RivalBattle(options); }

  fall(f) {
    const { room } = this, { id, killer, by, rule, how, prize, paid } = f, victim = room.find(id), hunter = room.find(killer), owner = rule && room.find(rule.owner);
    if (victim) victim.deaths++;
    room.note(id, 'fell');
    if (how === 'frag' && by === id) room.note(id, 'own');
    if (hunter) {
      hunter.score += prize ? PRIZE : PLAIN;
      room.note(killer, 'pushed');
      room.note(killer, `by_${how}`);
      room.note(killer, prize ? 's_hedef' : 's_baska');
      room.grudge(hunter, id);
    }
    if (!rule) return;
    rule.kills++;
    if (owner && owner === victim) owner.ownGoals++;
    if (owner && paid === owner.id) { owner.score += LAW; room.note(owner.id, 's_yasa'); }
  }

  endRound() {
    const { room, battle } = this, rank = battle.rank();
    for (const b of battle.players) {
      const p = room.find(b.id);
      if (!p) continue;
      p.shots += b.shots; p.hits += b.hits;
      room.note(p.id, 's_peste', new Set(b.sought).size);
    }
    const order = rank.map((b) => b.id).reverse(), loser = order.find((id) => room.find(id)) ?? order[0], winner = rank[0].id, first = room.find(winner);
    if (first) first.wins++;
    room.note(loser, 'first');
    // Tur bitti, sırlar açılır: kim kimin peşindeydi
    room.last = { winner, loser, table: rank.map((b) => ({ id: b.id, score: b.score, prizes: b.hitlist, others: b.others, laws: b.laws, downs: b.downs, sought: [...new Set(b.sought)] })) };
    room.setPhase('roundEnd', room.timing.rivalEnd, () => {
      clearInterval(room.loop);
      if (this.lastRound()) room.finish(); else room.hearCases(() => room.startPick(order));
    });
    room.sync();
  }

  state(viewer) {
    const { map, cart, final, total } = super.state(viewer);
    return { map, wins: null, money: null, kit: viewer.kit, cart, final, total, solo: true };
  }
}
