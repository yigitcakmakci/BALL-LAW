// Oyun gecesinde sıradaki oyunun seçildiği halkalar: yerdeki resim, tabelası, üstünde duranların renkleri ve geri sayım.
// Hangi oyunların çıktığını ve sonucu oda söyler (server/evening.js), kalan süreyi mahallenin kareleri taşır.
import { POSTERS } from '../art/lobby.js';
import { COLORS } from '../shared.js';
import { FONT, INK, PAPER, TAU, oval, panel, write } from './art.js';
import { FOUNTAIN, STANDS, standAt } from './plan.js';
import { stamp } from './prints.js';
import { MINUTES } from './rules.js';

const { abs, ceil, cos, max, min, sin, PI } = Math;
const calm = matchMedia('(prefers-reduced-motion: reduce)');
export const FALL = 0.3; // tabelanın yere inişi (sn)
const OUT = [-46, 24, -24, 46]; // tabelalar banklarda oturanların ve üst halkaların önüne gelmesin
const BOARD = 52, LEG = 30, TAG = 26; // tahtanın, ayağın ve üstündeki etiketin boyu
export const VIEW = { x: FOUNTAIN.x, y: 772, w: 1114, h: 860 }; // oylamada ekrana sığması gereken alan

// Kaybeden tabelalar az oydan çoğa doğru devrilir; kazananla eşit kalan en son. Kazananınki null
export function fallsOf(heads, won) {
  const out = heads.map(() => null);
  let at = 0.25;
  heads.map((n, i) => [n, i]).filter(([, i]) => i !== won).sort((a, b) => a[0] - b[0]).forEach(([n, i], k) => { at += k ? (n && n === heads[won] ? 0.6 : 0.2) : 0; out[i] = at; });
  return out;
}

