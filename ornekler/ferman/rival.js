// Bilgisayarın komutanı: ordusunu kurar, savaşta ulak gönderir. Yalnızca kendi gördüğü düşmana göre davranır.
import { H, SEAL, TENTS, W } from './land.js';
import { BUDGET, TROOPS, priceOf } from './war.js';
const { hypot } = Math;

// Planlar sol tarafa göre yazılır. [asker, x, y, yol, bekleme]
export const PLANS = [
  { name: 'Köprü baskını', army: [
    ['shield', 330, 450, [[628, 450], [800, 450]]], ['spear', 300, 380, [[600, 440], [790, 410]], 3], ['spear', 300, 520, [[600, 460], [790, 490]], 3],
    ['archer', 230, 430, [[600, 380]], 2], ['archer', 230, 500, [[600, 520]], 2], ['spear', 240, 640, [[520, 640]]], ['spear', 180, 560, [[560, 470], [760, 450]], 16], ['spear', 170, 330, [[560, 420], [760, 440]], 24], ['spy', 340, 250, [[700, 150], [1000, 120], [1330, 400]]] ] },
  { name: 'Geniş kanat', army: [
    ['horse', 330, 120, [[640, 110], [960, 120], [1130, 300], [980, 440], [830, 440]], 2], ['horse', 270, 120, [[640, 80], [980, 90], [1080, 232], [1010, 470], [830, 460]], 3], ['spear', 320, 420, [[628, 440], [790, 420]]], ['spear', 320, 490, [[628, 460], [790, 480]]],
    ['shield', 260, 450, [[628, 450], [800, 450]], 4], ['archer', 210, 450, [[590, 450]], 4], ['spear', 220, 520, [[620, 460], [790, 460]], 10], ['spy', 340, 800, [[700, 780], [1050, 800], [1340, 520]]], ['spear', 150, 450, [[620, 450], [800, 450]], 16] ] },
  { name: 'Topçu tepesi', army: [
    ['cannon', 340, 660, [[500, 660]]], ['cannon', 340, 740, [[520, 720]], 1], ['spear', 370, 600, [[600, 600]]], ['shield', 330, 450, [[628, 450], [800, 450]], 2], ['spear', 300, 380, [[600, 445], [790, 420]], 5], ['spear', 300, 520, [[600, 455], [790, 480]], 5], ['archer', 240, 450, [[600, 500]], 3], ['spear', 220, 560, [[600, 470], [780, 450]], 20] ] },
  { name: 'Mühendis işi', army: [
    ['builder', 370, 260, [[640, 270], [760, 300]]], ['horse', 260, 260, [[600, 268], [700, 285], [900, 330], [960, 450], [820, 450]], 13], ['shield', 330, 450, [[628, 450], [800, 450]]], ['spear', 300, 390, [[600, 445], [790, 420]], 3], ['spear', 300, 510, [[600, 455], [790, 480]], 3], ['archer', 230, 450, [[600, 400]], 3], ['archer', 230, 560, [[590, 540]], 3], ['spear', 200, 260, [[600, 268], [720, 300], [790, 420]], 12], ['spear', 170, 330, [[600, 268], [720, 300], [790, 440]], 18] ] },
  { name: 'Mızrak seli', army: [
    ['spear', 340, 400, [[620, 440], [790, 410]]], ['spear', 340, 450, [[628, 450], [800, 450]]], ['spear', 340, 500, [[620, 460], [790, 490]]], ['spear', 280, 420, [[620, 445], [780, 420]], 5], ['spear', 280, 480, [[620, 455], [780, 480]], 5],
    ['archer', 220, 420, [[600, 390]], 3], ['archer', 220, 500, [[600, 510]], 3], ['horse', 200, 700, [[620, 800], [980, 790], [1080, 560], [970, 460], [820, 460]], 8], ['spear', 160, 450, [[628, 450], [800, 450]], 22] ] },
];

export function rivalArmy(rng, side = 1, plan = PLANS[Math.floor(rng() * PLANS.length)]) {
  const flip = side ? [W, -1] : [0, 1]; // harita noktaya göre simetriktir, plan da öyle çevrilir
  const at = (x, y, k = 0) => [flip[0] + flip[1] * x + (rng() - 0.5) * k, (side ? H - y : y) + (rng() - 0.5) * k];
  const army = plan.army.map(([type, x, y, path, wait = 0]) => { const [px, py] = at(x, y, 26); return { type, x: px, y: py, path: path.map(([a, b]) => at(a, b, 22)), wait: wait ? wait + rng() * 2 : 0 }; });
  while (priceOf(army) > BUDGET) army.pop();
  return { name: plan.name, army };
}

export class Rival {
  constructor(war, side, rng) { Object.assign(this, { war, side, rng, next: 11 + rng() * 5 }); }
  think() {
    const { war, side } = this;
    if (war.t < this.next || !war.left[side] || war.over) return;
    this.next = war.t + 1.2;
    const alive = (u) => u.live && u.mode !== 'gone', mine = war.units.filter((u) => u.side === side && alive(u)), foes = war.units.filter((u) => u.side !== side && alive(u) && !u.hidden && u.mode !== 'rout');
    const asked = new Set(war.couriers.filter((c) => c.side === side).map((c) => c.id)), d = (a, x, y) => hypot(a.cx - x, a.cy - y);
    const idle = mine.filter((u) => u.mode === 'hold' && !u.fight && !asked.has(u.id) && !['cannon', 'builder', 'spy'].includes(u.type));
    const send = (u, path) => { if (war.order(side, u.id, path)) this.next = war.t + 7 + this.rng() * 5; };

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
      if (fresh) return send(fresh, [[TENTS[side].x + (side ? -1 : 1) * 584, 450], [SEAL.x, SEAL.y]]);
    }
  }
}
