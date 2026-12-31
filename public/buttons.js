// Düğmelerin sesi: farenin üstüne geldiği ve basılan. Silahın, askerin ve modun kendi sesi vardır,
// kalanlar oynanan modun malzemesiyle tıkırdar: SUMO'da top, PvP'de metal, FERMAN'da tahta.
const NOTES = [-8, -5, -3, 0, 2, 4, 7, 9, 12, 14, 16, 19]; // her topun kendi notası
const FIGHT = ['countdown', 'playing', 'roundEnd'];

// Bu düğmenin sesi: [ad, güç, hız]; sessizse null. mode, phase: gövdenin data- bilgileri
export function soundOf(el, { mode, phase }) {
  const is = (name) => el.classList.contains(name), id = (el.dataset.key ?? '').split('-')[1];
  if (['pvp', 'derbi'].includes(mode) && FIGHT.includes(phase) && el.closest('#hud')) return null; // nişan alırken fare panoların üstünden geçer
  if (is('ware')) return [`over-${id}`, el.disabled ? 0.7 : 1]; // parası yetmeyen de bakabilsin
  if (el.disabled) return null;
  if (is('play')) return [`tile-${el.dataset.mode}`];
  if (is('kind')) return [`tile-${id === 'hepsi' ? 'klasik' : id}`]; // türün ilk oyununun sesi
  if (is('troop')) return [`over-${id}`];
  if (el.closest('#paint')) return ['over-ball', 1, 2 ** (NOTES[id] / 12)];
  if (is('seat')) return ['over-ball'];
  if (is('chart-pick')) return ['over-map'];
  if (is('card') || el.closest('.guesses')) return ['over-card'];
  return [`over-${mode || 'klasik'}`, ...(is('primary') || is('go') ? [1.35, 0.8] : [])];
}

// Basınca çalacaklar: [[kaçıncı ms'de, ad, güç]]; boşsa sesi basmanın sonucu verir (damga, link)
export function pressOf(el, { mode }) {
  const is = (name) => el.classList.contains(name), key = el.dataset.key ?? '', on = el.getAttribute('aria-pressed') === 'true', plain = [[0, `press-${mode || 'klasik'}`]];
  if (el.closest('#touch')) return [];
  if (el.disabled) return (is('ware') && !on) || el.closest('#war') ? [[0, 'denied']] : [];
  if (is('ware')) return on ? [[0, 'sell']] : key.startsWith('sec-') ? [[0, `over-${key.slice(4)}`, 1.6]] : [[0, 'buy'], [150, `over-${key.split('-')[1]}`, 1.6]];
  if (is('card')) return [[0, 'pick']];
  if (is('ballot')) return [[0, 'vote']];
  if (key === 'teklif' || (is('go') && el.closest('#squad'))) return [[0, 'offer']];
  if (key === 'hazir' || is('go')) return on ? plain : [[0, 'ready']];
  return ['enact', 'blankgo', 'copy', 'gazete-kopyala'].includes(key) ? [] : plain;
}

// plays(): şimdiye dek kaç ses çalındı. Düğmenin yaptığı iş ses verdiyse basma sesi susar
export function watchButtons(play, plays) {
  const all = (steps) => { for (const [ms, ...sound] of steps) if (ms) setTimeout(() => play(...sound), ms); else play(...sound); };
  let steps = [], before = 0;
  addEventListener('click', (e) => { const el = e.target.closest?.('button'); steps = el ? pressOf(el, document.body.dataset) : []; before = plays(); }, true); // iş yapılmadan önceki hâline bakılır
  addEventListener('click', () => { if (plays() === before) all(steps); });
  addEventListener('pointerdown', (e) => { const el = e.target.closest?.('button'); if (el?.disabled) all(pressOf(el, document.body.dataset)); }, true); // kapalı düğmede tıklama olayı olmaz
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
