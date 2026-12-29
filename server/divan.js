// DİVAN maçının akışı: herkes ayrı bir paşa, emirler kapalı zarfla, sözler mektupla verilir. Beş mevsim sürer; mevsimde en az kazanan yasa yazar.
// Kurallar ve zarfların açılışı public/divan/council.js'te, sayılar rules.js'tedir. Boş koltukta paşayı bot oynar (public/divan/viziers.js).
import { Council } from '../public/divan/council.js';
import { DIVAN_MAPS, LEAST, POINT, SEASONS } from '../public/divan/rules.js';
import { Vizier } from '../public/divan/viziers.js';
import { cleanText } from './room.js';
const { floor, max, min } = Math;

const NOTES = { kept: 'v_soz', broke: 'v_dondu', fooled: 'v_kandi', took: 'v_aldi', lost: 'v_kaybetti', looted: 'v_yagma', wrote: 'v_mektup', throne: 'v_taht' }; // gazete için

export class DivanMatch {
  ready = new Set();
  result = null; // biten mevsimin defteri
  crew = null; // koltuk sırasıyla: { id, name, color, bot }
  penalty = 'divanda dona kaldı!';

  constructor(room) {
    const maps = Object.keys(DIVAN_MAPS);
    Object.assign(this, { room, rounds: min(SEASONS, room.rounds), map: Object.hasOwn(DIVAN_MAPS, room.map ?? '') ? room.map : maps[floor(room.rng() * maps.length)] });
  }

  lastRound() { return this.room.round >= this.rounds; }
  purse(p) { return floor(p.score / POINT); }
  pay(p, points) { // rüşvet ve dava hazineden gider
    p.score = max(0, p.score + points * POINT);
    const i = this.council?.seatOf(p.id) ?? -1;
    if (i >= 0) this.council.pashas[i].gold = p.score;
  }
  join() {} setReady() {} fall() {} checkReady() {}
  marking() { return null; }

  // Koltuk kurayla dağıtılır, dört kişiden azsa kalanına bot oturur
  muster() {
    const { room } = this;
    while (room.players.length < LEAST) room.addBot().sub = true;
    return room.players.filter((p) => p.connected).map((p) => ({ p, at: room.rng() })).sort((a, b) => a.at - b.at).map(({ p }) => ({ id: p.id, name: p.name, color: p.color, bot: p.bot }));
  }
  // Paşayı şu an bağlı bir insan oynamıyorsa bot oynar
  manned(i) { const p = this.room.find(this.crew[i].id); return !!p && !p.bot && p.connected; }
  seat(i, p) { Object.assign(this.crew[i], { id: p.id, name: p.name, color: p.color, bot: p.bot }); p.score = this.council.pashas[i].gold; this.council.reseat(); this.told.delete(p.id); }
  adopt(player, bot) { const i = this.crew?.findIndex((q) => q.id === bot.id) ?? -1; if (i >= 0) this.seat(i, player); } // ona yer açan botun koltuğuna oturur
  // Sonradan gelen, sahibi çıkmış bir koltuğu hazinesiyle birlikte alır; yoksa bir botun koltuğuna geçer
  seatLate(active) {
    const { room } = this;
    for (const p of active) {
      if (p.bot || this.council.seatOf(p.id) >= 0) continue;
      const owner = (q) => room.find(q.id), i = [this.crew.findIndex((q) => !owner(q)), this.crew.findIndex((q) => owner(q)?.bot)].find((k) => k >= 0) ?? -1;
      if (i < 0) continue;
      const bot = owner(this.crew[i]);
      this.seat(i, p);
      if (bot) { room.remove(bot); for (const q of room.humans()) room.tell(q, `${bot.name} masadan kalktı, koltuğuna ${p.name} oturdu.`); }
    }
  }

