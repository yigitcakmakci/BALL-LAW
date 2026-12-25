// Önerilen seslerin dinleme sayfası. Sesler oyunun kendi ses koduyla, oyundaki düzeyinde çalar.
import { h } from '../../public/dom.js';
import { HOVER } from '../../public/hover.js';
import { makeTools } from '../../public/instruments.js';
import { addClips, context, play, setMuted, setSoundLevel, soundLevel, unlock } from '../../public/sound.js';
import { follow, setMusicOff } from '../../public/soundtrack.js';
import { CUES } from './cues.js';

addClips(HOVER, { lazy: true });
addClips(CUES, { lazy: true });
setMuted(false);

// Bir çalış: [kaçıncı ms'de, ses, güç, hız]
const one = (name) => [[0, name]];
const PRESS = [['SUMO', 'press-klasik'], ['PvP', 'press-pvp'], ['FERMAN', 'press-ferman']];
const WARES = ['smg', 'shotgun', 'rifle', 'sniper', 'armor', 'frag', 'smoke', 'flash'];
const TICKS = [1, 1, 1, 1.12, 1.34].map((rate, i) => [i * 1000, 'last', 0.8 + i * 0.1, rate]);
const PULSE = [[0, 'heart'], [950, 'heart'], [1900, 'heart']], CURTAIN = [[0, 'curtain-down'], [690, 'curtain-up']], CALL = [[0, 'gavel'], [250, 'gavel']];
const bought = (id) => [[0, 'buy'], [150, `over-${id}`, 1.6]];

const GROUPS = [
  ['Yanlış çalanlar', 'Oyunda bu anlarda şimdi yanlış ses çalıyor ya da ses geç geliyor.', [
    { name: 'Tur kaybedildi', where: "PvP'de turu kaybeden takım duyar. Şimdi zafer sesi duyuyor.", main: one('lost'), more: [['Şimdiki', one('win')]] },
    { name: 'Maç kaybedildi', where: 'PvP ve FERMAN\'da maçı kaybeden takım duyar. Şimdi o da zafer sesi duyuyor.', main: one('defeat'), more: [['Şimdiki', one('win')]] },
    { name: 'Damga tam zamanında', where: "PvP'de \"Damgayı bas\" şimdi sessiz, damga sesi alışveriş bitince geliyor. Yenisinde basınca çalar, yasa da anayasaya uçar.", main: [[0, 'stamp'], [780, 'fly']] }]],
  ['Basma ve onay', 'Hepsi şimdi sessiz.', [
    { name: 'Düğmeye basmak', where: 'Menülerdeki düz düğmeler. Üzerine gelme sesinin daha dolgunu.', main: PRESS.map(([, id], i) => [i * 480, id]), more: PRESS.map(([text, id]) => [text, one(id)]) },
    { name: 'Kart seçmek', where: 'Yasa yazarken kart masaya konur.', main: one('pick') },
    { name: 'Satın almak', where: 'Para tezgâha düşer, ardından alınan eşyanın sesi gelir. Her basışta başka eşya çalar.', main: (n) => bought(WARES[n % WARES.length]) },
    { name: 'Geri vermek', where: 'Aldığın eşyayı mağazaya geri verince.', main: one('sell') },
    { name: 'Paran yetmiyor', where: "PvP mağazası, FERMAN'da asker alma ve düşmanın paralı askeri.", main: one('denied') },
    { name: 'Hazırım', where: 'Mağazada, planda ve zarfı kapatırken.', main: one('ready') },
    { name: 'Oy vermek', where: 'Mahkemede pusula sandığa düşer.', main: one('vote') },
    { name: 'Rüşvet teklifi', where: 'Teklif edince para kesesi masaya konur.', main: one('offer') },
    { name: 'Link kopyalandı', where: 'Lobide davet linkini kopyalayınca.', main: one('copied') }]],
  ['Süre ve uyarı', 'Hepsi şimdi sessiz.', [
    { name: 'Son beş saniye', where: 'Mağaza, plan ve ihale biterken. Son iki vuruş incelir.', main: TICKS },
    { name: 'Mürekkep basıyor', where: "PvP'de 50. saniyede, harita daralmaya başlarken.", main: one('ink') },
    { name: 'Can azaldı', where: "PvP'de canın 35'in altındayken, kısık kısık sürer.", main: PULSE },
    { name: 'Silah tutukluk yaptı', where: "PvP'de tutukluk yasasına takılınca.", main: one('jam') }]],
  ['Haber', 'Şimdi yalnızca yazıyla ya da hiç bildirilmiyor.', [
    { name: 'Arkadaş geldi', where: 'Lobiye ya da maça biri girince.', main: one('join') },
    { name: 'Arkadaş çıktı', where: 'Biri çıkınca ya da bağlantısı kopunca.', main: one('leave') },
    { name: 'Emir vardı', where: "FERMAN'da ulağın bölüğe ulaşınca.", main: one('delivered') },
    { name: 'Köprü ya da barikat bitti', where: "FERMAN'da müteahhit işini bitirince.", main: one('bridge') },
    { name: 'Bölük toparlandı', where: "FERMAN'da kaçan bölüğün geri dönünce.", main: one('rally') }]],
  ['Atmosfer', 'Geçişler ve törenler.', [
    { name: 'Maç perdesi', where: 'Perde iner, tur adı görünür, perde kalkar.', main: CURTAIN },
    { name: 'Daire geçişi', where: 'Mod değişince ekran daireyle açılırken.', main: one('iris') },
    { name: 'Yasa uçuşu', where: 'Damgalanan yasa anayasadaki yerine konarken.', main: one('fly') },
    { name: 'Mahkeme tokmağı', where: 'Mahkeme toplanırken iki, karar çıkınca bir vuruş. Şimdi damga sesi çalıyor.', main: CALL, more: [['Karar', one('gavel')], ['Şimdiki', one('stamp')]] },
    { name: 'Kürsüye alkış', where: 'Maç sonunda, zafer sesinin arkasından.', main: one('applause') }]],
];

