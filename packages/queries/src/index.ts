import type { ReadQueries, Settings } from "@bd/contracts";
import { archive } from "./archive.ts";
import { shareCard } from "./cards.ts";
import { type QueryContext, type QueryDeps, queryContext } from "./context.ts";
import { coverage } from "./coverage.ts";
import { edition, editionList, siteMeta } from "./editions.ts";
import { report } from "./report.ts";
import { search } from "./search.ts";
import { source, sources } from "./sources.ts";
import { topic } from "./topic.ts";
import { wavesFormed } from "./waves-formed.ts";

export type { QueryDeps, SourceFacts, SourceRow } from "./context.ts";

export function createDatabaseReadQueries(deps: QueryDeps): ReadQueries {
  return createDatabaseLayer(deps).queries;
}

export function createDatabaseLayer(deps: QueryDeps): {
  queries: ReadQueries;
  settings: () => Promise<Settings>;
} {
  const ctx = queryContext(deps);
  return { queries: readQueriesOver(ctx), settings: () => ctx.settings() };
}

function readQueriesOver(ctx: QueryContext): ReadQueries {
  let meta: ReturnType<ReadQueries["siteMeta"]> | undefined;
  let latest: ReturnType<ReadQueries["edition"]> | undefined;
  return {
    siteMeta: () => {
      meta ??= siteMeta(ctx);
      return meta;
    },
    edition: (opts) => {
      if (opts?.slot !== undefined) return edition(ctx, opts);
      latest ??= edition(ctx);
      return latest;
    },
    editionList: (opts) => editionList(ctx, opts),
    wavesFormed: (opts) => wavesFormed(ctx, opts),
    topic: (slug) => topic(ctx, slug),
    sources: () => sources(ctx),
    source: (groupId) => source(ctx, groupId),
    search: (query) => search(ctx, query),
    shareCard: (key) => shareCard(ctx, key),
    archive: (opts) => archive(ctx, opts),
    report: (opts) => report(ctx, opts),
    coverage: (opts) => coverage(ctx, opts),
  };
}
