export type WineType = "red" | "white" | "rose" | "sparkling" | "dessert" | "other";

export const WINE_TYPES: { id: WineType; label: string }[] = [
  { id: "red", label: "레드" },
  { id: "white", label: "화이트" },
  { id: "rose", label: "로제" },
  { id: "sparkling", label: "스파클링" },
  { id: "dessert", label: "디저트" },
  { id: "other", label: "기타" },
];

export type Person = "a" | "b";

export interface PlatformScore {
  name: string;
  rating: number | null;
  scale: number;
  count: number | null;
  url: string | null;
}

export interface Taste {
  body: number | null;
  tannin: number | null;
  sweetness: number | null;
  acidity: number | null;
}

export interface FlavorGroup {
  group: string;
  notes: string[];
}

export interface ReviewSnippet {
  source: string;
  text: string;
  rating: string | null;
  url: string | null;
}

export interface Insights {
  summary: string;
  type: WineType | null;
  producer: string | null;
  country: string | null;
  region: string | null;
  grapes: string[];
  abv: string | null;
  priceRange: string | null;
  imageUrl: string | null;
  platforms: PlatformScore[];
  taste: Taste;
  flavors: FlavorGroup[];
  reviews: ReviewSnippet[];
  pairing: string[];
  sources: { title: string; url: string }[];
}

export interface Wine {
  id: string;
  name: string;
  producer?: string;
  vintage?: string;
  type: WineType;
  country?: string;
  region?: string;
  grapes?: string[];
  imageUrl?: string;
  /** True when imageUrl came from an encyclopedia page (estate photo), so a real bottle image may replace it. */
  imageGuess?: boolean;
  photo?: string; // data URL, label photo taken by us
  price?: string;
  ratings: Partial<Record<Person, number>>;
  notes: Partial<Record<Person, string>>;
  /** Tasting-note labels each person picked, e.g. 체리, 바닐라, or their own words. */
  tags?: Partial<Record<Person, string[]>>;
  drankAt?: string; // yyyy-mm-dd
  /** On the "to drink" list: saved from a recommendation or search, not tasted yet. */
  wish?: boolean;
  /** Why it was saved and where to get it, e.g. "이마트 · 2만 원대 · 고기와 함께". */
  wishNote?: string;
  /** The day's record: where you drank it, what you ate, where you bought it. */
  place?: string;
  food?: string;
  foodPhoto?: string; // data URL
  boughtAt?: string;
  createdAt: number;
  updatedAt: number;
  insights?: Insights;
  insightsAt?: number;
}

export interface Candidate {
  key: string;
  name: string;
  producer?: string;
  vintage?: string;
  country?: string;
  imageUrl?: string;
  description?: string;
  type?: WineType;
  region?: string;
  source: "openfoodfacts" | "wikipedia" | "web";
}

export interface Pick {
  name: string;
  producer?: string;
  type?: WineType;
  country?: string;
  region?: string;
  price?: string;
  store?: string;
  why: string;
  rating?: string;
  imageUrl?: string;
  url?: string;
}

export interface Recommendation {
  picks: Pick[];
  note?: string;
  at: number;
}
