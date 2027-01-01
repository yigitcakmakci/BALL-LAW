// Bir oda: oyuncular, turlar, kural seçimi ve puanlar.
import { randomBytes, randomUUID } from 'node:crypto';
import { APPEAL_COST, BET_POINTS, BRIBE_MAX, COLORS, EVENING, GUESS_POINTS, MARK, MAX_PLAYERS, MAX_RULES } from '../public/shared.js';
import { FINALE, LAW_NAME, MODES, lawName, playable, ruleText, scopeOf, worth } from '../public/modes.js';
import { encode, frameId, withEvents } from '../public/wire.js';
import { SHAPES } from '../public/shapes.js';
import { DECKS, cardsOf, hasDeck, setOf, spare } from '../public/deck.js';
import { verses } from '../public/panayir/mani.js';
import { SPOKEN } from '../public/soz.js';
import { encodeTown } from '../public/town/frames.js';
import { LATE } from '../public/town/rules.js';
import { Arena, TICK } from './arena.js';
import { Evening, matchPoints } from './evening.js';
import { Hall } from './hall.js';
import { Tape } from './tape.js';
import { addMatch, card } from './accounts.js';
import { award, countOf, honorNews } from './titles.js';
import { TITLES } from '../public/titles.js';
import { writeEvening, writeGazette } from './gazette.js';
import { Entry } from './ledger.js';
import { PvpMatch } from './pvp.js';
import { EmanetMatch } from './emanet.js';
import { RivalMatch } from './hasimlar.js';
import { FermanMatch } from './ferman.js';
import { DurakMatch } from './durak.js';
import { DerbiMatch } from './derbi.js';
import { YolMatch } from './yol.js';
import { HisarMatch } from './hisar.js';
import { DivanMatch } from './divan.js';
import { CevirmeMatch } from './cevirme.js';
import { PartiMatch } from './parti.js';
import { Hands } from './eller.js';
import { GAMES } from '../public/parti/games.js';

const MATCHES = { pvp: PvpMatch, emanet: EmanetMatch, hasimlar: RivalMatch, ferman: FermanMatch, durak: DurakMatch, derbi: DerbiMatch, yol: YolMatch, hisar: HisarMatch, divan: DivanMatch, cevirme: CevirmeMatch, ...Object.fromEntries(Object.keys(GAMES).map((id) => [id, PartiMatch])) }; // öbür modların maç akışı; SUMO'nunki bu dosyadadır
const BOT_NAMES = ['Nuri Usta', 'Şükran Yenge', 'Cemal Kaptan', 'Perihan Hoca', 'Rıza Dayı', 'Müjgan Hanım', 'Hilmi Bey'];

export const TIMING = {
  curtain: 900, // maç başında inen perde kadar ek süre
  ride: 5000, // maça dolmuşla gelinirken geçen yol; alışverişe, ihaleye ya da SUMO'nun sayımına eklenir
  parade: 5500, // SUMO'nun başında cazgırın herkesi tanıtması en çok bu kadar sürer
  verse: 1700, // bir beyit
  countdown: 3000,
  countdownWithRule: 5500,
  roundEnd: 6800, // turun sonu ve son vuruşun tekrarı
  roundEndPlain: 3800, // tekrarlanacak bir vuruş yoksa
  crime: 1700, // PvP'de tekrardan sonra olay yerine bakılan ek süre
  buy: 25_000, // PvP alışverişi; herkes hazırsa beklenmez
  buyFirst: 12_000, // ilk turda para yalnızca zırha ve bombalara yeter, seçim kısadır
  arm: 12_000, // EMANET ve HASIMLAR'da silah seçimi; o da
  rivalEnd: 8500, // HASIMLAR'da turun cetveli: kim kimin peşindeydi
  plan: 100_000, // FERMAN'da ilk ordunun kurulması
  planNext: 75_000,
  tender: 22_000, // FERMAN ihalesi; herkes zarfını kapatınca beklenmez
  tenderShow: 5000, // zarflar açılınca
  grid: 3600, // SON DURAK'ta ızgara: ışık üçten geriye sayar
  gridWithRule: 6000, // yeni yasa okunurken
  receipt: 8000, // seferin fişi
  night: 5200, // ÇEVİRME'de gece başlamadan: bu gece kim zabıta, sen neresindesin
  nightWithRule: 7000,
  lay: 15_000, // Yol Çalışması'nda parçanın yerini seçme süresi
  botLay: 3800,
  laid: 1600, // konan parçaya bakılan süre
  watchRest: 15_000, // Hisar Nöbeti'nde iki nöbetin arası: takviye seçilir, kapıya dönülür
  watchSoon: 4000, // herkes takviyesini seçince kalan
  watchLaw: 8000, // yeni yasa okunacaksa en az bu kadar
  watchEnd: 5500, // tutulan nöbetin cetveli
  nightEnd: 8000, // gün doğarken ya da kale düşerken
  divanRest: 2600, // Divan'da mevsim başlamadan masaya bakılan süre
  divanLaw: 7000, // yeni yasa okunurken
  divanEnd: 9000, // mevsimin defteri
  divanLast: 9000,
  whistle: 3000, // derbide başlama vuruşu
  whistleWithRule: 5200,
  goal: 3400, // golün sevinci
  fulltime: 9500, // son golden sonra maçın cetveli
  warEnd: 9500, // savaşın minyatürü bu sırada çizilir
  pick: 20_000,
  pickBlank: 30000, // boş kart yazı yazmayı gerektiriyor
  naming: 6000, // yasaya ad yazana bir kez eklenen süre
  docket: 9000, // tutanak açıksa yazma ekranı en az bu kadar durur
  botPick: 3500,
  botBribe: 7000, // yazan botsa ve ona teklif verebilecek biri varsa
  court: 10_000,
  courtBots: 3500, // oy verecek insan yoksa
  verdict: 4500,
  lobbyGrace: 60_000, // bağlantısı kopan oyuncunun yeri ne kadar tutulur
  matchGrace: 300_000,
  choose: 30_000, // oyun gecesinde sıradaki modun oylaması
  chosen: 2500, // herkes oy verince kalan süre; son anda fikir değiştirmeye yeter
  field: 24_000, // oylama meydandaysa
  paper: 60_000, // o zaman gazete de kendiliğinden kapanır: oda sahibi yerinde değilse gece durmasın
};

const ROUNDS = 10, BARE_ROUNDS = 6; // yasasız maç daha kısadır
const BLANK_CHANCE = 0.2, CROWD = 3; // ağız yasası için en az bu kadar insan
const TOLD = 3; // aynı kişi maçta en çok bu kadar tutanak yer
const SECRET_CHANCE = 0.4;
const CHAT = { long: 160, keep: 40, span: 6000, burst: 6 }; // mesaj boyu, saklanan mesaj, 6 saniyede en çok 6 mesaj
const MAX_SECRETS = 2; // aynı anda çözülmemiş gizli madde
const REPORT_WINDOW = 8000;
const SPECIAL = 0.55; // ilk turdan sonrakilerin bu kadarı farklı arenada
const BET_LEAD = 1; // saniye: düşmekte olana son anda oynanan bahis sayılmaz
const BOT_BRIBE_CHANCE = 0.4;
const BOT_BET_CHANCE = 0.5;
const FIELD = 3; // en az bu kadar insan varsa gecede sıradaki oyun panelde değil meydanda seçilir
const STROLL = 2; // mahallede kaç adımda bir kare gider: saniyede 30

export class Room {
  // town: lobi gezilen mahalledir ve maça dolmuşla gidilir; kapalıysa "başlat" maçı hemen başlatır (testler)
  constructor(code, { town = false, timing = {}, rounds = ROUNDS, rng = Math.random, accounts = null, ledger = null, customs = null, getLink = () => ({ url: null, pending: false }), onEmpty = () => {} } = {}) {
    this.code = code;
    this.timing = { ...TIMING, ...timing };
    this.length = rounds; // yasalı maçın tur sayısı
    this.law = true; // BALL-LAW'ın LAW'ı: kapalıyken yasa, rüşvet, dava ve gizli madde yoktur
    this.decks = {}; // mod -> desteden çıkarılan kartlar (deck.js)
    this.rng = rng;
    this.accounts = accounts;
    this.customs = customs; // kalıcı yasalar (orf.js)
    this.hands = new Hands(this); // El Kızartmaca
    this.orfVotes = {}; // örf oyları: oyuncu -> yasa
    this.ledger = ledger; // maç kaydı (ledger.js); entry: süren maçınki
    this.entry = null;
    this.getLink = getLink;
    this.onEmpty = onEmpty;
    this.players = [];
    this.gone = []; // tur sürerken çıkanlar: topları tur bitene kadar arenada kalır, adları görünsün
    this.talk = []; // sohbetin son mesajları
    this.quits = new Set(); // maçı bozmak isteyenler
    this.nextPlayerId = 1;
    this.mode = 'klasik';
    this.scope = 'tek'; // ne oynanacak: tek (room.mode), hepsi ya da bir tür; tek değilse maç başlarken torbadan çekilir
    this.bag = []; // torbada kalanlar: hepsi oynanmadan hiçbiri yeniden çıkmaz
    this.map = null; // takımlı modların haritası; boşsa PvP'de rastgele, FERMAN'da sırayla
    this.match = null; // takımlı maç sürerken akışı
    this.evening = null; // oyun gecesi sürüyorsa puan tablosu
    this.phase = 'lobby'; // lobby | buy | tender | plan | countdown | playing | roundEnd | court | picking | koy | final
    this.round = 0;
    this.rules = []; // yürürlükteki yasalar
    this.history = []; // kaldırılanlar dahil hepsi
    this.nextRuleId = 1;
    this.gazette = null; // maç sonu haberleri
    this.shapes = []; // her turun arena biçimi
    this.pick = null;
    this.nextOfferId = 1;
    this.bets = new Map(); // hayalet -> { on, at, pays, won }
    this.newRule = null;
    this.last = null;
    this.parade = null; // cazgırın tanıtımı
    this.spoken = true; // ağız yasaları çıkar mı; sesli konuşmayan oda kapatır
    this.penned = this.blanks = 0; // bu maçta insanın yazdığı yasa, çıkan boş kart
    this.dare = null; // sonuncunun narasını kaydedecek birinci: { from, to }
    this.past = {}; // geçen SUMO maçından cazgırın aklında kalanlar
    this.cases = []; // sırada bekleyen davalar
    this.court = null; // görülen dava
    this.reports = new Map();
    this.reportedAt = new Map();
    this.notice = null;
    this.arena = null;
    this.tour = 0; // kurulan kaçıncı arena (0-255)
    this.timer = null;
    this.loop = null;
    this.phaseEndsAt = 0;
    this.hall = town ? new Hall() : null;
    if (this.hall) this.stroll();
  }

