// Mahalleyi çizer: oyuncuyu izleyen kamera, saklanan zemin kareleri, çatılar, günün ışığı ve bütün hareketliler.
import { from } from '../parti/about.js';
import { COLORS } from '../shared.js';
import { Crowd } from '../crowd.js';
import { drop, guard, onWipe, store } from '../vault.js';
import { clear, stamp } from './prints.js';
import { ARM, BALL_R, BARBUT, BOARD, CANS, BAR, CARD_TABLES, CART, CASH, CELLAR, DEEP, FLOOR, FOUNTAIN, HAN, HEARTH, KEGS, KIOSK, KITE, LAMPS, LINE, MUHTAR, PAINTER, PALMS, PARKED, PITCH, PLANE, POKER, ROOMS, ROULETTE, SALON, SCARE, SEATS, SLOTS, SOFAS, STAGE, STAIRS, STAND, STANDS, TABLES, TEA_TABLES, TIPS, TOOLS, TOWER, TOWN, TRACK, TREES, W, WELL, WEST, cellAt, roomAt, zoneAt } from './plan.js';
import { BOARDING, BUS, SEALS, SIP, SONGS } from './rules.js';
import { CANOPY, FONT, SKYLINE, GLOW, INK, PAPER, ROOFS, ROOF_GLOW, SIDES, SPRITES, STAMP, TAU, TRUNK, TYPE, glass, oval, paintTile, panel, shape, vanBody, write } from './art.js';
import { tool } from './tools.js';
import { toneOf } from './luck.js';
import { TITLES } from '../titles.js';
import { REGULARS, SNAILS, regularOf, verdict } from './games.js';
import { laundry } from './corner.js';
import { BOWL, TONES } from './salon.js';
import { Felt, luckSpot } from './felt.js';
import { Games } from './screens.js';
import { Stands, VIEW } from './stands.js';

const BODY = 27, FAR = [2700, 1400], NEAR = [2000, 1040]; // ekrana sığan en geniş alan: dışarıda, binada ve mahzende
const TW = 1000, TH = 680, KEEP = 26; // zemin karesinin ölçüsü, bellekte tutulan kare sayısı
const { sin, cos, min, max, hypot, abs, floor, ceil, PI, exp, round, atan2 } = Math;
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const any = (a, b) => a + Math.random() * (b - a);
const MUTTER = ['Kim dürttü beni?', 'Ayran var mı, tansiyonum düştü', 'Bu dolmuş niye hep dolu?', 'Yavaş, terliğim çıktı', 'Şu zurnayı biri alsın', 'Benim numara kaçtı?', 'Eskiden burası dutluktu', 'Bu kedi kimin?', 'Çocuk nerede?', 'Gözlüğüm kafamdaymış', 'Ben onu askerden tanırım', 'Yenge nasıl?', 'Ocağı kapattım mı?', 'Simit dün alınmış', 'Bu ne gürültü', 'Elektrik mi gitti?'];
const HOPES = ['17 gelecek, rüyamda gördüm', 'Son elim, valla son', 'Memur bana göz kırptı', 'Dün gece kazanıyordum', 'Kırmızıdan şaşma', 'Fişim nereye gitti?', 'Bir el daha, sonra eve', 'Pazartesi hiç kazanmadı', 'Kopmaz o ip, bekle', 'Bu makine beni tanıyor, vermiyor', 'Hanım duymasın', 'Kiranın yarısı burada', 'Zarı üfle de at'];
const SCRAPS = ['#f8dc6b', '#f5b5c6', '#b9d5cd', '#f3f6f5'];
const LINES = { klasik: ['SUMO', '#4b2ba0'], pvp: ['PvP ARENA', '#c0392b'], emanet: ['EMANET', '#7a4a26'], hasimlar: ['HASIMLAR', '#5b3a2a'], ferman: ['FERMAN', '#1d4a9a'], durak: ['SON DURAK', '#8a4b10'], derbi: ['GECE DERBİSİ', '#1d6b3c'], yol: ['YOL ÇALIŞMASI', '#9a5b00'], hisar: ['HİSAR NÖBETİ', '#3a2a5e'], divan: ['DİVAN', '#8a2420'], cevirme: ['ÇEVİRME', '#1e2a63'], ...from('sign') };

// Günün ışığı: [saat (0-1), renk]
const SKY = [[0, 66, 80, 148], [0.2, 74, 88, 152], [0.27, 214, 162, 154], [0.34, 255, 244, 226], [0.5, 255, 255, 255], [0.66, 255, 238, 208], [0.74, 255, 190, 136], [0.8, 152, 120, 176], [0.87, 74, 88, 154], [1, 66, 80, 148]];
function sky(t) {
  const i = SKY.findIndex((q) => q[0] > t), a = SKY[i - 1], b = SKY[i], k = (t - a[0]) / (b[0] - a[0]);
  return [1, 2, 3].map((n) => a[n] + (b[n] - a[n]) * k);
}

// Bir yerde duran insanlar. place(i): yeri. seed: birbirine benzemesinler
function gang(n, seed, place, cut = 0) {
  const c = new Crowd(0, n);
  c.fans.forEach((f, i) => { if (f.move === 3) f.move = 2; f.hat = (seed + i * 5) % 6; f.coat = ['#3f5a74', '#6a5575', '#7a6547', '#46675c', '#84525a', '#59636e'][(seed * 3 + i) % 6]; f.skin = ['#e6d9b8', '#d9b99a', '#c99f7c', '#e9c3c3', '#b98d6b'][(seed + i * 2) % 5]; });
  return { c, place, cut };
}

const shutRoofs = () => Object.fromEntries(ROOMS.map((b) => [b.id, 0]));

