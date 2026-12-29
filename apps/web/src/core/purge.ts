import type { PurgeRequest, PurgeResult } from "@bd/ports";
import type { PageCache } from "./cache.ts";

export async function purgeCaches(cache: PageCache, request: PurgeRequest): Promise<PurgeResult> {
  return { purged: cache.purge(request) };
}
