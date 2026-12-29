import { Database as SQLite } from "bun:sqlite";
import { drizzleOver } from "@bd/db";
import { sqliteDatabase } from "@bd/db/bun";
import { type RebuildResult, rebuild } from "../core/rebuild.ts";

export async function rebuildFile(path: string): Promise<RebuildResult> {
  const stored = new SQLite(path, { readonly: true });
  const image = stored.serialize();
  image[18] = 1;
  image[19] = 1;
  const scratch = SQLite.deserialize(image);
  try {
    return await rebuild(drizzleOver(sqliteDatabase(stored)), drizzleOver(sqliteDatabase(scratch)));
  } finally {
    scratch.close();
    stored.close();
  }
}
