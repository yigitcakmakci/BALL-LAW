// Hisar Nöbeti denemesi: herkes aynı kalede, botlarla ve yasasız. Sunucusuz, bu tarayıcıda oynanır.
import { h } from '../../public/dom.js';
import { COLORS } from '../../public/shared.js';
import { SIDES } from '../../public/ferman/view.js';
import '../../public/ferman/noise.js';
import { NIGHT_NOISES } from '../../public/hisar/noises.js';
import { CUES } from '../../public/cues.js';
import { addClips, isMuted, play, playAt, setMuted, unlock, warmClips } from '../../public/sound.js';
import { follow, isMusicOff, setMusicOff } from '../../public/soundtrack.js';
import { W } from '../../public/hisar/keep.js';
import { Mate } from '../../public/hisar/mates.js';
import { RUSH, SUPPLY, Siege, TICK, TROOPS, WATCHES, dice } from '../../public/hisar/siege.js';
import { FOE, Ramparts, hueOf } from '../../public/hisar/view.js';

const { hypot, max, min, round, ceil, floor, random, abs, PI } = Math, $ = (id) => document.getElementById(id), field = $('field');
addClips(NIGHT_NOISES); addClips(CUES, { lazy: true });
const store = (k, v) => (v === undefined ? localStorage.getItem(`hisar-${k}`) : localStorage.setItem(`hisar-${k}`, v));
const NAMES = ['Bot Cemal', 'Bot Nuri', 'Bot Rıza', 'Bot Şükran', 'Bot Hale', 'Bot Perihan', 'Bot Kadir'], PAINT = ['mavi', 'sarı', 'yeşil', 'turuncu', 'mor', 'pembe', 'turkuaz', 'kırmızı'].map((n) => COLORS.find((c) => c.name === n).hex);
const ME = 1; // kapım: hep sağ yanda, hiçbir panonun altında değil
const pick = { size: Number(store('kisi') ?? 6), level: store('duzey') ?? 'orta' };
let siege = null, mates = [], names = [], phase = 'home', paused = false, chosen = new Set(), drag = null, acc = 0, last = 0, heat = 0, ended = 0, news = 0, greet = 0, noted = new Set();

const view = new Ramparts(field);
const mine = () => siege.units.filter((u) => u.owner === ME), ready = (u) => u.live && u.mode !== 'rout' && u.mode !== 'gone', live = () => phase === 'play' && !paused && !siege.over;

// --- akış ---

function start() {
  const n = pick.size;
  siege = new Siege({ players: Array.from({ length: n }, (_, i) => ({ bot: i !== ME })), level: pick.level, seed: floor(random() * 1e9) });
  const rng = dice(floor(random() * 1e9)); mates = siege.guards.filter((q) => q.bot).map((q) => new Mate(siege, q.i, rng, 0.45 + rng() * 0.35));
  names = siege.guards.map((q, i) => (i === ME ? 'Sen' : NAMES[i > ME ? i - 1 : i]));
  const colors = siege.guards.map((_, i) => PAINT[i === ME ? 0 : i < ME ? 1 + i : i]);
  SIDES.length = 2; SIDES[0] = hueOf(colors[ME]); SIDES[1] = FOE; colors.forEach((c, i) => { SIDES[2 + i] = hueOf(c, names[i]); });
  Object.assign(view, { me: ME, keep: siege.keep, mine: SIDES[0], tints: colors.join(), size: null }); view.clear();
  phase = 'play'; paused = false; chosen.clear(); drag = null; acc = heat = ended = 0; greet = 7; noted.clear(); rows = offer = ''; tell('');
  measure(); card(null);
}
function pause() { if (phase !== 'play' || ended) return; paused = true; drag = null; card(menu()); }
function resume() { paused = false; card(null); }
let run = null, laid = '';
function measure() {
  const key = `${innerWidth}x${innerHeight}`; if (laid === key && view.size) return;
  laid = key; run = view.stage(innerWidth, innerHeight, { l: 0, r: 0, t: 48, b: 6 }); if (!view.ground) { for (const _ of run); run = null; view.show(); }
}

// --- emirler ---

