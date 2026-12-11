import type { Person, Wine } from "./types";
import { averageRating } from "./wine-utils";

const tasted = (wines: Wine[]) => wines.filter((w) => !w.wish);

export function yearsOf(wines: Wine[]) {
  const ys = new Set(tasted(wines).map((w) => (w.drankAt ?? new Date(w.createdAt).toISOString()).slice(0, 4)));
  return [...ys].sort().reverse();
}

const yearOf = (w: Wine) => (w.drankAt ?? new Date(w.createdAt).toISOString()).slice(0, 4);

function topBy<T extends string>(items: (T | undefined)[]) {
  const counts = new Map<T, number>();
  for (const i of items) if (i) counts.set(i, (counts.get(i) ?? 0) + 1);
  const best = [...counts].sort((a, b) => b[1] - a[1])[0];
  return best ? { value: best[0], count: best[1] } : null;
}

/** One year of drinking together, for the year-end card. */
export function yearReport(wines: Wine[], year: string) {
  const ws = tasted(wines).filter((w) => yearOf(w) === year);
  const months = Array.from({ length: 12 }, (_, m) => ws.filter((w) => Number((w.drankAt ?? new Date(w.createdAt).toISOString()).slice(5, 7)) === m + 1).length);
  const rated = ws.map((w) => ({ w, avg: averageRating(w) })).filter((x): x is { w: Wine; avg: number } => x.avg != null);
  const best = rated.sort((a, b) => b.avg - a.avg)[0] ?? null;
  const avg = rated.length ? rated.reduce((s, x) => s + x.avg, 0) / rated.length : null;
  return {
    count: ws.length,
    months,
    avg,
    best: best ? { wine: best.w, avg: best.avg } : null,
    country: topBy(ws.map((w) => w.country)),
    type: topBy(ws.map((w) => w.type)),
  };
}

export interface PersonTaste {
  rated: number;
  avg: number | null;
  favType: string | null;
  favCountry: string | null;
  notes: string[];
}

function favouriteBy(ws: Wine[], who: Person, key: (w: Wine) => string | undefined) {
  const sums = new Map<string, { sum: number; n: number }>();
  for (const w of ws) {
    const r = w.ratings[who];
    const k = key(w);
    if (r == null || !k) continue;
    const s = sums.get(k) ?? { sum: 0, n: 0 };
    sums.set(k, { sum: s.sum + r, n: s.n + 1 });
  }
  const best = [...sums].sort((a, b) => b[1].sum / b[1].n - a[1].sum / a[1].n || b[1].n - a[1].n)[0];
  return best ? best[0] : null;
}

/** How each of you rates, and where you agree or don't. */
export function compareTaste(wines: Wine[]) {
  const ws = tasted(wines);
  const person = (who: Person): PersonTaste => {
    const rs = ws.map((w) => w.ratings[who]).filter((r): r is number => r != null);
    const counts = new Map<string, number>();
    for (const w of ws) for (const t of w.tags?.[who] ?? []) counts.set(t, (counts.get(t) ?? 0) + 1);
    return {
      rated: rs.length,
      avg: rs.length ? rs.reduce((a, b) => a + b, 0) / rs.length : null,
      favType: favouriteBy(ws, who, (w) => w.type),
      favCountry: favouriteBy(ws, who, (w) => w.country),
      notes: [...counts].sort((a, b) => b[1] - a[1]).slice(0, 6).map(([t]) => t),
    };
  };
  const both = ws.filter((w) => w.ratings.a != null && w.ratings.b != null);
  const loved = both.filter((w) => w.ratings.a! >= 4 && w.ratings.b! >= 4).sort((x, y) => averageRating(y)! - averageRating(x)!);
  const split = both
    .map((w) => ({ w, gap: Math.abs(w.ratings.a! - w.ratings.b!) }))
    .filter((x) => x.gap >= 1.5)
    .sort((x, y) => y.gap - x.gap)
    .map((x) => x.w);
  return { a: person("a"), b: person("b"), both: both.length, loved: loved.slice(0, 5), split: split.slice(0, 5) };
}
