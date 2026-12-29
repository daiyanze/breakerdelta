import type { Settings } from "@bd/contracts";
import { assignJobs, type Db, modelJobs } from "@bd/db";
import type { Blobs } from "@bd/ports";
import { and, asc, eq, gt } from "drizzle-orm";
import { ASSIGN_JOB_ID, readAssignRequest } from "./assign-queue.ts";
import {
  jobAnswerKey,
  LAST_POLL_KEY,
  type LastPoll,
  type ModelJob,
  readRequest,
  reportedModel,
} from "./queue.ts";

export const JOBS_PER_POLL = 10;

export const MAX_POST_BYTES = 64 * 1024;

export const FAILURE_CODES = ["timeout", "cli-exit", "invalid"] as const;
export type FailureCode = (typeof FAILURE_CODES)[number];

const JOB_ID = /^j[0-9a-f]{24}$/;

export interface JobsApiDeps {
  db: Db;
  blobs: Blobs;
  now: () => number;
  settings: Pick<Settings, "queueFallbackMinutes">;
  promptVersion: string | null;
  assignPromptVersion?: string | null;
}

const json = (body: unknown, status = 200) => Response.json(body, { status });
const error = (status: number, code: string) => json({ error: code }, status);

export async function jobsApi(request: Request, deps: JobsApiDeps): Promise<Response> {
  const url = new URL(request.url);
  if (url.pathname === "/__jobs" && request.method === "GET") return poll(url, deps);
  const id = url.pathname.startsWith("/__jobs/") ? url.pathname.slice("/__jobs/".length) : null;
  if (id !== null && request.method === "POST") {
    if (JOB_ID.test(id)) return post(id, request, deps);
    if (ASSIGN_JOB_ID.test(id)) return postAssign(id, request, deps);
  }
  return new Response("Not found", { status: 404 });
}

async function poll(url: URL, deps: JobsApiDeps): Promise<Response> {
  const asked = url.searchParams.get("prompt");
  const now = deps.now();
  const current = asked !== null && asked === deps.promptVersion;
  if (!current) {
    return json({ promptVersion: deps.promptVersion, jobs: [] });
  }
  const assignAsked = url.searchParams.get("assign");
  const assignVersion = deps.assignPromptVersion ?? null;
  const assignCurrent =
    assignAsked !== null && assignVersion !== null && assignAsked === assignVersion;
  const poll: LastPoll = {
    at: now,
    promptVersion: deps.promptVersion,
    ...(assignCurrent ? { assignPromptVersion: assignVersion } : {}),
  };
  await deps.blobs.put(LAST_POLL_KEY, JSON.stringify(poll), "application/json");
  const cutoff = now - deps.settings.queueFallbackMinutes * 60_000;
  const fallbackMs = deps.settings.queueFallbackMinutes * 60_000;
  const rows = await deps.db
    .select()
    .from(modelJobs)
    .where(
      and(
        eq(modelJobs.status, "pending"),
        gt(modelJobs.createdAt, cutoff),
        eq(modelJobs.promptVersion, String(deps.promptVersion)),
      ),
    )
    .orderBy(asc(modelJobs.createdAt))
    .limit(JOBS_PER_POLL);
  const jobs: {
    id: string;
    task: string;
    promptVersion: string | null;
    expiresAt: number;
    request: unknown;
  }[] = [];
  for (const job of rows) {
    const request = await readRequest(deps.blobs, job);
    if (request === null) continue;
    jobs.push({
      id: job.id,
      task: job.task,
      promptVersion: job.promptVersion,
      expiresAt: job.createdAt + fallbackMs,
      request,
    });
  }
  if (assignCurrent) {
    const assignRows = await deps.db
      .select()
      .from(assignJobs)
      .where(
        and(
          eq(assignJobs.status, "pending"),
          gt(assignJobs.createdAt, cutoff),
          eq(assignJobs.promptVersion, assignVersion),
        ),
      )
      .orderBy(asc(assignJobs.createdAt))
      .limit(JOBS_PER_POLL);
    for (const job of assignRows) {
      const request = await readAssignRequest(deps.blobs, job);
      if (request === null) continue;
      jobs.push({
        id: job.id,
        task: "assign" as const,
        promptVersion: job.promptVersion,
        expiresAt: job.createdAt + fallbackMs,
        request,
      });
    }
    jobs.sort((a, b) => a.expiresAt - b.expiresAt);
    jobs.splice(JOBS_PER_POLL);
  }
  return json({
    promptVersion: deps.promptVersion,
    ...(assignVersion !== null ? { assignPromptVersion: assignVersion } : {}),
    jobs,
  });
}

