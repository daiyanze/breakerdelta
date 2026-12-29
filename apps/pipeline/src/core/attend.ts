import { ATTENTION_AXES } from "@bd/contracts";
import { attentionScore, needsAttention, needsSecondVote } from "@bd/core";
import { echoes, topicAttention } from "@bd/db";
import { callsOf, type DriverEcho, type ModelDriver } from "@bd/judge";
import { asc, sql } from "drizzle-orm";
import { latestAttention } from "./compute.ts";
import { evaluateEvents } from "./events.ts";
import type { Step } from "./runner.ts";
import { readSettings } from "./settings.ts";
import { recordCalls } from "./usage.ts";

export interface AttendDeps {
  driver: ModelDriver | null;
  ignoreSourceDates?: boolean;
}

export interface AttendOutput {
  candidates: number;
  votes: number;
  secondVotes: number;
  failed: number;
  deferred: number;
  skipped?: "off" | "no-model";
}

export function attendStep(deps: AttendDeps): Step {
  return {
    name: "attend",
    async run(ctx): Promise<AttendOutput> {
      const { settings } = await readSettings(ctx.db, ctx.now());
      const output: AttendOutput = {
        candidates: 0,
        votes: 0,
        secondVotes: 0,
        failed: 0,
        deferred: 0,
      };
      const line = settings.attentionThreshold;
      if (line === 0) return { ...output, skipped: "off" };
      const attend = deps.driver?.attend;
      if (!attend) return { ...output, skipped: "no-model" };

      const open = new Map(
        (
          await evaluateEvents(ctx.db, ctx.slot, settings, {
            gateOpen: true,
            ignoreSourceDates: deps.ignoreSourceDates === true,
          })
        )
          .filter(
            (r) => r.row.state !== "echo" && (r.previous === null || r.previous.state === "echo"),
          )
          .map((r) => [r.row.topicId, r.row.participants] as const),
      );
      const rounds = await latestAttention(ctx.db, ctx.slot, [...open.keys()]);

      const work: { id: string; participants: number; vote: 1 | 2 }[] = [];
      for (const [id, participants] of open) {
        const round = rounds.get(id);
        if (round?.slot === ctx.slot) {
          if (round.votes === 1 && needsSecondVote(round.score, line, settings.attentionBand))
            work.push({ id, participants: round.participants, vote: 2 });
        } else if (needsAttention(participants, round?.participants ?? null, 1)) {
          work.push({ id, participants, vote: 1 });
        }
      }
      work.sort((a, b) => b.participants - a.participants || (a.id < b.id ? -1 : 1));
      output.candidates = work.length;

      let used = 0;
      for (const w of work) {
        if (used >= settings.attentionPerRun) {
          output.deferred++;
          continue;
        }
        const input = { echoes: await inputEchoes(ctx.db, w.id, settings.attentionEchoes) };
        if (input.echoes.length === 0) continue;
        let vote: 1 | 2 = w.vote;
        while (used < settings.attentionPerRun) {
          used++;
          let result: Awaited<ReturnType<typeof attend>>;
          try {
            result = await attend(input);
          } catch (err) {
            await recordCalls(ctx, "assign", callsOf(err));
            output.failed++;
            break;
          }
          await recordCalls(ctx, "assign", result.calls);
          const score = attentionScore(result.value, settings.attentionWeights);
          const axes = Object.fromEntries(
            ATTENTION_AXES.map((a) => [a, result.value.axes[a]]),
          ) as Record<(typeof ATTENTION_AXES)[number], number>;
          await ctx.db.insert(topicAttention).values({
            topicId: w.id,
            slot: ctx.slot,
            vote,
            participants: w.participants,
            contentType: result.value.type,
            ...axes,
            score,
            provider: result.provider,
            model: result.model,
            promptVersion: result.promptVersion,
            at: ctx.now(),
          });
          output.votes++;
          if (vote === 2) output.secondVotes++;
          if (vote === 1 && needsSecondVote(score, line, settings.attentionBand)) {
            vote = 2;
            continue;
          }
          break;
        }
      }
      return output;
    },
  };
}

async function inputEchoes(db: Parameters<Step["run"]>[0]["db"], topicId: string, limit: number) {
  const rows = await db
    .select({ id: echoes.id, title: echoes.title, excerpt: echoes.excerpt })
    .from(echoes)
    .where(sql`${echoes.topicId} = ${topicId}`)
    .orderBy(asc(echoes.firstSeenAt), asc(echoes.id))
    .limit(limit);
  return rows.map(
    (e): DriverEcho =>
      e.excerpt ? { id: e.id, title: e.title, summary: e.excerpt } : { id: e.id, title: e.title },
  );
}
