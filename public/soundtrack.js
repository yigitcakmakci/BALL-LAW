// Oyunun müziği: sahneye uygun parçayı çalar, geçişleri yapar, oyuncunun müzik ayarını hatırlar.
import { keep, onAdopt } from './prefs.js';
import { context, onLoud } from './sound.js';
import { makeKit, makeMaster } from './instruments.js';
import * as mahalle from './music.js';
import * as voltaj from './voltaj.js';
import * as radyo from './durak/radyo.js';
import * as mars from './derbi/mars.js';
import * as santiye from './yol/havasi.js';
import * as kacak from './cevirme/kacak.js';

// Mahalle setinde yarışın parçası dolmuşun radyosudur
mahalle.PIECES.durak = radyo.PIECES.yaris;
mahalle.NEEDS.durak = radyo.NEEDS.yaris;
// Derbinin parçası iki tribünün bandosudur
mahalle.PIECES.derbi = mars.PIECES.derbi;
mahalle.NEEDS.derbi = mars.NEEDS.derbi;
// Şantiyenin parçası işçilerin roman havasıdır
mahalle.PIECES.yol = santiye.PIECES.santiye;
mahalle.NEEDS.yol = santiye.NEEDS.santiye;
// Çevirmenin parçası parmak ucunda yürüyen bir curcunadır
mahalle.PIECES.cevirme = kacak.PIECES.kacak;
mahalle.NEEDS.cevirme = kacak.NEEDS.kacak;
const SETS = { mahalle, voltaj };
const LEVEL = 0.45; // ses düzeyi 70 iken: efektlerin altında kalacak kadar
const AHEAD = 0.2; // notalar bu kadar önceden sıraya konur (sn)
const SLICE = 3; // hazırlık her seferinde en çok bu kadar sürer (ms), oyun takılmasın

// Müzik düğmesine hiç dokunmamış ama sesi kapatmış olana müzik de çalma
let off = false, set = 'mahalle', level = 70, kit = null, master = null, now = null, hushed = false, share = 1;
function recall() {
  off = (localStorage.getItem('muziksiz') ?? localStorage.getItem('sessiz')) === '1';
  set = localStorage.getItem('muzik-seti');
  level = Number(localStorage.getItem('muzik-sesi') ?? 70);
  if (!Object.hasOwn(SETS, set)) set = 'mahalle';
  if (!(level >= 0 && level <= 100)) level = 70;
  master?.gain.gain.setTargetAtTime(loudness(), kit.ctx.currentTime, 0.03);
}
recall();
onAdopt(() => { recall(); if (off) stop(); });
const asked = new Set(), ready = new Set(), queue = [];

export const isMusicOff = () => off;
export function setMusicOff(v) {
  off = v;
  keep('muziksiz', v ? '1' : '0');
  if (v) stop();
}

const loudness = () => LEVEL * (level / 70) ** 2 * share; // kulak farkı eşit duysun
// Yakında başka bir çalgı takımı varsa müzik geri çekilir. k: kalan pay (0-1)
export function yieldTo(k) {
  if (Math.abs(k - share) < 0.01) return;
  share = k;
  master?.gain.gain.setTargetAtTime(loudness(), kit.ctx.currentTime, 0.25);
}
// Dolmuşun radyosu (noir/ride.js)
export const radio = (from, until) => master?.radio(from, until);
export const musicLevel = () => level;
export function setMusicLevel(v) {
  level = v;
  keep('muzik-sesi', String(v));
  master?.gain.gain.setTargetAtTime(loudness(), kit.ctx.currentTime, 0.03);
}

// Yeni setin sesleri hazır olana kadar eskisi çalmayı sürdürür
export const musicSet = () => set;
export function setMusicSet(v) {
  set = v;
  keep('muzik-seti', v);
}

// Her karede çağrılır. name: çalacak parça, values: heyecan, yasa sayısı gibi değerleri.
// hush: boğuk çalsın, soon: birazdan gerekecek parça şimdiden hazırlansın
export function follow(name, values = {}, { hush = false, soon = null } = {}) {
  const ctx = context();
  if (off || !ctx) return;
  if (!kit) { kit = makeKit(ctx); master = makeMaster(ctx, loudness()); onLoud(master.duck); }
  if (hush !== hushed) { hushed = hush; master.soft(hush); }
  if ((now?.name !== name || now.set !== set) && prepare(name)) { stop(); start(name, values); }
  if (now?.name === name) { Object.assign(now.piece.p, values); if (soon) prepare(soon); }
}

// Çalan parçanın kaçıncı vuruşunda olduğumuz; tribün buna göre zıplar
export const beat = () => now?.piece.beat?.(kit.ctx.currentTime) ?? null;

function start(name, values) {
  const piece = SETS[set].PIECES[name](kit, master.input);
  Object.assign(piece.p, values);
  now = { name, set, piece, next: kit.ctx.currentTime + 0.15 };
}

function stop() {
  if (!now) return;
  const { out } = now.piece.desk;
  out.gain.setTargetAtTime(0, kit.ctx.currentTime, 0.12);
  setTimeout(() => out.disconnect(), 1200);
  now = null;
}

function prepare(name) {
  const id = `${set}/${name}`;
  if (!asked.has(id)) {
    asked.add(id);
    queue.push(...kit.jobs(SETS[set].NEEDS[name]), () => ready.add(id));
    if (queue.length) setTimeout(work);
  }
  return ready.has(id);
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
