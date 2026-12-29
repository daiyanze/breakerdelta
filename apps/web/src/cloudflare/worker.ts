import { WorkerEntrypoint } from "cloudflare:workers";
import { d1Database } from "@bd/db/d1";
import type {
  DeskActions,
  DeskMail,
  PurgeRequest,
  PurgeResult,
  ShareCards,
  SiteCache,
  Subscriptions,
} from "@bd/ports";
import { BOARD_TAG, createPageCache, topicTag } from "../core/cache.ts";
import { purgeCaches } from "../core/purge.ts";
import { handle, type SharedCache, type SiteVars } from "../select.ts";

export interface Env extends SiteVars {
  DB?: D1Database;
  CARDS?: ShareCards;
  DESK?: DeskActions & DeskMail;
  SUBSCRIPTIONS?: Subscriptions;
}

const cache = createPageCache();

interface CachedPages {
  fetch(request: Request): Promise<Response>;
  purge(request: PurgeRequest): Promise<void>;
}

function pagesOf(ctx: ExecutionContext | undefined, origin?: string): CachedPages | null {
  const exports = ctx?.exports as unknown as Record<string, unknown> | undefined;
  const pages = exports?.PagesEntrypoint as
    | (CachedPages & ((options: { props: { origin: string } }) => CachedPages))
    | undefined;
  if (pages === undefined) return null;
  return origin === undefined ? pages : pages({ props: { origin } });
}

function tagsOf(request: PurgeRequest): string[] {
  return [BOARD_TAG, ...request.topicIds.map(topicTag)];
}

export class PagesEntrypoint extends WorkerEntrypoint<Env> {
  override fetch(request: Request): Promise<Response> {
    const env = this.env;
    const db = env.DB;
    const data =
      db === undefined ? undefined : { db: () => d1Database(db), clock: { now: Date.now } };
    return handle(
      request,
      env,
      data,
      { cards: env.CARDS ?? null, desk: null, subscriptions: null },
      null,
      { address: null },
      { shared: true },
    );
  }

  async purge(request: PurgeRequest): Promise<void> {
    const shared = this.ctx.cache;
    if (shared === undefined) return;
    const result = await shared.purge({ tags: tagsOf(request) });
    if (!result.success) {
      const codes = result.errors.map((e) => e.code).join(",");
      throw new Error(`Workers Cache refused the purge${codes === "" ? "" : ` (${codes})`}`);
    }
  }
}

export class SiteCacheEntrypoint extends WorkerEntrypoint<Env> implements SiteCache {
  async purge(request: PurgeRequest): Promise<PurgeResult> {
    const result = await purgeCaches(cache, request);
    try {
      await pagesOf(this.ctx)?.purge(request);
    } catch (error) {
      console.error(
        `[site] shared cache purge failed: ${error instanceof Error ? error.name : "error"}`,
      );
      throw error;
    }
    return result;
  }
}

export default {
  fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    const db = env.DB;
    const data =
      db === undefined ? undefined : { db: () => d1Database(db), clock: { now: Date.now } };
    const sharedCache: SharedCache =
      pagesOf(ctx) === null
        ? {}
        : {
            forward: (url) => {
              const pages = pagesOf(ctx, url.origin);
              if (pages === null) return Promise.reject(new Error("no PagesEntrypoint"));
              return pages.fetch(
                new Request(url, {
                  headers: { "sec-fetch-site": "same-origin" },
                  redirect: "manual",
                }),
              );
            },
          };
    return handle(
      request,
      env,
      data,
      {
        cards: env.CARDS ?? null,
        desk: env.DESK ?? null,
        deskMail: env.DESK ?? null,
        subscriptions: env.SUBSCRIPTIONS ?? null,
      },
      cache,
      { address: null },
      sharedCache,
    );
  },
} satisfies ExportedHandler<Env>;