const world = (e) => [(e.clientX * (field.width / innerWidth) - view.ox) / view.s, (e.clientY * (field.height / innerHeight) - view.oy) / view.s];
function under([x, y]) {
  let best = null, d0 = 1e9;
  for (const u of mine()) if (ready(u)) { const d = min(hypot(u.cx - x, u.cy - y), ...u.men.filter((m) => m.hp > 0).map((m) => hypot(m.x - x, m.y - y) + 12)); if (d < 32 * max(1, view.px * 0.7) && d < d0) { d0 = d; best = u; } }
  return best;
}
const onGate = ([x, y]) => { const q = siege.keep.sides[ME]; return abs((x - q.x) * q.nx + (y - q.y) * q.ny) < 30 && abs((x - q.x) * q.tx + (y - q.y) * q.ty) < 40; };
function lines(p) { // seçilen bölüklerin gideceği yol
  drag.lines = [...chosen].map((id) => siege.units[id]).filter(ready).map((u) => { const { at } = siege.aim(u.type, ...p), path = siege.trace(u, at); return { from: { x: u.cx, y: u.cy }, path, shut: !path.length || hypot(path.at(-1)[0] - at[0], path.at(-1)[1] - at[1]) > 6 }; });
}
function order(p, keep = false) {
  const list = [...chosen].map((id) => siege.units[id]).filter(ready); let shut = false;
  list.forEach((u, i) => { const k = (i - (list.length - 1) / 2) * 44, { at } = siege.aim(u.type, ...p), path = siege.trace(u, at); shut ||= !path.length || hypot(path.at(-1)[0] - at[0], path.at(-1)[1] - at[1]) > 6; siege.send(ME, u.id, p[0] + k, p[1]); });
  if (list.length) play('pen');
  if (shut) tell('Kapı kapalı, önünde bekleyecekler.', 2.6);
  if (!keep) chosen.clear();
}
field.addEventListener('pointerdown', (e) => {
  unlock(); if (!live()) return;
  const p = world(e);
  if (e.button === 2) { if (chosen.size) order(p, true); return; }
  if (e.button) return;
  const u = under(p);
  if (u) { const had = chosen.has(u.id); if (!e.shiftKey && !had) chosen.clear(); chosen.add(u.id); field.setPointerCapture(e.pointerId); drag = { start: p, had, id: u.id, lines: [], moved: false }; return; }
  if (chosen.size) return order(p);
  if (onGate(p)) gate();
});
field.addEventListener('pointermove', (e) => {
  if (!live()) return;
  const p = world(e);
  field.classList.toggle('sec', !!under(p) || (!chosen.size && onGate(p))); field.classList.toggle('yolla', chosen.size > 0 && !under(p));
  if (drag && (drag.moved || hypot(p[0] - drag.start[0], p[1] - drag.start[1]) > 24)) { drag.moved = true; lines(p); }
});
field.addEventListener('pointerup', (e) => { if (!drag) return; const { moved, had, id } = drag; drag = null; if (!live()) return; if (moved) order(world(e)); else if (had) chosen.delete(id); });
field.addEventListener('pointercancel', () => { drag = null; });
field.addEventListener('contextmenu', (e) => e.preventDefault());

const gate = () => { if (live() && !siege.toggle(ME)) tell('Kapın kırık. Nöbet bitince onarılır.', 2.4); };
const pour = () => { if (live() && !siege.pour(ME)) tell(siege.gates[ME].broken ? 'Kazan surla birlikte devrildi.' : 'Zift daha kaynamadı.', 1.6); };
const call = () => { if (live()) siege.call(ME); };
$('kapi').onclick = gate; $('kazan').onclick = pour; $('cagri').onclick = call;
for (const b of $('is').children) b.addEventListener('pointerup', () => setTimeout(() => b.blur())); // Boşluk düğmeye değil kazana gitsin
addEventListener('keydown', (e) => {
  unlock();
  if (e.code === 'Escape' && phase === 'play') { if (paused) resume(); else if (chosen.size) chosen.clear(); else pause(); return; }
  if (!live() || e.repeat || e.ctrlKey || e.altKey || e.metaKey) return;
  const n = /^(?:Digit|Numpad)([1-5])$/.exec(e.code)?.[1];
  if (n) { const u = mine()[n - 1]; if (u && ready(u)) { const had = chosen.has(u.id); if (!e.shiftKey) chosen.clear(); if (had) chosen.delete(u.id); else chosen.add(u.id); } }
  if (e.code === 'KeyA') chosen = new Set(mine().filter(ready).map((u) => u.id));
  if (e.code === 'KeyE') gate(); if (e.code === 'KeyF') call();
  if (e.code === 'Space' && !e.target.closest?.('#takviye')) { e.preventDefault(); pour(); }
});

