import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { writeGazette } from '../server/gazette.js';
import { FINALE, MODES } from '../public/modes.js';
import { ABOUT, from } from '../public/parti/about.js';
import { Room } from '../server/room.js';

const person = (id, name, score, wins, deeds = {}, extra = {}) => ({ id, name, score, wins, ownGoals: 0, bot: false, deeds, ...extra });
const law = (extra) => ({ who: 'dash', what: 'bomb', kills: 0, owner: 1, ownerName: 'Ayşe', ...extra });
const titles = (g) => g.items.map((i) => i.title);
const count = (g, id) => g.items.filter((i) => i.who === id).length;
const write = (players, history = []) => writeGazette({ players, history, rng: () => 0 });

test('haberler sayılarla tutar, bir kişi en çok iki haberde geçer, haber kişisini taşır', () => {
  const a = person(1, 'Ayşe', 20, 5, { bribeIn: 3, first: 4, pushed: 9, solved: 2, betWon: 3, victims: { 2: 5 }, fell: 5 }, { ownGoals: 3 });
  const b = person(2, 'Barış', 11, 2, { bribeOut: 3, betLost: 4, fell: 8 });
  const g = write([b, a], [law({ kills: 6 }), law({ cancelled: true, dropped: true, suedBy: 'Barış', owner: 2, ownerName: 'Barış' })]), text = (title) => g.items.find((i) => i.title === title)?.text;
  assert.deepEqual(g.lead, { name: 'Ayşe', title: 'Öbürü seyretti', text: '20 puan. Barış 9 puan geride.' });
  assert.deepEqual([g.items.length, count(g, 1), count(g, 2)], [5, 3, 2]);
  assert.equal(text('Tesadüf diyorlar'), undefined, 'iki kişilik maçta hep aynı kişiyi düşürmek haber değildir');
  assert.equal(text('Bu yasa toplatılsın'), '"Atılan bomba bırakır" 6 kurban aldı. Yazan: Ayşe.', 'yasanın haberi yazanın iki haberinden sayılmaz');
  assert.ok(g.items.every((i) => i.who === null || [1, 2].includes(i.who)));
});

test('manşet maçın gidişine göre değişir', () => {
  const lead = (a, b) => write([a, b]).lead;
  assert.deepEqual(lead(person(1, 'A', 9, 3), person(2, 'B', 8, 3)), { name: 'A', title: 'Burun farkı', text: '9 puan. B bir puan geride, hâlâ sayıyor.' });
  assert.equal(lead(person(1, 'A', 9, 3), person(2, 'B', 9, 2)).title, 'Hakem iki kez saydı');
  assert.equal(lead(person(1, 'A', 9, 0), person(2, 'B', 5, 2)).title, 'Nasıl oldu, biz de anlamadık');
  assert.equal(lead(person(1, 'A', 9, 3, { bribeIn: 5 }), person(2, 'B', 5, 2)).text, '9 puanın 5 tanesi rüşvet.');
  assert.ok(titles(write([person(1, 'A', 9, 1), person(2, 'B', 5, 4)])).includes('Yeniden sayılsın diyor'));
  const quiet = write([person(1, 'Tek', 0, 0), person(2, 'Çift', 0, 0)]);
  assert.deepEqual(quiet.lead, { name: 'Tek', title: 'Kupayı dolaba kaldırdık', text: 'Tabelada hep sıfır var.' });
  assert.ok(quiet.items.length >= 1, 'olaysız maç da boş çıkmaz');
  const three = [person(1, 'A', 9, 3, { victims: { 2: 5 } }), person(2, 'B', 8, 3), person(3, 'C', 2, 0)];
  assert.equal(write(three).items.find((i) => i.title === 'Tesadüf diyorlar').text, 'Düşüren A, düşen B. 5 kez.');
});

