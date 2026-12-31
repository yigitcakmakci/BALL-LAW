// Bilgisayarın komutanı: ordusunu kurar, savaşta ulak gönderir. Yalnızca kendi gördüğü düşmana göre davranır.
import { ADA, H, MAPS, SEAL, W, detour } from './land.js';
import { BUDGET, TROOPS, priceOf, swears } from './war.js';
const { hypot } = Math;

// Planlar sol tarafa göre yazılır. [asker, x, y, yol, bekleme]
const ada = [
  { name: 'Köprü baskını', army: [
    ['shield', 330, 450, [[628, 450], [800, 450]]], ['spear', 300, 380, [[600, 440], [790, 410]], 3], ['spear', 300, 520, [[600, 460], [790, 490]], 3],
    ['archer', 230, 430, [[600, 380]], 2], ['archer', 230, 500, [[600, 520]], 2], ['spear', 240, 640, [[520, 640]]], ['spear', 180, 560, [[560, 470], [760, 450]], 16], ['spear', 170, 330, [[560, 420], [760, 440]], 24], ['spy', 340, 250, [[700, 150], [1000, 120], [1330, 400]]] ] },
  { name: 'Geniş kanat', army: [
    ['horse', 330, 120, [[640, 110], [960, 120], [1130, 300], [980, 440], [830, 440]], 2], ['horse', 270, 120, [[640, 80], [980, 90], [1080, 232], [1010, 470], [830, 460]], 3], ['spear', 320, 420, [[628, 440], [790, 420]]], ['spear', 320, 490, [[628, 460], [790, 480]]],
    ['shield', 260, 450, [[628, 450], [800, 450]], 4], ['archer', 210, 450, [[590, 450]], 4], ['spear', 220, 520, [[620, 460], [790, 460]], 10], ['spy', 340, 800, [[700, 780], [1050, 800], [1340, 520]]], ['spear', 150, 450, [[620, 450], [800, 450]], 16] ] },
  { name: 'Topçu tepesi', army: [
    ['cannon', 340, 660, [[500, 660]]], ['cannon', 340, 740, [[520, 720]], 1], ['spear', 370, 600, [[600, 600]]], ['shield', 330, 450, [[628, 450], [800, 450]], 2], ['spear', 300, 380, [[600, 445], [790, 420]], 5], ['spear', 300, 520, [[600, 455], [790, 480]], 5], ['archer', 240, 450, [[600, 500]], 3], ['spear', 220, 560, [[600, 470], [780, 450]], 20] ] },
  { name: 'Mühendis işi', kurasiz: true, army: [
    ['builder', 370, 260, [[640, 270], [760, 300]]], ['horse', 260, 260, [[600, 268], [700, 285], [900, 330], [960, 450], [820, 450]], 13], ['shield', 330, 450, [[628, 450], [800, 450]]], ['spear', 300, 390, [[600, 445], [790, 420]], 3], ['spear', 300, 510, [[600, 455], [790, 480]], 3], ['archer', 230, 450, [[600, 400]], 3], ['archer', 230, 560, [[590, 540]], 3], ['spear', 200, 260, [[600, 268], [720, 300], [790, 420]], 12], ['spear', 170, 330, [[600, 268], [720, 300], [790, 440]], 18] ] },
  { name: 'Mızrak seli', army: [
    ['spear', 340, 400, [[620, 440], [790, 410]]], ['spear', 340, 450, [[628, 450], [800, 450]]], ['spear', 340, 500, [[620, 460], [790, 490]]], ['spear', 280, 420, [[620, 445], [780, 420]], 5], ['spear', 280, 480, [[620, 455], [780, 480]], 5],
    ['archer', 220, 420, [[600, 390]], 3], ['archer', 220, 500, [[600, 510]], 3], ['horse', 200, 700, [[620, 800], [980, 790], [1080, 560], [970, 460], [820, 460]], 8], ['spear', 160, 450, [[628, 450], [800, 450]], 22] ] },
];

