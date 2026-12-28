// Çalgılar. Hiçbiri kayıt değil: davullar, teller ve tıkırtılar açılışta hesaplanıp belleğe yazılır,
// nefesliler ve yaylılar çalınırken üretilir. Hepsi numaralı notayla (69 = la 440) çalışır.

const TAU = Math.PI * 2;
const { sin, exp, max, min, abs, floor, tanh, random, PI } = Math;
const hz = (m) => 440 * 2 ** ((m - 69) / 12);

// Ses yazmanın aletleri. Hepsi sesi bir sayı dizisine (d) ekler; SR: saniyedeki sayı
export function makeTools(SR) {
  // Vurulan cisim: [frekans, güç, sönme süresi] tınıları
  function ring(d, list, at = 0) {
    const s = floor(at * SR);
    for (const [f, a, tau] of list) {
      const w = (TAU * f) / SR, n = min(d.length - s, floor(tau * 9 * SR));
      for (let i = 0; i < n; i++) d[s + i] += a * exp(-i / (tau * SR)) * sin(w * i);
    }
  }

  // Gerilen deri: ses yukarıdan başlayıp oturur
  function skin(d, from, to, settle, a, tau, at = 0) {
    let ph = 0;
    for (let i = 0, s = Math.floor(at * SR); s < d.length; i++, s++) {
      const t = i / SR;
      ph += (TAU * (to + (from - to) * exp(-t / settle))) / SR;
      d[s] += a * exp(-t / tau) * sin(ph) * min(1, i / 20);
    }
  }

  function biquad(type, f, q = 0.7) {
    const w = (TAU * min(f, SR * 0.45)) / SR, al = sin(w) / (2 * q), c = Math.cos(w), a0 = 1 + al;
    const [b0, b1, b2] = { lp: [(1 - c) / 2, 1 - c, (1 - c) / 2], hp: [(1 + c) / 2, -1 - c, (1 + c) / 2], bp: [al, 0, -al] }[type];
    let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
    return (x) => { const y = (b0 * x + b1 * x1 + b2 * x2 + 2 * c * y1 - (1 - al) * y2) / a0; x2 = x1; x1 = x; y2 = y1; y1 = y; return y; };
  }

  function hiss(d, a, tau, [type, f, q], at = 0) {
    const s = floor(at * SR), filter = biquad(type, f, q), n = min(d.length - s, floor(tau * 9 * SR));
    for (let i = 0; i < n; i++) d[s + i] += a * exp(-i / (tau * SR)) * filter(random() * 2 - 1);
  }

  // Çekilen tel (Karplus-Strong): gürültüyle dolu bir halka kendi üstünden geçtikçe tele benzer
  function string(d, f, { ring: t60, bright, pick, a = 1, at = 0 }) {
    const S = 0.5 * (1 - bright) + 0.01, total = SR / f - S, N = floor(total - 0.3), fr = total - N, C = (1 - fr) / (1 + fr);
    const g = 10 ** (-3 / (f * t60)), line = new Float32Array(N), soft = biquad('lp', 900 + bright * 9000);
    for (let i = 0; i < N; i++) line[i] = soft(random() * 2 - 1);
    const comb = max(1, floor(N * pick)), raw = line.slice();
    let mean = 0;
    for (let i = 0; i < N; i++) { line[i] = raw[i] - raw[(i - comb + N) % N]; mean += line[i] / N; }
    for (let i = 0; i < N; i++) line[i] -= mean;
    let p = 0, prev = 0, ax = 0, ay = 0;
    for (let i = floor(at * SR); i < d.length; i++) {
      const x = line[p], low = (1 - S) * x + S * prev, y = C * low + ax - C * ay;
      prev = x; ax = low; ay = y;
      line[p] = y * g;
      p = (p + 1) % N;
      d[i] += x * a;
    }
  }

  // Gövdenin (ahşabın) kendi tınısı
  function body(d, list) {
    const f = list.map(([hzs, q, a]) => [biquad('bp', hzs, q), a]);
    for (let i = 0; i < d.length; i++) { let y = d[i]; for (const [b, a] of f) y += b(d[i]) * a; d[i] = y; }
  }
  const crush = (d, k) => { for (let i = 0; i < d.length; i++) d[i] = tanh(d[i] * k); };
  const fadeBy = (d, tau) => { for (let i = 0; i < d.length; i++) d[i] *= exp(-i / (tau * SR)); };
  return { SR, ring, skin, biquad, hiss, string, body, crush, fadeBy };
}

const any = (a, b) => a + random() * (b - a);
// Pirinç boru. notes: [başlangıç, süre, frekans]
export function brass(d, { SR, biquad }, notes, { voices = 2, cut = 1500 } = {}) {
  const top = biquad('lp', cut), bell = biquad('bp', cut * 0.8, 0.9);
  for (let v = 0; v < voices; v++) {
    const off = 1 + (v - (voices - 1) / 2) * 0.007;
    let ph = random();
    for (const [at, len, f] of notes) {
      const s = Math.floor(at * SR), n = min(d.length - s, Math.floor((len + 0.12) * SR));
      for (let i = 0; i < n; i++) {
        const t = i / SR, env = min(1, t / 0.035) * (t > len ? max(0, 1 - (t - len) / 0.12) : 1) * (0.82 + 0.18 * min(1, t / 0.3));
        ph += (f * off * (1 - 0.03 * max(0, 1 - t / 0.05)) * (1 + 0.004 * sin(TAU * 5.2 * t) * min(1, t / 0.5))) / SR;
        const x = sin(TAU * ph);
        d[s + i] += tanh((x + 0.35 * sin(TAU * 2 * ph + 0.6)) * (0.6 + env * 2.6)) * env;
      }
    }
  }
  for (let i = 0; i < d.length; i++) d[i] = top(d[i]) + bell(d[i]) * 0.7;
}
// Kalabalığın sesi: birkaç kalın ses, ağzın biçimini veren üç süzgeçten geçer
export function crowd(d, { SR, biquad }, { from, to, len, mouth, n = 7 }) {
  const raw = new Float32Array(d.length);
  for (let v = 0; v < n; v++) {
    const base = any(95, 190), late = any(0, 0.09), hold = len * any(0.75, 1);
    let ph = random();
    for (let i = Math.floor(late * SR); i < d.length; i++) {
      const t = i / SR - late;
      if (t > hold + 0.25) break;
      ph = (ph + (base * (from + (to - from) * min(1, t / hold)) * (1 + 0.012 * sin(TAU * 5.5 * t + v))) / SR) % 1;
      raw[i] += (ph * 2 - 1 + (random() - 0.5) * 0.7) * min(1, t / 0.05) * (t > hold ? max(0, 1 - (t - hold) / 0.25) : 1);
    }
  }
  const [a, b, c] = mouth.map((f, i) => biquad('bp', f, [4, 6, 7][i]));
  for (let i = 0; i < d.length; i++) d[i] = a(raw[i]) * 1.2 + b(raw[i]) * 0.8 + c(raw[i]) * 0.35;
}

