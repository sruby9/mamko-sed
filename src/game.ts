import { DAD_LINES, QUIPS, RULES, TAKEOVER_LINE, type Furniture, type Room, type Situation } from './config';
import { QuipPicker } from './quips';
import type { RoundResult } from './scoring';

/** Rozměry světa. Vše v jednotkách nezávislých na displeji. */
export const W = 360;
export const H = 600;
export const WALL = 74;
export const CELL = 6;
export const COLS = W / CELL;
export const ROWS = Math.ceil((H - WALL) / CELL);
export const HEAD_R = 8;
export const COUCH: Furniture = { kind: 'gauc', x: 0, y: WALL, w: 118, h: 64 };

/** Místo na podlaze pod nabíječkou. */
export const DOCK = { x: 330, y: WALL + 14, r: 36 };

export type GameEvent =
  | 'trrrz' | 'start' | 'goal' | 'takeover' | 'end'
  | 'sock' | 'tap' | 'unclog' | 'low' | 'empty' | 'charged'
  | 'pickup' | 'bark' | 'dadEnter' | 'dadStep' | 'dadBump' | 'dadLeave';

export interface GameHooks {
  event?(e: GameEvent): void;
  cellClean?(i: number): void;
  cellDirty?(i: number): void;
}

export interface Bubble {
  text: string;
  age: number;
}

export interface Debris {
  kind: 'hair' | 'crumb';
  x: number;
  y: number;
  rot: number;
  weight: number;
}
export interface Sock {
  x: number;
  y: number;
  rot: number;
}
/** Matýsek: přijde, ukáže na bordel a zase odcupitá. */
export interface Kid {
  x: number;
  y: number;
  t: number;
  state: 'in' | 'point' | 'out';
}
export interface Dad {
  x: number;
  y: number;
  dir: number;
  leg: number;
  leaving: boolean;
  bumps: number;
  bumpCd: number;
  t: number;
  print: number;
  side: number;
  crumbIn: number;
  bubble: Bubble | null;
}
const SOCK_WEIGHT = 8;

export const cellX = (i: number) => (i % COLS) * CELL + CELL / 2;
export const cellY = (i: number) => WALL + Math.floor(i / COLS) * CELL + CELL / 2;

/** Čistá herní logika bez vykreslování, ať jde testovat i bez prohlížeče. */
export class Game {
  phase: 'intro' | 'ready' | 'play' | 'takeover' | 'done' = 'intro';
  time = 0;
  dust = new Uint8Array(COLS * ROWS);
  total = 0;
  remaining = 0;
  calm = RULES.calmStart;
  head = { x: 180, y: 480, angle: 0, speed: 0 };
  target = { x: 180, y: 480 };
  touching = false;
  bubble: Bubble | null = null;
  goalReached = false;
  battery = 100;
  /** Vybito: nesaje, dokud se trochu nedobije. */
  flat = false;
  charging = false;
  onCable = false;
  /** Zbývající ťuknutí, když je hubice ucpaná. */
  clog = 0;
  socks: Sock[] = [];
  debris: Debris[] = [];
  dog = { x: 250, y: 160, tx: 250, ty: 160, dir: -1, moving: false, wait: 1, hairIn: 1, barkCd: 0 };
  dad: Dad | null = null;
  kid: Kid | null;
  mom = { x: 58, y: 100, t: 0 };
  /** Kolik políček zmizelo v posledním kroku (pro zvuk a částice). */
  sucked = 0;
  /** Kam se dá luxem dosáhnout; jen tam může být nepořádek. */
  private floor: Uint8Array;
  private dadQueue: number[];
  private lowSaid = false;
  private cableSaid = 0;
  readonly solids: Furniture[];

  private quips: QuipPicker;
  private nextQuip = 3;
  private idle = 0;
  private hurried = false;
  private failClean = 0;

