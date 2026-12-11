import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import type { z } from "zod";
import { InsightsSchema, LabelSchema, WebFindSchema } from "./insights-schema";

const MODEL = process.env.CLAUDE_MODEL || "claude-opus-5-5";

export function claudeConfigured() {
  return Boolean(process.env.ANTHROPIC_API_KEY || process.env.ANTHROPIC_AUTH_TOKEN);
}

let client: Anthropic | null = null;
function getClient() {
  client ??= new Anthropic();
  return client;
}

export class InsightError extends Error {
  constructor(message: string, readonly status = 502) {
    super(message);
  }
}

const INSIGHT_SYSTEM = `You research wines for a Korean couple's private tasting journal.
Use web search to find what public wine platforms and critics say about the requested wine
(prefer Vivino, Wine-Searcher, CellarTracker, Wine Spectator, Wine Enthusiast, James Suckling, Decanter, the producer's own site).
Report only numbers you actually saw in search results; use null when a value was not found rather than estimating.
Match the vintage when one is given; if only other vintages are rated, say so in the summary.
Taste structure values are 1-5 and should reflect what the sources describe.
Write every human-readable field in natural Korean. Keep wine, producer and grape names in their original spelling.
Paraphrase reviews briefly; never copy long passages.`;

/** Researches a wine on the web and returns structured, source-linked insights. */
export async function researchWine(input: { name: string; producer?: string; vintage?: string }) {
  const label = [input.producer, input.name, input.vintage].filter(Boolean).join(" ");
  const messages: Anthropic.Beta.BetaMessageParam[] = [
    { role: "user", content: `와인: ${label}\n이 와인의 외부 평점, 리뷰, 향미, 테이스팅 구조를 찾아 정리해 주세요.` },
  ];

  // Server-side web search can pause a long turn; send it back to let the server continue.
  for (let i = 0; i < 4; i++) {
    const response = await getClient().beta.messages.parse({
      model: MODEL,
      max_tokens: 16000,
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      system: INSIGHT_SYSTEM,
      output_config: { effort: "medium", format: betaZodOutputFormat(InsightsSchema) },
      tools: [{ type: "web_search_20260318", name: "web_search", max_uses: 6 }],
      messages,
    });

    if (response.stop_reason === "pause_turn") {
      messages.push({ role: "assistant", content: response.content });
      continue;
    }
    if (response.stop_reason === "refusal") throw new InsightError("이 와인 정보는 불러올 수 없어요.", 422);
    if (!response.parsed_output) throw new InsightError("검색 결과를 정리하지 못했어요. 다시 시도해 주세요.");
    return sanitizeInsights(response.parsed_output);
  }
  throw new InsightError("검색이 너무 오래 걸려요. 잠시 후 다시 시도해 주세요.", 504);
}

const FIND_SYSTEM = `You help a Korean couple find the exact wine they drank so they can log it.
The query may be in Korean or English, partial, or misspelled (e.g. "몬테스 알파" means Montes Alpha).
Use web search to identify real, commercially available wines matching the query.
Return distinct bottlings (for a range like Montes Alpha, list its main wines such as Cabernet Sauvignon, Carmenere, Syrah).
Only include wines you saw in search results. Keep names in their original spelling; country and note in Korean.`;

/** Finds real wines on the web when the open databases have no match. */
export async function findWinesOnWeb(query: string) {
  const messages: Anthropic.Beta.BetaMessageParam[] = [{ role: "user", content: `검색어: ${query}` }];
  for (let i = 0; i < 3; i++) {
    const response = await getClient().beta.messages.parse({
      model: MODEL,
      max_tokens: 8000,
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      system: FIND_SYSTEM,
      output_config: { effort: "low", format: betaZodOutputFormat(WebFindSchema) },
      tools: [{ type: "web_search_20260318", name: "web_search", max_uses: 3 }],
      messages,
    });
    if (response.stop_reason === "pause_turn") {
      messages.push({ role: "assistant", content: response.content });
      continue;
    }
    if (response.stop_reason === "refusal") throw new InsightError("이 검색어로는 찾을 수 없어요.", 422);
    if (!response.parsed_output) throw new InsightError("웹 검색 결과를 정리하지 못했어요. 다시 시도해 주세요.");
    return response.parsed_output.wines.slice(0, 6).map((w) => ({ ...w, imageUrl: isHttpUrl(w.imageUrl) }));
  }
  throw new InsightError("웹 검색이 너무 오래 걸려요. 잠시 후 다시 시도해 주세요.", 504);
}

/** Reads a wine label photo and returns the identified wine. */
export async function identifyLabel(imageBase64: string, mediaType: "image/jpeg" | "image/png" | "image/webp") {
  const response = await getClient().beta.messages.parse({
    model: MODEL,
    max_tokens: 4000,
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
    output_config: { effort: "low", format: betaZodOutputFormat(LabelSchema) },
    messages: [
      {
        role: "user",
        content: [
          { type: "image", source: { type: "base64", media_type: mediaType, data: imageBase64 } },
          {
            type: "text",
            text: "Identify the wine on this label. Return the wine name without producer and vintage in `name`. Country in Korean. Set found=false if no wine label is visible.",
          },
        ],
      },
    ],
  });
  if (response.stop_reason === "refusal" || !response.parsed_output) {
    throw new InsightError("라벨을 읽지 못했어요. 이름으로 검색해 주세요.", 422);
  }
  return response.parsed_output;
}

const isHttpUrl = (u: string | null) => (u && /^https:\/\//i.test(u) ? u : null);

function sanitizeInsights(raw: z.infer<typeof InsightsSchema>) {
  const fiveScale = (v: number | null) => (v == null ? null : Math.min(5, Math.max(1, v)));
  return {
    ...raw,
    imageUrl: isHttpUrl(raw.imageUrl),
    platforms: raw.platforms
      .filter((p) => p.rating != null && p.scale > 0 && p.rating <= p.scale)
      .map((p) => ({ ...p, url: isHttpUrl(p.url) })),
    taste: {
      body: fiveScale(raw.taste.body),
      tannin: fiveScale(raw.taste.tannin),
      sweetness: fiveScale(raw.taste.sweetness),
      acidity: fiveScale(raw.taste.acidity),
    },
    reviews: raw.reviews.slice(0, 6).map((r) => ({ ...r, url: isHttpUrl(r.url) })),
    sources: raw.sources.filter((s) => isHttpUrl(s.url)).slice(0, 10),
  };
}
