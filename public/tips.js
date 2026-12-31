// İlk kez oynayana ipuçları: tam gerektiği anda tek cümle, her biri bir kez. Görülenler ayarlarla birlikte hesapta durur.
import { keep, onAdopt } from './prefs.js';
import { h } from './dom.js';
import { ABOUT } from './parti/about.js';

// id: kayıttaki adı. on: çıkabileceği evreler. when: gereken an (yoksa evre başlayınca). done: oyuncu bunu zaten yaptı, söylemeye gerek yok.
// text: cümle, [x] tuş olarak çizilir. phone: dokunmatikteki hâli; null ise orada çıkmaz. s: oyunun o anki durumu (main.js ve modların clue'su)
const START = ['countdown', 'playing'], FIGHT = ['playing'], PLAN = ['plan'];
const LAW = [
  { id: 'yasa-rusvet', on: ['picking'], when: (s) => s.bribe && s.age > 2, text: 'Yasayı yazana rüşvet verebilirsin: istediğin karta tıkla, teklifini gönder.' },
  { id: 'yasa-gizli', on: FIGHT, when: (s) => s.secret && s.age > 9, text: (s) => `Karalı yasanın kimi yakaladığını izle: üstüne tıklayıp ilk bilen ${s.coin} alır.` },
  { id: 'yasa-dava', on: FIGHT, when: (s) => s.appeal && s.round > 2 && s.age > 12, text: 'Beğenmediğin bir yasaya maçta bir kez dava açabilirsin: sağ üstte üstüne tıkla.' },
];
const MARK = { id: 'isaret', on: FIGHT, when: (s) => s.round > 1 && s.crowd && s.age > 6, done: (s) => s.marked, text: '[F] imlecin olduğu yeri takımına gösterir, rakip bunu görmez.', phone: null };
const WALK = { id: 'pvp-tus', on: START, text: '[W][A][S][D] yürür, imleç nişan alır, sol tık ateş eder.', phone: 'Sol altı sürükle, yürü; sağ altı sürükle, nişan al ve ateş et.' };
const GUN = [
  { id: 'pvp-sarjor', on: FIGHT, when: (s) => s.alive && s.low, done: (s) => s.loading, text: 'Şarjörün bitiyor: önce sipere gir, sonra [R] ile doldur.', phone: null },
  { id: 'pvp-atil', on: FIGHT, when: (s) => s.alive && s.hurt, done: (s) => s.dashed, text: 'Ateş altında [Boşluk] ile sipere atıl.', phone: null },
  { id: 'pvp-bomba', on: FIGHT, when: (s) => s.alive && s.nade && s.age > 5, text: (s) => `[${s.nade.key}] ${s.nade.name} imlecin olduğu yere atar.`, phone: null },
];
export const TIPS = {
  ...Object.fromEntries(Object.entries(ABOUT).map(([id, a]) => [id, [...a.tips, ...LAW]])),
  klasik: [
    { id: 'sumo-it', on: START, text: '[W][A][S][D] yürütür, [Boşluk] atılır: öbürlerini halkanın dışına it.', phone: 'Sol altı sürükle, sağdaki tuşla atıl: öbürlerini halkanın dışına it.' },
    { id: 'sumo-asir', on: FIGHT, when: (s) => s.alive && s.close, done: (s) => s.tossed, text: 'Sana yapışandan uzağa basarken [Boşluk] onu üstünden arkana atar.', phone: 'Sana yapışandan uzağa sürükleyip tuşa bas: onu üstünden arkana atarsın.' },
    { id: 'sumo-halka', on: FIGHT, when: (s) => s.age > 14 && s.alive, text: 'Halka daralıyor, ortaya yakın dur.' },
    ...LAW,
  ],
  pvp: [
    { id: 'pvp-al', on: ['buy'], done: (s) => s.bought, text: 'İlk turda en iyi alışveriş zırhtır, silahın parası sonraki turlarda birikir.' },
    WALK,
    { id: 'pvp-alan', on: FIGHT, when: (s) => s.t > 49 && s.alive, text: 'Mürekkep dıştan içeri basıyor ve can yakıyor: ortaya yürü.' },
    ...GUN, MARK, ...LAW,
  ],
  emanet: [
    { id: 'emanet-is', on: START, text: 'Çantaya dokun, karşı yarıya götür: kimin yarısında patlarsa o takım kaybeder.' },
    WALK,
    { id: 'emanet-at', on: FIGHT, when: (s) => s.carry === 'ben', done: (s) => s.threw, text: 'Çanta sende: [Sağ tık] onu imlecin olduğu yere fırlatır.', phone: 'Çanta sende: At tuşu onu baktığın yere fırlatır.' },
    { id: 'emanet-kap', on: FIGHT, when: (s) => s.alive && s.near, text: 'Çantayı taşıyana [Boşluk] ile atılıp çarp, elinden düşer.', phone: 'Çantayı taşıyana atılıp çarp, elinden düşer.' },
    { id: 'emanet-saat', on: FIGHT, when: (s) => s.t > 25 && s.home, text: 'Artık her an patlayabilir ve çanta sizin yarınızda: hemen karşıya geçirin.' },
    ...GUN, MARK, ...LAW,
  ],
  hasimlar: [
    { id: 'hasim-is', on: START, when: (s) => s.prey, text: 'Kırmızı halkalı kişi senin hedefin: onu vurmak 3, başkasını vurmak 1 puan.' },
    WALK,
    { id: 'hasim-goz', on: FIGHT, when: (s) => s.eye, text: 'Başının üstünde göz açıldı: avcın nişanını sana çevirdi, hemen yer değiştir.' },
    { id: 'hasim-ihbar', on: FIGHT, when: (s) => s.tip, text: 'Kırmızı işaret, hedefinin az önce bulunduğu yeri gösterir.' },
    { id: 'hasim-son', on: FIGHT, when: (s) => s.t > 55 && s.last, text: 'Şu an turun sonuncususun: böyle biterse yasayı sen yazarsın.' },
    ...GUN, ...LAW,
  ],
  ferman: [
    { id: 'ferman-ihale', on: ['tender'], when: (s) => s.open, done: (s) => s.bid, text: 'Bu birliği istiyorsan sürgüyle zarfa para koy; istemiyorsan boş bırak, paran orduna kalsın.' },
    { id: 'ferman-ordu', on: PLAN, when: (s) => s.gift, text: "Sana hazır bir ordu kurduk: beğenmediğin bölüğü sat, yenisini al, bitince Hazırım'a bas." },
    { id: 'ferman-muhur', on: PLAN, when: (s) => s.in, text: (s) => `Ortadaki mührü toplam ${s.goal} saniye tutan savaşı kazanır.` },
    { id: 'ferman-yol', on: PLAN, when: (s) => s.in && s.army, done: (s) => s.drew, text: 'Bir bölükten haritaya sürükle: savaş başlayınca çizdiğin yoldan yürür.' },
    { id: 'ferman-gazi', on: PLAN, when: (s) => s.vets, text: 'Yıldızlı bölüklerin geçen savaştan sağ dönenler, sana yarı fiyatına geldiler.' },
    { id: 'ferman-sarsildi', on: FIGHT, when: (s) => s.shaky, text: 'Bölüğün sarsıldı: hemen ona yeni bir yol çiz, ulak yetişirse kaçmaz.' },
    { id: 'ferman-ulak', on: FIGHT, when: (s) => s.in && s.age > 3, done: (s) => s.spent, text: 'Savaşta emri ulak götürür: bölüğünden sürükle, ulak yolda vurulursa emir de gider.' },
    { id: 'ferman-parali', on: FIGHT, when: (s) => s.sale && s.age > 14, text: 'Düşmanın paralı askerine tıkla, daha çok para gönder, sana geçsin.' },
    MARK, ...LAW,
  ],
  divan: [
    { id: 'divan-emir', on: FIGHT, when: (s) => !s.orders && s.age > 1.5, done: (s) => s.ordered, text: 'Kendi toprağından komşusuna ok çek: bu, zarfındaki ilk emir olur.', phone: 'Kendi toprağına, sonra komşusuna dokun: bu, zarfındaki ilk emir olur.' },
    { id: 'divan-yarim', on: FIGHT, when: (s) => s.orders && !s.sealed && s.age > 6, done: (s) => s.all, text: 'Okun üstündeki sayıya tıklarsan askerin yarısı yerine hepsi yürür.', phone: 'Okun üstündeki sayıya dokunursan askerin yarısı yerine hepsi yürür.' },
    { id: 'divan-mektup', on: FIGHT, when: (s) => !s.sealed && s.age > 13, done: (s) => s.wrote, text: 'Bir paşaya tıkla: söz ver, söz iste ya da birlikte alacağınız bir toprağı göster.', phone: 'Bir paşaya dokun: söz ver, söz iste ya da birlikte alacağınız bir toprağı göster.' },
    { id: 'divan-soz', on: FIGHT, when: (s) => s.given && !s.sealed, text: 'Sana söz verildi: tutulursa ikinize de altın gelir, ama garantisi yok.' },
    { id: 'divan-muhur', on: FIGHT, when: (s) => s.orders > 1 && !s.sealed && s.age > 20, done: (s) => s.pressed, text: '[Boşluk] zarfını mühürler; herkes mühürleyince beklenmez.', phone: 'Kırmızı mühür zarfını kapatır; herkes mühürleyince beklenmez.' },
    ...LAW,
  ],
  hisar: [
    { id: 'hisar-is', on: START, done: (s) => s.sent, text: 'Bir bölüğünü tut, gideceği yere sürükle: kapının arkasına, komşuna ya da dışarı.', phone: 'Bir bölüğüne dokun, sonra gideceği yere dokun.' },
    { id: 'hisar-mesale', on: FIGHT, when: (s) => s.torches && s.age > 5, text: 'Karanlıkta yalnız meşaleler görünür, bazılarının altında kimse yoktur.' },
    { id: 'hisar-zift', on: FIGHT, when: (s) => s.crowd, done: (s) => s.poured, text: '[Boşluk] kapının önüne zift döker; orada kendi askerin varsa o da yanar.', phone: 'Zift dök tuşu kapının önünü yakar; orada kendi askerin varsa o da yanar.' },
    { id: 'hisar-kapi', on: FIGHT, when: (s) => s.open, done: (s) => s.toggled, text: 'Kapın açık ve düşman yaklaşıyor: [E] kapatır.', phone: 'Kapın açık ve düşman yaklaşıyor: tuşuyla kapat.' },
    { id: 'hisar-cagri', on: FIGHT, when: (s) => s.low, done: (s) => s.called, text: '[F] çanı çalar, komşuların kime koşacağını görür.', phone: 'Yardım tuşu çanı çalar, komşuların kime koşacağını görür.' },
    { id: 'hisar-sancak', on: FIGHT, when: (s) => s.sink, text: 'Düşman sancağın dibinde sizden kalabalık: oraya asker yolla, sancak dibe inerse kale düşer.' },
    ...LAW,
  ],
  durak: [
    { id: 'durak-tus', on: START, text: (s) => s.keys, phone: 'Gaz kendiliğinden basılı: sol altta sağa sola sürükle, frene aşağı çek.' },
    { id: 'durak-yolcu', on: FIGHT, when: (s) => s.stop > 260 && s.stop < 1200, text: 'Önündeki durakta bekleyenler var: yavaşlayıp yanaş, inerken sana para öderler.' },
    { id: 'durak-gaz', on: FIGHT, when: (s) => s.t > 6 && s.tank >= 1, done: (s) => s.boosted, text: '[Boşluk] gaza abanır; başka araçların dibinden geçtikçe yeniden dolar.', phone: null },
    { id: 'durak-kestirme', on: FIGHT, when: (s) => s.cut > 250 && s.cut < 1100, text: 'İleride bir ara sokak var: dardır ama yolu kısaltır.' },
    { id: 'durak-don', on: FIGHT, when: (s) => s.stuck > 2.5, text: 'Sıkıştıysan [R] seni yola döndürür.', phone: null },
    ...LAW,
  ],
  yol: [
    { id: 'yol-tus', on: START, text: (s) => s.keys, phone: 'Gaz kendiliğinden basılı: sol altta sağa sola sürükle, frene aşağı çek.' },
    { id: 'yol-moloz', on: FIGHT, when: (s) => s.t > 7 && !s.load, done: (s) => s.load, text: 'Yol kenarındaki moloz yığınının içinden geç, kovan dolsun.' },
    { id: 'yol-savur', on: FIGHT, when: (s) => s.load, done: (s) => s.used, text: '[Boşluk] molozu öne savurur, frenle birlikte arkana döker.', phone: null },
    { id: 'yol-kaldir', on: FIGHT, when: (s) => s.near, text: 'Kovan boşken önündeki rakibe [Boşluk]: havaya kaldırırsın.', phone: null },
    { id: 'yol-parca', on: FIGHT, when: (s) => s.t > 3 && s.next < 1500, text: 'Sıradaki parça sağ üstte yanar; doğru yerinden geçersen turbo kazanırsın.' },
    { id: 'yol-don', on: FIGHT, when: (s) => s.stuck > 2.5, text: 'Sıkıştıysan [R] seni yola döndürür.', phone: null },
    { id: 'yol-koy', on: ['koy'], when: (s) => s.mine && s.age > 1.2, text: 'Paftada yerini göster ve tıkla; koyduğun parça seni de yakalar.', phone: 'Paftada parmağını sürükle, kaldırınca konur; koyduğun parça seni de yakalar.' },
  ],
  cevirme: [
    { id: 'cevirme-tus', on: START, text: (s) => s.keys, phone: 'Gaz kendiliğinden basılı: sol altta sağa sola sürükle, frene aşağı çek.' },
    { id: 'cevirme-yolcu', on: FIGHT, when: (s) => s.stop && !s.riders, text: 'Yakında bekleyenler var: durağın yanında yavaşla, binsinler; ineceği durak altta yazar.' },
    { id: 'cevirme-ayakta', on: FIGHT, when: (s) => !s.cop && s.stand && !s.close, done: (s) => s.ducked, text: 'Altıdan fazlası ayakta gider ve yasaktır: zabıta yaklaşınca [Boşluk] ile çöktür.', phone: 'Altıdan fazlası ayakta gider ve yasaktır: zabıta yaklaşınca sağdaki tuşla çöktür.' },
    { id: 'cevirme-halka', on: FIGHT, when: (s) => !s.cop && s.close && s.stand, text: 'Halka doluyor: dolmadan uzaklaş ya da yolcuyu çöktür.' },
    { id: 'cevirme-zabita', on: FIGHT, when: (s) => s.cop && s.prey, text: 'İşaretlenen dolmuşta ayakta yolcu var: dibinde dur, halka dolunca cezayı kesersin.' },
    { id: 'cevirme-kur', on: FIGHT, when: (s) => s.ready && s.t > 12, done: (s) => s.gated, text: '[Boşluk] bulunduğun sokağa çevirme kurar; ara sokağa kurarsan kaçış kapanır.', phone: 'Sağdaki tuş bulunduğun sokağa çevirme kurar; ara sokağa kurarsan kaçış kapanır.' },
    { id: 'cevirme-don', on: FIGHT, when: (s) => s.stuck > 2.5, text: 'Sıkıştıysan [R] seni yola döndürür.', phone: null },
    ...LAW,
  ],
  derbi: [
    { id: 'derbi-top', on: FIGHT, when: (s) => s.ball, text: 'Top sende: sol tuşa dokun, pas ver; basılı tutup bırak, şut çek.', phone: 'Top sende: sahaya dokun, pas ver; basılı tutup bırak, şut çek.' },
    { id: 'derbi-kos', on: START, when: (s) => !s.ball, text: '[W][A][S][D] ile koş, topa değince top ayağına gelir.', phone: 'Sol altı sürükleyip koş, topa değince top ayağına gelir.' },
    { id: 'derbi-kay', on: FIGHT, when: (s) => s.near && s.age > 6, done: (s) => s.slid, text: '[Boşluk] ile topa kay; geç kalırsan rakibi devirirsin, hakem görürse kart çıkar.', phone: null },
    { id: 'derbi-mesale', on: FIGHT, when: (s) => s.torch, text: '[E] imlecin olduğu yere meşale atar: dumanı hakemi de kaleciyi de kör eder.', phone: null },
    { id: 'derbi-hakem', on: FIGHT, when: (s) => s.laws && s.age > 4, text: 'Yasalar yalnızca hakemin ışığında işler, ışığın dışında serbestsin.' },
    MARK, ...LAW,
  ],
};

