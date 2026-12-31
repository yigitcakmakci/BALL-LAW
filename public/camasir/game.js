// KİRLİ ÇAMAŞIR: herkes aynı resme birer çizgi ekler, biri ne çizildiğini bilmez. Sonra oylanır; yakalanan yalancı kelimeyi bilirse yırtar.
// Kelime ve yalancı yalnızca bilmesi gerekene gider (info).
import { TICK, Table, clamp } from '../parti/table.js';
import { CATS, SPELL, WORDS, strokes } from './words.js';
import { BARE, GAP, GUESS, INKPOT, LEAST, PAPER, PAY, PH, READ, ROUNDS, SHOW, STEP, TURN, VOTE, laps, warp } from './rules.js';
const { hypot, max, min, floor, ceil, abs } = Math;

const long = (pts) => pts.reduce((a, p, i) => (i ? a + hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]) : 0), 0);
// İki çizginin kesişmesi: parçaların dönüş yönlerine bakar
const side = (a, b, c) => Math.sign((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]));
const cross = (p, q) => p.some((a, i) => i && q.some((c, k) => k && side(p[i - 1], a, q[k - 1]) !== side(p[i - 1], a, c) && side(q[k - 1], c, p[i - 1]) !== side(q[k - 1], c, a)));
// Çizginin bir resme uzaklığı: her noktasının en yakın noktaya ortalaması
const far = (pts, pic) => pts.reduce((sum, [x, y]) => sum + pic.reduce((m, [a, b]) => min(m, abs(a - x) + abs(b - y)), 999), 0) / (pts.length || 1);

export class Camasir extends Table {
  constructor(options) {
    super(options); const { keep } = this;
    this.cat = this.any(CATS.filter((c) => c !== keep.cat)); this.word = this.any(Object.keys(WORDS[this.cat].list).filter((w) => !(keep.words ??= []).includes(w))) ?? Object.keys(WORDS[this.cat].list)[0]; keep.cat = this.cat; keep.words.push(this.word); if (keep.words.length > 20) keep.words.shift();
    let liar = this.any(this.players); if (liar.id === keep.liar && this.rng() < 0.7) liar = this.any(this.players.filter((p) => p !== liar)); this.liar = liar; keep.liar = liar.id;
    this.options = Object.keys(WORDS[this.cat].list).sort(() => this.rng() - 0.5);
    this.lines = []; this.now = null; this.letters = []; this.ph = PH.oku; this.left = READ; this.votes = new Map(); this.guess = null; this.caught = null; this.dirty = false;
    const n = this.players.length, first = floor(this.rng() * n), total = ceil(n * laps(n)); this.turns = Array.from({ length: total }, (_, i) => this.players[(first + i) % n]); this.at_ = -1;
    for (const p of this.players) Object.assign(p, { marks: { ...(keep.marks?.[p.id] ?? {}) }, votesFor: 0, mind: {} }); keep.marks = {};
  }
  get turn() { return this.ph === PH.ciz ? this.turns[this.at_] : null; }
  stage(ph, left) { this.ph = ph; this.left = left; this.dirty = true; this.say('evre', { ph }); }

  play() {
    this.left -= TICK; for (const p of this.players) if (p.bot || p.away) this.think(p);
    if (this.ph === PH.oku) { if (this.left <= 0) { this.stage(PH.ciz, TURN); this.next(); } } else if (this.ph === PH.ciz) this.drawing();
    else if (this.ph === PH.oy) { const all = this.votes.size === this.players.length; if (all && this.left > 2) this.left = 2; if (this.left <= 0) this.count_(); } else if (this.ph === PH.tahmin) { if (this.guess !== null || this.left <= 0) this.reveal(); } else if (this.left <= 0) this.close();
  }

  // --- çizmek ---

