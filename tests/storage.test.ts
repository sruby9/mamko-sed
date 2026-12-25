import { describe, expect, it } from 'vitest';
import { Store, weekKey } from '../src/storage';

function fakeLs() {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) };
}

describe('ukládání', () => {
  it('týden začíná v pondělí, i přes přelom roku', () => {
    expect(weekKey(new Date(2026, 11, 25))).toBe('2026-12-21');
    expect(weekKey(new Date(2027, 0, 3, 23))).toBe('2026-12-28');
    expect(weekKey(new Date(2027, 0, 4))).toBe('2027-01-04');
    expect(weekKey(new Date(2027, 0, 4), -1)).toBe('2026-12-28');
  });
  it('skóre přežije zavření aplikace', () => {
    const ls = fakeLs();
    const a = new Store(ls);
    a.add('syn', 70, false);
    a.add('syn', 1000, true);
    const [row] = new Store(ls).table(['dcera', 'syn']);
    expect(row).toMatchObject({ id: 'syn', total: 1070, week: 1070, best: 70, rounds: 1, real: 1 });
  });
  it('Zlatá hubice se počítá po týdnech', () => {
    const s = new Store(fakeLs());
    const now = new Date(2026, 11, 25);
    expect(s.golden(['syn', 'dcera'], now)).toBe(null);
    s.add('syn', 500, false, new Date(2026, 11, 15));
    s.add('dcera', 50, false, now);
    expect(s.golden(['syn', 'dcera'], now)).toBe('dcera');
    expect(s.golden(['syn', 'dcera'], now, -1)).toBe('syn');
  });
  it('rozbitá data ani zakázané úložiště hru neshodí', () => {
    const bad = fakeLs();
    bad.setItem('mamko-sed', '{"stats":{"syn":{"total":"x"}}}');
    expect(new Store(bad).data.stats.syn.total).toBe(0);
    bad.setItem('mamko-sed', '{{{');
    expect(new Store(bad).data.stats).toEqual({});
    const boom = () => { throw new Error('zakázáno'); };
    expect(() => new Store({ getItem: boom, setItem: boom }).add('syn', 1, false)).not.toThrow();
    expect(() => new Store(null).add('syn', 1, false)).not.toThrow();
  });
});
