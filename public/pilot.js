// Kendi oyuncumuzun öngörüsü: tuşa basınca ping beklemeden hareket eder ve ateş ederiz. Girdiler 60 adım/saniye
// işlenip sunucuya yollanır; sunucunun kesin durumu gelince henüz işlenmemiş girdiler onun üstüne yeniden uygulanır.
import { STEP, advance, angleOf, aimOf, fly, makeBullet, pellets, radiusOf } from './pvp.js';

const SNAP = 140; // bundan büyük fark ışınlanmadır (yer değiştirme), yumuşatılmaz
const { hypot, atan2 } = Math;

export class Pilot {
  // send(k, list): girdileri yollar. read(pose): anlık girdi { x, y, angle, bits, far }. fired(gun): kendi atışımız. struck(x, y, a): mermimiz duvara girdi
  constructor({ send, read, fired, struck = () => {} }) {
    Object.assign(this, { send, read, fired, struck, n: 0, tour: null, map: null });
    this.clear();
  }

  clear() {
    this.me = null;
    this.pending = [];
    this.batch = [];
    this.shots = [];
    this.acc = 0;
    this.last = { x: 0, y: 0 }; // bir önceki adımdaki yer
    this.off = { x: 0, y: 0 }; // sönümlenen düzeltme payı
    this.newest = -1;
    this.jumped = true;
  }

  // Sunucudan gelen kare
  frame(snap) {
    if (snap.tour !== this.tour) { this.clear(); this.tour = snap.tour; }
    if (snap.n < this.newest) return;
    this.newest = snap.n;
    if (!snap.me) { this.me = null; this.pending = []; return; }
    this.n = Math.max(this.n, snap.me.ack); // sayfa yenilendiyse numaralar kaldığı yerden sürsün
    this.pending = this.pending.filter((c) => c.n > snap.me.ack);
    const b = { ...snap.me, guns: [...snap.me.guns], ammo: [...snap.me.ammo] };
    for (const c of this.pending) if (advance(b, c, this.map).shot) pellets(b, c.n);
    if (this.me) {
      const dx = this.me.x - b.x, dy = this.me.y - b.y;
      this.off.x += dx; this.off.y += dy;
      this.last.x -= dx; this.last.y -= dy;
      if (hypot(this.off.x, this.off.y) > SNAP) { this.off = { x: 0, y: 0 }; this.last = { x: b.x, y: b.y }; this.jumped = true; }
    } else this.last = { x: b.x, y: b.y };
    this.me = b;
  }

  // targets: ekranda görünen gövdeler; kendi mermimiz değince görüntüsü söner
  update(dt, live, targets) {
    const k = Math.exp(-14 * dt);
    this.off.x *= k; this.off.y *= k;
    if (!this.map) return;
    this.acc = live ? Math.min(this.acc + dt, 0.1) : 0;
    while (this.acc >= STEP) {
      this.acc -= STEP;
      for (const q of this.shots) {
        const { x, y, dx, dy, bounces } = q, d = fly(q, this.map);
        if (targets.some((t) => { const along = Math.max(0, Math.min(d, (t.x - x) * q.dx + (t.y - y) * q.dy)); return hypot(x + q.dx * along - t.x, y + q.dy * along - t.y) < t.r + 3; })) q.dead = true;
        else if ((q.dead && q.left > 0) || q.bounces < bounces) this.struck(q.x, q.y, atan2(dy, dx));
      }
      this.shots = this.shots.filter((q) => !q.dead);
      if (this.me) this.step();
    }
  }

  step() {
    const { me } = this, input = this.read(me);
    const raw = [Math.round(input.x * 100) / 100, Math.round(input.y * 100) / 100, aimOf(input.angle), input.bits, Math.round(input.far)];
    const l = Math.max(1, hypot(raw[0], raw[1])); // sunucu da aynı biçimde kırpar
    const cmd = { n: ++this.n, x: raw[0] / l, y: raw[1] / l, aim: raw[2], bits: raw[3] };
    this.last = { x: me.x, y: me.y };
    const did = advance(me, cmd, this.map);
    if (did.shot) {
      const gun = me.guns[me.slot];
      for (const a of pellets(me, cmd.n)) { const q = makeBullet(me, a, this.map); if (q) this.shots.push(q); }
      this.fired(gun);
    }
    this.pending.push(cmd);
    if (this.pending.length > 90) this.pending.shift();
    this.batch.push(raw);
    if (this.batch.length >= 2) { this.send(cmd.n - this.batch.length + 1, this.batch); this.batch = []; }
  }