type Posted =
  | { kind: "answer"; answer: unknown; model: string }
  | { kind: "failed"; code: FailureCode };

function parsePosted(text: string): Posted | null {
  let body: unknown;
  try {
    body = JSON.parse(text);
  } catch {
    return null;
  }
  if (body === null || typeof body !== "object" || Array.isArray(body)) return null;
  const b = body as Record<string, unknown>;
  const keys = Object.keys(b).sort().join(",");
  if (keys === "answer,model" && typeof b.model === "string")
    return { kind: "answer", answer: b.answer, model: b.model };
  if (keys === "failed" && FAILURE_CODES.includes(b.failed as FailureCode))
    return { kind: "failed", code: b.failed as FailureCode };
  return null;
}

async function readCapped(request: Request): Promise<string | null> {
  const declared = Number(request.headers.get("content-length") ?? "0");
  if (declared > MAX_POST_BYTES) return null;
  if (request.body === null) return "";
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > MAX_POST_BYTES) {
      await reader.cancel();
      return null;
    }
    chunks.push(value);
  }
  const bytes = new Uint8Array(size);
  let at = 0;
  for (const c of chunks) {
    bytes.set(c, at);
    at += c.byteLength;
  }
  return new TextDecoder().decode(bytes);
}

async function post(id: string, request: Request, deps: JobsApiDeps): Promise<Response> {
  const text = await readCapped(request);
  if (text === null) return error(413, "too-large");
  const posted = parsePosted(text);
  if (posted === null) return error(400, "bad-body");
  const job: ModelJob | undefined = await deps.db
    .select()
    .from(modelJobs)
    .where(eq(modelJobs.id, id))
    .get();
  if (!job) return error(404, "no-job");
  const now = deps.now();
  const cutoff = now - deps.settings.queueFallbackMinutes * 60_000;
  if (job.status !== "pending" || job.createdAt <= cutoff) return error(409, "not-pending");
  const guard = and(
    eq(modelJobs.id, id),
    eq(modelJobs.status, "pending"),
    gt(modelJobs.createdAt, cutoff),
  );
  if (posted.kind === "failed") {
    const moved = await deps.db
      .update(modelJobs)
      .set({ status: "failed", answeredAt: now })
      .where(guard)
      .returning({ id: modelJobs.id });
    return moved.length === 1 ? json({ ok: true }) : error(409, "not-pending");
  }
  const answerId = crypto.randomUUID().replaceAll("-", "").slice(0, 16);
  const model = reportedModel(posted.model);
  await deps.blobs.put(
    jobAnswerKey(job.createdSlot, id, answerId),
    JSON.stringify({ answer: posted.answer, model }),
    "application/json",
  );
  const moved = await deps.db
    .update(modelJobs)
    .set({ status: "answered", answeredAt: now, model, answerId })
    .where(guard)
    .returning({ id: modelJobs.id });
  return moved.length === 1 ? json({ ok: true }) : error(409, "not-pending");
}

async function postAssign(id: string, request: Request, deps: JobsApiDeps): Promise<Response> {
  const text = await readCapped(request);
  if (text === null) return error(413, "too-large");
  const posted = parsePosted(text);
  if (posted === null) return error(400, "bad-body");
  const job = await deps.db.select().from(assignJobs).where(eq(assignJobs.id, id)).get();
  if (!job) return error(404, "no-job");
  const now = deps.now();
  const cutoff = now - deps.settings.queueFallbackMinutes * 60_000;
  if (job.status !== "pending" || job.createdAt <= cutoff) return error(409, "not-pending");
  const guard = and(
    eq(assignJobs.id, id),
    eq(assignJobs.status, "pending"),
    gt(assignJobs.createdAt, cutoff),
  );
  if (posted.kind === "failed") {
    const moved = await deps.db
      .update(assignJobs)
      .set({ status: "failed", answeredAt: now })
      .where(guard)
      .returning({ id: assignJobs.id });
    return moved.length === 1 ? json({ ok: true }) : error(409, "not-pending");
  }
  const answerId = crypto.randomUUID().replaceAll("-", "").slice(0, 16);
  const model = reportedModel(posted.model);
  await deps.blobs.put(
    jobAnswerKey(job.createdSlot, id, answerId),
    JSON.stringify({ answer: posted.answer, model }),
    "application/json",
  );
  const moved = await deps.db
    .update(assignJobs)
    .set({ status: "answered", answeredAt: now, model, answerId })
    .where(guard)
    .returning({ id: assignJobs.id });
  return moved.length === 1 ? json({ ok: true }) : error(409, "not-pending");
}
