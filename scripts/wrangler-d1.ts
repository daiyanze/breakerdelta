/**
 * The Database port over `wrangler d1 execute` (ADR 0042), for
 * `bun run images --d1`: the news image backfill run on the operator's own
 * machine, reading and writing the content database on D1 through the
 * wrangler that is signed in there.
 *
 * Each statement is one `wrangler d1 execute <database> --json --command`
 * call. That command takes no bound parameters, so the parameters are
 * written into the statement as SQLite literals (`literal`): a string in
 * single quotes with each quote doubled, a number as it is, null as NULL.
 * Nothing else is accepted.
 *
 * It writes one thing only. Any statement that is not a read is refused,
 * except the one update of an echo's image columns that `keepImage`
 * (`apps/pipeline/src/core/enrich.ts`) makes: `image_url`, `image_width`
 * and `image_height` of one echo, by id (`IMAGE_UPDATE`). So this handle
 * cannot write anything else, whatever the code above it asks.
 *
 * Fetched content is data (invariant 6): wrangler's own output is never
 * printed, since a failed update would show an image address; a failure
 * says the exit code only.
 */
import type { Database, SqlValue } from "../packages/ports/src/index.ts";

/** What runs wrangler: its arguments, and its exit code and output. */
export type Wrangler = (
  args: string[],
) => Promise<{ code: number; stdout: string; stderr: string }>;

/** The only write this handle passes: `keepImage`'s, as drizzle writes it. */
export const IMAGE_UPDATE =
  'update "echoes" set "image_url" = ?, "image_width" = ?, "image_height" = ? where "echoes"."id" = ?';

export class RefusedWrite extends Error {
  constructor() {
    super("refused: this handle writes an echo's image columns only");
  }
}

export class WranglerFailed extends Error {
  /** `said` is wrangler's own message, passed only for a read (ids and slots, no address). */
  constructor(code: number, said = "") {
    const detail = said.trim().split("\n").slice(-6).join("\n");
    super(
      `wrangler d1 execute failed (exit ${code})` +
        (detail ? `:\n${detail}` : "; its output is not shown for a write") +
        "\nCheck `bun x wrangler whoami` and the database name (--database)",
    );
  }
}

/** A parameter as a SQLite literal. */
export function literal(value: SqlValue): string {
  if (value === null) return "NULL";
  if (typeof value === "bigint") return value.toString();
  if (typeof value === "number") {
    if (!Number.isFinite(value)) throw new Error("not a finite number");
    return String(value);
  }
  if (typeof value === "string") return `'${value.replaceAll("'", "''")}'`;
  throw new Error("blobs are not supported");
}

/**
 * The statement with each `?` (or `?N`) outside quotes replaced by its
 * parameter as a literal. Throws when the counts do not match, and on a
 * `;` outside quotes: one statement per call, so a read cannot carry a
 * write after it.
 */
export function inline(sql: string, params: readonly SqlValue[]): string {
  let out = "";
  let next = 0;
  let quote: string | null = null;
  for (let i = 0; i < sql.length; i++) {
    const c = sql[i] as string;
    if (quote !== null) {
      out += c;
      if (c === quote) quote = null;
      continue;
    }
    if (c === "'" || c === '"' || c === "`") {
      quote = c;
      out += c;
      continue;
    }
    if (c === ";") throw new Error("one statement at a time");
    if (c !== "?") {
      out += c;
      continue;
    }
    const digits = /^\d+/.exec(sql.slice(i + 1))?.[0];
    const index = digits === undefined ? next++ : Number(digits) - 1;
    if (digits !== undefined) i += digits.length;
    if (index < 0 || index >= params.length) throw new Error("a parameter is missing");
    out += literal(params[index] as SqlValue);
  }
  if (quote !== null) throw new Error("an unclosed quote");
  if (next > 0 && next !== params.length) throw new Error("parameters left over");
  return out;
}

const READ = /^\s*select\s/i;

export interface WranglerDatabaseOptions {
  /** The database's name (`bd-content`), as wrangler knows it. */
  database: string;
  /** Runs wrangler. */
  wrangler: Wrangler;
  /** `--remote` (the default) or `--local` (wrangler's local copy, for trying it out). */
  remote?: boolean;
  /** Reads only: an image update is counted and not sent. */
  dryRun?: boolean;
}

export interface WranglerDatabase extends Database {
  /** Image updates sent (or, on a dry run, not sent). */
  updates(): number;
}

export function wranglerDatabase(options: WranglerDatabaseOptions): WranglerDatabase {
  let updates = 0;
  async function execute(
    sql: string,
    params: readonly SqlValue[],
  ): Promise<Record<string, SqlValue>[]> {
    const command = inline(sql, params);
    const read = READ.test(sql);
    if (!read && sql !== IMAGE_UPDATE) throw new RefusedWrite();
    // Rows read back by position (`values`) come from objects, so a column
    // name must not repeat: the backfill joins nothing, and a join is refused.
    if (read && /\sjoin\s/i.test(sql)) throw new Error("joins are not supported here");
    if (!read) {
      updates++;
      if (options.dryRun) return [];
    }
    const { code, stdout, stderr } = await options.wrangler([
      "d1",
      "execute",
      options.database,
      options.remote === false ? "--local" : "--remote",
      "--json",
      "--yes",
      "--command",
      command,
    ]);
    if (code !== 0) throw new WranglerFailed(code, read ? stderr || stdout : "");
    const start = stdout.indexOf("[");
    const parsed: unknown = start < 0 ? null : JSON.parse(stdout.slice(start));
    const first = Array.isArray(parsed) ? (parsed[0] as { results?: unknown }) : null;
    if (!first || !Array.isArray(first.results)) throw new WranglerFailed(code, read ? stdout : "");
    return first.results as Record<string, SqlValue>[];
  }
  return {
    async all<T>(sql: string, ...params: SqlValue[]) {
      return (await execute(sql, params)) as T[];
    },
    async values(sql: string, ...params: SqlValue[]) {
      return (await execute(sql, params)).map((row) => Object.values(row));
    },
    async first<T>(sql: string, ...params: SqlValue[]) {
      return ((await execute(sql, params))[0] as T | undefined) ?? null;
    },
    async run(sql: string, ...params: SqlValue[]) {
      await execute(sql, params);
      return { changes: READ.test(sql) || options.dryRun ? 0 : 1 };
    },
    async batch(statements) {
      // Only the image update is ever passed, and it is one statement.
      if (statements.length > 0) throw new RefusedWrite();
    },
    updates: () => updates,
  };
}

/** Runs `bun x wrangler` in `cwd` (the pipeline's folder, for its account). */
export function bunWrangler(cwd: string): Wrangler {
  return async (args) => {
    const child = Bun.spawn(["bun", "x", "wrangler", ...args], {
      cwd,
      stdout: "pipe",
      stderr: "pipe",
      stdin: "ignore",
    });
    const [stdout, stderr] = await Promise.all([
      new Response(child.stdout).text(),
      new Response(child.stderr).text(),
    ]);
    return { code: await child.exited, stdout, stderr };
  };
}
