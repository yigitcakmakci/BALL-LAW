// Maç sonu gazetesi. Haberler maç boyunca tutulan sayılardan yazılır, uydurma yoktur.
// Adlara ek getirilmez ("Can'ın" gibi), çünkü ünlü uyumu her adda tutmaz.
import { MODES, ruleText as textOf, worth } from '../public/modes.js';
import { label } from '../public/yol/works.js';
import { ABOUT } from '../public/parti/about.js';
import { total } from './evening.js';

const MAX_ITEMS = 5;
const MAX_PER_PERSON = 2;

// players: { id, name, bot, score, wins, ownGoals, deeds }, history: maçta yazılan bütün yasalar
// PvP'de score düşürülen rakip sayısıdır; ayrıca team, deaths, shots, hits ve pvp.wins kullanılır. FERMAN'da score ve deaths askerdir.
// derbi.wins atılan gollerdir, score oyuncunun primidir. yol.works yola konan parçalardır. hisar.coop.won: kale sabaha çıktı mı.
export function writeGazette({ players, history, mode = 'klasik', pvp = null, ferman = null, derbi = null, yol = null, hisar = null, divan = null, cevirme = null, parti = null, law = true, rng = Math.random }) {
  const passed = law ? `, ${history.length} yasa çıktı` : '', ruleText = (r) => textOf(r, mode), pay = (n) => worth(n, mode), race = mode === 'durak', caught = race || !!derbi || !!cevirme || !!parti, bag = mode === 'emanet', solo = !!pvp?.solo, often = bag || solo ? 0.25 : 1; // solo: HASIMLAR. often: düşenin döndüğü modlarda düşüşler dört kat sıktır
  const rank = [...players].sort((a, b) => b.score - a.score || b.wins - a.wins);
  const deed = (p, key) => p.deeds[key] ?? 0;
  const most = (value) => {
    const p = [...players].sort((a, b) => value(b) - value(a))[0];
    return { p, n: value(p) };
  };
  const news = [];
  const add = (weight, title, text, who) => news.push({ weight: (weight + rng() * 1.5) * (who?.bot ? 0.7 : 1), title, text, who: who?.id ?? null });

  let { p, n } = most((q) => q.ownGoals);
  if (n && divan) add(2 + n, 'Kendi kazdığı kuyu', `${p.name}, kendi yazdığı yasaya ${n} kez uydu.`, p);
  else if (n && (ferman || hisar)) add(2 + n * 0.25, 'Kendi kazdığı kuyu', `${p.name}, kendi yazdığı yasaya ${n} asker verdi.`, p);
  else if (n && caught) add(2 + n * 0.6, 'Kendi kazdığı kuyu', `${p.name}, kendi yazdığı yasaya ${n} kez yakalandı.`, p);
  else if (n) add(2 + n * 2, 'Kendi kazdığı kuyu', `${p.name}, kendi yazdığı yasaya ${n} kez düştü.`, p);
  ({ p, n } = most((q) => deed(q, 'bribeIn')));
  if (n) add(3 + n, 'Yılın rüşvetçisi', `${p.name}, yasa yazarken ${pay(n)} rüşvet aldı.`, p);
  ({ p, n } = most((q) => deed(q, 'bribeOut')));
  if (n > 1) add(2 + n, 'Cömert vatandaş', `${p.name}, istediği yasalar için ${pay(n)} ödedi.`, p);
  ({ p, n } = most((q) => deed(q, 'first')));
  const laws = (q) => history.filter((r) => r.owner === q.id).length;
  if (n > 2 && !yol && law) add(2 + n, 'Meclisin gediklisi', parti ? `${p.name} ${n} kez turun kaybedeni oldu, ${laws(p)} yasa yazdı.` : cevirme ? `${p.name} ${n} geceyi en az kazançla kapattı, ${laws(p)} yasa yazdı.` : divan ? `${p.name} ${n} mevsimi en az kazançla kapattı, ${laws(p)} yasa yazdı.` : hisar ? `${n} nöbette en çok dayak yiyen kapı ${p.name} nöbetindeydi, ${laws(p)} yasa yazdı.` : derbi ? `${p.name} ${n} golde topu kaptıran oldu, ${laws(p)} yasa yazdı.` : race ? `${p.name} ${n} kez son durağa en son vardı, ${laws(p)} yasa yazdı.` : bag ? `Kaybedilen ${n} turda çantaya takımından son dokunan ${p.name} oldu, ${laws(p)} yasa yazdı.` : ferman ? `${p.name} ${n} kez takımının en ağır kaybını verdi, ${laws(p)} yasa yazdı.` : `${p.name} ${n} kez ilk düşen oldu, ${laws(p)} yasa yazdı.`, p);
  ({ p, n } = most((q) => deed(q, 'pushed')));
  if (ferman) warNews({ players, most, deed, add });
  else if (n > 1 && !parti) add(1 + n * (derbi ? 0.15 : 0.6 * often), 'Meydanın hâkimi', derbi ? `${p.name}, ${n} kez birini yere serdi.` : pvp ? `${p.name}, ${n} rakibini eledi.` : `${p.name}, ${n} kez birini aşağı itti.`, p);
  if (bag) bagNews({ most, deed, add }); else if (solo) rivalNews({ players, most, deed, add }); else if (pvp) battleNews({ players, most, deed, add });
  if (race) roadNews({ players, most, deed, add });
  if (derbi) pitchNews({ players, most, deed, add });
  if (yol) siteNews({ works: yol.works, most, deed, add });
  if (divan) tableNews({ players, most, deed, add });
  const sum = (key) => players.reduce((s, q) => s + deed(q, key), 0);
  if (parti) ABOUT[mode].news({ most: (key) => most((q) => deed(q, key)), all: sum, add, players, parti });
  if (cevirme) chaseNews({ players, most, deed, add });
  if (hisar) watchNews({ players, most, deed, add, won: hisar.coop.won });
  ({ p, n } = most((q) => deed(q, 'betWon')));
  if (n > 1) add(2 + n, 'Şehrin falcısı', `${p.name}, sıradaki düşeni ${n} kez bildi.`, p);
  ({ p, n } = most((q) => (deed(q, 'betWon') ? 0 : deed(q, 'betLost'))));
  if (n > 2) add(2 + n, 'Kahveden haberler', `${p.name} ${n} bahis oynadı, hiçbirini tutturamadı.`, p);
  ({ p, n } = most((q) => deed(q, 'terlik')));
  if (n) add(2 + n * 1.5, 'Adrese teslim terlik', `${p.name}, tribünden attığı terlikle ${n} kişiyi düşürdü.`, p);
  ({ p, n } = most((q) => deed(q, 'solved')));
  if (n) add(2 + n * 2, 'Gizli belge sızdı', `${p.name}, ${n} gizli maddeyi çözdü.`, p);
  ({ p, n } = most((q) => deed(q, 'suitLost')));
  if (n) add(2, 'Dava reddedildi', `${p.name} mahkemeden eli boş döndü.`, p);
  ({ p, n } = most((q) => deed(q, 'guilty')));
  if (n) add(2 + n * 2, 'Sabıka kaydı', `${p.name}, ihbarla ${n} kez suçlu bulundu.`, p);

  const feuds = players.flatMap((a) => Object.entries(a.deeds.victims ?? {}).map(([id, k]) => ({ a, b: players.find((q) => q.id === Number(id)), k })));
  const feud = feuds.filter((f) => f.b).sort((x, y) => y.k - x.k)[0];
  if (feud?.k > 2) add(2 + feud.k * 1.4 * often, 'Kan davası', `${feud.a.name} ${feud.k} kez aynı kişiyi düşürdü: ${feud.b.name}.`, feud.a);

  const [deadly] = [...history].sort((a, b) => b.kills - a.kills);
  if (deadly?.kills && caught) add(2 + deadly.kills / 6, 'Hiç durmayan yasa', `"${ruleText(deadly)}" ${deadly.kills} kez uygulandı. Yazan: ${deadly.ownerName}.`);
  else if (deadly?.kills && divan) add(2 + deadly.kills / 4, 'Hiç durmayan yasa', `"${ruleText(deadly)}" ${deadly.kills} kez uygulandı. Yazan: ${deadly.ownerName}.`);
  else if (deadly?.kills) add(ferman || hisar ? 2 + deadly.kills / (hisar ? 20 : 8) : 2 + deadly.kills * often, 'En ölümcül yasa', `"${ruleText(deadly)}" ${deadly.kills} ${ferman || hisar ? 'askere mal oldu' : 'kurban aldı'}. Yazan: ${deadly.ownerName}.`);
  const own = history.findLast((r) => r.text);
  if (own) add(6, 'Halk istedi, yasa oldu', `"${own.text}" Yazan: ${own.ownerName}.`);
  const struck = history.find((r) => r.cancelled);
  if (struck) add(4, 'Mahkemeden iptal', `"${ruleText(struck)}" kaldırıldı. Davayı açan: ${struck.suedBy}.`);
  const secret = history.find((r) => r.wasSecret && !r.solvedBy && !r.dropped);
  if (secret) add(3, 'Sır maç sonuna kadar saklandı', `Karalanan yasa şuymuş: "${ruleText(secret)}" Yazan: ${secret.ownerName}.`);

  if (ferman) add(0, 'Nüfus sayımı', `Maç boyunca ${players.reduce((s, q) => s + deed(q, 'fell'), 0)} asker düştü${passed}.`);
  if (ferman) return { lead: teamLead(ferman.wins, players, MODES.ferman.teams, 3), items: choose(news) };
  if (pvp) add(0, 'Nüfus sayımı', `Maç boyunca ${players.reduce((s, q) => s + deed(q, 'fell'), 0)} kayıp${passed}.`);
  if (solo) return { lead: rivalLead(rank[0], rank[1], deed), items: choose(news) };
  if (pvp) return { lead: teamLead(pvp.wins, players, MODES[mode].teams), items: choose(news) };

  if (parti?.wins) return { lead: teamLead(parti.wins, players, MODES[mode].teams, 5, 'puan topladı'), items: choose(news) };
  if (parti) return { lead: { name: rank[0].name, ...ABOUT[mode].lead(rank[0], rank[1], deed) }, items: choose(news) };

  if (hisar) {
    const all = (key) => players.reduce((s, q) => s + deed(q, key), 0);
    add(0, 'Gecenin bilançosu', `Kapılara gelen ${all('h_oldurdu')} asker düştü${passed}.`);
    return { lead: watchLead(hisar, rank[0]), items: choose(news) };
  }

  if (divan) {
    const all = (key) => players.reduce((s, q) => s + deed(q, key), 0), given = all('v_soz') + all('v_dondu');
    add(0, 'Divanın bilançosu', `${all('v_mektup')} mektup yazıldı, ${!given ? 'kimse söz vermedi' : !all('v_dondu') ? `verilen ${given} sözün hepsi tutuldu` : all('v_soz') ? `verilen ${given} sözün ${all('v_dondu')} tanesi tutulmadı` : `verilen ${given} sözün hiçbiri tutulmadı`}.`);
    return { lead: tableLead(rank[0], rank[1], deed), items: choose(news) };
  }

  if (derbi) {
    const all = (key) => players.reduce((s, q) => s + deed(q, key), 0);
    add(0, 'Maçın bilançosu', `${all('d_sut')} şut, ${derbi.wins[0] + derbi.wins[1]} gol, ${all('d_kart')} kart${passed}.`);
    return { lead: pitchLead(derbi.wins, players, deed), items: choose(news) };
  }

  const [first, second] = rank, last = rank.at(-1);
  if (cevirme) {
    const all = (key) => players.reduce((s, q) => s + deed(q, key), 0), champ = [...rank].sort((a, b) => b.wins - a.wins)[0];
    if (champ !== first && champ.wins > first.wins) add(5, 'Kupa onda, para başkasında', `${champ.name} ${champ.wins} geceyi önde kapattı ama kasası yetmedi.`, champ);
    if (last !== first) add(0.5, 'Mazot parası çıkmadı', `${last.name} semtten ${last.score}₺ ile son sırada ayrıldı.`, last);
    add(0, 'Semtin bilançosu', `${all('c_inen')} yolcu yerine vardı, ${all('c_ceza')} ceza kesildi${passed}.`);
    return { lead: chaseLead(first, second, deed), items: choose(news) };
  }
  if (yol) {
    const champ = [...rank].sort((a, b) => b.wins - a.wins)[0], sum = yol.works.reduce((s, q) => s + (q.caught ?? 0), 0);
    if (champ !== first && champ.wins > first.wins) add(5, 'Kupa onda, para başkasında', `${champ.name} ${champ.wins} yarışta birinci oldu ama kasası yetmedi.`, champ);
    if (last !== first) add(0.5, 'Mazot parası çıkmadı', `${last.name} şantiyeyi ${last.score}₺ ile son sırada kapattı.`, last);
    if (yol.works.length) add(0, 'Yolun bilançosu', `Yola ${yol.works.length} parça kondu, ${sum ? `${sum} kez birini yakaladılar` : 'hiçbiri kimseyi yakalamadı'}.`);
    return { lead: siteLead(first, second), items: choose(news) };
  }
  if (race) {
    const champ = [...players].sort((a, b) => b.wins - a.wins)[0];
    if (champ !== first && champ.wins > first.wins) add(5, 'Kupa onda, para başkasında', `${champ.name} ${champ.wins} seferde birinci oldu ama kasası yetmedi.`, champ);
    if (last !== first) add(0.5, 'Benzin parası çıkmadı', `${last.name} geceyi ${last.score}₺ ile son sırada kapattı.`, last);
    add(0, 'Günün hasılatı', `Hat boyunca ${players.reduce((s, q) => s + deed(q, 'd_boarded'), 0)} yolcu taşındı${passed}.`);
    return { lead: roadLead(first, second), items: choose(news) };
  }
  const upset = rank.slice(1).sort((a, b) => b.wins - a.wins)[0];
  if (upset && upset.wins > first.wins) add(5, 'Kupasız şampiyon', `${upset.name} ${upset.wins} tur kazandı ama maç başkasına gitti.`, upset);
  if (last !== first) add(0.5, 'Umut bir sonraki maça', `${last.name} ${last.score} puanla son sırada kaldı.`, last);
  add(0, 'Nüfus sayımı', `Maç boyunca ${players.reduce((s, q) => s + deed(q, 'fell'), 0)} düşüş${passed}.`);

  return { lead: lead(first, second, deed), items: choose(news) };
}