// --- ses ---

const heard = {}, SHARP = { gap: 0.07, dip: 1 };
function noise(name, x, y, vol, { gap, dip } = SHARP) { // kendi kapındaki daha yakından gelir
  const now = performance.now() / 1000; if (now - (heard[name] ?? -9) < gap) return; heard[name] = now;
  const g = siege.gates[ME], near = min(1, hypot(x - g.x, y - g.y) / 900);
  playAt(name, { vol: vol * (1 - near * 0.62), pan: max(-0.8, min(0.8, (x - W / 2) / (W / 2))), dip });
}
let feet = 0;
function steps(dt) {
  if ((feet -= dt) > 0) return; feet = 0.36;
  const going = siege.units.filter((u) => u.live && (u.mode === 'march' || u.mode === 'rout') && !u.fight && u.ram == null && hypot(u.x - u.cx, u.y - u.cy) > 3);
  going.sort((a, b) => hypot(a.cx - siege.gates[ME].x, a.cy - siege.gates[ME].y) - hypot(b.cx - siege.gates[ME].x, b.cy - siege.gates[ME].y));
  for (const [name, list, vol] of [['hoof', going.filter((u) => u.type === 'horse'), 0.36], ['march', going.filter((u) => u.type !== 'horse'), 0.22]]) list.slice(0, 2).forEach((u) => noise(name, u.cx, u.cy, vol, { gap: 0, dip: 1 }));
}
const TIPS = ['Kapının önü dolunca zift dök.', 'Okçular geldi. Atlı bölüğü baskınla susturur.', 'Koçbaşı geldi. Zift onu çabuk yakar.', 'Topçu ve atlı geldi. Topu karanlıktan atar, yerini ateşinden bul.', 'Deliler de geldi. Onlar kaçmaz.', 'Son nöbet. Gün doğana kadar dayanın.'];
const HEAR = {
  clash: (e) => { noise(random() < 0.55 ? 'clang' : 'thrust', e.x, e.y, 0.34, { gap: 0.06, dip: 1 }); heat = min(1, heat + 0.014); },
  charge: (e) => { noise('slam', e.x, e.y, 0.6, { gap: 0.12, dip: 1 }); noise('shout', e.x, e.y, 0.36, { gap: 3, dip: 1 }); },
  brace: (e) => noise('clang', e.x, e.y, 0.5), bow: (e) => noise('bow', e.x, e.y, 0.26, { gap: 0.09, dip: 1 }),
  boom: (e) => noise('cannon', e.x, e.y, 0.7, { gap: 0.1, dip: 0.5 }), blast: (e) => noise('blast', e.x, e.y, 0.7, { gap: 0.1, dip: 0.4 }),
  death: (e) => noise('thud', e.x, e.y, 0.3, { gap: 0.09, dip: 1 }),
  ram: (e) => { noise(e.big ? 'hn-koc' : 'hn-vur', e.x, e.y, e.big ? 0.9 : 0.42, { gap: e.big ? 0.12 : 0.1, dip: 1 }); heat = min(1, heat + 0.01); if (e.g === ME && siege.gates[ME].low < 0.5 && once('yari', siege.watch)) tell('Kapın dayanmıyor. Yardım çağır ya da arkasını tut.', 4); },
  door: (e) => noise('hn-kapi', e.x, e.y, 0.8), shut: (e) => noise('hn-kapan', e.x, e.y, 0.8),
  pour: (e) => noise('hn-zift', e.x, e.y, 0.95, { gap: 0.1, dip: 0.6 }),
  break: (e) => { noise('hn-kirik', e.x, e.y, 1, { gap: 0, dip: 0.3 }); noise('shout', e.x, e.y, 0.6, { gap: 1, dip: 1 }); tell(e.g === ME ? 'Kapın düştü! Sancağa koşuyorlar.' : `${names[e.g]} kapısını kaybetti.`, 4); },
  call: (e) => { noise('hn-can', e.x, e.y, 0.9, { gap: 0.4, dip: 0.6 }); if (e.g !== ME) tell(`${names[e.g]} yardım istiyor.`, 3.4); },
  rout: (e) => { const u = siege.units[e.id]; noise('wail', u.cx, u.cy, 0.4, { gap: 0.8, dip: 1 }); if (u.owner === ME) tell(`${TROOPS[u.type].name} bölüğün dağıldı, sancağın dibinde toparlanıyor.`, 3); },
  horn: (e) => { play('horn'); tell(TIPS[e.watch], 5.5); }, retreat: () => play('trumpet'),
  chose: (e) => { if (e.p === ME) play('stamp'); },
  held: (e) => { play('mehter'); if (e.watch < WATCHES - 1) tell(`${e.watch + 1}. nöbet tutuldu. Yasayı ${e.author === ME ? 'sen yazardın' : `${names[e.author]} yazardı`}: ${e.first !== null ? 'ilk düşen kapı' : 'en çok hasar alan kapı'}.`, 6); },
  over: (e) => { if (e.won) { play('hn-horoz'); setTimeout(() => play('win'), 1500); } else play('lost'); ended = performance.now() + (e.won ? 3800 : 2400); },
};
const once = (k, v) => { const key = `${k}${v}`; if (noted.has(key)) return false; noted.add(key); return true; };
function tell(text, s = 3) { $('haber').textContent = text; $('haber').hidden = !text; news = s; }

