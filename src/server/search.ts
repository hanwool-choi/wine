import type { Candidate } from "@/lib/types";
import { splitVintage } from "@/lib/wine-utils";

const UA = "OurCellar/1.0 (private wine journal)";

async function getJson<T>(url: string, ms = 4500): Promise<T | null> {
  try {
    const res = await fetch(url, { headers: { "user-agent": UA, accept: "application/json" }, signal: AbortSignal.timeout(ms) });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

interface OffHit {
  code?: string;
  product_name?: string;
  brands?: string | string[];
  image_front_url?: string;
  image_url?: string;
  countries?: string;
}

/** Open Food Facts lists many bottled wines with label photos (open data, ODbL). */
async function searchOpenFoodFacts(q: string): Promise<Candidate[]> {
  const params = new URLSearchParams({
    q: `${q} categories_tags:"en:wines"`,
    page_size: "8",
    fields: "code,product_name,brands,image_front_url,image_url,countries",
  });
  const data = await getJson<{ hits?: OffHit[] }>(`https://search.openfoodfacts.org/search?${params}`);
  return (data?.hits ?? [])
    .filter((h) => h.product_name)
    .map((h) => {
      const brand = Array.isArray(h.brands) ? h.brands[0] : h.brands?.split(",")[0];
      const { vintage } = splitVintage(h.product_name!);
      return {
        key: `off:${h.code ?? h.product_name}`,
        name: h.product_name!.trim(),
        producer: brand?.trim() || undefined,
        vintage,
        imageUrl: h.image_front_url || h.image_url || undefined,
        country: h.countries?.split(",")[0]?.trim() || undefined,
        source: "openfoodfacts" as const,
      };
    });
}

interface WikiPage {
  pageid: number;
  title: string;
  index?: number;
  description?: string;
  thumbnail?: { source: string };
}

/** Wikipedia covers well-known estates and labels and usually has a bottle or estate image. */
async function searchWikipedia(q: string, lang: "en" | "ko"): Promise<Candidate[]> {
  const params = new URLSearchParams({
    action: "query",
    format: "json",
    formatversion: "2",
    generator: "search",
    gsrsearch: lang === "ko" ? `${q} 와인` : `${q} wine`,
    gsrlimit: "5",
    prop: "pageimages|description",
    piprop: "thumbnail",
    pithumbsize: "480",
    origin: "*",
  });
  const data = await getJson<{ query?: { pages?: WikiPage[] } }>(`https://${lang}.wikipedia.org/w/api.php?${params}`);
  const wineish = /wine|winery|vineyard|château|chateau|domaine|estate|와인|와이너리|포도/i;
  return (data?.query?.pages ?? [])
    .sort((a, b) => (a.index ?? 0) - (b.index ?? 0))
    .filter((p) => wineish.test(`${p.title} ${p.description ?? ""}`))
    .map((p) => ({
      key: `wiki:${lang}:${p.pageid}`,
      name: p.title,
      description: p.description,
      imageUrl: p.thumbnail?.source,
      source: "wikipedia" as const,
    }));
}

export async function searchWines(query: string): Promise<Candidate[]> {
  const q = splitVintage(query).name;
  if (q.length < 2) return [];
  const isKorean = /[가-힣]/.test(q);
  const settled = await Promise.all([
    searchOpenFoodFacts(q),
    searchWikipedia(q, isKorean ? "ko" : "en"),
  ]);
  const seen = new Set<string>();
  // Image-bearing results first: picking a bottle you recognise is the fastest path on a phone.
  return settled
    .flat()
    .filter((c) => {
      const k = c.name.toLowerCase();
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    })
    .sort((a, b) => Number(Boolean(b.imageUrl)) - Number(Boolean(a.imageUrl)))
    .slice(0, 10);
}
