// Paylaşılan görsellerin yazı aleti: satır kırma, hizalama, satır aralığı. c: tuval, width: satırın varsayılan eni
export function scribe(c, { width: wide, face: base = '"Barlow Condensed", "Arial Narrow", sans-serif', ink = '#1b2028' }) {
  const lines = (text, width) => { const out = ['']; for (const word of text.split(' ')) { const next = out.at(-1) ? `${out.at(-1)} ${word}` : word; if (c.measureText(next).width <= width || !out.at(-1)) out[out.length - 1] = next; else out.push(word); } return out; };
  // Yazar, altındaki boş yerin y'sini verir. x: hizanın dayandığı yer
  return (text, x, y, size, { width = wide, face = base, weight = 600, color = ink, lead = size * 1.2, align = 'left' } = {}) => {
    c.font = `${weight} ${size}px ${face}`; c.fillStyle = color; c.textAlign = align; c.textBaseline = 'top';
    const all = lines(text, width);
    all.forEach((l, i) => c.fillText(l, x, y + i * lead));
    return y + all.length * lead;
  };
}
