import { type Db, runs } from "@bd/db";
import { desc } from "drizzle-orm";

const columns = {
  slot: runs.slot,
  status: runs.status,
  started_at: runs.startedAt,
  finished_at: runs.finishedAt,
};

export interface RunRow {
  slot: string;
  status: "running" | "done" | "failed";
  started_at: number;
  finished_at: number | null;
}

export async function lastRun(db: Db): Promise<RunRow | null> {
  return (await db.select(columns).from(runs).orderBy(desc(runs.startedAt)).limit(1).get()) ?? null;
}
