// PvP Arena'nın tarayıcı tarafı: öngörü, kontroller, mağaza, skor ve can göstergesi. Çeşitleri de buradan oynanır:
// EMANET'e özgü olan yalnızca maçta çanta varken (bagged), HASIMLAR'a özgü olan yalnızca takım yokken (solo) işler.
import { COLORS, F_HIDE, MARK } from './shared.js';
import { MAPS, clear, loadMap } from './maps.js';
import { LOOKS } from './night.js';
import { dice, token, ware } from './art/lobby.js';
import { ARMOR, B_FRAG, GEAR, GUNS, MONEY, NADES, TEAMS, WIN_ROUNDS, ZONE_END, ZONE_START, angleOf } from './pvp.js';
import { BACK, HURL, LAST, PAY, SAFE, burden } from './emanet/rules.js';
import { createStrip } from './emanet/strip.js';
import { createBoard } from './hasim/board.js';
import * as RIVAL from './hasim/rules.js';
import { Scene } from './hasim/scene.js';
import { LOW, createKit } from './kit.js';
import { Pilot, battleInput } from './pilot.js';
import { dot, h } from './dom.js';
import { chooserOf } from './evening.js';
import { lawName, skin } from './modes.js';
import { play, playAt } from './sound.js';
import { Marks } from './marks.js';
import { night, prepareNight } from './noir/ambience.js';
import { dossier, drawDossier } from './noir/dossier.js';
import { report, signed } from './noir/report.js';

const $ = (id) => document.getElementById(id);
const HOW = { frag: 'el bombası', law: 'yasa bombası', dash: 'çarparak', zone: 'mürekkepte kaldı', canta: 'çanta' };
const LIVE = ['playing', 'roundEnd'];
// Mağazadaki çubuklar: hasar, hız, menzil. En güçlü silah çubuğu doldurur
const POWER = [['Hasar', (g) => g.damage * g.pellets / 1.1], ['Hız', (g) => 7.5 / g.every], ['Menzil', (g) => g.range / 17]];
const power = (gun) => h('div', { class: 'power' }, POWER.flatMap(([name, of]) => [name, h('i', { style: { '--v': Math.round(Math.max(6, Math.min(100, of(gun)))) } })]));
// Haritanın kuşbakışı küçük çizimi
function sketch(id) {
  const m = loadMap(id), c = Object.assign(document.createElement('canvas'), { width: 192, height: 108 }), x = c.getContext('2d'), k = Math.min(184 / m.w, 100 / m.h);
  x.fillStyle = '#0a0e14'; x.fillRect(0, 0, 192, 108); x.translate(96, 54); x.scale(k, k);
  x.fillStyle = LOOKS[id].floor; x.fillRect(-m.w / 2, -m.h / 2, m.w, m.h);
  m.spawns.forEach((list, t) => { x.fillStyle = ['#a98bf5', '#ff5a4d'][t]; for (const p of list) x.fillRect(p.x - 40, p.y - 40, 80, 80); });
  x.fillStyle = LOOKS[id].lip; for (const b of m.blocks) x.fillRect(b.x, b.y, b.w, b.h);
  return c;
}

