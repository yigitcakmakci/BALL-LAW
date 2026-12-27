// Sohbete yazılınca filozofu çağıran söz ve kayıttaki zamanları: [kelime, başlar, biter, hece]
export const WORDS = [
  ['31le', 0.64, 1.16, 4], ['başlayan', 1.18, 1.95, 3], ['her', 2.18, 2.45, 1], ['felsefe', 2.5, 3, 3], ['hükmünde', 3.02, 3.75, 3],
  ['yeterli', 4.06, 4.55, 3], ['mastürbasyonel', 4.59, 5.45, 5], ['güce', 5.48, 5.95, 2], ['ulaşacaktır', 6.15, 8.3, 5],
];
export const LENGTH = 9.4;
const MOTTO = WORDS.map(([w]) => w).join(' ');
export const isMotto = (text) => String(text).toLocaleLowerCase('tr').trim().replace(/\s+/g, ' ').startsWith(MOTTO);
