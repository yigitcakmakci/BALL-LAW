// Unvanların sayımı: biten maçtan ya da handan gelenler hesaba eklenir, yeteri kadar olunca unvan yazılır.
import { TITLES } from '../public/titles.js';

// Oyuncunun bu maçta yaptıkları. deeds: maç boyunca tutulan notlar (room.note)
const COUNT = {
  rusvet: ({ deeds }) => deeds.bribes,
  sir: ({ id }, { history }) => history.filter((r) => r.owner === id && r.wasSecret && !r.solvedBy && !r.dropped && !r.cancelled).length,
  kurdele: ({ deeds }, { mode }) => mode === 'klasik' && deeds.first,
  fal: ({ deeds }) => (deeds.betWon ?? 0) >= 3 && 1,
  pim: ({ deeds }) => deeds.own,
  mesai: ({ deeds }) => deeds.clutch,
  bizimkiler: ({ deeds }) => deeds.friendly,
  inecek: ({ deeds }) => deeds.d_missed,
  direk: ({ deeds }) => deeds.d_direk,
  ...Object.fromEntries(Object.entries({ kedi: 'k_yakalandi', tupcu: 't_tup', temiz: 'm_kacti', zemin: 's_ilk', kumcu: 'c_caldi', elma: 'y_vuruldu', dalgic: 'g_su', terlik: 'terlik', kizarik: 'tokat', gevsek: 'tutanak' }).map(([id, key]) => [id, ({ deeds }) => deeds[key]])),
};
export const countOf = (p, room) => Object.fromEntries(Object.entries(COUNT).map(([id, f]) => [id, Number(f(p, room)) || 0]));

// Sayılanları ekler, yeni kazanılan unvanları döner
export function award(a, got = {}) {
  for (const [id, n] of Object.entries(got)) if (n) a.tally[id] = (a.tally[id] ?? 0) + n;
  const fresh = Object.keys(TITLES).filter((id) => !a.titles.includes(id) && (id === 'veresiye' ? a.purse.broke : a.tally[id] ?? 0) >= TITLES[id].need);
  a.titles.push(...fresh);
  return fresh;
}

// Gazetedeki satır. list: [{ name, ids }]
const PLAQUE = ['Muhtarlıktan plaket', 'Adına levha asıldı', 'Törende çay ikram edildi', 'Kurdele kesildi, makas kayıp'];
export const honorNews = (list, rng = Math.random) => ({ title: PLAQUE[Math.floor(rng() * PLAQUE.length)], who: list.length > 1 ? null : list[0].p?.id ?? null,
  text: `${list.map(({ name, ids }) => `${name}: ${ids.map((id) => TITLES[id].name).join(', ')}`).join('. ')}.` });
