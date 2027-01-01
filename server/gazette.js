// Maç sonu gazetesi. Haberler maç boyunca tutulan sayılardan yazılır, uydurma yoktur.
// Adlara ek getirilmez ("Can'ın", "Can da"), çünkü ünlü uyumu her adda tutmaz.
// Her haberin birkaç ağzı vardır: [başlık, cümle]. Cümle başlığı açıklamaz; sayıyı verir, yanına bir laf eder ya da susar. Bir başlık bütün kaynakta bir kez geçer.
import { MODES, lawName, ruleText as textOf, worth } from '../public/modes.js';
import { label } from '../public/yol/works.js';
import { ABOUT } from '../public/parti/about.js';
import { total } from './evening.js';

const LIMIT = 5; // altıncı haber ancak hakkında hiç haber çıkmamış insana açılır
const PER_HEAD = 2;
const THIN = 3; // gazete bundan inceyse eski başlık yeniden basılabilir
const SHARE = 2.5; // hakkında haber çıkmamış insanın payı
const MEMORY = 60; // odanın hatırladığı başlık, sekiz dokuz gazete eder

// Tek olan yazıyla yazılır: "bir kez". Tırnak içindeki yasa metnine dokunulmaz
const spell = (text) => (text.includes('"') ? text : text.replace(/(^|[.] )1 (?=\p{L})(?!bir)/gu, '$1Bir ').replace(/(?<= )1 (?=\p{L})(?!bir)/gu, 'bir '));

// Yazı işleri. people: hakkında haber çıkabilecekler, printed: odanın son bastığı başlıklar (yerinde güncellenir)
function desk(people, printed, rng) {
  const news = [], age = ([title, , named]) => (named ? -1 : printed.lastIndexOf(title)); // named: başlık yazanın koyduğu yasa adı, tekrar sayılmaz
  const fresh = (pairs) => pairs.filter((v) => age(v) < 0);
  const put = (topic, who, weight, spare, pairs) => news.push({ topic, who: who?.id ?? null, weight: (weight + rng() * 1.5) * (who?.bot ? 0.7 : 1) - (spare ? 1 : 0), spare, pairs }); // spare: yalnızca bekleyen biri için
  const add = (who, weight, ...pairs) => put({}, who, weight, false, pairs);
  const law = (who, weight, ...pairs) => { add(who, weight, ...pairs); news.at(-1).law = true; }; // yasanın haberi yazanın payından düşmez
  // Bir sayının haberi en çok yapana yazılır; ötekiler ancak haklarında başka haber yoksa sıraya girer. write(ad, sayı, 'N kez ', oyuncu)
  const line = (key, min, base, k, write) => {
    const topic = {}, value = typeof key === 'function' ? key : (p) => p.deeds[key] ?? 0;
    [...people].sort((a, b) => value(b) - value(a)).forEach((p, i) => { const n = value(p); if (n >= min) put(topic, p, base + n * k, i > 0, write(p.name, n, n > 1 ? `${n} kez ` : '', p)); });
  };
  // Hiçbir sayıda adı geçmeyen insana kalan satır. Başka haber varken en çok ikisi basılır
  const idle = (write) => { for (const p of people) if (!p.bot) put(null, p, -3, true, write(p)); };
  // Basılmamışı olan ilk havuzdan kura çekilir; hepsi basıldıysa en eskisi
  const pick = (...pools) => {
    const pool = pools.map(fresh).find((q) => q.length) ?? [pools.flat().sort((a, b) => age(a) - age(b))[0]], [title, text] = pool[Math.floor(rng() * pool.length)];
    printed.push(title);
    printed.splice(0, printed.length - MEMORY);
    return { title, text: spell(text) };
  };
  // lead: manşetteki kişi, hakkında haber çıkmış sayılır
  const choose = (lead = null) => {
    const items = [], count = new Map(), told = new Set(), waiting = new Set(people.filter((p) => !p.bot && p.id !== lead).map((p) => p.id));
    const weigh = (q) => q.weight + (waiting.has(q.who) ? SHARE : 0) - (fresh(q.pairs).length ? 0 : 50), best = (list) => list.reduce((a, q) => (!a || weigh(q) > weigh(a) ? q : a), null);
    let idles = 0;
    while (items.length <= LIMIT) {
      const rest = news.filter((q) => (!q.topic || !told.has(q.topic)) && (q.law || q.who === null || (count.get(q.who) ?? 0) < PER_HEAD) && (!q.spare || waiting.has(q.who)) && (items.length < THIN || fresh(q.pairs).length));
      const must = items.length && waiting.size > LIMIT - items.length; // ilk haber en ağırıdır; kalan yerler bekleyenlere ancak yetiyorsa onlarındır
      const q = (must && best(rest.filter((v) => waiting.has(v.who) && (v.topic || idles < 2)))) || (items.length < LIMIT && best(rest));
      if (!q) break;
      told.add(q.topic); if (!q.topic) idles++; waiting.delete(q.who); if (!q.law) count.set(q.who, (count.get(q.who) ?? 0) + 1);
      items.push({ ...pick(q.pairs), who: q.who });
    }
    return items;
  };
  return { add, law, line, idle, pick, choose };
}

