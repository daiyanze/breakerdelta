import { Database as SQLite } from "bun:sqlite";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { sqliteDatabase } from "@bd/db/bun";
import type { Blobs } from "@bd/ports";

const MIGRATIONS = join(import.meta.dir, "../../../packages/db/migrations");

export function migratedDatabase() {
  const sqlite = new SQLite(":memory:");
  const files = readdirSync(MIGRATIONS).filter((n) => n.endsWith(".sql"));
  for (const name of files.sort()) {
    sqlite.exec(readFileSync(join(MIGRATIONS, name), "utf8"));
  }
  return { sqlite, db: sqliteDatabase(sqlite) };
}

export const NOW = Date.UTC(2026, 10, 19, 5, 7);
export const SLOT = "20261119T0500";

export function memoryBlobs() {
  const store = new Map<string, string>();
  const blobs: Blobs = {
    async get(key) {
      const v = store.get(key);
      return v === undefined ? null : new TextEncoder().encode(v);
    },
    async put(key, body) {
      store.set(key, typeof body === "string" ? body : new TextDecoder().decode(body));
    },
    async delete(key) {
      store.delete(key);
    },
    async list(prefix) {
      return [...store.keys()].filter((k) => k.startsWith(prefix)).sort();
    },
  };
  return { blobs, store };
}

export const D1_MAX_PARAMS = 100;

export const D1_MAX_COMPOUND_TERMS = 5;

export function compoundTerms(sql: string): number {
  const levels = [0];
  let most = 1;
  const words = /\b(UNION|INTERSECT|EXCEPT)\b/iy;
  for (let i = 0; i < sql.length; i++) {
    const c = sql[i];
    if (c === "'" || c === '"') {
      const end = sql.indexOf(c, i + 1);
      i = end === -1 ? sql.length : end;
    } else if (c === "(") {
      levels.push(0);
    } else if (c === ")") {
      most = Math.max(most, (levels.pop() ?? 0) + 1);
    } else {
      words.lastIndex = i;
      if (words.test(sql)) {
        levels[levels.length - 1] = (levels[levels.length - 1] ?? 0) + 1;
        i = words.lastIndex - 1;
      }
    }
  }
  return Math.max(most, (levels[0] ?? 0) + 1);
}

export function d1Limited(
  db: ReturnType<typeof sqliteDatabase>,
): ReturnType<typeof sqliteDatabase> {
  const check = (params: readonly unknown[] | undefined, sql = "") => {
    if ((params?.length ?? 0) > D1_MAX_PARAMS) throw new Error("too many SQL variables");
    if (compoundTerms(sql) > D1_MAX_COMPOUND_TERMS) {
      throw new Error("too many terms in compound SELECT");
    }
  };
  return {
    ...db,
    all: (sql, ...params) => {
      check(params, sql);
      return db.all(sql, ...params);
    },
    values: (sql, ...params) => {
      check(params, sql);
      return db.values(sql, ...params);
    },
    first: (sql, ...params) => {
      check(params, sql);
      return db.first(sql, ...params);
    },
    run: (sql, ...params) => {
      check(params, sql);
      return db.run(sql, ...params);
    },
    batch: (statements) => {
      for (const st of statements) check(st.params, st.sql);
      return db.batch(statements);
    },
  };
}

export function attended(
  sqlite: SQLite,
  topicId: string,
  score = 80,
  slot = "20000101T0000",
): void {
  sqlite.run(
    `INSERT INTO topic_attention (topic_id, slot, vote, participants, content_type, significance,
       novelty, credibility, resonance, actionability, score, provider, model, prompt_version, at)
     VALUES (?1, ?2, 1, 3, 'product_launch', 8, 8, 8, 8, 8, ?3, 'test', 'test', 'attend-v1', 0)`,
    [topicId, slot, score],
  );
}
