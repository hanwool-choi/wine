import Anthropic from "@anthropic-ai/sdk";
import { z } from "zod";
import { BUDGETS, PURPOSES, STORES } from "@/lib/recommend";
import type { Recommendation } from "@/lib/types";
import { claudeConfigured, InsightError, recommendWines } from "@/server/claude";
import { authorized, cachedRecommendation, saveRecommendation } from "@/server/store";

export const maxDuration = 120;

const list = z.array(z.string().max(160)).max(10);
const Body = z.object({
  store: z.enum(STORES),
  budget: z.enum(BUDGETS),
  purpose: z.enum(PURPOSES),
  taste: z.object({ liked: list, disliked: list, notes: list }).optional(),
  refresh: z.boolean().optional(),
});

async function keyOf(input: unknown) {
  const bytes = new TextEncoder().encode(JSON.stringify(input));
  const hash = await crypto.subtle.digest("SHA-256", bytes);
  return [...new Uint8Array(hash)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export async function POST(req: Request) {
  if (!authorized(req)) return Response.json({ error: "암호가 맞지 않아요." }, { status: 401 });
  if (!claudeConfigured()) {
    return Response.json({ error: "추천을 받으려면 서버에 ANTHROPIC_API_KEY를 설정해 주세요.", code: "no_key" }, { status: 503 });
  }
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "매장, 예산, 목적을 골라 주세요." }, { status: 400 });
  const { refresh, ...input } = parsed.data;

  const key = await keyOf(input);
  if (!refresh) {
    const hit = await cachedRecommendation<Omit<Recommendation, "at">>(key);
    if (hit) return Response.json({ recommendation: { ...hit.data, at: hit.at }, cached: true });
  }

  try {
    const rec = await recommendWines(input);
    await saveRecommendation(key, rec);
    return Response.json({ recommendation: { ...rec, at: Date.now() } satisfies Recommendation });
  } catch (e) {
    if (e instanceof InsightError) return Response.json({ error: e.message }, { status: e.status });
    if (e instanceof Anthropic.RateLimitError) return Response.json({ error: "요청이 많아요. 잠시 후 다시 시도해 주세요." }, { status: 429 });
    if (e instanceof Anthropic.AuthenticationError) return Response.json({ error: "서버의 API 키가 올바르지 않아요." }, { status: 503 });
    if (e instanceof Anthropic.APIError) return Response.json({ error: "추천을 불러오지 못했어요. 다시 시도해 주세요." }, { status: 502 });
    throw e;
  }
}