  // --- oyuncular ---------------------------------------------------------

  get pvp() { return this.match instanceof PvpMatch ? this.match : null; } // EMANET ve HASIMLAR da bundandır
  get emanet() { return this.match instanceof EmanetMatch ? this.match : null; }
  get rival() { return this.match instanceof RivalMatch ? this.match : null; }
  get ferman() { return this.match instanceof FermanMatch ? this.match : null; }
  get durak() { return this.match instanceof DurakMatch ? this.match : null; }
  get derbi() { return this.match instanceof DerbiMatch ? this.match : null; }
  get yol() { return this.match instanceof YolMatch ? this.match : null; }
  get hisar() { return this.match instanceof HisarMatch ? this.match : null; }
  get divan() { return this.match instanceof DivanMatch ? this.match : null; }
  get cevirme() { return this.match instanceof CevirmeMatch ? this.match : null; }
  get parti() { return this.match instanceof PartiMatch ? this.match : null; }

  get rounds() { return this.law ? this.length : Math.min(this.length, BARE_ROUNDS); }

  // Haritayı seçen: oda sahibi, gecenin ilk maçından sonra ise tablonun sonuncusu
  chooser() { return this.evening?.matches.length ? this.find(this.evening.picker(this.players)) : this.host(); }

  // Lobi ayarları değişebilir mi? Dolmuş yola çıktıktan sonra mod ve takımlar sabittir. Oylamadan kendiliğinden gelen dolmuşta ayarlar kalkana kadar açıktır
  get open() { const bus = this.hall?.bus; return this.phase === 'lobby' && (!bus || (bus.open && ['come', 'wait'].includes(bus.phase))); }

  get running() { return this.phase !== 'lobby' && this.phase !== 'final'; }

  humans() { return this.players.filter((p) => !p.bot); }
  get crowded() { return !!this.hall && this.humans().filter((p) => p.connected).length >= FIELD; }
  host() { return this.humans().find((p) => p.connected) ?? null; }
  find(id) { return this.players.find((p) => p.id === id); }

  addPlayer(name, { bot = false, send = null, frame = null, pace = null, path = null, near = false, account = null, color = null, team = null } = {}) {
    const spare = bot ? null : this.spareBot();
    if (spare) this.remove(spare);
    if (this.players.length >= MAX_PLAYERS) return null;
    let unique = name;
    for (let i = 2; this.players.some((p) => p.name === unique); i++) unique = `${name} ${i}`;
    const player = {
      id: this.nextPlayerId++,
      token: randomUUID(),
      name: unique,
      color: this.freeColor(),
      team: spare?.team ?? team ?? Number(this.crowd(0) > this.crowd(1)),
      bot,
      send,
      frame, // kare gönderimi; yoksa send kullanılır
      pace, // bağlantısının kaldırdığı kare sıklığı
      path, // yerel | tunel | dogrudan
      near, // sunucunun çalıştığı bilgisayardan mı bağlı
      account: null, // hesabı (accounts.js); misafirde ve botta boş
      missed: [], // atlanan karelerde kalan olaylar
      connected: true,
      score: 0,
      wins: 0,
      ownGoals: 0,
      deeds: {}, // gazete için sayılar
      money: 0,
      kit: {}, // PvP eşyaları: { gun, armor, frag, smoke, flash }
      deaths: 0,
      played: 0, // maçta oynadığı tur
      appealed: false, // maçtaki tek dava hakkı
      guessRound: 0, // en son hangi turda tahmin etti
      dropTimer: null,
    };
    this.players.push(player);
    this.bind(player, account);
    this.match?.join(player);
    this.entry?.seat(player);
    if (spare) this.match?.adopt?.(player, spare);
    this.evening?.seat(player, this.players);
    if (color !== null) this.takeColor(player, color); // geçen seferki rengi boşsa onu ver
    this.sync();
    if (spare) for (const p of this.humans()) this.tell(p, p === player ? `Oda doluydu, ${spare.name} yerini sana bıraktı.` : `${unique} geldi, ${spare.name} ona yer açtı.`);
    return player;
  }

  // Hesabı olanın fişleri hesabında durur. Odadayken hesap açan misafir yerinde kalır, elindeki fişi de yeni hesabına geçer
  bind(p, account) {
    if (!account || p.account || this.players.some((q) => q.account === account)) return;
    const luck = this.hall?.luck;
    if (!account.used && luck?.purse.has(p.id)) Object.assign(account.purse, luck.purse.get(p.id));
    Object.assign(account, { used: true });
    p.account = account;
    if (!this.players.some((q) => q !== p && q.name === account.name)) p.name = account.name;
    if (luck) { luck.purse.set(p.id, account.purse); luck.mark('purse'); }
  }

  crowd(team) { return this.players.filter((p) => p.team === team).length; }
  // Çıkanların yerini tutan botlar dışında kimsesi kalmayan maç sürmez
  get lonely() { return this.players.filter((p) => !p.sub).length < 2; }

  // Gelen insana yer açacak bot. Maçtan çıkanın yerini tutan hemen kalkar, öbürleri yalnızca oda doluysa: önce kalabalık takımdan, yasa yazan en son
  spareBot() {
    const bots = this.players.filter((p) => p.bot), sub = bots.findLast((p) => p.sub);
    if (sub || this.players.length < MAX_PLAYERS) return sub ?? null;
    const last = (p) => (this.pick?.by === p.id || this.court?.by === p.id ? 9 : 0) - this.crowd(p.team);
    return bots.reverse().sort((a, b) => last(a) - last(b))[0] ?? null;
  }

  freeColor() { return COLORS.findIndex((_, i) => !this.players.some((p) => p.color === i)); }

  // Bir renk tek kişinindir. Botlar rengini insana bırakır.
  takeColor(p, color) {
    if (!Number.isInteger(color) || !COLORS[color] || p.color === color) return null;
    const owner = this.players.find((q) => q !== p && q.color === color);
    if (owner && (!owner.bot || this.phase !== 'lobby')) return owner;
    if (owner) owner.color = p.color;
    p.color = color;
    return null;
  }

  chooseColor(p, color) {
    if (this.phase !== 'lobby') return; // maçta renk değişirse kimin kim olduğu karışır
    const owner = this.takeColor(p, color);
    if (owner) this.tell(p, `Bu rengi ${owner.name} aldı, başka bir renk seç.`);
    this.sync();
  }

  // Lobideki ayarlar: mod, harita, takımları karıştırma
  setUp(m) {
    if (m.t === 'mode' && playable(m.mode)) { this.scope = 'tek'; if (m.mode !== this.mode) Object.assign(this, { mode: m.mode, map: null }); }
    if (m.t === 'scope' && scopeOf(m.scope).length > 1 && m.scope !== this.scope) Object.assign(this, { scope: m.scope, bag: [] });
    if (m.t === 'map' && !this.evening?.waiting) this.map = Object.hasOwn(MODES[this.mode].maps ?? {}, m.map) ? m.map : null;
    if (m.t === 'law' && typeof m.on === 'boolean') this.law = m.on;
    if (m.t === 'shuffle') {
      const order = this.players.map((p) => ({ p, at: this.rng() })).sort((a, b) => a.p.bot - b.p.bot || a.at - b.at);
      const first = Number(this.rng() < 0.5);
      order.forEach(({ p }, i) => { p.team = (i + first) % 2; });
    }
    this.sync();
  }

  // Gecenin ilk maçından sonra oyunu torba değil oylama seçer
  get lucky() { return this.scope !== 'tek' && !this.evening?.matches.length; }
  // Torbadan bir oyun çeker; torba boşalınca yeniden dolar ama son oynananla başlamaz
  draw() {
    if (!this.bag.length) this.bag = scopeOf(this.scope).filter((id) => id !== this.mode || !this.drawn);
    const [mode] = this.bag.splice(Math.floor(this.rng() * this.bag.length), 1);
    Object.assign(this, { mode, map: null, drawn: true });
    if (MODES[mode].teams) this.evenTeams({ gap: 1 });
  }

  // Yasa destesi: hazır deste (set) ya da tek kart (card, on)
  sortDeck({ set, card, on }) {
    const { mode } = this, off = this.decks[mode] ?? [];
    if (!this.law || !hasDeck(mode) || this.evening?.waiting) return;
    if (Object.hasOwn(DECKS, set ?? '')) this.decks[mode] = setOf(mode, set);
    else if (cardsOf(mode).includes(card) && typeof on === 'boolean') { if (on) this.decks[mode] = off.filter((c) => c !== card); else if (!off.includes(card) && spare(mode, off, card)) this.decks[mode] = [...off, card]; }
    this.sync();
  }

  // Herkes kendini, oda sahibi herkesi karşı takıma geçirebilir
  switchTeam(p, id = p.id) {
    const target = this.find(id);
    if (!this.open || !target || (target !== p && p !== this.host())) return;
    target.team = 1 - target.team;
    this.sync();
  }

  // Bir takım boşaldıysa ya da fark gap'i aştıysa kalabalıktan, varsa bot, öbürüne geçer. held: kopanlar da yerinde sayılır
  evenTeams({ gap = Infinity, held = false } = {}) {
    const team = (t) => this.players.filter((p) => (held || p.connected) && p.team === t);
    for (const t of [0, 1]) {
      for (let few = team(t), crowd = team(1 - t); few.length ? crowd.length - few.length > gap : crowd.length > 1; few = team(t), crowd = team(1 - t)) (crowd.findLast((p) => p.bot) ?? crowd.at(-1)).team = t;
    }
  }

  addBot(team = null) {
    const name = BOT_NAMES.find((n) => !this.players.some((p) => p.name === n)) ?? 'Bot';
    return this.addPlayer(name, { bot: true, team });
  }

  // Maçtan çıkanın yerini maç bitene kadar bot tutar; eksiği maç söyler, tek kişi kaldıysa gerek yok
  standIn(p) {
    if (p.bot || !this.running || !this.match?.standIns || this.players.length < 2 || !this.match.short(p)) return;
    const bot = this.addBot(p.team);
    bot.sub = true;
    for (const q of this.humans()) this.tell(q, `${p.name} çıktı, yerine ${bot.name} geçti.`);
  }

  removeBot() {
    const bot = this.players.findLast((p) => p.bot);
    if (bot) this.remove(bot);
  }

  reconnect(token, { send, frame = null, pace = null, path = null, near = false }) {
    const p = this.players.find((q) => q.token === token);
    if (!p) return null;
    clearTimeout(p.dropTimer);
    Object.assign(p, { send, frame, pace, path, near, missed: [] });
    this.arena?.setInput(p.id, 0, 0);
    p.connected = true;
    this.sync();
    return p;
  }

