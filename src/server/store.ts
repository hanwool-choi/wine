import { Redis } from "@upstash/redis";
import type { Wine } from "@/lib/types";

const KEY = "cellar:wines";

function redis(): Redis | null {
  const url = process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN;
  if (!url || !token) return null;
  return new Redis({ url, token });
}

export const sharedStoreEnabled = () => redis() !== null;

export async function listWines(): Promise<Wine[]> {
  const r = redis();
  if (!r) return [];
  const all = (await r.hgetall<Record<string, Wine>>(KEY)) ?? {};
  return Object.values(all);
}

export async function saveWine(w: Wine) {
  await redis()?.hset(KEY, { [w.id]: w });
}

export async function removeWine(id: string) {
  await redis()?.hdel(KEY, id);
}

/** Optional shared passcode so only the two of you can read and write. */
export function authorized(req: Request) {
  const code = process.env.CELLAR_PASSCODE;
  if (!code) return true;
  return req.headers.get("x-cellar-passcode") === code;
}
