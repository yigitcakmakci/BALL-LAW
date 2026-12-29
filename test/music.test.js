import test from 'node:test';
import assert from 'node:assert/strict';
import { makeKit, makeMaster } from '../public/instruments.js';
import * as mahalle from '../public/music.js';
import * as voltaj from '../public/voltaj.js';
import * as radyo from '../public/durak/radyo.js';
import * as mars from '../public/derbi/mars.js';
import * as santiye from '../public/yol/havasi.js';
import * as kacak from '../public/cevirme/kacak.js';

// Ses kartı yerine her çağrıyı denetleyen sahte bağlam: geçersiz sayı ve geçmişe nota yazmak hatadır
function fakeAudio() {
  const log = { starts: [], params: 0, live: 0 };
  const param = () => new Proxy({ value: 0 }, {
    get: (o, k) => (k === 'value' ? o.value : (...a) => { log.params++; assert.ok(a.every(Number.isFinite), `${String(k)}(${a})`); if (k.startsWith('exponential')) assert.ok(a[0] > 0); assert.ok((k === 'cancelScheduledValues' ? a[0] : a[1]) >= 0); }),
    set: (o, k, v) => { assert.ok(Number.isFinite(v), `${String(k)}=${v}`); o[k] = v; return true; },
  });
  const node = () => {
    const params = {}, n = new Proxy({}, {
      get: (o, k) => {
        if (k === 'connect') return (to) => to;
        if (k === 'disconnect' || k === 'setPeriodicWave') return () => {};
        if (k === 'start') return (t) => { assert.ok(Number.isFinite(t) && t >= 0, `start(${t})`); log.starts.push(t); };
        if (k === 'stop') return (t) => assert.ok(t > 0);
        return o[k] ?? (params[k] ??= param());
      },
      set: (o, k, v) => { if (k === 'buffer') assert.ok(v, 'örnek hazır değil'); o[k] = v; return true; },
    });
    return n;
  };
  const ctx = {
    sampleRate: 8000, currentTime: 0, destination: node(), log,
    createBuffer: (ch, n) => { const d = Array.from({ length: ch }, () => new Float32Array(n)); return { getChannelData: (i) => d[i] }; },
    createPeriodicWave: () => ({}),
  };
  for (const k of ['Gain', 'BufferSource', 'Oscillator', 'BiquadFilter', 'StereoPanner', 'DynamicsCompressor', 'Convolver', 'WaveShaper']) ctx[`create${k}`] = node;
  return ctx;
}

function setUp({ NEEDS, PIECES }, name) {
  const ctx = fakeAudio(), kit = makeKit(ctx, { watch: true }), jobs = kit.jobs(NEEDS[name]);
  for (const job of jobs) job();
  return { ctx, kit, piece: PIECES[name](kit, makeMaster(ctx).input) };
}

const SCENES = [
  ['menu', {}, 80],
  ...[[0, 0], [0.3, 2], [0.6, 5], [1, 9]].map(([heat, laws]) => ['sumo', { heat, laws }, 64]),
  ['pvp', { state: 'buy' }, 130], ['pvp', { state: 'fight' }, 60], ['pvp', { state: 'ink', close: 0 }, 60], ['pvp', { state: 'ink', close: 1 }, 60],
  ['ferman', { state: 'plan' }, 34], ['ferman', { state: 'war', heat: 0, close: 0 }, 50], ['ferman', { state: 'war', heat: 0.5, close: 0 }, 50], ['ferman', { state: 'war', heat: 1, close: 1 }, 50],
  ...[[0.15, 0], [0.6, 0], [1, 1]].map(([heat, son]) => ['durak', { heat, son }, 40]),
  ...[[0.1, 0, 0], [0.5, -1, 0], [1, 1, 1]].map(([heat, lean, son]) => ['derbi', { heat, lean, son }, 40]),
  ...[[0.12, 0], [0.6, 0], [1, 1]].map(([heat, son]) => ['yol', { heat, son }, 40]),
  ...[[0.12, 0], [0.6, 0], [1, 1]].map(([heat, son]) => ['cevirme', { heat, son }, 40]),
];

// Mahalle setinde yarışın parçası kendi dosyasından gelir (soundtrack.js de böyle bağlar)
mahalle.PIECES.durak = radyo.PIECES.yaris;
mahalle.NEEDS.durak = radyo.NEEDS.yaris;
mahalle.PIECES.derbi = mars.PIECES.derbi;
mahalle.NEEDS.derbi = mars.NEEDS.derbi;
mahalle.PIECES.yol = santiye.PIECES.santiye;
mahalle.NEEDS.yol = santiye.NEEDS.santiye;
mahalle.PIECES.cevirme = kacak.PIECES.kacak;
mahalle.NEEDS.cevirme = kacak.NEEDS.kacak;

