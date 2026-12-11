import type { Pick, Wine } from "./types";
import { averageRating, guessType, newId } from "./wine-utils";

export const STORES = ["이마트", "이마트 트레이더스", "코스트코", "롯데마트", "홈플러스", "GS SHOP", "편의점", "와인샵"] as const;
export const BUDGETS = ["1만 원 이하", "1~3만 원", "3~5만 원", "5~10만 원", "10만 원 이상"] as const;
export const PURPOSES = ["데일리", "고기와 함께", "회·해산물", "치킨·피자", "집들이", "기념일", "선물", "파티"] as const;

export type Store = (typeof STORES)[number];
export type Budget = (typeof BUDGETS)[number];
export type Purpose = (typeof PURPOSES)[number];

export interface TasteProfile {
  liked: string[];
  disliked: string[];
  notes: string[];
}

const describe = (w: Wine) =>
  [w.producer, w.name, w.vintage].filter(Boolean).join(" ") +
  ([w.type, w.country, w.grapes?.slice(0, 2).join("/")].filter(Boolean).length
    ? ` (${[w.country, w.grapes?.slice(0, 2).join("/")].filter(Boolean).join(", ")})`
    : "");

/** Summarises what the two of you liked and didn't, for taste-aware recommendations. */
export function tasteProfile(wines: Wine[]): TasteProfile {
  const rated = wines
    .filter((w) => !w.wish)
    .map((w) => ({ w, avg: averageRating(w) }))
    .filter((x): x is { w: Wine; avg: number } => x.avg != null);
  const liked = rated.filter((x) => x.avg >= 4).sort((a, b) => b.avg - a.avg).slice(0, 8).map((x) => describe(x.w));
  const disliked = rated.filter((x) => x.avg <= 2.5).sort((a, b) => a.avg - b.avg).slice(0, 5).map((x) => describe(x.w));
  const counts = new Map<string, number>();
  for (const { w } of rated) for (const t of [...(w.tags?.a ?? []), ...(w.tags?.b ?? [])]) counts.set(t, (counts.get(t) ?? 0) + 1);
  const notes = [...counts].sort((a, b) => b[1] - a[1]).slice(0, 8).map(([t]) => t);
  return { liked, disliked, notes };
}

export const hasTaste = (p: TasteProfile) => p.liked.length + p.disliked.length > 0;

/** A recommended bottle saved to the to-drink list, remembering where and why. */
export function wishFromPick(p: Pick, store: string, purpose: string): Wine {
  const now = Date.now();
  return {
    id: newId(),
    name: p.name,
    producer: p.producer,
    type: p.type ?? guessType(p.name),
    country: p.country,
    region: p.region,
    imageUrl: p.imageUrl,
    imageGuess: true,
    price: p.price,
    wish: true,
    wishNote: [p.store ?? store, p.price, purpose].filter(Boolean).join(" · "),
    ratings: {},
    notes: {},
    createdAt: now,
    updatedAt: now,
  };
}
