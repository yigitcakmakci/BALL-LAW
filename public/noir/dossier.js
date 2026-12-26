// Olay dosyası: PvP maçının sonu. Bulgular gazetenin haberleridir (server/gazette.js), teşhis duvarında iki takım durur.
import { token } from '../art/lobby.js';
import { h } from '../dom.js';
import { today } from '../gazette.js';
import { TEAMS } from '../pvp.js';
import { COLORS } from '../shared.js';

const tally = (p) => `${p.score} düşürdü, ${p.deaths} düştü`;
// Maçın en çok düşüreni; kimse kimseyi düşürmediyse yoktur
const suspect = (rank) => { const [p] = [...rank].sort((a, b) => b.score - a.score || a.deaths - b.deaths); return p?.score ? p : null; };

// parts: main.js'in hazırladığı ortak öğeler { sound, images, laws, again, earned(p) }
export function dossier({ room, rank, best, place, photo }, { sound, images, laws, again, earned }) {
  const wins = room.pvp.wins, star = suspect(rank), { lead, items } = room.gazette;
  const shot = (p, i) => h('li', { class: p.id === star?.id ? 'star' : '' }, token(COLORS[p.color].hex, { bot: p.bot, sad: p.team !== best, look: [i % 2 ? -0.5 : 0.5, 0] }), h('div', {}, h('b', {}, p.name), h('span', {}, tally(p))), earned(p));
  const n = Math.max(3, ...[0, 1].map((t) => rank.filter((p) => p.team === t).length));
  return h('section', { class: 'form final dossier' },
    h('i', { class: 'tab' }, `Dosya ${room.code}`),
    h('div', { class: 'col sheet' },
      photo && h('img', { class: 'shot', src: photo, alt: 'Son turun olay yeri' }),
      h('h1', {}, 'Olay dosyası'),
      h('dl', {}, [['Tarih', today()], ['Yer', place], ['Tur', String(room.round)], ['Sonuç', `${TEAMS[0]} ${wins[0]}, ${TEAMS[1]} ${wins[1]}`]].flatMap(([a, b]) => [h('dt', {}, a), h('dd', {}, b)])),
      h('p', { class: 'lead' }, lead.text.replace(/^Sonuç [^.]*\. /, '')), // sonuç zaten yukarıda
      h('ol', { class: 'finds' }, items.map((n, i) => h('li', {}, h('i', { class: 'tent' }, String(i + 1)), h('div', {}, h('h3', {}, n.title), h('p', {}, n.text))))),
      laws, images),
    h('div', { class: 'col sheet' },
      h('div', { class: 'top' }, h('h2', {}, `Maçı ${TEAMS[best]} aldı, ${wins[best]} - ${wins[1 - best]}`), h('i', { class: 'gap' }), sound),
      [best, 1 - best].map((t) => h('div', { class: `wall t${t}` }, h('h3', {}, TEAMS[t], star?.team === t && h('span', { class: 'pencil' }, `1 numaralı şüpheli: ${star.name}`)), h('ul', { style: { '--n': n } }, rank.filter((p) => p.team === t).map(shot)))),
      again),
    h('i', { class: 'stamp closed' }, 'Dosya kapandı'));
}

// --- paylaşılacak görsel ---------------------------------------------------------------------------

