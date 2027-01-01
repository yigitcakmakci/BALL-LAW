// Oyun gecesinin ekranları: lobideki şerit, puan tablosu ve gecenin gazetesi. Kuralları server/evening.js içindedir.
import { COLORS, EVENING } from './shared.js';
import { FINALE, MODES } from './modes.js';
import { h } from './dom.js';
import { moon, poster, token } from './art/lobby.js';

const { places, win, star } = EVENING;
export const EVENING_RULE = ['Oyun gecesi', `Bütün modlar tek puan tablosunda. Herkesin tek başına oynadığı modlarda ilk üç ${places.join(', ')} puan, takımlı modlarda kazanan takım ${win} puan, her takımın en iyisi ${star} puan daha alır. Sıradaki oyun oylanır: en az üç kişiyseniz meydanda, süre bitince kim hangi halkada duruyorsa oyu odur. Haritayı gecenin sonuncusu seçer. Son maç iki kat sayılır. Ardından final oynanır: önde olan tacı takar, ötekiler kapmaya çalışır; tacı alan gecenin birincisi olur.`];

// Haritayı kim seçiyor; ilk maçtan önce modu da o seçer
export const chooserOf = (room) => room.evening?.picker ?? room.host;
export const underway = (room) => !!room.evening?.matches?.length; // gecenin en az bir maçı oynandı

const nameIn = (e, id) => e.rows.find((r) => r.id === id)?.name ?? '?';

// Oynananlar, sıradaki ve kalan maçlar
export function eveningSteps(e, now) {
  const king = e.crown?.winner && nameIn(e, e.crown.winner);
  return h('ol', { class: 'steps' }, Array.from({ length: e.closed ? e.matches.length : e.goal }, (_, i) => {
    const m = e.matches[i], last = i === e.goal - 1;
    if (m) return h('li', { class: 'done', title: `${MODES[m.mode].name}${m.map ? `, ${m.map}` : ''}: ${m.winner}, ${m.score}` }, poster(m.mode), h('b', {}, MODES[m.mode].name), h('span', {}, m.winner));
    return h('li', { class: i === e.matches.length ? 'now' : '' }, h('b', {}, `${i + 1}. maç`), h('span', {}, i === e.matches.length && now ? now : last ? 'İki kat puan' : ''));
  }), king && h('li', { class: 'done tac', title: `Gece finali: ${king}` }, poster(FINALE), h('b', {}, 'Final'), h('span', {}, king)));
}

// Lobinin üstündeki şerit: önce geceyi açma düğmeleri, ilk maçtan sonra gecenin gidişi
export function eveningBar(room, { host, send }) {
  const e = room.evening;
  if (underway(room)) return eveningSteps(e, e.waiting ? 'Oylanıyor' : `${MODES[room.mode].name}${e.final ? ', iki kat puan' : ''}`);
  if (!e && !host) return null;
  const choice = (goal, text) => h('button', { type: 'button', key: `gece-${goal}`, 'aria-pressed': String((e?.goal ?? 0) === goal), onclick: () => send({ t: 'evening', goal }) }, text);
  return h('div', { class: `evening${e ? ' on' : ''}` }, moon(),
    h('p', {}, h('b', {}, e ? `Oyun gecesi, ${e.goal} maç` : 'Oyun gecesi'), h('span', {}, e ? 'Puanlar tek tabloda birikir. İlk modu oda sahibi seçer, sonrakiler oylanır.' : 'Maçları art arda oynayın, puanlar tek tabloda biriksin. Sıradaki modu oylarsınız.')),
    host && h('div', { class: 'seg', role: 'group', 'aria-label': 'Oyun gecesi' }, choice(0, 'Tek maç'), EVENING.lengths.map((n) => choice(n, `${n} maç`))));
}

// Oy kullanabilenler ve bir moda oy verenler
export const votersOf = (room) => room.players.filter((p) => p.on && !p.bot);
export function ballots(room, mode) {
  const list = room.evening.votes.filter(([, m]) => m === mode).map(([id]) => room.players.find((p) => p.id === id)).filter(Boolean);
  return list.length > 0 && h('i', { class: 'voters', title: list.map((p) => p.name).join(', ') }, list.map((p) => token(COLORS[p.color].hex)));
}

// Oylama meydandaysa panel aday göstermeye yarar: gecede bir kez
export const onField = (room) => !!room.evening?.waiting && !!room.evening.stands;
export const mayName = (room, me) => onField(room) && !room.evening.rows.find((r) => r.id === me)?.named;

// Tablonun üstündeki cümle: oylama sürerken nasıl işlediği, bitince ne çıktığı ve haritayı kimin seçtiği
export function turnLine(room, me) {
  const e = room.evening, mine = e.last === me, who = nameIn(e, e.last), { name, maps } = MODES[room.mode];
  if (onField(room)) return h('p', { class: 'turn mine' }, h('b', {}, 'Oylama meydanda.'), h('span', {}, mayName(room, me) ? 'Listeden bir oyunu aday gösterebilirsin, gecede bir kez. En az kişinin durduğu tabelanın yerine geçer.' : 'Aday gösterme hakkını bu gece kullandın.'));
  if (e.waiting) return h('p', { class: 'turn mine' }, h('b', {}, 'Sıradaki modu oylayın.'), h('span', {}, `En çok oy alan oynanır, eşitlikte kura çekilir. ${e.votes.length} / ${votersOf(room).length} kişi oy verdi.`));
  const { count, drawn, last } = e.poll ?? {}, given = Object.entries(count ?? {}).filter(([, n]) => n).sort((a, b) => b[1] - a[1]);
  const said = last ? `Oylar eşit çıktı, gecenin sonuncusu ${nameIn(e, last)} ${name} dedi.` : !e.poll ? `Sırada ${name} var.` : !drawn ? `Oylamayı ${name} kazandı.` : given.length ? `Oylar eşit çıktı, kurada ${name} çıktı.` : `Kimse oy vermedi, kurada ${name} çıktı.`;
  return h('p', { class: 'turn' }, h('b', {}, said), h('span', {}, [given.length && `${given.map(([id, n]) => `${MODES[id].name} ${n}`).join(', ')}.`, maps && (mine ? 'Gecenin sonuncusu sensin, haritayı sen seçebilirsin.' : `Haritayı gecenin sonuncusu ${who} seçiyor${e.picker === me ? ', istersen sen de değiştirebilirsin' : ''}.`)].filter(Boolean).join(' ')));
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
  h('dl', { class: 'how' }, h('dt', {}, 'Tek başına'), h('dd', {}, `İlk üç: ${places.join(', ')}`), h('dt', {}, 'Takımlı'), h('dd', {}, `Kazanan takım ${win}, her takımın en iyisi +${star}`), h('dt', {}, 'Son maç'), h('dd', {}, 'Bütün puanlar iki kat'), h('dt', {}, 'Final'), h('dd', {}, 'Önde olan tacını herkese karşı korur')));

// Görsele çevrilecek gazete: önce maçlar, sonra haberler
export const eveningPaper = (room) => {
  const e = room.evening, { lead, items } = room.gazette;
  return {
    code: room.code, rounds: `${e.matches.length} maç`, edition: 'Oyun gecesi baskısı',
    gazette: { lead, items: [...e.matches.map((m, i) => ({ title: `${i + 1}. maç: ${MODES[m.mode].name}`, text: `${m.winner} kazandı, ${m.score}.` })), ...items] },
    rank: e.rows.map((r) => ({ name: r.name, color: r.color, score: r.total, note: r.points.map((n) => n ?? '–').join(' + ') })),
  };
};
