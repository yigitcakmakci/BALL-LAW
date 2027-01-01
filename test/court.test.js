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
  room.pick = { by: by.id, who: [who, 'dash', 'hit'], what: [what, 'ice', 'bomb'], blocked: [], blank: false, secret, full: false, sel: { who: null, what: null, drop: null }, offers: [], deal: null };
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
  let cases = 0, solved = 0, secrets = 0, offers = 0, bribes = 0, bets = 0;
  for (let game = 0; game < 25; game++) {
    const { room, people } = table(['Ayşe', 'Barış', 'Can']);
    for (let i = 0; i < 2; i++) room.addBot();
    const any = (l) => l[Math.floor(Math.random() * l.length)];
    const noise = () => {
      for (const p of people) {
        const id = any(room.rules)?.id;
        if (Math.random() < 0.3) room.handle(p, { t: 'appeal', id });
        if (Math.random() < 0.8) room.handle(p, { t: 'guess', id, who: any(Object.keys(WHO)) });
        if (Math.random() < 0.7) room.handle(p, { t: 'vote', cancel: Math.random() < 0.5 });
        const { pick } = room;
        if (pick && Math.random() < 0.8) {
          const kind = any(['who', 'what']), before = pick.offers.length;
          room.handle(p, { t: 'offer', kind, card: any(pick[kind]), want: Math.random() < 0.5, points: any([1, 2, 3]) });
          if (pick.offers.length > before) offers++;
        }
        if (pick?.offers.length && Math.random() < 0.5) {
          const sum = room.players.reduce((s, q) => s + q.score, 0);
          room.handle(p, { t: 'accept', id: any(pick.offers).id });
          assert.equal(room.players.reduce((s, q) => s + q.score, 0), sum, 'rüşvet puan üretmez');
          if (pick.deal) assert.ok(room.options(pick.deal).length > 0, 'yazılabilecek yasa kalır');
        }
      }
    };
    room.runLoop = function () {
      noise();
      for (let seen = 0; !this.arena.over || seen < this.arena.falls.length;) {
        this.arena.step();
        for (const f of this.arena.falls.slice(seen)) { this.scoreFall(f); this.settleBets(f); }
        seen = this.arena.falls.length;
        this.botBets();
        if (this.arena.tick % 40 === 0) for (const p of people) this.handle(p, { t: 'bet', on: any(this.players).id });
      }
      for (const [id, b] of this.bets) { assert.ok(b.won !== null && b.on !== id); bets++; }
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
    const { lead, items } = people[0].view.gazette;
    assert.equal(lead.name, [...room.players].sort((x, y) => y.score - x.score || y.wins - x.wins)[0].name);
    assert.ok(items.length >= 3 && items.length <= 6, `${items.length} haber`);
    assert.doesNotMatch(JSON.stringify([lead, items.map(({ title, text }) => [title, text])]), /undefined|null|NaN|object/);
    cases += people.filter((p) => p.appealed).length;
    secrets += room.history.filter((r) => r.wasSecret).length;
    solved += room.history.filter((r) => r.solvedBy).length;
    bribes += room.history.filter((r) => r.bribe).length;
    room.close();
  }
  const tally = { cases, secrets, solved, offers, bribes, bets };
  assert.ok(cases > 25 && secrets > 25 && solved > 1 && offers > 50 && bribes > 25 && bets > 100, JSON.stringify(tally));
});

