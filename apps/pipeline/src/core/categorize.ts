/**
 * The categorize step (ADR 0044; owner, 2026-12-21): a category for each recent wave
 * that has none. The assign model names a category only when it makes a
 * topic (#655), and often leaves it out; a topic with none falls into the
 * report's "Other" section, which had grown to most of the page (98 of 111
 * waves on the board of 2026-12-20).
 *
 * 1. **Off.** With `categorizePerRun` 0, no `topicCategories`, or no
 *    categorize model (no summarize chain, or no categorize prompt), the
 *    step is skipped. The job queue (ADR 0025) does not answer it.
 * 2. **Which.** Topics a run made (not imported, not merged away) with no
 *    category that stood as a wave at a run in the last `LOOKBACK_DAYS`,
 *    tallest first by their highest point then, at most `categorizePerRun`:
 *    so the reports of the month are filled first by their largest waves.
 * 3. **Input.** Each by a ref (`t1`, `t2`, ...): its English title (the
 *    latest published summary's, else the name assign gave it) and that
 *    summary's English body when there is one. No height, rank, count,
 *    source or address (invariants 1 and 2).
 * 4. **Checks** (`validateCategories`). A ref it was not given, one named
 *    twice, or a key not in `topicCategories` is dropped; the rest stand.
 * 5. **Write.** `topics.category`, only where it is still null: a category
 *    assign or the desk gave is never changed. A topic left without one is
 *    asked again next run.
 *
 * The calls are recorded in `model_calls` under the task `summarize`, whose
 * chain they use; their prompt version (`CATEGORIZE_VERSION`) tells them
 * apart. The output holds counts only (invariant 6).
 */
import type { CategorizeResult } from "@bd/contracts";
import { slotId, slotStart } from "@bd/core";
import { type CategorizeInput, callsOf, type ModelDriver } from "@bd/judge";
import { sql } from "drizzle-orm";
import type { Step } from "./runner.ts";
import { readSettings } from "./settings.ts";
import { recordCalls } from "./usage.ts";

/** How far back a wave counts as recent: a month's report and then some. */
export const LOOKBACK_DAYS = 31;
const DAY_MS = 86_400_000;

export interface CategorizeDeps {
  /** The summarize chain with the categorize prompt; null: no model, skipped. */
  driver: ModelDriver | null;
}

export interface CategorizeOutput {
  /** Topics asked about, given a category, and left without one. */
  asked: number;
  categorized: number;
  dropped: number;
  failed: number;
  skipped?: "off" | "no-model" | "none";
}

/** A topic as offered, with the ref the answer names it by. */
export interface OfferedTopic {
  ref: string;
  id: string;
  title: string;
  summary?: string;
}

/**
 * The categories code accepts from an answer, by topic id: a ref it was
 * given, named once, with a key it offered. Pure; exported for tests and
 * the eval.
 */
export function validateCategories(
  answer: CategorizeResult,
  offered: readonly Pick<OfferedTopic, "ref" | "id">[],
  categories: readonly string[],
): Map<string, string> {
  const ids = new Map(offered.map((t) => [t.ref, t.id]));
  const allowed = new Set(categories);
  const named = new Map<string, number>();
  for (const c of answer.categories) named.set(c.ref, (named.get(c.ref) ?? 0) + 1);
  const out = new Map<string, string>();
  for (const c of answer.categories) {
    const id = ids.get(c.ref);
    if (id === undefined || named.get(c.ref) !== 1 || !allowed.has(c.category)) continue;
    out.set(id, c.category);
  }
  return out;
}

/** The call's input from the offered topics. Pure; exported for tests. */
export function categorizeInput(
  offered: readonly OfferedTopic[],
  categories: readonly string[],
): CategorizeInput {
  return {
    topics: offered.map((t) => ({
      ref: t.ref,
      title: t.title,
      ...(t.summary === undefined ? {} : { summary: t.summary }),
    })),
    categories,
  };
}

export function categorizeStep(deps: CategorizeDeps): Step {
  return {
    name: "categorize",
    async run(ctx): Promise<CategorizeOutput> {
      const nowMs = ctx.now();
      const { settings } = await readSettings(ctx.db, nowMs);
      const output: CategorizeOutput = { asked: 0, categorized: 0, dropped: 0, failed: 0 };
      const categories = settings.topicCategories;
      if (settings.categorizePerRun === 0 || categories.length === 0)
        return { ...output, skipped: "off" };
      const categorize = deps.driver?.categorize;
      if (!categorize) return { ...output, skipped: "no-model" };

      // Slots sort as text.
      const since = slotId(slotStart(ctx.slot) - LOOKBACK_DAYS * DAY_MS, 1);
      const rows = await ctx.db.values<[string, string, string | null, string | null]>(sql`
        SELECT t.id, t.name,
          (SELECT x.title FROM summaries s JOIN summary_texts x ON x.summary_id = s.id
            WHERE s.topic_id = t.id AND s.status = 'published' AND x.lang = 'en'
            ORDER BY s.version DESC LIMIT 1),
          (SELECT x.body FROM summaries s JOIN summary_texts x ON x.summary_id = s.id
            WHERE s.topic_id = t.id AND s.status = 'published' AND x.lang = 'en'
            ORDER BY s.version DESC LIMIT 1)
        FROM topics t
        JOIN (SELECT topic_id, MAX(height) AS peak FROM wave_points
          WHERE state = 'up' AND slot >= ${since} AND slot <= ${ctx.slot}
          GROUP BY topic_id) p ON p.topic_id = t.id
        WHERE t.category IS NULL AND t.merged_into IS NULL AND t.imported_from IS NULL
        ORDER BY p.peak DESC, t.id
        LIMIT ${settings.categorizePerRun}`);
      if (rows.length === 0) return { ...output, skipped: "none" };
      const offered: OfferedTopic[] = rows.map(([id, name, title, body], i) => ({
        ref: `t${i + 1}`,
        id,
        title: title ?? name,
        ...(body === null ? {} : { summary: body }),
      }));
      output.asked = offered.length;

      let result: Awaited<ReturnType<typeof categorize>>;
      try {
        result = await categorize(categorizeInput(offered, categories));
      } catch (err) {
        // The error may quote the model's answer: count it, keep only its calls.
        await recordCalls(ctx, "summarize", callsOf(err));
        return { ...output, failed: 1 };
      }
      await recordCalls(ctx, "summarize", result.calls);
      const kept = validateCategories(result.value, offered, categories);
      const pairs = [...kept].map(([id, category]) => ({ id, category }));
      if (pairs.length > 0) {
        await ctx.db.run(sql`UPDATE topics SET category = (
            SELECT json_extract(value, '$.category') FROM json_each(${JSON.stringify(pairs)})
            WHERE json_extract(value, '$.id') = topics.id)
          WHERE category IS NULL AND id IN (
            SELECT json_extract(value, '$.id') FROM json_each(${JSON.stringify(pairs)}))`);
      }
      output.categorized = pairs.length;
      output.dropped = offered.length - pairs.length;
      return output;
    },
  };
}
