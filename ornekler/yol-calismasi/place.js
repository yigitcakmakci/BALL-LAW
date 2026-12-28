// Yarışın sonuncusu yola bir parça koyar: üç parçadan birini seçer, kuşbakışı pistte yerini gösterir.
import { dot, h } from '../../public/dom.js';
import { play } from '../../public/sound.js';
import { card } from './works-art.js';
import { WORKS, fit, refuse } from './works.js';
const { random, floor, min, max, hypot } = Math, SPAN = 15;

export class Place {
  // owner: { id, name, color, mine }, done(p): parça kondu
  constructor({ root, canvas, view, race, owner, done }) {
    Object.assign(this, { root, canvas, view, race, owner, done, left: SPAN, t: 0, mouse: null, ghost: null, over: false }); const { road } = race, used = race.works.map((p) => p.kind), pool = Object.keys(WORKS).filter((k) => !used.includes(k)); this.kinds = Array.from({ length: 3 }, () => pool.splice(floor(random() * pool.length), 1)[0]); this.pick = 0;
    this.cards = this.kinds.map((kind, i) => h('button', { type: 'button', class: 'yc-kart', disabled: !owner.mine, 'aria-pressed': String(!i), onclick: () => this.choose(i) }, card(h('canvas', { width: 420, height: 176 }), { kind, s: 0, off: 0, side: 1, id: 1, seed: 4, owner }), h('b', {}, WORKS[kind].name), h('small', {}, WORKS[kind].hint), owner.mine && h('kbd', {}, String(i + 1))));
    this.bar = h('i'); this.word = h('p', { class: 'neden' }); this.el = h('div', { class: `yc-koy${owner.mine ? '' : ' izle'}` }, h('div', { class: 'yc-baslik' }, h('h2', {}, dot(owner.color), owner.mine ? 'Yola kalıcı bir parça koy' : `${owner.name} yola bir parça koyuyor`), this.word), h('div', { class: 'yc-kartlar' }, ...this.cards), h('div', { class: 'yc-sure' }, this.bar)); root.append(this.el);
    if (owner.mine) { this.onMove = (e) => { const r = canvas.getBoundingClientRect(); this.mouse = [e.clientX - r.left, e.clientY - r.top]; }; this.onClick = (e) => { this.onMove(e); this.follow(); this.put(); }; this.onKey = (e) => { const i = ['Digit1', 'Digit2', 'Digit3'].indexOf(e.code); if (i >= 0) this.choose(i); }; canvas.addEventListener('pointermove', this.onMove); canvas.addEventListener('pointerdown', this.onClick); addEventListener('keydown', this.onKey); }
    // Bot birkaç yer dener, sonuncusuna koyar
    else { this.stops = Array.from({ length: 3 }, (_, i) => ({ i: [floor(random() * 3), floor(random() * 3), 0][i], at: 0.7 + i * 0.95 })); this.stops[2].i = floor(random() * 3); for (const q of this.stops) q.p = this.any(this.kinds[q.i]); this.hand = { x: road.box.x1 * 0.4, y: 300 }; }
  }
  choose(i) { this.pick = i; this.cards.forEach((c, k) => c.setAttribute('aria-pressed', String(k === i))); this.follow(); }
  make(q) { const id = this.race.works.length + 1; return { ...q, id, seed: id * 7 + floor(q.s), owner: this.owner }; }
  any(kind) { const { road, works } = this.race; for (let k = 0; k < 400; k++) { const q = fit(road, kind, random() * road.length, (random() - 0.5) * 240); if (!refuse(road, works, q) && (kind !== 'rampa' || !road.bend(q.s))) return q; } return null; }
  // Gösterilen yere en yakın yol; çok uzaksa boş
  under(x, y) { const { road } = this.race; let best = null, d = 1e9; for (const p of road.main.pts) { const q = hypot(p.x - x, p.y - y); if (q < d) { d = q; best = p; } } if (d > 620) return null; const at = road.locate(x, y, best.s, {}, 200); return fit(road, this.kinds[this.pick], at.s, at.off); }
  follow() {
    if (!this.mouse) return; const { road, works } = this.race, q = this.under(...this.view.toWorld(...this.mouse)); if (!q) { this.ghost = null; this.word.textContent = ''; return; }
    const bad = refuse(road, works, q); this.ghost = { p: this.make(q), bad }; this.word.textContent = bad ?? '';
  }
  put(force = false) { if (this.over || !this.ghost || (this.ghost.bad && !force)) { if (this.ghost?.bad) play('tick'); return; } this.over = true; const { p } = this.ghost; this.ghost = null; this.end(); this.done(p); }
  end() { if (this.onMove) { this.canvas.removeEventListener('pointermove', this.onMove); this.canvas.removeEventListener('pointerdown', this.onClick); removeEventListener('keydown', this.onKey); } this.el.remove(); }
  update(dt) {
    if (this.over) return; this.t += dt; this.left -= dt; this.bar.style.width = `${max(0, this.left / SPAN) * 100}%`; this.bar.classList.toggle('az', this.left < 5);
    if (this.owner.mine) { this.follow(); if (this.left <= 0) { if (!this.ghost || this.ghost.bad) { const q = this.any(this.kinds[this.pick]); this.ghost = { p: this.make(q), bad: null }; } this.put(true); } return; }
    const now = this.stops.findLast((q) => this.t >= q.at - 0.55) ?? this.stops[0], to = this.race.road.at(now.p.s, now.p.off), k = min(1, dt * 7); this.hand.x += (to.x - this.hand.x) * k; this.hand.y += (to.y - this.hand.y) * k; if (this.pick !== now.i) { this.pick = now.i; this.cards.forEach((c, i) => c.setAttribute('aria-pressed', String(i === now.i))); }
    const { road, works } = this.race, near = hypot(this.hand.x - to.x, this.hand.y - to.y) < 60, at = near ? now.p : this.under(this.hand.x, this.hand.y); this.ghost = at && { p: this.make(at), bad: refuse(road, works, at), hold: this.owner }; if (this.t > 3.6 && near) this.put(true);
  }
}