// Sesler oyundaki sırasıyla. [ms, yazı, çalış]
const SCENES = [
  ['Lobide beklerken', [[0, 'Link kopyalandı', one('copied')], [1300, 'Can geldi', one('join')], [2300, 'Ece geldi', one('join')], [3400, 'Can çıktı', one('leave')], [4400, 'Can geri geldi', one('join')], [5700, 'Maç başlıyor', CURTAIN]]],
  ['PvP mağazası', [[0, 'Keskin nişancıya bak', one('over-sniper')], [650, 'Paran yetmiyor', one('denied')], [1500, 'Hafif makineliye bak', one('over-smg')], [2050, 'Satın al', bought('smg')], [3200, 'Hazırım', one('ready')], [4200, 'Son üç saniye', [[0, 'last'], [1000, 'last', 1, 1.12], [2000, 'last', 1.1, 1.34]]], [7200, 'Tur başladı', one('go')]]],
  ['PvP çatışması', [[0, 'Ateş', [0, 115, 230, 345].map((t) => [t, 'shot', 'rifle'])], [900, 'Tutukluk', one('jam')], [1700, 'Vuruldun', one('hurt')], [2000, 'Canın azaldı', PULSE], [4700, 'Mürekkep basıyor', one('ink')], [7600, 'Tur onların', one('lost')]], 'fight'],
  ['Yasa ve mahkeme', [[0, 'Kim?', one('pick')], [800, 'Ne olur?', one('pick')], [1800, 'Damga', one('stamp')], [2580, 'Yasa yerine uçar', one('fly')], [4000, 'Mahkeme toplanır', CALL], [5400, 'Oylar', [[0, 'vote'], [700, 'vote']]], [7300, 'Karar', one('gavel')]]],
  ['Maç sonu', [[0, 'Kazanan takım', [[0, 'win'], [380, 'applause']]], [4700, 'Kaybeden takım', one('defeat')]]],
];

// --- çalmak -------------------------------------------------------------------------

let show = 0, timers = [], done = () => {}; // aynı anda tek çalış
async function run(steps, each = () => {}, end = () => {}) {
  const id = ++show;
  timers.forEach(clearTimeout);
  done();
  done = end;
  unlock();
  while (!context()) await new Promise((r) => setTimeout(r, 20));
  if (id !== show) return;
  const start = performance.now();
  timers = steps.map(([ms, ...sound], i) => setTimeout(() => { play(...sound); each(i); }, ms));
  return start;
}

const LEVELS = {}; // yalnızca çizim için: oyunun dosyasız damga sesi
LEVELS.stamp = [0.2, (d, q) => { q.skin(d, 110, 45, 0.08, 1, 0.05); q.hiss(d, 0.6, 0.02, ['lp', 1400]); }];
const RATE = 12000, tools = makeTools(RATE);
// Çalışın dalga biçimi: her sütunda en yüksek nokta
function shape(steps, cols) {
  const parts = steps.map(([ms, name, , rate = 1]) => { const [sec, fill] = CUES[name] ?? HOVER[name] ?? LEVELS[name], d = new Float32Array(Math.floor(sec * RATE)); fill(d, tools); const top = d.reduce((a, v) => Math.max(a, Math.abs(v)), 1e-9); return { at: (ms / 1000) * RATE, d, top, rate }; });
  let last = 0;
  for (const p of parts) for (let i = p.d.length - 1; i >= 0; i--) if (Math.abs(p.d[i]) > p.top * 0.03) { last = Math.max(last, p.at + i / p.rate); break; }
  const bars = new Array(cols).fill(0), len = last * 1.04;
  for (const p of parts) for (let i = 0; i < p.d.length; i++) { const c = Math.floor(((p.at + i / p.rate) / len) * cols); if (c < cols) bars[c] = Math.max(bars[c], Math.abs(p.d[i]) / p.top); }
  return { bars, sec: len / RATE };
}

// --- sayfa --------------------------------------------------------------------------

const $ = (id) => document.getElementById(id), rows = [];
const out = new Set(JSON.parse(localStorage.getItem('olmasin') ?? '[]'));