// --- göstergeler ---

const put = (el, text) => { if (el.textContent !== text) el.textContent = text; };
let rows = '', offer = '', moonAt = -9;
function moon(k) { // ay göğün üstünde ilerler, sabaha güneş olur
  $('ay').style.left = `${k * 100}%`; const step = floor(k * 40); if (step === moonAt) return; moonAt = step;
  const c = $('ay').getContext('2d'), sun = k > 0.9; c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, 48, 48); c.translate(24, 24); c.strokeStyle = '#1c1522'; c.lineWidth = 3;
  if (sun) { c.fillStyle = '#ffb53d'; c.beginPath(); for (let i = 0; i < 20; i++) { const a = (i / 20) * PI * 2, d = i % 2 ? 14 : 21; c.lineTo(Math.cos(a) * d, Math.sin(a) * d); } c.closePath(); c.fill(); c.stroke(); c.fillStyle = '#fff0c0'; c.beginPath(); c.arc(0, 0, 9, 0, PI * 2); c.fill(); return; }
  c.fillStyle = '#f6edd0'; c.beginPath(); c.arc(0, 0, 18, 0, PI * 2); c.fill(); c.stroke(); c.save(); c.clip(); c.fillStyle = 'rgba(28,22,56,.86)'; c.beginPath(); c.arc(-13 + k * 5, -4, 17, 0, PI * 2); c.fill(); c.restore();
}
function hud(dt) {
  const on = phase === 'play' && !paused && !(ended && performance.now() > ended);
  for (const id of ['gece', 'menu', 'ordu', 'is']) $(id).hidden = !on; if (!on) { $('takviye').hidden = $('haber').hidden = true; return; }
  if ((news -= dt) < 0 || !$('haber').textContent) $('haber').hidden = true; else $('haber').hidden = false;
  moon(siege.hour); const rest = siege.phase === 'rest', sinking = siege.near?.[1] > siege.near?.[0];
  put($('nobet'), siege.over ? '' : `${siege.watch + 1}. nöbet`); $('durum').classList.toggle('acil', sinking || siege.flag < 0.5);
  put($('durum'), siege.over ? '' : sinking ? 'Sancak iniyor! Avluya koşun' : siege.flag < 0.98 ? `Sancak ${round(siege.flag * 100)}%` : rest ? `Düşman ${ceil(siege.left)} sn sonra` : siege.retreat ? 'Düşman çekiliyor' : siege.clock > RUSH - 40 ? `${ceil(RUSH - siege.clock)} sn daha dayanın` : 'Düşman geliyor');
  // Bölükler
  const list = mine(), key = list.map((u) => u.type).join();
  if (rows !== key) { rows = key; $('ordu').replaceChildren(...list.map((u, i) => { const face = h('canvas', {}), b = h('button', { type: 'button', 'aria-label': `${TROOPS[u.type].name} bölüğü` }, h('kbd', {}, String(i + 1)), face, h('b', {}), h('div', { class: 'can' }, h('i', {}))); b.onclick = () => { if (!live() || !ready(u)) return; const had = chosen.has(u.id); chosen.clear(); if (!had) chosen.add(u.id); b.blur(); }; view.picture(face, u.type); return b; })); }
  list.forEach((u, i) => { const b = $('ordu').children[i], out = u.mode === 'rout'; put(b.querySelector('b'), u.live ? (out ? 'dağıldı' : `${u.live}`) : 'yok'); b.setAttribute('aria-pressed', String(chosen.has(u.id))); b.classList.toggle('kacti', out); b.classList.toggle('bitti', !u.live); b.querySelector('i').style.width = `${(100 * u.live) / u.n}%`; });
  for (const id of chosen) if (!ready(siege.units[id])) chosen.delete(id);
  // Kapı ve kazan
  const g = siege.gates[ME], shut = !g.open && !g.broken; put($('kapi').querySelector('span'), g.broken ? 'Kırık' : shut ? 'Kapıyı aç' : 'Kapıyı kapat'); $('kapi').classList.toggle('acik', !shut && !g.broken); $('kapi').classList.toggle('kirik', g.broken);
  const full = g.pot.load >= 1; $('kazan').style.setProperty('--dolu', g.pot.load.toFixed(2)); $('kazan').classList.toggle('hazir', full); put($('kazan').querySelector('span'), g.broken ? 'Devrildi' : full ? 'Zift dök' : 'Kaynıyor'); $('kazan').disabled = g.broken; $('cagri').disabled = g.bell > 0;
  // Takviye
  const q = siege.guards[ME], want = rest && !q.picked && !siege.over ? `${siege.watch}/${q.offer.join()}` : '';
  if (offer !== want) {
    offer = want; $('takviye').hidden = !want;
    if (want) $('takviye').replaceChildren(h('p', {}, 'Birini seç'), ...q.offer.map((k, i) => { const face = h('canvas', {}), b = h('button', { type: 'button', onclick: () => { siege.choose(ME, i); b.blur(); } }, face, h('span', {}, SUPPLY[k].name, h('small', {}, SUPPLY[k].note))); view.picture(face, k); return b; }));
  } else $('takviye').hidden = !want;
}

