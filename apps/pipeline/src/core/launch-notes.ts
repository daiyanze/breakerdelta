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

export const EXCERPT_CHARS = 400;

const INSERT_ROWS = 10;

export interface LaunchNotesDeps {
  driver: ModelDriver | null;
  db: Database | null;
}

export interface LaunchNotesOutput {
  asked: number;
  written: number;
  dropped: number;
  failed: number;
  skipped?: "off" | "no-model" | "none";
}

export interface OfferedLaunch {
  ref: string;
  id: string;
  title: string;
  site: string;
  excerpt?: string;
}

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
        await recordCalls(ctx, "summarize", callsOf(err));
        return { ...output, failed: 1 };
      }
      await recordCalls(ctx, "summarize", result.calls);
      const kept = validateLaunchNotes(result.value, offered, languages);
      const rows = [...kept].flatMap(([echoId, texts]) =>
        withTraditional(texts).map((t) => ({
          echoId,
          lang: t.lang as string,
          slot: board,
          text: t.text,
          writer: result.provider,
          model: result.model,
          promptVersion: result.promptVersion,
          createdAt: nowMs,
        })),
      );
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
