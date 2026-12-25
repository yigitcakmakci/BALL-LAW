// Son vuruş tekrarı: turun son saniyeleri saklanır. Tur bir düşüşle bittiyse kısa süre sonra herkese tek parça gider.
import { encodeTape } from '../public/wire.js';

export const BEFORE = 1700, AFTER = 450; // düşüşün öncesi ve sonrası (ms, turun saati)

export class Tape {
  frames = []; // { n, data }
  cue = null; // turu bitiren düşüş

  add(n, data) {
    if (this.sent) return;
    this.frames.push({ n, data });
    while (this.frames[0].n < n - BEFORE - AFTER - 60) this.frames.shift();
  }

  // Tur bitti. Son düşüş turu bitiren değilse (süre doldu) tekrar yoktur.
  mark(arena) {
    const fall = arena.falls.at(-1);
    if (!fall || arena.t - fall.at > 0.2) return;
    this.cue = { at: Math.round(fall.at * 1000), id: fall.id, by: fall.killer ?? null, how: fall.how ?? null, law: fall.rule?.id ?? null };
  }

  // Düşüşün sonrası da kaydedildiyse yollanacak parça, yoksa null. Bir kez verilir.
  cut() {
    const { cue, frames } = this;
    if (!cue || this.sent || !(frames.at(-1)?.n >= cue.at + AFTER)) return null;
    this.sent = true;
    const clip = encodeTape(cue, frames.filter((f) => f.n >= cue.at - BEFORE).map((f) => f.data));
    this.frames = [];
    return clip;
  }
}