  disconnect(p) {
    if (this.closed) return;
    p.connected = false;
    p.send = null;
    this.arena?.setInput(p.id, 0, 0);
    const wait = this.phase === 'lobby' ? this.timing.lobbyGrace : this.timing.matchGrace;
    clearTimeout(p.dropTimer);
    p.dropTimer = setTimeout(() => this.remove(p), wait);
    p.dropTimer.unref?.();
    this.hurryPick(p);
    if (this.checkHalt()) return;
    this.checkPoll();
    this.checkOrf();
    this.sync();
    this.checkCourt();
    this.match?.checkReady();
    this.ferman?.checkYield();
  }

  // Yasayı yazacak kişi gittiyse herkesi bekletme
  hurryPick(p) {
    this.yol?.hurry(p);
    if (this.phase !== 'picking' || this.pick.by !== p.id || this.pick.sealed) return;
    this.pick.total = this.timing.botPick;
    this.setPhase('picking', this.timing.botPick, () => this.enactRandom());
  }

  remove(p) {
    clearTimeout(p.dropTimer);
    this.arena?.setInput(p.id, 0, 0);
    if (this.running) this.entry?.leave(p, this.round);
    if (this.running) this.gone.push({ id: p.id, name: p.name, color: p.color, team: p.team, bot: p.bot });
    this.players = this.players.filter((q) => q !== p);
    this.dropOffer(p);
    this.quits.delete(p.id);
    if (!this.humans().length) return this.close();
    if (!p.bot) this.hurryPick(p);
    this.standIn(p);
    this.checkPoll();
    this.checkOrf();
    this.sync();
    this.checkCourt();
    this.match?.checkReady();
  }

  close() {
    this.logMatch('kapandi');
    this.hall?.luck.close(); // masadaki fişler sahibine döner
    this.closed = true; // sonradan kopan bağlantılar yeni evre başlatmasın
    clearTimeout(this.timer);
    clearInterval(this.loop);
    for (const p of this.players) clearTimeout(p.dropTimer);
    this.onEmpty(this);
  }

  // --- tur akışı ----------------------------------------------------------

  setPhase(phase, ms, next) {
    clearTimeout(this.timer);
    this.phase = phase;
    this.entry?.phase(phase);
    this.phaseEndsAt = ms ? Date.now() + ms : 0;
    if (ms) this.timer = setTimeout(next, ms);
  }

  // same: gazeteden aynı oyun bir daha
  start(p, same = false) {
    if (p !== this.host() || (this.phase !== 'lobby' && this.phase !== 'final')) return;
    if (this.evening && (this.phase === 'final' || this.evening.waiting)) return; // gecede her maçtan önce mod oylanır
    if (this.players.filter((q) => q.connected).length < 2) return;
    if (this.lucky && !same && !this.hall?.bus) this.draw();
    if (this.phase === 'final' && MODES[this.mode].teams) this.evenTeams({ gap: 1 }); // lobiye uğranmadığı için takımları kimse düzeltemez
    if (!this.hall || this.phase === 'final') return this.begin(); // gazeteden "tekrar oyna" beklemeden başlar
    if (this.hall.bus) return;
    this.hall.launch(this.mode);
    this.sync();
  }

  begin() {
    if (this.hall && this.phase === 'lobby' && this.players.filter((q) => q.connected).length < 2) return this.backToLobby('Kimse kalmadı, dolmuş boş döndü.');
    clearInterval(this.loop);
    this.rode = this.phase === 'lobby'; // dolmuşla mı gelindi, gazeteden mi başlandı
    this.round = 0;
    this.rules = [];
    this.history = [];
    this.newRule = null;
    this.last = null;
    this.cases = [];
    this.court = null;
    this.penned = this.blanks = 0;
    this.shapes = this.drawShapes();
    this.parade = null;
    for (const q of this.players) Object.assign(q, { score: 0, wins: 0, ownGoals: 0, deeds: {}, played: 0, appealed: false, guessRound: 0, told: 0 });
    this.gazette = null;
    this.quits.clear();
    this.arena = null; // önceki maçın sahası yeni oyununki sanılmasın
    this.orfVotes = {};
    this.inherit();
    this.mac = (this.mac ?? 0) + 1; // kaçıncı maç: gazetenin fotoğrafı hangisine ait, bundan bilinir
    this.leavingPhase = this.phase; // evre değişene kadar yayın susar: eksiği tamamlayan botlar eklenirken maç yarım kuruludur
    this.match = MATCHES[this.mode] ? new MATCHES[this.mode](this) : null;
    this.entry = this.ledger && new Entry(this);
    this.nextRound();
    this.leavingPhase = null;
  }

  // Oyunun örfü varsa maça yürürlükte başlar. Kartı desteden çıkarılmışsa ya da sözlüyse ve ağız yasaları kapalıysa uyur
  inherit() {
    const old = this.law && MODES[this.mode].who && this.customs?.get(this.mode), off = this.decks[this.mode] ?? [];
    if (!old || (old.text ? !this.spoken : off.includes(`who-${old.who}`) || off.includes(`what-${old.what}`))) return;
    const { name, color, title, since, ...def } = old, rule = { id: this.nextRuleId++, owner: null, ownerName: name, ownerColor: color, title, round: 0, kills: 0, dropped: false, cancelled: false, secret: false, wasSecret: false, solvedBy: null, wrong: [], bribe: null, orf: this.customs.age(this.mode), ...def };
    this.rules.push(rule); this.history.push(rule);
  }
  // Tekzip: hakkında haber çıkan, o habere bir kez cevap yazdırır. Gazeteyle birlikte unutulur, maç kaydına girmez
  deny(p, i, text) {
    const n = this.phase === 'final' && Number.isInteger(i) ? this.gazette?.items?.[i] : null, said = typeof text === 'string' ? cleanText(text, 70) : '';
    if (n?.who !== p.id || n.tekzip || said.length < 2) return;
    n.tekzip = { name: p.name, text: said }; this.sync();
  }
  // Maç sonunda herkes bir yasayı gösterebilir; bağlı insanların yarısından çoğu aynısını gösterirse örf olur
  elect(p, id) {
    const rule = this.phase === 'final' && this.customs && this.history.find((r) => r.id === id);
    if (!rule || rule.cancelled || rule.orf !== undefined) return;
    if (this.orfVotes[p.id] === id) delete this.orfVotes[p.id]; else this.orfVotes[p.id] = id;
    this.checkOrf();
    this.sync();
  }
  // Oy verince ve biri çıkınca sayılır. Tek kişi örf koyamaz: defter bütün odalarındır
  checkOrf() {
    if (this.phase !== 'final' || !this.customs) return;
    const crew = this.humans().filter((q) => q.connected), count = new Map(); for (const q of crew) { const id = this.orfVotes[q.id]; if (id) count.set(id, (count.get(id) ?? 0) + 1); }
    const [id] = [...count].find(([, n]) => n > 1 && n * 2 > crew.length) ?? [], rule = this.history.find((r) => r.id === id); if (!rule) return;
    this.customs.set(this.mode, rule); for (const r of this.history) delete r.orf; rule.orf = 0; this.orfVotes = {};
    this.broadcast({ t: 'toast', kind: 'coin', text: `Artık örf: ${lawName(rule)}. Bundan sonra her maça yürürlükte başlar.` });
  }

  // İlk tur düz arenadır. Kalanlara farklı biçimler karışık dağıtılır, hepsinden en az bir tane çıkar.
  drawShapes() {
    const shuffle = (l) => { for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(this.rng() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; } return l; };
    const rest = Math.max(0, this.rounds - 1), kinds = shuffle(Object.keys(SHAPES).filter((k) => k !== 'disc'));
    const special = Math.round(rest * SPECIAL);
    return ['disc', ...shuffle(Array.from({ length: rest }, (_, i) => (i < special ? kinds[i % kinds.length] : 'disc')))];
  }

  // --- mahalle ------------------------------------------------------------

  // Maç dışında herkes burada gezer. Kuralları hall.js'tedir, oda yalnızca kimin orada olduğunu bildirir (sync)
  stroll() {
    clearInterval(this.loop);
    const { hall } = this;
    this.tape = null;
    this.tour = (this.tour + 1) % 256;
    let prev = performance.now(), acc = 0, sent = hall.tick;
    const loop = this.loop = setInterval(() => {
      if (this.phase !== 'lobby') return clearInterval(loop);
      const now = performance.now();
      acc = Math.min(acc + (now - prev) / 1000, 0.25);
      prev = now;
      if (!this.humans().some((p) => p.connected)) return;
      while (acc >= TICK) { acc -= TICK; hall.step(); }
      if (hall.tick - sent < STROLL) return;
      sent = hall.tick;
      this.stream(hall.snapshot());
    }, 8);
    loop.unref?.();
  }

  stream(snap) {
    snap.tour = this.tour;
    const body = encodeTown(snap), id = frameId(snap);
    for (const p of this.players) if (p.send) this.deliver(p, body, id, snap.e, false);
    if (this.hall.isNews(snap.e)) this.broadcast(this.hall.news());
    for (const [to, m] of this.hall.luck.fresh()) this.find(to)?.send?.(JSON.stringify(m)); // salonda herkes kendi kartını görür
    if (snap.e.some((e) => e[0] === 'color')) { // kazana girenin rengi odada da değişir
      for (const b of this.hall.players) { const p = this.find(b.id); if (p) p.color = b.color; }
      this.sync();
    }
    if (snap.e.some((e) => e[0] === 'polled')) this.closeField();
    const { bus } = this.hall;
    if (bus?.open && !this.open) { bus.open = false; if (MODES[this.mode].teams) this.evenTeams({ gap: 1 }); this.sync(); } // dolmuş kalkıyor, açık kalan paneller kapansın
    if (snap.e.some((e) => e[0] === 'launched')) this.begin();
  }

  // --- maçı bozmak ---------------------------------------------------------

  // Oda sahibi maçı o an bozar. Öbürleri ister, ikinci basışta vazgeçer; bağlı insanların yarısından çoğu isterse maç bozulur
  halt(p) {
    if (!this.running) return;
    if (p === this.host()) return this.backToLobby(`${p.name} maçı bozdu.`, true);
    if (!this.quits.delete(p.id)) {
      this.quits.add(p.id);
      if (this.checkHalt()) return;
      for (const q of this.humans()) if (q !== p) this.tell(q, `${p.name} maçı bozmak istiyor. ${q === this.host() ? 'Ayarlar\'dan bozabilirsin.' : 'Sen de istersen Ayarlar\'a bak.'}`);
    }
    this.sync();
  }
  checkHalt() {
    const here = this.humans().filter((q) => q.connected);
    if (!this.running || here.filter((q) => this.quits.has(q.id)).length * 2 <= here.length) return false;
    this.backToLobby('Çoğunluk istedi, maç bozuldu.', true);
    return true;
  }

