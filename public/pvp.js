// PvP Arena'nın ortak kuralları: silahlar, kartlar, ekonomi, hareket ve atış.
// advance() ve fly() hem sunucuda hem tarayıcıda çalışır. Oyuncu kendi hareketini ve atışını ping beklemeden
// görür; bunun için iki tarafın aynı girdiyle aynı sonucu üretmesi gerekir. Süreler bu yüzden adım sayısıdır.
import { clear, pushOut, ray } from './maps.js';

export const TPS = 60;
export const STEP = 1 / TPS;
export const ticks = (seconds) => Math.round(seconds * TPS);

export const TEAMS = ['İktidar', 'Muhalefet'];
export const WIN_ROUNDS = 6;
export const BODY_R = 24;
export const VISION = 1000;

// --- ekonomi ---------------------------------------------------------------------

export const MONEY = { start: 800, max: 9000, kill: 300, win: 2200, loss: 1400, streak: 400, lossMax: 2600, law: 300 };
export const POINT = 500; // rüşvet, tahmin ve davada 1 puanın karşılığı

// every: atışlar arası saniye, spread: dururken sapma (radyan), move: koşarken eklenen, bloom: seri atışta eklenen en çok
export const GUNS = {
  pistol: { name: 'Tabanca', price: 0, damage: 24, every: 0.2, mag: 12, reload: 1.2, spread: 0.015, move: 0.05, heat: 16, bloom: 0.07, speed: 2300, range: 900, pellets: 1, weight: 1, length: 20 },
  smg: { name: 'Hafif makineli', price: 1300, damage: 15, every: 0.075, mag: 30, reload: 1.7, spread: 0.04, move: 0.03, heat: 9, bloom: 0.09, speed: 2200, range: 750, pellets: 1, weight: 1, length: 26, hint: 'çok hızlı, yakında güçlü' },
  shotgun: { name: 'Pompalı', price: 1400, damage: 12, every: 0.8, mag: 6, reload: 2.2, spread: 0.15, move: 0.02, heat: 0, bloom: 0, speed: 2000, range: 430, pellets: 8, weight: 0.96, length: 28, hint: 'dibine gireni bitirir' },
  rifle: { name: 'Tüfek', price: 2900, damage: 26, every: 0.115, mag: 25, reload: 2, spread: 0.012, move: 0.09, heat: 13, bloom: 0.1, speed: 2600, range: 1150, pellets: 1, weight: 0.93, length: 34, hint: 'her mesafede iyi, koşarken sapar' },
  sniper: { name: 'Keskin nişancı', price: 4200, damage: 110, every: 1.2, mag: 5, reload: 2.8, spread: 0, move: 0.16, heat: 0, bloom: 0, speed: 3400, range: 1700, pellets: 1, weight: 0.85, length: 46, hint: 'zırhsızı tek mermide eler, dururken isabetli' },
};
export const GUN_IDS = Object.keys(GUNS); // ağda sıra numarasıyla gider

export const GEAR = {
  armor: { name: 'Zırh', price: 600, hint: 'gelen hasarın yarısını emer' },
  frag: { name: 'El bombası', price: 300, hint: 'duvarın arkasına at' },
  smoke: { name: 'Sis', price: 200, hint: '9 saniye görüşü keser' },
  flash: { name: 'Flaş', price: 200, hint: 'ona bakan herkes kör olur' },
};
export const NADES = ['frag', 'smoke', 'flash'];
export const ARMOR = 50;
export const FRAG_R = 230;
export const LAW_BOMB_R = 175;
export const SMOKE_R = 150;

// --- kartlar ---------------------------------------------------------------------

export const PVP_WHO = {
  reload: { text: 'Şarjör değiştiren', hint: 'her değiştirişte' },
  shot: { text: 'Vurulan', hint: 'saniyede en çok bir kez' },
  hitter: { text: 'Birini vuran', hint: 'saniyede en çok bir kez' },
  kill: { text: 'Birini eleyen', hint: 'son vuran sayılır' },
  dash: { text: 'Atılan', hint: 'her atılışta' },
  still: { text: '3 saniye duran', hint: 'durdukça tekrarlar' },
  thrower: { text: 'Bomba atan', hint: 'sis ve flaş da sayılır' },
  hurt: { text: 'Canı azalan', hint: '35 canın altına düşünce' },
  rich: { text: 'Parası en çok olan', hint: '7 saniyede bir' },
  alone: { text: 'Takımında tek kalan', hint: '6 saniyede bir' },
  blasted: { text: 'Patlamaya yakalanan', hint: 'bomba kimin olursa olsun' },
  swapped: { text: 'Yer değiştiren', hint: 'yer değişen iki kişi de', needs: 'swap' },
};

