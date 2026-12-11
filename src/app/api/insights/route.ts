import Anthropic from "@anthropic-ai/sdk";
import { claudeConfigured, InsightError, researchWine } from "@/server/claude";
import { authorized } from "@/server/store";

export const maxDuration = 120;

export async function POST(req: Request) {
  if (!authorized(req)) return Response.json({ error: "암호가 맞지 않아요." }, { status: 401 });
  if (!claudeConfigured()) {
    return Response.json({ error: "외부 평가를 불러오려면 서버에 ANTHROPIC_API_KEY를 설정해 주세요.", code: "no_key" }, { status: 503 });
  }
  const body = (await req.json().catch(() => null)) as { name?: string; producer?: string; vintage?: string } | null;
  const name = body?.name?.trim();
  if (!name) return Response.json({ error: "와인 이름이 필요해요." }, { status: 400 });

  try {
    const insights = await researchWine({
      name: name.slice(0, 120),
      producer: body?.producer?.slice(0, 80),
      vintage: body?.vintage?.slice(0, 4),
    });
    return Response.json({ insights });
  } catch (e) {
    if (e instanceof InsightError) return Response.json({ error: e.message }, { status: e.status });
    if (e instanceof Anthropic.RateLimitError) return Response.json({ error: "요청이 많아요. 잠시 후 다시 시도해 주세요." }, { status: 429 });
    if (e instanceof Anthropic.AuthenticationError) return Response.json({ error: "서버의 API 키가 올바르지 않아요." }, { status: 503 });
    if (e instanceof Anthropic.APIError) return Response.json({ error: "외부 평가를 불러오지 못했어요." }, { status: 502 });
    throw e;
  }
}
