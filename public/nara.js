// Nara: düşenin attığı çığlık. Kaydeden kendi sesiyle bağırır; kaydetmeyene rengine göre üretilmiş bir ses düşer.
// Ses tarayıcıda küçültülür (12 kHz, örnek başına bir bayt) ve sunucuya HTTP ile gider; orada yalnızca odanın belleğinde durur.
import { dot, h } from './dom.js';
import { keep, onAdopt } from './prefs.js';
import { addClips, context, isMuted, outlet, play, unlock } from './sound.js';

const { PI, abs, exp, floor, log, max, min, random, round, sign, sin, tanh, cos } = Math;
export const RATE = 12_000, LONG = 1.8; // örnekleme, en uzun nara (sn)
const GAP = 1100, MOST = 2, MU = 255;

// --- küçültme ---

export function shrink(pcm) { const out = new Uint8Array(pcm.length); for (let i = 0; i < pcm.length; i++) { const x = max(-1, min(1, pcm[i])); out[i] = round(((sign(x) * log(1 + MU * abs(x))) / log(1 + MU)) * 127 + 128); } return out; }
export function grow(bytes) { const out = new Float32Array(bytes.length); for (let i = 0; i < bytes.length; i++) { const x = (bytes[i] - 128) / 127; out[i] = sign(x) * ((1 + MU) ** abs(x) - 1) / MU; } return out; }

// Ham kayıttan nara: baştaki ve sondaki sessizlik atılır, sesi yükseltilir. Ses yoksa null
export function trim(pcm, rate) {
  const step = rate / RATE, n = floor(pcm.length / step), d = new Float32Array(n), w = max(1, floor(step));
  for (let i = 0; i < n; i++) { const s = floor(i * step); let v = 0; for (let k = 0; k < w; k++) v += pcm[s + k] ?? 0; d[i] = v / w; }
  const win = 240, loud = []; for (let i = 0; i + win <= n; i += win) { let e = 0; for (let k = 0; k < win; k++) e += d[i + k] ** 2; loud.push((e / win) ** 0.5); }
  const top = max(0, ...loud); if (top < 0.006) return null;
  const from = max(0, loud.findIndex((v) => v > top * 0.12) - 1), to = loud.findLastIndex((v) => v > top * 0.07) + 2, cut = d.slice(from * win, min(n, to * win, from * win + LONG * RATE));
  let peak = 1e-6; for (const v of cut) peak = max(peak, abs(v));
  for (let i = 0; i < cut.length; i++) cut[i] = tanh((cut[i] / peak) * 1.6) / tanh(1.6) * min(1, (cut.length - i) / 200, (i + 1) / 30);
  return cut;
}

// --- üretilen sesler ---

