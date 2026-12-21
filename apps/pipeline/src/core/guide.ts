/**
 * The guide step (ADR 0039; owner, 2026-12-20): the article that leads a
 * reader through a period's report, written by a model from the waves'
 * published summaries. Runs after commit and before publish, with the
 * run's other model work. It reads the report through the read query layer
 * (`@bd/queries`), as the mail step reads an edition: the report as the
 * site shows it while this run is going, which is the board of the latest
 * finished run. The site shows a version once the run that wrote it has
 * finished.
 *
 * 1. **Off.** A kind whose `guideHours` is 0 gets no guide. With no guide
 *    model (no summarize chain, or no guide prompt) or no read handle the
 *    step is skipped. The job queue (ADR 0025) does not answer guides.
 * 2. **Due.** For each kind (daily, weekly, monthly), in this order:
 *    - the period before the current one that has a report (`recent[0]`),
 *      when it has no version marked `final` yet: its last version;
 *    - the current period, when it has no version, or its latest version
 *      (published or discarded) is from a run at least `guideHours` of
 *      that kind before this one.
 *    Last versions go first. At most `guidesPerRun` calls a run; the rest
 *    are due again next run (`deferred`).
 * 3. **Input.** That report's first
 *    `guideWaves` waves by peak: those with a published summary, each by a
 *    ref (`w1`, `w2`, ...), its title, that summary, its category and
 *    whether it formed in the period. No height, rank, count, source or
 *    address (invariants 1 and 2). A period with fewer than
 *    `GUIDE_MIN_WAVES` such waves gets no call.
 * 4. **Checks** (`validateGuide`). The answer is published only when one
 *    text per asked language is there, every ref is one it was given and
 *    none is written inside a text, no text holds an address or markup
 *    (`nameCitesNoAddress`, `writesNoMarkup`), and no name or figure is
 *    missing from the titles and summaries it was given
 *    (`unsupportedFacts`, #659). Otherwise the version is recorded as
 *    discarded with the check's name and no text; the site keeps showing
 *    the period's latest published version, or none.
 * 5. **Write.** One `report_guides` row and its `report_guide_texts`
 *    (Traditional Chinese with the Simplified, ADR 0032). Rows are only
 *    added (invariant 4). The id is derived from the slot, kind and period,
 *    so a retried attempt writes nothing twice.
 *
 * A failed call writes no row: the guide is due again next run. The calls
 * are recorded in `model_calls` under the task `summarize`, whose chain
 * they use; their prompt version (`GUIDE_VERSION`) tells them apart. The output
 * holds kinds, periods, counts and check names only (invariant 6).
 */
import {
  GUIDE_MIN_WAVES,
  type GuideResult,
  GuideResultSchema,
  type Language,
  type Report,
  type ReportKind,
  ReportKindSchema,
} from "@bd/contracts";
import { slotStart, unsupportedFacts } from "@bd/core";
import { reportGuides, reportGuideTexts, topics } from "@bd/db";
import { callsOf, type GuideInput, type ModelDriver } from "@bd/judge";
import type { Database } from "@bd/ports";
import { createDatabaseReadQueries } from "@bd/queries";
import { and, desc, eq, max, sql } from "drizzle-orm";
import { nameCitesNoAddress, writesNoMarkup } from "./assign.ts";
import { sha256 } from "./commit.ts";
import type { Step } from "./runner.ts";
import { readSettings } from "./settings.ts";
import { modelLanguages } from "./summarize.ts";
import { withTraditional } from "./traditional.ts";
import { recordCalls } from "./usage.ts";

const HOUR_MS = 3_600_000;
const KINDS = ReportKindSchema.options;

export interface GuideDeps {
  /** The summarize chain with the guide prompt; null or without `guide`: no model. */
  driver: ModelDriver | null;
  /** The content database, for the read queries; null: the step is skipped. */
  db: Database | null;
}

/** Why a guide was discarded: the first check it failed. */
export type GuideCheck = "contract" | "languages" | "ref" | "address" | "markup" | "facts";

/** What the step returns; the runner stores it in `run_steps.output`. No model text. */
export interface GuideOutput {
  written: { kind: ReportKind; period: string; final: boolean }[];
  discarded: { kind: ReportKind; period: string; check: GuideCheck }[];
  /** Model calls that failed (their guides are due again next run). */
  failed: number;
  /** Guides left for the next run by `guidesPerRun`. */
  deferred: number;
  /** Set when every kind is off (`off`) or there is no guide model (`no-model`). */
  skipped?: "off" | "no-model";
}

/** One wave as offered: what the model saw of it, and the topic a ref stands for. */
export interface OfferedWave {
  ref: string;
  slug: string;
  title: string;
  summary: string;
  category: string | null;
  formed: boolean;
  /** Every title and summary of the wave the site holds, the texts facts are checked against. */
  reference: string;
}

/** The first language of `order` a wave has a summary in; `en` first when it is among them. */
function pick<T extends { lang: string }>(texts: readonly T[], order: readonly string[]) {
  return order.map((lang) => texts.find((t) => t.lang === lang)).find((t) => t !== undefined);
}