test('rüşvet: puan hemen geçer, yazan anlaşmaya uymak zorunda kalır', () => {
  const { room, people: [a, b, c] } = table(['Ayşe', 'Barış', 'Can']);
  room.start(a);
  b.score = 2; c.score = 9;
  write(room, a, 'edge', 'grow');
  const offer = (p, card, points, want = false, kind = 'what') => room.handle(p, { t: 'offer', kind, card, want, points });
  offer(a, 'bomb', 1); // yazan kendine teklif veremez
  offer(b, 'bomb', 3); // elindekinden fazla
  offer(c, 'bomb', 4); // sınırdan fazla
  offer(c, 'pull', 1); // elde olmayan kart
  for (const bad of [0, -2, 1.5, '1', null]) offer(c, 'bomb', bad);
  room.handle(c, { t: 'offer', kind: '__proto__', card: 'x', want: true, points: 1 });
  assert.deepEqual(room.pick.offers, []);

  offer(b, 'grow', 1);
  const stale = room.pick.offers[0].id;
  offer(b, 'grow', 2);
  offer(c, 'bomb', 3, true);
  assert.deepEqual(a.view.pick.offers.map((o) => [o.by, o.card, o.points]), [[b.id, 'grow', 2], [c.id, 'bomb', 3]], 'yenisi eskisinin yerine geçer');
  room.handle(a, { t: 'accept', id: stale });
  room.handle(c, { t: 'accept', id: room.pick.offers[1].id });
  assert.equal(room.pick.deal, null, 'değişmiş teklif ve başkasının kabulü geçersiz');
  room.handle(c, { t: 'offer', cancel: true });
  assert.equal(room.pick.offers.length, 1);
  offer(c, 'ice', 1);

  room.handle(a, { t: 'accept', id: room.pick.offers[0].id });
  assert.deepEqual([a.score, b.score, c.score], [2, 0, 9]);
  assert.equal(room.pick.sel.what, null, 'yasaklanan seçim kalkar');
  room.handle(a, { t: 'sel', what: 'grow' });
  room.handle(a, { t: 'enact' });
  assert.equal(room.phase, 'picking', 'yasaklanan kart yazılamaz');
  offer(c, 'ice', 3);
  assert.deepEqual(room.pick.offers, [], 'anlaşmadan sonra teklif kapanır');
  for (let i = 0; i < 40; i++) assert.ok(room.options(room.pick.deal).every((o) => o.what !== 'grow'));
  room.handle(a, { t: 'sel', what: 'ice' });
  const rule = enact(room, a);
  assert.deepEqual([rule.what, rule.bribe], ['ice', { name: 'Barış', points: 2 }]);
  room.close();
});

test('rüşvet: "olsun" anlaşması süre dolunca ve boş kartta da geçerli, ödeyemeyenin teklifi düşer', () => {
  const { room, people: [a, b, c] } = table(['Ayşe', 'Barış', 'Can']);
  room.start(a);
  b.score = c.score = 3;
  write(room, a, 'edge', 'grow', true);
  room.handle(b, { t: 'offer', kind: 'who', card: 'edge', want: true, points: 1 });
  assert.deepEqual(room.pick.offers, [], 'gizli maddede sarı karta teklif verilmez');
  room.pick.blank = true;
  room.handle(b, { t: 'offer', kind: 'what', card: 'bomb', want: true, points: 3 });
  room.handle(c, { t: 'offer', kind: 'what', card: 'ice', want: true, points: 2 });
  b.score = 1;
  room.handle(a, { t: 'accept', id: room.pick.offers[0].id });
  assert.deepEqual([room.pick.deal, room.pick.offers.length, a.score], [null, 1, 0]);
  room.handle(a, { t: 'accept', id: room.pick.offers[0].id });
  assert.equal(room.pick.sel.what, 'ice');
  room.handle(a, { t: 'enact', text: 'Rüşveti yiyip kaçarım' });
  assert.equal(room.rules.length, 0, 'boş kartla anlaşmadan kaçılamaz');
  room.enactRandom();
  assert.equal(room.rules[0].what, 'ice');

  // Engellenmiş eşleşmeler yüzünden yazılacak yasa bırakmayan istek alınmaz
  write(room, a, 'edge', 'grow');
  room.pick.blocked = ['edge', 'dash', 'hit'].map((w) => `${w}+bomb`);
  room.handle(c, { t: 'offer', kind: 'what', card: 'bomb', want: true, points: 1 });
  assert.deepEqual(room.pick.offers, []);
  room.close();
});

