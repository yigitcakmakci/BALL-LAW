// Parti oyunlarının ortak masası: oyuncular, saat, girdiler, yasalar ve etkiler. Her oyun bunu genişletir (public/kalabalik/game.js gibi).
// Sunucuda tam çalışır; tarayıcı yalnızca kendi adımını (glide) önceden oynatır.
import { dice } from '../durak/road.js';
const { max, min, hypot, atan2, round, cos, sin, PI } = Math;

export const TICK = 1 / 60;
export const A = 32, B = 64, C = 128, KEYS = 0xfffff, PRESS = A | B | C; // girdinin tuş bitleri: Boşluk, E, fare
const FULL = 4096, CHAIN = 3, DELAY = 0.35, REST = 2.2; // yasa zinciri, halkalar arası, aynı kartın aynı kişiyi yeniden yakalaması (sn)

// Girdi tek sayıdır: yön (0 durur, 1-16), tuşlar ve nişan açısı
export const packKeys = ({ x = 0, y = 0, a = 0, act = 0 }) => (x * x + y * y < 0.04 ? 0 : 1 + ((round(atan2(y, x) / (PI / 8)) + 16) % 16)) | act | ((((round((a / (2 * PI)) * FULL) % FULL) + FULL) % FULL) << 8);
export function openKeys(n) {
  const d = n & 31, on = d && d < 17, w = ((d - 1) * PI) / 8, a = ((n >> 8) / FULL) * 2 * PI;
  return { x: on ? cos(w) : 0, y: on ? sin(w) : 0, a: a > PI ? a - 2 * PI : a, act: n & PRESS };
}
export const clamp = (v, lo, hi) => max(lo, min(hi, v));
export const REVERSE = 'ters'; // tarayıcının da bilmesi gereken etki: yön ters döner

export class Table {
  events = []; falls = []; order = []; queue = []; tick = 0; over = null; coda = null; minds = new Map(); depth = 0;

  // crew: { id, name, color, bot, team }, rules: yürürlükteki yasalar, power: son turda etkiler uzar, start: sayımın süresi (sn), keep: turdan tura taşınan
  constructor({ crew, rules = [], seed = 1, power = 1, start = 0, round: no = 1, final = false, keep = {}, map = null }) {
    Object.assign(this, { rules, power, no, final, keep, map, rng: dice(seed), t: -start });
    this.players = crew.map((c, i) => ({ ...c, i, alive: true, score: 0, fx: {}, rest: {}, keys: 0, act: 0, input: openKeys(0), tally: {} }));
    this.byId = new Map(this.players.map((p) => [p.id, p]));
  }

  get ended() { return !!(this.over || this.coda); } // sonuç belli: bundan sonra vuruş, puan, yasa sayılmaz
  any(list) { return list[Math.floor(this.rng() * list.length)]; }
  say(type, more = {}) { this.events.push({ type, ...more }); }
  count(p, key, n = 1) { if (!this.coda?.over) p.tally[key] = (p.tally[key] ?? 0) + n; }
  press(id, k) { const p = this.byId.get(id); if (p) p.keys = k; }
  setInput(id) { const p = this.byId.get(id); if (p) p.keys = 0; } // bağlantısı kopan
  punish(id) { const p = this.byId.get(id); if (p && !this.ended) p.fx.ters = 3; } // ihbar cezası
  act() {} // oyuncunun tuş dışı işleri: tıklama, çizgi, vuruş

  step() {
    this.tick++; this.t += TICK;
    if (this.over || this.t < 0) return;
    for (const p of this.players) {
      const was = p.act; p.input = openKeys(this.coda ? 0 : p.keys); p.act = p.input.act; p.hit = p.act & ~was; // hit: bu adımda yeni basılan tuşlar
      for (const k in p.fx) if (p.fx[k] > 0) p.fx[k] = max(0, p.fx[k] - TICK);
    }
    if (this.coda) return this.hush();
    this.play();
    this.settle();
  }

  // --- yasalar ---

