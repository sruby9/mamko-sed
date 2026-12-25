import { describe, expect, it } from 'vitest';
import { ROOMS, RULES, SCORING, TAKEOVER_LINE } from '../src/config';
import { cellX, cellY, DOCK, Game } from '../src/game';
import { pointsFor, starsFor } from '../src/scoring';
import { lcg, playRound } from './bot';

describe.each(ROOMS)('místnost $name', (room) => {
  it('má dosažitelnou nabíječku, ponožky a volnou cestu pro tátu', () => {
    const g = new Game(room, {}, lcg(3));
    expect(g.isFree(DOCK.x, DOCK.y, 8)).toBe(true);
    expect(g.isFree(g.head.x, g.head.y, 8)).toBe(true);
    expect(g.socks).toHaveLength(room.socks);
    const p = room.dadPath;
    for (let i = 1; i < p.length; i++)
      for (let f = 0; f <= 1; f += 0.05) {
        const x = p[i - 1][0] + (p[i][0] - p[i - 1][0]) * f;
        const y = p[i - 1][1] + (p[i][1] - p[i - 1][1]) * f;
        if (y < 588) expect(g.isFree(x, y, 6), `${x},${y}`).toBe(true);
      }
  });
  it('každý prach jde vysát', () => {
    const g = new Game(room, {}, lcg(5));
    for (let i = 0; i < g.dust.length; i++) {
      if (!g.dust[i]) continue;
      const p = { x: cellX(i), y: cellY(i) };
      g.pushOut(p, 8);
      expect(Math.hypot(p.x - cellX(i), p.y - cellY(i))).toBeLessThanOrEqual(RULES.suctionRadius);
    }
  });
  it('šikovný hráč dá 95 %, nečinný ne', () => {
    const wins = [1, 2, 3, 4, 5, 6].filter((s) => playRound(room, s, { react: 0.3, bumpDad: true }).goalAt > 0);
    expect(wins.length).toBeGreaterThanOrEqual(4);
    const idle = playRound(room, 1, { react: 1, idle: true });
    expect(idle.events.takeover).toBe(1);
    expect(idle.said.at(-1)).toBe(TAKEOVER_LINE);
    expect(idle.g.result.failed).toBe(true);
  });
});

describe('pravidla', () => {
  const room = ROOMS[0];
  it('kolo trvá 60 s', () => {
    const { g } = playRound(room, 2, { react: 0.1, bumpDad: true });
    expect(g.time).toBeCloseTo(60, 1);
  });
  it('Matýsek na začátku ukáže, udělá trrrž a čas do té doby neběží', () => {
    const ev: string[] = [];
    const g = new Game(room, { event: (e) => ev.push(e) }, lcg(1));
    for (let i = 0; i < 60 * 8; i++) g.step(1 / 60);
    expect(ev).toEqual(['trrrz']);
    expect(g.phase).toBe('ready');
    expect(g.kid).toBe(null);
    expect(g.time).toBe(0);
    g.press(180, 480);
    expect(g.phase).toBe('play');
    // Netrpělivý hráč úvod přeskočí dotykem.
    const h = new Game(room, {}, lcg(1));
    h.press(180, 480);
    expect(h.phase).toBe('play');
    expect(h.kid?.state).toBe('out');
  });
  it('ponožka ucpe a vyťuká se', () => {
    const g = new Game(room, {}, lcg(1));
    const s = g.socks[0];
    g.press(s.x, s.y);
    for (let i = 0; i < 400 && !g.clog; i++) g.step(1 / 60);
    expect(g.clog).toBe(RULES.sockTaps);
    const { x } = g.head;
    g.drag(20, 200);
    g.step(1 / 60);
    expect(g.head.x).toBe(x);
    for (let i = 0; i < RULES.sockTaps; i++) g.press(x, 300);
    expect(g.clog).toBe(0);
  });
  it('baterie se vybije a u zdi dobije', () => {
    const g = new Game(room, {}, lcg(1));
    g.calm = 100;
    g.press(g.head.x, g.head.y);
    for (let i = 0; i < 60 * 23; i++) g.step(1 / 60);
    expect(g.flat).toBe(true);
    g.drag(DOCK.x, DOCK.y);
    for (let i = 0; i < 60 * 6; i++) g.step(1 / 60);
    expect(g.battery).toBe(100);
    expect(g.flat).toBe(false);
  });
  it('tři drcnutí tátu vyženou', () => {
    expect(playRound(room, 4, { react: 0.1, bumpDad: true }).events.dadLeave).toBe(1);
  });
  it('body: perfektní kolo je 100, doopravdy desetkrát víc', () => {
    const best = { clean: 100, calm: 100, secondsLeft: 30, failed: false };
    expect(starsFor(best)).toBe(5);
    expect(pointsFor(best)).toBe(100);
    expect(SCORING.realVacuuming).toBe(1000);
    expect(starsFor({ ...best, clean: 98.9 })).toBe(4);
    expect(pointsFor({ ...best, clean: 40, failed: true })).toBeLessThan(10);
  });
});