// --- kartlar ---

function card(el) { const box = $('kart'); box.hidden = !el; box.replaceChildren(...(el ? [el] : [])); }
const choice = (label, kind, list) => [h('span', { id: `ad-${kind}` }, label), h('div', { role: 'group', 'aria-labelledby': `ad-${kind}` }, list.map(([id, text]) => h('button', { type: 'button', 'aria-pressed': String(pick[kind] === id), onclick: () => { pick[kind] = id; store({ size: 'kisi', level: 'duzey' }[kind], id); card(menu()); } }, text)))];
const sounds = () => [h('span', { id: 'ad-ses' }, 'Ses'), h('div', { role: 'group', 'aria-labelledby': 'ad-ses' }, h('button', { type: 'button', 'aria-pressed': String(!isMuted()), onclick: () => { setMuted(!isMuted()); card(menu()); } }, isMuted() ? 'Efekt kapalı' : 'Efekt açık'), h('button', { type: 'button', 'aria-pressed': String(!isMusicOff()), onclick: () => { setMusicOff(!isMusicOff()); card(menu()); } }, isMusicOff() ? 'Müzik kapalı' : 'Müzik açık'))];
function menu() {
  return h('section', { class: 'form' }, h('h1', {}, 'Hisar Nöbeti'), h('p', { class: 'ozet' }, 'Herkes aynı kalede. Gün doğana kadar altı nöbet dayanın.'),
    h('ul', { class: 'kural' }, ...['Herkesin bir kapısı var. Senin kapının adı “Sen”.', 'Düşman sancağın çevresinde kalabalık kalırsa sancak iner. Dibe inerse kale düşer.', 'Düşman karanlıkta gelir, ışığa girene kadar yalnız meşalesi görünür. Bazı meşaleler boştur.', 'Kapın kırılırsa yanındaki sur da çöker. Gedik nöbet bitene kadar açık kalır.', 'Okçuyu sura çıkar. Kendi surunun dibini vuramaz: orayı zift temizler, komşunun okçusu yandan vurur.', 'Öbür bölüklerini kapının arkasına, komşunun yardımına ya da dışarı baskına yolla.'].map((t) => h('li', {}, t))),
    h('p', { class: 'tus' }, ...[['Sürükle', 'bölüğü yolla'], ['1-4', 'bölük seç, sonra yere tıkla'], ['A', 'hepsini seç'], ['Boşluk', 'kapının önüne zift dök, kendi askerin de yanar'], ['E', 'kapıyı aç, kapat'], ['F', 'yardım çağır']].map(([k, t]) => h('span', {}, h('kbd', {}, k), ` ${t}`))),
    h('div', { class: 'sec' }, ...choice('Kişi', 'size', [3, 4, 5, 6, 7, 8].map((n) => [n, String(n)])), ...choice('Düşman', 'level', [['az', 'Az'], ['orta', 'Orta'], ['cok', 'Çok']]), ...sounds()),
    phase === 'home' ? h('button', { type: 'button', class: 'primary', onclick: () => { unlock(); start(); } }, 'Başla') : h('button', { type: 'button', class: 'primary', onclick: resume }, 'Sürdür'),
    phase !== 'home' && h('button', { type: 'button', class: 'plain', onclick: start }, 'Seçtiklerimle baştan başla'));
}
function result() {
  const { won, watch } = siege.over, who = siege.author, list = [...siege.guards].sort((a, b) => b.kills - a.kills);
  return h('section', { class: 'form sonuc' }, h('h1', {}, won ? 'Gün doğdu, kale sizin' : `Kale ${watch + 1}. nöbette düştü`),
    h('p', {}, won ? 'Altı nöbetin altısını da tuttunuz.' : `Sancak indi. Sabaha ${WATCHES - watch} nöbet kalmıştı.`),
    h('table', {}, h('thead', {}, h('tr', {}, ...['Oyuncu', 'Düşürdüğü', 'Başkasının kapısında', 'Ziftle yakaladığı', 'Kapısı düştü'].map((t) => h('th', { scope: 'col' }, t)))),
      h('tbody', {}, ...list.map((q) => h('tr', { class: q.i === ME ? 'ben' : '' }, h('td', {}, h('i', { style: { background: SIDES[2 + q.i].body } }), names[q.i]), h('td', {}, String(q.kills)), h('td', {}, String(q.aid)), h('td', {}, String(q.burnt)), h('td', {}, q.fell ? `${q.fell} kez` : 'hiç'))))),
    !won && h('p', { class: 'fine' }, `Yasayı ${who === ME ? 'sen yazardın' : `${names[who]} yazardı`}. Bu denemede yasa yazılmaz.`),
    h('button', { type: 'button', class: 'primary', onclick: start }, 'Yeni gece'), h('button', { type: 'button', class: 'plain', onclick: () => { phase = 'home'; ended = 0; card(menu()); } }, 'Ayarlar'));
}