// room: { players, history, rng } ile oynanan modun maçı. printed: odanın son bastığı başlıklar.
// players: { id, name, bot, score, wins, ownGoals, deeds }, history: maçta yazılan bütün yasalar
// PvP'de score düşürülen rakip sayısıdır; ayrıca team, deaths, shots, hits ve pvp.wins kullanılır. FERMAN'da score ve deaths askerdir.
// derbi.wins atılan gollerdir, score oyuncunun primidir. yol.works yola konan parçalardır. hisar.coop.won: kale sabaha çıktı mı.
export function writeGazette({ players, history, mode = 'klasik', pvp = null, ferman = null, derbi = null, yol = null, hisar = null, divan = null, cevirme = null, parti = null, law = true, rng = Math.random }, printed = []) {
  const pay = (n) => worth(n, mode), race = mode === 'durak', army = ferman || hisar, caught = race || !!derbi || !!cevirme || !!parti, bag = mode === 'emanet', solo = !!pvp?.solo, often = bag || solo ? 0.25 : 1; // solo: HASIMLAR. often: düşenin döndüğü modlarda düşüşler dört kat sıktır
  const sum = (n) => (race || yol || cevirme || derbi || hisar ? `${n}₺` : divan ? `${n} altın` : ferman ? `${n} asker` : pvp && !solo ? `${n} rakip` : `${n} puan`);
  const rank = [...players].sort((a, b) => b.score - a.score || b.wins - a.wins), [first, second] = rank, last = rank.at(-1);
  const all = (key) => players.reduce((s, q) => s + (q.deeds[key] ?? 0), 0), { add, law: bill, line, idle, pick, choose } = desk(players, printed, rng), ctx = { players, add, line, all, pick, sum };

  line((q) => q.ownGoals, 1, 2, divan ? 1 : army ? 0.25 : caught ? 0.6 : 2, (w, n) => [
    ['Bunu hangi akıllı yazdı', army ? `Yazan ${w}. ${n} askeri giden yine ${w}.` : `Yazan ${w}. Takılan ${w}, ${n} kez.`],
    ['Yasa önünde herkes eşit', `Yazan dahil. ${w}, ${n} ${army ? 'asker' : 'kez'}.`],
    ['Kalemi kırılsın', `${w} kendi yasasına ${army ? `${n} asker verdi` : `${n} kez takıldı`}.`]]);
  line('bribeIn', 1, 3, 1, (w, n) => [
    ['Hediye dedi', `${w} yasa yazarken ${pay(n)} aldı. Rüşvet kelimesini sevmiyor.`],
    ['Zarf kalındı', `${w}, ${pay(n)}. Saymadım diyor.`],
    ['Çay parası', `${w} ${pay(n)} rüşvet aldı. Çok çay içiyor.`]]);
  line('bribeOut', 2, 2, 1, (w, n) => [
    ['Parasıyla değil mi', `${w} yasalara ${pay(n)} döktü.`],
    ['Fiş istedi, vermediler', `${w}, rüşvete giden ${pay(n)}.`]]);
  const laws = (q) => history.filter((r) => r.owner === q.id).length;
  const lost = (n) => (parti ? `${n} turun kaybedeni oldu` : cevirme ? `${n} geceyi en az kazançla kapattı` : divan ? `${n} mevsimi en az kazançla kapattı` : hisar ? `${n} nöbette en çok dayak yiyen kapıdaydı` : derbi ? `${n} golde topu kaptırdı` : race ? `${n} kez son durağa en son vardı` : bag ? `${n} turda çantaya en son dokundu` : ferman ? `${n} savaşta en ağır kaybı verdi` : `${n} kez ilk düşen oldu`);
  if (law && !yol) line((q) => (laws(q) ? q.deeds.first ?? 0 : 0), 3, 2, 1, (w, n, _, q) => [
    ['Kaybede kaybede meclise girdi', `${w} ${lost(n)}. Yazdığı yasa: ${laws(q)}.`],
    ['Kalem hep onda kaldı', `${w} ${lost(n)}, ${laws(q)} yasa yazdı. Hâlâ sinirli.`],
    ['Meclisin demirbaşı', `${laws(q)} yasada aynı imza. ${w} ${lost(n)}.`]]);
  if (!ferman && !parti) line('pushed', 2, 1, derbi ? 0.15 : 0.6 * often, (w, n) => (derbi ? [
    ['Top geçer, adam geçmez', `${w} ${n} kişiyi yere serdi.`],
    ['Topa gidiyormuş', `${n} kişi yerde. ${w} hepsine elini uzatmış.`]] : pvp ? [
    ['Selam vermeden geçmedi', `${w} ${n} kişiyi indirdi.`],
    ['Gören yolunu değiştiriyor', `${w}, ${n} rakip.`]] : [
    ['Kalabalığı sevmiyor', `${w} ${n} kez birini aşağı itti.`],
    ['Omzu değmiş', `${w}, ${n} düşen. Hiçbirini hatırlamıyor.`],
    ['Yer açıyormuş', `${n} kişi düştü. ${w} hep oradaydı.`]]));
  if (ferman) warNews(ctx);
  if (bag) bagNews(ctx);
  if (pvp && !bag) duelNews(ctx, solo);
  if (race) roadNews(ctx);
  if (derbi) pitchNews(ctx);
  if (yol) siteNews(ctx, yol.works);
  if (divan) tableNews(ctx);
  if (parti) ABOUT[mode].news(ctx);
  if (cevirme) chaseNews(ctx);
  if (hisar) watchNews(ctx, hisar.coop.won);
  line('betWon', 2, 2, 1, (w, n) => [
    ['İçine doğmuş', `${w} sıradaki düşeni ${n} kez bildi.`],
    ['Oturduğu yerden kazandı', `${w}, ${n} bahis tuttu. Evdekilerin haberi yok.`]]);
  line((q) => (q.deeds.betWon ? 0 : q.deeds.betLost ?? 0), 3, 2, 1, (w, n) => [
    ['Kupon yattı', `${w}, ${n} bahis, ${n} yanlış.`],
    ['Bir daha oynamam demişti', `${w} ${n} bahis oynadı, biri bile tutmadı.`],
    ['Kime dediyse ayakta kaldı', `${w}, ${n} bahis.`]]);
  line('solved', 1, 2, 2, (w, n) => {
    const rule = history.find((r) => r.solvedBy === w);
    return [
      ['Zarfı buhara tutmuş', `${w} ${n > 1 ? `${n} ` : ''}gizli maddeyi çözdü${rule ? `${n > 1 ? ', biri' : ':'} ${lawName(rule)}` : ''}.`],
      ['Kapı arkasından dinledi', `${w} ${n} gizli maddeyi açık etti.`]];
  });
  line('suitLost', 1, 2, 0, (w) => [
    ['Avukat tutmamış', `${w} dava açtı, kaybetti.`],
    ['Duruşma kısa sürdü', `Davacı ${w}. Şahit getirmemiş.`]]);
  line('guilty', 1, 2, 2, (w, n) => [
    ['Gören olmuş', `${w}, ${n} suç. O saatte evdeymiş.`],
    ['Mahalleli tek tek anlattı', `${w} ${n} kez suçlu bulundu.`]]);

  const feud = players.flatMap((a) => Object.entries(a.deeds.victims ?? {}).map(([id, k]) => ({ a, b: players.find((q) => q.id === Number(id)), k }))).filter((f) => f.b).sort((x, y) => y.k - x.k)[0];
  if (feud?.k > 2) add(feud.a, 2 + feud.k * 1.4 * often,
    ['Tesadüf diyorlar', `Düşüren ${feud.a.name}, düşen ${feud.b.name}. ${feud.k} kez.`],
    ['Aralarında bir şey var', `${feud.a.name} ${feud.k} kez aynı kişiyi düşürdü: ${feud.b.name}.`],
    ['Kapanmamış hesap var', `${feud.b.name} ${feud.k} kez düştü. Karşısında hep ${feud.a.name}.`]);

  lawNews(players, bill, { history, text: (r) => textOf(r, mode), toll: (k) => (caught || divan ? `${k} kez uygulandı` : army ? `${k} askere mal oldu` : `${k} kurban aldı`), deadly: (k) => (caught ? k / 6 : divan ? k / 4 : hisar ? k / 20 : ferman ? k / 8 : k * often) });
  idle((p) => [
    ['Adını yazalım, ayıp olmasın', `${p.name}, ${sum(p.score)}.`],
    ['Fotoğrafta arkada duran', `${p.name}, ${sum(p.score)}. Gözleri kapalı çıkmış.`],
    ['Vukuatsız', `${p.name}, ${sum(p.score)}. Komşuları memnun.`],
    ['Ben de oradaydım diyor', `${p.name}, ${sum(p.score)}. Şahitleri var.`]]);

  if (ferman) { if (all('fell') > 150) add(null, 0, ['Kışla boşaldı', `Cepheden dönmeyen ${all('fell')} asker.`]); return { lead: teamLead(pick, ferman.wins, players, MODES.ferman.teams, 3, (p) => `${p.score} düşman askeri`), items: choose() }; }
  if (pvp) { const shots = players.reduce((s, q) => s + (q.shots ?? 0), 0); if (shots > 400) add(null, 0, ['Hurdacıya gün doğdu', `${shots} boş kovan toplandı.`]); }
  if (solo) return { lead: rivalLead(ctx, first, second), items: choose(first.id) };
  if (pvp) return { lead: teamLead(pick, pvp.wins, players, MODES[mode].teams, 5, (p) => `${p.score} rakip`), items: choose() };
  if (parti?.wins) return { lead: teamLead(pick, parti.wins, players, MODES[mode].teams, 3, (p) => `${p.score} puan`), items: choose() };
  if (hisar) return { lead: watchLead(pick, hisar, first), items: choose() };
  if (derbi) return { lead: pitchLead(pick, derbi.wins, players), items: choose() };

  // Tek kişilik oyunlar: en çok tur alıp maçı alamayan ve sonuncu
  const champ = rank.slice(1).sort((a, b) => b.wins - a.wins)[0], [w, n] = [champ?.name, champ?.wins];
  if (champ && n > first.wins && !divan) add(champ, 5, ...(cevirme ? [
    ['Sabah saydılar, az çıktı', `${w} ${n} geceyi önde kapattı. Kasa ${champ.score}₺.`],
    ['Cüzdan arkadan geldi', `${w}, ${n} gece birincisi. Parayı ${first.name} aldı.`]] : yol ? [
    ['Kepçe onun, hakediş başkasının', `${w} ${n} yarış kazandı, kasası yetmedi.`],
    ['Bayrağı gördü, parayı görmedi', `${w}, ${n} birincilik, ${champ.score}₺.`]] : race ? [
    ['Önden gitti, boş gitti', `${w}, ${n} birincilik. Kasa eksik.`],
    ['Yolcuları beklememiş', `${w} ${n} seferde birinci geldi, kasayı ${first.name} doldurdu.`]] : [
    ['Saymayı biliyor, toplamayı bilmiyor', `${w}, ${n} tur. Maçı ${first.name} aldı.`],
    ['Turu aldı, kupayı unuttu', `${w} ${n} tur kazandı, puanı yetmedi.`]]));
  if (last !== first) add(last, 0.5, ...(last.score ? [
    ['Tabloyu ters asın', `${last.name} birinci çıkıyor. ${sum(last.score)}.`],
    ['Isınma turuymuş', `${last.name}, ${sum(last.score)}. Asıl maça hazırlanıyormuş.`],
    ['Katılım belgesi yolda', `${last.name}, ${sum(last.score)}.`]] : [
    ['Siftah yok', `${last.name}, sıfır. Dükkânı erken kapattı.`],
    ['Yazıyla da sıfır', `${last.name}. Tutanağa böyle geçti.`]]),
    ...(cevirme ? [['Mazotu cebinden koymuş', `${last.name} semtten ${last.score}₺ ile döndü.`]] : yol ? [['Kepçe haciz bekliyor', `${last.name}, ${last.score}₺.`]] : race ? [['Yolcu para üstü istiyor', `${last.name}, kasada ${last.score}₺.`]] : []));
  const lead = divan ? tableLead(ctx, first, second) : cevirme ? chaseLead(ctx, first, second) : yol ? siteLead(ctx, first, second) : race ? roadLead(ctx, first, second)
    : parti ? soloLead(ctx, first, second, { near: 1, wide: 12, facts: `${first.score} puan, ${first.wins} tur.`, own: ABOUT[mode].lead(first), big: ABOUT[mode].lead(first) }) : ringLead(ctx, first, second);
  if (!parti && !divan && !cevirme && !yol && !race && all('fell') > 25) add(null, 0, ['Zemin sağlammış', `${all('fell')} kişi düştü, meydan yerinde duruyor.`]);
  return { lead, items: choose(first.id) };
}