export function makeKit(ctx, { watch = false } = {}) { // watch: çalınan her vuruşun zamanı tutulur (dinleme sayfasındaki ışıklar)
  const SR = ctx.sampleRate, cache = new Map(), half = new Map(); // half: henüz tek kulağı hazır olanlar
  const { ring, skin, biquad, hiss, string, body, crush, fadeBy } = makeTools(SR);

  // --- örnek üretimi ---------------------------------------------------------------

  // Bir kez hesaplanır, sonra bellekten çalınır. En yüksek noktası 1'e eşitlenir.
  // sides 2 ise iki kulak ayrı ayrı üretilir: aynı yeri iki kez çalmış gibi geniş duyulur.
  function sample(key, seconds, fill, sides = 1) {
    while (!cache.has(key)) side(key, seconds, fill, sides);
    return cache.get(key);
  }
  // Sıradaki kulağı hesaplar, sonuncusu bitince örnek hazırdır
  function side(key, seconds, fill, sides = 1) {
    if (cache.has(key)) return;
    const [b, ch] = half.get(key) ?? [ctx.createBuffer(sides, floor(seconds * SR), SR), 0];
    const d = b.getChannelData(ch), end = min(d.length, floor(SR * 0.006));
    fill(d);
    let top = 1e-9;
    for (let i = 0; i < d.length; i++) top = max(top, abs(d[i]));
    for (let i = 0; i < d.length; i++) d[i] /= top;
    for (let i = 0; i < end; i++) d[d.length - 1 - i] *= i / end; // sonu çıtlamasın
    if (ch + 1 < sides) half.set(key, [b, ch + 1]); else { half.delete(key); cache.set(key, b); }
  }

  // --- vurmalılar ------------------------------------------------------------------

  const jingle = (d, at, a) => { ring(d, [[4310, 0.5], [5120, 0.6], [6270, 0.7], [7440, 0.6], [8650, 0.5], [9830, 0.4], [11200, 0.3]].map(([f, k]) => [f * (0.98 + random() * 0.04), k * a, 0.035 + random() * 0.05]), at); hiss(d, a * 1.1, 0.02, ['hp', 6500], at); };

  const HITS = {
    dum: [0.6, (d) => { skin(d, 185, 96, 0.016, 1, 0.13); ring(d, [[153, 0.35, 0.06], [214, 0.2, 0.04], [420, 0.12, 0.012]]); hiss(d, 0.5, 0.004, ['lp', 2200]); for (let i = 0; i < d.length; i++) d[i] = tanh(d[i] * 1.5); }],
    tek: [0.25, (d) => { ring(d, [[640, 0.35, 0.03], [905, 0.8, 0.04], [1490, 0.7, 0.032], [2260, 0.6, 0.024], [3350, 0.4, 0.016], [4700, 0.25, 0.01]]); hiss(d, 1.1, 0.006, ['hp', 2600]); }],
    ka: [0.2, (d) => { ring(d, [[560, 0.5, 0.022], [820, 0.7, 0.026], [1310, 0.5, 0.02], [2010, 0.35, 0.014]]); hiss(d, 0.8, 0.005, ['bp', 2400, 0.8]); }],
    slap: [0.3, (d) => { ring(d, [[340, 0.7, 0.03], [780, 0.8, 0.025], [1180, 0.7, 0.02], [1900, 0.5, 0.015]]); hiss(d, 1.6, 0.012, ['bp', 1700, 0.6]); }],
    davul: [1, (d) => { skin(d, 120, 61, 0.03, 1, 0.24); ring(d, [[97, 0.5, 0.12], [163, 0.25, 0.05]]); hiss(d, 0.7, 0.007, ['lp', 1400]); for (let i = 0; i < d.length; i++) d[i] = tanh(d[i] * 1.8); }],
    cubuk: [0.15, (d) => { ring(d, [[410, 0.5, 0.02], [690, 0.4, 0.015]]); hiss(d, 1.4, 0.014, ['bp', 3300, 0.6]); }],
    def: [0.4, (d) => { jingle(d, 0, 1); jingle(d, 0.021, 0.6); jingle(d, 0.05, 0.35); ring(d, [[230, 1.2, 0.025]]); }],
    defSoft: [0.25, (d) => { jingle(d, 0, 1); jingle(d, 0.03, 0.3); }],
    zil: [1.4, (d) => { ring(d, [[3130, 0.8, 0.35], [3138, 0.7, 0.33], [4720, 0.5, 0.22], [6480, 0.45, 0.16], [6497, 0.4, 0.15], [8230, 0.25, 0.09]]); hiss(d, 0.5, 0.003, ['hp', 5000]); }],
    zilShut: [0.12, (d) => { ring(d, [[3130, 0.8, 0.02], [4720, 0.5, 0.016], [6480, 0.5, 0.012]]); hiss(d, 0.6, 0.004, ['hp', 5000]); }],
    clap: [0.35, (d) => { for (let k = 0; k < 9; k++) { const at = random() * 0.03; hiss(d, 0.6 + random() * 0.4, 0.004, ['bp', 1000 + random() * 900, 1.1], at); } hiss(d, 0.5, 0.045, ['bp', 1350, 0.8], 0.02); }],
    bell: [1.8, (d) => { ring(d, [[1760, 1, 0.5], [1764, 0.5, 0.45], [4850, 0.35, 0.2], [9500, 0.12, 0.06]]); hiss(d, 0.3, 0.002, ['hp', 4000]); }],
    spoon: [0.5, (d) => { ring(d, [[2790, 0.9, 0.09], [2822, 0.5, 0.08], [5630, 0.6, 0.05], [8900, 0.3, 0.025]]); hiss(d, 0.4, 0.002, ['hp', 5000]); }],
    stamp: [0.5, (d) => { skin(d, 150, 58, 0.02, 1, 0.09); hiss(d, 1.3, 0.016, ['lp', 1500]); hiss(d, 0.4, 0.05, ['bp', 700, 0.7], 0.012); ring(d, [[310, 0.4, 0.02]]); }],
    zip: [0.62, (d) => { for (let k = 0, t = 0; k < 17; k++) { hiss(d, 0.5 + k * 0.025, 0.004, ['bp', 1700 + k * 130, 2.5], t); ring(d, [[1200 + k * 60, 0.25, 0.006]], t); t += 0.031 - k * 0.0008; } ring(d, [[190, 1, 0.03], [420, 0.6, 0.02]], 0.47); hiss(d, 1.2, 0.012, ['lp', 2600], 0.47); }],
    tick: [0.08, (d) => { ring(d, [[1950, 0.8, 0.008], [4100, 0.5, 0.005]]); hiss(d, 0.6, 0.002, ['hp', 3000]); }],
    tock: [0.09, (d) => { ring(d, [[1240, 0.9, 0.011], [2700, 0.4, 0.006]]); hiss(d, 0.5, 0.002, ['bp', 2200, 1]); }],
    heart: [0.7, (d) => { skin(d, 82, 50, 0.03, 1, 0.075); ring(d, [[104, 0.3, 0.04]]); for (let i = 0; i < d.length; i++) d[i] = tanh(d[i] * 2.2); const soft = biquad('lp', 260); for (let i = 0; i < d.length; i++) d[i] = soft(d[i]); }],
    far: [2.6, (d) => { ring(d, [[211, 0.8, 0.5], [337, 0.6, 0.42], [541, 0.5, 0.3], [788, 0.4, 0.24], [1127, 0.25, 0.15]]); const soft = biquad('lp', 900); for (let i = 0; i < d.length; i++) d[i] = soft(d[i]) * min(1, i / (SR * 0.02)); }],
    impact: [2.4, (d) => { skin(d, 130, 41, 0.06, 1, 0.6); hiss(d, 0.8, 0.05, ['lp', 900]); ring(d, [[82, 0.5, 0.5], [123, 0.25, 0.3]]); for (let i = 0; i < d.length; i++) d[i] = tanh(d[i] * 1.7); }],
    // Kalabalıktan "hey!": kalın, orta ve ince sekiz ses, "e" harfinin iki tınısından geçirilir
    hey: [0.55, (d) => {
      const raw = new Float32Array(d.length);
      for (let v = 0; v < 8; v++) {
        const base = [118, 126, 139, 152, 205, 224, 246, 262][v], late = random() * 0.035;
        let ph = random();
        for (let i = floor(late * SR); i < d.length; i++) {
          const t = i / SR - late, f = base * (0.88 + 0.3 * sin(PI * min(1, t / 0.4)) + 0.01 * sin(TAU * 6 * t + v));
          ph = (ph + f / SR) % 1;
          raw[i] += (ph * 2 - 1 + (random() - 0.5) * 0.5) * min(1, t / 0.025) * exp(-max(0, t - 0.17) / 0.075);
        }
      }
      const f1 = biquad('bp', 540, 4), f2 = biquad('bp', 1780, 7), f3 = biquad('bp', 2600, 6);
      for (let i = 0; i < d.length; i++) d[i] = f1(raw[i]) * 1.2 + f2(raw[i]) * 0.8 + f3(raw[i]) * 0.4;
    }],
  };
  // Voltaj seti: elektronik davullar ve metal
  Object.assign(HITS, {
    kick: [0.5, (d) => { skin(d, 210, 47, 0.02, 1, 0.13); hiss(d, 0.7, 0.003, ['hp', 2200]); crush(d, 2.4); }],
    snare: [0.4, (d) => { ring(d, [[186, 1, 0.055], [331, 0.6, 0.035]]); hiss(d, 1.5, 0.055, ['hp', 1700]); hiss(d, 1.1, 0.012, ['bp', 2600, 0.7]); crush(d, 1.9); }],
    ghost: [0.2, (d) => { ring(d, [[196, 0.6, 0.03]]); hiss(d, 1, 0.022, ['bp', 2300, 0.6]); }],
    hat: [0.12, (d) => { ring(d, [[6120, 0.3, 0.012], [7830, 0.35, 0.012], [9410, 0.3, 0.01], [11080, 0.25, 0.009]]); hiss(d, 1, 0.014, ['hp', 7600]); }],
    hatOpen: [0.5, (d) => { ring(d, [[6120, 0.22, 0.09], [7830, 0.25, 0.08], [9410, 0.2, 0.08]]); hiss(d, 1, 0.085, ['hp', 7000]); }, 2],
    crash: [2.2, (d) => { ring(d, [[3170, 0.16, 0.4], [4390, 0.16, 0.36], [5710, 0.15, 0.3], [7290, 0.14, 0.26]]); hiss(d, 1, 0.42, ['hp', 3600]); hiss(d, 0.8, 0.04, ['bp', 2600, 0.5]); }, 2],
    tom: [0.7, (d) => { skin(d, 190, 88, 0.035, 1, 0.16); ring(d, [[141, 0.35, 0.09]]); hiss(d, 0.5, 0.008, ['lp', 2600]); crush(d, 1.7); }],
    anvil: [0.9, (d) => { ring(d, [[523, 0.8, 0.13], [1187, 0.8, 0.16], [1811, 0.6, 0.12], [2743, 0.5, 0.09], [4379, 0.35, 0.05]]); hiss(d, 1.1, 0.01, ['hp', 1500]); crush(d, 1.6); }],
    drop: [1.8, (d) => { skin(d, 120, 33, 0.22, 1, 0.42); hiss(d, 0.5, 0.03, ['lp', 700]); crush(d, 2); }],
    thump: [0.5, (d) => { skin(d, 96, 44, 0.035, 1, 0.09); crush(d, 1.8); const soft = biquad('lp', 240); for (let i = 0; i < d.length; i++) d[i] = soft(d[i]); }],
    sonar: [1.8, (d) => { ring(d, [[1174, 1, 0.3], [1181, 0.7, 0.26], [2352, 0.15, 0.1]]); for (let i = 0; i < d.length; i++) d[i] *= min(1, i / (SR * 0.01)); }],
  });
  // FERMAN: mehter vurmalıları ve savaş davulu
  Object.assign(HITS, {
    kos: [1.7, (d) => { skin(d, 138, 74, 0.035, 1, 0.3); ring(d, [[111, 0.6, 0.26], [167, 0.4, 0.15], [236, 0.2, 0.07]]); hiss(d, 1.1, 0.014, ['lp', 1300]); crush(d, 2); }, 2],
    nakkare: [0.35, (d) => { skin(d, 420, 262, 0.012, 1, 0.06); ring(d, [[455, 0.5, 0.04], [690, 0.35, 0.022]]); hiss(d, 0.9, 0.006, ['bp', 1900, 0.7]); }],
    cevgan: [0.6, (d) => { for (const [at, a] of [[0, 1], [0.017, 0.7], [0.041, 0.6], [0.07, 0.4], [0.11, 0.25]]) jingle(d, at, a); }, 2],
    taiko: [1.4, (d) => { skin(d, 158, 66, 0.04, 1, 0.26); ring(d, [[124, 0.5, 0.12], [214, 0.35, 0.06], [342, 0.18, 0.03]]); hiss(d, 1.2, 0.014, ['lp', 1900]); crush(d, 2.4); }, 2],
  });
  // Han: tokmaksız çalınan kasnaklı davul, tahta kaşık ve döşemeye vuran ayaklar
  Object.assign(HITS, {
    bendir: [0.8, (d) => { skin(d, 142, 88, 0.02, 1, 0.17); ring(d, [[131, 0.3, 0.12], [203, 0.25, 0.07], [318, 0.12, 0.03]]); hiss(d, 0.45, 0.006, ['lp', 1700]); hiss(d, 0.16, 0.12, ['bp', 1250, 1.2], 0.006); crush(d, 1.3); }],
    bendirTek: [0.3, (d) => { ring(d, [[388, 0.8, 0.035], [617, 0.6, 0.028], [951, 0.35, 0.018]]); hiss(d, 0.8, 0.008, ['bp', 1900, 0.7]); hiss(d, 0.12, 0.06, ['bp', 1400, 1.2]); }],
    kasik: [0.14, (d) => { ring(d, [[1130, 1, 0.014], [1720, 0.6, 0.01], [2890, 0.35, 0.006]]); hiss(d, 0.5, 0.002, ['bp', 2600, 0.8]); }],
    ayak: [0.4, (d) => { skin(d, 118, 62, 0.012, 1, 0.055); ring(d, [[176, 0.4, 0.03], [264, 0.25, 0.02]]); hiss(d, 0.7, 0.01, ['lp', 900]); }],
  });
  // Kumar salonu: fırçayla süpürülen trampet, uzun çınlayan zil
  Object.assign(HITS, {
    firca: [0.4, (d) => { hiss(d, 0.75, 0.07, ['bp', 2900, 0.5]); hiss(d, 0.5, 0.012, ['hp', 3600]); ring(d, [[205, 0.22, 0.03]]); }],
    sup: [0.6, (d) => { const f = biquad('bp', 3300, 0.6); for (let i = 0; i < d.length; i++) { const u = i / d.length; d[i] = f(random() * 2 - 1) * sin(PI * u) ** 1.6 * 0.9; } }],
    ride: [1.6, (d) => { ring(d, [[2380, 0.25, 0.3], [3510, 0.4, 0.42], [4870, 0.4, 0.36], [6120, 0.35, 0.3], [8240, 0.25, 0.2]]); hiss(d, 0.7, 0.004, ['hp', 5200]); hiss(d, 0.12, 0.3, ['hp', 6000]); }, 2],
  });
  // Daktilo tuşu: altı ayrı vuruş, makineli tüfek gibi duyulmasın
  for (let k = 0; k < 6; k++) HITS[`key${k}`] = [0.1, (d) => { const j = 0.93 + k * 0.028; ring(d, [[1780 * j, 0.6, 0.009], [3260 * j, 0.6, 0.007], [5400 * j, 0.35, 0.004], [235, 0.8, 0.012]], 0.004); hiss(d, 0.4, 0.0015, ['hp', 3500]); hiss(d, 1.2, 0.005, ['bp', 3000 * j, 0.9], 0.004); }];
  const hitBuffer = (name) => sample(name, ...HITS[name]);

  function amp(d, drive, top) {
    let peak = 1e-9;
    const low = biquad('hp', 95), cab = [biquad('lp', top, 0.9), biquad('lp', top * 1.15), biquad('bp', 1500, 0.7)];
    for (let i = 0; i < d.length; i++) peak = max(peak, abs(d[i]));
    for (let i = 0; i < d.length; i++) { const x = tanh((low(d[i]) / peak) * drive), y = cab[1](cab[0](x)); d[i] = y + cab[2](y) * 0.6; }
  }
  const PLUCKS = {
    pizz: [0.7, (d, f) => { string(d, f, { ring: 0.7, bright: 0.5, pick: 0.17 }); body(d, [[290, 2, 0.9], [470, 2, 0.6]]); fadeBy(d, 0.16); }],
    bas: [1.1, (d, f) => { string(d, f, { ring: 1.4, bright: 0.45, pick: 0.2 }); body(d, [[110, 1.4, 0.8], [210, 2, 0.5]]); fadeBy(d, 0.32); }],
    saz: [1.5, (d, f) => { string(d, f * 1.0012, { ring: 1.5, bright: 0.86, pick: 0.09 }); string(d, f * 0.9988, { ring: 1.5, bright: 0.86, pick: 0.09, at: 0.004, a: 0.8 }); string(d, f / 2, { ring: 1.2, bright: 0.8, pick: 0.09, at: 0.007, a: 0.3 }); body(d, [[380, 2, 0.6], [920, 2, 0.4]]); hiss(d, 0.25, 0.003, ['hp', 2500]); fadeBy(d, 0.55); }],
    kanun: [1.7, (d, f) => { for (const [k, at] of [[1.0008, 0], [0.9992, 0.002], [1.0002, 0.004]]) string(d, f * k, { ring: 1.7, bright: 0.93, pick: 0.21, at }); fadeBy(d, 0.6); }],
    // Lavta: bağırsak telli, tok ve yumuşak
    lavta: [1.5, (d, f) => { string(d, f, { ring: 1.5, bright: 0.58, pick: 0.24 }); string(d, f * 1.0015, { ring: 1.3, bright: 0.5, pick: 0.2, a: 0.6, at: 0.003 }); body(d, [[170, 1.6, 0.8], [330, 2, 0.6], [620, 2.4, 0.35]]); fadeBy(d, 0.45); }],
    // Elektro gitar: kök, beşli ve sekizli birlikte bozulur, sonra hoparlör kabini süzer. chug: avuçla susturulmuş
    chug: [0.32, (d, f) => { for (const [k, a] of [[1, 1], [1.4983, 0.8]]) string(d, f * k * (0.998 + random() * 0.004), { ring: 0.5, bright: 0.55, pick: 0.12, a }); fadeBy(d, 0.07); amp(d, 9, 3400); fadeBy(d, 0.12); }, 2],
    power: [1.7, (d, f) => { for (const [k, a] of [[1, 1], [1.4983, 0.85], [2, 0.6]]) string(d, f * k * (0.998 + random() * 0.004), { ring: 3.2, bright: 0.82, pick: 0.14, a, at: random() * 0.008 }); amp(d, 14, 4300); fadeBy(d, 0.9); }, 2],
    // Eşlik gitarı: daha az bozuk, tizi kısık, beşlisi tam akortlu; ezginin altında zemin olur
    zemin: [1.7, (d, f) => { for (const [k, a] of [[1, 1], [1.5, 0.75]]) string(d, f * k * (0.999 + random() * 0.002), { ring: 3.2, bright: 0.7, pick: 0.2, a, at: random() * 0.004 }); amp(d, 6, 2600); fadeBy(d, 1.1); }, 2],
    // Vibrafon: yumuşak tokmak, sesi hafifçe dalgalanır
    vibra: [2.2, (d, f) => { ring(d, [[f, 1, 0.85], [f * 3.98, 0.22, 0.2], [f * 9.9, 0.06, 0.05]]); for (let i = 0; i < d.length; i++) d[i] *= (0.86 + 0.14 * sin((TAU * 5.2 * i) / SR)) * min(1, i / (SR * 0.002)); fadeBy(d, 0.8); }],
    metal: [1.3, (d, f) => { ring(d, [[f, 1, 0.42], [f * 2.76, 0.4, 0.13], [f * 5.4, 0.18, 0.05]]); hiss(d, 0.12, 0.002, ['hp', 3000]); }],
  };
  const pluckOf = (name, m) => [`${name}${m}`, PLUCKS[name][0], (d) => PLUCKS[name][1](d, hz(m)), PLUCKS[name][2]];
  const pluckBuffer = (name, m) => sample(...pluckOf(name, m));

  // --- kanallar --------------------------------------------------------------------

  const gain = (v) => { const g = ctx.createGain(); g.gain.value = v; return g; };

  // Mekânın yankısı
  function roomBuffer({ seconds, dark }) {
    const key = `room${seconds}/${dark}`, n = floor(SR * seconds);
    if (cache.has(key)) return cache.get(key);
    const b = ctx.createBuffer(2, n, SR);
    for (const ch of [0, 1]) {
      const d = b.getChannelData(ch);
      let low = 0;
      for (let i = 0; i < n; i++) { const k = dark + (0.5 - dark) * exp((-5 * i) / n); low += ((random() * 2 - 1) - low) * k; d[i] = low * exp((-6.9 * i) / n) * min(1, i / (SR * 0.006)); }
    }
    cache.set(key, b);
    return b;
  }

  // Bir parçanın çalgı masası: her çalgının sesi, yönü, yankısı ve susturma düğmesi ayrı
  function desk(target, room) {
    // trim: parçanın genel düzeyi, out: durdururken kısılan uç
    const trim = gain(1), out = gain(1), dive = gain(1), echo = ctx.createConvolver(), back = gain(room.wet), list = new Map();
    echo.buffer = roomBuffer(room);
    echo.connect(back).connect(trim);
    trim.connect(out).connect(target);
    dive.connect(trim);
    // drive: çalgıyı bozar (distortion). pump: davulun her vuruşunda bir an çekilir
    const strip = (name, vol, { pan = 0, send = 0.2, drive = 0, tone = 5200, pump = false } = {}) => {
      const input = gain(1), side = ctx.createStereoPanner(), level = gain(vol), aux = gain(send);
      side.pan.value = pan;
      let from = input;
      if (drive) {
        const shaper = ctx.createWaveShaper(), lp = ctx.createBiquadFilter();
        shaper.curve = Float32Array.from({ length: 1025 }, (_, i) => tanh((i / 512 - 1) * drive) / tanh(drive));
        shaper.oversample = '2x'; lp.type = 'lowpass'; lp.frequency.value = tone;
        from = input.connect(shaper).connect(lp);
      }
      from.connect(level).connect(side).connect(pump ? dive : trim);
      level.connect(aux).connect(echo);
      const s = { name, input, level, vol, on: true, marks: [], mark: (t) => { if (watch) s.marks.push(t); } };
      s.mute = (off) => { s.on = !off; input.gain.setTargetAtTime(off ? 0 : 1, ctx.currentTime, 0.02); };
      list.set(name, s);
      return s;
    };
    let set = false;
    const level = (v, t, tau) => { set ? trim.gain.setTargetAtTime(v, t, tau) : trim.gain.setValueAtTime(v, 0); set = true; }; // ilk notada gür başlamasın
    const pump = (t, to = 0.35) => { dive.gain.setTargetAtTime(to, max(0, t), 0.004); dive.gain.setTargetAtTime(1, max(0, t) + 0.05, 0.07); };
    return { out, level, strip, list, pump };
  }

  // --- çalma -----------------------------------------------------------------------

  // len verilirse ses o kadar sonra elle susturulur (sn)
  function fire(s, buffer, t, v, rate = 1, len = 0) {
    const src = ctx.createBufferSource(), g = gain(v);
    src.buffer = buffer;
    src.playbackRate.value = rate;
    src.connect(g).connect(s.input);
    src.start(max(0, t));
    if (len) { g.gain.setTargetAtTime(0, max(0, t) + len, 0.012); src.stop(max(0, t) + len + 0.1); }
    s.mark(t);
  }
  const loose = (v) => v * (0.88 + random() * 0.24); // insan eli: her vuruş biraz farklı
  const hit = (s, name, t, v = 1, rate = 1) => fire(s, hitBuffer(name === 'key' ? `key${floor(random() * 6)}` : name), t + random() * 0.004, loose(v), rate * (0.99 + random() * 0.02));
  const pluck = (s, name, m, t, v = 1, len = 0) => fire(s, pluckBuffer(name, m), t + random() * 0.003, loose(v), 1, len);

  const wave = (amps) => ctx.createPeriodicWave(new Float32Array(amps.length + 1), Float32Array.from([0, ...amps]));
  const REEDS = {
    // Klarnet: tek sayılı tınılar baskın, içi oyuk
    klarnet: { wave: wave([1, 0.04, 0.6, 0.06, 0.36, 0.09, 0.2, 0.1, 0.13, 0.07, 0.08, 0.05, 0.05, 0.03, 0.03]), cut: 1500, open: 3200, air: 0.05, vib: 20, attack: 0.012 },
    // Fagot: 500 Hz çevresi güçlü, burnundan konuşur
    fagot: { wave: wave([0.5, 0.75, 1, 0.8, 0.42, 0.24, 0.2, 0.16, 0.1, 0.06, 0.04, 0.03]), cut: 900, open: 1500, air: 0.03, vib: 9, attack: 0.014 },
    // Tuba
    tuba: { wave: wave([1, 0.8, 0.5, 0.32, 0.2, 0.12, 0.07, 0.04]), cut: 260, open: 700, air: 0.01, vib: 0, attack: 0.018 },
    // Mırlaton: arı gibi vızıldar
    kalin: { wave: wave([1, 0.7, 0.62, 0.5, 0.42, 0.33, 0.26, 0.2, 0.15, 0.11, 0.08]), cut: 380, open: 1100, air: 0.03, vib: 7, attack: 0.05 },
  };
  Object.assign(REEDS, {
    // Zurna: çift dilli kamış, açık havada çalınır; üst tınıları kökünden güçlü. cents: ikincisi hafif akortsuz, kalabalık duyulur
    zurna: { wave: wave([0.5, 0.85, 1, 0.92, 0.6, 0.5, 0.42, 0.3, 0.24, 0.18, 0.14, 0.1, 0.07, 0.05]), cut: 1700, open: 3600, air: 0.03, vib: 24, attack: 0.009 },
    boru: { wave: wave([0.9, 1, 0.85, 0.66, 0.5, 0.36, 0.25, 0.17, 0.11, 0.07]), cut: 600, open: 2500, air: 0.012, vib: 0, attack: 0.024 },
    ney: { wave: wave([1, 0.26, 0.12, 0.05, 0.02]), cut: 900, open: 1300, air: 0.34, vib: 15, attack: 0.045 },
  });
  // Han: tahta flüt ve yayla çalınan keman (yay da nefes gibi sesi kesintisiz sürer)
  Object.assign(REEDS, {
    flut: { wave: wave([1, 0.34, 0.16, 0.06, 0.03]), cut: 1500, open: 2200, air: 0.15, vib: 13, attack: 0.026 },
    keman: { wave: wave([1, 0.62, 0.55, 0.5, 0.34, 0.3, 0.2, 0.22, 0.15, 0.1, 0.1, 0.07, 0.05, 0.04]), cut: 1500, open: 2700, air: 0.025, vib: 19, attack: 0.03 },
  });
  REEDS.zurna2 = { ...REEDS.zurna, cents: 11, vib: 19 };
  const breath = () => sample('breath', 2, (d) => { for (let i = 0; i < d.length; i++) d[i] = random() * 2 - 1; });

  // Nefesli ezgi. notes: [{ m, d (sn), v, cut (notanın ne kadarı duyulur), slide, from }], m boşsa es
  function reed(s, name, t, notes) {
    const r = REEDS[name], o = ctx.createOscillator(), env = gain(0), lp = ctx.createBiquadFilter(), total = notes.reduce((a, n) => a + n.d, 0);
    o.setPeriodicWave(r.wave);
    o.detune.value = r.cents ?? 0;
    lp.type = 'lowpass'; lp.Q.value = 0.8; lp.frequency.value = r.cut;
    const air = ctx.createBufferSource(), band = ctx.createBiquadFilter(), airGain = gain(r.air);
    air.buffer = breath(); air.loop = true; band.type = 'bandpass'; band.frequency.value = 2300; band.Q.value = 0.8;
    air.connect(band).connect(airGain).connect(env);
    o.connect(lp).connect(env).connect(s.input);
    const lfo = ctx.createOscillator(), depth = gain(0);
    lfo.frequency.value = 5.4 + random() * 0.5;
    lfo.connect(depth).connect(o.detune);
    let at = max(0, t), first = true;
    for (const n of notes) {
      if (n.m === null || n.m === undefined) { at += n.d; first = true; continue; }
      const f = hz(n.m), v = loose(n.v ?? 0.8), len = n.d * (n.cut ?? 0.9), a = r.attack;
      if (first || n.from) o.frequency.setValueAtTime(n.from ? hz(n.from) : f * 0.972, at);
      o.frequency.setTargetAtTime(f, at + (n.from ? 0.035 : 0), n.slide ?? 0.009);
      env.gain.setTargetAtTime(v, at, a);
      env.gain.setTargetAtTime(v * 0.78, at + min(len * 0.5, 0.12), 0.09);
      env.gain.setTargetAtTime((n.cut ?? 0.9) >= 1 ? v * 0.45 : 0, at + len - 0.012, 0.014);
      lp.frequency.setTargetAtTime(r.cut + r.open * v, at, 0.02);
      depth.gain.setTargetAtTime(0, at, 0.01);
      if (len > 0.28 && r.vib) depth.gain.setTargetAtTime(r.vib, at + 0.14, 0.12);
      s.mark(at);
      at += n.d;
      first = (n.cut ?? 0.9) < 0.75;
    }
    env.gain.setTargetAtTime(0, at - 0.012, 0.014);
    for (const x of [o, air, lfo]) { x.start(max(0, t)); x.stop(at + 0.15); }
    return total;
  }

  // Elektronik ezgi; bir ölçünün bütün notaları tek sesle çalınır, işlemciyi yormaz. waves: [dalga, akort farkı (sent), oktav, güç]. Süzgeç her notada açılıp kapanır.
  const SYNTHS = {
    lead: { waves: [['sawtooth', -9, 0, 0.5], ['sawtooth', 9, 0, 0.5], ['square', 0, -1, 0.3]], cut: 1500, open: 4200, q: 1.1, decay: 0.2, vib: 13, glide: 0.01, attack: 0.004 },
    bas: { waves: [['sawtooth', -6, 0, 0.5], ['sawtooth', 6, 0, 0.5], ['sine', 0, 0, 0.6]], cut: 260, open: 1500, q: 2.2, decay: 0.09, vib: 0, glide: 0.006, attack: 0.003 },
    arp: { waves: [['square', -7, 0, 0.5], ['square', 7, 0, 0.5]], cut: 700, open: 2600, q: 0.8, decay: 0.05, vib: 0, glide: 0.002, attack: 0.002 },
    asit: { waves: [['sawtooth', 0, 0, 0.8]], cut: 320, open: 2900, q: 11, decay: 0.1, vib: 0, glide: 0.028, attack: 0.003 },
    motor: { waves: [['sawtooth', -11, 0, 0.5], ['sawtooth', 11, 0, 0.5], ['square', 0, -1, 0.35]], cut: 190, open: 700, q: 1.6, decay: 0.22, vib: 0, glide: 0.02, attack: 0.008 },
  };
  function synth(s, name, t, notes) {
    const { waves, cut, open, q, decay, vib, glide, attack } = SYNTHS[name], env = gain(0), lp = ctx.createBiquadFilter(), start = max(0, t);
    lp.type = 'lowpass'; lp.Q.value = q; lp.frequency.value = cut;
    lp.connect(env).connect(s.input);
    const oscs = waves.map(([type, cents, oct, a]) => { const o = ctx.createOscillator(), g = gain(a); o.type = type; o.detune.value = cents; o.connect(g).connect(lp); return [o, oct * 12]; });
    let at = start, first = true;
    for (const n of notes) {
      if (n.m === null || n.m === undefined) { at += n.d; first = true; continue; }
      const v = loose(n.v ?? 0.8), len = n.d * (n.cut ?? 0.9);
      for (const [o, up] of oscs) { const f = hz(n.m + up); if (first) o.frequency.setValueAtTime(n.from ? hz(n.from + up) : f, at); o.frequency.setTargetAtTime(f, at, n.from ? 0.04 : glide); }
      lp.frequency.setTargetAtTime(cut + open * v, at, 0.004);
      lp.frequency.setTargetAtTime(cut + open * v * 0.25, at + 0.02, decay);
      env.gain.setTargetAtTime(v, at, attack);
      env.gain.setTargetAtTime(0, at + len - 0.01, 0.012);
      if (vib && len > 0.3) for (let k = 0; k * 0.09 < len - 0.2; k++) for (const [i, [o]] of oscs.entries()) o.detune.setTargetAtTime(waves[i][1] + (k % 2 ? -vib : vib), at + 0.18 + k * 0.09, 0.03);
      s.mark(at);
      at += n.d;
      first = (n.cut ?? 0.9) < 0.6;
    }
    for (const [o] of oscs) { o.start(start); o.stop(at + 0.12); }
  }

  // Testere dişli sesler: akordeon, yaylı, korna, uğultu
  function saws(s, type, midis, t, d, v, { cut, to = cut, spread = 7, attack = 0.01, release = 0.05, q = 0.7 }) {
    const env = gain(0), lp = ctx.createBiquadFilter(), at = max(0, t);
    lp.type = 'lowpass'; lp.Q.value = q;
    lp.frequency.setValueAtTime(cut, at);
    lp.frequency.exponentialRampToValueAtTime(to, at + d);
    env.gain.setValueAtTime(0, at);
    env.gain.linearRampToValueAtTime((loose(v) / Math.sqrt(midis.length)) * 0.5, at + attack);
    env.gain.setTargetAtTime(0, at + d, release / 3);
    lp.connect(env).connect(s.input);
    for (const m of midis) for (const c of [-spread, spread]) {
      const o = ctx.createOscillator();
      o.type = type; o.frequency.value = hz(m); o.detune.value = c;
      o.connect(lp);
      o.start(at); o.stop(at + d + release * 3);
    }
    s.mark(at);
  }

  // Kabaran gürültü: gerilim yükselirken
  function swell(s, t, d, v, from, to) {
    const src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = gain(0);
    src.buffer = breath(); src.loop = true;
    f.type = 'bandpass'; f.Q.value = 3;
    f.frequency.setValueAtTime(from, t); f.frequency.exponentialRampToValueAtTime(to, t + d);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + d); g.gain.setTargetAtTime(0, t + d, 0.02);
    src.connect(f).connect(g).connect(s.input);
    src.start(t); src.stop(t + d + 0.2);
    s.mark(t);
  }

  // Oyun takılmasın diye önceden, parça parça yapılacak hesaplar
  const jobs = ({ room, hits, plucks }) => [
    () => roomBuffer(room), breath,
    ...[
      ...hits.flatMap((h) => (h === 'key' ? [0, 1, 2, 3, 4, 5].map((k) => `key${k}`) : [h])).map((h) => [h, ...HITS[h]]),
      ...plucks.flatMap(([name, list]) => list.map((m) => pluckOf(name, m))),
    ].flatMap((x) => Array.from({ length: x[3] ?? 1 }, () => () => side(...x))),
  ];

  return { ctx, cache, desk, hit, pluck, reed, synth, saws, swell, jobs };
}

