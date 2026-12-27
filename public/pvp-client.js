// PvP Arena'nın tarayıcı tarafı: öngörü, kontroller, mağaza, skor ve can göstergesi.
import { F_HIDE, MARK } from './shared.js';
import { MAPS, clear, loadMap } from './maps.js';
import { LOOKS } from './night.js';
import { dice, ware } from './art/lobby.js';
import { ARMOR, GEAR, GUNS, MONEY, NADES, TEAMS, WIN_ROUNDS, ZONE_END, ZONE_START, angleOf } from './pvp.js';
import { BattleView } from './battle-render.js';
import { LOW, createKit } from './kit.js';
import { Pilot, battleInput } from './pilot.js';
import { dot, h } from './dom.js';
import { chooserOf } from './evening.js';
import { play, playAt } from './sound.js';
import { Marks } from './marks.js';
import { night, prepareNight } from './noir/ambience.js';
import { dossier, drawDossier } from './noir/dossier.js';
import { report, signed } from './noir/report.js';

const $ = (id) => document.getElementById(id);
const HOW = { frag: 'el bombası', law: 'yasa bombası', dash: 'çarparak', zone: 'mürekkepte kaldı' };
const LIVE = ['playing', 'roundEnd'];
// Mağazadaki çubuklar: hasar, hız, menzil. En güçlü silah çubuğu doldurur
const POWER = [['Hasar', (g) => g.damage * g.pellets / 1.1], ['Hız', (g) => 7.5 / g.every], ['Menzil', (g) => g.range / 17]];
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
export const how = () => [
  ['Hareket', 'WASD', 'Sol altı sürükle'], ['Ateş', 'Fareyle nişan al, sol tuş', 'Sağ altı sürükle, sona itince ateş eder'],
  ['Şarjör', 'R (bitince kendiliğinden)', 'Bitince kendiliğinden'], ['Silah', '1, 2 ya da tekerlek', 'Silah tuşu'],
  ['Bombalar', '3, 4, 5 ya da sağ tuş', 'Bomba tuşları'], ['İşaret', 'F ya da tekerleğe bas; yalnızca takımın görür'], ['Atıl', 'Boşluk; çarptığını yaralar', 'Atıl tuşu; çarptığını yaralar'],
  ['Görüş', 'Yalnızca takımının gördüğü düşman görünür. Silah sesi yerini belli eder.'],
  ['Mürekkep', '50. saniyeden sonra kenarlardan basar, içinde kalan can kaybeder.'],
  ['Yasa', 'Turu kaybeden takımdan ilk düşen yazar, iki takımı da bağlar.'],
];