// Yasalar. toll(n): yasanın yaptığı, deadly(n): haberin ağırlığı. Yazanın koyduğu ad varsa başlık odur
function lawNews(players, add, { history, text, toll, deadly }) {
  const owner = (r) => players.find((p) => p.id === r.owner), top = [...history].sort((a, b) => b.kills - a.kills)[0];
  if (top?.kills) {
    const facts = `"${text(top)}" ${toll(top.kills)}.`;
    add(owner(top), 2 + deadly(top.kills), ...(top.title ? [[top.title, `${facts} Yazan: ${top.ownerName}.`, true]] : [
      ['Bu yasa toplatılsın', `${facts} Yazan: ${top.ownerName}.`],
      ['Kâğıtta masum duruyordu', `${facts} İmza: ${top.ownerName}.`],
      ['Muhtar duysa üzülür', `${facts} Yazan: ${top.ownerName}, hâlâ savunuyor.`]]));
  }
  const own = history.findLast((r) => r.text);
  if (own) add(owner(own), 6, ...(own.title ? [[own.title, `"${own.text}" Yazan: ${own.ownerName}.`, true]] : [
    ['Aynen böyle yazdı', `"${own.text}" İmza: ${own.ownerName}.`],
    ['Virgülüne dokunmadık', `"${own.text}" Yazan: ${own.ownerName}.`],
    ['Buna da el kaldırdılar', `"${own.text}" Teklif: ${own.ownerName}.`]]));
  const struck = history.find((r) => r.cancelled);
  if (struck) add(players.find((p) => p.name === struck.suedBy), 4,
    ['Hâkim okuyunca güldü', `${lawName(struck)} iptal: "${text(struck)}". Davayı açan: ${struck.suedBy}.`],
    ['Ömrü kısa oldu', `${lawName(struck)}, "${text(struck)}" diyordu. ${struck.suedBy} dava açtı, yasa gitti.`],
    ['Mahkeme bozdu', `${struck.suedBy} haklı çıktı. Giden: ${lawName(struck)}, "${text(struck)}".`]);
  const secret = history.find((r) => r.wasSecret && !r.solvedBy && !r.dropped);
  if (secret) add(owner(secret), 3,
    ['Meğer buymuş', `${lawName(secret)}: "${text(secret)}". Kimse çözemedi.`],
    ['Ağzını bıçak açmadı', `${secret.ownerName} sonuna kadar sustu. ${lawName(secret)} şuymuş: "${text(secret)}".`]);
}

// Tek kişilik manşet. near, wide: kıl payı ve ezici sayılan fark; facts: oyunun düz sayısı; own: oyunun kendi ağzı; odd: maç tuhaf bittiyse; big: farkı açana oyunun sözü
function soloLead({ pick, sum }, w, second, { near, wide, facts, own, odd = null, big = [] }) {
  const gap = w.score - (second?.score ?? 0), score = sum(w.score);
  const pool = !second ? [['Kendi kendine birinci', `${score}. Rakip gelmedi.`], ['Masada tek başına', `${score}, itiraz eden yok.`]]
    : gap === 0 ? [['Hakem iki kez saydı', `${w.name} ${score}, ${second.name} ${score}.`], ['Kupayı ikiye bölecektik', `${second.name} aynı yerde bitirdi: ${score}.`]]
    : gap <= near ? [
      ['Burun farkı', `${score}. ${second.name} ${sum(gap)} geride, hâlâ sayıyor.`],
      ['Ucuz atlattı', `${score}. Ensesinde ${second.name} vardı, arada ${sum(gap)}.`],
      ['Terledi ama aldı', `${score}. ${second.name} için ${sum(gap)} daha lazımdı.`],
      ['Kıl payı', `${w.name} ${score}, ${second.name} ${sum(second.score)}.`]]
    : odd ?? (gap >= wide ? [...big,
      ['Öbürleri seyretti', `${score}. En yakındaki ${sum(gap)} geride.`],
      ['Maç erken bitti, söylemedik', `${score}. İkinci ${second.name}, arada ${sum(gap)}.`],
      ['Ezici çoğunluk', `${score}. Peşindekiyle arası ${sum(gap)}.`]] : own);
  return { name: w.name, ...pick(pool, own, [['Mazbatayı aldı', facts], ['Olan oldu', facts], ['Mahalle böyle istedi', facts], ['Kimseye sormadı', facts], ['Köye haber salındı', facts]]) };
}

// Takım manşeti. wide: bu farktan sonrası eziciliktir, did(p): takımın en iyisinin yaptığı; own: oyunun kendi ağzı
function teamLead(pick, wins, players, names, wide, did, own = []) {
  const won = Number(wins[1] > wins[0]), gap = Math.abs(wins[0] - wins[1]), score = `${wins[won]} - ${wins[1 - won]}.`;
  const star = players.filter((p) => p.team === won && p.score).sort((a, b) => b.score - a.score || a.deaths - b.deaths)[0], [pulled, busy, short] = star ? [`${score} Yükü ${star.name} çekti, ${did(star)}.`, `${score} En çok ${star.name} uğraştı: ${did(star)}.`, `${score} ${star.name}, ${did(star)}.`] : [score, score, score];
  const calm = [...own, ['Çaylar öbür takımdan', busy], ['Mahalle onlardan soruluyor', pulled], ['Dedikleri gibi oldu', short]];
  return { name: names[won], ...pick(gap === 0 ? [['Karar çıkmadı', short], ['Kazanan yok, yorulan çok', busy]]
    : gap === 1 ? [['Bir fazlası yetti', pulled], ['Ucu ucuna', busy], ['Seyircide tırnak kalmadı', short]]
    : gap >= wide ? [['Karşı taraf nerede', pulled], ['Sonrasını izlemedik', short], ['Acımadılar', busy]] : calm, calm) };
}

