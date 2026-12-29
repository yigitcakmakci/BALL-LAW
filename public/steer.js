// Yarışların ortak direksiyonu: basılı tuşlar, tuş düzeni ve bakış seçimi. Seçim tarayıcıda durur ve bütün yarışlarda geçerlidir.
import { keep, onAdopt } from './prefs.js';
import { Aim, Compass, turned, wheel } from './durak/aim.js';
import { h } from './dom.js';

const WAYS = ['KeyW', 'ArrowUp', 'KeyS', 'ArrowDown', 'KeyA', 'ArrowLeft', 'KeyD', 'ArrowRight', 'Space', 'KeyE'], TOUCH = matchMedia('(pointer: coarse)');
// Herkesin kendi seçimi. İlki varsayılandır
const CHOICE = {
  way: { key: 'durak-tus', name: 'Tuşlar', of: { araba: 'Direksiyon', yon: 'Yön tuşları' } },
  look: { key: 'durak-bakis', name: 'Bakış', of: { yan: 'Yandan', arka: 'Arkadan' } },
};

// app: { racing(): tuşlar şu an aracın mı, send(m), heading(), redraw() }
export function createSteer(app) {
  const down = new Set(), on = (...codes) => codes.some((c) => down.has(c)), board = document.getElementById('wheel');
  const saved = () => Object.fromEntries(Object.entries(CHOICE).map(([k, { key, of }]) => { const v = localStorage.getItem(key); return [k, of[v] ? v : Object.keys(of)[0]]; })), pick = saved(), heard = [];
  let aim = new Aim(), north = new Compass(), tap = 0;
  addEventListener('keydown', (e) => {
    if (!app.racing() || e.ctrlKey || e.metaKey || e.altKey || e.target.closest?.('input, textarea')) return;
    if (e.code === 'KeyR' && !e.repeat) app.send({ t: 'back' });
    if (WAYS.includes(e.code)) { down.add(e.code); e.preventDefault(); }
  });
  addEventListener('keyup', (e) => down.delete(e.code));
  addEventListener('blur', () => down.clear());

  // Tuş ve bakış seçimi: lobideki panoda ve Ayarlar'da. Yalnızca kendi ekranını değiştirir
  function choose(k, v) { keep(CHOICE[k].key, v); chosen(); app.redraw(); }
  function chosen() { Object.assign(pick, saved()); aim = new Aim(); north = new Compass(); for (const f of heard) f(); for (const b of board.querySelectorAll('button')) b.setAttribute('aria-pressed', String(b.value === pick[b.name])); }
  onAdopt(chosen);
  const choices = (from, still) => Object.entries(CHOICE).filter(([k]) => (k === 'way' ? !TOUCH.matches : !still)).flatMap(([k, { name, of }]) => [h('span', { key: `${from}-${k}` }, name),
    h('div', { key: `${from}-${k}-sec`, class: 'seg', role: 'group', 'aria-label': name }, Object.entries(of).map(([v, text]) => h('button', { type: 'button', name: k, value: v, key: `${from}-${v}`, 'aria-pressed': String(pick[k] === v), onclick: () => choose(k, v) }, text)))]);
  board.append(...choices('pano'), h('hr'));
  // still: semt gibi bakışın hiç dönmediği yer; basılan yön ekrandaki yöndür, bakış seçilmez
  const ahead = (still) => (pick.way === 'araba' ? [[['W'], 'Gaz'], [['A', 'D'], 'Direksiyon'], [['S'], 'Fren, geri']] : still ? [[['W', 'A', 'S', 'D'], 'Bastığın yöne gidersin']] : pick.look === 'arka' ? [[['W'], 'İleri'], [['A', 'D'], 'Sola, sağa'], [['S'], 'Fren, geri']] : [[['D'], 'İleri'], [['W', 'S'], 'Yukarı, aşağı'], [['A'], 'Fren, geri']]);

  return {
    pick, down, ahead,
    get behind() { return pick.look === 'arka'; },
    onPick(f) { heard.push(f); f(); }, // seçim değişince
    fresh() { down.clear(); aim = new Aim(); north = new Compass(); tap = 0; },
    press() { tap = 4; }, // dokunmatikteki tuş
    // Aracın o anki girdisi. boost: boşluk tuşu
    keys(own, still = false) {
      if (TOUCH.matches && !down.size) { const [x, y] = app.heading(); return { gas: y < 0.55, brake: y >= 0.55, steer: x < -0.3 ? -1 : x > 0.3 ? 1 : 0, boost: tap > 0 && tap-- > 0, horn: false }; } // dokunmatikte gaz hep basılı, çubuk aşağı çekilince fren
      const k = { up: on('KeyW', 'ArrowUp'), down: on('KeyS', 'ArrowDown'), left: on('KeyA', 'ArrowLeft'), right: on('KeyD', 'ArrowRight') };
      return { ...(pick.way !== 'yon' ? wheel(k) : still ? north.read(own, k) : aim.read(own, pick.look === 'arka' ? turned(k) : k)), boost: on('Space'), horn: on('KeyE') };
    },
    words: (still) => `${ahead(still).map(([list, what]) => `${list.map((x) => `[${x}]`).join('')} ${what.toLocaleLowerCase('tr').replace(',', ' ve')}`).join(', ')}.`, // ipucundaki söylenişi
    settings: (still) => h('div', { class: 'secim' }, choices('lobi', still)), // lobide tuşların altında
    // Kurallar penceresindeki satırlar; slide: iki tuşa birden basınca ne olur
    how: (slide, still) => (still ? [
      ['Tuşlar', pick.way === 'araba' ? `W ileri, S fren ve geri, A ile D dönüş. W ile S birlikte: ${slide}.` : 'Bastığın yöne gidersin: W yukarı, S aşağı, A sola, D sağa. İki tuşa birden basınca çapraz gidersin.', 'Gaz kendiliğinden basılı. Sol altı sürükle, aşağı çekince fren'],
      ['Seçim', 'Tuşları lobide, maçta da Ayarlar düğmesinde seçersin. Direksiyon araba gibidir, yön tuşlarında bastığın yöne gidersin.'],
    ] : [
      ['Tuşlar', pick.way === 'araba' ? `W ileri, S fren ve geri, A ile D dönüş. W ile S birlikte: ${slide}.` : pick.look === 'arka' ? `Bastığın yöne gidersin: W ileri, A ile D sola sağa, S fren ve geri. W ile S birlikte, A ya da D ile: ${slide}.` : `Bastığın yöne gidersin: D ileri, W ile S yukarı aşağı, A fren ve geri. A ile D birlikte, W ya da S ile: ${slide}.`, 'Gaz kendiliğinden basılı. Sol altı sürükle, aşağı çekince fren'],
      ['Seçim', 'Tuşları ve bakışı lobide, maçta da Ayarlar düğmesinde seçersin. Direksiyon araba gibidir, yön tuşlarında bastığın yöne gidersin. Arkadan bakışta yol yukarı akar.'],
    ]),
  };
}