const gecit = [
  { name: 'Orta kapı', army: [
    ['shield', 330, 450, [[600, 452], [800, 450]]], ['spear', 300, 400, [[600, 440], [790, 415]], 3], ['spear', 300, 500, [[600, 465], [790, 485]], 3], ['archer', 230, 450, [[640, 452]], 4],
    ['spear', 240, 570, [[600, 460], [790, 450]], 20], ['spear', 340, 700, [[600, 770], [800, 700]]], ['archer', 260, 760, [[600, 780], [790, 725]], 3], ['spy', 340, 330, [[560, 150], [1010, 130], [1320, 380]]], ['spear', 160, 450, [[600, 455], [800, 450]], 32] ] },
  { name: 'İki tepe', army: [
    ['builder', 370, 160, [[540, 150], [700, 160]]], ['archer', 300, 160, [[560, 150], [790, 190]], 11], ['spear', 260, 220, [[560, 150], [830, 210]], 12], ['archer', 300, 760, [[600, 780], [790, 720]]], ['spear', 340, 720, [[600, 780], [830, 700]]],
    ['shield', 330, 450, [[600, 452], [800, 450]], 4], ['spear', 280, 450, [[600, 452], [790, 440]], 7], ['spear', 220, 450, [[600, 452], [790, 455]], 22] ] },
  { name: 'Güney dolaması', army: [
    ['horse', 340, 740, [[600, 790], [800, 760], [905, 640], [930, 470], [820, 450]], 13], ['horse', 280, 790, [[600, 800], [820, 780], [900, 650], [915, 490], [820, 460]], 14], ['spear', 340, 420, [[600, 440], [790, 420]]], ['shield', 330, 470, [[600, 455], [800, 455]], 1],
    ['archer', 240, 450, [[650, 452]], 5], ['spear', 260, 520, [[600, 460], [790, 480]], 6], ['spear', 300, 600, [[600, 470], [790, 475]], 9], ['spear', 220, 400, [[600, 445], [800, 430]], 13], ['spear', 160, 470, [[600, 455], [800, 450]], 20] ] },
  { name: 'Topçu gediği', army: [
    ['cannon', 350, 450, [[500, 452]]], ['shield', 370, 400, [[600, 445], [790, 440]], 2], ['spear', 330, 520, [[600, 465], [790, 480]], 4], ['spear', 280, 400, [[600, 445], [790, 410]], 5],
    ['spear', 320, 720, [[600, 780], [800, 700]]], ['archer', 260, 760, [[600, 780], [790, 725]], 4], ['spear', 220, 500, [[600, 455], [790, 450]], 18], ['spear', 160, 420, [[600, 455], [790, 450]], 26] ] },
  { name: 'Gece baskını', army: [
    ['spy', 350, 200, [[560, 130], [1010, 130], [1330, 400]]], ['spear', 340, 390, [[600, 440], [790, 400]], 7], ['archer', 230, 520, [[640, 480]], 5], ['horse', 300, 760, [[600, 790], [800, 760], [905, 640], [930, 470], [820, 450]], 13],
    ['shield', 330, 450, [[600, 452], [800, 450]], 1], ['spear', 280, 420, [[600, 445], [790, 420]], 4], ['spear', 280, 490, [[600, 460], [790, 480]], 4], ['archer', 220, 450, [[650, 452]], 5], ['spear', 160, 450, [[600, 455], [800, 450]], 15] ] },
];
// Öbür haritaların orduları, haritanın yollarına (land.ways) göre dizilir: [asker, yol, bekleme]
const SHAPES = [
  { name: 'Orta hücum', army: [['shield', 'center'], ['spear', 'center', 2], ['spear', 'center', 2], ['archer', 'center', 3], ['archer', 'center', 3], ['horse', 'raid', 6], ['spear', 'north'], ['spear', 'center', 16], ['spear', 'center', 25]] },
  { name: 'Çifte kanat', army: [['spear', 'north'], ['archer', 'north', 3], ['spear', 'south'], ['archer', 'south', 3], ['shield', 'center', 4], ['spear', 'center', 6], ['horse', 'raid', 9], ['spear', 'center', 18], ['spy', 'raid', 1]] },
  { name: 'Okçu perdesi', army: [['archer', 'center', 3], ['spear', 'center', 1], ['spear', 'center', 2], ['spear', 'center', 3], ['spear', 'center', 3], ['spear', 'north', 2], ['archer', 'north', 4], ['spear', 'south', 9], ['spear', 'center', 17]] },
  { name: 'Süvari akını', army: [['horse', 'raid', 3], ['horse', 'raid', 4], ['horse', 'south', 11], ['shield', 'center'], ['spear', 'center', 2], ['spear', 'center', 2], ['archer', 'center', 4], ['spear', 'center', 15]] },
  { name: 'Mızrak seli', army: [['spear', 'center'], ['spear', 'center'], ['spear', 'center', 1], ['archer', 'center', 2], ['spear', 'north', 2], ['spear', 'south', 2], ['archer', 'center', 3], ['spear', 'center', 12], ['spy', 'raid'], ['spear', 'center', 22]] },
];
const STARTS = { center: [335, 450], north: [335, 206], south: [335, 706], raid: [335, 88] }, RANKS = [[0, 0], [-64, -46], [-64, 46], [-130, 0], [-130, -88], [-130, 88], [-194, -44], [-194, 44]];
const ENDS = [[0, 0], [-12, -40], [-12, 40], [-14, -16], [-14, 20], [-26, 0]], STAND = { archer: 205, cannon: 330, bombard: 600, band: 170, builder: 190 };
// Bir bölüğün yolu; uzaktan vuranlar ve dövüşmeyenler mühre varmadan durur
function route(land, type, way, k, from) {
  const path = (land.ways[way] ?? land.ways.center).map((p) => [...p]), end = path.at(-1);
  if (!STAND[type]) { end[0] += ENDS[k % ENDS.length][0]; end[1] += ENDS[k % ENDS.length][1]; return path; }
  for (let left = STAND[type]; path.length;) {
    const [x, y] = path.pop(), [a, b] = path.at(-1) ?? from, l = hypot(x - a, y - b);
    if (l >= left) { path.push([x + ((a - x) * left) / l, y + ((b - y) * left) / l]); break; }
    left -= l;
  }
  return path;
}
function muster(land, { name, army }) {
  const n = {}, ends = {};
  return { name, army: army.map(([type, way, wait = 0]) => { const k = (n[way] = (n[way] ?? -1) + 1), [x, y] = [STARTS[way][0] + RANKS[k][0], STARTS[way][1] + RANKS[k][1]], spot = STAND[type] ? 0 : (ends[way] = (ends[way] ?? -1) + 1); return [type, x, y, route(land, type, way, spot, [x, y]), wait]; }) };
}
export const PLANS = Object.fromEntries(Object.values(MAPS).map((m) => [m.id, { ada, gecit }[m.id] ?? SHAPES.map((s) => muster(m, s))]));
// İhaleden gelen birliğin yeri ve yolu
export const parade = (land, type) => { const spot = { bombard: [150, 450], band: [230, 450] }[type] ?? [338, 450]; return { type, x: spot[0], y: spot[1], path: type === 'bombard' ? [] : detour(land, spot, route(land, type, 'center', 0, spot)), wait: type === 'band' ? 4 : 0 }; };

