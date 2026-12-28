// Yarışın sonuncusu yola bir parça koyar: üç parçadan birini seçer, kuşbakışı pistte yerini gösterir. Öbürleri aynı anda izler.
import { dot, h } from '../dom.js';
import { play } from '../sound.js';
import { card } from './works-art.js';
import { WORKS, built, fit, refuse } from './works.js';
const { max, min, hypot, round } = Math, SAY = 0.08; // gösterilen yer öbürlerine bu aralıkla gider (sn)

export class Place {
  // owner: { id, name, color, mine }, kinds: seçilebilecek üç parça, left(): kalan süre 0-1, tell({ i, s, off, put }): gösterilen ya da konan yer
  constructor({ root, canvas, view, race, owner, kinds, left, tell }) {
    Object.assign(this, { root, canvas, view, race, owner, kinds, left, tell, mouse: null, ghost: null, over: false, pick: 0, want: null, quiet: 0, said: '' }); const { road } = race;
    this.cards = kinds.map((kind, i) => h('button', { type: 'button', class: 'st-kart', disabled: !owner.mine, 'aria-pressed': String(!i), onclick: () => this.choose(i) }, card(h('canvas', { width: 420, height: 176 }), { kind, s: 0, off: 0, side: 1, id: 1, seed: 4, owner }), h('b', {}, WORKS[kind].name), h('small', {}, WORKS[kind].hint), owner.mine && h('kbd', {}, String(i + 1))));
    this.bar = h('i'); this.word = h('p', { class: 'neden' }); this.el = h('div', { class: `st-koy${owner.mine ? '' : ' izle'}` }, h('div', { class: 'st-baslik' }, h('h2', {}, dot(owner.color), owner.mine ? 'Yola kalıcı bir parça koy' : `${owner.name} yola bir parça koyuyor`), this.word), h('div', { class: 'st-kartlar' }, ...this.cards), h('div', { class: 'st-sure' }, this.bar)); root.append(this.el);
    if (owner.mine) {
      this.onMove = (e) => { const r = canvas.getBoundingClientRect(); this.mouse = [e.clientX - r.left, e.clientY - r.top]; }; // dokunmatikte parmak kalkınca konur
      this.onDown = (e) => { this.onMove(e); this.follow(); if (e.pointerType === 'mouse') this.put(); }; this.onUp = (e) => { if (e.pointerType !== 'mouse') this.put(); };
      this.onKey = (e) => { const i = ['Digit1', 'Digit2', 'Digit3'].indexOf(e.code); if (i >= 0 && !e.target.closest?.('input')) this.choose(i); };
      canvas.addEventListener('pointermove', this.onMove); canvas.addEventListener('pointerdown', this.onDown); canvas.addEventListener('pointerup', this.onUp); addEventListener('keydown', this.onKey);
    } else this.hand = { x: road.box.x1 * 0.4, y: 300 };
  }
  mark(i) { this.pick = i; this.cards.forEach((c, k) => c.setAttribute('aria-pressed', String(k === i))); }
  choose(i) { this.mark(i); this.follow(); }
  make(q) { return built(q, this.race.works.length + 1, this.owner); }
  // Gösterilen yere en yakın yol; çok uzaksa boş
  under(x, y) { const { road } = this.race; let best = null, d = 1e9; for (const p of road.main.pts) { const q = hypot(p.x - x, p.y - y); if (q < d) { d = q; best = p; } } if (d > 620) return null; const at = road.locate(x, y, best.s, {}, 200); return fit(road, this.kinds[this.pick], at.s, at.off); }
  follow() {
    if (!this.mouse) return; const { road, works } = this.race, q = this.under(...this.view.toWorld(...this.mouse)); if (!q) { this.ghost = null; this.word.textContent = ''; return; }
    const bad = refuse(road, works, q); this.ghost = { p: this.make(q), bad }; this.word.textContent = bad ?? '';
  }
  say(put) { const { p } = this.ghost, m = { i: this.pick, s: round(p.s), off: round(p.off * 10) / 10 }, key = `${m.i}|${m.s}|${m.off}`; if (!put && key === this.said) return; this.said = key; this.quiet = SAY; this.tell(put ? { ...m, put: true } : m); }
  put() { if (this.over || !this.ghost) return; if (this.ghost.bad) play('tick'); else this.say(true); }
  // Koyan başkası: gösterdiği yer
  aim({ i, s, off }) { this.want = { i, p: fit(this.race.road, this.kinds[i], s, off) }; }
  end() { this.over = true; this.ghost = null; if (this.onMove) { for (const [on, f] of [['pointermove', this.onMove], ['pointerdown', this.onDown], ['pointerup', this.onUp]]) this.canvas.removeEventListener(on, f); removeEventListener('keydown', this.onKey); } this.el.remove(); }
  update(dt) {
    if (this.over) return; const k = max(0, this.left()); this.bar.style.width = `${k * 100}%`; this.bar.classList.toggle('az', k < 1 / 3);
    if (this.owner.mine) { this.follow(); this.quiet -= dt; if (this.ghost && this.quiet <= 0) this.say(false); return; }
    if (!this.want) return; const { road, works } = this.race, { i, p } = this.want, to = road.at(p.s, p.off), e = min(1, dt * 7); this.hand.x += (to.x - this.hand.x) * e; this.hand.y += (to.y - this.hand.y) * e; if (this.pick !== i) this.mark(i);
    const at = hypot(this.hand.x - to.x, this.hand.y - to.y) < 60 ? p : this.under(this.hand.x, this.hand.y); this.ghost = at && { p: this.make(at), bad: refuse(road, works, at), hold: this.owner };
  }
}