// Oyun gecesinin gazetesi: maçların toplamından çıkan haberler
export function writeEvening(evening, rng = evening.rng) {
  const { matches } = evening, rows = evening.standing(), [first, second] = rows, end = rows.length - 1, news = [], count = matches.length;
  const add = (weight, title, text, who) => news.push({ weight: (weight + rng() * 1.5) * (who?.bot ? 0.7 : 1), title, text, who: who?.id ?? null });
  const line = (key, min, weight, title, text) => { const p = [...rows].sort((a, b) => (b.deeds[key] ?? 0) - (a.deeds[key] ?? 0))[0], n = p?.deeds[key] ?? 0; if (n >= min) add(weight + n * 0.4, title, text(p.name, n), p); };

  const laws = [...rows].sort((a, b) => b.laws - a.laws)[0];
  if (laws?.laws > 2) add(3 + laws.laws * 0.3, 'Meclis bir kişiye çalıştı', `${laws.name} gece boyunca ${laws.laws} yasa yazdı.`, laws);
  const unheard = rows.filter((r) => !r.heard).sort((a, b) => b.votes - a.votes)[0];
  if (unheard?.votes > 1) add(4 + unheard.votes, 'Sandıktan bir türlü çıkamadı', `${unheard.name} sıradaki oyun için ${unheard.votes} kez oy verdi, hiçbiri kazanmadı.`, unheard);
  const feud = rows.flatMap((a) => Object.entries(a.foes).map(([name, k]) => ({ a, name, k }))).sort((x, y) => y.k - x.k)[0];
  if (feud?.k > 3) add(3 + feud.k * 0.6, 'Bütün geceye yayılan husumet', `${feud.a.name} gece boyunca ${feud.k} kez aynı kişiyi düşürdü: ${feud.name}.`, feud.a);
  line('bribeIn', 3, 3, 'Rüşvet çarkı', (who, n) => `${who} gece boyunca ${n} puanlık rüşvet kabul etti.`);
  line('solved', 2, 3, 'Sır tutulmuyor', (who, n) => `${who} gece boyunca ${n} gizli maddeyi çözdü.`);
  line('suitLost', 2, 3, 'Mahkeme kapısında bir gece', (who, n) => `${who} açtığı davaların ${n} tanesini kaybetti.`);

  const pairs = new Map(); // aynı takımda birlikte kazananlar
  for (const m of matches) if (MODES[m.mode].teams) for (const a of m.winners) for (const b of m.winners) if (a < b) pairs.set(`${a} ile ${b}`, (pairs.get(`${a} ile ${b}`) ?? 0) + 1);
  const pair = [...pairs].sort((a, b) => b[1] - a[1])[0];
  if (pair?.[1] > 1) add(5, 'Bozulmayan ittifak', `${pair[0]} ${pair[1]} takım maçını birlikte kazandı.`);
  const all = rows.find((r) => new Set(matches.filter((m) => m.winners.includes(r.name)).map((m) => m.mode)).size === Object.keys(MODES).length);
  if (all) add(8, 'Her dalda birden', `${all.name} bütün modlarda maç kazandı.`, all);
  if (count > 1) {
    const before = rows.find((r) => r.places.at(-2) === 0);
    if (before && before !== first) add(7, 'Son maçta tabela değişti', `${before.name} son maça lider girdi, ${rows.indexOf(before) + 1}. sırada bitirdi.`, before);
    const climb = rows.slice(1).map((r) => ({ r, n: Math.max(0, ...r.places.filter(Number.isFinite)) - rows.indexOf(r) })).sort((a, b) => b.n - a.n)[0];
    if (climb?.n > 2) add(3 + climb.n, 'Merdiveni üçer üçer çıktı', `${climb.r.name}, ${rows.indexOf(climb.r) + climb.n + 1}. sıradan ${rows.indexOf(climb.r) + 1}. sıraya yükseldi.`, climb.r);
  }
  const { crown } = evening, was = crown?.winner && rows.find((r) => r.id === crown.leader);
  if (was && was !== first) add(9, 'Taç el değiştirdi', `${was.name} finale önde girdi. ${first.name} tacı bitime ${crown.secs} saniye kala aldı.`, was);
  else if (was) add(7, 'Taç yerinde kaldı', `${was.name} finalde ${count > 0 && rows.length > 2 ? 'herkese karşı' : 'rakibine karşı'} ${crown.left} taşla dayandı.`, was);
  const deadly = matches.filter((m) => m.deadly).map((m) => ({ ...m, k: m.deadly.kills / ({ emanet: 4, hasimlar: 4, ferman: 8, hisar: 20, durak: 6, derbi: 6, divan: 4, cevirme: 6 }[m.mode] ?? 1) })).sort((a, b) => b.k - a.k)[0];
  if (deadly) add(4, 'Gecenin en ölümcül yasası', `"${deadly.deadly.text}" ${deadly.deadly.kills} ${{ ferman: 'askere mal oldu', hisar: 'askere mal oldu', durak: 'kez uygulandı', derbi: 'kez uygulandı', divan: 'kez uygulandı', cevirme: 'kez uygulandı' }[deadly.mode] ?? 'kurban aldı'}. Yazan: ${deadly.deadly.by}.`);
  if (rows[end] && rows[end] !== first) add(1, 'Umut bir sonraki geceye', `${rows[end].name} geceyi ${total(rows[end])} puanla son sırada kapattı.`, rows[end]);
  const written = matches.reduce((a, m) => a + m.laws, 0);
  add(0, 'Gecenin bilançosu', `${count} maç oynandı${written ? `, ${written} yasa yazıldı` : ''}.`);
  return { lead: first ? was && was !== first ? { name: first.name, title: 'Finalde tacı kaptı', text: `Tabloda ${total(first)} puanı vardı, ${was.name} ${total(was)} puanla öndeydi. Son sözü final söyledi.` } : eveningLead(first, second, rows) : { name: '?', title: 'Gece erken bitti', text: '' }, items: choose(news) };
}

