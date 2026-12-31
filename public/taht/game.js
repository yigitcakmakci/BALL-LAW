// GECE FİNALİ: puan tablosunda önde olan tacı takar, ötekiler süre bitmeden taşlarını söküp tacı almaya çalışır.
// Bütün taşlar sökülürse taç, en çok taş sökene geçer ve gecenin birincisi o olur. Eşitlikte gece tablosunda önde olan alır.
import { A, TICK, Table, clamp, glide, openKeys, packKeys, push } from '../parti/table.js';
import { Legs } from '../parti/legs.js';
import { DASH, FIELD, PAY, R, SAFE, SPEED, STUN, TIME, WALLS, WAVE, jewels } from './rules.js';
const { atan2, cos, exp, hypot, max, min, round, sin, PI } = Math;

// Atılış ve sersemlik dahil bir adım; tarayıcı kendi topunu bununla önceden yürütür
export function step(b, input, dt = TICK) {
  for (const k of ['cool', 'dash', 'stun', 'safe']) b[k] = max(0, b[k] - dt);
  if (input.x || input.y) b.yon = atan2(input.y, input.x) + (b.fx.ters > 0 ? PI : 0);
  if (input.act & A && !b.cool && !b.stun) { b.dash = DASH.time; b.cool = [DASH.cool, DASH.king, DASH.duel][b.lider]; b.vx = cos(b.yon) * DASH.v; b.vy = sin(b.yon) * DASH.v; }
  if (!b.dash && !b.stun) return glide(b, input, dt, { speed: SPEED, walls: WALLS, field: FIELD, r: R, grip: 11 });
  if (!b.dash) { const k = exp(-3.2 * dt); b.vx *= k; b.vy *= k; }
  b.x = clamp(b.x + b.vx * dt, R, FIELD.w - R); b.y = clamp(b.y + b.vy * dt, R, FIELD.h - R); for (const w of WALLS) push(b, w, R);
}

export class Taht extends Table {
  // keep: { leader, gap, order } evening'den gelir; order: gece tablosunun sırası
  constructor(options) {
    super(options); const { leader = this.players[0].id, gap = 0, order = [] } = this.keep; this.king = this.byId.get(leader) ?? this.players[0]; this.foes = this.players.filter((p) => p !== this.king); this.max = this.jewels = jewels(this.foes.length, gap); this.order = order;
    this.players.forEach((p) => { const i = this.foes.indexOf(p), a = PI / 2 + ((i + 0.5) / this.foes.length - 0.5) * PI * 1.5 * (this.foes.length > 1) + PI; Object.assign(p, { x: i < 0 ? 620 : clamp(620 + cos(a) * 520, 60, FIELD.w - 60), y: i < 0 ? 490 : clamp(390 + sin(a) * 330, 60, FIELD.h - 60), vx: 0, vy: 0, yon: i < 0 ? PI / 2 : a + PI, lider: i < 0 ? (this.foes.length > 1 ? 1 : 2) : 0, dash: 0, cool: 0, stun: 0, safe: 0, legs: new Legs(this.rng, SPEED), mind: { skill: 0.3 + this.rng() * 0.5, at: 0, go: 0, turn: (this.rng() - 0.5) * 2 } }); });
    this.count(this.king, 't_lider');
  }
  // Tacı şu an kim alır
  heir() { const at = (p) => { const i = this.order.indexOf(p.id); return i < 0 ? 99 : i; }; return this.foes.filter((p) => p.score).sort((a, b) => b.score - a.score || at(a) - at(b) || a.i - b.i)[0] ?? null; }

  play() {
    const { king } = this;
    if (this.ending) { for (const p of this.players) step(p, openKeys(0)); if (this.t > this.ending.at + 1.8) this.seal(); return; } // taç uçarken herkes durur
    for (const p of this.players) {
      if (p.bot || p.away) p.input = this.think(p); const cool = p.cool; step(p, p.input);
      if (p.cool > cool) { this.count(p, 't_atildi'); this.say('atil', { id: p.id }); }
    }
    for (const p of this.foes) {
      const d = hypot(p.x - king.x, p.y - king.y); if (d > R * 2 + 7 || p.stun) continue;
      if (king.dash > 0) this.toss(p); else if (p.dash > 0 && !king.safe) { this.hit(p); if (this.ending) return; }
    }
    this.players.forEach((p, i) => { for (const q of this.players.slice(i + 1)) { const dx = q.x - p.x, dy = q.y - p.y, d = hypot(dx, dy) || 1; if (d >= R * 2) continue; const k = (R * 2 - d) / 2 / d; p.x -= dx * k; p.y -= dy * k; q.x += dx * k; q.y += dy * k; for (const [a, b, s] of [[p, q, 1], [q, p, -1]]) if (a.dash > 0 && !a.lider && !b.lider && !b.dash) { b.vx = (dx / d) * s * 460; b.vy = (dy / d) * s * 460; b.stun = max(b.stun, 0.35); a.dash = 0; this.say('carp', this.at(b)); } } });
    if (this.t >= TIME) this.close(king);
  }
  away(p, from, v) { const a = atan2(p.y - from.y, p.x - from.x); p.vx = cos(a) * v; p.vy = sin(a) * v; p.dash = 0; }
  toss(p) { this.away(p, this.king, 760); p.stun = STUN; this.count(this.king, 't_savurdu'); this.count(p, 't_savruldu'); this.say('savur', { id: p.id, ...this.at(p) }); }
  hit(p) {
    const { king } = this; this.jewels--; p.score += PAY.hit; this.count(p, 't_soktu'); king.safe = SAFE; const a = p.yon; this.away(p, king, 420); p.stun = 0.35; king.vx = cos(a) * 380; king.vy = sin(a) * 380; king.stun = 0.22;
    for (const q of this.foes) if (q !== p && hypot(q.x - king.x, q.y - king.y) < WAVE) { this.away(q, king, 420); q.stun = max(q.stun, 0.35); }
    this.say('tas', { id: p.id, n: this.jewels, ...this.at(king) }); if (!this.jewels) this.close(this.heir());
  }
  // Kazanan belli olur; tacın uçuşu görülsün diye tur biraz sonra biter
  close(winner) {
    if (this.ending) return; const held = winner === this.king; this.ending = { at: this.t, winner, held }; winner.score += held ? PAY.hold : PAY.king; this.say(held ? 'kaldi' : 'tac', { id: winner.id, ...this.at(this.king) });
  }
  seal() {
    const { winner, held, at } = this.ending;
    this.finish((p) => p.score + (p === winner ? 100 : 0), null, (p) => ({ lider: p.lider ? 1 : 0, tas: p.tally.t_soktu ?? 0, savurdu: p.tally.t_savurdu ?? 0 })); Object.assign(this.over, { king: winner.id, leader: this.king.id, held, left: this.jewels, secs: round(max(0, TIME - at)) });
  }

