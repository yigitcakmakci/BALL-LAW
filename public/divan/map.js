// Divan masasındaki harita: her paşanın önünde kalesi, iki yanında köyler, içeride halka, ortada Payitaht.
// Toprak sırası: 0..n-1 kaleler, n..2n-1 köyler (i ile i+1 arasındaki), 2n..3n-1 iç halka (i'nin önündeki), 3n Payitaht.
const { PI, cos, sin, abs, floor } = Math;

const VILLAGES = ['Değirmen', 'Köprübaşı', 'Kuyular', 'Bağlar', 'İskele', 'Yayla', 'Maden', 'Tuzla'];
const INNER = ['Çarşı', 'Hamam', 'Medrese', 'Kervansaray', 'Bedesten', 'Darphane', 'Saraçhane', 'Tophane'];
export const RINGS = { crown: 0.25, inner: 0.6, edge: 1 }; // dairenin yarıçapına oranla

export function realm(n, kind = 'ova') {
  const lands = [], links = new Set(), at = (i) => ((i % n) + n) % n, crown = 3 * n;
  const join = (a, b) => { if (a !== b) { links.add(`${a}-${b}`); links.add(`${b}-${a}`); } };
  for (let i = 0; i < n; i++) lands.push({ kind: 'home', seat: i, name: 'Kale' });
  for (let i = 0; i < n; i++) lands.push({ kind: 'village', seat: i, name: VILLAGES[i] });
  for (let i = 0; i < n; i++) lands.push({ kind: 'inner', seat: i, name: INNER[i] });
  lands.push({ kind: 'crown', seat: null, name: 'Payitaht' });
  for (let i = 0; i < n; i++) {
    const inner = 2 * n + i, right = n + i, left = n + at(i - 1);
    join(i, right); join(i, left); join(i, inner); join(right, inner); join(left, inner); join(inner, crown);
    if (kind === 'ova') join(inner, 2 * n + at(i + 1));
    if (kind === 'gol') for (let j = 0; j < n; j++) join(inner, 2 * n + j);
  }
  lands.forEach((l, i) => { l.near = lands.map((_, j) => j).filter((j) => links.has(`${i}-${j}`)); });
  return { n, kind, lands, crown };
}

// --- çizim için geometri: birim dairede, i. koltuk açısı seatAngle(i) ---

export const seatAngle = (i, n) => PI / 2 + (i * 2 * PI) / n; // 0. koltuk altta, sayı arttıkça saat yönünde
const noise = (a, b, c) => { const v = sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453; return (v - floor(v)) * 2 - 1; };

// İki köşe arasındaki kıvrımlı sınır; komşu iki toprak aynı çizgiyi paylaşsın diye yalnız köşelere bağlıdır
function edge(r0, a0, r1, a1, id, wild) {
  const arc = abs(r1 - r0) < 1e-6, len = arc ? abs(a1 - a0) * r0 : abs(r1 - r0), steps = Math.max(3, Math.round(len / 0.035)), out = [];
  for (let k = 0; k <= steps; k++) {
    const t = k / steps, pin = sin(PI * t) ** 0.6, w = pin * wild * (0.6 * noise(id, floor(t * 5.999), 1) + 0.4 * noise(id, k, 2));
    const r = r0 + (r1 - r0) * t + (arc ? w : 0), a = a0 + (a1 - a0) * t + (arc ? 0 : w / Math.max(0.3, r0 + (r1 - r0) * t));
    out.push([r, a]);
  }
  return out;
}
const back = (list) => [...list].reverse();

// Her toprağın çevresi [yarıçap, açı] noktalarıyla ve ortası
export function shapes({ n }) {
  const { crown, inner } = RINGS, step = (2 * PI) / n, A = (i) => seatAngle(i, n), half = step * (n > 6 ? 0.27 : 0.25);
  const wild = 0.022, rim = 0.012, at = (i) => ((i % n) + n) % n, polys = [], mids = [];
  const spoke = [], hub = [], left = [], right = [], front = [], gapL = [], gapR = [], rimH = [], rimV = [];
  for (let i = 0; i < n; i++) {
    const a = A(i), mid = a + step / 2; // koltuğun ortası, köyün ortası
    spoke[i] = edge(crown, mid, inner, mid, 100 + i, wild); // iç halkada i ile i+1 arası
    hub[i] = edge(crown, a - step / 2, crown, a + step / 2, 200 + i, wild); // Payitaht'ın kıyısı
    left[i] = edge(inner, a - half, 1, a - half, 300 + i, wild); right[i] = edge(inner, a + half, 1, a + half, 400 + i, wild); // kalenin iki yanı
    front[i] = edge(inner, a - half, inner, a + half, 500 + i, wild); // kalenin önü
    gapR[i] = edge(inner, a + half, inner, mid, 600 + i, wild); gapL[at(i + 1)] = edge(inner, mid, inner, A(i + 1) - half, 700 + i, wild); // köyün önü, iki yarım
    rimH[i] = edge(1, a - half, 1, a + half, 800 + i, rim); rimV[i] = edge(1, a + half, 1, A(i + 1) - half, 900 + i, rim);
  }
  for (let i = 0; i < n; i++) polys.push([...left[i], ...rimH[i], ...back(right[i]), ...back(front[i])]);
  for (let i = 0; i < n; i++) polys.push([...right[i], ...rimV[i], ...back(left[at(i + 1)]), ...back(gapL[at(i + 1)]), ...back(gapR[i])]);
  for (let i = 0; i < n; i++) polys.push([...spoke[at(i - 1)], ...gapL[i], ...front[i], ...gapR[i], ...back(spoke[i]), ...back(hub[i])]);
  polys.push(hub.flat());
  for (let i = 0; i < n; i++) mids.push([0.8, A(i)]);
  for (let i = 0; i < n; i++) mids.push([0.8, A(i) + step / 2]);
  for (let i = 0; i < n; i++) mids.push([(crown + inner) / 2 + 0.01, A(i)]);
  mids.push([0, 0]);
  return { polys, mids };
}
export const unit = ([r, a]) => [r * cos(a), r * sin(a)];
