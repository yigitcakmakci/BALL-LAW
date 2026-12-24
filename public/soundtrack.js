// Oyunun müziği: sahneye uygun parçayı çalar, geçişleri yapar, müzik düğmesini hatırlar.
import { context, onLoud } from './sound.js';
import { makeKit, makeMaster } from './instruments.js';
import { NEEDS, PIECES } from './music.js';

const LEVEL = 0.45; // efektlerin altında kalacak kadar
const AHEAD = 0.2; // notalar bu kadar önceden sıraya konur (sn)
const SLICE = 3; // hazırlık her seferinde en çok bu kadar sürer (ms), oyun takılmasın

// Müzik düğmesine hiç dokunmamış ama sesi kapatmış olana müzik de çalma
let off = (localStorage.getItem('muziksiz') ?? localStorage.getItem('sessiz')) === '1';
let kit = null, master = null, now = null, hushed = false;
const asked = new Set(), ready = new Set(), queue = [];

export const isMusicOff = () => off;
export function setMusicOff(v) {
  off = v;
  localStorage.setItem('muziksiz', v ? '1' : '0');
  if (v) stop();
}

// Her karede çağrılır. name: çalacak parça, values: heyecan, yasa sayısı gibi değerleri.
// hush: boğuk çalsın, soon: birazdan gerekecek parça şimdiden hazırlansın
export function follow(name, values = {}, { hush = false, soon = null } = {}) {
  const ctx = context();
  if (off || !ctx) return;
  if (!kit) { kit = makeKit(ctx); master = makeMaster(ctx, LEVEL); onLoud(master.duck); }
  if (hush !== hushed) { hushed = hush; master.soft(hush); }
  if (now?.name !== name && prepare(name)) { stop(); start(name, values); }
  if (now?.name === name) { Object.assign(now.piece.p, values); if (soon) prepare(soon); }
}

function start(name, values) {
  const piece = PIECES[name](kit, master.input);
  Object.assign(piece.p, values);
  now = { name, piece, next: kit.ctx.currentTime + 0.15 };
}

function stop() {
  if (!now) return;
  const { out } = now.piece.desk;
  out.gain.setTargetAtTime(0, kit.ctx.currentTime, 0.12);
  setTimeout(() => out.disconnect(), 1200);
  now = null;
}

function prepare(name) {
  if (!asked.has(name)) {
    asked.add(name);
    queue.push(...kit.jobs(NEEDS[name]), () => ready.add(name));
    if (queue.length) setTimeout(work);
  }
  return ready.has(name);
}
let working = false;
function work() {
  if (working) return;
  working = true;
  const end = performance.now() + SLICE;
  while (queue.length && performance.now() < end) queue.shift()();
  working = false;
  if (queue.length) setTimeout(work, 14);
}

// Sekme arkadayken tarayıcı saati saniyede bire yavaşlar; o zaman daha önceden sıraya konur
setInterval(() => {
  if (!now) return;
  const t = kit.ctx.currentTime;
  if (now.next < t) now.next = t + 0.05; // bilgisayar uyudu ya da sayfa dondu
  while (now.next < t + (document.hidden ? 2 : AHEAD)) now.next += now.piece.step(now.next);
}, 50);