  next() {
    this.at_++; if (this.at_ >= this.turns.length) return this.stage(PH.oy, VOTE);
    const p = this.turns[this.at_], n = this.players.length, lap = floor(this.at_ / n); this.now = null; this.rest_ = 0; this.left = 99;
    p.live = p.marks; p.marks = {}; for (const k in p.live) if (p.live[k] > 1) p.marks[k] = p.live[k] - 1; // son turda etki iki çizgi sürer
    this.opening = p; // çizmeden önceki yasalar bu çizgiye işler
    if (this.at_ % n === 0) this.fire('ilk', p, 0); if (this.at_ === this.turns.length - 1 || this.at_ % n === n - 1) this.fire('son', p, 0);
    if (p.i === this.top()) this.fire('onde', p, 0); if (!lap && this.keep.supheli === p.id) this.fire('supheli', p, 0);
    this.settle(); this.opening = null; this.left = p.live.acele ? 3 : TURN; this.more = p.live.cift ? 1 : 0; this.dirty = true; this.say('sira', { id: p.id }); p.mind = {};
  }
  top() { const s = this.players.map((p) => (this.keep.sum?.[p.id] ?? 0)); return max(...s) ? s.indexOf(max(...s)) : -1; }
  drawing() {
    const p = this.turn; if (this.rest_ > 0) { this.rest_ -= TICK; if (this.rest_ <= 0) this.next(); return; }
    if (this.left <= 0) { if (this.now?.pts.length > 1) { this.fire('dolan', p, 0); this.lift(p); } else { this.now = null; this.count(p, 'm_bos'); this.say('bos', { id: p.id }); } this.more = 0; this.rest_ = GAP; }
  }
  // Tarayıcıdan gelen noktalar
  act(id, m) {
    const p = this.byId.get(id); if (!p || this.t < 0) return;
    if (m.k === 'c' && Array.isArray(m.p) && p === this.turn && !(this.rest_ > 0)) for (let i = 0; i + 1 < min(m.p.length, 160); i += 2) this.dot(p, m.p[i], m.p[i + 1]);
    if (m.k === 'b' && p === this.turn && this.now && !(this.rest_ > 0)) this.lift(p);
    if (m.k === 'oy' && this.ph === PH.oy && m.n !== id && this.byId.has(m.n)) { if (this.votes.get(id) !== m.n) { this.votes.set(id, m.n); this.say('oy', { id }); } }
    if (m.k === 'tahmin' && this.ph === PH.tahmin && p === this.liar && this.guess === null && this.options.includes(m.w)) this.guess = m.w;
  }
  dot(p, x, y) {
    if (!Number.isFinite(x) || !Number.isFinite(y)) return;
    x = clamp(x, 0, PAPER.w); y = clamp(y, 0, PAPER.h); const now = this.now ??= { raw: [], pts: [], ink: INKPOT * (p.live.kisa ? 0.3 : 1) }, last = now.raw.at(-1), d = last ? hypot(x - last[0], y - last[1]) : 0;
    if (last && d < STEP) return; if (now.ink <= 0 || now.pts.length >= 220) return; now.ink -= d; now.raw.push([x, y]); now.pts.push(warp(x, y, now.pts.length, p.live).map(Math.round));
  }
  lift(p) {
    const { pts } = this.now, len = long(pts); if (pts.length < 2) { this.now = null; return; } // değip kalkan kalem sayılmaz
    const others = this.lines.filter((l) => l.p !== p), full = INKPOT * (p.live.kisa ? 0.3 : 1), [a, b] = [pts[0], pts.at(-1)], gap = hypot(a[0] - b[0], a[1] - b[1]);
    const color = p.live.renk ? this.any(this.players.filter((q) => q !== p)).i : p.i; this.lines.push({ p, i: color, k: p.live.kalin ? 2 : 1, s: p.live.solar ? 1 : 0, pts }); this.now = null; this.count(p, 'm_cizgi'); this.dirty = true; this.say('cizdi', { id: p.id });
    if (len > full * 0.5) this.fire('uzun', p, 0); if (len < 150) this.fire('kisacik', p, 0); if (others.some((l) => cross(pts, l.pts))) this.fire('kesisen', p, 0);
    if (pts.some(([x, y]) => x < 22 || y < 22 || x > PAPER.w - 22 || y > PAPER.h - 22)) this.fire('kenar', p, 0); if (pts.some(([x, y]) => hypot(x - PAPER.w / 2, y - PAPER.h / 2) < 40)) this.fire('orta', p, 0);
    if (len > 180 && gap < 45) this.fire('kapali', p, 0); if (len > 130 && gap / len > 0.975) this.fire('duz', p, 0);
    if (this.more > 0) { this.more--; this.left = max(this.left, 4); return; } this.rest_ = GAP;
  }

