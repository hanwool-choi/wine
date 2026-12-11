import { searchWines } from "@/server/search";

export async function GET(req: Request) {
  const q = new URL(req.url).searchParams.get("q")?.trim() ?? "";
  if (q.length > 120) return Response.json({ results: [] });
  const results = await searchWines(q);
  return Response.json({ results });
}