// Lobideki harita seçimi ve kurallar panosu
export function mapPicker(app) {
  const room = app.room(), host = chooserOf(room) === app.me().id;
  return [h('h3', {}, 'Harita'), h('div', { class: 'charts seven', role: 'group', 'aria-label': 'Harita' }, [[null, 'Rastgele'], ...Object.entries(MAPS)].map(([id, name]) => h('button', {
    type: 'button', class: 'chart-pick', key: `harita-${id}`, disabled: !host, 'aria-pressed': String(room.map === id), onclick: () => app.send({ t: 'map', map: id }),
  }, id ? sketch(id) : dice(), name)))];
}
const CONTROLS = [
  ['Hareket', 'WASD', 'Sol altı sürükle'], ['Ateş', 'Fareyle nişan al, sol tuş', 'Sağ altı sürükle, sona itince ateş eder'],
  ['Şarjör', 'R (bitince kendiliğinden)', 'Bitince kendiliğinden'], ['Silah', '1, 2 ya da tekerlek', 'Silah tuşu'],
  ['Bombalar', '3, 4, 5 ya da sağ tuş', 'Bomba tuşları'], ['İşaret', 'F ya da tekerleğe bas; yalnızca takımın görür'], ['Atıl', 'Boşluk; çarptığını yaralar', 'Atıl tuşu; çarptığını yaralar'],
  ['Görüş', 'Yalnızca takımının gördüğü düşman görünür. Silah sesi yerini belli eder.'],
];
export const how = () => [...CONTROLS,
  ['Mürekkep', '50. saniyeden sonra kenarlardan basar, içinde kalan can kaybeder.'],
  ['Yasa', 'Turu kaybeden takımdan ilk düşen yazar, iki takımı da bağlar.'],
];
export const howBag = () => [
  ['Çanta', 'Dokunan alır. Çanta kimin yarısında patlarsa o takım turu kaybeder.'],
  ['Atmak', 'Çanta sendeyken sağ tuş, imlecin olduğu yere', 'Çanta sendeyken bir bomba tuşu'],
  ['Taşımak', 'Taşıyan yavaş yürür, yalnızca tabanca kullanır ve onu herkes görür.'],
  ['Kapmak', 'Atılıp taşıyana çarparsan çantayı düşürür.'],
  ['Saat', `İlk ${SAFE} saniye patlamaz. Sonra ${LAST}. saniyeye kadar her an patlayabilir.`],
  ['Dönüş', `Düşen ${BACK} saniyede döner. Turu yalnızca çanta bitirir.`],
  ...CONTROLS,
  ['Yasa', 'Turu kaybeden takımdan çantaya son dokunan yazar, iki takımı da bağlar.'],
];
export const howRival = () => [
  ['Hedef', `Takım yok. Herkese gizli bir hedef düşer; hedefini vurmak ${RIVAL.PRIZE}, başkasını vurmak ${RIVAL.PLAIN} puandır.`],
  ['Yeni hedef', 'Hedefini vurunca hemen yenisini alırsın. Seni kimin aradığını bilemezsin.'],
  ['Göz', 'Avcın nişanını sana çevirince başının üstünde bir göz açılır. Kim olduğunu söylemez.'],
  ['İhbar', `Hedefini göremiyorsan ${RIVAL.TIP} saniyede bir o anki yeri gösterilir.`],
  ['Dönüş', `Düşen ${RIVAL.BACK} saniyede döner, ateş edene kadar kısa süre korunur.`],
  ...CONTROLS.filter(([name]) => !['İşaret', 'Görüş'].includes(name)),
  ['Süre', `Tur ${RIVAL.ROUND} saniye, maç ${RIVAL.TOURS} tur. Bütün turların puanı toplanır.`],
  ['Yasa', `Turun sonuncusu yazar. Yasan başkasını düşürürse ${RIVAL.LAW} puan alırsın, turda en çok ${RIVAL.LAWS}.`],
];