  // poll: oyun gecesinde sıradaki mod oylanır. Oyuncu eksilip yarıda kalan maçın modu yeniden oylanmaz
  backToLobby(notice = null, poll = !notice) {
    this.logMatch(poll ? 'bozuldu' : 'eksildi');
    if (this.evening?.crown && !this.evening.closed) { // final bozulursa tablo olduğu gibi kalır
      if (notice) this.broadcast({ t: 'toast', kind: 'report', text: notice });
      return this.closeEvening();
    }
    clearInterval(this.loop);
    this.quits.clear();
    this.setPhase('lobby');
    this.arena = null;
    this.match = null;
    this.gone = [];
    this.players = this.players.filter((p) => !p.sub); // maçtan çıkanların yerini tutan botlar
    this.round = 0;
    this.rules = [];
    this.history = []; // kartlar öbür oyunun olabilir
    this.pick = null;
    this.bets.clear();
    this.newRule = null;
    this.cases = [];
    this.court = null;
    this.notice = notice;
    const field = this.crowded;
    if (this.evening) this.evening.stands = null;
    if (this.evening?.matches.length && poll) {
      this.evening.open(field ? this.mode : null);
      this.map = null;
      this.evening.balance(this.players);
      if (field) this.phaseEndsAt = Date.now() + this.timing.field; // süreyi mahalle sayar, bu yalnızca panelin çubuğu için
      else this.setPhase('lobby', this.timing.choose, () => this.closePoll());
    }
    if (this.hall) { this.hall.reopen(); this.stroll(); }
    this.sync();
    if (this.evening?.stands) this.hall.gather(this.timing.field / 1000);
    this.notice = null;
  }

  // --- oyun gecesi ----------------------------------------------------------

  // goal: kaç maç, 0 geceyi kapatır. İlk maçtan sonra değişmez
  setEvening(goal) {
    if (!this.open || this.evening?.matches.length) return;
    this.evening = EVENING.lengths.includes(goal) ? new Evening(goal, this.rng) : null;
    for (const p of this.players) this.evening?.seat(p, this.players);
    this.sync();
  }

  // Gazeteden sonra: sıradaki maçın seçimi, gecenin gazetesi ya da boş lobi
  onward() {
    if (this.evening?.over && !this.evening.closed) {
      this.players = this.players.filter((p) => !p.sub);
      return this.evening.ready(this.players) ? this.crowning() : this.closeEvening();
    }
    if (this.evening?.closed) this.evening = null;
    this.backToLobby();
  }

  // Oy, süre bitene kadar değiştirilebilir
  ballot(p, mode) {
    if (p.bot || !playable(mode)) return;
    if (this.evening.stands) return this.nominate(p, mode);
    this.evening.ballots.set(p.id, mode);
    this.checkPoll();
    this.sync();
  }

  // Bağlı olan herkes oy verdiyse sürenin bitmesi beklenmez
  checkPoll() {
    const e = this.evening;
    if (!e?.waiting || e.stands || this.phaseEndsAt - Date.now() <= this.timing.chosen) return;
    const voters = e.voters(this.players);
    if (voters.length && voters.every((p) => e.ballots.has(p.id))) this.setPhase('lobby', this.timing.chosen, () => this.closePoll());
  }

  closePoll() {
    Object.assign(this, { mode: this.evening.decide(this.players), map: null });
    this.setPhase('lobby');
    this.sync();
  }

  // Meydandaki oylama bitti: oda sahibi beklenmez, dolmuş kendiliğinden gelir
  closeField() {
    const e = this.evening;
    if (!e?.waiting || !e.stands) return;
    Object.assign(this, { mode: e.elect(this.players, this.hall.votes), map: null });
    this.setPhase('lobby');
    if (this.players.filter((p) => p.connected).length > 1) this.hall.launch(this.mode, true);
    this.sync();
  }

  // Aday gösterme: gecede bir kez, panelin kartlarından
  nominate(p, mode) {
    const e = this.evening, row = e.rows.find((r) => r.id === p.id), { poll } = this.hall;
    if (!poll || !row) return;
    const no = row.named ? 'Bu gece bir kez aday gösterdin.' : e.stands.some((s) => s.mode === mode) ? `${MODES[mode].name} zaten meydanda.` : poll.left < LATE ? `Son ${LATE} saniyede aday gösterilemez.` : null;
    if (no) return this.tell(p, no);
    e.nominate(row, mode, this.hall.stood());
    this.hall.swap();
    this.broadcast({ t: 'toast', kind: 'report', text: `Aday: ${MODES[mode].name} (${p.name})` });
    this.sync();
  }

  // Gece finali (public/taht/): önde olana karşı herkes. Gecenin son modu saklanır, gazete onun kılığında çıkar
  crowning() {
    this.evening.crown = { leader: this.evening.standing()[0].id, winner: null, mode: this.mode, law: this.law };
    Object.assign(this, { mode: FINALE, map: null, law: false }); // finalde yasa yoktur
    this.begin();
  }

  closeEvening() {
    const { crown } = this.evening;
    if (crown) { clearInterval(this.loop); this.quits.clear(); Object.assign(this, { mode: crown.mode, law: crown.law, arena: null, round: 0 }); }
    this.evening.closed = true;
    this.evening.waiting = false;
    const { matches } = this.evening, best = this.find(this.evening.standing()[0]?.id);
    if (matches.length > 1 && this.humans().length > 1 && best?.account) best.account.nights++; // gecenin birincisi
    this.match = null;
    this.gazette = writeEvening(this.evening, this.printed ??= []);
    this.setPhase('final');
    this.sync();
  }

  nextRound() {
    this.round++;
    this.pick = null;
    this.gone = [];
    this.prepare();
  }

  // Arenayı yürürlükteki yasalarla kurar ve geri sayımı başlatır
  prepare() {
    if (this.match) return this.match.prepare();
    const active = this.players.filter((p) => p.connected);
    if (active.length < 2) return this.backToLobby('Kimse kalmadı, maç yarıda kaldı.');
    const top = Math.max(...active.map((p) => p.score)), low = Math.min(...active.map((p) => p.score));
    this.bets.clear();
    const shape = this.shapes[this.round - 1] ?? 'disc';
    this.tour = (this.tour + 1) % 256;
    this.arena = new Arena({
      players: active.map((p) => ({ id: p.id, bot: p.bot, leader: top > 0 && p.score === top, last: top > low && p.score === low })),
      rules: this.rules.filter((r) => r.who),
      power: this.round === this.rounds ? 2 : 1,
      shape: active.length >= (SHAPES[shape].min ?? 0) ? shape : 'disc',
      rng: this.rng,
    });
    const opening = this.round === 1 && this.parade === null; // ilk turda örfe dava açılırsa tanıtım yinelenmez
    if (opening) this.introduce(active); else this.parade = false;
    this.setPhase('countdown', (this.newRule ? this.timing.countdownWithRule : this.timing.countdown) + (opening ? this.parade.total + (this.rode ? this.timing.ride : this.timing.curtain) : 0), () => this.play());
    this.sync();
    this.sendFrame({ ...this.arena.snapshot(), still: true });
  }

  // Maçın başı: cazgır herkesi beyitlerle tanıtır (panayir/mani.js)
  introduce(active) {
    const list = verses(active, this.past, this.rng, this.law), total = Math.min(this.timing.parade, 800 + list.length * this.timing.verse);
    this.parade = { total, verses: list, passed: { ride: new Set(), parade: new Set() } };
  }

  // Yolu bitiren ya da tanıtımı geçmek isteyen; bağlı herkes geçince sayım öne alınır
  pass(p, of) {
    if (this.match) return this.match.pass?.(p, of);
    const { parade, timing } = this;
    if (this.phase !== 'countdown' || this.round !== 1 || !parade || !Object.hasOwn(parade.passed, of) || !this.arena.byId.has(p.id)) return;
    const left = timing.countdown + (of === 'ride' ? parade.total : 0), now = this.phaseEndsAt - Date.now();
    if (of === 'ride' ? !this.rode : now > timing.countdown + parade.total + 60) return; // yol bitmeden tanıtım geçilmez
    parade.passed[of].add(p.id);
    if (this.humans().every((q) => !q.connected || !this.arena.byId.has(q.id) || parade.passed[of].has(q.id)) && now > left) this.setPhase('countdown', left, () => this.play());
    if (of === 'parade' || now > left) this.sync();
  }

  play() {
    this.newRule = null;
    for (const p of this.players) if (this.arena.byId.has(p.id)) p.played++;
    this.setPhase('playing');
    this.sync();
    this.runLoop();
  }

  runLoop() {
    clearInterval(this.loop);
    const arena = this.arena, every = arena.every ?? TICK; // FERMAN'ın savaşı saniyede 30 adımdır
    this.tape = this.emanet || this.rival || this.ferman || this.durak || this.derbi || this.yol || this.hisar || this.divan || this.cevirme || this.parti ? null : new Tape(this.mode);
    let prev = performance.now(), acc = 0, sent = arena.tick, falls = 0, pingAt = prev + 1000;
    this.loop = setInterval(() => {
      const now = performance.now();
      acc = Math.min(acc + (now - prev) / 1000, 0.25);
      prev = now;
      while (acc >= every) { acc -= every; arena.step(); }
      if (arena.tick > sent) { sent = arena.tick; if (this.match) this.match.send(); else this.sendFrame(arena.snapshot()); }
      const clip = this.tape?.cut();
      if (clip) for (const p of this.players) p.send?.(clip);
      if (now > pingAt) { pingAt = now + 2000; this.sharePings(); }
      if (arena.falls.length > falls) {
        for (const f of arena.falls.slice(falls)) { if (this.match) this.match.fall(f); else { this.scoreFall(f); this.settleBets(f); } }
        falls = arena.falls.length;
        if (!this.match) this.botBets();
        this.sync();
      }
      if (arena.over && this.phase === 'playing') this.endRound();
    }, 8); // Windows zamanlayıcısı 16 ms'yi 31'e yuvarlar; kısa aralık her adımda bir kare demek
  }

  // Tur bitti: son vuruş tekrarlanacaksa ekran daha uzun kalır
  epilogue() {
    this.tape?.mark(this.arena);
    return this.tape?.cue ? this.timing.roundEnd : Math.min(this.timing.roundEnd, this.timing.roundEndPlain);
  }

  // Gazeteye malzeme: oyuncunun maç boyunca yaptıkları
  note(id, key, n = 1) {
    const p = this.find(id);
    if (p) p.deeds[key] = (p.deeds[key] ?? 0) + n;
  }

  grudge(hunter, id) {
    const { victims = {} } = hunter.deeds;
    hunter.deeds.victims = { ...victims, [id]: (victims[id] ?? 0) + 1 };
  }

