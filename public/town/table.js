// Kumarhanede ekranın altındaki panel: fiş seçimi, 21'de iki el ve tuşlar. Kararları sunucu uygular (server/casino.js).
import { h } from '../dom.js';
import { GRID, LUCK, roomAt } from './plan.js';
import { HOUSE_LAWS, SPOTS, STAKES, chipsOf, seatOf, staked, worth } from './luck.js';
import { CARD, paintCard } from './felt.js';

const label = (s) => (s < 0 ? 'Hepsi' : String(s));

// app: { send(m), mirror, me(), touch }
export function createTable({ send, mirror, me, touch }) {
  const panel = h('section', { id: 'luck', 'aria-label': 'Kumarhane', hidden: true });
  let stake = 10, drawn = '', clock = null;
  const spot = () => { const p = me(), s = p?.seat >= 2 ? seatOf(p.seat) : null, t = s && mirror.luck.tables[s.table]; return s && { t, q: t.seats[s.n], p }; };
  const play = (what, more = {}) => send({ t: 'luck', do: what, ...more });
  const press = (key, text, go, { off = false, on = false, kind = '' } = {}) => h('button', { type: 'button', tabindex: -1, class: kind, disabled: off, 'aria-pressed': on ? 'true' : null, onpointerdown: (e) => { e.preventDefault(); go(); } }, h('kbd', {}, key), text);

  function choose(s) { stake = s; const at = spot(); if (at?.t.phase === 'bet' && !at.t.pick) play('bet', { sum: s }); } // masada fiş seçmek koymaktır
  const paint = (cards) => h('div', { class: 'cards' }, cards.map((v) => { const c = h('canvas', { width: CARD[0] * 2, height: CARD[1] * 2 }), g = c.getContext('2d'); g.scale(2, 2); paintCard(g, v); return c; }));
  const hand = (name, cards, law) => { const { sum } = worth(cards, law); return h('div', { class: 'hand' }, h('p', {}, name, h('strong', {}, cards.includes(-1) ? `${sum}+` : String(sum))), paint(cards)); };
  const chips = (have, off = false) => h('div', { class: 'row' }, h('p', { class: 'purse' }, 'Fişin', h('strong', {}, String(have))), STAKES.map((s, i) => press(String(i + 1), label(s), () => { choose(s); drawn = ''; }, { on: s === stake, off: off || have < 1, kind: 'stake' })));

  const broke = (p) => chipsOf(mirror.luck, p.id) < STAKES[0] && !staked(mirror.luck, p.id);

  function build(p, at, have) {
    clock = h('span', { class: 'clock' });
    if (broke(p) && (!at || at.t.phase === 'bet') && at?.t.pick?.id !== p.id) return [h('p', { class: 'title' }, `Fişin bitti. ${at ? 'Kalk, vezneden' : 'Vezneden'} avans al`)];
    if (!at) {
      const mine = mirror.luck.wheel.bets.some((b) => b.id === p.id), open = mirror.luck.wheel.phase === 'open';
      return [chips(have, !open), h('div', { class: 'row' }, press('E', 'Durduğun yere koy', act, { off: !open || !have, kind: 'main' }), press('Q', 'Fişlerimi geri al', second, { off: !open || !mine }), clock)];
    }
    const { t, q } = at, mineToPick = t.pick?.id === p.id;
    if (mineToPick) return [h('p', { class: 'title' }, 'Bu eli en çok sen kaybettin. Yeni elin yasasını seç'), h('div', { class: 'row laws' }, t.pick.list.map((l, i) => press(String(i + 1), HOUSE_LAWS[l], () => play('law', { law: l }))))];
    const list = [];
    if (t.house.length) list.push(h('div', { class: 'hands' }, hand('Memur', t.house, t.law), q?.cards.length && hand('Sen', q.cards, t.law)));
    if (t.phase === 'bet') list.push(chips(have + (q?.stake ?? 0)), h('div', { class: 'row' }, press('E', q?.stake ? `Ortada ${q.stake}` : `${label(stake)} koy`, act, { off: !!q?.stake || have < 1, kind: 'main' }), clock));
    else if (q?.state === 'play' && t.phase === 'play') list.push(h('div', { class: 'row' }, press('E', 'Kart', act, { kind: 'main' }), press('Boşluk', 'Dur', () => send({ t: 'dash' })), press('Q', 'İkiye katla', second, { off: q.cards.length !== 2 || have < q.stake }), clock));
    else list.push(h('div', { class: 'row' }, h('p', { class: 'title' }, !q?.stake ? 'Sonraki eli bekliyorsun' : t.phase === 'pay' ? (q.won > 0 ? `${q.won} fiş kazandın` : q.won < 0 ? `${-q.won} fiş gitti` : 'Berabere, fişin geri geldi') : q.state === 'bust' ? 'Battın' : 'Memur bekleniyor')));
    return list;
  }

  // Panel yalnızca içeriği değişince yeniden kurulur; saat her saniye tek başına yenilenir
  function show(p) {
    const at = p && spot(), { wheel } = mirror.luck, near = p?.alive && !p.fly && p.seat === null && p.tool === null && roomAt(p.x, p.y) === LUCK && p.x < GRID.x + GRID.cell * 14 + 60 && p.y > GRID.y - 90;
    if (panel.hidden !== !(at || near)) panel.hidden = !(at || near);
    if (panel.hidden) { drawn = ''; return; }
    const have = chipsOf(mirror.luck, p.id), key = JSON.stringify([stake, have, at ? [at.t.phase, at.t.law, at.t.pick, at.t.house, at.q] : [wheel.phase, wheel.bets.some((b) => b.id === p.id)]]);
    if (key !== drawn) { drawn = key; panel.replaceChildren(...build(p, at, have).filter(Boolean)); }
    const until = at ? at.t.until : wheel.until, left = Math.max(0, Math.ceil(until - mirror.t)), text = !at && wheel.phase === 'spin' ? 'Top dönüyor' : until && left ? `${left} sn` : '';
    if (clock && clock.textContent !== text) clock.textContent = text;
  }

  // E: kart çek, fişi koy. Kumarhanede bir işe yaradıysa true
  function act() {
    const at = spot(), o = at ? null : mirror.offer(me());
    if (at) { if (at.t.phase === 'bet' && !at.q?.stake && !at.t.pick) play('bet', { sum: stake }); else if (at.t.phase === 'play') play('hit'); return true; }
    if (o?.kind !== 'bet') return false;
    play('bet', { n: o.n, sum: stake });
    return true;
  }
  function second() { if (panel.hidden) return; if (spot()) play('double'); else play('back'); }
  function digit(n) {
    if (panel.hidden) return false;
    const at = spot(), p = me();
    if (at?.t.pick?.id === p.id) { if (at.t.pick.list[n - 1]) play('law', { law: at.t.pick.list[n - 1] }); } else if (STAKES[n - 1] !== undefined) choose(STAKES[n - 1]);
    return true;
  }

  return {
    panel, show, act, second, digit,
    // Halıdaki "E" yazısı ne kadar konacağını da söyler
    name: (o) => (o?.kind === 'bet' ? { ...o, text: `${SPOTS[o.n].name}: ${stake < 0 ? 'hepsini' : Math.min(stake, chipsOf(mirror.luck, me().id))} koy` } : o),
    hint() {
      const at = spot(), busy = at?.q?.stake;
      if (!at || at.t.phase !== 'bet') return at?.t.law ? `Bu elin yasası: ${HOUSE_LAWS[at.t.law]}` : 'Memurdan yüksek topla, 21\'i geçme';
      if (at.t.pick) return at.t.pick.id === at.p.id ? '' : 'En çok kaybeden yeni yasayı seçiyor';
      return busy ? 'Kartlar birazdan dağıtılır' : touch.matches ? 'Fişini seç. Kalkmak için yürü' : '1-5: fiş koy. Kalkmak için yürü';
    },
    tip: (p) => (broke(p) ? 'Fişin bitti. Vezneye git, avans al' : 'Rulet için halıya çık, 21 için tabureye otur'),
  };
}
