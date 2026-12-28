// Masa ekranı: 21'e ya da pokere oturunca, öbürlerinin başında E'ye basınca açılır. Üstte masanın ayrıntılı hâli
// (felt.js, screens.js), altta fiş seçimi ve tuşlar. Kararları sunucu uygular (server/casino.js).
import { h } from '../dom.js';
import { POKER_SEAT, SCREEN, STAKES, STANDS, atSlot, chipsOf, inSalon, seatOf, spotAt, staked } from './luck.js';
import { DICE_SPOTS, PULL, RACE_ROWS, RAISES, raiseTo } from './games.js';
import { nameFor } from './felt.js';

const label = (s) => (s < 0 ? 'Hepsi' : String(s)), within = (list) => (x, y) => list.findIndex((q) => x >= q.x && x < q.x + q.w && y >= q.y && y < q.y + q.h);
// Ayakta oynananların ekranı: at(x, y) tıklanan yer
const SPOT = { wheel: spotAt, dice: within(DICE_SPOTS), race: within(RACE_ROWS), kite: () => 0, slots: () => 0 };
const RULES = {
  wheel: 'Rulet: bir sayıya, renge ya da sıraya fiş koy, topun düştüğü yer kazanır', dice: 'Barbut: biri zarları atar. 3-3, 5-5, 6-6 ve 6-5 atanı kazandırır', race: 'Salyangoz yarışı: birinci gelecek olanı bil. Katı yüksek olanın şansı azdır',
  kite: 'Uçurtma: yükseldikçe kat artar. İp kopmadan çeken kazanır', slots: `Makine: her kol ${PULL} fiş. Üç mühür ortak ikramiyeyi alır`,
};