  // Rüşvet ve davada harcanabilecek puan; takımlı modlarda para puana çevrilir
  purse(p) { return this.match ? this.match.purse(p) : p.score; }
  pay(p, points) { if (this.match) this.match.pay(p, points); else p.score = Math.max(0, p.score + points); }
  worth(points) { return worth(points, this.mode); }
  lastRound() { return this.match ? this.match.lastRound() : this.round === this.rounds; }

  scoreFall({ id, rule, killer, slipper }) {
    this.note(id, 'fell');
    if (slipper) this.note(slipper, 'terlik');
    const hunter = this.find(killer);
    if (hunter) {
      this.note(killer, 'pushed');
      this.grudge(hunter, id);
    }
    if (!rule) return;
    rule.kills++;
    const owner = this.find(rule.owner);
    // Puanı ancak yazan hâlâ arenadaysa verir: yoksa her tur bilerek ilk düşüp yasa biriktiren kazanır
    if (rule.owner === id) { if (owner) owner.ownGoals++; } else if (owner && this.arena.byId.get(owner.id)?.alive) owner.score++;
  }

  // --- hayalet bahsi --------------------------------------------------------

  // Düşen, turda bir kez sıradaki düşecek kişiye oynar
  bet(p, on) {
    if (this.match) return;
    const { arena, bets } = this;
    const ghost = arena?.byId.get(p.id);
    if (this.phase !== 'playing' || !ghost || ghost.alive || bets.has(p.id) || !arena.byId.get(on)?.alive) return;
    const left = arena.alive().length;
    if (left < 2) return;
    bets.set(p.id, { on, at: arena.t, pays: left > 2 ? BET_POINTS : 1, won: null });
    arena.fire('betted', arena.byId.get(on));
  }

  settleBets({ at }) {
    const { arena, bets } = this;
    const out = arena.falls.filter((f) => f.at === at).map((f) => f.id); // aynı anda düşenlerin hepsi sayılır
    for (const [id, bet] of bets) {
      if (bet.won !== null) continue;
      const p = this.find(id);
      if (at - bet.at < BET_LEAD) {
        bets.delete(id);
        if (p) this.tell(p, `Bahsin son anda geldi, sayılmadı.${arena.over ? '' : ' Yeniden oynayabilirsin.'}`);
        continue;
      }
      bet.won = out.includes(bet.on);
      this.note(id, bet.won ? 'betWon' : 'betLost');
      if (!bet.won || !p) continue;
      p.score += bet.pays;
      this.broadcast({ t: 'toast', kind: 'coin', text: `${p.name} sıradaki düşeni bildi, ${bet.pays} puan aldı.` });
    }
  }

  botBets() {
    const alive = this.arena.alive();
    for (const p of this.players) {
      if (p.bot && this.rng() < BOT_BET_CHANCE) this.bet(p, alive[Math.floor(this.rng() * alive.length)].id);
    }
  }

  endRound() {
    if (this.match) return this.match.endRound();
    const { order } = this.arena;
    const winner = this.find(order.at(-1));
    const second = this.find(order.at(-2));
    if (winner) { winner.score += 3; winner.wins++; }
    if (second && order.length > 2) second.score += 1;
    this.note(order[0], 'first');
    this.last = { winner: order.at(-1), second: order.length > 2 ? order.at(-2) : null, loser: order[0] };
    // kazanan bu sırada arenada zafer turu atar
    this.setPhase('roundEnd', this.epilogue(), () => {
      clearInterval(this.loop);
      if (this.round >= this.rounds) this.finish();
      else this.hearCases(() => this.startPick(order));
    });
    this.sync();
  }

  logMatch(end) { if (this.entry && this.round) this.ledger.write(this.entry.close(this, end)); this.entry = null; }

  finish() {
    this.logMatch('bitti');
    if (this.evening?.crown) { const { king, left, secs } = this.match.result; Object.assign(this.evening.crown, { winner: king, left, secs }); return this.closeEvening(); }
    this.arena = null;
    this.gazette = writeGazette(this, this.printed ??= []);
    if (!this.match) { // sonraki maçta cazgır bunu hatırlar
      const best = (key) => { const [a, b] = [...this.players].sort((x, y) => key(y) - key(x)); return a && key(a) > (b ? key(b) : 0) ? a.id : null; };
      this.past = { champ: best((q) => q.score), fallen: best((q) => q.deeds.fell ?? 0) };
    }
    const honored = this.register();
    this.daring();
    this.evening?.record(this);
    this.setPhase('final', this.evening && this.crowded ? this.timing.paper : 0, () => this.onward());
    this.sync();
    for (const { p, ids } of honored) this.honor(p, ids);
  }

  // Sicil: en az iki insanın sonuna kadar oynadığı maç hesaplara yazılır
  register() {
    const crew = this.humans().filter((p) => p.played), scored = matchPoints(this.players.filter((p) => p.played), this.match?.wins, this.match?.coop);
    if (crew.length < 2) return [];
    for (const p of crew) if (p.account) addMatch(p.account, this.mode, { won: !!scored.get(p.id)?.won, laws: this.history.filter((r) => r.owner === p.id).length });
    const honored = crew.filter((p) => p.account).map((p) => ({ p, name: p.name, ids: award(p.account, countOf(p, this)) })).filter(({ ids }) => ids.length);
    if (honored.length) this.gazette.items = [honorNews(honored), ...this.gazette.items].slice(0, 7);
    return honored;
  }
  honor(p, ids) { if (ids.length) p.send?.(JSON.stringify({ t: 'toast', kind: 'coin', text: `Yeni unvanın: ${ids.map((id) => TITLES[id].name).join(', ')}. Sicil'den takabilirsin.` })); }

  // --- kural koyma ----------------------------------------------------------

  startPick(order) {
    if (!this.law) return this.nextRound();
    // ilk düşen yazar; oyundan çıktıysa sıradaki
    const by = order.map((id) => this.find(id)).find(Boolean);
    if (!by) return this.nextRound();
    // Boş kart: kural oyuncunun ağzından çıkar. Masa kalabalıksa maçta bir kez mutlaka gelir ve yanında hazır sözler olur
    const talkers = this.humans().filter((q) => q.connected).length, table = talkers >= CROWD;
    if (!by.bot) this.penned++;
    const blank = !by.bot && this.spoken && !this.rules.some((r) => r.text) && (this.rng() < BLANK_CHANCE || (table && this.penned === 2 && !this.blanks));
    if (blank) this.blanks++;
    this.pick = {
      by: by.id,
      ...this.deal(by.id),
      blank,
      spoken: blank && table ? this.sayings() : null,
      tutanak: this.docket(by),
      secret: !blank && this.rules.filter((r) => r.secret).length < MAX_SECRETS && this.rng() < SECRET_CHANCE,
      full: this.rules.length >= MAX_RULES,
      sel: { who: null, what: null, drop: null, title: '' },
      offers: [], // rüşvet teklifleri: { id, by, kind, card, want, points }
      deal: null, // kabul edilen teklif
    };
    const { timing } = this;
    const payer = this.humans().some((q) => q.connected && q !== by && this.purse(q) > 0);
    this.pick.since = Date.now();
    this.pick.total = !by.connected ? timing.botPick : by.bot ? (payer ? timing.botBribe : timing.botPick) : blank ? timing.pickBlank : timing.pick;
    if (this.pick.tutanak) this.pick.total = Math.max(this.pick.total, timing.docket);
    this.setPhase('picking', this.pick.total, () => this.enactRandom());
    if (!by.bot && by.connected) this.botOffers();
    this.sync();
    this.hands.tease();
  }

  sayings() {
    const rest = SPOKEN.filter((t) => !this.history.some((r) => r.text === t)), out = [];
    while (out.length < 3 && rest.length) out.push(rest.splice(Math.floor(this.rng() * rest.length), 1)[0]);
    return out;
  }

  // --- tutanak: ağız yasasını masa denetler ---

  // Yasa yazılırken boş bekleyenler, biten turda kimin çiğnediğini gösterir
  docket(by) {
    const law = this.rules.find((r) => r.text && r.round < this.round), jury = this.humans().filter((q) => q.connected && q !== by);
    return law && this.humans().filter((q) => q.connected).length >= CROWD ? { law: law.id, jury: jury.map((q) => q.id), votes: {}, done: null } : null;
  }
  // target: gösterilen oyuncu, 0: kimse çiğnemedi
  blame(p, target) {
    const t = this.pick?.tutanak, q = target === 0 ? null : this.find(target);
    if (this.phase !== 'picking' || !t || t.done || !t.jury.includes(p.id) || (target !== 0 && (!q || q.bot))) return;
    if ((q?.told ?? 0) >= TOLD) return this.tell(p, `${q.name} bu maçta ${TOLD} tutanak yedi, yenisi yazılmaz.`);
    t.votes[p.id] = target;
    if (t.jury.every((id) => Object.hasOwn(t.votes, id) || !this.find(id)?.connected)) { this.closeDocket(); if (this.pick.sealed) return this.addRule(this.sealed); }
    this.sync();
  }
  closeDocket() {
    const t = this.pick?.tutanak, rule = t && !t.done && this.rules.find((r) => r.id === t.law); if (!rule) return;
    const votes = Object.values(t.votes), count = new Map(); for (const v of votes) count.set(v, (count.get(v) ?? 0) + 1);
    const [id, n] = [...count].sort((a, b) => b[1] - a[1])[0] ?? [0, 0], guilty = id && n >= 2 && n * 2 > votes.length ? this.find(id) : null;
    t.done = { id: guilty?.id ?? 0 }; if (!guilty) return;
    const owner = this.find(rule.owner); guilty.told = (guilty.told ?? 0) + 1; rule.kills++; this.note(guilty.id, 'tutanak'); if (owner === guilty) owner.ownGoals++;
    this.pay(guilty, -1); if (owner && owner !== guilty) this.pay(owner, 1);
    this.broadcast({ t: 'toast', kind: 'guilty', text: `Tutanak tutuldu: ${guilty.name}, "${rule.text}". ${this.worth(1)} gitti${owner && owner !== guilty ? `, ${owner.name} aldı` : ''}.` });
  }

