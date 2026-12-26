// Derbinin göstergeleri: skor tabelası, yasalar, meşale ve VAR hakkı, hakemin kaçırdığı an, gol yazısı.
import { h, dot } from '../dom.js';
import { GOALS, PRIM, TEAMS, lawText } from './rules.js';
import { COLORS } from '../shared.js';
const { max, min, round, floor, ceil } = Math;
const EFFECT = { dev: ['Dev oldun', 6], cuce: ['Cüce oldun', 6], kayar: ['Buzda gibisin', 5], ters: ['Yönünü şaşırdın', 3], barut: ['Ayağın barut', 12], yapisik: ['Top yapışık', 5], forma: ['Rakip formasındasın', 8], uyku: ['', 4] };
const PRIMS = { asist: 'Golün pası senden', calma: 'Topu çaldın', blok: 'Şutu kestin' };
export const kmh = (v) => round(v * 0.1);

export class Hud {
  // said: yasanın söylenişi; oyunda verilir ve yasa kâğıdı ortak panoda durur. guest: maçı izleyen
  constructor(root, m, me, view, { said = null, guest = false } = {}) {
    Object.assign(this, { m, me, view, guest, last: {}, lawEls: new Map() }); if (said) this.said = said; const $ = (cls, ...kids) => h('div', { class: cls }, ...kids), K = (k) => h('kbd', {}, k);
    this.score = [0, 1].map(() => h('b')); this.clock = h('span'); this.board = $('db-skor', ...[0, 1].flatMap((i) => { const name = h('p', { style: { '--c': TEAMS[i].color } }, TEAMS[i].name); return i ? [this.score[1], name] : [name, this.score[0]]; }), this.clock);
    this.laws = $('db-yasa'); if (said) this.laws.hidden = true; else this.setLaws(); this.note = $('db-not');
    this.fire = h('i'); this.torch = $('db-hak', K('E'), h('p', {}, 'Meşale'), h('u', {}, this.fire)); this.tape = h('small'); this.video = $('db-hak', K('V'), h('p', {}, 'VAR'), this.tape); this.rest = h('i'); this.slide = $('db-hak', K('Boşluk'), h('p', {}, 'Kay'), h('u', {}, this.rest)); this.card = h('em'); this.card.hidden = true; this.own = $('db-ben', this.torch, this.slide, this.video, this.card);
    this.missed = $('db-kacan'); this.missed.hidden = true; this.fx = $('db-etki'); this.shout = $('db-gol'); this.shout.hidden = true; this.arrow = $('db-ok', h('span')); this.arrow.hidden = true;
    this.own.hidden = guest; this.el = $('db-hud', this.board, this.laws, this.own, this.missed, this.fx, this.note, this.shout, this.arrow); root.append(this.el);
  }
  said(id) { const r = this.m.rules.find((q) => q.id === id); return r ? lawText(r) : ''; }
  setLaws() { const { rules } = this.m; this.lawEls = new Map(rules.map((r) => [r.id, h('li', {}, lawText(r))])); this.laws.replaceChildren(h('h2', {}, 'Oyunun yasası'), rules.length ? h('ol', {}, ...this.lawEls.values()) : h('p', {}, 'Henüz yasa yok. İlkini, golü yiyen yazar.')); }
  say(text, kind = '') { if ([...this.note.children].some((q) => q.textContent === text && !q.classList.contains('out'))) return; const el = h('p', { class: kind }, text); this.note.append(el); while (this.note.children.length > 3) this.note.firstChild.remove(); setTimeout(() => el.classList.add('out'), 1900); setTimeout(() => el.remove(), 2250); }

