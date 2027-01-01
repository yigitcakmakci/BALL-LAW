// Maç sonu gazetesi. Haberler maç boyunca tutulan sayılardan yazılır, uydurma yoktur.
// Adlara ek getirilmez ("Can'ın", "Can da"), çünkü ünlü uyumu her adda tutmaz.
// Her haberin birkaç ağzı vardır: [başlık, cümle]. Cümle başlığı açıklamaz; sayıyı verir, yanına bir laf eder ya da susar. Bir başlık bütün kaynakta bir kez geçer.
import { MODES, lawName, ruleText as textOf, standing, worth } from '../public/modes.js';
import { label } from '../public/yol/works.js';
import { ABOUT } from '../public/parti/about.js';
import { total } from './evening.js';

const LIMIT = 5; // altıncı haber ancak hakkında hiç haber çıkmamış insana açılır
const PER_HEAD = 2;
const THIN = 3; // gazete bundan inceyse eski başlık yeniden basılabilir
const CAP = 5; // sayı ne kadar büyük olursa olsun haberin ağırlığına en çok bu kadar eklenir: 100 araca sürtünen her maçın manşeti olmasın
const SHARE = 2.5; // hakkında haber çıkmamış insanın payı
const MEMORY = 48; // odanın hatırladığı başlık: beş maçlık gece, akşam gazetesiyle birlikte sığar. Daha uzunu çeşidi tüketir, asıl haber düşer

