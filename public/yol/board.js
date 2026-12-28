// Yarışçının önündeki göstergeler, şantiye levhaları gibi: yuvarlak sıra levhası, kova, yoldaki parçalar, mavi pafta.
import { dot, h } from '../dom.js';
import { COLORS } from '../shared.js';
import { card } from './works-art.js';
import { WORKS, label } from './works.js';
import { mark } from './bucket.js';
import { CLOSING } from './race.js';
const { max, min, round, abs, ceil } = Math, W = 420, H = 260, metres = (u) => round(abs(u) / 14);

const icons = new Map(); // parçanın küçük resmi: bir kez çizilir
export function icon(p) { const key = `${p.kind}|${p.side}`; if (!icons.has(key)) icons.set(key, card(Object.assign(document.createElement('canvas'), { width: 168, height: 96 }), { ...p, off: 0, id: 1 }, { t: 0.6, a: 2.4 }, 236, p.kind === 'bant' ? p.side * 52 : 0).toDataURL()); return icons.get(key); }
// Mavi pafta: yol, başlangıç çizgisi ve parçalar. at(x, y): dünyadaki yerin resimdeki karşılığı
export function sheet(road, works, W, H) {
  const { x0, x1, y0, y1 } = road.box, u = W / 420, k = min((W - 56 * u) / (x1 - x0), (H - 56 * u) / (y1 - y0)), ox = (W - (x1 - x0) * k) / 2, oy = (H - (y1 - y0) * k) / 2, c = document.createElement('canvas'), g = c.getContext('2d'), at = (c.at = (x, y) => [ox + (x - x0) * k, oy + (y - y0) * k]); c.width = W; c.height = H; g.lineJoin = 'round';
  g.fillStyle = '#1f55a0'; g.fillRect(0, 0, W, H); g.strokeStyle = 'rgba(236,246,255,.13)'; g.lineWidth = 1.5 * u; g.beginPath(); for (let x = 20 * u; x < W; x += 28 * u) { g.moveTo(x, 0); g.lineTo(x, H); } for (let y = 18 * u; y < H; y += 28 * u) { g.moveTo(0, y); g.lineTo(W, y); } g.stroke();
  for (const [w, col] of [[27, '#ecf6ff'], [22, '#163f80']]) { g.lineWidth = w * u; g.strokeStyle = col; g.beginPath(); road.main.pts.forEach((p, i) => (i ? g.lineTo(...at(p.x, p.y)) : g.moveTo(...at(p.x, p.y)))); g.closePath(); g.stroke(); }
  const s = road.at(0), a = at(s.x, s.y); g.fillStyle = '#fff'; g.fillRect(a[0] - 3 * u, a[1] - 11 * u, 6 * u, 22 * u); for (const p of works) { const q = road.at(p.s), [x, y] = at(q.x, q.y); g.save(); g.translate(x, y); g.scale(u, u); g.beginPath(); g.moveTo(0, -14); g.lineTo(14, 11); g.lineTo(-14, 11); g.closePath(); g.lineWidth = 6; g.strokeStyle = '#1c2430'; g.stroke(); g.fillStyle = '#f2c230'; g.fill(); g.fillStyle = COLORS[p.owner.color].hex; g.beginPath(); g.arc(0, 4, 5, 0, 7); g.fill(); g.restore(); }
  return c;
}
// Kovanın yandan resmi; taşlar dolunca belirir
const KOVA = `<svg viewBox="0 0 92 66" aria-hidden="true"><g class="tas"><circle cx="27" cy="21" r="9"/><circle cx="42" cy="13" r="10"/><circle cx="58" cy="16" r="9"/><circle cx="35" cy="26" r="9"/><circle cx="52" cy="26" r="10"/><circle cx="68" cy="25" r="7"/></g><path class="kap" d="M8 22H82L88 30L74 58Q72 61 68 61H30Q17 60 13 46Z"/><path class="dis" d="M13 46Q17 60 30 61H68"/></svg>`;

