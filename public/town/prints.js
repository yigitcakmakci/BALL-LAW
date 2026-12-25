// public/stamps.js ile aynı iş, daha çok yazıya yer var: mahallede ağaçlar, tabelalar, adlar ve balonlar bir arada durur
import { drop, onWipe, store } from '../vault.js';

const LIMIT = 150, ready = new Map();
export const clear = () => { for (const sheet of ready.values()) drop(sheet); ready.clear(); }; // maç başlarken yer boşalır
onWipe(() => ready.clear());
globalThis.document?.fonts?.addEventListener?.('loadingdone', () => ready.clear());

export function stamp(ctx, key, w, h, paint) {
  const m = ctx.getTransform(), k = 2 ** (Math.ceil(Math.log2(Math.max(0.25, Math.min(4, Math.hypot(m.a, m.b)))) * 2) / 2), id = `${key}|${k}`;
  let sheet = ready.get(id);
  if (sheet) { ready.delete(id); ready.set(id, sheet); return sheet; } // en son kullanılan en sonda durur
  sheet = store(Math.ceil(w * k), Math.ceil(h * k));
  const c = sheet.getContext('2d');
  c.scale(sheet.width / w, sheet.height / h);
  paint(c);
  if (ready.size >= LIMIT) ready.delete(ready.keys().next().value);
  ready.set(id, sheet);
  return sheet;
}
