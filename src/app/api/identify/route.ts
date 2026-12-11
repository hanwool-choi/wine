import Anthropic from "@anthropic-ai/sdk";
import { claudeConfigured, identifyLabel, InsightError } from "@/server/claude";
import { authorized } from "@/server/store";

export const maxDuration = 60;

const TYPES = ["image/jpeg", "image/png", "image/webp"] as const;

export async function POST(req: Request) {
  if (!authorized(req)) return Response.json({ error: "암호가 맞지 않아요." }, { status: 401 });
  if (!claudeConfigured()) return Response.json({ error: "라벨 인식은 ANTHROPIC_API_KEY가 있어야 쓸 수 있어요.", code: "no_key" }, { status: 503 });

  const body = (await req.json().catch(() => null)) as { image?: string } | null;
  const m = body?.image?.match(/^data:(image\/(?:jpeg|png|webp));base64,(.+)$/);
  if (!m || !TYPES.includes(m[1] as (typeof TYPES)[number])) return Response.json({ error: "사진 형식을 읽을 수 없어요." }, { status: 400 });
  if (m[2].length > 6_000_000) return Response.json({ error: "사진이 너무 커요." }, { status: 413 });

  try {
    const label = await identifyLabel(m[2], m[1] as (typeof TYPES)[number]);
    return Response.json({ label });
  } catch (e) {
    if (e instanceof InsightError) return Response.json({ error: e.message }, { status: e.status });
    if (e instanceof Anthropic.APIError) return Response.json({ error: "라벨을 읽지 못했어요." }, { status: 502 });
    throw e;
  }
}
