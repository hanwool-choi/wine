import type { Insights, PlatformScore, Wine, WineType } from "./types";

/** Converts any platform score to a 0..1 fraction of its scale. */
export function scoreFraction(p: Pick<PlatformScore, "rating" | "scale">): number | null {
  if (p.rating == null || !Number.isFinite(p.rating) || !p.scale || p.scale <= 0) return null;
  // 100-point critic scales rarely go below 80; stretch 80..100 so bars stay readable.
  if (p.scale === 100) return clamp((p.rating - 80) / 20, 0, 1);
  return clamp(p.rating / p.scale, 0, 1);
}

export function formatScore(p: Pick<PlatformScore, "rating" | "scale">): string {
  if (p.rating == null) return "-";
  const r = p.scale === 100 ? Math.round(p.rating) : Math.round(p.rating * 10) / 10;
  return p.scale === 100 ? `${r}점` : `${r.toFixed(1)} / ${p.scale}`;
}

export function formatCount(n: number | null): string | null {
  if (n == null || !Number.isFinite(n)) return null;
  if (n >= 10000) return `${Math.round(n / 1000) / 10}만 명`;
  if (n >= 1000) return `${(n / 1000).toFixed(1).replace(/\.0$/, "")}천 명`;
  return `${n}명`;
}

export function clamp(n: number, min: number, max: number) {
  return Math.min(max, Math.max(min, n));
}

/** Snaps a raw 0..5 value to half steps; 0 means "not rated". */
export function snapRating(raw: number): number {
  return clamp(Math.round(raw * 2) / 2, 0, 5);
}

export function averageRating(w: Pick<Wine, "ratings">): number | null {
  const vals = Object.values(w.ratings).filter((v): v is number => typeof v === "number" && v > 0);
  if (!vals.length) return null;
  return Math.round((vals.reduce((a, b) => a + b, 0) / vals.length) * 10) / 10;
}

/** Pulls the vintage year out of a free-form query like "Opus One 2018". */
export function splitVintage(q: string): { name: string; vintage?: string } {
  const m = q.match(/\b(19[5-9]\d|20[0-4]\d)\b/);
  if (!m) return { name: q.trim() };
  return { name: q.replace(m[0], "").replace(/\s{2,}/g, " ").trim(), vintage: m[0] };
}

/** Fills empty wine fields from fetched insights without overwriting what the couple typed. */
export function mergeInsights(w: Wine, ins: Insights): Wine {
  return {
    ...w,
    insights: ins,
    insightsAt: Date.now(),
    updatedAt: Date.now(),
    producer: w.producer || ins.producer || undefined,
    country: w.country || ins.country || undefined,
    region: w.region || ins.region || undefined,
    grapes: w.grapes?.length ? w.grapes : ins.grapes,
    imageUrl: (w.imageGuess || !w.imageUrl) && ins.imageUrl ? ins.imageUrl : w.imageUrl,
    imageGuess: (w.imageGuess || !w.imageUrl) && ins.imageUrl ? false : w.imageGuess,
    type: w.type === "other" && ins.type ? (ins.type as WineType) : w.type,
  };
}

export function guessType(text: string): WineType {
  const t = text.toLowerCase();
  if (/champagne|crémant|cremant|prosecco|cava|spumante|sparkling|brut|스파클링|샴페인/.test(t)) return "sparkling";
  if (/ros[ée]|로제/.test(t)) return "rose";
  if (/sauternes|tokaji|ice ?wine|port|late harvest|디저트|아이스와인/.test(t)) return "dessert";
  if (/blanc|chardonnay|riesling|sauvignon blanc|pinot gri|white|화이트|chablis|albari/.test(t)) return "white";
  if (/rouge|cabernet|merlot|pinot noir|syrah|shiraz|malbec|tempranillo|sangiovese|nebbiolo|barolo|rioja|chianti|red|레드|bordeaux|zinfandel/.test(t)) return "red";
  return "other";
}

export function newId() {
  return typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
}

/** Returns the wine with changes applied and its edit time bumped. */
export function touch(w: Wine, p: Partial<Wine>): Wine {
  return { ...w, ...p, updatedAt: Date.now() };
}