// Bir ve sıfır yazıyla yazılır: "bir kez", "sıfır galibiyet". Tırnak içindeki yasa metnine ve adlara dokunulmaz
const guard = (names) => { const own = [...new Set(names.filter((n) => n && /(^|\s)[01](\s|$)/.test(n)))].sort((a, b) => b.length - a.length).map((n) => n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')); return new RegExp(`("[^"]*"${own.length ? `|(?<![\\p{L}\\p{N}])(?:${own.join('|')})(?![\\p{L}\\p{N}])` : ''})`, 'u'); };
const spell = (text, kept) => text.split(kept).map((s, i) => (i % 2 ? s : s.replace(/(^|[.] )([01]) (?=\p{L})(?!bir)/gu, (_, a, d) => a + ['Sıfır ', 'Bir '][d]).replace(/(?<= )([01]) (?=\p{L})(?!bir)/gu, (_, d) => ['sıfır ', 'bir '][d]))).join('');

// Yazı işleri. people: hakkında haber çıkabilecekler, printed: odanın son bastığı başlıklar (yerinde güncellenir)
function desk(people, printed, rng, titles = []) {
  const kept = guard([...people.map((p) => p.name), ...titles]), news = [], age = ([title, , named]) => (named ? -1 : printed.lastIndexOf(title)); // named: başlık yazanın koyduğu yasa adı, tekrar sayılmaz
  const fresh = (pairs) => pairs.filter((v) => age(v) < 0);
  const put = (topic, who, weight, spare, pairs) => news.push({ topic, who: who?.id ?? null, weight: (weight + rng() * 1.5) * (who?.bot ? 0.7 : 1) - (spare ? 1 : 0), spare, pairs }); // topic: aynı konunun yalnız bir haberi basılır; spare: yalnızca bekleyen biri için
  const add = (who, weight, ...pairs) => put({}, who, weight, false, pairs);
  const law = (topic, who, weight, ...pairs) => { put(topic, who, weight, false, pairs); news.at(-1).law = true; }; // yasanın haberi yazanın payından düşmez
  // Bir sayının haberi en çok yapana yazılır; ötekiler ancak haklarında başka haber yoksa sıraya girer. write(ad, sayı, 'N kez ', oyuncu)
  const line = (key, min, base, k, write) => {
    const topic = {}, value = typeof key === 'function' ? key : (p) => p.deeds[key] ?? 0;
    [...people].sort((a, b) => value(b) - value(a)).forEach((p, i) => { const n = value(p); if (n >= min) put(topic, p, base + Math.min(CAP, n * k), i > 0, write(p.name, n, n > 1 ? `${n} kez ` : '', p)); });
  };
  // Hiçbir sayıda adı geçmeyen insana kalan satır. Başka haber varken en çok ikisi basılır
  const idle = (write) => { for (const p of people) if (!p.bot) put(null, p, -3, true, write(p)); };
  // Basılmamışı olan ilk havuzdan kura çekilir; hepsi basıldıysa en eskisi
  const pick = (...pools) => {
    const pool = pools.map(fresh).find((q) => q.length) ?? [pools.flat().sort((a, b) => age(a) - age(b))[0]], [title, text] = pool[Math.floor(rng() * pool.length)];
    printed.push(title);
    printed.splice(0, printed.length - MEMORY);
    return { title, text: spell(text, kept) };
  };
  // text: manşetin cümlesi, orada adı geçene boş satır yazılmaz. lead: manşetteki kişi, hakkında haber çıkmış sayılır
  const choose = ({ text }, lead = null) => {
    const front = [], back = [], count = new Map(), told = new Set(), named = new Set(people.filter((p) => text.includes(p.name)).map((p) => p.id)), waiting = new Set(people.filter((p) => !p.bot && p.id !== lead).map((p) => p.id));
    const weigh = (q) => q.weight + (waiting.has(q.who) ? SHARE : 0) - (fresh(q.pairs).length ? 0 : 50), best = (list) => list.reduce((a, q) => (!a || weigh(q) > weigh(a) ? q : a), null);
    let idles = 0;
    for (let n = 0; n <= LIMIT; n++) {
      const rest = news.filter((q) => (q.topic ? !told.has(q.topic) : !named.has(q.who)) && (q.law || q.who === null || (count.get(q.who) ?? 0) < PER_HEAD) && (!q.spare || waiting.has(q.who)) && (n < THIN || fresh(q.pairs).length));
      const must = n && waiting.size > LIMIT - n; // ilk haber en ağırıdır; kalan yerler bekleyenlere ancak yetiyorsa onlarındır
      const q = (must && best(rest.filter((v) => waiting.has(v.who) && (v.topic || idles < 2)))) || (n < LIMIT && best(rest));
      if (!q) break;
      if (q.topic) told.add(q.topic); else idles++;
      if (!q.law) count.set(q.who, (count.get(q.who) ?? 0) + 1);
      (waiting.delete(q.who) || !n ? front : back).push({ ...pick(q.pairs), who: q.who });
    }
    return [...front, ...back]; // unvan haberi başa girince oda sondan keser (room.js, register): sonda ikinci haberler durur
  };
  return { add, law, line, idle, pick, choose };
}

// room: { players, history, rng } ile oynanan modun maçı. printed: odanın son bastığı başlıklar.
// players: { id, name, bot, score, wins, ownGoals, deeds }, history: maçta yazılan bütün yasalar
// PvP'de score düşürülen rakip sayısıdır; ayrıca team, deaths, shots, hits ve pvp.wins kullanılır. FERMAN'da score ve deaths askerdir.
// derbi.wins atılan gollerdir, score oyuncunun primidir. yol.works yola konan parçalardır. hisar.coop.won: kale sabaha çıktı mı.
export function writeGazette({ players, history, mode = 'klasik', pvp = null, ferman = null, derbi = null, yol = null, hisar = null, divan = null, cevirme = null, parti = null, law = true, rng = Math.random }, printed = []) {
  const pay = (n) => worth(n, mode), race = mode === 'durak', army = ferman || hisar, caught = race || !!derbi || !!cevirme || !!parti, bag = mode === 'emanet', solo = !!pvp?.solo, often = bag || solo ? 0.25 : 1; // solo: HASIMLAR. often: düşenin döndüğü modlarda düşüşler dört kat sıktır
  const sum = (n) => (race || yol || cevirme || derbi || hisar ? `${n}₺` : divan ? `${n} altın` : ferman ? `${n} asker` : pvp && !solo ? `${n} rakip` : mode === 'kepenk' ? `${n} bahşiş` : `${n} puan`);
  const rank = [...players].sort((a, b) => b.score - a.score || b.wins - a.wins), [first, second] = rank, last = rank.at(-1);
  const all = (key) => players.reduce((s, q) => s + (q.deeds[key] ?? 0), 0), { add, law: bill, line, idle, pick, choose } = desk(players, printed, rng, history.flatMap((r) => [r.title, r.ownerName])), foes = (p) => players.filter((q) => q !== p && !(MODES[mode].teams && q.team === p.team)).length;
  const teams = solo ? null : (pvp ?? ferman ?? derbi ?? parti)?.wins, star = teams ? starOf(players, teams) : solo ? first : null, rest = (key) => (p) => (p === star ? 0 : p.deeds[key] ?? 0); // star: sayısı manşette yazan, aynı sayı altta haber olmaz
  const hit = (p, n) => (foes(p) > 1 ? `${n} kişiyi` : `rakibini ${n} kez`), ctx = { players, add, line, all, pick, sum, hit, star, rest }; // tek rakibi olan "6 kişiyi" düşüremez

  line((q) => q.ownGoals, army ? 10 : 1, 2, divan ? 1 : army ? 0.05 : caught ? 0.25 : often < 1 ? 0.4 : 1, (w, n) => [
    ['Bunu hangi akıllı yazdı', army ? `Yazan ${w}, ${n} asker veren yine ${w}.` : `Yazan ${w}. Takılan ${w}, ${n} kez.`],
    ['Yasa önünde herkes eşit', `Yazan dahil. ${w}, ${n} ${army ? 'asker' : 'kez'}.`],
    ['Kalemi kırılsın', `${w} kendi yasasına ${army ? `${n} asker verdi` : `${n} kez takıldı`}.`],
    ['Kendi düşen ağlamaz', `${w} yazarken düşünecekti. ${army ? `Giden ${n} asker.` : `${n} kez takıldı.`}`]]);
  line('bribeIn', 1, 3, 1, (w, n) => [
    ['Hediye dedi', `${w} yasa yazarken ${pay(n)} aldı. Rüşvet kelimesini sevmiyor.`],
    ['Zarf kalındı', `${w}, ${pay(n)}. Saymadım diyor.`],
    ['Çay parası', `${w} ${pay(n)} rüşvet aldı. Çok çay içiyor.`],
    ['Bayram harçlığı', `${w}, ${pay(n)}. El de öptürmüş.`]]);
  line('bribeOut', 2, 2, 1, (w, n) => [
    ['Parasıyla değil mi', `${w} yasalara ${pay(n)} döktü.`],
    ['Fiş istedi, vermediler', `${w} rüşvete ${pay(n)} verdi.`],
    ['Torpile de zam geldi', `${w} bu maçta ${pay(n)} ödedi.`],
    ['Vergiden düşecekmiş', `Rüşvete giden ${pay(n)}. Ödeyen ${w}.`]]);
  const laws = (q) => history.filter((r) => r.owner === q.id).length;
  const lost = (n) => (parti ? `${n} turun kaybedeni oldu` : cevirme ? `${n} geceyi en az kazançla kapattı` : divan ? `${n} mevsimi en az kazançla kapattı` : hisar ? `${n} nöbette en çok dayak yiyen kapıdaydı` : derbi ? `${n} golde topu kaptırdı` : race ? `${n} kez son durağa en son vardı` : bag ? `${n} turda çantaya en son dokundu` : ferman ? `${n} savaşta en ağır kaybı verdi` : `${n} kez ilk düşen oldu`);
  if (law && !yol) line((q) => (laws(q) ? q.deeds.first ?? 0 : 0), 3, 2, 1, (w, n, _, q) => [
    ['Kaybede kaybede meclise girdi', `${w} ${lost(n)}. Yazdığı yasa: ${laws(q)}.`],
    ['Kalem hep onda kaldı', `${w} ${lost(n)}, ${laws(q)} yasa yazdı. Hâlâ sinirli.`],
    ['Meclisin demirbaşı', `${laws(q)} yasada aynı imza. ${w} ${lost(n)}.`],
    ['Acısını kâğıttan çıkardı', `${w} ${lost(n)}, ${laws(q)} yasa yazdı.`]]);
  if (!ferman && !parti) line(pvp && !solo ? rest('pushed') : 'pushed', 2, 1, derbi ? 0.15 : 0.6 * often, (w, n, _, p) => (derbi ? [
    ['Top geçer, adam geçmez', `${w} ${hit(p, n)} yere serdi.`],
    ['Topa gidiyormuş', `${n} kez biri yerde kaldı. ${w} elini uzatmış.`]] : pvp ? [
    ['Selam vermeden geçmedi', `${w} ${hit(p, n)} indirdi.`],
    ['Gören yolunu değiştiriyor', `${w} ${hit(p, n)} düşürdü.`],
    ['Ekmek almaya çıkmıştı', `${w} ${hit(p, n)} indirdi. Ekmek gelmedi.`]] : [
    ...(foes(p) > 1 ? [['Kalabalığı sevmiyor', `${w} ${n} kez birini aşağı itti.`]] : []),
    ['Omzu değmiş', `${w} ${n} kez değdi, değdiği düştü.`],
    ['Yer açıyormuş', `${n} kez biri düştü. ${w} hep oradaydı.`],
    ['Ayağına basmışlar', `${w} ${n} kez itti, sonra özür bekledi.`]]));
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
    ['Oturduğu yerden kazandı', `${w} ${n} bahis tutturdu. Evdekilerin haberi yok.`]]);
  line((q) => (q.deeds.betWon ? 0 : q.deeds.betLost ?? 0), 3, 2, 1, (w, n) => [
    ['Kupon yattı', `${w}, ${n} bahis, ${n} yanlış.`],
    ['Bir daha oynamam demişti', `${w} ${n} bahis oynadı, biri bile tutmadı.`],
    ['Kime dediyse ayakta kaldı', `${w}, ${n} bahis.`]]);
  line('solved', 1, 2, 2, (w, n) => {
    const rule = history.find((r) => r.solvedBy === w);
    return [
      ['Zarfı buhara tutmuş', `${w} ${n > 1 ? `${n} ` : ''}gizli maddeyi çözdü${rule ? `${n > 1 ? ', biri' : ':'} ${lawName(rule)}` : ''}.`],
      ['Kapı arkasından dinledi', `${w} ${n} gizli maddeyi açık etti.`],
      ['Kimden duyduğunu söylemiyor', `Gizli madde ortaya çıktı${rule ? `: ${lawName(rule)}` : ''}. Bilen ${w}.`]];
  });
  line('suitLost', 1, 2, 0, (w) => [
    ['Avukat tutmamış', `${w} dava açtı, kaybetti.`],
    ['Duruşma kısa sürdü', `Davacı ${w}. Şahit getirmemiş.`],
    ['Mahkeme masrafı ona kaldı', `${w} davayı kaybetti.`]]);
  line('guilty', 1, 2, 2, (w, n, kez) => [
    ['Gören olmuş', `${w}, ${n} suç. O saatte evdeymiş.`],
    ['Mahalleli tek tek anlattı', `${w} ${kez}suçlu bulundu.`]]);

  line('tutanak', 1, 3, 1, (w, n) => [
    ['Ağzından kaçırdı', `${w} hakkında ${n} tutanak. Ben öyle demedim diyor.`],
    ['Masa şahit', n > 1 ? `${n} tutanak tutuldu. Hepsinde aynı ad: ${w}.` : `Tutanak tutuldu. Altındaki ad: ${w}.`],
    ['Ses kaydı istedi', `${w}, ${n} tutanak. Masa vermedi.`]]);
  line('terlik', 1, 2, 1, (w, n) => [
    ['Adrese teslim terlik', `${w} tribünden attı, ${n} kişi düştü.`],
    ['Otuz dokuz numara', `${w} ${n} kişiyi terlikle indirdi. Ötekinin teki aranıyor.`],
    ['Anne gibi nişan alıyor', `${w}, ${n} isabetli terlik.`]]);
  line('tokat', 1, 1, 0.8, (w, n) => [
    ['Eli hâlâ kızarık', `${w} karta uzandı, ${n} şaplak yedi.`],
    ['Bakacaktım sadece', `${w}, ${n} şaplak. Kartlar yerinde duruyor.`]]);
  line('samar', 3, 1, 0.4, (w, n) => [
    ['Sineklik aranmıyor', `${w} yasa yazarken ${n} ele vurdu.`],
    ['Dokunma demişti', `${w} ${n} kez şaplattı. Sesi sokaktan duyulmuş.`]]);

  const feud = players.filter((a) => foes(a) > 1).flatMap((a) => Object.entries(a.deeds.victims ?? {}).map(([id, k]) => ({ a, b: players.find((q) => q.id === Number(id)), k }))).filter((f) => f.b).sort((x, y) => y.k - x.k)[0];
  if (feud?.k > 2) add(feud.a, 1.5 + Math.min(4, feud.k * often),
    ['Tesadüf diyorlar', `Düşüren ${feud.a.name}, düşen ${feud.b.name}. ${feud.k} kez.`],
    ['Aralarında bir şey var', `${feud.a.name} ${feud.k} kez aynı kişiyi düşürdü: ${feud.b.name}.`],
    ['Mesele ilkokuldan kalma', `${feud.b.name} ${feud.k} kez düştü. Karşısında hep ${feud.a.name}.`]);

  lawNews(players, bill, { history, text: (r) => textOf(r, mode), toll: (k) => (caught || divan ? `${k} kez uygulandı` : army ? `${k} askere mal oldu` : `${k} kurban aldı`), deadly: (k) => Math.min(CAP, caught ? k / 15 : divan ? k / 6 : hisar ? k / 40 : ferman ? k / 80 : mode === 'klasik' ? k / 5 : k * often / 2) });
  const got = (p) => (p.score ? sum(p.score) : 'sıfır');
  idle((p) => [
    ['Adını yazalım, ayıp olmasın', `${p.name}, ${got(p)}.`],
    ['Fotoğrafta arkada duran', `${p.name}, ${got(p)}. Gözleri kapalı çıkmış.`],
    ['Vukuatsız', `${p.name}, ${got(p)}. Komşuları memnun.`],
    ['Ben de oradaydım diyor', `${p.name}, ${got(p)}. Şahitleri var.`],
    ['Yorum yapmak istemedi', `${p.name}, ${got(p)}.`],
    ['Muhabirimiz kaçırmış', `${p.name}, ${got(p)}. Bir şey yaptıysa görmedik.`]]);

  const print = (lead, who) => ({ lead, items: choose(lead, who) });
  if (ferman) { if (all('fell') > 400) add(null, 0, ['Kışla boşaldı', `Cepheden ${all('fell')} asker dönmedi.`]); return print(teamLead(pick, ferman.wins, players, MODES.ferman.teams, 3, (p) => `${p.score} düşman askeri`)); }
  if (pvp) { const shots = players.reduce((s, q) => s + (q.shots ?? 0), 0); if (shots > 400) add(null, 0, ['Hurdacıya gün doğdu', `${shots} boş kovan toplandı.`], ['Mahalle uyuyamadı', `${shots} el ateş edildi.`]); }
  if (solo) return print(rivalLead(ctx, first, second), first.id);
  if (pvp) return print(teamLead(pick, pvp.wins, players, MODES[mode].teams, mode === 'emanet' ? 4 : 5, (p) => `${p.score} rakip`));
  if (parti?.wins) return print(teamLead(pick, parti.wins, players, MODES[mode].teams, 3, (p) => `${p.score} puan`, ABOUT[mode].lead));
  if (hisar) return print(watchLead(pick, hisar, first));
  if (derbi) return print(pitchLead(pick, derbi.wins, players));

  // Tek kişilik oyunlar: en çok tur alıp maçı alamayan ve sonuncu
  const champ = rank.slice(1).sort((a, b) => b.wins - a.wins)[0], [w, n] = [champ?.name, champ?.wins];
  const robbed = champ && n > first.wins && !divan;
  if (robbed) add(champ, 5, ...(cevirme ? [
    ['Sabah saydılar, az çıktı', `${w} ${n} geceyi önde kapattı. Kasa ${champ.score}₺.`],
    ['Para üstü vere vere bitirdi', `${w}, ${n} gece birincisi. Parayı ${first.name} aldı.`]] : yol ? [
    ['Hakediş dosyası eksikmiş', `${w} ${n} yarış kazandı, parayı ${first.name} aldı.`],
    ['Faturasız çalışmış', `${w}, ${n} birincilik, ${champ.score}₺.`]] : race ? [
    ['Erken varana para vermiyorlar', `${w}, ${n} birincilik. Kasada ${champ.score}₺.`],
    ['Yolcuları beklememiş', `${w} ${n} seferde birinci geldi, kasayı ${first.name} doldurdu.`]] : [
    ['Yeniden sayılsın diyor', `${w}, ${n} tur. Maçı ${first.name} aldı.`],
    ['Kupayı vitrinde gördü', `${w} ${n} tur kazandı, puanı yetmedi.`]]));
  if (last !== first && !(robbed && champ === last)) add(last, 0.5, ...(last.score ? [
    ['Tabloyu ters asın', `${last.name} birinci çıkıyor. ${sum(last.score)}.`],
    ['Isınma turuymuş', `${last.name}, ${sum(last.score)}. Asıl maça hazırlanıyormuş.`],
    ['Katılım belgesi yolda', `${last.name}, ${sum(last.score)}.`],
    ['Başka oyunda daha iyiymiş', `${last.name}, ${sum(last.score)}.`]] : [
    ['Siftah yok', `${last.name}, sıfır. Dükkânı erken kapattı.`],
    ['Yazıyla da sıfır', `${last.name}. Tutanağa böyle geçti.`]]),
    ...(cevirme ? [['Mazotu cebinden koymuş', `${last.name} semtten ${last.score}₺ ile döndü.`]] : yol ? [['Kepçe haciz bekliyor', `${last.name}, ${last.score}₺.`]] : race ? [['Yolcu para üstü istiyor', `${last.name}, kasada ${last.score}₺.`]] : []));
  const lead = divan ? tableLead(ctx, first, second) : cevirme ? chaseLead(ctx, first, second) : yol ? siteLead(ctx, first, second) : race ? roadLead(ctx, first, second)
    : parti ? soloLead(ctx, first, second, { near: 1, wide: 12, facts: `${sum(first.score)}, ${first.wins} tur.`, own: ABOUT[mode].lead(first), big: ABOUT[mode].lead(first) }) : ringLead(ctx, first, second);
  if (!parti && !divan && !cevirme && !yol && !race && all('fell') > 25) add(null, 0, ['Yere bir şey olmamış', `Maç boyunca ${all('fell')} kez biri düştü.`]);
  return print(lead, first.id);
}

