import { readOnlyContent } from "@bd/db/bun";
import type {
  DeskActions,
  DeskMail,
  PurgeRequest,
  PurgeResult,
  ShareCards,
  SiteCache,
  Subscriptions,
} from "@bd/ports";
import { createPageCache } from "../core/cache.ts";
import { purgeCaches } from "../core/purge.ts";
import { withBaseline } from "../core/site.ts";
import { handle, type SiteVars } from "../select.ts";
import { clientServer } from "./client.ts";
import { serveFont } from "./fonts.ts";
import { serveIcon } from "./icons.ts";

export interface LocalSiteOptions {
  port: number;
  hostname?: string;
  vars: SiteVars;
  dataDir?: string;
  cards?: ShareCards;
  desk?: DeskActions;
  deskMail?: DeskMail;
  subscriptions?: Subscriptions;
  log?: (line: string) => void;
}

export interface LocalSite extends SiteCache {
  url: string;
  stop(): Promise<void>;
}

export function startSite(options: LocalSiteOptions): LocalSite {
  const log = options.log ?? ((line: string) => console.log(line));
  const client = clientServer();
  const cache = createPageCache();
  const content = options.dataDir === undefined ? null : readOnlyContent(options.dataDir);
  const data =
    content === null ? undefined : { db: () => content.open(), clock: { now: Date.now }, log };
  const server = Bun.serve({
    port: options.port,
    hostname: options.hostname ?? "127.0.0.1",
    fetch: async (request, server) => {
      const file = client.serve(request) ?? serveFont(request) ?? serveIcon(request);
      if (file !== null) return withBaseline(await file);
      return handle(
        request,
        options.vars,
        data,
        {
          cards: options.cards ?? null,
          desk: options.desk ?? null,
          deskMail: options.deskMail ?? null,
          subscriptions: options.subscriptions ?? null,
        },
        cache,
        { address: server.requestIP(request)?.address ?? null },
      );
    },
  });
  return {
    url: `http://${server.hostname}:${server.port}`,
    async purge(request: PurgeRequest): Promise<PurgeResult> {
      const result = await purgeCaches(cache, request);
      log(
        `[site] purge ${request.slot}: ${request.topicIds.length} topics, ${result.purged} dropped`,
      );
      return result;
    },
    async stop() {
      await server.stop();
      content?.close();
    },
  };
}
