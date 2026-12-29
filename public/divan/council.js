// Divan: kapalı zarfla verilen emirler, mektuplar, sözler ve hepsinin aynı anda çözülmesi. Sunucu da örnek sayfa da bunu kullanır.
import { CAP, GROW, LETTERS, LOOT, OATH, ORDERS, SITTINGS, START, THINK, WALL, YIELD } from './rules.js';
import { realm } from './map.js';
import { judge } from './decrees.js';
import { beats } from './script.js';
const { floor, max, min } = Math;

export const EVERY = 0.1;
// Bir topraktan çıkan her kolun asker sayısı: tek kol hepsini ya da yarısını, iki kol yarımşar alır
export function marching(men, orders) {
  return orders.map((o) => {
    const twins = orders.filter((q) => q.from === o.from), all = men(o.from), up = Math.ceil(all / 2);
    return twins.length > 1 ? (twins[0] === o ? up : all - up) : o.all ? all : up;
  });
}
const KINDS = ['soz', 'iste', 'hedef', 'yazi'];

export class Council {
  every = EVERY; tick = 0; falls = [];
  season = 0; sitting = 0; phase = 'bekle'; left = 0; total = 0; over = false;
  letters = []; script = null; rules = []; power = 1; think = null; stamp = 1; nextLetter = 1; // stamp: her değişiklikte artar, tarayıcıya o zaman yollanır

  constructor({ crew, kind = 'ova', rng = Math.random }) {
    Object.assign(this, { crew, rng, kind, n: crew.length, map: realm(crew.length, kind) });
    const men = { home: START.home, village: START.village, inner: START.inner, crown: START.crown };
    this.lands = this.map.lands.map((l) => ({ owner: l.kind === 'home' || l.kind === 'village' ? l.seat : null, men: men[l.kind] }));
    this.pashas = crew.map(() => ({ gold: 0, orders: [], sealed: null, promise: null, sent: 0, state: {}, next: {}, gain: null, broke: 0, kept: 0, fooled: 0, took: 0, lost: 0, looted: 0, wrote: 0, throne: 0 }));
    this.byId = new Map(); this.reseat();
  }
  reseat() { this.byId = new Map(this.crew.map((q) => [q.id, { id: q.id, alive: true }])); }
  setInput() {} command() {} punish() {}
  seatOf(id) { return this.crew.findIndex((q) => q.id === id); }

  // --- akış --------------------------------------------------------------------------

  rest() { this.phase = 'bekle'; this.left = this.total = 0; this.over = false; this.script = null; this.letters = []; this.stamp++; } // mevsim arası
  begin(rules = [], power = 1) { // yeni mevsim
    this.season++; this.sitting = 0; this.over = false; this.rules = rules; this.power = power;
    for (const p of this.pashas) p.gain = { land: 0, oath: 0, loot: 0, law: 0 };
    this.open();
  }
  open() { // zarflar dağıtılır
    this.sitting++; this.phase = 'emir'; this.script = null; this.letters = [];
    this.left = this.total = this.season === 1 && this.sitting === 1 ? THINK.first : THINK.usual;
    for (const p of this.pashas) Object.assign(p, { orders: [], sealed: null, promise: null, sent: 0, state: p.next, next: {} });
    this.stamp++;
  }
  step() {
    this.tick++;
    if (this.over || this.phase === 'bekle') return;
    this.left -= EVERY;
    if (this.phase === 'emir') this.think?.(EVERY);
    if (this.left > 0) return;
    if (this.phase === 'emir') return this.reveal();
    if (this.sitting < SITTINGS) return this.open();
    this.over = true; this.stamp++;
  }
  hurry() { if (this.phase === 'emir' && this.left > THINK.hush && this.pashas.every((p) => p.sealed !== null)) { this.left = THINK.hush; this.stamp++; } }

  // --- emirler -----------------------------------------------------------------------