const W = 1080, PAD = 70, INNER = W - PAD * 2, INK = '#1b2028', SOFT = '#5b5a52', PAPER = '#ece6d6', RED = '#b3261e', LINE = '#b9b19b';
const SANS = '"Barlow Condensed", "Arial Narrow", sans-serif', TYPE = '"Courier Prime", "Courier New", monospace', TAU = Math.PI * 2;
// data: { code, rank, gazette, dossier: { place, photo (tuval), wins, best, rounds, laws } }
export async function drawDossier(data) {
  await Promise.all([`800 60px ${SANS}`, `600 30px ${SANS}`, `700 30px ${TYPE}`].map((f) => document.fonts.load(f, 'ağşıİçöü')));
  const canvas = Object.assign(document.createElement('canvas'), { width: W, height: 10 });
  const height = compose(canvas.getContext('2d'), data, 0); // ilk geçiş yalnızca boyu ölçer
  canvas.height = height;
  compose(canvas.getContext('2d'), data, height);
  return canvas;
}
function compose(c, { code, rank, gazette, dossier: d }, height) {
  c.fillStyle = '#b6955f'; c.fillRect(0, 0, W, height);
  c.fillStyle = '#a18150'; c.fillRect(0, 0, W, 34);
  c.shadowColor = 'rgba(30,18,6,.55)'; c.shadowBlur = 18; c.shadowOffsetY = 6; c.fillStyle = PAPER; c.fillRect(28, 52, W - 56, height - 80); c.shadowColor = 'transparent';
  const lines = (text, width) => { const out = ['']; for (const word of text.split(' ')) { const next = out.at(-1) ? `${out.at(-1)} ${word}` : word; if (c.measureText(next).width <= width || !out.at(-1)) out[out.length - 1] = next; else out.push(word); } return out; };
  const write = (text, x, y, size, { width = INNER, face = SANS, weight = 600, color = INK, lead = size * 1.2, align = 'left' } = {}) => { c.font = `${weight} ${size}px ${face}`; c.fillStyle = color; c.textAlign = align; c.textBaseline = 'top'; const all = lines(text, width); all.forEach((l, i) => c.fillText(l, x, y + i * lead)); return y + all.length * lead; };
  let y = 92;
  if (d.photo) { c.save(); c.translate(W - PAD - 170, y + 116); c.rotate(0.035); c.shadowColor = 'rgba(30,18,6,.5)'; c.shadowBlur = 14; c.fillStyle = '#fbfaf5'; c.fillRect(-182, -120, 364, 240); c.shadowColor = 'transparent'; c.drawImage(d.photo, -170, -108, 340, 213); c.restore(); }
  y = write('OLAY DOSYASI', PAD, y, 64, { face: TYPE, weight: 700, lead: 74 }) + 6;
  for (const [a, b] of [['Dosya', code], ['Tarih', today()], ['Yer', d.place], ['Tur', d.rounds], ['Sonuç', `${TEAMS[0]} ${d.wins[0]}, ${TEAMS[1]} ${d.wins[1]}`]]) { write(a, PAD, y, 28, { face: TYPE, color: SOFT }); y = write(b, PAD + 130, y, 28, { face: TYPE, weight: 700, width: 400, lead: 36 }); }
  y = Math.max(y + 18, d.photo ? 350 : 0);
  for (const t of [d.best, 1 - d.best]) { // teşhis duvarı
    const list = rank.filter((p) => p.team === t), cell = Math.min(230, INNER / Math.max(4, list.length)), star = suspect(rank);
    y = write(t === d.best ? `${TEAMS[t]} kazandı` : TEAMS[t], PAD, y, 36, { weight: 800 }) + 4;
    c.fillStyle = '#d5cfbd'; c.fillRect(PAD, y, INNER, 206); c.fillStyle = '#c3bca7'; for (let i = 1; i < 6; i++) c.fillRect(PAD, y + i * 24, INNER, 2);
    list.forEach((p, i) => {
      const x = PAD + cell * (i + 0.5), cy = y + 76;
      c.fillStyle = COLORS[p.color].hex; c.strokeStyle = INK; c.lineWidth = 4; c.beginPath(); c.arc(x, cy, 48, 0, TAU); c.fill(); c.stroke();
      for (const s of [-1, 1]) { if (t === d.best) { c.fillStyle = '#fff'; c.beginPath(); c.arc(x + s * 18, cy - 6, 14, 0, TAU); c.fill(); c.fillStyle = INK; c.beginPath(); c.arc(x + s * 18 + 4, cy - 5, 7, 0, TAU); c.fill(); } else { c.lineWidth = 5; c.beginPath(); for (const q of [-1, 1]) { c.moveTo(x + s * 18 - 8, cy - 6 - 8 * q); c.lineTo(x + s * 18 + 8, cy - 6 + 8 * q); } c.stroke(); } }
      if (p.id === star?.id) { c.strokeStyle = RED; c.lineWidth = 5; c.beginPath(); c.ellipse(x, cy, 74, 62, -0.12, 0.3, TAU + 0.5); c.stroke(); }
      c.fillStyle = '#14181f'; c.fillRect(x - cell / 2 + 8, y + 134, cell - 16, 64);
      let size = 28; do { c.font = `800 ${size}px ${SANS}`; } while (c.measureText(p.name).width > cell - 30 && --size > 14);
      write(p.name, x, y + 140, size, { weight: 800, color: '#f2efe6', align: 'center', width: 999 }); write(tally(p), x, y + 170, 21, { color: '#c9c4b5', align: 'center', width: 999 });
    });
    y += 224;
  }
  gazette.items.forEach((n, i) => {
    c.fillStyle = '#ffc65c'; c.beginPath(); c.moveTo(PAD + 6, y + 4); c.lineTo(PAD + 40, y + 4); c.lineTo(PAD + 46, y + 46); c.lineTo(PAD, y + 46); c.fill();
    write(String(i + 1), PAD + 23, y + 7, 34, { weight: 800, align: 'center' });
    y = write(n.title, PAD + 64, y, 34, { weight: 800, width: INNER - 64, lead: 38 });
    y = write(n.text, PAD + 64, y, 29, { width: INNER - 64, color: SOFT, lead: 35 }) + 14;
  });
  if (d.laws.length) { c.fillStyle = LINE; c.fillRect(PAD, y, INNER, 3); y = write('Ekler: yürürlüğe giren yasalar', PAD, y + 16, 34, { weight: 800 }) + 4; d.laws.forEach((l, i) => { y = write(`${i + 1}. ${l.text}`, PAD, y, 27, { face: TYPE, weight: 700, lead: 34 }) + 6; }); }
  c.save(); c.translate(W - PAD - 150, y + 34); c.rotate(-0.1); c.strokeStyle = RED; c.lineWidth = 6; c.strokeRect(-170, -36, 340, 72); write('DOSYA KAPANDI', 0, -26, 48, { weight: 800, color: RED, align: 'center', width: 999 }); c.restore();
  return Math.ceil(y + 120);
}