  // --- oylama ve sonuç ---

  count_() {
    for (const q of this.votes.values()) this.byId.get(q).votesFor++;
    const most = max(...this.players.map((p) => p.votesFor)), tops = this.players.filter((p) => p.votesFor === most); this.blamed = most ? tops.length === 1 ? tops[0] : null : null; this.caught = this.blamed === this.liar;
    if (this.caught) { this.count(this.liar, 'm_yakalandi'); this.stage(PH.tahmin, GUESS); } else this.reveal();
  }
  reveal() {
    const { liar } = this, knew = this.guess === this.word; this.knew = this.caught && knew;
    for (const p of this.players) { const right = this.votes.get(p.id) === liar.id; if (p !== liar) { if (right) { p.score += PAY.right; this.count(p, 'm_dogru'); } if (this.caught && !knew) p.score += PAY.caught; } }
    if (!this.caught) { liar.score += PAY.escape; this.count(liar, 'm_kacti'); } else if (knew) { liar.score += PAY.guess; this.count(liar, 'm_bildi'); }
    this.count(liar, 'm_yalanci'); if (this.blamed && !this.caught) this.count(this.blamed, 'm_iftira'); this.stage(PH.son, SHOW); this.say('acik', { id: liar.id, ok: this.caught ? (knew ? 2 : 1) : 0 });
  }
  close() {
    if (this.over) return; const { keep, liar } = this, worst = [...this.players].filter((p) => p !== liar).sort((a, b) => b.votesFor - a.votesFor || a.score - b.score)[0];
    keep.supheli = [...this.players].sort((a, b) => b.votesFor - a.votesFor)[0].id; keep.sum ??= {}; for (const p of this.players) { keep.sum[p.id] = (keep.sum[p.id] ?? 0) + p.score; if (Object.keys(p.marks).length) (keep.marks ??= {})[p.id] = p.marks; }
    this.finish((p) => p.score * 10 - p.votesFor, this.caught ? liar.id : worst.id, (p) => ({ rol: p === liar ? 1 : 0, oy: p.votesFor, dogru: this.votes.get(p.id) === liar.id ? 1 : 0 })); Object.assign(this.over, { word: this.word, caught: this.caught, knew: this.knew });
  }

  // Etkiler: çizmeden önce yakalananın bu çizgisine, sonra yakalananın sıradakine işler
  mark(p, k) { if (this.opening === p) { p.live[k] = 1; if (this.power > 1) p.marks[k] = 1; } else p.marks[k] = this.power; this.dirty = true; }
  do_kalin(p) { this.mark(p, 'kalin'); } do_titrer(p) { this.mark(p, 'titrer'); } do_ayna(p) { this.mark(p, 'ayna'); } do_kisa(p) { this.mark(p, 'kisa'); } do_acele(p) { this.mark(p, 'acele'); } do_cift(p) { this.mark(p, 'cift'); } do_kor(p) { this.mark(p, 'kor'); } do_renk(p) { this.mark(p, 'renk'); } do_solar(p) { this.mark(p, 'solar'); }
  do_harf(p, k) { for (let i = 0; i < k; i++) this.slip(); }
  slip() { const w = SPELL[this.word], free = [...w].map((c, i) => i).filter((i) => w[i] !== ' ' && !this.letters.includes(i)); if (free.length > 2) { this.letters.push(this.any(free)); this.dirty = true; } }

  // --- bot: bildiği resmin bir parçasını çizer; yalancıysa ortama uyar ---