  fire(who, p, wait = REST) {
    if (!p || this.ended || this.depth >= CHAIN || (p.rest[who] ?? -9) > this.t) return;
    const found = this.rules.filter((r) => r.who === who); if (!found.length) return;
    p.rest[who] = this.t + wait;
    for (const rule of found) this.queue.push({ at: this.t + (this.depth ? DELAY : 0), rule, p, depth: this.depth });
  }
  settle() {
    if (!this.queue.length) return;
    const due = this.queue.filter((q) => q.at <= this.t); this.queue = this.queue.filter((q) => q.at > this.t);
    for (const { rule, p, depth } of due) {
      if (this.ended || !this.can(p)) continue;
      this.depth = depth + 1; this.say('law', { rule: rule.id, id: p.id, what: rule.what, depth: this.depth, ...this.at(p) }); this[`do_${rule.what}`]?.(p, this.power, rule); this.depth = 0;
    }
  }
  can(p) { return p.alive; }
  at(p) { return { x: round(p.x ?? 0), y: round(p.y ?? 0) }; }
  // Çok oyunun ortak etkileri
  do_ters(p, k) { p.fx.ters = 3 * k; }
  do_hizli(p, k) { p.fx.hizli = 4 * k; p.fx.yavas = 0; }
  do_yavas(p, k) { p.fx.yavas = 4 * k; p.fx.hizli = 0; }
  do_don(p, k) { p.fx.don = 1.6 * k; }
  do_kay(p, k) { p.fx.kay = 5 * k; }
  do_dev(p, k) { p.fx.dev = 6 * k; p.fx.cuce = 0; }
  do_cuce(p, k) { p.fx.cuce = 6 * k; p.fx.dev = 0; }
  do_puan(p) { p.score += 1; this.say('puan', { id: p.id, n: 1, ...this.at(p) }); }
  do_ver(p) { // en geridekine puan verir
    const q = this.players.filter((o) => o !== p).sort((a, b) => a.score - b.score)[0]; if (!q || p.score < 1) return;
    p.score -= 1; q.score += 1; this.say('puan', { id: q.id, n: 1, ...this.at(q) }); this.say('puan', { id: p.id, n: -1, ...this.at(p) });
  }

  // Turu bitiren an: done sonucu finish ile hemen yazar, açıklanması sec saniye bekler; sahne o arada after ile sürer. id: kameranın bakacağı kişi
  last(sec, id, done) {
    if (this.ended) return;
    this.coda = { id: id ?? null, at: this.t, until: this.t + sec }; this.say('bitis', { id: this.coda.id }); done();
    Object.assign(this.coda, { over: this.over, kept: this.players.map((p) => p.score) }); this.over = null; this.queue = [];
  }
  hush() { const { coda } = this; this.after(); this.players.forEach((p, i) => { p.score = coda.kept[i]; }); if (this.t >= coda.until) { this.over = coda.over; this.say('son'); } }
  after() {} // son anda gövdelerin durulması, oyuna göre

  // Turu bitirir. Sıralama: rank(p) büyükten küçüğe; yasayı sonuncu yazar, writer verilirse o
  finish(rank = (p) => p.score, writer = null, more = () => ({})) {
    const rows = [...this.players].sort((a, b) => rank(b) - rank(a) || a.i - b.i).map((p) => ({ id: p.id, points: p.score, ...more(p) }));
    this.over = { rows, writer }; if (!this.coda) this.say('son');
  }
  news() { return this.events.splice(0); }
  hears() { return true; } // bu olayı bu oyuncu görür mü
  info() { return {}; } // odanın bilgisiyle giden, oyuncuya göre değişebilen parça
}

// Yürüyen gövde: aynı adım hem sunucuda hem tarayıcıda işler. walls: dikdörtgenler {x, y, w, h}, field: {w, h}
export function glide(b, input, dt, { speed, walls = [], field, r = 16, grip = 14 }) {
  const { fx } = b, still = fx.don > 0 ? 0 : 1, turn = fx.ters > 0 ? -1 : 1, v = speed * (fx.hizli > 0 ? 1.55 : 1) * (fx.yavas > 0 ? 0.55 : 1) * still, k = min(1, dt * (fx.kay > 0 ? 1.7 : grip));
  b.vx += (input.x * turn * v - b.vx) * k; b.vy += (input.y * turn * v - b.vy) * k;
  if (!still) b.vx = b.vy = 0;
  b.x = clamp(b.x + b.vx * dt, r, field.w - r); b.y = clamp(b.y + b.vy * dt, r, field.h - r);
  for (const w of walls) push(b, w, r);
}
// Gövdeyi duvarın dışına iter
export function push(b, w, r) {
  const x = clamp(b.x, w.x, w.x + w.w), y = clamp(b.y, w.y, w.y + w.h), dx = b.x - x, dy = b.y - y, d = hypot(dx, dy);
  if (d >= r) return false;
  if (d > 0.01) { b.x = x + (dx / d) * r; b.y = y + (dy / d) * r; return true; }
  const out = [[b.x - w.x + r, -1, 0], [w.x + w.w - b.x + r, 1, 0], [b.y - w.y + r, 0, -1], [w.y + w.h - b.y + r, 0, 1]].sort((p, q) => p[0] - q[0])[0];
  b.x += out[1] * out[0]; b.y += out[2] * out[0]; return true;
}
