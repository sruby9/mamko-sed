import { describe, expect, it } from 'vitest';
import { QUIPS, ROOMS } from '../src/config';
import { playRound } from './bot';

const all = Object.values(QUIPS).flat();

describe('hlášky', () => {
  it('je jich aspoň 25, žádná dvakrát a vejdou se do bubliny', () => {
    expect(all.length).toBeGreaterThanOrEqual(25);
    expect(new Set(all).size).toBe(all.length);
    for (const q of all) expect(q.length, q).toBeLessThanOrEqual(60);
  });
  it.each(ROOMS)('se během kola neopakují: $name', (room) => {
    for (let seed = 1; seed <= 4; seed++) {
      const { said } = playRound(room, seed, { react: 0.3 });
      expect(new Set(said).size).toBe(said.length);
      expect(said.length).toBeGreaterThan(6);
    }
  });
});
