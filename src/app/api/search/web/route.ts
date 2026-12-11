import Anthropic from "@anthropic-ai/sdk";
import type { Candidate } from "@/lib/types";
import { claudeConfigured, findWinesOnWeb, InsightError } from "@/server/claude";
import { authorized } from "@/server/store";

export const maxDuration = 60;

export async function GET(req: Request) {
  if (!authorized(req)) return Response.json({ error: "암호가 맞지 않아요." }, { status: 401 });
  if (!claudeConfigured()) {
    return Response.json({ error: "웹 검색을 쓰려면 서버에 ANTHROPIC_API_KEY를 설정해 주세요.", code: "no_key" }, { status: 503 });
  }
  const q = new URL(req.url).searchParams.get("q")?.trim() ?? "";
  if (q.length < 2 || q.length > 120) return Response.json({ results: [] });

  try {
    const wines = await findWinesOnWeb(q);
    const results: Candidate[] = wines.map((w, i) => ({
      key: `web:${i}:${w.producer ?? ""}:${w.name}`,
      name: w.name,
      producer: w.producer ?? undefined,
      vintage: w.vintage ?? undefined,
      type: w.type ?? undefined,
      country: w.country ?? undefined,
      region: w.region ?? undefined,
      imageUrl: w.imageUrl ?? undefined,
      description: w.note ?? undefined,
      source: "web",
    }));
    return Response.json({ results });
  } catch (e) {
    if (e instanceof InsightError) return Response.json({ error: e.message }, { status: e.status });
    if (e instanceof Anthropic.RateLimitError) return Response.json({ error: "요청이 많아요. 잠시 후 다시 시도해 주세요." }, { status: 429 });
    if (e instanceof Anthropic.AuthenticationError) return Response.json({ error: "서버의 API 키가 올바르지 않아요." }, { status: 503 });
    if (e instanceof Anthropic.APIError) return Response.json({ error: "웹에서 찾지 못했어요. 다시 시도해 주세요." }, { status: 502 });
    throw e;
  }
}
