// Oyun gecesi: birkaç maç, tek puan tablosu. Sıradaki mod oylanır, haritayı gecenin sonuncusu seçer.
import { EVENING } from '../public/shared.js';
import { MODES, ruleText } from '../public/modes.js';

// Bir maçın geceye yazdığı puanlar: oyuncu -> { points, won }. wins: takımlı modda takımların skoru, coop: herkesin aynı tarafta olduğu modda sonuç
export function matchPoints(players, wins = null, coop = null) {
  const out = new Map(), { places, win, star } = EVENING;
  if (coop) {
    const top = Math.max(1, ...players.map((p) => p.score));
    for (const p of players) out.set(p.id, { points: (coop.won ? win : 0) + (p.score === top ? star : 0), won: coop.won });
    return out;
  }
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
  constructor(goal, rng = Math.random) { Object.assign(this, { goal, rng, matches: [], rows: [], waiting: false, closed: false, crown: null, ballots: new Map(), poll: null, stands: null, shown: new Set() }); }

  get final() { return this.matches.length === this.goal - 1; } // sıradaki maç sonuncu mu: puanlar iki kat
  get over() { return this.matches.length >= this.goal; }

  seat(p, players) {
    let row = this.rows.find((r) => r.id === p.id) ?? this.rows.find((r) => r.name === p.name && r.bot === p.bot && !players.some((q) => q.id === r.id));
    if (!row) this.rows.push(row = { points: [], won: 0, places: [], votes: 0, heard: 0, laws: 0, deeds: {}, foes: {}, luck: this.rng() });
    return Object.assign(row, { id: p.id, name: p.name, color: p.color, bot: p.bot });
  }

  // Toplam puan; eşitlikte kazanılan maç, sonra son maçın puanı, en son kura. Finalde tacı alan hepsinin önündedir
  standing() {
    const last = (r) => r.points[this.matches.length - 1] ?? 0;
    const top = this.crown?.winner;
    return [...this.rows].sort((a, b) => (b.id === top) - (a.id === top) || total(b) - total(a) || b.won - a.won || last(b) - last(a) || b.luck - a.luck);
  }

  // --- final ---

  // Önde olan odadaysa ve karşısına çıkacak biri varsa final oynanır
  ready(players) { const here = players.filter((p) => p.connected && !p.sub); return this.over && !this.crown && here.length > 1 && here.some((p) => p.id === this.standing()[0]?.id); }
  // Oyuna giden: tacı takan, ikinciyle puan farkı, tablonun sırası
  stage() { const rows = this.standing(); return { leader: this.crown.leader, gap: total(rows[0]) - (rows[1] ? total(rows[1]) : 0), order: rows.map((r) => r.id) }; }

  // --- sıradaki modun oylaması ---

  // last: az önceki oyun. Verilirse oylama meydandadır: üç yeni oyun ve rövanş birer halkaya konur
  open(last = null) { this.ballots.clear(); Object.assign(this, { waiting: true, poll: null, stands: last && this.deal(last) }); }

  // Torbadan üç oyun: önce gecede ne oynananlar ne tabelaya çıkanlar, onlar yetmezse oynanmayanlar
  deal(last) {
    const played = new Set([last, ...this.matches.map((m) => m.mode)]), rank = (id) => (played.has(id) ? 2 : Number(this.shown.has(id)));
    const three = Object.keys(MODES).filter((id) => id !== last).map((mode) => ({ mode, at: rank(mode) + this.rng() * 0.99 })).sort((a, b) => a.at - b.at).slice(0, 3), at = Math.floor(this.rng() * 4);
    for (const { mode } of three) this.shown.add(mode);
    const stands = three.map(({ mode }) => ({ mode, by: null }));
    stands.splice(at, 0, { mode: last, by: null, again: true });
    return stands;
  }

  // Aday gösterme: en az kişinin durduğu tabelanın yerine geçer, eşitse başkasının adayına dokunulmaz. on: oyuncu -> halka
  nominate(row, mode, on) {
    const heads = this.heads(on), least = Math.min(...heads), few = heads.flatMap((n, i) => (n === least ? [i] : [])), free = few.filter((i) => !this.stands[i].by), from = free.length ? free : few;
    const n = from[Math.floor(this.rng() * from.length)];
    this.stands[n] = { mode, by: row.name };
    row.named = true;
  }
  heads(on) { return this.stands.map((_, n) => [...on.values()].filter((v) => v === n).length); }
  voters(players) { return players.filter((p) => p.connected && !p.bot); }
  votes(players) { return this.voters(players).filter((p) => this.ballots.has(p.id)).map((p) => [p.id, this.ballots.get(p.id)]); }

  // En çok oy alan mod. Eşitlikte önde olanlar, hiç oy yoksa bütün modlar arasında kura çekilir
  decide(players) {
    const votes = this.votes(players), count = Object.fromEntries(Object.keys(MODES).map((id) => [id, votes.filter(([, v]) => v === id).length]));
    const top = Math.max(...Object.values(count)), first = Object.keys(count).filter((id) => count[id] === top), mode = first[Math.floor(this.rng() * first.length)];
    return this.close(votes, { mode, count, drawn: first.length > 1 });
  }

  // Meydandaki oylamanın sonucu. Eşitlikte gecenin sonuncusunun durduğu halka, o önde olanlardan birinde değilse kura
  elect(players, on) {
    const heads = this.heads(on), top = Math.max(...heads), tied = heads.flatMap((n, i) => (n === top ? [i] : [])), last = this.picker(players), says = tied.length > 1 && tied.includes(on.get(last));
    const won = says ? on.get(last) : tied[Math.floor(this.rng() * tied.length)], { stands } = this;
    return this.close([...on].map(([id, n]) => [id, stands[n].mode]), { mode: stands[won].mode, count: Object.fromEntries(stands.map((s, n) => [s.mode, heads[n]])), drawn: tied.length > 1 && !says, last: says ? last : null, won });
  }

  close(votes, poll) {
    for (const [id, v] of votes) { const row = this.rows.find((r) => r.id === id); if (row) { row.votes++; if (v === poll.mode) row.heard++; } }
    Object.assign(this, { waiting: false, poll });
    return poll.mode;
  }

  // Haritayı seçen: tablonun sonundaki bağlı oyuncu
  picker(players) {
    const here = new Set(players.filter((p) => p.connected && !p.bot).map((p) => p.id));
    return this.standing().findLast((r) => here.has(r.id))?.id ?? null;
  }

  // Biten maçı tabloya işler
  record(room) {
    const { players, history, mode, match } = room, k = this.matches.length, twice = this.final ? 2 : 1;
    const scored = matchPoints(players.filter((p) => p.played), match?.wins, match?.coop);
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
    const winners = players.filter((p) => scored.get(p.id)?.won), { wins } = match ?? {}, team = wins ? Number(wins[1] > wins[0]) : null;
    const deadly = [...history].sort((a, b) => b.kills - a.kills)[0];
    this.matches.push({
      mode, twice: twice > 1, map: MODES[mode].maps?.[match?.map && MODES[mode].kind === 'pvp' ? match.map : room.map] ?? null,
      winner: match?.coop ? (match.coop.won ? 'Kale' : 'Düşman') : wins ? MODES[mode].teams[team] : winners.map((p) => p.name).join(', ') || '?', score: match?.coop ? `${room.round}${match.coop.won ? '' : '.'} nöbet` : wins ? `${wins[team]} - ${wins[1 - team]}` : `${winners[0]?.score ?? 0}${MODES[mode].unit ?? (MODES[mode].point ? '₺' : ' puan')}`,
      winners: winners.map((p) => p.name), laws: history.length,
      deadly: deadly?.kills ? { text: ruleText(deadly, mode), kills: deadly.kills, by: deadly.ownerName, title: deadly.title ?? null } : null,
    });
    this.standing().forEach((r, i) => { r.places[k] = i; });
  }

  // En iyiyle en gerideki aynı takıma düşer; botlar insanlardan sonra dağıtılır
  balance(players) {
    const at = new Map(this.standing().map((r, i) => [r.id, i])), side = Number(this.rng() < 0.5);
    [...players].sort((a, b) => a.bot - b.bot || (at.get(a.id) ?? 99) - (at.get(b.id) ?? 99)).forEach((p, i) => { p.team = [0, 1, 1, 0][i % 4] ^ side; });
  }

  // Maç sürerken yalnızca kaçıncı maç olduğu gider, tablo maç aralarında yollanır
  state({ phase, players, host, total: time, chooser = null }) {
    const { goal, matches, closed, waiting, poll, stands, over, crown } = this, no = Math.min(goal, matches.length + (phase === 'final' ? 0 : 1)), final = no === goal;
    if (phase !== 'lobby' && phase !== 'final') return { goal, no, final, ...(crown && { crown }) };
    const here = new Map(players.map((p) => [p.id, p]));
    return {
      goal, no, final, crown, finale: this.ready(players), closed, waiting, over, time, poll, stands, votes: waiting ? this.votes(players) : [], picker: chooser ?? (matches.length ? this.picker(players) : host), last: this.picker(players),
      matches: matches.map(({ mode, map, winner, score, twice }) => ({ mode, map, winner, score, twice })),
      rows: this.standing().filter((r) => here.has(r.id) || (total(r) && !r.bot) || r.id === crown?.winner).map((r) => ({
        id: r.id, name: r.name, color: r.color, bot: r.bot, here: here.has(r.id), named: !!r.named, won: r.won, total: total(r),
        points: matches.map((_, i) => r.points[i] ?? null), up: matches.length > 1 && r.places.length === matches.length ? (r.places.at(-2) ?? r.places.at(-1)) - r.places.at(-1) : 0,
      })),
    };
  }
}
