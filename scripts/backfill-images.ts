/**
 * `bun run images`: fill in the news images of the waves on the board
 * (ADR 0031), by asking the pipeline to read their pages now
 * (`apps/pipeline/src/core/image-backfill.ts`).
 *
 * A run collects images only as it goes, so the waves already on the board
 * have none right after `newsImages` is turned on, or after any stretch in
 * which images were not collected. This command is the remedy: it calls the
 * pipeline's `/__images` until the whole board has been passed.
 *
 * Usage:
 *   PROBE_TOKEN=<token> bun run images --url <the pipeline's address>
 *   PROBE_TOKEN=<token> bun run images            # local mode, 127.0.0.1:8787
 *
 *   --limit <n>   pages per call (default: the pipeline's, `enrichPagesPerRun`)
 *   --from <n>    start at this position on the board (default 0, the tallest wave)
 *
 * The pipeline does the fetching and the writing (invariant 7); this
 * command only calls it, with the token that guards `/__tick`
 * (`PROBE_TOKEN`, the same value the pipeline was given). `--url` falls
 * back to `BD_PIPELINE_URL`. It prints positions and counts only, never a
 * URL or fetched text. Safe to run again: a wave that has an image is
 * passed over. Exit code 0 when the board's end was reached, 1 when a call
 * failed, 2 for a wrong invocation.
 */
import { parseArgs } from "node:util";
import type { ImageBackfillOutput } from "../apps/pipeline/src/core/image-backfill.ts";

export interface Io {
  out(line: string): void;
  env: Record<string, string | undefined>;
  fetch: typeof fetch;
}

const defaultIo: Io = { out: (line) => console.log(line), env: process.env, fetch };

const LOCAL = "http://127.0.0.1:8787";
const USAGE =
  "usage: PROBE_TOKEN=<token> bun run images [--url <pipeline>] [--limit <n>] [--from <n>]";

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
      help: { type: "boolean" },
    },
  });
  if (values.help) {
    io.out(USAGE);
    return 0;
  }
  const token = io.env.PROBE_TOKEN;
  if (!token) {
    io.out(`PROBE_TOKEN is not set. ${USAGE}`);
    return 2;
  }
  const limit = values.limit === undefined ? undefined : count(values.limit);
  const start = values.from === undefined ? 0 : count(values.from);
  if (limit === null || start === null || limit === 0) {
    io.out(`--limit and --from take whole numbers (--limit at least 1). ${USAGE}`);
    return 2;
  }
  let base: URL;
  try {
    base = new URL("/__images", values.url ?? io.env.BD_PIPELINE_URL ?? LOCAL);
  } catch {
    io.out(`--url is not an address. ${USAGE}`);
    return 2;
  }

  const total = { had: 0, hidden: 0, tried: 0, filled: 0, pages: 0, failed: 0, refused: 0 };
  let from: number | null = start;
  while (from !== null) {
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
      io.out(`no answer from ${base.origin}: is the pipeline running there?`);
      return 1;
    }
    if (!res.ok) {
      await res.body?.cancel().catch(() => {});
      io.out(
        res.status === 404
          ? `${base.origin} answered 404: the token is wrong, PROBE_TOKEN is not set on the pipeline, or it runs a version without /__images`
          : `${base.origin} answered ${res.status}`,
      );
      return 1;
    }
    const step = (await res.json()) as ImageBackfillOutput;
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
      io.out("the pipeline's page budget is 0 (enrichPagesPerRun): nothing can be read.");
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

if (import.meta.main) process.exit(await main(process.argv.slice(2)));