// Tek bir gırtlak ve üç boğum. keys: [an, perde, boğum1, boğum2, boğum3, güç]; aralar yumuşak geçilir
function throat(d, SR, at, base, keys, rough = 0.25) {
  const end = keys.at(-1)[0], s = floor(at * SR), n = min(d.length - s, floor(end * SR)), f = [0, 0, 0].map(() => ({ y1: 0, y2: 0, a: 0, b: 0, g: 0 }));
  let ph = random(), k = 0, now = keys[0], sub = 0;
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    if (i % 48 === 0) {
      while (k < keys.length - 2 && t >= keys[k + 1][0]) k++;
      const [a, b] = [keys[k], keys[k + 1]], u = min(1, max(0, (t - a[0]) / (b[0] - a[0]))), e = u * u * (3 - 2 * u); now = a.map((v, j) => v + (b[j] - v) * e);
      f.forEach((q, j) => { const hz = now[2 + j], r = exp((-PI * (70 + j * 55)) / SR); q.a = 2 * r * cos((2 * PI * hz) / SR); q.b = -r * r; q.g = (1 - r) * [1, 0.75, 0.4][j] * 6; });
    }
    const hz = base * now[1] * (1 + 0.018 * sin(2 * PI * 6.1 * t) * min(1, t * 4)), was = ph; ph = (ph + hz / SR) % 1; if (ph < was) sub = 1 - sub;
    const x = ((ph < 0.6 ? sin((PI * ph) / 0.6) : -0.55) * (1 - rough * sub) + (random() - 0.5) * 0.35) * now[5];
    let y = 0; for (const q of f) { const v = q.g * x + q.a * q.y1 + q.b * q.y2; q.y2 = q.y1; q.y1 = v; y += v; }
    d[s + i] += y;
  }
}
const A = [820, 1250, 2700], E = [520, 1900, 2600], I = [310, 2350, 3000], O = [520, 900, 2500], U = [340, 720, 2400], OE = [480, 1450, 2400];
const at = (t, hz, v, a) => [t, hz, ...v, a];
// Sekiz renk, sekiz gırtlak: [perde, anahtarlar]
const CRIES = [
  [215, [at(0, 0.9, A, 0), at(0.05, 1.3, A, 1), at(0.2, 1.75, A, 1), at(0.62, 0.8, A, 0.7), at(0.8, 0.55, O, 0)]],
  [128, [at(0, 0.8, O, 0), at(0.06, 1.1, O, 1), at(0.28, 1.5, A, 1), at(0.6, 0.9, O, 0.7), at(0.82, 0.6, U, 0)]],
  [330, [at(0, 1, I, 0), at(0.04, 1.4, I, 1), at(0.3, 1.9, I, 1), at(0.6, 1.3, E, 0.7), at(0.76, 0.8, E, 0)]],
  [165, [at(0, 1, E, 0), at(0.05, 1.2, E, 1), at(0.14, 1.25, I, 0.55), at(0.2, 1.6, A, 1), at(0.6, 1.1, A, 0.8), at(0.84, 0.6, A, 0)]], // eyvaah
  [185, [at(0, 1.5, A, 0), at(0.04, 1.6, A, 1), at(0.13, 1.5, I, 0.15), at(0.19, 1.6, A, 1), at(0.28, 1.4, I, 0.15), at(0.34, 1.5, A, 1), at(0.6, 0.9, I, 0.5), at(0.74, 0.7, I, 0)]], // ay ay ay
  [145, [at(0, 0.7, U, 0), at(0.1, 1, U, 0.9), at(0.32, 2.1, A, 1), at(0.58, 1.2, A, 0.7), at(0.78, 0.6, O, 0)]],
  [260, [at(0, 1, OE, 0), at(0.05, 1.5, OE, 1), at(0.34, 1.2, OE, 0.9), at(0.44, 1.7, A, 1), at(0.6, 1.2, A, 0.6), at(0.72, 0.8, A, 0)]],
  [108, [at(0, 1, A, 0), at(0.05, 1.5, A, 1), at(0.26, 1.9, A, 1), at(0.5, 1.5, E, 0.8), at(0.8, 0.8, O, 0)]],
];
// Tribünün gülüşü: altı kişi, her biri kendi hızında
function giggle(d, { SR }) {
  for (let v = 0; v < 7; v++) {
    const base = 105 + random() * 170, beat = 0.155 + random() * 0.05, late = random() * 0.16, n = 4 + floor(random() * 3), V = random() < 0.6 ? A : random() < 0.5 ? E : OE;
    for (let i = 0; i < n; i++) { const hz = 1.75 - (i / n) * 0.7, a = 1 - i * 0.1; throat(d, SR, late + i * beat, base, [at(0, hz * 1.1, V, 0), at(0.03, hz * 1.15, V, a), at(0.085, hz, V, a * 0.6), at(0.13, hz * 0.85, V, 0)], 0.1); }
  }
}
addClips({ ...Object.fromEntries(CRIES.map(([hz, keys], i) => [`ciglik${i}`, [0.9, (d, { SR }) => throat(d, SR, 0, hz, keys), 1, 0.34, true]])), gulus: [1.5, giggle, 2, 0.3, true] }, { lazy: true });

// --- çalma ---

const ready = new Map(), last = new Map(); // anahtar -> ses, oyuncu -> son bağırdığı an
let off = false, list = [], code = null, on = 0;
const recall = () => { off = localStorage.getItem('nara-kapali') === '1'; };
if (globalThis.localStorage) recall();
onAdopt(recall);
export const naraOff = () => off;
export function setNaraOff(v) { off = v; keep('nara-kapali', v ? '1' : '0'); }