for (const [title, set] of [['Mahalle', mahalle], ['Voltaj', voltaj]]) {
for (const [name, values, steps] of SCENES) {
  test(`${title} ${name} ${JSON.stringify(values)}: baştan sona çalar, çalarken yeni ses hesaplamaz`, () => {
    const { ctx, kit, piece } = setUp(set, name), before = kit.cache.size;
    Object.assign(piece.p, values, { words: [] });
    let t = 1;
    for (let i = 0; i < steps; i++) {
      const from = ctx.log.starts.length, d = piece.step(t);
      assert.ok(d > 0.2 && d < 4, `adım ${d} sn`);
      for (const s of ctx.log.starts.slice(from)) assert.ok(s >= t - 1e-6 && s < t + d * 10, `nota ${s}, ölçü ${t}`);
      t += d;
    }
    assert.ok(ctx.log.starts.length > steps / 2);
    assert.equal(kit.cache.size, before, [...kit.cache.keys()].slice(before).join());
  });
}

test(`${title} SUMO: heyecan hızlandırır, her yasa bir çalgı ekler`, () => {
  const { LAW_BAND } = set, { kit, piece } = setUp(set, 'sumo'), tempo = (heat) => { piece.p.heat = heat; for (let i = 0; i < 8; i++) piece.step(1); return piece.step(1); };
  assert.ok(tempo(0) > tempo(1) * 1.18);
  const heard = (laws) => { piece.p.laws = laws; for (const s of piece.desk.list.values()) s.marks.length = 0; for (let i = 0; i < 32; i++) piece.step(1); return LAW_BAND.filter((n) => piece.desk.list.get(n).marks.length); };
  for (let laws = 0; laws <= LAW_BAND.length; laws++) assert.deepEqual(heard(laws), LAW_BAND.slice(0, laws));
});

test(`${title} PvP: çatışmada yalnızca nabız, uğultu ve uzak bir ses duyulur`, () => {
  const { piece } = setUp(set, 'pvp');
  Object.assign(piece.p, { state: 'fight' });
  piece.step(1);
  for (const s of piece.desk.list.values()) s.marks.length = 0;
  for (let i = 0; i < 80; i++) piece.step(1);
  assert.deepEqual([...piece.desk.list.values()].filter((s) => s.marks.length).map((s) => s.name).sort(), [...(set === voltaj ? ['Nabız', 'Sonar'] : ['Kalp atışı', 'Uzaktan metal']), 'Uğultu'].sort());
});
}

test('kimse dinlemiyorken vuruş kaydı birikmez', () => {
  const ctx = fakeAudio(), kit = makeKit(ctx), piece = mahalle.PIECES.sumo(kit, makeMaster(ctx).input);
  Object.assign(piece.p, { heat: 1, laws: 9 });
  for (let i = 0; i < 20; i++) piece.step(1);
  assert.ok([...piece.desk.list.values()].every((s) => s.marks.length === 0) && !piece.p.words);
});

test('Voltaj SUMO: açık gitar akor değişmeden susar, sonraki ölçüye sarkmaz', () => {
  const ctx = fakeAudio(), kit = makeKit(ctx), held = [], { pluck } = kit;
  for (const job of kit.jobs(voltaj.NEEDS.sumo)) job();
  kit.pluck = (s, name, m, t, v, len) => { if (s.name === 'Açık gitar') held.push([t, len]); pluck(s, name, m, t, v, len); };
  const piece = voltaj.PIECES.sumo(kit, makeMaster(ctx).input);
  Object.assign(piece.p, { heat: 0.9, laws: 9 });
  let t = 1;
  for (let i = 0; i < 32; i++) {
    held.length = 0;
    const d = piece.step(t);
    assert.ok(held.length, `ölçü ${i}: gitar yok`);
    for (const [k, [at, len]] of held.entries()) assert.ok(len > 0 && at + len <= (held[k + 1]?.[0] ?? t + d), `ölçü ${i}: ${at - t} + ${len}`);
    t += d;
  }
});

test('Müzik ayarı: set değişince parça yeni setle sürer, ses düzeyi ve seçim hatırlanır', async () => {
  const kept = new Map([['muzik-seti', 'yok-boyle-set'], ['muzik-sesi', 'bozuk']]), real = globalThis.setInterval;
  globalThis.localStorage = { getItem: (k) => kept.get(k) ?? null, setItem: (k, v) => kept.set(k, v) };
  globalThis.AudioContext = function () { return Object.assign(fakeAudio(), { state: 'running' }); };
  globalThis.setInterval = () => 0; // notaları sıraya koyan saat testte çalışmasın
  const sound = await import('../public/sound.js'), track = await import('../public/soundtrack.js');
  globalThis.setInterval = real;
  assert.deepEqual([track.musicSet(), track.musicLevel()], ['mahalle', 70], 'bozuk kayıt varsayılana döner');
  sound.unlock();
  const made = [], until = async (n) => { for (let i = 0; i < 400 && made.length < n; i++) { track.follow('menu'); await new Promise((r) => setTimeout(r, 5)); } return made.at(-1); };
  for (const [title, set] of [['mahalle', mahalle], ['voltaj', voltaj]]) { const { menu } = set.PIECES; set.PIECES.menu = (...a) => { made.push(title); return menu(...a); }; }
  assert.equal(await until(1), 'mahalle');
  track.setMusicSet('voltaj'); track.setMusicLevel(40);
  assert.equal(await until(2), 'voltaj');
  track.follow('menu');
  assert.deepEqual(made, ['mahalle', 'voltaj'], 'aynı parça yeniden başlamaz');
  assert.deepEqual([kept.get('muzik-seti'), kept.get('muzik-sesi')], ['voltaj', '40']);
});
