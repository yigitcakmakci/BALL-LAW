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
export const honorNews = (list) => ({ title: list.length > 1 || list[0].ids.length > 1 ? 'Unvanlar dağıtıldı' : 'Unvan verildi',
  text: `${list.map(({ name, ids }) => `${name}: ${ids.map((id) => TITLES[id].name).join(', ')}`).join('. ')}.` });
