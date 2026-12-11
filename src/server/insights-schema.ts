import { z } from "zod";

const n = z.number().nullable();

export const InsightsSchema = z.object({
  summary: z.string().describe("2-3 sentence Korean summary of how this wine is generally described"),
  type: z.enum(["red", "white", "rose", "sparkling", "dessert", "other"]).nullable(),
  producer: z.string().nullable(),
  country: z.string().nullable().describe("Korean country name, e.g. 프랑스"),
  region: z.string().nullable(),
  grapes: z.array(z.string()),
  abv: z.string().nullable(),
  priceRange: z.string().nullable().describe("typical retail price range, with currency"),
  imageUrl: z
    .string()
    .nullable()
    .describe("direct https URL of a bottle or label image (.jpg/.png/.webp) seen in sources; null if unsure"),
  platforms: z.array(
    z.object({
      name: z.string().describe("e.g. Vivino, Wine-Searcher, CellarTracker, Wine Spectator, James Suckling"),
      rating: n,
      scale: z.number().describe("5 for user-rating apps, 100 for critics"),
      count: n.describe("number of ratings if shown"),
      url: z.string().nullable(),
    }),
  ),
  taste: z.object({
    body: n.describe("1 light .. 5 bold"),
    tannin: n.describe("1 smooth .. 5 tannic"),
    sweetness: n.describe("1 dry .. 5 sweet"),
    acidity: n.describe("1 soft .. 5 acidic"),
  }),
  flavors: z.array(z.object({ group: z.string().describe("Korean group, e.g. 붉은 과실, 오크, 향신료"), notes: z.array(z.string()) })),
  reviews: z.array(
    z.object({
      source: z.string(),
      text: z.string().describe("short Korean paraphrase (max ~140 chars), not a verbatim copy"),
      rating: z.string().nullable(),
      url: z.string().nullable(),
    }),
  ),
  pairing: z.array(z.string()).describe("Korean food pairing suggestions"),
  sources: z.array(z.object({ title: z.string(), url: z.string() })),
});

export const LabelSchema = z.object({
  found: z.boolean(),
  name: z.string().nullable(),
  producer: z.string().nullable(),
  vintage: z.string().nullable(),
  type: z.enum(["red", "white", "rose", "sparkling", "dessert", "other"]).nullable(),
  country: z.string().nullable(),
  region: z.string().nullable(),
});

export const WebFindSchema = z.object({
  wines: z
    .array(
      z.object({
        name: z.string().describe("wine name without producer and vintage, original spelling, e.g. Alpha Cabernet Sauvignon"),
        producer: z.string().nullable().describe("producer / winery, e.g. Montes"),
        vintage: z.string().nullable().describe("4-digit vintage only if the user asked for one"),
        type: z.enum(["red", "white", "rose", "sparkling", "dessert", "other"]).nullable(),
        country: z.string().nullable().describe("Korean country name, e.g. 칠레"),
        region: z.string().nullable(),
        imageUrl: z
          .string()
          .nullable()
          .describe("direct https URL of a bottle image (.jpg/.png/.webp) actually seen in results; null if unsure"),
        note: z.string().nullable().describe("very short Korean description, e.g. 칠레 콜차과 카베르네 소비뇽"),
      }),
    )
    .describe("up to 6 distinct real wines that best match the query, best match first"),
});

export const RecommendSchema = z.object({
  picks: z
    .array(
      z.object({
        name: z.string().describe("wine name without producer, original spelling"),
        producer: z.string().nullable(),
        type: z.enum(["red", "white", "rose", "sparkling", "dessert", "other"]).nullable(),
        country: z.string().nullable().describe("Korean country name"),
        region: z.string().nullable(),
        price: z.string().nullable().describe("price seen at that store in KRW, e.g. 19,900원; null if not seen"),
        store: z.string().nullable().describe("where it was seen on sale, e.g. 이마트, 이마트24, GS25"),
        why: z.string().describe("1-2 short Korean sentences: why it suits the purpose (and taste, if given)"),
        rating: z.string().nullable().describe("a rating actually seen, e.g. Vivino 3.9"),
        imageUrl: z.string().nullable().describe("direct https bottle image URL seen in results; null if unsure"),
        url: z.string().nullable().describe("https page where the price or listing was seen"),
      }),
    )
    .describe("5-8 wines, best first"),
  note: z.string().nullable().describe("one short Korean caveat, e.g. that prices and stock differ by branch"),
});
