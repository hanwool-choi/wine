import { getCloudflareContext } from "@opennextjs/cloudflare";
import type { Wine } from "@/lib/types";

/** The D1 database bound as `DB` in wrangler.jsonc; null when running outside Cloudflare. */
async function db(): Promise<D1Database | null> {
  try {
    const { env } = await getCloudflareContext({ async: true });
    return (env as CloudflareEnv).DB ?? null;
  } catch {
    return null;
  }
}

export async function sharedStoreEnabled() {
  return (await db()) !== null;
}

export async function listWines(): Promise<{ wines: Wine[]; deleted: string[] }> {
  const d = await db();
  if (!d) return { wines: [], deleted: [] };
  const { results } = await d.prepare("SELECT id, data, deleted FROM wines").all<{ id: string; data: string; deleted: number }>();
  const wines: Wine[] = [];
  const deleted: string[] = [];
  for (const r of results) {
    if (r.deleted) deleted.push(r.id);
    else wines.push(JSON.parse(r.data) as Wine);
  }
  return { wines, deleted };
}

/** Last write wins per bottle, and a deleted bottle stays deleted even if an old phone re-sends it. */
export async function saveWine(w: Wine) {
  const d = await db();
  if (!d) return;
  await d
    .prepare(
      `INSERT INTO wines (id, data, updated_at, deleted) VALUES (?1, ?2, ?3, 0)
       ON CONFLICT(id) DO UPDATE SET data = excluded.data, updated_at = excluded.updated_at
       WHERE wines.deleted = 0 AND excluded.updated_at >= wines.updated_at`,
    )
    .bind(w.id, JSON.stringify(w), w.updatedAt)
    .run();
}

export async function removeWine(id: string) {
  const d = await db();
  if (!d) return;
  await d
    .prepare(
      `INSERT INTO wines (id, data, updated_at, deleted) VALUES (?1, '{}', ?2, 1)
       ON CONFLICT(id) DO UPDATE SET data = '{}', updated_at = excluded.updated_at, deleted = 1`,
    )
    .bind(id, Date.now())
    .run();
}

/** Optional shared passcode so only the two of you can read and write. */
export function authorized(req: Request) {
  const code = process.env.CELLAR_PASSCODE;
  if (!code) return true;
  return req.headers.get("x-cellar-passcode") === code;
}

const DAY = 24 * 60 * 60 * 1000;

/** A recommendation computed in the last day for the same question, if any. */
export async function cachedRecommendation<T>(key: string): Promise<{ data: T; at: number } | null> {
  const d = await db();
  if (!d) return null;
  try {
    const row = await d.prepare("SELECT data, created_at FROM rec_cache WHERE key = ?1").bind(key).first<{ data: string; created_at: number }>();
    if (!row || Date.now() - row.created_at > DAY) return null;
    return { data: JSON.parse(row.data) as T, at: row.created_at };
  } catch {
    return null; // table not migrated yet: behave as a cache miss
  }
}

export async function saveRecommendation(key: string, data: unknown) {
  const d = await db();
  if (!d) return;
  try {
    await d
      .prepare("INSERT INTO rec_cache (key, data, created_at) VALUES (?1, ?2, ?3) ON CONFLICT(key) DO UPDATE SET data = excluded.data, created_at = excluded.created_at")
      .bind(key, JSON.stringify(data), Date.now())
      .run();
  } catch {
    // Caching is best effort.
  }
}
