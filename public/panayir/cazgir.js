// Cazgır: maçın başında meydanın ortasına iner, herkesi bir beyitle tanıtır; yeni yasaları da meydana o ilan eder. Ağzından
// çıkanlar tepedeki beze yazılır. Zamanı kalan süreden hesaplar: sonradan giren de aynı anı görür.
import { dot, h } from '../dom.js';
import { play } from '../sound.js';
import { spoken } from '../sefer/crier.js';
import { GOLD, PAPER, cazgir, disc } from './figures.js';

const { abs, atan2, floor, hypot, max, min, sin, cos, PI } = Math, TAU = PI * 2;
const COUNT = 3000, LEAD = 350, LAND = 420, LAW = 4900, SPEECH = 4500, FLY = 750; // sayım, ekranın açılması, iniş, yasada iniş ve söze başlama (kalan ms), uçup gitme
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const ease = (v) => { const k = max(0, min(1, v)); return k * k * (3 - 2 * k); };
// Yeni yasanın kâğıdı: kaç ms sonra açılır, sözler ne zaman başlar. Geçmişte kaldıysa eksidir, yeniden canlanmaz
export const speechIn = (left) => [left - LAW + 60, left - SPEECH];

// app: { room(), me(), left(): kalan süre (ms), send, crowd: tribün, player(id): { name, color } }
export function createCazgir(app) {
  const cloth = h('div', { id: 'cloth', hidden: true }), hint = h('p', { class: 'hint pass', hidden: true });
  document.getElementById('stage').append(cloth, hint);
  let step = null, cue = null, eye = null; // step: en son sesi çalınan an

  // Şu an ne oluyor. t: ineli geçen süre (ms), id: çağrılan oyuncu, away: gitmeye başlayalı (ms)
  function look() {
    const r = app.room();
    if (!r || r.mode !== 'klasik' || r.phase !== 'countdown') return null;
    const left = app.left(), away = COUNT - left;
    if (r.parade) {
      const { total, verses } = r.parade, t = total + COUNT - LEAD - left, each = (total - LEAD - LAND) / verses.length;
      if (t < -LEAD) return { kind: 'wait', at: 'wait' };
      if (t < 0) return { kind: 'mani', at: 'wait', t: 0, away, id: null, i: 0, u: 0, each, lines: verses[0].lines, ids: verses[0].ids };
      const i = max(0, min(verses.length - 1, floor((t - LAND) / each))), u = t - LAND - i * each, line = u < each / 2 ? 0 : 1, { ids, lines } = verses[i];
      const said = t >= LAND && away < 0;
      return { kind: 'mani', at: away >= 0 ? 'son' : t < LAND ? 'in' : `${i}.${line}`, t, away, i, u, each, lines, ids, id: said ? ids[min(line, ids.length - 1)] : null, talking: said && (u % (each / 2)) < each * 0.36, line };
    }
    if (r.newRule && r.round > 1) { const t = LAW - left; return t < 0 || away >= FLY ? null : { kind: 'law', at: away >= 0 ? 'son' : left > SPEECH ? 'in' : 'soz', t, away, id: null, talking: left <= SPEECH && away < -350 }; }
    return null;
  }

  function sounds(c) {
    if (c?.at === step) return;
    const was = step; step = c?.at ?? null;
    if (!c || c.at === 'wait') return;
    if (c.at === 'in') { play('konma'); setTimeout(() => play(c.kind === 'mani' ? 'cagri' : 'tokmak'), 140); }
    else if (c.at === 'soz') play('tokmaklar');
    else if (c.at === 'son') { if (was) { play('hey'); play('ziplama', 0.8); } }
    else { play('tokmak'); app.crowd.salute(c.id); if (c.line === 0 && c.i > 0) play('hey', 0.8); }
  }

  // Bezdeki beyit: adlar oyuncunun rengiyle, kelimeler tek tek
  function write(c) {
    const was = cloth.dataset.key ?? '', now = `${c?.i}`, key = c?.kind === 'mani' && c.t >= LAND && (c.away < 0 || (c.away < 1200 && was === now)) ? now : ''; // tanıtım geçildiyse son beyit açılmaz
    if (was === key) return;
    cloth.dataset.key = key;
    cloth.hidden = !key;
    if (!key) return cloth.replaceChildren();
    const gap = min(150, (c.each * 0.32) / 5);
    cloth.replaceChildren(h('div', { class: 'bez' }, c.lines.map((text, n) => {
      const el = h('p', {}, text.split(/(\{[ab]\})/).filter(Boolean).map((part) => { const p = part[0] === '{' && app.player(c.ids[part === '{a}' ? 0 : 1]); return p ? h('b', { class: 'whole' }, dot(p.color), p.name) : part; }));
      if (!calm.matches && !document.hidden) spoken([...el.childNodes], (n * c.each) / 2 - c.u, gap);
      return el;
    })));
  }

  function ask(c) {
    const r = app.room(), waits = c?.kind === 'wait', can = waits || (c?.kind === 'mani' && c.away < -250), passed = r?.parade?.passed ?? [], voters = can ? r.players.filter((p) => !p.bot && p.on && p.in).length : 0;
    const text = !can || !r.players.some((p) => p.in && p.id === app.me()) ? '' : waits ? 'Öbür yolcular geliyor' : passed.includes(app.me()) ? `Öbürleri bekleniyor, ${passed.length}/${voters}` : `${matchMedia('(pointer: coarse)').matches ? 'Dokun' : 'Boşluk'}: tanıtımı geç${passed.length ? `, ${passed.length}/${voters}` : ''}`;
    if (hint.textContent !== text) { hint.textContent = text; hint.hidden = !text; }
  }

  return {
    // Her karede, çizimden önce
    frame() { cue = look(); sounds(cue); write(cue); ask(cue); },
    rest() { if (cue || step) { cue = step = null; write(null); ask(null); } },
    speaking: () => !!cue && cue.kind !== 'wait' && cue.away < 0,
    // Tanıtım sürerken boşluk ya da dokunma: geçmek isteyenlere katılır. Doğruysa tuş başka işe yaramaz
    pass() {
      if (cue?.kind !== 'mani' || cue.away >= 0) return false;
      if (!app.room().parade?.passed.includes(app.me())) app.send({ t: 'pass', of: 'parade' });
      return true;
    },
    // Kamera çağrılana hafifçe yaslanır: { x, y, k }
    lean(s, dt) {
      const p = cue?.id && s?.players.find((q) => q.id === cue.id), on = p && !calm.matches;
      if (!eye && !on) return null;
      eye ??= { x: p.x, y: p.y, k: 0 };
      const f = min(1, dt * 5);
      if (on) { eye.x += (p.x - eye.x) * f; eye.y += (p.y - eye.y) * f; }
      eye.k += ((on ? 1 : 0) - eye.k) * f;
      if (!on && eye.k < 0.01) eye = null;
      return eye;
    },
    // Topların altına: çağrılanın çevresindeki güneş ve ortadaki cazgır. color(id): oyuncunun rengi
    draw(ctx, s, { shape, now, color }) {
      if (!cue || cue.at === 'wait' || cue.away > FLY) return;
      const time = now / 1000, still = calm.matches, p = cue.id && s.players.find((q) => q.id === cue.id);
      if (p) {
        const u = min(1, (cue.u % (cue.each / 2)) / 260), r = p.r + 34 * ease(u) + (still ? 0 : sin(time * 9) * 2.5);
        ctx.fillStyle = color(p.id); ctx.globalAlpha = 0.28; ctx.beginPath();
        for (let i = 0; i < 12; i++) { const a = (still ? 0 : time * 0.9) + (i / 12) * TAU; ctx.moveTo(p.x, p.y); ctx.arc(p.x, p.y, r + 20, a, a + TAU / 24); }
        ctx.fill(); ctx.globalAlpha = 1;
        ctx.strokeStyle = GOLD; ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(p.x, p.y, r - 14, 0, TAU); ctx.stroke();
        if (!still) p.lift = abs(sin(time * 8)) * 15;
      }
      const small = shape === 'disc' || shape === 'spin' ? 1.15 : 0.85, foot = 58 * small, bob = shape === 'ring' ? sin(time * 2) * 3 : 0;
      if (shape === 'ring') sugar(ctx, foot + bob, small);
      const dx = p ? p.x : 0, dy = p ? p.y + 30 : 60, l = hypot(dx, dy) || 1, off = cue.away >= 0 ? cue.away / FLY : 1 - min(1, cue.t / LAND), land = cue.t - LAND;
      cazgir(ctx, 0, foot + bob, small, time, {
        up: still ? 0 : cue.away >= 0 ? off ** 1.3 : off, look: [dx / l, dy / l], point: p ? atan2(dy, dx) : cue.kind === 'law' && cue.talking ? -1.1 : null,
        talk: cue.talking ? abs(sin(now / 88)) : 0, hop: still ? 0 : land > 0 && land < 240 ? sin((land / 240) * PI) * 9 : cue.talking ? abs(sin(now / 150)) * 3 : 0,
      });
    },
  };
}

// Ortası delik arenada bardağın içinde yüzen kesme şekerin üstünde durur
function sugar(ctx, y, k) {
  disc(ctx, 0, y + 12, 58 * k, 'rgba(70,16,6,.4)', 20 * k);
  ctx.fillStyle = '#d5dedc'; ctx.beginPath(); ctx.roundRect(-46 * k, y - 4, 92 * k, 26 * k, 6); ctx.fill();
  ctx.fillStyle = PAPER; ctx.beginPath(); ctx.roundRect(-46 * k, y - 16 * k, 92 * k, 26 * k, 6); ctx.fill();
}
