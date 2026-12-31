// Divan'ın tarayıcı tarafı: masa, zarf ve mektuplar (public/divan/desk.js), mevsimin defteri, rehber ve harita seçimi.
import { createDesk } from './divan/desk.js';
import { DIVAN_MAPS, LETTERS, LOOT, NOTES, OATH, ORDERS, SEASONS, WALL, YIELD } from './divan/rules.js';
import { COLORS } from './shared.js';
import { play } from './sound.js';
import { onWipe } from './vault.js';
import { chooserOf } from './evening.js';
import { dice, realmPic } from './art/lobby.js';
import { dot, h } from './dom.js';
const { max, min } = Math;

const SHOW = 700; // defter açılmadan önce masaya bakılan süre (ms)

// app: { room(), me(), send(m), flashLaw(id), sheet(): defteri aç }
export function createDivan(app) {
  const root = document.getElementById('divan'), room = () => app.room(), info = () => room()?.divan, active = () => !!info() && room().phase !== 'lobby';
  let last = null, sheetAt = 0, opened = false, heat = 0;
  const desk = createDesk(root, {
    send: app.send, noise: (name, v) => play(name, ...(v === undefined ? [] : [v])), live: () => room()?.phase === 'playing',
    law: (id) => app.flashLaw(id), pad: () => ({ l: innerWidth > 1100 ? 250 : 12, r: innerWidth > 1100 ? 318 : innerWidth > 760 ? 232 : 12, t: innerWidth > 760 ? 34 : 120, b: 118 }),
  });
  const crew = () => info().crew.map((q) => ({ name: q.held ? `${q.name} (bot)` : q.name, hex: COLORS[q.color].hex }));

  function onRoom() {
    const q = info(); if (!q) return;
    if (room().phase !== 'roundEnd') { sheetAt = 0; opened = false; } else if (!sheetAt && !opened) sheetAt = performance.now() + SHOW;
    if (last && last.n === q.crew.length) desk.rename(crew());
  }
  function draw(now, dt) {
    root.hidden = false; heat = max(0, heat - dt * 0.1); desk.draw(now, dt);
    if (sheetAt && now > sheetAt) { sheetAt = 0; opened = true; app.sheet(); }
  }

  // --- ekranlar ---

  // Mevsimin defteri: kim nereden kazandı
  function receipt() {
    const { result, crew: seats } = info(), me = app.me().id, n = room().round, sign = (v) => `${v > 0 ? '+' : ''}${v}`, writer = seats.find((q) => q.id === result.author), rows = result.last ? result.rows.toSorted((a, b) => b.gold - a.gold) : result.rows;
    return h('section', { class: 'form dv-defter' }, h('h2', {}, result.last ? 'Son mevsim de bitti' : `${n}. mevsim bitti`),
      h('table', {}, h('thead', {}, h('tr', {}, ...['Paşa', 'Toprak', 'Söz', 'Yağma', room().law && 'Yasa', 'Bu mevsim', 'Hazine'].filter(Boolean).map((t) => h('th', { scope: 'col' }, t)))),
        h('tbody', {}, ...rows.map((r) => { const q = seats[r.i]; return h('tr', { class: q.id === me ? 'ben' : '' }, h('td', {}, dot(q.color), q.name, r.broke > 0 && h('em', {}, r.broke > 1 ? `${r.broke} sözünden döndü` : 'sözünden döndü')), ...[r.land, r.oath, r.loot, ...(room().law ? [r.law] : []), r.gain].map((v) => h('td', {}, sign(v))), h('td', {}, String(r.gold))); }))),
      !result.last && room().law && writer && h('p', { class: 'dip' }, writer.id === me ? 'Yasayı sen yazacaksın: bu mevsim en az sen kazandın.' : `Yasayı yazacak: ${writer.name}. Bu mevsim en az o kazandı.`));
  }
  const how = () => [
    ['Masa', `Herkes ayrı bir paşa, takım yok. ${SEASONS} mevsim sürer, her mevsimde iki divan toplanır. Sonunda altını en çok olan kazanır.`],
    ['Zarf', `Her divanda en çok ${ORDERS} emir verirsin: kendi toprağından komşusuna ok çek. Bütün zarflar aynı anda açılır.`, `Her divanda en çok ${ORDERS} emir verirsin: kendi toprağına, sonra komşusuna dokun. Bütün zarflar aynı anda açılır.`],
    ['Savaş', 'Kalabalık olan alır. Birlikte saldıranların askeri toplanır, toprağı en çok asker yollayan tutar.'],
    ['Mektup', `Bir paşaya tıkla ve yaz; divan başına ${LETTERS} hakkın var. Kimin kime yazdığını herkes görür, içini yalnız ikiniz bilirsiniz.`, `Bir paşaya dokun ve yaz; divan başına ${LETTERS} hakkın var. Kimin kime yazdığını herkes görür, içini yalnız ikiniz bilirsiniz.`],
    ['Söz', `Tutulan söz iki tarafa da ${OATH} altın getirir. Söz verdiğine saldırırsan yarısını gafil avlarsın ama bunu bütün masa öğrenir.`],
    ['Kale', `Alınmaz, yağmalanır: hazineden en çok ${LOOT} altın gider. Suru ${WALL} asker sayılır.`],
    ['Altın', `Her divan sonunda toprak başına ${YIELD.land}, Payitaht için ${YIELD.crown} altın gelir. Rüşvet bu altından ödenir.`],
    ['Yasa', 'Mevsimde en az kazanan yazar.'],
  ];
  const mapPicker = () => {
    const own = chooserOf(room()) === app.me().id, at = Object.hasOwn(DIVAN_MAPS, room().map ?? '') ? room().map : null;
    return [h('h3', {}, 'Harita'), h('div', { class: 'charts dv-haritalar', role: 'group', 'aria-label': 'Harita' }, [null, ...Object.keys(DIVAN_MAPS)].map((id) => h('button', {
      type: 'button', class: 'chart-pick', key: `harita-${id}`, disabled: !own, title: id ? NOTES[id] : 'Harita kurayla seçilir', 'aria-pressed': String(id === at), onclick: () => app.send({ t: 'map', map: id }),
    }, id ? realmPic(id) : dice(), id ? DIVAN_MAPS[id] : 'Kura'))), h('p', { class: 'note' }, at ? `${NOTES[at]}.` : 'Harita maç başlarken kurayla seçilir.')];
  };
  // Maç sonunda herkesin sicili: sözünün eri mi, değil mi
  const note = (p) => {
    const { broke = 0, kept = 0 } = info()?.crew.find((q) => q.id === p.id) ?? {};
    return [p.wins && `${p.wins} mevsimi önde kapattı`, broke ? `${broke} kez sözünden döndü` : kept ? `verdiği ${kept} sözü tuttu` : 'hiç söz vermedi'].filter(Boolean).join(', ');
  };
  onWipe(() => desk.table.spoil());

  return {
    active, draw, onRoom, receipt, how, mapPicker, note, clue: () => (room().phase === 'playing' ? desk.clue() : null),
    get opened() { return opened; },
    // Sunucudan gelen masa. Zarflar açılınca müzik kızışır
    table(m) { if (!info()) return; if (m.phase === 'acilis' && last?.phase !== 'acilis') heat = 1; last = m; desk.sync(m, crew()); },
    mood: () => ({ state: last?.phase === 'acilis' ? 'war' : 'plan', heat: min(1, heat * 0.6 + (last?.season ?? 0) * 0.08), close: desk.left() < 10 && last?.phase === 'emir' ? 0.6 : (last?.season ?? 0) * 0.08 }),
    rest() { if (last && !info()) this.reset(); if (!root.hidden && !active()) root.hidden = true; },
    reset() { last = null; sheetAt = heat = 0; opened = false; desk.reset(); },
    desk, get last() { return last; },
  };
}
