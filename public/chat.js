// Oda sohbeti. Enter ile açılır; gelenler oyunun üstünde bir süre durup söner, kutu açılınca hepsi görünür.
import { dot, h } from './dom.js';

const STAY = 9000, KEEP = 60; // maçta bir mesajın ekranda kalma süresi, saklanan mesaj sayısı

export function createChat({ send, play, me, roomy }) {
  const lines = h('ol', { 'aria-live': 'polite' });
  const box = h('input', { type: 'text', maxlength: 160, placeholder: 'Mesaj yaz', 'aria-label': 'Mesaj', autocomplete: 'off', enterkeyhint: 'send' });
  const form = h('form', { hidden: true }, box, h('button', { type: 'submit' }, 'Gönder'));
  const talk = h('button', { type: 'button', class: 'talk', onclick: () => open() }, 'Sohbet ', h('kbd', {}, 'Enter'));
  const root = h('aside', { id: 'chat', 'aria-label': 'Sohbet' }, lines, form, talk);
  document.body.append(root);

  const shown = () => !form.hidden, bottom = () => { lines.scrollTop = lines.scrollHeight; };
  // Maç dışı ekranlarda alttaki düğme satırının üstüne çıkar, "Maçı başlat"ı örtmez.
  // Maç sonunda üstü puan tablosudur; orada kapalı kutuya düğme satırı yer açar
  function dodge(opening = shown()) {
    const foot = roomy() ? document.querySelector('#overlay :is(.foot, .again)') : null, aside = !opening && foot?.matches('.again'), gap = foot?.matches('.or') ? 'paddingRight' : 'marginRight';
    root.style.bottom = ''; if (foot) foot.style[gap] = '';
    const r = foot?.getBoundingClientRect(), t = talk.getBoundingClientRect();
    if (!r?.height || (!aside && matchMedia('(pointer: coarse) and (max-width: 760px)').matches)) return; // telefonda ana düğmenin yanında ona yer ayrılmıştır (screens.css)
    if (aside) { if (r.right > t.left - 8 && r.bottom > t.top) foot.style[gap] = `${Math.ceil(r.right - t.left + 8)}px`; }
    else if (r.right > innerWidth - root.offsetWidth - 20) root.style.bottom = `${Math.max(16, Math.round(innerHeight - r.top + 6))}px`;
  }
  addEventListener('resize', () => dodge());
  function open() { dodge(true); form.hidden = false; talk.hidden = true; root.classList.add('open'); box.focus(); bottom(); }
  function close() { if (!shown()) return; form.hidden = true; talk.hidden = false; root.classList.remove('open'); box.blur(); bottom(); dodge(); }

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const text = box.value.trim();
    box.value = '';
    if (text) send({ t: 'say', text });
    if (!text || !roomy()) close(); // lobide arka arkaya yazılır, maçta kutu hemen çekilir
  });
  form.querySelector('button').addEventListener('pointerdown', (e) => e.preventDefault()); // odak kutuda kalsın
  box.addEventListener('blur', () => close());

  let tabbing = false; // düğmeler arasında klavyeyle mi geziyor
  addEventListener('pointerdown', () => { tabbing = false; }, true);
  addEventListener('keydown', (e) => {
    if (e.key === 'Tab') tabbing = true;
    if (document.body.dataset.phase === 'home' || e.isComposing) return;
    if (shown()) { if (e.key === 'Escape') { e.stopPropagation(); box.value = ''; close(); } return; }
    if (e.key !== 'Enter' || e.repeat || e.ctrlKey || e.metaKey || e.altKey || e.target.closest?.('input, textarea')) return;
    if (tabbing && document.activeElement?.matches('button, a')) return; // klavyeyle gezen, düğmesine basabilsin
    e.preventDefault();
    e.stopPropagation();
    open();
  }, true);

  function line(m, old = false) {
    const el = m.note ? h('li', { class: 'note' }, m.text) : h('li', {}, dot(m.color), h('b', {}, m.name), ' ', h('span', {}, m.text));
    if (old) el.classList.add('old'); else setTimeout(() => el.classList.add('old'), STAY);
    lines.append(el);
    while (lines.children.length > KEEP) lines.firstChild.remove();
  }
  return {
    dodge,
    add(m) { dodge(); line(m); bottom(); if (!m.note && m.id !== me()) play('chat'); },
    load(list) { lines.replaceChildren(); for (const m of list) line(m, true); bottom(); },
    reset() { lines.replaceChildren(); box.value = ''; close(); },
  };
}