// Yasalar. toll(n): yasanın yaptığı, deadly(n): haberin ağırlığı. Yazanın koyduğu ad varsa başlık odur. Aynı yasanın tek haberi basılır (topic), iptali ayrıdır
function lawNews(players, law, { history, text, toll, deadly }) {
  const owner = (r) => players.find((p) => p.id === r.owner), quote = (r) => `"${text(r).replace(/[.]$/, '')}"`, top = history.filter((r) => !r.text).sort((a, b) => b.kills - a.kills)[0]; // ağız yasasının kurbanı değil tutanağı olur
  if (top?.kills) {
    const facts = `${quote(top)} ${toll(top.kills)}.`;
    law(top, owner(top), (top.title ? 4 : 3) + deadly(top.kills), ...(top.title ? [[top.title, `${facts} Yazan: ${top.ownerName}.`, true]] : [
      ['Bu yasa toplatılsın', `${facts} Yazan: ${top.ownerName}.`],
      ['Kâğıtta masum duruyordu', `${facts} İmza: ${top.ownerName}.`],
      ['Okumadan kabul etmişler', `${facts} Yazan ${top.ownerName}, hâlâ savunuyor.`],
      ['Yazarken gülüyordu', `${top.ownerName} Yasası: ${facts}`]]));
  }
  const own = history.findLast((r) => r.text), said = own && `"${/[.?…!]$/.test(own.text) ? own.text : `${own.text}.`}"`; // oyuncunun kendi cümlesi
  if (own) law(own, owner(own), 6, ...(own.title ? [[own.title, `${said} Yazan: ${own.ownerName}.`, true]] : [
    ['Aynen böyle yazdı', `${said} İmza: ${own.ownerName}.`],
    ['Virgülüne dokunmadık', `${said} Yazan: ${own.ownerName}.`],
    ['Buna da el kaldırdılar', `${said} Teklif: ${own.ownerName}.`]]));
  const old = history.find((r) => r.orf > 0 && !r.dropped);
  if (old) law(old, null, 2,
    ['Eski köye yeni âdet giremedi', `${lawName(old)} ${standing(old.orf)}. Kaldıran çıkmadı.`],
    ['Dededen kalma', `${lawName(old)} yine yerindeydi. ${standing(old.orf)[0].toLocaleUpperCase('tr')}${standing(old.orf).slice(1)}.`]);
  const secret = history.find((r) => r.wasSecret && !r.solvedBy && !r.dropped);
  if (secret) law(secret, owner(secret), 3,
    ['Meğer buymuş', `${lawName(secret)}: ${quote(secret)}. Kimse çözemedi.`],
    ['Ağzını bıçak açmadı', `${secret.ownerName} sonuna kadar sustu. ${lawName(secret)} şuymuş: ${quote(secret)}.`],
    ['Kâğıt minderin altından çıktı', `${lawName(secret)} yazıyordu, altında da ${quote(secret)}.`]);
  const struck = history.find((r) => r.cancelled), known = struck === top || struck === own; // metni öbür haberde geçen yasa yalnız adıyla anılır
  if (struck) law({}, players.find((p) => p.name === struck.suedBy), 4,
    ['Hâkim okuyunca güldü', known ? `${lawName(struck)} iptal. Davayı açan: ${struck.suedBy}.` : `${lawName(struck)} iptal: ${quote(struck)}. Davayı açan: ${struck.suedBy}.`],
    ['Ömrü kısa oldu', known ? `${struck.suedBy} dava açtı, ${lawName(struck)} gitti.` : `${lawName(struck)}, ${quote(struck)} diyordu. ${struck.suedBy} dava açtı, yasa gitti.`],
    ['Tebligat kapıya asıldı', `${struck.suedBy} haklı çıktı. Giden: ${lawName(struck)}${known ? '' : `, ${quote(struck)}`}.`]);
}

