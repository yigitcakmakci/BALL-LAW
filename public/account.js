// Hesap: giriş ekranındaki ad alanı, sicil panosu ve ayarların saklanması. Sunucudaki karşılığı server/desk.js.
import { COLORS } from './shared.js';
import { MODES } from './modes.js';
import { h } from './dom.js';
import { token } from './art/lobby.js';
import { adopt, myPrefs, onKeep } from './prefs.js';
import { TITLES } from './titles.js';

const $ = (id) => document.getElementById(id);
const WAYS = { misafir: 'Misafir', giris: 'Giriş yap', yeni: 'Hesap aç' };
const NOTES = {
  misafir: 'Misafirken çıkınca fişlerin ve kazandıkların silinir.',
  giris: 'Şifreni unuttuysan oyunu açan arkadaşına söyle, sıfırlasın.',
  yeni: 'Rengin, ayarların, fişlerin ve kazandığın maçlar saklanır. Başka yerde kullandığın bir şifreyi yazma.',
};
const face = (color, props) => token((COLORS[color] ?? COLORS[7]).hex, props);

async function ask(path, body) {
  try {
    const res = await fetch(`/hesap/${path}`, body && { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
    return await res.json();
  } catch { return { text: 'Sunucuya ulaşılamadı, yeniden dene.' }; }
}

// app: { room(), me(), redraw(error), toast(text, kind), rejoin(), forget() }
export function createAccount(app) {
  let me = null, way = 'misafir', open = false, busy = false, late = 0, said = ''; // open: şifre görünür; said: panodaki uyarı
  const box = $('sicil');

  function take({ me: mine, prefs }) {
    me = mine ?? null;
    if (!me) { localStorage.removeItem('hesap'); return; }
    localStorage.setItem('hesap', '1');
    localStorage.setItem('ad', me.name);
    way = 'misafir'; open = false;
    adopt(prefs);
  }
  const refresh = async () => { const got = await ask('ben'); if (!got.text) take(got); return me; };
  onKeep(() => { if (!me) return; clearTimeout(late); late = setTimeout(() => ask('ayar', { prefs: myPrefs() }), 800); });

  // Ad ve şifreyle girer ya da hesabı açar. Hata varsa metnini, yoksa boş döner
  async function enter(name) {
    if (busy) return ' ';
    busy = true;
    const got = await ask(way === 'yeni' ? 'ac' : 'gir', { name, pass: $('pass').value, ...(way === 'yeni' && { prefs: myPrefs() }) });
    busy = false;
    if (!got.text) take(got);
    return got.text ?? '';
  }
  async function quit() {
    await ask('cik', {});
    take({});
    app.forget();
    app.redraw('');
  }

  // --- giriş ekranı --------------------------------------------------------------------------

  const secret = (id, text, fill) => h('div', { class: 'field' }, h('label', { for: id }, text),
    h('div', { class: 'secret' }, h('input', { id, key: id, type: open ? 'text' : 'password', maxlength: 64, autocomplete: fill, autocapitalize: 'none', spellcheck: 'false' }),
      h('button', { type: 'button', 'aria-pressed': String(open), onclick: (e) => { open = !open; for (const i of e.target.closest('form').querySelectorAll('.secret input')) i.type = open ? 'text' : 'password'; e.target.textContent = open ? 'Gizle' : 'Göster'; e.target.setAttribute('aria-pressed', String(open)); } }, open ? 'Gizle' : 'Göster')));
  const ways = (list, redraw) => h('div', { class: 'seg', role: 'group', 'aria-label': 'Nasıl gireceksin' }, list.map((id) => h('button', { type: 'button', key: `yol-${id}`, 'aria-pressed': String(way === id), onclick: () => { way = id; redraw(); } }, WAYS[id])));
  const nameField = (value) => h('div', { class: 'field' }, h('label', { for: 'name' }, 'Adın'),
    h('input', { id: 'name', key: 'name', maxlength: 14, autocomplete: way === 'misafir' ? 'nickname' : 'username', value, required: true }));

  function home(savedName) {
    if (me) {
      return h('div', { class: 'hesap mine' }, face(Number(localStorage.getItem('renk') ?? 7), { look: [0.6, 0.1] }),
        h('span', {}, h('b', {}, me.name), h('small', {}, `${me.matches} maç, ${me.wins} galibiyet, ${me.chips} fiş`)),
        h('div', { class: 'acts' }, h('button', { type: 'button', class: 'act', popovertarget: 'sicil' }, 'Sicil'), h('button', { type: 'button', class: 'act', key: 'cikis', onclick: quit }, 'Çıkış yap')));
    }
    return h('div', { class: 'hesap' }, ways(Object.keys(WAYS), () => app.redraw('')), nameField(savedName), way !== 'misafir' && secret('pass', 'Şifren', way === 'yeni' ? 'new-password' : 'current-password'), h('p', { class: 'note' }, NOTES[way]));
  }

  // --- sicil ---------------------------------------------------------------------------------

  // Odadakilerin sicili; giriş ekranında yalnızca kendisininki
  function table(rows) {
    const num = (n) => h('td', { class: n ? '' : 'nil' }, String(n));
    return h('table', { class: 'table' }, h('thead', {}, h('tr', {}, h('th', {}), h('th', {}, 'Oyuncu'), ['Maç', 'Galibiyet', 'Yasa', 'Gece', 'Fiş'].map((t) => h('th', {}, t)))),
      h('tbody', {}, rows.map(({ card, color }, i) => h('tr', { class: card.name === me?.name ? 'me' : '' }, h('td', { class: 'no' }, String(i + 1)),
        h('td', { class: 'who' }, h('div', { class: 'seat' }, face(color), h('span', {}, h('b', {}, card.name), TITLES[card.title] && h('small', {}, TITLES[card.title].name)))), num(card.matches), h('td', { class: 'sum' }, String(card.wins)), num(card.laws), num(card.nights), num(card.chips)))));
  }
  const byMode = (card) => h('ul', { class: 'modes' }, Object.entries(MODES).filter(([id]) => card.modes[id]).map(([id, m]) => h('li', {}, h('b', {}, m.name), `${card.modes[id][0]} maç, ${card.modes[id][1]} galibiyet`)));

  // Kazandığı unvanlar. Kazanılmayanlar burada yazmaz, sürpriz kalır
  function titles(card) {
    const wear = async (id) => {
      const got = await ask('unvan', { id: card.title === id ? null : id });
      if (got.text) return app.toast(got.text, 'report');
      Object.assign(card, me = got.me); paint();
      box.querySelector(`.unvanlar [data-id=${id}]`)?.focus();
    };
    return card.titles.length ? h('div', { class: 'unvanlar' }, h('p', { class: 'note' }, 'Taktığın unvan mahallede adının altında durur. Çıkarmak için yeniden bas.'),
      card.titles.filter((id) => TITLES[id]).map((id) => h('button', { type: 'button', 'data-id': id, 'aria-pressed': String(card.title === id), onclick: () => wear(id) }, h('b', {}, TITLES[id].name), h('small', {}, TITLES[id].why))))
      : h('p', { class: 'note' }, 'Henüz unvanın yok. Maçta başına gelenlerden kazanılır, ne olduklarını gazeteden öğrenirsin.');
  }

  // Misafir, odadan çıkmadan hesap açabilir
  function join() {
    if (way === 'misafir') way = 'yeni';
    const submit = async (e) => {
      e.preventDefault();
      const name = $('name').value.trim();
      said = name ? await enter(name) : 'Önce adını yaz.';
      if (said || !me) return paint();
      box.hidePopover();
      app.rejoin();
      app.toast(`Hoş geldin ${me.name}`, 'ok');
    };
    return h('form', { class: 'hesap', onsubmit: submit }, h('h3', {}, 'Senin hesabın yok'), ways(['yeni', 'giris'], () => { said = ''; paint(); }), nameField($('name')?.value ?? app.room().players.find((p) => p.id === app.me().id)?.name ?? ''),
      secret('pass', 'Şifren', way === 'yeni' ? 'new-password' : 'current-password'), h('p', { class: 'note' }, NOTES[way]), said && h('p', { class: 'error', role: 'alert' }, said), h('button', { type: 'submit', class: 'primary' }, WAYS[way]));
  }
  function rekey() {
    const submit = async (e) => {
      e.preventDefault();
      const got = await ask('sifre', { old: $('eski').value, pass: $('yeni').value });
      said = got.text ?? '';
      if (said) return paint(true);
      paint();
      app.toast('Şifren değişti, öbür cihazlardaki oturumların kapandı', 'ok');
    };
    return h('details', { open: !!said }, h('summary', {}, 'Şifremi değiştir'), h('form', { class: 'hesap', onsubmit: submit }, h('input', { type: 'text', autocomplete: 'username', value: me.name, hidden: true, readonly: true }), secret('eski', 'Şimdiki şifren', 'current-password'), secret('yeni', 'Yeni şifren', 'new-password'),
      said && h('p', { class: 'error', role: 'alert' }, said), h('button', { type: 'submit' }, 'Değiştir')));
  }

  function paint() {
    const room = app.room(), rows = room ? room.players.filter((p) => p.card).sort((a, b) => b.card.wins - a.card.wins || b.card.matches - a.card.matches) : me ? [{ card: me, color: Number(localStorage.getItem('renk') ?? 7) }] : [];
    const own = rows.find((r) => r.card.name === me?.name)?.card, guests = room?.players.filter((p) => !p.bot && !p.card).map((p) => p.name) ?? [];
    box.replaceChildren(h('h2', {}, 'Sicil'), ...[rows.length > 0 && table(rows), rows.length > 0 && h('p', { class: 'note' }, 'Yasa: yazdığı yasa. Gece: birinci bitirdiği oyun gecesi. Fiş: hanın altındaki talih salonunda. En az iki kişinin bitirdiği maçlar yazılır.'),
      own && own.matches > 0 && h('h3', {}, 'Sen, modlara göre'), own && own.matches > 0 && byMode(own), own && h('h3', {}, 'Unvanların'), own && titles(own), guests.length > 0 && me && h('p', { class: 'note' }, `Misafirlerin sicili tutulmaz: ${guests.join(', ')}`), me ? rekey() : join(),
      h('button', { type: 'button', popovertarget: 'sicil', popovertargetaction: 'hide' }, 'Kapat')].filter(Boolean));
  }
  box.addEventListener('beforetoggle', (e) => { said = ''; open = false; if (e.newState === 'open') paint(); });
  box.addEventListener('toggle', (e) => { if (e.newState === 'closed') { box.replaceChildren(); if (app.room()) way = 'misafir'; } }); // giriş ekranındaki alanlarla aynı adlı ikinci alan kalmasın

  return {
    home, enter, refresh,
    get me() { return me; },
    get way() { return me ? 'misafir' : way; },
    set way(v) { way = v; },
    label: () => WAYS[way],
    // Oda bilgisi yenilenince açık panodaki tablo da yenilenir; yazılan bir şey varsa dokunulmaz
    renew() { if (box.matches(':popover-open') && ![...box.querySelectorAll('input:not([hidden])')].some((i) => i.value || i === document.activeElement) && !box.querySelector('details[open]')) paint(); },
  };
}
