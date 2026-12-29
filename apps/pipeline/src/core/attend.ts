/**
 * The attend step (#675, v2 wave algorithm #679): score the topics that have
 * reached the participant threshold but are not waves yet, so compute can
 * hold back those that matter little (the attention gate). Runs after
 * assign and before compute.
 *
 * 1. **Off.** With `attentionThreshold` 0 there is no gate and no call.
 *    With no attend model (no assign chain, or no attend prompt) the step
 *    is skipped: topics then wait, since compute needs a score to form one.
 * 2. **Candidates.** Topics radar would move out of echo were the gate open
 *    (`evaluateEvents` with `gateOpen`; ADR 0038, section 4), never scored
 *    or with their participants doubled since (`needsAttention`). Most
 *    participants first, then by id; at most `attentionPerRun` model calls a
 *    run.
 * 3. **Input.** The topic's earliest `attentionEchoes` echoes, by id, title
 *    and excerpt. No source, group, URL or count: the scorer must not
 *    reward who reported it.
 * 4. **Votes.** The model gives a content type and five axes
 *    (`AttentionResultSchema`, no total); code computes the score with
 *    `attentionWeights` (`attentionScore`) and stores one row per vote. A
 *    first score within `attentionBand` of the threshold gets a second vote;
 *    the round's score is the floor of their mean (`roundScore`). A failed
 *    call stores nothing: the topic is tried again next run.
 *
 * A resumed attempt goes on from the rows this slot already has, so no vote
 * is asked twice. The calls are recorded in `model_calls` under the task
 * `assign`, whose chain they use (the table's task names are fixed by
 * migration 0003); their prompt version, `attend-v1`, tells them apart.
 * Fetched text goes only into the tool-less call (invariant 6); the output
 * holds counts only.
 */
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
  /** The assign chain with the attend prompt; null or without `attend`: no model. */
  driver: ModelDriver | null;
  /** Recorded fixtures' dates are the recording's: no echo is stale (#655). */
  ignoreSourceDates?: boolean;
}

/** What the step returns; the runner stores it in `run_steps.output`. Counts only. */
export interface AttendOutput {
  /** Topics that needed a round this run. */
  candidates: number;
  /** Votes stored. */
  votes: number;
  /** Second votes among them. */
  secondVotes: number;
  /** Model calls that failed (their topics wait for the next run). */
  failed: number;
  /** Topics left for the next run by `attentionPerRun`. */
  deferred: number;
  /** Set when there was no gate (`off`) or no attend model (`no-model`). */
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

      // What would leave echo with the gate open, and its participants. A topic
      // the belong step holds (ADR 0047) stays an echo there: no vote.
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

      // The topics that need a vote this run: a new round, or the second
      // vote of this slot's round when an earlier attempt stopped before it.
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
            // The error may quote the model's answer: count it, keep only its calls.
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

/** A topic's earliest echoes, by first sighting, as the scorer sees them. */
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
