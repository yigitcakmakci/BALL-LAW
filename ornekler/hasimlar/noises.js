// HASIMLAR'ın sesleri: ensedeki göz, yeni hedefin dosyası, hedefi vurmak, başkasını vurmak, ihbar telefonu. Biçimi public/noir/noises.js ile aynıdır.
const { random, sin, min, max, floor, exp, tanh, PI } = Math, TAU = PI * 2, any = (a, b) => a + random() * (b - a);

export const RIVAL_NOISES = {
  // Ensede nefes: kısılıp açılan iki yakın tel sesi ve ince bir soluk
  'ha-ense': [0.62, (d, q) => {
    const b = q.biquad('bp', 2100, 1.6); let x = 0, y = 0;
    for (let i = 0; i < d.length; i++) {
      const t = i / q.SR, u = min(1, t / 0.6), swell = u ** 1.6 * min(1, (0.62 - t) / 0.07), wob = 1 + 0.006 * sin(TAU * 13 * t);
      x += (TAU * 622 * wob) / q.SR; y += (TAU * 659 * wob) / q.SR;
      d[i] += (tanh((sin(x) + sin(y)) * 1.5) * 0.42 + b(random() * 2 - 1) * 0.9) * swell * (0.72 + 0.28 * sin(TAU * 17 * t));
    }
    q.skin(d, 96, 44, 0.02, 0.9, 0.07); q.skin(d, 88, 42, 0.02, 0.6, 0.07, 0.17);
  }, 2, 0.36],
  // Dosya önüne itilir, adın çevresine kurşunkalemle halka çizilir
  'ha-hedef': [0.62, (d, q) => {
    const b = q.biquad('bp', 1500, 0.7), c = q.biquad('bp', 3300, 1.4);
    for (let i = 0; i < d.length; i++) { const t = i / q.SR, s = max(0, sin(PI * min(1, t / 0.16))), p = t > 0.24 && t < 0.56 ? sin(PI * (t - 0.24) / 0.32) : 0; d[i] += b(random() * 2 - 1) * s * 1.5 + c(random() * 2 - 1) * p * (0.7 + 0.3 * sin(TAU * 21 * t)) * 0.85; }
    q.skin(d, 170, 80, 0.014, 0.8, 0.04, 0.13);
  }, 2, 0.34],
  // Hedefin üstü çizilir: damga ve ardından iki kısa pirinç vuruşu
  'ha-vur': [0.85, (d, q) => { q.skin(d, 150, 52, 0.02, 1.7, 0.09); q.hiss(d, 0.9, 0.006, ['bp', 1700, 0.7]); q.ring(d, [[392, 0.55, 0.12], [784, 0.4, 0.09], [1176, 0.2, 0.05]], 0.09); q.ring(d, [[587, 0.7, 0.22], [1174, 0.45, 0.14], [1761, 0.2, 0.08]], 0.2); }, 1, 0.42],
  'ha-bir': [0.3, (d, q) => { q.skin(d, 190, 90, 0.014, 0.8, 0.04); q.ring(d, [[523, 0.45, 0.06], [1046, 0.2, 0.04]], 0.02); }, 2, 0.3],
  // İhbar: masa telefonunun kısa çalışı
  'ha-ihbar': [0.52, (d, q) => {
    for (const at of [0, 0.2]) for (let k = 0; k < 7; k++) q.ring(d, [[1320 + (k % 2) * 260, 0.42, 0.018], [2710 + (k % 2) * 420, 0.2, 0.01]], at + k * 0.021);
    const l = q.biquad('lp', 2600); for (let i = 0; i < d.length; i++) d[i] = l(d[i]);
  }, 1, 0.2],
  'ha-saat': [0.12, (d, q) => { q.hiss(d, 0.8, 0.0025, ['bp', any(3300, 3700), 1.1]); q.ring(d, [[2100, 0.5, 0.009], [1050, 0.45, 0.014]], 0.001); q.skin(d, 300, 210, 0.008, 0.8, 0.02, 0.002); }, 2, 0.4],
};
