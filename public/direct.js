// Oyunu açan kişinin bilgisayarına tünele uğramadan bağlanmayı dener (WebRTC). Olmazsa tünel sürer.
import { STUN } from './shared.js';

const TRIES = 3;
const PATIENCE = 15_000; // ms: bu sürede kurulmazsa vazgeç
const REST = 10_000; // ms: yeniden denemeden önce

// signal(m): tünelden bağlantı bilgisi yollar. message(data): doğrudan yoldan gelen her şey.
export function directLink({ signal, message }) {
  let pc = null, safe = null, on = false, early = [], cands = [], tries = 0, timer = null, over = false;

  function drop() {
    clearTimeout(timer);
    const old = pc;
    pc = safe = null;
    on = false;
    early = [];
    cands = [];
    old?.close();
  }

  function later() {
    drop();
    if (!over && tries < TRIES) timer = setTimeout(start, REST);
  }

  function start() {
    if (over || typeof RTCPeerConnection === 'undefined') return;
    drop();
    tries++;
    const mine = new RTCPeerConnection({ iceServers: [{ urls: STUN }] });
    pc = mine;
    safe = mine.createDataChannel('guvenli');
    const quick = mine.createDataChannel('hizli', { ordered: false, maxRetransmits: 0 });
    for (const ch of [safe, quick]) {
      ch.binaryType = 'arraybuffer';
      ch.onmessage = ({ data }) => {
        if (mine !== pc) return;
        if (data === '{"t":"n"}') safe.send(data); // nabız: yol hâlâ açık
        else if (on) message(data);
        else if (early.length < 300) early.push(data); // tünelden "yol değişti" haberi gelene kadar beklet
      };
      ch.onclose = () => { if (mine === pc) { if (on) signal({ son: true }); else later(); } };
    }
    mine.onicecandidate = ({ candidate: c }) => { if (mine === pc && c?.candidate) signal({ cand: c.candidate, mid: c.sdpMid }); };
    mine.setLocalDescription().then(() => { if (mine === pc) signal({ type: 'offer', sdp: mine.localDescription.sdp }); }, later);
    timer = setTimeout(later, PATIENCE);
  }

  return {
    start,
    // Sunucunun tünelden gelen cevabı
    async receive(m) {
      const mine = pc;
      if (m.yok) { over = true; drop(); return; }
      if (!mine) return;
      try {
        if (m.type === 'answer') {
          await mine.setRemoteDescription({ type: 'answer', sdp: m.sdp });
          for (const c of cands.splice(0)) await mine.addIceCandidate(c);
        } else if (m.cand) {
          const c = { candidate: m.cand, sdpMid: m.mid };
          if (mine.remoteDescription) await mine.addIceCandidate(c); else cands.push(c);
        }
      } catch { /* tek bir adres kullanılamadı, diğerleri denenir */ }
    },
    // Sunucu trafiği hangi yola aldığını bildirdi
    path(direct) {
      if (!direct) { later(); return; }
      if (!pc) return;
      clearTimeout(timer);
      on = true;
      for (const data of early.splice(0)) message(data);
    },
    send(text) {
      if (!on || safe?.readyState !== 'open') return false;
      safe.send(text);
      return true;
    },
    close() { over = true; drop(); },
  };
}
