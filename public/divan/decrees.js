// Yasaların divandaki karşılığı. Her yasa bir paşaya divanda bir kez işler; etkinin yol açtığı en çok üç halka sürer.
const DEEP = 3;

export function judge(c, hit) {
  if (!c.rules.length) return [];
  const { pashas, lands, map } = c, out = [], done = new Set(), k = c.power;
  const top = Math.max(...pashas.map((p) => p.gold)), sizes = pashas.map((_, p) => c.holds(p).length), least = Math.min(...sizes);
  pashas.forEach((q, p) => {
    if (lands[map.crown].owner === p) hit[p].add('crown');
    if (top > 0 && q.gold === top) hit[p].add('rich');
    if (sizes[p] === least && sizes.some((s) => s > least)) hit[p].add('small');
  });
  const queue = pashas.flatMap((_, p) => c.rules.filter((r) => hit[p].has(r.who)).map((rule) => ({ rule, p, depth: 1 }))).sort((a, b) => a.rule.id - b.rule.id);
  const spur = (who, p, depth) => { if (depth < DEEP) for (const rule of c.rules) if (rule.who === who) queue.push({ rule, p, depth: depth + 1 }); };
  while (queue.length) {
    const { rule, p, depth } = queue.shift(), key = `${rule.id}/${p}`;
    if (done.has(key)) continue;
    done.add(key);
    const was = lands.map((l) => [l.owner, l.men]), gold = pashas.map((q) => q.gold), did = EFFECTS[rule.what](c, p, k);
    if (!did) continue;
    const { spurs = [], ...seen } = did; // set, coins: bu yasanın değiştirdikleri; ekranda sırası gelince işler
    out.push({ rule: rule.id, p, what: rule.what, depth, ...seen, set: lands.flatMap((l, i) => (l.owner !== was[i][0] || l.men !== was[i][1] ? [[i, l.owner, l.men]] : [])), coins: pashas.flatMap((q, i) => (q.gold !== gold[i] ? [[i, q.gold]] : [])) });
    for (const [who, q] of spurs) spur(who, q, depth);
  }
  return out;
}

const richest = (c, list) => list.reduce((a, b) => (c.lands[b].men > c.lands[a].men ? b : a));
const poorest = (c, list) => list.reduce((a, b) => (c.lands[b].men < c.lands[a].men ? b : a));
const nextTime = (key) => (c, p) => { c.pashas[p].next[key] = true; return { land: p }; };

const EFFECTS = {
  muster: (c, p, k) => { c.lands[p].men += 2 * k; return { land: p }; },
  desert: (c, p, k) => { const i = richest(c, c.holds(p)), men = Math.min(2 * k, c.lands[i].men); c.lands[i].men -= men; return men ? { land: i } : null; },
  coin: (c, p, k) => { c.earn(p, 2 * k, 'law'); return { land: p }; },
  alms: (c, p, k) => {
    const least = Math.min(...c.pashas.map((q) => q.gold)), to = c.pashas.findIndex((q, i) => i !== p && q.gold === least);
    if (to < 0) return null; // en yoksul kendisi
    const gold = -c.earn(p, -2 * k, 'law');
    if (!gold) return null;
    c.earn(to, gold, 'law');
    return { land: p, to };
  },
  revolt: (c, p, k) => {
    const gone = [];
    for (let i = 0; i < k; i++) {
      const own = c.holds(p).filter((l) => l !== p); if (!own.length) break;
      const l = poorest(c, own); c.lands[l].owner = null; c.lands[l].men = Math.max(1, c.lands[l].men); c.pashas[p].lost++; gone.push(l);
    }
    return gone.length ? { land: gone[0], spurs: [['lost', p]] } : null;
  },
  swap: (c, p) => {
    const pairs = c.holds(p).filter((l) => l !== p).flatMap((a) => c.map.lands[a].near.filter((b) => c.map.lands[b].kind !== 'home' && c.lands[b].owner !== null && c.lands[b].owner !== p).map((b) => [a, b]));
    if (!pairs.length) return null;
    const [a, b] = pairs[Math.floor(c.rng() * pairs.length)], q = c.lands[b].owner;
    c.lands[a].owner = q; c.lands[b].owner = p;
    return { land: b, to: q };
  },
  open: nextTime('open'), read: nextTime('read'), gate: nextTime('gate'), stray: nextTime('stray'), spy: nextTime('spy'),
  lame: (c, p) => { const q = c.pashas[p].next; if (q.swift) delete q.swift; else q.lame = true; return { land: p }; }, // iki yasa birbirini götürür
  swift: (c, p) => { const q = c.pashas[p].next; if (q.lame) delete q.lame; else q.swift = true; return { land: p }; },
};