const wordOf = (tip, s) => { const t = s.touch && tip.phone !== undefined ? tip.phone : tip.text; return typeof t === 'function' ? t(s) : t; };
// Sıradaki ipucu: görülmemiş, evresi gelmiş ve tam şimdi gereken ilk satır
export const pickTip = (s, seen) => (TIPS[s.mode] ?? []).find((q) => !seen.has(q.id) && q.on.includes(s.phase) && !q.done?.(s) && (!q.when || q.when(s)) && wordOf(q, s));
export const readTime = (text) => Math.max(4200, 1900 + text.length * 62); // okuma süresi, ms

const LIST = 'ipucu', OFF = 'ipucu-kapali', REST = 2600, GLANCE = 1300; // iki ipucu arası; bundan kısa görünen görülmüş sayılmaz

export function createTips(box) {
  let seen, off, cur = null, since = 0, stay = 0, next = 0, scene = '', began = 0;
  const load = () => { seen = new Set((localStorage.getItem(LIST) ?? '').split(',').filter(Boolean)); off = localStorage.getItem(OFF) === '1'; };
  load(); onAdopt(load);
  const learn = (id) => { if (!seen.has(id)) { seen.add(id); keep(LIST, [...seen].join()); } };
  function drop(now) {
    if (!cur) return;
    if (now - since > GLANCE) learn(cur.id);
    cur = null; next = now + REST; box.classList.remove('on'); document.body.classList.remove('tipped');
  }
  return {
    get off() { return off; },
    fresh: (id) => !off && !seen.has(id),
    // Kapatıp açmak hepsini baştan başlatır
    toggle() { off = !off; keep(OFF, off ? '1' : '0'); if (!off) { seen.clear(); keep(LIST, ''); } drop(performance.now()); },
    // facts: oyunun durumu; ipucu çıkmayacak ekranda null
    tick(now, facts) {
      if (off || !facts) return drop(now);
      const key = `${facts.mode}${facts.round}${facts.phase}`; if (key !== scene) { scene = key; began = now; }
      const s = { ...facts, age: (now - began) / 1000 };
      for (const q of TIPS[s.mode] ?? []) if (q.done && q !== cur && !seen.has(q.id) && q.on.includes(s.phase) && q.done(s)) learn(q.id); // kendi bulduysa anlatılmaz
      if (cur) { if (!cur.on.includes(s.phase) || now - since > stay || (cur.done?.(s) && now - since > GLANCE)) drop(now); return; }
      if (now < next) return;
      const tip = pickTip(s, seen); if (!tip) return;
      const text = wordOf(tip, s); cur = tip; since = now; stay = readTime(text);
      box.replaceChildren(h('b', {}, 'İpucu'), h('span', {}, ...text.split(/(\[[^\]]+\])/).filter(Boolean).map((p) => (p[0] === '[' ? h('kbd', {}, p.slice(1, -1)) : p))));
      box.classList.add('on'); document.body.classList.add('tipped');
    },
  };
}
