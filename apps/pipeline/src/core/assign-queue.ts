import { assignJobs, type Db, type ModelJobStatus } from "@bd/db";
import type { DriverEcho, DriverTopic } from "@bd/judge";
import type { Blobs } from "@bd/ports";
import { and, asc, eq, inArray } from "drizzle-orm";
import { decodeJson, jobRequestKey } from "./queue.ts";

export type AssignJob = typeof assignJobs.$inferSelect;

export interface AssignJobRequest {
  echoes: DriverEcho[];
  topics: DriverTopic[];
  categories?: string[];
}

export const ASSIGN_JOB_ID = /^a[0-9a-f]{24}$/;

export async function readAssignRequest(
  blobs: Blobs,
  job: Pick<AssignJob, "createdSlot" | "id">,
): Promise<AssignJobRequest | null> {
  const raw = decodeJson(await blobs.get(jobRequestKey(job.createdSlot, job.id)));
  if (raw === null || typeof raw !== "object") return null;
  const r = raw as Partial<AssignJobRequest>;
  if (!Array.isArray(r.echoes) || !Array.isArray(r.topics)) return null;
  const echoes = r.echoes.filter(
    (e): e is DriverEcho =>
      e !== null &&
      typeof e === "object" &&
      typeof e.id === "string" &&
      typeof e.title === "string",
  );
  const topics = r.topics.filter(
    (t): t is DriverTopic =>
      t !== null && typeof t === "object" && typeof t.id === "string" && typeof t.name === "string",
  );
  const categories = Array.isArray(r.categories)
    ? r.categories.filter((c): c is string => typeof c === "string")
    : [];
  return categories.length > 0 ? { echoes, topics, categories } : { echoes, topics };
}

export async function openAssignJobs(db: Db): Promise<AssignJob[]> {
  return db
    .select()
    .from(assignJobs)
    .where(inArray(assignJobs.status, ["pending", "answered", "failed"]))
    .orderBy(asc(assignJobs.createdAt), asc(assignJobs.id));
}

export async function moveAssignJob(
  db: Db,
  id: string,
  from: ModelJobStatus,
  to: ModelJobStatus,
  extra: { usedSlot?: string } = {},
): Promise<boolean> {
  const moved = await db
    .update(assignJobs)
    .set({ status: to, ...extra })
    .where(and(eq(assignJobs.id, id), eq(assignJobs.status, from)))
    .returning({ id: assignJobs.id });
  return moved.length === 1;
}

export async function createAssignJob(
  db: Db,
  blobs: Blobs,
  job: { slot: string; promptVersion: string | null; now: number },
  request: AssignJobRequest,
): Promise<string> {
  const id = `a${crypto.randomUUID().replaceAll("-", "").slice(0, 24)}`;
  await blobs.put(jobRequestKey(job.slot, id), JSON.stringify(request), "application/json");
  await db.insert(assignJobs).values({
    id,
    createdSlot: job.slot,
    promptVersion: job.promptVersion,
    status: "pending",
    createdAt: job.now,
  });
  return id;
}