// Tek kişilik manşet. near, wide: kıl payı ve ezici sayılan fark; facts: oyunun düz sayısı; own: oyunun kendi ağzı; odd: maç tuhaf bittiyse; big: farkı açana oyunun sözü
function soloLead({ pick, sum, players }, w, second, { near, wide, facts, own, odd = null, big = [] }) {
  const gap = w.score - (second?.score ?? 0), score = sum(w.score), duo = players.length < 3, calm = [...own, ['Mazbatayı aldı', facts], ['Olan oldu', facts], ['Mahalle böyle istedi', facts], ['Kimseye sormadı', facts], ['Annesine haber verildi', facts], ['Hile arandı, bulunamadı', facts]];
  return { name: w.name, ...pick(!second ? [['Kendi kendine birinci', `${score}. Rakip gelmedi.`], ['Masada tek başına', `${score}, itiraz eden yok.`]]
    : !w.score ? [['Kupayı dolaba kaldırdık', 'Tabelada hep sıfır var.']]
    : gap === 0 ? [['Hakem iki kez saydı', `${w.name} ${score}, ${second.name} ${score}.`], ['Kupayı ikiye bölecektik', `${second.name} aynı yerde bitirdi: ${score}.`]]
    : gap <= near ? [
      ['Burun farkı', `${score}. ${second.name} ${sum(gap)} geride, hâlâ sayıyor.`],
      ['Ucuz atlattı', `${score}. Ensesinde ${second.name} vardı, arada ${sum(gap)}.`],
      ['Terledi ama aldı', `${score}. ${second.name} için ${sum(gap)} daha lazımdı.`],
      ['Uzatma istediler, vermedik', `${w.name} ${score}, ${second.name} ${sum(second.score)}.`]]
    : odd ?? (gap >= wide ? [...big,
      [duo ? 'Öbürü seyretti' : 'Öbürleri seyretti', `${score}. ${duo ? second.name : 'En yakındaki'} ${sum(gap)} geride.`],
      ['Maç erken bitti, söylemedik', `${score}. İkinci ${second.name}, arada ${sum(gap)}.`],
      [duo ? 'Rakibi de oynuyormuş' : 'Başkaları da oynuyormuş', `${score}. ${second.name} ikinci, ${sum(second.score)}.`]] : calm), calm) };
}

// Kazanan takımın en iyisi
const starOf = (players, wins) => players.filter((p) => p.score && p.team === Number(wins[1] > wins[0])).sort((a, b) => b.score - a.score || a.deaths - b.deaths)[0];

// Takım manşeti. wide: bu farktan sonrası eziciliktir, did(p): takımın en iyisinin yaptığı, own(cümle): oyunun kendi ağzı
function teamLead(pick, wins, players, names, wide, did, own = () => []) {
  const won = Number(wins[1] > wins[0]), gap = Math.abs(wins[0] - wins[1]), score = `${wins[won]} - ${wins[1 - won]}.`, side = players.filter((p) => p.team === won);
  const star = starOf(players, wins), short = star ? `${score} ${star.name}, ${did(star)}.` : score;
  const [pulled, busy] = star && side.length > 1 ? [`${score} Yükü ${star.name} çekti, ${did(star)}.`, `${score} En çok ${star.name} uğraştı: ${did(star)}.`] : [short, short]; // tek kişilik takımda yük paylaşılmaz
  const calm = [...own(short), ['Çaylar öbür takımdan', busy], ['Mahalle onlardan soruluyor', pulled], ['Dedikleri gibi oldu', short], ['Tokalaşıp dağıldılar', short], [players.length - side.length > 1 ? 'Yenilenler interneti suçluyor' : 'Yenilen interneti suçluyor', busy], ['Kimse itiraz etmedi', pulled]];
  return { name: names[won], ...pick(gap === 1 ? [['Bir fazlası yetti', pulled], ['Ucu ucuna', busy], ['Seyircide tırnak kalmadı', short], ['Az daha gidiyordu', short]]
    : gap >= wide ? [['Karşı taraf nerede', pulled], ['Sonrasını izlemedik', short], [side.length > 1 ? 'Acımadılar' : 'Acımadı', busy], ['Soyunma odasında ses yok', short]] : calm, calm) };
}

// SUMO
function ringLead(ctx, w, second) {
  const bribe = w.deeds.bribeIn ?? 0;
  return soloLead(ctx, w, second, { near: 1, wide: 8, facts: `${w.score} puan, ${w.wins} tur.`,
    own: [['Yerinden kıpırdamadı', `${w.score} puan, ${w.wins} tur.`], ['Ayakkabısı tutuyormuş', `${w.wins} tur, ${w.score} puan.`]],
    odd: !w.wins ? [['Nasıl oldu, biz de anlamadık', `Tek tur almadı. ${w.score} puan.`], ['Kimse fark etmemiş', `${w.score} puan, sıfır tur.`]]
      : bribe >= 4 ? [['Hesabı zarfta', `${w.score} puanın ${bribe} tanesi rüşvet.`], ['Seçim masrafını çıkardı', `${w.score} puan. ${bribe} tanesi elden gelmiş.`]] : null });
}

