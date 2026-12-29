// EMANET maçının akışı: PvP Arena'nınki gibidir, ama dükkân yoktur, düşen döner ve turu tik tak eden çanta bitirir.
// Turun kuralları emanet-battle.js'te, sayıları public/emanet/rules.js'tedir.
import { STEP } from '../public/pvp.js';
import { GOAL, PAY } from '../public/emanet/rules.js';
import { EmanetBattle } from './emanet-battle.js';
import { FOR_BOTS, FreeMatch, pick } from './free.js';

export class EmanetMatch extends FreeMatch {
  get cash() { return PAY; }
  get goal() { return GOAL; }

  // İki takımın botlarına aynı silahlar düşer
  outfit() {
    const { rng } = this.room, guns = Array.from({ length: 8 }, () => pick(FOR_BOTS, rng));
    for (const team of [0, 1]) this.crew(team).forEach((p, i) => this.arm(p, p.bot ? guns[i] : p.kit.gun ?? 'rifle'));
  }
  field(options) { return new EmanetBattle(options); }

  endRound() {
    const { room, battle } = this, { loser, winner, author, bag } = battle;
    for (const b of battle.players) {
      const p = room.find(b.id);
      if (!p) continue;
      p.shots += b.shots; p.hits += b.hits;
      const held = Math.round(b.held * STEP);
      if (held) room.note(p.id, 'e_sure', held);
      if (b.hurls) room.note(p.id, 'e_atis', b.hurls);
      if (b.rams) { room.note(p.id, 'e_kapkac', b.rams); this.earn(p, PAY.drop * b.rams); }
      if (loser === null) continue;
      if (p.team === winner) p.wins++;
      this.earn(p, p.team === winner ? PAY.win : PAY.loss);
    }
    if (bag.by) room.note(bag.by, 'e_elde');
    // Yasayı, kaybeden takımdan çantaya son dokunan yazar. Çantaya kimse dokunmadıysa tur sayılmaz, yenisi başlar
    const rank = (b) => (b.id === author ? 0 : b.team === loser ? 1 : 2), order = [...battle.players].sort((a, b) => rank(a) - rank(b)).map((b) => b.id);
    if (loser !== null) { this.wins[winner]++; room.note(author, 'first'); }
    room.last = { winner, loser: loser === null ? null : author, void: loser === null };
    room.setPhase('roundEnd', room.timing.roundEndPlain + room.timing.crime, () => {
      clearInterval(room.loop);
      if (loser === null) room.nextRound();
      else if (this.wins[winner] >= GOAL) room.finish();
      else room.hearCases(() => room.startPick(order));
    });
    room.sync();
  }

  state(viewer) { return { ...super.state(viewer), bag: true }; }
}
