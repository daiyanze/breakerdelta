import type { Language, ModelLanguage } from "@bd/contracts";
import { type SummaryReason, slotStart } from "@bd/core";
import { type Db, echoes, topics } from "@bd/db";
import { callsOf, type DriverEcho, type ModelDriver } from "@bd/judge";
import type { Blobs } from "@bd/ports";
import { and, asc, eq, lte } from "drizzle-orm";
import { type EnrichOutput, readEnriched } from "./enrich.ts";
import type { SummarizeQueue } from "./model.ts";
import {
  checkAnswer,
  createJob,
  type JobRequest,
  jobCall,
  type ModelJob,
  moveJob,
  openJob,
  queueOn,
  readAnswer,
  readRequest,
  reportedModel,
  usedInSlot,
} from "./queue.ts";
import type { Step, StepContext } from "./runner.ts";
import type { SelectOutput } from "./select.ts";
import { readSettings } from "./settings.ts";
import { recordCalls } from "./usage.ts";

export interface SummarizeDeps {
  driver: ModelDriver | null;
  blobs: Blobs;
  queue?: SummarizeQueue | null;
}

export interface SummarizeOutput {
  drafted: { topicId: string; reason: SummaryReason }[];
  failed: string[];
  skipped?: true;
  queued?: string[];
  noChain?: string[];
  awaitingPages?: string[];
}

export interface Draft {
  topicId: string;
  reason: SummaryReason;
  offered: string[];
  languages: string[];
  sourceTextRead: boolean;
  provider: string;
  model: string;
  promptVersion?: string | null;
  answer: unknown;
}

export function draftKey(slot: string, topicId: string): string {
  return `raw/${slot}/summarize/${topicId}.json`;
}

export function outputOf<T>(ctx: StepContext, step: string): T {
  const out = ctx.outputs.get(step);
  if (out === undefined || out === null) throw new Error(`${ctx.slot}: no ${step} output`);
  return out as T;
}

async function topicEchoes(
  db: Db,
  topicId: string,
  slot: string,
  pages: ReadonlyMap<string, string>,
): Promise<DriverEcho[]> {
  const rows = await db
    .select({ id: echoes.id, title: echoes.title, excerpt: echoes.excerpt })
    .from(echoes)
    .where(and(eq(echoes.topicId, topicId), lte(echoes.firstSlot, slot)))
    .orderBy(asc(echoes.firstSeenAt), asc(echoes.id));
  return rows.map((e) => {
    const echo: DriverEcho = { id: e.id, title: e.title };
    if (e.excerpt) echo.summary = e.excerpt;
    const page = pages.get(e.id);
    if (page) echo.page = page;
    return echo;
  });
}

