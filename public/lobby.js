// Giriş ekranı ve lobi. Bütün modların düzeni aynıdır, görünümü değişir (screens.css).
import { from } from './parti/about.js';
import { COLORS, MAX_PLAYERS } from './shared.js';
import { KINDS, MODES, gamesOf, lawless, playable, scopeOf } from './modes.js';
import { SHAPES } from './shapes.js';
import { h } from './dom.js';
import { poster, ring, token } from './art/lobby.js';
import { scene } from './art/cards.js';
import { DECKS, LEAST as DECK_LEAST, nameOf, spare } from './deck.js';
import { play } from './sound.js';
import { keep, onAdopt } from './prefs.js';
import { EVENING_RULE, ballots, eveningBar, mayName, onField, pointsNote, standings, turnLine, underway, votersOf } from './evening.js';

const $ = (id) => document.getElementById(id), HINT = { klasik: 'Rakibini mühürden aşağı it', pvp: 'İki takım, silah ve para', emanet: 'Tik tak eden çantayı karşı yarıya at', hasimlar: 'Gizli hedefini bul, avcını sez', ferman: 'Ordunu kur, emri ulakla yolla', hisar: 'Hepiniz aynı kalede, sabaha kadar', ...from('hint'), divan: 'Söz ver, zarfını mühürle, kime güveneceğini seç', durak: 'Yolcunu kap, son durağa ilk var', derbi: 'Hakemi kolla, golü at', yol: 'Sonuncu yola kalıcı parça koyar', cevirme: 'Biriniz zabıta, yolcunu zamanında çöktür' };
const CALL = { klasik: "SUMO'ya", pvp: "PvP Arena'ya", emanet: "EMANET'e", hasimlar: "HASIMLAR'a", ferman: "FERMAN'a", hisar: "HİSAR NÖBETİ'ne", divan: "DİVAN'a", durak: "SON DURAK'a", derbi: "GECE DERBİSİ'ne", yol: "YOL ÇALIŞMASI'na", cevirme: "ÇEVİRME'ye", ...from('call') };
const FROM = { parti: 'Partiden', pvp: "PvP'den", strateji: 'Stratejiden', yaris: 'Yarıştan', spor: 'Spordan' };
const PATHS = { dogrudan: ['doğrudan', 'Doğrudan bağlı'], tunel: ['tünelden', 'Tünelden bağlı'] };
// Tek satırlık tarif. [tuşlar, ne yapar]; phone: dokunmatik ekranda
const KEYS = {
  ...from('keys'),
  klasik: { desk: [[['W', 'A', 'S', 'D'], 'Hareket'], [['Boşluk'], 'Atıl'], [[], 'İlk düşen, oyuna yasa yazar']], phone: [[['Sol altı sürükle'], 'Hareket'], [['Sağ alttaki tuş'], 'Atıl']] },
  pvp: { desk: [[['W', 'A', 'S', 'D'], 'Hareket'], [['Sol tuş'], 'Ateş'], [['R'], 'Şarjör'], [['3', '4', '5'], 'Bombalar'], [['Boşluk'], 'Atıl'], [['F'], 'Takıma işaret']], phone: [[['Sol altı sürükle'], 'Hareket'], [['Sağ altı sürükle'], 'Nişan ve ateş']] },
  emanet: { desk: [[['W', 'A', 'S', 'D'], 'Hareket'], [['Sol tuş'], 'Ateş'], [['Sağ tuş'], 'Çantayı at'], [['Boşluk'], 'Atıl, çarptığın çantayı düşürür'], [['F'], 'Takıma işaret']], phone: [[['Sol altı sürükle'], 'Hareket'], [['Sağ altı sürükle'], 'Nişan ve ateş'], [['At tuşu'], 'Çantayı at']] },
  hasimlar: { desk: [[['W', 'A', 'S', 'D'], 'Hareket'], [['Sol tuş'], 'Ateş'], [['Sağ tuş'], 'Bomba at'], [['Boşluk'], 'Atıl'], [['R'], 'Doldur']], phone: [[['Sol altı sürükle'], 'Hareket'], [['Sağ altı sürükle'], 'Nişan ve ateş'], [['Bomba tuşu'], 'Bomba at']] },
  ferman: { desk: [[['Karta tıkla'], 'Asker kur'], [['Sürükle'], 'Yol çiz, emir ver'], [['F'], 'Takıma işaret'], [[], 'Ortadaki mührü 35 saniye tutan kazanır']] },
  hisar: { desk: [[['Sürükle'], 'Bölüğü yolla'], [['1', '2', '3', '4'], 'Bölük seç'], [['E'], 'Kapı'], [['Boşluk'], 'Zift dök'], [['F'], 'Yardım çağır']], phone: [[['Sürükle'], 'Bölüğü yolla'], [['Sağ alttakiler'], 'Kapı, zift, yardım']] },
  divan: { desk: [[['Sürükle'], 'Toprağından komşusuna emir'], [['Paşaya tıkla'], 'Mektup yaz'], [['Boşluk'], 'Zarfı mühürle'], [[], 'Mevsimde en az kazanan yasa yazar']], phone: [[['Toprağa, sonra komşusuna dokun'], 'Emir'], [['Paşaya dokun'], 'Mektup']] },
  durak: { phone: [[['Sol altı sürükle'], 'Direksiyon, aşağısı fren'], [['Sağ alttaki tuş'], 'Gaza aban']] },
  yol: { phone: [[['Sol altı sürükle'], 'Direksiyon, aşağısı fren'], [['Sağ alttaki tuş'], 'Kova']] },
  cevirme: { phone: [[['Sol altı sürükle'], 'Direksiyon, aşağısı fren'], [['Sağ alttaki tuş'], 'Çöktür ya da çevirme kur']] },
  derbi: { desk: [[['W', 'A', 'S', 'D'], 'Koş'], [['Sol tuş'], 'Kısa: pas, basılı: şut'], [['Boşluk'], 'Fareye doğru kay'], [['E'], 'Meşale'], [['V'], "VAR'a git"], [['F'], 'Takıma işaret']], phone: [[['Sol altı sürükle'], 'Koş'], [['Sahaya dokun'], 'Pas, basılı tut: şut'], [['Sağ alttaki tuş'], 'Kay']] },
};
const RULES = [
  ['Hareket', 'WASD ya da ok tuşları', 'Sol altı sürükle'], ['Atıl', 'Boşluk tuşu', 'Sağ alttaki tuş'],
  ['Puan', 'Son kalan 3, ikinci 1. Sen arenadayken yasan birini düşürürse 1 puan daha.'],
  ['Yasalar', 'Karalanmış yasayı ilk çözen puan alır. Beğenmediğin yasaya maçta bir kez dava açabilirsin.'],
  ['Rüşvet', 'Yasa yazılırken bir karta dokun, yazana puan teklif et.'],
  ['Düşünce', 'Tribünden terlik fırlat, sıradaki düşecek kişiye bahis oyna.'],
];