  allowance(p) { const { lame, swift } = this.pashas[p].state; return lame ? 1 : ORDERS + (swift ? 1 : 0); }
  holds(p) { return this.lands.flatMap((l, i) => (l.owner === p ? [i] : [])); }
  // Zarfın tamamı birden gelir; geçersiz satırlar düşer. Dönen: zarf değişti mi
  write(p, list) {
    if (this.phase !== 'emir' || this.pashas[p].sealed !== null || !Array.isArray(list)) return false;
    const out = [], { lands } = this.map;
    for (const o of list.slice(0, 8)) {
      const from = o?.from, to = o?.to;
      if (out.length >= this.allowance(p) || !Number.isInteger(from) || !Number.isInteger(to) || this.lands[from]?.owner !== p || !lands[from].near.includes(to)) continue;
      if (out.some((q) => q.from === from && q.to === to) || out.filter((q) => q.from === from).length > 1) continue;
      const other = this.lands[to].owner !== null && this.lands[to].owner !== p;
      out.push({ from, to, all: !!o.all, help: other && !!o.help });
    }
    this.pashas[p].orders = out; this.stamp++;
    return true;
  }
  seal(p, on = true) {
    const q = this.pashas[p];
    if (this.phase !== 'emir' || (q.sealed !== null) === on) return false;
    q.sealed = on ? this.tick : null; this.stamp++;
    if (on) this.hurry();
    return true;
  }

  // --- mektuplar -----------------------------------------------------------------------

  borders(a, b) { return this.holds(a).some((i) => this.map.lands[i].near.some((j) => this.lands[j].owner === b)); }
  send(p, { to, kind, land = null, text = null }) {
    const q = this.pashas[p];
    if (this.phase !== 'emir' || !KINDS.includes(kind) || !Number.isInteger(to) || !this.pashas[to] || to === p) return 'olmaz';
    if (q.sent >= LETTERS) return 'Bu divanda üç mektubunu da yolladın.';
    if (kind === 'soz') {
      if (q.promise !== null) return 'Bir divanda tek söz verebilirsin.';
      if (!this.borders(p, to)) return 'Sınırın olmayana söz veremezsin.';
      q.promise = to;
    }
    if (kind === 'iste' && !this.borders(to, p)) return 'Sınırı olmayandan söz istenmez.';
    if (kind === 'hedef' && !this.map.lands[land]) return 'olmaz';
    if (kind === 'yazi' && !text) return 'olmaz';
    q.sent++;
    const letter = { id: this.nextLetter++, by: p, to, kind, land: kind === 'hedef' ? land : null, text: kind === 'yazi' ? text : null, loud: !!q.state.read };
    this.letters.push(letter); this.stamp++;
    return null;
  }

  // --- zarflar açılır ------------------------------------------------------------------

