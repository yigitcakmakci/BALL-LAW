// Savaş kitabı: FERMAN maçının sonu. Her savaşın yaprağı bir sayfadır; karşısında o savaşın dökümü ve yasası durur.
import { token } from '../art/lobby.js';
import { h } from '../dom.js';
import { MAPS } from '../ferman/land.js';
import { today } from '../gazette.js';
import { lawName } from '../modes.js';
import { TROOPS } from '../ferman/war.js';
import { TEAMS } from '../pvp.js';
import { scribe } from '../scribe.js';
import { COLORS } from '../shared.js';
import { play } from '../sound.js';
import { GOLD, IVORY } from './figures.js';
import { plate } from './folio.js';
import { TALL, WIDE, leaf } from './leaf.js';
import { cover, frontispiece } from './plates.js';

const { round, min, max } = Math, TURN = 560;
const calm = () => document.hidden || matchMedia('(prefers-reduced-motion: reduce)').matches;
const starOf = (rank, best) => { const [p] = [...rank].sort((a, b) => b.score - a.score || (b.team === best) - (a.team === best) || a.deaths - b.deaths); return p; };
const title = (n) => ({ title: 'Savaş kitabı', note: `${n} savaş, ${today()}` });

const OPENING = 2500; // yaprakların toplanıp kapağın açılması (ms)
let open = 0, volume = '', busy = false, born = 0; // açık olan sayfa, hangi maçın kitabı, sayfa dönüyor mu, kitap ne zaman geldi

