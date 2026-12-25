// Oyun gecesi: birkaç maç, tek puan tablosu. Gecenin sonuncusu sıradaki modu ve haritayı seçer.
import { EVENING } from '../public/shared.js';
import { MODES, ruleText } from '../public/modes.js';
import { TEAMS } from '../public/pvp.js';

// Bir maçın geceye yazdığı puanlar: oyuncu -> { points, won }. wins: takımlı modda takımların skoru
export function matchPoints(players, wins = null) {
  const out = new Map(), { places, win, star } = EVENING;
  if (!wins) {
    for (const p of players) {
      const place = players.filter((q) => q.score > p.score || (q.score === p.score && q.wins > p.wins)).length; // eşitler aynı sırayı alır
      out.set(p.id, { points: places[place] ?? 0, won: place === 0 });
    }
    return out;
  }
  const best = Number(wins[1] > wins[0]);
  for (const p of players) {
    const mates = players.filter((q) => q.team === p.team);
    const first = p.score > 0 && !mates.some((q) => q.score > p.score || (q.score === p.score && q.deaths < p.deaths));
    out.set(p.id, { points: (p.team === best ? win : 0) + (first ? star : 0), won: p.team === best });
  }
  return out;
}

export const total = (row) => row.points.reduce((a, n) => a + (n ?? 0), 0);

export class Evening {
  // rows: gecede yer almış herkes; ayrılanın puanı durur, aynı adla dönerse geri alır
  constructor(goal, rng = Math.random) { Object.assign(this, { goal, rng, matches: [], rows: [], waiting: false, closed: false }); }

  get final() { return this.matches.length === this.goal - 1; } // sıradaki maç sonuncu mu: puanlar iki kat
  get over() { return this.matches.length >= this.goal; }
  get banned() { return this.matches.at(-1)?.mode ?? null; } // aynı mod art arda oynanmaz

  seat(p, players) {
    let row = this.rows.find((r) => r.id === p.id) ?? this.rows.find((r) => r.name === p.name && r.bot === p.bot && !players.some((q) => q.id === r.id));
    if (!row) this.rows.push(row = { points: [], won: 0, places: [], picks: 0, laws: 0, deeds: {}, foes: {}, luck: this.rng() });
    return Object.assign(row, { id: p.id, name: p.name, color: p.color, bot: p.bot });
  }

  // Toplam puan; eşitlikte kazanılan maç, sonra son maçın puanı, en son kura
  standing() {
    const last = (r) => r.points[this.matches.length - 1] ?? 0;
    return [...this.rows].sort((a, b) => total(b) - total(a) || b.won - a.won || last(b) - last(a) || b.luck - a.luck);
  }

  picker(players) {
    const here = new Set(players.filter((p) => p.connected && !p.bot).map((p) => p.id));
    return this.standing().findLast((r) => here.has(r.id))?.id ?? null;
  }

  // Biten maçı tabloya işler
  record(room) {
    const { players, history, mode, match } = room, k = this.matches.length, twice = this.final ? 2 : 1;
    const scored = matchPoints(players.filter((p) => p.played), match?.wins);
    for (const p of players) {
      const row = this.seat(p, players), got = scored.get(p.id);
      for (const [key, n] of Object.entries(p.deeds)) if (typeof n === 'number') row.deeds[key] = (row.deeds[key] ?? 0) + n;
      for (const [id, n] of Object.entries(p.deeds.victims ?? {})) { const foe = room.find(Number(id))?.name; if (foe) row.foes[foe] = (row.foes[foe] ?? 0) + n; }
      row.laws += history.filter((r) => r.owner === p.id).length;
      row.luck = this.rng();
      if (!got) continue;
      row.points[k] = got.points * twice;
      if (got.won) row.won++;
    }
    const winners = players.filter((p) => scored.get(p.id)?.won), team = match ? Number(match.wins[1] > match.wins[0]) : null;
    const deadly = [...history].sort((a, b) => b.kills - a.kills)[0];
    this.matches.push({
      mode, twice: twice > 1, map: MODES[mode].maps?.[match?.map && mode === 'pvp' ? match.map : room.map] ?? null,
      winner: match ? TEAMS[team] : winners.map((p) => p.name).join(', ') || '?', score: match ? `${match.wins[team]} - ${match.wins[1 - team]}` : `${winners[0]?.score ?? 0} puan`,
      winners: winners.map((p) => p.name), laws: history.length,
      deadly: deadly?.kills ? { text: ruleText(deadly, mode), kills: deadly.kills, by: deadly.ownerName } : null,
    });
    this.standing().forEach((r, i) => { r.places[k] = i; });
  }

  // En iyiyle en gerideki aynı takıma düşer; botlar insanlardan sonra dağıtılır
  balance(players) {
    const at = new Map(this.standing().map((r, i) => [r.id, i])), side = Number(this.rng() < 0.5);
    [...players].sort((a, b) => a.bot - b.bot || (at.get(a.id) ?? 99) - (at.get(b.id) ?? 99)).forEach((p, i) => { p.team = [0, 1, 1, 0][i % 4] ^ side; });
  }

  // Maç sürerken yalnızca kaçıncı maç olduğu gider, tablo maç aralarında yollanır
  state({ phase, players, host, total: time }) {
    const { goal, matches, closed, waiting, banned, over } = this, no = matches.length + (phase === 'final' ? 0 : 1), final = no === goal;
    if (phase !== 'lobby' && phase !== 'final') return { goal, no, final };
    const here = new Map(players.map((p) => [p.id, p]));
    return {
      goal, no, final, closed, waiting, banned, over, time, picker: matches.length ? this.picker(players) : host,
      matches: matches.map(({ mode, map, winner, score, twice }) => ({ mode, map, winner, score, twice })),
      rows: this.standing().filter((r) => here.has(r.id) || (total(r) && !r.bot)).map((r) => ({
        id: r.id, name: r.name, color: r.color, bot: r.bot, here: here.has(r.id), won: r.won, total: total(r),
        points: matches.map((_, i) => r.points[i] ?? null), up: matches.length > 1 && r.places.length === matches.length ? (r.places.at(-2) ?? r.places.at(-1)) - r.places.at(-1) : 0,
      })),
    };
  }
}
