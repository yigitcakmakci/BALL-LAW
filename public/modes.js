// Oyun modları. Yeni mod: buraya adı ve kartları, server/room.js içindeki MATCHES'a maç akışı eklenir.
// maps: seçilebilen haritalar (olan modlar takımlıdır), point: rüşvet ve davada 1 puanın para karşılığı (yoksa puanla ödenir)
import { WHAT, WHO } from './shared.js';
import { MAPS } from './maps.js';
import { POINT, PVP_WHAT, PVP_WHO } from './pvp.js';
import { MAPS as LANDS } from './ferman/land.js';
import { FERMAN_WHAT, FERMAN_WHO, POINT as FERMAN_POINT } from './ferman/rules.js';
import { DURAK_WHAT, DURAK_WHO, POINT as DURAK_POINT } from './durak/rules.js';

export const MODES = {
  klasik: { name: 'SUMO', hint: 'Rakiplerini mühürden aşağı it. İlk düşen yasa yazar.', who: WHO, what: WHAT },
  pvp: { name: 'PvP Arena', hint: 'İki takım, silahlar ve para. Turu kaybeden takım yasa yazar.', who: PVP_WHO, what: PVP_WHAT, maps: MAPS, point: POINT },
  ferman: { name: 'FERMAN', hint: 'Orduyu sen kurar, emri ulakla yollarsın. Savaşı kaybeden takım yasa yazar.', who: FERMAN_WHO, what: FERMAN_WHAT, maps: Object.fromEntries(Object.values(LANDS).map((l) => [l.id, l.name])), point: FERMAN_POINT },
  durak: { name: 'SON DURAK', hint: 'Gece yarısı dolmuş yarışı. Son durağa en son varan yasa yazar.', who: DURAK_WHO, what: DURAK_WHAT, point: DURAK_POINT },
};

export const ruleText = (rule, mode = 'klasik') =>
  rule.text ?? `${MODES[mode].who[rule.who].text} ${MODES[mode].what[rule.what].text}`;

export const worth = (points, mode) => (MODES[mode]?.point ? `${points * MODES[mode].point}₺` : `${points} puan`);