const toBuffer = (ctx, pcm) => { const b = ctx.createBuffer(1, pcm.length, RATE); b.getChannelData(0).set(pcm); return b; };
function sing(pcm, { vol = 1, rate = 1, pan = 0 } = {}) {
  const ctx = context(); if (!ctx || isMuted()) return;
  const s = ctx.createBufferSource(), g = ctx.createGain(), p = ctx.createStereoPanner(); s.buffer = toBuffer(ctx, pcm); s.playbackRate.value = rate; g.gain.value = 0.9 * vol; p.pan.value = pan;
  s.connect(g).connect(p).connect(outlet()); on++; s.onended = () => { on--; }; s.start();
}
// Oda değişince: yeni naralar arkada indirilir
export function learn(room) {
  list = room?.players ?? []; code = room?.code ?? null;
  const live = new Set(list.map((p) => p.nara)); for (const k of ready.keys()) if (!live.has(k)) ready.delete(k); // silinen ya da yenilenen nara bellekte kalmaz
  for (const { nara } of list) if (nara && !ready.has(nara)) {
    ready.set(nara, null);
    fetch(`/nara/${code}/${nara}`).then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(r.status))).then((b) => ready.has(nara) && ready.set(nara, grow(new Uint8Array(b))), () => ready.delete(nara));
  }
}
export const recorded = (id) => !!ready.get(list.find((p) => p.id === id)?.nara);
// id bağırır. size: topun yarıçapı (büyüğün sesi kalın, küçüğünki ince), slow: ağır çekim
export function cry(id, { vol = 1, pan = 0, size = 27, slow = 1, often = GAP, own = false } = {}) {
  const p = list.find((q) => q.id === id), now = performance.now(); if (!p || off || now - (last.get(id) ?? -1e9) < often || on >= MOST) return false;
  const pcm = ready.get(p.nara), rate = max(0.55, min(1.8, (27 / size) ** 0.6)) * slow; if (!pcm && own) return false;
  last.set(id, now); if (pcm) sing(pcm, { vol, pan, rate }); else play(`ciglik${p.color % CRIES.length}`, vol, rate);
  return true;
}
export const laugh = () => play('gulus', 1, 1);
// Öteki oyunlarda can yakan olaylar: kim bağırır
const PAIN = {
  sonkat: { islandi: (e) => e.id }, kalabalik: { yakala: (e) => e.id }, kepenk: { omuz: (e) => e.hit }, kacak: { yikildi: (e) => e.id }, golf: { su: (e) => e.id }, yakartop: { cikti: (e) => e.id },
  durak: { crash: (e) => e.v > 330 && e.id, train: (e) => e.id }, cevirme: { crash: (e) => e.v > 330 && e.id, ceza: (e) => e.id }, derbi: { fall: (e) => e.id },
};
export function ouch(mode, e, vol = 1) { const id = PAIN[mode]?.[e.type]?.(e); if (id && vol > 0.05) cry(id, { vol, often: 5000 }); }

// --- kayıt ---

const HOME = 'naram'; // kendi naran bu tarayıcıda da durur: yeni odada yeniden kaydetmezsin
const text = (b) => btoa(String.fromCharCode(...b)), bytes = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
const WHY = { NotAllowedError: 'Mikrofon izni verilmedi.', NotFoundError: 'Mikrofon bulunamadı.', NotReadableError: 'Mikrofonu başka bir program kullanıyor.' };
export const canRecord = () => !!globalThis.navigator?.mediaDevices?.getUserMedia && typeof MediaRecorder !== 'undefined';

// wanted(): izin gelene kadar ekran değişmiş olabilir; düğmesi görünmüyorsa mikrofon kayda geçmeden kapanır (undefined)
async function capture(started, wanted) {
  const mic = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: true } });
  try {
    if (!wanted()) return undefined;
    const rec = new MediaRecorder(mic), parts = []; rec.ondataavailable = (e) => parts.push(e.data);
    const done = new Promise((ok, no) => { rec.onstop = ok; rec.onerror = () => no(new Error('kayit')); });
    rec.start(); started(); setTimeout(() => rec.state !== 'inactive' && rec.stop(), LONG * 1000 + 120); await done;
    unlock(); const ctx = new AudioContext(), raw = await ctx.decodeAudioData(await new Blob(parts, { type: rec.mimeType }).arrayBuffer()).finally(() => ctx.close());
    return trim(raw.getChannelData(0), raw.sampleRate);
  } finally { for (const t of mic.getTracks()) t.stop(); }
}

