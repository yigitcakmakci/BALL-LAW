// Zarflar açılınca ekranda olup bitenin sırası. Süreyi sunucu, sahneyi tarayıcı buradan hesaplar.
const { max, min } = Math;
export const FIGHT = 0.3, EACH = 0.24, DECREE = 0.6; // saniye: ilk vuruş, sonraki her toprak, her yasa
export const fought = (s) => s.battles.filter((b) => b.kind !== 'vardi');

export function beats(s) {
  const fights = fought(s).length, broken = s.oaths.filter((o) => !o.kept).length, out = {};
  const long = {
    zarf: s.orders.length ? 1.6 : 0.8, soz: broken ? 1.7 + broken * 0.6 : s.oaths.length ? 1 : 0,
    yol: s.orders.length ? 1.6 : 0, cenk: fights ? 1.5 + min(7, fights) * EACH : 0.4,
    yasa: s.decrees.length ? 0.7 + min(8, s.decrees.length) * DECREE : 0, hasat: 1.9,
  };
  let t = 0;
  for (const k in long) { out[k] = [t, long[k]]; t += long[k]; }
  return { ...out, total: t };
}
export const fightAt = (b, i) => b.cenk[0] + FIGHT + min(6, i) * EACH;
export const decreeAt = (b, i) => b.yasa[0] + 0.35 + min(7, i) * DECREE;

// Açılışın t anında masada görünen askerler ve altınlar
export function sceneAt(s, t) {
  const b = s.beats, lands = s.start.map((l) => [l.owner, l.men]); let gold = s.first;
  if (t >= b.hasat[0] + 0.7) return { lands: s.end.map((l) => [l.owner, l.men]), gold: s.gold };
  if (t >= b.yol[0]) for (const o of s.orders) lands[o.from][1] = max(0, lands[o.from][1] - o.men);
  if (t >= b.soz[0] + b.soz[1] * 0.6) gold = s.sworn;
  if (t >= b.cenk[0]) for (const x of s.battles) if (x.kind === 'vardi') { if (x.own) lands[x.land][1] = s.mid[x.land].men; }
  fought(s).forEach((x, i) => { if (t < fightAt(b, i)) return; lands[x.land] = [x.kind === 'aldi' ? x.by : x.owner, x.left]; if (x.loot) { gold = [...gold]; gold[x.owner] -= x.loot; gold[x.by] += x.loot; } });
  if (t >= b.cenk[0] + b.cenk[1] - 0.25) { s.mid.forEach((l, i) => { lands[i] = [l.owner, l.men]; }); gold = s.taken; }
  s.decrees.forEach((d, i) => { if (t < decreeAt(b, i)) return; for (const [l, owner, men] of d.set) lands[l] = [owner, men]; for (const [p, n] of d.coins) { gold = [...gold]; gold[p] = n; } });
  return { lands, gold };
}