export class View {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d', { alpha: false });
    this.cam = null; this.lean = 0; // lean: ekranın altından ne kadarını masa ekranı örtüyor
    this.tiles = new Map(); this.roofs = {}; this.open = shutRoofs(); this.leaf = this.crystal = 1; this.felt = new Felt(this); this.games = new Games(this); this.stands = new Stands(this, LINES);
    this.light = Object.assign(document.createElement('canvas'), { width: 8, height: 8 });
    this.eyes = new Map();
    this.bits = []; this.notes = []; this.bubbles = []; this.inks = [];
    this.quake = 0; this.gossip = 5; this.shut = 0; this.jolt = {}; this.beat = 0;
    this.gangs = {
      band: gang(4, 2, (i) => [STAGE.x + 70 + i * 108, STAGE.y + 46]),
      guests: gang(10, 1, (i) => { const q = TABLES[floor(i / 2)]; return [q.x + 34 + (i % 2) * 62, q.y - 32]; }),
      garden: gang(8, 4, (i) => { const q = TEA_TABLES[[0, 1, 2, 4, 5][i % 5]]; return [i < 5 ? q.x - 21 : q.x + q.w + 21, q.y + 6]; }),
      çaycı: gang(1, 3, () => [KIOSK.x + 176, 166], 184),
      muhtar: gang(1, 9, () => [1336, 1378], 1396),
      simitçi: gang(1, 11, () => [CART.x + 75, CART.y - 4]),
      bench: gang(4, 6, (i) => { const q = SEATS[i % 3]; return [q.x + 38 + floor(i / 3) * 62, q.y + 2]; }),
      stand: gang(8, 7, (i) => [STAND.x + 44 + i * 73, STAND.y + 6]),
      dealer0: gang(1, 8, () => [CARD_TABLES[0].x, CARD_TABLES[0].y - 16], CARD_TABLES[0].y + 2), dealer1: gang(1, 9, () => [CARD_TABLES[1].x, CARD_TABLES[1].y - 16], CARD_TABLES[1].y + 2),
      keeper: gang(1, 14, () => [BAR.x + BAR.w / 2, BAR.y - 14], BAR.y + 4),
      kapıcı: gang(1, 6, () => [STAIRS.x + STAIRS.w + 52, STAIRS.y + 66]),
      cashier: gang(1, 10, () => [CASH.x + CASH.w / 2 + 8, CASH.y - 12], CASH.y + 4), croupier: gang(1, 12, () => [POKER.x, POKER.y - POKER.ry - 12], POKER.y - POKER.ry + 14),
      dice: gang(3, 4, (i) => [BARBUT.x + BARBUT.w / 2 + [0, -82, 84][i], BARBUT.y - 14], BARBUT.y + 4), race: gang(4, 15, (i) => [TRACK.x + [40, 250, 420, 560][i], TRACK.y - 18], TRACK.y), // baştakiler krupiye, öbürleri seyreder
      lounge: gang(4, 13, (i) => { const q = SOFAS[floor(i / 2)]; return [q.x + 76 + (i % 2) * 98, q.y + 2]; }),
      regulars: gang(REGULARS.length, 0, (i) => { const n = this.hall.luck.poker.seats.findIndex((q) => q?.id === -i - 1), q = POKER.seats[n]; return q ? [q.x, q.y - 14] : [-9999, 0]; }),
      wheel: gang(3, 6, (i) => [i ? ROULETTE.x + 80 + i * 56 : BOWL.x, ROULETTE.y - 14], ROULETTE.y + 4), // baştaki çarkı çevirir, öbürleri seyreder
      clerks: gang(2, 5, (i) => [this.hall.clerks[i].x, this.hall.clerks[i].y - 6]),
    };
    this.gangs.regulars.c.fans.forEach((f, i) => { f.hat = REGULARS[i].look % 6; f.coat = ['#59636e', '#46675c', '#84525a', '#7a6547'][i]; f.move = 2; });
    onWipe(() => this.wipe());
    document.fonts?.addEventListener('loadingdone', () => this.wipe());
  }
  // Maçta mahalle görünmez: resimleri bellekte yer tutmasın
  rest() {
    this.wipe(); clear(); this.stands.reset();
    this.canvas.width = this.canvas.height = this.light.width = this.light.height = 8;
    this.cam = null; this.bits = []; this.notes = []; this.bubbles = []; this.inks = []; this.eyes.clear(); this.quake = this.shut = 0; this.open = shutRoofs();
  }
  // Mahalleye girmeden önce havuzun çevresini boyar, her çağrıda bir kare. Hazırsa true
  ahead(evening) {
    this.stands.show(evening);
    if (!this.cam) this.fit({ x: FOUNTAIN.x, y: 820 }, 0);
    const [a, b, c, d] = this.span();
    for (let r = b; r <= d; r++) for (let q = a; q <= c; q++) if (q >= WEST / TW - 1 && r >= 0 && q < W / TW && r < (DEEP + SKYLINE) / TH && !this.tiles.has(`${q},${r},${this.goal}`)) { this.tile(q, r); return false; }
    return true;
  }
  wipe() { for (const t of this.tiles.values()) drop(t.canvas); for (const r of Object.values(this.roofs)) drop(r); this.tiles.clear(); this.roofs = {}; this.glow = null; }

  // --- kamera ------------------------------------------------------------------------

  fit(at, dt) {
    const dpr = min(devicePixelRatio || 1, 2), w = round(innerWidth * dpr), h = round(innerHeight * dpr);
    if (!w || !h) return false;
    if (this.canvas.width !== w || this.canvas.height !== h) { this.canvas.width = w; this.canvas.height = h; }
    // 40'ın katları tam piksele otursun ki kareler arasında çizgi görünmesin
    const scale = ([a, b]) => ceil(max(w / a, h / b, 0.5 * dpr) * 40) / 40, near = scale(NEAR), far = scale(FAR), all = floor(min(w / VIEW.w, h / VIEW.h) * 40) / 40, z = zoneAt(at.x, at.y), vote = z === TOWN && this.stands.busy;
    if (this.near !== near || this.far !== far || this.all !== all) { Object.assign(this, { near, far, all, size: 0 }); this.wipe(); }
    // İçeri girince yaklaşır, çıkınca uzaklaşır; başka yere ışınlanınca beklemeden
    this.goal = vote ? all : z !== TOWN || roomAt(at.x, at.y) ? near : far;
    if (vote) { const a = max(0, w / this.goal / 2 - 110), b = max(0, h / this.goal / 2 - 110); at = { x: max(at.x - a, min(at.x + a, VIEW.x)), y: max(at.y - b, min(at.y + b, VIEW.y)) }; } // oylamada bütün halkalar görünür, uzaklaşan yine izlenir
    if (!this.size || !this.cam || this.cam.z !== z || abs(this.goal - this.size) < 0.002) this.size = this.goal; else this.size += (this.goal - this.size) * (1 - exp(-dt * 5));
    this.big = near / this.size;
    const s = this.size, fit = (view, from, len, v) => (len * s <= view ? from + len / 2 : max(from + view / s / 2, min(from + len - view / s / 2, v)));
    const x = fit(w, z.x, z.w, at.x), low = (this.lean * h) / s, y = z === TOWN ? fit(h, -SKYLINE, z.h + SKYLINE, at.y + low / 2) : fit(h, z.y - (z.top ?? 0), z.h + (z.top ?? 0) + low, at.y + low / 2); // yer altında masa ekranının örttüğü kadar aşağı da bakılır
    if (!this.cam || this.cam.z !== z || hypot(this.cam.x - x, this.cam.y - y) > 700) this.cam = { x, y, z };
    const k = 1 - exp(-dt * 7);
    this.cam.x += (x - this.cam.x) * k; this.cam.y += (y - this.cam.y) * k;
    this.x = round(w / 2 - this.cam.x * s); this.y = round(h / 2 - this.cam.y * s);
    this.seen = [-this.x / s, -this.y / s, (w - this.x) / s, (h - this.y) / s];
    return true;
  }
  sees(x, y, w, h) { const [a, b, c, d] = this.seen; return x < c && x + w > a && y < d && y + h > b; }

  // Görünen zemin kareleri: [ilk sütun, ilk satır, son sütun, son satır]
  span() { const [x0, y0, x1, y1] = this.seen; return [floor(x0 / TW), floor((y0 + SKYLINE) / TH), floor((x1 - 0.01) / TW), floor((y1 + SKYLINE - 0.01) / TH)]; }
  tile(c, r) {
    const s = this.goal, t = { canvas: store(TW * s, TH * s) }, g = t.canvas.getContext('2d');
    g.scale(s, s); g.translate(-c * TW, SKYLINE - r * TH);
    g.fillStyle = '#0d0a10'; g.fillRect(c * TW, r * TH - SKYLINE, TW, TH);
    paintTile(g, c * TW, r * TH - SKYLINE, TW, TH);
    this.tiles.set(`${c},${r},${s}`, t);
    return t;
  }

  ground() {
    const { ctx, seen: [x0, y0, x1, y1], size: s, goal } = this, cols = W / TW, rows = (DEEP + SKYLINE) / TH, others = [this.near, this.far, this.all].filter((q) => q !== goal);
    let spare = 1; // görünmeyen komşulardan her karede en çok biri hazırlanır; kamera yaklaşırken görünenler de teker teker yenilenir
    const snap = (v, o) => (round(v * s + o) - o) / s; // ölçek değişirken de kareler arasında çizgi kalmasın
    const want = (c, r, now) => {
      if (c < WEST / TW - 1 || r < 0 || c >= cols || r >= rows) return null;
      const pick = (size) => { const key = `${c},${r},${size}`, t = this.tiles.get(key); if (t) { this.tiles.delete(key); this.tiles.set(key, t); } return t; }; // en son kullanılan en sonda durur
      return pick(goal) ?? (spare-- > 0 ? this.tile(c, r) : now ? others.map(pick).find(Boolean) ?? this.tile(c, r) : null);
    };
    const [a, b, c, d] = this.span();
    for (let r = b; r <= d; r++) for (let q = a; q <= c; q++) { const t = want(q, r, true); if (t) { const x = snap(q * TW, this.x), y = snap(r * TH - SKYLINE, this.y); ctx.drawImage(t.canvas, x, y, snap((q + 1) * TW, this.x) - x, snap((r + 1) * TH - SKYLINE, this.y) - y); this.last = t.canvas; } }
    const cx = (x0 + x1) / 2 - a * TW > ((c - a + 1) * TW) / 2 ? c + 1 : a - 1, cy = (y0 + y1) / 2 + SKYLINE - b * TH > ((d - b + 1) * TH) / 2 ? d + 1 : b - 1;
    for (let r = b; r <= d; r++) want(cx, r); for (let q = a; q <= c; q++) want(q, cy);
    while (this.tiles.size > KEEP) { const [k, t] = this.tiles.entries().next().value; drop(t.canvas); this.tiles.delete(k); }
    if (this.last) guard(this.last);
  }

  // --- olaylar -------------------------------------------------------------------------

  pop(text, x, y, color = INK, px = 30, life = 1.3) { this.notes.push({ text, x, y, color, px, t: 0, life }); }
  burst(x, y, n, colors, v = 320, up = 0) { if (!calm.matches) for (let i = 0; i < n; i++) { const a = any(0, TAU), k = any(0.3, 1) * v; this.bits.push({ x, y, vx: cos(a) * k, vy: sin(a) * k - up, r: any(3, 7), color: colors[i % colors.length], t: 0, life: any(0.4, 0.9), spin: any(-9, 9), square: up > 0 }); } }
  // Oylamada yalnızca oyuncular konuşur, mahallelinin balonu tabelaları örtmesin
  bubble(who, text) { if (this.stands.busy && typeof who !== 'number') return; this.bubbles = this.bubbles.filter((b) => b.who !== who); this.bubbles.push({ who, text, t: 0, life: 3.4 + min(4, text.length * 0.04) }); }
  // Balonun satırları: en çok üç, sığmayanın sonu kesilir
  rows(text) {
    const { ctx } = this, wide = (s) => ctx.measureText(s).width, rows = [''];
    for (let word of text.split(' ')) {
      while (wide(word) > 400) { let n = word.length; while (wide(word.slice(0, n)) > 400) n--; rows.push(word.slice(0, n)); word = word.slice(n); }
      const line = rows.at(-1) ? `${rows.at(-1)} ${word}` : word;
      if (wide(line) <= 400) rows[rows.length - 1] = line; else rows.push(word);
    }
    const all = rows.filter(Boolean);
    return all.length > 3 ? [...all.slice(0, 2), `${all[2].slice(0, -2)}...`] : all;
  }
  hush(x, y) { const r = roomAt(x, y); return r && this.open[r.id] < 0.4; } // kapalı çatının altında olan görünmez

  event(e, hall, meId) {
    const spot = luckSpot(e, hall);
    if (spot) { this.luck(e, hall, meId, spot); return; }
    const [kind, a, b, c, d] = e, p = hall.byId.get(a), color = (id) => COLORS[hall.byId.get(id)?.color ?? 7].hex, mine = a === meId;
    const pulse = (x, y, k, reach) => { for (const g of Object.values(this.gangs)) g.c.pulse(x, y, k, reach); };
    if (p && kind !== 'say' && this.hush(p.x, p.y)) return;
    switch (kind) {
      case 'h': { if (this.hush(a, b)) break; const k = min(1, c / 1300); this.burst(a, b, 4 + floor(k * 12), [color(d), PAPER], 180 + k * 300); pulse(a, b, k * 1.2, 420); if (c > 900 && this.sees(a, b, 1, 1)) this.quake = max(this.quake, k * 7); break; }
      case 'spill': this.burst(a, b, 16, ['#b8431a', '#d9764a'], 260); this.pop('ÇAY GİTTİ', a, b - 46, '#a8380f', 27); break;
      case 'drank': this.pop('AFİYET OLSUN', p.x, p.y - 50, '#17594a', 25); break;
      case 'kick': this.burst(a, b, 5, [PAPER, '#d5dbd9'], 60 + c * 0.25); break;
      case 'goal': this.pop('GOL', c, d - 60, SIDES[a], 56, 1.9); this.burst(c, d, 40, [...SCRAPS, SIDES[a]], 420, 260); this.gangs.stand.c.party(null); if (this.sees(c, d, 1, 1)) this.quake = 6; break;
      case 'color': this.burst(p.x, p.y, 18, [COLORS[b].hex], 280); if (mine) this.pop(COLORS[b].name.toLocaleUpperCase('tr'), p.x, p.y - 50, INK, 25); break;
      case 'deny': if (mine) this.pop('BU RENK DOLU', p.x, p.y - 50, SIDES[1], 24); break;
      case 'bump': this.jolt[d] = 1; if (!this.hush(a, b)) this.burst(a, b, d === 'ağaç' || d === 'çınar' ? 8 : 3, d === 'ağaç' || d === 'çınar' ? ['#5a9c50', '#73b161'] : [PAPER], 140); break;
      case 'say': if (p) this.bubble(a, b); break;
      case 'quip': this.bubble(`m${a}`, b); break;
      case 'pet': { const q = hall.cats[b]; for (let i = 0; i < 4; i++) this.bits.push({ x: q.x + any(-14, 14), y: q.y - 20, vx: any(-20, 20), vy: any(-90, -50), r: any(6, 9), color: '#e2466f', t: 0, life: any(0.8, 1.3), heart: true }); break; }
      case 'flap': this.burst(a, b, 2, ['#c9d2da'], 90); break;
      case 'link': if (b > 1) { this.pop(`${b} KİŞİLİK HALAY`, p.x, p.y - 60, '#a32a26', 26 + b * 2); pulse(p.x, p.y, 0.6 + b * 0.08, 700); } break;
      case 'wish': { const s = SONGS.find((q) => q.id === b); this.pop(s.name.toLocaleUpperCase('tr'), TIPS.x, TIPS.y - 84, '#17594a', 28, 1.8); this.burst(TIPS.x, TIPS.y - 50, 14, ['#f2c230', '#f8dc6b'], 200, 160); break; }
      case 'armready': this.gangs.guests.c.pulse(ARM.x, ARM.y, 0.7, 900); break;
      case 'armwin': this.pop('YIKTI GEÇTİ', p.x, p.y - 60, STAMP, 34, 2); this.burst(ARM.x + ARM.w / 2, ARM.y, 34, SCRAPS, 320, 220); this.gangs.guests.c.party(null); this.quake = 5; break;
      case 'seal': this.pop(b === SEALS ? 'HEPSİ BULUNDU' : `MÜHÜR ${b} / ${SEALS}`, p.x, p.y - 58, STAMP, 36, 2.2); this.burst(p.x, p.y, 30, [...SCRAPS, STAMP], 300, 240); break;
      case 'pass': if (mine) this.shut = 1; else this.burst(c, d, 8, ['#d9c9a4'], 160); break;
      case 'launch': this.bubbles = []; break;
      case 'board': this.burst(...hall.doorway(), 8, [color(a), PAPER], 200, 120); break;
      case 'suck': this.quake = 8; break;
      default:
    }
  }

  // Salonun olayları. at: olayın yeri
  luck([kind, a, b, bull], hall, meId, at) {
    const mine = a === meId, say = (text) => this.bubble('wheel0', text);
    switch (kind) {
      case 'spin': say('Bahisler kapandı'); break;
      case 'drop': say(`${a}, ${toneOf(a)}`); this.burst(BOWL.x, BOWL.y, 10, [TONES[toneOf(a)], '#f2c230'], 200); break;
      case 'win': this.pop(`+${b}`, at.x, at.y - 62, '#17594a', bull ? 50 : mine ? 38 : 28, bull ? 2.4 : 1.6); this.burst(at.x, at.y - 20, bull ? 50 : 18, ['#f2c230', '#f8dc6b', PAPER], bull ? 420 : 260, 200); if (bull) for (const id of ['lounge', 'race', 'dice']) this.gangs[id].c.party(null); break;
      case 'lose': if (mine) this.pop(`-${b}`, at.x, at.y - 62, SIDES[1], 30, 1.5); break;
      case 'even': if (mine) this.pop('BERABERE', at.x, at.y - 62, INK, 26, 1.5); break;
      case 'bust': this.pop('BATTI', at.x, at.y - 62, SIDES[1], 27); break;
      case 'aid': this.pop('VERESİYE', at.x, at.y - 62, '#17594a', 27); break;
      case 'jackpot': this.pop('BÜYÜK İKRAMİYE', at.x, at.y - 120, '#a35a00', 46, 3); this.burst(at.x, at.y - 60, 70, ['#f2c230', '#f8dc6b', PAPER], 460, 300); break;
      case 'dice': { const v = verdict(a, b); this.bubble('dice0', v ? `${a} ${b}, atan ${v > 0 ? 'kazandı' : 'kaybetti'}` : `${a} ${b}, bir daha`); break; }
      case 'race': this.bubble('race0', 'Yarış başladı'); break;
      case 'finish': this.bubble('race0', `${SNAILS[a].name} kazandı`); for (const f of this.gangs.race.c.fans) f.e = 1; break;
      case 'snap': this.pop(b ? 'HERKES ÇEKTİ' : 'İP KOPTU', KITE.x + 200, KITE.y - 60, b ? '#17594a' : SIDES[1], 32, 1.8); break;
      case 'raise': this.pop(`${b} YAPTI`, at.x, at.y - 58, INK, 24); break;
      case 'fold': this.pop('ÇEKİLDİ', at.x, at.y - 58, '#6d6654', 22, 1); break;
      default:
    }
  }

  // --- her kare --------------------------------------------------------------------------

  draw(dt, now, hall, meId, offer) {
    const { ctx } = this, me = hall.byId.get(meId), bus = hall.bus, inBus = me?.aboard && bus;
    this.hall = hall;
    this.stands.step(dt, hall);
    const at = inBus ? { x: min(bus.x, BUS.stop + 260) + BUS.w / 2, y: BUS.y } : me ?? { x: FOUNTAIN.x, y: FOUNTAIN.y };
    if (!this.fit(at, dt)) return;
    const room = me?.alive && !me.fly ? roomAt(me.x, me.y)?.id : null;
    for (const { id } of ROOMS) this.open[id] += ((room === id) - this.open[id]) * min(1, dt * 9);
    const under = me?.alive && abs(me.x - PLANE.x) < 330 && me.y > PLANE.y - 470 && me.y < PLANE.y + 20;
    this.leaf += ((under ? 0.3 : 1) - this.leaf) * min(1, dt * 7);
    this.crystal += ((me?.alive && abs(me.x - POKER.x) < 200 && me.y > SALON.y && me.y < SALON.y + 330 ? 0.2 : 1) - this.crystal) * min(1, dt * 7); // avizenin altına girince saydamlaşır
    this.beat += dt * (1.5 + hall.chain.length * 0.09);
    this.quake *= exp(-dt * 9);
    for (const k in this.jolt) this.jolt[k] = max(0, this.jolt[k] - dt * 2);
    const q = calm.matches ? 0 : this.quake, sx = round(sin(now / 17) * q), sy = round(cos(now / 13) * q);
    ctx.setTransform(this.size, 0, 0, this.size, this.x + sx, this.y + sy);
    if (this.cam.z === SALON) { ctx.fillStyle = '#1d080e'; ctx.fillRect(this.seen[0] - 20, this.seen[1] - 20, this.seen[2] - this.seen[0] + 40, this.seen[3] - this.seen[1] + 40); }
    if (this.stands.busy) { ctx.fillStyle = INK; ctx.fillRect(this.seen[0] - 20, this.seen[1] - 20, this.seen[2] - this.seen[0] + 40, this.seen[3] - this.seen[1] + 40); } // dik telefonda mahallenin dışı da görünür
    this.ground();
    this.stands.floor();
    this.people(dt, hall, at);
    this.floorThings(dt, now, hall);
    if (this.cam.z === SALON) { this.felt.room(now, hall); this.games.room(now, hall); }
    for (const o of this.standing(dt, now, hall, meId).sort((a, b) => a[0] - b[0])) o[1]();
    this.lights(now, hall, meId, sx, sy);
    ctx.setTransform(this.size, 0, 0, this.size, this.x + sx, this.y + sy);
    this.wrestle(now, hall);
    for (const p of hall.alive()) if (zoneAt(p.x, p.y) === this.cam.z && !this.hush(p.x, p.y)) this.name(p, p.id === meId, hall);
    if (this.cam.z === SALON) hall.luck.poker.seats.forEach((q, n) => { if (q?.id < 0) { const { x, y } = POKER.seats[n]; this.name({ ...regularOf(q.id), x, y: y + 6, size: 1, seat: 2 }, false, hall); } });
    this.stands.clock();
    this.effects(dt);
    this.talk(dt, hall, at);
    if (offer) this.key(offer, now, me);
    this.compass(hall, me, at);
    if (this.shut > 0) { // geçitten geçerken ekran bir an kararır
      this.shut = max(0, this.shut - dt * 2.6);
      ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.fillStyle = `rgba(10,8,14,${min(1, this.shut * 1.6)})`; ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
    }
  }

  figure = { seen: [0, 0, W, DEEP], color: (id) => COLORS[id]?.hex ?? PAPER, name: () => '', over: null };

  people(dt, hall, at) {
    this.figure.seen = this.seen;
    for (const [id, g] of Object.entries(this.gangs)) { g.c.focus = id === 'stand' ? [hall.ball.x, hall.ball.y] : [at.x, at.y]; g.c.quiet = 0; g.c.update(dt, (f) => g.place(f.i), []); }
    for (const f of this.gangs.band.c.fans) f.e = max(f.e, 0.24 + 0.16 * sin(this.beat * 6 + f.i)); // müzisyenler sallanır
  }

  sprite(id, x, y, kx = 1, turn = 0) { // resmin dibindeki (kx, ky) noktası (x, y)'ye gelir
    const [w, h, paint] = SPRITES[id], [ax, ay] = ANCHOR[id];
    if (!this.sees(x - ax, y - ay, w, h)) return;
    const { ctx } = this, sheet = stamp(ctx, `resim|${id}`, w, h, paint);
    if (!turn && kx === 1) { ctx.drawImage(sheet, x - ax, y - ay, w, h); return; }
    ctx.save(); ctx.translate(x, y); ctx.rotate(turn); ctx.scale(kx, 1); ctx.drawImage(sheet, -ax, -ay, w, h); ctx.restore();
  }

  // Dibine göre sıraya giren her şey: [y, çizen]
  standing(dt, now, hall, meId) {
    const { ctx } = this, list = [], put = (y, x, w, h, go) => { if (this.sees(x, y - h, w, h + 60)) list.push([y, go]); }, sway = (k) => sin(now / 1500 + k) * 0.012 + sin(now / 40) * 0.05 * (this.jolt.ağaç ?? 0);
    const alone = (id, foot = 0) => this.gangs[id].c.fans.forEach((f) => list.push([f.y + foot, () => this.single(id, f)])); // her biri kendi yerinde sıraya girer
    const crew = (id, y, over = null) => { const g = this.gangs[id]; list.push([y, () => { this.figure.over = over; if (g.cut) { ctx.save(); ctx.beginPath(); ctx.rect(this.seen[0], this.seen[1], 5000, g.cut - this.seen[1]); ctx.clip(); } g.c.draw(ctx, this.figure); if (g.cut) ctx.restore(); }]); };
    if (this.cam.z === CELLAR) KEGS.forEach((q) => put(q.y, q.x - 40, 80, 80, () => this.sprite('fıçı', q.x, q.y)));
    else if (this.cam.z === SALON) {
      crew('dealer0', CARD_TABLES[0].y); crew('dealer1', CARD_TABLES[1].y); crew('croupier', POKER.y - POKER.ry); crew('cashier', CASH.y); crew('wheel', ROULETTE.y); crew('dice', BARBUT.y); crew('race', TRACK.y - 10); alone('lounge'); alone('regulars', 14);
      PALMS.forEach((q, i) => put(q.y, q.x - 70, 140, 180, () => this.sprite('palmiye', q.x, q.y + 6, i % 2 ? -1 : 1)));
      list.push([4000, () => { ctx.globalAlpha = this.crystal; this.sprite('avize', POKER.x, SALON.y + 92 + sin(now / 1700) * 1.5); ctx.globalAlpha = 1; }]);
    }
    else {
      TREES.forEach((q, i) => put(q.y, q.x - 100, 200, 220, () => this.sprite('ağaç', q.x, q.y + 10, i % 2 ? -1 : 1, sway(i))));
      LAMPS.forEach((q) => put(q.y, q.x - 30, 60, 200, () => { const b = roomAt(q.x, q.y - 130); ctx.globalAlpha = 1 - 0.8 * (b ? this.open[b.id] : 0); this.sprite('lamba', q.x, q.y); ctx.globalAlpha = 1; })); // açık binanın önündeki lamba içeriyi örtmez
      put(TOWER.y + TOWER.h, TOWER.x - 30, 190, 400, () => this.tower(hall));
      put(BOARD.y + BOARD.h, BOARD.x - 20, 310, 190, () => this.board(hall));
      crew('simitçi', CART.y); put(CART.y + CART.h, CART.x - 30, 210, 210, () => this.sprite('simit', CART.x + 75, CART.y + CART.h));
      put(WELL.y, WELL.x - 80, 160, 170, () => this.sprite('kuyu', WELL.x, WELL.y)); put(SCARE.y, SCARE.x - 60, 120, 170, () => this.sprite('korkuluk', SCARE.x, SCARE.y + 6, 1, sin(now / 900) * 0.02));
      put(FOUNTAIN.y, FOUNTAIN.x - 100, 200, 170, () => this.fountain(now));
      put(PLANE.y, PLANE.x - 350, 700, 520, () => { ctx.drawImage(stamp(ctx, 'çınar|gövde', ...TRUNK), PLANE.x - 110, PLANE.y - 180, 220, 260); });
      list.push([PLANE.y + 30, () => { if (!this.sees(PLANE.x - 350, PLANE.y - 470, 700, 520)) return; ctx.globalAlpha = this.leaf; ctx.drawImage(stamp(ctx, 'çınar|tepe', ...CANOPY), PLANE.x - 350 + sin(now / 1900) * 3, PLANE.y - 476, 700, 520); ctx.globalAlpha = 1; }]);
      alone('garden', 20); crew('çaycı', 190); alone('bench', 30); crew('stand', STAND.y + 30);
      this.gangs.clerks.c.fans.forEach((f) => list.push([hall.clerks[f.i].y, () => this.clerk(f)]));
      if (this.open.han > 0.02) { crew('band', STAGE.y + 60, (c, f) => this.play(c, f, hall)); alone('guests', 4); crew('keeper', BAR.y); alone('kapıcı', 20); this.hanThings(hall, put, now); }
      if (this.open.muhtar > 0.02) crew('muhtar', 1390);
      PARKED.forEach((q) => put(q.y + q.h, q.x - 10, q.w + 40, 220, () => this.sprite('yedek', q.x, q.y + q.h)));
      put(LINE[0].y, LINE[0].x - 30, 250, 180, () => { for (const q of LINE) this.sprite('direk', q.x, q.y + 4); laundry(ctx, now); });
      for (const b of ROOMS) put(b.y + b.h, b.x - 30, b.w + 110, b.h + 60, () => this.roof(b.id));
      if (this.sees(PITCH.x, PITCH.y, PITCH.w, PITCH.h)) { list.push([hall.ball.y, () => this.paperBall(hall.ball)]); list.push([PITCH.y - 16, () => this.score(hall)]); }
      for (const b of hall.birds) put(b.y + (b.up > 0 ? 400 : 0), b.x - 30, 60, 600, () => this.bird(b, now));
      if (hall.bus) list.push([BUS.y + BUS.h - 6, () => this.dolmus(hall, now)]);
      this.stands.standing(put);
    }
    for (const c of hall.cats) if (!this.hush(c.x, c.y)) put(c.y, c.x - 40, 80, 60, () => this.cat(c, now));
    this.hands(hall, list);
    for (const p of hall.alive()) if (p.fly) list.push([5000, () => this.player(p, now, dt, p.id === meId, hall)]); else if (!this.hush(p.x, p.y)) put(p.y, p.x - 60, 120, 120, () => this.player(p, now, dt, p.id === meId, hall)); // uçan her şeyin üstünde
    return list;
  }

  hanThings(hall, put, now) {
    const { ctx } = this;
    for (const [i, q] of TOOLS.entries()) {
      if (hall.players.some((p) => p.tool === i)) continue;
      put(HAN.y + 97, q.x - 40, 80, 120, () => { ctx.save(); ctx.translate(q.x, HAN.y + 42); ctx.rotate(-0.5); tool(ctx, q.id, 0.9); ctx.restore(); });
    }
    // Şöminenin ateşi
    put(HEARTH.y + 20, HEARTH.x, HEARTH.w, 90, () => { const x = HEARTH.x + HEARTH.w / 2, y = HEARTH.y + 36; for (const [k, a] of [[-14, 0.12], [12, -0.14]]) { ctx.save(); ctx.translate(x + k, y - 3); ctx.rotate(a); panel(ctx, -22, -5, 44, 9, '#6b3f26', { r: 4, line: 2 }); ctx.restore(); } for (const [w, hh, tone] of [[30, 44, '#d2481e'], [21, 32, '#f08a28'], [11, 19, '#ffe27a']]) { ctx.beginPath(); ctx.moveTo(x - w, y - 6); for (let i = 0; i <= 4; i++) { const px = x - w + (i * w) / 2, up = hh * (1 - abs(i - 2) * 0.28) * (0.8 + 0.2 * sin(now / 90 + i * 2 + w)); ctx.quadraticCurveTo(px - w * 0.1, y - 8 - up * 0.3, px, y - 6 - up); } ctx.lineTo(x + w, y - 6); ctx.closePath(); ctx.fillStyle = tone; ctx.fill(); } });
    put(TIPS.y, TIPS.x - 40, 80, 120, () => this.sprite('kutu', TIPS.x, TIPS.y + 6, 1, sin(now / 40) * 0.04 * (this.jolt.kutu ?? 0)));
    // Sahnenin üstündeki tabela: çalan parça
    put(HAN.y + 98, STAGE.x, STAGE.w, 100, () => { const s = SONGS.find((q) => q.id === hall.song.id), w = 330, text = hall.song.by ? `${s.name}  (${hall.song.by} istedi)` : s.name; ctx.drawImage(stamp(ctx, `parça|${text}`, w, 34, (c) => { panel(c, 2, 2, w - 4, 30, '#2a1710', { r: 6, line: 2.5, stroke: '#f2c230' }); write(c, text, w / 2, 18, 22, '#ffc65c', { gap: 1 }); }), STAGE.x + STAGE.w / 2 - w / 2, HAN.y + 4, w, 34); });
  }

  play(c, f, hall) { const s = SONGS.find((q) => q.id === hall.song.id); c.save(); c.translate(0, 14 + sin(this.beat * 6 + f.i) * 1.5); tool(c, (s.band ? ['lavta', 'flut', 'keman', 'bendir'] : ['saz', 'klarnet', 'kanun', 'davul'])[f.i], 0.92); c.restore(); }

  // Çatı: içeri girilince yukarı kalkıp kaybolur
  roof(id) {
    const { ctx, near: s } = this, r = ROOFS[id], [x, y, w, h] = r.box, k = this.open[id];
    if (k > 0.98) return;
    if (!this.roofs[id]) { const sheet = store(ceil(w * s), ceil(h * s)), g = sheet.getContext('2d'); g.scale(s, s); g.translate(-x, -y); r.paint(g); this.roofs[id] = sheet; }
    ctx.globalAlpha = 1 - k; ctx.drawImage(this.roofs[id], x, y - k * 90, this.roofs[id].width / s, this.roofs[id].height / s); ctx.globalAlpha = 1;
  }

  tower(hall) {
    const { ctx } = this, x = TOWER.x + TOWER.w / 2, y = TOWER.y + TOWER.h;
    this.sprite('kule', x, y);
    const cy = y - 198, h = hall.clock * TAU * 2 - PI / 2, m = hall.clock * 24 * TAU - PI / 2;
    ctx.strokeStyle = INK; ctx.lineCap = 'round';
    for (const [a, l, w] of [[h, 20, 6], [m, 33, 3.5]]) { ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(x, cy); ctx.lineTo(x + cos(a) * l, cy + sin(a) * l); ctx.stroke(); }
    ctx.lineCap = 'butt'; ctx.fillStyle = '#b92525'; ctx.beginPath(); ctx.arc(x, cy, 4, 0, TAU); ctx.fill();
  }

  board(hall) {
    const { ctx } = this, got = hall.seals.filter((q) => q.by !== null), key = `${got.length}|${hall.found.map((q) => q.name).join()}`;
    this.sprite('pano', BOARD.x + BOARD.w / 2, BOARD.y + BOARD.h);
    ctx.drawImage(stamp(ctx, `kayıp|${key}`, 266, 112, (c) => {
      write(c, 'KAYIP MÜHÜRLER', 133, 16, 24, STAMP, { gap: 1 });
      for (let i = 0; i < SEALS; i++) { const on = i < got.length, x = 45 + i * 44; c.globalAlpha = on ? 1 : 0.3; panel(c, x - 5, 32, 10, 16, '#a5683a', { r: 4, line: 2 }); panel(c, x - 12, 46, 24, 9, on ? STAMP : '#8d8674', { r: 2, line: 2 }); c.globalAlpha = 1; }
      const names = [...new Set(hall.found.map((q) => q.name))].slice(0, 3);
      write(c, names.length ? `Bulan: ${names.join(', ')}` : 'Mahallede 5 mühür saklı.', 133, 76, 20, INK, { weight: 600 });
      write(c, got.length === SEALS ? 'Birazdan yenileri saklanacak' : names.length ? `${SEALS - got.length} tane kaldı` : 'Biri mutlaka mahzende.', 133, 98, 18, '#52605f', { weight: 600 });
    }), BOARD.x + 2, BOARD.y - 136, 266, 112);
  }

  score(hall) {
    const { ctx } = this, x = PITCH.x + PITCH.w / 2, key = hall.goals.join();
    ctx.drawImage(stamp(ctx, `skor|${key}`, 300, 96, (c) => { for (const q of [40, 250]) panel(c, q, 50, 10, 44, '#6b3f26', { line: 2 }); panel(c, 3, 3, 294, 62, '#17594a', { r: 7, line: 3.5 }); write(c, 'KOVA SAHASI', 150, 17, 18, '#f8dc6b', { gap: 1.5 }); write(c, hall.goals[0], 58, 43, 38, '#c9b8ff'); write(c, hall.goals[1], 242, 43, 38, '#ffb0a8'); write(c, 'İktidar   Muhalefet', 150, 45, 19, PAPER, { weight: 600 }); }), x - 150, PITCH.y - 104, 300, 96);
  }

  single(id, f, over = null) {
    const g = this.gangs[id].c, all = g.fans;
    if (!this.sees(f.x - 40, f.y - 60, 80, 110)) return;
    g.fans = [f]; this.figure.over = over; g.draw(this.ctx, this.figure); g.fans = all;
  }

  fountain(now) {
    const { ctx } = this, { x, y } = FOUNTAIN, t = now / 1000;
    panel(ctx, x - 15, y - 62, 30, 76, '#efe6cf', { r: 6 }); ctx.beginPath(); ctx.ellipse(x, y - 60, 44, 15, 0, 0, TAU); ctx.fillStyle = '#efe6cf'; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = INK; ctx.stroke(); oval(ctx, x, y - 62, 34, 9, '#6cbad2');
    ctx.strokeStyle = 'rgba(226,245,250,.9)'; ctx.lineWidth = 5; ctx.lineCap = 'round';
    for (const k of [-1, 1]) for (const r of [30, 52]) { ctx.beginPath(); ctx.moveTo(x, y - 66); ctx.quadraticCurveTo(x + k * r * 0.6, y - 108 + r * 0.3, x + k * r, y - 6 + r * 0.2); ctx.stroke(); }
    ctx.lineCap = 'butt'; ctx.lineWidth = 2.5; ctx.strokeStyle = 'rgba(255,255,255,.7)';
    for (let i = 0; i < 5; i++) { const u = (t * 0.6 + i * 0.37) % 1, a = i * 2.1; ctx.globalAlpha = 1 - u; ctx.beginPath(); ctx.ellipse(x + cos(a) * 56, y + sin(a) * 42 + 4, 6 + u * 16, 3 + u * 8, 0, 0, TAU); ctx.stroke(); } ctx.globalAlpha = 1;
  }

  clerk(f) { this.single('clerks', f, (c) => { c.save(); c.translate(24, 24); panel(c, -11, -8, 22, 17, '#6b3f26', { r: 3, line: 2.5 }); c.strokeStyle = INK; c.lineWidth = 2.5; c.beginPath(); c.arc(0, -9, 5, PI, 0); c.stroke(); c.restore(); }); }

  // --- yerdekiler -----------------------------------------------------------------------------

  floorThings(dt, now, hall) {
    const { ctx } = this;
    for (const p of hall.alive()) { // boyanın izi birkaç saniyede kurur
      if (!(p.wet > 0)) continue;
      let q = this.inks.findLast((o) => o.id === p.id && o.color === COLORS[p.color].hex && o.open);
      if (!q) this.inks.push(q = { id: p.id, color: COLORS[p.color].hex, open: true, t: 0, at: [] });
      const end = q.at.at(-1), gap = end ? hypot(end[0] - p.x, end[1] - p.y) : 99;
      if (gap > 200) q.at.length = 0;
      if (gap > 7) q.at.push([p.x, p.y]);
      q.t = 0;
    }
    for (const q of this.inks) if ((q.t += dt) > 0.2) q.open = false;
    this.inks = this.inks.filter((q) => q.t < 4.5);
    ctx.lineCap = ctx.lineJoin = 'round'; ctx.lineWidth = 25;
    for (const q of this.inks) { ctx.globalAlpha = 0.36 * min(1, (4.5 - q.t) / 2.5); ctx.strokeStyle = q.color; ctx.beginPath(); q.at.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.stroke(); }
    ctx.globalAlpha = 1; ctx.lineCap = 'butt'; ctx.lineJoin = 'miter';
    for (const q of hall.puddles) {
      const k = min(1, (q.until - hall.t) / 1.5, (9 - (q.until - hall.t)) * 6 + 0.2);
      ctx.save(); ctx.translate(q.x, q.y); ctx.scale(k, k); ctx.fillStyle = `rgba(214,96,24,${0.42 * min(1, k)})`;
      ctx.beginPath(); ctx.moveTo(46, 2); for (let i = 1; i <= 9; i++) { const a = (i / 9) * TAU, m = ((i - 0.5) / 9) * TAU, r = i % 9 === 0 ? 46 : 36 + ((i * 7) % 5) * 3.4; ctx.quadraticCurveTo(cos(m) * 34, sin(m) * 19, cos(a) * r, sin(a) * r * 0.56 + (i === 9 ? 2 : 0)); } ctx.fill();
      ctx.fillStyle = 'rgba(226,241,243,.95)'; ctx.strokeStyle = INK; ctx.lineWidth = 1.6; for (const [x, y] of [[9, 3], [22, -5], [-10, 7]]) { ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 9, y - 3); ctx.lineTo(x + 5, y + 6); ctx.closePath(); ctx.fill(); ctx.stroke(); }
      ctx.restore();
    }
    // Boya kazanları: alınan rengin kapağı kapalıdır
    if (this.sees(PAINTER.x, CANS[0].y - 60, PAINTER.w, 260)) CANS.forEach((q, i) => {
      const owner = hall.players.find((p) => p.color === i), { x, y, r } = q;
      oval(ctx, x + 3, y + 9, r + 2, r, 'rgba(38,34,20,.25)'); ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fillStyle = '#aab4bd'; ctx.fill(); ctx.lineWidth = 3.5; ctx.strokeStyle = INK; ctx.stroke();
      ctx.beginPath(); ctx.arc(x, y, r - 8, 0, TAU); ctx.fillStyle = COLORS[i].hex; ctx.fill(); ctx.lineWidth = 2; ctx.stroke();
      if (!owner) { ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.lineWidth = 5; ctx.lineCap = 'round'; ctx.beginPath(); ctx.arc(x, y, r - 17, PI * 1.05 + sin(now / 900 + i) * 0.1, PI * 1.5); ctx.stroke(); ctx.lineCap = 'butt'; }
      else { ctx.beginPath(); ctx.arc(x, y, r - 8, PI * 0.1, PI * 1.1); ctx.closePath(); ctx.fillStyle = '#d5dbe0'; ctx.fill(); ctx.stroke(); }
      const label = owner ? owner.name : COLORS[i].name, w = 130;
      ctx.drawImage(stamp(ctx, `kazan|${label}|${!!owner}`, w, 26, (c) => write(c, label, w / 2, 14, 21, owner ? '#6d6654' : INK, { weight: owner ? 600 : 800 })), x - w / 2, y + r + 5, w, 26);
    });
    // Saklı mühürler: yarısı görünür, arada bir parlar
    for (const [i, q] of hall.seals.entries()) {
      if (q.by !== null || !this.sees(q.x - 40, q.y - 40, 80, 80) || this.hush(q.x, q.y)) continue;
      ctx.save(); ctx.translate(q.x, q.y); ctx.rotate(0.5 + i); oval(ctx, 3, 5, 17, 9, 'rgba(20,16,10,.35)'); panel(ctx, -5, -15, 10, 17, '#a5683a', { r: 4, line: 2.5 }); panel(ctx, -13, 0, 26, 9, STAMP, { r: 2, line: 2.5 }); ctx.restore();
      const u = (now / 2600 + i * 0.31) % 1; if (u < 0.16) { const k = sin((u / 0.16) * PI) * 17; shape(ctx, [[q.x - k, q.y - 12], [q.x - 2, q.y - 14], [q.x, q.y - 12 - k], [q.x + 2, q.y - 14], [q.x + k, q.y - 12], [q.x + 2, q.y - 10], [q.x, q.y - 12 + k], [q.x - 2, q.y - 10]], '#fff8d8'); }
    }
    if (this.open.han > 0.02 && hall.chain.length === 1) { ctx.strokeStyle = `rgba(255,214,90,${0.5 + 0.3 * sin(now / 200)})`; ctx.lineWidth = 6; ctx.strokeRect(FLOOR.x - 3, FLOOR.y - 3, FLOOR.w + 6, FLOOR.h + 6); }
  }

  // --- canlılar ------------------------------------------------------------------------------------

  cat(c, now) {
    const { ctx } = this, [fur, dark] = [['#e39a4a', '#b8712a'], ['#5c6270', '#3d424e'], ['#f0e8d8', '#c9a27a']][c.i], v = hypot(c.vx, c.vy), step = v > 20 ? sin(now / (v > 200 ? 45 : 110)) : 0;
    ctx.save(); ctx.translate(c.x, c.y); oval(ctx, 0, 8, 22, 7, 'rgba(38,34,20,.25)'); ctx.scale(c.fx, 1); ctx.lineCap = 'round'; ctx.strokeStyle = fur;
    if (c.mood === 'sit') {
      ctx.lineWidth = 7; ctx.beginPath(); ctx.moveTo(-12, 6); ctx.quadraticCurveTo(-28, 8, -25, -4 + sin(now / 500) * 4); ctx.stroke();
      ctx.fillStyle = fur; ctx.beginPath(); ctx.ellipse(0, -5, 13, 15, 0, 0, TAU); ctx.fill(); ctx.translate(5, -22);
    } else {
      ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(-17, -8); ctx.quadraticCurveTo(-30, -12, -29, -26 + step * 3); ctx.stroke();
      ctx.lineWidth = 5.5; ctx.beginPath(); for (const [x, k] of [[-13, 1], [-7, -1], [8, 1], [14, -1]]) { ctx.moveTo(x, -4); ctx.lineTo(x + step * k * 7, 8); } ctx.stroke();
      ctx.fillStyle = fur; ctx.beginPath(); ctx.ellipse(0, -8, 20, 10, 0, 0, TAU); ctx.fill(); ctx.strokeStyle = dark; ctx.lineWidth = 3; ctx.beginPath(); for (const x of [-9, -2, 5]) { ctx.moveTo(x, -16); ctx.lineTo(x - 1, -9); } ctx.stroke(); ctx.translate(19, -17);
    }
    shape(ctx, [[-10, -5], [-9, -17], [-2, -9]], fur); shape(ctx, [[10, -5], [9, -17], [2, -9]], fur); ctx.fillStyle = fur; ctx.beginPath(); ctx.ellipse(0, -2, 11, 9.500, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = INK; const shut = c.mood === 'follow' || (now / 1000 + c.i) % 4 < 0.15; for (const x of [-4, 5]) { ctx.beginPath(); if (shut) ctx.rect(x - 3, -3, 6, 2); else ctx.ellipse(x, -3, 1.8, 3, 0, 0, TAU); ctx.fill(); } oval(ctx, 1, 1.500, 2, 1.500, '#e2708a');
    ctx.restore(); ctx.lineCap = 'butt';
  }

  bird(b, now) {
    const { ctx } = this, h = b.up > 0 ? sin(b.up * PI) * 210 : 0, f = b.up > 0 ? sin(now / 32 + b.i) : 0, peck = !b.up && b.t < 0.4 ? 5 : 0, tone = ['#8d9aa8', '#a3aeb9', '#76828f'][b.i % 3];
    ctx.save(); ctx.translate(b.x, b.y); oval(ctx, 0, 6, 11 * (1 - h / 500), 4, `rgba(38,34,20,${0.22 * (1 - h / 260)})`); ctx.translate(0, -h); ctx.scale(b.fx, 1);
    ctx.fillStyle = tone; ctx.beginPath(); ctx.ellipse(0, -5, 11, 7, 0, 0, TAU); ctx.fill(); shape(ctx, [[-8, -6], [-20, -3], [-9, -1]], tone); ctx.beginPath(); ctx.arc(9, -12 + peck, 5, 0, TAU); ctx.fillStyle = '#5a7484'; ctx.fill(); shape(ctx, [[13, -13 + peck], [18, -11 + peck], [13, -10 + peck]], '#e8a33a'); oval(ctx, 10, -13 + peck, 1.3, 1.3, INK);
    if (b.up > 0) shape(ctx, [[-6, -7], [2, -7], [-4, -7 - f * 20]], '#c9d2da');
    ctx.restore();
  }

  // Halaydakilerin kolları
  hands(hall, list) {
    const { ctx } = this;
    for (let i = 1; i < hall.chain.length; i++) {
      const a = hall.byId.get(hall.chain[i - 1]), b = hall.byId.get(hall.chain[i]);
      if (!a || !b || this.hush(a.x, a.y) || hypot(a.x - b.x, a.y - b.y) > 170) continue;
      list.push([min(a.y, b.y) - 1, () => { ctx.lineCap = 'round'; for (const [p, w] of [[INK, 13], [COLORS[b.color].hex, 8]]) { ctx.strokeStyle = p; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(a.x, a.y - this.hop(hall, a)); ctx.quadraticCurveTo((a.x + b.x) / 2, (a.y + b.y) / 2 + 12, b.x, b.y - this.hop(hall, b)); ctx.stroke(); } ctx.lineCap = 'butt'; }]);
    }
  }
  hop(hall, p) { return hall.chain.includes(p.id) && hall.chain.length > 1 && !calm.matches ? abs(sin(this.beat * PI)) * 10 : 0; } // hep birlikte zıplarlar

  player(p, now, dt, mine, hall) {
    const { ctx } = this, r = BODY * p.size * (p.fly ? 1 - 0.35 * min(1, p.fly.t / p.fly.life) : 1), speed = hypot(p.vx, p.vy), up = this.hop(hall, p);
    let e = this.eyes.get(p.id);
    if (!e) this.eyes.set(p.id, e = { x: p.fx, y: p.fy, blink: any(1, 4) });
    const k = min(1, dt * 14);
    e.x += (p.fx - e.x) * k; e.y += (p.fy - e.y) * k;
    if ((e.blink -= dt) < -0.12) e.blink = any(1.5, 5);
    ctx.save();
    ctx.translate(p.x, p.y);
    if (!p.fly) oval(ctx, 0, r * 0.32, r, r * 0.92, 'rgba(28,36,48,.22)');
    ctx.translate(0, -up);
    if (p.fly) ctx.rotate(p.fly.t * 14 * p.fly.turn);
    ctx.strokeStyle = SIDES[p.team]; ctx.globalAlpha = 0.85; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.arc(0, 0, r + 4, 0, TAU); ctx.stroke(); ctx.globalAlpha = 1;
    if (mine && !p.fly) { ctx.strokeStyle = INK; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(0, 0, r + 11, -PI / 2, -PI / 2 + TAU * (1 - max(0, p.dashCd) / 1.1)); ctx.stroke(); }
    const st = min(0.22, speed / 4200);
    ctx.save(); ctx.rotate(atan2(p.vy, p.vx)); ctx.scale(1 + st, 1 - st);
    ctx.fillStyle = COLORS[p.color].hex; ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.fill();
    if (p.boost > 0) { ctx.fillStyle = 'rgba(255,255,255,.45)'; for (const q of [-0.5, 0, 0.5]) ctx.fillRect(-r * 0.95, q * r - 1.5, r * 0.6, 3); }
    ctx.restore();
    const er = r * 0.3, a = atan2(e.y, e.x);
    for (const side of [-1, 1]) {
      const cx = side * r * 0.36 + e.x * r * 0.22, cy = -r * 0.12 + e.y * r * 0.22;
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.ellipse(cx, cy, er, e.blink < 0 ? er * 0.15 : er, 0, 0, TAU); ctx.fill();
      if (e.blink >= 0) { ctx.fillStyle = INK; ctx.beginPath(); ctx.arc(cx + cos(a) * er * 0.45, cy + sin(a) * er * 0.45, er * 0.5, 0, TAU); ctx.fill(); }
    }
    if (p.tea > 0) {
      const gx = e.x < 0 ? -r - 6 : r + 6;
      ctx.save(); ctx.translate(gx, 8); ctx.rotate(p.tea < 1.2 ? -0.7 : sin(now / 170) * min(0.18, speed / 1400)); glass(ctx, 0, 0, 1.05, max(0.1, p.tea / SIP));
      ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.lineWidth = 3; ctx.lineCap = 'round';
      for (const q of [-4, 4]) { const u = (now / 900 + q) % 1; ctx.globalAlpha = 1 - abs(u); ctx.beginPath(); ctx.moveTo(q, -18 - u * 8); ctx.quadraticCurveTo(q + 5, -25 - u * 9, q, -32 - u * 10); ctx.stroke(); }
      ctx.restore();
    }
    if (p.tool !== null) { ctx.save(); const hit = max(0, 1 - (hall.t - (p.strum ?? -9)) * 6); ctx.translate(0, 13 - hit * 3); ctx.rotate(hit * 0.06); tool(ctx, TOOLS[p.tool].id, 0.95); ctx.restore(); }
    if (hall.chain[0] === p.id && hall.chain.length > 0) { // halay başı mendil sallar
      const w = sin(now / 130), hx = r + 9, hy = -r - 6; ctx.strokeStyle = COLORS[p.color].hex; ctx.lineWidth = 8; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(r * 0.7, -r * 0.3); ctx.lineTo(hx, hy); ctx.stroke(); ctx.lineCap = 'butt';
      ctx.beginPath(); ctx.moveTo(hx, hy); ctx.quadraticCurveTo(hx + 14 * w, hy - 22, hx + 26 * w, hy - 14); ctx.quadraticCurveTo(hx + 30 * w, hy + 4, hx + 14 * w, hy + 8); ctx.closePath(); ctx.fillStyle = '#d23c36'; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.stroke();
    }
    if (zoneAt(p.x, p.y) === CELLAR) { ctx.save(); ctx.translate(e.x < 0 ? -r - 4 : r + 4, 4); ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, -8, 6, PI, 0); ctx.stroke(); panel(ctx, -7, -8, 14, 18, '#ffd98a', { r: 3, line: 2.5 }); ctx.restore(); }
    ctx.restore();
  }

  paperBall(q) {
    const { ctx } = this, up = max(0, q.drop) * 240, r = BALL_R;
    if (q.drop > 1.1) return;
    ctx.save(); ctx.translate(q.x, q.y); oval(ctx, 0, r * 0.34, r, r * 0.9, `rgba(28,36,48,${0.22 * (1 - min(1, up / 400))})`);
    ctx.translate(0, -up); ctx.rotate(q.turn);
    ctx.fillStyle = '#fbfcfb'; ctx.strokeStyle = INK; ctx.lineWidth = 2.5; ctx.lineJoin = 'round';
    ctx.beginPath(); for (let i = 0; i < 14; i++) { const a = (i / 14) * TAU, k = r * (i % 2 ? 0.93 : 1.03); ctx.lineTo(cos(a) * k, sin(a) * k); } ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = '#b4c0bf'; ctx.lineWidth = 2;
    ctx.beginPath(); for (const [a, b, c, d, e, f] of [[-24, -8, -6, -14, 2, -28], [-6, -14, 8, 2, 27, -6], [8, 2, 0, 16, 10, 29], [0, 16, -14, 12, -27, 16], [-6, -14, -12, 0, -14, 12]]) { ctx.moveTo(a, b); ctx.lineTo(c, d); ctx.lineTo(e, f); } ctx.stroke();
    ctx.strokeStyle = 'rgba(75,43,160,.6)'; ctx.lineWidth = 3; ctx.strokeRect(-19, -2, 17, 9);
    ctx.restore(); ctx.lineJoin = 'miter';
  }

  // --- dolmuş ------------------------------------------------------------------------------------------

  dolmus(hall, now) {
    const { ctx } = this, q = hall.bus, [name, tone] = LINES[q.mode] ?? [q.mode.toLocaleUpperCase('tr'), STAMP], w = BUS.w, top = BUS.y - 78, foot = BUS.y + BUS.h - 14, moving = q.phase === 'come' || q.phase === 'go';
    if (!this.sees(q.x - 60, top - 60, w + 120, 330)) return;
    ctx.save(); ctx.translate(q.x, 0);
    ctx.fillStyle = 'rgba(28,30,36,.3)'; ctx.beginPath(); ctx.ellipse(w / 2, foot + 12, w / 2 + 10, 22, 0, 0, TAU); ctx.fill();
    ctx.translate(0, moving ? sin(now / 38) * 1.6 : sin(now / 60) * 0.7);
    ctx.drawImage(stamp(ctx, `dolmuş|${q.mode}`, w + 20, 200, (c) => vanBody(c, name, tone)), -6, top - 12, w + 20, 200);
    // Kapı: beklerken açık
    const dx = w - BUS.door, open = q.phase === 'wait' || q.phase === 'suck';
    panel(ctx, dx - 6, top + 20, 64, foot - top - 26, open ? '#1b1410' : '#e6dcc2', { line: 3.5 });
    if (open) { const g = ctx.createLinearGradient(0, top, 0, foot); g.addColorStop(0, 'rgba(255,206,110,.75)'); g.addColorStop(1, 'rgba(255,206,110,.12)'); ctx.fillStyle = g; ctx.fillRect(dx - 4, top + 22, 60, foot - top - 30); panel(ctx, dx - 20, top + 20, 15, foot - top - 26, '#e6dcc2'); panel(ctx, dx + 58, top + 20, 15, foot - top - 26, '#e6dcc2'); for (let i = 0; i < 2; i++) panel(ctx, dx - 4, foot - 22 + i * 9, 60, 8, '#5b6675', { line: 2 }); } else { panel(ctx, dx + 2, top + 28, 48, 42, '#bfe0ea', { r: 5 }); ctx.fillStyle = INK; ctx.fillRect(dx + 24.500, top + 22, 3, foot - top - 30); }
    // Binenler camdan bakar
    hall.players.filter((p) => p.aboard).forEach((p, i) => { const x = i < 5 ? 34 + i * 20 : 190 + (i - 5) * 26 + 72, y = top + 58 - (i % 2) * 5; ctx.save(); ctx.beginPath(); ctx.rect(0, top + 24, w, 45); ctx.clip(); ctx.fillStyle = COLORS[p.color].hex; ctx.beginPath(); ctx.arc(x, y, 13, 0, TAU); ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.stroke(); for (const k of [-4, 5]) { oval(ctx, x + k, y - 3, 3.500, 3.500, '#fff'); oval(ctx, x + k + 1, y - 3, 1.700, 1.700, INK); } ctx.restore(); });
    for (const x of [70, w - 74]) { oval(ctx, x, foot + 1, 25, 25, INK); oval(ctx, x, foot + 1, 13, 13, '#c3ccd1'); ctx.save(); ctx.translate(x, foot + 1); ctx.rotate(q.x / 25); ctx.fillStyle = '#5b6675'; ctx.fillRect(-11, -2.500, 22, 5); ctx.fillRect(-2.500, -11, 5, 22); ctx.restore(); }
    // Tepe tabelası: gidilen mod, beklerken kalan süre
    const left = q.phase === 'wait' ? ceil(q.left) : q.phase === 'come' ? BOARDING : 0, text = q.phase === 'wait' ? `${name}  ${left}` : name;
    ctx.drawImage(stamp(ctx, `tabela|${text}|${left < 6 && left > 0}`, 230, 46, (c) => { panel(c, 3, 3, 224, 40, '#14181c', { r: 7, line: 4 }); write(c, text, 115, 25, 31, left < 6 && left > 0 ? '#ff7a5c' : '#ffc65c', { gap: 2 }); }), w / 2 - 125, top - 46, 230, 46);
    if (q.phase === 'suck') { const [ex, ey] = hall.doorway(); ctx.strokeStyle = 'rgba(255,255,255,.8)'; ctx.lineWidth = 4; for (let i = 0; i < 7; i++) { const u = 1 - ((now / 420 + i / 7) % 1), a = i * 0.9 + now / 300; ctx.globalAlpha = 1 - u; ctx.beginPath(); ctx.arc(ex - q.x, ey - 60, 30 + u * 190, a, a + 1.1); ctx.stroke(); } ctx.globalAlpha = 1; }
    ctx.restore();
    if (moving && !calm.matches && Math.random() < 0.5) this.bits.push({ x: q.x + 4, y: foot - 4, vx: any(-90, -30), vy: any(-40, 0), r: any(5, 10), color: 'rgba(120,120,128,.6)', t: 0, life: any(0.4, 0.8) });
  }

  // --- ışık --------------------------------------------------------------------------------------------

  // Işık haritası küçük bir tuvale çizilir, resmin üstüne çarpılarak yayılır
  lights(now, hall, meId, sx, sy) {
    const { ctx, light, size: s } = this, deep = this.cam.z === CELLAR, plush = this.cam.z === SALON, amb = deep ? [30, 26, 42] : plush ? [212, 184, 172] : sky(hall.clock), lum = (amb[0] + amb[1] + amb[2]) / 765;
    const dark = deep ? 1 : max(0, min(1, (0.9 - lum) / 0.5));
    if (lum > 0.995) return;
    const D = 8, w = ceil(this.canvas.width / D) + 1, h = ceil(this.canvas.height / D) + 1, c = light.getContext('2d');
    if (light.width !== w || light.height !== h) { light.width = w; light.height = h; }
    this.glow ??= Object.fromEntries([['warm', '255,196,120'], ['white', '255,236,206'], ['cool', '170,205,235']].map(([id, rgb]) => { const g = store(128, 128), q = g.getContext('2d'), r = q.createRadialGradient(64, 64, 2, 64, 64, 64); r.addColorStop(0, `rgba(${rgb},1)`); r.addColorStop(0.35, `rgba(${rgb},.62)`); r.addColorStop(0.7, `rgba(${rgb},.18)`); r.addColorStop(1, `rgba(${rgb},0)`); q.fillStyle = r; q.fillRect(0, 0, 128, 128); return [id, g]; }));
    c.setTransform(1, 0, 0, 1, 0, 0); c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1;
    c.fillStyle = `rgb(${amb.map(round).join()})`; c.fillRect(0, 0, w, h);
    c.setTransform(s / D, 0, 0, s / D, this.x / D, this.y / D);
    c.globalCompositeOperation = 'lighter';
    const lamp = (x, y, r, a = 1, tone = 'warm', ry = r * 0.86) => { if (a > 0.02 && this.sees(x - r, y - ry, r * 2, ry * 2)) { c.globalAlpha = min(1, a); c.drawImage(this.glow[tone], x - r, y - ry, r * 2, ry * 2); } };
    const flick = 1 + sin(now / 90) * 0.03 + sin(now / 37) * 0.02;
    if (deep) {
      const a = cellAt(0, 0), b = cellAt(10, 5); lamp(a.x, a.y, 190, 0.9); lamp(b.x, b.y, 230, 0.8, 'cool');
      for (const p of hall.alive()) if (zoneAt(p.x, p.y) === CELLAR) lamp(p.x, p.y, (p.id === meId ? 400 : 230) * flick, 1); // herkes kendi feneriyle
    } else if (plush) { // avize, aplikler, masaların üstündeki lambalar
      lamp(POKER.x, SALON.y + 210, 640, 0.3 * flick, 'white', 420); for (const x of [2604, 2862, 3092, 3284, 3856]) lamp(x, SALON.y + 50, 150, 0.5 * flick);
      for (const [q, r] of [...CARD_TABLES.map((o) => [{ x: o.x, y: o.y + 34 }, 230]), [POKER, 330], [{ x: ROULETTE.x + 115, y: ROULETTE.y + 44 }, 240], [{ x: BARBUT.x + 125, y: BARBUT.y + 44 }, 240], [{ x: TRACK.x + 300, y: TRACK.y + 60 }, 400]]) lamp(q.x, q.y, r, 0.34, 'white', r * 0.7);
      lamp(SLOTS[1].x + 100, SLOTS[0].y, 330, 0.4, 'warm', 170); lamp(CASH.at.x, CASH.y, 190, 0.35); lamp(KITE.x + KITE.w / 2, KITE.y - 40, 330, 0.3, 'cool', 150);
    } else if (dark > 0) {
      for (const q of LAMPS) lamp(q.x, q.y - 60, 320, dark * 0.95);
      for (const [x, y, ww, hh] of GLOW) lamp(x + ww / 2, y + hh + 26, 110, dark * 0.5);
      lamp(KIOSK.x + KIOSK.w / 2, 200, 360, dark); lamp(PAINTER.x + 180, PAINTER.y + 90, 280, dark * 0.8, 'white'); lamp(PAINTER.x + PAINTER.w - 180, PAINTER.y + 90, 280, dark * 0.8, 'white'); lamp(BOARD.x + 135, BOARD.y - 30, 210, dark * 0.8, 'white');
      for (const x of [PITCH.x + 60, PITCH.x + PITCH.w / 2, PITCH.x + PITCH.w - 60]) lamp(x, PITCH.y + PITCH.h / 2, 470, dark * 0.62, 'white', 380);
      lamp(PLANE.x - 210, PLANE.y - 60, 260, dark * 0.7); lamp(HAN.door.x + 85, HAN.y + HAN.h + 40, 260, dark * 0.9 * (1 - this.open.han)); lamp(HAN.x + HAN.w + 40, HAN.side.y + 75, 200, dark * 0.8);
      for (const [x, y] of [[HAN.door.x + 85, HAN.y + HAN.h - HAN.front], [MUHTAR.door.x + 75, MUHTAR.y + MUHTAR.h - MUHTAR.front], [PAINTER.x + PAINTER.w / 2, PAINTER.y], [PITCH.x + PITCH.w / 2, PITCH.y - 60]]) lamp(x, y, 250, dark * 0.7, 'white', 90); // tabelalar
      for (const b of ROOMS) { const k = this.open[b.id] * dark; if (k > 0.03) { c.globalAlpha = k * 0.62; c.fillStyle = b === HAN ? '#ffc98a' : '#fff0d0'; c.fillRect(b.x, b.y, b.w, b.h); } }
      if (this.open.han > 0.03) { lamp(STAGE.x + STAGE.w / 2, STAGE.y + 50, 330, dark * this.open.han * 0.8 * flick); lamp(ARM.x + 46, ARM.y, 200, dark * this.open.han * 0.5); const k = dark * this.open.han; lamp(HEARTH.x + HEARTH.w / 2, HEARTH.y + 40, 280, k * 0.8 * (flick + sin(now / 61) * 0.04)); lamp(STAIRS.x + STAIRS.w / 2, STAIRS.y + 40, 190, k * 0.7); lamp(BAR.x + BAR.w / 2, BAR.y - 30, 200, k * 0.6); }
      lamp(-370, 1330, 300, dark * 0.75, 'white', 180);
      if (this.stands.list) for (const q of STANDS) lamp(q.x, q.y - 70, 270, dark * 0.9, 'white', 230);
      if (hall.bus) { lamp(hall.bus.x + BUS.w + 150, BUS.y + 70, 300, dark, 'white', 130); lamp(hall.bus.x + BUS.w / 2, BUS.y + 40, 300, dark * 0.7); }
      const me = hall.byId.get(meId); if (me?.alive) lamp(me.x, me.y, 190, dark * 0.35, 'white');
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalCompositeOperation = 'multiply'; ctx.drawImage(light, sx, sy, w * D, h * D);
    ctx.globalCompositeOperation = 'lighter'; ctx.setTransform(s, 0, 0, s, this.x + sx, this.y + sy);
    if (!deep && !plush && dark > 0) { // yanan camlar
      ctx.fillStyle = `rgba(255,168,58,${0.62 * dark})`;
      for (const q of GLOW) if (this.sees(...q)) ctx.fillRect(...q);
      for (const [id, list] of Object.entries(ROOF_GLOW)) { const k = 1 - this.open[id]; if (k > 0.5) for (const q of list) if (this.sees(...q)) ctx.fillRect(...q); }
      ctx.fillStyle = `rgba(255,214,130,${0.85 * dark})`; for (const q of LAMPS) if (this.sees(q.x - 20, q.y - 170, 40, 40) && !(this.open[roomAt(q.x, q.y - 130)?.id] > 0.5)) ctx.fillRect(q.x - 10, q.y - 158, 20, 26);
      if (hall.bus) { ctx.fillStyle = `rgba(255,190,90,${0.4 * dark})`; ctx.fillRect(hall.bus.x + 16, BUS.y - 56, 104, 48); }
    }
    ctx.globalCompositeOperation = 'source-over';
  }

  // --- yazılar -------------------------------------------------------------------------------------------

  // Bilek güreşi: kollar, denge çubuğu ve geri sayım
  wrestle(now, hall) {
    const { ctx } = this, m = hall.arm, [a, b] = m.seats.map((id) => hall.byId.get(id)), x = ARM.x + ARM.w / 2, y = ARM.y + 8;
    if (this.open.han < 0.4 || (!a && !b)) return;
    if (!a || !b) { this.tag('Rakip bekleniyor', x, y - 82); return; }
    ctx.save(); ctx.translate(x, y + 16); ctx.lineCap = 'round';
    const lean = m.pos * 1.05 + (m.phase === 'go' ? sin(now / 28) * 0.05 : 0), hx = sin(lean) * 46, hy = -cos(lean) * 46;
    for (const [p, side] of [[a, -1], [b, 1]]) for (const [tone, w] of [[INK, 19], [COLORS[p.color].hex, 13]]) { ctx.strokeStyle = tone; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(side * 56, -8); ctx.lineTo(side * 24, 4); ctx.lineTo(hx + side * 4, hy); ctx.stroke(); }
    ctx.lineCap = 'butt'; ctx.restore();
    if (m.phase === 'ready') this.pill(String(max(1, 3 - floor(m.t))), x, y - 84, 58); else if (m.phase === 'go' && m.t < 1) this.pill('BAS', x, y - 84, 50);
    const w = 190, gx = x - w / 2, gy = y - 128;
    panel(ctx, gx, gy, w, 20, PAPER, { r: 10 }); ctx.save(); ctx.beginPath(); ctx.roundRect(gx + 2, gy + 2, w - 4, 16, 8); ctx.clip(); const cut = gx + w * (0.5 + m.pos * 0.5); ctx.fillStyle = COLORS[a.color].hex; ctx.fillRect(gx, gy, cut - gx, 20); ctx.fillStyle = COLORS[b.color].hex; ctx.fillRect(cut, gy, gx + w - cut, 20); ctx.fillStyle = INK; ctx.fillRect(cut - 2, gy, 4, 20); ctx.restore();
  }
  pill(text, x, y, px) { const w = text.length * px * 0.55 + 34, h = px + 14; this.ctx.drawImage(stamp(this.ctx, `hap|${text}|${px}`, w, h, (c) => { panel(c, 3, 3, w - 6, h - 6, '#f8dc6b', { r: 12, line: 4 }); write(c, text, w / 2, h / 2 + 2, px, INK); }), x - w / 2, y - h / 2, w, h); }

  // Kamera uzaklaşsa da yazılar ekranda aynı boyda kalır; (x, y) ortası
  label(key, x, y, w, h, paint) { const { ctx, big } = this; ctx.save(); ctx.translate(x, y); ctx.scale(big, big); ctx.drawImage(stamp(ctx, key, w, h, paint), -w / 2, -h / 2, w, h); ctx.restore(); }

  name(p, mine, hall) {
    if (p.fly || !this.sees(p.x - 100, p.y - 70, 200, 90)) return;
    const text = mine ? `${p.seat >= 2 ? '▲' : '▼'} ${p.name}` : p.name, px = mine ? 22 : 19, w = text.length * px * 0.62 + 14, up = (BODY * p.size + 17 * this.big + this.hop(hall, p) + (hall.chain[0] === p.id ? 20 : 0)) * (p.seat >= 2 ? -1 : 1); // 21'de ad altta durur, kartları örtmez
    const put = (key, line, y, size, weight, wide) => this.label(key, p.x, y, wide, 30, (c) => {
      c.lineJoin = 'round'; c.lineWidth = 5; c.strokeStyle = PAPER; c.font = `${weight} ${size}px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.strokeText(line, wide / 2, 15); c.fillStyle = INK; c.fillText(line, wide / 2, 15);
    });
    const title = TITLES[p.title]?.name, below = up < 0; // unvan hep adın altındadır, başın üstündeyse ad yukarı kayar
    put(`ad|${text}|${mine}`, text, p.y - up - (title && !below ? 21 * this.big : 0), px, mine ? 800 : 600, w);
    if (title) put(`unvan|${title}`, title, p.y - up + (below ? 21 : -1) * this.big, 16, 600, title.length * 10 + 14);
  }
  tag(text, x, y) {
    const w = text.length * 9.5 + 24;
    this.label(`etiket|${text}`, x, y, w, 30, (c) => { panel(c, 1, 1, w - 2, 28, INK, { r: 14, line: 0 }); write(c, text, w / 2, 16, 20, PAPER); });
  }
  // "E" ile yapılacak iş
  key(o, now, me) {
    const { big } = this, w = o.text.length * 10.5 + 62, self = hypot(o.x - me.x, o.y - me.y) < 2, x = o.x, y = o.y + (self ? 41 + 21 * big : -53 - 21 * big) + sin(now / 260) * 3;
    this.label(`tuş|${o.text}`, x, y, w, 42, (c) => { panel(c, 2, 2, w - 4, 36, INK, { r: 18, line: 0 }); panel(c, 8, 7, 27, 26, PAPER, { r: 6, line: 0 }); write(c, 'E', 21.500, 21, 23, INK); write(c, o.text, 44, 21, 22, PAPER, { align: 'left' }); });
  }

  // Ekranın dışında kalanlar kenarda küçük bir topla gösterilir
  compass(hall, me, at) {
    if (hall.bus?.phase === 'go') return;
    const { ctx, big: k } = this, [x0, y0, x1, y1] = this.seen, m = 34 * k, marks = hall.alive().filter((p) => p !== me && zoneAt(p.x, p.y) === this.cam.z).map((p) => [p.x, p.y, COLORS[p.color].hex]);
    if (hall.bus && me?.alive && this.cam.z === TOWN) { const [x, y] = hall.doorway(); marks.push([x, y, '#f2c230', true]); }
    for (const [px, py, color, big] of marks) {
      if (px > x0 && px < x1 && py > y0 && py < y1) continue;
      const x = max(x0 + m, min(x1 - m, px)), y = max(y0 + 96 * k, min(y1 - m, py)), a = atan2(py - y, px - x), r = big ? 21 : 12;
      ctx.save(); ctx.translate(x, y); ctx.scale(k, k); ctx.rotate(a); shape(ctx, [[r + 13, 0], [r - 1, -9], [r - 1, 9]], INK); ctx.rotate(-a);
      ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.fillStyle = color; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = PAPER; ctx.stroke(); if (big) write(ctx, max(0, ceil(hall.bus.left)), 0, 1, 25, INK); ctx.restore();
    }
  }

  effects(dt) {
    const { ctx } = this;
    this.bits = this.bits.filter((q) => (q.t += dt) < q.life);
    for (const q of this.bits) {
      const k = exp(-dt * (q.heart ? 1 : 4)); q.vx *= k; q.vy = q.vy * k + (q.square ? 520 * dt : 0); q.x += q.vx * dt; q.y += q.vy * dt;
      const s = 1 - q.t / q.life; ctx.globalAlpha = min(1, s * 2); ctx.fillStyle = q.color;
      if (q.heart) { const { x, y, r } = q; ctx.beginPath(); ctx.moveTo(x, y + r); ctx.bezierCurveTo(x - r * 1.8, y - r * 0.2, x - r * 0.8, y - r * 1.4, x, y - r * 0.4); ctx.bezierCurveTo(x + r * 0.8, y - r * 1.4, x + r * 1.8, y - r * 0.2, x, y + r); ctx.fill(); } else if (q.square) { ctx.save(); ctx.translate(q.x, q.y); ctx.rotate(q.spin * q.t); ctx.fillRect(-q.r, -q.r * 0.7, q.r * 2, q.r * 1.4); ctx.restore(); } else { ctx.beginPath(); ctx.arc(q.x, q.y, q.r * s, 0, TAU); ctx.fill(); }
    }
    ctx.globalAlpha = 1;
    this.notes = this.notes.filter((q) => (q.t += dt) < q.life);
    for (const q of this.notes) {
      const u = q.t / q.life, w = q.text.length * q.px * 0.6 + 30, hh = q.px + 16, s = q.t < 0.12 ? 1.7 - (q.t / 0.12) * 0.7 : 1;
      if (!this.sees(q.x - w, q.y - 60, w * 2, 120)) continue;
      ctx.save(); ctx.globalAlpha = min(1, (1 - u) * 3); ctx.translate(q.x, q.y - u * 26); ctx.rotate(-0.05); ctx.scale(s, s);
      ctx.drawImage(stamp(ctx, `damga|${q.text}|${q.color}|${q.px}`, w, hh, (c) => { panel(c, 3, 3, w - 6, hh - 6, 'rgba(247,249,248,.95)', { r: 4, line: 3.5, stroke: q.color }); write(c, q.text, w / 2, hh / 2 + 1, q.px, q.color, { gap: 0.6 }); }), -w / 2, -hh / 2, w, hh);
      ctx.restore();
    }
  }

  // Konuşma balonları: oyuncunun, memurun ya da masadakilerin üstünde
  talk(dt, hall, at) {
    const { ctx } = this;
    if ((this.gossip -= dt) < 0) {
      this.gossip = any(6, 12);
      const near = ['guests', 'garden', 'bench', 'stand', 'wheel', 'dice', 'race', 'lounge', 'regulars'].flatMap((id) => this.gangs[id].c.fans.map((f) => ({ who: `${id}${f.i}`, f }))).filter(({ who, f }) => !['wheel0', 'dice0', 'race0'].includes(who) && zoneAt(f.x, f.y) === this.cam.z && hypot(f.x - at.x, f.y - at.y) < 620 && !this.hush(f.x, f.y));
      if (near.length) { const { who } = near[floor(any(0, near.length))], lines = this.cam.z === SALON ? HOPES : MUTTER; this.bubble(who, lines[floor(any(0, lines.length))]); }
    }
    const spot = (who) => { if (typeof who === 'number') { const p = hall.byId.get(who); return p?.alive ? p : null; } if (who[0] === 'm') return hall.clerks[+who[1]]; const g = this.gangs[who.replace(/\d+$/, '')]; return g?.c.fans[+/\d+$/.exec(who)[0]]; };
    this.bubbles = this.bubbles.filter((b) => (b.t += dt) < b.life && spot(b.who));
    for (const b of this.bubbles) {
      const p = spot(b.who), px = 22, { big } = this;
      if (this.hush(p.x, p.y) || zoneAt(p.x, p.y) !== this.cam.z || !this.sees(p.x - 200, p.y - 120, 400, 160)) continue;
      ctx.font = `700 ${px}px ${TYPE}`;
      b.rows ??= this.rows(b.text);
      const w = max(...b.rows.map((q) => ctx.measureText(q).width)) + 30, more = (b.rows.length - 1) * 24, hh = 56 + more, k = big * min(1, b.t / 0.12, (b.life - b.t) / 0.2);
      ctx.save(); ctx.translate(max(this.seen[0] + (w * big) / 2, min(this.seen[2] - (w * big) / 2, p.x)), max(this.seen[1] + (30 + more) * big, p.y - 60 - 28 * big)); ctx.scale(k, k);
      ctx.drawImage(stamp(ctx, `balon|${b.text}`, w, hh, (c) => {
        c.beginPath(); c.roundRect(2, 2, w - 4, 38 + more, 12); c.fillStyle = '#fff'; c.fill(); c.lineWidth = 3; c.strokeStyle = INK; c.stroke();
        const m = w / 2, foot = 38 + more; c.beginPath(); c.moveTo(m - 9, foot); c.lineTo(m, foot + 15); c.lineTo(m + 9, foot); c.fill(); c.stroke(); c.fillRect(m - 8, foot - 4, 16, 5);
        b.rows.forEach((q, i) => write(c, q, m, 22 + i * 24, px, INK, { weight: 700, font: TYPE }));
      }), -w / 2, 28 - hh, w, hh);
      ctx.restore();
    }
  }
}
const ANCHOR = { ağaç: [95, 205], lamba: [30, 182], kule: [90, 392], pano: [155, 184], simit: [105, 200], kuyu: [80, 150], korkuluk: [60, 158], fıçı: [35, 44], kutu: [35, 100], direk: [15, 150], yedek: [6, 180], palmiye: [65, 160], avize: [190, 0] };