// parts: main.js'in hazırladığı ortak öğeler { sound, images, laws, again, earned(p) }
export function book({ room, rank, best }, { sound, images, laws, again, earned }) {
  const { tales, wins } = room.ferman, id = tales.map((t) => t.key).join();
  if (volume !== id) { volume = id; open = 0; born = performance.now(); if (!calm()) { setTimeout(() => play('yaprak'), 550); setTimeout(() => play('cilt'), 1500); } }
  busy = false;
  const narrow = innerWidth < 820, w = round(narrow ? min(520, innerWidth - 44) : max(250, min(660, (innerWidth - 170) / 2, (innerHeight - 196) * (WIDE / TALL)))), star = starOf(rank, best);
  const page = (side, cls, ...inside) => h('div', { class: `folium ${side} ${cls}` }, ...inside);

  const chiefs = () => [h('h2', {}, `Maçı ${TEAMS[best]} aldı, ${wins[best]} - ${wins[1 - best]}`), ...[best, 1 - best].map((t) => h('div', { class: `muster t${t}` }, h('h3', {}, TEAMS[t]),
    h('ol', {}, rank.filter((p) => p.team === t).map((p) => h('li', {}, token(COLORS[p.color].hex, { bot: p.bot, sad: t !== best, look: [0.4, 0] }), h('b', {}, p.name), h('span', {}, `${p.score} düşürdü, ${p.deaths} kaybetti`), earned(p))))))];
  const story = (t, i) => {
    const law = room.history.find((l) => l.round === t.n), of = ([a, b]) => `${a} / ${b}`, order = [0, 1], hero = t.chiefs.flat().sort((a, b) => b.kills - a.kills)[0];
    return [h('h2', {}, `${t.n}. savaşı ${TEAMS[t.winner]} kazandı`),
      h('dl', {}, h('dt'), ...order.map((s) => h('dd', { class: `t${s}` }, TEAMS[s])), ...[['Mührü tuttuğu süre', t.hold.map((n) => `${n} sn`)], ['Düşen asker', t.fallen.map(of)]].flatMap(([a, list]) => [h('dt', {}, a), ...order.map((s) => h('dd', { class: `t${s}` }, list[s]))])),
      hero?.kills > 0 && h('p', {}, `En çok asker düşüren: `, h('b', {}, hero.name), `, ${hero.kills} asker`),
      law ? h('div', { class: 'clause' }, h('h3', {}, lawName(law)), h('p', { class: 'law' }, law.text),
        h('p', { class: 'fate' }, [law.custom ? '' : law.kills ? `${law.kills} asker bu yasaya kurban gitti` : 'Kimse bu yasaya kurban gitmedi', law.cancelled ? 'mahkeme iptal etti' : law.dropped ? 'sonra kaldırıldı' : '', law.solvedBy ? `gizliydi, çözen ${law.solvedBy}` : law.wasSecret ? 'gizliydi, çözen çıkmadı' : '', law.bribe ? `yazılırken ${law.bribe.name} rüşvet verdi` : ''].filter(Boolean).join('; ')))
        : room.law && h('p', { class: 'fate' }, i === tales.length - 1 ? 'Maç bu savaşla bitti, yasa yazılmadı.' : 'Bu savaşın ardından yasa yazılmadı.'),
      h('div', { class: 'ranks' }, t.armies.map((army, s) => h('div', { class: `t${s}` }, h('h3', {}, `${TEAMS[s]} ordusu`), h('ul', {}, army.map(([type, left, total]) => h('li', {}, h('span', {}, TROOPS[type]?.name ?? type), h('b', {}, left ? `${total} askerden ${left} kaldı` : `${total} askerin hepsi düştü`)))))))];
  };
  const { lead, items } = room.gazette;
  const news = () => [h('h2', {}, 'Seferden haberler'), h('p', { class: 'lead' }, lead.text), ...items.map((n) => h('article', {}, h('h3', {}, n.title), h('p', {}, n.text)))];
  const spreads = [
    { name: 'Komutanlar', left: () => page('left', 'art', frontispiece(w, { ...title(tales.length), star, best })), right: () => page('right', '', ...chiefs()) },
    ...tales.map((t, i) => ({ name: `${t.n}. savaş, ${MAPS[t.map]?.name ?? ''}`, tale: t, left: () => page('left', 'art', plate(t, w)), right: () => page('right', '', ...story(t, i)) })),
    { name: room.law ? 'Haberler ve yasalar' : 'Haberler', left: () => page('left', '', ...news()), right: () => page('right', '', laws || !room.law ? laws : h('p', { class: 'fate' }, 'Bu maçta yasa yazılmadı.')) },
  ];
  open = min(open, spreads.length - 1);

  const pages = h('div', { class: 'pages' }, spreads[open].left(), spreads[open].right());
  const tabs = spreads.map((s, i) => { const b = h('button', { type: 'button', class: s.tale ? `tab t${s.tale.winner}` : 'tab text', key: `sayfa-${i}`, title: s.name, 'aria-label': s.name, onclick: () => turn(i) }, s.tale ? plate(s.tale, 50, '') : i ? 'Haberler' : 'Komutanlar'); return b; });
  const back = h('button', { type: 'button', class: 'leaf-turn', key: 'geri-cevir', 'aria-label': 'Önceki sayfa', onclick: () => turn(open - 1) }, '‹'), next = h('button', { type: 'button', class: 'leaf-turn', key: 'ileri-cevir', 'aria-label': 'Sonraki sayfa', onclick: () => turn(open + 1) }, '›');
  const mark = () => { tabs.forEach((b, i) => b.setAttribute('aria-pressed', String(i === open))); back.disabled = open === 0; next.disabled = open === spreads.length - 1; };
  mark();

  // Yaprak çevrilir: önünde eski sayfa, arkasında yenisi
  function turn(to) {
    if (busy || to === open || !spreads[to]) return;
    const ahead = to > open, [oldLeft, oldRight] = pages.querySelectorAll(':scope > .folium'), left = spreads[to].left(), right = spreads[to].right();
    open = to; mark(); play('yaprak');
    if (calm() || narrow) return pages.replaceChildren(left, right);
    busy = true;
    const front = copy(ahead ? oldRight : oldLeft), rear = copy(ahead ? left : right), flap = h('div', { class: `flap ${ahead ? 'ahead' : 'behind'}`, 'aria-hidden': 'true' }, h('div', { class: 'recto' }, front), h('div', { class: 'verso' }, rear));
    (ahead ? oldRight.replaceWith(right) : oldLeft.replaceWith(left));
    pages.append(flap);
    flap.animate([{ transform: 'translateZ(1px) rotateY(0)' }, { transform: `translateZ(1px) rotateY(${ahead ? -180 : 180}deg)` }], { duration: TURN, easing: 'cubic-bezier(.45, .05, .35, 1)', fill: 'forwards' });
    setTimeout(() => { busy = false; (ahead ? oldLeft.replaceWith(left) : oldRight.replaceWith(right)); flap.remove(); }, TURN);
  }

  // Savaşların yaprakları masadan toplanıp cilde girer, sonra kapak açılır (yalnızca maç yeni bittiyse)
  const gather = h('div', { class: 'gather', 'aria-hidden': 'true' }, tales.map((t, i) => { const el = plate(t, 150, ''), k = tales.length > 1 ? (i / (tales.length - 1)) * 2 - 1 : 0; for (const [a, b] of [['--x', `${round(k * min(620, innerWidth * 0.4))}px`], ['--y', `${round(k * k * 70 - 30)}px`], ['--r', `${k * 14}deg`], ['--i', i]]) el.style.setProperty(a, b); return el; }));
  const lid = h('div', { class: 'flap ahead lid', 'aria-hidden': 'true' }, h('div', { class: 'recto' }, cover(w)), h('div', { class: 'verso' }, h('div', { class: 'folium left art' }, frontispiece(w, { ...title(tales.length), star, best }))));

  const root = h('section', { class: `form final tome${narrow ? ' narrow' : ''}`, tabindex: '-1', style: { '--w': `${w}px`, '--h': `${round((w * TALL) / WIDE)}px` } }, h('div', { class: 'binding' }, back, h('div', { class: 'boards' }, pages, lid), gather, next),
    h('nav', { class: 'tabs', 'aria-label': 'Kitabın sayfaları' }, tabs), h('div', { class: 'desk-row' }, images, sound, ...again));
  const since = performance.now() - born; // ekran yeniden kurulursa açılış kaldığı yerden sürer
  if (since < OPENING && !narrow && !calm()) { busy = true; root.classList.add('opening'); root.style.setProperty('--since', `${since}ms`); setTimeout(() => { if (root.isConnected) busy = false; root.classList.remove('opening'); }, OPENING - since); }
  keys(turn);
  return root;
}
// Tuvalin resmi kopyalanınca kaybolur, yeniden çizilir
function copy(el) { const out = el.cloneNode(true), src = el.querySelectorAll('canvas'); out.querySelectorAll('canvas').forEach((q, i) => q.getContext('2d').drawImage(src[i], 0, 0)); return out; }

