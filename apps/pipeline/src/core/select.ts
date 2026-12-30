import { newHeadlines, type SummaryReason, selectForSummary, summaryDue } from "@bd/core";
import { type Db, echoes, runSteps, topics, wavePoints } from "@bd/db";
import { and, asc, desc, eq, isNull, lt, sql } from "drizzle-orm";
import type { Step } from "./runner.ts";
import { readSettings } from "./settings.ts";

export interface SelectOutput {
  selected: { topicId: string; reason: SummaryReason }[];
  waiting: string[];
}

const CHUNK = 500;

function chunks<T>(rows: readonly T[]): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < rows.length; i += CHUNK) out.push(rows.slice(i, i + CHUNK));
  return out;
}

async function waitedBefore(db: Db, slot: string): Promise<string[]> {
  const row = await db
    .select({ output: runSteps.output })
    .from(runSteps)
    .where(and(eq(runSteps.step, "select"), eq(runSteps.status, "done"), lt(runSteps.slot, slot)))
    .orderBy(desc(runSteps.slot))
    .limit(1)
    .get();
  const waiting = row?.output ? (JSON.parse(row.output) as Partial<SelectOutput>).waiting : [];
  return Array.isArray(waiting) ? waiting.filter((id) => typeof id === "string") : [];
}

export function selectStep(): Step {
  return {
    name: "select",
    async run(ctx): Promise<SelectOutput> {
      const { settings } = await readSettings(ctx.db, ctx.now());

      const waves = await ctx.db
        .select({
          topicId: wavePoints.topicId,
          height: wavePoints.height,
          published: sql<string | null>`(SELECT MAX(s.slot) FROM summaries s
            WHERE s.topic_id = wave_points.topic_id AND s.status = 'published'
              AND s.slot <= ${ctx.slot})`,
        })
        .from(wavePoints)
        .innerJoin(topics, eq(topics.id, wavePoints.topicId))
        .where(
          and(eq(wavePoints.slot, ctx.slot), eq(wavePoints.state, "up"), isNull(topics.mergedInto)),
        )
        .orderBy(asc(wavePoints.topicId));

      const published = new Map(
        waves.flatMap((w) => (w.published === null ? [] : [[w.topicId, w.published] as const])),
      );
      const titles = new Map<string, { known: string[]; fresh: string[] }>();
      for (const part of chunks([...published.keys()])) {
        const rows = await ctx.db
          .select({ topicId: echoes.topicId, title: echoes.title, firstSlot: echoes.firstSlot })
          .from(echoes)
          .where(
            sql`${echoes.topicId} IN (SELECT value FROM json_each(${JSON.stringify(part)}))
              AND ${echoes.firstSlot} <= ${ctx.slot}`,
          );
        for (const r of rows) {
          const since = r.topicId === null ? undefined : published.get(r.topicId);
          if (r.topicId === null || since === undefined) continue;
          const own = titles.get(r.topicId) ?? { known: [], fresh: [] };
          (r.firstSlot > since ? own.fresh : own.known).push(r.title);
          titles.set(r.topicId, own);
        }
      }
      const newEchoes = (topicId: string) => {
        const own = titles.get(topicId);
        return own ? newHeadlines(own.fresh, own.known) : 0;
      };

      const candidates = waves.flatMap((w) => {
        const reason = summaryDue(
          { published: w.published !== null, newEchoes: newEchoes(w.topicId) },
          settings.rewriteAfterNewEchoes,
        );
        return reason === null ? [] : [{ id: w.topicId, height: w.height, reason }];
      });

      const { selected, waiting } = selectForSummary(
        candidates,
        settings.summariesPerRun,
        await waitedBefore(ctx.db, ctx.slot),
      );
      return {
        selected: selected.map((c) => ({ topicId: c.id, reason: c.reason })),
        waiting: waiting.map((c) => c.id),
      };
    },
  };
}
