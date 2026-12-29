import { type SummarizeResult, SummarizeResultSchema } from "@bd/contracts";
import { type Db, type ModelJobStatus, modelJobs } from "@bd/db";
import type { ModelCall, SummarizeInput } from "@bd/judge";
import type { Blobs } from "@bd/ports";
import { and, desc, eq, inArray } from "drizzle-orm";

export type ModelJob = typeof modelJobs.$inferSelect;

export const LAST_POLL_KEY = "jobs/last-poll";

export interface LastPoll {
  at: number;
  promptVersion: string | null;
  assignPromptVersion?: string | null;
}

export function jobRequestKey(createdSlot: string, id: string): string {
  return `raw/${createdSlot}/jobs/${id}/request.json`;
}

export function jobAnswerKey(createdSlot: string, id: string, answerId: string): string {
  return `raw/${createdSlot}/jobs/${id}/answer-${answerId}.json`;
}

export type JobRequest = SummarizeInput;

export interface JobAnswer {
  answer: unknown;
  model: string;
}

export const REPORTED_MODEL = /^[A-Za-z0-9._:/-]{1,64}$/;

export function reportedModel(model: unknown): string {
  return typeof model === "string" && REPORTED_MODEL.test(model) ? model : "unknown";
}

export function decodeJson(bytes: Uint8Array | null): unknown {
  if (bytes === null) return null;
  try {
    return JSON.parse(new TextDecoder().decode(bytes));
  } catch {
    return null;
  }
}

export async function queueOn(
  blobs: Blobs,
  now: number,
  fallbackMinutes: number,
  promptVersion: string | null,
): Promise<boolean> {
  const poll = decodeJson(await blobs.get(LAST_POLL_KEY)) as Partial<LastPoll> | null;
  if (poll === null || typeof poll.at !== "number") return false;
  if ((poll.promptVersion ?? null) !== promptVersion) return false;
  return now - poll.at <= fallbackMinutes * 60_000 && poll.at <= now;
}

export async function assignQueueOn(
  blobs: Blobs,
  now: number,
  fallbackMinutes: number,
  promptVersion: string | null,
): Promise<boolean> {
  const poll = decodeJson(await blobs.get(LAST_POLL_KEY)) as Partial<LastPoll> | null;
  if (poll === null || typeof poll.at !== "number") return false;
  if (poll.assignPromptVersion === undefined) return false;
  if (poll.assignPromptVersion !== promptVersion) return false;
  return now - poll.at <= fallbackMinutes * 60_000 && poll.at <= now;
}

export async function readRequest(blobs: Blobs, job: ModelJob): Promise<JobRequest | null> {
  const raw = decodeJson(await blobs.get(jobRequestKey(job.createdSlot, job.id)));
  if (raw === null || typeof raw !== "object") return null;
  const r = raw as Partial<JobRequest>;
  return Array.isArray(r.echoes) && Array.isArray(r.languages) ? (r as JobRequest) : null;
}

export async function readAnswer(
  blobs: Blobs,
  job: Pick<ModelJob, "createdSlot" | "id" | "answerId">,
): Promise<JobAnswer | null> {
  if (job.answerId === null) return null;
  const raw = decodeJson(await blobs.get(jobAnswerKey(job.createdSlot, job.id, job.answerId)));
  return raw !== null && typeof raw === "object" && "answer" in raw ? (raw as JobAnswer) : null;
}

export function checkAnswer(
  answer: unknown,
  offered: readonly string[],
): { ok: true; value: SummarizeResult } | { ok: false } {
  const parsed = SummarizeResultSchema.safeParse(answer);
  if (!parsed.success) return { ok: false };
  const allowed = new Set(offered);
  return parsed.data.evidenceEchoIds.every((id) => allowed.has(id))
    ? { ok: true, value: parsed.data }
    : { ok: false };
}

export async function openJob(db: Db, topicId: string): Promise<ModelJob | null> {
  const row = await db
    .select()
    .from(modelJobs)
    .where(
      and(
        eq(modelJobs.topicId, topicId),
        eq(modelJobs.task, "summarize"),
        inArray(modelJobs.status, ["pending", "answered", "failed"]),
      ),
    )
    .orderBy(desc(modelJobs.createdAt))
    .get();
  return row ?? null;
}

export async function usedInSlot(db: Db, topicId: string, slot: string): Promise<ModelJob | null> {
  const row = await db
    .select()
    .from(modelJobs)
    .where(
      and(
        eq(modelJobs.topicId, topicId),
        eq(modelJobs.task, "summarize"),
        eq(modelJobs.status, "used"),
        eq(modelJobs.usedSlot, slot),
      ),
    )
    .get();
  return row ?? null;
}

export async function moveJob(
  db: Db,
  id: string,
  from: ModelJobStatus,
  to: ModelJobStatus,
  extra: { usedSlot?: string } = {},
): Promise<boolean> {
  const moved = await db
    .update(modelJobs)
    .set({ status: to, ...extra })
    .where(and(eq(modelJobs.id, id), eq(modelJobs.status, from)))
    .returning({ id: modelJobs.id });
  return moved.length === 1;
}

export async function createJob(
  db: Db,
  blobs: Blobs,
  job: {
    topicId: string;
    reason: string;
    slot: string;
    promptVersion: string | null;
    now: number;
  },
  request: JobRequest,
): Promise<boolean> {
  const id = `j${crypto.randomUUID().replaceAll("-", "").slice(0, 24)}`;
  await blobs.put(jobRequestKey(job.slot, id), JSON.stringify(request), "application/json");
  const made = await db
    .insert(modelJobs)
    .values({
      id,
      task: "summarize",
      topicId: job.topicId,
      reason: job.reason,
      createdSlot: job.slot,
      promptVersion: job.promptVersion,
      status: "pending",
      createdAt: job.now,
    })
    .onConflictDoNothing()
    .returning({ id: modelJobs.id });
  return made.length === 1;
}

export function jobCall(
  name: string,
  job: Pick<ModelJob, "model" | "promptVersion">,
  outcome: ModelCall["outcome"],
): ModelCall {
  return {
    provider: name,
    model: job.model ?? "unknown",
    promptVersion: job.promptVersion,
    outcome,
    fallback: false,
    usage: {},
  };
}