// app: { room(), me(), send(m), toast(text, kind), nameOf(id), flashLaw(id), pad(el, fn) }
export function createPvp(app) {
  const active = () => app.room()?.mode === 'pvp' && !['lobby', 'final'].includes(app.room().phase);
  const live = () => active() && LIVE.includes(app.room().phase);
  const mine = () => app.room()?.players.find((p) => p.id === app.me()?.id);
  const input = battleInput({
    assist, pad: (fn) => app.pad($('aim'), fn), toWorld: (x, y) => view.toWorld(x, y), enabled: live,
    wantSlot: (slot) => !!pilot.me && pilot.me.slot !== slot && !!pilot.me.guns[slot],
  });
  const pilot = new Pilot({
    send: (k, c) => app.send({ t: 'c', k, v: Math.round(view.shown), c }),
    read: (me, peek) => input.read(me, peek),
    fired: (gun) => { view.fire(app.me()?.id, gun, pilot.me.x, pilot.me.y, angleOf(pilot.me.aim)); play('shot', gun); if (every('shell', 130)) setTimeout(play, gun === 'shotgun' || gun === 'sniper' ? 750 : 400, 'shell'); },
    struck: (x, y, a) => view.chip(x, y, a),
  });
  const view = new BattleView($('arena'), $('stage'), { onEvent });

  // --- takım işareti: F ya da orta tuş ---
  let marked = false, dashed = false; // ipuçları için: bunları zaten yaptım mı
  const marks = new Marks(), canMark = () => active() && !!pilot.me && ['countdown', 'playing'].includes(app.room().phase);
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
  let row = 0, rowAt = 0; // art arda isabetler giderek tizleşir
  function landed() { const now = performance.now(); row = now - rowAt < 900 ? row + 1 : 0; rowAt = now; play('struck', 1, 0.94 + Math.min(row, 8) * 0.045); }

  function onEvent(e) {
    const id = app.me()?.id;
    switch (e[0]) {
      case 'b': if (e[1] !== id) playAt('shot', from(e[2], e[3]), Object.keys(GUNS)[e[4]]); break;
      case 'n': playAt(e[3] < 0 ? 'boom' : 'shot', { ...from(e[1], e[2]), vol: from(e[1], e[2]).vol * 0.6 }, Object.keys(GUNS)[e[3]]); break;
      case 'h': if (e[3] === id) { if (every('wound', 60)) play('wound', Math.min(1, 0.55 + e[5] / 80)); } else if (e[4] === id) { if (every('struck', 45)) landed(); } else if (every('hit', 45)) playAt('hit', from(e[1], e[2]), 0.3); break;
      case 'chip': if (every('chip', 40)) playAt('chip', { ...from(e[1], e[2]), dip: 1 }); break;
      case 'x': playAt('boom', from(e[1], e[2])); break;
      case 'q': playAt('flash', from(e[1], e[2])); break;
      case 's': playAt('smoke', from(e[1], e[2])); break;
      case 'd': playAt('dash', spot(e[1])); break;
      case 'l': playAt('reload', spot(e[1])); break;
      case 't': playAt('dash', spot(e[1])); break;
      case 'w': play('swap'); break;
      case 'k': playAt('shield', from(e[2], e[3])); break;
      case 'f': fallen(e, id); break;
      case 'r': if (e[4] > 1) play('chain', e[4]); app.flashLaw(e[1]); break;
      case 'lamp': playAt('breaker', { ...from(e[1], e[2]), dip: 1 }); break; // tur başında yanan lamba
      case 'photo': playAt('shutter', { vol: 0.8, pan: Math.max(-0.6, Math.min(0.6, e[1] / 1100)), dip: 1 }); break;
    }
  }

  // Kim kimi neyle eledi: [başlık, silah]
  const caption = ({ id, by, how }) => [by ? `${app.nameOf(by)} → ${app.nameOf(id)}` : `${app.nameOf(id)} düştü`, GUNS[how]?.name ?? HOW[how]];

  function fallen([, id, , , killer, ruleId, how], self) {
    const law = app.room()?.rules.find((r) => r.id === ruleId);
    const [who, by] = caption({ id, by: killer, how }), parts = [who, by];
    if (law) parts.push(`${law.ownerName} Yasası`);
    if (killer === self) parts.push(`+${MONEY.kill}₺`);
    app.toast(parts.join(' · '), killer === self ? 'coin' : 'fall');
    if (killer === self && id !== self) { play('down'); setTimeout(play, 110, 'coin'); } else play(id === self ? 'fall' : 'swap');
  }

  // Kendi uyarılarım: tutukluk, azalan can, basan mürekkep
  let jammed = false, inked = false, beats = 0, nextBeat = 0;
  function alarms(now) {
    const { me } = pilot, on = app.room().phase === 'playing', jam = on && me?.jam > 0;
    if (jam && !jammed) play('jam');
    jammed = jam;
    if (!on) inked = false;
    else if (!inked && view.time > ZONE_START - 1.5) { inked = true; if (view.time < ZONE_START + 2) play('ink'); } // sesin vuruşu daralmanın başına denk gelir
    if (!on || !(me?.hp > 0 && me.hp <= LOW)) beats = 0;
    else if (now > nextBeat) { nextBeat = now + 950; play('heart', beats++ < 3 ? 1 : 0.5); }
  }

  // Takımından tek kişi kaldıysa müzik susar: geriye yağmur, lambalar ve ayakta kalan kalır
  let hinted = 0;
  function alone() {
    const room = app.room(), team = mine()?.team, squad = room.players.filter((p) => p.in && p.team === team), up = squad.filter((p) => p.alive);
    const last = room.phase === 'playing' && squad.length > 1 && up.length === 1;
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
    kit.show(me, room.pvp.money);
    nadeKeys.forEach((el, i) => { el.hidden = !(me.nades & (1 << i)); });
  }

  // --- ekranlar --------------------------------------------------------------------------

  function scores() {
    const room = app.room(), team = mine()?.team ?? 0;
    return [team, 1 - team].flatMap((t) => [
      h('h3', { class: t === team ? 'ours' : 'theirs' }, TEAMS[t], h('strong', {}, String(room.pvp.wins[t]))),
      h('ol', {}, room.players.filter((p) => p.team === t).sort((a, b) => b.score - a.score || a.deaths - b.deaths).map((p) => h('li', {
        class: [LIVE.includes(room.phase) && p.in && !p.alive && 'out', !p.on && 'off', p.id === app.me().id && 'me'].filter(Boolean).join(' '),
      }, dot(p.color), h('b', {}, p.name), !p.bot && p.on && h('span', { class: 'ping', 'data-ping': p.id }), app.reportButton(p), h('strong', { title: 'elediği / düştüğü' }, `${p.score}/${p.deaths}`))))]);
  }

  function shopView() {
    const room = app.room(), { money, kit, cart } = room.pvp, me = mine();
    const { total } = room.pvp;
    const card = (id, item, slot) => {
      const now = !!cart && cart[slot] === id, own = !now && (slot === 'gun' ? kit.gun === id : slot === 'armor' ? kit.armor >= ARMOR : !!kit[slot]);
      const back = slot === 'gun' && cart?.gun ? GUNS[cart.gun].price : 0;
      const poor = !now && !own && money + back < item.price;
      return h('button', { type: 'button', class: `ware${now ? ' now' : ''}`, key: `al-${id}`, disabled: own || poor, 'aria-pressed': String(now || own), onclick: () => app.send({ t: 'buy', item: id }) },
        ware(id), h('b', {}, item.name), h('strong', {}, own ? 'Sende var' : now ? 'Aldın, geri ver' : `${item.price}₺`), h('span', {}, item.hint),
        slot === 'gun' && h('div', { class: 'power' }, POWER.flatMap(([name, of]) => [name, h('i', { style: { '--v': Math.round(Math.max(6, Math.min(100, of(item)))) } })])));
    };
    const mates = room.players.filter((p) => p.team === me?.team && p.on), waiting = room.players.filter((p) => !p.ready && p.on && p.in);
    return h('section', { class: 'form shop' },
      h('i', { class: 'timer', 'data-timer': total }),
      h('header', {}, h('h2', {}, room.pvp.final ? 'Karar turu' : `${room.round}. tur`), h('strong', { class: 'money' }, `${money}₺`)),
      room.pvp.final && h('p', { class: 'warn' }, 'Bu turu alan maçı alır. Yasaların etkisi iki kat.'),
      room.newRule && h('p', { class: 'warn' }, `Yeni yasa: `, app.lawText(room.newRule)),
      me?.in
        ? [h('div', { class: 'wares' }, Object.entries(GUNS).filter(([id]) => id !== 'pistol').map(([id, g]) => card(id, g, 'gun'))),
          h('div', { class: 'wares' }, Object.entries(GEAR).map(([id, g]) => card(id, g, id))),
          h('button', { type: 'button', class: 'primary', key: 'hazir', 'aria-pressed': String(me.ready), onclick: () => app.send({ t: 'ready' }) }, me.ready ? `Hazırsın, bekleniyor: ${waiting.map((p) => p.name).join(', ')}` : 'Hazırım')]
        : h('p', { class: 'wait' }, 'Sonraki tur oyuna gireceksin.'),
      h('ul', { class: 'mates' }, mates.map((p) => h('li', {}, dot(p.color), h('span', {}, p.name), h('b', {}, `${p.money}₺`), p.ready && !p.bot && h('em', {}, 'hazır')))),
      h('p', { class: 'fine' }, `Tabanca bedava ve hep yanında. Hayatta kalan, eşyalarını sonraki tura taşır. ${WIN_ROUNDS} tur alan takım kazanır.`));
  }

  // İpuçlarının baktığı durum
  const NADE = [{ key: 3, name: 'el bombasını' }, { key: 4, name: 'sis bombasını' }, { key: 5, name: 'flaşı' }];
  function clue() {
    const { me } = pilot, { cart } = app.room().pvp ?? {}, self = mine(), gun = me && GUNS[me.guns[me.slot]];
    if (!self?.in) return null;
    dashed ||= me?.dashCd > 0;
    return { bought: Object.values(cart ?? {}).some(Boolean), t: view.time, alive: !!me && me.hp > 0, marked, dashed, ...(me && { hurt: me.hp < me.maxHp * 0.8, loading: me.reload > 0, low: me.ammo[me.slot] <= gun.mag / 4, nade: NADE.find((_, i) => me.nades & (1 << i)) }) };
  }

  return {
    clue, alone, evidence, typing, sealed, closing, picture, caption, goal: WIN_ROUNDS, active, input, view, pilot, scores, shopView, mapPicker: () => mapPicker(app), how, live,
    mapName: () => MAPS[app.room()?.pvp?.map],
    frame(snap) { view.push(snap); pilot.frame(snap); },
    // Müziğin havası: alışverişte gergin, çatışmada sessiz, mürekkep daraldıkça sıkışır
    mood() {
      const { phase } = app.room(), left = (view.time - ZONE_START + 4) / (ZONE_END - ZONE_START + 4);
      if (phase === 'playing' && left > 0) return { state: 'ink', close: Math.min(1, left) };
      return { state: LIVE.includes(phase) ? 'fight' : 'buy' };
    },
    // Maç dışında: ses kesilir, PvP seçiliyse yolun ve haritanın sesleri hazırlanır
    rest() { night(null); if (app.room()?.phase === 'lobby' && app.room().mode === 'pvp') prepareNight(app.room().map); },
    draw(now, dt, survey = false) {
      const room = app.room();
      view.setMap(room.pvp.map);
      pilot.map = view.map;
      input.state.x = app.heading()[0]; input.state.y = app.heading()[1];
      pilot.update(dt, live(), view.bodies.filter((b) => b.id !== app.me()?.id && app.teamOf(b.who) !== mine()?.team));
      view.draw(now, dt, { room, left: app.left(), survey, meId: app.me()?.id, pilot, pointer: input.state.pointer ?? (matchMedia('(pointer: coarse)').matches ? null : { x: innerWidth / 2 + 100, y: innerHeight / 2 }) });
      if (LIVE.includes(room.phase) || room.phase === 'countdown') {
        const { x, y, s } = view.view, b = view.box;
        if (!(pilot.me?.flash > 25)) marks.draw(view.ctx, now, { s, ox: x + view.cam.x, oy: y + view.cam.y, k: view.dpr, box: { left: b.left, top: b.top, right: b.left + b.width, bottom: b.top + b.height, floor: (px) => kit.floor(px, b.top + b.height) }, life: MARK.pvp, who: app.face });
      } else marks.clear();
      renderKit();
      alarms(now);
      night(room.pvp.map, { near: !STREET.includes(room.phase) ? 0.3 : alone() ? 2.2 : 1, lamp: STREET.includes(room.phase) ? view.hum(now) : null });
    },
    rehearse: (now) => view.rehearse(now),
    mark(m) { marks.add(m); playAt(m.foe ? 'beacon-foe' : 'beacon', { vol: 1, pan: from(m.x, m.y).pan }); },
    reset() { marks.clear(); view.reset(); view.tour = null; pilot.clear(); pilot.tour = null; input.calm(); },
  };
}