export class Board {
  // rank: canlı sıra; oyunda odanın kendi panosuna taşınır. guest: yarışta değil, izliyor
  constructor(root, race, me, view, { guest = false } = {}) {
    Object.assign(this, { race, me, view, last: {} }); const $ = (cls, ...kids) => h('div', { class: cls }, ...kids);
    this.place = h('b'); this.lap = h('span'); this.list = h('ol'); this.rows = new Map(race.rigs.map((b) => { const gap = h('i'), li = h('li', { class: b === me ? 'me' : '' }, dot(b.color), h('span', {}, b.name), !b.bot && h('small', { 'data-ping': b.id, class: 'ping' }), gap); this.list.append(li); return [b.id, { li, gap }]; }));
    this.bucket = $('st-kova-resim'); this.bucket.innerHTML = KOVA; this.word = h('span'); this.key = h('kbd', {}, 'Boşluk'); this.kova = $('st-kova', this.bucket, h('p', {}, this.key, this.word));
    this.map = h('canvas', { width: W, height: H }); this.note = $('st-note'); this.close = $('st-kapan'); this.close.hidden = true; this.back = h('p', { class: 'st-ters' }, 'Ters yöndesin ', h('kbd', {}, 'R'), ' yola döndürür'); this.back.hidden = true;
    this.tags = $('st-tags'); this.tag = new Map(race.rigs.filter((b) => b !== me).map((b) => { const el = h('span', {}, b.name); el.style.setProperty('--c', COLORS[b.color].hex); this.tags.append(el); return [b, el]; }));
    this.works = new Map(race.works.map((p) => { const far = h('i'), li = h('li', {}, h('img', { src: icon(p), alt: '' }), h('span', {}, label(p)), far); return [p, { li, far }]; }));
    this.rank = $('st-sira', $('st-levha', this.place), h('p', { class: 'st-tur' }, 'Tur ', this.lap), this.list); this.el = $(`st-hud${guest ? ' izleyen' : ''}`, this.tags, this.rank, $('st-liste', h('h2', {}, 'Yol çalışmaları'), race.works.length ? h('ol', {}, ...[...this.works.values()].map((q) => q.li)) : h('p', {}, 'Yol tertemiz. İlk parçayı bu yarışın sonuncusu koyar.')), this.kova, $('st-harita', this.map), this.note, this.close, this.back); root.append(this.el); this.base = sheet(race.road, race.works, W, H); this.at = this.base.at;
  }
  end() { this.el.remove(); this.rank.remove(); }
  say(text, kind = '') { if ([...this.note.children].some((q) => q.textContent === text)) return; const el = h('p', { class: kind }, text); this.note.append(el); while (this.note.children.length > 2) this.note.firstChild.remove(); setTimeout(() => el.classList.add('out'), 1500); setTimeout(() => el.remove(), 1850); }
  hear(e) {
    const { race, me } = this, mine = e.id === me.id, name = (id) => race.byId.get(id)?.name; if (e.type === 'usta' && mine) this.say(e.word, 'iyi');
    if (e.type === 'is' && mine && ['dustu', 'gate', 'savruldu'].includes(e.what)) this.say({ dustu: 'Çukura düştün', gate: 'Bariyeri kırdın', savruldu: 'Tabela savurdu' }[e.what], 'kotu');
    if (e.type === 'gomdu' || e.type === 'moloz') { if (e.by === me.id && !mine) this.say(`${name(e.id)} molozunu yedi`, 'iyi'); else if (mine && e.by !== me.id) this.say(e.type === 'gomdu' ? `${name(e.by)} üstüne moloz döktü` : `${name(e.by)} molozuna girdin`, 'kotu'); else if (mine) this.say('Kendi molozuna girdin', 'kotu'); }
    if (e.type === 'devir') { if (mine) this.say(`${name(e.other)} havada`, 'iyi'); else if (e.other === me.id) this.say(`${name(e.id)} seni kaldırdı`, 'kotu'); } if (e.type === 'orttu' && mine) this.say(e.work.kind === 'yag' ? 'Yağı molozla örttün' : 'Çukuru doldurdun', 'iyi');
    if (e.type === 'tur' && mine) this.say(e.lap === race.laps - 1 ? 'Son tur' : `${e.lap + 1}. tur`); if (e.type === 'finish') { if (mine) this.say(`${e.rank}. vardın`); else if (e.rank === 1) this.say(`${name(e.id)} çizgiyi geçti`); }
  }
  update(dt) {
    if (this.race.over) return; const { race, me, last } = this, set = (k, v, fn) => { if (last[k] !== v) { last[k] = v; fn(v); } }; set('place', me.place, (v) => { this.place.textContent = v; }); set('lap', min(race.laps, (me.lap ?? 0) + 1), (x) => { this.lap.textContent = `${x}/${race.laps}`; });
    if ((this.tick = (this.tick ?? 1) + dt) > 0.2) {
      this.tick = 0; [...race.rigs].sort((a, b) => a.place - b.place).forEach((b, i) => { const { li, gap } = this.rows.get(b.id); if (this.list.children[i] !== li) this.list.insertBefore(li, this.list.children[i] ?? null); const t = b === me ? '' : b.done !== null ? 'vardı' : `${b.run >= me.run ? '+' : '−'}${metres(b.run - me.run)} m`; if (gap.textContent !== t) gap.textContent = t; });
      // Yaklaşılan parça listede öne çıkar
      let near = null; for (const [p] of this.works) { const d = race.road.mod(p.s - WORKS[p.kind].len / 2 - me.s); if (d < 1700 && (!near || d < near.d)) near = { p, d }; } for (const [p, { li, far }] of this.works) { const on = near?.p === p && me.done === null; li.classList.toggle('yakin', on); const t = on ? `${metres(near.d)} m` : ''; if (far.textContent !== t) far.textContent = t; }
    }
    // Kovanın o an ne işe yarayacağı
    const state = me.load ? 'dolu' : mark(race, me) ? 'kaldir' : 'bos'; set('kova', state, (x) => { this.kova.className = `st-kova ${x}`; this.key.hidden = x === 'bos'; this.word.textContent = { dolu: 'Molozu savur', kaldir: 'Öndekini kaldır', bos: 'Kova boş, molozun içinden geç' }[x]; });
    const wait = race.closeAt !== null ? max(0, ceil(race.closeAt - race.t)) : null; set('close', wait, (x) => { this.close.hidden = x === null; if (x !== null) this.close.replaceChildren(h('span', {}, 'Yol kapanıyor'), h('b', {}, String(x))); this.close.style.setProperty('--k', (x ?? 0) / CLOSING); });
    this.wrong = me.done === null && Math.cos(me.a - me.ra) < -0.2 && (me.f ?? 0) > 60 ? (this.wrong ?? 0) + dt : 0; set('wrong', this.wrong > 0.8, (x) => { this.back.hidden = !x; });
    const g = this.map.getContext('2d'); g.drawImage(this.base, 0, 0); for (const b of [...race.rigs].sort((a, q) => (a === me) - (q === me))) { const [x, y] = this.at(b.X, b.Y), r = b === me ? 13 : 9; g.fillStyle = b === me ? '#fff' : '#0e2a56'; g.beginPath(); g.arc(x, y, r + 2.5, 0, 7); g.fill(); g.fillStyle = COLORS[b.color].hex; g.beginPath(); g.arc(x, y, r - 0.5, 0, 7); g.fill(); }
    for (const t of this.view.tags) { const el = this.tag.get(t.b); if (!el) continue; el.style.opacity = t.on && t.b.done === null ? 1 : 0; if (t.on) el.style.transform = `translate(${t.x.toFixed(1)}px, ${t.y.toFixed(1)}px) translate(-50%, -100%)`; }
  }
}
