// Şoförün önündeki göstergeler: sıra, yasalar, hız, yolcular, harita.
import { h, dot } from '../dom.js';
import { COLORS } from '../shared.js';
import { C, spriteAtlas } from './atlas.js';
import { SEATS, TANK } from './bus.js';
import { CLOSING, lawText } from './rules.js';
const { max, min, floor, round, abs, ceil } = Math;
export const metres = (u) => round(u / 14), kmh = (v) => round(abs(v) * 0.2);
const far = (u) => { const m = metres(u); return m >= 1000 ? `${(m / 1000).toFixed(1).replace('.', ',')} km` : `${m} m`; };

let faces = null; // yolcuların küçük resimleri
export function face(skin) {
  if (!faces) { const a = spriteAtlas(); faces = Array.from({ length: C.folk }, (_, i) => { const c = document.createElement('canvas'), x = c.getContext('2d'); c.width = c.height = 64; for (const k of [i, C.eyes + 6]) x.drawImage(a, (k % 8) * 128, floor(k / 8) * 128, 128, 128, 0, 0, 64, 64); return `url(${c.toDataURL()})`; }); }
  return faces[skin % C.folk];
}
const EFFECT = { slick: ['Kayıyor', 3], flip: ['Direksiyon ters', 3], dark: ['Farlar söndü', 6], flat: ['Lastik patladı', 4], giant: ['Dev oldu', 5], ghost: ['Hayalet', 4], loose: ['Fren boşaldı', 5], stuck: ['Korna takıldı', 5] };

