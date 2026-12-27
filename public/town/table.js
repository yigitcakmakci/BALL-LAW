// Masa ekranı: 21'e oturunca ya da ruletin başında E'ye basınca açılır. Üstte masanın ayrıntılı hâli (felt.js),
// altta fiş seçimi ve tuşlar. Kararları sunucu uygular (server/casino.js).
import { h } from '../dom.js';
import { HOUSE_LAWS, SCREEN, STAKES, atWheel, chipsOf, seatOf, spotAt, staked } from './luck.js';

const label = (s) => (s < 0 ? 'Hepsi' : String(s));

// app: { send(m), mirror, view, me() }
export function createTable({ send, mirror, view, me }) {
  const board = h('canvas', { 'aria-hidden': 'true' }), row = h('div', { class: 'acts' }), panel = h('section', { id: 'luck', 'aria-label': 'Oyun masası', hidden: true }, board, row), ctx = board.getContext('2d');
  let open = false, walking = false, free = true; // open: rulet ekranı açık; free: açılırken basılı kalan yürüme tuşu bırakıldı
  let stake = 10, hover = -1, drawn = '', clock = null;
  const spot = () => { const p = me(), s = p?.seat >= 2 ? seatOf(p.seat) : null, t = s && mirror.luck.tables[s.table]; return s && { t, k: s.table, q: t.seats[s.n], p, pick: t.pick?.id === p.id ? t.pick : null }; }; // pick: yasayı ben seçiyorum
  const play = (what, more = {}) => send({ t: 'luck', do: what, ...more });
  const press = (key, text, go, { off = false, on = false, kind = '' } = {}) => h('button', { type: 'button', tabindex: -1, class: kind, disabled: off, 'aria-pressed': on ? 'true' : null, onpointerdown: (e) => { e.preventDefault(); go(); } }, h('kbd', {}, key), text);
  const broke = (p) => chipsOf(mirror.luck, p.id) < STAKES[0] && !staked(mirror.luck, p.id);

  // --- tuşlar --------------------------------------------------------------------------------

  function choose(s) { stake = s; const at = spot(); if (at?.t.phase === 'bet' && !at.pick) play('bet', { sum: s }); } // 21'de fiş seçmek koymaktır
  // E: masaya geç, kart çek, fişi koy. Bir işe yaradıysa true
  function act() {
    const at = spot();
    if (at) { if (at.t.phase === 'bet' && !at.q?.stake && !at.pick) play('bet', { sum: stake }); else if (at.t.phase === 'play') play('hit'); return true; }
    if (open) { open = false; return true; }
    if (mirror.offer(me())?.kind !== 'wheel') return false;
    open = true; free = !walking; hover = -1;
    return true;
  }
  function second() { if (spot()) play('double'); else if (open) play('back'); }
  function space() { if (!open) return false; play('spin'); return true; } // 21'de boşluk sunucuya gider, orada durdurur
  function leave() { const at = spot(); if (at) play('rise'); else if (!open) return false; open = false; return true; }
  function digit(n) {
    const at = spot(), pick = at?.pick;
    if (!at && !open) return false;
    if (pick) { if (pick.list[n - 1]) play('law', { law: pick.list[n - 1] }); } else if (STAKES[n - 1] !== undefined) choose(STAKES[n - 1]);
    return true;
  }
  const under = (e) => { const r = board.getBoundingClientRect(); return open ? spotAt(((e.clientX - r.left) / r.width) * SCREEN[0], ((e.clientY - r.top) / r.height) * SCREEN[1]) : -1; };
  board.addEventListener('pointermove', (e) => { hover = under(e); });
  board.addEventListener('pointerleave', () => { hover = -1; });
  board.addEventListener('pointerdown', (e) => { e.preventDefault(); const n = under(e); if (n >= 0) play('bet', { n, sum: stake }); if (e.pointerType !== 'mouse') hover = -1; });

  // --- görünüş ---------------------------------------------------------------------------------

  const chips = (have, off) => [h('p', { class: 'purse' }, 'Fişin', h('strong', {}, String(have))), STAKES.map((s, i) => press(String(i + 1), label(s), () => choose(s), { on: s === stake, off: off || have < 1 }))];
  const say = (text) => h('p', { class: 'title' }, text), up = (off = false) => press('Esc', 'Kalk', leave, { off });
  function build(p, at) {
    const have = chipsOf(mirror.luck, p.id), { wheel } = mirror.luck;
    clock = h('span', { class: 'clock' });
    if (at?.pick) return [say('En çok sen kaybettin, yeni elin yasasını seç'), at.pick.list.map((l, i) => press(String(i + 1), HOUSE_LAWS[l], () => play('law', { law: l })))];
    if (broke(p) && (!at || at.t.phase === 'bet')) return [say('Fişin bitti. Tezgâha git, hancıdan veresiye al'), up()];
    if (!at) { const off = wheel.phase !== 'open', none = off || !wheel.bets.some((b) => b.id === p.id); return [chips(have, off), press('Q', 'Geri al', second, { off: none }), press('Boşluk', 'Topu attır', space, { off: none, kind: 'main' }), up(), clock]; }
    const { t, q } = at;
    if (t.phase === 'bet') return [chips(have + (q?.stake ?? 0)), press('E', q?.stake ? `Ortada ${q.stake}` : `${label(stake)} koy`, act, { off: !!q?.stake || have < 1, kind: 'main' }), up(), clock];
    if (t.phase === 'play' && q?.state === 'play') return [press('E', 'Kart', act, { kind: 'main' }), press('Boşluk', 'Dur', () => send({ t: 'dash' })), press('Q', 'İkiye katla', second, { off: q.cards.length !== 2 || have < q.stake }), clock];
    const text = !q?.stake ? 'Bu el sensiz başladı, sonrakini bekle' : t.phase === 'pay' ? (q.won > 0 ? `${q.won} fiş kazandın` : q.won < 0 ? `${-q.won} fiş gitti` : 'Berabere, fişin geri geldi') : q.state === 'bust' ? 'Battın' : t.phase === 'deal' ? 'Kartlar dağıtılıyor' : t.phase === 'house' ? 'Kasa çekiyor' : 'Ötekiler karar veriyor';
    return [say(text), !q?.stake && up()];
  }

  // Her karede: ekran açılacaksa açar, masayı çizer. Düğmeler yalnızca içerikleri değişince yeniden kurulur
  function show(p, now) {
    const here = p?.alive && !p.fly, at = here ? spot() : null, { luck } = mirror, { wheel } = luck;
    if (open && (!here || at || !atWheel(p))) open = false;
    const on = !!at || open;
    if (panel.hidden === on) { panel.hidden = !on; drawn = ''; document.body.classList.toggle('gaming', on); }
    view.lean = on ? panel.offsetHeight / innerHeight : 0;
    if (!on) return;
    const wide = Math.round(board.clientWidth * Math.min(devicePixelRatio || 1, 2)), tall = Math.round((wide * SCREEN[1]) / SCREEN[0]);
    if (board.width !== wide || board.height !== tall) { board.width = wide; board.height = tall; }
    ctx.setTransform(wide / SCREEN[0], 0, 0, wide / SCREEN[0], 0, 0); ctx.clearRect(0, 0, ...SCREEN);
    if (at) view.felt.cards(ctx, now, mirror, at.k, p.id); else view.felt.roulette(ctx, now, mirror, hover);
    board.style.cursor = !at && hover >= 0 && wheel.phase === 'open' ? 'pointer' : '';
    const key = JSON.stringify([stake, chipsOf(luck, p.id), broke(p), at ? [at.t.phase, at.pick, at.q] : [wheel.phase, wheel.bets.some((b) => b.id === p.id)]]);
    if (key !== drawn) { drawn = key; row.replaceChildren(...build(p, at).flat(2).filter(Boolean)); }
    const until = at ? at.t.until : wheel.until, left = Math.max(0, Math.ceil(until - mirror.t)), text = until && left ? `${left} sn` : '';
    if (clock.textContent !== text) clock.textContent = text;
  }

  return {
    panel, show, act, second, space, digit, leave,
    get busy() { return !panel.hidden; },
    walk(on) { walking = on; if (!on) free = true; else if (free) open = false; }, // yürüyen masadan kalkar
    tip: (p) => (broke(p) ? 'Fişin bitti. Tezgâha git, hancıdan veresiye al' : 'Rulet için masaya yanaş, 21 için tabureye otur'),
  };
}
