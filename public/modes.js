// Oyun modları. Yeni mod: buraya adı ve kartları, server/room.js içindeki start()'a maç akışı eklenir.
import { WHAT, WHO } from './shared.js';
import { POINT, PVP_WHAT, PVP_WHO } from './pvp.js';

export const MODES = {
  klasik: { name: 'Klasik', hint: 'Rakiplerini mühürden aşağı it. İlk düşen yasa yazar.', who: WHO, what: WHAT },
  pvp: { name: 'PvP Arena', hint: 'İki takım, silahlar ve para. Turu kaybeden takım yasa yazar.', who: PVP_WHO, what: PVP_WHAT },
};

export const ruleText = (rule, mode = 'klasik') =>
  rule.text ?? `${MODES[mode].who[rule.who].text} ${MODES[mode].what[rule.what].text}`;

// Rüşvet, tahmin ve dava klasikte puanla, PvP'de parayla ödenir
export const worth = (points, mode) => (mode === 'pvp' ? `${points * POINT}₺` : `${points} puan`);