  think(p) {
    const { mind } = p;
    if (p === this.turn && !(this.rest_ > 0)) {
      mind.wait ??= 0.7 + this.rng() * 1.1; if ((mind.wait -= TICK) > 0) return;
      if (!mind.pts) { mind.pts = this.idea(p); mind.k = 0; }
      if (this.tick % 2) return; const q = mind.pts[mind.k++]; if (q) this.dot(p, ...q); else if (this.now) { this.lift(p); mind.pts = null; mind.wait = 0.4; } else mind.pts = null;
    }
    if (this.ph === PH.oy && !this.votes.has(p.id)) { mind.vote ??= 2 + this.rng() * 7; if ((mind.vote -= TICK) <= 0) this.act(p.id, { k: 'oy', n: this.suspect(p) }); }
    if (this.ph === PH.tahmin && p === this.liar) { mind.think ??= 2.5 + this.rng() * 3; if ((mind.think -= TICK) <= 0) { const all = this.lines.flatMap((l) => l.pts); this.guess = [...this.options].map((w) => ({ w, d: far(all, strokes(this.cat, w).flat()) * (0.35 + this.rng() * 1.3) })).sort((a, b) => a.d - b.d)[0].w; } }
  }
  idea(p) {
    const word = p === this.liar ? (this.lines.length && this.rng() < 0.6 ? this.options.map((w) => ({ w, d: far(this.lines.flatMap((l) => l.pts), strokes(this.cat, w).flat()) + this.rng() * 60 })).sort((a, b) => a.d - b.d)[0].w : this.any(this.options)) : this.word;
    const list = strokes(this.cat, word), done = this.lines.flatMap((l) => l.pts), free = list.filter((s) => far(s, done) > 26 || !done.length), s = p === this.liar ? this.any(free.length ? free : list) : free[floor(this.rng() * min(2, free.length))] ?? this.any(list);
    const dx = (this.rng() - 0.5) * 34, dy = (this.rng() - 0.5) * 34, z = 0.92 + this.rng() * 0.16, back = this.rng() < 0.4, cx = s[0][0], cy = s[0][1]; let wx = 0, wy = 0; const out = s.map(([x, y]) => { wx = wx * 0.8 + (this.rng() - 0.5) * 6; wy = wy * 0.8 + (this.rng() - 0.5) * 6; return [cx + (x - cx) * z + dx + wx, cy + (y - cy) * z + dy + wy]; }); return back ? out.reverse() : out;
  }
  suspect(p) { // çizgileri resme en az benzeyen; yalancı ise gözüne kestirdiğini gösterir
    const pic = strokes(this.cat, this.word).flat(), rate = (q) => { const own = this.lines.filter((l) => l.p === q); return (p === this.liar ? this.rng() * 60 : own.length ? own.reduce((a, l) => a + far(l.pts, pic), 0) / own.length : 40) + this.rng() * 42; };
    return this.players.filter((q) => q !== p).map((q) => ({ q, d: rate(q) })).sort((a, b) => b.d - a.d)[0].q.id;
  }

  pack(id) {
    const me = this.byId.get(id), p = this.turn;
    return {
      me: me ? [{ i: me.i, oy: (this.byId.get(this.votes.get(id))?.i ?? -1) + 1 }] : [],
      durum: [{ ph: this.ph, left: max(0, this.left), n: this.at_, total: this.turns.length, turn: p ? p.i + 1 : 0, ink: this.now ? max(0, this.now.ink) : -1, wait: this.rest_ > 0 ? 1 : 0, lines: this.lines.length }],
      uc: this.now?.pts.map(([x, y]) => ({ x, y })) ?? [], pano: this.players.map((q) => ({ i: q.i, score: q.score, done: this.votes.has(q.id) ? 1 : 0 })),
    };
  }
  info(id) {
    const open = this.ph === PH.son || !!this.over, me = this.byId.get(id), liar = me === this.liar, w = SPELL[this.word], p = this.turn;
    return { cat: WORDS[this.cat].name, liar, word: open || (me && !liar) ? w : null, hint: this.letters.length ? [...w].map((c, i) => (c === ' ' ? ' ' : this.letters.includes(i) ? c : '_')).join('') : null, lines: this.lines.map((l) => ({ i: l.i, k: l.k, s: l.s, by: l.p.id, p: l.pts.flat() })), marks: p ? Object.keys(p.live) : [],
      options: this.ph === PH.tahmin && liar ? this.options.map((o) => [o, SPELL[o]]) : null, blamed: this.blamed?.id ?? null, ...(open && { who: this.liar.id, caught: this.caught, knew: this.knew, guess: this.guess && SPELL[this.guess], votes: [...this.votes] }) };
  }
}

export const camasir = {
  Game: Camasir, least: LEAST, rounds: ROUNDS, bare: BARE,
  shape: { me: 'i oy', durum: 'ph left*100 n total turn ink wait lines', uc: 'x y', pano: 'i score done' },
};
