/**
 * `bun run images`: fill in the news images of the waves on the board
 * (ADR 0031), with the pipeline's own backfill
 * (`apps/pipeline/src/core/image-backfill.ts`).
 *
 * A run collects images only as it goes, so the waves already on the board
 * have none right after `newsImages` is turned on, or after any stretch in
 * which images were not collected. This command is the remedy. It runs the
 * backfill until the whole board has been passed, in one of two ways:
 *
 * - **Through the pipeline** (the default): it calls the pipeline's
 *   `/__images`, and the pipeline fetches and writes (invariant 7), with
 *   the token that guards `/__tick` (`PROBE_TOKEN`, the same value the
 *   pipeline was given). `--url` falls back to `BD_PIPELINE_URL`.
 * - **On this machine, into D1** (`--d1`, ADR 0042): the same backfill
 *   code runs here. Pages are fetched from this machine, under the same
 *   rules and User-Agent as the pipeline's (`fetchPage`, `keepImage`,
 *   `checkImage`), and the database is the deployed one, read and written
 *   through the wrangler signed in here (`scripts/wrangler-d1.ts`). That
 *   handle writes an echo's `image_url`, `image_width` and `image_height`
 *   and nothing else. No token is needed. The one exception to the single
 *   writer (invariant 7), for the owner's machine.
 *
 * Usage:
 *   PROBE_TOKEN=<token> bun run images --url <the pipeline's address>
 *   PROBE_TOKEN=<token> bun run images            # local mode, 127.0.0.1:8787
 *   bun run images --d1                           # this machine into D1 (bd-content)
 *
 *   --limit <n>        pages per call (default: the pipeline's, `enrichPagesPerRun`)
 *   --from <n>         start at this position on the board (default 0, the tallest wave)
 *   --database <name>  with --d1: the database (default: `DB` in apps/pipeline/wrangler.jsonc)
 *   --local            with --d1: wrangler's local copy instead of the deployed database
 *   --dry-run          with --d1: fetch and check, but write nothing
 *
 * It prints positions and counts only, never a URL or fetched text
 * (invariant 6). Safe to run again: a wave that has an image is passed
 * over. Exit code 0 when the board's end was reached, 1 when a call failed,
 * 2 for a wrong invocation.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { parseArgs } from "node:util";
import {
  backfillImages,
  type ImageBackfillOutput,
} from "../apps/pipeline/src/core/image-backfill.ts";
import { drizzleOver } from "../packages/db/src/index.ts";
import { databaseName } from "./use-database.ts";
import { bunWrangler, type Wrangler, wranglerDatabase } from "./wrangler-d1.ts";

export interface Io {
  out(line: string): void;
  env: Record<string, string | undefined>;
  fetch: typeof fetch;
  /** Runs wrangler, for `--d1`. */
  wrangler: Wrangler;
  now(): number;
}

const PIPELINE = join(import.meta.dir, "..", "apps", "pipeline");

const defaultIo: Io = {
  out: (line) => console.log(line),
  env: process.env,
  fetch,
  wrangler: bunWrangler(PIPELINE),
  now: () => Date.now(),
};

/** One call of the backfill from a position: its answer, or what went wrong. */
type Call = (from: number) => Promise<ImageBackfillOutput | { error: string }>;

const LOCAL = "http://127.0.0.1:8787";
const USAGE =
  "usage: PROBE_TOKEN=<token> bun run images [--url <pipeline>] [--limit <n>] [--from <n>]\n" +
  "       bun run images --d1 [--database <name>] [--local] [--dry-run] [--limit <n>] [--from <n>]";

const count = (value: string | undefined) =>
  value !== undefined && /^\d{1,6}$/.test(value) ? Number(value) : null;