const pictures = new Map();
function picture(mode) {
  let img = pictures.get(mode);
  if (!img) { pictures.set(mode, img = new Image()); img.src = `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 120" width="960" height="360">${POSTERS[mode]}</svg>`)}`; }
  return img.complete && img.naturalWidth ? img : null;
}

export class Stands {
  constructor(view, signs) { Object.assign(this, { view, signs }); this.reset(); }
  reset() { Object.assign(this, { list: null, won: null, falls: null, since: 99, news: null, left: 0 }); }

  // evening: odanın gece bilgisi. Değişeni bulur, gerisi her karede oynatılır
  show(evening) {
    const list = evening?.stands, won = list && !evening.waiting ? evening.poll?.won ?? null : null;
    if (!list) { if (this.list) this.reset(); return; }
    if (evening.waiting && this.won !== null) this.reset(); // yeni oylama açıldı
    const first = !this.list;
    if (first) Object.assign(this, { list: list.map((s) => ({ ...s, was: null, t: 99, n: 0, hop: 1 })), up: 0 });
    list.forEach((s, i) => { const q = this.list[i]; if (q.mode !== s.mode) Object.assign(q, s, { again: s.again, was: q.mode, t: 0 }); });
    if (won === null || this.won !== null) return;
    this.list.forEach((s) => { s.n = evening.poll.count[s.mode] ?? 0; }); // ekran sunucudan azıcık geridedir, son sayı sunucununkidir
    Object.assign(this, { won, falls: fallsOf(list.map((s) => evening.poll.count[s.mode]), won), since: first ? 99 : 0 });
    this.news = evening.poll.last ? `SON SÖZ: ${evening.rows.find((r) => r.id === evening.poll.last)?.name ?? '?'}` : evening.poll.drawn ? 'KURA' : null;
  }
  get end() { return max(...this.falls) + FALL; }
  get busy() { return !!this.list && (this.won === null || this.since < this.end + 0.9); } // kamera meydanda durur
  get naming() { return this.won !== null && this.since < this.end; } // sonuç daha belli olmadı

  step(dt, hall) {
    if (!this.list) return;
    this.up += dt; this.since += dt; this.left = hall.poll?.left ?? 0;
    this.folk = this.list.map(() => []);
    if (this.won === null) for (const p of hall.alive()) { const n = p.bot ? -1 : standAt(p.x, p.y); if (n >= 0) this.folk[n].push(p); }
    this.list.forEach((s, i) => { s.t += dt; s.hop += dt; if (this.won === null && this.folk[i].length !== s.n) { s.n = this.folk[i].length; s.hop = 0; } });
    if (this.news && this.since > this.end) { this.view.pop(this.news, FOUNTAIN.x, FOUNTAIN.y, INK, 44, 2.4); this.news = null; }
    this.falls?.forEach((at, i) => {
      if (at === null || this.list[i].down || this.since < at + FALL) return;
      this.list[i].down = true;
      const q = STANDS[i];
      if (this.since > at + 1) return;
      this.thud?.(q.x);
      for (const k of [-90, -30, 30, 90]) this.view.burst(q.x + OUT[i] + k, q.y - q.r - 8, 4, ['#d9c9a4', '#b9a67e'], 150);
    });
  }
  // Devrilen halkanın görünürlüğü: 1 duruyor, 0 kalktı
  stay(i) { const at = this.falls?.[i] ?? null; return at === null ? 1 : max(0, min(1, (at + FALL + 0.55 - this.since) / 0.3)); }
  open(i) { const s = this.list[i]; return calm.matches ? 1 : min(1, max(0, (this.up - i * 0.07) * 5)) * (s.t < 0.3 ? abs(1 - s.t / 0.15) : 1); } // kurulurken ve oyun değişirken

  // --- yerdeki halka: oyunun resmi, çevresinde duranların renkleri ------------------------------------------
  floor() {
    if (!this.list) return;
    const { ctx } = this.view;
    this.list.forEach((s, i) => {
      const { x, y, r } = STANDS[i], k = this.open(i), stay = this.stay(i), mode = s.t < 0.15 && s.was ? s.was : s.mode, img = picture(mode), folk = this.folk?.[i] ?? [];
      if (k < 0.02 || stay < 0.02 || !this.view.sees(x - r, y - r, r * 2, r * 2)) return;
      ctx.save(); ctx.globalAlpha = stay; ctx.translate(x, y); ctx.scale(k, k);
      ctx.drawImage(stamp(ctx, `halka|${mode}|${!!img}`, 256, 256, (c) => {
        oval(c, 128, 128, 123, 123, INK); oval(c, 128, 128, 120, 120, PAPER);
        c.save(); c.beginPath(); c.arc(128, 128, 104, 0, TAU); c.clip(); c.fillStyle = this.signs[mode][1]; c.fillRect(0, 0, 256, 256);
        if (img) c.drawImage(img, 128 - 280, 23, 560, 210);
        c.fillStyle = 'rgba(243,246,245,.3)'; c.fillRect(0, 0, 256, 256); c.restore(); // üstünde duranlar seçilsin
        c.lineWidth = 3; c.strokeStyle = INK; c.beginPath(); c.arc(128, 128, 105, 0, TAU); c.stroke();
      }), -128, -128, 256, 256);
      folk.forEach((p, n) => { const a = (n / folk.length) * TAU - PI / 2, b = a + TAU / folk.length; ctx.lineWidth = 14; ctx.strokeStyle = COLORS[p.color].hex; ctx.beginPath(); ctx.arc(0, 0, 113, a, b); ctx.stroke(); if (folk.length > 1) { ctx.lineWidth = 3; ctx.strokeStyle = INK; ctx.beginPath(); ctx.moveTo(cos(a) * 106, sin(a) * 106); ctx.lineTo(cos(a) * 120, sin(a) * 120); ctx.stroke(); } });
      ctx.restore();
    });
  }

  // --- tabelalar: dibine göre sıraya girer ----------------------------------------------------------------
  standing(put) { this.list?.forEach((s, i) => { const q = STANDS[i], x = q.x + OUT[i], y = q.y - q.r - 4; put(y - (i % 3 ? 120 : 70), x - 200, 400, 200, () => this.sign(s, i, x, y)); }); } // alttakilerin ardından geçen tabelanın önünde görünür
  sign(s, i, x, y) {
    const { view } = this, { ctx } = view, old = s.t < 0.15 && s.was, mode = old || s.mode, [name, tone] = this.signs[mode], tag = old ? '' : s.again ? 'Rövanş' : s.by ? `Aday: ${s.by}` : '', time = `${MINUTES[mode]} dk`;
    ctx.font = `800 34px ${FONT}`; const a = ctx.measureText(name).width; ctx.font = `600 23px ${FONT}`; const b = ctx.measureText(time).width; ctx.font = `700 19px ${FONT}`; const tw = tag && ctx.measureText(tag).width + 20, w = ceil(max(a + b + 50, tw + 44)), h = BOARD + LEG + TAG; // uzun adlı aday tahtayı genişletir
    const at = this.falls?.[i] ?? null, u = at === null ? 0 : max(0, this.since - at), down = calm.matches ? Number(u > 0) : u < FALL ? (u / FALL) ** 2 : 1 - 0.2 * abs(sin((u - FALL) * 14)) * max(0, 1 - (u - FALL) * 4);
    const grow = this.open(i), stay = this.stay(i), k = max(1, min(1.35, view.big)), won = i === this.won && !calm.matches ? this.since - this.end : -1, jump = won > 0 && won < 0.9 ? abs(sin(won * 7)) * 26 * (1 - won) : 0;
    if (grow < 0.02 || stay < 0.02) return;
    const [x0, , x1] = view.seen, half = (w * k) / 2 + 14, side = this.busy ? max(x0 + half, min(x1 - half, x)) : x; // dik telefonda tabela kenardan taşmasın
    ctx.save(); ctx.globalAlpha = stay; ctx.translate(side, y - jump); ctx.rotate(down * 0.05 * (i % 2 ? 1 : -1)); ctx.scale(k * (s.t < 0.3 ? grow : 1), k * (s.t < 0.3 ? 1 : grow) * (1 - down * 0.72));
    ctx.drawImage(stamp(ctx, `seçim|${mode}|${tag}`, w, h, (c) => {
      for (const px of [22, w - 32]) panel(c, px, TAG + BOARD - 6, 10, LEG + 4, '#6b3f26', { line: 2.5 });
      if (tag) { panel(c, 12, 2, tw, TAG + 8, '#f8dc6b', { r: 6, line: 2.5 }); write(c, tag, 12 + tw / 2, 15, 19, INK, { weight: 700 }); }
      panel(c, 2, TAG, w - 4, BOARD, PAPER, { r: 7, line: 4, stroke: tone }); write(c, name, 15, TAG + BOARD / 2 + 2, 34, tone, { align: 'left' }); write(c, time, w - 15, TAG + BOARD / 2 + 3, 23, '#52605f', { weight: 600, align: 'right' });
    }), -w / 2, -h, w, h);
    if (s.n && u === 0) { const z = 1 + 0.5 * max(0, 1 - s.hop * 6); ctx.translate(w / 2 - 2, -h + TAG + 2); ctx.scale(z, z); ctx.drawImage(stamp(ctx, `sayı|${s.n}`, 48, 48, (c) => { oval(c, 24, 24, 23, 23, PAPER); oval(c, 24, 24, 20, 20, INK); write(c, s.n, 24, 26, 33, PAPER); }), -24, -24, 48, 48); }
    ctx.restore();
  }

  // Kalan süre havuzun üstünde; son üç saniye büyür
  clock() {
    const { view, left } = this, n = ceil(left);
    if (!this.list || this.won !== null || n <= 0) return;
    const last = n <= 3, px = last ? 104 : 46, beat = last && !calm.matches ? 1 + 0.45 * max(0, 1 - (n - left) * 6) : 1, { ctx } = view, k = max(1, min(1.35, view.big)) * beat;
    ctx.save(); ctx.translate(FOUNTAIN.x, FOUNTAIN.y - 26); ctx.scale(k, k);
    const w = String(n).length * px * 0.5 + 34, h = px + 12;
    ctx.drawImage(stamp(ctx, `kalan|${n}`, w, h, (c) => { panel(c, 3, 3, w - 6, h - 6, last ? '#b92525' : '#f8dc6b', { r: 12, line: 4 }); write(c, n, w / 2, h / 2 + px * 0.05, px, last ? PAPER : INK); }), -w / 2, -h / 2, w, h);
    ctx.restore();
  }
}