  // Çizilecek durum: iki adım arası yumuşatılır
  pose() {
    const { me, last, off } = this;
    if (!me) return null;
    const f = this.acc / STEP, x = last.x + (me.x - last.x) * f + off.x, y = last.y + (me.y - last.y) * f + off.y;
    const jump = this.jumped;
    this.jumped = false;
    return { ...me, x, y, jump, r: radiusOf(me), gun: me.guns[me.slot], a: this.acc || this.pending.length ? this.read({ x, y }, true).angle : angleOf(me.aim ?? 0) };
  }
}

// Fare, klavye ve sağ çubuk. Yön tuşları ile Boşluk, klasik modun girdisinden gelir.
// assist(me, angle): dokunmatikte nişanı yakındaki düşmana hafifçe çeker
export function battleInput({ pad, toWorld, enabled, wantSlot, assist }) {
  const state = { x: 0, y: 0, angle: 0, stick: 0, fire: false, once: 0, pointer: null, far: 380 };
  const keys = { KeyR: 2, KeyQ: 8, Digit3: 16, Digit4: 32, Digit5: 64 };
  const press = (bit) => { if (enabled()) state.once |= bit; };

  addEventListener('keydown', (e) => {
    if (e.repeat || !enabled() || e.target.closest?.('input, textarea') || e.ctrlKey || e.metaKey || e.altKey) return;
    if (keys[e.code]) press(keys[e.code]);
    if (e.code === 'Digit1' && wantSlot(0)) press(8);
    if (e.code === 'Digit2' && wantSlot(1)) press(8);
  });
  addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') state.pointer = { x: e.clientX, y: e.clientY }; });
  // Paneller haritanın üstünde durur; onların üstüne tıklamak da ateş eder
  addEventListener('pointerdown', (e) => {
    if (e.pointerType !== 'mouse' || !enabled() || e.target.closest?.('button, a, input')) return;
    state.pointer = { x: e.clientX, y: e.clientY };
    if (e.button === 0) state.fire = true;
    if (e.button === 2) press(128); // eldeki ilk bomba
  });
  addEventListener('pointerup', (e) => { if (e.pointerType === 'mouse' && e.button === 0) state.fire = false; });
  addEventListener('blur', () => { state.fire = false; });
  addEventListener('contextmenu', (e) => { if (enabled()) e.preventDefault(); });
  addEventListener('wheel', () => press(8), { passive: true });

  // Çubuk az itilince nişan alır, sona kadar itilince ateş eder
  pad((x, y) => {
    const l = hypot(x, y);
    state.pointer = null;
    if (l > 0.2) state.stick = atan2(y, x);
    state.fire = l > 0.75;
  });

  return {
    state, press,
    // peek: yalnızca nişan açısını sorar, bekleyen tuşları harcamaz
    read(me, peek = false) {
      if (state.pointer) {
        const [x, y] = toWorld(state.pointer.x, state.pointer.y);
        state.angle = atan2(y - me.y, x - me.x);
        state.far = hypot(x - me.x, y - me.y);
      } else {
        state.angle = assist(me, state.stick);
        state.far = 380;
      }
      if (peek) return state;
      let bits = state.once | (state.fire ? 1 : 0);
      state.once = 0;
      if (bits & 128) { bits &= ~128; const own = me.nades ?? 0; bits |= own & 1 ? 16 : own & 2 ? 32 : own & 4 ? 64 : 0; }
      return { x: state.x, y: state.y, angle: state.angle, bits, far: state.far };
    },
    calm() { state.fire = false; state.once = 0; },
  };
}
