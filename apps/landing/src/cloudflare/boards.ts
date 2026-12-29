import { type Edition, EditionSchema } from "@bd/contracts";
import type { Beat } from "../core/beats.ts";
import { type BoardCache, type BoardReader, createBoardReader } from "../core/live.ts";

export type SiteBindings = Readonly<Record<string, Fetcher | undefined>>;

const keyOf = (slug: string) => `https://landing-board.invalid/${encodeURIComponent(slug)}`;

export function edgeBoardCache(open: () => Promise<Cache>): BoardCache {
  return {
    async get(slug) {
      const hit = await (await open()).match(keyOf(slug));
      if (hit === undefined) return undefined;
      const kept: unknown = await hit.json();
      if (kept === null) return null;
      const parsed = EditionSchema.safeParse(kept);
      return parsed.success ? (parsed.data as Edition) : undefined;
    },
    async put(slug, board, ttlMs) {
      await (await open()).put(
        keyOf(slug),
        Response.json(board, {
          headers: { "cache-control": `public, max-age=${Math.floor(ttlMs / 1000)}` },
        }),
      );
    },
  };
}

export function cloudflareBoards(env: SiteBindings, open: () => Promise<Cache>): BoardReader {
  return createBoardReader({
    reach: (beat: Beat) => {
      const site = env[beat.bindings.site];
      return site === undefined ? null : (request) => site.fetch(request);
    },
    cache: edgeBoardCache(open),
    log: (line) => console.log(line),
  });
}
