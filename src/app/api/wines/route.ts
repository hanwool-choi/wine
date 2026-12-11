import type { Wine } from "@/lib/types";
import { authorized, listWines, removeWine, saveWine, sharedStoreEnabled } from "@/server/store";

export async function GET(req: Request) {
  if (!(await sharedStoreEnabled())) return Response.json({ shared: false, wines: [], deleted: [] });
  if (!authorized(req)) return Response.json({ shared: true, error: "locked" }, { status: 401 });
  return Response.json({ shared: true, ...(await listWines()) });
}

export async function PUT(req: Request) {
  if (!(await sharedStoreEnabled())) return Response.json({ error: "storage is not connected" }, { status: 404 });
  if (!authorized(req)) return Response.json({ error: "locked" }, { status: 401 });
  const wine = (await req.json().catch(() => null)) as Wine | null;
  if (!wine?.id || !wine.name || typeof wine.updatedAt !== "number") return Response.json({ error: "invalid wine" }, { status: 400 });
  // D1 rows top out around 2 MB; photos are resized well below that on the phone.
  if (JSON.stringify(wine).length > 1_500_000) return Response.json({ error: "too large" }, { status: 413 });
  await saveWine(wine);
  return Response.json({ ok: true });
}

export async function DELETE(req: Request) {
  if (!(await sharedStoreEnabled())) return Response.json({ error: "storage is not connected" }, { status: 404 });
  if (!authorized(req)) return Response.json({ error: "locked" }, { status: 401 });
  const id = new URL(req.url).searchParams.get("id");
  if (!id) return Response.json({ error: "id required" }, { status: 400 });
  await removeWine(id);
  return Response.json({ ok: true });
}