const ICONS = {
  link: 'M8 12l4-4M6.500 9.500L4 12a3 3 0 0 0 4 4l2.500-2.500M13.500 10.500L16 8a3 3 0 0 0-4-4L9.500 6.500', door: 'M8 3H4v14h4M9 10h8M14 6.500l3.500 3.500-3.500 3.500',
  note: 'M7 15V4l9-2v11M7 15a2.500 2 0 1 1-5 0 2.500 2 0 0 1 5 0zM16 13a2.500 2 0 1 1-5 0 2.500 2 0 0 1 5 0z', book: 'M10 5C8 3 5 3 3 3.500v12C5 15 8 15 10 17c2-2 5-2 7-1.500v-12C15 3 12 3 10 5zM10 5v12',
};
ICONS.card = 'M2.500 5h15v10.500h-15zM5 13c.300-2 3.700-2 4 0M7 9.800a1.300 1.300 0 1 0 0-2.600 1.300 1.300 0 0 0 0 2.600zM12 8.500h3M12 11.500h3';
Object.assign(ICONS, { // oyun türleri; hepsi: torba
  hepsi: 'M7 6.500C3.500 9 2.500 12 3 14.500c.400 2 2 3 4 3h6c2 0 3.600-1 4-3 .500-2.500-.500-5.500-4-8M6.500 6.500h7M7 6.500L5.500 2.500l3 1.200 1.500-1.200 1.500 1.200 3-1.200L13 6.500M8.300 10.500a1.800 1.800 0 1 1 2.500 1.700c-.600.300-.800.600-.800 1.200M10 15.300v.100',
  parti: 'M2.500 12.500a4 4 0 1 0 8 0a4 4 0 1 0-8 0M11.500 7a3.200 3.200 0 1 0 6.400 0a3.200 3.200 0 1 0-6.400 0M12.500 14.500l3 2M6 5L4.500 2.500',
  pvp: 'M10 4.500a5.500 5.500 0 1 0 0 11a5.500 5.500 0 0 0 0-11M10 2v5M10 13v5M2 10h5M13 10h5',
  strateji: 'M4.500 18V2.500M4.500 3.500c4-2 7 2 11.500 0v7.500c-4.500 2-7.500-2-11.500 0',
  yaris: 'M10 2.500a7.500 7.500 0 1 0 0 15a7.500 7.500 0 0 0 0-15M2.800 9h4.700M12.500 9h4.700M10 12v5.500M10 7a2.500 2.500 0 1 0 0 5a2.500 2.500 0 0 0 0-5',
  spor: 'M6 3h8v5a4 4 0 0 1-8 0zM6 4.500H3c0 3 1 4 3.300 4.300M14 4.500h3c0 3-1 4-3.300 4.300M10 12v5M6.500 17h7',
});
const icon = (id) => { const t = document.createElement('template'); t.innerHTML = `<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${ICONS[id]}"/></svg>`; return t.content.firstChild; };
const act = (key, text, id, props) => h('button', { type: 'button', class: 'act', key, ...props }, id && icon(id), text);
export const soundButton = () => act('ses', 'Ses', 'note', { popovertarget: 'tune' });
// [başlık, masaüstü, telefon] satırlarından kural listesi
export const ruleList = (rows) => h('dl', { class: 'how' }, rows.flatMap(([k, desk, phone]) => [h('dt', {}, k), h('dd', phone ? { class: 'desk' } : {}, desk), phone && h('dd', { class: 'phone' }, phone)]));