function eveningLead(w, second, rows) {
  const sum = total(w), gap = second ? sum - total(second) : sum, low = rows.length - 1;
  const base = { name: w.name, title: 'Gecenin iktidarı', text: `${sum} puan, ${w.won} maç galibiyeti.` };
  if (second && gap === 0) return { ...base, title: 'Eşit puan, tek kazanan', text: `${second.name} ile ${sum} puanda kaldılar.` };
  if (low > 1 && w.places.slice(0, -1).some((x) => x >= low)) return { ...base, title: 'Küllerinden doğdu', text: `Gecenin ortasında sonuncuydu, ${sum} puanla birinci bitirdi.` };
  if (gap <= 2) return { ...base, title: 'Kıl payı', text: `${sum} puan. ${second.name} yalnızca ${gap} puan geride.` };
  if (w.places.length > 2 && w.places.every((x) => x === 0)) return { ...base, title: 'Zirveyi hiç bırakmadı', text: `İlk maçtan son maça lider, ${sum} puan.` };
  if (gap >= 8) return { ...base, title: 'Ezici çoğunluk', text: `${sum} puan. En yakın rakibi ${gap} puan geride.` };
  return base;
}

function choose(news) {
  const count = new Map(), items = [];
  for (const { title, text, who } of news.sort((a, b) => b.weight - a.weight)) {
    if (items.length === MAX_ITEMS) break;
    if (who && (count.get(who) ?? 0) >= MAX_PER_PERSON) continue;
    if (who) count.set(who, (count.get(who) ?? 0) + 1);
    items.push({ title, text });
  }
  return items;
}

