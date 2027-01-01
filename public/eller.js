// El Kızartmaca'nın ekranı: karta basılı tutanın eli resmin üstüne uzanır, yazan dokununca şaplağı yer.
// Kısa dokunuş rüşvet kutusunu açar, o yüzden el ancak HOLD kadar basılı tutunca iner.
import { COLORS } from './shared.js';
import { addClips, play } from './sound.js';

const HOLD = 220, SEND = 85, LAST = 5000, SORE = 3000, { min, max, abs, PI, sin } = Math;
const clamp = (v) => min(1, max(0, v));
addClips({ tokat: [0.22, (d, { SR, biquad }) => {
  const crack = biquad('bp', 2100, 0.6), flesh = biquad('lp', 900, 0.8);
  for (let i = 0; i < d.length; i++) { const t = i / SR, n = Math.random() * 2 - 1; d[i] = crack(n) * Math.exp(-t / 0.011) * 2.2 + flesh(n) * Math.exp(-t / 0.04) * 1.1 + sin(2 * PI * 150 * t) * Math.exp(-t / 0.035) * 0.35; }
}, 3, 0.5] }, { lazy: true });

// Çizgi film eldiveni: avuç aşağıda, parmaklar yukarıda; kol çerçevenin dışına uzanır
const BONES = '<rect x="-27" y="-22" width="54" height="50" rx="20"/><rect x="-28" y="-54" width="14" height="48" rx="7"/><rect x="-14" y="-64" width="14" height="56" rx="7"/><rect x="0" y="-62" width="14" height="54" rx="7"/><rect x="14" y="-50" width="14" height="44" rx="7"/><rect x="18" y="-16" width="15" height="40" rx="7.500" transform="rotate(38 25 4)"/>';
const STAR = Array.from({ length: 18 }, (_, i) => { const r = i % 2 ? 40 : 74 + (i % 4) * 5, a = (i / 18) * 2 * PI; return `${(Math.cos(a) * r).toFixed(1)},${(sin(a) * r).toFixed(1)}`; }).join(' ');
function build(color, name) {
  const el = document.createElement('div'); el.className = 'kol'; el.style.setProperty('--c', COLORS[color]?.hex ?? '#888');
  el.innerHTML = `<svg viewBox="-60 -80 120 1400" aria-hidden="true"><path class="yen" d="M-21 30h42l10 1290h-62z"/><g class="dis">${BONES}</g><g class="ic">${BONES}</g><path class="cizgi" d="M-14 -22v-20M0 -24v-24M14 -22v-20"/><rect class="manset" x="-27" y="26" width="54" height="17" rx="5"/></svg><b></b>`;
  el.lastChild.textContent = name; return el;
}

