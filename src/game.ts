import { QUIPS, RULES, TAKEOVER_LINE, type Furniture, type Room, type Situation } from './config';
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

export type GameEvent = 'start' | 'goal' | 'takeover' | 'end';

export interface GameHooks {
  event?(e: GameEvent): void;
  cellClean?(i: number): void;
  cellDirty?(i: number): void;
}

export interface Bubble {
  text: string;
  age: number;
}

export const cellX = (i: number) => (i % COLS) * CELL + CELL / 2;
export const cellY = (i: number) => WALL + Math.floor(i / COLS) * CELL + CELL / 2;

/** Čistá herní logika bez vykreslování, ať jde testovat i bez prohlížeče. */
export class Game {
  phase: 'ready' | 'play' | 'takeover' | 'done' = 'ready';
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
  mom = { x: 58, y: 100, t: 0 };
  /** Kolik políček zmizelo v posledním kroku (pro zvuk a částice). */
  sucked = 0;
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
    this.say('start');
  }

  get clean(): number {
    return Math.max(0, Math.min(100, 100 * (1 - this.dirt / this.total)));
  }
  get dirt(): number {
    return this.remaining;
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
    if (this.phase === 'ready') {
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
    if (this.phase === 'takeover') return this.stepTakeover(dt);
    if (this.phase !== 'play') return;

    this.time += dt;
    this.moveHead(dt);
    this.suck();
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
    this.idle = moved > 0.3 ? 0 : this.idle + dt;
    if (moved > 0.8) {
      // Hubice se natáčí napříč ke směru jízdy (stačí v rozsahu ±90°).
      let a = Math.atan2(my, mx) + Math.PI / 2;
      while (a - h.angle > Math.PI / 2) a -= Math.PI;
      while (a - h.angle < -Math.PI / 2) a += Math.PI;
      h.angle += (a - h.angle) * Math.min(1, dt * 14);
    }
  }

  private speedFactor(): number {
    return 1;
  }

  private canSuck(): boolean {
    return this.motorOn;
  }

  private suck() {
    if (!this.canSuck()) return;
    this.sucked += this.cleanCircle(this.head.x, this.head.y, RULES.suctionRadius);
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
    this.calm += (this.sucked / this.total) * 100 * RULES.calmGain;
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
    let s: Situation = 'general';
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
