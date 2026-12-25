import type { Room } from '../src/config';
import { CELL, cellX, cellY, COLS, DOCK, Game, H, ROWS, W, WALL, type GameEvent } from '../src/game';

const DT = 1 / 60;

export function lcg(seed: number) {
  let s = seed >>> 0;
  return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296);
}

/** Vlnou od cíle spočítá cestu kolem nábytku a vrátí bod kousek před hlavicí. */
class Router {
  private field = new Int32Array(COLS * ROWS);
  private key = '';
  private free: boolean[];
  constructor(private g: Game) {
    this.free = Array.from({ length: COLS * ROWS }, (_, i) => g.isFree(cellX(i), cellY(i), 8));
  }
  next(aim: { x: number; y: number }) {
    const { g, field } = this;
    const goal = { ...aim };
    g.pushOut(goal, 9);
    const idx = (p: { x: number; y: number }) =>
      Math.max(0, Math.min(ROWS - 1, Math.floor((p.y - WALL) / CELL))) * COLS + Math.floor(p.x / CELL);
    const start = idx(goal);
    if (this.key !== String(start)) {
      this.key = String(start);
      field.fill(-1);
      field[start] = 0;
      const q = [start];
      for (let n = 0; n < q.length; n++) {
        for (const j of this.around(q[n]))
          if (field[j] < 0 && this.free[j]) (field[j] = field[q[n]] + 1), q.push(j);
      }
    }
    let i = idx(g.head);
    for (let n = 0; n < 5; n++) {
      let best = i;
      for (const j of this.around(i)) if (field[j] >= 0 && (field[best] < 0 || field[j] < field[best])) best = j;
      i = best;
    }
    return field[i] <= 1 ? goal : { x: cellX(i), y: cellY(i) };
  }
  private static table: number[][] = [];
  private around(i: number) {
    return (Router.table[i] ??= this.neighbours(i));
  }
  private neighbours(i: number) {
    const c = i % COLS;
    const out: number[] = [];
    for (let dy = -1; dy <= 1; dy++)
      for (let dx = -1; dx <= 1; dx++) {
        const j = i + dy * COLS + dx;
        if ((dx || dy) && c + dx >= 0 && c + dx < COLS && j >= 0 && j < COLS * ROWS) out.push(j);
      }
    return out;
  }
}

/**
 * Hráč, co vysává jako člověk: táhne souvislé pruhy rychlostí `finger`, pak dočišťuje zbytky.
 * `react` = jak často (s) si rozmyslí, co dál.
 */
export function playRound(
  room: Room,
  seed: number,
  o: { react: number; finger?: number; row?: number; bumpDad?: boolean; idle?: boolean; submitAt?: number },
) {
  const rng = lcg(seed + 999);
  const said: string[] = [];
  const events: Partial<Record<GameEvent, number>> = {};
  const g = new Game(room, { event: (e) => (events[e] = (events[e] ?? 0) + 1) }, lcg(seed));
  const finger = { x: g.head.x, y: g.head.y };
  const speed = o.finger ?? 260;
  const row = o.row ?? 34;
  let aim = { ...finger };
  const router = new Router(g);
  let think = 0;
  let last = '';
  let goalAt = 0;
  let sweepY = WALL + 14;
  let right = true;
  let stuck = 0;
  g.press(finger.x, finger.y);
  for (let t = 0; t < 80 && g.phase !== 'done'; t += DT) {
    think -= DT;
    if (!o.idle) {
      if (g.clog) {
        if (think <= 0) (think = 0.16), g.press(finger.x, finger.y);
      } else {
        const there = Math.hypot(aim.x - g.head.x, aim.y - g.head.y) < 12;
        stuck = g.head.speed < 25 ? stuck + DT : 0;
        const dadHere = o.bumpDad && g.dad && !g.dad.leaving && g.dad.y < 580;
        if (stuck > 0.35) {
          // Zaražený o nábytek: objet to jinudy.
          stuck = 0;
          think = 0.35;
          if (sweepY < H) sweepY += row / 2;
          aim = { x: 20 + rng() * (W - 40), y: Math.max(WALL + 10, Math.min(H - 10, g.head.y + (rng() - 0.5) * 200)) };
        } else if (think <= 0 && (g.charging || g.battery < 18)) aim = { x: DOCK.x, y: DOCK.y };
        else if (think <= 0 && dadHere) (aim = { x: g.dad!.x, y: g.dad!.y }), (think = o.react / 2);
        else if (sweepY < H - 8) {
          if (there && think <= 0) {
            right = !right;
            sweepY += row;
          }
          if (think <= 0) aim = { x: right ? W - 10 : 10, y: Math.min(H - 10, sweepY) };
        } else if (think <= 0 || there) {
          think = o.react;
          let best = Infinity;
          const see = (x: number, y: number, bonus: number) => {
            const d = Math.hypot(x - g.head.x, y - g.head.y) - bonus;
            if (d < best) (best = d), (aim = { x, y });
          };
          for (let i = 0; i < g.dust.length; i++) if (g.dust[i]) see(cellX(i), cellY(i), 0);
          for (const d of [...g.debris, ...g.socks]) see(d.x, d.y, 10);
        }
        const to = router.next(aim);
        const dx = to.x - finger.x;
        const dy = to.y - finger.y;
        const d = Math.hypot(dx, dy) || 1;
        const k = Math.min(1, (speed * DT) / d);
        finger.x += dx * k;
        finger.y += dy * k;
        g.drag(finger.x, finger.y);
      }
    }
    g.step(DT);
    if (o.submitAt && g.clean >= o.submitAt) g.submit();
    if (g.goalReached && !goalAt) goalAt = g.time;
    if (g.bubble && g.bubble.text !== last) said.push((last = g.bubble.text));
  }
  return { g, said, events, goalAt };
}
