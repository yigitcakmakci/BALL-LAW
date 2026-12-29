// Paşanın önü: harita üstünde emir çizmek, zarfı mühürlemek, mektuplaşmak ve açılışı izlemek. Oyun da örnek sayfa da bunu kullanır.
import { GOLD, Table, decreeAt, fightAt, fought } from './view.js';
import { DIVAN_WHAT, LETTERS, ORDERS, YIELD } from './rules.js';
import { marching } from './council.js';
import { h } from '../dom.js';
const { max, min, ceil, hypot } = Math;
const SEASONS = ['İlkbahar', 'Yaz', 'Sonbahar', 'Kış', 'İkinci bahar'];
const put = (el, text) => { if (el.textContent !== text) el.textContent = text; };
const NONE = { lands: [], pashas: [], letters: [], orders: [], seen: [], script: null, phase: 'bekle' };

// app: { send(mesaj), noise(ad, güç), law(yasa), pad(): göstergelerin yeri, live(): emir verilebilir mi }
export function createDesk(root, app) {
  const canvas = root.querySelector('canvas'), table = new Table(canvas);
  let state = NONE, crew = [], got = 0, draft = [], pick = null, hover = null, hoverPasha = null, aim = null, down = null, pointer = null, ask = null, card = null;
  let marks = [], told = '', said = 0, rows = '', post = '', beat = 9, opened = 0, lastLetter = 0;
  const did = { ordered: false, wrote: false, pressed: false, all: false }; // ipuçları için

  // --- göstergeler ---
  const clock = h('b', { class: 'dv-sure' }), when = h('span', { class: 'dv-vakit' }), slots = h('ol', { class: 'dv-emirler', 'aria-label': 'Emirlerin' }), note = h('p', { class: 'dv-not', role: 'status' });
  const seal = h('button', { type: 'button', class: 'dv-muhur', onclick: () => { press(); seal.blur(); } }, h('b', {}, 'Mühürle'), h('kbd', {}, 'Boşluk'));
  const tray = h('section', { class: 'dv-zarf', 'aria-label': 'Zarfın' }, h('div', { class: 'dv-saat' }, clock, when), h('div', { class: 'dv-ic' }, slots, note), seal);
  const mail = h('section', { class: 'dv-posta', 'aria-label': 'Mektuplar', hidden: true }), tip = h('p', { class: 'dv-ipucu', hidden: true }), desk = h('div', { class: 'dv-kart', role: 'dialog', 'aria-label': 'Mektup', hidden: true });
  tray.hidden = true; root.append(tray, mail, tip, desk);

  const left = () => max(0, state.left - (performance.now() - got) / 1000), me = () => state.me ?? -1, writing = () => state.phase === 'emir' && me() >= 0 && app.live();
  const mine = () => state.pashas[me()], sealed = () => !!mine()?.sealed, has = (k) => !!mine()?.state.includes(k), allowance = () => (has('lame') ? 1 : ORDERS + (has('swift') ? 1 : 0));
  const land = (i) => table.map.lands[i], nameOf = (p) => (p === me() ? 'Sen' : crew[p]?.name ?? '?');
  const called = (i) => { const l = land(i), o = state.lands[i][0]; return l.kind === 'home' ? (i === me() ? 'Kalen' : `${crew[i].name}: Kale`) : o === me() || o === null ? l.name : l.name; };
  const borders = (a, b) => state.lands.some(([o], i) => o === a && land(i).near.some((j) => state.lands[j][0] === b));
  function tell(text, s = 3) { told = text; said = performance.now() + s * 1000; put(note, text); }

  // --- emirler ---
  function push() { app.send({ t: 'd', k: 'emir', list: draft }); rows = ''; }
  function add(from, to) {
    const same = draft.find((o) => o.from === from && o.to === to), twins = draft.filter((o) => o.from === from).length;
    if (same) { if (twins < 2) same.all = !same.all; did.all = true; return push(); }
    if (twins > 1) return tell('Bir topraktan en çok iki kol çıkar.');
    if (draft.length >= allowance()) return tell(allowance() === 1 ? 'Bu divanda tek emrin var.' : 'Bütün emirlerini verdin. Birini silersen yer açılır.');
    draft.push({ from, to, all: false, help: false }); did.ordered = true; app.noise('pen'); push();
  }
  function drop(i) { draft.splice(i, 1); app.noise('dv-kagit', 0.6); push(); }
  function press() {
    if (!writing()) return;
    if (!sealed() && !draft.length && !press.sure) { press.sure = true; return tell('Hiç emir vermedin. Yine de mühürlemek için bir daha bas.', 4); }
    press.sure = false; app.send({ t: 'd', k: 'muhur', on: !sealed() }); did.pressed = true; pick = aim = null;
  }

  // --- mektup kartı ---
  function closeCard() { card = null; desk.hidden = true; }
  function openCard(p) {
    if (!writing() || p === me()) return closeCard();
    ask = null; pick = null; card = { to: p }; drawCard(); app.noise('dv-kagit');
    const s = table.seats[p], w = 268, H = desk.offsetHeight; desk.style.left = `${max(8, min(table.w - w - 8, s.x + (s.x > table.cx ? -w - table.r * 1.6 : table.r * 1.6)))}px`; desk.style.top = `${max(8, min(table.h - H - 120, s.y - H / 2))}px`;
  }
  function drawCard() {
    const p = card.to, q = state.pashas[p], none = mine().sent >= LETTERS, near = borders(me(), p), out = none ? 'Mektubun kalmadı' : '';
    const row = (title, text, why, act) => h('button', { type: 'button', disabled: !!why, onclick: act }, h('b', {}, title), h('small', {}, why || text));
    const field = h('input', { type: 'text', maxlength: 70, placeholder: 'Kendi sözlerinle yaz', 'aria-label': 'Mektubun', disabled: none, onkeydown: (e) => { e.stopPropagation(); if (e.key === 'Enter') go(); if (e.key === 'Escape') closeCard(); } });
    const go = () => { const text = field.value.trim(); if (text) { write({ to: p, kind: 'yazi', text }); closeCard(); } };
    desk.replaceChildren(h('header', {}, h('i', { style: { '--c': crew[p].hex } }), h('b', {}, crew[p].name), h('button', { type: 'button', class: 'dv-kapat', 'aria-label': 'Kapat', onclick: closeCard }, '×')),
      h('p', {}, q.broke ? `Bu maçta ${q.broke} kez sözünden döndü.` : 'Şimdiye kadar sözünden dönmedi.'),
      row('Söz ver', 'Bu divanda toprağına yürümem.', out || (state.promise !== null ? 'Bu divanki sözünü verdin' : !near && 'Sınırınız yok'), () => { write({ to: p, kind: 'soz' }); closeCard(); }),
      row('Söz iste', 'Toprağıma yürümeyeceğine söz versin.', out || (!near && 'Sınırınız yok'), () => { write({ to: p, kind: 'iste' }); closeCard(); }),
      row('Hedef göster', 'Bir toprağı işaret et.', out, () => { ask = { to: p }; closeCard(); tell(`${crew[p].name} için bir toprak seç.`, 20); }),
      h('div', { class: 'dv-yaz' }, field, h('button', { type: 'button', disabled: none, onclick: go }, 'Yolla')));
    desk.hidden = false;
  }
  function write(m) { app.send({ t: 'd', k: 'mektup', ...m }); did.wrote = true; }
  const texts = new Map(), body = (l) => { if (!texts.has(l.id)) texts.set(l.id, wording(l)); return texts.get(l.id); }; // toprak el değiştirse de mektubun sözü değişmez
  const wording = (l) => {
    if (l.kind === 'yazi') return `“${l.text}”`; if (l.kind === 'soz') return 'Bu divanda toprağına yürümem.'; if (l.kind === 'iste') return 'Bana dokunmayacağına söz ver.';
    const o = state.lands[l.land][0], name = land(l.land).kind === 'home' ? (l.land === l.by ? 'Kalemi' : l.land === l.to ? 'Kaleni' : `${crew[l.land].name}: Kale`) : land(l.land).name;
    return o === l.by ? `Yardım iste: ${name}` : o === l.to ? `Gözünü ayırma: ${name}` : `Birlikte yürüyelim: ${name}`;
  };
  function drawMail() {
    const list = state.letters.filter((l) => l.kind), key = JSON.stringify([list.map((l) => l.id), state.promise, sealed(), state.phase, mine()?.sent]); if (post === key) return; post = key;
    mail.hidden = me() < 0 || state.phase === 'bekle';
    const spare = me() >= 0 ? LETTERS - mine().sent : 0;
    mail.replaceChildren(h('h2', {}, 'Mektuplar', h('small', {}, state.phase !== 'emir' ? '' : spare ? `${spare} hakkın var` : 'hakkın bitti')),
      ...(list.length ? [...list].reverse().slice(0, 6).map((l) => {
        const other = l.by === me() ? l.to : l.by, can = writing() && l.to === me() && (l.kind === 'iste' || l.kind === 'soz') && state.promise === null && spare > 0 && borders(me(), l.by);
        return h('article', { class: l.by === me() ? 'giden' : l.to === me() ? 'gelen' : 'acik', style: { '--c': crew[l.by].hex }, onpointerenter: () => { if (l.land !== null) hover = l.land; }, onpointerleave: () => { hover = null; } },
          h('b', {}, l.by === me() ? `Sen, ${crew[other].name} için` : l.to === me() ? crew[l.by].name : `${crew[l.by].name}, ${crew[l.to].name} için`), h('p', {}, body(l)), can && h('button', { type: 'button', onclick: () => write({ to: l.by, kind: 'soz' }) }, l.kind === 'iste' ? 'Söz ver' : 'Sen de söz ver'));
      }) : [h('p', { class: 'dv-bos' }, me() < 0 ? 'İzliyorsun.' : 'Yazmak için bir paşaya tıkla.')]));
  }

  // --- zarfın içi ---
  function drawTray() {
    const emir = state.phase === 'emir', sec = ceil(left()); tray.classList.toggle('muhurlu', sealed()); tray.classList.toggle('acik', !emir); tray.hidden = state.phase === 'bekle';
    put(clock, emir ? String(sec) : ''); clock.classList.toggle('acil', emir && sec <= 8); put(when, `${SEASONS[(state.season - 1) % 5] ?? ''} ${state.sitting}. divan`);
    if (emir && sec !== beat) { beat = sec; if (sec <= 5 && sec > 0 && !sealed() && me() >= 0) app.noise('last', 0.7); }
    seal.hidden = !emir || me() < 0; put(seal.firstChild, sealed() ? 'Mührü kır' : 'Mühürle'); seal.disabled = !app.live();
    const men = marching((i) => state.lands[i][1], draft), key = JSON.stringify([draft, men, sealed(), emir, allowance(), state.stamp && state.lands.map((l) => l[0])]);
    if (rows !== key) {
      rows = key;
      slots.replaceChildren(...(emir && me() >= 0 ? Array.from({ length: max(allowance(), draft.length) }, (_, i) => {
        const o = draft[i]; if (!o) return h('li', { class: 'bos' }, `${i + 1}. emir`);
        const foe = state.lands[o.to][0] !== null && state.lands[o.to][0] !== me(), twins = draft.filter((q) => q.from === o.from).length > 1, off = sealed();
        return h('li', { style: { '--c': crew[me()].hex } }, h('span', {}, `${called(o.from)} → ${called(o.to)}`),
          h('div', {}, h('button', { type: 'button', disabled: off || twins, title: 'Yarısı ya da hepsi', onclick: () => { o.all = !o.all; did.all = true; push(); } }, `${men[i]} asker`, h('small', {}, twins ? 'yarısı' : o.all ? 'hepsi' : 'yarısı')),
            foe && h('button', { type: 'button', class: o.help ? 'yardim' : 'al', disabled: off, title: 'Saldır ya da savunmasına katıl', onclick: () => { o.help = !o.help; push(); } }, o.help ? 'Yardım et' : 'Al'),
            !off && h('button', { type: 'button', class: 'dv-sil', 'aria-label': 'Emri sil', onclick: () => drop(i) }, '×')));
      }) : []));
    }
    if (performance.now() > said) { const text = rest(); if (told !== text) { told = text; put(note, text); } }
  }
  const LOSS = { lame: 'Bu divanda tek emrin var.', swift: 'Bu divanda dört emrin var.', gate: 'Bu divanda kalenin suru yok.', open: 'Zarfın açık, emirlerini herkes görüyor.', read: 'Mektuplarını herkes okuyor.', stray: 'Bir ordun yolunu şaşıracak.', spy: 'Sağındakinin zarfını görüyorsun.' };
  function rest() {
    if (state.phase !== 'emir') return told; // açılışta son söylenen kalır
    if (me() < 0) return 'İzliyorsun. Boş koltuk olursa sıradaki mevsimde oturursun.';
    if (sealed()) return `Zarfın mühürlü. Beklenen: ${state.pashas.filter((p) => !p.sealed).length}`;
    const own = mine().state.map((k) => LOSS[k]).filter(Boolean); if (own.length) return own.join(' ');
    return !draft.length ? 'Kendi toprağından komşusuna ok çek.' : '';
  }
  // Dar ekranda masa yukarı, mektuplar zarfın üstüne gelir
  let room = null, roomAt = 0;
  function pad(now) {
    if (room && now - roomAt < 400 && !tray.hidden) return room; roomAt = now; const p = app.pad();
    return (room = root.clientWidth > 760 ? p : { l: 34, r: 34, t: p.t + 40, b: min(root.clientHeight * 0.56, tray.hidden ? 170 : root.clientHeight - (mail.hidden ? tray.offsetTop : mail.offsetTop) + 6) }); // zarf henüz yerleşmediyse ölçü taşabilir
  }
  function drawTip() {
    const i = down?.moved || card ? null : hover; tip.hidden = i === null || !pointer || state.phase !== 'emir'; if (tip.hidden) return;
    const [owner, men] = state.lands[i], l = land(i), gold = YIELD[l.kind] ?? YIELD.land;
    const text = `${l.kind === 'home' ? 'Kale' : l.name}. ${owner === null ? 'Sahipsiz' : owner === me() ? 'Senin' : crew[owner].name}, ${men} asker. Divan başına ${gold} altın.${l.kind === 'home' && i !== me() ? ' Alınmaz, yağmalanır.' : ''}`;
    put(tip, text); tip.style.left = `${min(table.w - 250, pointer[0] + 16)}px`; tip.style.top = `${max(6, pointer[1] - 46)}px`;
  }

  // --- fare ve tuşlar ---
  const spot = (e) => { const r = canvas.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  const under = (p) => { hoverPasha = table.pashaAt(p); hover = hoverPasha === null ? table.landAt(p) : null; };
  canvas.addEventListener('pointerdown', (e) => {
    pointer = spot(e); under(pointer); if (card) closeCard();
    if (!writing() || e.button) { if (e.button === 2) { pick = ask = null; } return; }
    if (ask) { if (hover !== null) { write({ to: ask.to, kind: 'hedef', land: hover }); ask = null; said = 0; } return; }
    if (hoverPasha !== null) return openCard(hoverPasha);
    if (sealed()) { if (hover !== null) tell('Zarfın mühürlü. Değiştirmek için mührü kır.'); return; }
    const c = table.chipAt(draft, pointer); if (c >= 0) { const o = draft[c]; return add(o.from, o.to); }
    if (hover === null) { pick = null; return; }
    if (pick !== null && hover !== pick && land(pick).near.includes(hover)) { add(pick, hover); pick = null; return; }
    if (state.lands[hover][0] !== me()) { pick = null; return tell('Emir kendi toprağından çıkar.'); }
    if (!state.lands[hover][1]) { pick = null; return tell('Bu toprakta asker yok.'); }
    down = { at: pointer, from: hover, again: pick === hover, moved: false }; pick = hover; try { canvas.setPointerCapture(e.pointerId); } catch { /* parmak kalktı */ }
  });
  canvas.addEventListener('pointermove', (e) => {
    pointer = spot(e); under(pointer);
    if (down && (down.moved || hypot(pointer[0] - down.at[0], pointer[1] - down.at[1]) > 14)) { down.moved = true; aim = pointer; }
    canvas.style.cursor = writing() && (hoverPasha !== null && hoverPasha !== me() || ask || (hover !== null && !sealed() && (state.lands[hover]?.[0] === me() || (pick !== null && land(pick).near.includes(hover))))) ? 'pointer' : '';
  });
  canvas.addEventListener('pointerup', () => { if (!down) return; const d = down; down = aim = null; if (d.moved) { pick = null; if (hover !== null && writing() && hover !== d.from) { if (land(d.from).near.includes(hover)) add(d.from, hover); else tell('Yalnız komşu toprağa yürünür.'); } } else if (d.again) pick = null; });
  canvas.addEventListener('pointercancel', () => { down = aim = null; }); canvas.addEventListener('pointerleave', () => { if (!down) { pointer = hover = hoverPasha = null; } });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  addEventListener('keydown', (e) => {
    if (!writing() || e.repeat || e.ctrlKey || e.altKey || e.metaKey || e.target.closest?.('input, textarea') || document.querySelector(':popover-open')) return;
    if (e.code === 'Escape' && (card || ask || pick !== null)) { e.preventDefault(); closeCard(); ask = pick = aim = down = null; said = 0; }
    if (e.code === 'Space' && !e.target.closest?.('button')) { e.preventDefault(); press(); }
    if (e.code === 'Backspace' && draft.length && !sealed()) drop(draft.length - 1);
  });

  // --- açılışın sesleri ve yazıları ---
  function plan() {
    const s = state.script, b = s.beats, k = (i) => table.mid[i], seat = (p) => table.seats[p], out = [];
    const at = (t, fn) => out.push([t, fn]);
    at(0.1, () => { app.noise('dv-mum'); tell('Zarflar açıldı.', 1.4); });
    if (s.orders.length) at(0.5, () => app.noise('dv-kagit'));
    const broken = s.oaths.filter((o) => !o.kept); broken.forEach((o, i) => at(b.soz[0] + 0.45 + i * 0.6, () => { app.noise('dv-damga'); tell(o.by === me() ? `Sözünden döndün. Kanan: ${crew[o.to].name}.` : `${crew[o.by].name} sözünden döndü. Kanan: ${o.to === me() ? 'sen' : crew[o.to].name}.`, 3.2); }));
    if (s.oaths.some((o) => o.kept)) at(b.soz[0] + 0.3, () => { app.noise('buy', 0.6); if (!broken.length) tell('Tutulan söz iki tarafa da 1 altın getirdi.', 2); });
    if (s.orders.length) for (let q = 0; q < 4; q++) at(b.yol[0] + q * 0.38, () => app.noise('march', 0.7));
    for (const x of s.clashes) at(b.yol[0] + b.yol[1] * 0.46, () => { app.noise('slam'); const o = s.orders[x.a], [px, py] = table.curve(o.from, o.to).at(0.47); table.pop(px, py - 14, 'Yolda çarpıştılar', '#ffd9a0', 17); });
    fought(s).forEach((x, i) => at(fightAt(b, i), () => {
      const [px, py] = k(x.land), who = x.by === null || x.by === undefined ? '' : nameOf(x.by), what = land(x.land).name; table.puff(x.land, x.kind !== 'tuttu'); app.noise(x.kind === 'tuttu' ? 'clang' : 'slam', 0.9);
      if (x.kind === 'aldi') { table.pop(px, py - 34 * table.k, x.caught ? 'Gafil avlandı' : 'Alındı', '#fff', 19); if (land(x.land).kind === 'crown') { app.noise('mehter'); tell(`Payitaht artık ${x.by === me() ? 'senin' : `${who} elinde`}.`, 3); } else if (x.owner === me()) tell(`${what} elinden gitti. Alan: ${who}.`, 2.6); else if (x.by === me()) tell(`${what} senin.`, 2.6); }
      if (x.kind === 'yagma') { table.pop(px, py - 34 * table.k, x.loot ? `Yağma: ${x.loot} altın` : 'Yağmalandı', '#ffd9a0', 19); if (x.loot) { table.coins(k(x.land), [seat(x.by).x, seat(x.by).y], x.loot); app.noise('sell'); } if (x.owner === me()) tell(`Kalen yağmalandı. Alan: ${who}.`, 2.6); }
      if (x.kind === 'tuttu') table.pop(px, py - 34 * table.k, 'Püskürtüldü', '#cfe3ff', 19); if (x.kind === 'denk') table.pop(px, py - 34 * table.k, 'Denk geldiler', '#e8dcc0', 18);
    }));
    s.decrees.forEach((d, i) => at(decreeAt(b, i), () => { const q = seat(d.p); app.law(d.rule, d.depth); app.noise('chain', d.depth); table.pop(q.x, q.y - table.r * 1.7, DIVAN_WHAT[d.what].shout, '#ffd84d', 19, 1.7); if (d.set.length) table.puff(d.set[0][0]); if (d.coins.length > 1) { const [a, z] = [d.p, d.to]; table.coins([seat(a).x, seat(a).y], [seat(z).x, seat(z).y], 2); } }));
    at(b.hasat[0] + 0.1, () => { s.end.forEach((l, i) => { if (l.owner !== null) table.coins(k(i), [seat(l.owner).x, seat(l.owner).y], YIELD[land(i).kind] ?? YIELD.land); }); app.noise('buy'); });
    at(b.hasat[0] + 0.75, () => { s.income.forEach((n, p) => table.pop(seat(p).x, seat(p).y - table.r * 1.6, `+${n}`, GOLD, 22, 1.2)); app.noise('sell', 0.7); });
    return out.sort((a, z) => a[0] - z[0]);
  }

  return {
    table, clue: () => (me() < 0 || state.phase !== 'emir' ? null : { ...did, orders: draft.length, asked: state.letters.some((l) => l.to === me() && l.kind === 'iste') && state.promise === null, given: state.letters.some((l) => l.to === me() && l.kind === 'soz'), sealed: sealed(), left: left(), season: state.season, sitting: state.sitting }),
    get state() { return state; }, get draft() { return draft; }, left,
    // Sunucudan gelen masa
    sync(view, who) {
      const was = state, fresh = was.season !== view.season || was.sitting !== view.sitting || was.phase !== view.phase; state = view; crew = who; got = performance.now();
      if (fresh) { pick = aim = ask = down = null; closeCard(); rows = post = ''; press.sure = false; if (view.phase === 'emir') { said = 0; table.pops = []; opened = 0; if (was.phase !== 'bekle' || view.sitting === 1) app.noise('dv-kagit'); } }
      if (fresh || view.pashas[view.me]?.sealed || !writing()) draft = view.orders.map((o) => ({ ...o }));
      if (view.phase === 'acilis' && opened !== view.script.id) { opened = view.script.id; const t = view.total - view.left; marks = plan.call(null).filter(([at]) => at > t - 0.7); }
      if (view.phase !== 'acilis') marks = []; else if (fresh) { told = ''; put(note, ''); }
      for (const l of view.letters) if (l.id > lastLetter) { lastLetter = l.id; if (!fresh || view.total - view.left > 1) { table.letter(l.by, l.to); if (l.to === view.me) app.noise('delivered', 0.8); else app.noise('dv-kagit', 0.35); } }
      view.pashas.forEach((p, i) => { if (!fresh && p.sealed && !was.pashas[i]?.sealed) app.noise('dv-muhur', i === view.me ? 1 : 0.45); });
      if (card) { if (writing()) drawCard(); else closeCard(); }
    },
    rename(who) { if (JSON.stringify(who) !== JSON.stringify(crew)) { crew = who; rows = post = ''; } }, // birinin yerine bot geçti ya da yeni biri oturdu
    draw(now, dt) {
      if (state.phase === 'bekle' && !state.lands.length) return;
      table.layout(root.clientWidth, root.clientHeight, min(2, devicePixelRatio || 1), pad(now), state);
      if (marks.length === 0 && state.phase === 'acilis' && !opened) opened = state.script.id;
      const t = state.total - left(); while (marks.length && marks[0][0] <= t) marks.shift()[1]();
      table.draw({ state: { ...state, left: left() }, crew, now, dt, hover: state.phase === 'emir' ? hover : null, pick, draft, aim, ask, pointer, hoverPasha: writing() ? hoverPasha : null });
      drawTray(); drawMail(); drawTip();
    },
    reset() { state = NONE; draft = []; marks = []; opened = lastLetter = 0; pick = hover = aim = ask = down = null; rows = post = ''; texts.clear(); closeCard(); table.clear(); tray.hidden = mail.hidden = tip.hidden = true; },
    busy: () => !!(card || ask || pick !== null),
  };
}