// --- her kare ---

function frame(now) {
  requestAnimationFrame(frame);
  const dt = min(0.05, (now - last) / 1000); last = now;
  if (siege) {
    measure();
    if (run) { const end = performance.now() + 14; let done; do done = run.next().done; while (!done && performance.now() < end); if (done) { run = null; view.show(); } }
    if (phase === 'play' && !paused) {
      acc += dt;
      while (acc >= TICK) { acc -= TICK; for (const m of siege.men) { m.px = m.x; m.py = m.y; } siege.step(TICK); if (!siege.over) for (const m of mates) m.think(TICK); for (const e of siege.events.splice(0)) { view.note(e); HEAR[e.type]?.(e); } }
      heat = max(0, heat - dt * 0.12); steps(dt); greet -= dt;
      if (ended && now > ended && phase === 'play') { phase = 'over'; card(result()); }
    }
    view.draw({ siege, me: ME, chosen, drag: drag?.moved ? drag : null, now, dt: paused ? 0 : dt, mix: paused || siege.over ? 1 : acc / TICK, night: siege.hour, names });
    if (greet > 0 && phase === 'play') view.hail(siege.gates[ME], now, greet);
    follow('ferman', { state: siege.phase === 'fight' && !siege.over ? 'war' : 'plan', heat: min(1, heat + siege.watch * 0.05), close: siege.flag < 0.6 ? 1 - siege.flag : siege.watch === WATCHES - 1 ? siege.daylight * 0.6 : 0 }, { hush: paused });
  }
  hud(dt); warmClips();
}

await Promise.all([600, 700, 800].map((w) => document.fonts.load(`${w} 40px "Barlow Condensed"`, 'AĞĞİşç')));
card(menu()); last = performance.now(); requestAnimationFrame(frame);
$('menu').addEventListener('click', pause);
globalThis.deneme = { get siege() { return siege; }, get phase() { return phase; }, view, start, pick, chosen: () => chosen, mates: () => mates, robot() { mates.push(new Mate(siege, ME, Math.random, 0.6)); } }; // robot: denemede yerime bot oynar
