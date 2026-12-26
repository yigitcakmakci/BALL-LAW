// FERMAN'ın yeni havası, baştan sona oynanır: node ornekler/sefer.js → http://localhost:3141
// Oyunun kendisidir; yalnızca oda kendiliğinden kurulur ve üstteki düğmelerle sahneden sahneye atlanır.
import { readFileSync } from 'node:fs';
import { createGame, listen } from '../server/index.js';
import { MAPS } from '../public/ferman/land.js';
import { FERMAN_WHAT, FERMAN_WHO, WIN_WARS } from '../public/ferman/rules.js';
import { TROOPS } from '../public/ferman/war.js';

const page = (name) => readFileSync(new URL(name, import.meta.url));
const game = createGame(), [serve] = game.http.listeners('request');
const roll = (n) => Math.floor(Math.random() * n), any = (list) => list[roll(list.length)];

// Maç erken bitirilirse kitap ince kalmasın: oynanmayan savaşların yerine uydurma kayıtlar konur
function invent(room, count) {
  const m = room.match, maps = Object.keys(MAPS), who = Object.keys(FERMAN_WHO), what = Object.keys(FERMAN_WHAT);
  for (let i = m.tales.length; i < count; i++) {
    const winner = i === count - 1 ? Number(m.wins[1] > m.wins[0]) : roll(2), n = i + 1;
    const armies = [0, 1].map((s) => ['spear', 'archer', 'horse', 'shield', 'mad', 'merc'].filter(() => roll(4)).map((type) => { const total = TROOPS[type].n * (1 + roll(3)); return [type, Math.round(total * (s === winner ? 0.75 : 0.25)), total]; }));
    const fallen = armies.map((a) => [a.reduce((k, [, left, total]) => k + total - left, 0), a.reduce((k, [, , total]) => k + total, 0)]);
    m.tales.push({ key: `ornek${Date.now()}${n}`, n, map: any(maps), winner, why: any(['seal', 'time', 'rout', 'worth']), hold: winner ? [9 + roll(9), 35] : [35, 9 + roll(9)], fallen, armies,
      chiefs: [0, 1].map((s) => room.players.filter((p) => p.team === s).map((p) => { const kills = roll(14); p.score += kills; p.deaths += roll(16); return { name: p.name, color: p.color, bot: p.bot, kills }; })) });
    if (i < count - 1 && !room.history.some((l) => l.round === n)) { const by = any(room.players); room.history.push({ id: 9000 + n, round: n, who: any(who), what: any(what), owner: by.id, ownerName: by.name, kills: roll(13) }); }
  }
  room.round = count;
}

const STEPS = {
  basla(room, map) {
    room.setUp({ t: 'mode', mode: 'ferman' });
    room.map = Object.hasOwn(MAPS, map) ? map : null;
    while (room.players.length < 6) room.addBot();
    if (room.phase !== 'lobby') room.backToLobby();
    room.sync();
    setTimeout(() => room.begin(), 350);
  },
  sira(room) {
    if (room.phase === 'tender') room.match.openBids();
    else if (room.phase === 'plan') room.match.deploy(); // ordu kurulmadıysa hazır ordu çıkar
  },
  kazan: (room) => over(room, room.host().team),
  kaybet: (room) => over(room, 1 - room.host().team),
  bitir(room) {
    const m = room.match;
    if (!m || room.phase === 'final') return;
    const best = Number(m.wins[1] > m.wins[0]) || (m.wins[0] === m.wins[1] ? room.host().team : 0);
    m.wins[best] = WIN_WARS; m.wins[1 - best] = Math.max(1, Math.min(WIN_WARS - 1, m.wins[1 - best]));
    clearInterval(room.loop);
    invent(room, Math.max(m.tales.length, m.wins[0] + m.wins[1]));
    room.finish();
  },
};
function over(room, winner) {
  if (room.phase !== 'playing') return;
  const { arena, match } = room, end = arena.t + 40;
  clearInterval(room.loop);
  while (!arena.over && arena.t < end) { arena.step(); match.count(); arena.events.length = 0; } // savaş ileri sarılır ki yaprakta gerçek kayıplar dursun
  if (arena.over?.winner !== winner) { arena.over = { winner, why: 'seal' }; arena.hold[winner] = Math.max(35, arena.hold[winner]); }
  match.endRound();
}

game.http.removeAllListeners('request');
game.http.on('request', (req, res) => {
  const url = new URL(req.url, 'http://x'), [, dir, step] = url.pathname.split('/');
  const give = (type, body) => res.writeHead(200, { 'content-type': `${type}; charset=utf-8`, 'cache-control': 'no-cache' }).end(body);
  if (url.pathname === '/') return give('text/html', String(page('../public/index.html')).replace('<script type="module" src="/main.js"></script>', '<script type="module" src="/ornek/kapi.js"></script>'));
  if (url.pathname === '/ornek/kapi.js') return give('text/javascript', page('sefer-kapi.js'));
  if (dir === 'ornek' && Object.hasOwn(STEPS, step)) {
    const room = game.rooms.get(url.searchParams.get('oda') ?? '');
    if (room && (step === 'basla' || room.ferman)) try { STEPS[step](room, url.searchParams.get('harita')); } catch (e) { console.error(step, e); } // lobiden başka moda geçildiyse düğmeler susar; bir düğme sunucuyu düşürmesin
    return res.writeHead(room ? 204 : 404).end();
  }
  serve(req, res);
});

const port = await listen(game.http, Number(process.env.PORT) || 3141, '127.0.0.1');
console.log(`\n  FERMAN'ın yeni havası (örnek): http://localhost:${port}\n`);
