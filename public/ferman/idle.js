// Emirsiz bölükler: planda yolu çizilmemiş, savaşta ilk emrini almamış olanlar. Bilerek yerinde bırakılan (stay) sayılmaz.
const ROOTED = ['bombard']; // şahi kurulduğu yerden vurur
export const lacks = (u) => !u.path.length && !u.stay && !ROOTED.includes(u.type);

// Savaşta: emirsiz başlayanlar, emri varana kadar
export class Unled {
  ids = new Set();
  // mine: savaşın başında kendi bölüklerim, army: gönderdiğim plan (aynı sırada)
  start(mine, army) { this.ids = new Set(mine.filter((u, i) => u.mode === 'hold' && lacks({ type: u.type, path: [], stay: army?.[i]?.type === u.type && army[i].stay })).map((u) => u.id)); }
  // Yürüyen, kaçan, taraf değiştiren ya da direnmeye yemin eden listeden çıkar
  tick(units) { for (const id of this.ids) { const u = units[id]; if (!u?.live || u.side || u.oath || u.mode !== 'hold') this.ids.delete(id); } }
  // Emri yolda olan beklemede sayılır; ulak vurulursa yeniden görünür
  has(id, couriers = []) { return this.ids.has(id) && !couriers.some((c) => c.id === id && !c.side && !c.purse); }
}