export const PVP_WHAT = {
  grow: { text: 'büyür', hint: 'kolay vurulur ama canı artar', shout: 'BÜYÜDÜ' },
  shrink: { text: 'küçülüp hızlanır', hint: 'ama daha az hasar verir', shout: 'KÜÇÜLDÜ' },
  swap: { text: 'en yakındakiyle yer değiştirir', hint: 'dost düşman fark etmez', shout: 'YER DEĞİŞTİ' },
  arms: { text: 'en yakındakiyle silah değiştirir', hint: 'şarjördeki mermiler dahil', shout: 'SİLAH DEĞİŞTİ' },
  bomb: { text: 'bomba bırakır', hint: 'bir buçuk saniyede patlar, herkesi vurur', shout: 'BOMBA' },
  smoke: { text: 'olduğu yere sis bırakır', hint: '6 saniye', shout: 'SİS' },
  reverse: { text: 'ters kontrolle oynar', hint: '3 saniye', shout: 'TERS DÖNDÜ' },
  jam: { text: 'silahını tutukluk yaptırır', hint: '2 saniye ateş edemez', shout: 'TUTUKLUK' },
  reveal: { text: 'yerini herkese belli eder', hint: '4 saniye, duvarın arkasından da görünür', shout: 'İFŞA' },
  hide: { text: 'görünmez olur', hint: '4 saniye, yalnızca gözleri kalır', shout: 'KAYBOLDU' },
  decoy: { text: 'sahte kopyasını çıkarır', hint: 'kopya 6 saniye dolaşır', shout: 'KOPYALANDI' },
  shield: { text: 'mermileri geri yansıtır', hint: '3 saniye', shout: 'KALKAN' },
  bounce: { text: 'mermilerini duvardan sektirir', hint: '7 saniye', shout: 'SEKİYOR' },
};

// Durum bayrakları: ilk altısı shared.js ile aynıdır
export const F_JAM = 64;
export const F_REVEAL = 128;
export const F_BOUNCE = 256;
export const F_RELOAD = 512;

// --- alan daralması --------------------------------------------------------------

export const ZONE_START = 50;
export const ZONE_END = 80;
// Mürekkep haritayı kenarlardan basar; dışında kalan can kaybeder
export function zoneRadius(t, map) {
  const full = Math.hypot(map.w, map.h) / 2;
  if (t < ZONE_START) return full;
  return Math.max(0, full * 0.85 * (1 - (t - ZONE_START) / (ZONE_END - ZONE_START)));
}

// --- hareket ve silah --------------------------------------------------------------

const SPEED = 255;
const GRIP = 13; // istenen hıza bu hızla yaklaşır
const DASH_SPEED = 850;
export const DASH_COOL = ticks(2.5);
const DASH_TIME = ticks(0.17);
export const DASH_HIT = ticks(0.24); // atılış bu süre içinde çarparsa vurur

export const B_FIRE = 1, B_RELOAD = 2, B_DASH = 4, B_SWITCH = 8, B_FRAG = 16, B_SMOKE = 32, B_FLASH = 64;
export const angleOf = (aim) => (aim / 65536) * Math.PI * 2;
export const aimOf = (angle) => ((Math.round((angle / (Math.PI * 2)) * 65536) % 65536) + 65536) % 65536;

export const radiusOf = (b) => BODY_R * b.size;