/** Runs the command; resolves to the exit code. */
export async function main(argv: readonly string[], io: Io = defaultIo): Promise<number> {
  const { values } = parseArgs({
    args: [...argv],
    options: {
      url: { type: "string" },
      limit: { type: "string" },
      from: { type: "string" },
      d1: { type: "boolean" },
      database: { type: "string" },
      local: { type: "boolean" },
      "dry-run": { type: "boolean" },
      help: { type: "boolean" },
    },
  });
  if (values.help) {
    io.out(USAGE);
    return 0;
  }
  const limit = values.limit === undefined ? undefined : count(values.limit);
  const start = values.from === undefined ? 0 : count(values.from);
  if (limit === null || start === null || limit === 0) {
    io.out(`--limit and --from take whole numbers (--limit at least 1). ${USAGE}`);
    return 2;
  }
  const d1Only = values.database !== undefined || values.local || values["dry-run"];
  if (values.d1 ? values.url !== undefined : d1Only) {
    io.out(`--database, --local and --dry-run go with --d1, and --url without it. ${USAGE}`);
    return 2;
  }
  const call = values.d1
    ? d1Call(io, {
        database: values.database,
        local: values.local,
        dryRun: values["dry-run"],
        limit,
      })
    : pipelineCall(io, values.url, limit);
  if (typeof call === "string") {
    io.out(call);
    return 2;
  }

  const total = { had: 0, hidden: 0, tried: 0, filled: 0, pages: 0, failed: 0, refused: 0 };
  let from: number | null = start;
  while (from !== null) {
    const step = await call(from);
    if ("error" in step) {
      io.out(step.error);
      return 1;
    }
    if (step.off) {
      io.out("newsImages is off: nothing was read. Turn it on in the desk's settings first.");
      return 0;
    }
    if (step.slot === null) {
      io.out("no run yet: there is no board to fill.");
      return 0;
    }
    total.had += step.had;
    total.hidden += step.hidden;
    total.tried += step.tried;
    total.filled += step.filled;
    total.pages += step.pages;
    total.failed += step.failed;
    total.refused += step.images.refused;
    const upTo = step.next ?? step.waves;
    io.out(
      `${step.slot} waves ${step.from + 1}-${upTo} of ${step.waves}: ` +
        `${step.filled} filled, ${step.pages} pages read (${step.failed} failed)`,
    );
    // A call that fetched nothing and still asks for another would never end.
    if (step.next !== null && (step.pages === 0 || step.next <= from)) {
      io.out("the page budget is 0 (enrichPagesPerRun): nothing can be read.");
      return 1;
    }
    from = step.next;
  }
  io.out(
    `done: ${total.filled} waves got an image, ${total.had} already had one, ` +
      `${total.tried - total.filled} have none to offer, ${total.hidden} hidden by the desk; ` +
      `${total.pages} pages read, ${total.failed} failed, ${total.refused} refuse previews`,
  );
  return 0;
}

/** The default: the pipeline's `/__images`, with `PROBE_TOKEN`. A string is a wrong invocation. */
function pipelineCall(
  io: Io,
  address: string | undefined,
  limit: number | undefined,
): Call | string {
  const token = io.env.PROBE_TOKEN;
  if (!token) return `PROBE_TOKEN is not set (or use --d1). ${USAGE}`;
  let base: URL;
  try {
    base = new URL("/__images", address ?? io.env.BD_PIPELINE_URL ?? LOCAL);
  } catch {
    return `--url is not an address. ${USAGE}`;
  }
  return async (from) => {
    const url = new URL(base);
    url.searchParams.set("from", String(from));
    if (limit !== undefined) url.searchParams.set("limit", String(limit));
    let res: Response;
    try {
      res = await io.fetch(url, {
        method: "POST",
        headers: { authorization: `Bearer ${token}` },
      });
    } catch {
      return { error: `no answer from ${base.origin}: is the pipeline running there?` };
    }
    if (!res.ok) {
      await res.body?.cancel().catch(() => {});
      return {
        error:
          res.status === 404
            ? `${base.origin} answered 404: the token is wrong, PROBE_TOKEN is not set on the pipeline, or it runs a version without /__images`
            : `${base.origin} answered ${res.status}`,
      };
    }
    return (await res.json()) as ImageBackfillOutput;
  };
}

/**
 * `--d1` (ADR 0042): the backfill runs here, over the deployed database
 * through wrangler. Pages are fetched from this machine.
 */
function d1Call(
  io: Io,
  opts: {
    database?: string | undefined;
    local?: boolean | undefined;
    dryRun?: boolean | undefined;
    limit: number | undefined;
  },
): Call | string {
  let database = opts.database;
  if (database === undefined) {
    try {
      database = databaseName(readFileSync(join(PIPELINE, "wrangler.jsonc"), "utf8"));
    } catch {
      return `no database name in apps/pipeline/wrangler.jsonc: pass --database. ${USAGE}`;
    }
  }
  if (!/^[A-Za-z0-9_-]+$/.test(database)) return `--database is not a database name. ${USAGE}`;
  const handle = wranglerDatabase({
    database,
    wrangler: io.wrangler,
    remote: !opts.local,
    dryRun: opts.dryRun === true,
  });
  const db = drizzleOver(handle);
  io.out(
    `${opts.local ? "wrangler's local copy of" : "D1"} ${database}` +
      (opts.dryRun ? ", dry run: nothing is written" : "") +
      "; pages are read from this machine",
  );
  return async (from) => {
    try {
      return await backfillImages(db, {
        fetch: io.fetch,
        now: io.now(),
        from,
        limit: opts.limit,
      });
    } catch (error) {
      // Drizzle wraps the handle's error in one that lists the query's
      // parameters, an image address among them (invariant 6): only the
      // innermost message, the handle's own, is shown.
      let inner: unknown = error;
      while (inner instanceof Error && inner.cause instanceof Error) inner = inner.cause;
      return { error: inner instanceof Error ? inner.message : "the backfill failed" };
    }
  };
}

if (import.meta.main) process.exit(await main(process.argv.slice(2)));