// app: { send(m), mirror, view, me() }
export function createTable({ send, mirror, view, me }) {
  const board = h('canvas', { 'aria-hidden': 'true' }), row = h('div', { class: 'acts' }), panel = h('section', { id: 'luck', 'aria-label': 'Oyun masası', hidden: true }, board, row), ctx = board.getContext('2d');
  let open = null, walking = false, free = true; // open: başında durulan oyun (STANDS); free: açılırken basılı kalan yürüme tuşu bırakıldı
  let stake = 10, size = 0, hover = -1, drawn = '', clock = null; // size: pokerde artırışın boyu (RAISES)
  const spot = () => { const p = me(), s = seatOf(p?.seat ?? -1), t = s && mirror.luck.tables[s.table]; return s && { t, k: s.table, q: t.seats[s.n], p }; };
  const hand = () => { const p = me(), t = mirror.luck.poker, n = (p?.seat ?? -1) - POKER_SEAT; return n >= 0 && t.seats[n] ? { t, n, q: t.seats[n], p, turn: t.phase === 'bet' && t.turn === n, busy: t.phase === 'bet' && ['in', 'all'].includes(t.seats[n].state) } : null; };
  const play = (what, more = {}) => send({ t: 'luck', at: open, do: what, ...more });
  const press = (key, text, go, { off = false, on = false, kind = '' } = {}) => h('button', { type: 'button', tabindex: -1, class: kind, disabled: off, 'aria-pressed': on ? 'true' : null, onpointerdown: (e) => { e.preventDefault(); go(); } }, h('kbd', {}, key), text);
  const broke = (p) => chipsOf(mirror.luck, p.id) < STAKES[0] && !staked(mirror.luck, p.id);
  const bets = (p) => (open === 'slots' ? [] : mirror.luck[open].bets.filter((b) => b.id === p.id)), machine = () => mirror.luck.slots.list[atSlot(me())];

  // --- tuşlar --------------------------------------------------------------------------------

  function choose(s) { stake = s; const at = spot(); if (at?.t.phase === 'bet') play('bet', { sum: s }); } // 21'de fiş seçmek koymaktır
  // E: masaya geç, kart çek, fişi koy, gör, kolu çek. Bir işe yaradıysa true
  function act() {
    const at = spot(), my = hand();
    if (at) { if (at.t.phase === 'bet' && !at.q?.stake) play('bet', { sum: stake }); else if (at.t.phase === 'play') play('hit'); return true; }
    if (my) { if (my.turn) play('call'); return true; }
    if (open === 'slots') { play('pull'); return true; }
    if (open) { open = null; return true; }
    const o = mirror.offer(me());
    if (o?.kind !== 'desk') return false;
    open = o.desk; free = !walking; hover = -1;
    if (open === 'slots') play('pull');
    return true;
  }
  function second() { const my = hand(); if (spot()) play('double'); else if (my) { if (my.turn) play('fold'); } else if (open && open !== 'slots') play('back'); }
  // Boşluk: başında durulan oyunun asıl işi, pokerde artırmak. 21'de sunucuya gider, orada durdurur
  function space() {
    const my = hand();
    if (my) { if (my.turn) play('raise', { n: size }); return true; }
    if (!open) return false;
    if (open === 'wheel') play('spin'); else if (open === 'slots') play('pull');
    else if (open === 'kite' && mirror.luck.kite.phase === 'fly') play('pull');
    else if (open === 'kite' && !bets(me()).length) play('bet', { n: 0, sum: stake });
    else play('go');
    return true;
  }
  function leave() { if (spot() || hand()) play('rise'); else if (!open) return false; open = null; return true; }
  function digit(n) {
    const my = hand();
    if (my) { if (RAISES[n - 1]) size = n - 1; return true; }
    if (!spot() && !open) return false;
    if (STAKES[n - 1] !== undefined) choose(STAKES[n - 1]);
    return true;
  }
  const under = (e) => { const r = board.getBoundingClientRect(); return open ? SPOT[open](((e.clientX - r.left) / r.width) * SCREEN[0], ((e.clientY - r.top) / r.height) * SCREEN[1]) : -1; };
  board.addEventListener('pointermove', (e) => { hover = under(e); });
  board.addEventListener('pointerleave', () => { hover = -1; });
  board.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    const n = under(e);
    if (n >= 0) { if (open === 'slots' || (open === 'kite' && mirror.luck.kite.phase === 'fly')) play('pull'); else play('bet', { n, sum: stake }); }
    if (e.pointerType !== 'mouse') hover = -1;
  });

  // --- görünüş ---------------------------------------------------------------------------------

  const purse = (have) => h('p', { class: 'purse' }, 'Fişin', h('strong', {}, String(have)));
  const chips = (have, off) => [purse(have), STAKES.map((s, i) => press(String(i + 1), label(s), () => choose(s), { on: s === stake, off: off || have < 1 }))];
  const say = (text) => h('p', { class: 'title' }, text), up = (off = false) => press('Esc', 'Kalk', leave, { off });
  const EMPTY = 'Fişin bitti. Merdivenin solundaki kasadan veresiye al';
  function build(p, at, my) {
    const have = chipsOf(mirror.luck, p.id);
    clock = h('span', { class: 'clock' });
    if (my) return deal(my, have);
    if (broke(p) && (!at || at.t.phase === 'bet')) return [say(EMPTY), up()];
    if (!at) return stand(p, have);
    const { t, q } = at;
    if (t.phase === 'bet') return [chips(have + (q?.stake ?? 0)), press('E', q?.stake ? `Ortada ${q.stake}` : `${label(stake)} koy`, act, { off: !!q?.stake || have < 1, kind: 'main' }), up(), clock];
    if (t.phase === 'play' && q?.state === 'play') return [press('E', 'Kart', act, { kind: 'main' }), press('Boşluk', 'Dur', () => send({ t: 'dash' })), press('Q', 'İkiye katla', second, { off: q.cards.length !== 2 || have < q.stake }), clock];
    const text = !q?.stake ? 'Bu el sensiz başladı, sonrakini bekle' : t.phase === 'pay' ? (q.won > 0 ? `${q.won} fiş kazandın` : q.won < 0 ? `${-q.won} fiş gitti` : 'Berabere, fişin geri geldi') : q.state === 'bust' ? 'Battın' : t.phase === 'deal' ? 'Kartlar dağıtılıyor' : t.phase === 'house' ? 'Memur çekiyor' : 'Ötekiler karar veriyor';
    return [say(text), !q?.stake && up()];
  }
  // Ayakta oynananlar: fişler, geri al, asıl iş
  function stand(p, have) {
    const q = mirror.luck[open], mine = bets(p), betting = q.phase === (open === 'wheel' ? 'open' : 'bet');
    if (open === 'slots') return [purse(have), press('E', `Kolu çek: ${PULL} fiş`, act, { off: !!machine()?.by || have < PULL, kind: 'main' }), up()];
    let text = { wheel: 'Topu attır', dice: 'Bahisleri kapat', race: 'Yarışı başlat', kite: mine.length ? 'Hemen kalksın' : `${label(stake)} koy` }[open], off = !betting || !mine.length;
    if (open === 'dice' && q.phase === 'hold' && q.by === p.id) { text = 'Zarı at'; off = false; }
    if (open === 'kite' && q.phase === 'fly') { text = 'İpi çek'; off = !mine.some((b) => !b.out); } else if (open === 'kite' && betting && !mine.length) off = have < 1;
    return [chips(have, !betting), press('Q', 'Geri al', second, { off: !betting || !mine.length }), press('Boşluk', text, space, { off, kind: 'main' }), up(), clock];
  }
  // Poker: sıran gelince gör, çekil, artır
  function deal({ t, q, turn, busy }, have) {
    if (turn) {
      const owe = Math.min(t.level - q.bet, have), to = raiseTo(t, q.bet, have, size), can = have > owe;
      return [purse(have), press('E', owe ? `${owe} gör` : 'Pas geç', act, { kind: 'main' }), press('Q', 'Çekil', second), RAISES.map((text, i) => press(String(i + 1), text, () => { size = i; }, { on: i === size, off: !can })), press('Boşluk', to === q.bet + have ? `Hepsini koy: ${to}` : `${to} yap`, space, { off: !can, kind: 'main' }), clock];
    }
    if (have < 1 && !busy && t.phase !== 'show') return [say(EMPTY), up()];
    const text = t.phase === 'show' ? (q.won > 0 ? `${q.won} fiş kazandın` : q.won < 0 ? `${-q.won} fiş gitti` : 'El bitti') : t.phase === 'wait' ? 'Yeni el birazdan' : !busy ? (q.state === 'fold' ? 'Çekildin, sonraki eli bekle' : 'Bu el sensiz başladı, sonrakini bekle') : t.turn < 0 ? 'Kart açılıyor' : `${nameFor(mirror, t.seats[t.turn]?.id) || 'Öbürü'} düşünüyor`;
    return [purse(have), say(text), up(busy)];
  }

  // Her karede: ekran açılacaksa açar, masayı çizer. Düğmeler yalnızca içerikleri değişince yeniden kurulur
  function show(p, now) {
    const here = p?.alive && !p.fly && inSalon(p), at = here ? spot() : null, my = here ? hand() : null, { luck } = mirror;
    if (open && (!here || at || my || p.seat !== null || !STANDS[open].near(p))) open = null;
    const on = !!at || !!my || !!open;
    if (panel.hidden === on) { panel.hidden = !on; drawn = ''; document.body.classList.toggle('gaming', on); }
    view.lean = on ? panel.offsetHeight / innerHeight : 0;
    if (!on) return;
    const wide = Math.round(board.clientWidth * Math.min(devicePixelRatio || 1, 2)), tall = Math.round((wide * SCREEN[1]) / SCREEN[0]);
    if (board.width !== wide || board.height !== tall) { board.width = wide; board.height = tall; }
    ctx.setTransform(wide / SCREEN[0], 0, 0, wide / SCREEN[0], 0, 0); ctx.clearRect(0, 0, ...SCREEN);
    if (at) view.felt.cards(ctx, now, mirror, at.k, p.id); else if (my) view.games.poker(ctx, now, mirror, { me: p.id });
    else if (open === 'wheel') view.felt.roulette(ctx, now, mirror, hover); else view.games[open](ctx, now, mirror, { me: p.id, hover, k: atSlot(p) });
    const q = at?.t ?? my?.t ?? (open === 'slots' ? machine() : luck[open]);
    board.style.cursor = open && hover >= 0 && (q.phase === 'open' || q.phase === 'bet' || (open === 'slots' && !q.by) || (open === 'kite' && q.phase === 'fly')) ? 'pointer' : '';
    const key = JSON.stringify([open, stake, size, chipsOf(luck, p.id), broke(p), at ? [at.t.phase, at.q] : my ? [my.t.phase, my.t.turn, my.t.level, my.t.pot, my.q] : [q.phase, q.by, bets(p)]]);
    if (key !== drawn) { drawn = key; row.replaceChildren(...build(p, at, my).flat(2).filter(Boolean)); }
    const until = open === 'slots' || (open === 'race' && q.phase === 'run') ? 0 : q.until, left = Math.max(0, Math.ceil(until - mirror.t)), text = until && left ? `${left} sn` : '';
    if (clock.textContent !== text) clock.textContent = text;
  }

  return {
    panel, show, act, second, space, digit, leave,
    get busy() { return !panel.hidden; },
    walk(on) { walking = on; if (!on) free = true; else if (free) open = null; }, // yürüyen masadan kalkar
    tip(p) { const near = Object.keys(STANDS).find((k) => STANDS[k].near(p)); return broke(p) ? EMPTY : RULES[near] ?? 'Masalara ve makinelere yanaş, E ile oyna. 21 ve poker için tabureye otur'; },
  };
}