  // --- bot ---

  think(p) {
    const { king } = this, { mind } = p, go = (a, act = 0) => openKeys(packKeys({ x: cos(a), y: sin(a), act })); if (p.stun) return openKeys(0);
    if (p === king) { // en yakına yakından atılır, yoksa kalabalıktan uzağa kaçar
      const near = this.foes.filter((q) => !q.stun).map((q) => ({ q, d: hypot(q.x - p.x, q.y - p.y) })).sort((a, b) => a.d - b.d)[0];
      if (near && near.d < 175 && !p.cool) { mind.at ||= this.t + 0.06 + this.rng() * (0.5 - mind.skill * 0.4); if (this.t > mind.at) { mind.at = 0; return go(atan2(near.q.y - p.y, near.q.x - p.x), A); } } else mind.at = 0;
      if (this.t > mind.go) { mind.go = this.t + 0.25; let best = -1e9; for (let i = 0; i < 12; i++) { const a = (i * PI) / 6, x = p.x + cos(a) * 170, y = p.y + sin(a) * 170; if (x < 50 || y < 50 || x > FIELD.w - 50 || y > FIELD.h - 50 || WALLS.some((w) => x > w.x - R && x < w.x + w.w + R && y > w.y - R && y < w.y + w.h + R)) continue; let v = -hypot(x - 620, y - 390) * 0.12 + this.rng() * 25; for (const q of this.foes) if (!q.stun) v -= 26000 / max(60, hypot(q.x - x, q.y - y)); if (v > best) { best = v; mind.x = x; mind.y = y; } } }
      return openKeys(p.legs.toward(p, mind.x, mind.y, this.t, 14));
    }
    const dx = king.x + king.vx * 0.15 * mind.skill - p.x, dy = king.y + king.vy * 0.15 * mind.skill - p.y, d = hypot(dx, dy), a = atan2(dy, dx);
    if (d < 165 && !p.cool && !king.safe) { mind.at ||= this.t + 0.12 + this.rng() * 0.75 - (king.cool > 0.4 ? 0.1 : 0); if (this.t > mind.at) { mind.at = 0; return go(a + (this.rng() - 0.5) * 0.5 * (1 - mind.skill), A); } } else mind.at = 0;
    const wait = p.cool > 0.3 || king.safe > 0.4, far = wait ? 250 : 120, side = a + PI + mind.turn * 0.7; return openKeys(p.legs.toward(p, clamp(king.x + cos(side) * far, 40, FIELD.w - 40), clamp(king.y + sin(side) * far, 40, FIELD.h - 40), this.t, 24));
  }

  info() { return { king: this.king.id, max: this.max }; }
  pack(id) {
    const me = this.byId.get(id), heir = this.heir();
    return { me: me ? [{ ...me, ...me.fx }] : [], men: this.players.map((p) => ({ i: p.i, x: p.x, y: p.y, a: p.yon, f: (p.dash > 0 ? 1 : 0) | (p.stun > 0 ? 2 : 0) | (p.safe > 0 ? 4 : 0) | (p.cool > 0 ? 8 : 0) })), hal: [{ t: clamp(TIME - (this.ending?.at ?? this.t), 0, TIME), tas: this.jewels, varis: heir ? heir.i + 1 : 0 }], pano: this.players.map((p) => ({ i: p.i, out: 0, score: p.score, lider: p.lider })) };
  }
}

export const taht = {
  Game: Taht, least: 2, rounds: 1, bare: 1, step, end: 6500,
  open: ({ evening }) => evening.stage(), // tacı kim takıyor
  shape: { me: 'x~8 y~8 vx*8 vy*8 yon*1000 lider dash*1000 cool*1000 stun*1000 safe*1000 ters*100', men: 'i x~8 y~8 a*1000 f', hal: 't*100 tas varis', pano: 'i out score lider' },
};
