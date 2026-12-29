import { type Db, type MODEL_TASKS, modelCalls } from "@bd/db";
import type { ModelCall } from "@bd/judge";
import { asc, sql } from "drizzle-orm";
import type { StepContext } from "./runner.ts";

export type ModelTask = (typeof MODEL_TASKS)[number];

export async function recordCalls(
  ctx: StepContext,
  task: ModelTask,
  calls: readonly ModelCall[],
): Promise<void> {
  const at = ctx.now();
  const [head, ...rest] = calls.map((c) =>
    ctx.db.insert(modelCalls).values({
      slot: ctx.slot,
      task,
      provider: c.provider,
      model: c.model,
      promptVersion: c.promptVersion,
      outcome: c.outcome,
      fallback: c.fallback,
      promptTokens: c.usage.promptTokens ?? null,
      completionTokens: c.usage.completionTokens ?? null,
      totalTokens: c.usage.totalTokens ?? null,
      failure: c.failure ?? null,
      httpStatus: c.status ?? null,
      retryAfterSeconds: c.retryAfterSeconds ?? null,
      limitWindow: c.limitWindow ?? null,
      at,
    }),
  );
  if (head) await ctx.db.batch([head, ...rest]);
}

export interface DailyUsage {
  day: string;
  task: ModelTask;
  provider: string;
  model: string;
  calls: number;
  failed: number;
  fallbacks: number;
  promptTokens: number;
  completionTokens: number;
  totalTokens: number;
  withoutUsage: number;
}

export async function usageByDay(
  db: Db,
  range: { fromDay?: string; toDay?: string } = {},
): Promise<DailyUsage[]> {
  const day = sql<string>`substr(${modelCalls.slot}, 1, 8)`;
  const where = [
    range.fromDay === undefined ? undefined : sql`${day} >= ${range.fromDay}`,
    range.toDay === undefined ? undefined : sql`${day} <= ${range.toDay}`,
  ].filter((w) => w !== undefined);
  const rows = await db
    .select({
      day,
      task: modelCalls.task,
      provider: modelCalls.provider,
      model: modelCalls.model,
      calls: sql<number>`count(*)`,
      failed: sql<number>`sum(${modelCalls.outcome} <> 'ok')`,
      fallbacks: sql<number>`sum(${modelCalls.fallback})`,
      promptTokens: sql<number>`coalesce(sum(${modelCalls.promptTokens}), 0)`,
      completionTokens: sql<number>`coalesce(sum(${modelCalls.completionTokens}), 0)`,
      totalTokens: sql<number>`coalesce(sum(${modelCalls.totalTokens}), 0)`,
      withoutUsage: sql<number>`sum(${modelCalls.totalTokens} IS NULL)`,
    })
    .from(modelCalls)
    .where(where.length === 0 ? undefined : sql.join(where, sql` AND `))
    .groupBy(day, modelCalls.task, modelCalls.provider, modelCalls.model)
    .orderBy(asc(day), asc(modelCalls.task), asc(modelCalls.provider), asc(modelCalls.model));
  return rows.map((r) => ({
    ...r,
    calls: Number(r.calls),
    failed: Number(r.failed),
    fallbacks: Number(r.fallbacks),
    promptTokens: Number(r.promptTokens),
    completionTokens: Number(r.completionTokens),
    totalTokens: Number(r.totalTokens),
    withoutUsage: Number(r.withoutUsage),
  }));
}
