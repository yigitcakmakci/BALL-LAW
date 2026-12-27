// Hanın sesi: sahnedeki takım ve oyuncuların çaldığı çalgılar. Kapıya yaklaştıkça boğuk, içeride açık duyulur.
import { context } from '../sound.js';
import { makeKit, makeMaster } from '../instruments.js';
import { isMusicOff, musicLevel, yieldTo } from '../soundtrack.js';
import { PIECES, needsOf } from './pieces.js';
import { DOORS, HAN, LUCK, TOOLS, below, roomAt } from './plan.js';
import { SONGS } from './rules.js';

// Oyuncunun sekiz tuşu, çalan parçanın dizisine oturur: ne basarsa bassın yanlış ses çıkmaz
const SCALE = { koz: [62, 64, 65, 67, 69, 71, 72, 74], kasik: [62, 64, 65, 67, 69, 71, 72, 74], omuz: [62, 63, 65, 67, 69, 70, 72, 74], ocak: [64, 67, 69, 71, 72, 74, 76, 79], fici: [62, 64, 65, 67, 69, 71, 72, 74], halka: [64, 66, 67, 69, 71, 73, 74, 76] };
const DRUM = [['dum', 0.95], ['tek', 0.85], ['ka', 0.7], ['slap', 0.9], ['dum', 0.6], ['tek', 0.5], ['def', 0.8], ['clap', 0.7]];
const MUFFLED = 1.3; // boğan süzgeç sesi de kısar, dışarıda o kadarı geri verilir
let kit = null, master = null, own = null, now = null, level = 0, soft = false;
const ready = new Set(), asked = new Set(), queue = [];

function prepare(id) {
  if (!asked.has(id)) { asked.add(id); queue.push(...kit.jobs(needsOf(id)), () => ready.add(id)); }
  return ready.has(id);
}
function stop() {
  if (!now) return;
  const { out } = now.piece.desk;
  out.gain.setTargetAtTime(0, kit.ctx.currentTime, 0.35);
  setTimeout(() => out.disconnect(), 2500);
  now = null;
}

// Dinleyen ne kadar yakın: içeride 1, kapının önünde 1'e yakın, uzakta 0
function heard(me) {
  if (!me || me.fly || me.aboard) return 0;
  if (roomAt(me.x, me.y) === HAN) return 1;
  if (roomAt(me.x, me.y) === LUCK) return 0.34 + 0.4 * Math.max(0, 1 - Math.hypot(HAN.x - me.x, HAN.west.y + 70 - me.y) / 900); // kumarhaneye geçitten taşar
  const spots = below(me.y) ? [DOORS[1]] : [{ x: HAN.door.x + 85, y: HAN.y + HAN.h }, { x: HAN.x + HAN.w, y: HAN.side.y + 75 }];
  const d = Math.min(...spots.map((q) => Math.hypot(q.x - me.x, q.y - me.y)));
  return 0.99 * Math.max(0, 1 - d / (below(me.y) ? 420 : 760)) ** 1.4;
}

export function playHan(hall, me) {
  const ctx = context();
  if (!ctx) return;
  if (!kit) {
    kit = makeKit(ctx); master = makeMaster(ctx, 0);
    const desk = kit.desk(master.input, { seconds: 1.1, dark: 0.2, wet: 0.5 });
    own = Object.fromEntries(TOOLS.map((q, i) => [q.id, desk.strip(q.name, [0.5, 0.3, 0.28, 0.6][i], { pan: 0, send: 0.25 })]));
  }
  const want = isMusicOff() ? 0 : heard(me), inside = want === 1;
  if (Math.abs(want - level) > 0.01 || (want === 0 && level)) { level = want; master.gain.gain.setTargetAtTime((inside ? 0.5 : MUFFLED) * (musicLevel() / 70) ** 2 * level, ctx.currentTime, 0.18); }
  if (soft === inside) { soft = !inside; master.soft(soft); }
  yieldTo(inside ? 0 : Math.max(0, 1 - level * 1.3) * (me && below(me.y) ? 0.35 : 1));
  const end = performance.now() + 2.5;
  while (queue.length && performance.now() < end) queue.shift()();
  if (!queue.length) for (const s of SONGS) if (!asked.has(s.id)) { prepare(s.id); break; }
  if (now && (now.id !== hall.song.id || level < 0.004)) { if (level < 0.004 || prepare(hall.song.id)) stop(); }
  if (!now && level >= 0.004 && prepare(hall.song.id)) now = { id: hall.song.id, piece: PIECES[hall.song.id](kit, master.input), next: ctx.currentTime + 0.35 };
  if (!now) return;
  const folk = hall.crowd(HAN).length, dance = SONGS.find((s) => s.id === now.id).dance;
  now.piece.p.joy = dance ? Math.min(1, Math.max(0, hall.chain.length - 1) / 6) : Math.min(1, 0.15 + folk * 0.08);
  if (now.next < ctx.currentTime) now.next = ctx.currentTime + 0.05;
  while (now.next < ctx.currentTime + (document.hidden ? 1.8 : 0.22)) now.next += now.piece.step(now.next);
}

// Mahalleden çıkıldı: takım susar, menü müziği yerine döner
export function leaveHan() {
  if (!kit) return;
  stop();
  level = 0;
  master.gain.gain.setTargetAtTime(0, kit.ctx.currentTime, 0.18);
  yieldTo(1);
}

export function strike(tool, n, loud = 1) {
  const ctx = context();
  if (!ctx || !kit || level < 0.01) return;
  const { id } = TOOLS[tool], s = own[id], m = SCALE[now?.id ?? 'koz'][n], t = ctx.currentTime + 0.005;
  if (id === 'saz') { kit.pluck(s, 'saz', m, t, loud); kit.pluck(s, 'saz', m, t + 0.09, loud * 0.4); }
  else if (id === 'davul') kit.hit(s, DRUM[n][0], t, DRUM[n][1] * loud);
  else kit.reed(s, id, t, [{ m, d: 0.42, v: 0.85 * loud, cut: 0.92 }]);
}
