// PvP'nin dükkânsız çeşitlerinin (EMANET, HASIMLAR) ortak yanı: silah bedava seçilir, zırh ve bombalar hazır gelir, düşen geri döner.
import { ARMOR, GUNS, NADES } from '../public/pvp.js';
import { PvpMatch } from './pvp.js';

export const FOR_BOTS = ['smg', 'shotgun', 'rifle', 'rifle', 'sniper'];
export const pick = (list, rng) => list[Math.floor(rng() * list.length)];

export class FreeMatch extends PvpMatch {
  risen = 0; // sahaya kaç dönüş oldu
  get armTime() { return this.room.timing.arm; }

  // İnsan geçen turki silahıyla başlar, üç bombası da vardır; botun silahı ve tek bombası kuradan çıkar
  outfit(list) { for (const p of list) this.arm(p, p.bot ? pick(FOR_BOTS, this.room.rng) : p.kit.gun ?? 'rifle'); }
  arm(p, gun) {
    const all = p.bot ? { [pick(NADES, this.room.rng)]: true } : Object.fromEntries(NADES.map((k) => [k, true]));
    p.kit = { gun, armor: ARMOR, ...all };
  }

  buy(p, item) {
    const { room } = this;
    if (room.phase !== 'buy' || !this.bought.has(p.id) || !Object.hasOwn(GUNS, item) || item === 'pistol') return;
    p.kit.gun = item;
    this.battle.equip(p.id, p.kit);
    room.sync();
    this.send(true);
  }

  // Düşen dönünce puan tablosunda ve kendi ekranında da dönmüş görünsün
  send(still) {
    super.send(still);
    if (this.battle.risen === this.risen) return;
    this.risen = this.battle.risen;
    this.room.sync();
  }
}
