// Derbinin ölçüleri, süreleri ve yasa kartları. Sahanın ortası sıfırdır; 0. takım soldaki kaleyi korur, sağa hücum eder.
export const TICK = 1 / 60, FX = 900, FY = 540, CUT = 150; // sahanın yarı eni ve yarı boyu, köşe yuvarlağı
export const R = 25, BALL = 13, MOUTH = 260, BAR = 92, POST = 7, DEEP = 88, BOARD = 40; // oyuncu, top, kale ağzı, üst direk, direk, ağın derinliği, pano boyu
export const BOX = { x: 250, y: 300 }, RING = 145; // ceza sahası (derinlik, yarı en), orta yuvarlak
export const LAWS = 5, GOALS = 5, WAIT = 2.6, GROW = [45, 45, 38, 28]; // kaç golde biter; başlama vuruşundan önce bekleyiş; kaç saniye gol olmazsa kaleler büyür (takımdaki kişi sayısına göre)
export const POINT = 10, PRIM = { gol: 50, asist: 30, calma: 10, blok: 10 }; // rüşvet ve davada 1 puanın karşılığı; oyuncunun kendi primi (₺)
export const TEAMS = [{ name: 'Yokuşspor', color: '#ff7a1f', deep: '#8a3208', pale: '#ffe3c4' }, { name: 'İskelegücü', color: '#2f7dff', deep: '#0f2f7a', pale: '#d5e6ff' }];
export const dirOf = (side) => (side ? -1 : 1);
export const DERBI_WHO = {
  sut: { text: 'Şut çeken', hint: 'kaleye doğru vuran' },
  pas: { text: 'Pas atan', hint: 'arkadaşına ulaşınca' },
  kayan: { text: 'Kayarak giren', hint: 'boşluğa bastığı an' },
  calan: { text: 'Topu çalan', hint: 'rakibinin ayağından' },
  kaptiran: { text: 'Topu kaptıran', hint: 'ayağındayken' },
  deviren: { text: 'Rakibini deviren', hint: 'faul olsun olmasın' },
  dusen: { text: 'Yere düşen', hint: 'kim devirdiyse' },
  direk: { text: 'Direğe vuran', hint: 'üst direk de sayılır' },
  takilan: { text: 'Kaleciye takılan', hint: 'şutu kurtarılan' },
  tribun: { text: 'Topu tribüne yollayan', hint: 'gücü fazla kaçıran' },
  ceza: { text: 'Ceza sahasına giren', hint: 'rakip kalenin önü' },
  oyalanan: { text: 'Topla oyalanan', hint: 'üç saniye ayağında tutan' },
};
export const DERBI_WHAT = {
  dev: { text: 'dev olur', hint: '6 saniye, çarptığını devirir' },
  cuce: { text: 'cüce olur', hint: '6 saniye, küçük ama hızlı' },
  kayar: { text: 'buzda gibi kayar', hint: '5 saniye' },
  ters: { text: 'yönünü şaşırır', hint: '3 saniye tersine koşar' },
  kart: { text: 'sarı kart görür', hint: 'ikincisi kırmızıdır' },
  barut: { text: 'ayağı barut olur', hint: 'sıradaki şutu yanar' },
  yapisik: { text: 'topu ayağına yapıştırır', hint: '5 saniye kimse çalamaz' },
  isin: { text: 'kendi kalesine ışınlanır', hint: 'nerede olursa olsun' },
  forma: { text: 'forma değiştirir', hint: '8 saniye rakipte oynar' },
  uyku: { text: 'kalecisini uyutur', hint: '4 saniye' },
  kale: { text: 'kalesini büyütür', hint: '8 saniye' },
  top: { text: 'sahaya ikinci topu getirir', hint: '10 saniye, iki top da gol olur' },
  goz: { text: 'hakemin gözünü bağlar', hint: '5 saniye hiçbir şey görmez' },
};
export const GOOD = new Set(['dev', 'barut', 'yapisik', 'cuce']); // yapana yarayan sonuçlar
export const lawText = (r) => `${DERBI_WHO[r.who].text} ${DERBI_WHAT[r.what].text}`;
export const dice = (seed) => { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