  constructor(
    readonly room: Room,
    private hooks: GameHooks = {},
    private rng: () => number = Math.random,
  ) {
    this.quips = new QuipPicker(rng);
    this.solids = [COUCH, ...room.furniture];
    this.seedDust();
    this.floor = this.dust.slice();
    this.dadQueue = [...room.dadAt];
    this.placeSocks();
    this.kid = { x: room.dadPath[0][0], y: H + 25, t: 0, state: 'in' };
  }

  get clean(): number {
    return Math.max(0, Math.min(100, 100 * (1 - this.dirt / this.fullDirt)));
  }
  private get fullDirt(): number {
    return this.total + this.room.socks * SOCK_WEIGHT;
  }
  get dirt(): number {
    return this.debris.reduce((a, d) => a + d.weight, this.remaining + this.socks.length * SOCK_WEIGHT);
  }
  get secondsLeft(): number {
    return Math.max(0, RULES.roundSeconds - this.time);
  }
  get motorOn(): boolean {
    return this.phase === 'play' && this.touching;
  }
  get result(): RoundResult {
    const failed = this.phase === 'takeover' || this.calm <= 0;
    return { clean: failed ? this.failClean : this.clean, calm: this.calm, secondsLeft: this.secondsLeft, failed };
  }

  // ── vstup ──
  press(x: number, y: number) {
    this.touching = true;
    if (this.clog > 0) {
      this.clog--;
      this.hooks.event?.(this.clog ? 'tap' : 'unclog');
    }
    if (this.phase === 'intro' || this.phase === 'ready') {
      // Dotek úvod přeskočí; Matýsek odcupitá už za jízdy.
      if (this.phase === 'intro') this.kidLeaves();
      this.phase = 'play';
      this.hooks.event?.('start');
    }
    this.drag(x, y);
  }
  drag(x: number, y: number) {
    this.target.x = x;
    this.target.y = y;
  }
  release() {
    this.touching = false;
  }
  /** Hráč hlásí hotovo dřív, než vyprší čas. */
  submit() {
    if (this.phase === 'play' && this.clean >= RULES.goal) this.finish();
  }

  // ── simulace ──
  step(dt: number) {
    if (this.bubble) {
      this.bubble.age += dt;
      if (this.bubble.age > 4 && this.phase !== 'takeover') this.bubble = null;
    }
    this.sucked = 0;
    this.stepKid(dt);
    if (this.phase === 'takeover') return this.stepTakeover(dt);
    if (this.phase !== 'play') return;

    this.time += dt;
    this.moveHead(dt);
    this.suck();
    this.stepBattery(dt);
    this.stepDog(dt);
    this.stepDad(dt);
    this.stepCalm(dt);
    this.stepQuips(dt);

    if (!this.goalReached && this.clean >= RULES.goal) {
      this.goalReached = true;
      this.hooks.event?.('goal');
      this.say('goal', true);
    }
    if (this.calm <= 0) this.startTakeover();
    else if (this.time >= RULES.roundSeconds) this.finish();
  }

  private moveHead(dt: number) {
    const h = this.head;
    const ox = h.x;
    const oy = h.y;
    if (this.touching) {
      const dx = this.target.x - h.x;
      const dy = this.target.y - h.y;
      const d = Math.hypot(dx, dy);
      const max = RULES.vacuumSpeed * this.speedFactor() * dt;
      const k = d > max ? max / d : 1;
      h.x += dx * k;
      h.y += dy * k;
      this.pushOut(h, HEAD_R);
    }
    const mx = h.x - ox;
    const my = h.y - oy;
    const moved = Math.hypot(mx, my);
    h.speed = moved / dt;
    this.idle = moved > 0.3 || this.clog || this.charging ? 0 : this.idle + dt;
    if (moved > 0.8) {
      // Hubice se natáčí napříč ke směru jízdy (stačí v rozsahu ±90°).
      let a = Math.atan2(my, mx) + Math.PI / 2;
      while (a - h.angle > Math.PI / 2) a -= Math.PI;
      while (a - h.angle < -Math.PI / 2) a += Math.PI;
      h.angle += (a - h.angle) * Math.min(1, dt * 14);
    }
  }

