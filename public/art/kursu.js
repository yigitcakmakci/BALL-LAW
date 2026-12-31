// Maç sonu kürsüsünün binekleri: yarışlarda oyuncu kürsüye aracıyla çıkar, derbide formasıyla.
import { fill, INK, svg } from './parts.js';
import { kid } from './pitch.js';
import { bus } from './race.js';
import { digger } from './site.js';

const CLUBS = ['#ff7a1f', '#2f7dff'], FANS = ['#f8dc6b', '#7fd1c2', '#f5b5c6', '#fff3dc', '#f2875c', '#9fc4ff'];
const crown = (x, y) => fill(`M${x - 11} ${y}l-3-13 8 6 6-10 6 10 8-6-3 13z`, '#f2c53d', `stroke="${INK}" stroke-width="1.6" stroke-linejoin="round"`);
const RIDES = {
  durak: (hex, place) => bus(48, 34, hex, { s: 1.2, riders: FANS.slice(0, 7 - place * 2), lit: place === 1 }),
  cevirme: (hex, place) => bus(48, 34, hex, { s: 1.2, riders: FANS.slice(0, 7 - place * 2), lit: true }),
  yol: (hex, place) => digger(44, 34, hex, { s: 1.1, full: place === 1 }),
};
export const ride = (mode, hex, place) => (RIDES[mode] ? svg(`kursu/${mode}/${hex}/${place}`, '0 0 110 66', 'binek', () => RIDES[mode](hex, place)) : null);
export const player = (hex, club, first) => svg(`kursu/derbi/${hex}/${club}/${first}`, '0 0 60 66', 'token', () => kid(30, 40, 20, hex, CLUBS[club], first ? 0 : 0.6, -0.4) + (first ? crown(30, 21) : ''));