export class Hud {
  // said: yasanın sözü (oyunda yasalar ve sıra odanın kendi panolarında durur), guest: yarışta değil, izliyor
  constructor(root, race, me, view, { said = null, guest = false } = {}) {
    Object.assign(this, { race, me, view, pops: [], last: {}, said: said ?? ((id) => lawText(race.rules.find((r) => r.id === id))) });
    const $ = (cls, ...kids) => h('div', { class: cls }, ...kids);
    this.place = h('b'); this.list = h('ol'); this.rows = new Map();
    for (const b of race.buses) { const gap = h('i'), tool = h('em'), li = h('li', { class: b === me ? 'me' : '' }, dot(b.color), h('span', {}, b.name), !b.bot && h('small', { 'data-ping': b.id, class: 'ping' }), tool, gap); this.rows.set(b.id, { li, gap, tool }); this.list.append(li); }
    this.laws = $('sd-laws'); if (!said) this.setLaws(); this.rank = $('sd-rank', h('p', {}, this.place, h('span', {}, 'sırada')), this.list);
    this.needle = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); this.dial(); this.speed = h('b'); this.tank = $('sd-tank', ...Array.from({ length: TANK }, () => h('i', {}, h('u')))); this.cash = h('b'); this.seats = $('sd-seats', ...Array.from({ length: SEATS }, () => h('i')));
    this.map = h('canvas', { width: 420, height: 300 }); this.left = h('span'); this.call = $('sd-call'); this.call.hidden = true; this.note = $('sd-note'); this.fx = $('sd-fx'); this.close = $('sd-close'); this.close.hidden = true; this.back = h('p', { class: 'sd-ters' }, 'Ters yöndesin ', h('kbd', {}, 'R'), ' yola döndürür'); this.back.hidden = true; this.tags = $('sd-tags'); this.tag = new Map(race.buses.filter((b) => b !== me).map((b) => { const el = h('span', {}, dot(b.color), b.name); this.tags.append(el); return [b, el]; }));
    this.dash = $('sd-dash', $('sd-dial', this.needle, h('p', {}, this.speed, h('small', {}, 'km/sa'))), $('sd-side', h('p', { class: 'cash' }, this.cash, h('small', {}, 'yol parası')), h('div', { class: 'gaz' }, h('small', {}, 'Gaz'), this.tank, h('kbd', {}, 'Boşluk')), this.seats));
    this.shade = $('sd-dark'); this.el = $(`sd-hud${guest ? ' izleyen' : ''}`, this.shade, this.tags, !said && this.rank, !said && this.laws, this.fx, this.dash, $('sd-map', this.map, this.left), this.call, this.note, this.close, this.back); root.append(this.el); this.route();
  }
  // Boş kart yasası varken listede ihbar düğmesi durur. button(id): düğme ya da boş
  reports(button) { for (const [id, { tool }] of this.rows) { const b = button(id); if (!!b !== !!tool.firstChild) tool.replaceChildren(...(b ? [b] : [])); } }
  setLaws() { const { rules } = this.race; this.lawEls = new Map(rules.map((r) => [r.id, h('li', {}, lawText(r))])); this.laws.replaceChildren(h('h2', {}, 'Yolun yasası'), rules.length ? h('ol', {}, ...this.lawEls.values()) : h('p', {}, 'Henüz yasa yok. İlkini bu seferin sonuncusu yazar.')); }
  dial() {
    const pt = (v, r) => { const a = ((v / 200) * 250 - 215) * (Math.PI / 180); return [70 + Math.cos(a) * r, 70 + Math.sin(a) * r]; }, arc = (a, b, r) => { const [x, y] = pt(a, r), [X, Y] = pt(b, r); return `M${x} ${y}A${r} ${r} 0 ${((b - a) / 200) * 250 > 180 ? 1 : 0} 1 ${X} ${Y}`; };
    let s = `<path d="${arc(0, 200, 60)}" class="band"/><path d="${arc(135, 200, 60)}" class="hot"/>`; for (let v = 0; v <= 200; v += 10) { const [x, y] = pt(v, 60), [X, Y] = pt(v, v % 40 ? 54 : 49); s += `<path d="M${x} ${y}L${X} ${Y}" class="tick"/>`; if (v % 40 === 0) { const [a, b] = pt(v, 39); s += `<text x="${a}" y="${b + 4}">${v}</text>`; } }
    this.needle.setAttribute('viewBox', '0 0 140 132'); this.needle.innerHTML = `${s}<g class="ibre"><path d="M66 70L70 14L74 70Z"/></g><circle cx="70" cy="70" r="7" class="gobek"/>`; this.hand = this.needle.querySelector('.ibre');
  }
  // Küçük harita: hattın tamamı, duraklar ve herkesin yeri
  route() {
    const { road } = this.race, all = road.strips.flatMap((s) => s.pts), x0 = min(...all.map((p) => p.x)), x1 = max(...all.map((p) => p.x)), y0 = min(...all.map((p) => p.y)), y1 = max(...all.map((p) => p.y)), W = 420, H = 300, k = min((W - 60) / (x1 - x0), (H - 70) / (y1 - y0)), ox = (W - (x1 - x0) * k) / 2, oy = 24; this.at = (x, y) => [ox + (x - x0) * k, oy + (y - y0) * k];
    const c = (this.base = document.createElement('canvas')), g = c.getContext('2d'); c.width = W; c.height = H; g.lineJoin = g.lineCap = 'round';
    const run = (pts, w, col, dash = []) => { g.strokeStyle = col; g.lineWidth = w; g.setLineDash(dash); g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(...this.at(p.x, p.y)) : g.moveTo(...this.at(p.x, p.y)))); g.stroke(); }; for (const s of road.strips.slice(1)) run(s.pts, 4, 'rgba(255,214,138,.6)', [2, 8]); run(road.main.pts, 13, 'rgba(10,8,20,.75)'); run(road.main.pts, 7, '#ffd68a'); g.setLineDash([]);
    for (const q of road.stops) { const [x, y] = this.at(q.x, q.y); g.fillStyle = '#17131f'; g.beginPath(); g.arc(x, y, q.last ? 11 : 7.5, 0, 7); g.fill(); g.fillStyle = q.last ? '#ff3d5a' : '#fff'; g.beginPath(); g.arc(x, y, q.last ? 7 : 4.5, 0, 7); g.fill(); }
  }
  note1(text, kind = '') { if ([...this.note.children].some((q) => q.textContent === text)) return; const el = h('p', { class: kind }, text); this.note.append(el); while (this.note.children.length > 3) this.note.firstChild.remove(); setTimeout(() => el.classList.add('out'), 1500); setTimeout(() => el.remove(), 1850); }

  hear(e) {
    const { race, me } = this, mine = e.id === me.id, name = (id) => race.byId.get(id)?.name;
    if (e.type === 'law') { const el = this.lawEls?.get(e.rule); if (el && (mine || race.byId.get(e.id) === race.first)) { el.classList.remove('hit'); void el.offsetWidth; el.classList.add('hit'); } if (mine) this.note1(this.said(e.rule), 'yasa'); }
    if (e.type === 'drop' && mine) this.note1(`+${e.pay} ₺`, 'para');
    if (e.type === 'close' && mine) this.note1('Sıyırdın', 'gaz');
    if (e.type === 'grab') { if (mine) this.note1(`${name(e.from)} yolcusunu sana kaptırdı`, 'para'); else if (e.from === me.id) this.note1(`${name(e.id)} yolcunu kaptı`, 'kotu'); }
    if (e.type === 'missed' && mine) this.note1(`${race.stops[e.stop].name} yolcusu durağını kaçırdı`, 'kotu');
    if (e.type === 'red' && mine) this.note1('Kırmızıda geçtin');
    if (e.type === 'gate' && mine) this.note1('Bariyeri kırdın', 'kotu');
    if (e.type === 'swap' && (mine || e.other === me.id)) this.note1(`${name(mine ? e.other : e.id)} ile yer değiştirdin`, 'yasa');
    if (e.type === 'finish') { if (mine) this.note1(`${e.rank}. vardın`, 'para'); else if (e.rank === 1) this.note1(`${name(e.id)} son durağa vardı`); }
  }

  update(dt) {
    this.el.hidden = !!this.race.over; if (this.race.over) return;
    const { race, me, last } = this, set = (k, v, fn) => { if (last[k] !== v) { last[k] = v; fn(v); } };
    set('place', me.place, (v) => { this.place.textContent = `${v}.`; });
    if ((this.tick = (this.tick ?? 0) + dt) > 0.2) { this.tick = 0; const order = [...race.buses].sort((a, b) => a.place - b.place); order.forEach((b, i) => { const { li, gap } = this.rows.get(b.id); if (this.list.children[i] !== li) this.list.insertBefore(li, this.list.children[i] ?? null); const t = b === me ? '' : b.done !== null ? 'vardı' : `${b.s >= me.s ? '+' : '−'}${metres(abs(b.s - me.s))} m`; if (gap.textContent !== t) gap.textContent = t; }); }
    const v = kmh(me.f ?? 0); this.show = (this.show ?? 0) + (v - (this.show ?? 0)) * min(1, dt * 12); set('speed', round(this.show), (x) => { this.speed.textContent = x; this.hand.setAttribute('transform', `rotate(${(min(200, x) / 200) * 250 - 125} 70 70)`); });
    [...this.tank.children].forEach((el, i) => set(`tank${i}`, round(max(0, min(1, me.tank - i)) * 50) / 50, (x) => { el.firstChild.style.width = `${x * 100}%`; el.classList.toggle('full', x === 1); })); set('boost', me.boost > 0, (x) => this.dash.classList.toggle('boost', x));
    set('cash', me.cash, (x) => { this.cash.textContent = `${x} ₺`; });
    set('seats', me.riders.map((r) => `${r.skin}/${r.to}/${r.sour}`).join(), () => { [...this.seats.children].forEach((el, i) => { const r = me.riders[i]; el.style.backgroundImage = r ? face(r.skin) : ''; el.className = r ? (r.sour ? 'dolu kustu' : 'dolu') : ''; el.dataset.stop = r ? (r.sour ? 'kaçtı' : race.stops[r.to].name) : ''; }); });
    // İnecek var: en yakın durakta ineceklerden biri seslenir
    const next = race.stops.find((q) => !q.last && q.s > me.s - 150 && me.riders.some((r) => r.to === q.i && !r.sour)), d = next ? next.s - me.s : 1e9, on = next && d < 2600 && me.done === null && race.t > 0; set('call', on ? next.i : -1, (x) => { this.call.hidden = x < 0; if (x >= 0) { const who = me.riders.filter((r) => r.to === x && !r.sour); this.call.replaceChildren(h('i', { style: { 'background-image': face(who[0].skin) } }), h('p', {}, h('b', {}, 'Müsait bir yerde!'), h('span', {}, `${next.name} durağı${who.length > 1 ? `, ${who.length} kişi` : ''}`)), (this.callAt = h('u'))); } }); if (on) { const t = d > 160 ? far(d) : abs(me.f) > 250 ? 'yavaşla' : 'kapı açık'; if (this.callAt.textContent !== t) this.callAt.textContent = t; this.call.classList.toggle('yakin', d < 700); }
    set('left', me.done !== null ? 'Vardın' : `Son durağa ${far(max(0, race.road.finish - me.s))}`, (x) => { this.left.textContent = x; });
    const wait = race.closeAt !== null && !race.over ? max(0, ceil(race.closeAt - race.t)) : null; set('close', wait, (x) => { this.close.hidden = x === null; if (x !== null) this.close.replaceChildren(h('span', {}, 'Vapur kalkıyor'), h('b', {}, String(x))); this.close.style.setProperty('--k', (x ?? 0) / CLOSING); });
    const fx = Object.keys(EFFECT).filter((k) => me.fx[k] > 0); set('fx', fx.join(), () => this.fx.replaceChildren(...fx.map((k) => h('p', { key: k }, EFFECT[k][0], h('i'))))); for (const el of this.fx.children) el.lastChild.style.width = `${min(1, me.fx[el.dataset.key] / EFFECT[el.dataset.key][1]) * 100}%`; set('dark', me.fx.dark > 0, (x) => this.shade.classList.toggle('on', x));
    // Ters yöne gidene hatırlatma
    this.wrong = me.done === null && Math.cos(me.a - me.ra) < -0.2 && (me.f ?? 0) > 60 ? (this.wrong ?? 0) + dt : 0; set('wrong', this.wrong > 0.8, (x) => { this.back.hidden = !x; });
    const g = this.map.getContext('2d'); g.clearRect(0, 0, 420, 300); g.drawImage(this.base, 0, 0); for (const b of [...race.buses].sort((a, b) => (a === me) - (b === me))) { const [x, y] = this.at(b.X ?? b.x, b.Y ?? b.y), r = b === me ? 12 : 8; g.fillStyle = b === me ? '#fff' : '#17131f'; g.beginPath(); g.arc(x, y, r + 2.5, 0, 7); g.fill(); g.fillStyle = COLORS[b.color].hex; g.beginPath(); g.arc(x, y, r - 0.5, 0, 7); g.fill(); }
    for (const t of this.view.tags) { const el = this.tag.get(t.b); if (!el) continue; el.style.opacity = t.on ? (t.w > 1500 ? 0.55 : 1) : 0; if (t.on) el.style.transform = `translate(${t.x.toFixed(1)}px, ${t.y.toFixed(1)}px) translate(-50%, -100%) scale(${max(0.7, min(1.1, 520 / t.w)).toFixed(2)})`; }
  }
}
