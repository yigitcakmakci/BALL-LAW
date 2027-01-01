// Cazgırın manileri. Her beyit iki kişiyi tanıtır: {a} ilk dizede, {b} ikinci dizede çağrılır. Yeni beyit eklemek için
// listeye yazmak yeter; adlar yalın kalmalı ki her adın yanına uysun, kafiye dizenin sonunda olmalı.
export const PAIRS = [
  ['{a} çıktı er meydanına', '{b} yanaşmasın yanına'],
  ['{a} dağ gibi yaslanır', '{b} köşede paslanır'],
  ['{a} vurur, halat gerilir', '{b} bir üflesen devrilir'],
  ['{a} bugün biraz aç', '{b}, yol yakınken kaç'],
  ['{a} annesine yazdı', '{b} kuyusunu kazdı'],
  ['{a} bıyığını burar', '{b} kenarda durur, sorar'],
  ['{a} omuz atar, geçer', '{b} düşer, yasa seçer'],
  ['{a} güvenir pazısına', '{b} kızar kara yazısına'],
  ['{a} yağlandı, kaygandır', '{b} sorsan kahramandır'],
  ['{a} gelir gümbür gümbür', '{b} ister biraz ömür'],
  ['{a} bir omuzla iter', '{b} daha başlamadan biter'],
  ['{a} tutmuş köşe başını', '{b} çatmış iki kaşını'],
  ['{a} düğün pilavı gibi', '{b} tencerenin dibi'],
  ['{a} rüzgârla yarışır', '{b} halata karışır'],
  ['{a} düşer, kabul etmez', '{b} kalkar, yine gitmez'],
  ['{a} bugün pek iddialı', '{b} daha dünden yaralı'],
  ['{a} borcunu unuttu', '{b} yakasından tuttu'],
  ['{a} yasayı ezbere bilir', '{b} düşse de geri gelir'],
  ['{a} dedi, önden buyur', '{b} dedi, önce sen vur'],
  ['{a} evden kaçıp geldi', '{b} terlikle bekledi'],
  ['{a} gel dedi, geldi', '{b} gelmese iyiydi'],
  ['{a} meydanın eskisi', '{b} kenarın tilkisi'],
  ['{a} esnedi, gerindi', '{b} görünce yere indi'],
  ['{a} gelmiş uzak yoldan', '{b} tutsun onu sağ koldan'],
];
// Kişi sayısı tekse sona kalanın beyti
export const SOLO = [
  ['{a} tek gelir, tek gider', 'arada hepsini iter'],
  ['{a} sona kalmış, kızmış', 'adını halata yazmış'],
  ['{a} en sona kaldı', 'tribün bir nefes aldı'],
  ['{a} kimseye eş olmaz', 'meydan onsuz hoş olmaz'],
];
// {a} geçen maçı kazanan, en çok düşen ya da bot olunca
export const CHAMP = [['{a} geçen maçın ağası', '{b} bugün onun belası'], ['{a} geçen maçı kazandı', '{b} üç gün üç gece yandı'], ['{a} kupayı aldı, kaçtı', '{b} arkasından baktı'], ['{a} geldi, burnu havada', '{b} o burnu sever tavada']];
export const FALLEN = [['{a} geçen maç yerdeydi', '{b} üstünden geçen beydi'], ['{a} üstü başı toprak', '{b} bu sefer de ona bak'], ['{a} tribünde yer tuttu', '{b} çekirdeği o yuttu']];
export const ROBOT = [['{a} pilini doldurdu', '{b} onu gözle durdurdu'], ['{a} vidasını sıktı', '{b} karşısına çıktı'], ['{a} kablosunu toplasın', '{b} görünce hoplasın']];

// Maçın beyitleri. law: yasasız maçta yasayı anan beyitler okunmaz. players: { id, bot }, past: geçen maçtan { champ, fallen }. Döner: [{ ids, lines }], herkes bir kez çağrılır
export function verses(players, past = {}, rng = Math.random, law = true) {
  const pull = (list) => list.splice(Math.floor(rng() * list.length), 1)[0], left = [...players], used = new Map();
  const from = (list) => { if (!used.get(list)?.length) used.set(list, law ? [...list] : list.filter((l) => !l.join().includes('yasa'))); return pull(used.get(list)); }; // biten liste baştan karışır, beyit yinelenmez
  const out = [], take = (find) => { const i = left.findIndex(find); return i < 0 ? null : left.splice(i, 1)[0]; };
  const say = (a, list) => { const others = left.filter((p) => !p.bot), b = pull(others.length ? others : left); if (left.includes(b)) left.splice(left.indexOf(b), 1); out.push({ ids: [a.id, b.id], lines: from(list) }); };
  if (left.length > 1) { const p = take((q) => q.id === past.champ); if (p) say(p, CHAMP); }
  if (left.length > 1) { const p = take((q) => q.id === past.fallen); if (p) say(p, FALLEN); }
  let robots = 0;
  while (left.length > 1) {
    const bot = robots < 1 && left.some((p) => !p.bot) && take((p) => p.bot); // maçta en çok bir robot beyti
    if (bot) { robots++; say(bot, ROBOT); } else say(pull(left), PAIRS);
  }
  if (left.length) out.push({ ids: [left[0].id], lines: from(SOLO) });
  for (let i = out.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); if (out[i].ids.length > 1 && out[j].ids.length > 1) [out[i], out[j]] = [out[j], out[i]]; } // tek kalan hep sondadır
  return out;
}
