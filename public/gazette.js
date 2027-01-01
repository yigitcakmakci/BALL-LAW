// Maç sonu gazetesini paylaşılabilir bir görsele çevirir.
import { COLORS } from './shared.js';

const W = 1080, PAD = 64, GAP = 44;
const PAPER = '#f3f6f5', INK = '#1c2430', SOFT = '#52605f', STAMP = '#4b2ba0', LINE = '#c3cfcc';
const SANS = '"Barlow Condensed", "Arial Narrow", sans-serif', TYPE = '"Courier Prime", "Courier New", monospace';

export const today = () => new Date().toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', year: 'numeric' });

// data: { code, rounds ('12 tur'), edition, gazette, rank: [{ name, color, note, wins, score }] }
export async function drawGazette(data) {
  await Promise.all([`800 60px ${SANS}`, `600 30px ${SANS}`, `700 30px ${TYPE}`].map((f) => document.fonts.load(f, 'ağşıİçöü')));
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = 10;
  const height = paint(canvas.getContext('2d'), data); // ilk geçiş yalnızca boyu ölçer
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = PAPER;
  ctx.fillRect(0, 0, W, height);
  paint(ctx, data);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 8;
  ctx.strokeRect(4, 4, W - 8, height - 8);
  return canvas;
}

function paint(ctx, { paper = 'Resmî Gazete', code, rounds, edition, gazette, rank, photo }) {
  let y = PAD;
  const inner = W - PAD * 2;
  const wrap = (text, width) => {
    const lines = [''];
    for (const word of text.split(' ')) {
      const next = lines.at(-1) ? `${lines.at(-1)} ${word}` : word;
      if (ctx.measureText(next).width <= width || !lines.at(-1)) lines[lines.length - 1] = next; else lines.push(word);
      while (ctx.measureText(lines.at(-1)).width > width && [...lines.at(-1)].length > 1) { // boşluksuz uzun söz harfinden bölünür, komşu sütuna taşmaz
        const all = [...lines.pop()]; let n = all.length - 1; while (n > 1 && ctx.measureText(all.slice(0, n).join('')).width > width) n--;
        lines.push(all.slice(0, n).join(''), all.slice(n).join(''));
      }
    }
    return lines;
  };
  const write = (text, { x = PAD, at = y, width = inner, font, size, lead = size * 1.2, color = INK, align = 'left' }) => {
    ctx.font = font;
    ctx.fillStyle = color;
    ctx.textAlign = align;
    ctx.textBaseline = 'top';
    const lines = wrap(text, width);
    lines.forEach((l, i) => ctx.fillText(l, align === 'center' ? x + width / 2 : align === 'right' ? x + width : x, at + i * lead));
    return at + lines.length * lead;
  };
  const rule = (at, thick, color = INK) => { ctx.fillStyle = color; ctx.fillRect(PAD, at, inner, thick); };

  // Başlık
  y = write(paper, { font: `800 ${paper.length > 13 ? 116 : 132}px ${SANS}`, size: 132, lead: 128, align: 'center' });
  y = write(`BALL-LAW oyununun yayın organı${edition ? `, ${edition.toLocaleLowerCase('tr')}` : ''}`, { font: `600 30px ${SANS}`, size: 30, color: SOFT, align: 'center' }) + 12;
  rule(y, 6); rule(y + 11, 2);
  y += 24;
  write(today(), { font: `600 28px ${SANS}`, size: 28 });
  write(`Oda ${code}`, { font: `600 28px ${SANS}`, size: 28, align: 'center' });
  y = write(rounds, { font: `600 28px ${SANS}`, size: 28, align: 'right' }) + 8;
  rule(y, 2);
  y += 36;

  // Manşet: uzun ad sığana kadar küçülür
  const { lead, items } = gazette;
  y = write(lead.title, { font: `800 44px ${SANS}`, size: 44, align: 'center' });
  let size = 170;
  do { size -= 6; ctx.font = `800 ${size}px ${SANS}`; } while (ctx.measureText(lead.name).width > inner && size > 60);
  y = write(lead.name, { font: `800 ${size}px ${SANS}`, size, lead: size, color: STAMP, align: 'center' }) + 8;
  y = write(lead.text, { font: `600 38px ${SANS}`, size: 38, align: 'center' }) + 34;
  rule(y, 6); rule(y + 11, 2);
  y += 40;

  // Fotoğraf ve altyazısı
  if (photo) {
    const h = inner * photo.canvas.height / photo.canvas.width; ctx.drawImage(photo.canvas, PAD, y, inner, h); ctx.strokeStyle = INK; ctx.lineWidth = 4; ctx.strokeRect(PAD, y, inner, h);
    y = write(photo.caption, { at: y + h + 12, font: `600 30px ${SANS}`, size: 30, color: SOFT }) + 26; rule(y, 2); y += 30;
  }

  // Haberler iki sütun, her biri kısa olan sütuna girer
  const col = (inner - GAP) / 2, top = y, ends = [y, y];
  for (const item of items) {
    const i = ends[0] <= ends[1] ? 0 : 1, x = PAD + i * (col + GAP);
    let at = ends[i];
    if (at > top) { ctx.fillStyle = LINE; ctx.fillRect(x, at, col, 2); at += 22; }
    at = write(item.title, { x, at, width: col, font: `800 42px ${SANS}`, size: 42, lead: 44 }) + 6;
    ends[i] = write(item.text, { x, at, width: col, font: `600 31px ${SANS}`, size: 31, lead: 38 }) + 24;
    if (item.tekzip) ends[i] = write(`Tekzip. "${item.tekzip.text}" ${item.tekzip.name}`, { x, at: ends[i] - 12, width: col, font: `700 27px ${TYPE}`, size: 27, lead: 34, color: '#c3212f' }) + 24;
  }
  y = Math.max(...ends);
  ctx.fillStyle = LINE;
  ctx.fillRect(PAD + col + GAP / 2 - 1, top, 2, y - top - 24);
  rule(y, 2);

  // Puan durumu
  for (const p of rank) {
    y += 14;
    ctx.fillStyle = COLORS[p.color].hex;
    ctx.beginPath(); ctx.arc(PAD + 14, y + 20, 14, 0, Math.PI * 2); ctx.fill();
    write(p.name, { x: PAD + 46, font: `800 38px ${SANS}`, size: 38 });
    write(p.note ?? `${p.wins} tur`, { width: inner - 110, font: `600 30px ${SANS}`, size: 30, color: SOFT, align: 'right', at: y + 6 });
    y = write(String(p.score), { font: `800 42px ${SANS}`, size: 42, lead: 48, align: 'right' }) + 6;
    rule(y, 2, LINE);
  }
  return Math.ceil(y + PAD);
}

// data.draw: gazete yerine başka bir belge (noir/dossier.js)
const png = async (data) => { const c = await (data.draw ?? drawGazette)(data); return new Promise((ok) => c.toBlob(ok, 'image/png')); };
const fileName = (data) => `${data.file ?? 'resmi-gazete'}-${data.code}.png`;

export const canCopy = () => typeof ClipboardItem !== 'undefined' && !!navigator.clipboard?.write;
// Bazı tarayıcılar panoya ancak tıklama anında yazdırır, bu yüzden görselin kendisi değil sözü verilir
export const copyImage = (data) => navigator.clipboard.write([new ClipboardItem({ 'image/png': png(data) })]);

export async function saveImage(data) {
  const url = URL.createObjectURL(await png(data));
  const a = Object.assign(document.createElement('a'), { href: url, download: fileName(data) });
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
