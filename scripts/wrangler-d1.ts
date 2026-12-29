import type { Database, SqlValue } from "../packages/ports/src/index.ts";

export type Wrangler = (
  args: string[],
) => Promise<{ code: number; stdout: string; stderr: string }>;

export const IMAGE_UPDATE =
  'update "echoes" set "image_url" = ?, "image_width" = ?, "image_height" = ? where "echoes"."id" = ?';

export class RefusedWrite extends Error {
  constructor() {
    super("refused: this handle writes an echo's image columns only");
  }
}

export class WranglerFailed extends Error {
  constructor(code: number, said = "") {
    const detail = said.trim().split("\n").slice(-6).join("\n");
    super(
      `wrangler d1 execute failed (exit ${code})` +
        (detail ? `:\n${detail}` : "; its output is not shown for a write") +
        "\nCheck `bun x wrangler whoami` and the database name (--database)",
    );
  }
}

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
  database: string;
  wrangler: Wrangler;
  remote?: boolean;
  dryRun?: boolean;
}

export interface WranglerDatabase extends Database {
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
      if (statements.length > 0) throw new RefusedWrite();
    },
    updates: () => updates,
  };
}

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
