// Bir oyuncunun ağdan gelen girdileri. Her adımda sıradaki bir girdi işlenir; tarayıcı kendi topunu aynı girdilerle sürer.
const STACK = 5; // sırada bundan çok girdi birikirse eskileri atlanır, yoksa oyuncu hep geriden gelir

export class Inbox {
  // mask: girdinin geçerli bitleri, press: atlanan girdide basılmışsa kaybolmayacak tuşlar
  constructor(mask, press) { Object.assign(this, { mask, press, list: [], queued: 0, ack: 0, idle: 0, low: Infinity, at: 0 }); }

  // k: ilk adımın numarası, list: her adımda basılı tuşlar
  push(k, list) {
    if (!Number.isInteger(k) || k < 0 || k > 4e9 || !Array.isArray(list)) return false;
    list.slice(0, 10).forEach((c, i) => { if (k + i > this.queued && Number.isInteger(c)) { this.queued = k + i; this.list.push({ n: k + i, k: c & this.mask }); } });
    if (this.list.length > 60) this.list.splice(0, this.list.length - 60);
    return true;
  }

  // Bu adımın tuşları; girdi gelmediyse null, ne kadardır gelmediği idle'dadır. t: maçın saati, tick: bir adımın süresi
  next(t, tick) {
    // Sıra uzun süre hiç boşalmıyorsa bir girdi fazladan işlenir, gecikme birikmez
    this.low = Math.min(this.low, this.list.length);
    if (Math.abs(t - this.at) > 1.5) { if (this.low > 1 && this.low < Infinity) this.list.shift(); this.low = Infinity; this.at = t; }
    let held = 0;
    while (this.list.length > STACK) held |= this.list.shift().k & this.press;
    const c = this.list.shift();
    if (!c) { this.idle += tick; return null; }
    this.ack = c.n;
    this.idle = 0;
    return c.k | held;
  }
}
