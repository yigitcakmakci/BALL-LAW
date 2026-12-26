// Örneğin giriş sayfası ve üstteki atlama düğmeleri. Oyunun kendisi bunlardan habersizdir.
import { MAPS } from '/maps.js';
import { h } from '/dom.js';
import { unlock } from '/sound.js';

document.head.append(h('style', {}, `
  #kapi { position: fixed; inset: 0; z-index: 20; display: grid; place-content: center; justify-items: center; gap: 22px; padding: 20px; background: #0a0e14; color: #e8edf0; text-align: center; }
  #kapi h1 { font-weight: 800; font-size: clamp(40px, 7vw, 76px); line-height: .95; }
  #kapi p { max-width: 46ch; font-size: 20px; line-height: 1.35; color: #a3b0bb; text-wrap: balance; }
  #kapi div { display: flex; flex-wrap: wrap; justify-content: center; gap: 8px; max-width: 720px; }
  #kapi button, #atla button { min-height: 44px; padding: 6px 18px; border: 2px solid #46536a; border-radius: 0; background: #171d27; color: #e8edf0; font-weight: 800; }
  #kapi button:hover, #atla button:hover { background: #222b39; border-color: #ffc65c; }
  #atla { position: fixed; z-index: 7; left: 50%; top: 0; translate: -50% 0; display: flex; align-items: center; gap: 4px; padding: 4px 6px; background: rgb(10 14 20 / .82); color: #a3b0bb; font-size: 15px; opacity: .45; transition: opacity .15s; }
  #atla:hover, #atla:focus-within { opacity: 1; }
  #atla button { min-height: 30px; padding: 2px 10px; border-width: 1px; font-size: 15px; font-weight: 600; }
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
  h('h1', {}, 'PvP Arena, yeni havası'),
  h('p', {}, 'Dolmuştan maç sonuna kadar gerçek oyun, beş botla. Sesini aç, haritanı seç.'),
  h('div', {}, pick('', 'Rastgele'), Object.entries(MAPS).map(([id, name]) => pick(id, name))));
document.body.append(gate);

const go = (step, name, title) => h('button', { type: 'button', title, onclick: (e) => { e.currentTarget.blur(); jump(step, picked); } }, name);
const bar = h('div', { id: 'atla' }, h('span', {}, 'Örnek:'),
  go('basla', 'Yoldan başla', 'Dolmuş yolculuğundan baştan başlar'), go('yalniz', 'Tek kal', 'Tur sürerken takımından bir tek sen kalırsın'),
  go('tur', 'Sıradaki sahne', 'Alışverişi ya da turu bitirir'), go('bitir', 'Maçı bitir', 'Olay dosyasını açar'));
