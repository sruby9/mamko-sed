/** Body na tomto zařízení. Vše v jednom klíči v localStorage. */
// Původní název hry. Neměnit, jsou pod ním uložené body.
const KEY = 'mamko-sed';

export interface PlayerStats {
  total: number;
  rounds: number;
  real: number;
  best: number;
  weeks: Record<string, number>;
}
export interface Save {
  v: 1;
  muted: boolean;
  player: string;
  room: string;
  stats: Record<string, PlayerStats>;
}
export interface Row extends PlayerStats {
  id: string;
  week: number;
}

const empty = (): Save => ({ v: 1, muted: false, player: '', room: '', stats: {} });
const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? v : 0);

/** Týden = datum jeho pondělí v místním čase, např. „2026-12-21“. */
export function weekKey(d = new Date(), shift = 0): string {
  const m = new Date(d.getFullYear(), d.getMonth(), d.getDate() - ((d.getDay() + 6) % 7) + shift * 7);
  const p = (n: number) => String(n).padStart(2, '0');
  return `${m.getFullYear()}-${p(m.getMonth() + 1)}-${p(m.getDate())}`;
}

export class Store {
  data: Save;
  constructor(private ls: Pick<Storage, 'getItem' | 'setItem'> | null) {
    this.data = this.load();
  }

  private load(): Save {
    const out = empty();
    try {
      const raw = JSON.parse(this.ls?.getItem(KEY) ?? 'null');
      if (!raw || typeof raw !== 'object') return out;
      out.muted = raw.muted === true;
      if (typeof raw.player === 'string') out.player = raw.player;
      if (typeof raw.room === 'string') out.room = raw.room;
      for (const [id, s] of Object.entries<Partial<PlayerStats>>(raw.stats ?? {})) {
        const weeks: Record<string, number> = {};
        for (const [k, v] of Object.entries(s?.weeks ?? {})) if (num(v)) weeks[k] = num(v);
        out.stats[id] = { total: num(s?.total), rounds: num(s?.rounds), real: num(s?.real), best: num(s?.best), weeks };
      }
    } catch {
      // Poškozená data nebo zakázané úložiště: hraje se dál s čistým štítem.
    }
    return out;
  }

  save() {
    try {
      this.ls?.setItem(KEY, JSON.stringify(this.data));
    } catch {
      // Anonymní režim nebo plné úložiště: hra běží dál, jen si nic nezapamatuje.
    }
  }

  /** Připíše body. Vrací true, když jde o osobní rekord v běžném kole. */
  add(id: string, points: number, real: boolean, now = new Date()): boolean {
    const s = (this.data.stats[id] ??= { total: 0, rounds: 0, real: 0, best: 0, weeks: {} });
    const w = weekKey(now);
    s.total += points;
    s.weeks[w] = (s.weeks[w] ?? 0) + points;
    // Stačí poslední dva měsíce, starší týdny nikdo nečte.
    for (const k of Object.keys(s.weeks).sort().slice(0, -8)) delete s.weeks[k];
    if (real) s.real++;
    else s.rounds++;
    const record = !real && s.rounds > 1 && points > s.best;
    if (!real) s.best = Math.max(s.best, points);
    this.save();
    return record;
  }

  table(ids: string[], now = new Date()): Row[] {
    const w = weekKey(now);
    return ids
      .map((id) => {
        const s = this.data.stats[id] ?? { total: 0, rounds: 0, real: 0, best: 0, weeks: {} };
        return { ...s, id, week: s.weeks[w] ?? 0 };
      })
      .sort((a, b) => b.week - a.week || b.total - a.total);
  }

  /** Držitel/ka Zlaté hubice v daném týdnu (shift −1 = minulý týden). */
  golden(ids: string[], now = new Date(), shift = 0): string | null {
    const w = weekKey(now, shift);
    let best: string | null = null;
    let max = 0;
    for (const id of ids) {
      const p = this.data.stats[id]?.weeks[w] ?? 0;
      if (p > max) [max, best] = [p, id];
    }
    return best;
  }
}

function browserStorage(): Storage | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}
export const createStore = () => new Store(browserStorage());
