// Direksiyondaki göstergeler: kasalar, yolcular, çökme ya da çevirme tuşu, semtin haritası, gecenin kalanı.
import { h, dot } from '../dom.js';
import { COLORS } from '../shared.js';
import { face } from '../durak/hud.js';
import { DUCK, FARE, FULL, GATE, LAST, SEATS, lawText } from './rules.js';
import { shown, spotted, standing } from './chase.js';
import { ISLE, SHORE, TALL, WIDE } from './map.js';
const { max, min, floor, round, ceil, hypot, abs } = Math;
export const metres = (u) => round(u / 14), clock = (t) => { const s = max(0, ceil(t)); return `${floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
const EFFECT = { slick: ['Kayıyor', 3], flip: ['Direksiyon ters', 3], dark: ['Farlar söndü', 6], flat: ['Lastik patladı', 4], giant: ['Dev oldu', 5], ghost: ['Hayalet', 4], stuck: ['Korna takıldı', 5], seen: ['Yerin belli', 8], turbo: ['Gaz köklendi', 4] };
export const badge = () => h('em', { class: 'cv-rozet', title: 'Bu gecenin zabıtası' }, 'zabıta');
const MAP = 480, MAPH = round(MAP * ((SHORE + 60) / WIDE));

export class Hud {
  // said: yasanın sözü (oyunda yasalar ve kasalar odanın kendi panolarında durur), guest: direksiyonda değil, izliyor
  constructor(root, race, me, view, { said = null, guest = false } = {}) {
    Object.assign(this, { root, race, me, view, last: {}, said: said ?? ((id) => lawText(race.rules.find((r) => r.id === id))), beat: 0 });
    const $ = (cls, ...kids) => h('div', { class: cls }, ...kids), P = (cls, ...kids) => h('p', { class: cls }, ...kids);
    this.list = h('ol'); this.rows = new Map();
    for (const b of race.rides) { const cash = h('i'), tool = h('b'), li = h('li', { class: b === me && !guest ? 'me' : '' }, dot(b.color), h('span', {}, b.name), b.cop && badge(), !b.bot && h('small', { 'data-ping': b.id, class: 'ping' }), tool, cash); this.rows.set(b.id, { li, cash, tool }); this.list.append(li); }
    this.rank = $('cv-kasalar', this.list); this.laws = $('cv-yasalar'); if (!said) this.setLaws();
    // Alttaki pano: para, yolcular, boşluk tuşu
    this.cash = h('b'); this.sub = h('span'); this.key = h('kbd', {}, 'Boşluk'); this.word = h('span'); this.fill = h('i'); this.act = $('cv-tus', this.fill, this.key, this.word);
    if (!me.cop) { this.seats = $('cv-koltuk', ...Array.from({ length: SEATS }, () => h('i'))); this.stand = $('cv-ayakta', ...Array.from({ length: FULL - SEATS }, () => h('i'))); }
    this.dash = $(`cv-pano${me.cop ? ' memur' : ''}`, P('para', this.cash, this.sub), !me.cop && $('cv-yolcu', this.seats, this.stand), this.act);
    this.map = h('canvas', { width: MAP, height: MAPH }); this.time = h('b'); this.sand = h('i'); this.plan = $('cv-harita', P('kalan', h('span', {}, 'Sabaha'), this.time), $('cv-serit', this.sand), this.map);
    this.call = $('cv-is'); this.call.hidden = true; this.note = $('cv-not'); this.fx = $('cv-etki'); this.role = $('cv-rol'); this.role.hidden = true; this.shade = $('cv-karanlik');
    this.tags = $('cv-ad'); this.tag = new Map(race.rides.filter((b) => b !== me).map((b) => { const el = h('span', { class: b.cop ? 'memur' : '', style: { opacity: 0 } }, dot(b.color), b.name); this.tags.append(el); return [b, el]; }));
    this.el = $(`cv-hud${guest ? ' izleyen' : ''}`, this.shade, this.tags, !said && this.rank, !said && this.laws, this.fx, this.dash, this.plan, this.call, this.note, this.role); root.append(this.el); this.streets(); this.roleCard(guest);
  }
  // Boş kart yasası varken listede ihbar düğmesi durur. button(id): düğme ya da boş
  reports(button) { for (const [id, { tool }] of this.rows) { const b = button(id); if (!!b !== !!tool.firstChild) tool.replaceChildren(...(b ? [b] : [])); } }
  setLaws() { const { rules } = this.race; this.lawEls = new Map(rules.map((r) => [r.id, h('li', {}, lawText(r))])); this.laws.replaceChildren(h('h2', {}, 'Semtin yasası'), rules.length ? h('ol', {}, ...this.lawEls.values()) : h('p', {}, 'Henüz yasa yok. İlkini bu gecenin en az kazananı yazar.')); }
  // Gecenin başında: bu gece kimsin
  roleCard(guest) {
    const { me, race } = this, chief = race.cop, k = (x) => h('kbd', {}, x);
    this.role.classList.toggle('memur', !!me.cop); this.role.replaceChildren(h('h2', {}, guest ? 'Geceyi izliyorsun' : me.cop ? 'Bu gece zabıta sensin' : 'Dolmuş sende'), h('p', {}, ...(guest ? ['Sıradaki gece direksiyondasın.'] : me.cop ? ['Ayakta yolcu taşıyanın dibinde dur, cezayı kes. ', k('Boşluk'), ' sokağa çevirme kurar.'] : ['Duraktan al, gideceği yere bırak. Ayakta yolcu yasak: zabıta yaklaşınca ', k('Boşluk'), ' çöktürür.'])), ...(!me.cop && chief ? [h('p', { class: 'kim' }, dot(chief.color), h('b', {}, chief.name), ' bu gecenin zabıtası')] : []));
  }
  // Semtin krokisi bir kez çizilir
  streets() {
    const { town } = this.race, k = MAP / WIDE; this.k = k; const c = (this.base = document.createElement('canvas')), g = c.getContext('2d'); c.width = MAP; c.height = MAPH; g.lineJoin = g.lineCap = 'round'; g.fillStyle = '#131a35'; g.fillRect(0, 0, MAP, MAPH); g.fillStyle = '#1d4a78'; g.fillRect(0, SHORE * k, MAP, 99);
    for (const [grow, wide, thin] of [[7, '#0a0e20', '#0a0e20'], [0, '#7d88b4', '#525c8a']]) for (const s of town.strips) { g.strokeStyle = s.alley ? thin : wide; g.lineWidth = s.half * 2 * k * (s.alley ? 0.8 : 1) + grow; g.beginPath(); s.pts.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](p.x * k, p.y * k)); g.stroke(); }
    g.fillStyle = '#7d88b4'; g.beginPath(); g.arc(ISLE.x * k, ISLE.y * k, 19, 0, 7); g.fill(); g.fillStyle = '#ffe2a0'; g.strokeStyle = '#0a0e20'; g.lineWidth = 3; g.beginPath(); g.arc(ISLE.x * k, ISLE.y * k, 7, 0, 7); g.fill(); g.stroke(); void TALL;
  }
  note1(text, kind = '') { if ([...this.note.children].some((q) => q.textContent === text)) return; const el = h('p', { class: kind }, text); this.note.append(el); while (this.note.children.length > 3) this.note.firstChild.remove(); setTimeout(() => el.classList.add('out'), 1700); setTimeout(() => el.remove(), 2050); }

  hear(e) {
    const { race, me } = this, mine = e.id === me.id, name = (id) => race.byId.get(id)?.name;
    if (e.type === 'law') { const el = this.lawEls?.get(e.rule); if (el && mine) { el.classList.remove('hit'); void el.offsetWidth; el.classList.add('hit'); } if (mine) this.note1(this.said(e.rule), 'yasa'); }
    if (e.type === 'drop' && mine) { this.sum = (race.t - (this.sumAt ?? -9) < 1.4 ? this.sum : 0) + e.pay; this.sumAt = race.t; for (const q of this.note.children) if (q.classList.contains('para')) q.remove(); this.note1(`+${this.sum}₺`, 'para'); }
    if (e.type === 'ceza') { if (mine) this.note1(`Ceza yedin: ${e.pay}₺${e.n ? `, ${e.n} yolcu indi` : ''}`, 'kotu'); else if (e.by === me.id) this.note1(`${name(e.id)}, ${e.pay}₺ ceza`, 'para'); }
    if (e.type === 'grab') { if (mine) this.note1(`${name(e.from)} yolcusunu sana kaptırdı`, 'para'); else if (e.from === me.id) this.note1(`${name(e.id)} yolcunu kaptı`, 'kotu'); }
    if (e.type === 'flee' && mine) this.note1('Bir yolcun atladı', 'kotu');
    if (e.type === 'yuttu' && mine) this.note1('Memur yuttu, geçtin', 'iyi');
    if (e.type === 'bos' && mine) this.note1('Ayakta yolcun yok');
    if (e.type === 'olmaz' && mine) this.note1(e.why);
    if (e.type === 'cevirme' && mine) this.note1('Çevirme kuruldu', 'iyi');
    if (e.type === 'dustu' && mine) this.note1(`${e.pay}₺ düşürdün`, 'kotu');
    if (e.type === 'ihbar' && me.cop) { for (const q of this.note.children) if (q.classList.contains('ihbar')) q.remove(); this.note1(`İhbar: ${race.stops[e.stop].name} durağında ayakta yolcu`, 'ihbar'); }
    if (e.type === 'son') this.note1(`Sabaha ${LAST} saniye`, 'son');
  }

  // Ne yapmalı: dolmuşta sıradaki durak, zabıtada en yakın kaçak
  job() {
    const { race, me } = this, far = (q) => hypot((q.X ?? q.x) - me.x, (q.Y ?? q.y) - me.y), best = (list) => list.reduce((a, q) => (!a || far(q) < far(a) ? q : a), null);
    if (me.fx.held > 0) return { id: 'dur', color: '#ff4a4a', head: me.cop ? 'Motor stop etti' : 'Çevrildin', sub: me.cop ? '' : 'makbuz yazılıyor' };
    if (me.cop) { const q = best(race.buses.filter((b) => spotted(b) && standing(b))); return q ? { id: `k${q.id}/${standing(q)}`, color: COLORS[q.color].hex, head: q.name, sub: shown(q) ? `ayakta ${standing(q)} yolcu` : 'yolcular çöktü', far: far(q) } : { id: 'yok', color: '#8b97c9', head: 'Görünürde kaçak yok', sub: 'işlek duraklara bak' }; }
    const to = best(race.stops.filter((q) => me.riders.some((r) => r.to === q.i))); if (to) { const n = me.riders.filter((r) => r.to === to.i).length; return { id: `i${to.i}/${n}`, color: to.color, head: `${to.name} durağı`, sub: `${n} yolcu inecek, ${n * FARE}₺`, far: far(to), stop: to }; }
    const q = best(race.stops.filter((s) => s.folk.length)); return q && { id: `b${q.i}/${q.folk.length}/${q.to}`, color: q.color, head: `${q.name} durağı`, sub: `${q.folk.length} kişi bekliyor, gidecekleri yer ${race.stops[q.to].name}`, far: far(q), stop: q };
  }

  update(dt) {
    this.el.hidden = !!race_over(this.race); if (this.race.over) return;
    const { race, me, last } = this, set = (k, v, fn) => { if (last[k] !== v) { last[k] = v; fn(v); } }, now = race.t;
    if ((this.beat -= dt) <= 0) {
      this.beat = 0.2; const order = [...race.rides].sort((a, b) => b.cash - a.cash || a.i - b.i); order.forEach((b, i) => { const { li, cash } = this.rows.get(b.id); if (this.list.children[i] !== li) this.list.insertBefore(li, this.list.children[i] ?? null); const t = `${b.cash}₺`; if (cash.textContent !== t) cash.textContent = t; });
      const j = this.job(); set('job', j?.id ?? '', () => { this.call.hidden = !j; if (j) { this.call.style.setProperty('--d', j.color); this.call.replaceChildren(h('i'), h('p', {}, h('b', {}, j.head), j.sub && h('span', {}, j.sub)), (this.away = h('u'))); } }); if (j) set('away', j.far === undefined ? '' : j.stop && j.far < 190 ? (abs(me.f) > 230 ? 'yavaşla' : 'kapı açık') : `${metres(j.far)} m`, (t) => { this.away.textContent = t; }); if (j && this.away.textContent !== last.away) this.away.textContent = last.away;
      this.corners();
    }
    this.show = (this.show ?? me.cash) + (me.cash - (this.show ?? me.cash)) * min(1, dt * 9); set('cash', round(this.show), (x) => { this.cash.textContent = `${x}₺`; }); set('role', now < 1.2, (x) => { this.role.hidden = !x; });
    if (me.cop) {
      set('sub', me.tally.fined ? `${me.tally.fined} ceza kestin` : 'henüz ceza yok', (x) => { this.sub.textContent = x; }); const wait = max(0, me.gateAt - max(0, now)), spot = this.view.hint, why = spot?.why; set('act', wait > 0 ? 'bekle' : why ? why : 'hazir', (x) => { this.act.dataset.hal = x === 'hazir' || x === 'bekle' ? x : 'olmaz'; this.word.textContent = x === 'hazir' ? 'Çevirme kur' : x === 'bekle' ? 'Memurlar yolda' : x; }); this.fill.style.width = `${(1 - min(1, wait / GATE.rest)) * 100}%`;
    } else {
      set('sub', me.riders.length ? `${me.riders.length} yolcu` : 'dolmuş boş', (x) => { this.sub.textContent = x; }); set('yolcu', `${me.riders.map((r) => `${r.skin}/${r.to}`).join()}~${me.duck > 0}`, () => { [...this.seats.children, ...this.stand.children].forEach((el, i) => { const r = me.riders[i]; el.style.backgroundImage = r ? face(r.skin) : ''; el.className = r ? 'dolu' : ''; el.style.setProperty('--d', r ? race.stops[r.to].color : '#0000'); }); this.stand.classList.toggle('coktu', me.duck > 0); });
      const wait = now > 0 ? max(0, me.duckAt - now) : 0, n = standing(me); set('act', me.duck > 0 ? 'cok' : wait > 0 ? 'bekle' : n ? 'hazir' : 'bos', (x) => { this.act.dataset.hal = x; this.word.textContent = { cok: 'Çöktüler, nefes yok', bekle: 'Dizleri tutuldu', hazir: 'Çökün!', bos: 'Ayakta yolcu yok' }[x]; }); this.fill.style.width = `${(me.duck > 0 ? me.duck / DUCK.hold : 1 - min(1, wait / DUCK.rest)) * 100}%`; set('tehlike', me.close || me.ring > 0, (x) => this.dash.classList.toggle('tehlike', !!x));
    }
    const left = race.night - max(0, now); set('time', clock(left), (x) => { this.time.textContent = x; }); set('late', left <= LAST, (x) => this.plan.classList.toggle('son', x)); this.sand.style.width = `${max(0, min(1, left / race.night)) * 100}%`;
    const fx = Object.keys(EFFECT).filter((k) => me.fx[k] > 0); set('fx', fx.join(), () => this.fx.replaceChildren(...fx.map((k) => h('p', { key: k }, EFFECT[k][0], h('i'))))); for (const el of this.fx.children) el.lastChild.style.width = `${min(1, me.fx[el.dataset.key] / EFFECT[el.dataset.key][1]) * 100}%`;
    set('dark', me.fx.dark > 0, (x) => this.shade.classList.toggle('on', x)); if (me.fx.dark > 0) { const { view } = this, [x, y] = view.at(me.X, me.Y), a = me.A; this.shade.style.setProperty('--x', `${x / view.dpr + Math.cos(a) * 70}px`); this.shade.style.setProperty('--y', `${y / view.dpr + Math.sin(a) * 70}px`); }
    this.paint(); for (const t of this.view.tags) { const el = this.tag.get(t.b); if (!el) continue; el.style.opacity = t.on ? 1 : 0; if (t.on) el.style.transform = `translate(${t.x.toFixed(1)}px, ${t.y.toFixed(1)}px) translate(-50%, -100%)`; }
  }
  // Harita. Dolmuş zabıtayı burada göremez, yalnızca sirenini duyar; zabıta ayakta yolcu taşıyanı görür
  paint() {
    const { race, me, k } = this, g = this.map.getContext('2d'), blink = 0.5 + 0.5 * Math.sin(performance.now() / 110), ring = (x, y, r, color, edge = '#0a0e20') => { g.fillStyle = edge; g.beginPath(); g.arc(x * k, y * k, r + 3, 0, 7); g.fill(); g.fillStyle = color; g.beginPath(); g.arc(x * k, y * k, r, 0, 7); g.fill(); }; g.drawImage(this.base, 0, 0);
    for (const q of race.stops) { const mine = !me.cop && me.riders.some((r) => r.to === q.i); if (mine) { g.strokeStyle = q.color; g.globalAlpha = 0.35 + 0.65 * blink; g.lineWidth = 4; g.beginPath(); g.arc(q.x * k, q.y * k, 17, 0, 7); g.stroke(); g.globalAlpha = 1; } g.fillStyle = '#0a0e20'; g.beginPath(); g.roundRect(q.x * k - 11, q.y * k - 11, 22, 22, 6); g.fill(); g.fillStyle = q.color; g.globalAlpha = mine || q.folk.length ? 1 : 0.4; g.beginPath(); g.roundRect(q.x * k - 8, q.y * k - 8, 16, 16, 4); g.fill(); g.globalAlpha = 1; }
    if (me.cop) for (const q of race.gates) { g.strokeStyle = '#ff4a4a'; g.lineWidth = 5; const s = Math.sin(q.a), c = Math.cos(q.a); g.beginPath(); g.moveTo((q.x - s * 150) * k, (q.y + c * 150) * k); g.lineTo((q.x + s * 150) * k, (q.y - c * 150) * k); g.stroke(); }
    for (const b of race.rides) { if (b === me || (b.cop && !(b.fx.seen > 0))) continue; const hot = me.cop && spotted(b); if (me.cop && !hot) continue; if (hot) { g.strokeStyle = '#ff4a4a'; g.lineWidth = 4; g.globalAlpha = 1 - blink * 0.7; g.beginPath(); g.arc(b.X * k, b.Y * k, 15 + blink * 6, 0, 7); g.stroke(); g.globalAlpha = 1; } ring(b.X, b.Y, hot ? 9 : 5.5, COLORS[b.color].hex); }
    const c = Math.cos(me.A), s = Math.sin(me.A), x = me.X * k, y = me.Y * k; g.fillStyle = '#fff'; g.strokeStyle = '#0a0e20'; g.lineWidth = 3.5; g.lineJoin = 'round'; g.beginPath(); g.moveTo(x + c * 19, y + s * 19); g.lineTo(x - c * 11 - s * 12, y - s * 11 + c * 12); g.lineTo(x - c * 5, y - s * 5); g.lineTo(x - c * 11 + s * 12, y - s * 11 - c * 12); g.closePath(); g.stroke(); g.fill();
  }
  // Kenardaki işaretler göstergelerin altında kalmasın
  corners() { const box = this.root.getBoundingClientRect(); this.view.avoid = [...document.querySelectorAll(AVOID)].map((el) => el.getBoundingClientRect()).filter((r) => r.width && r.height).map((r) => [r.left - box.left, r.top - box.top, r.right - box.left, r.bottom - box.top]); }
}
const AVOID = '.cv-hud .cv-pano, .cv-hud .cv-harita, .cv-hud .cv-is, .cv-hud .cv-kasalar, .cv-hud .cv-yasalar, #hud #scores, #hud #laws', race_over = (r) => r.over;