export function summarizeStep(deps: SummarizeDeps): Step {
  return {
    name: "summarize",
    async run(ctx): Promise<SummarizeOutput> {
      const { settings } = await readSettings(ctx.db, ctx.now());
      const output: SummarizeOutput = { drafted: [], failed: [] };
      const driver = deps.driver;
      const queue = deps.queue ?? null;
      if (driver === null && queue === null) return { ...output, skipped: true };
      const on =
        queue !== null &&
        (await queueOn(deps.blobs, ctx.now(), settings.queueFallbackMinutes, queue.promptVersion));
      const fallbackMs = settings.queueFallbackMinutes * 60_000;
      const enrich = ctx.outputs.get("enrich") as EnrichOutput | null | undefined;
      const enriched = new Set((enrich?.read ?? []).map((r) => r.topicId));
      const noBudget = new Set(enrich?.noBudget ?? []);

      const writeDraft = async (draft: Draft) => {
        await deps.blobs.put(
          draftKey(ctx.slot, draft.topicId),
          JSON.stringify(draft),
          "application/json",
        );
        output.drafted.push({ topicId: draft.topicId, reason: draft.reason });
      };

      const draftFromJob = async (
        q: SummarizeQueue,
        job: ModelJob,
        reason: SummaryReason,
        current: ReadonlySet<string>,
      ): Promise<Draft | "gone" | "invalid"> => {
        const [request, answer] = await Promise.all([
          readRequest(deps.blobs, job),
          readAnswer(deps.blobs, job),
        ]);
        if (request === null || answer === null) return "gone";
        const offered = request.echoes.map((e) => e.id).filter((id) => current.has(id));
        const checked = checkAnswer(answer.answer, offered);
        if (!checked.ok) return "invalid";
        return {
          topicId: job.topicId,
          reason,
          offered,
          languages: [...request.languages],
          sourceTextRead: request.echoes.some((e) => typeof e.page === "string" && e.page !== ""),
          provider: q.name,
          model: reportedModel(job.model),
          promptVersion: job.promptVersion,
          answer: checked.value,
        };
      };

      const fromQueue = async (
        q: SummarizeQueue,
        topicId: string,
        reason: SummaryReason,
        request: JobRequest,
      ): Promise<"drafted" | "queued" | "chain"> => {
        const current = new Set(request.echoes.map((e) => e.id));
        const end = async (job: ModelJob, to: "expired" | "rejected") => {
          if (await moveJob(ctx.db, job.id, job.status, to)) {
            await recordCalls(ctx, "summarize", [
              jobCall(q.name, job, to === "rejected" ? "invalid" : "error"),
            ]);
            return true;
          }
          return false;
        };
        const used = await usedInSlot(ctx.db, topicId, ctx.slot);
        if (used) {
          const draft = await draftFromJob(q, used, reason, current);
          if (typeof draft === "object") {
            await writeDraft(draft);
            return "drafted";
          }
        }
        let job = await openJob(ctx.db, topicId);
        const stale =
          job !== null &&
          (job.reason !== reason ||
            (job.status === "pending" && job.promptVersion !== q.promptVersion));
        if (job && stale) {
          if (!(await end(job, "expired"))) return "queued";
          job = null;
        }
        if (job === null) {
          if (!on) return "chain";
          await createJob(
            ctx.db,
            deps.blobs,
            { topicId, reason, slot: ctx.slot, promptVersion: q.promptVersion, now: ctx.now() },
            request,
          );
          return "queued";
        }
        if (job.status === "answered") {
          const draft = await draftFromJob(q, job, reason, current);
          if (typeof draft === "object") {
            if (await moveJob(ctx.db, job.id, "answered", "used", { usedSlot: ctx.slot })) {
              await recordCalls(ctx, "summarize", [jobCall(q.name, job, "ok")]);
              await writeDraft(draft);
              return "drafted";
            }
            return "chain";
          }
          await end(job, draft === "invalid" ? "rejected" : "expired");
          return "chain";
        }
        if (job.status === "pending" && on && ctx.now() - job.createdAt < fallbackMs)
          return "queued";
        if (await end(job, "expired")) return "chain";
        return "queued";
      };

      for (const { topicId, reason } of outputOf<SelectOutput>(ctx, "select").selected) {
        const topic = await ctx.db
          .select({ name: topics.name, formedAt: topics.formedAt })
          .from(topics)
          .where(eq(topics.id, topicId))
          .get();
        if (
          topic &&
          reason === "formed" &&
          noBudget.has(topicId) &&
          topic.formedAt !== null &&
          slotStart(ctx.slot) - topic.formedAt < settings.firstSummaryWaitHours * 3_600_000
        ) {
          output.awaitingPages = [...(output.awaitingPages ?? []), topicId];
          continue;
        }
        const pages = enriched.has(topicId)
          ? await readEnriched(deps.blobs, ctx.slot, topicId)
          : new Map<string, string>();
        const cited = topic ? await topicEchoes(ctx.db, topicId, ctx.slot, pages) : [];
        if (!topic || cited.length === 0) {
          output.failed.push(topicId);
          continue;
        }
        const languages = modelLanguages(settings.languages);
        const input: JobRequest = { name: topic.name, echoes: cited, languages };

        if (queue !== null) {
          const part = await fromQueue(queue, topicId, reason, input);
          if (part === "drafted") continue;
          if (part === "queued") {
            output.queued = [...(output.queued ?? []), topicId];
            continue;
          }
        }
        if (driver === null) {
          output.noChain = [...(output.noChain ?? []), topicId];
          continue;
        }
        let answer: Awaited<ReturnType<ModelDriver["summarize"]>>;
        try {
          answer = await driver.summarize(input);
        } catch (err) {
          await recordCalls(ctx, "summarize", callsOf(err));
          output.failed.push(topicId);
          continue;
        }
        await recordCalls(ctx, "summarize", answer.calls);
        await writeDraft({
          topicId,
          reason,
          offered: cited.map((e) => e.id),
          languages,
          sourceTextRead: cited.some((e) => pages.has(e.id)),
          provider: answer.provider,
          model: answer.model,
          promptVersion: answer.promptVersion,
          answer: answer.value,
        });
      }
      if (driver === null && !on && output.drafted.length === 0)
        return { drafted: [], failed: output.failed, skipped: true };
      return output;
    },
  };
}

export function modelLanguages(languages: readonly Language[]): ModelLanguage[] {
  return [...new Set(languages)];
}
