import type { Language, ModelLanguage } from "@bd/contracts";
import { type SummaryReason, slotStart } from "@bd/core";
import { type Db, echoes, topics } from "@bd/db";
import { callsOf, type DriverEcho, type ModelDriver } from "@bd/judge";
import type { Blobs } from "@bd/ports";
import { and, asc, eq, lte } from "drizzle-orm";
import { type EnrichOutput, readEnriched } from "./enrich.ts";
import type { Step, StepContext } from "./runner.ts";
import type { SelectOutput } from "./select.ts";
import { readSettings } from "./settings.ts";
import { recordCalls } from "./usage.ts";

export interface SummarizeDeps {
  driver: ModelDriver | null;
  blobs: Blobs;
}

export interface SummarizeOutput {
  drafted: { topicId: string; reason: SummaryReason }[];
  failed: string[];
  skipped?: true;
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
      if (driver === null) return { ...output, skipped: true };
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
        const input = { name: topic.name, echoes: cited, languages };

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
      return output;
    },
  };
}

export function modelLanguages(languages: readonly Language[]): ModelLanguage[] {
  return [...new Set(languages)];
}
