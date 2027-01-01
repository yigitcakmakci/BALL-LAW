// Yasanın mührü: biri düşünce yazanın rengiyle SUMO'nun zeminine basılır ve tur boyunca orada kalır.
// Öteki oyunlarda yalnızca yazan kendi yasasına yakalanınca ekranın tepesine iner.
import { h } from './dom.js';
import { lawName } from './modes.js';
import { COLORS } from './shared.js';
import { store } from './vault.js';

const { PI, max, min, random, round, hypot } = Math;
const FONT = '"Barlow Condensed", "Arial Narrow", sans-serif', RED = '#c3212f', DROP = 0.13; // inişi (sn)
const upper = (s) => s.toLocaleUpperCase('tr');
// Açık renkler krem zeminde de okunsun
const dark = (hex) => `rgb(${[1, 3, 5].map((i) => round(parseInt(hex.slice(i, i + 2), 16) * 0.72 + [28, 36, 48][(i - 1) / 2] * 0.28)).join()})`;

// Mührün resmi: çift çerçeve, içinde bir ya da iki satır, mürekkebin tutmadığı yerler
function carve({ text, sub, color, size }) {
  const probe = store(1, 1).getContext('2d'); probe.font = `800 ${size}px ${FONT}`;
  let px = size; while (probe.measureText(text).width > 430 && px > 22) probe.font = `800 ${--px}px ${FONT}`;
  const small = round(px * 0.5), w = max(probe.measureText(text).width, 90) + px * 1.1, H = px * 1.35 + (sub ? small * 1.1 : 0), sheet = store(round(w * 2), round(H * 2)), c = sheet.getContext('2d');
  c.scale(2, 2); c.strokeStyle = c.fillStyle = color; c.textAlign = 'center'; c.textBaseline = 'middle';
  c.lineWidth = px * 0.1; c.strokeRect(px * 0.1, px * 0.1, w - px * 0.2, H - px * 0.2); c.lineWidth = 1.5; c.strokeRect(px * 0.24, px * 0.24, w - px * 0.48, H - px * 0.48);
  if (sub) { c.font = `800 ${small}px ${FONT}`; c.fillText(sub, w / 2, px * 0.28 + small * 0.62); }
  c.font = `800 ${px}px ${FONT}`; c.fillText(text, w / 2, H - px * 0.66);
  c.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < w * 0.9; i++) { c.globalAlpha = 0.25 + random() * 0.6; c.beginPath(); c.arc(random() * w, random() * H, random() * random() * 2.6, 0, PI * 2); c.fill(); }
  return { sheet, w, h: H };
}

// Zemindeki mühürler. Inerken üstte çizilir, değince mürekkebe geçer
export class Seals {
  list = [];
  // (x, y): düşülen yer, margin(x, y): boşluğa uzaklık
  add(rule, own, x, y, margin) {
    const seal = own ? { text: 'KENDİ YASASI', sub: upper(rule.ownerName), color: RED, size: 58 } : { text: upper(lawName(rule)), sub: rule.title ? upper(rule.ownerName) : '', color: dark(COLORS[rule.ownerColor].hex), size: 40 };
    const cut = carve(seal), [X, Y] = groundFor(x, y, margin, min(330, cut.w / 2 + 70));
    this.list.push({ ...cut, x: X, y: Y, tilt: (random() - 0.5) * 0.5, t: 0, own });
  }
  // onLand(own): değdiği an
  draw(ctx, ink, dt, still, onLand) {
    this.list = this.list.filter((q) => {
      q.t += dt; const k = still ? 1 : min(1, q.t / DROP), done = k === 1;
      this.print(done ? ink : ctx, q, 1 + (1 - k) ** 2 * 1.5, done ? 0.78 : k); if (done) onLand(q);
      return !done;
    });
  }
  print(c, { sheet, w, h: H, x, y, tilt }, s, a) { c.save(); c.globalAlpha = a; c.translate(x, y); c.rotate(tilt); c.scale(s, s); c.drawImage(sheet, -w / 2, -H / 2, w, H); c.restore(); }
}
// Mührün yeri: düşülen yerden ortaya doğru, zeminin yettiği ilk nokta
export function groundFor(x, y, margin, need) {
  const d = hypot(x, y) || 1; let best = [0, 0], room = -1;
  for (let s = 0; s <= d; s += 20) { const p = [x - (x / d) * s, y - (y / d) * s], m = margin(...p); if (m > room) { room = m; best = p; } if (m >= need) return p; }
  return best;
}

// Yazanın başına iş açan etkiler. Yararlı bir yasa kimseyi rezil etmez
const SORE = new Set(('reverse ice jam reveal bagir sapka renk kuyruk don donar ters unut ver yavas kay kayar firlat savrul firlar lastik iner fren takilir far belli kart isin forma uyku kale '
  + 'agir su ceza kor geri gulle titrer ayna harf kisa sarsinti atla birak ruzgar revolt desert alms gate lame stray').split(' '));
const MUTE = new Set(['kalabalik']); // yakalananın yeri sırdır

// Öteki oyunlar: kendi yasasına yakalanan herkese gösterilir. Aynı yasa aynı kişi için turda bir kez iner.
// Silahlı oyunlarda yakalandığını başkasının bilmesi yerini söyler: orada yalnızca kendi ekranında
export function createSeal(app) {
  let told = new Set(), turn = null, busy = 0;
  return (id, who) => {
    const room = app.room(), rule = room?.rules.find((r) => r.id === id);
    if (!rule || who == null || rule.owner !== who || !SORE.has(rule.what) || MUTE.has(room.mode) || (room.pvp && who !== app.me()?.id)) return;
    const key = `${room.round}/${room.mode}`, mark = `${id}/${who}`, now = performance.now();
    if (turn !== key) { turn = key; told = new Set(); }
    if (told.has(mark) || now < busy) return;
    told.add(mark); busy = now + 2600;
    document.querySelector('.muhur')?.remove();
    const el = h('div', { class: 'muhur', role: 'status' }, h('span', {}, app.nameOf(who)), h('b', {}, 'Kendi yasası'));
    document.body.append(el); setTimeout(() => el.remove(), 1700);
    app.land();
  };
}