/**
 * The waves of a report the writer is shown: those with a published
 * summary, in the report's order, each under its ref. Pure; exported for
 * tests and the eval.
 */
export function offeredWaves(report: Report, languages: readonly Language[]): OfferedWave[] {
  const order = ["en", ...languages.filter((l) => l !== "en")];
  const out: OfferedWave[] = [];
  for (const wave of report.waves) {
    const summary = pick(wave.summaries, order);
    if (summary === undefined) continue;
    const title = wave.headlines.find((h) => h.lang === summary.lang) ?? wave.sourceHeadline;
    out.push({
      ref: `w${out.length + 1}`,
      slug: wave.slug,
      title: title.text,
      summary: summary.text,
      category: wave.category,
      formed: wave.formed,
      reference: [
        wave.sourceHeadline.text,
        ...wave.headlines.map((h) => h.text),
        ...wave.shortTitles.map((h) => h.text),
        ...wave.summaries.map((s) => s.text),
      ].join("\n"),
    });
  }
  return out;
}

export type GuideVerdict = { ok: true; value: GuideResult } | { ok: false; check: GuideCheck };

/** A ref written out in a text: `w3`, `(w12)`. */
const REF_IN_TEXT = /(?<![A-Za-z0-9])w\d{1,2}(?![A-Za-z0-9])/;

/**
 * Whether a guide may be published. `refs` are the refs the call offered,
 * `languages` the languages it asked for, `reference` the titles and
 * summaries it was given: the only text an address-like word, a name or a
 * figure may come from. Pure; exported for tests and the eval.
 */
export function validateGuide(
  answer: unknown,
  refs: readonly string[],
  languages: readonly string[],
  reference: string,
): GuideVerdict {
  const parsed = GuideResultSchema.safeParse(answer);
  if (!parsed.success) return { ok: false, check: "contract" };
  const value = parsed.data;
  const langs = value.texts.map((t) => t.lang);
  const asked = [...new Set(languages)];
  if (
    langs.length !== asked.length ||
    new Set(langs).size !== langs.length ||
    !asked.every((l) => langs.includes(l as (typeof langs)[number]))
  ) {
    return { ok: false, check: "languages" };
  }
  const offered = new Set(refs);
  const paragraphs = value.texts.flatMap((t) => t.paragraphs);
  if (!paragraphs.every((p) => p.refs.every((r) => offered.has(r)))) {
    return { ok: false, check: "ref" };
  }
  const written = value.texts.flatMap((t) => [t.title, ...t.paragraphs.map((p) => p.text)]);
  if (written.some((text) => REF_IN_TEXT.test(text))) return { ok: false, check: "ref" };
  if (!written.every((text) => nameCitesNoAddress(text, reference))) {
    return { ok: false, check: "address" };
  }
  if (!written.every(writesNoMarkup)) return { ok: false, check: "markup" };
  if (unsupportedFacts(written, reference).length > 0) return { ok: false, check: "facts" };
  return { ok: true, value };
}

/** The id of a period's guide written at one slot. */
export async function guideId(slot: string, kind: ReportKind, period: string): Promise<string> {
  return `g${(await sha256(`${slot}:${kind}:${period}`)).slice(0, 24)}`;
}

/** The model's input for the offered waves. */
export function guideInput(
  kind: ReportKind,
  final: boolean,
  waves: readonly OfferedWave[],
  languages: GuideInput["languages"],
): GuideInput {
  return {
    kind,
    final,
    languages,
    waves: waves.map((w) => ({
      ref: w.ref,
      title: w.title,
      summary: w.summary,
      ...(w.category === null ? {} : { category: w.category }),
      formed: w.formed,
    })),
  };
}