  hear(e) {
    const { m, me } = this, mine = e.id === me.id, name = (id) => m.byId.get(id)?.name ?? '', T = (s) => TEAMS[s].name;
    if (e.type === 'law') { const el = this.lawEls.get(e.rule); if (el) { el.classList.remove('hit'); void el.offsetWidth; el.classList.add('hit'); } if (mine) this.say(this.said(e.rule), 'yasa'); }
    if (e.type === 'card') this.say(mine ? (e.kind === 'red' ? 'Kırmızı kart gördün, 7 saniye dışarıdasın' : 'Sarı kart gördün') : `${name(e.id)}: ${e.kind === 'red' ? 'kırmızı kart' : 'sarı kart'}`, e.kind);
    if (e.type === 'refdown') this.say(mine ? 'Hakemi devirdin' : `${name(e.id)} hakemi devirdi`, 'red');
    if (e.type === 'ready' && e.side === me.team) this.say('Tribün hazır: E ile meşale at', 'ates');
    if (e.type === 'back' && mine) this.say('Sahaya döndün');
    if (e.type === 'grow') this.say('Gol gecikti, kaleler büyüyor');
    if (e.type === 'sleep') this.say(`${T(e.side)} kalecisi uyudu`);
    if (e.type === 'wide') this.say(`${T(e.side)} kalesi genişledi`);
    if (e.type === 'ball') this.say('Sahada iki top var');
    if (e.type === 'blind') this.say('Hakem görmüyor');
    if (e.type === 'prim' && mine && e.kind !== 'gol') this.say(`${PRIMS[e.kind]}, prim ${PRIM[e.kind]}₺`, 'prim');
    if (e.type === 'goal') this.goal(e);
  }
  goal(e) {
    const p = e.id === null ? null : this.m.byId.get(e.id), T = TEAMS[e.side], pass = e.assist == null ? null : this.m.byId.get(e.assist); this.shout.style.setProperty('--c', T.color); this.shout.style.setProperty('--d', T.deep);
    this.shout.replaceChildren(h('b', {}, 'GOL'), h('p', {}, p ? [dot(p.color), e.own ? `${p.name} kendi kalesine` : p.name] : T.name), ...(pass ? [h('small', {}, `asist ${pass.name}`)] : []), h('small', {}, `${kmh(e.speed)} km/sa · ${this.m.sides.map((s) => s.score).join('-')}`)); this.shout.append(this.writer ?? ''); this.shout.hidden = false;
    clearTimeout(this.off); this.off = setTimeout(() => { this.shout.hidden = true; }, 3300);
  }
  // Golü yiyen takımda yasayı kim yazacak
  law(text) { this.writer = h('small', { class: 'kalem' }, text); if (!this.shout.hidden) this.shout.append(this.writer); }
  end() { clearTimeout(this.off); this.el.remove(); }

  update() {
    const { m, me, last, view } = this, set = (k, v, fn) => { if (last[k] !== v) { const was = last[k]; last[k] = v; fn(v, was); } };
    m.sides.forEach((s, i) => set(`skor${i}`, s.score, (v, was) => { this.score[i].textContent = v; if (was !== undefined) { this.score[i].classList.remove('yeni'); void this.score[i].offsetWidth; this.score[i].classList.add('yeni'); } }));
    const say = m.phase === 'video' ? 'VAR' : m.point ? 'ALTIN GOL' : `${floor(m.t / 60)}:${String(floor(m.t % 60)).padStart(2, '0')} · ${GOALS} golde biter`; set('saat', say, (v) => { this.clock.textContent = v; this.board.classList.toggle('altin', m.point); });
    const s = m.sides[me.team]; set('ates', round(s.fire * 50), (v) => { this.fire.style.width = `${v * 2}%`; this.torch.classList.toggle('dolu', v >= 50); });
    const rest = me.rest > 0 ? 1 - me.rest / 1.35 : 1; set('kay', round(rest * 20), (v) => { this.rest.style.width = `${v * 5}%`; this.slide.classList.toggle('dolu', v === 20); });
    set('var', s.video, (v) => { this.tape.textContent = v ? 'hazır' : 'kullanıldı'; this.video.classList.toggle('dolu', v > 0); }); set('kart', me.cards, (v) => { this.card.hidden = !v; });
    // Hakemin kaçırdığı an: dört saniye içinde VAR'a götürülebilir
    const e = this.guest ? null : m.claim(me.team); set('kacan', e ? e.at : null, () => { this.missed.hidden = !e; if (e) { const p = m.byId.get(e.id), what = e.kind === 'foul' ? `${p.name} faul yaptı` : `${p.name}: ${this.said(e.rule)}`; this.bar = h('i'); this.missed.replaceChildren(h('kbd', {}, 'V'), h('p', {}, h('small', {}, "Hakem görmedi. VAR'a götür:"), h('span', { style: { '--c': TEAMS[p.team].color } }, what)), this.bar); } }); if (e && this.bar) this.bar.style.transform = `scaleX(${max(0, (e.until - m.t) / 4)})`;
    const on = Object.entries(EFFECT).filter(([k, [t]]) => t && me.fx[k] > 0); set('etki', on.map(([k]) => k).join(), () => { this.bars = on.map(([k, [t, sec]]) => { const i = h('i'); return { k, sec, i, el: h('p', {}, t, i) }; }); this.fx.replaceChildren(...this.bars.map((b) => b.el)); }); for (const b of this.bars ?? []) b.i.style.width = `${min(100, (me.fx[b.k] / b.sec) * 100)}%`;
    // Ekran dışında kalan top
    const b = m.ball, p = view.screen(b.X, b.Y), pad = 34, off = p.x < pad || p.x > view.w - pad || p.y < pad || p.y > view.h - pad; this.arrow.hidden = !off || m.phase !== 'play'; if (off) { const x = max(46, min(view.w - 46, p.x)), y = max(110, min(view.h - 110, p.y)); this.arrow.style.transform = `translate(${x}px, ${y}px)`; this.arrow.firstChild.style.transform = `rotate(${Math.atan2(p.y - y, p.x - x)}rad)`; }
    void ceil; void COLORS;
  }
}