// SUMO
function ringLead(ctx, w, second) {
  const bribe = w.deeds.bribeIn ?? 0;
  return soloLead(ctx, w, second, { near: 1, wide: 8, facts: `${w.score} puan, ${w.wins} tur.`,
    own: [['Herkes indi, o inmedi', `${w.score} puan, ${w.wins} tur.`], ['Ayağı yere sağlam basıyor', `${w.wins} tur, ${w.score} puan.`]],
    odd: !w.wins ? [['Nasıl oldu, biz de anlamadık', `Tek tur almadı. ${w.score} puan.`], ['Kimse fark etmeden bitirdi', `${w.score} puan, sıfır tur.`]]
      : bribe >= 4 ? [['Hesabı zarfta', `${w.score} puanın ${bribe} tanesi rüşvet.`], ['Seçim masrafını çıkardı', `${w.score} puan. ${bribe} tanesi elden gelmiş.`]] : null });
}

// PvP Arena ve HASIMLAR: silahlar. solo: düşenin döndüğü HASIMLAR
function duelNews({ players, add, line }, solo) {
  const k = solo ? 0.4 : 1;
  line('by_dash', solo ? 3 : 2, 2, k, (w, n) => [
    ['Mermi pahalı', `${w} ${n} kişiyi çarparak indirdi.`],
    ['Silah belinde duruyormuş', `${w} ${n} kişiye kafa attı, sonra hatırlamış.`]]);
  line('by_sniper', solo ? 6 : 3, 1, solo ? 0.15 : 1, (w, n) => [
    ['Yanına bile gitmedi', `${w} dürbünden baktı, ${n} kişi düştü.`],
    ['Perde aralıktı', `${n} kişi vuruldu. Karşı balkonda ${w} vardı.`]]);
  if (!solo) line('by_frag', 2, 2, 1, (w, n) => [
    ['Paket servis', `${n} adrese teslim. Gönderen ${w}.`],
    ['Kapıya bırakıp kaçtı', `${w} el bombasıyla ${n} kişiyi indirdi.`]]);
  line('own', 1, solo ? 4 : 5, solo ? 0.5 : 1, (w, n, kez) => [
    ['Pimi çekti, unuttu', `${w}, kendi bombası${n > 1 ? `, ${n} kez` : ''}.`],
    ['Bomba geri gelmiş', `${w} ${kez}kendi attığıyla düştü.`]]);
  const wild = players.filter((q) => q.shots >= (solo ? 120 : 60) && q.hits < q.shots * 0.3).sort((a, b) => a.hits / a.shots - b.hits / b.shots)[0];
  if (wild) add(wild, solo ? 3 : 3.5,
    ['Duvarlar şikâyetçi', `${wild.name} ${wild.shots} el ateş etti, ${wild.hits} tanesi birine geldi.`],
    ['Sıvacı çağrıldı', `${wild.name} ${wild.shots} mermi sıktı. Duvar payı ${wild.shots - wild.hits}.`],
    ['Korkutmak için atmış', `${wild.shots} mermi, ${wild.hits} isabet. ${wild.name} öyle diyor.`]);
  line(solo ? 's_yasa' : 'lawMoney', solo ? 3 : 600, solo ? 2 : 3, solo ? 0.3 : 1 / 300, (w, n) => [
    ['Telif yatıyor', `${w} yazdığı yasalardan ${n}${solo ? ' puan' : '₺'} aldı.`],
    ['Evden çalışıyor', `Yasa düşürüyor, ${w} kazanıyor: ${n}${solo ? ' puan' : '₺'}.`]]);
  if (solo) return rivalNews({ players, add, line });
  line('clutch', 1, 3, 1, (w, n) => [
    ['Arkadaşlar erken çıkmış', `${w} ${n} turu tek başına aldı.`],
    ['Ben hallederim dedi', `Takımdan bir ${w} kalmıştı. ${n} tur aldı.`]]);
  line('drowned', 1, 3, 1, (w, n, kez) => [
    ['Mürekkep lekesi çıkmıyor', `${w} ${kez}alanın dışında kaldı.`],
    ['Alan daralmış, haberi yok', `${w} ${kez}mürekkebin içinde bulundu.`]]);
}

// EMANET: sayılar çantadan gelir (server/emanet.js, endRound)
function bagNews({ line }) {
  line('e_elde', 1, 4, 1, (w, n) => [
    ['İçine bakmak aklına gelmemiş', `Çanta patladı, taşıyan ${w}.${n > 1 ? ` ${n} kez.` : ''}`],
    ['Emanete sahip çıktı', `${n > 1 ? `${n} kez patladı, ${n} kez` : 'Patladığında'} ${w} taşıyordu.`]]);
  line('e_sure', 20, 2, 0.03, (w, n) => [
    ['Kol çantası sandı', `${w} bombayı ${n} saniye gezdirdi.`],
    ['Taşıma ücreti istiyor', `${w} ${n} saniye gezdi, çantayı kimseye vermedi.`]]);
  line('e_kapkac', 2, 3, 0.6, (w, n) => [
    ['Pardon deyip geçti', `${w} çarptı, çanta düştü. ${n} kez.`],
    ['Çantayı çapraz takın', `${w} ${n} kişinin elinden düşürdü.`]]);
  line('e_atis', 5, 1, 0.15, (w, n) => [
    ['Tut şunu bir dakika', `${w} çantayı ${n} kez başından attı.`],
    ['Bende durmasın', `${n} kez attı çantayı ${w}. Yakalayan düşünsün.`]]);
}

// HASIMLAR: sayılar düşüşlerden ve hedef listesinden gelir (server/hasimlar.js)
function rivalNews({ players, add, line }) {
  line('s_hedef', 6, 3, 0.12, (w, n) => [
    ['Eliyle koymuş gibi buldu', `${w} ${n} ismin üstünü çizdi.`],
    ['Kapıyı çalıp adını sordu', `${w} ${n} hedefini vurdu.`]]);
  line('s_baska', 6, 2, 0.15, (w, n) => [
    ['Sen kimdin', `${w} hedefi olmayan ${n} kişiyi vurdu.`],
    ['Birine benzetmiş', `${w} ${n} kez yanlış adamı vurdu.`]]);
  line('s_peste', 8, 2, 0.12, (w, n) => [
    ['Ne yaptın sen bunlara', `${w} ${n} kez birinin hedefi oldu.`],
    ['Kapıyı zincirle açıyor', `${n} kez peşine düşüldü. ${w} bakkala arka sokaktan gidiyor.`]]);
  const calm = players.filter((q) => (q.deeds.s_hedef ?? 0) >= 4 && !q.deeds.s_baska)[0];
  if (calm) add(calm, 6,
    ['Sırası gelmeyene dokunmadı', `${calm.name}: ${calm.deeds.s_hedef} hedef, başka kimse yok.`],
    ['İşini eve götürmüyor', `${calm.name} ${calm.deeds.s_hedef} hedefini vurdu, gerisine selam verdi.`]);
}

function rivalLead(ctx, w, second) {
  const hits = w.deeds.s_hedef ?? 0, did = `${w.score} puan${hits ? `, ${hits} hedef` : ''}.`; // hedefi olmayana hedef manşeti atılmaz
  return soloLead(ctx, w, second, { near: 3, wide: 15, facts: did,
    own: !hits ? [] : [['Hasmı kalmadı', did], ['Kapınızı kilitleyin', `${hits} hedef vurdu, ${w.score} puan.`], ['Zile basıp kaçmadı', did]],
    big: !hits ? [] : [['Defterde isim kalmadı', did]],
    odd: (w.deeds.s_baska ?? 0) > hits * 2 ? [['Kime denk gelirse', `${w.score} puan. ${hits} hedef, ${w.deeds.s_baska} alakasız kişi.`]] : !w.wins ? [['Kimse puan saymamış', `Bir turu bile önde bitirmedi. ${w.score} puan.`]] : null });
}

