// Yarışçının önündeki göstergeler: sıra, tur, hız, gaz, küçük harita ve yoldaki parçalar. Biçimler durak.css'tendir.
import { dot, h } from '../../public/dom.js';
import { COLORS } from '../../public/shared.js';
import { TANK } from '../../public/durak/bus.js';
import { Hud, kmh, metres } from '../../public/durak/hud.js';
import { card } from './works-art.js';
import { WORKS, label } from './works.js';
import { CLOSING } from './race.js';
const { max, min, round, abs, ceil } = Math, W = 420, H = 210;

const icons = new Map(); // parçanın küçük resmi: bir kez çizilir
export function icon(p) { const key = `${p.kind}|${p.side}`; if (!icons.has(key)) icons.set(key, card(Object.assign(document.createElement('canvas'), { width: 168, height: 96 }), { ...p, off: 0, id: 1 }, { t: 0.6, a: 2.4 }, 236, p.kind === 'bant' ? p.side * 52 : 0).toDataURL()); return icons.get(key); }

export class Board {
  constructor(root, race, me, view) {
    Object.assign(this, { race, me, view, last: {} }); const $ = (cls, ...kids) => h('div', { class: cls }, ...kids);
    this.place = h('b'); this.list = h('ol'); this.rows = new Map(race.buses.map((b) => { const gap = h('i'), li = h('li', { class: b === me ? 'me' : '' }, dot(b.color), h('span', {}, b.name), gap); this.list.append(li); return [b.id, { li, gap }]; }));
    this.needle = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); this.dial(); this.speed = h('b'); this.lap = h('b'); this.tank = $('sd-tank', ...Array.from({ length: TANK }, () => h('i', {}, h('u'))));
    this.map = h('canvas', { width: W, height: H }); this.note = $('sd-note'); this.close = $('sd-close'); this.close.hidden = true; this.back = h('p', { class: 'sd-ters' }, 'Ters yöndesin ', h('kbd', {}, 'R'), ' yola döndürür'); this.back.hidden = true;
    this.tags = $('sd-tags'); this.tag = new Map(race.buses.filter((b) => b !== me).map((b) => { const el = h('span', {}, dot(b.color), b.name); this.tags.append(el); return [b, el]; }));
    this.works = new Map(race.works.map((p) => { const far = h('i'), li = h('li', {}, h('img', { src: icon(p), alt: '' }), h('span', {}, label(p)), far); return [p, { li, far }]; }));
    this.dash = $('sd-dash', $('sd-dial', this.needle, h('p', {}, this.speed, h('small', {}, 'km/sa'))), $('sd-side', h('p', { class: 'cash' }, this.lap, h('small', {}, 'tur')), h('div', { class: 'gaz' }, h('small', {}, 'Gaz'), this.tank, h('kbd', {}, 'Boşluk'))));
    this.el = $('sd-hud', this.tags, $('sd-rank', h('p', {}, this.place, h('span', {}, 'sırada')), this.list), $('sd-laws yc-liste', h('h2', {}, 'Yol çalışmaları'), race.works.length ? h('ol', {}, ...[...this.works.values()].map((q) => q.li)) : h('p', {}, 'Yol tertemiz. İlk parçayı bu yarışın sonuncusu koyar.')), this.dash, $('sd-map', this.map), this.note, this.close, this.back); root.append(this.el); this.route();
  }
  // Küçük harita: pist, çizgi ve parçalar
  route() {
    const { road, works } = this.race, { x0, x1, y0, y1 } = road.box, k = min((W - 40) / (x1 - x0), (H - 40) / (y1 - y0)), ox = (W - (x1 - x0) * k) / 2, oy = (H - (y1 - y0) * k) / 2, c = (this.base = document.createElement('canvas')), g = c.getContext('2d'); this.at = (x, y) => [ox + (x - x0) * k, oy + (y - y0) * k]; c.width = W; c.height = H; g.lineJoin = 'round';
    for (const [w, col] of [[17, 'rgba(10,8,20,.75)'], [9, '#8d83a6']]) { g.lineWidth = w; g.strokeStyle = col; g.beginPath(); road.main.pts.forEach((p, i) => (i ? g.lineTo(...this.at(p.x, p.y)) : g.moveTo(...this.at(p.x, p.y)))); g.closePath(); g.stroke(); }
    const s = road.at(0), a = this.at(s.x, s.y); g.fillStyle = '#fff'; g.fillRect(a[0] - 3, a[1] - 10, 6, 20); for (const p of works) { const q = road.at(p.s), [x, y] = this.at(q.x, q.y); g.fillStyle = '#17131f'; g.fillRect(x - 10, y - 10, 20, 20); g.fillStyle = COLORS[p.owner.color].hex; g.fillRect(x - 7, y - 7, 14, 14); g.fillStyle = '#ffd68a'; g.fillRect(x - 3, y - 3, 6, 6); }
  }
  hear(e) {
    const { race, me } = this, mine = e.id === me.id, n = (t, k) => this.note1(t, k); if (e.type === 'usta' && mine) n(e.word, 'gaz');
    if (e.type === 'is' && mine && ['dustu', 'gate', 'savruldu'].includes(e.what)) n({ dustu: 'Çukura düştün', gate: 'Bariyeri kırdın', savruldu: 'Tabela savurdu' }[e.what], 'kotu');
    if (e.type === 'tur' && mine) n(e.lap === race.laps - 1 ? 'Son tur' : `${e.lap + 1}. tur`, 'para'); if (e.type === 'finish') { if (mine) n(`${e.rank}. vardın`, 'para'); else if (e.rank === 1) n(`${race.byId.get(e.id).name} çizgiyi geçti`); }
  }
  update(dt) {
    this.el.hidden = !!this.race.over; if (this.race.over) return; const { race, me, last } = this, set = (k, v, fn) => { if (last[k] !== v) { last[k] = v; fn(v); } }; set('place', me.place, (v) => { this.place.textContent = `${v}.`; });
    if ((this.tick = (this.tick ?? 1) + dt) > 0.2) {
      this.tick = 0; [...race.buses].sort((a, b) => a.place - b.place).forEach((b, i) => { const { li, gap } = this.rows.get(b.id); if (this.list.children[i] !== li) this.list.insertBefore(li, this.list.children[i] ?? null); const t = b === me ? '' : b.done !== null ? 'vardı' : `${b.run >= me.run ? '+' : '−'}${metres(abs(b.run - me.run))} m`; if (gap.textContent !== t) gap.textContent = t; });
      // Yaklaşılan parça listede öne çıkar
      let near = null; for (const [p] of this.works) { const d = race.road.mod(p.s - WORKS[p.kind].len / 2 - me.s); if (d < 2200 && (!near || d < near.d)) near = { p, d }; } for (const [p, { li, far }] of this.works) { const on = near?.p === p && me.done === null; li.classList.toggle('yakin', on); const t = on ? `${metres(near.d)} m` : ''; if (far.textContent !== t) far.textContent = t; }
    }
    const v = kmh(me.f ?? 0); this.show = (this.show ?? 0) + (v - (this.show ?? 0)) * min(1, dt * 12); set('speed', round(this.show), (x) => { this.speed.textContent = x; this.hand.setAttribute('transform', `rotate(${(min(200, x) / 200) * 250 - 125} 70 70)`); });
    [...this.tank.children].forEach((el, i) => set(`tank${i}`, round(max(0, min(1, me.tank - i)) * 50) / 50, (x) => { el.firstChild.style.width = `${x * 100}%`; el.classList.toggle('full', x === 1); })); set('boost', me.boost > 0, (x) => this.dash.classList.toggle('boost', x)); set('lap', min(race.laps, (me.lap ?? 0) + 1), (x) => { this.lap.textContent = `${x}/${race.laps}`; });
    const wait = race.closeAt !== null ? max(0, ceil(race.closeAt - race.t)) : null; set('close', wait, (x) => { this.close.hidden = x === null; if (x !== null) this.close.replaceChildren(h('span', {}, 'Yarış kapanıyor'), h('b', {}, String(x))); this.close.style.setProperty('--k', (x ?? 0) / CLOSING); });
    this.wrong = me.done === null && Math.cos(me.a - me.ra) < -0.2 && (me.f ?? 0) > 60 ? (this.wrong ?? 0) + dt : 0; set('wrong', this.wrong > 0.8, (x) => { this.back.hidden = !x; });
    const g = this.map.getContext('2d'); g.clearRect(0, 0, W, H); g.drawImage(this.base, 0, 0); for (const b of [...race.buses].sort((a, q) => (a === me) - (q === me))) { const [x, y] = this.at(b.X, b.Y), r = b === me ? 12 : 8; g.fillStyle = b === me ? '#fff' : '#17131f'; g.beginPath(); g.arc(x, y, r + 2.5, 0, 7); g.fill(); g.fillStyle = COLORS[b.color].hex; g.beginPath(); g.arc(x, y, r - 0.5, 0, 7); g.fill(); }
    for (const t of this.view.tags) { const el = this.tag.get(t.b); if (!el) continue; el.style.opacity = t.on && t.b.done === null ? 1 : 0; if (t.on) el.style.transform = `translate(${t.x.toFixed(1)}px, ${t.y.toFixed(1)}px) translate(-50%, -100%)`; }
  }
}
Object.assign(Board.prototype, { dial: Hud.prototype.dial, note1: Hud.prototype.note1 }); // hız saati ve kısa notlar SON DURAK'ınkidir
