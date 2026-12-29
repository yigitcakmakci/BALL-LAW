// Divanın sesleri: kâğıt, mum mührün basılışı ve kırılışı, sözünden dönene inen damga.
const { random, exp, min, PI } = Math, any = (a, b) => a + random() * (b - a);
export const COUNCIL_NOISES = {
  'dv-kagit': [0.34, (d, q) => { const b = q.biquad('bp', any(2300, 3300), 0.9), h = q.biquad('hp', 900); let g = 0; for (let i = 0; i < d.length; i++) { const t = i / q.SR; if (random() < 0.004) g = any(0.4, 1); g *= 0.9992; d[i] = h(b(random() * 2 - 1)) * (0.35 + g) * min(1, t / 0.02) * exp(-t * 8) * 1.4; } }, 4, 0.3],
  // Mühür basılır: yumuşak tok vuruş, erimiş mumun ezilmesi
  'dv-muhur': [0.42, (d, q) => { q.skin(d, 150, 66, 0.02, 1.2, 0.09); q.hiss(d, 0.5, 0.05, ['lp', 700]); q.ring(d, [[310, 0.3, 0.03]]); q.hiss(d, 0.25, 0.09, ['bp', 2600, 0.8], 0.09); }, 3, 0.5],
  // Mühür kırılır: kuru çıtırtı, ardından zarfın açılması
  'dv-mum': [0.75, (d, q) => { for (let k = 0; k < 6; k++) q.ring(d, [[any(1500, 3200), any(0.3, 0.7), 0.012], [any(600, 900), 0.4, 0.014]], k * 0.018 + random() * 0.012); const b = q.biquad('bp', 2700, 0.8); for (let i = Math.floor(0.16 * q.SR); i < d.length; i++) { const t = i / q.SR - 0.16; d[i] += b(random() * 2 - 1) * min(1, t / 0.05) * exp(-t * 7) * (0.7 + 0.3 * Math.sin(t * 90)) * 1.2; } }, 2, 0.5],
  // Damga: ağır, kısa, odada yankılanan
  'dv-damga': [1.1, (d, q) => { q.skin(d, 120, 44, 0.03, 1.7, 0.16); q.hiss(d, 1, 0.035, ['lp', 1200]); q.ring(d, [[196, 0.5, 0.12], [392, 0.22, 0.07]]); const late = Math.floor(0.11 * q.SR); for (let i = d.length - 1; i >= late; i--) d[i] += d[i - late] * 0.24; for (let i = 0; i < d.length; i++) d[i] *= 1 - 0.1 * Math.sin((i / q.SR) * PI * 2 * 9); }, 2, 0.72],
};
