import { LanguageSchema } from "@bd/contracts";
import { slotId } from "@bd/core";
import { corrections, type Db, summaries } from "@bd/db";
import type { DeskEditor, SiteCache, SummaryFix, SummaryFixResult } from "@bd/ports";
import { and, eq, sql } from "drizzle-orm";
import { peekSettings } from "./settings.ts";
import { withTraditional } from "./traditional.ts";

type Kind = "withdrawal" | "correction";

const ACTIONS = {
  withdrawal: { audit: "summary_withdraw", event: "withdrawn" },
  correction: { audit: "summary_correct", event: "corrected" },
} as const;

function notesOf(texts: unknown): { lang: string; text: string }[] | null {
  if (texts === undefined) return [];
  if (!Array.isArray(texts)) return null;
  const out: { lang: string; text: string }[] = [];
  for (const t of texts) {
    const lang = LanguageSchema.safeParse((t as { lang?: unknown } | null)?.lang);
    const raw = (t as { text?: unknown } | null)?.text;
    const text = typeof raw === "string" ? raw.trim() : "";
    if (!lang.success || text === "") return null;
    if (out.some((o) => o.lang === lang.data)) return null;
    out.push({ lang: lang.data, text });
  }
  return out;
}

async function fixSummary(
  db: Db,
  site: SiteCache,
  nowMs: number,
  editor: DeskEditor,
  kind: Kind,
  fix: SummaryFix,
): Promise<SummaryFixResult> {
  if (typeof fix?.summaryId !== "string") return { kind: "unknown" };
  if (fix.topicId !== undefined && typeof fix.topicId !== "string") return { kind: "invalid" };
  const notes = notesOf(fix.texts);
  if (notes === null || (kind === "correction" && notes.length === 0)) {
    return { kind: "invalid" };
  }
  const target = await db
    .select({ id: summaries.id, topicId: summaries.topicId })
    .from(summaries)
    .where(and(eq(summaries.id, fix.summaryId), eq(summaries.status, "published")))
    .get();
  if (!target || (fix.topicId !== undefined && fix.topicId !== target.topicId)) {
    return { kind: "unknown" };
  }

  const id = `${kind === "withdrawal" ? "w" : "c"}${crypto.randomUUID().replaceAll("-", "").slice(0, 24)}`;
  const open = sql`NOT EXISTS (SELECT 1 FROM corrections
    WHERE summary_id = ${target.id} AND kind = 'withdrawal')`;
  const { audit, event } = ACTIONS[kind];
  const detail = JSON.stringify({
    correctionId: id,
    summaryId: target.id,
    topicId: target.topicId,
    langs: notes.map((n) => n.lang),
  });
  const { runIntervalMinutes } = await peekSettings(db);
  const slot = slotId(nowMs, runIntervalMinutes);
  await db.batch([
    db.run(sql`INSERT INTO desk_audit (editor, method, action, detail, at)
      SELECT ${editor.id}, ${editor.method}, ${audit}, ${detail}, ${nowMs} WHERE ${open}`),
    db.run(sql`INSERT INTO events (type, topic_id, slot, at, summary_id, correction_id)
      SELECT ${event}, ${target.topicId}, ${slot}, ${nowMs}, ${target.id}, ${id} WHERE ${open}`),
    ...withTraditional(notes).map((n) =>
      db.run(sql`INSERT INTO correction_texts (correction_id, lang, text)
        SELECT ${id}, ${n.lang}, ${n.text} WHERE ${open}`),
    ),
    db.run(sql`INSERT INTO corrections (id, summary_id, kind, editor, at)
      SELECT ${id}, ${target.id}, ${kind}, ${editor.id}, ${nowMs} WHERE ${open}`),
  ]);
  const stored = await db
    .select({ id: corrections.id })
    .from(corrections)
    .where(eq(corrections.id, id))
    .get();
  if (!stored) return { kind: "withdrawn" };

  let purged = true;
  try {
    await site.purge({ slot, topicIds: [target.topicId] });
  } catch {
    purged = false;
  }
  return { kind: "ok", correctionId: id, purged };
}

export function createSummaryCorrections(
  db: Db,
  clock: { now(): number },
  site: SiteCache,
): {
  withdrawSummary(editor: DeskEditor, fix: SummaryFix): Promise<SummaryFixResult>;
  correctSummary(editor: DeskEditor, fix: SummaryFix): Promise<SummaryFixResult>;
} {
  return {
    withdrawSummary: (editor, fix) => fixSummary(db, site, clock.now(), editor, "withdrawal", fix),
    correctSummary: (editor, fix) => fixSummary(db, site, clock.now(), editor, "correction", fix),
  };
}
