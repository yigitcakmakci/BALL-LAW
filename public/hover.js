// Fareyle üzerine gelinen düğmelerin sesleri. Silahın, askerin ve modun kendi sesi vardır;
// kalanlar oynanan modun malzemesiyle tıkırdar: SUMO'da top, PvP'de metal, FERMAN'da tahta.
const { random, sin, PI } = Math, any = (a, b) => a + random() * (b - a);

const pop = (d, { skin }, f, a = 1, at = 0) => skin(d, f * 1.5, f, 0.012, a, 0.022, at);
const click = (d, { ring, hiss }, f, a = 1, at = 0) => { ring(d, [[f, a * 0.6, 0.007], [f * 1.76, a * 0.45, 0.005], [f * 2.63, a * 0.25, 0.004]], at); hiss(d, a * 0.7, 0.004, ['bp', f * 1.6, 0.8], at); };
const knock = (d, { ring, hiss }, f, a = 1, at = 0) => { ring(d, [[f, a * 0.9, 0.016], [f * 2.1, a * 0.45, 0.01], [f * 3.4, a * 0.2, 0.006]], at); hiss(d, a * 0.5, 0.005, ['lp', 1800], at); };
// Kâğıt: hışırtı kabarıp söner, üstünde küçük çıtırtılar
function paper(d, { SR, biquad, hiss }, f, len) {
  const body = biquad('bp', f, 0.7), n = len * SR;
  for (let i = 0; i < n; i++) d[i] += body(random() * 2 - 1) * sin((PI * i) / n) ** 2 * 0.8;
  for (let k = 0; k < 5; k++) hiss(d, any(0.2, 0.6), 0.002, ['bp', f * any(1.2, 2), 1], any(0, len * 0.8));
}

// { ad: [saniye, doldur, kaç çeşit, güç] }
export const HOVER = {
  'over-klasik': [0.12, (d, q) => pop(d, q, 560), 1, 0.13],
  'over-pvp': [0.07, (d, q) => click(d, q, 1900), 2, 0.29],
  'over-ferman': [0.13, (d, q) => knock(d, q, 540), 2, 0.23],
  'over-ball': [0.14, (d, q) => pop(d, q, 520), 1, 0.16],
  'over-card': [0.13, (d, q) => paper(d, q, 2700, 0.1), 3, 0.17],
  'over-map': [0.2, (d, q) => paper(d, q, 1500, 0.17), 3, 0.15],
  // Mod kartları: iki top, silahın kurulması, uzaktan kös
  'tile-klasik': [0.2, (d, q) => { pop(d, q, 520); pop(d, q, 730, 0.8, 0.07); }, 1, 0.17],
  'tile-pvp': [0.2, (d, q) => { click(d, q, 1250); click(d, q, 1850, 0.9, 0.075); }, 1, 0.34],
  'tile-ferman': [0.5, (d, q) => { q.skin(d, 150, 78, 0.03, 1, 0.1); q.hiss(d, 0.4, 0.01, ['lp', 900]); }, 1, 0.62],
  // PvP mağazası: eşyanın ele alınışı
  'over-smg': [0.14, (d, q) => { click(d, q, 2300); click(d, q, 2900, 0.7, 0.045); }, 1, 0.43],
  'over-shotgun': [0.32, (d, q) => { q.hiss(d, 0.7, 0.02, ['bp', 1300, 0.8]); knock(d, q, 520, 0.7); q.hiss(d, 0.7, 0.018, ['bp', 1700, 0.8], 0.12); knock(d, q, 640, 1, 0.13); click(d, q, 1300, 0.5, 0.13); }, 1, 0.32],
  'over-rifle': [0.22, (d, q) => { click(d, q, 1350); q.hiss(d, 0.35, 0.012, ['bp', 2400, 1], 0.02); click(d, q, 1050, 1, 0.09); knock(d, q, 420, 0.4, 0.09); }, 1, 0.36],
  'over-sniper': [0.42, (d, q) => { click(d, q, 1700, 0.7); q.hiss(d, 0.4, 0.03, ['bp', 1900, 1.2], 0.04); click(d, q, 820, 1, 0.17); q.ring(d, [[1240, 0.3, 0.05], [2480, 0.16, 0.035]], 0.17); }, 1, 0.4],
  'over-armor': [0.24, (d, q) => { q.skin(d, 210, 120, 0.02, 1, 0.035); q.hiss(d, 0.8, 0.02, ['lp', 1100]); q.ring(d, [[640, 0.2, 0.02]], 0.01); }, 1, 0.5],
  'over-frag': [0.3, (d, q) => { q.ring(d, [[3380, 0.5, 0.03], [4720, 0.4, 0.024], [6900, 0.2, 0.014]]); click(d, q, 1500, 0.8, 0.055); }, 1, 0.2],
  'over-smoke': [0.36, (d, q) => { click(d, q, 1500, 0.7); q.hiss(d, 0.9, 0.05, ['bp', 3300, 0.6], 0.02); }, 1, 0.23],
  'over-flash': [0.34, (d, q) => { click(d, q, 2100, 0.7); q.ring(d, [[4200, 0.5, 0.045], [6300, 0.25, 0.03]], 0.015); }, 1, 0.17],
  // FERMAN'ın askerleri
  'over-spear': [0.2, (d, q) => { knock(d, q, 420); q.ring(d, [[2900, 0.25, 0.02], [4300, 0.12, 0.014]], 0.03); }, 1, 0.34],
  'over-shield': [0.26, (d, q) => { q.skin(d, 240, 150, 0.02, 1, 0.04); knock(d, q, 330, 0.7); q.ring(d, [[1150, 0.18, 0.03]]); }, 1, 0.46],
  'over-archer': [0.34, (d, q) => { q.ring(d, [[196, 0.8, 0.05], [392, 0.6, 0.035], [590, 0.35, 0.022], [985, 0.15, 0.012]]); q.hiss(d, 0.5, 0.006, ['bp', 2300, 1]); }, 1, 0.4],
  'over-horse': [0.32, (d, q) => { for (const [at, a, f] of [[0, 0.8, 470], [0.075, 0.6, 520], [0.16, 1, 440]]) knock(d, q, f, a, at); }, 1, 0.3],
  'over-cannon': [0.36, (d, q) => { q.skin(d, 130, 66, 0.03, 1, 0.07); q.ring(d, [[610, 0.3, 0.05], [1480, 0.14, 0.03]]); q.hiss(d, 0.6, 0.012, ['lp', 900]); }, 1, 0.57],
  'over-spy': [0.2, (d, q) => { q.hiss(d, 0.8, 0.018, ['bp', 5200, 1.4]); q.ring(d, [[5200, 0.3, 0.03], [7100, 0.15, 0.02]], 0.02); }, 1, 0.2],
  'over-builder': [0.26, (d, q) => { knock(d, q, 640); q.ring(d, [[2100, 0.3, 0.02]]); knock(d, q, 660, 0.7, 0.11); }, 1, 0.33],
  'over-merc': [0.34, (d, q) => { for (const at of [0, 0.03, 0.075]) q.ring(d, [[any(3000, 3300), 0.5, 0.035], [any(4900, 5300), 0.35, 0.025], [any(7000, 7600), 0.18, 0.015]], at); }, 2, 0.13],
};