  private speedFactor(): number {
    if (this.clog > 0) return 0;
    let f = this.flat ? 0.55 : 1;
    this.onCable = this.nearCable(this.head.x, this.head.y, 9);
    if (this.onCable) {
      f *= RULES.cableSlow;
      if (this.time - this.cableSaid > 12) {
        this.cableSaid = this.time;
        this.say('cable');
      }
    }
    return f;
  }

  private nearCable(x: number, y: number, r: number): boolean {
    const p = this.room.cable;
    for (let i = 1; i < p.length; i++) {
      const [ax, ay] = p[i - 1];
      const dx = p[i][0] - ax;
      const dy = p[i][1] - ay;
      const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy)));
      if (Math.hypot(x - ax - dx * t, y - ay - dy * t) < r) return true;
    }
    return false;
  }

  private canSuck(): boolean {
    return this.motorOn && !this.flat && this.clog === 0;
  }

  private suck() {
    if (!this.canSuck()) return;
    const { x, y } = this.head;
    this.sucked += this.cleanCircle(x, y, RULES.suctionRadius);
    this.debris = this.debris.filter((d) => {
      if (Math.hypot(d.x - x, d.y - y) > RULES.suctionRadius) return true;
      this.sucked += d.weight;
      this.hooks.event?.('pickup');
      return false;
    });
    const s = this.socks.findIndex((k) => Math.hypot(k.x - x, k.y - y) < 15);
    if (s >= 0) {
      this.socks.splice(s, 1);
      this.sucked += SOCK_WEIGHT;
      this.clog = RULES.sockTaps;
      this.hooks.event?.('sock');
      this.say('sock', true);
    }
  }

  private stepBattery(dt: number) {
    const near = Math.hypot(this.head.x - DOCK.x, this.head.y - DOCK.y) < DOCK.r;
    const was = this.battery;
    this.charging = near && this.battery < 100;
    if (near) this.battery = Math.min(100, this.battery + RULES.batteryCharge * dt);
    else if (this.canSuck()) this.battery = Math.max(0, this.battery - RULES.batteryDrain * dt);
    if (this.battery >= 20) this.flat = false;
    if (this.battery === 100 && was < 100) this.hooks.event?.('charged');
    if (this.battery >= 60) this.lowSaid = false;
    if (this.battery < RULES.batteryLow && was >= RULES.batteryLow && !this.lowSaid) {
      this.lowSaid = true;
      this.hooks.event?.('low');
      this.say('battery');
    }
    if (this.battery === 0 && !this.flat) {
      this.flat = true;
      this.hooks.event?.('empty');
      this.say('empty', true);
    }
  }

  // ── pes ──
  private stepDog(dt: number) {
    const d = this.dog;
    const dx = d.x - this.head.x;
    const dy = d.y - this.head.y;
    const near = Math.hypot(dx, dy);
    d.barkCd -= dt;
    let speed = 48;
    if (this.motorOn && near < 48) {
      speed = 150;
      d.tx = d.x + (dx / (near || 1)) * 80;
      d.ty = d.y + (dy / (near || 1)) * 80;
      d.wait = 0;
      if (d.barkCd <= 0) {
        d.barkCd = 4;
        this.hooks.event?.('bark');
      }
    }
    if (d.wait > 0) {
      d.wait -= dt;
      d.moving = false;
    } else {
      const ex = d.tx - d.x;
      const ey = d.ty - d.y;
      const e = Math.hypot(ex, ey);
      const px = d.x;
      const py = d.y;
      if (e > 2) {
        d.x += (ex / e) * Math.min(e, speed * dt);
        d.y += (ey / e) * Math.min(e, speed * dt);
        if (Math.abs(ex) > 2) d.dir = Math.sign(ex);
        this.pushOut(d, 15);
      }
      d.moving = true;
      if (e <= 2 || Math.hypot(d.x - px, d.y - py) < speed * dt * 0.3) {
        const p = this.freeSpot(18);
        d.tx = p.x;
        d.ty = p.y;
        d.wait = this.rng() * 1.2;
      }
    }
    d.hairIn -= dt;
    if (d.hairIn <= 0) {
      d.hairIn = this.room.dogHairEvery * (0.7 + this.rng() * 0.6);
      this.drop('hair', d.x - d.dir * 10, d.y + 8, RULES.hairWeight);
    }
  }

  // ── Matýsek (úvod) ──
  private stepKid(dt: number) {
    const k = this.kid;
    if (!k) return;
    k.t += dt;
    if (k.state === 'in') {
      k.y -= 62 * dt;
      if (k.y <= H - 62) {
        k.state = 'point';
        k.t = 0;
        this.hooks.event?.('trrrz');
      }
    } else if (k.state === 'point') {
      if (k.t > 1.8) {
        this.kidLeaves();
        this.phase = 'ready';
      }
    } else {
      k.y += 85 * dt;
      if (k.y > H + 60) this.kid = null;
    }
  }

  private kidLeaves() {
    if (this.kid) {
      this.kid.state = 'out';
      this.kid.t = 0;
    }
    this.say('start');
  }

  // ── táta (boss) ──
  private stepDad(dt: number) {
    if (!this.dad) {
      if (this.dadQueue.length && this.time >= this.dadQueue[0]) {
        this.dadQueue.shift();
        const [x, y] = this.room.dadPath[0];
        this.dad = {
          x, y, dir: 1, leg: 1, leaving: false, bumps: 0, bumpCd: 0, t: 0, print: 0, side: 1, crumbIn: 0.6,
          bubble: null,
        };
        this.dadSay('enter');
        this.hooks.event?.('dadEnter');
        this.say('dad', true);
      }
      return;
    }
    const d = this.dad;
    const path = this.room.dadPath;
    if (d.bubble && (d.bubble.age += dt) > 2.4) d.bubble = null;
    d.bumpCd -= dt;
    const goal = d.leaving ? path[path.length - 1] : path[d.leg];
    const last = d.leaving || d.leg === path.length - 1;
    const dx = goal[0] - d.x;
    const dy = goal[1] - d.y;
    const dist = Math.hypot(dx, dy);
    const v = (d.leaving ? 180 : RULES.dadSpeed) * dt;
    if (dist <= v + 1) {
      if (last) {
        this.dad = null;
        return;
      }
      d.leg++;
      return;
    }
    d.t += dt;
    d.x += (dx / dist) * v;
    d.y += (dy / dist) * v;
    if (Math.abs(dx) > 8) d.dir = Math.sign(dx);
    if (d.leaving) return;

    d.print += v;
    if (d.print > 20) {
      d.print = 0;
      d.side *= -1;
      this.hooks.event?.('dadStep');
      this.eachCell(d.x + d.side * 7, d.y, 6, (i) => {
        if (!this.floor[i] || this.dust[i]) return;
        this.dust[i] = 1;
        this.remaining++;
        this.hooks.cellDirty?.(i);
      });
    }
    d.crumbIn -= dt;
    if (d.crumbIn <= 0) {
      d.crumbIn = 0.55 + this.rng() * 0.4;
      this.drop('crumb', d.x + (this.rng() - 0.5) * 40, d.y + (this.rng() - 0.5) * 24, RULES.crumbWeight);
    }
    if (this.touching && d.bumpCd <= 0 && Math.hypot(d.x - this.head.x, d.y - this.head.y) < 26) {
      d.bumps++;
      d.bumpCd = 0.9;
      this.dadSay('bump');
      this.hooks.event?.('dadBump');
      if (d.bumps >= RULES.dadBumps) {
        d.leaving = true;
        this.calm = Math.min(100, this.calm + 6);
        this.hooks.event?.('dadLeave');
        this.say('dadGone', true);
      }
    }
  }

  private dadSay(k: keyof typeof DAD_LINES) {
    const text = this.quips.pick(DAD_LINES[k]);
    if (text && this.dad) this.dad.bubble = { text, age: 0 };
  }

  private drop(kind: Debris['kind'], x: number, y: number, weight: number) {
    const i = Math.floor((y - WALL) / CELL) * COLS + Math.floor(x / CELL);
    if (x < 0 || x >= W || !this.floor[i]) return;
    this.debris.push({ kind, x, y, weight, rot: this.rng() * 6.28 });
  }

  private freeSpot(pad: number): { x: number; y: number } {
    for (let n = 0; n < 200; n++) {
      const x = pad + this.rng() * (W - 2 * pad);
      const y = WALL + pad + this.rng() * (H - WALL - 2 * pad);
      if (this.isFree(x, y, pad)) return { x, y };
    }
    return { x: 200, y: 160 };
  }

  private placeSocks() {
    for (let n = 0; this.socks.length < this.room.socks && n < 500; n++) {
      const p = this.freeSpot(20);
      const far = (q: { x: number; y: number }, d: number) => Math.hypot(p.x - q.x, p.y - q.y) > d;
      if (!far(this.head, 90) || !far(DOCK, 80) || this.nearCable(p.x, p.y, 28)) continue;
      if (this.socks.every((s) => far(s, 80))) this.socks.push({ ...p, rot: this.rng() * 6.28 });
    }
  }

  private cleanCircle(x: number, y: number, r: number): number {
    let n = 0;
    this.eachCell(x, y, r, (i) => {
      if (!this.dust[i]) return;
      this.dust[i] = 0;
      this.remaining--;
      n++;
      this.hooks.cellClean?.(i);
    });
    return n;
  }

  private eachCell(x: number, y: number, r: number, fn: (i: number) => void) {
    const c0 = Math.max(0, Math.floor((x - r) / CELL));
    const c1 = Math.min(COLS - 1, Math.floor((x + r) / CELL));
    const r0 = Math.max(0, Math.floor((y - r - WALL) / CELL));
    const r1 = Math.min(ROWS - 1, Math.floor((y + r - WALL) / CELL));
    for (let row = r0; row <= r1; row++) {
      for (let col = c0; col <= c1; col++) {
        const i = row * COLS + col;
        if (Math.hypot(cellX(i) - x, cellY(i) - y) <= r) fn(i);
      }
    }
  }

  private stepCalm(dt: number) {
    this.calm += (this.sucked / this.fullDirt) * 100 * RULES.calmGain;
    this.calm -= (1 - this.clean / 100) * RULES.calmDrain * dt;
    this.calm = Math.max(0, Math.min(100, this.calm));
  }

  // ── hlášky ──
  /** Mamka něco řekne. Bez `force` neskáče sama sobě do řeči. */
  say(s: Situation, force = false) {
    if (!force && this.bubble && this.bubble.age < 2.2) return;
    const text = this.quips.pick(QUIPS[s]) ?? this.quips.pick(QUIPS.general);
    if (!text) return;
    this.bubble = { text, age: 0 };
    this.nextQuip = this.time + 4.5 + this.rng() * 1.5;
  }

  private stepQuips(_dt: number) {
    if (!this.hurried && this.secondsLeft < 10) {
      this.hurried = true;
      this.say('hurry', true);
    }
    if (this.time < this.nextQuip) return;
    const expected = (this.time / RULES.roundSeconds) * 100;
    let s: Situation = this.rng() < 0.2 ? 'dog' : 'general';
    if (this.idle > 2.5) s = 'idle';
    else if (this.calm < 35 || this.clean < expected - 15) s = this.rng() < 0.7 ? 'bad' : 'general';
    else if (this.clean > expected + 10) s = this.rng() < 0.5 ? 'good' : 'general';
    this.say(s);
  }

  // ── konec ──
  private finish() {
    this.phase = 'done';
    this.hooks.event?.('end');
  }

  private startTakeover() {
    this.failClean = this.clean;
    this.phase = 'takeover';
    this.touching = false;
    this.clog = 0;
    this.dad = null;
    this.bubble = { text: TAKEOVER_LINE, age: 0 };
    this.hooks.event?.('takeover');
  }

  /** Mamka vstane, projede místnost hadem a za chvíli je hotovo. */
  private stepTakeover(dt: number) {
    const m = this.mom;
    m.t += dt;
    const p = Math.max(0, Math.min(1, (m.t - 1.2) / 3));
    if (p > 0) {
      const rows = 4;
      const q = p * rows;
      const row = Math.min(rows - 1, Math.floor(q));
      const f = q - row;
      const swing = row % 2 ? 1 - f : f;
      m.x = 58 + swing * (W - 116);
      m.y = 100 + p * (H - 150);
      this.cleanCircle(m.x, m.y + 30, 85);
      this.debris = this.debris.filter((d) => Math.hypot(d.x - m.x, d.y - m.y - 30) > 85);
      this.socks = this.socks.filter((d) => Math.hypot(d.x - m.x, d.y - m.y - 30) > 85);
    }
    if (m.t > 5) this.finish();
  }

  // ── geometrie ──
  /** Vytlačí kruh z nábytku a zdí. */
  pushOut(p: { x: number; y: number }, r: number) {
    for (const f of this.solids) {
      if ('r' in f) {
        const dx = p.x - f.x;
        const dy = p.y - f.y;
        const d = Math.hypot(dx, dy) || 0.01;
        if (d < f.r + r) {
          p.x = f.x + (dx / d) * (f.r + r);
          p.y = f.y + (dy / d) * (f.r + r);
        }
      } else {
        const l = p.x - (f.x - r);
        const ri = f.x + f.w + r - p.x;
        const t = p.y - (f.y - r);
        const b = f.y + f.h + r - p.y;
        if (l <= 0 || ri <= 0 || t <= 0 || b <= 0) continue;
        // Nevytlačovat do zdi, když nábytek stojí u kraje.
        const opts: [number, () => void][] = [];
        if (f.x - r >= r) opts.push([l, () => (p.x = f.x - r)]);
        if (f.x + f.w + r <= W - r) opts.push([ri, () => (p.x = f.x + f.w + r)]);
        if (f.y - r >= WALL + r) opts.push([t, () => (p.y = f.y - r)]);
        if (f.y + f.h + r <= H - r) opts.push([b, () => (p.y = f.y + f.h + r)]);
        opts.sort((a, c) => a[0] - c[0])[0]?.[1]();
      }
    }
    p.x = Math.max(r, Math.min(W - r, p.x));
    p.y = Math.max(WALL + r, Math.min(H - r, p.y));
  }

  isFree(x: number, y: number, pad: number): boolean {
    if (x < pad || x > W - pad || y < WALL + pad || y > H - pad) return false;
    return !this.solids.some((f) =>
      'r' in f
        ? Math.hypot(x - f.x, y - f.y) < f.r + pad
        : x > f.x - pad && x < f.x + f.w + pad && y > f.y - pad && y < f.y + f.h + pad,
    );
  }

  /** Prach padá jen tam, kam hubice opravdu dosáhne; 95 % je tak vždy fér. */
  private seedDust() {
    const reach = new Uint8Array(COLS * ROWS);
    const start = this.dust.findIndex((_, i) => cellX(i) > 180 && this.isFree(cellX(i), cellY(i), HEAD_R));
    const stack = [start];
    reach[start] = 1;
    while (stack.length) {
      const i = stack.pop()!;
      const c = i % COLS;
      for (const j of [c > 0 ? i - 1 : -1, c < COLS - 1 ? i + 1 : -1, i - COLS, i + COLS]) {
        if (j < 0 || j >= reach.length || reach[j]) continue;
        if (!this.isFree(cellX(j), cellY(j), HEAD_R)) continue;
        reach[j] = 1;
        stack.push(j);
      }
    }
    for (let i = 0; i < reach.length; i++) {
      if (!reach[i]) continue;
      this.eachCell(cellX(i), cellY(i), RULES.suctionRadius - 5, (j) => {
        if (!this.dust[j] && cellY(j) < H && this.isFree(cellX(j), cellY(j), 0)) this.dust[j] = 1;
      });
    }
    this.total = this.remaining = this.dust.reduce((a, b) => a + b, 0);
  }
}