  deal(by) {
    const { who: WHO, what: WHAT } = MODES[this.mode];
    const active = new Set(this.rules.map((r) => r.what)), off = this.decks[this.mode] ?? [];
    // başkasının gizli maddesi elde "zaten var" diye belli olmasın
    const taken = (who, what) => this.rules.some((r) => r.who === who && r.what === what && (!r.secret || r.owner === by));
    const crowd = this.players.filter((p) => p.connected).length;
    const whoPool = Object.keys(WHO).filter((k) => (!WHO[k].needs || active.has(WHO[k].needs)) && crowd >= (WHO[k].min ?? 0) && !off.includes(`who-${k}`));
    const draw = (pool) => {
      const rest = [...pool], out = [];
      while (out.length < 3) out.push(rest.splice(Math.floor(this.rng() * rest.length), 1)[0]);
      return out;
    };
    const who = draw(whoPool);
    // zincir kurmayı mümkün kılan kart varsa çoğu zaman eldekilere girsin
    const linking = whoPool.filter((k) => WHO[k].needs && !who.includes(k));
    if (linking.length && this.rng() < 0.5) who[2] = linking[Math.floor(this.rng() * linking.length)];
    const what = draw(Object.keys(WHAT).filter((k) => !off.includes(`what-${k}`)));
    const blocked = who.flatMap((a) => what.filter((b) => taken(a, b)).map((b) => `${a}+${b}`));
    return { who, what, blocked };
  }

  select(p, { who, what, drop, title }) {
    const { pick } = this;
    if (this.phase !== 'picking' || pick.by !== p.id || pick.sealed) return;
    if (pick.who.includes(who) && fits(pick.deal, 'who', who)) pick.sel.who = who;
    if (pick.what.includes(what) && fits(pick.deal, 'what', what)) pick.sel.what = what;
    if (pick.full && this.rules.some((r) => r.id === drop)) pick.sel.drop = drop;
    if (typeof title === 'string') {
      pick.sel.title = cleanText(title, LAW_NAME);
      if (pick.sel.title && !pick.named) { // ad yazmak kart okumaktan zaman çalmasın
        const more = this.timing.naming;
        pick.named = true; pick.total += more;
        this.setPhase('picking', this.phaseEndsAt - Date.now() + more, () => this.enactRandom());
      }
    }
    this.sync();
  }

  enact(p, text, title) {
    const { pick } = this;
    if (this.phase !== 'picking' || pick.by !== p.id || pick.sealed) return;
    if (typeof title === 'string') pick.sel.title = cleanText(title, LAW_NAME);
    if (typeof text === 'string' && pick.blank) {
      if (pick.deal?.want) return; // belli bir kart için puan aldı
      const clean = cleanText(text, 60);
      if (clean.length >= 3) this.seal({ text: clean });
      return;
    }
    const { who, what } = pick.sel;
    if (who && what && !pick.blocked.includes(`${who}+${what}`)) this.seal({ who, what });
  }
  // Tutanak açıkken basılan damga oylamayı kesmez: yasa, oylar tamamlanınca ya da tutanağın süresi dolunca çıkar
  seal(def) {
    const { pick } = this, left = pick.tutanak && !pick.tutanak.done ? pick.since + this.timing.docket - Date.now() : 0;
    if (left <= 0) return this.addRule(def);
    pick.sealed = true; this.sealed = def; // yasanın kendisi pick'e konmaz, gizli madde sızardı
    this.setPhase('picking', left, () => this.addRule(def));
    this.sync();
  }

  // Eldeki kartlarla, verilen anlaşmaya uyarak yazılabilecek yasalar
  options(deal) {
    const { pick } = this;
    return pick.who.flatMap((who) => pick.what.map((what) => ({ who, what })))
      .filter((o) => !pick.blocked.includes(`${o.who}+${o.what}`) && fits(deal, 'who', o.who) && fits(deal, 'what', o.what));
  }

  enactRandom() {
    const { pick } = this;
    const author = this.find(pick.by);
    if (author?.bot && !pick.deal) {
      const [best] = pick.offers.filter((o) => this.canPay(o)).sort((a, b) => b.points - a.points);
      if (best) this.acceptOffer(author, best.id);
    }
    const options = this.options(pick.deal);
    // seçilmiş olan yarım kaldıysa ona uy
    const half = options.filter((o) => (!pick.sel.who || o.who === pick.sel.who) && (!pick.sel.what || o.what === pick.sel.what));
    const pool = half.length ? half : options;
    this.addRule(pool[Math.floor(this.rng() * pool.length)]);
  }

  addRule(def) {
    this.closeDocket();
    const owner = this.find(this.pick.by);
    const rule = {
      id: this.nextRuleId++,
      owner: owner?.id ?? null,
      ownerName: owner?.name ?? 'Meçhul',
      ownerColor: owner?.color ?? 7,
      title: this.pick.sel?.title || null, // yazanın koyduğu ad
      round: this.round,
      kills: 0,
      dropped: false,
      cancelled: false,
      secret: this.pick.secret, // çözülünce ya da iptal edilince kalkar
      wasSecret: this.pick.secret,
      solvedBy: null,
      wrong: [], // denenmiş yanlış tahminler
      bribe: this.pick.deal && { name: this.pick.deal.name, points: this.pick.deal.points },
      ...def,
    };
    if (this.pick.full) {
      const drop = this.rules.find((r) => r.id === this.pick.sel.drop) ?? this.rules[0];
      drop.dropped = true;
      this.rules = this.rules.filter((r) => r !== drop);
    }
    this.rules.push(rule);
    this.history.push(rule);
    this.newRule = rule;
    this.pick = null;
    this.hearCases(() => this.nextRound());
  }

  canPay(offer) { const p = this.find(offer.by); return !!p && this.purse(p) >= offer.points; }

  // --- rüşvet -----------------------------------------------------------------

  // Bir kart yazılsın ya da yazılmasın diye puan teklifi. Herkesin tek teklifi olur, yenisi eskisinin yerine geçer.
  offer(p, { kind, card, want, points }) {
    const { pick } = this;
    if (this.phase !== 'picking' || pick.by === p.id || pick.deal || pick.sealed) return;
    if ((kind !== 'what' && (kind !== 'who' || pick.secret)) || !pick[kind].includes(card) || typeof want !== 'boolean') return;
    if (!Number.isInteger(points) || points < 1 || points > Math.min(BRIBE_MAX, this.purse(p))) return;
    const offer = { id: this.nextOfferId++, by: p.id, kind, card, want, points };
    if (!this.options(offer).length) return this.tell(p, 'Bununla yazılacak yasa kalmıyor, başka karta bas.');
    this.dropOffer(p);
    pick.offers.push(offer);
  }

  dropOffer(p) { if (this.pick?.offers) this.pick.offers = this.pick.offers.filter((o) => o.by !== p.id); }

  // Yazan yalnızca birini kabul eder: puan hemen geçer, yasa anlaşmaya uymak zorunda kalır
  acceptOffer(p, id) {
    const { pick } = this;
    if (this.phase !== 'picking' || pick.by !== p.id || pick.deal || pick.sealed) return;
    const offer = pick.offers.find((o) => o.id === id), payer = offer && this.find(offer.by);
    if (!payer) return;
    if (!this.canPay(offer)) {
      this.dropOffer(payer);
      return this.tell(p, `${payer.name} bunu artık ödeyemiyor.`);
    }
    this.pay(payer, -offer.points);
    this.pay(p, offer.points);
    this.note(payer.id, 'bribeOut', offer.points);
    this.note(p.id, 'bribeIn', offer.points);
    this.note(p.id, 'bribes');
    pick.deal = { ...offer, name: payer.name };
    pick.offers = [];
    if (offer.want) pick.sel[offer.kind] = offer.card;
    else if (pick.sel[offer.kind] === offer.card) pick.sel[offer.kind] = null;
    this.broadcast({ t: 'toast', kind: 'coin', text: `${p.name} rüşveti kabul etti. ${payer.name} ${this.worth(offer.points)} ödedi.` });
  }

  botOffers() {
    const { pick } = this, any = (l) => l[Math.floor(this.rng() * l.length)];
    for (const p of this.players) {
      const rich = this.purse(p);
      if (!p.bot || rich < 1 || this.rng() >= BOT_BRIBE_CHANCE) continue;
      const kind = pick.secret || this.rng() < 0.5 ? 'what' : 'who';
      this.offer(p, { kind, card: any(pick[kind]), want: false, points: 1 + Math.floor(this.rng() * Math.min(2, rich)) });
    }
  }

  // --- gizli madde ------------------------------------------------------------

  // Yasayı kimin tetiklediğini yazanından başkası bilmez. İlk çözen puan alır.
  // Yazarken adı konmayan yasaya sahibi sonradan bir kez ad koyar
  christen(p, ruleId, raw) {
    const rule = !['lobby', 'final'].includes(this.phase) && this.rules.find((r) => r.id === ruleId), title = typeof raw === 'string' ? cleanText(raw, LAW_NAME) : '';
    if (!rule || rule.owner !== p.id || rule.title || title.length < 2) return;
    rule.title = title;
    this.broadcast({ t: 'toast', kind: 'ok', text: `${p.name} yasasına ad koydu: ${title}` });
    this.sync();
  }
  guess(p, ruleId, who) {
    if (this.phase === 'lobby' || this.phase === 'final') return;
    const rule = this.rules.find((r) => r.id === ruleId);
    if (!rule?.secret || rule.owner === p.id || !Object.hasOwn(MODES[this.mode].who, who) || rule.wrong.includes(who)) return;
    if (p.guessRound === this.round) return this.tell(p, `Bu ${this.ferman ? 'savaştaki' : this.durak ? 'seferdeki' : this.derbi ? 'goldeki' : this.hisar ? 'nöbetteki' : this.divan ? 'mevsimdeki' : this.cevirme ? 'gecedeki' : 'turdaki'} tahminini kullandın.`);
    p.guessRound = this.round;
    if (rule.who === who) {
      rule.secret = false;
      rule.solvedBy = p.name;
      this.pay(p, GUESS_POINTS);
      this.note(p.id, 'solved');
      this.broadcast({ t: 'toast', kind: 'solved', text: `${p.name} gizli maddeyi çözdü: ${ruleText(rule, this.mode)}. ${this.worth(GUESS_POINTS)} aldı.` });
    } else {
      rule.wrong.push(who);
      this.broadcast({ t: 'toast', kind: 'report', text: `${p.name} "${MODES[this.mode].who[who].text}" dedi, yanlış.` });
    }
    this.sync();
  }

  // --- Anayasa Mahkemesi --------------------------------------------------------

  // Oyu taraf olmayanlar verir: önce insanlar, hiç insan yoksa botlar.
  juryFor(by, rule) {
    const neutral = this.players.filter((q) => q.connected && q.id !== by && q.id !== rule.owner);
    const humans = neutral.filter((q) => !q.bot);
    return humans.length ? humans : neutral;
  }

