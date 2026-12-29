import { Database as SQLite } from "bun:sqlite";
import { statSync } from "node:fs";
import { join } from "node:path";
import type { Database } from "@bd/ports";
import { sqliteDatabase } from "./database.ts";

export const CONTENT_FILE = "content.db";

export interface ReadOnlyContent {
  open(): Database | null;
  close(): void;
}

export function readOnlyContent(dataDir: string): ReadOnlyContent {
  const path = join(dataDir, CONTENT_FILE);
  let kept: { sqlite: SQLite; db: Database } | null = null;
  return {
    open() {
      if (kept) return kept.db;
      if (!statSync(path, { throwIfNoEntry: false })) return null;
      const sqlite = new SQLite(path, { readonly: true });
      try {
        sqlite.exec("PRAGMA busy_timeout = 5000");
        sqlite.query("PRAGMA schema_version").get();
      } catch (err) {
        sqlite.close(true);
        throw err;
      }
      kept = { sqlite, db: sqliteDatabase(sqlite) };
      return kept.db;
    },
    close() {
      const open = kept;
      kept = null;
      open?.sqlite.close(true);
    },
  };
}
