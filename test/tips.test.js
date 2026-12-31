import assert from 'node:assert/strict';
import test from 'node:test';
import { FINALE, MODES } from '../public/modes.js';

// Tarayıcıdaki kayıt yeri
const store = new Map();
globalThis.localStorage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)) };
const box = () => { const on = new Set(), el = { text: '', classList: { add: (c) => on.add(c), remove: (c) => on.delete(c) }, replaceChildren: (...kids) => { el.text = kids.map((k) => k.textContent).join(' '); } }; return { el, shown: () => (on.has('on') ? el.text : null) }; };
class Node { constructor() { this.kids = []; } append(...k) { this.kids.push(...k); } setAttribute() {} get textContent() { return this.kids.map((k) => (typeof k === 'string' ? k : k.textContent)).join(''); } }
globalThis.document = { createElement: () => new Node(), createTextNode: (t) => t, body: { classList: { add() {}, remove() {} } } };

const { TIPS, createTips, pickTip, readTime } = await import('../public/tips.js');
const { adopt, cleanPrefs, onKeep } = await import('../public/prefs.js');
const all = Object.values(TIPS).flat(), ids = [...new Set(all.map((q) => q.id))];
const full = { coin: 'para', goal: 35, keys: '[W] gaz.', nade: { key: 3, name: 'el bombasını' } }, words = (q, k = 'text') => (typeof q[k] === 'function' ? q[k](full) : q[k]);

test('her modun ipuçları var, hepsi tek cümle ve kısa', () => {
  assert.deepEqual(Object.keys(TIPS).sort(), [...Object.keys(MODES), FINALE].sort());
  for (const q of all) for (const k of ['text', 'phone']) {
    if (q[k] == null) continue;
    const text = words(q, k), end = text.replace(/\[[^\]]+\]/g, '');
    assert.ok(text.length < 110, `${q.id}: ${text.length} harf`);
    assert.equal((end.match(/[.!?](\s|$)/g) ?? []).length, 1, `${q.id} tek cümle değil: ${text}`);
  }
});

test('görülen ipuçlarının hepsi hesaba sığar', () => {
  assert.equal(cleanPrefs({ ipucu: ids.join() }).ipucu, ids.join());
  assert.equal(cleanPrefs({ ipucu: '' }).ipucu, '');
  assert.equal(cleanPrefs({ ipucu: '<b>' }).ipucu, undefined);
  assert.equal(cleanPrefs({ 'ipucu-kapali': '1' })['ipucu-kapali'], '1');
});

test('ipucu tam gerektiği anda seçilir', () => {
  const s = (more) => ({ mode: 'derbi', phase: 'playing', round: 1, age: 0, ...more });
  assert.equal(pickTip(s({ ball: true }), new Set()).id, 'derbi-top');
  assert.equal(pickTip(s({}), new Set()).id, 'derbi-kos');
  assert.equal(pickTip(s({}), new Set(['derbi-kos'])), undefined);
  assert.equal(pickTip(s({ near: true, age: 9 }), new Set(['derbi-kos'])).id, 'derbi-kay');
  assert.equal(pickTip(s({ near: true, age: 9, slid: true }), new Set(['derbi-kos'])), undefined, 'zaten kayana kaymak anlatılmaz');
  assert.equal(pickTip(s({ phase: 'picking', bribe: true, age: 3 }), new Set()).id, 'yasa-rusvet');
  assert.equal(pickTip({ mode: 'ferman', phase: 'tender', round: 1, age: 0, open: true }, new Set()).id, 'ferman-ihale');
});

test('dokunmatikte tuş anlatan ipucu çıkmaz ya da parmağa göre söylenir', () => {
  const key = /\[(W|A|S|D|R|F|E|V|Boşluk|\d)\]/;
  for (const q of all) if (key.test(words(q)) && q.id !== 'durak-tus') assert.notEqual(q.phone, undefined, q.id);
  for (const q of all) if (q.phone) assert.doesNotMatch(q.phone, key);
});

test('her ipucu bir kez çıkar, hesaba yazılır, kapatılıp açılınca baştan başlar', () => {
  store.clear();
  let saved = 0; onKeep(() => { saved++; });
  const { el, shown } = box(), tips = createTips(el), s = { mode: 'klasik', phase: 'playing', round: 1, alive: true };
  let now = 1000; const run = (sec, facts = s) => { const seen = new Set(); for (let i = 0; i < sec * 5; i++) { tips.tick(now += 200, facts); if (shown()) seen.add(shown()); } return [...seen]; };
  assert.equal(run(4).length, 1);
  assert.ok(shown().includes('halkanın dışına it'));
  assert.deepEqual(run(5, null), [], 'geçişte ipucu kalkar');
  assert.equal(store.get('ipucu'), 'sumo-it');
  assert.ok(saved > 0);
  assert.deepEqual(run(4), [], 'ikinci kez çıkmaz');
  assert.ok(run(12)[0].includes('Halka daralıyor'));
  assert.deepEqual(run(20), []);
  tips.toggle(); assert.equal(tips.off, true);
  assert.deepEqual(run(20, { ...s, round: 2 }), []);
  tips.toggle();
  assert.equal(store.get('ipucu'), '');
  assert.ok(run(3, { ...s, round: 3 })[0].includes('halkanın dışına it'));
});

test('yarım saniye görünen ipucu görülmüş sayılmaz', () => {
  store.clear();
  const { el, shown } = box(), tips = createTips(el), s = { mode: 'klasik', phase: 'countdown', round: 1, alive: true };
  tips.tick(5000, s); assert.ok(shown());
  tips.tick(5400, null); assert.equal(shown(), null);
  assert.equal(store.get('ipucu'), undefined);
  assert.ok(tips.fresh('sumo-it'));
});

test('girişte burada görülenler hesaptakilere eklenir', () => {
  store.clear(); store.set('ipucu', 'sumo-it,pvp-al');
  adopt({ ipucu: 'pvp-al,ferman-ihale', renk: '3' });
  assert.equal(store.get('ipucu'), 'sumo-it,pvp-al,ferman-ihale');
  store.set('ipucu', ''); adopt({ renk: '4' });
  assert.equal(store.get('ipucu'), '');
});

test('okuma süresi cümleyle uzar', () => { assert.ok(readTime('kısa') >= 4000 && readTime('x'.repeat(100)) > 7500); });
