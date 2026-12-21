/**
 * The launch-notes step (ADR 0045; owner, 2026-12-21, "做"): one line on
 * what each new launch (新品) is and how to try it. The lane lists launches
 * by their source's own title, which often says little; the line says what
 * the thing is.
 *
 * 1. **Off.** With `launchNotesPerRun` 0, or no launch model (no
 *    summarize chain, or no launch prompt), the step is skipped. The job
 *    queue (ADR 0025) does not answer it.
 * 2. **Which.** The lane of the site's latest board (`Edition.launches`,
 *    as code ranked it; this run's own shows once the run is done, so a
 *    launch gets its line a run after it first shows), those with no line yet, in the lane's order, at most
 *    `launchNotesPerRun`. A launch the model leaves out is asked again at
 *    the next run while it is on the lane (`launchHours`).
 * 3. **Input.** Each by a ref (`l1`, `l2`, ...): its source's own title,
 *    its fetch group's name and its excerpt cut to `EXCERPT_CHARS`. No id,
 *    address, height, rank or count (invariants 1 and 2).
 * 4. **Checks** (`validateLaunchNotes`). A ref it was not given or named
 *    twice, a note without every language asked, or a text with an
 *    address its title and excerpt do not hold, or with markup, is
 *    dropped; the rest stand.
 * 5. **Write.** New rows in `launch_notes`, one per launch and language,
 *    under the slot of the board it was asked from, so the site shows it
 *    at once; the Traditional Chinese with the Simplified (ADR 0032). Rows are only
 *    added (invariant 4).
 *
 * The calls are recorded in `model_calls` under the task `summarize`, whose
 * chain they use; their prompt version (`LAUNCH_VERSION`) tells them apart.
 * The output holds counts only (invariant 6).
 */
import type { Language, Launch, LaunchNoteResult } from "@bd/contracts";
import { launchNotes } from "@bd/db";
import { callsOf, type LaunchNoteInput, type ModelDriver } from "@bd/judge";
import type { Database } from "@bd/ports";
import { createDatabaseReadQueries } from "@bd/queries";
import { sql } from "drizzle-orm";
import { nameCitesNoAddress, writesNoMarkup } from "./assign.ts";
import type { Step } from "./runner.ts";
import { readSettings } from "./settings.ts";
import { modelLanguages } from "./summarize.ts";
import { withTraditional } from "./traditional.ts";
import { recordCalls } from "./usage.ts";

/** The most of a launch's excerpt the model is given. */
export const EXCERPT_CHARS = 400;

/** Rows a statement: 8 columns each, under D1's 100 bound parameters. */
const INSERT_ROWS = 10;

export interface LaunchNotesDeps {
  /** The summarize chain with the launch prompt; null or without `launch`: no model. */
  driver: ModelDriver | null;
  /** The content database, for the read queries; null: the step is skipped. */
  db: Database | null;
}

export interface LaunchNotesOutput {
  /** Launches asked about, given a line, and left without one. */
  asked: number;
  written: number;
  dropped: number;
  failed: number;
  skipped?: "off" | "no-model" | "none";
}

/** A launch as offered, with the ref the answer names it by. */
export interface OfferedLaunch {
  ref: string;
  id: string;
  title: string;
  site: string;
  excerpt?: string;
}

/**
 * The lines code accepts from an answer, by echo id, each with one text
 * per language asked: an offered ref, named once, every language asked
 * and no other, each text naming no address its launch's title and
 * excerpt do not hold, and holding no markup. Pure; exported for tests
 * and the eval.
 */
export function validateLaunchNotes(
  answer: LaunchNoteResult,
  offered: readonly Pick<OfferedLaunch, "ref" | "id" | "title" | "excerpt">[],
  languages: readonly string[],
): Map<string, { lang: Language; text: string }[]> {
  const byRef = new Map(offered.map((l) => [l.ref, l]));
  const asked = [...new Set(languages)];
  const named = new Map<string, number>();
  for (const n of answer.notes) named.set(n.ref, (named.get(n.ref) ?? 0) + 1);
  const out = new Map<string, { lang: Language; text: string }[]>();
  for (const note of answer.notes) {
    const launch = byRef.get(note.ref);
    if (launch === undefined || named.get(note.ref) !== 1) continue;
    const langs = note.texts.map((t) => t.lang as string);
    if (
      langs.length !== asked.length ||
      new Set(langs).size !== langs.length ||
      !asked.every((l) => langs.includes(l))
    )
      continue;
    const reference = `${launch.title}\n${launch.excerpt ?? ""}`;
    const texts = note.texts.map((t) => ({ lang: t.lang, text: t.text.trim() }));
    if (
      !texts.every(
        (t) => t.text !== "" && nameCitesNoAddress(t.text, reference) && writesNoMarkup(t.text),
      )
    )
      continue;
    out.set(launch.id, texts);
  }
  return out;
}