// Bir modun en gürültülü maçı: her sayı dolu
const KEYS = 'bribeIn bribeOut first pushed betLost solved suitLost guilty by_dash by_sniper by_frag own lawMoney clutch drowned e_elde e_sure e_kapkac e_atis s_hedef s_baska s_peste s_yasa d_crash d_red d_grabbed d_lost d_close d_missed d_yolda d_yol d_boarded y_moloz y_devir y_yakalandi y_yolda h_oldurdu h_yardim h_zift h_dustu v_dondu v_kandi v_yagma v_taht v_aldi v_kaybetti v_mektup v_soz c_kesti c_ceza c_yut c_cok c_inen c_kaldi d_gol d_asist d_kendi d_hakem d_kirmizi d_var d_direk d_calma d_blok d_sut d_kart riderLost riderDone vets routed bridge defected betrayed bought tender friendly fell k_yakala k_yanlis k_yakalandi k_is t_kapma t_omuz t_yanik t_tup t_yedi t_servis m_kacti m_iftira m_dogru m_bildi m_bos m_yalanci s_basti s_cekti s_ilk s_sikti s_cati g_tek g_carpti g_dudak g_su g_koydu g_ittirildi g_vurus g_girdi c_kayip c_yikti c_caldi c_yakalandi c_bastirdi c_iftira c_tam c_payanda c_kat y_vurdu y_tuttu y_dondu y_vuruldu y_uzak y_siyirdi y_atti'.split(' ');
const NAMES = ['Ayşe', 'Barış', 'Can', 'Deniz', 'Ece', 'Efe', 'Gül', 'Hakkı'];
const LAWFUL = ['bribeIn', 'bribeOut', 'solved', 'suitLost', 'guilty', 'lawMoney', 's_yasa'];
function loud(mode, rng, { law: on = true, people = 6, all = false } = {}) {
  const roll = (n) => Math.floor(rng() * n), who = Object.keys(MODES[mode].who), what = Object.keys(MODES[mode].what);
  const players = NAMES.slice(0, people).map((name, i) => person(i + 1, name, roll(40) * 10, roll(4), {}, { team: i % 2, played: 4, deaths: roll(20), shots: 150, hits: roll(150), ownGoals: on ? roll(3) : 0 }));
  for (const p of players) { for (const k of KEYS) if (all || rng() < 0.3) if (on || !LAWFUL.includes(k)) p.deeds[k] = ['lawMoney', 'tender', 'd_yol'].includes(k) ? roll(900) : roll(all ? 90 : 14); p.deeds.victims = { [1 + roll(people)]: roll(6) }; }
  const history = on && who.length ? Array.from({ length: 5 }, (_, i) => { const o = players[roll(people)], d = players[roll(people)]; return { who: who[roll(who.length)], what: what[roll(what.length)], owner: o.id, ownerName: o.name, kills: roll(40), title: null, wasSecret: i === 1, cancelled: i === 2, suedBy: d.name, solvedBy: i === 3 ? d.name : null, text: i === 4 ? 'Herkes 1 kez öter.' : undefined }; }) : [];
  const wins = [roll(4), 3 + roll(3)], { kind } = MODES[mode];
  return { players, history, mode, law: on, rng, ...(kind === 'pvp' && { pvp: { wins, solo: mode === 'hasimlar' } }), ...(mode === 'ferman' && { ferman: { wins } }), ...(mode === 'derbi' && { derbi: { wins } }), ...(mode === 'cevirme' && { cevirme: {} }), ...(mode === 'divan' && { divan: {} }),
    ...(mode === 'hisar' && { hisar: { coop: { won: rng() < 0.5 }, rounds: 6, room: { round: 1 + roll(6) } } }), ...(mode === 'yol' && { yol: { works: Array.from({ length: 6 }, (_, i) => ({ kind: 'yag', owner: players[roll(people)], caught: roll(20), own: i % 2 && roll(4) })) } }), ...(ABOUT[mode] && { parti: { wins: MODES[mode].teams ? wins : null } }) };
}
const dice = (seed) => () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 2 ** 32; };
const everyone = (g) => [g.lead, ...g.items];

