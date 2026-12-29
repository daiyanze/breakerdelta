import { LanguageSchema, type LocalizedText, type Summary, type TopicPage } from "@bd/contracts";
import { corrections, correctionTexts, summaries, summaryEvidence, summaryTexts } from "@bd/db";
import { and, asc, desc, eq, lte, sql } from "drizzle-orm";
import { among, inSite, noteIn, type QueryContext } from "./context.ts";
import { instant } from "./time.ts";
import { say, type WordKey } from "./words.ts";

export async function correctionNotes(ctx: QueryContext, ids: readonly string[]) {
  const rows = await ctx.db
    .select()
    .from(correctionTexts)
    .where(sql`${correctionTexts.correctionId} IN ${among(ids)}`);
  const byId = new Map<string, { lang: string; text: string }[]>();
  for (const { correctionId, lang, text } of rows) {
    byId.set(correctionId, [...(byId.get(correctionId) ?? []), { lang, text }]);
  }
  const { languages } = await ctx.settings();
  return (id: string, fallback: WordKey): LocalizedText[] =>
    noteIn(byId.get(id) ?? [], languages, say(fallback, languages));
}

type Annotation = TopicPage["history"]["annotations"][number];

export interface SummaryHistory {
  summary: Summary;
  earlierVersions: TopicPage["earlierVersions"];
  corrections: TopicPage["corrections"];
  moments: { at: number; kind: Annotation["kind"] }[];
}

export async function summaryHistory(
  ctx: QueryContext,
  slot: string,
  topicId: string,
  opts: { clippings: ReadonlySet<string>; expectedAt: string | null },
): Promise<SummaryHistory> {
  const settings = await ctx.settings();
  const { languages, timeZone } = settings;
  const versions = await ctx.db
    .select()
    .from(summaries)
    .where(
      and(
        eq(summaries.topicId, topicId),
        eq(summaries.status, "published"),
        lte(summaries.slot, slot),
      ),
    )
    .orderBy(desc(summaries.version));
  const [latest] = versions;
  const textsOfLatest =
    latest === undefined
      ? Promise.resolve([])
      : Promise.resolve(
          ctx.db
            .select({ lang: summaryTexts.lang, title: summaryTexts.title, body: summaryTexts.body })
            .from(summaryTexts)
            .where(eq(summaryTexts.summaryId, latest.id)),
        );
  textsOfLatest.catch(() => {});
  const [{ fixes, notes }, cited] = await Promise.all([
    ctx.db
      .select({
        id: corrections.id,
        summaryId: corrections.summaryId,
        kind: corrections.kind,
        at: corrections.at,
      })
      .from(corrections)
      .where(sql`${corrections.summaryId} IN ${among(versions.map((v) => v.id))}`)
      .orderBy(asc(corrections.at), asc(corrections.id))
      .then(async (fixes) => ({
        fixes,
        notes: await correctionNotes(
          ctx,
          fixes.map((f) => f.id),
        ),
      })),
    evidenceOf(latest?.id),
  ]);
  const withdrawals = fixes.filter((f) => f.kind === "withdrawal");
  const withdrawalOf = (id: string) => withdrawals.find((w) => w.summaryId === id);
  const unsupported = latest !== undefined && cited.length === 0 ? latest.id : null;
  const shown = fixes.filter(
    (f) =>
      f.kind === "correction" &&
      f.summaryId !== unsupported &&
      withdrawalOf(f.summaryId) === undefined,
  );
  const versionOf = new Map(versions.map((v) => [v.id, v.version ?? 0]));

  const summary = await summaryNow();
  const listed = summary.status === "published" ? versions.slice(1) : versions;

  async function evidenceOf(id: string | undefined): Promise<string[]> {
    if (id === undefined) return [];
    const rows = await ctx.db
      .select({ id: summaryEvidence.echoId })
      .from(summaryEvidence)
      .where(eq(summaryEvidence.summaryId, id))
      .orderBy(asc(summaryEvidence.echoId));
    return rows.map((e) => e.id).filter((echo) => opts.clippings.has(echo));
  }

  async function summaryNow(): Promise<Summary> {
    if (latest === undefined) return none();
    const gone = withdrawalOf(latest.id);
    if (gone !== undefined) {
      return {
        status: "withdrawn",
        withdrawnAt: instant(gone.at, timeZone),
        reason: notes(gone.id, "change.withdrawn"),
      };
    }
    const texts = await textsOfLatest;
    const ours = inSite(texts, languages);
    const inLanguages = ours.length > 0 ? ours : inSite(texts, LanguageSchema.options);
    if (unsupported !== null || inLanguages.length === 0) {
      return { status: "none", reason: "failed_checks", expectedAt: null };
    }
    return {
      status: "published",
      version: latest.version ?? 1,
      publishedAt: instant(latest.createdAt, timeZone),
      labels: [
        ...(latest.unverified || latest.factsNotFound ? (["unverified"] as const) : []),
        ...(latest.sourceTextRead ? [] : (["source_text_not_read"] as const)),
        ...(latest.factsNotFound ? (["facts_not_found"] as const) : []),
      ],
      texts: inLanguages.map(({ lang, title, body }) => ({ lang, title, body })),
      evidenceEchoIds: cited,
      writer: latest.writer,
      reason: say(`reason.${latest.reason}`, languages),
    };
  }

  async function none(): Promise<Summary> {
    if (!(await ctx.summaryWriter())) {
      return { status: "none", reason: "no_writer", expectedAt: null };
    }
    const discarded = await ctx.db
      .select({ id: summaries.id })
      .from(summaries)
      .where(
        and(
          eq(summaries.topicId, topicId),
          eq(summaries.status, "discarded"),
          lte(summaries.slot, slot),
        ),
      )
      .limit(1)
      .get();
    return {
      status: "none",
      reason: discarded === undefined ? "pending" : "failed_checks",
      expectedAt: opts.expectedAt,
    };
  }

  return {
    summary,
    earlierVersions: listed.map((v) => ({
      version: v.version ?? 0,
      publishedAt: instant(v.createdAt, timeZone),
      reason: say(`reason.${v.reason}`, languages),
      corrections: shown.filter((c) => c.summaryId === v.id).length,
    })),
    corrections: shown.map((c) => ({
      id: c.id,
      version: versionOf.get(c.summaryId) ?? 0,
      at: instant(c.at, timeZone),
      texts: notes(c.id, "change.corrected"),
    })),
    moments: [
      ...versions.map((v) => ({ at: v.createdAt, kind: "summary" as const })),
      ...shown.map((c) => ({ at: c.at, kind: "correction" as const })),
      ...withdrawals.map((w) => ({ at: w.at, kind: "withdrawn" as const })),
    ],
  };
}
