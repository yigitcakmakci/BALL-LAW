import test from 'node:test';
import assert from 'node:assert/strict';
import { Room } from '../server/room.js';
import { WHO } from '../public/shared.js';

// Zamanlayıcı beklemeden, evreleri elle ilerleten oda
function table(names, options) {
  const room = new Room('TEST', options);
  room.setPhase = function (phase, ms, next) { this.phase = phase; this.next = next ?? null; };
  room.runLoop = () => {};
  room.go = () => { const n = room.next; room.next = null; n(); };
  const people = names.map((n) => {
    const p = room.addPlayer(n);
    p.view = null; p.toasts = [];
    p.send = (d) => { if (typeof d !== 'string') return; const m = JSON.parse(d); if (m.t === 'room') { p.view = m; p.raw = d; } if (m.t === 'toast') p.toasts.push(m.text); };
    return p;
  });
  return { room, people };
}

// by yasayı yazar, oda sonraki turun geri sayımına geçer
function write(room, by, who, what, secret = false) {
  room.phase = 'picking';
  room.pick = { by: by.id, who: [who, 'dash', 'hit'], what: [what, 'ice', 'bomb'], blocked: [], blank: false, secret, full: false, sel: { who: null, what: null, drop: null } };
  room.handle(by, { t: 'sel', who, what });
}
const enact = (room, by) => { room.handle(by, { t: 'enact' }); return room.rules.at(-1); };

test('gizli maddenin tetikleyicisi yalnızca yazana gider, ilk çözen 2 puan alır', () => {
  const { room, people: [a, b, c] } = table(['Ayşe', 'Barış', 'Can']);
  room.start(a);
  write(room, a, 'edge', 'grow', true);
  assert.equal(a.view.pick.sel.who, 'edge');
  assert.equal(b.view.pick.sel.who, null);
  assert.ok(!b.raw.includes('"edge"'), 'seçim sırasında sızmaz');
  const rule = enact(room, a);
  assert.equal(a.view.rules[0].text, 'Kenara yaklaşan büyür');
  assert.equal(b.view.rules[0].text, null);
  assert.ok(b.view.newRule.hidden && !b.raw.includes('edge') && !b.raw.includes('Kenara'));

  room.handle(a, { t: 'guess', id: rule.id, who: 'edge' });
  assert.equal(a.score, 0, 'yazan kendi maddesini çözemez');
  for (const bad of ['yok', '__proto__', null, {}]) room.handle(b, { t: 'guess', id: rule.id, who: bad });
  room.handle(b, { t: 'guess', id: rule.id, who: 'dash' });
  room.handle(b, { t: 'guess', id: rule.id, who: 'edge' });
  assert.ok(rule.secret, 'turda tek tahmin');
  assert.match(b.toasts.at(-1), /tahminini kullandın/);
  room.handle(c, { t: 'guess', id: rule.id, who: 'dash' }); // yanlışlığı belli, hak yakmaz
  room.handle(c, { t: 'guess', id: rule.id, who: 'edge' });
  assert.deepEqual([b.score, c.score, rule.secret], [0, 2, false]);
  assert.equal(b.view.rules[0].text, 'Kenara yaklaşan büyür');
  assert.equal(b.view.rules[0].solvedBy, 'Can');
  room.handle(c, { t: 'guess', id: rule.id, who: 'edge' });
  assert.equal(c.score, 2);
  room.close();
});

test('gizli madde başkasının elinde "zaten var" diye ele verilmez', () => {
  const { room, people: [a, b] } = table(['Ayşe', 'Barış'], { rng: () => 0 });
  for (const who of Object.keys(WHO)) for (const what of ['grow', 'swap', 'bomb']) room.rules.push({ who, what, secret: true, owner: a.id });
  assert.equal(room.deal(b.id).blocked.length, 0);
  assert.equal(room.deal(a.id).blocked.length, 9);
  room.close();
});

test('karar: çoğunluk iptal eder, eşitlikte yasa kalır ve davacı 2 puan kaybeder', () => {
  const { room, people: [a, b, c, d] } = table(['Ayşe', 'Barış', 'Can', 'Deniz']);
  room.start(a);
  write(room, a, 'dash', 'bomb', true);
  const rule = enact(room, a), round = room.round;
  room.handle(a, { t: 'appeal', id: rule.id });
  assert.equal(room.phase, 'countdown', 'kendi yasana dava açamazsın');
  room.handle(b, { t: 'appeal', id: rule.id });
  assert.equal(room.phase, 'court', 'geri sayımda dava hemen görülür');
  assert.deepEqual(room.court.jury, [c.id, d.id]);
  room.handle(a, { t: 'vote', cancel: false });
  room.handle(c, { t: 'vote', cancel: 'evet' });
  assert.deepEqual(d.view.court.voted, []);
  room.handle(c, { t: 'vote', cancel: true });
  assert.deepEqual([d.view.court.voted, d.view.court.mine, d.view.court.result], [[c.id], null, null]);
  assert.ok(!d.raw.includes('Atılan'), 'dava sırasında madde hâlâ gizli');
  room.handle(d, { t: 'vote', cancel: true });
  assert.ok(room.court.result.cancelled, 'herkes oy verince beklemeden karar çıkar');
  assert.equal(d.view.court.rule.text, 'Atılan bomba bırakır', 'iptal edilen madde açıklanır');
  room.go();
  assert.deepEqual([room.phase, room.round, room.rules.length, room.arena.rules.length], ['countdown', round, 0, 0]);
  assert.ok(room.history[0].cancelled);

  write(room, a, 'hit', 'ice');
  const second = enact(room, a);
  b.score = 5; c.score = 1;
  room.handle(b, { t: 'appeal', id: second.id });
  assert.equal(room.phase, 'countdown', 'maçta tek dava hakkı');
  room.handle(c, { t: 'appeal', id: second.id });
  room.handle(b, { t: 'vote', cancel: true });
  room.handle(b, { t: 'vote', cancel: false }); // fikrini değiştirebilir
  assert.equal(room.court.result, null);
  room.go(); // süre doldu: 1 iptal, 2 kalsın
  assert.deepEqual([room.court.result.cancelled, room.court.result.lost, c.score], [false, 1, 0]);
  room.go();
  assert.deepEqual([room.phase, room.rules.length, room.arena.rules.length], ['countdown', 1, 1]);

  room.handle(d, { t: 'appeal', id: second.id });
  room.handle(b, { t: 'vote', cancel: true });
  room.disconnect(c); // beklenen son kişi koptu
  assert.ok(room.court.result, 'kopan oyuncu beklenmez');
  room.close();
});

