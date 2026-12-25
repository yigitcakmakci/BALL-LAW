// Oyun gecesinin ekranları: lobideki şerit, puan tablosu ve gecenin gazetesi. Kuralları server/evening.js içindedir.
import { COLORS, EVENING } from './shared.js';
import { MODES } from './modes.js';
import { h } from './dom.js';
import { moon, poster, token } from './art/lobby.js';

const { places, win, star } = EVENING;
export const EVENING_RULE = ['Oyun gecesi', `Üç mod tek puan tablosunda. SUMO'da ilk üç ${places.join(', ')} puan, takımlı modlarda kazanan takım ${win} puan, her takımın en iyisi ${star} puan daha alır. Sonuncu sıradaki modu seçer, son maç iki kat sayılır.`];

// Modu ve haritayı kim seçiyor
export const chooserOf = (room) => room.evening?.picker ?? room.host;
export const underway = (room) => !!room.evening?.matches?.length; // gecenin en az bir maçı oynandı

const nameIn = (e, id) => e.rows.find((r) => r.id === id)?.name ?? '?';

// Oynananlar, sıradaki ve kalan maçlar
export function eveningSteps(e, now) {
  return h('ol', { class: 'steps' }, Array.from({ length: e.closed ? e.matches.length : e.goal }, (_, i) => {
    const m = e.matches[i], last = i === e.goal - 1;
    if (m) return h('li', { class: 'done', title: `${MODES[m.mode].name}${m.map ? `, ${m.map}` : ''}: ${m.winner}, ${m.score}` }, poster(m.mode), h('b', {}, MODES[m.mode].name.split(' ')[0]), h('span', {}, m.winner));
    return h('li', { class: i === e.matches.length ? 'now' : '' }, h('b', {}, `${i + 1}. maç`), h('span', {}, i === e.matches.length && now ? now : last ? 'İki kat puan' : ''));
  }));
}

// Lobinin üstündeki şerit: önce geceyi açma düğmeleri, ilk maçtan sonra gecenin gidişi
export function eveningBar(room, { host, send }) {
  const e = room.evening;
  if (underway(room)) return eveningSteps(e, e.waiting ? 'Seçiliyor' : `${MODES[room.mode].name}${e.final ? ', iki kat puan' : ''}`);
  if (!e && !host) return null;
  const choice = (goal, text) => h('button', { type: 'button', key: `gece-${goal}`, 'aria-pressed': String((e?.goal ?? 0) === goal), onclick: () => send({ t: 'evening', goal }) }, text);
  return h('div', { class: `evening${e ? ' on' : ''}` }, moon(),
    h('p', {}, h('b', {}, e ? `Oyun gecesi, ${e.goal} maç` : 'Oyun gecesi'), h('span', {}, e ? 'Puanlar tek tabloda birikir. İlk modu oda sahibi, sonrakileri gecenin sonuncusu seçer.' : 'Üç modu art arda oynayın, puanlar tek tabloda biriksin. Sonuncu, sıradaki modu seçer.')),
    host && h('div', { class: 'seg', role: 'group', 'aria-label': 'Oyun gecesi' }, choice(0, 'Tek maç'), EVENING.lengths.map((n) => choice(n, `${n} maç`))));
}

// Sıra kimde: tablonun üstündeki cümle
export function turnLine(room, me) {
  const e = room.evening, mine = e.picker === me, who = nameIn(e, e.picker), what = `${MODES[room.mode].name}${room.map ? `, ${MODES[room.mode].maps[room.map]}` : ''}`;
  if (e.waiting) return h('p', { class: `turn${mine ? ' mine' : ''}` }, h('b', {}, mine ? 'Gecenin sonuncusu sensin, sıradaki modu sen seç.' : `Gecenin sonuncusu ${who}, sıradaki modu o seçiyor.`), h('span', {}, 'Az önce oynanan mod seçilemez. Süre biterse kura çekilir.'));
  return h('p', { class: 'turn' }, h('b', {}, `Sırada ${what} var.`), h('span', {}, mine ? 'Maç başlayana kadar modu ve haritayı değiştirebilirsin.' : `Modu ve haritayı ${who} seçiyor.`));
}

// rows: puan sırası. seat(row): lobide oyuncunun adı ve topu, side(row): takım düğmesi
export function standings(e, me, { seat, side } = {}) {
  const plain = (r) => h('div', { class: 'seat' }, token(COLORS[r.color].hex, { bot: r.bot }), h('b', {}, r.name));
  return h('table', { class: `table${side ? ' teams' : ''}` },
    h('thead', {}, h('tr', {}, h('th', {}), h('th', {}, 'Gece tablosu'), e.matches.map((m, i) => h('th', { title: MODES[m.mode].name }, `${i + 1}.`)), h('th', {}, 'Puan'), side && h('th', {}, 'Takım'))),
    h('tbody', {}, e.rows.map((r, i) => h('tr', { class: [r.id === me && 'me', !r.here && 'gone'].filter(Boolean).join(' ') },
      h('td', { class: 'no' }, String(i + 1), r.up !== 0 && h('i', { class: r.up > 0 ? 'up' : 'down', title: r.up > 0 ? `${r.up} sıra yükseldi` : `${-r.up} sıra düştü` }, r.up > 0 ? '▲' : '▼')),
      h('td', { class: 'who' }, (seat ?? plain)(r)),
      r.points.map((n) => h('td', { class: n ? '' : 'nil' }, n === null ? '–' : String(n))),
      h('td', { class: 'sum' }, String(r.total)), side && h('td', {}, side(r))))));
}

// Mod seçilirken haritaların yerinde: puanlar nasıl dağılıyor
export const pointsNote = () => h('div', { class: 'points' }, h('h3', {}, 'Puanlar'),
  h('dl', { class: 'how' }, h('dt', {}, 'SUMO'), h('dd', {}, `İlk üç: ${places.join(', ')}`), h('dt', {}, 'PvP, FERMAN'), h('dd', {}, `Kazanan takım ${win}, her takımın en iyisi +${star}`), h('dt', {}, 'Son maç'), h('dd', {}, 'Bütün puanlar iki kat')));

// Görsele çevrilecek gazete: önce maçlar, sonra haberler
export const eveningPaper = (room) => {
  const e = room.evening, { lead, items } = room.gazette;
  return {
    code: room.code, rounds: `${e.matches.length} maç`, edition: 'Oyun gecesi baskısı',
    gazette: { lead, items: [...e.matches.map((m, i) => ({ title: `${i + 1}. maç: ${MODES[m.mode].name}`, text: `${m.winner} kazandı, ${m.score}.` })), ...items] },
    rank: e.rows.map((r) => ({ name: r.name, color: r.color, score: r.total, note: r.points.map((n) => n ?? '–').join(' + ') })),
  };
};
