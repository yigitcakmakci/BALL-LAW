// Küçük yardımcılar: metinler her zaman düz yazı olarak eklenir, HTML olarak yorumlanmaz.
import { COLORS } from './shared.js';

export function h(tag, props = {}, ...children) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v === false || v == null) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'style') for (const [a, b] of Object.entries(v)) el.style.setProperty(a, b);
    else if (k === 'key') el.dataset.key = v;
    else if (k === 'value') el.value = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  el.append(...children.flat().filter((c) => c != null && c !== false));
  return el;
}

export const dot = (color) => h('i', { class: 'dot', style: { '--c': COLORS[color].hex } });