function row(sound) {
  const { name, where, main, more = [] } = sound, first = typeof main === 'function' ? main(0) : main, { bars, sec } = shape(first, 33);
  const canvas = h('canvas'), wave = h('button', { type: 'button', class: 'wave', 'aria-label': `${name}, dinle` }, canvas, h('span', {}, 'Dinle'), h('small', {}, `${sec.toLocaleString('tr', { maximumFractionDigits: 1, minimumFractionDigits: 1 })} sn`));
  const no = h('button', { type: 'button', class: 'no', 'aria-pressed': 'false' }, 'Olmasın'), el = h('li', { class: 'row' }, wave, h('div', {}, h('h3', {}, name), h('p', {}, where), more.length > 0 && h('div', { class: 'more' }, more.map(([text, steps]) => h('button', { type: 'button', onclick: () => run(steps) }, text)))), no);
  let from = 0, count = 0;
  const paint = () => {
    const k = devicePixelRatio || 1;
    canvas.width = 176 * k; canvas.height = 64 * k;
    const c = canvas.getContext('2d'), u = from ? (performance.now() - from) / 1000 / sec : 0;
    bars.forEach((v, i) => { const height = Math.max(3 * k, v ** 0.7 * 32 * k); c.fillStyle = from && i / bars.length <= u ? '#4b2ba0' : from ? '#b9c6c3' : '#1c2430'; c.fillRect((7 + i * 5) * k, 21 * k - height / 2, 3 * k, height); });
    if (from && u < 1.05) requestAnimationFrame(paint); else if (from) { from = 0; paint(); }
  };
  wave.addEventListener('click', async () => { from = (await run(typeof main === 'function' ? main(count++) : main, undefined, () => { if (from) { from = 0; paint(); } })) ?? 0; if (from) paint(); });
  no.addEventListener('click', () => { if (out.has(name)) out.delete(name); else out.add(name); localStorage.setItem('olmasin', JSON.stringify([...out])); verdict(); });
  rows.push({ name, mark: () => { el.classList.toggle('out', out.has(name)); no.setAttribute('aria-pressed', String(out.has(name))); } });
  paint();
  return el;
}

let mood = 'buy';
function scene([title, steps, music = 'buy']) {
  const list = steps.map(([, text]) => h('li', {}, text)), all = steps.flatMap(([ms, , sounds], i) => sounds.map(([at, ...s]) => [i, ms + at, ...s]));
  const light = (n) => list.forEach((li, i) => li.classList.toggle('on', i === n));
  const go = () => {
    mood = music;
    run([...all.map(([, ...s]) => s), [all.at(-1)[1] + 1600, '']], (i) => { light(all[i]?.[0]); if (!all[i]) mood = 'buy'; }, () => { light(-1); mood = 'buy'; });
  };
  return h('li', { class: 'scene' }, h('button', { type: 'button', onclick: go }, title), h('ol', {}, list));
}

document.querySelector('main').append(
  h('section', { class: 'sheet' }, h('h2', {}, 'Oyundaki sırasıyla dinle'), h('p', {}, 'Basınca sesler maçtaki sırası ve arasıyla çalar. Üstten müziği de açarsan oyunda nasıl duyulacağını anlarsın.'), h('ul', { class: 'scenes' }, SCENES.map(scene))),
  ...GROUPS.map(([title, note, list], i) => h('section', { class: 'sheet' }, h('h2', {}, `${i + 1}. ${title}`), h('p', {}, note), h('ul', { class: 'rows' }, list.map(row)))));

const names = () => rows.filter((r) => out.has(r.name)).map((r) => r.name);
function verdict() {
  rows.forEach((r) => r.mark());
  const list = names();
  document.querySelector('footer p').textContent = list.length ? `Olmasın: ${list.join(', ')}. Kalan ${rows.length - list.length} ses eklenecek.` : `${rows.length} sesin hepsi eklenecek. Beğenmediğinde "Olmasın"a bas.`;
}
verdict();
$('copy').addEventListener('click', async () => {
  const list = names(), text = list.length ? `Yeni sesleri ekle, şunlar olmasın: ${list.join(', ')}.` : 'Yeni seslerin hepsini ekle.';
  try { await navigator.clipboard.writeText(text); $('copy').textContent = 'Kopyalandı, sohbete yapıştır'; } catch { $('copy').textContent = text; }
  setTimeout(() => { $('copy').textContent = 'Kararımı kopyala'; }, 4000);
});

// Arkadaki müzik, oyundaki düzeyinde
const MOODS = { menu: () => ({}), sumo: () => ({ heat: 0.4, laws: 3 }), pvp: () => ({ state: mood }), ferman: () => ({ state: 'plan', heat: 0, close: 0 }) };
let song = '';
const choices = [...document.querySelectorAll('.music button')];
function choose(v) { song = v; setMusicOff(!v); for (const b of choices) b.setAttribute('aria-pressed', String(b.value === v)); }
choices.forEach((b) => b.addEventListener('click', () => { unlock(); choose(b.value); }));
choose('');
setInterval(() => { if (song) follow(song, MOODS[song]()); }, 60);

$('level').value = soundLevel();
$('level').addEventListener('input', (e) => setSoundLevel(Number(e.target.value)));
$('level').addEventListener('change', () => run(one('press-klasik')));