// SON DURAK: sayılar yarıştan gelir (public/durak/race.js, tally)
function roadNews({ line, all, add }) {
  line('d_crash', 4, 2, 0.5, (w, n) => [
    ['Araba önüne çıkmış', `${w} ${n} kez böyle anlattı.`],
    ['Kaportacı bayram etti', `${w} ${n} araca vurdu.`],
    ['Tutanak yetişmedi', `${n} kaza, tek şoför: ${w}.`]]);
  line('d_red', 3, 2, 0.5, (w, n) => [
    ['Hepsi turuncuymuş', `${w} ${n} kez kırmızıda geçti.`],
    ['Renk körü değilmiş, sorduk', `${w}, ${n} kırmızı ışık.`]]);
  line('d_grabbed', 2, 3, 0.5, (w, n) => [
    ['Öbür dolmuş bozukmuş', `${w} ${n} yolcuyu böyle ikna etti.`],
    ['Gel abla gel, boş', `${w} rakiplerden ${n} yolcu kaptı.`]]);
  line('d_lost', 3, 2, 0.5, (w, n) => [
    ['Arka kapı açıkmış', `${w} yolda ${n} yolcu kaybetti.`],
    ['Virajda hafifledi', `${n} yolcu indi, durak yoktu. Kaptan ${w}.`]]);
  line('d_close', 12, 1, 0.12, (w, n) => [
    ['Yolcular gözünü kapattı', `${w} ${n} aracın dibinden geçti.`],
    ['Araya kâğıt girmez', `${w} ${n} aracın yanından geçti, aynalar duruyor.`]]);
  line('d_missed', 3, 2, 0.5, (w, n) => [
    ['Kaptan, inecek vardı', `${w}, ${n} yolcu. Radyonun sesi açıkmış.`],
    ['Müsait bir yer bulamamış', `${n} yolcu durağını camdan gördü. Kaptan ${w}.`]]);
  line('d_yolda', 2, 3, 1.5, (w, n) => [
    ['Gerisini yürüdüler', `${w} ${n} seferde yolda kaldı.`],
    ['Çekici numarası ezberinde', `${w} ${n} seferi yarım bıraktı.`]]);
  line('d_yol', 60, 2, 1 / 60, (w, n) => [
    ['Arkadan bir uzatsınlar', `${w} yolculardan ${n}₺ topladı.`],
    ['Bozuğu olan yok mu', `${w} ${n}₺ topladı, hepsi demir para.`]]);
  if (all('d_boarded') > 60) add(null, 0, ['Yürüyen kalmadı', `Bir gecede ${all('d_boarded')} yolcu bindi.`]);
}

const roadLead = (ctx, w, second) => soloLead(ctx, w, second, { near: 15, wide: 150, facts: `Kasada ${w.score}₺, ${w.wins} birincilik.`,
  own: [['Plakayı çerçeveletecek', `Kasada ${w.score}₺, ${w.wins} birincilik.`], ['Kornası tanınıyor', `${w.wins} birincilik, ${w.score}₺.`], ['Bu hat kimin', `${w.score}₺ toplamış, ${w.wins} birincilik.`]],
  big: [['Öbür dolmuşlar satılık', `Kasada ${w.score}₺.`]],
  odd: !w.wins ? [['Hep geç kaldı, kasa hep doldu', `${w.score}₺. Birincilik yok.`], ['Yavaş gitti, çok topladı', `Tek sefer bile birinci gelmedi, ${w.score}₺.`]] : null });

// Yol Çalışması: sayılar yarıştan (server/yol.js) ve yoldaki parçalardan gelir
function siteNews({ line, add }, works) {
  line('y_moloz', 3, 2, 0.3, (w, n) => [
    ['Hafriyat nereye dökülür', `${w} ${n} kez rakibin üstüne döktü.`],
    ['Molozu yanlış adrese', `${n} sefer yaptı ${w}. Hepsi rakibin tepesine.`]]);
  line('y_devir', 3, 2, 0.3, (w, n) => [
    ['Kepçeden lunapark', `${w} ${n} kişiyi havaya kaldırdı. Bilet kesmedi.`],
    ['Ağır vasıta ehliyeti yokmuş', `${w} ${n} rakibi kepçeyle taşıdı.`]]);
  line('y_yakalandi', 12, 1, 0.12, (w, n) => [
    ['Kestirmeden gidecekti', `${w} parçalara, moloza ${n} kez takıldı.`],
    ['Baretini takmamış', `${n} kaza, aynı kafa: ${w}.`]]);
  line('y_yolda', 2, 3, 1.5, (w, n) => [
    ['Mesai bitti, yol bitmedi', `${w} ${n} yarışta süreye yetişemedi.`],
    ['Teslim tarihi ertelendi', `${w} ${n} yarışı bitiremedi.`]]);
  const boss = [...new Set(works.map((p) => p.owner.id))].map((id) => works.filter((p) => p.owner.id === id)).sort((a, b) => b.length - a.length)[0];
  if (boss?.length > 1) add(boss[0].owner, 2 + boss.length,
    ['Taşeron kullanmadı', `${works.length} parçanın ${boss.length} tanesini ${boss[0].owner.name} koydu.`],
    ['Şantiyede yatıp kalkıyor', `Yoldaki ${boss.length} parça ${boss[0].owner.name} imzalı.`]);
  const [worst] = [...works].sort((a, b) => (b.caught ?? 0) - (a.caught ?? 0)), [own] = works.filter((p) => p.own).sort((a, b) => b.own - a.own);
  if (worst?.caught > 4) add(null, 3 + worst.caught / 10,
    ['Belediye bakacakmış', `${label(worst)} ${worst.caught} kez birini yakaladı.`],
    ['Buraya bir levha lazım', `${label(worst)}, ${worst.caught} kaza.`],
    ['Kara nokta', `${label(worst)}. Geçen ${worst.caught} kez pişman.`]);
  if (own) add(own.owner, 3 + own.own * 0.6,
    ['Koyduğu yeri unutmuş', `${own.owner.name} kendi parçasına ${own.own} kez yakalandı.`],
    ['Ustası da takıldı', `Koyan ${own.owner.name}, takılan ${own.owner.name}. ${own.own} kez.`]);
}

const siteLead = (ctx, w, second) => soloLead(ctx, w, second, { near: 15, wide: 150, facts: `Kasada ${w.score}₺, ${w.wins} birincilik.`,
  own: [['İhale onda kaldı', `${w.score}₺, ${w.wins} birincilik.`], ['Hakedişi yattı', `${w.score}₺. ${w.wins} yarış kazandı.`], ['Kurdeleyi o kesti', `${w.wins} birincilik, ${w.score}₺.`]],
  big: [['Öbürleri taşeron', `Kasada ${w.score}₺.`]],
  odd: !w.wins ? [['Birinci gelmedi, parayı aldı', `${w.score}₺. Kantar öyle diyor.`]] : null });

// Hisar Nöbeti: sayılar nöbetlerin cetvelinden gelir (server/hisar.js, endRound)
function watchNews({ players, line, add }, won) {
  line('h_oldurdu', 40, 2, 0.01, (w, n) => [
    ['Karanlıkta iyi görüyor', `${w} gece boyu ${n} asker düşürdü.`],
    ['Surun dibi kalabalık', `${n} asker yatıyor, hepsi ${w} işi.`]]);
  line('h_yardim', 10, 3, 0.04, (w, n) => [
    ['Komşuluk ölmemiş', `${w} başkasının kapısında ${n} asker düşürdü.`],
    ['Kendi kapısı dururken', `${w}, el kapısında ${n} asker.`]]);
  line('h_zift', 8, 3, 0.05, (w, n) => [
    ['Kazanın altını hiç kısmadı', `${w} ${n} askeri ziftledi.`],
    ['Asfalt dökmüş', `${n} asker yapıştı kaldı. Döken ${w}.`]]);
  line('h_dustu', 2, 3, 0.8, (w, n) => [
    ['Kapıcı aranıyor', `${w} nöbetteyken kapı ${n} kez kırıldı.`],
    ['Menteşeden şikâyetçi', `Kapı ${n} kez kırıldı, başında ${w} vardı.`]]);
  const sound = players.filter((q) => q.played > 2 && !q.deeds.h_dustu).sort((a, b) => b.score - a.score);
  if (won && sound.length && sound.length < players.length) add(sound[0], 3,
    ['Kuş uçurtmadı', `${sound[0].name} sabaha kadar kapıyı kırdırmadı.`],
    ['Zili çalana açmadı', `Kapısı hiç kırılmayan: ${sound[0].name}.`]);
}