// app: { room(), me(): { id, token }, toast(text, kind), redraw() }
export function createNara(app) {
  let busy = null, lively = null; // busy: { id, step: 'izin' | 'kayit' | 'yolla' }
  const post = (id, body) => fetch(`/nara/${app.room().code}/${id}`, { method: 'POST', headers: { 'x-anahtar': app.me().token, 'content-type': 'application/octet-stream' }, body }).then((r) => { if (!r.ok) throw new Error('yollanamadı'); });
  const set = (v) => { busy = v; app.redraw(); paint(); };
  async function record(id) {
    if (busy) return;
    const at = app.room().code, wanted = () => app.room()?.code === at && !!document.querySelector(`[data-key="nara-${id}"]`)?.checkVisibility();
    set({ id, step: 'izin' });
    try {
      const pcm = await capture(() => set({ id, step: 'kayit' }), wanted);
      if (pcm === undefined) return;
      if (!pcm) return app.toast('Ses duyulmadı, bir daha dene', 'report');
      const body = shrink(pcm); set({ id, step: 'yolla' }); await post(id, body); sing(pcm);
      if (id === app.me().id) try { localStorage.setItem(HOME, text(body)); } catch { /* yer yoksa yalnızca bu odada durur */ }
    } catch (e) { app.toast(WHY[e.name] ?? 'Nara kaydedilemedi, bir daha dene', 'report'); } finally { set(null); }
  }
  const erase = () => { localStorage.removeItem(HOME); post(app.me().id, new Uint8Array()).catch(() => {}); };
  // Odaya girince bu tarayıcıdaki nara kendiliğinden gider
  function greet() { const mine = localStorage.getItem(HOME); if (mine && !app.room().players.find((p) => p.id === app.me().id)?.nara) post(app.me().id, bytes(mine)).catch(() => {}); }

  const hear = (p) => { last.delete(p.id); unlock(); const pcm = ready.get(p.nara); if (pcm) sing(pcm); else play(`ciglik${p.color % CRIES.length}`, 1, 1); };
  // id: kimin narası, fresh: daha kaydedilmedi
  function button(id, fresh, word = fresh ? 'Kaydet' : 'Yeniden kaydet') {
    const mine = busy?.id === id ? busy.step : null, label = { izin: 'İzin bekleniyor', kayit: 'Bağır!', yolla: 'Gidiyor' }[mine] ?? word;
    return h('button', { type: 'button', key: `nara-${id}`, class: `mikrofon${mine === 'kayit' ? ' acik' : ''}`, disabled: !!busy || !canRecord(), onclick: () => record(id) }, label);
  }
  const row = (p) => {
    const me = p.id === app.me().id;
    return h('li', {}, dot(p.color), h('span', { class: 'ad' }, h('b', {}, p.name), p.taklit && h('small', {}, `bu maç ${p.taklit} seslendiriyor`)), h('button', { type: 'button', class: 'dinle', 'aria-label': `${p.name}, narayı dinle`, onclick: () => hear(p) }, 'Dinle'),
      me && !p.taklit && button(p.id, !p.nara), me && p.nara && !p.taklit && h('button', { type: 'button', class: 'plain', onclick: erase }, 'Sil'));
  };
  const box = document.getElementById('nara');
  function paint() {
    const room = app.room(); if (!room || !box.matches(':popover-open')) return;
    box.replaceChildren(h('h2', {}, 'Nara'), h('p', {}, canRecord() ? 'Düşünce bu ses çıkar. En çok iki saniye.' : 'Bu tarayıcıda mikrofon açılamıyor. Linkin https ile başlaması gerekir.'),
      h('ul', {}, [...room.players].sort((a, b) => (b.id === app.me().id) - (a.id === app.me().id)).map(row)), h('button', { type: 'button', class: 'son', popovertarget: 'nara', popovertargetaction: 'hide' }, 'Kapat'));
  }
  box.addEventListener('toggle', () => { if (box.matches(':popover-open')) paint(); });

  // Lobide oyuncuların üstündeki satır
  function line(title) {
    const mine = app.room().players.find((p) => p.id === app.me().id); if (!mine) return null;
    return h('div', { class: 'naraline' }, title && h('h3', {}, title), h('button', { type: 'button', key: 'nara-ac', popovertarget: 'nara' }, mine.nara || mine.taklit ? 'Naralar' : 'Naranı kaydet'));
  }

  // Maçın birincisi, sonuncunun sıradaki maçta atacağı narayı kaydeder
  function dare() {
    const { dare: d, players } = app.room(), from = d && players.find((p) => p.id === d.from), to = d && players.find((p) => p.id === d.to); if (!from || !to) return null;
    const done = !!to.taklit, mine = from.id === app.me().id;
    return h('div', { class: 'vekil' }, h('p', {}, h('b', {}, mine ? `${to.name} sonuncu oldu. Gelecek maç onun yerine sen bağıracaksın.` : to.id === app.me().id ? `Gelecek maç senin yerine ${from.name} bağıracak.` : `Gelecek maç ${to.name} yerine ${from.name} bağıracak.`)),
      mine && button(to.id, !done), done && h('button', { type: 'button', class: 'dinle', key: 'vekil-dinle', onclick: () => hear(to) }, 'Dinle'));
  }
  return { paint, dare, line, enter() { if (lively !== app.room().code) { lively = app.room().code; greet(); } }, leave() { lively = null; } };
}
