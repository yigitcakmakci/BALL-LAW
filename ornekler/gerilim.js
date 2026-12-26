// PvP'nin yeni havası, baştan sona oynanır: node ornekler/gerilim.js → http://localhost:3141
// Oyunun kendisidir; yalnızca oda kendiliğinden kurulur ve üstteki düğmelerle sahneden sahneye atlanır.
import { readFileSync } from 'node:fs';
import { createGame, listen } from '../server/index.js';
import { MAPS } from '../public/maps.js';

const page = (name) => readFileSync(new URL(name, import.meta.url));
const game = createGame(), [serve] = game.http.listeners('request');

// Kurbanlar düşerken birer vuranı ve silahı olsun
const GUNS = ['rifle', 'shotgun', 'smg', 'sniper', 'frag', 'dash'];
function fell(room, team, spare = 0) {
  const { battle } = room.match, foes = battle.squad(1 - team), me = room.host();
  const list = battle.squad(team).sort((a, b) => (b.id === me.id) - (a.id === me.id)).slice(0, battle.squad(team).length - spare); // önce sen düşersin, tutanağı sen yazarsın
  list.forEach((p, i) => { const by = foes[i % foes.length]; battle.eliminate(p, by.id, GUNS[(i + room.round) % GUNS.length], null); });
}

const STEPS = {
  basla(room, map) {
    room.setUp({ t: 'mode', mode: 'pvp' });
    room.map = Object.hasOwn(MAPS, map) ? map : null;
    while (room.players.length < 6) room.addBot();
    if (room.phase !== 'lobby') room.backToLobby();
    room.sync();
    setTimeout(() => room.begin(), 350);
  },
  yalniz(room) { if (room.phase === 'playing') { const { battle } = room.match, me = room.host(); for (const p of battle.squad(me.team)) if (p.id !== me.id) battle.eliminate(p, battle.squad(1 - me.team)[0]?.id, 'sniper', null); } },
  tur(room) {
    if (room.phase === 'buy') room.match.countdown();
    else if (room.phase === 'playing') { const team = room.host().team, { battle } = room.match; if (battle.squad(1 - team).length > 1) fell(room, 1 - team, battle.squad(1 - team).length - 1); fell(room, team); }
  },
  bitir(room) {
    if (!room.match || room.phase === 'final') return;
    if (!room.match.wins.some((w) => w)) Object.assign(room.match, { wins: [6, 4] });
    clearInterval(room.loop);
    room.finish();
  },
};

game.http.removeAllListeners('request');
game.http.on('request', (req, res) => {
  const url = new URL(req.url, 'http://x'), [, dir, step] = url.pathname.split('/');
  const give = (type, body) => res.writeHead(200, { 'content-type': `${type}; charset=utf-8`, 'cache-control': 'no-cache' }).end(body);
  if (url.pathname === '/') return give('text/html', String(page('../public/index.html')).replace('<script type="module" src="/main.js"></script>', '<script type="module" src="/ornek/kapi.js"></script>'));
  if (url.pathname === '/ornek/kapi.js') return give('text/javascript', page('gerilim-kapi.js'));
  if (dir === 'ornek' && Object.hasOwn(STEPS, step)) {
    const room = game.rooms.get(url.searchParams.get('oda') ?? '');
    if (room) STEPS[step](room, url.searchParams.get('harita'));
    return res.writeHead(room ? 204 : 404).end();
  }
  serve(req, res);
});

const port = await listen(game.http, Number(process.env.PORT) || 3141, '127.0.0.1');
console.log(`\n  PvP'nin yeni havası (örnek): http://localhost:${port}\n`);
