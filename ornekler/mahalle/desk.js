// Tab'daki lobi: oyunun kendi lobi ekranıdır (public/lobby.js). Sunucu olmadığı için oda burada taklit edilir.
import { h } from '../../public/dom.js';
import { createLobby } from '../../public/lobby.js';
import { how as pvpHow, mapPicker as pvpMaps } from '../../public/pvp-client.js';
import { how as fermanHow, mapPicker as fermanMaps } from '../../public/ferman-client.js';

const $ = (id) => document.getElementById(id);

export function createDesk(hall, ME, { toast, start, addBot, dropBot }) {
  const state = { mode: 'klasik', map: null, evening: null };
  const room = () => ({
    code: 'KRL7', phase: 'lobby', host: ME, link: 'https://ornek-link.trycloudflare.com', linkPending: false, ...state,
    players: hall.players.map((p) => ({ id: p.id, name: p.name, color: p.color, team: p.team, bot: p.bot, on: true, path: p.bot ? null : 'dogrudan' })),
  });
  const orders = {
    mode: (m) => { state.mode = m.mode; state.map = null; }, map: (m) => { state.map = m.map; },
    color: (m) => { hall.dip(hall.byId.get(ME), m.color); }, bot: (m) => (m.add ? addBot() : dropBot()),
    team: (m) => { const p = hall.byId.get(m.id); p.team = 1 - p.team; },
    shuffle: () => { const list = [...hall.players].sort(() => Math.random() - 0.5); list.forEach((p, i) => { p.team = i % 2; }); },
    evening: (m) => { state.evening = m.goal ? { goal: m.goal, matches: [], votes: [], rows: [] } : null; },
    start: () => { close(); start(state.mode); },
  };
  const app = {
    room, me: () => ({ id: ME }), toast, isLocal: false, savedName: () => 'Sen', redraw: () => draw(),
    send: (m) => { orders[m.t]?.(m); if (m.t !== 'start') draw(); }, leave: () => toast('Örnekte çıkış yok. Kapatmak için Tab ya da Esc'), create() {}, join() {},
    how: { pvp: pvpHow, ferman: fermanHow }, maps: { pvp: () => pvpMaps(app), ferman: () => fermanMaps(app) },
  };
  const lobby = createLobby(app), desk = $('desk'), overlay = $('overlay');

  function draw(fresh = false) {
    if (desk.hidden) return;
    const active = document.activeElement?.dataset?.key, scroll = overlay.scrollTop, view = lobby.view();
    desk.dataset.mode = state.mode; desk.dataset.phase = 'lobby'; desk.classList.toggle('night', state.mode === 'pvp');
    view.classList.toggle('enter', fresh);
    overlay.replaceChildren(view, h('button', { type: 'button', class: 'chip', key: 'don', onclick: close }, 'Mahalleye dön ', h('kbd', {}, 'Tab')));
    overlay.scrollTop = scroll;
    if (active && !fresh) overlay.querySelector(`[data-key="${active}"]`)?.focus({ preventScroll: true });
  }
  function open() { desk.hidden = false; draw(true); $('open').setAttribute('aria-expanded', 'true'); overlay.querySelector('.play[aria-pressed=true]')?.focus({ preventScroll: true }); }
  function close() { for (const p of desk.querySelectorAll('[popover]:popover-open')) p.hidePopover(); desk.hidden = true; $('open').setAttribute('aria-expanded', 'false'); document.activeElement?.blur(); }
  desk.addEventListener('pointerdown', (e) => { if (e.target === overlay) close(); });
  return { draw, open, close, get shown() { return !desk.hidden; }, get mode() { return state.mode; } };
}