function battleNews({ players, most, deed, add }) {
  const line = (weight, min, key, title, text) => { const { p, n } = most((q) => deed(q, key)); if (n >= min) add(weight + n, title, text(p.name, n), p); };
  line(3, 1, 'clutch', 'Tek başına', (who, n) => `${who}, ${n} turu takımında tek kalıp kazandı.`);
  line(2, 2, 'by_dash', 'Kafa atarak', (who, n) => `${who}, ${n} rakibini silahsız, çarparak eledi.`);
  line(1, 3, 'by_sniper', 'Uzaktan sevgiler', (who, n) => `${who}, keskin nişancıyla ${n} kişi eledi.`);
  line(2, 2, 'by_frag', 'Paket servis', (who, n) => `${who}, el bombasıyla ${n} kişi eledi.`);
  line(5, 1, 'own', 'Elinde patladı', (who, n) => `${who}, ${n} kez kendi bombasıyla düştü.`);
  line(3, 1, 'drowned', 'Mürekkebe battı', (who, n) => `${who}, daralan alanda ${n} kez kaldı.`);
  const { p: lawyer, n: income } = most((q) => deed(q, 'lawMoney'));
  if (income >= 600) add(3 + income / 300, 'Yasadan geçinen', `${lawyer.name}, yazdığı yasalardan ${income}₺ kazandı.`, lawyer);
  const wild = players.filter((q) => q.shots >= 60).sort((a, b) => a.hits / a.shots - b.hits / b.shots)[0];
  if (wild) add(3.5, 'Duvarlar şikâyetçi', `${wild.name} ${wild.shots} el ateş etti, ${wild.hits} isabet buldu.`, wild);
}