test('rüşvet: bot en yüksek teklifi kabul eder', () => {
  const { room, people: [a, b] } = table(['Ayşe', 'Barış']);
  const bot = room.addBot();
  room.start(a);
  a.score = b.score = 3;
  room.startPick([bot.id, a.id, b.id]);
  assert.equal(room.pick.total, room.timing.botBribe, 'teklif verecek kişi varsa bot bekler');
  const [x, y] = room.pick.what;
  room.handle(a, { t: 'offer', kind: 'what', card: x, want: true, points: 1 });
  room.handle(b, { t: 'offer', kind: 'what', card: y, want: true, points: 3 });
  room.go();
  assert.deepEqual([room.rules[0].what, a.score, b.score, bot.score], [y, 3, 0, 3]);
  room.close();
});

test('hayalet bahsi: sıradaki düşeni bilen puan alır, son andaki sayılmaz', () => {
  const { room, people: [a, b, c, d, e] } = table(['Ayşe', 'Barış', 'Can', 'Deniz', 'Ece']);
  room.start(a);
  room.go();
  const { arena } = room;
  let seen = 0;
  const wait = (s) => { arena.t += s; };
  const fall = (...who) => {
    arena.t += 0.01;
    for (const p of who) arena.eliminate(arena.byId.get(p.id));
    for (const f of arena.falls.slice(seen)) { room.scoreFall(f); room.settleBets(f); }
    seen = arena.falls.length;
  };
  const bet = (p, on) => room.handle(p, { t: 'bet', on: on?.id });
  bet(a, b);
  assert.equal(room.bets.size, 0, 'hayattayken bahis yok');
  fall(a);
  for (const bad of [a, null, { id: 'x' }, { id: 99 }]) bet(a, bad);
  assert.equal(room.bets.size, 0);
  bet(a, b);
  bet(a, c);
  assert.deepEqual(d.view.players.find((p) => p.id === a.id).bet, { on: b.id, pays: 2, won: null }, 'tek bahis, herkes görür');
  wait(0.5);
  fall(c);
  assert.equal(room.bets.size, 0, 'son saniyedeki bahis geri verilir');
  assert.match(a.toasts.at(-1), /son anda/);
  bet(a, b);
  bet(c, d);
  wait(2);
  fall(b);
  assert.deepEqual([a.score, c.score, room.bets.get(c.id).won], [2, 0, false]);
  bet(a, d);
  assert.equal(room.bets.get(a.id).on, b.id, 'turda tek bahis');
  bet(b, d);
  assert.equal(room.bets.get(b.id).pays, 1, 'iki kişi kaldıysa 1 puan');
  wait(2);
  fall(d);
  assert.deepEqual([b.score, e.score], [1, 0]);
  room.prepare();
  assert.equal(room.bets.size, 0, 'her tur baştan');
  room.close();
});

test('bahis kartı en az 4 kişiyle dağıtılır ve bahis oynanınca işler, sonuncu puana göre belirlenir', () => {
  const { room, people: [a, b, c] } = table(['Ayşe', 'Barış', 'Can']);
  const dealt = () => { const s = new Set(); for (let i = 0; i < 200; i++) room.deal(a.id).who.forEach((w) => s.add(w)); return s; };
  assert.ok(!dealt().has('betted'));
  room.addPlayer('Deniz').send = () => {};
  assert.ok(dealt().has('betted'));
  room.start(a);
  assert.ok(room.arena.players.every((p) => !p.last), 'herkes eşitken sonuncu yok');
  b.score = 3; c.score = 1;
  write(room, a, 'betted', 'grow');
  const rule = enact(room, a);
  assert.deepEqual(room.arena.players.filter((p) => p.last).map((p) => p.id), [a.id, 4]);
  room.go();
  room.arena.eliminate(room.arena.byId.get(a.id));
  room.handle(a, { t: 'bet', on: b.id });
  room.arena.step();
  assert.ok(room.arena.byId.get(b.id).size > 1.2 && room.arena.events.some((e) => e[0] === 'r' && e[1] === rule.id));
  room.close();
});