test('her modun her ağzı düzgün basılır: boşluk, ek, ünlem ve öbür modun sözü yok', () => {
  for (const mode of Object.keys(MODES)) for (let i = 0; i < 60; i++) for (const on of [true, false]) {
    const g = writeGazette(loud(mode, dice(i * 77 + 5), { law: on, all: i % 2 }), []), text = everyone(g).map((n) => `${n.title} | ${n.text}`).join('\n');
    assert.doesNotMatch(text, /undefined|null|NaN|object|!|  |(^| )1 (?!bir)\p{L}+(?=[ .,])(?![^"\n]*")/mu, `${mode}: ${text}`);
    assert.doesNotMatch(text, /(Ayşe|Barış|Can|Deniz|Ece|Efe|Gül|Hakkı)('| d[ea][ ,.]| m[ıiuü][ ,.])/, mode);
    if (!on) assert.doesNotMatch(text, /yasa(?!k)|rüşvet|dava|mahkeme/i, mode);
    if (['durak', 'cevirme', 'yol'].includes(mode)) assert.doesNotMatch(text, /düşüş|kurban|puan(?![^"\n]*")/, mode);
    assert.ok(g.items.length <= 6 && new Set(g.items.map((n) => n.title)).size === g.items.length);
  }
});

test('oda son bastığı başlıkları hatırlar: bir gecede başlık iki kez çıkmaz, hafıza uzamaz', () => {
  const order = ['klasik', 'pvp', 'sonkat', 'klasik', 'derbi', 'pvp', 'klasik'];
  for (let n = 0; n < 40; n++) {
    const rng = dice(n * 991 + 3), printed = [], seen = order.flatMap((mode) => everyone(writeGazette(loud(mode, rng), printed)).map((i) => i.title));
    assert.equal(new Set(seen).size, seen.length, seen.filter((t, i) => seen.indexOf(t) !== i).join(', '));
    for (let i = 0; i < 12; i++) assert.ok(writeGazette(loud('klasik', rng), printed).items.length >= 3, 'çeşit bitince de gazete boş çıkmaz');
    assert.ok(printed.length <= 60);
  }
});

test('her insana bir haber düşer; altıncı haber yalnızca sırada bekleyene açılır', () => {
  for (let n = 0; n < 60; n++) for (const mode of ['klasik', 'pvp', 'golf', 'durak', 'ferman']) for (const people of [4, 5, 6]) {
    const g = writeGazette(loud(mode, dice(n * 13 + 7), { people }), []), told = new Set([...g.items.map((i) => i.who), ...(MODES[mode].teams ? [] : [loudWinner(g)]), ...NAMES.flatMap((name, i) => (g.lead.text.includes(name) ? [i + 1] : []))]);
    assert.ok(Array.from({ length: people }, (_, i) => i + 1).filter((id) => !told.has(id)).length <= (people === 6 ? 1 : 0), `${mode} ${people}: ${JSON.stringify(g.items)}`);
    if (g.items.length === 6) assert.ok(g.items.some((i) => i.who && count(g, i.who) === 1));
    const met = new Set([MODES[mode].teams ? 0 : loudWinner(g)]), marks = g.items.map(({ who }) => (who && !met.has(who) && met.add(who) ? 'ilk ' : 'ek ')).join('');
    assert.match(marks, /^(ilk |ek )(ilk )*(ek )*$/, 'unvan haberi girince sondan düşen, birinin tek haberi değildir');
  }
  const quiet = write([person(1, 'Ayşe', 9, 3), person(2, 'Barış', 4, 1), person(3, 'Can', 2, 0), person(4, 'Ece', 6, 1)]);
  assert.deepEqual(quiet.items.map((i) => i.who).sort(), [2, 3, 4], 'hakkında sayı olmayana da bir satır');
});
const loudWinner = (g) => NAMES.indexOf(g.lead.name) + 1;

test('yazanın koyduğu ad haberde geçer; en ölümcül yasada başlık odur ve her maç yeniden basılabilir', () => {
  const crew = [person(1, 'Ayşe', 9, 3), person(2, 'Barış', 4, 1)], named = { title: "Kerem'i Üzme Yasası" }, printed = [];
  for (let i = 0; i < 3; i++) assert.deepEqual(writeGazette({ players: crew, history: [law({ kills: 6, ...named })], rng: () => 0 }, printed).items[0], { title: "Kerem'i Üzme Yasası", text: '"Atılan bomba bırakır" 6 kurban aldı. Yazan: Ayşe.', who: 1 });
  const texts = (r) => write(crew, [law({ ...named, ...r })]).items.map((i) => i.text).join(' ');
  assert.match(texts({ cancelled: true, dropped: true, suedBy: 'Barış' }), /Kerem'i Üzme Yasası iptal/);
  assert.match(texts({ wasSecret: true }), /Kerem'i Üzme Yasası: "Atılan bomba bırakır"\. Kimse çözemedi\./);
  const solver = [crew[0], person(2, 'Barış', 4, 1, { solved: 1 })];
  assert.match(write(solver, [law({ ...named, wasSecret: true, solvedBy: 'Barış' })]).items.map((i) => i.text).join(' '), /Barış gizli maddeyi çözdü: Kerem'i Üzme Yasası\./);
});

test('aynı yasanın tek haberi olur; manşetteki sayı altta yinelenmez; tek rakibi olan kalabalık düşürmez', () => {
  const crew = [person(1, 'Ayşe', 9, 3), person(2, 'Barış', 4, 1)], own = law({ kills: 6, title: 'Selam Yasası', text: 'Herkes 1 kez selam verir' });
  assert.equal(titles(write(crew, [own])).filter((t) => t === 'Selam Yasası').length, 1);
  const duel = (b) => writeGazette({ players: [person(1, 'Ayşe', 7, 0, { pushed: 7 }, { team: 0, deaths: 3 }), person(2, 'Barış', 3, 0, { pushed: 3 }, { team: b, deaths: 7 }), ...(b ? [] : [person(3, 'Can', 2, 0, {}, { team: 1, deaths: 9 })])], history: [], mode: 'pvp', pvp: { wins: [5, 2] }, law: false, rng: () => 0 });
  assert.match(duel(1).lead.text, /^5 - 2\. Ayşe, 7 rakip\.$/);
  assert.deepEqual(duel(1).items.map((i) => i.text), ['Barış rakibini 3 kez indirdi.'], 'tek kişilik takımda yük çekilmez, 7 rakip ikinci kez yazılmaz');
  const blank = write(crew, [law({ text: 'Herkes 1 kez selam verir' })]).items.find((i) => i.who === 1);
  assert.equal(blank.text, '"Herkes 1 kez selam verir." İmza: Ayşe.', 'oyuncunun cümlesine dokunulmaz');
});

test('kalem: bir başlık kaynakta bir kez geçer, eskimiş kalıplar geri gelmez', () => {
  const source = ['server/gazette.js', ...Object.keys(ABOUT).filter((id) => id !== FINALE).map((id) => `public/${id}/about.js`)].map((f) => { const s = readFileSync(new URL(`../${f}`, import.meta.url), 'utf8'); return f.startsWith('public') ? s.slice(s.indexOf('  news({')) : s; }).join('\n');
  const all = [...source.matchAll(/\['([^']{3,})', ?(?=[`a-z])/g)].map((m) => m[1]);
  assert.ok(all.length > 280, `${all.length} başlık`);
  assert.deepEqual(all.filter((t, i) => all.indexOf(t) !== i), []);
  for (const t of all) { assert.ok(t.length <= 36, t); assert.doesNotMatch(t, /bilanço|Postası|Gecenin|!|[Ee]fsane|[Uu]nutulmaz|[Dd]estan|yalnızca/, t); }
  const papers = Object.values(from('paper')); assert.equal(new Set(papers).size, papers.length); assert.ok(!papers.some((p) => /Postası/.test(p)));
});

test('gazete yalnızca maç bitince yollanır, ayrılan oyuncu yazıyı bozmaz', () => {
  let view;
  const room = new Room('T', { rounds: 1 });
  room.setPhase = function (phase, ms, next) { this.phase = phase; this.next = next; };
  room.runLoop = () => {};
  const p = room.addPlayer('Ayşe', { send: (d) => { if (typeof d === 'string') view = JSON.parse(d); } });
  room.addBot(); room.addBot();
  room.start(p);
  room.next();
  assert.equal(view.gazette, null);
  const [a, b, c] = room.arena.players.map((q) => q.id);
  room.scoreFall({ id: b, killer: a, rule: null });
  room.scoreFall({ id: c, killer: a, rule: null });
  room.arena.order = [b, c, a];
  room.remove(room.find(b));
  room.endRound();
  room.next();
  assert.equal(view.phase, 'final');
  assert.equal(view.gazette.lead.name, 'Ayşe');
  assert.ok(view.gazette.items.some((i) => i.who === a && /2 kez (birini aşağı itti|değdi|biri düştü|itti)/.test(i.text)));
  room.close();
});

test('adın içindeki sayı yazıya çevrilmez, haberdeki sayı çevrilir', () => {
  const people = [person(1, 'Ali 1', 9, 3, { bribeIn: 1, suitLost: 1 }), person(2, '1 Numara', 2, 1, { first: 1, solved: 1 }), person(3, 'Can', 1, 0, { first: 2 })];
  for (let i = 0; i < 40; i++) { const g = writeGazette({ players: people, history: [law({ title: 'Madde 1 Yasası', ownerName: 'Ali 1', kills: 4 })], rng: dice(i + 1) }); for (const { text } of everyone(g)) assert.doesNotMatch(text, /Ali [Bb]ir(?! )|Ali bir |[Bb]ir Numara|Madde bir/, text); }
});
