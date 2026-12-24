// Maç sonu gazetesi. Haberler maç boyunca tutulan sayılardan yazılır, uydurma yoktur.
// Adlara ek getirilmez ("Can'ın" gibi), çünkü ünlü uyumu her adda tutmaz.
import { ruleText } from '../public/shared.js';

const MAX_ITEMS = 5;
const MAX_PER_PERSON = 2;

// players: { id, name, bot, score, wins, ownGoals, deeds }, history: maçta yazılan bütün yasalar
export function writeGazette({ players, history, rng = Math.random }) {
  const rank = [...players].sort((a, b) => b.score - a.score || b.wins - a.wins);
  const deed = (p, key) => p.deeds[key] ?? 0;
  const most = (value) => {
    const p = [...players].sort((a, b) => value(b) - value(a))[0];
    return { p, n: value(p) };
  };
  const news = [];
  const add = (weight, title, text, who) => news.push({ weight: (weight + rng() * 1.5) * (who?.bot ? 0.7 : 1), title, text, who: who?.id ?? null });

  let { p, n } = most((q) => q.ownGoals);
  if (n) add(2 + n * 2, 'Kendi kazdığı kuyu', `${p.name}, kendi yazdığı yasaya ${n} kez düştü.`, p);
  ({ p, n } = most((q) => deed(q, 'bribeIn')));
  if (n) add(3 + n, 'Yılın rüşvetçisi', `${p.name}, yasa yazarken ${n} puan rüşvet aldı.`, p);
  ({ p, n } = most((q) => deed(q, 'bribeOut')));
  if (n > 1) add(2 + n, 'Cömert vatandaş', `${p.name}, istediği yasalar için ${n} puan ödedi.`, p);
  ({ p, n } = most((q) => deed(q, 'first')));
  const laws = (q) => history.filter((r) => r.owner === q.id).length;
  if (n > 2) add(2 + n, 'Meclisin gediklisi', `${p.name} ${n} kez ilk düşen oldu, ${laws(p)} yasa yazdı.`, p);
  ({ p, n } = most((q) => deed(q, 'pushed')));
  if (n > 1) add(1 + n * 0.6, 'Meydanın hâkimi', `${p.name}, ${n} kez birini aşağı itti.`, p);
  ({ p, n } = most((q) => deed(q, 'betWon')));
  if (n > 1) add(2 + n, 'Şehrin falcısı', `${p.name}, sıradaki düşeni ${n} kez bildi.`, p);
  ({ p, n } = most((q) => (deed(q, 'betWon') ? 0 : deed(q, 'betLost'))));
  if (n > 2) add(2 + n, 'Kahveden haberler', `${p.name} ${n} bahis oynadı, hiçbirini tutturamadı.`, p);
  ({ p, n } = most((q) => deed(q, 'solved')));
  if (n) add(2 + n * 2, 'Gizli belge sızdı', `${p.name}, ${n} gizli maddeyi çözdü.`, p);
  ({ p, n } = most((q) => deed(q, 'suitLost')));
  if (n) add(2, 'Dava reddedildi', `${p.name} mahkemeden eli boş döndü.`, p);
  ({ p, n } = most((q) => deed(q, 'guilty')));
  if (n) add(2 + n * 2, 'Sabıka kaydı', `${p.name}, ihbarla ${n} kez suçlu bulundu.`, p);

  const feuds = players.flatMap((a) => Object.entries(a.deeds.victims ?? {}).map(([id, k]) => ({ a, b: players.find((q) => q.id === Number(id)), k })));
  const feud = feuds.filter((f) => f.b).sort((x, y) => y.k - x.k)[0];
  if (feud?.k > 2) add(2 + feud.k * 1.4, 'Kan davası', `${feud.a.name} ${feud.k} kez aynı kişiyi düşürdü: ${feud.b.name}.`, feud.a);

  const [deadly] = [...history].sort((a, b) => b.kills - a.kills);
  if (deadly?.kills) add(2 + deadly.kills, 'En ölümcül yasa', `"${ruleText(deadly)}" ${deadly.kills} kurban aldı. Yazan: ${deadly.ownerName}.`);
  const own = history.findLast((r) => r.text);
  if (own) add(6, 'Halk istedi, yasa oldu', `"${own.text}" Yazan: ${own.ownerName}.`);
  const struck = history.find((r) => r.cancelled);
  if (struck) add(4, 'Mahkemeden iptal', `"${ruleText(struck)}" kaldırıldı. Davayı açan: ${struck.suedBy}.`);
  const secret = history.find((r) => r.wasSecret && !r.solvedBy && !r.dropped);
  if (secret) add(3, 'Sır maç sonuna kadar saklandı', `Karalanan yasa şuymuş: "${ruleText(secret)}" Yazan: ${secret.ownerName}.`);

  const [first, second] = rank, last = rank.at(-1);
  const upset = rank.slice(1).sort((a, b) => b.wins - a.wins)[0];
  if (upset && upset.wins > first.wins) add(5, 'Kupasız şampiyon', `${upset.name} ${upset.wins} tur kazandı ama maç başkasına gitti.`, upset);
  if (last !== first) add(0.5, 'Umut bir sonraki maça', `${last.name} ${last.score} puanla son sırada kaldı.`, last);
  add(0, 'Nüfus sayımı', `Maç boyunca ${players.reduce((s, q) => s + deed(q, 'fell'), 0)} düşüş, ${history.length} yasa.`);

  const count = new Map(), items = [];
  for (const { title, text, who } of news.sort((a, b) => b.weight - a.weight)) {
    if (items.length === MAX_ITEMS) break;
    if (who && (count.get(who) ?? 0) >= MAX_PER_PERSON) continue;
    if (who) count.set(who, (count.get(who) ?? 0) + 1);
    items.push({ title, text });
  }
  return { lead: lead(first, second, deed), items };
}

function lead(w, second, deed) {
  const gap = second ? w.score - second.score : w.score, bribe = deed(w, 'bribeIn');
  const base = { name: w.name, text: `${w.score} puan, ${w.wins} tur.` };
  if (!second) return { ...base, title: 'Rakipsiz' };
  if (gap === 0) return { ...base, title: 'Eşit puan, tek kazanan', text: `${second.name} ile ${w.score} puanda kaldılar.` };
  if (gap === 1) return { ...base, title: 'Kıl payı', text: `${w.score} puan. ${second.name} yalnızca 1 puan geride.` };
  if (!w.wins) return { ...base, title: 'Tek tur kazanmadan', text: `Hiç son kalan olmadı, yine de ${w.score} puanla maçı aldı.` };
  if (bribe >= 4) return { ...base, title: 'Rüşvetle gelen iktidar', text: `${w.score} puanın ${bribe} tanesi rüşvetten.` };
  if (gap >= 8) return { ...base, title: 'Ezici çoğunluk', text: `${w.score} puan. En yakın rakibi ${gap} puan geride.` };
  return { ...base, title: 'Sandıktan çıkan' };
}