  appeal(p, ruleId) {
    if (this.phase === 'lobby' || this.phase === 'final') return;
    const rule = this.rules.find((r) => r.id === ruleId);
    if (!rule || rule.owner === p.id || this.onTrial(rule)) return;
    if (p.appealed) return this.tell(p, 'Bu maçtaki dava hakkını kullandın.');
    if (this.lastRound() && (this.phase === 'playing' || this.phase === 'roundEnd')) return this.tell(p, `${this.derbi ? 'Altın gol' : `Son ${this.ferman ? 'savaş' : this.durak ? 'sefer' : this.hisar ? 'nöbet' : this.divan ? 'mevsim' : this.cevirme ? 'gece' : 'tur'}`} oynanıyor, mahkeme kapandı.`);
    if (!this.juryFor(p.id, rule).length) return this.tell(p, 'Oy verecek tarafsız kimse yok. Mahkeme için en az 3 oyuncu gerekir.');
    p.appealed = true;
    this.cases.push({ by: p.id, rule });
    this.broadcast({ t: 'toast', kind: 'report', text: `${p.name} dava açtı: ${lawName(rule)}.` });
    // Geri sayımdaysa hemen toplan. Tur oynanırken ya da yasa yazılırken bitmesi beklenir (takımlı modlarda hep tur sonu).
    if (this.phase === 'countdown' && !this.match) {
      this.newRule = null;
      this.hearCases(() => this.prepare());
    } else this.sync();
  }

  onTrial(rule) {
    return this.cases.some((c) => c.rule === rule) || (this.court?.rule === rule && !this.court.result);
  }

  // Bekleyen davaları sırayla görür, bitince akışı kaldığı yerden sürdürür
  hearCases(next) {
    this.court = null;
    const c = this.cases.shift();
    if (!c) return next();
    const { by, rule } = c;
    const plaintiff = this.find(by), jury = this.juryFor(by, rule);
    if (!plaintiff || !jury.length || !this.rules.includes(rule)) {
      if (plaintiff) plaintiff.appealed = false; // dava düştü, hak geri verilir
      return this.hearCases(next);
    }
    const votes = new Map([[by, true]]); // true: iptal edilsin
    if (this.find(rule.owner)) votes.set(rule.owner, false);
    for (const q of jury) if (q.bot) votes.set(q.id, this.rng() < 0.5);
    const total = jury[0].bot ? this.timing.courtBots : this.timing.court;
    this.court = { by, byName: plaintiff.name, rule, jury: jury.map((q) => q.id), votes, total, result: null, next };
    this.setPhase('court', total, () => this.verdict());
    this.sync();
  }

  vote(p, cancel) {
    const { court } = this;
    if (!court || court.result || typeof cancel !== 'boolean' || !court.jury.includes(p.id)) return;
    court.votes.set(p.id, cancel);
    this.sync();
    this.checkCourt();
  }

  // Bağlı olan herkes oy verdiyse süreyi bekleme
  checkCourt() {
    const { court } = this;
    if (!court || court.result) return;
    if (court.jury.every((id) => court.votes.has(id) || !this.find(id)?.connected)) this.verdict();
  }

  verdict() {
    const { court } = this, { rule } = court;
    const side = (v) => [...court.votes].filter(([, x]) => x === v).map(([id]) => id);
    const yes = side(true), no = side(false);
    const cancelled = yes.length > no.length; // eşitlikte yasa kalır
    let lost = 0;
    if (cancelled) {
      rule.dropped = rule.cancelled = true;
      rule.suedBy = court.byName;
      if (rule.orf !== undefined && this.humans().filter((q) => q.connected).length > 1 && this.customs?.drop(this.mode, rule)) { this.broadcast({ t: 'toast', kind: 'report', text: `Örf düştü: ${lawName(rule)}${rule.orf ? `, ${rule.orf} gün dayandı` : ''}` }); }
      rule.secret = false;
      this.rules = this.rules.filter((r) => r !== rule);
      if (this.newRule === rule) this.newRule = null;
    } else {
      this.note(court.by, 'suitLost');
      const plaintiff = this.find(court.by);
      if (plaintiff) { lost = Math.min(APPEAL_COST, this.purse(plaintiff)); this.pay(plaintiff, -lost); }
    }
    court.result = { cancelled, yes, no, lost };
    this.setPhase('court', this.timing.verdict, () => this.hearCases(court.next));
    this.sync();
  }

  // --- boş kart kuralları için ihbar -------------------------------------------

  report(p, targetId) {
    const target = this.find(targetId);
    const inMatch = this.phase !== 'lobby' && this.phase !== 'final';
    if (!inMatch || !target || target.bot || target === p || !this.rules.some((r) => r.text)) return;
    const now = Date.now();
    if (now - (this.reportedAt.get(p.id) ?? 0) < 1500 || (target.immuneUntil ?? 0) > now) return;
    this.reportedAt.set(p.id, now);

    const votes = (this.reports.get(targetId) ?? []).filter((v) => now - v.at < REPORT_WINDOW && v.by !== p.id);
    votes.push({ by: p.id, at: now });
    const others = this.humans().filter((q) => q.connected && q !== target).length;
    const need = Math.min(2, others);
    if (votes.length >= need) {
      this.reports.delete(targetId);
      target.immuneUntil = now + 6000;
      const rule = this.rules.find((r) => r.text); rule.kills++;
      this.note(targetId, 'guilty');
      this.pay(target, -1);
      this.arena?.punish(targetId);
      this.broadcast({ t: 'toast', kind: 'guilty', text: `${target.name} suçlu bulundu: "${rule.text}". ${this.worth(1)} gitti, ${this.match?.penalty ?? 'kontroller ters!'}` });
      this.sync();
    } else {
      this.reports.set(targetId, votes);
      this.broadcast({ t: 'toast', kind: 'report', text: `${p.name}, ${target.name} için ihbarda bulundu (${votes.length}/${need})` });
    }
  }

  // Takım işareti yalnızca takım arkadaşlarına gider
  mark(p, { x, y, foe }) {
    const field = this.match?.marking(p), now = Date.now();
    if (!field || !Number.isFinite(x) || !Number.isFinite(y) || now - (p.markedAt ?? 0) < MARK.cool) return;
    p.markedAt = now;
    const [x0, y0, x1, y1] = field, fit = (v, lo, hi) => Math.round(Math.max(lo, Math.min(hi, v)));
    const data = JSON.stringify({ t: 'mark', id: p.id, x: fit(x, x0, x1), y: fit(y, y0, y1), foe: foe === true });
    for (const q of this.players) if (q.team === p.team) q.send?.(data);
  }

  // --- gelen mesajlar ------------------------------------------------------------

  handle(p, m) {
    switch (m.t) {
      case 'in':
        if (!this.match && Number.isFinite(m.x) && Number.isFinite(m.y)) (this.phase === 'lobby' ? this.hall : this.arena)?.setInput(p.id, m.x, m.y);
        break;
      case 'dash':
        if (this.phase === 'lobby') this.hall?.pressDash(p.id);
        else if (!this.match && this.phase === 'playing') this.arena.pressDash(p.id);
        break;
      case 'act': // mahallede E
        if (this.phase !== 'lobby') break;
        { const purse = p.account?.purse, before = purse?.broke;
          this.hall?.act(p.id);
          const ids = purse?.broke > before ? award(p.account) : []; // kasadan veresiye aldı
          if (ids.length) { this.sync(); this.honor(p, ids); }
          break; }
      case 'luck': if (this.phase === 'lobby') this.hall?.luck.play(p.id, m); break; // handaki masalarda fiş ve kart
      case 'song': if (this.phase === 'lobby' && this.hall?.request(p.id, m.id) === false) this.tell(p, 'Az önce istedin, biraz bekle.'); break;
      case 'note': if (this.phase === 'lobby' && Number.isInteger(m.n)) this.hall?.note(p.id, m.n); break;
      case 'ghost':
        if (!this.match && this.phase === 'playing' && Number.isFinite(m.x) && Number.isFinite(m.y)) this.arena.ghostPush(p.id, m.x, m.y);
        break;
      case 'start': this.start(p, m.same === true); break;
      case 'pass': this.pass(p, m.of); break;
      case 'halt': this.halt(p); break;
      case 'yield': this.ferman?.concede(p); break;
      case 'lobby': if (p === this.host() && this.phase === 'final') this.onward(); break;
      case 'evening': if (p === this.host()) this.setEvening(m.goal); break;
      case 'dawn': if (p === this.host() && this.open && this.evening?.matches.length) this.closeEvening(); break;
      case 'bot':
        if (p !== this.host() || !this.open) break;
        if (m.add) this.addBot(); else this.removeBot();
        break;
      case 'color': this.chooseColor(p, m.color); break;
      case 'mode': // gecenin ilk maçından sonra mod yalnızca oylamayla değişir
        if (!this.open) break;
        if (this.evening?.waiting) this.ballot(p, m.mode); else if (p === this.host() && !this.evening?.matches.length) this.setUp(m);
        break;
      case 'scope': if (p === this.host() && this.open && !this.evening?.matches.length) this.setUp(m); break;
      case 'law': if (p === this.host() && this.open && !this.evening?.matches.length) this.setUp(m); break; // gecenin ilk maçından sonra değişmez
      case 'deste': if (p === this.host() && this.open) this.sortDeck(m); break; // maç başlayınca kilitlenir
      case 'soz': if (p === this.host() && this.open) { this.spoken = m.on === true; this.sync(); } break;
      case 'map': if (this.open && (p === this.chooser() || (p === this.host() && this.hall?.bus))) this.setUp(m); break; // dolmuş beklerken oda sahibi de seçebilir
      case 'shuffle': if (p === this.host() && this.open) this.setUp(m); break;
      case 'team': this.switchTeam(p, m.id); break;
      case 'buy': this.pvp?.buy(p, m.item); break;
      case 'ready': this.match?.setReady(p); break;
      case 'army': this.ferman?.army(p, m.units); break;
      case 'order': this.ferman?.order(p, m.id, m.path); break;
      case 'stand': this.ferman?.stand(p, m.id); break;
      case 'bid': this.ferman?.bid(p, m.amount); break;
      case 'bribe': this.ferman?.bribe(p, m.id); break;
      case 'mark': this.mark(p, m); break;
      case 'say': this.say(p, m.text); break;
      case 'back': if (this.phase === 'playing' && (this.durak || this.yol || this.cevirme)) this.arena.back(p.id); break; // sıkışan araç yola döner
      case 'koy': this.yol?.handle(p, m); break; // yola parça
      case 'h': this.hisar?.handle(p, m); break; // kalenin emirleri
      case 'd': this.divan?.handle(p, m); break; // zarf ve mektuplar
      case 'flare': if (Number.isFinite(m.x) && Number.isFinite(m.y)) this.derbi?.derby?.flare(p.id, m.x, m.y); break; // tribünün meşalesi
      case 'var': this.derbi?.derby?.review(p.id); break;
      case 'o': this.parti?.handle(p, m); break; // parti oyunlarının tuş dışı işleri
      case 'c': if (this.parti) this.parti.command(p.id, m.k, m.v); else if (this.durak || this.derbi || this.yol || this.cevirme) this.arena?.command(p.id, m.k, m.v); else if (this.pvp && (this.phase === 'playing' || this.phase === 'roundEnd')) this.arena.command(p.id, m.k, m.v, m.c); break;
      case 'sel': this.select(p, m); break;
      case 'enact': this.enact(p, m.text, m.title); break;
      case 'offer':
        if (m.cancel) this.dropOffer(p); else this.offer(p, m);
        this.sync();
        break;
      case 'accept': this.acceptOffer(p, m.id); this.sync(); break;
      case 'bet': this.bet(p, m.on); this.sync(); break;
      case 'report': this.report(p, m.id); break;
      case 'tutanak': this.blame(p, m.id); break;
      case 'orf': this.elect(p, m.id); break;
      case 'tekzip': this.deny(p, m.i, m.text); break;
      case 'el': this.hands.put(p, m); break;
      case 'tokat': this.hands.slap(p, m.id); break;
      case 'ad': this.christen(p, m.id, m.title); break;
      case 'guess': this.guess(p, m.id, m.who); break;
      case 'appeal': this.appeal(p, m.id); break;
      case 'vote': this.vote(p, m.cancel); break;
    }
  }

