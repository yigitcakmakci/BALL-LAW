// Örneğin giriş sayfası ve üstteki atlama düğmeleri. Oyunun kendisi bunlardan habersizdir.
import { MAPS } from '/ferman/land.js';
import { h } from '/dom.js';
import { unlock } from '/sound.js';

document.head.append(h('style', {}, `
  #kapi { position: fixed; inset: 0; z-index: 20; display: grid; place-content: center; justify-items: center; gap: 22px; padding: 20px; background: #1d4a9a; color: #fbf1d8; text-align: center; }
  #kapi h1 { font-weight: 800; font-size: clamp(40px, 7vw, 76px); line-height: .95; }
  #kapi p { max-width: 46ch; font-size: 20px; line-height: 1.35; color: #d6e0f2; text-wrap: balance; }
  #kapi div { display: flex; flex-wrap: wrap; justify-content: center; gap: 8px; max-width: 720px; }
  #kapi button, #atla button { min-height: 44px; padding: 6px 18px; border: 2px solid #e6b53a; border-radius: 6px; background: #153a7c; color: #fbf1d8; font-weight: 800; }
  #kapi button:hover, #atla button:hover { background: #2a5cb4; border-color: #ffcf4a; }
  #atla { position: fixed; z-index: 7; left: 0; bottom: 0; display: flex; align-items: center; gap: 4px; padding: 4px 6px; background: rgb(21 40 82 / .94); border-radius: 0 8px 0 0; color: #d6e0f2; font-size: 16px; }
  #atla > span { padding: 4px 8px; font-weight: 800; cursor: default; }
  #atla button { display: none; min-height: 32px; padding: 2px 10px; border-width: 1px; font-size: 16px; font-weight: 600; }
  #atla:is(:hover, :focus-within) button { display: block; }
`));

localStorage.setItem('ad', localStorage.getItem('ad') || 'KARFHONTE');
sessionStorage.removeItem('oda');
history.replaceState(null, '', '/');
await import('/main.js');

const code = () => JSON.parse(sessionStorage.getItem('oda') ?? 'null')?.code;
const jump = (step, map = '') => fetch(`/ornek/${step}?oda=${code()}&harita=${map}`);
let picked = '';

async function open(map) {
  picked = map;
  unlock();
  if (!code()) {
    const box = document.querySelector('#name');
    if (box) box.value = localStorage.getItem('ad');
    [...document.querySelectorAll('#overlay button')].find((b) => /Oda kur/.test(b.textContent))?.click();
    for (let i = 0; i < 60 && !code(); i++) await new Promise((r) => setTimeout(r, 50));
  }
  await jump('basla', map);
  setTimeout(() => gate.remove(), 420);
  document.body.append(bar);
}

const pick = (id, name) => h('button', { type: 'button', onclick: () => open(id) }, name);
const gate = h('div', { id: 'kapi' },
  h('h1', {}, 'FERMAN, yeni havası'),
  h('p', {}, 'Dolmuştan maç sonuna kadar gerçek oyun, beş botla. Sesini aç, haritanı seç. Beklemek istemezsen sol alttaki "Sahne atla" ile ilerle.'),
  h('div', {}, pick('', 'Rastgele'), Object.values(MAPS).map((m) => pick(m.id, m.name))));
document.body.append(gate);

const go = (step, name, title) => h('button', { type: 'button', title, onclick: (e) => { e.currentTarget.blur(); jump(step, picked); } }, name);
const bar = h('div', { id: 'atla' }, h('span', { tabindex: '0' }, 'Sahne atla'),
  go('basla', 'Yoldan başla', 'Dolmuş yolculuğundan baştan başlar'), go('sira', 'Sıradaki sahne', 'İhaleyi ya da hazırlığı bitirir'),
  go('kaybet', 'Savaşı kaybet', 'Savaş ileri sarılır, yaprağı çizilir; yasayı takımından biri yazar'), go('kazan', 'Savaşı kazan', 'Savaş ileri sarılır, yaprağı çizilir; yasayı karşı takım yazar'), go('bitir', 'Maçı bitir', 'Savaş kitabını açar; oynanmayan savaşlar uydurma kayıtlarla tamamlanır'));
