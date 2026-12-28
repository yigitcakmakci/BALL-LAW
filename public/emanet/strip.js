// EMANET'in göstergesi: çantanın hangi yarıda ve kimde olduğu, düşünce dönmeye kalan saniye. Oyun da örnek sayfası da bunu kullanır.
import { h } from '../dom.js';
import { SAFE } from './rules.js';

const { max, min, ceil } = Math, put = (el, text) => { if (el.textContent !== text) el.textContent = text; };

// box: şeridin, back: sayacın kabı
export function createStrip(box, back) {
  const halves = [h('span'), h('span')], mark = h('em'), who = h('b'), when = h('em'), line = h('p', { role: 'status' }, who, when);
  box.replaceChildren(h('div', { class: 'yari' }, halves, h('i'), mark), line);
  let left = 0, side = null;
  return {
    hide() { box.hidden = back.hidden = true; left = 0; },
    // team: bakanın takımı. bag: { x, by }, w: haritanın eni, half: çantanın yarısı (0, 1, ortadaysa null)
    // by: 'ben' | 'biz' | 'onlar' | null, name: taşıyanın adı, t: turun saati, wait: dönmeye kalan saniye
    show({ team, x, w, half, by, name, t, phase, wait }) {
      box.hidden = false;
      if (side !== team) { side = team; halves.forEach((el, i) => { el.className = i === team ? 'biz' : 'onlar'; put(el, i === team ? 'Bizim yarı' : 'Karşı yarı'); }); }
      halves.forEach((el, i) => el.classList.toggle('var', half === i));
      mark.style.left = `${(50 + max(-0.5, min(0.5, x / w)) * 96).toFixed(2)}%`;
      const safe = ceil(SAFE - t);
      put(who, { ben: 'Çanta sende: sağ tıkla at', biz: `Çanta takımında: ${name}`, onlar: `Çanta rakipte: ${name}` }[by] ?? 'Çanta yerde');
      who.classList.toggle('sen', by === 'ben');
      put(when, safe > 0 ? `${safe} sn patlamaz` : 'Her an patlayabilir');
      when.classList.toggle('kizgin', safe <= 0);
      line.hidden = phase !== 'playing'; // geri sayımda yeni yasa okunur
      const n = phase === 'playing' && wait > 0 ? max(1, ceil(wait)) : 0;
      back.hidden = !n;
      if (n && n !== left) back.replaceChildren(h('b', {}, String(n)), 'saniye sonra dönüyorsun');
      left = n;
    },
  };
}