/** The call's input from the offered launches. Pure; exported for tests. */
export function launchInput(
  offered: readonly OfferedLaunch[],
  languages: LaunchNoteInput["languages"],
): LaunchNoteInput {
  return {
    launches: offered.map((l) => ({
      ref: l.ref,
      title: l.title,
      site: l.site,
      ...(l.excerpt === undefined ? {} : { excerpt: l.excerpt }),
    })),
    languages,
  };
}

/** The launches of the lane still without a line, in its order, at most `limit`. Pure. */
export function wanting(launches: readonly Launch[], limit: number): Launch[] {
  return launches.filter((l) => l.notes.length === 0).slice(0, limit);
}

export function launchNotesStep(deps: LaunchNotesDeps): Step {
  return {
    name: "launch-notes",
    async run(ctx): Promise<LaunchNotesOutput> {
      const nowMs = ctx.now();
      const { settings } = await readSettings(ctx.db, nowMs);
      const output: LaunchNotesOutput = { asked: 0, written: 0, dropped: 0, failed: 0 };
      if (settings.launchNotesPerRun === 0 || settings.launchShown === 0)
        return { ...output, skipped: "off" };
      const launch = deps.driver?.launch;
      if (!launch || deps.db === null) return { ...output, skipped: "no-model" };
      const queries = createDatabaseReadQueries({
        db: deps.db,
        clock: { now: () => nowMs },
        writerOutsideSettings: false,
      });
      // The site's latest board: this run's own shows once the run is done.
      const edition = await queries.edition();
      const todo = wanting(edition?.launches ?? [], settings.launchNotesPerRun);
      if (edition === null || todo.length === 0) return { ...output, skipped: "none" };
      const board = edition.slot;

      const ids = todo.map((l) => l.id);
      const excerpts = new Map(
        await ctx.db.values<[string, string | null]>(sql`
          SELECT id, excerpt FROM echoes
          WHERE id IN (SELECT value FROM json_each(${JSON.stringify(ids)}))`),
      );
      const offered: OfferedLaunch[] = todo.map((l, i) => {
        const excerpt = excerpts.get(l.id)?.trim().slice(0, EXCERPT_CHARS);
        return {
          ref: `l${i + 1}`,
          id: l.id,
          title: l.sourceHeadline.text,
          site: l.groupName,
          ...(excerpt ? { excerpt } : {}),
        };
      });
      output.asked = offered.length;

      const languages = modelLanguages(settings.languages);
      let result: Awaited<ReturnType<typeof launch>>;
      try {
        result = await launch(launchInput(offered, languages));
      } catch (err) {
        // The error may quote the model's answer: count it, keep only its calls.
        await recordCalls(ctx, "summarize", callsOf(err));
        return { ...output, failed: 1 };
      }
      await recordCalls(ctx, "summarize", result.calls);
      const kept = validateLaunchNotes(result.value, offered, languages);
      const rows = [...kept].flatMap(([echoId, texts]) =>
        withTraditional(texts).map((t) => ({
          echoId,
          lang: t.lang as string,
          // The board it was asked from: the site shows it with that board on.
          slot: board,
          text: t.text,
          writer: result.provider,
          model: result.model,
          promptVersion: result.promptVersion,
          createdAt: nowMs,
        })),
      );
      // A few rows a statement, under D1's bound parameters; a retried
      // attempt of this slot keeps the rows it wrote.
      for (let i = 0; i < rows.length; i += INSERT_ROWS)
        await ctx.db
          .insert(launchNotes)
          .values(rows.slice(i, i + INSERT_ROWS))
          .onConflictDoNothing();
      output.written = kept.size;
      output.dropped = offered.length - kept.size;
      return output;
    },
  };
}