// Ok tuşları da sayfa çevirir
let turner = null;
function keys(turn) {
  if (!turner) addEventListener('keydown', (e) => { if (!document.querySelector('.tome') || /INPUT|TEXTAREA/.test(document.activeElement?.tagName ?? '')) return; if (e.key === 'ArrowRight') turner(open + 1); if (e.key === 'ArrowLeft') turner(open - 1); });
  turner = turn;
}

// --- paylaşılacak görsel ---------------------------------------------------------------------------

const W = 1080, PAD = 56, INNER = W - PAD * 2, SANS = '"Barlow Condensed", "Arial Narrow", sans-serif';
// data: { code, rank, gazette, tome: { tales, wins, best, laws } }
export async function drawTome(data) {
  await Promise.all([`800 60px ${SANS}`, `600 30px ${SANS}`].map((f) => document.fonts.load(f, 'ağşıİçöü')));
  const canvas = Object.assign(document.createElement('canvas'), { width: W, height: 10 });
  const height = compose(canvas.getContext('2d'), data, 0); // ilk geçiş yalnızca boyu ölçer
  canvas.height = height;
  compose(canvas.getContext('2d'), data, height);
  return canvas;
}
function compose(c, { code, rank, tome: { tales, wins, best, laws } }, height) {
  const write = scribe(c, { width: INNER, ink: '#241c2b' }), star = starOf(rank, best), cols = tales.length <= 4 ? 2 : 3, gap = 18, w = (INNER - gap * (cols - 1)) / cols, tall = (w * TALL) / WIDE;
  c.fillStyle = IVORY; c.fillRect(0, 0, W, height);
  c.strokeStyle = GOLD; c.lineWidth = 10; c.strokeRect(14, 14, W - 28, height - 28); c.strokeStyle = '#1d4a9a'; c.lineWidth = 4; c.strokeRect(26, 26, W - 52, height - 52);
  let y = write('Savaş kitabı', W / 2, 54, 96, { weight: 800, color: '#1d4a9a', align: 'center', lead: 98 });
  y = write(`${TEAMS[best]} ${wins[best]} - ${wins[1 - best]} kazandı. Oda ${code}, ${today()}`, W / 2, y, 34, { align: 'center', color: '#6a4a2c' }) + 18;
  tales.forEach((t, i) => { const row = Math.floor(i / cols), left = min(cols, tales.length - row * cols), x = (W - left * w - (left - 1) * gap) / 2 + (i % cols) * (w + gap); if (height) c.drawImage(leaf(t, round(w)), x, y + row * (tall + gap), w, tall); });
  y += Math.ceil(tales.length / cols) * (tall + gap) + 14;
  const half = INNER / 2 - 14, top = y; let end = y;
  for (const [i, t] of [best, 1 - best].entries()) {
    const x = PAD + i * (half + 28); let at = write(t === best ? `${TEAMS[t]}, kazanan` : TEAMS[t], x, top, 38, { weight: 800, color: t ? '#a9231a' : '#4b2ba0', width: half }) + 4;
    for (const p of rank.filter((q) => q.team === t)) { c.fillStyle = COLORS[p.color].hex; c.strokeStyle = '#241c2b'; c.lineWidth = 3; c.beginPath(); c.arc(x + 14, at + 18, 13, 0, Math.PI * 2); c.fill(); c.stroke(); write(p.name, x + 40, at, 30, { weight: 800, width: 999 }); write(`${p.score} düşürdü, ${p.deaths} kaybetti`, x + half, at + 3, 25, { align: 'right', color: '#64525a', width: 999 }); at += 42; }
    end = max(end, at);
  }
  y = end + 12;
  if (star?.score) y = write(`En çok asker düşüren: ${star.name}, ${star.score} asker`, PAD, y, 32, { weight: 800, color: '#c0341f' }) + 10;
  if (laws.length) { c.fillStyle = GOLD; c.fillRect(PAD, y, INNER, 4); y = write('Yazılan yasalar', PAD, y + 16, 36, { weight: 800, color: '#1d4a9a' }) + 2; laws.forEach((l) => { y = write(`${l.round}. savaş: ${l.text} (${l.title ? `${l.title}, ` : ''}${l.ownerName})`, PAD, y, 29) + 3; }); }
  return Math.ceil(y + 52);
}