// EMANET: sayılar çantadan gelir (server/emanet.js, endRound)
function bagNews({ most, deed, add }) {
  const line = (weight, min, key, title, text, k) => { const { p, n } = most((q) => deed(q, `e_${key}`)); if (n >= min) add(weight + n * k, title, text(p.name, n), p); };
  line(4, 1, 'elde', 'Elinde patladı', (who, n) => `Çanta patladığında onu taşıyan ${n} kez ${who} oldu.`, 1);
  line(2, 20, 'sure', 'Emanet ona emanet', (who, n) => `${who}, çantayı maç boyunca ${n} saniye taşıdı.`, 0.03);
  line(3, 2, 'kapkac', 'Kapkaç', (who, n) => `${who}, çarparak ${n} kez çanta düşürttü.`, 0.6);
  line(1, 5, 'atis', 'Sıcak patates', (who, n) => `${who}, çantayı ${n} kez başından attı.`, 0.15);
}

// HASIMLAR: sayılar düşüşlerden ve hedef listesinden gelir (server/hasimlar.js)
function rivalNews({ players, most, deed, add }) {
  const line = (weight, min, key, title, text, k) => { const { p, n } = most((q) => deed(q, key)); if (n >= min) add(weight + n * k, title, text(p.name, n), p); };
  line(3, 6, 's_hedef', 'Dosyaları tek tek kapattı', (who, n) => `${who}, gizli hedeflerinden ${n} tanesini vurdu.`, 0.12);
  line(2, 6, 's_baska', 'Önüne gelene', (who, n) => `${who}, hedefi olmayan ${n} kişiyi vurdu.`, 0.15);
  line(2, 8, 's_peste', 'Herkes onun peşinde', (who, n) => `${who}, maç boyunca ${n} kez birinin hedefi oldu.`, 0.12);
  line(2, 3, 's_yasa', 'Yasadan geçinen', (who, n) => `${who}, yazdığı yasalardan ${n} puan aldı.`, 0.3);
  line(2, 3, 'by_dash', 'Kafa atarak', (who, n) => `${who}, ${n} rakibini silahsız, çarparak eledi.`, 0.4);
  line(1, 6, 'by_sniper', 'Uzaktan sevgiler', (who, n) => `${who}, keskin nişancıyla ${n} kişi eledi.`, 0.15);
  line(4, 1, 'own', 'Elinde patladı', (who, n) => `${who}, ${n} kez kendi bombasıyla düştü.`, 0.5);
  const calm = players.filter((q) => deed(q, 's_hedef') >= 4 && !deed(q, 's_baska'))[0];
  if (calm) add(6, 'Yanlış adama ateş etmedi', `${calm.name} maç boyunca hedefinden başkasını düşürmedi.`, calm);
  const wild = players.filter((q) => q.shots >= 120).sort((a, b) => a.hits / a.shots - b.hits / b.shots)[0];
  if (wild) add(3, 'Duvarlar şikâyetçi', `${wild.name} ${wild.shots} el ateş etti, ${wild.hits} isabet buldu.`, wild);
}

function rivalLead(w, second, deed) {
  const gap = second ? w.score - second.score : w.score, hits = deed(w, 's_hedef'), base = { name: w.name, title: 'Hasmı kalmadı', text: `${w.score} puan, vurduğu ${hits} hedef.` };
  if (!second) return { ...base, title: 'Rakipsiz' };
  if (gap === 0) return { ...base, title: 'Eşit puan, tek kazanan', text: `${second.name} ile ${w.score} puanda kaldılar.` };
  if (gap <= 3) return { ...base, title: 'Bir hedef farkla', text: `${w.score} puan. ${second.name} yalnızca ${gap} puan geride.` };
  if (deed(w, 's_baska') > hits * 2) return { ...base, title: 'Hedef gözetmeden', text: `${w.score} puanı daha çok hedefi olmayanlardan topladı.` };
  if (!w.wins) return { ...base, title: 'Sessiz sedasız', text: `Hiçbir turu birinci bitirmedi, yine de ${w.score} puanla maçı aldı.` };
  if (gap >= 15) return { ...base, title: 'Bütün defterleri kapattı', text: `${w.score} puan. En yakın rakibi ${gap} puan geride.` };
  return base;
}

// SON DURAK: sayılar yarıştan gelir (public/durak/race.js, tally)
function roadNews({ players, most, deed, add }) {
  const line = (weight, min, key, title, text, k = 0.5) => { const { p, n } = most((q) => deed(q, `d_${key}`)); if (n >= min) add(weight + n * k, title, text(p.name, n), p); };
  line(2, 4, 'crash', 'Sigortacılar kapıda', (who, n) => `${who}, trafikteki ${n} araca çarptı.`);
  line(2, 3, 'red', 'Işık mı, o da ne', (who, n) => `${who}, ${n} kez kırmızıda geçti.`);
  line(3, 2, 'grabbed', 'Yolcu kapma yarışı', (who, n) => `${who}, rakiplerinden ${n} yolcu kaptı.`);
  line(2, 3, 'lost', 'Kapıyı tutamadı', (who, n) => `${who}, yolda ${n} yolcusunu kaybetti.`);
  line(1, 12, 'close', 'Kıl payı', (who, n) => `${who}, ${n} aracın dibinden sıyrıldı.`, 0.12);
  line(2, 3, 'missed', 'Kaptan, inecek vardı', (who, n) => `${who}, ${n} yolcuyu durağında indirmedi.`);
  line(3, 2, 'yolda', 'Son durağı göremedi', (who, n) => `${who}, ${n} seferde yolda kaldı.`, 1.5);
  const { p, n } = most((q) => deed(q, 'd_yol'));
  if (n >= 60) add(2 + n / 60, 'Bozuk para krallığı', `${p.name}, yolculardan ${n}₺ topladı.`, p);
}

