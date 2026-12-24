// Oyuncunun tarayıcısıyla tünele uğramadan konuşur (WebRTC veri kanalı).
// Tünel hep açık kalır: bağlantı onun üzerinden kurulur, doğrudan yol koparsa oyun oradan sürer.
import { STUN } from '../public/shared.js';

const SILENCE = 2000; // ms: bu kadar cevap gelmezse yol kopmuş sayılır
const MAX_TRIES = 8;

// İsteğe bağlı kütüphane. İlk isteyen oyuncuda yüklenir, yoksa yalnızca tünel kullanılır.
let loading = null;
const load = () => (loading ??= import('node-datachannel').then((m) => m.default ?? m, () => null));

export async function cleanupDirect() {
  const lib = await loading;
  loading = null;
  lib?.cleanup();
}

export class Direct {
  // on: signal(m) tünelden bağlantı bilgisi yollar, message(metin), open(), close()
  constructor(on) {
    this.on = on;
    this.pc = null;
    this.safe = null; // sıralı ve kayıpsız: oda bilgisi, olaylar, oyuncunun girdileri
    this.quick = null; // kaybolan kare beklenmez, sıradaki gelir
    this.ready = false; // oyun trafiği buradan mı akıyor
    this.waiting = []; // teklif işlenirken gelen adresler
    this.tries = 0;
    this.ended = false;
    this.heard = 0;
    this.pulse = null;
  }

  // Tarayıcının tünelden yolladığı bağlantı bilgisi
  async receive(m) {
    try {
      if (m.son) this.close();
      else if (m.type === 'offer' && typeof m.sdp === 'string') await this.answer(m.sdp);
      else if (typeof m.cand === 'string' && typeof m.mid === 'string') {
        if (this.pc) this.pc.addRemoteCandidate(m.cand, m.mid);
        else if (this.waiting.length < 40) this.waiting.push(m);
      }
    } catch { this.close(); }
  }

  async answer(sdp) {
    if (++this.tries > MAX_TRIES) return;
    this.close();
    const lib = await load();
    if (this.ended) return;
    if (!lib) { this.on.signal({ yok: true }); return; }
    const pc = new lib.PeerConnection('oyuncu', { iceServers: STUN });
    this.pc = pc;
    const mine = (fn) => (...a) => { if (this.pc === pc) fn(...a); };
    pc.onLocalDescription(mine((text, type) => this.on.signal({ type, sdp: text })));
    pc.onLocalCandidate(mine((cand, mid) => this.on.signal({ cand, mid })));
    pc.onStateChange(mine((s) => { if (s === 'failed' || s === 'closed') this.close(); }));
    pc.onDataChannel(mine((dc) => {
      const name = dc.getLabel() === 'hizli' ? 'quick' : 'safe';
      this[name] = dc;
      dc.onOpen(mine(() => this.check()));
      dc.onClosed(mine(() => this.close()));
      if (name === 'safe') dc.onMessage(mine((text) => this.message(text)));
      this.check();
    }));
    pc.setRemoteDescription(sdp, 'offer');
    for (const m of this.waiting.splice(0)) pc.addRemoteCandidate(m.cand, m.mid);
  }

  check() {
    if (this.ready || !this.safe?.isOpen() || !this.quick?.isOpen()) return;
    this.heard = performance.now();
    this.on.open();
    this.ready = true;
    this.pulse = setInterval(() => {
      if (performance.now() - this.heard > SILENCE) this.close(); else this.send('{"t":"n"}');
    }, 500);
  }

  // Yalnızca bizden bir şey aldığını kanıtlayan mesajlar yolu canlı sayar
  message(text) {
    if (typeof text !== 'string' || text.length > 2048) return;
    if (text === '{"t":"n"}') this.heard = performance.now();
    else {
      if (text.startsWith('{"t":"a"')) this.heard = performance.now();
      this.on.message(text);
    }
  }

  send(data) {
    try {
      if (typeof data === 'string') this.safe.sendMessage(data); else this.safe.sendMessageBinary(data);
    } catch { this.close(); }
  }

  fast(data) { try { this.quick.sendMessageBinary(data); } catch { this.close(); } }

  close() {
    const { pc, ready } = this;
    clearInterval(this.pulse);
    this.pc = this.safe = this.quick = null;
    this.ready = false;
    try { pc?.close(); } catch { /* zaten kapalı */ }
    if (ready && !this.ended) this.on.close();
  }

  end() { this.ended = true; this.close(); }
}