export function guideStep(deps: GuideDeps): Step {
  return {
    name: "guide",
    async run(ctx): Promise<GuideOutput> {
      const nowMs = ctx.now();
      const { settings } = await readSettings(ctx.db, nowMs);
      const output: GuideOutput = { written: [], discarded: [], failed: 0, deferred: 0 };
      const kinds = KINDS.filter((k) => settings.guideHours[k] > 0);
      if (kinds.length === 0 || settings.guidesPerRun === 0) return { ...output, skipped: "off" };
      const guide = deps.driver?.guide;
      if (!guide || deps.db === null) return { ...output, skipped: "no-model" };
      const queries = createDatabaseReadQueries({
        db: deps.db,
        clock: { now: () => nowMs },
        writerOutsideSettings: false,
      });
      const at = slotStart(ctx.slot);
      const limit = settings.guideWaves;

      // What is due: last versions of the periods just over, then the open ones.
      type Work = { kind: ReportKind; period: string; final: boolean; report: Report };
      const finals: Work[] = [];
      const open: Work[] = [];
      for (const kind of kinds) {
        const current = await queries.report({ kind, limit });
        if (current === null) continue;
        const before = current.recent[0];
        if (before !== undefined) {
          const done = await ctx.db
            .select({ id: reportGuides.id })
            .from(reportGuides)
            .where(
              and(
                eq(reportGuides.kind, kind),
                eq(reportGuides.period, before),
                eq(reportGuides.final, true),
              ),
            )
            .limit(1)
            .get();
          if (done === undefined) {
            const report = await queries.report({ kind, period: before, limit });
            if (report?.complete) finals.push({ kind, period: before, final: true, report });
          }
        }
        const latest = await ctx.db
          .select({ slot: reportGuides.slot })
          .from(reportGuides)
          .where(and(eq(reportGuides.kind, kind), eq(reportGuides.period, current.period)))
          .orderBy(desc(reportGuides.createdAt), desc(reportGuides.slot))
          .limit(1)
          .get();
        const due =
          latest === undefined ||
          at - slotStart(latest.slot) >= settings.guideHours[kind] * HOUR_MS ||
          // A retried attempt of this slot goes on from the row it wrote.
          latest.slot === ctx.slot;
        if (due && !current.complete)
          open.push({ kind, period: current.period, final: false, report: current });
      }

      const languages = modelLanguages(settings.languages);
      let calls = 0;
      for (const work of [...finals, ...open]) {
        const offered = offeredWaves(work.report, settings.languages);
        if (offered.length < GUIDE_MIN_WAVES) continue;
        const id = await guideId(ctx.slot, work.kind, work.period);
        const was = await ctx.db
          .select({ status: reportGuides.status, failed: reportGuides.failed })
          .from(reportGuides)
          .where(eq(reportGuides.id, id))
          .get();
        if (was !== undefined) {
          // An earlier attempt of this slot wrote it; report what it was.
          if (was.status === "published")
            output.written.push({ kind: work.kind, period: work.period, final: work.final });
          else
            output.discarded.push({
              kind: work.kind,
              period: work.period,
              check: (was.failed ?? "contract") as GuideCheck,
            });
          continue;
        }
        if (calls >= settings.guidesPerRun) {
          output.deferred++;
          continue;
        }
        calls++;
        let result: Awaited<ReturnType<typeof guide>>;
        try {
          result = await guide(guideInput(work.kind, work.final, offered, languages));
        } catch (err) {
          // The error may quote the model's answer: count it, keep only its calls.
          await recordCalls(ctx, "summarize", callsOf(err));
          output.failed++;
          continue;
        }
        await recordCalls(ctx, "summarize", result.calls);
        const verdict = validateGuide(
          result.value,
          offered.map((w) => w.ref),
          languages,
          offered.map((w) => w.reference).join("\n"),
        );
        const row = {
          id,
          kind: work.kind,
          period: work.period,
          final: work.final,
          slot: ctx.slot,
          writer: result.provider,
          model: result.model,
          promptVersion: result.promptVersion,
          createdAt: nowMs,
        };
        if (!verdict.ok) {
          await ctx.db
            .insert(reportGuides)
            .values({ ...row, version: null, status: "discarded", failed: verdict.check });
          output.discarded.push({ kind: work.kind, period: work.period, check: verdict.check });
          continue;
        }
        // Refs to topic ids: the model never names a topic (invariant 2).
        const slugs = new Map(offered.map((w) => [w.ref, w.slug]));
        const rows = await ctx.db
          .select({ id: topics.id, slug: topics.slug })
          .from(topics)
          .where(
            sql`${topics.slug} IN (SELECT value FROM json_each(${JSON.stringify([...slugs.values()])}))`,
          );
        const ids = new Map(rows.map((r) => [r.slug, r.id]));
        const topicsOf = (refs: readonly string[]) => [
          ...new Set(
            refs.flatMap((ref) => {
              const topic = ids.get(slugs.get(ref) ?? "");
              return topic === undefined ? [] : [topic];
            }),
          ),
        ];
        const latest = await ctx.db
          .select({ version: max(reportGuides.version) })
          .from(reportGuides)
          .where(
            and(
              eq(reportGuides.kind, work.kind),
              eq(reportGuides.period, work.period),
              eq(reportGuides.status, "published"),
            ),
          )
          .get();
        await ctx.db.batch([
          ctx.db.insert(reportGuides).values({
            ...row,
            version: (latest?.version ?? 0) + 1,
            status: "published",
            failed: null,
          }),
          ctx.db.insert(reportGuideTexts).values(
            // The Traditional text with the Simplified, in the same write
            // (ADR 0032). The paragraphs are JSON text: its topic ids are
            // ASCII, which the conversion leaves as they are.
            withTraditional(
              verdict.value.texts.map((t) => ({
                lang: t.lang as string,
                title: t.title,
                paragraphs: JSON.stringify(
                  t.paragraphs.map((p) => ({ text: p.text, topics: topicsOf(p.refs) })),
                ),
              })),
            ).map((t) => ({ guideId: id, ...t })),
          ),
        ]);
        output.written.push({ kind: work.kind, period: work.period, final: work.final });
      }
      return output;
    },
  };
}
