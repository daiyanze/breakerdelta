import type { PurgeRequest } from "@bd/ports";

export async function stampOf(value: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return [...new Uint8Array(digest).slice(0, 12)]
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export const BOARD_TAG = "board";

export function topicTag(topicId: string): string {
  return `topic-${topicId}`;
}

interface Entry {
  body: string;
  headers: [string, string][];
  tags: readonly string[];
  storedAt: number;
}

export interface PageCache {
  get(key: string, maxAgeMs: number): Response | null;
  put(key: string, response: Response, maxAgeMs: number): Promise<Response>;
  purge(request: PurgeRequest): number;
}

function tagsOf(response: Response): string[] {
  const header = response.headers.get("cache-tag");
  if (header === null) return [];
  return header
    .split(",")
    .map((t) => t.trim())
    .filter((t) => t !== "");
}

export function createPageCache(now: () => number = () => Date.now()): PageCache {
  const entries = new Map<string, Entry>();
  const sweep = (maxAgeMs: number) => {
    const t = now();
    for (const [key, entry] of entries) {
      if (t - entry.storedAt >= maxAgeMs) entries.delete(key);
    }
  };
  return {
    get(key, maxAgeMs) {
      const entry = entries.get(key);
      if (entry === undefined) return null;
      if (now() - entry.storedAt >= maxAgeMs) {
        entries.delete(key);
        return null;
      }
      return new Response(entry.body, { status: 200, headers: entry.headers });
    },
    async put(key, response, maxAgeMs) {
      if (response.status !== 200 || maxAgeMs <= 0) return response;
      const body = await response.text();
      const headers = [...response.headers.entries()];
      sweep(maxAgeMs);
      entries.set(key, { body, headers, tags: tagsOf(response), storedAt: now() });
      return new Response(body, { status: 200, headers });
    },
    purge(request) {
      const dropped = new Set([BOARD_TAG, ...request.topicIds.map(topicTag)]);
      let purged = 0;
      for (const [key, entry] of entries) {
        if (entry.tags.some((t) => dropped.has(t))) {
          entries.delete(key);
          purged++;
        }
      }
      return purged;
    },
  };
}