function watchLead(pick, { coop, rounds, room }, star) {
  const best = star?.score ? ` En çok ulufe: ${star.name}, ${star.score}₺.` : '', left = rounds - room.round, rest = `sabaha ${left ? `${left} nöbet` : 'saniyeler'}`;
  return coop.won ? { name: 'Kale düşmedi', ...pick([['Gün doğdu', `${rounds} nöbetin hepsi tutuldu.${best}`], ['Simitçi geldi, düşman gitti', `${rounds} nöbet boyunca kapıda kaldılar.${best}`], ['Nöbeti devrettiler', `${rounds} nöbet tamam.${best}`]]) }
    : { name: 'Kale düştü', ...pick([['Anahtar paspasın altındaymış', `${room.round}. nöbette girdiler, ${rest} vardı.${best}`], ['Sancak indi', `${room.round}. nöbette düştü, ${rest} kalmıştı.${best}`], ['Kapı aralık kalmış', `${room.round}. nöbete kadar dayandı, ${rest} vardı.${best}`]]) };
}

// Divan: sayılar zarfların açılışından gelir (server/divan.js, endRound)
function tableNews({ players, line, add, all }) {
  line('v_dondu', 2, 4, 0.8, (w, n) => [
    ['Mektupta öyle demiyordu', `${w} ${n} sözünden döndü.`],
    ['İmza benim değil dedi', `${n} söz tutulmadı. Mektupların altında ${w} yazıyor.`]]);
  line('v_kandi', 2, 3, 0.7, (w, n) => [
    ['Ama söz vermişti', `${w} ${n} kez bekledi, gelen ordu oldu.`],
    ['Yine inandı', `${w}, ${n} söz, ${n} yalan.`]]);
  line('v_yagma', 4, 2, 0.25, (w, n) => [
    ['Elinde çuvalla görüldü', `${w} kalelerden ${n} altın kaldırdı.`],
    ['Eli boş dönmemiş', `Misafirliğe gittim diyor ${w}. Yanında ${n} altın.`]]);
  line('v_taht', 3, 2, 0.4, (w, n) => [
    ['Kira vermiyor', `${w} ${n} mevsim Payitaht'ta oturdu.`],
    ['Koltuğun yayı çıkmış', `${n} mevsimdir kalkmıyor: ${w}, Payitaht.`]]);
  line('v_aldi', 5, 2, 0.25, (w, n) => [
    ['Çiti biraz kaydırmış', `${w}, ${n} toprak. Biraz dediği bu.`],
    ['Tapu dairesi kapalıydı', `${w} ${n} toprak aldı.`]]);
  line('v_kaybetti', 5, 2, 0.25, (w, n) => [
    ['Yazlık da gitti', `${w} ${n} toprak kaybetti.`],
    ['Haritacı yeniden çizecek', `${w} eksik çıktı, ${n} toprak.`]]);
  line('v_mektup', 16, 1, 0.06, (w, n) => [
    ['Uzun uzun anlatmış', `${w}, ${n} mektup. Cevap bekliyor.`],
    ['Pula para dayanmadı', `${w} ${n} mektup yazdı.`]]);
  const loyal = players.filter((q) => (q.deeds.v_soz ?? 0) >= 4 && !q.deeds.v_dondu).sort((a, b) => b.deeds.v_soz - a.deeds.v_soz)[0], oath = loyal?.deeds.v_soz;
  if (loyal) add(loyal, 4, ['Bu devirde', `${loyal.name} ${oath} söz verdi, ${oath} söz tuttu.`], ['Kefil istemezler', `${loyal.name}, ${oath} sözde ${oath}.`]);
  const mute = players.filter((q) => q.played > 2 && !q.deeds.v_mektup)[0];
  if (mute) add(mute, 3, ['Okudu, cevap yazmadı', `${mute.name}, sıfır mektup.`], ['Yazısı çirkinmiş', `${mute.name} kimseye mektup yollamadı.`]);
  if (all('v_mektup') > 20 && all('v_dondu') > all('v_soz')) add(null, 1, ['Postacı istifa etti', `${all('v_mektup')} mektup, tutulan söz ${all('v_soz')}.`]);
}

function tableLead(ctx, w, second) {
  const lied = w.deeds.v_dondu ?? 0;
  return soloLead(ctx, w, second, { near: 3, wide: 15, facts: `Hazinede ${w.score} altın.`,
    own: [['Mühür onun cebinde', `Hazinede ${w.score} altın.`], ['Son sözü o söyledi', `${w.score} altın.`], ['Sedirin başına geçti', `Hazinesi ${w.score} altın.`]],
    big: [['Sandığın kapağı kapanmıyor', `${w.score} altın.`]],
    odd: lied >= 3 ? [['Söz uçtu, altın kaldı', `${lied} sözden döndü, ${w.score} altın.`], ['Yalan altın ediyor', `${w.score} altın, tutulmamış ${lied} söz.`]]
      : (w.deeds.v_soz ?? 0) >= 4 && !lied ? [['Hem sözünü tuttu hem altını', `${w.deeds.v_soz} söz, ${w.score} altın.`]]
      : !w.wins ? [['Sessiz oturdu, zengin kalktı', `Önde kapattığı mevsim yok. ${w.score} altın.`]] : null });
}

// Çevirme: sayılar gecelerin defterinden gelir (server/cevirme.js, endRound)
function chaseNews({ players, line, add }) {
  line('c_kesti', 3, 3, 0.5, (w, n) => [
    ['Babasına da yazardı', `${w} zabıtayken ${n} ceza kesti.`],
    ['Koçanı bitirdi', `${w}, ${n} ceza. Yenisini istemiş.`]]);
  line('c_ceza', 3, 3, 0.6, (w, n) => [
    ['Zabıta adıyla çağırıyor', `${w} ${n} kez çevrildi.`],
    ['Sağa çek dediler', `${w}, ${n} ceza. Ruhsat torpidodaymış.`]]);
  line('c_yut', 3, 3, 0.6, (w, n) => [
    ['Ayakta yolcu yok memur bey', `${w} ${n} çevirmeyi böyle geçti.`],
    ['Boş gidiyoruz amirim', `Arkada herkes yerde, ${w} direksiyonda. ${n} çevirme.`]]);
  line('c_cok', 10, 1, 0.12, (w, n) => [
    ['Kimsede diz kalmadı', `${w} yolculara ${n} kez çökün dedi.`],
    ['Spor salonuna gerek yok', `${w} sürüyor, yolcu çöküp kalkıyor. ${n} kez.`]]);
  line('c_inen', 60, 2, 0.02, (w, n) => [
    ['Kapının önüne kadar', `${w} ${n} yolcuyu yerine bıraktı.`],
    ['Bir de taksi tutuyorlar', `${n} yolcu evinin önünde indi. Kaptan ${w}.`]]);
  line('c_kaldi', 12, 2, 0.1, (w, n) => [
    ['Evde merak edenler var', `Gün ağardı, ${w} hâlâ ${n} yolcu gezdiriyor.`],
    ['Uyuyan yolcuyu uyandırmamış', `Sabah oldu, dolmuşta ${n} kişi. Kaptan ${w}.`]]);
  const clean = players.filter((q) => q.played > 2 && (q.deeds.c_inen ?? 0) >= 30 && !q.deeds.c_ceza).sort((a, b) => b.deeds.c_inen - a.deeds.c_inen)[0];
  if (clean) add(clean, 5, ['Ya şanslı ya akraba', `${clean.name} hiç ceza yemedi.`], ['Zabıtayla tanışmıyor', `${clean.name}, ${clean.deeds.c_inen} yolcu, sıfır ceza.`]);
}