function roadLead(w, second) {
  const gap = second ? w.score - second.score : w.score, base = { name: w.name, title: 'Hattın sahibi', text: `Kasasında ${w.score}₺, ${w.wins} birincilik.` };
  if (!second) return { ...base, title: 'Rakipsiz' };
  if (gap === 0) return { ...base, title: 'Eşit kasa, tek kazanan', text: `${second.name} ile ${w.score}₺ üzerinde kaldılar.` };
  if (gap <= 15) return { ...base, title: 'Kıl payı', text: `Kasasında ${w.score}₺. ${second.name} yalnızca ${gap}₺ geride.` };
  if (!w.wins) return { ...base, title: 'Birinci gelmeden zengin', text: `Hiçbir seferde ilk varmadı, yine de ${w.score}₺ ile maçı aldı.` };
  if (gap >= 150) return { ...base, title: 'Hattı kapattı', text: `Kasasında ${w.score}₺. En yakın rakibi ${gap}₺ geride.` };
  return base;
}

// Yol Çalışması: sayılar yarıştan (server/yol.js) ve yoldaki parçalardan gelir
function siteNews({ works, most, deed, add }) {
  const line = (weight, min, key, title, text, k = 0.5) => { const { p, n } = most((q) => deed(q, key)); if (n >= min) add(weight + n * k, title, text(p.name, n), p); };
  line(2, 3, 'y_moloz', 'Moloz yağmuru', (who, n) => `${who}, rakiplerini ${n} kez moloza buladı.`, 0.3);
  line(2, 3, 'y_devir', 'Kepçeden lunapark', (who, n) => `${who}, kovasıyla ${n} rakibini havaya kaldırdı.`, 0.3);
  line(1, 12, 'y_yakalandi', 'Sakar operatör', (who, n) => `${who}, parçalara ve moloza ${n} kez yakalandı.`, 0.12);
  line(3, 2, 'y_yolda', 'Mesai bitti, yol bitmedi', (who, n) => `${who}, ${n} yarışta süreye yetişemedi.`, 1.5);
  const boss = [...new Set(works.map((p) => p.owner.id))].map((id) => works.filter((p) => p.owner.id === id)).sort((a, b) => b.length - a.length)[0];
  if (boss?.length > 1) add(2 + boss.length, 'Müteahhidin gözdesi', `${boss[0].owner.name} ${works.length} parçanın ${boss.length} tanesini tek başına koydu.`, boss[0].owner);
  const [worst] = [...works].sort((a, b) => (b.caught ?? 0) - (a.caught ?? 0)), [own] = works.filter((p) => p.own).sort((a, b) => b.own - a.own);
  if (worst?.caught > 4) add(3 + worst.caught / 10, 'Yolun en belalı parçası', `${label(worst)} ${worst.caught} kez birini yakaladı.`);
  if (own) add(3 + own.own * 0.6, 'Kendi kazdığı kuyu', `${own.owner.name}, yola kendi koyduğu parçaya ${own.own} kez yakalandı.`, own.owner);
}

function siteLead(w, second) {
  const gap = second ? w.score - second.score : w.score, base = { name: w.name, title: 'İhale onda kaldı', text: `Kasasında ${w.score}₺, ${w.wins} birincilik.` };
  if (!second) return { ...base, title: 'Tek teklif' };
  if (gap === 0) return { ...base, title: 'Eşit kasa, tek kazanan', text: `${second.name} ile ${w.score}₺ üzerinde kaldılar.` };
  if (gap <= 15) return { ...base, title: 'Kıl payı', text: `Kasasında ${w.score}₺. ${second.name} yalnızca ${gap}₺ geride.` };
  if (!w.wins) return { ...base, title: 'Birinci gelmeden zengin', text: `Hiçbir yarışı kazanmadı, yine de ${w.score}₺ ile maçı aldı.` };
  if (gap >= 150) return { ...base, title: 'Şantiyenin patronu', text: `Kasasında ${w.score}₺. En yakın rakibi ${gap}₺ geride.` };
  return base;
}

// Hisar Nöbeti: sayılar nöbetlerin cetvelinden gelir (server/hisar.js, endRound)
function watchNews({ players, most, deed, add, won }) {
  const line = (weight, min, key, title, text, k) => { const { p, n } = most((q) => deed(q, `h_${key}`)); if (n >= min) add(weight + n * k, title, text(p.name, n), p); };
  line(2, 40, 'oldurdu', 'Karanlıkta iyi görüyor', (who, n) => `${who} komutasındaki bölükler gece boyunca ${n} asker düşürdü.`, 0.01);
  line(3, 10, 'yardim', 'Komşuluk ölmemiş', (who, n) => `${who}, başkalarının kapısında ${n} asker düşürdü.`, 0.04);
  line(3, 8, 'zift', 'Kazan hep kaynadı', (who, n) => `${who}, döktüğü ziftle ${n} askeri yakaladı.`, 0.05);
  line(3, 2, 'dustu', 'Kapıcı aranıyor', (who, n) => `Gece boyunca en çok kırılan kapı ${who} nöbetindeydi: ${n} kez.`, 0.8);
  const sound = players.filter((q) => q.played > 2 && !deed(q, 'h_dustu')).sort((a, b) => b.score - a.score);
  if (won && sound.length && sound.length < players.length) add(3, 'Kapısından kuş uçmadı', `${sound[0].name}, kapısını sabaha kadar hiç kırdırmadı.`, sound[0]);
}

function watchLead({ coop, rounds, room }, star) {
  const best = star?.score ? ` En çok ulufeyi ${star.name} aldı: ${star.score}₺.` : '', left = rounds - room.round;
  return coop.won ? { name: 'Kale düşmedi', title: 'Gün doğdu', text: `${rounds} nöbetin hepsi tutuldu.${best}` }
    : { name: 'Kale düştü', title: 'Sancak indi', text: `${room.round}. nöbette düştü, sabaha ${left ? `${left} nöbet` : 'saniyeler'} kalmıştı.${best}` };
}

