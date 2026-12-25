// PvP göstergeleri: solda can, zırh ve atılma; sağda silah, şarjör ve eşya tuşları. Ortası haritaya kalır.
// Parçalar bir kez kurulur, sonra yalnızca değişen değer yazılır.
import { ware } from './art/lobby.js';
import { h } from './dom.js';
import { ARMOR, DASH_COOL, GUNS, NADES, ticks } from './pvp.js';

export const LOW = 35; // can bunun altındayken uyarır
const calm = matchMedia('(prefers-reduced-motion: reduce)');

const write = (el, text) => { if (el.textContent !== text) el.textContent = text; };
const fill = (el, f) => { const v = Math.max(0, Math.min(1, f)).toFixed(3); if (el.dataset.f !== v) { el.dataset.f = v; el.style.setProperty('--f', v); } };
const move = (el, frames, ms) => { if (!calm.matches) el.animate(frames, { duration: ms, easing: 'ease-out' }); };

export function createKit(box, laws) {
  const gauge = (name) => h('div', { class: `gauge ${name}` }, h('i', { class: 'lag' }), h('i', { class: 'full' }));
  const hp = h('b'), cash = h('strong', { class: 'cash' }), armor = h('em'), life = gauge('hp'), plate = gauge('plate'), rush = gauge('rush');
  const vitals = h('div', { class: 'slab vitals' },
    h('div', { class: 'life' }, hp, h('span', {}, 'Can'), cash), life,
    h('div', { class: 'row' }, h('span', {}, 'Zırh'), plate, armor),
    h('div', { class: 'row dash' }, h('span', {}, 'Atıl'), rush, h('kbd', {}, 'Boşluk')));

  const art = h('div', { class: 'art' }), name = h('span', { class: 'name' }), left = h('b'), size = h('span'), mag = h('div', { class: 'mag' });
  const slots = [null, 'pistol', ...NADES].map((id, i) => h('div', { class: 'slot' }, h('kbd', {}, String(i + 1)), id && ware(id)));
  const arms = h('div', { class: 'slab arms' }, h('div', { class: 'gun' }, name, art, h('div', { class: 'count' }, left, size)), mag, h('div', { class: 'slots' }, slots));
  box.replaceChildren(vitals, arms);

  let was = null;
  return {
    // Köşelerdeki panonun üst kenarı: ekran dışını gösteren işaret okları altında kalmasın
    floor(x, bottom) {
      if (box.hidden) return bottom;
      const under = [vitals, arms, laws].map((el) => el.getBoundingClientRect()).filter((r) => x > r.left - 30 && x < r.right + 30 && r.top > bottom / 2);
      return Math.min(bottom, ...under.map((r) => r.top));
    },
    hide() { box.hidden = true; was = null; },
    show(me, money) {
      const id = me.guns[me.slot], gun = GUNS[id], ammo = me.ammo[me.slot], loading = me.reload > 0, jam = me.jam > 0;
      box.hidden = false;

      write(hp, String(me.hp)); write(armor, String(me.armor)); write(cash, `${money}₺`);
      fill(life, me.hp / me.maxHp); fill(plate, me.armor / ARMOR); fill(rush, 1 - me.dashCd / DASH_COOL);
      vitals.classList.toggle('low', me.hp <= LOW);
      vitals.classList.toggle('bare', !me.armor);
      rush.classList.toggle('filling', me.dashCd > 0);

      if (was?.id !== id) { art.replaceChildren(ware(id)); mag.replaceChildren(...Array.from({ length: gun.mag }, () => h('i'))); }
      if (was?.main !== me.guns[0]) slots[0].replaceChildren(slots[0].firstChild, ...(me.guns[0] ? [ware(me.guns[0])] : []));
      write(name, jam ? 'Tutukluk' : loading ? 'Doluyor' : gun.name); write(left, String(ammo)); write(size, `/ ${gun.mag}`);
      const lit = loading ? Math.floor(gun.mag * (1 - me.reload / ticks(gun.reload))) : ammo;
      [...mag.children].forEach((el, i) => el.classList.toggle('on', i < lit));
      for (const [c, on] of [['loading', loading], ['jam', jam], ['few', !loading && ammo <= gun.mag / 4]]) arms.classList.toggle(c, on);
      slots.forEach((el, i) => { el.classList.toggle('none', i < 2 ? !me.guns[i] : !(me.nades & (1 << (i - 2)))); el.classList.toggle('now', i === me.slot); });

      if (was) {
        if (me.hp < was.hp) { move(vitals, [{ transform: 'translateX(-7px)' }, { transform: 'translateX(4px)' }, { transform: 'none' }], 200); move(hp, [{ color: '#ff5a4d' }, {}], 500); }
        if (was.loading && !loading && was.id === id) move(left, [{ transform: 'scale(1.3)' }, { transform: 'none' }], 220);
        if (money > was.money) move(cash, [{ transform: 'scale(1.25)' }, { transform: 'none' }], 320);
      }
      was = { id, main: me.guns[0], hp: me.hp, loading, money };
    },
  };
}