  prepare() {
    const { room } = this, { timing } = room, first = !this.council;
    if (room.players.filter((p) => p.connected && !p.sub).length < 2) return room.backToLobby('Yeterli oyuncu kalmadı, maç durdu.');
    if (first) {
      this.told = new Map(); // kime en son hangi hâli yollandı
      this.crew = this.muster();
      this.council = new Council({ crew: this.crew, kind: this.map, rng: room.rng });
      this.viziers = this.crew.map((_, i) => new Vizier(this.council, i, room.rng));
      this.council.think = (dt) => this.viziers.forEach((v, i) => { if (!this.manned(i)) v.think(dt); });
    }
    const wait = room.newRule ? timing.divanLaw : timing.divanRest;
    this.passed = new Set(); this.result = null; this.counted = 0;
    room.arena = this.council;
    this.council.rest();
    room.setPhase('countdown', wait + (first ? (room.rode ? timing.ride : timing.curtain) : 0), () => this.open());
    if (!first) this.seatLate(room.players.filter((p) => p.connected)); // botu kaldırmak odayı yeniler, evre artık yenisi olmalı
    room.sync();
    this.send();
    room.runLoop();
  }
  // Yolu bitiren; bağlı herkes varınca beklenmez
  pass(p, of) {
    const { room } = this, { divanRest } = room.timing;
    if (of !== 'ride' || room.phase !== 'countdown' || room.round !== 1 || !room.rode || this.council.seatOf(p.id) < 0) return;
    this.passed.add(p.id);
    if (room.phaseEndsAt - Date.now() <= divanRest || !room.humans().every((q) => !q.connected || this.council.seatOf(q.id) < 0 || this.passed.has(q.id))) return;
    room.setPhase('countdown', divanRest, () => this.open());
    room.sync();
  }
  open() { // mevsim başladı, zarflar dağıtılır
    const { room } = this;
    for (const p of room.players) if (this.council.seatOf(p.id) >= 0) p.played++;
    room.newRule = null;
    this.before = this.council.pashas.map((q) => ({ ...q }));
    this.council.begin(room.rules.filter((r) => r.who), this.lastRound() && this.rounds > 1 ? 2 : 1);
    room.setPhase('playing');
    room.sync();
    this.send();
  }

  // Paşanın işleri: { k: emir | muhur | mektup }
  handle(p, m) {
    const { room, council } = this, i = council?.seatOf(p.id) ?? -1;
    if (i < 0 || p.bot || room.phase !== 'playing') return;
    if (m.k === 'emir') council.write(i, m.list);
    else if (m.k === 'muhur') council.seal(i, !!m.on);
    else if (m.k === 'mektup') {
      const said = council.send(i, { to: m.to, kind: m.kind, land: m.land, text: typeof m.text === 'string' ? cleanText(m.text, 70) : null });
      if (said && said !== 'olmaz') room.tell(p, said);
    }
    this.send();
  }

  // Masa değiştikçe herkese kendi gördüğü yollanır. Hazine ve yasaların sayısı, açılış bitince puan tablosuna geçer
  send() {
    const { room, council } = this;
    if (council.script && council.script.id !== this.counted && (council.over || council.phase !== 'acilis')) this.settle(council.script.id);
    for (const p of room.players) {
      if (!p.send || this.told.get(p.id) === council.stamp) continue;
      this.told.set(p.id, council.stamp);
      p.send(JSON.stringify({ t: 'divan', ...council.view(council.seatOf(p.id)) }));
    }
  }
  show(p) { this.told?.delete(p.id); if (this.council) this.send(); } // geri dönen, masayı olduğu gibi görür
  settle(id) {
    const { room, council, crew } = this;
    this.counted = id;
    for (const d of council.script.decrees) {
      const rule = room.rules.find((r) => r.id === d.rule); if (!rule) continue;
      rule.kills++;
      if (crew[d.p].id === rule.owner) { const o = room.find(rule.owner); if (o) o.ownGoals++; }
    }
    crew.forEach((q, i) => { const p = room.find(q.id); if (p) p.score = council.pashas[i].gold; });
    room.sync();
  }

  endRound() {
    const { room, council, crew } = this, last = this.lastRound(), rank = council.standing();
    this.settle(council.script.id);
    crew.forEach((q, i) => { for (const [key, note] of Object.entries(NOTES)) { const n = council.pashas[i][key] - this.before[i][key]; if (n) room.note(q.id, note, n); } });
    const here = rank.filter((r) => room.find(crew[r.p].id)).map((r) => crew[r.p].id), order = here.toReversed();
    const first = room.find(here[0]); if (first) first.wins++;
    if (order.length) room.note(order[0], 'first');
    room.last = { winner: here[0] ?? null, loser: order[0] ?? null };
    this.result = { last, author: order[0] ?? null, rows: rank.map(({ p, gain, gold, lands }) => ({ i: p, gain, gold, lands, ...council.pashas[p].gain, broke: council.pashas[p].broke - this.before[p].broke })) }; // çıkanın koltuğu yasa yazmaz, sıradaki yazar
    room.setPhase('roundEnd', last ? room.timing.divanLast : room.timing.divanEnd, () => {
      clearInterval(room.loop);
      if (last) room.finish(); else room.hearCases(() => room.startPick(order));
    });
    room.sync();
  }

  state() {
    if (!this.council) return null;
    return { map: this.map, final: this.lastRound(), crew: this.crew.map((q, i) => ({ ...q, held: !this.manned(i) && !q.bot, ...(this.room.phase === 'final' && { kept: this.council.pashas[i].kept, broke: this.council.pashas[i].broke }) })), result: this.result }; // tutulan sözler maç bitince açıklanır
  }
}