// Divan: sayılar zarfların açılışından gelir (server/divan.js, endRound)
function tableNews({ players, most, deed, add }) {
  const line = (weight, min, key, title, text, k) => { const { p, n } = most((q) => deed(q, `v_${key}`)); if (n >= min) add(weight + n * k, title, text(p.name, n), p); };
  line(4, 2, 'dondu', 'Sözü senet değil', (who, n) => `${who}, verdiği ${n} sözden döndü.`, 0.8);
  line(3, 2, 'kandi', 'Yine inandı', (who, n) => `${who}, ${n} kez tutulmayan söze kandı.`, 0.7);
  line(2, 4, 'yagma', 'Kale kapısını çalmadı', (who, n) => `${who}, yağmaladığı kalelerden ${n} altın topladı.`, 0.25);
  line(2, 3, 'taht', 'Payitaht onda kaldı', (who, n) => `${who}, Payitaht'ı ${n} divan elinde tuttu.`, 0.4);
  line(2, 5, 'aldi', 'Haritayı yeniden çizdi', (who, n) => `${who}, maç boyunca ${n} toprak aldı.`, 0.25);
  line(2, 5, 'kaybetti', 'Sınırı kâğıt üstünde', (who, n) => `${who}, maç boyunca ${n} toprak kaybetti.`, 0.25);
  line(1, 16, 'mektup', 'Mürekkebi bitirdi', (who, n) => `${who}, ${n} mektup yazdı.`, 0.06);
  const loyal = players.filter((q) => deed(q, 'v_soz') >= 4 && !deed(q, 'v_dondu')).sort((a, b) => deed(b, 'v_soz') - deed(a, 'v_soz'))[0];
  if (loyal) add(4, 'Sözünün eri', `${loyal.name}, verdiği ${deed(loyal, 'v_soz')} sözün hepsini tuttu.`, loyal);
  const mute = players.filter((q) => q.played > 2 && !deed(q, 'v_mektup'))[0];
  if (mute) add(3, 'Tek satır yazmadı', `${mute.name} maç boyunca kimseye mektup yollamadı.`, mute);
}

function tableLead(w, second, deed) {
  const gap = second ? w.score - second.score : w.score, lied = deed(w, 'v_dondu'), base = { name: w.name, title: 'Divan onun', text: `Hazinesinde ${w.score} altın.` };
  if (!second) return { ...base, title: 'Masada tek başına' };
  if (gap === 0) return { ...base, title: 'Eşit hazine, tek kazanan', text: `Hazinesinde ${w.score} altın var. ${second.name} aynı altınla ikinci.` };
  if (lied >= 3) return { ...base, title: 'Yalan altın ediyor', text: `${lied} sözünden döndü, hazinesini ${w.score} altınla kapattı.` };
  if (deed(w, 'v_soz') >= 4 && !lied) return { ...base, title: 'Dürüstlük kazandırdı', text: `Hiçbir sözünden dönmedi, hazinesinde ${w.score} altın var.` };
  if (gap <= 3) return { ...base, title: 'Bir torba farkla', text: `Hazinesinde ${w.score} altın. ${second.name} yalnızca ${gap} altın geride.` };
  if (!w.wins) return { ...base, title: 'Sessiz sedasız', text: `Hiçbir mevsimi önde kapatmadı, yine de ${w.score} altınla maçı aldı.` };
  if (gap >= 15) return { ...base, title: 'Hazine taştı', text: `${w.score} altın. En yakın rakibi ${gap} altın geride.` };
  return base;
}

// Çevirme: sayılar gecelerin defterinden gelir (server/cevirme.js, endRound)
function chaseNews({ players, most, deed, add }) {
  const line = (weight, min, key, title, text, k) => { const { p, n } = most((q) => deed(q, `c_${key}`)); if (n >= min) add(weight + n * k, title, text(p.name, n), p); };
  line(3, 3, 'kesti', 'Koçanı bitirdi', (who, n) => `${who}, zabıtalığında ${n} ceza kesti.`, 0.5);
  line(3, 3, 'ceza', 'Zabıtanın tanıdığı yüz', (who, n) => `${who}, ${n} kez çevrildi.`, 0.6);
  line(3, 3, 'yut', 'Memur yuttu', (who, n) => `${who}, yolcusunu çöktürüp ${n} çevirmeden geçti.`, 0.6);
  line(1, 10, 'cok', 'Yolcuların dizleri tutmuyor', (who, n) => `${who}, yolcularını ${n} kez çöktürdü.`, 0.12);
  line(2, 60, 'inen', 'Kapı kapı dolaştı', (who, n) => `${who}, ${n} yolcuyu yerine bıraktı.`, 0.02);
  line(2, 12, 'kaldi', 'Sabaha kadar dolmuşta', (who, n) => `${who}, gün ağardığında ${n} yolcuyu hâlâ gezdiriyordu.`, 0.1);
  const clean = players.filter((q) => q.played > 2 && deed(q, 'c_inen') >= 30 && !deed(q, 'c_ceza')).sort((a, b) => deed(b, 'c_inen') - deed(a, 'c_inen'))[0];
  if (clean) add(5, 'Sicili tertemiz', `${clean.name} maç boyunca hiç ceza yemedi.`, clean);
}

function chaseLead(w, second, deed) {
  const gap = second ? w.score - second.score : w.score, base = { name: w.name, title: 'Semtin kaptanı', text: `Kasasında ${w.score}₺, ${deed(w, 'c_inen')} yolcu.` };
  if (!second) return { ...base, title: 'Rakipsiz' };
  if (gap === 0) return { ...base, title: 'Eşit kasa, tek kazanan', text: `${second.name} ile ${w.score}₺ üzerinde kaldılar.` };
  if (gap <= 20) return { ...base, title: 'Bir bilet farkla', text: `Kasasında ${w.score}₺. ${second.name} yalnızca ${gap}₺ geride.` };
  if (deed(w, 'c_ceza') >= 5) return { ...base, title: 'Cezayı peşin ödedi', text: `${deed(w, 'c_ceza')} kez çevrildi, yine de ${w.score}₺ ile maçı aldı.` };
  if (!w.wins) return { ...base, title: 'Sessiz sedasız', text: `Hiçbir geceyi önde kapatmadı, yine de ${w.score}₺ ile maçı aldı.` };
  if (gap >= 250) return { ...base, title: 'Kasa taştı', text: `Kasasında ${w.score}₺. En yakın rakibi ${gap}₺ geride.` };
  return base;
}