// Bir girdi adımı. cmd: { n: adım numarası, x, y: yön (-1..1), aim: 0..65535, bits }.
// b'yi değiştirir, olanları { shot, reload, dash } olarak bildirir.
export function advance(b, cmd, map) {
  const did = { shot: false, reload: false, dash: false };
  const a = angleOf(cmd.aim), flip = b.reverse > 0 ? -1 : 1;
  b.aim = cmd.aim;

  // Silah
  if (b.cool > 0) b.cool--;
  if (b.heat > 0) b.heat--;
  if (cmd.bits & B_SWITCH && b.guns[1 - b.slot]) { b.slot = 1 - b.slot; b.reload = 0; b.heat = 0; b.cool = ticks(0.3); }
  const id = b.guns[b.slot], gun = GUNS[id];
  if (b.reload > 0) {
    if (--b.reload === 0) b.ammo[b.slot] = gun.mag;
  } else if ((cmd.bits & B_RELOAD && b.ammo[b.slot] < gun.mag) || (b.ammo[b.slot] <= 0 && b.cool <= 0)) {
    b.reload = ticks(gun.reload);
    did.reload = true;
  } else if (cmd.bits & B_FIRE && b.cool <= 0 && b.jam <= 0) {
    b.ammo[b.slot]--;
    b.cool = ticks(gun.every);
    did.shot = true; // sapma, ısınmadan önceki değerle hesaplansın diye heat, pellets() içinde artar
  }

  // Hareket
  const speed = SPEED * gun.weight * (b.boost > 0 ? 1.3 : 1) * (b.size > 1.1 ? 0.9 : 1);
  const x = cmd.x * flip, y = cmd.y * flip;
  if (cmd.bits & B_DASH && b.dashCd <= 0) {
    const l = Math.hypot(x, y);
    b.dashCd = DASH_COOL;
    b.dashT = DASH_HIT;
    b.vx = (l > 0.1 ? x / l : Math.cos(a)) * DASH_SPEED;
    b.vy = (l > 0.1 ? y / l : Math.sin(a)) * DASH_SPEED;
    did.dash = true;
  }
  if (b.dashT <= DASH_HIT - DASH_TIME) {
    const k = 1 - Math.exp(-(b.slide > 0 ? 3 : GRIP) * STEP);
    b.vx += (x * speed - b.vx) * k;
    b.vy += (y * speed - b.vy) * k;
  }
  b.x += b.vx * STEP;
  b.y += b.vy * STEP;
  const wall = pushOut(map, b, radiusOf(b));
  if (wall) {
    const l = Math.hypot(wall.x, wall.y) || 1, nx = wall.x / l, ny = wall.y / l, into = b.vx * nx + b.vy * ny;
    if (into < 0) { b.vx -= into * nx; b.vy -= into * ny; }
  }
  for (const key of ['dashCd', 'dashT', 'slide']) if (b[key] > 0) b[key]--;
  return did;
}

// Ateşlenen mermilerin açıları. Sapma rastgele görünür ama adım numarasından hesaplanır, iki tarafta aynıdır.
export function pellets(b, n) {
  const gun = GUNS[b.guns[b.slot]], base = angleOf(b.aim);
  const run = Math.min(1, Math.hypot(b.vx, b.vy) / SPEED);
  const wide = spreadOf(gun, run, b.heat);
  b.heat = Math.min(100, b.heat + gun.heat);
  return Array.from({ length: gun.pellets }, (_, i) => base + noise(n, b.id, i) * wide);
}

export const spreadOf = (gun, run, heat) => gun.spread + gun.move * run * run + (gun.bloom * heat) / 100;

function noise(n, id, i) {
  let h = Math.imul(n ^ Math.imul(id, 7919) ^ Math.imul(i, 104729), 0x9e3779b1);
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b);
  return ((h ^ (h >>> 13)) >>> 0) / 2 ** 31 - 1;
}

// Namlu ucu. Silah duvara dayalıysa mermi duvarın öbür yanından çıkmasın diye null döner.
export function muzzle(b, angle, map) {
  const d = radiusOf(b) + 10, x = b.x + Math.cos(angle) * d, y = b.y + Math.sin(angle) * d;
  return clear(map, b.x, b.y, x, y) ? { x, y } : null;
}

export function makeBullet(b, angle, map) {
  const from = muzzle(b, angle, map);
  if (!from) return null;
  const id = b.guns[b.slot], gun = GUNS[id];
  return { ...from, dx: Math.cos(angle), dy: Math.sin(angle), gun: id, speed: gun.speed, left: gun.range, gone: 0, bounces: b.bounce > 0 ? 3 : 0, dead: false };
}

// Mermiyi bir adım ilerletir, gittiği yolu döndürür. Duvarda söner ya da seker.
export function fly(q, map) {
  const want = Math.min(q.speed * STEP, q.left);
  const d = ray(map, q.x, q.y, q.dx, q.dy, want), side = ray.side;
  q.x += q.dx * d; q.y += q.dy * d;
  q.left -= d; q.gone += d;
  if (side) {
    if (q.bounces > 0) {
      q.bounces--;
      q.x -= q.dx * 0.01; q.y -= q.dy * 0.01; // duvarın içinde başlamasın
      if (side === 'x') q.dx = -q.dx; else q.dy = -q.dy;
      q.left = Math.max(q.left, 500);
    } else q.dead = true;
  } else if (q.left <= 0) q.dead = true;
  return d;
}