// Oyunun adı. LAW, kapanabilen parçadır: yasalar kapalıyken ad BALL kalır
export const wordmark = (law = true, props = {}) => h('span', { class: `wordmark${law ? '' : ' bare'}`, role: 'img', 'aria-label': law ? 'BALL-LAW' : 'BALL', ...props }, h('span', {}, 'BALL'), law && [h('i', {}, '-'), h('b', {}, 'LAW')]);
// LAW kapalıyken tarifin yasalı satırları düşer
const LEGAL = ['Yasa', 'Yasalar', 'Rüşvet'];
const lawlessRows = (rows) => rows.filter(([k]) => !LEGAL.includes(k)).map(([k, ...texts]) => [k, ...texts.map((t) => t && lawless(t))]).filter(([, text]) => text);

// app: { room(), me(), send(m), toast(), leave(), create(mode), join(code), redraw(), open(), isLocal, savedName(), account, how, maps, keys, settings: { mod: () => … } }
export function createLobby(app) {
  const { account } = app, savedMode = () => (playable(localStorage.getItem('mod')) ? localStorage.getItem('mod') : 'klasik');
  let mode = savedMode(), scope = 'hepsi'; // kurulacak odada ne oynanacağı
  onAdopt(() => { mode = savedMode(); });
  let call = null; // davet linkindeki oda: { code, card }; card yoksa oda kapanmış
  let manual = false; // link kopyalanamadı, elle seçilecek
  let sure = -1e9; // "Geceyi bitir" ilk ne zaman basıldı; ikinci basış onaydır
  let risky = -1e9; // takımlar dengesizken "Maçı başlat"a ilk ne zaman basıldı

  // Oyun seçimi. İlk bölmede bütün oyunlar torbadadır, bir türe basınca yalnızca onunkiler; maç başlarken içlerinden biri çıkar.
  // Bir oyuna basmak yalnızca onu seçer, yine basmak türünün torbasına döner. pick: { scope } ya da { mode }
  function shelf({ mode: at, scope }, pick, { free = true, key, side } = {}) {
    const all = scope === 'hepsi', kind = scope === 'tek' ? MODES[at].kind : scope, list = scopeOf(kind);
    const tab = (k, name, count, first) => h('button', { type: 'button', class: `kind${k === 'hepsi' ? ' all' : ''}`, key: `tur-${first}`, 'data-kind': k, disabled: !free, 'aria-pressed': String(k === kind), onclick: () => k !== scope && pick({ scope: k }) }, icon(k), h('span', {}, h('b', {}, name), h('small', {}, `${count} oyun`)));
    return h('div', { class: 'games' },
      h('div', { class: 'kinds', role: 'group', 'aria-label': 'Ne oynanacak' }, tab('hepsi', 'Ne çıkarsa', Object.keys(MODES).length, 'hepsi'), Object.entries(KINDS).map(([k, name]) => { const ids = gamesOf(k); return tab(k, name, ids.length, ids[0]); })),
      h('div', { class: `shelf${all ? ' full' : ''}` },
        h('p', { class: 'fate', role: 'status' }, scope === 'tek' ? [h('b', {}, `İlla ${MODES[at].name}`), free ? 'Yalnızca bu oyun açılır. Karta yine basarsan torbaya döner.' : 'Yalnızca bu oyun açılır.'] : [h('b', {}, all ? 'Ne çıkarsa bahtına' : `${FROM[kind]} çıksın`), `${all ? 'Bütün' : `${list.length}`} oyun torbada, içlerinden biri çıkar.${free ? ' Tek bir oyun için kartına bas.' : ''}`]),
        h('div', { class: `plays${free ? '' : ' watch'}`, role: 'group', 'aria-label': all ? 'Bütün oyunlar' : `${KINDS[kind]} oyunları` }, list.map((id) => h('button', { type: 'button', class: 'play', key: `${key}-${id}`, 'data-mode': id, disabled: !free, title: all ? HINT[id] : null, 'aria-pressed': String(scope !== 'tek' || id === at), onclick: () => pick(scope === 'tek' && id === at ? { scope: kind } : { mode: id }) },
          poster(id), h('span', {}, h('b', {}, MODES[id].name), !all && HINT[id])))), side));
  }

  // --- giriş ------------------------------------------------------------------------

  function invited(code) {
    if (call?.code === code) return call.card;
    call = { code, card: undefined };
    fetch(`/oda/${encodeURIComponent(code)}`).then((r) => (r.ok ? r.json() : null)).catch(() => undefined).then((card) => { if (call?.code === code) { call.card = card; if (!app.room()) app.redraw(); } });
  }

  function home(error) {
    const code = (new URLSearchParams(location.search).get('oda') ?? '').toUpperCase().slice(0, 4), card = code ? invited(code) : null, dead = code && card === null;
    const asking = account.way !== 'misafir', invites = code && !dead; // asking: önce giriş yapılacak ya da hesap açılacak
    const go = async (fn) => {
      if (account.me) return fn(account.me.name);
      const name = $('name').value.trim(), wrong = (text, at) => { app.redraw(text); $(at)?.focus(); };
      if (!name) return wrong('Önce adını yaz.', 'name');
      if (!asking) return fn(name);
      const fault = await account.enter(name);
      if (fault) return fault.trim() && wrong(fault, 'pass');
      if (invites) fn(account.me.name); else app.redraw('');
    };
    const create = () => go((name) => app.create(name, mode, scope)), join = () => go((name) => app.join(name, code || $('code').value.trim()));
    const other = () => { history.replaceState(null, '', '/'); call = null; app.redraw(); };

    return h('form', { class: 'form home', onsubmit: (e) => { e.preventDefault(); if (invites || $('code')?.value.trim()) join(); else create(); } },
      h('div', { class: 'col' },
        h('h1', {}, wordmark()),
        h('p', { class: 'lead' }, 'Arkadaşlarınla kapış. Kaybeden, oyuna kalıcı bir yasa ekler.'),
        account.home(app.savedName()),
        error && h('p', { class: 'error', role: 'alert' }, error),
        asking && !invites ? h('button', { type: 'submit', class: 'primary' }, account.label()) : invites
          ? [h('button', { type: 'submit', class: 'primary' }, asking ? `${account.label()}, ${code} odasına gir` : `${code} odasına gir`), h('button', { type: 'button', class: 'plain', onclick: other }, 'Kendi odamı kurayım')]
          : [h('button', { type: 'button', class: 'primary', onclick: create }, 'Oda kur'),
            h('div', { class: 'or' },
              h('input', { id: 'code', key: 'code', maxlength: 4, placeholder: 'Oda kodu', 'aria-label': 'Oda kodu', autocapitalize: 'characters', autocomplete: 'off' }),
              h('button', { type: 'submit' }, 'Odaya gir'))]),
      h('div', { class: 'col side' },
        h('div', { class: 'top' }, h('h2', {}, dead ? 'Bu oda kapanmış' : code ? 'Davet geldi' : 'Ne oynayalım?'), h('i', { class: 'gap' }), soundButton()),
        dead && h('p', { class: 'warn' }, `${code} kodlu bir oda yok. Linki atan arkadaşın yeni oda açmış olabilir, yeni linki iste ya da kendin kur.`),
        code && !dead
          ? card && h('div', { class: 'call' }, h('div', { class: 'play', 'data-mode': card.mode }, poster(card.mode), h('span', {}, h('b', {}, card.host ? `${card.host} seni ${card.evening ? 'oyun gecesine' : card.scope !== 'tek' ? 'oyuna' : CALL[card.mode]} çağırıyor` : MODES[card.mode].name), card.live ? 'Maç başladı, sıradaki turda girersin' : card.scope === 'hepsi' ? 'Ne çıkarsa bahtına' : card.scope !== 'tek' ? `${FROM[card.scope]} ne çıkarsa` : HINT[card.mode])),
            h('div', { class: 'crew' }, card.players.map((p, i) => token(COLORS[p.color].hex, { bot: p.bot, look: [i % 2 ? -0.6 : 0.6, 0.2] })), h('span', {}, `${card.players.length} / ${MAX_PLAYERS} kişi`)))
          : shelf({ mode, scope }, (to) => { if (to.mode) { mode = to.mode; scope = 'tek'; keep('mod', mode); } else scope = to.scope; app.redraw(); }, { key: 'kur' })));
  }

  // --- lobi -------------------------------------------------------------------------

  function seat(p, i) {
    const room = app.room(), mine = p.id === app.me().id, host = room.host === app.me().id, team = !!MODES[room.mode].teams && room.scope === 'tek';
    const [path, title] = PATHS[p.path] ?? [];
    const note = !p.on ? 'koptu' : p.bot ? 'bot' : p.id === room.host ? 'oda sahibi' : path ?? 'hazır';
    const face = [token(COLORS[p.color].hex, { bot: p.bot, sad: !p.on, look: [i % 2 ? -0.6 : 0.6, 0.2] }), h('span', {}, h('b', {}, p.name), h('small', {}, mine ? 'Rengini seç' : note))];
    if (mine) return h('button', { type: 'button', class: 'seat mine', key: 'renk', title, 'aria-label': `${p.name}, rengini seç`, popovertarget: 'paint' }, face);
    if (team && host) return h('button', { type: 'button', class: 'seat move', key: `takim-${p.id}`, title: title ? `${title}. Karşı takıma geçir` : 'Karşı takıma geçir', 'aria-label': `${p.name}: karşı takıma geçir`, onclick: () => app.send({ t: 'team', id: p.id }) }, face);
    return h('div', { class: `seat${p.on ? '' : ' off'}`, title }, face);
  }
  const empty = () => h('div', { class: 'seat free' }, h('i'), 'Boş');
  function seats(list, size, mover) {
    const free = Math.max(mover ? 1 : 0, size - list.length);
    return h('div', { class: 'seats' }, list.map(seat), Array.from({ length: free }, (_, i) => (mover && !i ? h('button', { type: 'button', class: 'seat free', key: 'gec', onclick: () => app.send({ t: 'team', id: app.me().id }) }, h('i'), 'Buraya geç') : empty())));
  }

  // Renkler: başkasının aldığı çizilidir, botunki alınabilir
  function paint() {
    const room = app.room(), box = $('paint');
    if (!room) return;
    const at = document.activeElement?.dataset?.key;
    box.replaceChildren(h('h3', {}, 'Rengini seç'), ...COLORS.map((c, i) => {
      const owner = room.players.find((p) => p.color === i), mine = owner?.id === app.me().id, taken = !!owner && !mine && !owner.bot;
      const label = c.name + (mine ? ', senin rengin' : taken ? `, ${owner.name} aldı` : '');
      return h('button', { type: 'button', key: `renk-${i}`, class: taken ? 'taken' : '', disabled: taken, 'aria-pressed': String(mine), 'aria-label': label, title: label,
        onclick: () => { keep('renk', String(i)); app.send({ t: 'color', color: i }); box.hidePopover(); } }, token(c.hex));
    }));
    if (at?.startsWith('renk-')) box.querySelector(`[data-key="${at}"]`)?.focus();
  }
  $('paint').addEventListener('beforetoggle', (e) => {
    const r = document.querySelector('[data-key=renk]')?.getBoundingClientRect();
    if (e.newState !== 'open' || !r) return;
    paint();
    $('paint').style.left = `${Math.max(8, Math.min(r.left, innerWidth - 316))}px`;
    $('paint').style.top = `${r.bottom + 6}px`;
  });

  // Bütün kurallar ayrı bir panoda
  $('guide').addEventListener('beforetoggle', (e) => {
    const room = app.room();
    if (e.newState !== 'open' || !room) return;
    $('guide').replaceChildren(h('h2', {}, `${MODES[room.mode].name} nasıl oynanır?`), ruleList([...(room.law ? (r) => r : lawlessRows)(app.how[room.mode]?.() ?? RULES), EVENING_RULE]), h('button', { type: 'button', popovertarget: 'guide', popovertargetaction: 'hide' }, 'Kapat'));
  });

  // Yasa destesi: oda sahibi kartlara basıp çıkarır, ötekiler bakar
  function deckBoard() {
    const room = app.room(), { mode, deck } = room, host = room.host === app.me().id, box = $('deste'), at = document.activeElement?.closest?.('#deste') && document.activeElement.dataset.key, now = nameOf(mode, deck), top = box.scrollTop;
    const group = (kind, title) => { const all = MODES[mode][kind], ids = Object.keys(all), open = ids.filter((id) => !deck.includes(`${kind}-${id}`)).length; return [h('h3', {}, title, ' ', h('small', {}, `${open} / ${ids.length} kart`)), h('div', { class: 'cards', role: 'group', 'aria-label': title }, ids.map((id) => {
      const card = `${kind}-${id}`, on = !deck.includes(card), stuck = on && !spare(mode, deck, card);
      return h('button', { type: 'button', class: 'kart', key: `deste-${card}`, disabled: !host, 'aria-pressed': String(on), onclick: () => (stuck ? app.toast(`En az ${DECK_LEAST} kart açık kalmalı`, 'report') : app.send({ t: 'deste', card, on: !on })) }, scene(mode, id), h('b', {}, all[id].text), h('small', {}, all[id].hint));
    }))]; };
    box.replaceChildren(h('h2', {}, `${MODES[mode].name}, yasa destesi`), h('p', {}, host ? 'Yasa yazarken yalnızca açık kartlar çıkar. Karta bas, desteden çıkar ya da geri koy.' : 'Yasa yazarken yalnızca açık kartlar çıkar. Desteyi oda sahibi seçer.'),
      h('div', { class: 'seg', role: 'group', 'aria-label': 'Hazır desteler' }, Object.entries(DECKS).map(([id, d]) => h('button', { type: 'button', key: `deste-set-${id}`, disabled: !host, title: d.say, 'aria-pressed': String(now === id), onclick: () => app.send({ t: 'deste', set: id }) }, d.name))),
      h('div', { class: 'soz' }, h('p', {}, h('b', {}, 'Ağız yasaları'), 'Boş karta "Gülen yanar" gibi sözler yazılır, masa denetler. Sesli konuşmuyorsanız kapat.'), h('button', { type: 'button', key: 'deste-soz', role: 'switch', disabled: !host, 'aria-checked': String(room.spoken), 'aria-label': 'Ağız yasaları', onclick: () => app.send({ t: 'soz', on: !room.spoken }) }, room.spoken ? 'Açık' : 'Kapalı')),
      ...group('who', 'Kim?'), ...group('what', 'Ne olur?'), h('button', { type: 'button', class: 'son', popovertarget: 'deste', popovertargetaction: 'hide' }, 'Kapat'));
    box.scrollTop = top; if (at) box.querySelector(`[data-key="${at}"]`)?.focus({ preventScroll: true });
  }
  $('deste').addEventListener('beforetoggle', (e) => { if (e.newState === 'open' && app.room()?.deck) deckBoard(); });
  function deckLine(room) {
    const box = $('deste'); if (box.matches(':popover-open')) queueMicrotask(() => { if (app.room()?.deck) deckBoard(); else box.hidePopover(); });
    if (!room.deck) return null; const now = nameOf(room.mode, room.deck), all = Object.keys(MODES[room.mode].who).length + Object.keys(MODES[room.mode].what).length;
    return h('div', { class: 'deckline' }, h('p', {}, h('b', {}, `Yasa destesi: ${now ? DECKS[now].name : 'Kendi seçimin'}`), `${all} karttan ${all - room.deck.length} tanesi açık`), h('button', { type: 'button', key: 'deste-ac', popovertarget: 'deste' }, room.host === app.me().id ? 'Kartları seç' : 'Kartlara bak'));
  }

  async function copy(url) {
    const { young } = address();
    try { await navigator.clipboard.writeText(url); play('copied'); app.toast(young ? 'Link kopyalandı, bir iki dakikaya açılır' : 'Link kopyalandı', 'ok'); } catch { manual = true; app.open(); app.redraw(); document.querySelector('.link')?.select(); app.toast('Kopyalanamadı, linki seçip kendin kopyala', 'report'); }
  }
  // Davet linki; base boşsa link yalnızca bu bilgisayarda açılır. young: link alındı ama dışarıdan daha açılmıyor
  function address() {
    const room = app.room(), base = room.link ?? (app.isLocal ? null : location.origin);
    return { base, url: `${base ?? location.origin}/?oda=${room.code}`, pending: !base && room.linkPending, young: !!base && room.linkPending };
  }
  function invite() {
    const { base, url, pending } = address();
    if (pending) return app.toast('Davet linki hazırlanıyor, birazdan yeniden dene', 'report');
    if (!base) app.toast('Bu link yalnızca bu bilgisayarda açılır. Uzaktakiler için oyunu baslat.bat ile aç', 'report');
    return copy(url);
  }

  function maps() {
    const { mode } = app.room();
    if (app.maps[mode]) return app.maps[mode]();
    return [h('h3', {}, `${app.room().rounds} tur, arena her turda değişebilir`), h('div', { class: 'charts row' }, Object.entries(SHAPES).map(([id, s]) => h('div', { class: 'chart-pick' }, ring(id), s.name?.replace(' arena', '').replace('Ortası delik', 'Delikli') ?? 'Düz')))];
  }

  // Torbadan oyun çıkacaksa haritanın ve destenin yerinde ne olacağı yazar
  const bagNote = (room) => h('div', { class: 'bagnote' }, h('h3', {}, 'Oyna\'ya basınca'), h('ul', {}, ['Torbadan bir oyun çıkar, dolmuşu gelir.', 'Hepsi oynanmadan aynı oyun yeniden çıkmaz.', 'Takım varsa kendiliğinden dengelenir.', room.law && 'Her oyunun yasa destesi son seçtiğin gibi kalır.'].filter(Boolean).map((t) => h('li', {}, t))));

  // Gece tablosunda oyuncu ve takımı; ayrılanın puanı durur
  function nightSeat(r) {
    const room = app.room(), p = room.players.find((q) => q.id === r.id), mine = r.id === app.me().id;
    const face = [token(COLORS[r.color].hex, { bot: r.bot, sad: !p?.on }), h('b', {}, r.name), h('small', {}, !p ? 'ayrıldı' : !p.on ? 'koptu' : mine ? 'rengini seç' : r.id === room.host ? 'oda sahibi' : r.bot ? 'bot' : PATHS[p.path]?.[0])];
    return mine ? h('button', { type: 'button', class: 'seat', key: 'renk', 'aria-label': `${r.name}, rengini seç`, popovertarget: 'paint' }, face) : h('div', { class: 'seat' }, face);
  }
  function nightSide(r) {
    const room = app.room(), p = room.players.find((q) => q.id === r.id), free = r.id === app.me().id || room.host === app.me().id;
    if (!p) return null;
    return h(free ? 'button' : 'span', { class: `team t${p.team}`, ...(free && { type: 'button', key: `takim-${r.id}`, title: 'Karşı takıma geçir', onclick: () => app.send({ t: 'team', id: r.id }) }) }, MODES[room.mode].teams[p.team]);
  }
  // Adın LAW parçası düğmedir: oda sahibi yasaları kapatıp açar, gecenin ilk maçından sonra kilitlenir
  function brand(room, free) {
    const { law } = room, note = law ? 'Kaybeden yasa yazar' : 'Yasasız, kısa maç';
    return h('div', { class: `brand${law ? '' : ' bare'}` }, h('b', {}, 'BALL'), (law || free) && h('i', {}, '-'),
      free ? h('button', { type: 'button', class: 'law', key: 'law', role: 'switch', 'aria-checked': String(law), 'aria-label': 'LAW: yasalar', title: law ? 'Yasaları kapat' : 'Yasaları aç', onclick: () => app.send({ t: 'law', on: !law }) }, 'LAW') : law && h('b', { class: 'law' }, 'LAW'),
      h('small', {}, note));
  }
  // Takımlar arasında birden çok fark varsa [az, çok]
  function lopsided(room) {
    if (!MODES[room.mode].teams || room.evening?.waiting || room.scope !== 'tek') return null;
    const n = [0, 1].map((t) => room.players.filter((p) => p.team === t).length).sort((a, b) => a - b);
    return n[1] - n[0] > 1 ? n : null;
  }
  function begin() {
    if (!lopsided(app.room()) || performance.now() - risky < 4000) { risky = -1e9; return app.send({ t: 'start' }); }
    risky = performance.now();
    app.redraw();
    setTimeout(() => { if (app.room()?.phase === 'lobby') app.redraw(); }, 4050);
  }
  function endNight() {
    if (performance.now() - sure < 4000) { sure = -1e9; return app.send({ t: 'dawn' }); }
    sure = performance.now();
    app.redraw();
    setTimeout(() => { if (app.room()?.phase === 'lobby') app.redraw(); }, 4050);
  }

  function view() {
    const room = app.room(), host = room.host === app.me().id, lucky = room.scope !== 'tek' && !room.leaving, TEAMS = lucky ? null : MODES[room.mode].teams, team = !!TEAMS, self = room.players.find((p) => p.id === app.me().id);
    const { base, url, pending, young } = address();
    const ready = room.players.filter((p) => p.on).length, boss = room.players.find((p) => p.id === room.host)?.name ?? '?';
    const keys = ((matchMedia('(pointer: coarse)').matches && KEYS[room.mode].phone) || KEYS[room.mode].desk || app.keys[room.mode]()).filter(([, text]) => room.law || lawless(text)); // yarışınki oyuncunun seçimine göre
    const night = underway(room), e = room.evening, waiting = !!e?.waiting, field = onField(room), gone = room.leaving || room.coming, chooses = field ? mayName(room, app.me().id) : waiting || (host && !night);
    const pressed = waiting ? e.votes.find(([id]) => id === app.me().id)?.[1] : room.mode, votes = (id) => (waiting ? e.votes.filter(([, m]) => m === id).length : 0);
    const odd = lopsided(room), crowded = odd && room.players.filter((p) => p.team === self?.team).length === odd[1];
    const uneven = odd && h('p', { class: 'warn', role: 'status' }, `Takımlar dengesiz: ${odd[0]} kişiye karşı ${odd[1]} kişi.${host ? ' Takımları karıştır ya da bir oyuncuya tıklayıp karşıya geçir.' : crowded ? ' Karşı takıma geçebilirsin.' : ''}`); // tuşların yerine çıkar: panel uzarsa yapışık alt satırın arkasında kalırdı
    if ($('paint').matches(':popover-open')) queueMicrotask(paint);

    return h('section', { class: `form lobby${night ? ' night-lobby' : ''}` },
      waiting && h('i', { class: 'timer', 'data-timer': e.time }),
      h('div', { class: 'top' }, brand(room, host && !night), h('h1', { class: 'code' }, h('small', {}, 'Oda'), room.code),
        act('copy', pending ? 'Link hazırlanıyor' : 'Davet linkini kopyala', 'link', { disabled: pending, onclick: () => copy(url) }), h('i', { class: 'gap' }),
        soundButton(), act('sicil', 'Sicil', 'card', { popovertarget: 'sicil' }), act('kurallar', 'Bütün kurallar', 'book', { popovertarget: 'guide' }), act('cik', 'Çık', 'door', { onclick: () => app.leave() })),
      manual && h('input', { key: 'link', class: 'link', readonly: true, value: url, 'aria-label': 'Davet linki', onfocus: (e) => e.target.select() }),
      !base && h('p', { class: 'warn' }, pending ? 'Davet linki hazırlanıyor.' : 'Bu link yalnızca bu bilgisayarda açılır. Uzaktaki arkadaşların için oyunu baslat.bat ile aç.'),
      young && h('p', { class: 'warn', role: 'status' }, 'Davet linki daha yeni, bir iki dakika içinde açılır. Şimdiden atabilirsin; açamayan bir dakika sonra yeniden denesin.'),
      eveningBar(room, { host, send: app.send }),
      night && turnLine(room, app.me().id),
      night ? !room.coming && h('div', { class: `plays${chooses ? '' : ' watch'}${waiting ? ' poll' : ''}`, role: 'group', 'aria-label': field ? 'Aday göster' : waiting ? 'Sıradaki mod oylaması' : night || host ? 'Oyun modu' : `Oyun modu, ${boss} seçiyor` }, Object.entries(MODES).map(([id, m]) => h('button', {
        type: 'button', class: 'play', key: `mod-${id}`, 'data-mode': id, disabled: !chooses, 'aria-pressed': String(field ? e.stands.some((s) => s.mode === id) : pressed === id), onclick: () => pressed !== id && app.send({ t: 'mode', mode: id }),
      }, poster(id), waiting && ballots(room, id), h('span', {}, h('b', {}, m.name), votes(id) ? `${votes(id)} oy` : HINT[id]))))
        : shelf(room.leaving ? { mode: room.mode, scope: 'tek' } : room, (to) => app.send(to.mode ? { t: 'mode', mode: to.mode } : { t: 'scope', scope: to.scope }), { free: host && !room.leaving, key: 'mod', side: lucky ? null : odd ? uneven : h('div', {}, h('ul', { class: 'keys' }, keys.map(([caps, text]) => h('li', {}, caps.map((k) => h('kbd', {}, k)), h('span', {}, text)))), app.settings[room.mode]?.()) }),
      h('div', { class: 'half' },
        h('div', {}, night ? standings(e, app.me().id, { seat: nightSeat, side: team && !waiting && nightSide }) : team
          ? TEAMS.map((name, t) => h('div', { class: 'side' }, h('h3', {}, name), seats(room.players.filter((p) => p.team === t), 4, self?.team !== t)))
          : [app.nara(`${room.players.length} / ${MAX_PLAYERS} kişi`), seats(room.players, MAX_PLAYERS)], (night || team) && app.nara()),
        h('div', {}, waiting ? pointsNote() : lucky ? bagNote(room) : maps(), !waiting && !lucky && deckLine(room))),
      night && uneven,
      h('div', { class: 'foot' },
        host && [act('bot+', 'Bot ekle', null, { disabled: room.players.length >= MAX_PLAYERS, onclick: () => app.send({ t: 'bot', add: true }) }),
          act('bot-', 'Bot çıkar', null, { disabled: !room.players.some((p) => p.bot), onclick: () => app.send({ t: 'bot' }) }),
          team && !waiting && act('karistir', 'Takımları karıştır', null, { onclick: () => app.send({ t: 'shuffle' }) }),
          night && act('gece-bitir', performance.now() - sure < 4000 ? 'Emin misin? Yine bas' : 'Geceyi bitir', null, { onclick: endNight })],
        host
          ? h('button', { type: 'button', class: 'primary', key: 'start', disabled: ready < 2 || waiting || gone, onclick: begin }, gone ? 'Dolmuş yolda' : field ? 'Oylama meydanda' : waiting ? `Oylama sürüyor, ${e.votes.length} / ${votersOf(room).length}` : ready < 2 ? 'En az 2 kişi gerekli' : odd && performance.now() - risky < 4000 ? 'Emin misin? Yine bas' : e ? `${e.final ? 'Son maçı' : `${e.no}. maçı`} başlat` : 'Oyna')
          : h('p', { class: 'wait' }, field ? 'Dolmuş oylama bitince gelir.' : gone ? 'Dolmuş yolda.' : night ? (waiting && !pressed ? 'Oynamak istediğin moda tıkla.' : `Maçı ${boss} başlatacak.`) : lucky ? `Oyun torbadan çıkacak, maçı ${boss} başlatacak.` : `${MODES[room.mode].maps ? 'Modu ve haritayı' : 'Modu'} ${boss} seçiyor, maçı o başlatacak.`)));
  }

  return { home, view, invite, reset() { manual = false; sure = risky = -1e9; } };
}