// app: { room(), me(), send(m), toast(text, kind), nameOf(id), flashLaw(id), pad(el, fn) }
export function createPvp(app) {
  const active = () => !!app.room()?.pvp && !['lobby', 'final'].includes(app.room().phase);
  const bagged = () => !!app.room()?.pvp?.bag; // EMANET mi oynanıyor
  const solo = () => !!app.room()?.pvp?.solo; // HASIMLAR mı oynanıyor
  let desk = null; // HASIMLAR'ın son karesi: { score, left, sir }
  let load = null; // çantanın son bilinen hâli: [x, y, taşıyan, cızırtı, dönmeme kalan]
  const holds = () => !!load && load[2] === app.me()?.id;
  const live = () => active() && LIVE.includes(app.room().phase);
  const mine = () => app.room()?.players.find((p) => p.id === app.me()?.id);
  const input = battleInput({
    assist, pad: (fn) => app.pad($('aim'), fn), toWorld: (x, y) => view.toWorld(x, y), enabled: live,
    wantSlot: (slot) => !holds() && !!pilot.me && pilot.me.slot !== slot && !!pilot.me.guns[slot],
  });
  const pilot = new Pilot({
    send: (k, c) => app.send({ t: 'c', k, v: Math.round(view.shown), c }),
    read(me, peek) { // çanta sendeyken bomba tuşları onu atar, yürüyüş ağırlaşır
      if (peek || !holds()) return input.read(me, peek);
      const go = input.state.once & (HURL | 128), cmd = burden(input.read(me));
      return { ...cmd, bits: (cmd.bits & ~HURL) | (go ? B_FRAG : 0) };
    },
    fired: (gun) => { view.fire(app.me()?.id, gun, pilot.me.x, pilot.me.y, angleOf(pilot.me.aim)); play('shot', gun); if (every('shell', 130)) setTimeout(play, gun === 'shotgun' || gun === 'sniper' ? 750 : 400, 'shell'); },
    struck: (x, y, a) => view.chip(x, y, a),
  });
  const view = new Scene($('arena'), $('stage'), { onEvent });

  // --- takım işareti: F ya da orta tuş ---
  let marked = false, dashed = false, took = false, threw = false; // ipuçları için: bunları zaten yaptım mı
  const marks = new Marks(), canMark = () => active() && !solo() && !!pilot.me && ['countdown', 'playing'].includes(app.room().phase);
  function place(e) {
    const at = input.state.pointer;
    if (!at || !canMark()) return;
    e.preventDefault();
    const [x, y] = view.toWorld(at.x, at.y), team = mine()?.team;
    // İmleç görünen bir düşmanın üstündeyse onu işaretler. Görünmez olan ele verilmez.
    const foe = view.bodies.filter((b) => app.teamOf(b.who) !== team && !(b.flags & F_HIDE)).map((b) => ({ b, d: Math.hypot(b.x - x, b.y - y) })).sort((p, q) => p.d - q.d)[0];
    const hit = foe?.d < 64;
    marked = true; app.send({ t: 'mark', x: hit ? foe.b.x : x, y: hit ? foe.b.y : y, foe: hit });
  }
  addEventListener('keydown', (e) => { if (e.code === 'KeyF' && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey && !e.target.closest?.('input, textarea')) place(e); });
  addEventListener('mousedown', (e) => { if (e.button === 1) place(e); });

  addEventListener('pointerdown', (e) => { if (e.button !== 1 && live() && !pilot.me && !e.target.closest?.('button, a, input')) view.watch++; });
  for (const el of document.querySelectorAll('#touch [data-bit]')) {
    el.addEventListener('pointerdown', (e) => { e.preventDefault(); input.press(Number(el.dataset.bit)); });
  }

  // Parmakla nişan kabadır: çubuğun gösterdiği yönün 10 derece yakınında görünen düşman varsa ona döner
  function assist(me, angle) {
    let best = angle, near = 0.17;
    for (const b of view.bodies) {
      if (b.id === app.me()?.id || b.flags & F_HIDE || app.teamOf(b.who) === mine()?.team || Math.hypot(b.x - me.x, b.y - me.y) > 900) continue;
      const a = Math.atan2(b.y - me.y, b.x - me.x), off = Math.abs(Math.atan2(Math.sin(a - angle), Math.cos(a - angle)));
      if (off < near && clear(view.map, me.x, me.y, b.x, b.y)) { near = off; best = a; }
    }
    return best;
  }

  // Sesin uzaklığı ve yönü, baktığımız noktaya göre
  const from = (x, y) => { const f = view.focus ?? { x, y }, d = Math.hypot(x - f.x, y - f.y); return { vol: Math.max(0.04, 1 - d / 1500) ** 1.6, pan: Math.max(-0.8, Math.min(0.8, (x - f.x) / 700)) }; };
  const spot = (id) => { const p = view.bodies.find((b) => b.id === id); return p ? from(p.x, p.y) : { vol: 0.4, pan: 0 }; };

  // Aynı anda giren saçmalar tek ses çıkarır
  const last = {}, every = (name, ms) => { const now = performance.now(); if (now - (last[name] ?? -1e9) < ms) return false; last[name] = now; return true; };
  let hit = null, tipped = false;
  let row = 0, rowAt = 0; // art arda isabetler giderek tizleşir
  function landed() { const now = performance.now(); row = now - rowAt < 900 ? row + 1 : 0; rowAt = now; play('struck', 1, 0.94 + Math.min(row, 8) * 0.045); }

  function onEvent(e) {
    const id = app.me()?.id;
    switch (e[0]) {
      case 'b': if (e[1] !== id) playAt('shot', from(e[2], e[3]), Object.keys(GUNS)[e[4]]); break;
      case 'n': playAt(e[3] < 0 ? 'boom' : 'shot', { ...from(e[1], e[2]), vol: from(e[1], e[2]).vol * 0.6 }, Object.keys(GUNS)[e[3]]); break;
      case 'h': if (e[3] === id) { if (every('wound', 60)) play('wound', Math.min(1, 0.55 + e[5] / 80)); } else if (e[4] === id) { if (every('struck', 45)) landed(); } else if (every('hit', 45)) playAt('hit', from(e[1], e[2]), 0.3); break;
      case 'chip': if (every('chip', 40)) playAt('chip', { ...from(e[1], e[2]), dip: 1 }); break;
      case 'x': if (!(bagged() && e[3] >= 300)) playAt('boom', from(e[1], e[2])); break; // çantanın patlaması ayrı duyulur
      case 'q': playAt('flash', from(e[1], e[2])); break;
      case 's': playAt('smoke', from(e[1], e[2])); break;
      case 'd': playAt('dash', spot(e[1])); break;
      case 'l': playAt('reload', spot(e[1])); break;
      case 't': playAt('dash', spot(e[1])); break;
      case 'w': play('swap'); break;
      case 'k': playAt('shield', from(e[2], e[3])); break;
      case 'f': if (solo() && e[4]) hit = e; else fallen(e, id); break; // puanını hemen ardından gelen 'av' söyler
      case 'av': if (hit?.[1] === e[2]) fallen(hit, id, e[3] ? 'hedef' : 'baska'); hit = null; break;
      case 'yasa': app.toast(`Yasan ${app.nameOf(e[1])} düşürdü · +${RIVAL.LAW}`, 'coin'); play('coin'); break;
      case 'ense': if (app.room().phase === 'playing') play('ha-ense'); break;
      case 'ihbar': play('ha-ihbar'); tipped = true; break;
      case 'hedef': if (app.room().phase === 'playing') setTimeout(play, 420, 'ha-hedef'); break; // önce vuruşun sesi biter
      case 'r': if (e[4] > 1) play('chain', e[4]); app.flashLaw(e[1], e[2]); break;
      case 'lamp': playAt('breaker', { ...from(e[1], e[2]), dip: 1 }); break; // tur başında yanan lamba
      case 'tik': case 'fitil': { const q = view.bag ? from(view.bag.x, view.bag.y) : { vol: 1, pan: 0 }; if (e[0] === 'tik') playAt(e[1] % 2 ? 'em-tak' : 'em-tik', { vol: 0.3 + 0.7 * q.vol, pan: q.pan * 0.7, dip: 1 }); else playAt('em-fitil', { vol: 0.4 + 0.6 * q.vol, pan: q.pan }); break; } // tik tak her yerden duyulur
      case 'al': playAt('em-al', e[1] === id ? { vol: 1, pan: 0 } : from(e[2], e[3])); if (e[1] === id) took = true; break;
      case 'at': playAt('em-at', from(e[2], e[3])); if (e[1] === id) threw = true; break;
      case 'tak': if (every('tak', 60)) playAt('em-dus', { ...from(e[1], e[2]), dip: 1 }); break;
      case 'dustu': playAt('em-dus', from(e[2], e[3])); break;
      case 'patladi': playAt('em-infilak', { vol: 0.65 + 0.35 * from(e[1], e[2]).vol, pan: from(e[1], e[2]).pan, dip: 0.1 }); break;
      case 'dondu': if (e[1] === id) play('shield'); break;
      case 'photo': playAt('shutter', { vol: 0.8, pan: Math.max(-0.6, Math.min(0.6, e[1] / 1100)), dip: 1 }); break;
    }
  }

  // Kim kimi neyle eledi: [başlık, silah]
  const caption = ({ id, by, how }) => [by ? `${app.nameOf(by)} → ${app.nameOf(id)}` : `${app.nameOf(id)} düştü`, GUNS[how]?.name ?? HOW[how]];

  // kind: HASIMLAR'da düşen vuranın hedefi miydi
  function fallen([, id, , , killer, ruleId, how], self, kind) {
    const law = app.room()?.rules.find((r) => r.id === ruleId);
    const [who, by] = caption({ id, by: killer, how }), parts = [who, by];
    if (law) parts.push(lawName(law));
    if (kind === 'hedef') parts.push('hedefiydi');
    if (killer === self) parts.push(kind ? `+${kind === 'hedef' ? RIVAL.PRIZE : RIVAL.PLAIN}` : `+${(bagged() ? PAY : MONEY).kill}₺`);
    app.toast(parts.join(' · '), killer === self ? 'coin' : 'fall');
    if (id === self || killer === self) app.cry(id, { vol: 0.85 });
    if (kind) { if (id === self) play('fall'); else if (killer === self) play(kind === 'hedef' ? 'ha-vur' : 'ha-bir'); else playAt('swap', { vol: 0.35, pan: 0 }); return; }
    if (killer === self && id !== self) { play('down'); setTimeout(play, 110, 'coin'); } else play(id === self ? 'fall' : 'swap');
  }

  // Kendi uyarılarım: tutukluk, azalan can, basan mürekkep
  let jammed = false, inked = false, beats = 0, nextBeat = 0;
  function alarms(now) {
    const { me } = pilot, on = app.room().phase === 'playing', jam = on && me?.jam > 0;
    if (jam && !jammed) play('jam');
    jammed = jam;
    if (!on) inked = false;
    else if (!inked && !bagged() && !solo() && view.time > ZONE_START - 1.5) { inked = true; if (view.time < ZONE_START + 2) play('ink'); } // sesin vuruşu daralmanın başına denk gelir
    if (!on || !(me?.hp > 0 && me.hp <= LOW)) beats = 0;
    else if (now > nextBeat) { nextBeat = now + 950; play('heart', beats++ < 3 ? 1 : 0.5); }
  }

  // Takımından tek kişi kaldıysa müzik susar: geriye yağmur, lambalar ve ayakta kalan kalır
  let hinted = 0;
  function alone() {
    const room = app.room(), team = mine()?.team, squad = room.players.filter((p) => p.in && p.team === team), up = squad.filter((p) => p.alive);
    const last = !bagged() && !solo() && room.phase === 'playing' && squad.length > 1 && up.length === 1;
    if (last && up[0].id === app.me()?.id && hinted !== room.round) { hinted = room.round; app.toast('Takımından bir tek sen kaldın.', 'solo'); }
    if (!last && room.phase !== 'playing') hinted = 0;
    return last;
  }
  const STREET = ['countdown', 'playing', 'roundEnd'];

  // Tur bitince delillerin dökümü: kim kimi neyle düşürdü
  const evidence = () => view.marks.map((m) => ({ n: m.n, id: m.id, by: m.by, how: GUNS[m.how]?.name ?? HOW[m.how] ?? 'kaza' }));

  // Tutanak: yasa masada yazılır (noir/report.js)
  const venue = () => MAPS[app.room().pvp?.map] ?? '';
  const facts = (by) => ({ no: `${app.room().code}/${app.room().round}`, place: venue(), falls: view.marks.length || null, author: by, photo: view.photo?.url });
  let paper = null;
  const typing = (by, who, what, secret) => { paper = facts(by); return report({ ...paper, who, what, secret }); };
  const sealed = (rule, law) => signed(paper ?? facts(rule.ownerName), law, rule.secret);

  // Maçın sonu: olay dosyası ve paylaşılacak görseli
  const closing = (rank, best, parts) => dossier({ room: app.room(), rank, best, place: venue(), photo: view.photo?.url }, parts);
  const picture = (best) => ({ draw: drawDossier, file: 'olay-dosyasi', dossier: { place: venue(), photo: view.photo?.canvas, wins: app.room().pvp.wins, best, rounds: String(app.room().round), laws: app.room().history } });

  // --- can, mermi ve eşyalar ---------------------------------------------------------

  const kit = createKit($('kit'), $('laws')), nadeKeys = NADES.map((k) => document.querySelector(`#touch [data-nade="${k}"]`));
  function renderKit() {
    const { me } = pilot, room = app.room();
    if (!me || !['playing', 'countdown', 'roundEnd'].includes(room.phase)) return kit.hide();
    kit.show(me, room.pvp.money ?? 0);
    $('kit').classList.toggle('yuk', holds());
    nadeKeys.forEach((el, i) => { el.hidden = holds() ? i > 0 : !(me.nades & (1 << i)); });
    nadeKeys[0].textContent = holds() ? 'At' : 'Bomba';
  }

  const strip = createStrip($('serit'), $('geri'));
  function renderStrip(survey) {
    const room = app.room(), { bag } = view, team = mine()?.team ?? 0, by = bag?.by;
    if (!bag || survey || !STREET.includes(room.phase)) return strip.hide();
    const half = view.burnt === null ? (bag.x < -1 ? 0 : bag.x > 1 ? 1 : null) : view.burnt < 0 ? null : view.burnt;
    strip.show({ team, x: bag.x, w: view.map.w, half, by: !by ? null : by === app.me()?.id ? 'ben' : app.teamOf(by) === team ? 'biz' : 'onlar', name: by ? app.nameOf(by) : '', t: view.time ?? 0, phase: room.phase, wait: load?.[4] ?? 0 });
  }

  // HASIMLAR'ın göstergeleri: süre ve bu turun sırası, hedefin dosyası, dönüş sayacı
  const board = createBoard($('sira'), $('hedef'), $('geri'));
  let ticked = 0, dealt = 0, tops = null;
  function renderBoard(survey) {
    const room = app.room();
    if (!solo() || !desk || survey || !STREET.includes(room.phase)) { if (tops !== false) { tops = false; $('sira').hidden = $('hedef').hidden = true; if (solo()) board.hide(); } return; }
    const { score, left, sir } = desk, { phase } = room; tops = true;
    board.seat(score.map(([id]) => room.all.find((p) => p.id === id) ?? { id, color: 7 }), app.me()?.id);
    board.show({ score, seconds: left, sir, player: (id) => room.all.find((p) => p.id === id), seen: !!pilot.me && preySeen(), big: phase === 'countdown', fallenBy: sir.fell?.by ? app.nameOf(sir.fell.by) : '' });
    if (phase === 'countdown' && dealt !== room.round && sir.prey) { dealt = room.round; play('ha-hedef'); }
    const s = Math.ceil(left);
    if (phase === 'playing' && s <= 10 && s > 0 && s !== ticked) { ticked = s; play('ha-saat'); }
  }
  const preySeen = () => !!desk?.sir.prey && view.bodies.some((b) => b.who === desk.sir.prey && !b.decoy);

  // Tur bitince sırlar açılır: kim kaç hedef vurdu, kimler senin peşindeydi, yasayı kim yazacak
  function reckoning(last, note, open) {
    const room = app.room(), me = app.me()?.id, { table } = last, at = table.findIndex((r) => r.id === me), mine = table[at], final = room.round >= room.rounds;
    if (!open) return [h('b', {}, 'Süre doldu')];
    const title = at < 0 ? `Turu ${app.nameOf(last.winner)} aldı` : !at ? 'Turun birincisi sensin' : at === table.length - 1 ? 'Turun sonuncususun' : `Turda ${at + 1}. oldun`;
    const [best] = [...room.players].sort((a, b) => b.score - a.score || b.wins - a.wins), after = mine?.sought.map(app.nameOf);
    return [h('b', {}, title),
      h('ol', { class: table.length < 5 ? 'tek' : '', style: { '--n': String(table.length < 5 ? table.length : Math.ceil(table.length / 2)) } }, table.map((r, i) => {
        const p = room.all.find((q) => q.id === r.id), what = [r.prizes && `${r.prizes} hedef`, r.others && `${r.others} başka`, r.laws && `yasadan ${r.laws}`, r.downs && `${r.downs} düşme`].filter(Boolean).join(', ');
        return h('li', { class: r.id === me ? 'ben' : '' }, h('i', {}, `${i + 1}.`), token(COLORS[p?.color ?? 7].hex, { bot: p?.bot }), h('b', {}, app.nameOf(r.id)), h('span', {}, what), h('strong', { title: 'Bu tur' }, `+${r.score}`), h('em', { title: 'Maçtaki toplam' }, String(p?.score ?? r.score)));
      })),
      after?.length > 0 && h('span', {}, `Bu tur peşine düşenler: ${after.join(', ')}.`),
      h('span', {}, final ? `Maçı ${best.name} aldı.` : app.room().law && `${note}Yasayı yazacak: ${app.nameOf(last.loser)}.`)];
  }

  // Turun sonucu: çanta kimin yarısında, kimin elinde patladı. open: olay yeri göründü
  function verdict(last, note, open) {
    if (solo()) return reckoning(last, note, open);
    if (last.void) return [h('b', {}, 'Çantaya kimse dokunmadı'), h('span', {}, 'Bu tur sayılmadı, yenisi başlıyor.')];
    const ours = last.winner === mine()?.team, { wins } = app.room().pvp, held = load?.[2];
    return [h('b', {}, `${ours ? 'Tur sizin' : 'Tur onların'}: ${wins[last.winner]} - ${wins[1 - last.winner]}`),
      h('span', {}, `Çanta ${ours ? 'karşı yarıda' : 'sizin yarınızda'}${held ? `, ${app.nameOf(held)} taşırken` : ''} patladı. `, wins[last.winner] >= app.room().pvp.goal ? `Maçı ${TEAMS[last.winner]} aldı.` : app.room().law && `${note}Yasayı, takımından çantaya son dokunan ${app.nameOf(last.loser)} yazacak.`)];
  }

  // --- ekranlar --------------------------------------------------------------------------

  function scores() {
    const room = app.room(), team = mine()?.team ?? 0;
    if (solo()) return [h('h3', { class: 'solo' }, 'Maçın puanı'), h('ol', {}, [...room.players].sort((a, b) => b.score - a.score || b.wins - a.wins || a.id - b.id).map((p) => h('li', {
      class: [LIVE.includes(room.phase) && p.in && !p.alive && 'out', !p.on && 'off', p.id === app.me().id && 'me'].filter(Boolean).join(' '),
    }, dot(p.color), h('b', {}, p.name), !p.bot && p.on && h('span', { class: 'ping', 'data-ping': p.id }), app.reportButton(p), h('strong', {}, String(p.score)))))];
    return [team, 1 - team].flatMap((t) => [
      h('h3', { class: t === team ? 'ours' : 'theirs' }, TEAMS[t], h('strong', {}, String(room.pvp.wins[t]))),
      h('ol', {}, room.players.filter((p) => p.team === t).sort((a, b) => b.score - a.score || a.deaths - b.deaths).map((p) => h('li', {
        class: [LIVE.includes(room.phase) && p.in && !p.alive && 'out', !p.on && 'off', p.id === app.me().id && 'me'].filter(Boolean).join(' '),
      }, dot(p.color), h('b', {}, p.name), !p.bot && p.on && h('span', { class: 'ping', 'data-ping': p.id }), app.reportButton(p), h('strong', { title: 'elediği / düştüğü' }, `${p.score}/${p.deaths}`))))]);
  }

  function shopView() {
    const room = app.room(), { money, kit, cart, total, bag } = room.pvp, me = mine();
    const card = (id, item, slot) => {
      const now = !!cart && cart[slot] === id, own = !now && !bag && (slot === 'gun' ? kit.gun === id : slot === 'armor' ? kit.armor >= ARMOR : !!kit[slot]);
      const back = slot === 'gun' && cart?.gun ? GUNS[cart.gun].price : 0;
      const poor = !now && !own && money + back < item.price;
      return h('button', { type: 'button', class: `ware${now ? ' now' : ''}`, key: `al-${id}`, disabled: own || poor, 'aria-pressed': String(now || own), onclick: () => app.send({ t: 'buy', item: id }) },
        ware(id), h('b', {}, item.name), h('strong', {}, own ? 'Sende var' : now ? 'Aldın, geri ver' : `${item.price}₺`), h('span', {}, item.hint),
        slot === 'gun' && power(item));
    };
    const mates = room.players.filter((p) => p.team === me?.team && p.on), waiting = room.players.filter((p) => !p.ready && p.on && p.in);
    const news = [room.pvp.final && h('p', { class: 'warn' }, `Bu turu alan maçı alır.${room.law ? ' Yasaların etkisi iki kat.' : ''}`), room.newRule && h('p', { class: 'warn' }, `Yeni yasa: `, app.lawText(room.newRule))];
    if (bag || solo()) return armory(me, { news: solo() ? [room.pvp.final && h('p', { class: 'warn' }, `Son tur.${room.law ? ' Yasaların etkisi iki kat.' : ''}`), news[1]] : news, waiting, mates });
    return h('section', { class: 'form shop' },
      h('i', { class: 'timer', 'data-timer': total }),
      h('header', {}, h('h2', {}, room.pvp.final ? 'Karar turu' : `${room.round}. tur`), h('strong', { class: 'money' }, `${money}₺`)),
      news,
      me?.in
        ? [h('div', { class: 'wares' }, Object.entries(GUNS).filter(([id]) => id !== 'pistol').map(([id, g]) => card(id, g, 'gun'))),
          h('div', { class: 'wares' }, Object.entries(GEAR).map(([id, g]) => card(id, g, id))),
          h('button', { type: 'button', class: 'primary', key: 'hazir', 'aria-pressed': String(me.ready), onclick: () => app.send({ t: 'ready' }) }, me.ready ? `Hazırsın, bekleniyor: ${waiting.map((p) => p.name).join(', ')}` : 'Hazırım')]
        : h('p', { class: 'wait' }, 'Sonraki tur oyuna gireceksin.'),
      h('ul', { class: 'mates' }, mates.map((p) => h('li', {}, dot(p.color), h('span', {}, p.name), h('b', {}, `${p.money}₺`), p.ready && !p.bot && h('em', {}, 'hazır')))),
      h('p', { class: 'fine' }, `Tabanca bedava ve hep yanında. Hayatta kalan, eşyalarını sonraki tura taşır. ${WIN_ROUNDS} tur alan takım kazanır.`));
  }

  // EMANET'te ve HASIMLAR'da dükkân yok: silah bedava, zırh ve bombalar herkeste
  function armory(me, { news, waiting, mates }) {
    const room = app.room(), { kit, total, final, goal } = room.pvp, home = me?.team === 1 ? 'sağ' : 'sol';
    return h('section', { class: 'form shop arms' },
      h('i', { class: 'timer', 'data-timer': total }),
      h('header', {}, h('h2', {}, `${final ? (solo() ? 'Son tur' : 'Karar turu') : `${room.round}. tur`}: silahını seç`)),
      news,
      me?.in
        ? [h('div', { class: 'wares' }, Object.entries(GUNS).filter(([id]) => id !== 'pistol').map(([id, g]) => h('button', { type: 'button', class: `ware${kit.gun === id ? ' now' : ''}`, key: `sec-${id}`, disabled: kit.gun === id, 'aria-pressed': String(kit.gun === id), onclick: () => app.send({ t: 'buy', item: id }) },
            ware(id), h('b', {}, g.name), h('strong', {}, kit.gun === id ? 'Seçtin' : 'Seç'), h('span', {}, g.hint), power(g)))),
          h('button', { type: 'button', class: 'primary', key: 'hazir', 'aria-pressed': String(me.ready), onclick: () => app.send({ t: 'ready' }) }, me.ready ? `Hazırsın, bekleniyor: ${waiting.map((p) => p.name).join(', ')}` : 'Hazırım')]
        : h('p', { class: 'wait' }, 'Sonraki tur oyuna gireceksin.'),
      h('ul', { class: 'mates' }, (solo() ? room.players.filter((p) => p.on) : mates).map((p) => h('li', {}, dot(p.color), h('span', {}, p.name), p.ready && !p.bot && h('em', {}, 'hazır')))),
      solo() ? h('p', { class: 'fine' }, h('b', {}, 'Gizli hedefini geri sayımda öğreneceksin. '), 'Silahlar bedava; tabanca, zırh ve üç bomba herkeste var.') : h('p', { class: 'fine' }, me && h('b', {}, `Sizin yarınız haritanın ${home} tarafı. `), `Silahlar bedava; tabanca, zırh ve üç bomba herkeste var. ${goal} tur alan takım kazanır.`));
  }

  // İpuçlarının baktığı durum
  const NADE = [{ key: 3, name: 'el bombasını' }, { key: 4, name: 'sis bombasını' }, { key: 5, name: 'flaşı' }];
  function clue() {
    const { me } = pilot, { cart } = app.room().pvp ?? {}, self = mine(), gun = me && GUNS[me.guns[me.slot]];
    if (!self?.in) return null;
    dashed ||= me?.dashCd > 0;
    const { bag } = view, by = bag?.by, team = self.team, carry = !bag ? null : !by ? 'yerde' : by === app.me()?.id ? 'ben' : app.teamOf(by) === team ? 'biz' : 'onlar';
    if (solo()) {
      const list = desk ? [...desk.score].sort((a, b) => b[1] - a[1] || a[2] - b[2]) : [], alive = !!me && me.hp > 0;
      return { prey: !!desk?.sir.prey, eye: alive && !!desk?.sir.eye, tip: alive && tipped && !preySeen(), last: app.room().law && list.length > 0 && list.at(-1)[0] === self.id && list[0][1] > 0, t: view.time, alive, dashed, ...(me && { hurt: me.hp < me.maxHp * 0.8, loading: me.reload > 0, low: me.ammo[me.slot] <= gun.mag / 4, nade: NADE.find((_, i) => me.nades & (1 << i)) }) };
    }
    return { carry, took, threw, home: !!bag && bag.x < 0 === (team === 0), near: carry === 'onlar' && !!me && Math.hypot(me.x - bag.x, me.y - bag.y) < 260, bought: Object.values(cart ?? {}).some(Boolean), t: view.time, alive: !!me && me.hp > 0, marked, dashed, ...(me && { hurt: me.hp < me.maxHp * 0.8, loading: me.reload > 0, low: me.ammo[me.slot] <= gun.mag / 4, nade: carry === 'ben' ? null : NADE.find((_, i) => me.nades & (1 << i)) }) };
  }

  return {
    clue, alone, evidence, verdict, typing, sealed, closing, picture, caption, bagged, solo, active, input, view, pilot, scores, shopView, mapPicker: () => mapPicker(app), how, howBag, howRival, live,
    mapName: () => MAPS[app.room()?.pvp?.map],
    frame(snap) {
      view.push(snap); pilot.frame(snap);
      if (snap.n === pilot.newest) { load = snap.bag ?? null; desk = snap.sir ? { score: snap.score, left: snap.left, sir: snap.sir } : null; }
    },
    // Müziğin havası: alışverişte gergin, çatışmada sessiz, mürekkep daraldıkça sıkışır
    mood() {
      const { phase } = app.room();
      if (solo()) { const hot = phase === 'playing' && desk ? (15 - desk.left) / 15 : 0; return hot > 0 ? { state: 'ink', close: Math.min(1, hot) } : { state: LIVE.includes(phase) ? 'fight' : 'buy', close: 0 }; } // son on beş saniye
      if (bagged()) return { state: phase === 'playing' && view.hot ? 'ink' : LIVE.includes(phase) ? 'fight' : 'buy', close: view.hot ? Math.min(1, (view.time - SAFE) / (LAST - SAFE)) : 0 }; // tur uzadıkça sıkışır
      const left = (view.time - ZONE_START + 4) / (ZONE_END - ZONE_START + 4);
      if (phase === 'playing' && left > 0) return { state: 'ink', close: Math.min(1, left) };
      return { state: LIVE.includes(phase) ? 'fight' : 'buy' };
    },
    // Maç dışında: ses kesilir, PvP seçiliyse yolun ve haritanın sesleri hazırlanır
    rest() { night(null); strip.hide(); renderBoard(); if (app.room()?.phase === 'lobby' && skin(app.room().mode) === 'pvp') prepareNight(app.room().map); },
    draw(now, dt, survey = false) {
      const room = app.room();
      view.setMap(room.pvp.map);
      pilot.map = view.map;
      input.state.x = app.heading()[0]; input.state.y = app.heading()[1];
      pilot.update(dt, live(), view.bodies.filter((b) => b.id !== app.me()?.id && app.teamOf(b.who) !== mine()?.team));
      view.draw(now, dt, { room, left: app.left(), survey, meId: app.me()?.id, pilot, pointer: input.state.pointer ?? (matchMedia('(pointer: coarse)').matches ? null : { x: innerWidth / 2 + 100, y: innerHeight / 2 }), floor: (px) => kit.floor(px, view.box.top + view.box.height) });
      if (LIVE.includes(room.phase) || room.phase === 'countdown') {
        const { x, y, s } = view.view, b = view.box;
        if (!(pilot.me?.flash > 25)) marks.draw(view.ctx, now, { s, ox: x + view.cam.x, oy: y + view.cam.y, k: view.dpr, box: { left: b.left, top: b.top, right: b.left + b.width, bottom: b.top + b.height, floor: (px) => kit.floor(px, b.top + b.height) }, life: MARK.pvp, who: app.face });
      } else marks.clear();
      renderKit();
      if (solo()) $('serit').hidden = true; else renderStrip(survey);
      renderBoard(survey);
      alarms(now);
      night(room.pvp.map, { near: !STREET.includes(room.phase) ? 0.3 : alone() ? 2.2 : 1, lamp: STREET.includes(room.phase) ? view.hum(now) : null });
    },
    rehearse: (now) => view.rehearse(now),
    mark(m) { marks.add(m); playAt(m.foe ? 'beacon-foe' : 'beacon', { vol: 1, pan: from(m.x, m.y).pan }); },
    reset() { marks.clear(); load = desk = hit = null; tipped = false; view.reset(); view.tour = null; pilot.clear(); pilot.tour = null; input.calm(); },
  };
}