const chaseLead = (ctx, w, second) => soloLead(ctx, w, second, { near: 20, wide: 250, facts: `Kasada ${w.score}₺.`,
  own: [['Tespih aynada, para kasada', `${w.score}₺${w.deeds.c_inen ? `, ${w.deeds.c_inen} yolcu` : ''}.`], ['Direksiyon onda kalsın', `Kasada ${w.score}₺.`], ['Semt onu bekliyormuş', `${w.deeds.c_inen ? `${w.deeds.c_inen} yolcu, ` : ''}${w.score}₺.`]],
  big: [['Bozukları kovayla taşıyor', `Kasada ${w.score}₺.`]],
  odd: w.deeds.c_ceza >= 5 ? [['Cezayı peşin ödedi', `${w.deeds.c_ceza} kez çevrildi, kasada yine ${w.score}₺.`]] : !w.wins ? [['Gece gece kimse görmedi', `Önde kapattığı gece yok. ${w.score}₺.`]] : null });

// Gece Derbisi: sayılar maçtan gelir (server/derbi.js)
function pitchNews({ players, line, add, all }) {
  line('d_gol', 3, 2, 1, (w, n) => [
    ['Kaleci adını öğrendi', `${w}, ${n} gol.`],
    ['Yine mi sen', `Kaleci ${n} kez sordu. Atan hep ${w}.`]]);
  line('d_asist', 2, 2, 1, (w, n) => [
    ['Al da at dedi', `${w} ${n} gol attırdı.`],
    ['Pası verene bakın', `${n} golün arkasında ${w} var.`]]);
  line('d_kendi', 1, 4, 2, (w, n, kez) => [
    ['Kaleler değişti sanmış', `${w} ${kez}kendi ağlarını buldu.`],
    ['Rakip teşekkür etti', `${w} ${n > 1 ? `kendi kalesine ${n} gol attı` : 'kendi kalesine attı'}. Şık vuruştu.`]]);
  line('d_hakem', 1, 4, 1, (w, n, kez) => [
    ['Hakem de insan', `${w} onu ${kez}yere serdi.`],
    ['Düdüğü yutturmuş', `${w} ${kez}hakeme çarptı. Görmemiş.`]]);
  line('d_kirmizi', 1, 3, 1, (w, n) => [
    ['Erken duş', `${w}, ${n} kırmızı kart. Sıcak su varmış.`],
    ['Kapıyı çarpıp çıktı', `${w}, ${n} kırmızı.`]]);
  line('d_var', 2, 2, 1, (w, n) => [
    ['Bir de şuradan bakalım', `${w} ${n} pozisyonu VAR'a götürdü.`],
    ['Televizyonun başından kalkmadı', `${n} pozisyon, ${n} tekrar. İsteyen ${w}.`]]);
  line('d_direk', 2, 2, 1, (w, n) => [
    ['Kale biraz dar', `${w}, direkten dönen ${n} top.`],
    ['Direğe çalışmış', `${w} ${n} kez tutturdu.`]]);
  line('d_calma', 6, 1, 0.2, (w, n) => [
    ['O top benimdi', `${w} ${n} kez ayaktan aldı.`],
    ['Cebinizi yoklayın', `${w} yanınızdan geçti, top yok. ${n} kez.`]]);
  line('d_blok', 3, 2, 0.5, (w, n) => [
    ['Morluklar geçer', `${w} ${n} şutun önüne yattı.`],
    ['Kaleciye iş bırakmadı', `${n} şut ${w} yüzünden kaleye varmadı.`]]);
  const wild = players.filter((q) => (q.deeds.d_sut ?? 0) >= 6 && !q.deeds.d_gol).sort((a, b) => b.deeds.d_sut - a.deeds.d_sut)[0];
  if (wild) add(wild, 3.5, ['Kaleciyi ısıttı', `${wild.name}, ${wild.deeds.d_sut} şut. Gol bekleniyor.`], ['Top toplayan çocuk yoruldu', `${wild.name} ${wild.deeds.d_sut} kez vurdu, biri girmedi.`]);
  if (all('d_kart') > 6) add(null, 1, ['Hakemin kartı bitti', `${all('d_kart')} kart.`]);
}

function pitchLead(pick, goals, players) {
  const did = (p) => [['d_gol', 'gol'], ['d_asist', 'asist']].filter(([key]) => p.deeds[key]).map(([key, name]) => `${p.deeds[key]} ${name}`).join(', ') || `${p.score}₺ prim`;
  return teamLead(pick, goals, players, MODES.derbi.teams, 4, did, [['Kornalar sabaha kadar', `${Math.max(...goals)} - ${Math.min(...goals)}. Uyuyan kalmadı.`], ['Üç puan cebe', `${Math.max(...goals)} - ${Math.min(...goals)}.`]]);
}

function warNews({ players, line, add }) {
  line('riderLost', 2, 2, 1, (w, n) => [
    ['Posta geç gelmez, hiç gelmez', `${w} ${n} ulak kaybetti.`],
    ['Ulak olmak isteyen yok', `${w} yolladı, ${n} tanesi dönmedi.`]]);
  line('riderDone', 3, 1, 0.5, (w, n) => [
    ['Ata nal dayanmıyor', `${n} emir yerine vardı. Yollayan ${w}.`],
    ['Bir dediği iki olmadı', `${w} ${n} emrini ulaştırdı.`]]);
  line('vets', 4, 1, 0.5, (w, n) => [
    ['Anlatacakları çok', `${w}, savaştan dönen ${n} gazi bölük.`],
    ['Eski toprak', `${w}, ${n} gazi bölük.`]]);
  line('routed', 5, 1, 0.5, (w, n) => [
    ['Stratejik koşu', `${w} komutasında ${n} kez dağıldılar.`],
    ['Yemek zili sanmışlar', `${n} kez kaçtılar, ${w} arkalarından baktı.`]]);
  line('bridge', 1, 3, 1, (w, n) => [
    ['Köprüden geçiş ücretsiz', `${w} savaşın ortasında ${n} köprü kurdu.`],
    ['Temel atma töreni', `Oklar uçarken ${n} köprü. Müteahhit ${w}.`]]);
  line('defected', 2, 4, 0.4, (w, n) => [
    ['Maaşı yatmamış', `${n} bölük karşıya geçti. Komutanı ${w}.`],
    ['Karşı tarafın yemeği iyiymiş', `${w} ${n} bölüğünü kaptırdı.`]]);
  line('betrayed', 1, 4, 1.5, (w, n) => [
    ['İki kuruş fazla vermişler', `${n > 1 ? `${n} paralı bölük` : 'Paralı bölük'} düşmana gitti. Eski patron ${w}.`],
    ['Kontratta yazmıyormuş', `${w} paralı askerini elinden kaçırdı, ${n} kez.`]]);
  line('bought', 1, 3, 1.5, (w, n) => [
    ['Transfer bombası', `${w} düşmandan ${n} bölük satın aldı.`],
    ['Siperde pazarlık', `${n > 1 ? `${n} düşman bölüğü` : 'Düşman bölüğü'} fiyatta anlaştı. Ödeyen ${w}.`]]);
  line('tender', 300, 1, 1 / 200, (w, n) => [
    ['Elini indirmedi', `${w} ihalelerde ${n}₺ harcadı.`],
    ['Kesenin ağzını açtı', `${w}, ihalelere ${n}₺.`]]);
  line('friendly', 8, 4, 0.1, (w, n) => [
    ['Üniformalar benziyor', `${w} kendi tarafından ${n} asker vurdu.`],
    ['Yanlış tepeye nişan almış', `${n} asker arkadan vuruldu. Arkada ${w} vardı.`]]);
  const [a] = [...players].sort((x, y) => x.deaths / (x.score + 5) - y.deaths / (y.score + 5));
  if (a?.score > 20) add(a, 3, ['Hepsini adıyla biliyor', `${a.name} ${a.deaths} asker verdi, ${a.score} aldı.`], ['Kışlada adına türkü var', `${a.name}, giden ${a.deaths}, düşürdüğü ${a.score}.`]);
}