  // --- nara --------------------------------------------------------------------

  // Herkes kendi narasını kaydeder; maçın birincisi sıradaki maç için sonuncununkini de. Boş kayıt siler
  record(p, id, data) {
    const own = id === p.id, target = own ? p : this.dare?.from === p.id && this.dare.to === id ? this.find(id) : null;
    if (!target || (data.length && data.length < 600)) return false;
    target[own ? 'nara' : 'taklit'] = data.length ? { key: randomBytes(9).toString('base64url'), data, by: p.name } : null;
    this.sync();
    return true;
  }
  voice(key) { for (const p of this.players) for (const v of [p.nara, p.taklit]) if (v?.key === key) return v.data; return null; }
  // Maç bitti: geçen maçın vekil naraları kalkar, birinci yenisini kaydeder
  daring() {
    for (const p of this.players) p.taklit = null;
    const crew = this.humans().filter((p) => p.connected && p.played), scored = matchPoints(crew, this.match?.wins, this.match?.coop), rank = crew.sort((a, b) => (scored.get(b.id)?.won ?? 0) - (scored.get(a.id)?.won ?? 0) || b.score - a.score || (this.match?.wins ? a.deaths - b.deaths : 0) || b.wins - a.wins); // maç sonu sıralamasıyla aynı
    this.dare = rank.length > 1 ? { from: rank[0].id, to: rank.at(-1).id } : null;
  }

  // --- sohbet --------------------------------------------------------------------

  say(p, text) {
    const clean = cleanText(text ?? '', CHAT.long), now = Date.now();
    if (!clean) return;
    p.said = (p.said ?? []).filter((t) => now - t < CHAT.span);
    if (p.said.length >= CHAT.burst) return this.whisper(p, 'Çok hızlı yazıyorsun, biraz bekle.');
    p.said.push(now);
    const line = { id: p.id, name: p.name, color: p.color, text: clean };
    this.talk.push(line);
    if (this.talk.length > CHAT.keep) this.talk.shift();
    this.broadcast({ t: 'chat', ...line });
  }
  whisper(p, text) { p.send?.(JSON.stringify({ t: 'chat', note: true, text })); } // sohbette yalnızca onun gördüğü not
  // Sonradan gelen, son konuşulanları ve mahallenin durumunu görür
  recall(p) {
    p.send?.(JSON.stringify({ t: 'chats', list: this.talk }));
    if (!this.hall) return;
    p.send?.(JSON.stringify(this.hall.news()));
    this.hall.luck.seen.delete(p.id); // salondaysa masaların tamamı yeniden gider
  }

  // --- giden mesajlar --------------------------------------------------------------

  // Herkese kendi göreceği kadarı gider: gizli maddenin tetikleyicisi yazanından başkasına yollanmaz.
  state(viewer) {
    const rule = (r) => {
      const hidden = r.secret && r.owner !== viewer.id && this.phase !== 'final';
      return {
        id: r.id, owner: r.owner, ownerName: r.ownerName, ownerColor: r.ownerColor, title: r.title, orf: r.orf,
        who: hidden ? null : r.who ?? null, what: r.what ?? null, text: hidden ? null : ruleText(r, this.mode),
        hidden, secret: r.secret, wasSecret: r.wasSecret, solvedBy: r.solvedBy, wrong: r.wrong,
        round: r.round, kills: r.kills, dropped: r.dropped, cancelled: r.cancelled, custom: !!r.text, trial: this.onTrial(r), bribe: r.bribe ?? null,
      };
    };
    const { pick, court } = this;
    const blind = pick?.secret && pick.by !== viewer.id;
    const bet = (id) => { const b = this.bets.get(id); return b ? { on: b.on, pays: b.pays, won: b.won } : null; };
    return {
      t: 'room',
      code: this.code,
      mac: this.mac ?? 0,
      link: this.getLink().url,
      linkPending: this.getLink().pending,
      mode: this.mode,
      scope: this.lucky ? this.scope : 'tek',
      law: this.law,
      spoken: this.spoken,
      orfVotes: this.phase === 'final' && this.customs && this.humans().filter((p) => p.connected).length > 1 ? this.orfVotes : null, // tek kişiye düğme çıkmaz
      map: this.map,
      deck: this.phase === 'lobby' && this.law && !this.evening?.waiting && hasDeck(this.mode) ? this.decks[this.mode] ?? [] : null,
      pvp: this.pvp?.state(viewer) ?? null,
      ferman: this.ferman?.state(viewer) ?? null,
      durak: this.durak?.state() ?? null,
      derbi: this.derbi?.state() ?? null,
      yol: this.yol?.state() ?? null,
      hisar: this.hisar?.state() ?? null,
      divan: this.divan?.state() ?? null,
      cevirme: this.cevirme?.state() ?? null,
      parti: this.parti?.state(viewer) ?? null,
      skor: this.phase === 'final' ? this.parti?.wins ?? null : null, // takımlı parti maçının sonucu
      evening: this.evening?.state({ phase: this.phase, players: this.players, host: this.host()?.id ?? null, total: this.timing[this.phase === 'final' ? 'paper' : this.evening.stands ? 'field' : 'choose'], chooser: this.open && this.hall?.bus && viewer === this.host() ? viewer.id : null }) ?? null,
      phase: this.phase,
      leaving: this.phase === 'lobby' && !!this.hall?.bus && !this.open, // dolmuş yolda
      coming: this.open && !!this.hall?.bus, // oylamadan sonra geliyor, kalkana kadar ayarlar açık
      left: this.phaseEndsAt ? Math.max(0, this.phaseEndsAt - Date.now()) : null,
      round: this.round,
      rounds: this.match?.rounds ?? this.rounds,
      host: this.host()?.id ?? null,
      players: this.players.map((p) => ({
        id: p.id, name: p.name, color: p.color, bot: p.bot, on: p.connected,
        score: p.score, wins: p.wins, team: this.match?.solo ? p.id : p.team, // HASIMLAR'da herkes kendi takımıdır
        ...(this.match && { deaths: p.deaths, ready: p.bot || this.match.ready.has(p.id), late: !!this.ferman && !this.ferman.shares.has(p.id), money: !this.match.solo && p.team === viewer.team ? p.money : null }),
        ...(p.account && !this.running && { card: card(p.account) }),
        nara: (p.taklit ?? p.nara)?.key ?? null, taklit: p.taklit?.by ?? null,
        path: p.path?.() ?? null, appealed: p.appealed, guessed: p.guessRound === this.round,
        in: !!this.arena?.byId.has(p.id), alive: !!this.arena?.byId.get(p.id)?.alive, bet: bet(p.id),
      })),
      gone: this.gone,
      arena: this.arena && { shape: this.arena.shape, spin: this.arena.spin },
      rules: this.rules.map(rule),
      newRule: this.newRule && rule(this.newRule),
      history: this.phase === 'final' ? this.history.map(rule) : null,
      gazette: this.phase === 'final' ? this.gazette : null,
      pick: blind ? { ...pick, who: null, blocked: [], sel: { ...pick.sel, who: null } } : pick,
      court: court && {
        by: court.by, byName: court.byName, rule: rule(court.rule), jury: court.jury, total: court.total,
        voted: court.jury.filter((id) => court.votes.has(id)), mine: court.votes.get(viewer.id) ?? null, result: court.result,
      },
      dare: this.phase === 'final' ? this.dare : null,
      last: this.last,
      parade: this.phase === 'countdown' && this.round === 1 && this.parade ? { total: this.parade.total, verses: this.parade.verses, passed: [...this.parade.passed.parade] } : null,
      quits: [...this.quits],
      notice: this.notice,
    };
  }

  sync() {
    if (this.leavingPhase === this.phase) return;
    if (this.phase === 'lobby') this.hall?.meet(this.players.filter((p) => p.connected), this.players.filter((p) => !p.connected).map((p) => p.color));
    for (const p of this.players) p.send?.(JSON.stringify(this.state(p)));
  }

  tell(p, text) { p.send?.(JSON.stringify({ t: 'toast', kind: 'report', text })); }

  broadcast(msg) {
    const data = JSON.stringify(msg);
    for (const p of this.players) p.send?.(data);
  }

  // Hattı yetişmeyen oyuncuya bazı kareler atlanır; o karelerin olayları bir sonrakine eklenir.
  // Duran ilk kare turun başıdır, hiç atlanmaz.
  sendFrame(snap) {
    snap.tour = this.tour;
    const body = encode(snap), id = frameId(snap);
    if (!snap.still) this.tape?.add(snap.n, withEvents(body, snap.e));
    for (const p of this.players) if (p.send) this.deliver(p, body, id, snap.e, !!snap.still);
  }

  deliver(p, body, id, now, still) {
    const events = still || !p.missed.length ? now : [...p.missed, ...now];
    if (p.pace && !still && !p.pace.ready()) { p.missed = events.slice(-60); return; }
    p.missed = [];
    if (p.frame) p.frame(body, events, still); else p.send(withEvents(body, events));
    p.pace?.sent(id);
  }

  sharePings() {
    const p = this.players.filter((q) => q.connected && q.pace?.ping != null).map((q) => [q.id, Math.round(q.pace.ping)]);
    if (p.length) this.broadcast({ t: 'ping', p });
  }
}

// Kart, kabul edilen rüşvete uyuyor mu?
const fits = (deal, kind, card) => !deal || deal.kind !== kind || (deal.card === card) === deal.want;

export function cleanText(s, max) {
  return [...String(s).replace(/[\p{C}\s]+/gu, ' ').trim()].slice(0, max).join('').trim();
}