// Kurada çıkan hazır ordu; zayıf kalan "kurasiz" planlar yalnızca bölük havuzunda durur
const drawn = (land, rng) => { const list = PLANS[land.id].filter((p) => !p.kurasiz); return list[Math.floor(rng() * list.length)]; };

export function rivalArmy(rng, side = 1, { land = ADA, plan = drawn(land, rng), budget = BUDGET } = {}) {
  const flip = side ? [W, -1] : [0, 1]; // harita noktaya göre simetriktir, plan da öyle çevrilir
  const at = (x, y, k = 0) => [flip[0] + flip[1] * x + (rng() - 0.5) * k, (side ? H - y : y) + (rng() - 0.5) * k];
  const place = ([type, x, y, path, wait = 0]) => { const [px, py] = at(x, y, 26); return { type, x: px, y: py, path: detour(land, [px, py], path.map(([a, b]) => at(a, b, 22))), wait: wait ? wait + rng() * 2 : 0 }; };
  const army = plan.army.map(place);
  while (priceOf(army) > budget) army.pop();
  // Artan paraya öbür planlardan bölük katılır
  const spare = budget > BUDGET ? PLANS[land.id].filter((p) => p !== plan).flatMap((p) => p.army).filter(([type]) => type !== 'builder') : [];
  while (spare.length && budget - priceOf(army) >= 90) { const [q] = spare.splice(Math.floor(rng() * spare.length), 1); if (TROOPS[q[0]].price <= budget - priceOf(army)) army.push(place(q)); }
  return { name: plan.name, army };
}