// Gece Derbisi: sayılar maçtan gelir (server/derbi.js)
function pitchNews({ players, most, deed, add }) {
  const line = (weight, min, key, title, text, k = 1) => { const { p, n } = most((q) => deed(q, `d_${key}`)); if (n >= min) add(weight + n * k, title, text(p.name, n), p); };
  line(2, 3, 'gol', 'Gol krallığı', (who, n) => `${who}, maçı ${n} golle kapattı.`);
  line(2, 2, 'asist', 'Pası verene bakın', (who, n) => `${who}, ${n} golün pasını verdi.`);
  line(4, 1, 'kendi', 'Yanlış kale', (who, n) => `${who}, topu ${n} kez kendi ağlarına yolladı.`, 2);
  line(4, 1, 'hakem', 'Hakeme saygı kalmadı', (who, n) => `${who}, hakemi ${n} kez yere serdi.`);
  line(3, 1, 'kirmizi', 'Erken duş', (who, n) => `${who}, ${n} kez kırmızı kart gördü.`);
  line(2, 2, 'var', 'Monitörün başından kalkmadı', (who, n) => `${who}, ${n} pozisyonu VAR'a götürdü.`);
  line(2, 2, 'direk', 'Direkler titriyor', (who, n) => `${who}, topu ${n} kez direğe vurdu.`);
  line(1, 6, 'calma', 'Topa göz koyan', (who, n) => `${who}, rakiplerinin ayağından ${n} top çaldı.`, 0.2);
  line(2, 3, 'blok', 'Kendini siper etti', (who, n) => `${who}, ${n} şutun önüne yattı.`, 0.5);
  const wild = players.filter((q) => deed(q, 'd_sut') >= 6 && !deed(q, 'd_gol')).sort((a, b) => deed(b, 'd_sut') - deed(a, 'd_sut'))[0];
  if (wild) add(3.5, 'Kaleci arkadaş oldu', `${wild.name} ${deed(wild, 'd_sut')} şut çekti, hiçbiri gol olmadı.`, wild);
}

function pitchLead(goals, players, deed) {
  const won = Number(goals[1] > goals[0]), gap = Math.abs(goals[0] - goals[1]);
  const star = players.filter((p) => p.team === won).sort((a, b) => b.score - a.score || a.deaths - b.deaths)[0], did = star && [['d_gol', 'gol'], ['d_asist', 'asist']].filter(([key]) => deed(star, key)).map(([key, name]) => `${deed(star, key)} ${name}`).join(' ve ');
  const title = gap === 0 ? 'Düdük erken çaldı' : gap === 1 ? 'Kıl payı' : gap >= 4 ? 'Ezici çoğunluk' : 'Derbi onların';
  return { name: MODES.derbi.teams[won], title, text: `Sonuç ${goals[won]} - ${goals[1 - won]}.${star ? ` Takımın yıldızı: ${star.name}, ${did || `${star.score}₺ prim`}.` : ''}` };
}

function warNews({ players, most, deed, add }) {
  const line = (weight, min, key, title, text, k = 1) => { const { p, n } = most((q) => deed(q, key)); if (n >= min) add(weight + n * k, title, text(p.name, n), p); };
  line(2, 2, 'riderLost', 'Postada gecikme', (who, n) => `${who}, ${n} ulağını yolda kaybetti.`);
  line(1, 3, 'riderDone', 'Emir demiri keser', (who, n) => `${who}, ${n} emrini yerine ulaştırdı.`, 0.5);
  line(1, 4, 'vets', 'Eski toprak', (who, n) => `${who}, savaşlardan ${n} gazi bölük çıkardı.`, 0.5);
  line(1, 5, 'routed', 'Tabana kuvvet', (who, n) => `${who} komutasındaki bölükler ${n} kez dağılıp kaçtı.`, 0.5);
  line(3, 1, 'bridge', 'Temel atma töreni', (who, n) => `${who}, savaşın ortasında ${n} köprü kurdu.`);
  line(4, 2, 'defected', 'Transfer dönemi', (who, n) => `${who} komutasındaki bölükler ${n} kez karşı tarafa geçti.`, 0.4);
  line(4, 1, 'betrayed', 'Sadakatin fiyatı', (who, n) => `${who}, paralı askerini ${n} kez düşmana kaptırdı.`, 1.5);
  line(3, 1, 'bought', 'Transfer bombası', (who, n) => `${who}, düşmanın ${n} paralı bölüğünü savaşın ortasında satın aldı.`, 1.5);
  line(1, 300, 'tender', 'İhaleye fesat karıştı mı', (who, n) => `${who}, ihalelere ${n}₺ yatırdı.`, 1 / 200);
  line(4, 8, 'friendly', 'Dost ateşi', (who, n) => `${who}, kendi tarafından ${n} asker vurdu.`, 0.1);
  const [a] = [...players].sort((x, y) => x.deaths / (x.score + 5) - y.deaths / (y.score + 5));
  if (a?.score > 20) add(3, 'Asker babası', `${a.name}, ${a.deaths} asker kaybedip ${a.score} düşman askeri vurdu.`, a);
}

function teamLead(wins, players, names, wide = 5, did = wide < 5 ? 'düşman askeri vurdu' : 'rakip eledi') { // wide: bu kadar farktan sonrası eziciliktir
  const won = Number(wins[1] > wins[0]), gap = Math.abs(wins[0] - wins[1]), score = `${wins[won]} - ${wins[1 - won]}`;
  const star = players.filter((p) => p.team === won).sort((a, b) => b.score - a.score || a.deaths - b.deaths)[0];
  const title = gap >= wide ? 'Ezici çoğunluk' : gap === 1 ? 'Kıl payı' : gap === 0 ? 'Karar çıkmadı' : 'Sandıktan çıkan';
  return { name: names[won], title, text: star ? `Sonuç ${score}. Takımın yıldızı: ${star.name}, ${star.score} ${did}.` : `Sonuç ${score}.` };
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