// app: { room(), me(), left(): yazmaya kalan ms, send, cry(id), name(id), color(id) }
export function createHands(app) {
  const layer = document.createElement('div'); layer.id = 'eller'; layer.setAttribute('aria-hidden', 'true'); document.body.append(layer);
  const hands = new Map(); // oyuncu -> { k, x, y, el, px, py, out }
  let hold = null, press = null, swallow = false, sentAt = 0, soreUntil = 0, pickOf = null, frame = 0, queued = null;

  const author = () => app.room()?.phase === 'picking' && app.room().pick.by === app.me();
  const last = () => (app.room().players.find((p) => p.id === app.room().pick.by)?.bot ? 1500 : LAST); // bot çabuk yazar, sunucudaki sınırla aynı
  const mayTouch = () => app.room()?.phase === 'picking' && !author() && performance.now() > soreUntil && app.left() > last();
  const pictureOf = (k) => document.querySelector(`#overlay .pick .card[data-key="${k}"] .scene`)?.getBoundingClientRect();
  // Kendi kolun aşağıdan gelir, ötekilerinki yanlardan
  const angleOf = (id) => (id === app.me() ? 0.12 : (id % 2 ? 1 : -1) * (PI / 2 + (((id * 7) % 5) - 2) * 0.16));

  function set(id, k, x, y) {
    let q = hands.get(id);
    if (!q || q.out) { q?.el.remove(); q = { id, el: build(app.color(id), app.name(id)), a: angleOf(id), reach: 0 }; hands.set(id, q); layer.append(q.el); if (author()) q.el.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); slap(id); }); }
    Object.assign(q, { k, x, y }); frame ||= requestAnimationFrame(paint);
  }
  function lift(id) { const q = hands.get(id); if (q && !q.out) q.out = 'cek'; }

  function slap(id) { if (!hands.get(id) || hands.get(id).out) return; app.send({ t: 'tokat', id }); hit(id); }
  function hit(id, echo = false) { // echo: yazanın kendi şaplağı sunucudan döndü, sesi zaten çaldı
    const q = hands.get(id); if (id === app.me()) { soreUntil = performance.now() + SORE; drop(false); navigator.vibrate?.([40, 30, 60]); }
    if (!echo) { play('tokat'); setTimeout(() => app.cry(id), 90); }
    if (!q || q.out === 'tokat') return;
    q.out = 'tokat'; q.hitAt = performance.now(); q.el.classList.add('kizardi');
    const star = document.createElement('div'); star.className = 'sap'; star.innerHTML = `<svg viewBox="-90 -90 180 180"><polygon points="${STAR}"/><text y="13">ŞAP!</text></svg>`;
    star.style.left = `${q.px ?? 0}px`; star.style.top = `${q.py ?? 0}px`; layer.append(star); setTimeout(() => star.remove(), 520);
  }

  let was = 0;
  function paint(now) {
    const dt = min(0.05, (now - was) / 1000 || 0.016); was = now; frame = 0;
    if (app.room()?.phase !== 'picking') { clear(); return; }
    if (app.left() < last()) for (const q of hands.values()) lift(q.id);
    for (const q of hands.values()) {
      const r = pictureOf(q.k); if (!r && !q.out) q.out = 'cek';
      if (r) { const tx = r.left + r.width * q.x, ty = r.top + r.height * q.y, f = q.px === undefined || q.id === app.me() ? 1 : 1 - Math.exp(-dt * 18); q.px = q.px === undefined ? tx : q.px + (tx - q.px) * f; q.py = q.py === undefined ? ty : q.py + (ty - q.py) * f; q.size = min(1.15, max(0.5, r.width / 128)); }
      const stun = q.out === 'tokat' && now - q.hitAt < 130;
      q.reach += ((q.out && !stun ? -0.25 : 1) - q.reach) * (1 - Math.exp(-dt * (q.out === 'tokat' ? 9 : 16)));
      if (q.out && q.reach < 0.02) { q.el.remove(); hands.delete(q.id); continue; }
      const back = (1 - q.reach) * 760, sway = q.out ? 0 : sin(now / 260 + q.id) * 1.6, s = q.size ?? 1;
      q.el.style.transform = `translate(${(q.px ?? 0) - sin(q.a) * back}px, ${(q.py ?? 0) + Math.cos(q.a) * back}px) rotate(${q.a}rad) translate(${sway}px, 0) scale(${stun ? s * 1.22 : s}, ${stun ? s * 0.8 : s})`;
      q.el.style.setProperty('--geri', `${-q.a}rad`);
    }
    if (hands.size) frame = requestAnimationFrame(paint);
  }
  function clear() { for (const q of hands.values()) q.el.remove(); hands.clear(); hold = press = null; }

  // --- kendi elin ---
  function aim(x, y) {
    const under = document.elementsFromPoint(x, y).map((e) => e.closest?.('.pick .card[data-key]')).find(Boolean), k = under?.dataset.key ?? hold.k, r = pictureOf(k); if (!r?.width) return;
    Object.assign(hold, { k, x: clamp((x - r.left) / r.width), y: clamp((y - r.top) / r.height) }); set(app.me(), k, hold.x, hold.y);
    clearTimeout(queued); const wait = SEND - (performance.now() - sentAt), go = () => { if (!hold) return; sentAt = performance.now(); app.send({ t: 'el', k: hold.k, x: hold.x, y: hold.y }); };
    if (wait <= 0) go(); else queued = setTimeout(go, wait);
  }
  function drop(tell = true) { clearTimeout(press?.timer); clearTimeout(queued); press = null; if (!hold) return; hold = null; if (tell) { lift(app.me()); app.send({ t: 'el', k: null }); } }
  document.addEventListener('pointerdown', (e) => {
    swallow = false; const card = e.button === 0 && e.isPrimary && e.target.closest?.('.pick .card[data-key]'); if (!card || !mayTouch()) return;
    press = { id: e.pointerId, x: e.clientX, y: e.clientY, timer: setTimeout(() => { if (!press || !mayTouch()) return; hold = { k: card.dataset.key, x: 0.5, y: 0.5 }; swallow = true; navigator.vibrate?.(15); aim(press.x, press.y); }, HOLD) };
  });
  document.addEventListener('pointermove', (e) => {
    if (!press || e.pointerId !== press.id) return;
    if (!hold && e.pointerType !== 'mouse' && abs(e.clientX - press.x) + abs(e.clientY - press.y) > 12) return drop(); // sayfayı kaydırıyor
    press.x = e.clientX; press.y = e.clientY; if (hold) { if (!mayTouch()) drop(); else aim(press.x, press.y); }
  });
  for (const t of ['pointerup', 'pointercancel']) document.addEventListener(t, (e) => { if (press && e.pointerId === press.id) drop(); });
  addEventListener('blur', () => drop());
  document.addEventListener('touchmove', (e) => { if (hold && e.cancelable) e.preventDefault(); }, { passive: false });
  document.addEventListener('contextmenu', (e) => { if (press || hold) e.preventDefault(); });
  document.addEventListener('click', (e) => { if (swallow && e.detail) { swallow = false; e.preventDefault(); e.stopPropagation(); } }, true); // el koymak rüşvet kutusunu açmasın

  return {
    news(m) { if (m.t === 'tokat') hit(m.id, author()); else if (m.k === null) lift(m.id); else if (app.room()?.phase === 'picking') set(m.id, m.k, m.x, m.y); },
    enter() { const r = app.room(), key = r.phase === 'picking' ? `${r.round}:${r.pick.by}` : null; if (key !== pickOf) { pickOf = key; soreUntil = 0; clear(); } },
  };
}