// PvP Arena ve HASIMLAR: silahlar. solo: düşenin döndüğü HASIMLAR
function duelNews({ players, add, line, hit, rest }, solo) {
  const k = solo ? 0.4 : 1;
  line('by_dash', solo ? 3 : 2, 2, k, (w, n, _, p) => [
    ['Mermi pahalı', `${w} ${hit(p, n)} çarparak indirdi.`],
    ['Silah belinde duruyormuş', `${w} ${n} kez kafa attı, sonra hatırlamış.`]]);
  line('by_sniper', solo ? 6 : 3, 1, solo ? 0.15 : 1, (w, n, _, p) => [
    ['Yanına bile gitmedi', `${w} ${hit(p, n)} dürbünle indirdi.`],
    ['Perde aralıktı', `Karşı balkondan ${n} isabet. Orada ${w} oturuyor.`]]);
  if (!solo) line('by_frag', 2, 2, 1, (w, n, _, p) => [
    ['Paket servis', `${n} teslimat. Gönderen ${w}.`],
    ['Kapıya bırakıp kaçtı', `${w} ${hit(p, n)} el bombasıyla indirdi.`]]);
  line('own', 1, solo ? 4 : 5, solo ? 0.5 : 1, (w, n, kez) => [
    ['Pimi çekti, unuttu', `${w} ${kez}kendi bombasının yanında bekledi.`],
    ['Bomba geri gelmiş', `${w} ${kez}kendi attığıyla düştü.`]]);
  const wild = players.filter((q) => q.shots >= (solo ? 120 : 60) && q.hits < q.shots * 0.3).sort((a, b) => a.hits / a.shots - b.hits / b.shots)[0];
  if (wild) add(wild, solo ? 3 : 3.5,
    ['Duvarlar şikâyetçi', `${wild.name} ${wild.shots} el ateş etti, ${wild.hits ? `${wild.hits} tanesi birine geldi` : 'biri bile kimseye gelmedi'}.`],
    ['Sıvacı çağrıldı', `${wild.name} ${wild.shots} mermi sıktı. Duvar payı ${wild.shots - wild.hits}.`],
    ['Korkutmak için atmış', `${wild.shots} mermi, ${wild.hits} isabet. ${wild.name} öyle diyor.`]);
  line(solo ? 's_yasa' : 'lawMoney', solo ? 3 : 600, solo ? 2 : 3, solo ? 0.3 : 1 / 300, (w, n) => [
    ['Telif yatıyor', `${w} yazdığı yasalardan ${n}${solo ? ' puan' : '₺'} aldı.`],
    ['Evden çalışıyor', `Yasa düşürüyor, ${w} kazanıyor: ${n}${solo ? ' puan' : '₺'}.`]]);
  if (solo) return rivalNews({ players, add, line, rest });
  line((p) => (players.some((q) => q !== p && q.team === p.team) ? p.deeds.clutch ?? 0 : 0), 1, 3, 1, (w, n) => [ // takımı zaten tek kişiyse haber değildir
    ['Arkadaşlar erken çıkmış', `${w} ${n} turu tek başına aldı.`],
    ['Ben hallederim dedi', n > 1 ? `${n} turda bir tek ${w} kalmıştı, hepsini aldı.` : `Takımdan bir tek ${w} kalmıştı, turu aldı.`]]);
  line('drowned', 1, 3, 1, (w, n, kez) => [
    ['Mürekkep lekesi çıkmıyor', `${w} ${kez}alanın dışında kaldı.`],
    ['Alan daralmış, haberi yok', `${w} ${kez}mürekkebin içinde bulundu.`]]);
}

// EMANET: sayılar çantadan gelir (server/emanet.js, endRound)
function bagNews({ line }) {
  line('e_elde', 1, 4, 1, (w, n) => [
    ['İçine bakmak aklına gelmemiş', `Çanta patladı, taşıyan ${w}.${n > 1 ? ` ${n} kez.` : ''}`],
    ['Emanete sahip çıktı', `Patlayan ${n > 1 ? `${n} çantayı` : 'çantayı'} ${w} taşıyordu.`]]);
  line('e_sure', 20, 2, 0.03, (w, n) => [
    ['Kol çantası sandı', `${w} bombayı ${n} saniye gezdirdi.`],
    ['Taşıma ücreti istiyor', `${w} ${n} saniye gezdi, çantayı kimseye vermedi.`]]);
  line('e_kapkac', 2, 3, 0.25, (w, n) => [
    ['Pardon deyip geçti', `${w} çarptı, çanta düştü. ${n} kez.`],
    ['Çantayı çapraz takın', `${n} kez yere düştü. ${w} hep yoldan geçiyormuş.`]]);
  line('e_atis', 5, 1, 0.15, (w, n) => [
    ['Tut şunu bir dakika', `${w} çantayı ${n} kez başından attı.`],
    ['Bende durmasın', `${n} kez attı çantayı ${w}. Yakalayan düşünsün.`]]);
}

// HASIMLAR: sayılar düşüşlerden ve hedef listesinden gelir (server/hasimlar.js)
function rivalNews({ players, add, line, rest }) {
  line(rest('s_hedef'), 6, 3, 0.12, (w, n) => [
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
    big: !hits ? [] : [['Telefon rehberi boşaldı', did]],
    odd: (w.deeds.s_baska ?? 0) > hits * 2 ? [['Kime denk gelirse', `${w.score} puan. ${hits} hedef, ${w.deeds.s_baska} alakasız kişi.`], ['Listeyi evde unutmuş', `Hedefi olmayan ${w.deeds.s_baska} kişi, ${w.score} puan.`]] : !w.wins ? [['Kimse puan saymamış', `Bir turu bile önde bitirmedi. ${w.score} puan.`]] : null });
}

// SON DURAK: sayılar yarıştan gelir (public/durak/race.js, tally)
function roadNews({ line, all, add }) {
  line('d_crash', 4, 2, 0.1, (w, n) => [
    ['Araba önüne çıkmış', `${w} ${n} kez böyle anlattı.`],
    ['Kaportacı bayram etti', `${w} ${n} araca vurdu.`],
    ['Tutanak yetişmedi', `${n} kaza, tek şoför: ${w}.`]]);
  line('d_red', 3, 2, 0.5, (w, n) => [
    ['Hepsi turuncuymuş', `${w} ${n} kez kırmızıda geçti.`],
    ['Renk körü değilmiş, sorduk', `${w}, ${n} kırmızı ışık.`]]);
  line('d_grabbed', 2, 3, 0.25, (w, n) => [
    ['Öbür dolmuş bozukmuş', `${w} ${n} yolcuyu böyle ikna etti.`],
    ['Gel abla gel, boş', `${w} rakiplerden ${n} yolcu kaptı.`]]);
  line('d_lost', 3, 2, 0.2, (w, n) => [
    ['Arka kapı açıkmış', `${w} yolda ${n} yolcu kaybetti.`],
    ['Virajda hafifledi', `${n} yolcu indi, durak yoktu. Kaptan ${w}.`]]);
  line('d_close', 12, 1, 0.03, (w, n) => [
    ['Yolcular gözünü kapattı', `${w} ${n} aracın dibinden geçti.`],
    ['Araya kâğıt girmez', `${w} ${n} aracın yanından geçti, aynalar duruyor.`]]);
  line('d_missed', 3, 2, 0.5, (w, n) => [
    ['Kaptan, inecek vardı', `${w}, ${n} yolcu. Radyonun sesi açıkmış.`],
    ['Müsait bir yer bulamamış', `${n} yolcu durağını camdan gördü. Kaptan ${w}.`]]);
  line('d_yolda', 2, 3, 1.5, (w, n) => [
    ['Gerisini yürüdüler', `${w} ${n} seferde yolda kaldı.`],
    ['Çekici numarası ezberinde', `${w} ${n} seferi yarım bıraktı.`]]);
  line('d_yol', 60, 2, 1 / 250, (w, n) => [
    ['Arkadan bir uzatsınlar', `${w} yolculardan ${n}₺ topladı.`],
    ['Bozuğu olan yok mu', `${w} ${n}₺ topladı, hepsi demir para.`]]);
  if (all('d_boarded') > 150) add(null, 0, ['Belediye otobüsü boş gitti', `Dolmuşlara ${all('d_boarded')} yolcu bindi.`]);
}

