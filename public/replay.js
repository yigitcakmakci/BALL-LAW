// Son vuruş tekrarı: turu bitiren an herkesin ekranında yavaş çekimde bir daha oynar. Kayıt sunucudan gelir (server/tape.js).
import { GUNS } from './pvp.js';
import { h } from './dom.js';
import { play, playAt } from './sound.js';

// speed: düşüşe göre bu ana kadar (ms), şu hızla. wait: önce tur bitişi canlı görülür
export const PACE = {
  pvp: { wait: 950, speed: [[-600, 0.8], [100, 0.28], [Infinity, 0.7]] },
  klasik: { wait: 1150, speed: [[-420, 0.8], [340, 0.32], [Infinity, 0.7]] }, // düşen boşlukta asılı dururken de yavaş; tribün onu canlıda yakalamış olsun
};
export const REST = 900; // tekrardan sonra sonuç yazısına kalan süre

// Kaydın ekranda süreceği zaman
export function lengthOf(from, to, speed) {
  let sum = 0, t = from;
  for (const [until, v] of speed) { const end = Math.min(until, to); if (end > t) { sum += (end - t) / v; t = end; } }
  return sum;
}

// app: { caption(clip): [başlık, açıklama], cry(id, { slow, often }): düşen bağırır }
export function createReplay(app) {
  const box = h('div', { id: 'replay' });
  document.getElementById('stage').append(box);
  let clip = null, eye = null, view = null, pace = null, t = 0;

  function open(now, left) {
    const from = clip.frames[0].n, end = clip.frames.at(-1).n, room = left - REST;
    t = from;
    while (lengthOf(t - clip.at, end - clip.at, pace.speed) > room && t < clip.at - 300) t += 50; // geç geldiyse başı kırpılır
    if (lengthOf(t - clip.at, end - clip.at, pace.speed) > room) return stop();
    eye = view.twin((e) => sound(e));
    const still = clip.frames.find((f) => f.n >= t).p.map((p) => p[0]); // o an daha düşmemiş olanlar
    eye.carry.join(view.carry, still);
    for (const f of clip.frames) { if (f.n < t) f.done = true; eye.index(f); }
    Object.assign(eye, { snaps: clip.frames, shot: { ids: [clip.id, clip.by], near: 0, from: t }, side: app.side?.() });
    const [title, note] = app.caption(clip);
    box.replaceChildren(h('i'), h('i'), h('i'), h('i'), h('b', { class: 'tag' }, 'Tekrar'), h('p', {}, h('b', {}, title), note && h('span', {}, note)));
    document.body.classList.add('replay');
    play('rewind');
  }

  function sound(e) {
    if (e[0] === (view.stands ? 'gitti' : 'f') && e[1] === clip.id) { if (!app.cry(clip.id, { slow: 0.82, often: 0 })) play('fall'); }
    else if (t < clip.at - 700) return;
    else if (e[0] === 'x') play('boom');
    else if (e[0] === 'a') play('bez');
    else if (e[0] === 'y') play('konma');
    else if (e[0] === 'g') play('terlik');
    else if (e[0] === 'slap') play('slap');
    else if (e[0] === 'h' && !clip.frames[0].battle) play('hit', Math.min(1, e[3] / 1000));
    else if (e[0] === 'b' && e[1] === clip.by) playAt('shot', { vol: 0.8, pan: 0 }, Object.keys(GUNS)[e[4]]);
  }

  function stop() {
    if (eye) view.skip(); // tekrar sürerken gelen olaylar toplu işlenmesin
    clip = eye = null;
    box.replaceChildren();
    document.body.classList.remove('replay');
  }

  return {
    get on() { return !!eye; },
    load(tape, on) { if (tape.frames.length > 5) { stop(); clip = tape; view = on; pace = PACE[tape.frames[0].battle ? 'pvp' : 'klasik']; } },
    stop() { if (clip) stop(); },
    // since: tur biteli ne kadar oldu, left: ekranın kapanmasına ne kadar var (ms). Tekrar çizildiyse true.
    draw(now, dt, { since, left, ...scene }) {
      if (!clip) return false;
      if (!eye) { if (since < pace.wait) return false; open(now, left); if (!eye) return false; }
      const v = pace.speed.find(([until]) => t - clip.at < until)[1], end = clip.frames.at(-1).n;
      t += dt * 1000 * v;
      if (t >= end) { stop(); return false; }
      eye.playhead = t;
      const k = Math.min(1, (t - eye.shot.from) / Math.max(1, clip.at - eye.shot.from));
      eye.shot.near = k * k * (3 - 2 * k);
      eye.shot.dt = dt;
      eye.draw(now, dt * v, scene);
      return true;
    },
  };
}