// Oyun gecesinin gazetesi: maçların toplamından çıkan haberler
export function writeEvening(evening, printed = [], rng = evening.rng) {
  const { matches, crown } = evening, rows = evening.standing(), [first, second] = rows, end = rows.at(-1), count = matches.length, place = (r) => rows.indexOf(r) + 1;
  if (!first) return { lead: { name: '?', title: 'Gece erken bitti', text: '' }, items: [] };
  const { add, law, line, idle, pick, choose } = desk(rows, printed, rng);

  line((r) => r.laws, 3, 3, 0.3, (w, n) => [
    ['Meclis bir kişiye çalıştı', `${w}, bir gecede ${n} yasa.`],
    ['Matbaacıyı o doyuruyor', `${w} ${n} yasa yazdı.`]]);
  line((r) => (r.heard ? 0 : r.votes), 2, 4, 1, (w, n) => [
    ['Bir kez de benim dediğim olsun', `${w} ${n} oyuna oy verdi, hiçbiri çıkmadı.`],
    ['Sandığa küstü', `${w} ${n} kez oy verdi, ${n} kez başka oyun çıktı.`]]);
  const feud = rows.flatMap((a) => Object.entries(a.foes).map(([name, k]) => ({ a, name, k }))).sort((x, y) => y.k - x.k)[0];
  if (feud?.k > 3) add(feud.a, 3 + feud.k * 0.6,
    ['Eve ayrı arabayla dönüyorlar', `${feud.a.name} bütün gece ${feud.k} kez aynı kişiyi düşürdü: ${feud.name}.`],
    ['Yarın konuşmazlar', `Düşüren ${feud.a.name}, düşen ${feud.name}. Gece toplamı ${feud.k}.`]);
  line('bribeIn', 3, 3, 0.4, (w, n) => [
    ['Cebi şişkin kalktı', `${w}, bir gecede ${n} puanlık rüşvet.`],
    ['Masaya zarfla oturulur', `${w} bütün gece rüşvetten ${n} puan topladı.`]]);
  line('solved', 2, 3, 0.4, (w, n) => [
    ['Yanında konuşmayın', `${w} bir gecede ${n} gizli madde çözdü.`],
    ['Kulağı delik', `${w}, ${n} gizli madde.`]]);
  line('suitLost', 2, 3, 0.4, (w, n) => [
    ['Adliye kantini tanıyor', `${w}, kaybedilen ${n} dava.`],
    ['Temyize gidecekmiş', `${w} ${n} davayı kaybetti.`]]);

  const pairs = new Map(); // aynı takımda birlikte kazananlar
  for (const m of matches) if (MODES[m.mode].teams) for (const a of m.winners) for (const b of m.winners) if (a < b) pairs.set(`${a} ile ${b}`, (pairs.get(`${a} ile ${b}`) ?? 0) + 1);
  const pair = [...pairs].sort((a, b) => b[1] - a[1])[0];
  if (pair?.[1] > 1) add(rows.find((r) => r.name === pair[0].split(' ile ')[0]), 5,
    ['Bu ikisini ayırın', `${pair[0]} ${pair[1]} takım maçını birlikte kazandı.`],
    ['Dünür olacaklar', `${pair[0]}, ${pair[1]} galibiyet.`]);
  const every = rows.find((r) => new Set(matches.filter((m) => m.winners.includes(r.name)).map((m) => m.mode)).size === Object.keys(MODES).length);
  if (every) add(every, 8, ['Oynamadığı oyun kalmadı', `${every.name} hepsinde maç kazandı.`]);
  const was = crown?.winner && rows.find((r) => r.id === crown.leader);
  if (count > 1) {
    const before = rows.find((r) => r.places.at(-2) === 0);
    if (before && before !== first) add(before, 7,
      ['Pastayı erken kesti', `${before.name} son maça lider girdi, ${place(before)}. sırada bitirdi.`],
      ['Konuşması hazırdı', `${before.name} son maça önde girdi. Tabelada ${place(before)}. yazıyor.`]);
    const climb = rows.slice(1).map((r) => ({ r, n: Math.max(0, ...r.places.filter(Number.isFinite)) - rows.indexOf(r) })).sort((a, b) => b.n - a.n)[0];
    if (climb?.n > 2) add(climb.r, 3 + climb.n,
      ['Çaydan sonra açıldı', `${climb.r.name}, ${place(climb.r) + climb.n}. sıradan ${place(climb.r)}. sıraya.`],
      ['Merdiveni üçer üçer çıktı', `${climb.r.name} ${place(climb.r) + climb.n}. sıradaydı, ${place(climb.r)}. bitirdi.`]);
  }
  if (was && was !== first) add(was, 9,
    ['Tacı ısıttı, başkası giydi', `${was.name} finale önde girdi. ${first.name} bitime ${crown.secs} saniye kala aldı.`],
    ['Taç kafasında yarım kaldı', `${was.name}, son ${crown.secs} saniyeye kadar birinci. Şimdi taç başkasında.`]);
  else if (was) add(was, 7,
    ['Kafasına yapıştırmış', `${was.name} ${count > 0 && rows.length > 2 ? 'herkese' : 'rakibine'} karşı ${crown.left} taşla dayandı.`],
    ['Taç yerinde kaldı', `${was.name}, kalan taş ${crown.left}.`]);
  const top = matches.filter((m) => m.deadly).map((m) => ({ ...m.deadly, mode: m.mode, k: m.deadly.kills / ({ klasik: 1, pvp: 1, emanet: 4, hasimlar: 4, divan: 4, ferman: 8, hisar: 20 }[m.mode] ?? 6) })).sort((a, b) => b.k - a.k)[0];
  if (top) {
    const facts = `"${top.text}" ${top.kills} ${['ferman', 'hisar'].includes(top.mode) ? 'askere mal oldu' : ['klasik', 'pvp', 'emanet', 'hasimlar'].includes(top.mode) ? 'kurban aldı' : 'kez uygulandı'}. Yazan: ${top.by}.`;
    law(rows.find((r) => r.name === top.by), 4, ...(top.title ? [[top.title, facts, true]] : [['Yazanı bir daha çağırmayız', facts], ['Sabaha kadar yürürlükteydi', facts]]));
  }
  if (end !== first) add(end, 1,
    ['Hesap ona kaldı', `${end.name} geceyi ${total(end)} puanla kapattı.`],
    ['Ayakkabısı sıkıyormuş', `${end.name}, ${total(end)} puan. Masayı silmeye kaldı.`],
    ['Yarın erken kalkacakmış', `${end.name}, ${total(end)} puan.`]);
  idle((r) => [
    ['Çekirdekleri o getirmiş', `${r.name}, ${total(r)} puan.`],
    ['Gece boyu güldü', `${r.name}, ${total(r)} puan. Derdi puan değilmiş.`]]);
  return { lead: nightLead(pick, first, second, rows, was), items: choose(first.id) };
}

function nightLead(pick, w, second, rows, was) {
  const score = total(w), low = rows.length - 1, won = `${score} puan, ${w.won} galibiyet.`;
  const own = [['Kupayla uyuyacak', won], ['Kapıyı o kilitledi', won], ['Evde anlatacak', won], ['Bu gece ona dokunmayın', won]];
  if (was && was !== w) return { name: w.name, ...pick([['Son otobüse yetişti', `Tabloda ${score} puanı vardı, ${was.name} ${total(was)} puanla öndeydi. Taç finalde el değiştirdi.`], ['Finalde kafasına geçirdi', `${was.name} ${total(was)} puanla giydi, ${w.name} ${score} puanla aldı.`]], own) };
  const late = low > 1 && w.places.slice(0, -1).some((x) => x >= low), always = w.places.length > 2 && w.places.every((x) => x === 0);
  return soloLead({ pick, sum: (n) => `${n} puan` }, w, second, { near: 2, wide: 8, facts: won, own,
    odd: late ? [['Uyuyor sanmıştık', `Bir ara sonuncuydu, ${score} puanla birinci bitirdi.`], ['Motor geç ısındı', `Sonunculuktan ${score} puana.`]] : always ? [['Koltuktan hiç kalkmadı', `İlk maçtan son maça önde, ${score} puan.`]] : null });
}
