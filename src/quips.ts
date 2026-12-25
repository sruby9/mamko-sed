/** Losuje hlášky tak, aby se během jednoho kola žádná neopakovala. */
export class QuipPicker {
  private used = new Set<string>();
  constructor(private rng: () => number = Math.random) {}

  /** Vrátí dosud nepoužitou hlášku, nebo null, když došly. */
  pick(pool: readonly string[]): string | null {
    const free = pool.filter((q) => !this.used.has(q));
    if (!free.length) return null;
    const q = free[Math.floor(this.rng() * free.length)];
    this.used.add(q);
    return q;
  }
}
