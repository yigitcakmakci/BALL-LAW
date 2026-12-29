// HASIMLAR'ın göstergeleri: üstte süre ve herkesin bu turki puanı (açık bilgi), solda yalnızca senin gördüğün hedef dosyası, düşünce dönüş sayacı.
import { token } from '../art/lobby.js';
import { h } from '../dom.js';
import { COLORS } from '../shared.js';
import { PLAIN, PRIZE } from './rules.js';

const { max, ceil } = Math, put = (el, text) => { if (el.textContent !== text) el.textContent = text; }, CELL = 62;
const clock = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

export function createBoard(row, file, back) {
  const time = h('time'), rail = h('div', { class: 'raf' }), face = h('div', { class: 'yuz' }), label = h('span'), name = h('b'), note = h('em');
  row.replaceChildren(time, h('span', {}, 'Bu tur'), rail); file.replaceChildren(face, h('div', {}, label, name, note));
  let cells = new Map(), prey = null, left = 0, crew = '';
  return {
    hide() { row.hidden = file.hidden = back.hidden = true; left = 0; },
    // Herkesin topu bir kez kurulur, sonra yalnızca yeri ve puanı değişir
    seat(players, me) {
      const key = players.map((p) => `${p.id}.${p.color}`).join(); if (key === crew) return; crew = key;
      cells = new Map(players.map((p) => [p.id, h('div', { class: p.id === me ? 'ben' : '' }, token(COLORS[p.color].hex, { bot: p.bot }), h('b', {}, '0'), h('i', { title: 'Sonuncu: yasayı yazar' }))]));
      rail.replaceChildren(...cells.values()); rail.style.width = `${players.length * CELL}px`; prey = null;
    },
    // score: [kimlik, puan, düşme] listesi. big: tur başındaki büyük dosya
    show({ score, seconds, sir, player, seen, big, fallenBy }) {
      row.hidden = false; put(time, clock(ceil(seconds))); time.classList.toggle('az', seconds <= 10);
      const order = [...score].sort((a, b) => b[1] - a[1] || a[2] - b[2]), some = score.some((s) => s[1]);
      order.forEach(([id, points], i) => { const el = cells.get(id); if (!el) return; el.style.transform = `translateX(${i * CELL}px)`; put(el.children[1], String(points)); el.classList.toggle('son', some && i === order.length - 1); });
      const p = player(sir.prey), away = !score.find((s) => s[0] === sir.prey)?.[3];
      file.hidden = !p; if (!p) { back.hidden = true; return; } // izleyen hiçbir hedefi bilmez
      file.classList.toggle('buyuk', big); file.classList.toggle('goz', seen && !big);
      if (prey !== sir.prey) { prey = sir.prey; face.replaceChildren(token(COLORS[p.color].hex, { bot: p.bot })); file.classList.remove('yeni'); void file.offsetWidth; file.classList.add('yeni'); }
      put(label, big ? 'Gizli hedefin' : 'Hedefin'); put(name, p.name);
      put(note, big ? `Onu vurmak ${PRIZE}, başkasını vurmak ${PLAIN} puan. Biri de seni arıyor.` : away ? 'Düştü, birazdan döner' : seen ? 'Görüyorsun' : `${PRIZE} puan`);
      const n = sir.back > 0 ? max(1, ceil(sir.back)) : 0; back.hidden = !n;
      if (n && n !== left) back.replaceChildren(h('b', {}, String(n)), h('p', {}, fallenBy ? h('strong', {}, `${fallenBy} seni düşürdü.`) : h('strong', {}, 'Düştün.'), fallenBy && h('span', { class: sir.fell?.prize ? 'evet' : '' }, sir.fell?.prize ? 'Hedefi sendin.' : 'Hedefi sen değildin.')));
      left = n;
    },
  };
}