  reveal() {
    const { lands, map, pashas, n } = this, start = lands.map((l) => ({ ...l })), first = pashas.map((p) => p.gold);
    const orders = [], hit = pashas.map(() => new Set()), attacked = pashas.map(() => new Set());
    pashas.forEach((q, p) => {
      const men = marching((i) => lands[i].men, q.orders);
      q.orders.forEach((o, i) => { if (men[i] > 0) orders.push({ ...o, p, men: men[i], left: men[i] }); });
      const lost = q.state.stray && orders.filter((o) => o.p === p);
      if (lost?.length) { // yolunu şaşıran kol, gideceği yer dışında bir komşuya sapar
        const o = lost[floor(this.rng() * lost.length)], ways = map.lands[o.from].near.filter((j) => j !== o.to && !lost.some((x) => x.from === o.from && x.to === j));
        if (ways.length) Object.assign(o, { stray: o.to, to: ways[floor(this.rng() * ways.length)], help: false });
      }
    });
    for (const o of orders) lands[o.from].men -= o.men;
    const hostile = (o) => !o.help && start[o.to].owner !== o.p;
    for (const o of orders) if (hostile(o) && start[o.to].owner !== null) attacked[o.p].add(start[o.to].owner);

    // Sözler: verilen söz, o kişinin toprağına yürüyünce bozulur
    const oaths = pashas.flatMap((q, p) => (q.promise === null ? [] : [{ by: p, to: q.promise, kept: !attacked[p].has(q.promise) }]));
    for (const o of oaths) {
      if (o.kept) { pashas[o.by].kept++; hit[o.by].add('kept'); for (const i of [o.by, o.to]) this.earn(i, OATH, 'oath'); }
      else { pashas[o.by].broke++; pashas[o.to].fooled++; hit[o.by].add('broke'); hit[o.to].add('fooled'); }
    }

    const sworn = pashas.map((p) => p.gold);

    // Yolda karşılaşanlar: kalabalık olan aradaki farkla yoluna devam eder
    const clashes = [];
    orders.forEach((a, i) => orders.forEach((b, j) => {
      if (j <= i || a.from !== b.to || a.to !== b.from || a.p === b.p || !hostile(a) || !hostile(b)) return;
      const m = min(a.left, b.left); a.left -= m; b.left -= m;
      clashes.push({ a: i, b: j, lost: m });
    }));

    // Varışlar: hepsi aynı anda
    const battles = [], home = []; // home: dönecekler { p, to, men }
    lands.forEach((l, i) => {
      const came = orders.filter((o) => o.to === i && o.left > 0);
      if (!came.length) return;
      const owner = start[i].owner, own = came.filter((o) => o.p === owner), help = came.filter((o) => o.help), foes = new Map();
      for (const o of own) l.men += o.left;
      for (const o of came) if (!own.includes(o) && !o.help) foes.set(o.p, (foes.get(o.p) ?? 0) + o.left);
      const aid = help.reduce((s, o) => s + o.left, 0);
      if (!foes.size) { for (const o of help) home.push({ p: o.p, to: o.from, men: o.left }); battles.push({ land: i, kind: 'vardi', owner, own: own.length, aid }); return; }
      const sides = [...foes].map(([p, men]) => ({ p, men })).sort((a, b) => b.men - a.men), force = sides.reduce((s, x) => s + x.men, 0);
      const caught = sides.some((x) => pashas[x.p].promise === owner && owner !== null); // söz verip gelen gafil avlar
      const guard = caught ? floor(l.men / 2) : l.men, wall = map.lands[i].kind === 'home' && !pashas[owner].state.gate ? WALL : 0;
      const defence = guard + aid + wall, fight = { land: i, owner, sides, men: l.men, aid, wall, caught, defence };
      if (force <= defence) { // püskürtüldü: önce sur, sonra yardıma gelenler ve muhafızlar eksilir
        for (const x of sides) if (owner !== null || force) hit[x.p].add('beaten');
        let hurt = max(0, force - wall);
        const alive = guard + aid, helpers = help.map((o) => ({ p: o.p, to: o.from, men: o.left - min(o.left, Math.round((hurt * o.left) / max(1, alive))) }));
        hurt = max(0, hurt - (aid - helpers.reduce((s, h) => s + h.men, 0)));
        l.men = max(0, l.men - hurt); home.push(...helpers.filter((h) => h.men > 0));
        battles.push({ ...fight, kind: 'tuttu', left: l.men });
        return;
      }
      const rest = force - defence, tie = sides.length > 1 && sides[0].men === sides[1].men, castle = map.lands[i].kind === 'home', big = sides[0].p;
      const alive = sides.map((x) => ({ p: x.p, men: floor((rest * x.men) / force) }));
      for (let k = 0, spare = rest - alive.reduce((s, x) => s + x.men, 0); spare > 0; k = (k + 1) % alive.length, spare--) alive[k].men++;
      l.men = 0;
      const goBack = (x) => { // sağ kalanlar geldikleri topraklara dağılır
        const from = came.filter((o) => o.p === x.p && !o.help); let m = x.men;
        from.forEach((o, k) => { const part = k === from.length - 1 ? m : min(m, Math.round((x.men * o.left) / foes.get(x.p))); m -= part; if (part > 0) home.push({ p: x.p, to: o.from, men: part }); });
      };
      if (tie || castle) {
        alive.forEach(goBack);
        const loot = castle && !tie ? min(LOOT, pashas[owner].gold) : 0;
        if (loot) { this.earn(owner, -loot, 'loot'); this.earn(big, loot, 'loot'); pashas[big].looted += loot; }
        battles.push({ ...fight, kind: tie ? 'denk' : 'yagma', by: tie ? null : big, loot, left: 0 });
        return;
      }
      Object.assign(l, { owner: big, men: max(1, alive[0].men) });
      alive.slice(1).forEach(goBack);
      pashas[big].took++; hit[big].add('took');
      if (owner !== null) { pashas[owner].lost++; hit[owner].add('lost'); }
      battles.push({ ...fight, kind: 'aldi', by: big, left: l.men });
    });
    const backs = home.map((h) => { const to = lands[h.to].owner === h.p ? h.to : h.p; lands[to].men += h.men; return { ...h, from: h.to, to }; }); // toprağı elden gittiyse kalesine

    for (const o of orders) if (o.help) hit[o.p].add('helper');
    pashas.forEach((q, p) => {
      q.wrote += q.sent;
      if (!q.sent) hit[p].add('silent'); if (q.sent >= LETTERS) hit[p].add('writer'); if (this.letters.some((l) => l.by === p && l.kind === 'hedef')) hit[p].add('pointer'); if (!attacked[p].size) hit[p].add('meek');
    });
    const slow = pashas.map((q, p) => ({ p, at: q.sealed ?? Infinity })), end = max(...slow.map((s) => s.at)); // süresi dolanlar en sonda sayılır
    if (this.rules.length) for (const s of slow) if (s.at === end) hit[s.p].add('last');
    const mid = lands.map((l) => ({ ...l })), taken = pashas.map((p) => p.gold), decrees = judge(this, hit);

    // Hasat
    const income = pashas.map((q, p) => {
      const own = this.holds(p); let gold = 0;
      if (own.some((i) => map.lands[i].kind === 'crown')) q.throne++;
      for (const i of own) {
        const { kind } = map.lands[i];
        gold += YIELD[kind] ?? YIELD.land;
        lands[i].men = min(CAP, lands[i].men + (kind === 'home' ? GROW.home : GROW.land)); // fazlası dağılır
      }
      this.earn(p, gold, 'land');
      return gold;
    });
    this.script = { id: this.season * 10 + this.sitting, start, first, orders, oaths, sworn, clashes, battles, backs, mid, taken, decrees, income, end: lands.map((l) => ({ ...l })), gold: pashas.map((p) => p.gold) };
    this.script.beats = beats(this.script);
    this.phase = 'acilis'; this.left = this.total = this.script.beats.total; this.stamp++;
  }
  earn(p, gold, why) {
    const q = this.pashas[p], was = q.gold; q.gold = max(0, q.gold + gold);
    if (q.gain) q.gain[why] += q.gold - was;
    return q.gold - was;
  }
  // Bir paşanın gördüğü masa. Mektubun içini iki tarafı, emri sahibi bilir; yasalar bunu bozabilir. p: koltuk, izleyende -1
  view(p) {
    const right = p < 0 ? -1 : (p + this.n - 1) % this.n, { phase, script } = this, writing = phase === 'emir';
    const sees = (i) => writing && i !== p && (this.pashas[i].state.open || (i === right && this.pashas[p].state.spy));
    return {
      stamp: this.stamp, phase, left: this.left, total: this.total, season: this.season, sitting: this.sitting, over: this.over, kind: this.kind, n: this.n, me: p,
      lands: this.lands.map((l) => [l.owner, l.men]),
      pashas: this.pashas.map((q) => ({ gold: q.gold, sealed: q.sealed !== null, sent: q.sent, state: Object.keys(q.state), next: writing ? Object.keys(q.next) : [], broke: q.broke })),
      orders: p < 0 ? [] : this.pashas[p].orders, promise: p < 0 ? null : this.pashas[p].promise,
      seen: this.pashas.flatMap((q, i) => (sees(i) ? [{ p: i, orders: q.orders }] : [])),
      letters: this.letters.map((l) => (l.by === p || l.to === p || l.loud ? l : { id: l.id, by: l.by, to: l.to, kind: null })),
      script: phase === 'acilis' ? { ...script, oaths: script.oaths.filter((o) => !o.kept || o.by === p || o.to === p) } : null, // tutulan söz iki taraf arasında kalır
    };
  }
  // Mevsimin kazancına göre sıralama; eşitlikte toprağı az olan geride
  standing() {
    const total = (g) => g.land + g.oath + g.loot + g.law;
    return this.pashas.map((q, p) => ({ p, gain: total(q.gain), gold: q.gold, lands: this.holds(p).length })).sort((a, b) => b.gain - a.gain || b.lands - a.lands || b.gold - a.gold);
  }
}