const roadLead = (ctx, w, second) => soloLead(ctx, w, second, { near: 15, wide: 150, facts: `Kasada ${w.score}₺, ${w.wins} birincilik.`,
  own: [['Plakayı çerçeveletecek', `Kasada ${w.score}₺, ${w.wins} birincilik.`], ['Kornası tanınıyor', `${w.wins} birincilik, ${w.score}₺.`], ['Muavin tutacakmış', `${w.score}₺, ${w.wins} birincilik.`]],
  big: [['Öbür dolmuşlar satılık', `Kasada ${w.score}₺.`]],
  odd: !w.wins ? [['Acelesi yokmuş', `${w.score}₺. Birincilik yok.`], ['Her durakta durmuş', `Tek sefer bile birinci gelmedi. ${w.score}₺.`]] : null });

// Yol Çalışması: sayılar yarıştan (server/yol.js) ve yoldaki parçalardan gelir
function siteNews({ line, add }, works) {
  line('y_moloz', 3, 2, 0.3, (w, n) => [
    ['Hafriyat nereye dökülür', `${w} ${n} kez rakibin üstüne döktü.`],
    ['Damper kendi açılmış', `${w} ${n} kez rakibini molozun altında bıraktı.`],
    ['Nakliye ücretsizmiş', `${w} ${n} sefer yaptı. Teslimat rakibin başına.`]]);
  line('y_devir', 3, 2, 0.3, (w, n) => [
    ['Kepçeden lunapark', `${w} ${n} kez birini havaya kaldırdı. Bilet kesmedi.`],
    ['Ağır vasıta ehliyeti yokmuş', `${w} ${n} kez rakibini kepçeyle taşıdı.`],
    ['Ayağı yerden kesildi', `${w} birini kovasında gezdirdi, ${n} kez.`]]);
  line('y_yakalandi', 12, 1, 0.12, (w, n) => [
    ['Kestirmeden gidecekti', `${w} parçalara, moloza ${n} kez takıldı.`],
    ['Baretini takmamış', `${n} kaza, aynı kafa: ${w}.`],
    ['Tabelayı geç gördü', `${w}, ${n} kaza.`]]);
  line('y_yolda', 2, 3, 1.5, (w, n) => [
    ['Mesai bitti, yol bitmedi', `${w} ${n} yarışta süreye yetişemedi.`],
    ['Teslim tarihi ertelendi', `${w} ${n} yarışı bitiremedi.`]]);
  const boss = [...new Set(works.map((p) => p.owner.id))].map((id) => works.filter((p) => p.owner.id === id)).sort((a, b) => b.length - a.length)[0];
  if (boss?.length > 1) add(boss[0].owner, 1.5 + boss.length / 2,
    ['Taşeron kullanmadı', `${works.length} parçanın ${boss.length < works.length ? `${boss.length} tanesini` : 'hepsini'} ${boss[0].owner.name} koydu.`],
    ['Şantiyede yatıp kalkıyor', `Yoldaki ${boss.length} parça ${boss[0].owner.name} imzalı.`]);
  const [worst] = [...works].sort((a, b) => (b.caught ?? 0) - (a.caught ?? 0)), [own] = works.filter((p) => p.own).sort((a, b) => b.own - a.own);
  if (worst?.caught > 4) add(null, 3 + worst.caught / 10,
    ['Belediye bakacakmış', `${label(worst)} ${worst.caught} kez birini yakaladı.`],
    ['Buraya bir levha lazım', `${label(worst)}, ${worst.caught} kaza.`],
    ['Kara nokta', `${worst.caught} kaza, hepsi aynı yerde: ${label(worst)}.`]);
  if (own) add(own.owner, 2.5 + Math.min(CAP, own.own * 0.3),
    ['Koyduğu yeri unutmuş', `${own.owner.name} kendi parçasına ${own.own} kez yakalandı.`],
    ['Kendi eseriyle karşılaştı', `Koyan ${own.owner.name}, takılan ${own.owner.name}. ${own.own} kez.`]);
}

const siteLead = (ctx, w, second) => soloLead(ctx, w, second, { near: 15, wide: 150, facts: `Kasada ${w.score}₺, ${w.wins} birincilik.`,
  own: [['İhale onda kaldı', `${w.score}₺, ${w.wins} birincilik.`], ['Hakedişi yattı', `${w.score}₺. ${w.wins} yarış kazandı.`], ['Kurdeleyi o kesti', `${w.wins} birincilik, ${w.score}₺.`]],
  big: [['Öbürleri taşeron', `Kasada ${w.score}₺.`]],
  odd: !w.wins ? [['Muhasebesi kuvvetli', `Tek yarış kazanmadı. ${w.score}₺.`], ['Evrakı tammış', `Birincilik yok, kasada ${w.score}₺.`]] : null });

// Hisar Nöbeti: sayılar nöbetlerin cetvelinden gelir (server/hisar.js, endRound)
function watchNews({ players, line, add }, won) {
  line('h_oldurdu', 40, 2, 0.01, (w, n) => [
    ['Karanlıkta iyi görüyor', `${w} gece boyu ${n} asker düşürdü.`],
    ['Surun dibi kalabalık', `${n} asker yatıyor. Sorumlusu ${w}.`],
    ['Uykusu kaçmış', `${w} ${n} asker düşürdü. Şimdi uyuyor.`]]);
  line('h_yardim', 10, 3, 0.04, (w, n) => [
    ['Komşuluk ölmemiş', `${w} başkasının kapısında ${n} asker düşürdü.`],
    ['Kendi kapısı dururken', `${n} asker, hepsi komşuda. Düşüren ${w}.`],
    ['Kimse çağırmadı, gitti', `${w} öbür kapılarda ${n} asker düşürdü.`]]);
  line('h_zift', 8, 2.5, 0.03, (w, n) => [
    ['Kazanın altını hiç kısmadı', `${w} ${n} askeri ziftledi.`],
    ['Asfalt dökmüş', `${n} asker yapıştı kaldı. Döken ${w}.`],
    ['Kokusu sabaha çıkmaz', `${w} ${n} askerin başına zift boşalttı.`]]);
  line('h_dustu', 2, 3, 0.8, (w, n) => [
    ['Kapıcı izindeymiş', `${w} nöbetteyken kapı ${n} kez kırıldı.`],
    ['Kapının dili olsa', `${n} kez kırıldı, başında ${w} vardı.`],
    ['Menteşe zaten gevşekmiş', `${w} kapıdayken ${n} kez girdiler.`]]);
  const sound = players.filter((q) => q.played > 2 && !q.deeds.h_dustu).sort((a, b) => b.score - a.score);
  if (won && sound.length && sound.length < players.length) add(sound[0], 3,
    ['Kuş uçurtmadı', `${sound[0].name} sabaha kadar kapıyı kırdırmadı.`],
    ['Zili çalana açmadı', `Kapısı hiç kırılmayan: ${sound[0].name}.`]);
}