// Çıkış: ani tepeleri yumuşatan sınırlayıcı
export function makeMaster(ctx, volume = 1) {
  const glue = ctx.createDynamicsCompressor(), stop = ctx.createDynamicsCompressor(), g = ctx.createGain();
  glue.threshold.value = -20; glue.ratio.value = 2.5; glue.attack.value = 0.012; glue.release.value = 0.2; glue.knee.value = 12;
  stop.threshold.value = -5; stop.ratio.value = 20; stop.attack.value = 0.002; stop.release.value = 0.09; stop.knee.value = 0;
  g.gain.value = volume;
  const dip = ctx.createGain(), wall = ctx.createBiquadFilter(), thin = ctx.createBiquadFilter(), gate = ctx.createGain();
  wall.type = 'lowpass'; wall.frequency.value = 20000; wall.Q.value = 0.5;
  thin.type = 'highpass'; thin.frequency.value = 10; thin.Q.value = 0.5;
  glue.connect(stop).connect(wall).connect(thin).connect(gate).connect(dip).connect(g).connect(ctx.destination);
  // Yasa yazılırken müzik yan odadan gelir gibi boğuklaşır
  const soft = (on) => wall.frequency.setTargetAtTime(on ? 480 : 20000, ctx.currentTime, on ? 0.12 : 0.3);
  // Önemli bir ses duyulunca müzik bir an geri çekilir. Hafif bir ses, süren derin inişi bozmaz.
  let floor = 1, until = 0;
  const duck = (to) => {
    const t = ctx.currentTime;
    if (t < until && to > floor) return;
    floor = to; until = t + 0.2;
    dip.gain.cancelScheduledValues(t);
    dip.gain.setTargetAtTime(to, t, 0.006);
    dip.gain.setTargetAtTime(1, until, 0.15);
  };
  // Müzik küçük bir radyodan gelir; from ile until arasında (sn) kesile kesile kaybolur. Değer verilmezse eski hâline döner.
  const radio = (from, until) => {
    const t = ctx.currentTime, on = from !== undefined;
    gate.gain.cancelScheduledValues(t);
    thin.frequency.setTargetAtTime(on ? 480 : 10, t, 0.05);
    wall.frequency.setTargetAtTime(on ? 2600 : 20000, t, 0.05);
    if (!on) { gate.gain.setTargetAtTime(0, t, 0.02); gate.gain.setTargetAtTime(1, t + 0.7, 0.08); return; }
    gate.gain.setTargetAtTime(1, t, 0.02);
    for (let at = from; at < until;) { const u = (at - from) / (until - from), off = 0.03 + Math.random() * 0.16 * (0.4 + u); gate.gain.setTargetAtTime(0.05, t + at, 0.006); gate.gain.setTargetAtTime(0.95 - 0.5 * u, t + at + off, 0.008); at += off + 0.08 + Math.random() * 0.3 * (1.15 - u); }
    gate.gain.setTargetAtTime(0, t + until, 0.006);
  };
  return { input: glue, gain: g, duck, soft, radio };
}