test('tur oynanırken açılan dava tur bitince, yasa yazılmadan görülür', () => {
  const { room, people: [a, b, c] } = table(['Ayşe', 'Barış', 'Can'], { rounds: 3 });
  room.start(a);
  write(room, a, 'dash', 'bomb');
  const rule = enact(room, a);
  room.go();
  assert.equal(room.phase, 'playing');
  room.handle(b, { t: 'appeal', id: rule.id });
  assert.equal(room.phase, 'playing');
  room.handle(c, { t: 'appeal', id: rule.id });
  assert.equal(c.appealed, false, 'aynı yasaya ikinci dava hak yakmaz');
  room.arena.order = [c.id, b.id, a.id];
  room.endRound();
  room.go();
  assert.equal(room.phase, 'court');
  room.handle(c, { t: 'vote', cancel: true });
  room.go();
  assert.deepEqual([room.phase, room.pick.by, room.rules.length], ['picking', c.id, 0]);

  // Yasa duruşmadan önce kalkarsa dava düşer
  write(room, a, 'hit', 'ice');
  const old = enact(room, a);
  room.phase = 'picking';
  room.pick = { by: a.id, who: ['dash'], what: ['grow'], blocked: [], blank: false, secret: false, full: true, sel: { who: 'dash', what: 'grow', drop: old.id } };
  room.handle(c, { t: 'appeal', id: old.id });
  assert.equal(c.appealed, true);
  room.handle(a, { t: 'enact' });
  assert.deepEqual([room.phase, c.appealed], ['countdown', false]);

  room.round = 3;
  room.phase = 'playing';
  room.handle(c, { t: 'appeal', id: room.rules[0].id });
  assert.equal(c.appealed, false, 'son turda mahkeme kapalı');
  room.close();
});

test('tarafsız insan yoksa botlar oy verir, kimse yoksa dava açılmaz', () => {
  const { room, people: [a, b] } = table(['Ayşe', 'Barış']);
  room.start(a);
  write(room, a, 'dash', 'bomb');
  const rule = enact(room, a);
  room.handle(b, { t: 'appeal', id: rule.id });
  assert.deepEqual([room.phase, b.appealed], ['countdown', false]);
  const bot = room.addBot();
  room.handle(b, { t: 'appeal', id: rule.id });
  assert.deepEqual([room.phase, room.court.jury, room.court.result], ['court', [bot.id], null]);
  room.go();
  assert.ok(room.court.result);
  room.close();
});

test('rastgele dava, oy ve tahmin yağmurunda her maç 10. tura ulaşır', () => {
  let cases = 0, solved = 0, secrets = 0;
  for (let game = 0; game < 25; game++) {
    const { room, people } = table(['Ayşe', 'Barış', 'Can']);
    for (let i = 0; i < 2; i++) room.addBot();
    const any = (l) => l[Math.floor(Math.random() * l.length)];
    const noise = () => {
      for (const p of people) {
        const id = any(room.rules)?.id;
        if (Math.random() < 0.3) room.handle(p, { t: 'appeal', id });
        if (Math.random() < 0.4) room.handle(p, { t: 'guess', id, who: any(Object.keys(WHO)) });
        if (Math.random() < 0.7) room.handle(p, { t: 'vote', cancel: Math.random() < 0.5 });
      }
    };
    room.runLoop = function () {
      noise();
      while (!this.arena.over) this.arena.step();
      for (const f of this.arena.falls) this.scoreFall(f);
      this.endRound();
    };
    room.start(people[0]);
    let guard = 0;
    while (room.phase !== 'final' && guard++ < 300) {
      noise();
      for (const p of people) {
        for (const r of p.view.rules) if (r.hidden) assert.ok(r.who === null && r.text === null);
        assert.ok(p.view.players.every((q) => q.score >= 0));
      }
      if (room.phase !== 'final') room.go();
    }
    assert.deepEqual([room.phase, room.round, room.history.length], ['final', 10, 9]);
    assert.ok(room.rules.length <= 7 && people[0].view.history.every((r) => r.text));
    cases += people.filter((p) => p.appealed).length;
    secrets += room.history.filter((r) => r.wasSecret).length;
    solved += room.history.filter((r) => r.solvedBy).length;
    room.close();
  }
  assert.ok(cases > 25 && secrets > 25 && solved > 5, `dava ${cases}, gizli ${secrets}, çözülen ${solved}`);
});