export class Rival {
  // owns: hangi bölüklere emir verebilir, left: kalan ulak hakkı, bribe: düşmanın paralı askerine kese yollar
  constructor(war, side, rng, { owns = () => true, left = () => war.left[side], bribe = () => false } = {}) { Object.assign(this, { war, side, rng, owns, left, bribe, next: 11 + rng() * 5 }); }
  think() {
    const { war, side } = this;
    if (war.t < this.next || !this.left() || war.over) return;
    this.next = war.t + 1.2;
    const alive = (u) => u.live && u.mode !== 'gone', mine = war.units.filter((u) => u.side === side && alive(u) && this.owns(u)), foes = war.units.filter((u) => u.side !== side && alive(u) && !u.hidden && u.mode !== 'rout');
    const asked = new Set(war.couriers.filter((c) => c.side === side).map((c) => c.id)), d = (a, x, y) => hypot(a.cx - x, a.cy - y);
    const idle = mine.filter((u) => u.mode === 'hold' && !u.fight && !asked.has(u.id) && !['cannon', 'builder', 'spy', 'bombard', 'band', 'mad'].includes(u.type));
    const send = (u, path) => { if (war.order(side, u.id, path)) this.next = war.t + 7 + this.rng() * 5; };

    const hired = foes.find((f) => f.fee && war.t > f.loyal && !war.couriers.some((c) => c.purse && c.id === f.id));
    if (hired && this.rng() < 0.35 && this.bribe(hired)) { this.next = war.t + 5; return; }
    // Mühürde sıkışan bölüğüne ölümüne diren der
    const pressed = mine.find((u) => swears(u.type) && u.mode !== 'rout' && !u.oath && !asked.has(u.id) && !TROOPS[u.type].range && u.live > 3 && (u.shaky > 0 || u.morale < 74) && d(u, SEAL.x, SEAL.y) < SEAL.r + 50 && !war.sworn(side, u.owner));
    if (pressed && this.rng() < 0.4 && war.swear(side, pressed.id)) { this.next = war.t + 6 + this.rng() * 4; return; }
    // Topçuya ya da okçuya yaklaşan varsa en yakın boştaki bölük önünü keser
    for (const u of mine.filter((x) => TROOPS[x.type].range)) {
      const threat = foes.find((f) => !TROOPS[f.type].range && f.type !== 'builder' && d(f, u.cx, u.cy) < 210), guard = threat && idle.filter((x) => !TROOPS[x.type].range && d(x, u.cx, u.cy) < 420).sort((a, b) => d(a, threat.cx, threat.cy) - d(b, threat.cx, threat.cy))[0];
      if (guard) return send(guard, [[threat.cx, threat.cy]]);
    }
    // Mühür elden gidiyorsa boştakileri oraya yollar
    const [ours, theirs] = [war.near[side], war.near[1 - side]];
    const late = war.t > 38 && !ours; // geç safhada mühür boşsa okçu bile gider
    if (theirs > ours || late || (war.t > 45 && war.hold[side] <= war.hold[1 - side])) {
      const fresh = idle.filter((u) => (late || !TROOPS[u.type].range) && d(u, SEAL.x, SEAL.y) > 130).sort((a, b) => b.live * TROOPS[b.type].hp - a.live * TROOPS[a.type].hp)[0];
      if (fresh) { // en yakın yoldan, geçtiği duraklara dönmeden
        const ways = Object.entries(war.land.ways).filter(([k]) => k !== 'raid').map(([, w]) => (side ? w.map(([x, y]) => [W - x, H - y]) : w)), way = ways.sort((a, b) => d(fresh, ...a[0]) - d(fresh, ...b[0]))[0], far = d(fresh, SEAL.x, SEAL.y);
        return send(fresh, [...way.slice(0, -1).filter(([x, y]) => hypot(x - SEAL.x, y - SEAL.y) < far), [SEAL.x, SEAL.y]]);
      }
    }
  }
}