function watchLead(pick, { coop, rounds, room }, star) {
  const best = star?.score ? ` En çok ulufe: ${star.name}, ${star.score}₺.` : '', left = rounds - room.round, rest = `sabaha ${left ? `${left} nöbet` : 'saniyeler'}`;
  return coop.won ? { name: 'Kale düşmedi', ...pick([['Gün doğdu', `${rounds} nöbetin hepsi tutuldu.${best}`], ['Simitçi geldi, düşman gitti', `${rounds} nöbet boyunca kapıda kaldılar.${best}`], ['Nöbeti devrettiler', `${rounds} nöbet tamam.${best}`]]) }
    : { name: 'Kale düştü', ...pick([['Anahtar paspasın altındaymış', `${room.round}. nöbette girdiler, ${rest} vardı.${best}`], ['Nöbetçi tuvaletteymiş', `${room.round}. nöbette düştü, ${rest} kalmıştı.${best}`], ['Kapı aralık kalmış', `${room.round}. nöbete kadar dayandı, ${rest} vardı.${best}`], ['Kilit yarın değişecekti', `${room.round}. nöbette girdiler, ${rest} kalmıştı.${best}`]]) };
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
    ['Koltuğun yayı çıkmış', `Payitaht'ta ${n} mevsim, oturan hep ${w}.`]]);
  line('v_aldi', 5, 2, 0.25, (w, n) => [
    ['Çiti biraz kaydırmış', `${w}, ${n} toprak. Ölçüm hatası diyor.`],
    ['Tapu dairesi kapalıydı', `${w} ${n} toprak aldı.`]]);
  line('v_kaybetti', 5, 2, 0.25, (w, n) => [
    ['Yazlık da gitti', `${w} ${n} toprak kaybetti.`],
    ['Haritacı yeniden çizecek', `${w} tarafında ${n} toprak eksik.`]]);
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
    own: [['Mühür onun cebinde', `Hazinede ${w.score} altın.`], ['Son sözü o söyledi', `${w.score} altın.`], ['Kahvesi ayağına geliyor', `Hazinesi ${w.score} altın.`]],
    big: [['Sandığın kapağı kapanmıyor', `${w.score} altın.`]],
    odd: lied >= 3 ? [['Söz uçtu, altın kaldı', `${lied} sözden döndü, ${w.score} altın.`], ['Yalan altın ediyor', `${w.score} altın, tutulmamış ${lied} söz.`]]
      : (w.deeds.v_soz ?? 0) >= 4 && !lied ? [['Dürüstlükten para kazanmış', `${w.deeds.v_soz} söz verdi, hepsini tuttu. ${w.score} altın.`], ['Torunlarına anlatacak', `${w.deeds.v_soz} söz, sıfır yalan, ${w.score} altın.`]]
      : !w.wins ? [['Sormasak söylemeyecekti', `Önde kapattığı mevsim yok. ${w.score} altın.`]] : null });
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
  own: [['Tespih aynada, para kasada', `${w.score}₺${w.deeds.c_inen ? `, ${w.deeds.c_inen} yolcu` : ''}.`], ['Direksiyon onda kalsın', `Kasada ${w.score}₺.`], ['Dolmuşa perde taktıracak', `${w.deeds.c_inen ? `${w.deeds.c_inen} yolcu, ` : ''}${w.score}₺.`]],
  big: [['Bozukları kovayla taşıyor', `Kasada ${w.score}₺.`]],
  odd: w.deeds.c_ceza >= 5 ? [['Cezayı peşin ödedi', `${w.deeds.c_ceza} kez çevrildi, kasada yine ${w.score}₺.`]] : !w.wins ? [['Gece gece kimse görmedi', `Önde kapattığı gece yok. ${w.score}₺.`]] : null });

// Gece Derbisi: sayılar maçtan gelir (server/derbi.js)
function pitchNews({ players, line, add, all, rest }) {
  line(rest('d_gol'), 3, 2, 1, (w, n) => [
    ['Kaleci adını öğrendi', `${w}, ${n} gol.`],
    ['Yine mi sen', `Kaleci ${n} kez sordu. Atan hep ${w}.`],
    ['Ağları yenileyecekler', `${w} ${n} kez deldi.`]]);
  line(rest('d_asist'), 2, 2, 1, (w, n) => [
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
    ['Kapıyı çarpıp çıktı', `${w}, ${n} kırmızı kart.`]]);
  line('d_var', 2, 2, 1, (w, n) => [
    ['Bir de şuradan bakalım', `${w} ${n} pozisyonu VAR'a götürdü.`],
    ['Televizyonun başından kalkmadı', `${n} pozisyon, ${n} tekrar. İsteyen ${w}.`]]);
  line('d_direk', 2, 2, 1, (w, n) => [
    ['Kale biraz dar', `${w}, direkten dönen ${n} top.`],
    ['Direğe çalışmış', `${w} ${n} kez tutturdu.`]]);
  line('d_calma', 6, 1, 0.2, (w, n) => [
    ['O top benimdi', `${w} ${n} kez ayaktan aldı.`],
    ['Cebinizi yoklayın', `${w} yanınızdan geçti, top yok. ${n} kez.`]]);
  line('d_blok', 3, 2, 0.2, (w, n) => [
    ['Morluklar geçer', `${w} ${n} şutun önüne yattı.`],
    ['Kaleciye iş bırakmadı', `${n} şut ${w} yüzünden kaleye varmadı.`]]);
  const wild = players.filter((q) => (q.deeds.d_sut ?? 0) >= 6 && !q.deeds.d_gol).sort((a, b) => b.deeds.d_sut - a.deeds.d_sut)[0];
  if (wild) add(wild, 3.5, ['Kaleciyi ısıttı', `${wild.name}, ${wild.deeds.d_sut} şut. Gol bekleniyor.`], ['Top toplayan çocuk yoruldu', `${wild.name} ${wild.deeds.d_sut} kez vurdu, biri girmedi.`]);
  if (all('d_kart') > 6) add(null, 1, ['Hakemin kartı bitti', `${all('d_kart')} kart.`]);
}

function pitchLead(pick, goals, players) {
  const did = (p) => [['d_gol', 'gol'], ['d_asist', 'asist']].filter(([key]) => p.deeds[key]).map(([key, name]) => `${p.deeds[key]} ${name}`).join(', ') || `${p.score}₺ prim`;
  return teamLead(pick, goals, players, MODES.derbi.teams, 4, did, (text) => [['Kornalar sabaha kadar', text], ['Yarın işe formayla gidecekler', text]]);
}

