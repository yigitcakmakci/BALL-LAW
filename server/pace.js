// Bir oyuncuya ne sıklıkta kare gönderileceğini ayarlar.
// Tünel, verilen her şeyi bu bilgisayarda hemen teslim alır; hat yetmezse kareler uzakta birikir ve ping
// durmadan yükselir. Bunu ancak oyuncunun "şu kadar kare aldım" onayından anlarız.
const SLACK = 70; // ms: en iyi pingin bu kadar üstü birikme sayılır
// ms: onay en iyi pingden bu kadar fazla gecikirse yeni kare gönderilmez. Tarayıcının onay aralığından (wire.js,
// ACK_EVERY) çok daha uzun olmalı: yakın olursa ufacık bir gecikme akışı keser ve oyun donar.
const HOLD = 150;
const MAX_STEP = 4; // en kötü 4 karede bir: saniyede 15

export class Pacer {
  constructor(now = () => performance.now()) {
    this.now = now;
    this.reset();
  }

  // Yol değişince eski ölçümler geçersizdir
  reset() {
    this.flight = []; // onayı gelmemiş kareler: { id, at }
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
    const waited = t - this.flight[0].at;
    // Onay hiç gelmese de arada bir dene, yoksa akış sonsuza dek durabilir
    return waited < (best < Infinity ? best : 200) + HOLD || t - this.lastSent > 2000;
  }

  sent(id) {
    this.lastSent = this.now();
    this.flight.push({ id, at: this.lastSent });
    if (this.flight.length > 600) this.flight.shift();
  }

  // id: oyuncunun aldığı en yeni kare, held: o kareden sonra onayı beklettiği süre.
  // Ondan eski kareler ya ulaşmış ya kaybolmuştur, ikisi de artık yolda değildir.
  ack(id, held = 0) {
    const i = this.flight.findIndex((f) => f.id === id);
    if (i < 0) return;
    const t = this.now(), late = Math.min(1000, Math.max(0, Number(held) || 0));
    const sample = Math.max(0, t - this.flight[i].at - late);
    this.flight.splice(0, i + 1);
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
