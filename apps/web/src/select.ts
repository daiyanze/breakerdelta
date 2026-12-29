import type { ReadQueries, Settings } from "@bd/contracts";
import { createFixtureReadQueries, DEFAULT_FIXTURE_SET, isFixtureSetName } from "@bd/fixtures";
import type { Clock, Database, DeskActions, DeskMail, ShareCards, Subscriptions } from "@bd/ports";
import { createDatabaseLayer } from "@bd/queries";
import { createRateLimiter, type EdgeRateLimit } from "./core/api.ts";
import { type PageCache, stampOf } from "./core/cache.ts";
import { type Connection, createSite, type DeskVars } from "./core/site.ts";

export interface SiteVars extends DeskVars {
  READ_SOURCE?: string | undefined;
  FIXTURE_SET?: string | undefined;
  MODEL_DRIVER?: string | undefined;
  RATE_LIMITER?: EdgeRateLimit | undefined;
}

const limiter = createRateLimiter(() => Date.now());

export interface SiteData {
  db: () => Database | null;
  clock: Clock;
  log?: (line: string) => void;
}

class ReadFailure extends Error {
  override readonly cause: unknown;
  constructor(cause: unknown) {
    super("cannot read the database");
    this.cause = cause;
  }
}

const isReadFailure = (err: unknown) => err instanceof ReadFailure;

const failed = (err: unknown): never => {
  throw new ReadFailure(err);
};

function guarded(queries: ReadQueries): ReadQueries {
  const out: Record<string, unknown> = {};
  for (const [name, fn] of Object.entries(queries) as [string, (...a: unknown[]) => unknown][]) {
    out[name] = (...args: unknown[]) => {
      try {
        return Promise.resolve(fn(...args)).catch(failed);
      } catch (err) {
        return Promise.reject(new ReadFailure(err));
      }
    };
  }
  return out as unknown as ReadQueries;
}

export function describeReadError(err: unknown): string {
  const inner = err instanceof Error && err.cause instanceof Error ? err.cause : err;
  const name = inner instanceof Error ? inner.name : typeof inner;
  const code = (inner as { code?: unknown } | null)?.code;
  return `${name} ${typeof code === "string" && /^[A-Z0-9_]+$/.test(code) ? code : "no code"}`;
}

const cannotRead = () =>
  new Response("The site cannot read its database right now.\n", {
    status: 500,
    headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store" },
  });

export interface Pipeline {
  cards: ShareCards | null;
  desk: DeskActions | null;
  deskMail?: DeskMail | null;
  subscriptions?: Subscriptions | null;
}

export interface SharedCache {
  forward?: (url: URL) => Promise<Response>;
  shared?: boolean;
}

export async function handle(
  request: Request,
  vars: SiteVars,
  data?: SiteData,
  pipeline: Pipeline = { cards: null, desk: null },
  cache: PageCache | null = null,
  connection: Connection = { address: null },
  sharedCache: SharedCache = {},
): Promise<Response> {
  const { cards } = pipeline;
  const subscriptions = pipeline.subscriptions ?? null;
  const desk = { vars, actions: pipeline.desk, mail: pipeline.deskMail ?? null };
  const api = { limiter, edge: vars.RATE_LIMITER ?? null };
  if (vars.READ_SOURCE === "fixtures") {
    const set = new URL(request.url).searchParams.get("set") ?? vars.FIXTURE_SET;
    const name = set ?? DEFAULT_FIXTURE_SET;
    if (!isFixtureSetName(name)) return new Response("unknown fixture set", { status: 404 });
    return createSite(() => createFixtureReadQueries(name), {
      cards,
      fixtures: true,
      desk,
      subscriptions,
      api,
      cache,
      cacheScope: () => Promise.resolve(`fixtures ${name}`),
      ...sharedCache,
    }).fetch(request, connection);
  }
  if (data === undefined) {
    return createSite(() => null, { cards, desk, subscriptions, api }).fetch(request, connection);
  }
  const layer = () => {
    let db: Database | null;
    try {
      db = data.db();
    } catch (err) {
      throw new ReadFailure(err);
    }
    if (db === null) return null;
    const made = createDatabaseLayer({
      db,
      clock: data.clock,
      writerOutsideSettings: (vars.MODEL_DRIVER ?? "") !== "",
    });
    settings = made.settings;
    return guarded(made.queries);
  };
  let settings: (() => Promise<Settings>) | null = null;
  const cacheScope = async () => {
    const read = settings === null ? "none" : JSON.stringify(await settings().catch(failed));
    return `db ${await stampOf(read)}`;
  };
  try {
    return await createSite(layer, {
      cards,
      passes: isReadFailure,
      desk,
      subscriptions,
      api,
      cache,
      cacheScope,
      ...sharedCache,
    }).fetch(request, connection);
  } catch (err) {
    if (!(err instanceof ReadFailure)) throw err;
    (data.log ?? console.error)(`[site] cannot read the database: ${describeReadError(err.cause)}`);
    return cannotRead();
  }
}
