// Bir oyuncuya ne sıklıkta kare gönderileceğini ayarlar.
// Tünel, verilen her şeyi bu bilgisayarda hemen teslim alır; hat yetmezse kareler uzakta birikir ve ping
// durmadan yükselir. Bunu ancak oyuncunun "şu kadar kare aldım" onayından anlarız.
const SLACK = 70; // ms: en iyi pingin bu kadar üstü birikme sayılır
const HOLD = 110; // ms: onay en iyi pingden bu kadar fazla gecikirse yeni kare gönderilmez
const MAX_STEP = 4; // en kötü 4 karede bir: saniyede 15

export class Pacer {
  constructor(now = () => performance.now()) {
    this.now = now;
    this.flight = []; // yolda olan karelerin gönderilme anı
    this.acked = 0;
    this.turn = 0;
    this.step = 1; // kaç karede bir gönderiliyor
    this.changedAt = 0;
    this.lastSent = -Infinity;
    this.lows = [Infinity, Infinity]; // son iki 5 saniyelik dilimin en düşük pingi
    this.lowAt = 0;
    this.ping = null;
  }

  get best() { return Math.min(...this.lows); }

  // Bu kare gönderilsin mi?
  ready() {
    if (++this.turn % this.step) return false;
    if (!this.flight.length) return true;
    const t = this.now(), best = this.best;
    const waited = t - this.flight[0];
    // Onay hiç gelmese de arada bir dene, yoksa akış sonsuza dek durabilir
    return waited < (best < Infinity ? best : 200) + HOLD || t - this.lastSent > 2000;
  }

  sent() { this.lastSent = this.now(); this.flight.push(this.lastSent); }

  // count: oyuncunun toplam aldığı kare, held: son kareden sonra onayı beklettiği süre
  ack(count, held = 0) {
    const n = count - this.acked;
    if (!Number.isInteger(count) || n < 1 || n > this.flight.length) return;
    const t = this.now(), late = Math.min(1000, Math.max(0, Number(held) || 0));
    const sample = Math.max(0, t - this.flight[n - 1] - late);
    this.flight.splice(0, n);
    this.acked = count;
    this.ping = this.ping === null ? sample : this.ping + (sample - this.ping) * 0.3;
    if (t - this.lowAt > 5000) { this.lows = [sample, this.lows[0]]; this.lowAt = t; } else this.lows[0] = Math.min(this.lows[0], sample);

    const over = sample - this.best;
    if (over > SLACK && t - this.changedAt > Math.max(300, sample)) {
      this.step = Math.min(MAX_STEP, this.step + 1);
      this.changedAt = t;
    } else if (over < SLACK / 2 && this.step > 1 && t - this.changedAt > 3000) {
      this.step--;
      this.changedAt = t;
    }
  }
}
