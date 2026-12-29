import type { Database, SqlValue } from "@bd/ports";
import { drizzle, type SqliteRemoteDatabase } from "drizzle-orm/sqlite-proxy";
import * as schema from "./schema.ts";

export type Db = SqliteRemoteDatabase<typeof schema>;

type Method = "run" | "all" | "values" | "get";

export function drizzleOver(db: Database): Db {
  async function one(sql: string, params: unknown[], method: Method) {
    const values = params as SqlValue[];
    if (method === "run") {
      await db.run(sql, ...values);
      return { rows: [] };
    }
    const rows = await db.values(sql, ...values);
    return (method === "get" ? { rows: rows[0] } : { rows }) as { rows: unknown[] };
  }

  async function batch(queries: { sql: string; params: unknown[]; method: Method }[]) {
    const reads = queries.filter((q) => q.method !== "run");
    if (reads.length > 0) {
      throw new Error("batch takes write statements only; read before or after it");
    }
    await db.batch(queries.map((q) => ({ sql: q.sql, params: q.params as SqlValue[] })));
    return queries.map(() => ({ rows: [] as unknown[] }));
  }

  return drizzle(one, batch, { schema });
}