const NOTES = [-8, -5, -3, 0, 2, 4, 7, 9, 12, 14, 16, 19]; // her topun kendi notası
const FIGHT = ['countdown', 'playing', 'roundEnd'];

// Bu düğmenin sesi: [ad, güç, hız]; sessizse null. mode, phase: gövdenin data- bilgileri
export function soundOf(el, { mode, phase }) {
  const is = (name) => el.classList.contains(name), id = (el.dataset.key ?? '').split('-')[1];
  if (mode === 'pvp' && FIGHT.includes(phase) && el.closest('#hud')) return null; // nişan alırken fare panoların üstünden geçer
  if (is('ware')) return [`over-${id}`, el.disabled ? 0.7 : 1]; // parası yetmeyen de bakabilsin
  if (el.disabled) return null;
  if (is('play')) return [`tile-${el.dataset.mode}`];
  if (is('troop')) return [`over-${id}`];
  if (el.closest('#paint')) return ['over-ball', 1, 2 ** (NOTES[id] / 12)];
  if (is('seat')) return ['over-ball'];
  if (is('chart-pick')) return ['over-map'];
  if (is('card') || el.closest('.guesses')) return ['over-card'];
  return [`over-${mode || 'klasik'}`, ...(is('primary') || is('go') ? [1.35, 0.8] : [])];
}

export function watchHover(play) {
  let on = null, name = '', x = -1, y = -1, last = 0, late = 0;
  addEventListener('pointerover', (e) => {
    if (e.pointerType !== 'mouse') return;
    const el = e.target.closest?.('button') ?? null, key = el ? el.dataset.key ?? el.textContent : '';
    // Ekran farenin altında yeniden kurulursa düğme değişmiş ya da fare kıpırdamış sayılmaz
    const fresh = el && el !== on && key !== name && (e.clientX !== x || e.clientY !== y);
    [on, name, x, y] = [el, key, e.clientX, e.clientY];
    if (!fresh && el) return;
    clearTimeout(late);
    const sound = fresh && !e.buttons && soundOf(el, document.body.dataset);
    if (!sound) return;
    // Hızla geçilenler üst üste binmez, farenin durduğu düğme yine de duyulur
    const go = () => { last = performance.now(); play(...sound); }, wait = last + 45 - performance.now();
    if (wait > 0) late = setTimeout(go, wait); else go();
  });
  addEventListener('pointermove', (e) => { x = e.clientX; y = e.clientY; }, { passive: true });
}