function warNews({ players, line, add, star }) {
  line('riderLost', 2, 2, 1, (w, n) => [
    ['Postacı kapıyı hiç çalmadı', `${w} ${n} ulak kaybetti.`],
    ['Ulak olmak isteyen yok', `${w} yolladı, ${n} tanesi dönmedi.`]]);
  line('riderDone', 3, 1, 0.15, (w, n) => [
    ['Ata nal dayanmıyor', `${n} emir yerine vardı. Yollayan ${w}.`],
    ['Bir dediği iki olmadı', `${w} ${n} emrini ulaştırdı.`]]);
  line('vets', 4, 1, 0.2, (w, n) => [
    ['Anlatacakları çok', `${w}, savaştan dönen ${n} gazi bölük.`],
    ['Eski toprak', `${w}, ${n} gazi bölük.`]]);
  line('routed', 5, 1, 0.12, (w, n) => [
    ['Taktik gereğiymiş', `${w} komutasında ${n} kez dağılıp kaçtılar.`],
    ['Çizmeler yolda kaldı', `${n} bozgun. Komutan ${w}.`],
    ['Yemek zili sanmışlar', `${n} kez kaçtılar, ${w} arkalarından baktı.`]]);
  line('bridge', 1, 3, 1, (w, n) => [
    ['Köprüden geçiş ücretsiz', `${w} savaşın ortasında ${n} köprü kurdu.`],
    ['Temel atma töreni', `Oklar uçarken ${n} köprü. Müteahhit ${w}.`]]);
  line('defected', 2, 4, 0.1, (w, n) => [
    ['Maaşlar yatmamış', `${n} bölük karşıya geçti. Komutanı ${w}.`],
    ['Karşı tarafın yemeği iyiymiş', `${w} ${n} bölüğünü kaptırdı.`]]);
  line('betrayed', 1, 4, 1.5, (w, n, kez) => [
    ['İki kuruş fazla vermişler', `${n > 1 ? `${n} paralı bölük` : 'Paralı bölük'} düşmana gitti. Eski patron ${w}.`],
    ['Kontratta yazmıyormuş', `${w} ${kez}paralı askerini elinden kaçırdı.`]]);
  line('bought', 1, 3, 1.5, (w, n) => [
    ['Transfer bombası', `${w} düşmandan ${n} bölük satın aldı.`],
    ['Siperde pazarlık', `${n > 1 ? `${n} düşman bölüğü` : 'Düşman bölüğü'} fiyatta anlaştı. Ödeyen ${w}.`]]);
  line('tender', 300, 1, 1 / 200, (w, n) => [
    ['Elini indirmedi', `${w} ihalelerde ${n}₺ harcadı.`],
    ['Şartnameyi okumamış', `${w} ihaleye ${n}₺ yatırdı.`]]);
  line('friendly', 8, 4, 0.03, (w, n) => [
    ['Üniformalar benziyor', `${w} kendi tarafından ${n} asker vurdu.`],
    ['Yanlış tepeye nişan almış', `${n} asker arkadan vuruldu. Arkada ${w} vardı.`]]);
  const [a] = players.filter((p) => p !== star).sort((x, y) => x.deaths / (x.score + 5) - y.deaths / (y.score + 5));
  if (a?.score > 20 && a.score > a.deaths) add(a, 3, ['Hepsini adıyla biliyor', `${a.name} ${a.deaths} asker verdi, ${a.score} aldı.`], ['Kışlada adına türkü var', `${a.name}, giden ${a.deaths}, düşürdüğü ${a.score}.`]);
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
  if (feud?.k > 3 && rows.length > 2) add(feud.a, 3 + feud.k * 0.6,
    ['Eve ayrı arabayla dönüyorlar', `${feud.a.name} bütün gece ${feud.k} kez aynı kişiyi düşürdü: ${feud.name}.`],
    ['Yarın konuşmazlar', `Düşüren ${feud.a.name}, düşen ${feud.name}. Gece toplamı ${feud.k}.`]);
  line('bribeIn', 3, 3, 0.4, (w, n) => [
    ['Cebi şişkin kalktı', `${w}, bir gecede ${n} puanlık rüşvet.`],
    ['Masaya zarfla oturulur', `${w} bütün gece rüşvetten ${n} puan topladı.`]]);
  line('solved', 2, 3, 0.4, (w, n) => [
    ['Yanında konuşmayın', `${w} bir gecede ${n} gizli madde çözdü.`],
    ['Kulağı delik', `${w}, ${n} gizli madde.`]]);
  line('suitLost', 2, 3, 0.4, (w, n) => [
    ['Adliye kantini tanıyor', `${w} bir gecede ${n} dava kaybetti.`],
    ['Temyize gidecekmiş', `${w}, ${n} dava. Avukatı hep meşgulmüş.`]]);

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
    if (before && before !== first && before !== was) add(before, 7,
      ['Pastayı erken kesti', `${before.name} son maça lider girdi, ${place(before)}. sırada bitirdi.`],
      ['Konuşması hazırdı', `${before.name} son maça önde girdi. Tabelada ${place(before)}. yazıyor.`]);
    const climb = rows.slice(1).map((r) => ({ r, n: Math.max(0, ...r.places.filter(Number.isFinite)) - rows.indexOf(r) })).sort((a, b) => b.n - a.n)[0];
    if (climb?.n > 2) add(climb.r, 3 + climb.n,
      ['Çaydan sonra açıldı', `${climb.r.name}, ${place(climb.r) + climb.n}. sıradan ${place(climb.r)}. sıraya.`],
      ['Merdiveni üçer üçer çıktı', `${climb.r.name} ${place(climb.r) + climb.n}. sıradaydı, ${place(climb.r)}. bitirdi.`]);
  }
  if (was && was !== first) add(was, 9,
    ['Tacı emaneten takmış', `${was.name} finale önde girdi. ${first.name} ${late(crown.secs)} aldı.`],
    ['Fotoğraf çekilecekti, yetişmedi', `${was.name} finale taçla girdi. Taç ${late(crown.secs)} gitti.`]);
  else if (was) add(was, 7,
    ['Kafasına yapıştırmış', `${was.name} ${rows.length > 2 ? 'herkese' : 'rakibine'} karşı ${crown.left} taşla dayandı.`],
    ['Tacı banyoda da çıkarmıyor', `${was.name} finali ${crown.left} taşla bitirdi.`]);
  const top = matches.filter((m) => m.deadly).map((m) => ({ ...m.deadly, mode: m.mode, k: m.deadly.kills / ({ klasik: 1, pvp: 1, emanet: 4, hasimlar: 4, divan: 4, ferman: 8, hisar: 20 }[m.mode] ?? 6) })).sort((a, b) => b.k - a.k)[0];
  if (top) {
    const facts = `"${top.text.replace(/[.]$/, '')}" ${top.kills} ${['ferman', 'hisar'].includes(top.mode) ? 'askere mal oldu' : ['klasik', 'pvp', 'emanet', 'hasimlar'].includes(top.mode) ? 'kurban aldı' : 'kez uygulandı'}. Yazan: ${top.by}.`;
    law({}, rows.find((r) => r.name === top.by), 4, ...(top.title ? [[top.title, facts, true]] : [['Yazanı bir daha çağırmayız', facts], ['Sabaha kadar yürürlükteydi', facts]]));
  }
  if (end !== first && end !== was) add(end, 1,
    ['Hesap ona kaldı', `${end.name} geceyi ${total(end)} puanla kapattı.`],
    ['Ayakkabısı sıkıyormuş', `${end.name}, ${total(end)} puan. Masayı silmeye kaldı.`],
    ['Yarın erken kalkacakmış', `${end.name}, ${total(end)} puan.`]);
  idle((r) => [
    ['Çekirdekleri o getirmiş', `${r.name}, ${total(r)} puan.`],
    ['Şarjı bitmek üzereymiş', `${r.name}, ${total(r)} puan. Gece boyu priz aramış.`],
    ['Mikrofonu kapalıymış', `${r.name}, ${total(r)} puan. Anlatmış da duymamışız.`]]);
  const lead = nightLead(pick, first, second, rows, was);
  return { lead, items: choose(lead, first.id) };
}

const late = (secs) => (secs ? `bitime ${secs} saniye kala` : 'son saniyede');
function nightLead(pick, w, second, rows, was) {
  const score = total(w), low = rows.length - 1, won = `${score} puan, ${w.won} galibiyet.`;
  const own = [['Kupayla uyuyacak', won], ['Evde anlatacak', won], ['Yarın izin almış', won]];
  if (was && was !== w) return { name: w.name, ...pick([['Son otobüse yetişti', `Tabloda ${score} puanı vardı, ${was.name} ${total(was)} puanla öndeydi.`], ['Taç ona daha iyi oturdu', `${was.name} ${total(was)} puanla giydi, ${w.name} ${score} puanla kaptı.`]], own) };
  const risen = low > 1 && w.places.slice(0, -1).some((x) => x >= low), always = w.places.length > 2 && [...w.places].every((x) => x === 0);
  return soloLead({ pick, sum: (n) => `${n} puan`, players: rows }, { ...w, score }, second && { ...second, score: total(second) }, { near: 2, wide: 8, facts: won, own,
    odd: risen ? [['Uyuyor sanmıştık', `Bir ara sonuncuydu, ${score} puanla birinci bitirdi.`], ['Motor geç ısındı', `Sonunculuktan ${score} puana.`]] : always ? [['Koltuktan hiç kalkmadı', `İlk maçtan son maça önde, ${score} puan.`], ['Tabelayı hiç değiştirmedik', `En üstte hep aynı ad. ${score} puan.`]] : !w.won ? [['Hiç göze batmadı', `${score} puan, sıfır galibiyet.`]] : null });
}
